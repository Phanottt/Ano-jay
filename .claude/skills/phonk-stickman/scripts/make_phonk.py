#!/usr/bin/env python3
"""Compose an original phonk track (no samples, so nothing to clear) plus its exact beat map.

  python3 make_phonk.py -o song.wav --bpm 140 --mood drift --form intro:4,drop:8,break:2,drop:4,outro:2 --seed 3

mood: drift (hard cowbell), dark (slow, heavy), sad (piano, soft drop), hype (fast, busy)
form: section:bars, sections are intro | build | drop | break | outro. 4 beats per bar.
Writes song.wav and song.beatmap.json, same format as beatmap.py but sample-exact.
"""
import argparse, json, wave
import numpy as np

SR = 44100
MOODS = {  # root midi, scale, cowbell level, pad level, 808 drive, swing
    "drift": (41, [0, 1, 3, 5, 7, 8, 10], 1.0, .35, 5, .0),
    "dark":  (38, [0, 1, 3, 5, 6, 8, 10], .7, .6, 7, .08),
    "sad":   (40, [0, 2, 3, 5, 7, 8, 10], .35, 1.0, 3, .05),
    "hype":  (43, [0, 2, 3, 5, 7, 8, 10], 1.0, .25, 6, .0),
}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 6), len(x))
def highpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (f / fc) ** 2 / np.sqrt(1 + (f / fc) ** 4), len(x))
T = lambda d: np.arange(int(d * SR)) / SR

def kick():
    t = T(.35); ph = 2 * np.pi * np.cumsum(48 + 170 * np.exp(-t * 45)) / SR
    return np.tanh(2.5 * np.sin(ph) * np.exp(-t * 9)) + .3 * np.exp(-t * 400)
def clap(rng):
    t = T(.28); n = highpass(rng.normal(size=len(t)), 1100)
    e = sum(np.where(t >= d, np.exp(-(t - d) * k), 0) for d, k in ((0, 130), (.011, 130), (.023, 20)))
    return lowpass(n, 7500) * e * .45
def hat(rng, d=.05):
    t = T(d * 3); return highpass(rng.normal(size=len(t)), 7500) * np.exp(-t / d * 2.2) * .35
def cowbell(m):
    t = T(.34); f = hz(m)
    x = np.sign(np.sin(2 * np.pi * f * t)) + .8 * np.sign(np.sin(2 * np.pi * f * 1.504 * t))
    x = highpass(lowpass(x, min(9000, f * 8)), f * .8) * (np.exp(-t * 11) + .5 * np.exp(-t * 60))
    return np.tanh(x * 1.3) * .42
def bass(m0, m1, d, drive):
    t = T(d); g = np.clip((t - d * .55) / (d * .25), 0, 1); m = m0 + (m1 - m0) * g
    x = np.sin(2 * np.pi * np.cumsum(hz(m)) / SR)
    e = np.minimum(1, t * 300) * np.exp(-t * .9) * np.minimum(1, (d - t) * 60)
    return lowpass(np.tanh(drive * x) * e, 1800) * .55
def pad(ms, d):
    t = T(d); x = np.zeros_like(t)
    for m in ms:
        for c in (-.08, 0, .07): x += 2 * ((hz(m + c) * t) % 1) - 1
    return lowpass(x, 750) * np.minimum(1, t / .4) * np.minimum(1, (d - t) / .3).clip(0) * .035
def piano(m):
    t = T(1.6); return sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * (1.8 + k)) / k ** 1.3 for k in range(1, 7)) * .25
def riser(d, rng):
    t = T(d); n = highpass(rng.normal(size=len(t)), 1500); return n * (t / d) ** 3 * .3
def boom():
    t = T(1.8); return np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-t * 6)) / SR) * np.exp(-t * 2.2) * .9

