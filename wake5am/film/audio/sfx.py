# Synthesised SFX + music bed for "How to Wake Up at 5 AM" (numpy only). Cue times come from the real word times.
import numpy as np, wave, sys
SR = 48000; DUR = 55.0; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)
def add(t, x, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(x) < 0: return
    a = max(0, -i); x = x[a:]; i = max(i, 0); n = min(len(x), N - i)
    L[i:i+n] += x[:n] * g * (1 - max(pan, 0)); R[i:i+n] += x[:n] * g * (1 + min(pan, 0))
def env(n, a=0.005, d=0.2, p=2.0):
    t = np.arange(n) / SR; e = np.minimum(t / max(a, 1e-4), 1) * np.exp(-t / d * p); return e
def tone(f, dur, a=0.003, d=None, wave_='sin'):
    n = int(dur * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(np.full(n, f) if np.isscalar(f) else f) / SR
    y = np.sin(ph) if wave_ == 'sin' else np.sign(np.sin(ph)) * 0.6 if wave_ == 'sq' else 2 * ((ph / (2*np.pi)) % 1) - 1
    return y * env(n, a, d or dur / 3)
def noise(dur, a=0.002, d=None, lp=None, hp=None):
    n = int(dur * SR); y = rng.standard_normal(n)
    if lp: y = lowpass(y, lp)
    if hp: y = y - lowpass(y, hp)
    return y * env(n, a, d or dur / 3)
def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y
def lp_fast(x, fc):  # one-pole via cumulative trick (faster for long arrays)
    from numpy.fft import rfft, irfft
    X = rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return irfft(X / (1 + 1j * f / fc), len(x))
def bell(f=1500, dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    y = sum(np.sin(2 * np.pi * f * m * t) * a * np.exp(-t * dc) for m, a, dc in [(1, 1, 9), (2.76, .6, 13), (5.4, .35, 22), (8.9, .2, 30)])
    return y * np.minimum(t / 0.001, 1)
def ring(t0, t1, g=0.5, f=1500, rate=18):
    t = t0
    while t < t1:
        add(t, bell(f, 0.09) , g, 0); t += 1.0 / rate
def whoosh(t, dur=0.5, g=0.5, up=True):
    n = int(dur * SR); y = rng.standard_normal(n); y = lp_fast(y, 6000) - lp_fast(y, 300)
    e = np.sin(np.linspace(0, np.pi, n)) ** 2
    sw = np.linspace(0.3, 1, n) if up else np.linspace(1, 0.3, n)
    add(t, y * e * sw, g * 0.6)
def thump(t, g=0.7, f=70):
    n = int(0.25 * SR); tt = np.arange(n) / SR; fr = f * np.exp(-tt * 14) + 40
    add(t, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 14), g)
    add(t, noise(0.06, d=0.02, lp=1500), g * 0.3)
def slap(t, g=0.6):
    add(t, noise(0.08, d=0.02, hp=500, lp=4000) * 1.5, g); add(t, tone(180, 0.1, d=0.03), g * 0.6)
def tick(t, g=0.4, f=1800):
    add(t, tone(f, 0.03, d=0.008), g)
def step(t, g=0.35, pan=0):
    add(t, noise(0.09, d=0.03, lp=900) * 1.2, g, pan)
def pop(t, f, g=0.45):
    n = int(0.09 * SR); tt = np.arange(n) / SR; fr = f * (1 + 1.2 * np.exp(-tt * 40))
    add(t, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 38), g)
def ding(t, f, g=0.35):
    n = int(0.5 * SR); tt = np.arange(n) / SR
    add(t, (np.sin(2*np.pi*f*tt) + .3*np.sin(2*np.pi*f*2*tt)) * np.exp(-tt * 7) * np.minimum(tt / 0.002, 1), g)
def snore(t, g=0.18):
    n = int(1.2 * SR); tt = np.arange(n) / SR; y = rng.standard_normal(n); y = lp_fast(y, 500)
    e = np.sin(np.pi * np.clip(tt / 0.9, 0, 1)) ** 2 * (1 + 0.5 * np.sin(2 * np.pi * 28 * tt))
    add(t, y * e * 3, g)
def crow(t, g=0.5, dur=0.9):
    n = int(dur * SR); tt = np.arange(n) / SR
    f = 520 + 380 * np.sin(np.pi * np.clip(tt / 0.25, 0, 1)) - 260 * np.clip((tt - 0.4) / 0.5, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(np.sin(ph * k) / k for k in (1, 2, 3, 4)) * (0.8 + 0.4 * np.sin(2*np.pi*14*tt))
    add(t, y * np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 0.5 * 0.5, g)
def tuba(t, dur=0.45, g=0.55, f=87):
    n = int(dur * SR); tt = np.arange(n) / SR; ph = 2 * np.pi * f * tt
    y = sum(np.sin(ph * k + k) / k ** 0.7 for k in range(1, 9)); y = lp_fast(y, 1400)
    add(t, y * env(n, 0.03, dur, 1.2) * 0.5, g)
def cymbal(t, g=0.4, dur=1.0):
    add(t, noise(dur, a=0.001, d=dur / 3, hp=3500) * 1.2, g)
def drum(t, g=0.6):
    n = int(0.3 * SR); tt = np.arange(n) / SR; fr = 100 * np.exp(-tt * 9) + 45
    add(t, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 9), g); add(t, noise(0.03, d=0.01, lp=2500), g * .35)
def hiss(t0, t1, g=0.2, fade=0.3):
    n = int((t1 - t0) * SR); y = rng.standard_normal(n); y = lp_fast(y, 9000) - lp_fast(y, 1500)
    e = np.minimum(np.arange(n) / (fade * SR), 1) * np.minimum((n - np.arange(n)) / (fade * SR), 1)
    add(t0, y * e, g * 0.5)
def phone(t0, t1, g=0.3):
    t = t0
    while t < t1:
        for k in range(2): add(t + k * 0.17, tone(1040 if k == 0 else 1320, 0.13, d=0.1), g)
        t += 0.8

# ---------------- cues ----------------
ring(0.0, 1.7, 0.35, 1500, 20); thump(1.0, 0.8, 60)
whoosh(1.45, 0.9, 0.55)
for tt in (2.8, 2.95, 3.1): tick(tt)
tick(3.2, .5, 900)
for a, b, hit in ((3.45, 4.32, 4.32), (4.85, 5.58, 5.58), (6.1, 6.74, 6.74)):
    ring(a, b, 0.4); slap(hit, 0.8); thump(hit, 0.6, 90)
whoosh(7.3, 0.4, 0.5)
for i in range(20): pop(7.68 + i * 0.065, 380 * 2 ** (i / 12), 0.35)
for i in range(60): tick(7.7 + i * 0.025, 0.06 + i * 0.002, 2200)
ring(9.3, 10.1, 0.5, 1450, 24); ring(9.3, 10.1, 0.4, 1730, 22)
for i in range(20): slap(10.15 + i * 0.125, 0.5); tick(10.17 + i * 0.125, 0.2, 700)
snore(12.9)
whoosh(13.1, 0.4, 0.5)
for i in range(4): step(13.5 + i * 0.28, 0.2, 0.4)
thump(14.55, 0.5, 100); phone(14.7, 18.0, 0.28)
whoosh(16.1, 0.4, 0.45); step(16.7, .3); thump(16.95, 0.3, 60)
for i in range(4): step(17.0 + i * 0.25, 0.4, 0.2)
whoosh(17.95, 0.25, 0.5, False); tick(18.1, 0.5, 600)
for i in range(3): step(18.55 + i * 0.25, 0.4, -0.2)
thump(19.55, 0.7, 70); snore(19.9, 0.15)
whoosh(19.95, 0.4, 0.5)
ring(20.1, 22.7, 0.3, 1550, 16)
for i in range(30): step(20.55 + i * 0.07, 0.12, (i % 2) * 0.6 - 0.3)
add(22.7, noise(0.3, d=0.12, hp=1500), 0.3)
slap(23.75, 0.5)
ring(24.9, 25.4, 0.15, 900, 14); add(24.95, tone(1300, 0.15, d=0.05), 0.2)
add(25.5, lp_fast(noise(0.6, a=0.15, d=0.4), 700), 0.4)
for i in range(7): add(25.9 + i * 0.13, lp_fast(noise(0.1, d=0.04), 2500), 0.35)
crow(26.9, 0.55); crow(27.5, 0.5)
thump(28.5, 0.75, 55); add(28.5, lp_fast(noise(0.2, d=0.07), 800), 0.4)
add(29.0, noise(0.3, d=0.1, lp=2500), 0.5); thump(29.0, 0.7, 80)
for i in range(14): drum(29.1 + i * 0.075, 0.2 + i * 0.02)
for t_ in (30.35, 30.62):
    tuba(t_, 0.45, 0.6); drum(t_, 0.7); cymbal(t_, 0.5, 1.1)
for t_ in (31.3, 32.1, 32.8, 33.5):
    tuba(t_, 0.6, 0.75, 78); add(t_ + 0.3, lp_fast(noise(0.5, a=0.2, d=0.4), 500), 0.08)
for i in range(6): drum(30.9 + i * 0.12, 0.3)
add(33.9, noise(0.4, d=0.15, lp=2500), 0.3)
add(34.0, tone(260, 0.15, d=0.04), 0.6); add(34.0, tone(780, 0.1, d=0.03), 0.4); thump(34.0, 0.6, 120)
for i in range(30):
    tt = 34.6 + i * (0.06 + 0.05 * (1 - i / 30)); tick(tt, 0.25, 1100)
add(34.7, lp_fast(noise(1.7, a=0.3, d=1.2), 350), 0.35)
whoosh(35.5, 1.3, 0.35, False)
thump(38.1, 0.9, 60); add(38.12, lp_fast(noise(0.5, d=0.2), 900), 0.55)
add(38.9, lp_fast(noise(0.8, a=0.3, d=0.5), 600), 0.3)
add(41.2, tone(np.linspace(90, 400, int(1.5 * SR)), 1.5, a=0.3, d=1.3, wave_='saw') * 0.22, 0.5)
whoosh(41.3, 0.8, 0.4)
hiss(42.7, 44.2, 0.16, 0.3)
add(43.7, noise(0.05, d=0.03, lp=2000), 0.3); add(44.0, tone(500, .1, d=.05), .2)
add(44.0, tone(150, 0.3, d=0.1), 0.35)
hiss(44.5, 49.4, 0.35, 0.4)
for k, tt in enumerate((45.88, 46.36, 46.8, 47.48, 48.52)): ding(tt, 523 * 2 ** (k * 1 / 12), 0.4)
add(46.36, lp_fast(noise(0.12, d=0.05), 2500), 0.5); add(46.82, lp_fast(noise(0.1, d=0.04), 800), 0.5)
add(47.5, noise(0.3, d=0.1, hp=800), 0.4)
for f in (523, 659, 784): ding(48.55, f, 0.3)
ding(51.6, 880, 0.35); add(51.6, tone(np.linspace(300, 900, int(.6 * SR)), 0.6, a=.2, d=.5) * .15, .5)
add(52.6, noise(0.5, a=.05, d=.3, lp=2500), 0.25)
crow(52.9, 0.18, 0.5)
ding(53.8, 1320, 0.3); ding(53.8, 660, .2)
add(54.0, tone(np.linspace(900, 150, int(0.7 * SR)), 0.7, a=0.1, d=0.6) * 0.35, 0.5)
whoosh(54.15, 0.8, 0.6)
ring(54.55, 55.0, 0.4, 1500, 20)

# ---------------- quiet music bed (minor pad + soft pulse) ----------------
t = np.arange(N) / SR
chords = [(220, 261.6, 329.6), (174.6, 220, 261.6), (196, 246.9, 293.7), (164.8, 196, 246.9)]
bed = np.zeros(N)
for i in range(int(DUR / 3.5) + 1):
    a = int(i * 3.5 * SR); n = min(int(4.2 * SR), N - a)
    if n <= 0: continue
    tt = np.arange(n) / SR; e = np.minimum(tt / 0.8, 1) * np.minimum((4.2 - tt) / 1.0, 1)
    for f in chords[i % 4]: bed[a:a+n] += np.sin(2*np.pi*f*tt) * e * 0.09 + np.sin(2*np.pi*f*2*tt) * e * 0.02
pulse = np.zeros(N)
for k in range(int(DUR / 0.5)):
    a = int(k * 0.5 * SR); n = int(0.12 * SR); tt = np.arange(n) / SR
    pulse[a:a+n] += np.sin(2*np.pi*(110 if k % 4 else 82)*tt) * np.exp(-tt * 28) * 0.08
music = (bed + pulse) * np.minimum(t / 1.5, 1) * np.minimum((DUR - t) / 0.4, 1) * 0.9
L += music; R += music
# silence window for the "earmuffs" gag
m = np.ones(N); a, b = int(28.62 * SR), int(29.0 * SR); m[a:b] = 0.12; m[a - 2000:a] = np.linspace(1, 0.12, 2000); m[b:b+2000] = np.linspace(0.12, 1, 2000)
L *= m; R *= m
# keep the loop seam clean: fade the last 0.02 s
pk = max(np.abs(L).max(), np.abs(R).max(), 1e-6); L /= pk * 1.1; R /= pk * 1.1
out = np.stack([L, R], 1); out = (np.clip(out, -1, 1) * 32767).astype('<i2')
w = wave.open('sfx_music.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes()); w.close()
print('sfx_music.wav', N / SR, 's')
