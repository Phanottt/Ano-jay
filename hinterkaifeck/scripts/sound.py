"""Sound design for Hinterkaifeck: two stems for the kit's qa/mix.py (voice untouched, one level each, no ducking).
  music stem = the bed: wind (loop-periodic, muffled indoors) + a low cold drone that follows the beats, silence after "Nobody."
  sfx stem   = effects on the picture: whooshes on the whips, snow and wood footsteps, doors, creaks, the six windows going dark.
Every time below is in seconds on the 52.0 s video clock (src/hk/story.ts / vo.ts).
  python3 scripts/sound.py public/music.wav public/sfx.wav
"""
import sys
import numpy as np
import soundfile as sf
from scipy.signal import lfilter

SR = 48000
T = 52.0
N = int(T * SR)
rng = np.random.default_rng(1922)
tt = np.arange(N) / SR


# ------------------------------------------------------------------ helpers
def sm(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def env_pts(pts, x=tt):
    """piecewise-smooth envelope through (time, value) points"""
    out = np.full_like(x, pts[0][1], dtype=float)
    for (t0, v0), (t1, v1) in zip(pts[:-1], pts[1:]):
        out = np.where((x >= t0) & (x <= t1), v0 + (v1 - v0) * sm(t0, t1, x), out)
    out = np.where(x > pts[-1][0], pts[-1][1], out)
    return out


def band(x, lo, hi, soft=0.25):
    """zero-phase band-pass by FFT mask (circular: a periodic input stays periodic)"""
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
    """two-pole resonator, decay = time to -60 dB"""
    r = np.exp(-6.91 / (decay * SR))
    w = 2 * np.pi * f0 / SR
    return lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], x)


def norm(x, peak=1.0):
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


def verb(x, decay, wet, pre=0.012):
    """short synthetic room: exponentially decaying filtered noise, convolved by FFT"""
    n = int(decay * SR)
    ir = rng.standard_normal(n) * np.exp(-6.91 * np.arange(n) / n)
    ir = band(ir, 150, 5000)
    ir = np.concatenate([np.zeros(int(pre * SR)), ir / np.sqrt((ir ** 2).sum())])
    L = len(x) + len(ir)
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)
    out = np.zeros(L)
    out[: len(x)] += x * (1 - wet)
    return out + y * wet * 2.2


def mixs(*xs):
    """sum signals of different lengths"""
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


# ------------------------------------------------------------------ sound sources
def whoosh(dur, lo=180, hi=3600, peak=0.55, body=0.5):
    """air rushing past: bands that swell one after the other (a sweep), plus a low body"""
    n = int(dur * SR)
    t = np.arange(n) / n
    x = rng.standard_normal(n)
    out = np.zeros(n)
    edges = np.geomspace(lo, hi, 7)
    for k in range(6):
        b = band(x, edges[k], edges[k + 1], 0.3)
        c = peak - 0.12 + 0.24 * k / 5           # high bands peak a little later
        w = 0.16 + 0.05 * (5 - k) / 5
        out += b * np.exp(-0.5 * ((t - c) / w) ** 2) * (1.0 - 0.08 * k)
    lowb = band(rng.standard_normal(n), 40, 160, 0.3) * np.exp(-0.5 * ((t - peak) / 0.22) ** 2) * body * 3
    return norm(out + lowb) * np.sin(np.pi * t) ** 0.35


