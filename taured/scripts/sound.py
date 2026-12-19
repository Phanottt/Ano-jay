"""Sound design for The Man from Taured: two stems for scripts/kit_mix.py (voice untouched, one static level each, no ducking).
  music stem = the bed: a cold low drone and a sparse music-box motif that follow the beats (loop-periodic over 86 s),
               out for the hook's frozen stamp and for the pause before "Empty.", back in harder on "But Japanese police".
  sfx stem   = the places (customs-hall murmur, a distant propeller, city hum, corridor room tone, bank, cell drip) and the
               actions on the picture (page flips, typewriter, stamps, map, whips, door, key, cell clang, calendar, take-off).
Every time is in seconds on the 86.0 s video clock (src/tr/story.ts / vo.ts).
  python3 scripts/sound.py public/music.wav public/sfx.wav
"""
import sys
import numpy as np
import soundfile as sf
from scipy.signal import lfilter

SR = 48000
T = 86.0
N = int(T * SR)
rng = np.random.default_rng(1954)
tt = np.arange(N) / SR


# ------------------------------------------------------------------ helpers (from the Hinterkaifeck kit)
def sm(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def env_pts(pts, x=tt):
    out = np.full_like(x, pts[0][1], dtype=float)
    for (t0, v0), (t1, v1) in zip(pts[:-1], pts[1:]):
        out = np.where((x >= t0) & (x <= t1), v0 + (v1 - v0) * sm(t0, t1, x), out)
    return np.where(x > pts[-1][0], pts[-1][1], out)


def band(x, lo, hi, soft=0.25):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    lo_m = 1 / (1 + np.exp(-(np.log(np.maximum(f, 1e-3)) - np.log(lo)) / soft)) if lo > 0 else 1
    hi_m = 1 / (1 + np.exp((np.log(np.maximum(f, 1e-3)) - np.log(hi)) / soft)) if hi < SR / 2 else 1
    return np.fft.irfft(X * lo_m * hi_m, len(x))


def tilt(x, slope_db_oct, ref=500.0):
    X = np.fft.rfft(x)
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 20)
    return np.fft.irfft(X * (f / ref) ** (slope_db_oct / 6.02), len(x))


def reso(x, f0, decay):
    r = np.exp(-6.91 / (decay * SR))
    w = 2 * np.pi * f0 / SR
    return lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], x)


def norm(x, peak=1.0):
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


def verb(x, decay, wet, pre=0.012, lo=150, hi=5000):
    n = int(decay * SR)
    ir = rng.standard_normal(n) * np.exp(-6.91 * np.arange(n) / n)
    ir = band(ir, lo, hi)
    ir = np.concatenate([np.zeros(int(pre * SR)), ir / np.sqrt((ir ** 2).sum())])
    L = len(x) + len(ir)
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)
    out = np.zeros(L)
    out[: len(x)] += x * (1 - wet)
    return out + y * wet * 2.2


def mixs(*xs):
    out = np.zeros(max(len(x) for x in xs))
    for x in xs:
        out[: len(x)] += x
    return out


def put(buf, t0, sig, gain=1.0):
    i = int(round(t0 * SR))
    if i < 0:
        sig, i = sig[-i:], 0
    j = min(N, i + len(sig))
    if j > i:
        buf[i:j] += sig[: j - i] * gain


def seg(dur):
    return np.arange(int(dur * SR)) / SR


def imp(n, tail=60, k=0.5):
    x = np.zeros(n)
    x[0] = 1
    x[1:tail] = rng.standard_normal(tail - 1) * np.exp(-np.arange(tail - 1) / (tail / 5)) * k
    return x


# ------------------------------------------------------------------ sources
def whoosh(dur, lo=180, hi=3600, peak=0.55, body=0.5):
    n = int(dur * SR)
    t = np.arange(n) / n
    x = rng.standard_normal(n)
    out = np.zeros(n)
    edges = np.geomspace(lo, hi, 7)
    for k in range(6):
        b = band(x, edges[k], edges[k + 1], 0.3)
        c = peak - 0.12 + 0.24 * k / 5
        w = 0.16 + 0.05 * (5 - k) / 5
        out += b * np.exp(-0.5 * ((t - c) / w) ** 2) * (1.0 - 0.08 * k)
    lowb = band(rng.standard_normal(n), 40, 160, 0.3) * np.exp(-0.5 * ((t - peak) / 0.22) ** 2) * body * 3
    return norm(out + lowb) * np.sin(np.pi * t) ** 0.35


