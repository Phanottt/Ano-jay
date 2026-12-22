"""Sound design for "How to Imprison an Alien": two stems for scripts/kit_mix.py (voice untouched).
  music = a soft pad with a plucked bass and marimba bounce (comedy), loop-periodic over the film
  sfx   = room hum plus every action on the picture
Times are seconds on the video clock (src/tr/story.ts). python3 scripts/sound.py public/music.wav public/sfx.wav"""
import sys, re, pathlib
import numpy as np
import soundfile as sf
from scipy.signal import lfilter

SR = 48000
T = float(re.search(r'TOTAL = ([0-9.]+)', (pathlib.Path(__file__).resolve().parent.parent / 'src/tr/vo.ts').read_text()).group(1))
N = int(T * SR); rng = np.random.default_rng(71)
tt = np.arange(N) / SR

def sm(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def lp(x, fc): a = np.exp(-2 * np.pi * fc / SR); return lfilter([1 - a], [1, -a], x)
def hp(x, fc): return x - lp(x, fc)
def bp(x, lo, hi): return lp(hp(x, lo), hi)
def S(d): return int(d * SR)
def noise(d): return rng.standard_normal(S(d))
def env(d, a, dec): t = np.arange(S(d)) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / dec)
def arc(d, p=1): return np.sin(np.pi * np.arange(S(d)) / S(d)) ** p
def add(buf, t0, x, g=1.0, wrap=False):
    i = int(t0 * SR)
    if wrap:
        np.add.at(buf, (np.arange(len(x)) + i) % N, g * x); return
    if i >= N: return
    j = min(N, i + len(x)); buf[i:j] += g * x[: j - i]
def tone(f, d, a=0.003, dec=0.2, harm=(1,), amp=None):
    t = np.arange(S(d)) / SR; amp = amp or [1 / (k + 1) for k in range(len(harm))]
    return sum(c * np.sin(2 * np.pi * f * h * t) for h, c in zip(harm, amp)) * env(d, a, dec)
def sweep(f0, f1, d, dec=0.3, vib=0.0, rate=12):
    t = np.arange(S(d)) / SR; f = f0 * (f1 / f0) ** (t / d) * (1 + vib * np.sin(2 * np.pi * rate * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(d, 0.004, dec) * np.minimum(1, (d - t) / 0.01)
def mel(semi): return 220 * 2 ** (semi / 12)

sfx = np.zeros(N); music = np.zeros(N)

# ---------------- building blocks
def click(t0, g=0.5, f=1800): add(sfx, t0, hp(noise(0.03), f) * env(0.03, 0.001, 0.008), g)
def thud(t0, g=0.9, f=95): add(sfx, t0, sweep(f * 1.6, f * 0.6, 0.35, 0.09), g); add(sfx, t0, lp(noise(0.12), 700) * env(0.12, 0.002, 0.03), g)
def clink(t0, g=0.4, f=2100): add(sfx, t0, tone(f, 0.5, 0.001, 0.1, (1, 2.76, 4.2), [1, 0.5, 0.25]), g)
def squeak(t0, d=0.3, f=900, g=0.25): add(sfx, t0, sweep(f, f * 1.5, d, d, 0.04, 23), g)
def pop(t0, g=0.8): add(sfx, t0, sweep(250, 900, 0.09, 0.04), g)
def whoosh(t0, d=0.4, g=0.5): add(sfx, t0, bp(noise(d), 300, 3500) * arc(d, 2), g)
def keys(t0, g=0.3):
    for k in range(7): clink(t0 + k * 0.045 + rng.random() * 0.02, g * (0.6 + 0.4 * rng.random()), 2600 + 900 * rng.random())
def motor(t0, t1, g=0.16):
    d = t1 - t0; t = np.arange(S(d)) / SR
    x = (np.sign(np.sin(2 * np.pi * 85 * t)) * 0.4 + np.sin(2 * np.pi * 170 * t) + 0.5 * bp(noise(d), 800, 2500))
    add(sfx, t0, lp(x, 1400) * np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.12), g); click(t1 - 0.03, 0.4, 900)
def boing(t0, f=260, g=0.3): add(sfx, t0, sweep(f, f * 1.8, 0.22, 0.1, 0.08, 17), g)
def patter(t0, t1, step=0.23, g=0.35):
    for t in np.arange(t0, t1, step): add(sfx, t, lp(noise(0.06), 900) * env(0.06, 0.002, 0.018), g)

# ---------------- room hum
air = bp(noise(T), 120, 900); air /= np.abs(air).max()
hum = np.sin(2 * np.pi * 60 * tt) * 0.5 + np.sin(2 * np.pi * 120 * tt) * 0.25
sfx += 0.05 * air + 0.018 * hum

# ---------------- L1-L3: the jar
squeak(0.05, 0.35, 700); squeak(0.55, 0.3, 780, 0.18); pop(1.6); boing(1.65, 340)
whoosh(2.75, 0.6, 0.25); patter(3.0, 4.3, 0.26, 0.2); boing(4.0, 300, 0.25)
clink(4.82, 0.5, 1500); squeak(4.9, 0.28, 650); clink(5.2, 0.45, 1700); thud(5.2, 0.35, 150)
# three strips of tape
for t0 in (5.98, 6.42, 6.86): add(sfx, t0, bp(noise(0.36), 1200, 6000) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 55 * np.arange(S(0.36)) / SR))) * arc(0.36, 0.5), 0.3)
# melt: slurps, then plop
for k, t0 in enumerate(np.arange(7.5, 8.95, 0.21)): add(sfx, t0, sweep(500 + 90 * (k % 3), 190, 0.16, 0.07, 0.12, 25), 0.3)
add(sfx, 9.1, sweep(320, 110, 0.25, 0.08), 0.9)
# ---------------- L5: welded box
motor(9.42, 10.02); motor(9.78, 10.38); thud(10.38, 1.0, 80); clink(10.4, 0.3, 700); boing(10.55, 220)
crackle = hp(noise(0.55), 3500) * (lp(np.abs(noise(0.55)), 60) > 0.82) * arc(0.55, 0.3)
add(sfx, 11.0, crackle, 0.5); add(sfx, 11.0, bp(noise(0.55), 2000, 7000) * arc(0.55, 0.4), 0.18)
# ---------------- L6: out of the keyhole
add(sfx, 12.4, sweep(1300, 2100, 0.6, 0.6, 0.05, 19), 0.18); pop(13.1, 1.0); boing(13.15, 250, 0.25); keys(13.75)
# ---------------- L7-L8: water tank
motor(14.3, 14.8); motor(14.55, 15.1)
w = bp(noise(1.15), 300, 2600) * arc(1.15, 0.5) * (1 + 0.3 * np.sin(2 * np.pi * 7 * np.arange(S(1.15)) / SR)); add(sfx, 14.95, w, 0.35)
for t0 in (16.1, 16.22, 16.34, 16.46):
    for k in range(4): click(t0 + k * 0.022, 0.35, 1200)