def crunch(gain=1.0, dur=0.16):
    """one step in deep fresh snow: a granular squeak-crunch with a soft low compression"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    grains = np.zeros(n)
    k = rng.integers(0, n, 260)
    grains[k] = rng.standard_normal(260) * rng.exponential(1, 260)
    hi = band(grains, 1500, 7000)
    lo = band(rng.standard_normal(n), 250, 900)
    e = (1 - np.exp(-t / 0.006)) * np.exp(-t / 0.055)
    return norm(hi * e + 0.5 * lo * (1 - np.exp(-t / 0.01)) * np.exp(-t / 0.04)) * gain


def thump(f=105, decay=0.22, knock=0.5, gain=1.0, muffle=0.0):
    """a heavy step on boards; muffle > 0 = heard from the room below"""
    n = int((decay + 0.1) * SR)
    imp = np.zeros(n)
    imp[0] = 1.0
    imp[1:60] = rng.standard_normal(59) * np.exp(-np.arange(59) / 12) * 0.5
    x = reso(imp, f, decay) * 2 + reso(imp, f * 1.9, decay * 0.5) * 0.7 + reso(imp, 420, 0.06) * knock
    if muffle > 0:
        x = band(x, 30, 900 - 650 * muffle) + reso(imp, 62, decay * 1.8) * 1.5 * muffle
    return norm(x) * gain


def creak(dur, rate=(30, 75, 42), res=(620, 1150, 1720), gain=1.0, rough=0.35):
    """wood/hinge stick-slip: a pulse train with a wandering rate through wooden resonances"""
    n = int(dur * SR)
    t = np.arange(n) / n
    r = np.interp(t, np.linspace(0, 1, len(rate)), rate) * (1 + 0.15 * np.sin(2 * np.pi * t * 5.3))
    ph = np.cumsum(r / SR)
    pulses = np.zeros(n)
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    pulses[idx] = 1 + rough * rng.standard_normal(len(idx))
    x = sum(reso(pulses, f, 0.05) * (1.0 / (i + 1)) for i, f in enumerate(res))
    e = sm(0, 0.12, t) * (1 - sm(0.75, 1.0, t))
    return norm(x * e) * gain


def clink(gain=1.0):
    """the lantern's wire handle: a small inharmonic metal tick"""
    n = int(0.4 * SR)
    imp = np.zeros(n)
    imp[0] = 1
    x = reso(imp, 2350, 0.25) + 0.6 * reso(imp, 3610, 0.15) + 0.35 * reso(imp, 5120, 0.08) + 0.4 * reso(imp, 900, 0.05)
    return norm(x) * gain


def door_close(gain=1.0):
    n = int(0.9 * SR)
    imp = np.zeros(n)
    imp[0] = 1
    imp[1:200] = rng.standard_normal(199) * np.exp(-np.arange(199) / 40) * 0.4
    body = reso(imp, 82, 0.32) * 2.5 + reso(imp, 230, 0.12) + reso(imp, 520, 0.06) * 0.6
    latch = np.zeros(n)
    i = int(0.07 * SR)
    latch[i] = 1
    latch = reso(latch, 2600, 0.03) * 0.5 + reso(latch, 4100, 0.02) * 0.3
    return norm(body + latch) * gain


def boom(f0=70, f1=42, decay=1.2, gain=1.0):
    t = seg(decay * 1.3)
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / 0.15)) / SR
    x = np.sin(ph) * np.exp(-t * 6.91 / decay) * (1 - np.exp(-t / 0.004))
    puff = band(rng.standard_normal(len(t)), 120, 900) * np.exp(-t / 0.05) * 0.3
    return norm(x + puff) * gain


def riser(dur, gain=1.0):
    t = seg(dur)
    u = t / dur
    x = band(rng.standard_normal(len(t)), 2500, 9000) * u ** 2.5
    x += band(rng.standard_normal(len(t)), 400, 1600) * u ** 3 * 0.6
    return norm(x) * gain


def flutter(dur, gain=1.0):
    """the lamp guttering: a fast soft flutter of air and flame"""
    t = seg(dur)
    x = band(rng.standard_normal(len(t)), 120, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * 21 * t + 3 * np.sin(2 * np.pi * 5 * t)))
    return norm(x * np.sin(np.pi * t / dur) ** 0.6) * gain


def crackle(dur, gain=1.0, rate=9.0):
    """a hearth beyond a door: sparse pops and a soft low roar"""
    n = int(dur * SR)
    x = band(rng.standard_normal(n), 60, 500) * 0.25
    pops = np.zeros(n)
    k = rng.integers(0, n, int(rate * dur))
    pops[k] = rng.exponential(1, len(k))
    x += band(reso(pops, 1800, 0.01) + reso(pops, 3300, 0.006), 700, 7000)
    return norm(x) * gain


# ------------------------------------------------------------------ the bed (music stem)
def wind_bed():
    """loop-periodic wind: shaped noise (circular FFT) with gusts and whistles on periods that divide 52 s"""
    base = tilt(band(rng.standard_normal(N), 70, 6000, 0.35), -3.2)
    f = 1.0 / T
    gust = (0.62 + 0.2 * np.sin(2 * np.pi * 3 * f * tt + 0.4) + 0.12 * np.sin(2 * np.pi * 7 * f * tt + 1.9)
            + 0.08 * np.sin(2 * np.pi * 13 * f * tt + 4.0))
    whistle = np.zeros(N)
    for i, (fc, k, ph) in enumerate([(640, 5, 0.3), (820, 4, 2.1), (1010, 9, 4.4), (1240, 6, 1.0)]):
        nb = band(rng.standard_normal(N), fc * 0.97, fc * 1.03, 0.08)
        whistle += nb * np.clip(np.sin(2 * np.pi * k * f * tt + ph), 0, 1) ** 2
    out = norm(base) * gust + norm(whistle) * 0.16 * gust ** 2
    muffled = band(out, 40, 520, 0.4)
    return norm(out), norm(muffled)


