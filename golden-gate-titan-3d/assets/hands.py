# CC0 MakeHuman base mesh + default rig -> a hand with its wrist and a jacket sleeve, in four poses that the film blends:
# closed round a steering wheel rim; the same with the index raised; with middle and ring raised; and an easy open hand.
# Hand space: x along the rim to the thumb, y away from the driver, z out of the palm, origin at the rim centre. info = [cloth, share of the forearm]
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from pack import *
V, T, FV, FT, G = [], [], [], [], []; g = ''
for l in open(CACHE + 'base.obj'):
    s = l.split()
    if not s: continue
    if s[0] == 'v': V.append([float(x) for x in s[1:4]])
    elif s[0] == 'vt': T.append([float(x) for x in s[1:3]])
    elif s[0] == 'g': g = s[1]
    elif s[0] == 'f': a = [q.split('/') for q in s[1:]]; FV.append([int(q[0]) - 1 for q in a]); FT.append([int(q[1]) - 1 for q in a]); G.append(g)
V = np.array(V) * 0.1; T = np.array(T); rig = json.load(open(CACHE + 'rig.default.json')); rig = rig.get('bones', rig); W = json.load(open(CACHE + 'weights.default.json'))['weights']
cube = {}
for f, g in zip(FV, G):
    if g.startswith('joint-'): cube.setdefault(g, set()).update(f)
def pt(e): return V[sorted(cube[e['cube_name']])].mean(0) if e['strategy'] == 'CUBE' else V[e['vertex_indices']].mean(0)
arm = [b for b in rig if b.endswith('.L') and any(k in b for k in ('lowerarm', 'wrist', 'finger', 'metacarpal'))]; H = {b: pt(rig[b]['head']) for b in arm}; E = {b: pt(rig[b]['tail']) for b in arm}
vw = np.zeros((len(V), len(arm)))
for i, b in enumerate(arm):
    for v, w in W.get(b, []): vw[v, i] = w
tot = vw.sum(1); used = tot > 0.98; faces = [i for i, f in enumerate(FV) if G[i] == 'body' and all(used[v] for v in f)]
nz = lambda v: v / np.linalg.norm(v)
def rot(ax, deg): a = np.radians(deg); x, y, z = nz(ax); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
across = nz(H['finger2-1.L'] - H['finger5-1.L']); fwd = nz((H['finger3-1.L'] + H['finger4-1.L']) / 2 - H['wrist.L']); fwd = nz(fwd - across * (fwd @ across)); palm = nz(np.cross(across, fwd)); thumbside = E['finger1-3.L'] - H['wrist.L']
curl = -1 if ((rot(across, 40) @ (E['finger3-1.L'] - H['finger3-1.L'])) @ palm) < ((E['finger3-1.L'] - H['finger3-1.L']) @ palm) else 1
if thumbside @ palm < 0: palm = -palm; curl = -curl
GRIP = {'finger2': (40, 60, 36), 'finger3': (48, 63, 40), 'finger4': (53, 64, 40), 'finger5': (58, 60, 38)}; up = lambda *k: {f: ((14, 46, 24) if f in k else (31, 60, 36) if k and f in ('finger3', 'finger5', 'finger2') else GRIP[f]) for f in GRIP}
POSES = [GRIP, {**GRIP, 'finger2': (12, 44, 22)}, {**GRIP, 'finger3': (20, 50, 28), 'finger4': (30, 54, 32)}, {'finger2': (10, 20, 12), 'finger3': (14, 24, 15), 'finger4': (18, 27, 16), 'finger5': (22, 26, 16)}]
SPLAY = {'finger2': 5, 'finger3': 1, 'finger4': -4, 'finger5': -10}
def posed(BEND, opened):
    Xf = {}
    def pose(b):
        if b in Xf: return Xf[b]
        par = rig[b]['parent']; R0, t0 = pose(par) if par in arm else (np.eye(3), np.zeros(3)); R = np.eye(3); f, _, s = b[:-2].partition('-')
        if f in BEND:
            R = rot(across, curl * BEND[f][int(s) - 1])
            if opened and s == '1': R = rot(palm, SPLAY[f] * (1 if (rot(palm, 5) @ fwd) @ across > 0 else -1)) @ R
        if f == 'finger1' and s in ('2', '3'): d = nz(E[b] - H[b]); ax = nz(np.cross(d, palm)); R = rot(ax, (4, 8)[int(s) - 2] if opened else (14, 24)[int(s) - 2])
        h = H[b]; Rw = R0 @ R; Xf[b] = (Rw, R0 @ h + t0 - Rw @ h); return Xf[b]
    P = np.zeros_like(V)
    for i, b in enumerate(arm): R, t = pose(b); P += vw[:, [i]] * (V @ R.T + t)
    return P / np.maximum(tot, 1e-6)[:, None], Xf