for t0 in np.arange(16.8, 18.0, 0.3):
    add(sfx, t0, bp(noise(0.22), 500, 2000) * arc(0.22) * (1 + np.sin(2 * np.pi * 38 * np.arange(S(0.22)) / SR)), 0.25); add(sfx, t0 + 0.04, sweep(280, 640, 0.14, 0.1), 0.14)
add(sfx, 18.2, sweep(150, 75, 0.45, 0.3, 0.22, 31) + 0.25 * lp(noise(0.45), 600) * arc(0.45), 0.8)
# ---------------- L9: laser ring
motor(19.36, 19.9); motor(19.75, 20.2); thud(20.2, 0.6, 130); clink(20.21, 0.35, 900)
for i in range(6):
    add(sfx, 20.33 + 0.12 * i, sweep(mel(19 + 2 * i) * 2, mel(19 + 2 * i), 0.18, 0.07) + 0.3 * sweep(mel(31 + 2 * i), mel(31 + 2 * i), 0.18, 0.06), 0.3)
d = 3.6; t = np.arange(S(d)) / SR
add(sfx, 20.5, (np.sin(2 * np.pi * 430 * t) + np.sin(2 * np.pi * 437 * t)) * np.minimum(1, t / 0.2) * np.minimum(1, (d - t) / 0.3), 0.022)
# skipping the beam, whistling
for t0 in (22.22, 22.67, 23.12): whoosh(t0 - 0.16, 0.34, 0.45); boing(t0, 300, 0.15)
for t0, f, d in [(22.0, 24, 0.2), (22.25, 28, 0.2), (22.5, 31, 0.28), (22.85, 28, 0.2), (23.1, 26, 0.2), (23.35, 31, 0.4)]:
    add(sfx, t0, sweep(mel(f) * 2, mel(f) * 2.02, d, d, 0.012, 7) * arc(d, 0.3), 0.14)