def drone_voice(freq, amp_env, harm=(1, 0.5, 0.25, 0.12), det=0.0035, lfo=0.07):
    """every partial and the slow LFO do a whole number of cycles in 52 s, so the bed loops without a click"""
    x = np.zeros(N)
    for h, a in enumerate(harm, start=1):
        c = round(freq * h * T); k = max(1, round(det * freq * h * T))
        for cyc in (c - k, c + k):
            x += a * np.sin(2 * np.pi * cyc / T * tt + rng.uniform(0, 6.28))
    x *= 1 + 0.12 * np.sin(2 * np.pi * max(1, round(lfo * T)) / T * tt)
    return x * amp_env


def build_bed():
    wind_out, wind_in = wind_bed()
    # where the camera is: outdoors (wind full), indoors (wind through walls), the held silence after "Nobody."
    indoor = env_pts([(0, 0), (20.55, 0), (20.9, 1), (37.15, 1), (37.45, 0), (52, 0)])
    level = env_pts([(0, 0.85), (8.2, 0.85), (8.45, 1.0), (11.0, 1.0), (11.4, 0.85), (20.1, 0.85), (20.5, 1.0),
                     (26.8, 1.0), (27.05, 0.12), (28.6, 0.12), (28.95, 1.0), (37.3, 1.0), (37.6, 1.05), (41.0, 1.0),
                     (44.0, 0.9), (51.6, 0.85), (52, 0.85)])
    wind = (wind_out * (1 - indoor) + wind_in * indoor * 0.55) * level

    # the drone: D minor, cold, low; swells on the beats, out for "Nobody", a cluster on the fright
    D2, A2, F3, Eb3, A3, E4, D3 = 73.42, 110.0, 174.61, 155.56, 220.0, 329.63, 146.83
    lowE = env_pts([(0, 0.22), (2.1, 0.22), (2.5, 0.35), (3.6, 0.3), (6.6, 0.32), (7.4, 0.45), (8.0, 0.3), (11.0, 0.3),
                    (11.6, 0.38), (14.4, 0.42), (14.8, 0.6), (16.2, 0.45), (20.0, 0.4), (20.3, 0.65), (24.4, 0.6),
                    (26.4, 0.75), (26.95, 0.0), (28.8, 0.0), (29.2, 0.5), (32.3, 0.5), (32.5, 0.95), (34.8, 0.7),
                    (35.2, 0.45), (37.4, 0.5), (40.6, 0.85), (41.5, 0.9), (41.75, 0.15), (44.0, 0.25), (45.0, 0.4),
                    (49.9, 0.45), (51.0, 0.3), (52.0, 0.22)])
    fifth = env_pts([(0, 0.12), (8.3, 0.12), (8.8, 0.3), (11.0, 0.25), (16.0, 0.3), (20.3, 0.2), (26.9, 0.0),
                     (28.85, 0.0), (29.3, 0.18), (41.6, 0.25), (41.75, 0.0), (44.3, 0.0), (45.5, 0.3), (51.0, 0.2), (52, 0.12)])
    tense = env_pts([(0, 0.0), (20.1, 0.0), (20.6, 0.22), (24.4, 0.3), (26.7, 0.45), (26.95, 0.0), (32.4, 0.0), (32.5, 0.7),
                     (34.8, 0.4), (35.2, 0.15), (37.4, 0.0), (52, 0.0)])
    minor = env_pts([(0, 0.0), (11.4, 0.0), (12.5, 0.12), (16.2, 0.12), (20.1, 0.0), (28.85, 0.0), (29.6, 0.12),
                     (32.4, 0.12), (37.4, 0.0), (44.3, 0.0), (46.0, 0.16), (50.2, 0.18), (51.6, 0.05), (52, 0.0)])
    air = env_pts([(0, 0.0), (8.3, 0.0), (8.9, 0.1), (10.9, 0.1), (11.4, 0.0), (44.3, 0.0), (46.5, 0.12), (49.9, 0.16),
                   (51.2, 0.06), (52, 0.0)])
    drone = (drone_voice(D2, lowE) + drone_voice(A2, fifth, lfo=0.05) + drone_voice(Eb3, tense, harm=(1, 0.3), lfo=0.11)
             + drone_voice(F3, minor, harm=(1, 0.35)) + drone_voice(D3, minor * 0.8, harm=(1, 0.3))
             + drone_voice(A3, air, harm=(1, 0.2)) + drone_voice(E4, air * 0.7, harm=(1,)))
    drone = band(drone, 30, 1800, 0.4)

    # the watcher at the glass: a thin cold beating tone, high and very quiet
    glass = env_pts([(0, 0), (35.0, 0), (35.6, 0.06), (36.7, 0.08), (37.2, 0.0), (52, 0)])
    watcher = (np.sin(2 * np.pi * 1318.5 * tt) + np.sin(2 * np.pi * 1324.0 * tt)) * glass

    bed = norm(wind) * 0.55 + norm(drone) * 0.6 + watcher * 0.55
    # after the last question, one faint creak from the attic (in the bed: the sfx stem fades out over the last 0.6 s)
    cr = verb(band(creak(0.3, rate=(20, 40), res=(420, 820)), 60, 1200), 0.35, 0.4)
    cr = cr[: int(0.4 * SR)] * np.linspace(1, 0, int(0.4 * SR)) ** 1.5
    put(bed, 51.56, cr, 0.12)
    return bed


