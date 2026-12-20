"""Sound design for "How to keep a snowman alive in the desert": two stems for scripts/kit_mix.py (voice untouched).
  music = a warm drone and a sparse marimba/pluck motif (dry, documentary-comedy), loop-periodic over the 74 s film
  sfx   = wind bed + every action on the picture (whips, slams, clangs, drips, panels, chimes, the storm, the camel ...)
Times are seconds on the video clock (src/tr/story.ts). python3 scripts/sound.py public/music.wav public/sfx.wav"""
import sys
import numpy as np
import soundfile as sf
from scipy.signal import lfilter

import re, pathlib
SR = 48000; T = float(re.search(r'TOTAL = ([0-9.]+)', (pathlib.Path(__file__).resolve().parent.parent / 'src/tr/vo.ts').read_text()).group(1)); N = int(T * SR); rng = np.random.default_rng(45)
tt = np.arange(N) / SR

def sm(a, b, x): u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def lp(x, fc): a = np.exp(-2 * np.pi * fc / SR); return lfilter([1 - a], [1, -a], x)
def hp(x, fc): return x - lp(x, fc)
def bp(x, lo, hi): return lp(hp(x, lo), hi)
def noise(n): return rng.standard_normal(n)
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def add(buf, t0, x, g=1.0):
    i = int(t0 * SR)
    if i >= N or i + len(x) <= 0: return
    j = min(N, i + len(x)); buf[i:j] += g * x[: j - i]
def tone(f, n, a=0.003, d=0.2, harm=(1,), amp=None):
    t = np.arange(n) / SR; amp = amp or [1 / (k + 1) for k in range(len(harm))]
    return sum(c * np.sin(2 * np.pi * f * h * t) for h, c in zip(harm, amp)) * env(n, a, d)
def sweep(f0, f1, n, d=0.3):
    t = np.arange(n) / SR; f = f0 * (f1 / f0) ** (t / (n / SR)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, d)
def mel(semi): return 220 * 2 ** (semi / 12)

# ---------------------------------------------------------------- the picture's timings
WHIPS = [1.9, 8.9, 11.62, 13.7, 15.72, 17.45, 23.28, 27.28, 31.12, 35.55, 37.5, 41.38, 42.95, 46.3, 48.35, 49.02, 52.58, 53.92, 58.28, 60.02, 60.42, 62.38]
SLAMS = [0.40, 11.68, 16.78, 22.36, 28.28, 37.68, 46.74, 53.2, 58.58, 70.74]
PANELS = [31.55, 31.95, 32.35, 32.75, 33.1, 33.45]
TICKS = [63.20, 63.95, 64.69, 65.49, 66.34, 67.5]

sfx = np.zeros(N); music = np.zeros(N)

# wind bed: always there, a gust in the sandstorm, almost gone in the silence after it, calm at night
w = bp(noise(N), 150, 1400); w = w / np.abs(w).max()
gust = 0.5 + 0.5 * np.sin(2 * np.pi * tt / 9.3) * np.sin(2 * np.pi * tt / 5.1 + 1)
lvl = 0.10 + 0.05 * gust
lvl = lvl * (1 - 0.6 * sm(40.0, 41.5, tt) * (1 - sm(43.0, 44.0, tt)))
storm = sm(46.3, 47.6, tt) * (1 - sm(47.92, 48.05, tt))
lvl = lvl + 0.5 * storm; lvl = lvl * (1 - 0.9 * sm(48.1, 48.2, tt) * (1 - sm(48.9, 49.5, tt)))
sfx += w * lvl
# a distant dry high note of heat: thin noise on the hook
sfx += 0.015 * hp(noise(N), 3000) * (tt < 2.6)

# whooshes on every whip cut
for t0 in WHIPS:
    n = int(0.45 * SR); x = bp(noise(n), 300, 4500) * np.sin(np.pi * np.arange(n) / n) ** 2
    add(sfx, t0 - 0.15, x, 0.9)
# slams: a low boom plus a short click
for t0 in SLAMS:
    n = int(1.1 * SR); add(sfx, t0, sweep(110, 38, n, 0.35), 1.0); add(sfx, t0, hp(noise(int(0.05 * SR)), 1500) * env(int(0.05 * SR), 0.001, 0.015), 0.5)