def boom(f0=70, f1=42, decay=1.2, gain=1.0):
    t = seg(decay * 1.3)
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / 0.15)) / SR
    x = np.sin(ph) * np.exp(-t * 6.91 / decay) * (1 - np.exp(-t / 0.004))
    puff = band(rng.standard_normal(len(t)), 120, 900) * np.exp(-t / 0.05) * 0.3
    return norm(x + puff) * gain


def stamp_thud(gain=1.0, wood=1.0):
    """a rubber stamp on a wooden counter: a dull knock, a short body and a papery slap"""
    n = int(0.45 * SR)
    i = imp(n, 80, 0.6)
    x = reso(i, 150, 0.14) * 2.2 * wood + reso(i, 380, 0.06) + reso(i, 900, 0.025) * 0.5
    t = np.arange(n) / SR
    slap = band(rng.standard_normal(n), 900, 5000) * np.exp(-t / 0.012) * 0.6
    return norm(x + slap) * gain


def paper(dur, lo=1200, hi=8000, rate=40, gain=1.0):
    """paper moving: crackle grains over a soft hiss"""
    n = int(dur * SR)
    t = np.arange(n) / n
    g = np.zeros(n)
    k = rng.integers(0, n, max(1, int(rate * dur)))
    g[k] = rng.standard_normal(len(k)) * rng.exponential(1, len(k))
    x = band(g, lo, hi) + band(rng.standard_normal(n), 2000, 9000) * 0.06
    return norm(x * np.sin(np.pi * t) ** 0.6) * gain


def flip(gain=1.0, dur=0.28):
    """one page turning: an air swish with a crisp edge at the end"""
    n = int(dur * SR)
    t = np.arange(n) / n
    sw = band(rng.standard_normal(n), 500, 6000) * np.exp(-0.5 * ((t - 0.55) / 0.2) ** 2)
    edge = np.zeros(n)
    edge[int(0.8 * n)] = 1
    edge = reso(edge, 3200, 0.02) * 0.6
    return norm(sw + edge) * gain


def clack(gain=1.0):
    """a typewriter key: a sharp metal-plastic strike and the type hitting the platen"""
    n = int(0.12 * SR)
    i = imp(n, 30, 0.8)
    x = reso(i, 2100, 0.03) + 0.8 * reso(i, 3600, 0.02) + 0.9 * reso(i, 420, 0.04) + 0.4 * reso(i, 6200, 0.01)
    return norm(x) * gain


def tick(gain=1.0, f=2800):
    n = int(0.06 * SR)
    return norm(reso(imp(n, 20), f, 0.015) + 0.5 * reso(imp(n, 20), f * 1.6, 0.01)) * gain


def step_tile(gain=1.0):
    """a leather heel on tile in a big hall"""
    n = int(0.25 * SR)
    i = imp(n, 40, 0.7)
    x = reso(i, 1900, 0.03) + 0.7 * reso(i, 600, 0.05) + 0.5 * reso(i, 3300, 0.02)
    return norm(x) * gain


def creak(dur, rate=(30, 75, 42), res=(620, 1150, 1720), gain=1.0, rough=0.35):
    n = int(dur * SR)
    t = np.arange(n) / n
    r = np.interp(t, np.linspace(0, 1, len(rate)), rate) * (1 + 0.15 * np.sin(2 * np.pi * t * 5.3))
    ph = np.cumsum(r / SR)
    pulses = np.zeros(n)
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    pulses[idx] = 1 + rough * rng.standard_normal(len(idx))
    x = sum(reso(pulses, f, 0.05) * (1.0 / (i + 1)) for i, f in enumerate(res))
    return norm(x * sm(0, 0.12, t) * (1 - sm(0.75, 1.0, t))) * gain