# ------------------------------------------------------------------ effects (sfx stem)
def build_sfx():
    fx = np.zeros(N)
    # A: the hook. The first print STAMPS in (heavy crunch + a low thud), the rest crunch in toward the door
    put(fx, 0.02, crunch(1.0, 0.22), 0.75)
    put(fx, 0.02, thump(70, 0.3, 0.2), 0.5)
    for k in range(10):
        put(fx, 0.3 + k * 0.088, crunch(1.0, 0.12), 0.34 - 0.012 * k)
    # GO IN. slams in, the back door slams shut, the whip round the gable, a gust over the untouched snow
    put(fx, 1.03, boom(78, 50, 0.55, 1.0), 0.5)
    put(fx, 1.5, door_close(), 0.75)
    put(fx, 1.9, whoosh(0.5, peak=0.55), 1.0)
    put(fx, 2.22, whoosh(1.7, lo=110, hi=1500, peak=0.3, body=0.95), 0.6)
    # NONE / COME / OUT: one low hit a word
    for t0, g in [(2.234, 0.5), (2.52, 0.45), (2.86, 0.6)]:
        put(fx, t0 - 0.01, boom(78, 50, 0.55, 1.0), g)
    # C/D: the two whips (down to the tree line, back to the farmstead)
    put(fx, 7.9, whoosh(0.62, peak=0.6), 1.0)
    put(fx, 10.93, whoosh(0.6, peak=0.62), 0.95)
    # D: the lantern lifts on "found them"
    put(fx, 14.58, clink(), 0.22)
    # E: snow steps, the time-compressed dash (a long whoosh), the arrival steps
    for t0 in (16.3, 16.55):
        put(fx, t0, crunch(), 0.32)
    put(fx, 16.52, whoosh(1.05, lo=150, hi=3000, peak=0.5, body=0.7), 0.75)
    for t0, g in [(17.5, 0.3), (17.78, 0.28), (18.05, 0.22)]:
        put(fx, t0, crunch(), g)
    # the neighbours' door: open (creak), the hearth inside while it is open, shut (thump + latch)
    put(fx, 16.88, creak(0.5, rate=(22, 48, 30), res=(480, 900, 1500)), 0.18)
    hearth = crackle(2.95) * env_pts([(0, 0), (0.25, 1), (2.55, 1), (2.9, 0)], seg(2.95))
    put(fx, 16.98, hearth, 0.07)
    put(fx, 19.52, creak(0.32, rate=(30, 55), res=(500, 950, 1600)), 0.1)
    put(fx, 19.84, door_close(), 0.55)
    # F: whip east, the rush through the barn, the footsteps overhead, the creak on "above him"
    put(fx, 19.82, whoosh(0.55, peak=0.55), 1.0)
    rush = whoosh(2.1, lo=120, hi=2200, peak=0.45, body=0.8)
    put(fx, 20.15, rush, 0.55)
    for t0, g in [(20.78, 0.6), (21.42, 0.55), (22.06, 0.5), (22.7, 0.45), (23.3, 0.42), (23.75, 0.46)]:
        put(fx, t0, verb(thump(96, 0.3, 0.3, 1.0, muffle=0.8), 0.6, 0.25), g)
    # each step shakes something loose: snow off the barn lintel, then dust sifting through the boards
    put(fx, 20.82, whoosh(0.9, lo=2500, hi=9000, peak=0.25, body=0.3), 0.12)
    for t0 in (21.45, 22.09, 22.73, 23.33, 23.78):
        put(fx, t0, whoosh(0.7, lo=3000, hi=10000, peak=0.2, body=0.25), 0.06)
    put(fx, 23.38, verb(creak(0.62, rate=(18, 46, 26), res=(380, 760, 1300), rough=0.5), 0.7, 0.3), 0.42)
    # G: the ladder rungs, the attic boards, the held silence after "Nobody."
    for t0 in (24.48, 24.8, 25.12):
        put(fx, t0, verb(mixs(thump(130, 0.18, 0.6), creak(0.18, rate=(40, 60), res=(700, 1300)) * 0.3), 0.9, 0.3), 0.35)
    for t0, g in [(25.62, 0.34), (26.12, 0.32), (26.62, 0.3), (27.08, 0.18)]:
        put(fx, t0, verb(thump(118, 0.2, 0.45), 1.1, 0.35), g)
    put(fx, 26.7, clink(), 0.08)
    # the silence after "Nobody." is not empty: a board gives somewhere in the dark, then one heavy step; the lantern gutters
    put(fx, 27.25, verb(creak(0.7, rate=(14, 30, 20), res=(330, 700, 1200), rough=0.6), 1.2, 0.45), 0.34)
    put(fx, 27.97, verb(thump(88, 0.32, 0.35, 1.0, muffle=0.3), 1.3, 0.4), 0.55)
    put(fx, 27.99, flutter(0.42), 0.3)
    put(fx, 28.3, riser(0.55), 0.14)
    # H: down through the hatch, the pan to the hook, the empty hook, the fright
    put(fx, 29.0, whoosh(0.7, lo=150, hi=2400, peak=0.55, body=0.4), 0.45)
    put(fx, 31.2, whoosh(0.6, lo=200, hi=2600, peak=0.6, body=0.2), 0.3)
    put(fx, 31.86, verb(thump(260, 0.06, 0.8, 1.0), 0.4, 0.2), 0.12)
    put(fx, 31.95, riser(0.5), 0.18)
    put(fx, 32.45, boom(64, 40, 1.6), 0.6)
    # I: the lamp gutters, the lens rushes the glass, out into the cold
    put(fx, 36.7, flutter(0.45), 0.25)
    # the figure at the window turns and walks off: heavy steps in the snow, muffled by the glass, then close as we pass him
    for t0, g in [(36.47, 0.3), (36.71, 0.34), (36.95, 0.3)]:
        put(fx, t0, band(crunch(1.0, 0.2), 90, 1600), g)
    put(fx, 37.33, crunch(1.0, 0.14), 0.2)
    put(fx, 36.62, whoosh(0.85, lo=160, hi=4000, peak=0.62, body=0.6), 0.85)
    # J: "dead", then the six windows go dark one by one, each a soft distant thud, a little lower each time
    put(fx, 41.08, boom(52, 34, 2.2), 0.5)
    for k, t0 in enumerate([41.95, 42.28, 42.61, 42.94, 43.27, 43.60]):
        put(fx, t0, verb(mixs(boom(88 - 5 * k, 50 - 3 * k, 0.6) * 0.8, clink() * 0.1), 1.3, 0.35), 0.42 - 0.025 * k)
    # K: the back door creeps open again as the camera dives back onto the first print (the loop)
    put(fx, 50.95, creak(0.85, rate=(12, 26, 18), res=(420, 820, 1400), rough=0.5), 0.14)
    return fx


if __name__ == '__main__':
    music_path, sfx_path = sys.argv[1], sys.argv[2]
    bed = build_bed()
    fx = build_sfx()
    fx[-int(0.15 * SR):] *= np.linspace(1, 0, int(0.15 * SR))
    sf.write(music_path, (norm(bed, 0.5)).astype(np.float32), SR, subtype='FLOAT')
    sf.write(sfx_path, (norm(fx, 0.5)).astype(np.float32), SR, subtype='FLOAT')
    print('bed', music_path, 'sfx', sfx_path, 'len', N / SR)