# ---------------- L11-L12: freezer
motor(24.15, 24.6); motor(24.4, 24.85); thud(24.85, 0.8, 90); thud(25.2, 0.7, 140); click(25.22, 0.6, 700)
for k in range(30): click(25.25 + rng.random() * 0.75, 0.15 + 0.2 * rng.random(), 4500)
squeak(26.15, 0.45, 300, 0.2)
add(sfx, 26.9, bp(noise(1.4), 3000, 9000) * arc(1.4, 0.4), 0.16); clink(28.3, 0.3, 1100); thud(28.3, 0.9, 170)
# ---------------- L13-L14: magnet chamber
motor(28.8, 29.35); motor(29.15, 29.8)
d = 4.1; t = np.arange(S(d)) / SR
add(sfx, 29.8, (np.sin(2 * np.pi * 100 * t) + 0.6 * np.sin(2 * np.pi * 200 * t) + 0.3 * np.sin(2 * np.pi * 301 * t)) * (0.8 + 0.2 * np.sin(2 * np.pi * 3 * t)) * np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3), 0.07)
keys(31.9, 0.35); whoosh(31.85, 0.4, 0.3); clink(33.0, 0.5, 2900); clink(33.14, 0.45, 3400)
# ---------------- L15-L16: the room
motor(33.95, 34.5); motor(34.3, 35.0); thud(35.0, 1.0, 70)
add(sfx, 35.4, lp(noise(0.4), 500) * env(0.4, 0.04, 0.12), 0.8)
for k, f in enumerate([16, 19, 23, 28]): add(sfx, 36.06 + 0.11 * k, tone(mel(f) * 2, 0.45, 0.003, 0.14, (1, 2), [1, 0.2]), 0.2)
for t0 in (36.7, 37.05, 37.33): boing(t0 - 0.03, 280, 0.16)
add(sfx, 37.35, lp(noise(0.5), 600) * env(0.5, 0.02, 0.14), 0.7)
add(sfx, 38.2, lp(noise(0.9), 450) * arc(0.9, 2), 0.7); add(sfx, 38.25, sweep(190, 120, 0.7, 0.5), 0.12)
squeak(39.0, 0.3, 320, 0.14); thud(39.3, 0.6, 140); click(39.32, 0.7, 800); click(39.8, 0.8, 1000); clink(39.82, 0.4, 600)
# ---------------- L17: five ticks, a semitone higher each
for k, t0 in enumerate((40.59, 41.28, 41.94, 42.54, 43.30)):
    add(sfx, t0, tone(mel(24 + k) * 2, 0.6, 0.002, 0.2, (1, 2.01, 3), [1, 0.3, 0.1]), 0.35); click(t0, 0.4, 2500)
whoosh(43.8, 0.9, 0.2)
# ---------------- L18 and the loop
add(sfx, 45.75, sweep(mel(12), mel(12), 0.25, 0.3), 0.3); add(sfx, 46.02, sweep(mel(8), mel(7), 0.55, 0.4, 0.015, 6), 0.3)
motor(46.25, 46.95); motor(46.65, 47.25); whoosh(47.35, 0.55, 0.5); thud(47.9, 0.9, 110); clink(47.92, 0.35, 1400)
clink(48.14, 0.5, 1700); squeak(48.18, 0.3, 700, 0.22)
# page-turn clacks of the escape counter
for a in (6.58, 8.95, 11.05, 13.85, 16.05, 19.0, 21.0, 23.9, 25.45, 28.4, 30.45, 33.55, 36.4, 38.33, 46.6):
    click(a, 0.45, 1000); click(a + 0.12, 0.6, 1600)

# ---------------- music: whole number of bars in T, tails wrap, so the loop is seamless
bars = max(1, round(T / 2.0)); beat = T / (bars * 4)
chords = [(0, 3, 7), (0, 3, 7), (-4, 0, 3), (-5, -1, 2)]
for b in range(bars):
    c = chords[b % 4]; t0 = b * 4 * beat
    for s in c:
        d = 4 * beat + 0.5; t = np.arange(S(d)) / SR
        add(music, t0, np.sin(2 * np.pi * mel(s) * t) * sm(0, 0.5, t) * (1 - sm(d - 0.5, d, t)), 0.10, wrap=True)
    for k, s in ((0, c[0]), (2, c[2] - 12)):
        add(music, t0 + k * beat, tone(mel(s - 12), 0.5, 0.004, 0.16, (1, 2), [1, 0.3]), 0.55, wrap=True)
    pat = [(1, 1), (1.5, 2), (3, 0), (3.5, 1)] if b % 2 == 0 else [(1, 2), (3, 1), (3.5, 0)]
    for k, i in pat:
        add(music, t0 + k * beat, tone(mel(c[i] + 12), 0.45, 0.002, 0.11, (1, 3.9), [1, 0.25]), 0.32, wrap=True)
music *= 1 - 0.5 * sm(45.4, 45.8, tt) * (1 - sm(46.6, 47.4, tt))

sf.write(sys.argv[1], music / (np.abs(music).max() + 1e-9) * 0.8, SR); sf.write(sys.argv[2], sfx / (np.abs(sfx).max() + 1e-9) * 0.8, SR)
print('wrote', sys.argv[1], sys.argv[2])