def key_lock(gain=1.0):
    """a key in a lock: two scrapes and the bolt's double click"""
    out = np.zeros(int(0.7 * SR))
    put_l = lambda t0, s, g: out.__setitem__(slice(int(t0 * SR), int(t0 * SR) + len(s)), out[int(t0 * SR):int(t0 * SR) + len(s)] + s[: len(out) - int(t0 * SR)] * g)
    put_l(0.0, paper(0.12, 2500, 9000, 300), 0.4)
    put_l(0.2, tick(1.0, 2400), 0.7)
    put_l(0.32, paper(0.1, 2000, 8000, 300), 0.3)
    put_l(0.45, norm(reso(imp(4000, 30), 1500, 0.05) + reso(imp(4000, 30), 3900, 0.03)), 0.9)
    put_l(0.52, tick(1.0, 1800), 0.6)
    return out * gain


def clang(gain=1.0):
    """the cell door: iron on iron, a long inharmonic ring in a stone room"""
    n = int(2.2 * SR)
    i = imp(n, 200, 0.7)
    x = sum(a * reso(i, f, d) for f, d, a in [(212, 1.6, 1.0), (347, 1.2, 0.7), (523, 0.9, 0.55), (811, 0.7, 0.45), (1290, 0.45, 0.35), (2210, 0.3, 0.25)])
    x += reso(i, 70, 0.4) * 2.0
    return norm(verb(norm(x), 1.4, 0.35, lo=100, hi=4000)) * gain


def drawer(gain=1.0):
    """a cash drawer: a rolling slide, a stop and a small bell"""
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    roll = band(rng.standard_normal(n), 200, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * 38 * t)) * sm(0, 0.04, t) * (1 - sm(0.22, 0.3, t))
    stop = np.zeros(n); stop[int(0.3 * SR)] = 1
    stop = reso(stop, 240, 0.1) * 2 + reso(stop, 900, 0.04)
    bell = np.zeros(n); bell[int(0.32 * SR)] = 1
    bell = reso(bell, 2637, 0.5) + 0.5 * reso(bell, 5274 * 1.01, 0.3)
    return norm(roll * 0.5 + stop + bell * 0.35) * gain


def pencil(dur, gain=1.0, squeak=0.4):
    """graphite (or a red crayon) on paper: scratchy grain with a faint squeak"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = band(rng.standard_normal(n), 2500, 9000) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t) ** 2)
    sq = np.sin(2 * np.pi * np.cumsum(1700 + 300 * np.sin(2 * np.pi * 3 * t)) / SR) * squeak * 0.3
    return norm((x + sq) * np.sin(np.pi * t / dur) ** 0.4) * gain


def plane_engine(dur, rpm_env, near_env):
    """a four-engine propeller airliner: blade-rate harmonics + exhaust roar, distance = low-pass + level"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 22 + 26 * rpm_env
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = sum(np.sin(k * ph + k) / k ** 0.8 for k in range(1, 12))
    roar = band(rng.standard_normal(n), 60, 3000) * (0.6 + 0.4 * np.sin(ph * 2) ** 2)
    x = norm(tone) * 0.6 + norm(roar) * 0.7
    near = band(x, 40, 5000)
    far = band(x, 30, 600)
    return near * near_env + far * (1 - near_env) * 0.9


def babble(n, voices=18):
    """a 1950s hall: many voices far off (formant noise with syllable-rate gating), circular so it loops"""
    out = np.zeros(n)
    t = np.arange(n) / SR
    for v in range(voices):
        src = rng.standard_normal(n)
        f1, f2 = rng.uniform(350, 800), rng.uniform(1000, 2300)
        x = band(src, f1 * 0.8, f1 * 1.25, 0.15) + 0.6 * band(src, f2 * 0.85, f2 * 1.15, 0.15)
        syl = rng.uniform(3.2, 5.5)
        k = max(1, round(syl * T))
        gate = np.clip(np.sin(2 * np.pi * k / T * t + rng.uniform(0, 6)) + 0.3 * np.sin(2 * np.pi * round(0.4 * T) / T * t + rng.uniform(0, 6)), 0, 1) ** 1.5
        out += x * gate * rng.uniform(0.5, 1.0)
    return norm(band(out, 150, 3500))


