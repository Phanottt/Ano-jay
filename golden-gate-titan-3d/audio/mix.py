# The rough sound of the film: recordings placed on the moments in cues.json, mixed and brought to level.
#   python audio/mix.py            (needs numpy, scipy, ffmpeg)  -> out/mix.wav
# Every sound is a CC0 recording from freesound.org (ids below; fetched into out/snd, never committed), except the
# sub-bass under the footsteps and the blow, which is a plain sine, and the titan's cry, which is invented: a synthetic throat
# over slowed-down lion, elephant, pig and human voices.
import json, os, subprocess, urllib.request, numpy as np
from scipy.signal import butter, sosfilt, resample_poly
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SND = ROOT + '/out/snd/'; SR = 48000; TARGET = -17.5; LEAD = 3; N = SR * 32; T1 = 32 - LEAD
SRC = dict(rain_in='658646_12571852', wiper='349188_5415774', engine='522223_9250976', chatter='245660_1038806', static='17804_60285', latch='154753_2592495', door='335102_4960771', walk='244310_3229685', wetwalk='835102_16303686',
  alarm='185474_71257', horn3='54086_533680', wetroad='648786_12184473', beeps='575262_97550', rain='380651_5902878', wind='117611_854782', gust='459981_6253486', boom='879260_19512113', hit='222517_71257', muffled='149966_2514850',
  creak='878048_14225658', groan='496836_9847211', stress='543675_2466312', creak2='238289_1554038', rattle='119464_1819253', radiator='51097_179538', tnt='165808_2872744', blast='177556_1423336', debris='132929_1887925', collapse='845932_2524442', quake='222521_255863',
  rocks='336023_4054883', rockslide='608957_4067', slide='655368_13723333', gravel='179341_544580', scrap='587443_5487341', container='876698_14047045', forced='262538_4458028', metalhit='321482_5485024', crash='592388_11537497', crash2='237375_1502374', hood='329516_424694', skid='76804_995351', glass='587928_8805852', cloth='262912_4932517',
  jet='189446_71257', jet2='275990_1402315', splash='442773_71257', splash2='210428_71257', lion='69572_706955', elephant='437973_2524442', pig='260640_2362629', scream='442879_71257', voice='96825_856713', sigh='799579_16968183')
C = json.load(open(ROOT + '/cues.json')); at = lambda k: [c for c in C['cues'] if c['type'] == k]; CONTACT = C_FRAME = [c for c in C['cues'] if c['type'] == 'impact'][0]['frame'] / C['fps'] - LEAD      # all times here are on the scene clock, which starts at -LEAD; the first frame that shows the touch
rng = np.random.default_rng(7); db = lambda d: 10 ** (d / 20); _c = {}
def rec(k):
    if k not in _c:
        s = SRC[k]; n = s.split('_')[0]; f = SND + n + '.mp3'; os.makedirs(SND, exist_ok=True)
        if not os.path.exists(f): urllib.request.urlretrieve(f'https://cdn.freesound.org/previews/{n[:-3]}/{s}-hq.mp3', f)
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2).astype('f8'); _c[k] = x
    return _c[k]
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'highpass', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(o, hi, 'lowpass', fs=SR, output='sos'), x, axis=0)
    return x
