#!/usr/bin/env python3
"""comp.py --states DIR --world W --out W.mp4 [--size 1080x1920] [--days 120] [--at 5.0,8.2 --stills DIR]   fast path, step 2
Rebuilds 30 fps from the key moments: each piece is cut out by its object id and falls into place on its own time, shadows and
dusk cross-fade, water ripples, and people, boats, sails, smoke, dust and snow move on their exported tracks."""
import argparse, json, math, os, subprocess, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from overlay import day, layer
a = argparse.ArgumentParser(); a.add_argument('--states', required=True); a.add_argument('--world', required=True); a.add_argument('--out'); a.add_argument('--size', default='1080x1920'); a.add_argument('--days', type=int, default=120); a.add_argument('--at'); a.add_argument('--stills', default='.'); a.add_argument('--frames'); a = a.parse_args()
cv2.setNumThreads(1); D = f'{a.states}/{a.world}'; I = json.load(open(f'{D}/info.json')); X, Y = I['size']; OW, OH = map(int, a.size.split('x')); P, ts, fps = I['pieces'], I['ts'], I['fps']; F32 = np.float32
S = [cv2.imread(f'{D}/s{k:02d}.png').astype(F32) for k in range(len(ts))]; Z = [np.load(f'{D}/s{k:02d}.npz') for k in range(len(ts))]; ID = [z['id'].astype(int) for z in Z]; DZ = [np.nan_to_num(z['z'].astype(F32), posinf=1e4) for z in Z]
yy, xx = np.mgrid[0:Y, 0:X].astype(F32); rng = np.random.default_rng(1)
def bounce(k):
    k = min(max(k, 0), 1)
    if k < .62: return (k/.62)**2
    j = (k-.62)/.38; return 1-.36*j*(1-j)
def back(k, s=1.5): k = min(max(k, 0), 1)-1; return k*k*((s+1)*k+s)+1
soft = lambda m: cv2.GaussianBlur(m.astype(F32), (3, 3), .7)
def tint(k): m = (ID[k] == 0) & (ID[0] == 0); return S[k][m].mean(0)/S[0][m].mean(0)
TINT = [tint(k) for k in range(len(ts))]
WATER = [cv2.GaussianBlur((i == 30000).astype(F32), (5, 5), 1.2) for i in ID]
FL = [n for n, p in enumerate(P, 1) if p['name'] in ('flag', 'flame')]; FLAP = [cv2.GaussianBlur(np.isin(i, FL).astype(F32), (9, 9), 2) for i in ID]
# stacked rings that land inside one interval hide each other, so they fall as one block (else only slivers are visible)
iv = lambda e: next((k for k, t in enumerate(ts) if t >= e), None)
for i in range(1, len(P)):
    p, q = P[i-1], P[i]
    if p['name'] == q['name'] == 'course' and abs(p['px'][0]-q['px'][0]) < 3 and iv(q['end']) == p.get('iv', iv(p['end'])) and 0 < q['end'] < 1e5:
        root = p.get('root', i-1); q['iv'] = iv(q['end']); q['root'] = root; q['start'], q['end'] = P[root]['start'], P[root]['end']
        for m in ID: m[m == i+1] = root+1
# arrival time of every pixel inside each interval; nan = follow the soft cross-fade
end = np.array([0]+[p['end'] for p in P]+[0]); out = np.array([1e9]+[p['out'] if p['out'] is not None else 1e9 for p in P]+[1e9]); clampid = lambda i: np.where(i > len(P), len(P)+1, i); ARR = []
for k in range(len(ts)-1):
    A, B = clampid(ID[k]), clampid(ID[k+1]); e = np.where((end[B] > ts[k]) & (end[B] <= ts[k+1]) & (B > 0), end[B], -1); o = np.where((out[A] > ts[k]) & (out[A] <= ts[k+1]), out[A], -1); ARR.append(np.maximum(e, o).astype(F32))