def compose(bpm, mood, form, seed):
    rng = np.random.default_rng(seed); root, scale, cl, pl, drive, swing = MOODS[mood]
    beat = 60 / bpm; st = beat / 4; bars = sum(n for _, n in form)
    dur = bars * 4 * beat + 1.2; out = np.zeros(int(dur * SR) + SR * 3); wet = np.zeros_like(out); bs = np.zeros_like(out)
    duck = np.ones_like(out); hits = {}
    def put(buf, x, t, g=1.): i = int(round(t * SR)); buf[i:i + len(x)] += x * g
    def hit(t, v): hits[round(t, 4)] = max(v, hits.get(round(t, 4), 0))
    deg = lambda k: scale[k % 7] + 12 * (k // 7)
    prog = [0, 0, *(rng.choice([[5, 4], [5, 6], [3, 4], [1, 0]]).tolist())]
    # one 2-bar riff, repeated, with its last notes varied: that is what makes it stick
    steps = sorted({0, *rng.choice([2, 3, 5, 6, 8, 10, 11, 12, 14, 16, 18, 19, 22, 24, 26, 27, 30], 11 if mood == "hype" else 9, replace=False).tolist()})
    w = [0]
    for _ in steps[1:]: w.append(int(np.clip(w[-1] + rng.choice([-2, -1, 0, 1, 2, 4], p=[.15, .25, .2, .2, .15, .05]), -3, 7)))
    K = kick(); B = boom(); cells = {m: cowbell(m) for m in range(40, 100)}
    kp = [0, 6, 10] if mood != "hype" else [0, 3, 6, 10, 14]
    bar = 0; secs = []
    for si, (name, n) in enumerate(form):
        t0 = bar * 4 * beat; full = name == "drop"
        secs.append(dict(kind={"drop": "drop", "build": "build"}.get(name, "quiet"), start=round(t0, 3),
                         end=round(t0 + n * 4 * beat, 3), energy=dict(drop=1., build=.6, intro=.35, outro=.3)[name] if name != "break" else .25))
        if full: put(out, B, t0, .8); hit(t0, 1.)
        for b in range(n):
            tb = t0 + b * 4 * beat; rt = root + deg(prog[(bar // 2) % len(prog)])
            put(wet, pad([rt + 12, rt + 19, rt + 24, rt + 12 + deg(2)], 4 * beat), tb, pl * (1 if not full else .6))
            half = (bar % 2) * 16
            mel = cl * dict(intro=.55, build=.75, drop=1, outro=.4)[name] if name != "break" else 0
            for s, k in zip(steps, w):
                if half <= s < half + 16:
                    if bar % 8 == 7 and s % 16 > 9: k += 2
                    ts = tb + (s - half) * st + (swing * st if s % 2 else 0)
                    note = root + 24 + deg(k + 7) - 12 * (mood == "dark")
                    if mel: put(wet, cells[int(np.clip(note, 40, 99))], ts, mel * (1 if s % 4 == 0 else .75))
                    if mood == "sad" or name in ("break", "outro"): put(wet, piano(note), ts, .6)
            if name in ("drop", "build"):
                fill = full and b == n - 1
                for s in (kp if full else [0, 8]):
                    put(out, K, tb + s * st, .95); i = int((tb + s * st) * SR); L = int(.16 * SR)
                    duck[i:i + L] = np.minimum(duck[i:i + L], np.linspace(.25, 1, L)); hit(tb + s * st, .8 if s == 0 else .55)
                for s in (4, 12): put(out, clap(rng), tb + s * st, .9 if full else .5); hit(tb + s * st, .65)
                for s in range(0, 16, 2 if not fill else 1): put(out, hat(rng), tb + s * st + (swing * st if s % 2 else 0), .5 if s % 4 else .8)
                if full:
                    nx = root + deg(prog[((bar + 1) // 2) % len(prog)])
                    low = lambda m: m - 12 if m > 40 else m
                    put(bs, bass(low(rt), low(rt), 6 * st, drive), tb); put(bs, bass(low(rt), low(rt) + 7 if b % 2 else low(nx), 9.5 * st, drive), tb + 6 * st)
            bar += 1
        if si + 1 < len(form) and form[si + 1][0] == "drop":   # rise, then a beat of near silence: the drop needs air
            e = t0 + n * 4 * beat; put(out, riser(4 * beat, rng), e - 4 * beat)
            i, j = int((e - beat * .5) * SR), int(e * SR); k = np.linspace(1, .05, j - i) ** .5
            for buf in (out, wet, bs): buf[i:j] *= k
    # space: short dense tail made from decaying noise
    t = T(1.3); ir = lowpass(rng.normal(size=len(t)), 4000) * np.exp(-t * 4.5); ir /= np.sqrt((ir ** 2).sum())
    nfft = 2 ** int(np.ceil(np.log2(len(wet) + len(ir))))
    rev = np.fft.irfft(np.fft.rfft(wet, nfft) * np.fft.rfft(ir, nfft), nfft)[:len(wet)]
    x = out + (wet + .3 * rev + bs) * duck
    x = np.tanh(x * 1.15)[:int(dur * SR)]
    f = int(1.1 * SR); x[-f:] *= np.linspace(1, 0, f) ** 1.5
    x *= .89 / abs(x).max()
    beats = [round(i * beat, 4) for i in range(bars * 4)]
    dr = [s["start"] for s in secs if s["kind"] == "drop"]
    return x, dict(duration=round(dur, 3), bpm=bpm, confidence=9, exact=True, beats=beats, bars=beats[::4],
                   hits=[[t, v] for t, v in sorted(hits.items())], sections=secs, drop=dr[0] if dr else None)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("-o", "--out", default="song.wav"); ap.add_argument("--bpm", type=float, default=140)
    ap.add_argument("--mood", choices=MOODS, default="drift"); ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--form", default="intro:4,drop:8,break:2,drop:4,outro:2")
    a = ap.parse_args()
    form = [(s.split(":")[0], int(s.split(":")[1])) for s in a.form.split(",")]
    bad = [n for n, _ in form if n not in ("intro", "build", "drop", "break", "outro")]
    if bad: ap.error(f"unknown section {bad}")
    x, m = compose(a.bpm, a.mood, form, a.seed)
    with wave.open(a.out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    m.update(song=a.out, window_start=0, mood=a.mood, seed=a.seed, form=a.form)
    p = a.out.rsplit(".", 1)[0] + ".beatmap.json"; json.dump(m, open(p, "w"), indent=1)
    print(f"{a.out}: {m['duration']}s, {a.bpm} BPM, {a.mood}, seed {a.seed}; drop at {m['drop']}s -> {p}")