def hum(n, f0=50, harm=(1, 0.5, 0.3, 0.2)):
    t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * round(f0 * h * T) / T * t) for h, a in enumerate(harm, 1))


# ------------------------------------------------------------------ the bed (music stem)
def voice_tone(freq, amp_env, harm=(1, 0.5, 0.25, 0.12), det=0.003, lfo=0.06):
    x = np.zeros(N)
    for h, a in enumerate(harm, start=1):
        c = round(freq * h * T); k = max(1, round(det * freq * h * T))
        for cyc in (c - k, c + k):
            x += a * np.sin(2 * np.pi * cyc / T * tt + rng.uniform(0, 6.28))
    x *= 1 + 0.1 * np.sin(2 * np.pi * max(1, round(lfo * T)) / T * tt)
    return x * amp_env


def pluck(freq, dur=2.4, bright=1.0):
    """a music-box / celesta note: a few slightly inharmonic partials with fast decay"""
    t = seg(dur)
    x = (np.sin(2 * np.pi * freq * t) * np.exp(-t / 0.9) + 0.45 * bright * np.sin(2 * np.pi * freq * 2.01 * t) * np.exp(-t / 0.4)
         + 0.25 * bright * np.sin(2 * np.pi * freq * 3.98 * t) * np.exp(-t / 0.18) + 0.12 * np.sin(2 * np.pi * freq * 6.3 * t) * np.exp(-t / 0.06))
    return x * (1 - np.exp(-t / 0.002))


def build_bed():
    A1, E2, A2, C3, E3, F2, D3, G2 = 55.0, 82.41, 110.0, 130.81, 164.81, 87.31, 146.83, 98.0
    # where the music sits: soft under the legend, gone for the frozen stamp and the pause before "Empty.",
    # harder from "But Japanese police", thinning to the hook's silence at the end
    master = env_pts([(0, 0.55), (2.5, 0.55), (2.6, 0.0), (3.65, 0.0), (4.2, 0.7), (16.0, 0.75), (27.0, 0.8), (32.0, 0.85), (38.0, 0.7),
                      (40.0, 0.5), (40.6, 0.0), (42.6, 0.0), (43.3, 0.6), (45.0, 0.6), (47.8, 0.7), (50.4, 0.4), (50.6, 1.0),
                      (65.5, 1.0), (66.0, 0.85), (77.6, 0.85), (81.8, 0.55), (85.6, 0.5), (86, 0.55)])
    low = env_pts([(0, 0.5), (16.0, 0.5), (16.3, 0.8), (32, 0.8), (38.5, 0.9), (48.9, 1.0), (50.6, 1.0), (55, 0.9), (67.5, 1.1), (77.8, 0.9), (86, 0.5)])
    fifth = env_pts([(0, 0.2), (4.5, 0.35), (32, 0.4), (40, 0.3), (50.6, 0.55), (70, 0.5), (81.8, 0.2), (86, 0.2)])
    minor = env_pts([(0, 0.0), (10, 0.0), (12, 0.18), (32, 0.25), (38.5, 0.3), (50.6, 0.35), (66, 0.3), (78, 0.25), (84, 0.1), (86, 0.0)])
    tense = env_pts([(0, 0), (32, 0), (33, 0.15), (38, 0.25), (39.5, 0.35), (40.6, 0), (50.6, 0.3), (55, 0.15), (65.6, 0.15), (67.6, 0.4), (69, 0.15), (77.8, 0.2), (81.5, 0.0), (86, 0)])
    drone = (voice_tone(A1, low) + voice_tone(E2, fifth, lfo=0.05) + voice_tone(C3, minor, harm=(1, 0.3)) + voice_tone(E3, minor * 0.6, harm=(1, 0.3))
             + voice_tone(F2 * 2, tense * 0.7, harm=(1, 0.25), lfo=0.11) + voice_tone(G2 * 2, tense * 0.4, harm=(1,)))
    drone = band(drone, 30, 1600, 0.4)
    # a pulse from "But Japanese police" (the record): soft low heartbeat-like double hits on the beat
    pulse = np.zeros(N)
    bpm = 72.0; per = 60 / bpm
    t0 = 50.6
    while t0 < 81.6:
        for dt, g in [(0, 1.0), (0.18, 0.6)]:
            put(pulse, t0 + dt, boom(58, 40, 0.5), g * (0.7 if 65.6 < t0 < 69.4 else 0.55))
        t0 += per * 2
    # the music-box motif (A minor): a falling question, placed in the gaps of the voice
    mot = np.zeros(N)
    A4, C5, E5, B4, G4, F4, D5 = 440.0, 523.25, 659.25, 493.88, 392.0, 349.23, 587.33
    phrase = [(0.0, E5), (0.42, C5), (0.84, B4), (1.5, A4)]
    for start, scale, g in [(4.4, 1.0, 0.8), (9.75, 1.0, 0.6), (16.8, 0.5, 0.6), (27.1, 1.0, 0.55), (31.8, 1.0, 0.6),
                            (37.9, 0.5, 0.5), (43.2, 0.5, 0.7), (53.5, 1.0, 0.55), (65.4, 0.5, 0.6), (77.6, 1.0, 0.55),
                            (81.4, 1.0, 0.7), (84.9, 0.5, 0.55)]:
        for dt, f in phrase:
            put(mot, start + dt, pluck(f * scale), g)
    # the "born 1988" hit and the "Empty." low note
    hits = np.zeros(N)
    put(hits, 48.9, boom(62, 38, 2.0), 0.9)
    put(hits, 41.95, pluck(110, 3.5, 0.4), 0.9)
    put(hits, 41.95, pluck(55, 3.5, 0.2), 0.7)
    put(hits, 43.25, boom(50, 36, 2.4), 0.5)
    bed = norm(drone) * 0.6 * master + norm(pulse) * 0.45 * (master > 0.01) + norm(verb(mot, 2.2, 0.45, lo=300, hi=8000)[:N]) * 0.38 * master + norm(hits) * 0.5
    return bed