def sprite(k, i):
    m = ID[k] == i; ys, xs = np.nonzero(m)
    if len(ys) < 6: return None
    y0, y1, x0, x1 = max(0, ys.min()-3), min(Y, ys.max()+4), max(0, xs.min()-3), min(X, xs.max()+4); return S[k][y0:y1, x0:x1], np.clip(soft(m[y0:y1, x0:x1])*1.15, 0, 1), x0, y0
SPR = {}
for i, p in enumerate(P, 1):
    if 0 < p['end'] < 1e5:
        k = next((k for k, t in enumerate(ts) if t >= p['end']), None); SPR[i, 'in'] = sprite(k, i) if k is not None else None
    if p['out'] is not None:
        k = max((k for k, t in enumerate(ts) if t < p['out'] and t >= p['end']), default=None); SPR[i, 'out'] = sprite(k, i) if k is not None else None
def draw(im, rgb, al, Mx, gain=1.0, ztest=None):
    """alpha-blend a sprite through a 2x3 matrix (sprite px -> screen px)"""
    h, w = al.shape; c = np.array([[0, 0, 1], [w, 0, 1], [0, h, 1], [w, h, 1]], float)@np.array(Mx, float).T; x0, y0 = np.floor(c.min(0)).astype(int)-1; x1, y1 = np.ceil(c.max(0)).astype(int)+2; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(X, x1), min(Y, y1)
    if x1-x0 < 2 or y1-y0 < 2: return
    N = np.array(Mx, float).copy(); N[0, 2] -= x0; N[1, 2] -= y0; sz = (int(x1-x0), int(y1-y0)); A = cv2.warpAffine(al, N, sz, flags=cv2.INTER_LINEAR)*gain; C = cv2.warpAffine(rgb, N, sz, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    if ztest is not None: A = A*cv2.GaussianBlur((ztest[0][y0:y1, x0:x1] > ztest[1]).astype(F32), (3, 3), .8)
    R = im[y0:y1, x0:x1]; R += (C-R)*A[..., None]
def about(cx, cy, sx, sy, rot, dx, dy, ox, oy):
    """scale + rotate about screen point (cx,cy), then shift; ox,oy = crop origin"""
    c, s = math.cos(rot), math.sin(rot); L = np.array([[c*sx, -s*sy], [s*sx, c*sy]]); t = np.array([cx+dx, cy+dy])-L@np.array([cx-ox, cy-oy]); return np.c_[L, t]
def rgba(n):
    p = f'{D}/{n}.png'
    if not os.path.exists(p): return None
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED).astype(F32); return im[..., :3], im[..., 3]/255, np.load(f'{D}/{n}.npz')['id'].astype(int)
WK, BO, SA = rgba('workers'), rgba('boats'), rgba('sails'); TR = I['tracks']
def crop(R, i):
    m = cv2.dilate((R[2] == i).astype(np.uint8), np.ones((3, 3), np.uint8)); ys, xs = np.nonzero(m)
    if not len(ys): return None
    s = np.s_[ys.min():ys.max()+1, xs.min():xs.max()+1]; return R[0][s], R[1][s]*m[s], xs.min(), ys.min()