def clip(k, a=0, d=None, rate=1.0, fin=0.004, fout=0.05, lo=None, hi=None, rms=False):      # a piece, at peak 0 dB (or at rms -20 dB)
    x = rec(k)[int(a * SR):None if d is None else int((a + d * rate) * SR)]
    if rate != 1: x = resample_poly(x, 100, int(round(100 * rate)), axis=0)
    x = filt(x, lo, hi); n = len(x); i, o = min(n, int(fin * SR)), min(n, int(fout * SR)); e = np.ones(n); e[:i] *= np.linspace(0, 1, i) ** 1.0; e[n - o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2; x = x * e[:, None]
    return x * (0.1 / (np.sqrt((x ** 2).mean()) + 1e-9)) if rms else x / (np.abs(x).max() + 1e-9)
def first(k, thr=0.25):      # where a recording's first loud moment begins
    x = np.abs(rec(k)).max(1); return max(0, int(np.argmax(x > thr * x.max())) / SR - 0.002)
PRE = {}      # what starts before the first frame: it plays at the end of the film, so that the loop runs on without a join
def put(bus, t, x, g=0, pan=0.0):
    i = int(round((t + LEAD) * SR)); x = x * db(g) * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    if i < 0: n = min(-i, len(x)); PRE.setdefault(id(bus), np.zeros((N, 2)))[N + i:N + i + n] += x[:n]; x = x[n:]; i = 0
    x = x[:max(0, N - i)]; bus[i:i + len(x)] += x
AX = np.arange(N) / SR - LEAD; AXL = np.where(AX > 28.05, AX - 32, AX)      # AXL: the last second counts as the second before the start
def curve(*k): t, v = zip(*k); return db(np.interp(AXL, t, v))[:, None]
def lay(bus, k, g, a=0, **kw):      # a steady recording under a stretch of film; g: (second, dB) keys
    t0, t1 = g[0][0], g[-1][0]; x = clip(k, a, min(t1 - t0, len(rec(k)) / SR - a), fin=0.05, fout=0.05, rms=True, **kw); b = np.zeros((N, 2)); put(b, t0, x)
    while (t0 := t0 + len(x) / SR - 0.5) < t1 - 0.3: x[:SR // 2] *= np.linspace(0, 1, SR // 2)[:, None] ** 0.5; put(b, t0, x)
    c = curve(*g); bus += b * c
    if id(b) in PRE: PRE.setdefault(id(bus), np.zeros((N, 2))); PRE[id(bus)] += PRE.pop(id(b)) * c
def sub(bus, t, f0, f1, d, g): n = int(d * SR); s = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-s * 5); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, s * 180) * np.exp(-s * 4.2 / d); put(bus, t, np.stack([x, x], 1), g)