# ------------------------------------------------------------------ effects and places (sfx stem)
def build_sfx():
    fx = np.zeros(N)
    # ---- the places: a location envelope each (all on the 86 s clock, circular sources so the loop does not click)
    hall = env_pts([(0, 1), (2.55, 1), (2.62, 0), (3.6, 0), (3.95, 1), (32.0, 1), (32.7, 0), (45.2, 0), (45.5, 1), (50.7, 1), (50.95, 0),
                    (69.25, 0), (69.5, 0.8), (70.4, 0.8), (70.65, 0), (81.6, 0), (81.9, 1), (86, 1)])
    city = env_pts([(0, 0), (32.3, 0), (32.9, 1), (35.2, 1), (35.5, 0.25), (36.5, 0.15), (36.7, 0), (43.3, 0), (43.9, 0.7), (45.1, 0.7), (45.25, 0), (86, 0)])
    corr = env_pts([(0, 0), (36.45, 0), (36.7, 1), (41.2, 1), (41.6, 0.5), (43.8, 0.4), (44.1, 0), (86, 0)])
    office = env_pts([(0, 0), (50.85, 0), (51.0, 1), (55.0, 1), (55.4, 0), (70.6, 0), (70.8, 1), (81.6, 1), (81.85, 0), (86, 0)])
    bank = env_pts([(0, 0), (55.2, 0), (55.6, 1), (65.5, 1), (65.8, 0), (86, 0)])
    cell = env_pts([(0, 0), (65.7, 0), (65.95, 1), (69.25, 1), (69.45, 0), (86, 0)])
    dawn = env_pts([(0, 0), (38.3, 0), (39.3, 1), (45.1, 1), (45.3, 0), (86, 0)])
    murmur = babble(N) * 0.55 + band(rng.standard_normal(N), 80, 400) * 0.06
    fx += verb(murmur, 1.6, 0.35)[:N] * hall * 0.5
    # the parked plane's propellers idling outside (beyond the glass): low, distant
    idle = plane_engine(T, np.full(N, 0.25), np.zeros(N))
    fx += norm(idle) * hall * 0.22
    # city: traffic hum, a tram bell far off, wind at the 30th floor
    traffic = band(rng.standard_normal(N), 50, 900) * (0.7 + 0.3 * np.sin(2 * np.pi * round(0.13 * T) / T * tt))
    wind = tilt(band(rng.standard_normal(N), 80, 5000), -3.0) * (0.7 + 0.3 * np.sin(2 * np.pi * round(0.21 * T) / T * tt + 1))
    fx += (norm(traffic) * 0.45 + norm(wind) * 0.4) * city
    put(fx, 34.3, verb(pluck(1568, 1.2, 0.6) + pluck(1976, 1.2, 0.5), 1.5, 0.5), 0.05)
    # corridor and room: a quiet room tone with mains hum; dawn brings a little wind and one far bird
    fx += (norm(band(rng.standard_normal(N), 60, 700)) * 0.18 + norm(hum(N, 50)) * 0.08) * corr
    fx += norm(wind) * 0.18 * dawn * (corr + city)
    for t0 in (39.0, 39.35, 43.9):
        chirp = np.sin(2 * np.pi * np.cumsum(3100 + 900 * np.sin(np.linspace(0, 9, int(0.12 * SR)))) / SR) * np.sin(np.linspace(0, np.pi, int(0.12 * SR)))
        put(fx, t0, chirp, 0.03)
    # police office: room tone and a wall clock ticking (1 s)
    fx += norm(band(rng.standard_normal(N), 70, 900)) * 0.15 * office
    for s in range(52, 82):
        if office[int(s * SR)] > 0.5:
            put(fx, s + 0.0, verb(tick(1.0, 3000), 0.4, 0.3), 0.06)
    # bank: a softer murmur (fewer voices), a pen, a coin now and then
    fx += verb(babble(N, 7), 1.0, 0.3)[:N] * bank * 0.3
    for t0 in (56.8, 61.9, 64.3):
        put(fx, t0, verb(norm(reso(imp(8000, 20), 3900, 0.25) + reso(imp(8000, 20), 5800, 0.2)), 0.8, 0.3), 0.05)
    # cell: stone room tone and a drip
    fx += norm(band(rng.standard_normal(N), 40, 300)) * 0.16 * cell
    for t0 in (66.3, 67.9, 68.9):
        put(fx, t0, verb(norm(reso(imp(6000, 5), 1400, 0.03) + reso(imp(6000, 5), 2200, 0.02)), 1.2, 0.45), 0.06)

    # ---- 1  the hook: the cover lands, TAURED CITIZEN types in, the stamp drops in and stops; thud, then silence
    put(fx, 0.0, flip(1.0, 0.5), 0.35)
    put(fx, 0.48, verb(stamp_thud(1.0, 0.4), 0.5, 0.2), 0.18)
    for k in range(14):
        put(fx, 0.5 + k * 0.05 + rng.uniform(-0.008, 0.008), clack(), 0.32)
    put(fx, 1.45, whoosh(0.8, lo=300, hi=3000, peak=0.8, body=0.3), 0.25)
    put(fx, 2.575, boom(72, 44, 0.9), 0.75)
    put(fx, 2.575, stamp_thud(1.0, 1.2), 0.6)
    put(fx, 3.62, whoosh(0.42, peak=0.5), 0.9)
    # ---- 2  "JULY 1954" stamps on; the ripple on "story goes"
    put(fx, 5.4, stamp_thud(1.0, 1.0), 0.55)
    put(fx, 5.4, boom(80, 50, 0.6), 0.3)
    rip = seg(0.9)
    put(fx, 8.85, band(rng.standard_normal(len(rip)), 1500, 7000) * np.sin(np.pi * rip / 0.9) * (0.5 + 0.5 * np.sin(2 * np.pi * 14 * rip)), 0.12)
    # ---- 3  the plane lands beyond the windows (engines rise, the tyres chirp on "Haneda"), footsteps, the passport
    pl = seg(6.0)
    rpm = np.interp(pl, [0, 2.5, 3.0, 4.0, 6.0], [0.7, 0.75, 0.55, 0.85, 0.3])
    near = np.interp(pl, [0, 2.6, 3.2, 6.0], [0.1, 0.35, 0.3, 0.05])
    land = plane_engine(6.0, rpm, near) * np.interp(pl, [0, 1.5, 3.0, 4.5, 6.0], [0, 0.6, 1.0, 0.7, 0])
    put(fx, 9.0, norm(land), 0.4)
    put(fx, 11.98, band(paper(0.25, 800, 4000, 400), 400, 3000), 0.12)
    for t0 in (11.05, 11.45, 11.72):
        put(fx, t0, verb(step_tile(), 1.4, 0.35), 0.22)
    put(fx, 11.75, paper(0.35, rate=60), 0.12)
    put(fx, 12.9, paper(0.4, rate=80), 0.16)
    put(fx, 13.72, flip(1.0, 0.42), 0.4)
    # ---- 4/5  the map slaps down and unfolds; the finger taps Andorra; the whip-pan to the eyebrow
    put(fx, 18.8, paper(0.5, rate=50), 0.12)
    put(fx, 19.74, stamp_thud(1.0, 0.6), 0.35)
    put(fx, 19.74, band(rng.standard_normal(int(0.08 * SR)), 600, 6000) * np.exp(-seg(0.08) / 0.015), 0.4)
    for t0 in (19.82, 20.15):
        put(fx, t0, flip(1.0, 0.36), 0.3)
    put(fx, 21.05, verb(norm(reso(imp(6000, 20), 260, 0.05) + reso(imp(6000, 20), 1100, 0.02) * 0.5), 0.4, 0.2), 0.3)
    put(fx, 25.4, whoosh(0.45, peak=0.6), 0.7)
    # ---- 6  the visa pages fan; ten stamps thud in, the last three TOKYO (a little louder)
    for k, t0 in enumerate((27.62, 27.92, 28.22)):
        put(fx, t0, flip(1.0, 0.3), 0.3)
    for k in range(1, 11):
        t0 = 28.9 + 0.235 * k if k < 10 else 31.25
        put(fx, t0 - 0.01, stamp_thud(1.0, 0.8 + 0.04 * k), 0.3 + (0.12 if k >= 8 else 0))
    # ---- 7  up through the ceiling, round to the hotel, through the glass, out through the door; the key turns
    put(fx, 31.82, whoosh(0.6, lo=120, hi=2500, peak=0.34, body=0.7), 0.75)   # whip-pan cut at 32.02
    put(fx, 33.0, whoosh(0.6, peak=0.55), 0.6)
    put(fx, 35.15, whoosh(0.4, lo=400, hi=6000, peak=0.6, body=0.2), 0.4)
    put(fx, 35.36, verb(pluck(2637, 0.6, 1.0) * 0.6, 0.6, 0.3), 0.06)
    put(fx, 36.35, whoosh(0.4, peak=0.6, body=0.6), 0.55)
    put(fx, 36.8, whoosh(0.42, peak=0.5), 0.55)
    put(fx, 37.25, verb(key_lock(), 0.6, 0.25), 0.4)
    # ---- 8  the next morning: the guard's hand, the door creaks open, the pause; "Empty."
    put(fx, 39.62, verb(norm(reso(imp(4000, 20), 1800, 0.04)), 0.4, 0.25), 0.2)
    put(fx, 39.86, verb(creak(1.1, rate=(14, 34, 22), res=(520, 980, 1600), rough=0.45), 0.9, 0.35), 0.4)
    for t0 in (41.25, 41.7):
        put(fx, t0, verb(band(step_tile(), 100, 2500), 0.5, 0.3), 0.06)
    # ---- 9  out through the window into the dawn wind; 9b the whip down to the desk; the red pencil
    put(fx, 43.2, whoosh(1.0, lo=120, hi=2500, peak=0.35, body=0.6), 0.5)
    put(fx, 44.92, whoosh(0.5, lo=150, hi=4500, peak=0.4, body=0.9), 1.0)   # whip-pan cut at 45.12
    put(fx, 48.02, pencil(0.9, squeak=0.8), 0.22)
    # ---- 10 the passport swept aside, the whip pan, the folder slams down, the detective opens it
    put(fx, 50.58, paper(0.32, rate=120), 0.22)
    put(fx, 50.66, whoosh(0.45, peak=0.55, body=0.7), 0.9)
    put(fx, 51.04, verb(mixs(stamp_thud(1.0, 1.5), boom(66, 42, 0.7) * 0.7), 0.6, 0.25), 0.7)
    put(fx, 52.48, flip(1.0, 0.8), 0.35)
    # ---- 11 OCTOBER 1959 stamps over the old date; down through the photo into the bank; checks, drawer, pen
    put(fx, 53.82, stamp_thud(1.0, 1.1), 0.55)
    put(fx, 53.82, boom(80, 50, 0.6), 0.3)
    put(fx, 54.95, whoosh(0.75, lo=120, hi=3000, peak=0.65, body=0.8), 0.7)
    put(fx, 58.7, paper(0.5, rate=90), 0.25)
    put(fx, 59.3, drawer(), 0.3)
    put(fx, 59.9, pencil(0.7, squeak=0.1), 0.1)
    put(fx, 59.6, whoosh(1.6, lo=200, hi=2000, peak=0.5, body=0.3), 0.18)
    put(fx, 62.2, whoosh(0.5, lo=200, hi=3000, peak=0.6, body=0.3), 0.35)
    # ---- 12 the cell: whip, the door swings shut with a clang on "prison"; the calendar flicks; the take-off
    put(fx, 65.3, whoosh(0.55, peak=0.4), 0.85)   # whip-pan cut at 65.52
    put(fx, 67.1, creak(0.42, rate=(40, 90, 60), res=(380, 760, 1250), rough=0.6), 0.25)
    put(fx, 67.5, clang(), 0.75)
    for k in range(12):
        put(fx, 68.0 + k * (1.15 / 12) + rng.uniform(-0.01, 0.01), flip(1.0, 0.12), 0.22)
    put(fx, 69.13, whoosh(0.42, peak=0.5), 0.8)   # whip-pan cut at 69.34
    to = seg(3.0)
    roar = plane_engine(3.0, np.interp(to, [0, 1, 3], [0.9, 1.0, 1.0]), np.interp(to, [0, 0.4, 1.2, 3.0], [0.4, 0.9, 0.7, 0.2]))
    put(fx, 69.3, norm(roar) * np.interp(to, [0, 0.25, 1.2, 2.0, 3.0], [0, 1.0, 0.9, 0.25, 0]), 0.55)
    put(fx, 70.38, whoosh(0.45, peak=0.55), 0.85)
    # ---- 13 the Japanese columns slide past under his finger; the English page slides in; the red underline
    put(fx, 70.85, paper(3.8, 800, 6000, 25), 0.12)
    put(fx, 74.85, paper(0.6, rate=110), 0.3)
    put(fx, 76.7, pencil(0.75, squeak=0.6), 0.22)
    # ---- 14 he closes the file; the card's lines are crossed out one by one
    put(fx, 77.9, flip(1.0, 0.55), 0.3)
    put(fx, 78.46, stamp_thud(1.0, 0.5), 0.2)
    for k in range(5):
        put(fx, 78.8 + k * 0.48, pencil(0.4, squeak=0.2), 0.14)
    put(fx, 80.95, stamp_thud(1.0, 0.7), 0.25)
    # ---- 15 the whip back to the customs hall; the cover swings shut ... and open again into frame 0
    put(fx, 81.47, whoosh(0.5, peak=0.4, body=0.6), 0.85)   # whip-pan cut at 81.67
    put(fx, 84.85, whoosh(0.8, lo=200, hi=3000, peak=0.6, body=0.3), 0.3)
    put(fx, 85.2, flip(1.0, 0.35), 0.3)
    return fx


if __name__ == '__main__':
    music_path, sfx_path = sys.argv[1], sys.argv[2]
    bed = build_bed()
    fx = build_sfx()
    sf.write(music_path, (norm(bed, 0.5)).astype(np.float32), SR, subtype='FLOAT')
    sf.write(sfx_path, (norm(fx, 0.5)).astype(np.float32), SR, subtype='FLOAT')
    print('bed', music_path, 'sfx', sfx_path, 'len', N / SR)