WS = {i: crop(WK, 1000+i) for i in range(len(I.get('wgrid', [])))} if WK else {}; BS = [crop(BO, 100+i) for i in range(len(I.get('boat0', [])))] if BO else []; SS = crop(SA, 200) if SA else None
b = np.hypot(*np.meshgrid(np.linspace(-1, 1, 64), np.linspace(-1, 1, 64))); BALL = (np.clip(1-b*b, 0, 1)**1.1).astype(F32); lit = np.linspace(1.04, .86, 64, dtype=F32)[:, None, None]
nz = [cv2.resize(rng.normal(size=(Y//s+8, X//s+8)).astype(F32), (X+256, Y+256), interpolation=cv2.INTER_CUBIC) for s in (14, 9)]; nz = [cv2.GaussianBlur(n, (0, 0), s) for n, s in zip(nz, (7, 5))]; nz = [n/n.std() for n in nz]
flakes = np.c_[rng.uniform(0, X, 260), rng.uniform(0, Y, 260), rng.uniform(.6, 2.6, 260), rng.uniform(0, 6, 260)]
def frame(f):
    t = f/fps; k = max(j for j, q in enumerate(ts) if q <= t+1e-6)
    if k < len(ts)-1:
        g = (t-ts[k])/(ts[k+1]-ts[k]); w = np.where(ARR[k] < 0, F32(g), np.clip((t-ARR[k])/.05, 0, 1)).astype(F32); w = cv2.GaussianBlur(w, (3, 3), .6)[..., None]; im = S[k]*(1-w)+S[k+1]*w; tn = TINT[k]*(1-g)+TINT[k+1]*g; wt = WATER[k]*(1-w[..., 0])+WATER[k+1]*w[..., 0]
    else: im, tn, wt = S[k].copy(), TINT[k], WATER[k]
    o1, o2 = int(t*17) % 128, int(t*11) % 128; fr = (t*17) % 1; n1 = nz[0][o1:o1+Y, o2:o2+X]*(1-fr)+nz[0][o1+1:o1+1+Y, o2:o2+X]*fr; n2 = nz[1][128-o2:128-o2+Y, o1:o1+X]; fl = FLAP[k]
    im = cv2.remap(im, xx+wt*n1*1.5+fl*1.2*np.sin(t*11+yy*.25), yy+wt*n2*1.1+fl*2.2*np.sin(t*10-xx*.32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); im *= (1+wt*n1*.022)[..., None]; dz = DZ[k]
    for i, p in enumerate(P, 1):                              # leaving, then arriving pieces
        q = p['out']
        if q is not None and 0 <= t-q < (.42 if p['fell'] else .26) and SPR.get((i, 'out')):
            C, A, x0, y0 = SPR[i, 'out']; j = (t-q)/(.42 if p['fell'] else .26); cx, cy = p['px'][:2]
            M = about(cx, cy, 1, 1-.45*j*j, (1.25 if i % 2 else -1.25)*j*j, 0, 0, x0, y0) if p['fell'] else about(cx, cy, 1-j, 1-j, 0, 0, 0, x0, y0); draw(im, C, A, M, 1 if j < .65 else (1-j)/.35)
    for i, p in sorted(enumerate(P, 1), key=lambda q: q[1]['end']):
        if 0 < p['end'] < 1e5 and p['start'] < t < p['end']+.05 and SPR.get((i, 'in')):
            C, A, x0, y0 = SPR[i, 'in']; q = (t-p['start'])/p['d']; cx, cy = p['px'][:2]
            if p['mode'] == 'drop': draw(im, C, A, about(cx, cy, *(2*[min(1, .55+q*1.4)]), 0, 0, -p['lift']*(1-bounce(q)), x0, y0), min(1, q*6))
            elif p['mode'] == 'pop': e = max(.02, back(q)); draw(im, C, A, about(cx, cy, e, e, 0, 0, 0, x0, y0))
            else: by = y0+A.shape[0]-3; e = max(.02, back(q, 1)); draw(im, C, A, about(cx, by, 1, e, 0, 0, 0, x0, y0))
    if SS and t > I['sailt']:
        h, ex, ez = (np.array(v[:2]) for v in I['hub']); J = np.c_[ex-h, ez-h]; an = TR['sails'][f][0]-I['sail0'][0]; c, s = math.cos(an), math.sin(an); L = J@np.array([[c, s], [-s, c]])@np.linalg.inv(J)*max(.02, back((t-I['sailt'])/.6)); draw(im, SS[0]*tn, SS[1], np.c_[L, h-L@(h-np.array(SS[2:]))])
    for j, q in enumerate(TR['boats'][f]):
        if q and j < len(BS) and BS[j]:
            C, A, x0, y0 = BS[j]; b0 = I['boat0'][j]; s = b0[2]/q[2]; draw(im, C*tn, A, about(b0[0], b0[1], s, s, q[3]*.8, q[0]-b0[0], q[1]-b0[1], x0, y0), ztest=(dz, q[2]-6))
    for j, q in sorted(enumerate(TR['workers'][f]), key=lambda v: -(v[1][2] if v[1] else 0)):
        if not q or not WS: continue
        x, y, d, hx, hy, sx, sy, rot, lean = q; x0, y0 = int(max(0, min(x, sx)-8)), int(max(0, min(y, sy)-8)); x1, y1 = int(min(X, max(x, sx)+8)), int(min(Y, max(y, sy)+8))
        if x1-x0 > 4 and y1-y0 > 4 and dz[min(Y-1, max(0, int(y)-2)), min(X-1, max(0, int(x)))] > d-1.5:
            m = np.zeros((y1-y0, x1-x0), F32); cv2.line(m, (int(x-x0), int(y-y0)), (int(sx-x0), int(sy-y0)), 1, 5, cv2.LINE_AA); im[y0:y1, x0:x1] *= (1-.42*cv2.GaussianBlur(m, (5, 5), 1.4)*float(min(1, tn.mean()*1.1)))[..., None]
        n = j*8+int(round(rot/(math.pi/4))) % 8; sp = WS.get(n)
        if sp: C, A, u, v = sp; g = I['wgrid'][n]; s = g[2]/d; draw(im, C*tn, A, about(g[0], g[1], s, s, lean*.35, x-g[0], y-g[1], u, v), ztest=(dz, d-1.2))
    for x, y, d, rr, al, sm in TR['puffs'][f]:
        rr = max(1.5, rr*1.25); col = np.array((236, 232, 230) if sm or I['snow'] else (150, 176, 196), F32)*np.clip(tn*.45+.55, 0, 1); draw(im, np.broadcast_to(col*lit, (64, 64, 3)).astype(F32), BALL, np.array([[rr/32, 0, x-rr], [0, rr/32, y-rr]]), min(.9, al*(1.1 if sm else .85)))
    z = 1+.045*t/I['T']; s = OW/X*z; M = np.array([[s, 0, OW/2-s*X/2], [0, s, OH*.45-s*Y*.45]]); big = cv2.warpAffine(im, M, (OW, OH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    big += (big-cv2.GaussianBlur(big, (0, 0), 1.4))*.35
    if I['snow']:
        for x, y, r, ph in flakes: cv2.circle(big, (int((x+18*math.sin(t*1.3+ph))*OW/X), int(((y+t*(60+38*r)) % Y)*OH/Y)), int(round(r*1.3)), (250, 246, 242), -1, cv2.LINE_AA)
    n = day(t, I['T'], a.days)
    if n not in LAY: q = np.asarray(layer((OW, OH), n)).astype(F32)[:int(OH*.13)]; LAY.clear(); LAY[n] = (q[..., 2::-1], q[..., 3:]/255)
    c, al = LAY[n]; R = big[:len(c)]; R += (c-R)*al; return np.clip(big, 0, 255).astype(np.uint8)
LAY = {}
if a.at:
    for t in a.at.split(','): cv2.imwrite(f'{a.stills}/{a.world}_c{float(t):05.2f}.jpg', frame(round(float(t)*fps)), [1, 93])
else:
    f0, f1 = map(int, a.frames.split(':')) if a.frames else (0, len(TR['workers'])); f1 = min(f1, len(TR['workers']))
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', a.size, '-r', str(fps), '-i', '-', '-c:v', 'libx264', '-threads', '1', '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', a.out], stdin=subprocess.PIPE)
    for f in range(f0, f1): p.stdin.write(frame(f).tobytes())
    p.stdin.close(); sys.exit(p.wait())