IN, OUT, BODY = (np.zeros((N, 2)) for _ in range(3))      # inside the cabin; the world outside; what is felt everywhere
door = [c['t'] for c in at('door-opens')][0]
# ---- in the car
off = [(door, 0), (6.35, -10), (7.0, -26), (8.5, -44)]
lay(IN, 'engine', [(-3.9, -13), (2.9, -11), *[(t, v - 12) for t, v in off]], hi=700); lay(IN, 'rain_in', [(-3.9, -10), *[(t, v - 10) for t, v in off]], a=1.0, lo=250)
W = rec('wiper'); e = np.sqrt(np.convolve((filt(W, 300) ** 2).mean(1), np.ones(2400) / 2400, 'same')); pk = [i for i in range(SR, len(e) - SR, 480) if e[i] >= e[max(0, i - SR // 2):i + SR // 2].max() * 0.999]
for j, c in enumerate(c for c in at('wiper-turn') if c['t'] < 6.4): i = pk[j % len(pk)] / SR; put(IN, c['t'] - 0.30, clip('wiper', i - 0.30, 0.62, fin=0.12, fout=0.2), -17 - (12 if c['t'] > door else 0), -0.1 + 0.2 * (j % 2))
stat = at('radio-static')[0]['t']; put(IN, -2.7, clip('chatter', 3.0, stat + 2.7, lo=350, hi=3200, fin=1.0, fout=0.02) * np.interp(np.arange(int((stat + 2.7) * SR)) / SR, [0, 1.9, 2.2, 4.6, 5.0], [1, 1, .45, .45, 1])[:, None], -23, 0.15)
put(IN, stat, clip('static', 0, 2.6, lo=500, hi=4500, fout=0.9), -25, 0.15); put(IN, stat + 0.55, clip('chatter', 14.0, 1.1, lo=600, hi=2600), -31, 0.15)
put(IN, 3.02, clip('rattle', 0.1, 1.2, fout=0.8), -24, 0.3)
put(IN, stat + 0.03, clip('radiator', first('radiator'), 1.5, fout=0.9), -17, 0.2); put(IN, stat + 0.05, clip('rattle', 0.1, 2.2, fout=1.4), -15, -0.2)
put(IN, 4.05, clip('cloth', 11.0, 0.8, fin=0.2, fout=0.4), -30); put(IN, 5.0, clip('cloth', 6.0, 1.6, fin=0.3, fout=0.6), -27)
put(IN, at('hand-on-latch')[0]['t'], clip('latch', 0.75, 0.2), -22, -0.4); put(BODY, at('latch-pulled')[0]['t'], clip('latch', first('latch', 0.6), 0.35), -13, -0.4); put(BODY, door + 0.02, clip('door', first('door'), 1.4, fout=0.5), -9, -0.35)
put(BODY, door + 0.35, clip('creak2', 0.5, 0.75, fin=0.15, fout=0.3), -30, -0.4); put(BODY, 7.42, clip('door', 0.40, 0.25), -24, 0.5)
# ---- the driver: a tired breath, then the complaint, spoken inside a small padded cabin (a real voice, see CREDITS.md)
def cabin(x, wet=.16): r = np.random.default_rng(5); m = int(.12 * SR); ir = filt(r.normal(0, 1, (m, 2)) * np.exp(-np.arange(m) / SR * 38)[:, None], 180, 3200); ir /= np.sqrt((ir ** 2).sum(0)); from scipy.signal import fftconvolve; y = np.pad(x, ((0, m), (0, 0))); return y + wet * np.stack([np.append(fftconvolve(x[:, i], ir[:, i]), 0) for i in (0, 1)], 1)
VOX = np.zeros((N, 2)); say, sigh, slap = at('complaint')[0]['t'], at('sigh')[0]['t'], at('hand-hits-wheel')[0]['t']
put(VOX, sigh, cabin(clip('sigh', .36, 1.0, fin=.03, fout=.2, lo=120, hi=6000)), -15); put(VOX, say, cabin(clip('voice', 0.0, 3.0, fin=.02, fout=.2, lo=90)), -5.5)
put(IN, slap - .004, clip('hood', first('hood'), .35, hi=1400, fout=.25), -13); put(IN, slap, clip('rattle', .1, .8, hi=5000, fout=.6), -24, .1); put(IN, -1.5, clip('cloth', 11.0, 1.1, fin=.2, fout=.4), -27)
# ---- outside
hush = [(21.6, 0), (22.05, -30), (22.38, -34), (22.40, -8)]; wide = lambda v, a=0: [(-3.9, v), (13, v + a), (21.5, v + a), (22.05, v - 34), (22.39, v - 36), (22.42, v - 4), (25.9, v), (27.72, v)]
lay(OUT, 'rain', wide(-12), a=20, lo=300); lay(OUT, 'wind', wide(-16, 4), a=8); lay(OUT, 'wetroad', [(-3.9, -9), (9, -9), (14, -17), (20, -24), (22, -50)], a=60)
for t, a, g, p in ((-2.35, 2.0, -20, -.5), (2.4, 5.0, -28, .5), (6.9, 3.0, -22, .6), (9.3, 8.0, -24, -.6), (12.4, 2.0, -25, .4)): put(OUT, t, clip('beeps', a, 0.9, fin=0.05, fout=0.3, lo=300), g, p)
put(OUT, 8.75, clip('horn3', 0, 1.4, hi=3000), -26, -0.7); put(OUT, 12.9, clip('horn3', 1.5, 1.2, hi=2500), -27, 0.7)
for j, c in enumerate(at('car-alarm')):      # one alarm per car, each at its own pitch, all of them lost in the silence before the blow
    dist = np.hypot(c['x'], c['z']); g = -19 - 14 * np.log10(max(dist, 5) / 8); x = clip('alarm', 0, 9.0, rate=1 + 0.06 * (j - 2), fout=0.3, lo=400); t = c['t']
    while t < 21.9: n = min(len(x), int((21.95 - t) * SR)); y = x[:n].copy(); m = min(n, 2400); y[-m:] *= np.linspace(1, 0, m)[:, None]; put(OUT, t, y * curve((0, 0), (12, 0), (16, -4), (21.4, -9), (22, -40))[int((t + LEAD) * SR):int((t + LEAD) * SR) + n], g, np.clip(c['x'] / 9, -.7, .7)); t += len(x) / SR
wx = [0.0]; X = np.abs(filt(rec('walk'), 200)).max(1); E = np.sqrt(np.convolve(X ** 2, np.ones(960) / 960, 'same')); st = [i for i in range(SR, len(E) - SR, 240) if E[i] >= E[i - 13000:i + 13000].max() * 0.999]
for j, c in enumerate(at('shoes-on-road')): put(OUT, c['t'] - 0.03, clip('walk', st[(3 * j + 2) % len(st)] / SR - 0.05, 0.32, fin=0.02, fout=0.15), -17 + rng.uniform(-1.5, 1), 0.12 * (-1) ** j); put(OUT, c['t'] - 0.02, clip('wetwalk', 0.6 + 0.55 * j, 0.35, fin=0.03, fout=0.2, lo=900), -25)
# ---- the walker: deeper and louder each time
S = [(c['t'], c['level'], 0) for c in at('distant-thud')] + [(c['t'], c['level'], 1) for c in at('titan-footstep')]; G = [-20, -12, -18, -17, -16, -14.5, -13, -12, -11, -10, -8.5, -7]
for j, (t, w, big) in enumerate(sorted(S)):
    g = G[j]; r = 1.0 - 0.032 * j; put(BODY, t - 0.01, clip('boom', 0, 5, rate=r, fout=2, hi=400 + 220 * j), g - 5); sub(BODY, t, 62 - 1.6 * j, 34 - 0.7 * j, 0.9 + 0.09 * j, g - 6)
    if j > 5: put(BODY, t, clip('hit', first('hit', 0.3), 4, rate=0.8, fout=2, hi=900), g - 9)
    if j > 3: put(OUT, t + 0.06, clip('rattle', 0.1, 2.5, rate=0.9, fout=1.8), g - 13, 0.5 * (-1) ** j); put(OUT, t + 0.10, clip('hood', 0.2, 1.0, hi=2500), g - 22, -0.5 * (-1) ** j)
CR = [('creak', 1.0, 2.2, .8), ('stress', 0.0, 3.0, .7), ('groan', 1.5, 2.5, .8), ('creak', 3.0, 2.5, .6), ('stress', 0.2, 3.2, .55), ('groan', 3.9, 2.8, .7), ('creak', 5.5, 2.6, .6), ('groan', 4.4, 3.0, .6)]
for j, c in enumerate(at('steel-creaks')): k, a, d, r = CR[j % len(CR)]; put(OUT, c['t'], clip(k, a, d, rate=r, fin=0.25, fout=0.8, hi=3500), -25 + 1.4 * j, 0.6 * (-1) ** j)
put(OUT, 20.05, clip('gust', 26.6, 3.4, rate=0.7, fin=0.8, fout=1.0, hi=1200), -14, 0.3); put(OUT, 20.5, clip('groan', 4.2, 1.8, rate=0.5, fin=0.6, fout=0.8, hi=1500), -20, 0.4)      # the foot leaves the ground
put(BODY, 22.12, clip('gust', 27.2, 0.7, fin=0.26, fout=0.02, rate=0.8, hi=700), -30)      # a breath of air ahead of the sole
# ---- the jets: each pass swells, tears past and drags its rumble after it
for j, c in enumerate(at('jets-pass')):
    t = c['t']; g = [-16, -9, -14][j]; k, peak = [('jet', 4.4), ('jet', 4.4), ('jet2', 18.9)][j]; r = [.86, 1.0, .92][j]; x = clip(k, max(0, peak - 1.7 * r), 4.6, rate=r, fin=1.1, fout=1.9, hi=[1800, None, 6000][j]); n = len(x); pan = [np.linspace(-.7, .7, n), np.linspace(.15, -.5, n), np.linspace(.8, -.3, n)][j]; put(OUT, t - 1.7, x * np.stack([np.minimum(1, 1 - pan), np.minimum(1, 1 + pan)], 1), g)
    if j == 1: put(BODY, t - .25, clip('jet2', 17.6, 2.2, rate=.6, fin=.2, fout=1.4, hi=300), -11)
for j, c in enumerate(at('missile-launch')):
    d = c['until'] - c['t']; x = clip('jet2', 15.2 + .5 * j, d + .15, rate=1.7, fin=.02, fout=.12, lo=500); put(OUT, c['t'], x * np.linspace(1, .35, len(x))[:, None], [-7, -7, -5, -5, 1, 1, 1, 1][j], p := (-.5 if c['x'] < 5 else .6)); put(OUT, c['t'], clip('blast', first('blast', .4), .5, rate=1.8, fout=.4, lo=300), -5 if j < 4 else 1, p)      # the motor lights: a crack, then the tearing burn
for j, c in enumerate(at('missile-hit')):
    k = ['blast', 'tnt'][j % 2]; put(BODY, c['t'] + .06, clip(k, first(k, .4), 3.0, rate=.82 + .05 * (j % 3), fin=.001, fout=2, hi=3200), -9.5, .25); sub(BODY, c['t'] + .06, 58, 30, .9, -13); put(OUT, c['t'] + .12, clip('debris', first('debris', .3), 2, rate=1.1, fout=1.5, lo=200), -21, .3)
# ---- the cry. Rises out of a growl, tears open, breaks and falls; the fog throws it back
def fit(k, a, d, r, **kw): x = clip(k, a, d, rate=r, fin=.05, fout=min(.5, d * .4), rms=True, **kw).mean(1); n = int(d * SR); y = np.zeros(n); y[:min(n, len(x))] = x[:n]; return y * 10
def res(x, f, bw): from scipy.signal import lfilter; R = np.exp(-np.pi * bw / SR); return lfilter([1 - R], [1, -2 * R * np.cos(2 * np.pi * f / SR), R * R], x)
def throat(d, seed):
    r = np.random.default_rng(seed); n = int(d * SR); u = np.linspace(0, 1, n); slow = lambda f, a: np.interp(np.arange(n), np.linspace(0, n, max(4, int(d * f))), r.normal(0, a, max(4, int(d * f)))); f0 = np.interp(u, [0, .16, .34, .62, .82, 1], [44, 62, 104, 92, 58, 36]) * (1 + slow(9, .05) + slow(45, .045)); ph = np.cumsum(f0) / SR
    g = 2 * (ph % 1) - 1 + .8 * (2 * ((ph / 2) % 1) - 1) + .5 * (2 * ((ph * 1.507) % 1) - 1); g *= 1 + .55 * np.sin(2 * np.pi * np.cumsum(f0 * .27 + 6) / SR); g += r.normal(0, .55, n) * np.interp(u, [0, .3, .7, 1], [.4, 1, 1.2, .8])       # two cords that never agree, and torn breath
    o = np.interp(u, [0, .3, .65, 1], [0, 1, .8, .1]); y = sum(((1 - o) * res(g, a, 90) + o * res(g, b, 110)) * w for a, b, w in ((240, 620, 1), (610, 1050, .8), (1900, 2550, .35))); y = np.tanh(3.2 * y / (np.sqrt((y ** 2).mean()) * 2.2)); return y
def cry(d, seed, hurt):
    n = int(d * SR); u = np.linspace(0, 1, n); s = np.arange(n) / SR; a = [(11.8, 2.3, 11.4), (14.3, 14.3, 25.3), (16.8, 19.3, 23.0)][seed]; e = lambda *k: np.interp(u, *zip(*k))
    lion = fit('lion', a[0], d, .40, hi=2600); trunk = fit('elephant', a[1], d, .34, hi=5200); pig = fit('pig', a[2], d, .36); man = fit('scream', 0.1, d, .62)
    ring = pig * (.6 + .4 * np.sin(2 * np.pi * 71 * s)); x = 1.0 * throat(d, seed + 3) + 1.0 * lion * e((0, 1), (.4, .8), (1, 1)) + (1.3 * trunk + 1.2 * hurt * ring + .8 * hurt * man) * e((0, .05), (.14, .5), (.3, 1), (.7, .85), (1, .2))
    x += .7 * np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, .35, 1], [34, 52, 27])) / SR); x = np.tanh(1.5 * x / (np.sqrt((x ** 2).mean()) * 1.8)); x = x + 1.5 * filt(x[:, None], 900, 5000)[:, 0]; x *= e((0, 0), (.04, .5), (.28, 1), (.80, .95), (1, 0)) ** 1.3
    from scipy.signal import fftconvolve; r = np.random.default_rng(seed); m = int(2.8 * SR); ir = r.normal(0, 1, (m, 2)) * np.exp(-np.arange(m) / SR * 2.4)[:, None]; ir = filt(ir, 90, 2400); ir[:int(.05 * SR)] *= .2; ir /= np.sqrt((ir ** 2).sum(0)); wet = np.stack([fftconvolve(x, ir[:, i]) for i in (0, 1)], 1); y = wet * .42; y[:n] += x[:, None]
    for dl, g, p in ((.31, .30, -.6), (.58, .20, .6)): i = int(dl * SR); q = filt(x[:, None], None, 1500)[:, 0] * g; y[i:i + n, 0] += q * min(1, 1 - p); y[i:i + n, 1] += q * min(1, 1 + p)
    return y / np.abs(y).max()
