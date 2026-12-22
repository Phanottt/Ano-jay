# Runners for the people test: the CC0 MakeHuman base mesh (male and female), dressed by pushing the skin outwards, skinned to a hand-made run cycle.
#   python assets/people.py <folder that holds data/ of the MPFB add-on>  (numpy)  -> public/models/people.{json,bin}
# Every frame of the cycle is stored as positions and normals (half floats); the shader blends between two of them.
import sys, json, gzip, re, os, numpy as np
D = sys.argv[1] + '/data/'; F = 24; CELL = 0.021; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/models/people')
V = []; J = {}; faces = []; g = ''
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        f = [int(x.split('/')[0]) - 1 for x in p[1:]]
        if g == 'body': faces.append(f)
        elif g.startswith('joint-'): J.setdefault(g[6:], set()).update(f)
V = np.array(V); W = json.load(open(D + 'rigs/standard/weights.default.json')); W = W.get('weights', W)
BONES = ['pelvis', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
def group(n):
    s = 'L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''; b = n.split('.')[0]
    if re.match('upperleg', b): return 'thigh' + s
    if re.match('lowerleg', b): return 'shin' + s
    if re.match('foot|toe', b): return 'foot' + s
    if re.match('upperarm', b): return 'arm' + s
    if re.match('lowerarm|wrist|metacarpal|finger', b): return 'fore' + s
    if re.match('spine0[123]|clavicle|shoulder|breast', b): return 'chest'
    if re.match('root|pelvis|spine0[45]', b): return 'pelvis'
    return 'head'
K = np.zeros((len(V), len(BONES)))
for n, L in W.items():
    j = BONES.index(group(n)); L = np.array(L)
    if len(L): np.add.at(K[:, j], L[:, 0].astype(int), L[:, 1])
K /= np.maximum(K.sum(1, keepdims=True), 1e-9)
key = lambda k, p: np.interp(p % 1, *zip(*([(k[-1][0] - 1, k[-1][1])] + k + [(k[0][0] + 1, k[0][1])])))
def smooth(k, p): return sum(key(k, p + d) * w for d, w in ((-.05, .2), (-.025, .2), (0, .2), (.025, .2), (.05, .2)))
HIP = [(0, 28), (.18, 4), (.36, -26), (.5, -8), (.68, 40), (.82, 56), (.93, 42)]; KNEE = [(0, 16), (.1, 36), (.2, 28), (.36, 10), (.5, 72), (.62, 108), (.75, 86), (.9, 26)]; ANK = [(0, 4), (.15, 16), (.36, -28), (.5, -20), (.7, 0), (.9, 6)]
def rx(a): c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def noise(p, f, s): r = np.random.default_rng(s); d = r.normal(size=(7, 3)) * f; q = r.uniform(0, 6.28, 7); return np.sin(p @ d.T + q).mean(1)
bodies = []; blob = b''
for sex in ('male', 'female'):
    P = V.copy()
    with gzip.open(D + f'targets/macrodetails/universal-{sex}-young-averagemuscle-averageweight.target.gz', 'rt') as fh:
        for l in fh:
            if l[0] == '#' or not l.strip(): continue
            i, x, y, z = l.split(); P[int(i)] += [float(x), float(y), float(z)]
    P *= 0.1; j = {k: P[list(v)].mean(0) for k, v in J.items()}; used = sorted({i for f in faces for i in f}); low = P[used, 1].min(); P[:, 1] -= low
    for k in j: j[k] = j[k] - [0, low, 0]
    tri = np.array([t for f in faces for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]])]); N = np.zeros_like(P); fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); [np.add.at(N, tri[:, c], fn) for c in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    # clothes. region: 0 skin, 1 jacket, 2 trousers, 3 shoes, 4 hair
    dom = K.argmax(1); R = np.zeros(len(P), int); hip, knee, ank, eye, el = j['l-upper-leg'], j['l-knee'], j['l-ankle'], j['l-eye'], j['l-elbow']; wr = j['l-hand']
    R[np.isin(dom, [7, 8, 10, 11])] = 2; R[np.isin(dom, [9, 12])] = 3; R[(dom == 0)] = 2; R[(dom <= 1) & (P[:, 1] > hip[1] - 0.02)] = 1; R[np.isin(dom, [3, 5])] = 1
    for s, b in ((1, 4), (-1, 6)): e, w = el * [s, 1, 1], wr * [s, 1, 1]; u = ((P - e) @ (w - e)) / ((w - e) @ (w - e)); R[(dom == b) & (u < 0.95)] = 1
    R[(dom == 2) & (P[:, 1] < j['neck'][1] + 0.035)] = 1
    top = P[used, 1].max(); H = (dom == 2) & (((P[:, 1] > eye[1] + 0.065) & (P[:, 2] < eye[2] + 0.02)) | ((P[:, 2] < eye[2] - 0.085) & (P[:, 1] > eye[1] - (0.05 if sex == 'male' else 0.13)))); R[H] = 4
    off = np.zeros(len(P)); fold = noise(P * [1, 2.2, 1], 17, 3) + 0.6 * noise(P, 38, 5); off[R == 1] = 0.021 + 0.011 * fold[R == 1]; off[R == 2] = 0.014 + 0.010 * fold[R == 2] + 0.016 * np.clip((knee[1] + .1 - P[R == 2, 1]) / knee[1], 0, 1); off[R == 3] = 0.009; off[R == 4] = 0.016 + 0.008 * fold[R == 4]
    hem = (R == 1) & (dom <= 1) & (P[:, 1] < hip[1] + 0.10); off[hem] += 0.014; P2 = P + N * off[:, None]
    # fewer corners: those in one small cell and one region become one
    cell = {}; idx = np.zeros(len(P), int); keep = []
    for i in used:
        c = CELL * (0.6 if dom[i] == 2 and R[i] == 0 else 1); q = (R[i], dom[i], *np.round(P2[i] / c).astype(int))
        if q not in cell: cell[q] = len(keep); keep.append([])
        idx[i] = cell[q]; keep[cell[q]].append(i)
    X = np.array([P2[k].mean(0) for k in keep]); KW = np.array([K[k].mean(0) for k in keep]); RG = np.array([R[k[0]] for k in keep]); T = idx[tri]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; T = np.unique(np.sort(T, 1), axis=0, return_index=True)[1]; T0 = idx[tri]; T0 = T0[(T0[:, 0] != T0[:, 1]) & (T0[:, 1] != T0[:, 2]) & (T0[:, 0] != T0[:, 2])]; T = T0[np.sort(T)]
    frames = []; ys = []; legs = {}
    m = lambda k: j[k]; mir = lambda p, s: p * [s, 1, 1]
    for f in range(F):
        p = f / F; tw = 9 * np.cos(2 * np.pi * (p - .82)); lean = 13; M = [None] * len(BONES); O = [None] * len(BONES)      # M: rotation, O: where the joint went; x' = M (x - joint) + O
        root = j['pelvis'] * 1.0; q0 = ry(-tw * .6) @ rx(4); M[0], O[0], j0 = q0, root, {0: root}
        def child(i, par, joint, rot): M[i] = M[par] @ rot; O[i] = M[par] @ (joint - j0[par]) + O[par]; j0[i] = joint
        child(1, 0, m('spine-3'), ry(tw * 1.5) @ rx(lean - 2)); child(2, 1, m('neck'), ry(-tw * .9) @ rx(-lean + 3))
        for s, a, b, th, sh, ft, ph in ((1, 3, 4, 7, 8, 9, 0.0), (-1, 5, 6, 10, 11, 12, 0.5)):
            q = p + ph; child(th, 0, mir(hip, s), rx(-smooth(HIP, q)) @ rz(-s * 2)); child(sh, th, mir(knee, s), rx(smooth(KNEE, q))); child(ft, sh, mir(ank, s), rx(-smooth(ANK, q)))
            sw = smooth(HIP, q + .5) * .95 - 16; d = mir(m('l-elbow') - m('l-shoulder'), s); hang = np.degrees(np.arctan2(abs(d[0]), -d[1])); child(a, 1, mir(m('l-shoulder'), s), rx(-sw) @ rz(-s * (hang - 13))); child(b, a, mir(el, s), rz(s * 0) @ rx(-(88 + .35 * sw)) @ ry(-s * 14))
        Y = sum(KW[:, i:i + 1] * ((X - j0[i]) @ M[i].T + O[i]) for i in range(len(BONES))); frames.append(Y)
        legs[f] = [Y[KW[:, i] > .6, 1].min() for i in (9, 12)]
    # the hips ride at the height that puts the standing foot on the road, and rise a little in the two moments when neither foot is down
    st = [min(legs[f]) for f in range(F)]; h = np.array(st); air = np.array([((f / F) % .5) > .37 for f in range(F)]); fl = np.where(~air)[0]; base = np.interp(np.arange(-F, 2 * F), np.concatenate([fl - F, fl, fl + F]), np.concatenate([h[fl]] * 3))[F:2 * F]; base[air] -= 0.03; base = np.minimum(base, h); base = np.array([base[[(f - 1) % F, f, (f + 1) % F]].mean() for f in range(F)])
    A = np.zeros((2 * F, len(X), 4), 'f4')
    for f, Y in enumerate(frames):
        Y = Y - [0, base[f], 0]; n = np.zeros_like(Y); fnn = np.cross(Y[T[:, 1]] - Y[T[:, 0]], Y[T[:, 2]] - Y[T[:, 0]]); [np.add.at(n, T[:, c], fnn) for c in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); A[2 * f, :, :3] = Y; A[2 * f, :, 3] = RG; A[2 * f + 1, :, :3] = n
    a, t = A.astype('<f2').tobytes(), T.astype('<u4').tobytes(); bodies.append(dict(verts=len(X), tris=len(T), at=len(blob), index=len(blob) + len(a))); blob += a + t; print(sex, bodies[-1], 'height', round(float(top - 0), 2), 'sole range', np.round(h.min(), 2), np.round(h.max(), 2), 'regions', np.bincount(RG))
open(OUT + '.bin', 'wb').write(blob); json.dump(dict(frames=F, stride=2.15, bodies=bodies), open(OUT + '.json', 'w')); print(len(blob) // 1024, 'KB')
