#!/usr/bin/env python3
"""Turn any song into a beat map the script and the animation can lock to.

  python3 beatmap.py song.mp3 [-o beatmap.json] [--start S --dur D] [--bpm N] [--fps 30]

Needs ffmpeg and numpy only. Times are seconds from the start of the chosen window.
Output: bpm, beats[], bars[] (downbeats), hits[] (strong onsets, 0-1), sections[]
(quiet / build / drop with an energy 0-1), drop (time of the biggest lift).
"""
import argparse, json, subprocess, sys
import numpy as np

SR, HOP, N = 22050, 256, 1024
FPS = SR / HOP

def load(path, start=0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)] + (["-t", str(dur)] if dur else [])
    cmd += ["-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    p = subprocess.run(cmd, capture_output=True)
    if p.returncode or not p.stdout:
        sys.exit(f"ffmpeg could not read {path}: {p.stderr.decode()[:300]}")
    return np.frombuffer(p.stdout, np.float32)

def spectra(y):
    y = np.pad(y, N // 2)
    idx = np.arange(0, len(y) - N, HOP)
    w = np.hanning(N)
    S = np.empty((len(idx), N // 2 + 1), np.float32)
    for a in range(0, len(idx), 2000):
        fr = np.stack([y[i:i + N] for i in idx[a:a + 2000]]) * w
        S[a:a + 2000] = np.abs(np.fft.rfft(fr))
    return S

def flux(S, lo, hi):
    f = np.fft.rfftfreq(N, 1 / SR)
    L = np.log1p(S[:, (f >= lo) & (f < hi)] * 5)
    d = np.maximum(0, L[2:] - L[:-2]).mean(1)
    d = np.concatenate([[0, 0], d])
    k = int(FPS * .8) | 1                       # remove the slow trend
    d = np.maximum(0, d - np.convolve(d, np.ones(k) / k, "same"))
    return d / (np.percentile(d, 99) + 1e-9)

def tempo(o, lo=75, hi=175):
    o = o - o.mean()
    n = 2 ** int(np.ceil(np.log2(2 * len(o))))
    ac = np.fft.irfft(np.abs(np.fft.rfft(o, n)) ** 2)[:int(FPS * 8)]
    ac = ac / (len(o) - np.arange(len(ac))).clip(1)
    best = (-9, 0); t = np.arange(len(ac))
    for bpm in np.arange(lo, hi, .1):
        lag = 60 * FPS / bpm
        s = sum(np.interp(lag * k, t, ac) * w for k, w in ((1, 1), (2, .8), (4, .8), (8, .5)) if lag * k < len(ac))
        s *= np.exp(-.5 * (np.log2(bpm / 140) / .7) ** 2)   # gentle preference, phonk sits 100-160
        best = max(best, (s, bpm))
    return float(best[1])

def track(o, bpm):
    """Ellis dynamic-programming tracker: follows small drift instead of assuming a grid."""
    per = 60 * FPS / bpm
    score, back = o.copy(), np.full(len(o), -1)
    off = np.arange(-int(2 * per), -int(per / 2))
    pen = -100 * np.log(-off / per) ** 2
    for i in range(len(o)):
        j = i + off; ok = j >= 0
        if ok.any():
            v = score[j[ok]] + pen[ok] * .6; b = v.argmax()
            if v[b] > 0: score[i] += v[b]; back[i] = j[ok][b]
    i = len(o) - int(per) + int(score[-int(per):].argmax()); out = []
    while i >= 0: out.append(i); i = back[i]
    return np.array(out[::-1])

def analyse(y, bpm=None):
    S = spectra(y); dur = len(y) / SR
    low, full = flux(S, 30, 160), flux(S, 30, 9000)
    o = low + full
    bpm = bpm or tempo(o)
    b = track(o, bpm)
    f = np.fft.rfftfreq(N, 1 / SR)
    lowe = S[:, f < 160].sum(1)
    near = lambda arr, i: arr[max(0, i - 3):i + 6].max()
    accent = np.array([near(low, i) + near(lowe, i) / (lowe.max() + 1e-9) for i in b])
    phase = int(np.argmax([accent[p::4].mean() for p in range(4)])) if len(b) >= 8 else 0
    # hits: local peaks
    h = [i for i in range(3, len(o) - 3) if o[i] > .7 and o[i] == o[max(0, i - 8):i + 9].max()]
    mx = o.max()
    # energy per bar
    rms = np.sqrt((S ** 2).mean(1)); bars = b[phase::4]
    edges = [0, *[x for x in bars if x > 4], len(rms)]
    e = np.array([rms[a:c].mean() if c > a else 0 for a, c in zip(edges, edges[1:])]); e /= e.max() + 1e-9
    t = np.array(edges) / FPS
    kind = ["drop" if v > .72 else "build" if v > .4 else "quiet" for v in e]
    sec = []
    for k, v, a, c in zip(kind, e, t, t[1:]):
        if sec and sec[-1]["kind"] == k:
            sec[-1]["end"] = round(float(c), 3); sec[-1]["_"].append(v)
        else: sec.append(dict(kind=k, start=round(float(a), 3), end=round(float(c), 3), _=[v]))
    for s in sec: s["energy"] = round(float(np.mean(s.pop("_"))), 2)
    lift = [(e[i:i + 2].mean() - e[max(0, i - 2):i].mean(), t[i]) for i in range(1, len(e))]
    top = max((v for v, _ in lift), default=0)           # first big lift, not the biggest: a second drop is often louder
    d = next(((v, x) for v, x in lift if v >= .7 * top and x > 1.5), (0, 0))
    # Confidence: how much beats stand out from off-beats. ~1 means no steady pulse.
    offb = (b[:-1] + np.diff(b) // 2) if len(b) > 1 else b
    conf = np.mean([near(o, i) for i in b]) / (np.mean([near(o, i) for i in offb]) + 1e-9) if len(b) else 0
    fit = 60 / float(np.polyfit(np.arange(len(b)), b / FPS, 1)[0]) if len(b) > 4 else bpm
    r = lambda a: [round(float(x), 3) for x in a]
    return dict(duration=round(dur, 3), bpm=round(fit, 1),
                confidence=round(float(conf), 2), beats=r(b / FPS), bars=r(bars / FPS),
                hits=[[round(i / FPS, 3), round(float(o[i] / mx), 2)] for i in h],
                sections=sec, drop=round(float(d[1]), 3) if d[0] > .15 else None)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("song"); ap.add_argument("-o", "--out", default="beatmap.json")
    ap.add_argument("--start", type=float, default=0); ap.add_argument("--dur", type=float)
    ap.add_argument("--bpm", type=float, help="force the tempo when the guess is half or double")
    a = ap.parse_args()
    m = analyse(load(a.song, a.start, a.dur), a.bpm)
    m["song"], m["window_start"] = a.song, a.start
    json.dump(m, open(a.out, "w"), indent=1)
    print(f"{m['bpm']} BPM (confidence {m['confidence']}), {len(m['beats'])} beats, {len(m['bars'])} bars, drop at {m['drop']}")
    for s in m["sections"]: print(f"  {s['start']:6.2f}-{s['end']:6.2f}  {s['kind']:5}  energy {s['energy']}")
    if m["confidence"] < 1.5: print("  LOW CONFIDENCE: no steady pulse found. Check by ear, or time to hits[] instead of beats[].")