CRY = np.zeros((N, 2))
for j, c in enumerate(at('titan-cry')): put(CRY, c['t'], cry(c['until'] - c['t'], j, [.45, .8, 1.15][j]), [-3, 0, 4][j], [.2, .25, .1][j])
duck = 1 - .72 * np.clip(np.convolve(np.abs(CRY).max(1), np.ones(4800) / 4800, 'same') * 3, 0, 1); OUT *= duck[:, None]; BODY *= duck[:, None]; BODY += CRY      # everything else steps back while it screams
# ---- water: the legs wading, the foot going in under the bridge, then the bridge itself
for j, c in enumerate(at('splash')):
    w = c['level']; big = w == 1; g = -3 if big else -20 + 9 * w; k = ['splash', 'splash2'][j % 2]; put(OUT, c['t'], clip(k, 0, 4 if big else 3, rate=.34 if big else .5, fout=1.5, hi=6000), g, .1 if big else .4); put(OUT, c['t'] + .15, clip(['splash2', 'splash'][j % 2], 0, 4, rate=.42, fout=1.8), g - 4, -.2)
    if big: put(BODY, c['t'], clip('boom', 0, 4, rate=.7, fout=2, hi=300), -6); put(OUT, c['t'] + .5, clip('rockslide', 0.5, 4, rate=.8, fin=.6, fout=2, lo=500), -16)