# 1: shovel, snowballs, the truck
add(sfx, 5.4, tone(130, int(0.25 * SR), 0.002, 0.07, (1, 2.3, 3.7)), 0.9)
for t0, d in [(6.95, 0.7), (7.3, 0.65), (7.7, 0.5)]: add(sfx, t0, bp(noise(int(d * SR)), 500, 3000) * np.sin(np.linspace(0, np.pi * 4, int(d * SR))) ** 2, 0.25)
for t0 in (8.2, 8.5, 8.85): add(sfx, t0, tone(90, int(0.2 * SR), 0.002, 0.06), 0.7)
for k in range(int(1.7 / 0.5)): add(sfx, 8.9 + k * 0.5, tone(1000, int(0.22 * SR), 0.002, 0.2), 0.18)
add(sfx, 10.45, sweep(180, 260, int(0.5 * SR), 0.5), 0.3)
add(sfx, 10.6, lp(noise(int(1.0 * SR)), 500) * env(int(1.0 * SR), 0.05, 0.5), 0.9)
# 3: melt drips, plop
for k, t0 in enumerate(np.arange(12.0, 13.4, 0.23)): add(sfx, t0, sweep(900 + 150 * (k % 3), 420, int(0.08 * SR), 0.03), 0.3)
add(sfx, 13.0, sweep(300, 120, int(0.25 * SR), 0.08), 0.8)
# 4: freezer clangs, the hum
for t0, g in [(14.2, 0.7), (14.5, 0.7), (14.55, 0.5), (14.92, 0.9), (15.32, 1.0)]:
    n = int(0.9 * SR); add(sfx, t0, tone(210 * (1 + 0.1 * (g > 0.8)), n, 0.002, 0.18, (1, 2.76, 5.4, 8.9), [1, 0.6, 0.4, 0.2]) + 0.3 * hp(noise(n), 2000) * env(n, 0.001, 0.02), 0.6 * g)
