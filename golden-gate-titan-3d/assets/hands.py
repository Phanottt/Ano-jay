# CC0 MakeHuman base mesh + default rig -> two forearms with hands closed round a steering wheel rim.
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
across = nz(H['finger2-1.L'] - H['finger5-1.L'])                         # little finger to index finger: runs along the rim
fwd = nz((H['finger3-1.L'] + H['finger4-1.L']) / 2 - H['wrist.L']); fwd = nz(fwd - across * (fwd @ across)); palm = nz(np.cross(across, fwd))
thumbside = E['finger1-3.L'] - H['wrist.L']
curl = -1 if ((rot(across, 40) @ (E['finger3-1.L'] - H['finger3-1.L'])) @ palm) < ((E['finger3-1.L'] - H['finger3-1.L']) @ palm) else 1
# which side is the palm? the thumb tip lies towards it
if thumbside @ palm < 0: palm = -palm; curl = -curl
BEND = {'finger2': (40, 62, 38), 'finger3': (48, 64, 40), 'finger4': (52, 64, 40), 'finger5': (56, 60, 38)}
Xf = {}
DEV = 26 if ((rot(palm, -26) @ (H['lowerarm01.L'] - H['wrist.L'])) @ across) < ((rot(palm, 26) @ (H['lowerarm01.L'] - H['wrist.L'])) @ across) else -26
def pose(b):
    if b in Xf: return Xf[b]
    par = rig[b]['parent']; R0, t0 = pose(par) if par in arm else (np.eye(3), np.zeros(3)); R = np.eye(3)
    f, _, s = b[:-2].partition('-')
    if f in BEND: R = rot(across, curl * BEND[f][int(s) - 1])
    if f == 'finger1': R = {1: rot(fwd, 0) @ rot(palm, 0), 2: np.eye(3), 3: np.eye(3)}[int(s)]
    if f == 'finger1' and s in ('2', '3'): d = nz(E[b] - H[b]); ax = nz(np.cross(d, palm)); R = rot(ax, 14 if s == '2' else 22)
    if f == 'wrist': R = rot(palm, DEV) @ rot(across, -curl * 14)       # wrist cocked back and turned down, so the forearm drops to the elbow
    h = H[b]; Rw = R0 @ R; Xf[b] = (Rw, R0 @ h + t0 - Rw @ h); return Xf[b]
P = np.zeros_like(V)
for i, b in enumerate(arm): R, t = pose(b); P += vw[:, [i]] * (V @ R.T + t)
P /= np.maximum(tot, 1e-6)[:, None]
# rim centre in the closed hand: middle of the ring made by the middle finger and the palm
mids = [Xf[b][0] @ ((H[b] + E[b]) / 2) + Xf[b][1] for b in ('finger3-1.L', 'finger3-2.L', 'finger3-3.L', 'finger4-1.L', 'finger4-2.L', 'finger4-3.L')]; print('ring', [np.round((m - H['wrist.L']) @ np.array([across, fwd, palm]).T, 4) for m in mids])
R, t = Xf['wrist.L']; A = np.stack([R @ across, R @ fwd, R @ palm]); k0 = R @ ((H['finger3-1.L'] + H['finger4-1.L']) / 2) + t; pip = Xf['finger3-2.L'][0] @ H['finger3-2.L'] + Xf['finger3-2.L'][1]; tip = Xf['finger3-3.L'][0] @ E['finger3-3.L'] + Xf['finger3-3.L'][1]
c = (k0 + tip) / 2 * 0.55 + (pip + k0) / 2 * 0.45; c = c - A[0] * ((c - k0) @ A[0]); print('knuckle', (k0 - c) @ A.T, 'pip', (pip - c) @ A.T, 'tip', (tip - c) @ A.T, 'elbow', (pose('lowerarm01.L')[0] @ H['lowerarm01.L'] + pose('lowerarm01.L')[1] - c) @ A.T)
P = (P - c) @ A.T                                                       # x along the rim to the thumb, y away from the driver, z out of the palm
me = bpy.data.meshes.new('h'); ids = sorted({v for f in faces for v in FV[f]}); re = {v: i for i, v in enumerate(ids)}; me.from_pydata(P[ids].tolist(), [], [[re[v] for v in FV[f]] for f in faces]); me.uv_layers.new(); me.uv_layers.active.uv.foreach_set('vector', np.array([T[t] for f in faces for t in FT[f]], 'f4').reshape(-1))
me.shade_smooth(); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p, n, uv, mi = corners(e); uv[:, 1] = 1 - uv[:, 1]
print('det', np.linalg.det(A), 'uv', uv.min(0), uv.max(0)); save('hand', p, n, uv, np.zeros((len(p), 2)))