for j in range(16): put(OUT, 24.75 + .17 * j + .06 * rng.uniform(), clip(['splash', 'splash2'][j % 2], 0, 2.4, rate=.55 + .3 * rng.uniform(), fout=1), -14 + rng.uniform(-3, 2), rng.uniform(-.7, .7))
# ---- the clock: a dry click, and from five on a heartbeat under it
for c in at('clock-tick'): l = c['left']; hot = l <= 5; put(BODY, c['t'], clip('latch', first('latch', .6), .12, rate=.8, fout=.08), (-19 if hot else -26) - (2 if c['t'] < 9 else 0)); hot and [sub(BODY, c['t'] + q, 74, 46, .28, -13 - 3 * i) for i, q in enumerate((0, .17))]
OUT[:] *= 1
# ---- the blow, on the contact frame
T = CONTACT
for k, a, r, g, d in (('tnt', first('tnt', 0.4), .85, -1, 8), ('blast', first('blast', 0.4), .8, -2, 7), ('debris', first('debris', 0.3), .9, -5, 7), ('boom', 0, .6, -2, 8), ('crash2', first('crash2', 0.4), .8, -10, 3), ('container', first('container', 0.5), .7, -9, 3)): put(BODY, T, clip(k, a, d, rate=r, fin=0.0005, fout=2), g)
sub(BODY, T, 70, 24, 3.2, 0); put(BODY, T + 0.10, clip('quake', 1.6, 5.0, fin=0.2, fout=1.5), -7); put(OUT, T + 0.25, clip('rocks', 0.3, 5, fout=2), -10, -.3); put(OUT, T + 0.55, clip('slide', 2.0, 6, fout=2), -11, .35); put(OUT, T + 0.3, clip('glass', first('glass'), 1.1), -15, -.5)
for c in at('main-cable-snaps'): s = -.8 if c['side'] == 'left' else .8; put(OUT, c['t'], clip('metalhit', first('metalhit'), 1.2, rate=.75), -7, s); put(OUT, c['t'] + 0.05, clip('forced', 0.35, 1.4, rate=.6, fout=.8), -10, s)
for j, c in enumerate(at('car-lands')):
    if j % 3 == 0: put(OUT, c['t'], clip(['hood', 'crash', 'crash2'][j // 3 % 3], [0.2, 0.0, 0.42][j // 3 % 3], 1.0, rate=.85 + .05 * (j % 5), fout=.6), -15, np.clip(c['x'] / 9, -.8, .8))
put(OUT, 23.0, clip('scrap', 5.0, 2.6, rate=.7, fout=1), -13, -.5); put(OUT, 23.7, clip('groan', 4.6, 3.2, rate=.55, fin=.3, fout=1), -10, .4); put(OUT, 24.2, clip('skid', 7.4, 2.4, rate=.9, fin=.1, fout=.6), -14, -.4); put(OUT, 24.5, clip('crash', 0, 2.4, rate=.8, fout=.8), -11, -.4)
put(BODY, 24.5, clip('collapse', .2, 5, rate=.75, fin=.05, fout=2), -7); sub(BODY, 24.5, 50, 26, 2.2, -8); put(OUT, 24.9, clip('scrap', 12.6, 3, rate=.75, fout=1), -11, .4); put(OUT, 25.2, clip('skid', 7.5, 1.5, rate=.75, fin=.1, fout=.5), -14, .3); put(OUT, 25.55, clip('container', first('container', .5), 2, rate=.8, fout=.8), -10, .3); put(OUT, 25.95, clip('crash2', .42, 1.6, rate=.8), -11, .3)
put(BODY, 26.0, clip('quake', 2.0, 2.2, fin=.02, fout=.3), -6); put(BODY, 26.02, clip('boom', 0, 3, rate=.65, fout=1), -5); sub(BODY, 26.02, 55, 25, 1.6, -5); put(OUT, 26.05, clip('groan', 4.6, 1.8, rate=.65, fin=.05, fout=.3), -9, -.3)
# we are thrown on to the road; then the car, its air first
F = at('we-hit-the-road')[0]['t']; END = at('smash')[0]['frame'] / C['fps'] - LEAD; put(BODY, F, clip('hit', first('hit', .3), 1.2, rate=.8, hi=700, fout=.8), -5); put(OUT, F, clip('cloth', 6.0, .5, fin=.005, fout=.3), -14); put(OUT, F + .02, clip('gravel', .5, .7, fin=.01, fout=.5), -17); sub(BODY, F, 80, 40, .5, -9); put(OUT, F + .015, clip('sigh', .40, .45, rate=1.25, fin=.004, fout=.25, lo=90), -11)
lay(OUT, 'gust', [(26.6, -40), (27.2, -12), (27.55, -1), (27.72, 5)], a=27.0, rate=1.1)
SM = np.zeros((N, 2)); r3 = lambda *a, **k: clip(*a, fin=.0005, fout=.9, **k)
for k, a, r, g in (('crash', first('crash', .4), .85, 0), ('container', first('container', .5), .75, -2), ('crash2', first('crash2', .4), .8, -3), ('tnt', first('tnt', .4), 1.0, -4), ('glass', first('glass'), 1.0, -8)): put(SM, END, r3(k, a, 1.4, rate=r), g)
sub(SM, END, 75, 26, 1.6, 1); s = np.clip(AX - END, 0, None)[:, None]; full = np.exp(-s * 16); SM = SM * full + filt(SM, None, 170) * (1 - full) * 1.6; SM *= np.exp(-s * 2.6) * (1 - np.clip((AX[:, None] - 28.7) / .25, 0, 1))      # one full crunch, then only what comes through bone, gone before the loop turns
# a slow heart in the dark, and on behind the closed eyes
HB = np.zeros((N, 2)); [sub(HB, t + q, 66, 42, .30, g - 3 * i) for t, g in ((28.35, -13), (-2.75, -14), (-1.85, -17)) for i, q in enumerate((0, .19))]
# ---- the door: until it opens the world is dull and small, then loud and wide
o = np.interp(AXL, [-3.9, door, door + 0.25, 6.4, 7.0], [0, 0, .35, .9, 1])[:, None]; 
def loop(x): return np.vstack([x[-2 * SR:], x])      # filters start on the end of the film, so nothing jumps at the join
end = AX > END
for b in (IN, OUT, BODY): b[end] = 0; b += PRE.get(id(b), 0)
shut = np.interp(AXL, [-3.9, -2.3, -1.3, -.6], [1, 1, .35, 0])[:, None]; IN = IN * (1 - shut) + filt(loop(IN), None, 420)[2 * SR:] * shut * 1.3 + VOX      # half asleep, the world is dull
dull = filt(loop(OUT), None, 480)[2 * SR:]; dull = dull.mean(1, keepdims=True) * .7 + dull * .3; mix = IN + OUT * o + dull * .5 * (1 - o) + BODY
q = np.interp(AXL, [-3.9, 21.3, 22.0, 22.05, T - .012, T - .002, 28.05], [1, 1, .10, .035, .035, 1, 1])[:, None]; mix *= q
mix *= np.interp(AXL, [-3.9, -3.5, -2.2, -1.2], [0, .30, .55, 1])[:, None]; mix += SM + HB      # out of the dark: the car comes back before the eyes open
# ---- level: the vase film's limiter settings, but 3 dB lower, so that the blow keeps its punch
raw, out = ROOT + '/out/premaster.wav', ROOT + '/out/mix.wav'; mix /= max(1, np.abs(mix).max() / .98)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', raw], input=np.vstack([mix[-3 * SR:], mix, mix[:3 * SR]]).astype('f4').tobytes(), check=True)      # three seconds of the loop on both sides, cut off again after the limiter
def loud(p): t = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-map', 'a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[1]; g = lambda k: float(t.split(k + ':')[1].split()[0]); return g('I'), g('Peak')
G0 = TARGET - loud(raw)[0]
for _ in range(3): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'volume={G0:.2f}dB,aresample=192000,alimiter=limit={db(-1.6):.4f}:attack=2:release=90:asc=1:asc_level=0.4:level=0:latency=1,aresample=48000:osf=s32,atrim=start_sample={3 * SR}:end_sample={3 * SR + N},asetpts=PTS-STARTPTS', '-c:a', 'pcm_s24le', out], check=True); a = loud(out); G0 += min(3, TARGET - a[0])
print('gain', round(G0, 1), 'dB; loudness, true peak', a)
y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', out, '-ac', '1', '-f', 'f32le', '-'], capture_output=True).stdout, 'f4'); lv = lambda a, b: round(20 * np.log10(np.sqrt((y[int((a + LEAD) * SR):int((b + LEAD) * SR)] ** 2).mean()) + 1e-9), 1)
if os.environ.get('BUS'):
    for n, b in (('in', IN), ('out', OUT * o), ('body', BODY)): h = filt(b, 150); print(n, [int(20 * np.log10(np.sqrt((h[int(t * SR):int((t + 1) * SR)] ** 2).mean()) + 1e-9)) for t in range(32)])
print('cries over everything else, dB', [round(float(20 * np.log10(np.sqrt((CRY[a:b] ** 2).mean()) / np.sqrt(((IN + OUT + BODY - CRY)[a:b] ** 2).mean()))), 1) for a, b in ((int((c['t'] + LEAD) * SR), int((c['until'] + LEAD) * SR)) for c in at('titan-cry'))]); print('level per half second', [float(lv(t / 2 - 3, t / 2 - 2.5)) for t in range(64)]); print('silence 22.05-22.4', lv(22.05, 22.39), 'blow', lv(22.42, 22.9), 'smash', lv(27.72, 27.9), 'dark', lv(28.7, 28.98)); print('join: last and first samples', y[-3:], y[:3], 'largest step within 20 ms of it', float(np.abs(np.diff(np.concatenate([y[-960:], y[:960]]))).max()), 'level 0.25 s before, after', lv(28.75, 29), lv(-3, -2.75))