hum = np.sin(2 * np.pi * 100 * tt) + 0.5 * np.sin(2 * np.pi * 200 * tt + 0.7)
hum_lvl = sm(15.35, 16.0, tt) * (1 - sm(40.0, 40.9, tt)) + sm(41.65, 42.1, tt)
hum_lvl = hum_lvl * (1 - 0.8 * sm(46.3, 46.5, tt) * (1 - sm(48.4, 49.0, tt)))
sfx += hum * 0.05 * hum_lvl
add(sfx, 15.35, sweep(80, 400, int(0.7 * SR), 0.6), 0.25)
# 5: knocks
for t0 in (16.45, 16.75): add(sfx, t0, tone(160, int(0.3 * SR), 0.002, 0.08, (1, 2.1)), 0.8)
# 6: glass slide + thunk
add(sfx, 17.9, bp(noise(int(0.7 * SR)), 1500, 6000) * np.sin(np.linspace(0, np.pi, int(0.7 * SR))), 0.25)
add(sfx, 18.55, tone(240, int(0.35 * SR), 0.002, 0.08, (1, 1.9)), 0.9)
# 7: sizzle, drips, boing
add(sfx, 20.4, hp(noise(int(2.2 * SR)), 5000) * np.sin(np.linspace(0, np.pi, int(2.2 * SR))), 0.18)
for t0 in (21.0, 21.6, 22.3): add(sfx, t0, sweep(900, 450, int(0.08 * SR), 0.03), 0.3)
add(sfx, 21.5, sweep(200, 700, int(0.4 * SR), 0.2) * (1 + 0.4 * np.sin(np.arange(int(0.4 * SR)) / SR * 50)), 0.4)
# 8: squeegee squeak, the bounce "ting"
for t0 in np.arange(23.8, 25.4, 0.4): add(sfx, t0, sweep(1800, 2600, int(0.3 * SR), 0.2) * 0.4, 0.2)
add(sfx, 25.6, tone(2400, int(0.8 * SR), 0.002, 0.35, (1, 2.4)), 0.4)
# 9: plug, bonk, tumbleweed wind
add(sfx, 27.85, tone(140, int(0.2 * SR), 0.002, 0.05, (1, 2)), 0.9); add(sfx, 28.0, tone(700, int(0.12 * SR), 0.001, 0.03), 0.3)
add(sfx, 30.92, tone(110, int(0.5 * SR), 0.004, 0.18), 0.9)
# 10: panel clicks, the chime on the freeze, ice crackle
for k, t0 in enumerate(PANELS): add(sfx, t0, tone(1400, int(0.12 * SR), 0.001, 0.025, (1, 1.5)) + tone(180, int(0.12 * SR), 0.001, 0.05), 0.5)
add(sfx, 34.4, sweep(120, 700, int(0.5 * SR), 0.4), 0.3)
for k in range(14): add(sfx, 36.5 + k * 0.05 + rng.random() * 0.1, hp(noise(int(0.015 * SR)), 4000) * env(int(0.015 * SR), 0.001, 0.004), 0.6)
for k, f in enumerate([mel(12), mel(16), mel(19), mel(24)]): add(sfx, 36.8 + k * 0.09, tone(f * 2, int(1.0 * SR), 0.004, 0.4, (1, 2, 3), [1, 0.3, 0.1]), 0.25)
# 11: power-down whine, soft thud at the dark
add(sfx, 40.0, sweep(900, 70, int(1.0 * SR), 0.9), 0.35); add(sfx, 40.95, tone(70, int(0.5 * SR), 0.004, 0.15), 0.8)
# 12: battery bleeps rising, the snore
for k in range(8): add(sfx, 43.3 + k * 0.15, tone(mel(10 + k * 2) * 2, int(0.12 * SR), 0.002, 0.05), 0.22)
add(sfx, 41.7, sweep(200, 1200, int(0.3 * SR), 0.2), 0.3)
for t0 in (44.9, 45.6): n = int(0.7 * SR); add(sfx, t0, lp(noise(n), 400) * np.sin(np.linspace(0, np.pi, n)) ** 2, 0.5); add(sfx, t0 + 0.7, lp(noise(n), 250) * np.sin(np.linspace(0, np.pi, n)) ** 2, 0.4)
# 13: the hit, then one grain trickle
add(sfx, 47.92, lp(noise(int(1.0 * SR)), 900) * env(int(1.0 * SR), 0.01, 0.35), 1.2)
for k in range(30): add(sfx, 48.6 + k * 0.03 + rng.random() * 0.02, hp(noise(int(0.01 * SR)), 5000) * env(int(0.01 * SR), 0.001, 0.003), 0.15)
# 14: shovel scrapes, lid clack, sand slide
for t0 in np.arange(49.15, 50.0, 0.18): add(sfx, t0, bp(noise(int(0.14 * SR)), 800, 4000) * env(int(0.14 * SR), 0.01, 0.06), 0.4)
add(sfx, 50.66, tone(260, int(0.4 * SR), 0.002, 0.07, (1, 2.4, 4.1)), 1.0)
add(sfx, 50.9, bp(noise(int(1.1 * SR)), 1500, 7000) * np.sin(np.linspace(0, np.pi, int(1.1 * SR))), 0.3)
# 15-16: drip in the silence, stones, carrot, chime
add(sfx, 53.55, sweep(1000, 500, int(0.1 * SR), 0.03), 0.4)
for t0 in (54.75, 54.95, 55.2, 55.3, 55.4, 55.5, 55.6): add(sfx, t0, tone(2100 + 200 * (t0 * 7 % 3), int(0.06 * SR), 0.001, 0.015, (1, 2.3)), 0.4)
add(sfx, 56.05, tone(120, int(0.3 * SR), 0.002, 0.07), 1.0)
for k, f in enumerate([mel(12), mel(19), mel(24)]): add(sfx, 57.5 + k * 0.1, tone(f * 2, int(1.2 * SR), 0.004, 0.5, (1, 2), [1, 0.2]), 0.3)
# 17-18: the camel: gasp, chomp, squeak, ptoo, groan
add(sfx, 59.85, hp(noise(int(0.3 * SR)), 1200) * env(int(0.3 * SR), 0.05, 0.12), 0.3)
add(sfx, 59.88, lp(noise(int(0.25 * SR)), 1800) * env(int(0.25 * SR), 0.001, 0.05) + tone(100, int(0.25 * SR), 0.001, 0.06), 1.0)
for t0 in np.arange(59.95, 60.5, 0.13): add(sfx, t0, bp(noise(int(0.08 * SR)), 300, 1500) * env(int(0.08 * SR), 0.002, 0.03), 0.3)
add(sfx, 61.3, sweep(1600, 2300, int(0.25 * SR), 0.15), 0.3); add(sfx, 62.1, bp(noise(int(0.12 * SR)), 600, 3500) * env(int(0.12 * SR), 0.002, 0.04), 0.7)
add(sfx, 62.3, sweep(200, 90, int(0.7 * SR), 0.5) * (1 + 0.3 * np.sin(np.arange(int(0.7 * SR)) / SR * 40)), 0.5)
# 19: tick dings, each a semitone higher, then the chord on the face
for k, t0 in enumerate(TICKS): add(sfx, t0, tone(mel(24 + k) * 2, int(0.6 * SR), 0.002, 0.25, (1, 2.01, 3), [1, 0.3, 0.1]), 0.4)
for f in (mel(12), mel(16), mel(19), mel(24)): add(sfx, 67.94, tone(f * 2, int(1.6 * SR), 0.01, 0.7, (1, 2), [1, 0.25]), 0.22)
# 20: victory chime, confetti, wind-down
for k, f in enumerate([mel(12), mel(16), mel(19), mel(24), mel(28)]): add(sfx, 68.75 + 0.07 * k, tone(f * 2, int(1.4 * SR), 0.004, 0.5, (1, 2), [1, 0.2]), 0.18)
add(sfx, 70.74, tone(mel(31) * 2, int(1.5 * SR), 0.003, 0.6, (1, 2), [1, 0.25]), 0.3)
for k in range(40): add(sfx, 70.8 + rng.random() * 1.4, hp(noise(int(0.02 * SR)), 6000) * env(int(0.02 * SR), 0.002, 0.006), 0.12)
add(sfx, 0.3, tone(mel(31) * 2, int(1.2 * SR), 0.003, 0.5, (1, 2), [1, 0.25]), 0.3)
for k in range(30): add(sfx, 0.4 + rng.random() * 1.2, hp(noise(int(0.02 * SR)), 6000) * env(int(0.02 * SR), 0.002, 0.006), 0.12)
sfx *= 1 - sm(73.4, 73.95, tt) * 0.5