P0, Xf = posed(GRIP, False); A = np.stack([across, fwd, palm]); k0 = (H['finger3-1.L'] + H['finger4-1.L']) / 2; at = lambda b, p: Xf[b][0] @ p + Xf[b][1]; pip = at('finger3-2.L', H['finger3-2.L']); tip = at('finger3-3.L', E['finger3-3.L'])
c = (k0 + tip) / 2 * 0.55 + (pip + k0) / 2 * 0.45; c = c - A[0] * ((c - k0) @ A[0]); to = lambda p: (p - c) @ A.T; wrist = to(H['wrist.L']); elbow = to(H['lowerarm01.L']); print('det', np.linalg.det(A), 'WRIST', wrist.round(4), 'ELBOW', elbow.round(4), 'tip', to(tip).round(3), 'knuckle', to(k0).round(3))
ids = sorted({v for f in faces for v in FV[f]}); re = {v: i for i, v in enumerate(ids)}; fore = [i for i, b in enumerate(arm) if 'lowerarm' in b]; fw = vw[:, fore].sum(1) / np.maximum(tot, 1e-6)
def surf(Q):       # subdivided the same way every time, so the corners line up
    me = bpy.data.meshes.new('h'); me.from_pydata(Q[ids].tolist(), [], [[re[v] for v in FV[f]] for f in faces]); me.uv_layers.new(); me.uv_layers.active.uv.foreach_set('vector', np.array([T[t] for f in faces for t in FT[f]], 'f4').reshape(-1)); me.shade_smooth()
    o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); return corners(e)
S = [surf(to(posed(b, i == 3)[0])) for i, b in enumerate(POSES)]; p, n, uv, _ = S[0]; uv = uv.copy(); uv[:, 1] = 1 - uv[:, 1]; w = np.clip(surf(np.stack([fw, fw * 0, fw * 0], 1))[0][:, 0], 0, 1)
ax = nz(elbow - wrist); s = (p - wrist) @ ax; keep = np.repeat(s.reshape(-1, 3).min(1) < .075, 3)          # skin ends inside the sleeve
X = np.concatenate([p, n, uv, np.stack([w * 0, w], 1)] + [q for k in S[1:] for q in (k[0] - p, k[1])], 1)[keep]
# the sleeve: rings round the forearm that hang a little loose, gathered at the cuff and at the elbow
L = np.linalg.norm(elbow - wrist); u1 = nz(np.cross(ax, [0, 1, 0.2])); u2 = np.cross(ax, u1); rng = np.random.default_rng(5); ph = rng.uniform(0, 6.28, 40); ring = p[(s > .0) & (s < L)]; rs = s[(s > .0) & (s < L)]
def limb(x):       # mean and half sizes of the arm at distance x from the wrist
    q = ring[np.abs(rs - np.clip(x, .01, L - .03)) < .012] - wrist - ax * np.clip(x, .01, L - .03); a, b = q @ u1, q @ u2; return (a.max() + a.min()) / 2, (b.max() + b.min()) / 2, np.ptp(a) / 2, np.ptp(b) / 2
CUFF = 0.022; xs = np.concatenate([[CUFF + .030, CUFF + .012, CUFF + .002, CUFF - .001, CUFF, CUFF + .002], np.linspace(CUFF + .006, L + .16, 150)]); M = 96; VV = np.zeros((len(xs), M + 1, 3)); fold = lambda a, k: (1 - abs(np.sin(a * .5))) ** k
for i, x in enumerate(xs):
    ca, cb, ra, rb = limb(max(x, .012)); inner = i < 4; y = max(0, x - CUFF); ease_ = .0085 + .010 * min(1, y / .10) + .007 * min(1, max(0, (y - .10) / .12))
    for j in range(M + 1):
        a = 2 * np.pi * j / M; band = np.exp(-((y - .047) / .0035) ** 2); wr = 0
        if y > .042:
            k = min(1, (y - .042) / .03)
            for m in range(7): wr += k * (.0040 + .0022 * (m % 3)) * fold((y * (70 + 13 * m) + 1.4 * np.sin(a + ph[m]) + 0.9 * np.sin(2 * a + ph[m + 8]) + ph[m + 16]) , 3.0) * max(0, np.sin(a * (1 + m % 2) + ph[m + 24])) * (.55 + .45 * np.cos(y * 23 + ph[m + 30]))
            wr -= .002
        r = (ease_ + wr - .003 * band - (.0016 if inner else 0)); VV[i, j] = wrist + ax * x + u1 * (ca + (ra + r) * np.cos(a)) + u2 * (cb + (rb + r) * np.sin(a))
du = np.gradient(VV, axis=0); dv = np.gradient(VV, axis=1); dv[:, 0] = dv[:, -1] = (VV[:, 1] - VV[:, -2]) / 2; N = np.cross(dv, du); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12; out = np.einsum('ijk,ijk->ij', N, VV - (wrist + ax * xs[:, None, None])); N *= np.where(out < 0, -1, 1)[..., None]; N[:3] *= -1
UV = np.stack(np.broadcast_arrays(np.arange(M + 1)[None] / M * .30, xs[:, None]), 2); quad = lambda A3: np.stack([A3[:-1, :-1], A3[1:, :-1], A3[1:, 1:], A3[:-1, :-1], A3[1:, 1:], A3[:-1, 1:]], 2).reshape(-1, A3.shape[2])
sp, sn, su = quad(VV), quad(N), quad(UV); one = np.ones((len(sp), 1)); X = np.concatenate([X, np.concatenate([sp, sn, su, one, one] + [np.zeros_like(sp), sn] * 3, 1)])
save('hand', X[:, :3], X[:, 3:6], X[:, 6:8], X[:, 8:10], X[:, 10:])