# ---------------------------------------------------------------- music: drone + sparse marimba, periodic over the loop
drone = (np.sin(2 * np.pi * 55 * tt) + 0.6 * np.sin(2 * np.pi * 82.4 * tt + 0.4 * np.sin(2 * np.pi * tt / 7)) + 0.3 * np.sin(2 * np.pi * 110 * tt)) * (0.7 + 0.3 * np.sin(2 * np.pi * tt / 37))
music += drone * 0.5 * (1 - sm(40.0, 41.0, tt) * (1 - sm(43.0, 44.0, tt)) * 0.5)
scale = [0, 3, 5, 7, 10, 12, 15, 17, 19]
t = 0.5; k = 0
while t < 72:
    if 46.3 < t < 49.0 or 52.7 < t < 53.8: t += 0.5; continue
    note = scale[(k * 5 + int(t)) % len(scale)]
    n = int(0.9 * SR)
    add(music, t, tone(mel(note), n, 0.003, 0.22, (1, 3.9, 9.2), [1, 0.35, 0.1]), 0.6 if (k % 4) else 0.9)
    t += [0.75, 0.75, 1.5, 0.75, 1.0][k % 5]; k += 1
music *= 1 - sm(72.5, 73.9, tt)
sf.write(sys.argv[1], music / (np.abs(music).max() + 1e-9) * 0.8, SR); sf.write(sys.argv[2], sfx / (np.abs(sfx).max() + 1e-9) * 0.8, SR)
print('wrote', sys.argv[1], sys.argv[2])
