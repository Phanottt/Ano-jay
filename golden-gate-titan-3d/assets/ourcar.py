# Our own car: the saloon with its dashboard, wheel, mirror and wipers taken out and the driver's door cut free.
# Car space: metres, origin on the road under the middle, x right, y up, -z ahead. The door is saved about its hinge.
import json, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import save, OUT
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
HINGE = np.array([-0.885, 0, -0.865]); LOW = [(-.865, .295), (-.885, .70), (-.862, .905), (.195, .905), (.20, .295)]; UP = [(-.715, .905), (-.245, 1.303), (.262, 1.303), (.195, .905)]
OUTLINE = [(-.865, .295), (-.885, .70), (-.862, .905), (-.715, .905), (-.245, 1.303), (.262, 1.303), (.195, .905), (.20, .295)]
def load(n):
    J = json.load(open(OUT + n + '.json')); b = open(OUT + n + '.bin', 'rb').read(); S = J['stride']; return np.frombuffer(b, 'f4', J['verts'] * S).reshape(-1, S).astype('f8'), np.frombuffer(b, 'u4', J['tris'] * 3, J['verts'] * S * 4).reshape(-1, 3)
v, t = load('car-saloon'); _, q = np.unique(np.round(v[:, :3] * 2000).astype(int), axis=0, return_inverse=True); q = q.reshape(-1); a = q[t]; n = q.max() + 1; e = np.concatenate([a[:, :2], a[:, 1:]])
lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False)[1][a[:, 0]]; T = v[t]; lo = np.zeros((lab.max() + 1, 3)) + 9; hi = -lo; np.minimum.at(lo, lab, T[:, :, :3].min(1)); np.maximum.at(hi, lab, T[:, :, :3].max(1)); lo, hi = lo[lab], hi[lab]; c = T[:, :, :3].mean(1); size = (hi - lo).max(1)
inside = T[:, 0, 9] == 6
gone = (size < 0.75) & (lo[:, 0] > -.60) & (hi[:, 0] < .60) & (lo[:, 2] > -1.12) & (hi[:, 2] < -.25) & (lo[:, 1] > .5)                              # wheel, stalks, wipers, vents, mirror
gone |= (size < 0.5) & (lo[:, 1] > 1.2) & (np.abs(c[:, 0]) < .13) & (np.abs(c[:, 2] + .24) < .08)
gone |= (T[:, :, 1].min(1) > .55) & (T[:, :, 1].max(1) < 1.03) & (np.abs(T[:, :, 0]).max(1) < .705) & (T[:, :, 2].max(1) < -.44) & (T[:, :, 2].min(1) > -1.0) & inside   # the old dashboard
nx = np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]); nx /= np.linalg.norm(nx, axis=1, keepdims=True) + 1e-12; screen = (T[:, 0, 8] == 1) & (c[:, 2] < -.2) & (np.abs(nx[:, 0]) < .5)
print('gone', gone.sum(), 'screen', screen.sum(), 'box', T[screen][:, :, :3].min((0, 1)), T[screen][:, :, :3].max((0, 1)))
np.save(os.path.dirname(os.path.abspath(__file__)) + '/cache/screen.npy', T[screen])
def split(tri, a, b, sgn):      # cut by the line a-b in (z, y): (kept side, other side)
    return split_d(tri, lambda p: sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[2] - a[0])))
def split_d(tri, d):
    s = [d(p) for p in tri]; I, O = [], []
    for i in range(3):
        p, r, x, y = tri[i], tri[(i + 1) % 3], s[i], s[(i + 1) % 3]; (I if x >= 0 else O).append(p)
        if (x >= 0) != (y >= 0): m = p + (r - p) * (x / (x - y)); m[8:10] = p[8:10]; I.append(m); O.append(m)
    f = lambda P: [np.array([P[0], P[i], P[i + 1]]) for i in range(1, len(P) - 1)]; return f(I), f(O)
def cut(tris, poly):
    area = sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(poly, poly[1:] + poly[:1])); sg = 1 if area > 0 else -1; IN, OUTS = list(tris), []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        nxt = []
        for tr in IN: i, o = split(tr, a, b, sg); nxt += i; OUTS += o
        IN = nxt
    return IN, OUTS
whole_in = (size < .3) & (hi[:, 0] < -.63) & (lo[:, 2] > -.9) & (hi[:, 2] < .22) & (lo[:, 1] > .3)       # handles, armrest, mirror: go with the door whole
keep = ~gone & ~screen; near = keep & ~whole_in & (T[:, :, 0].min(1) < -.45) & (T[:, :, 2].min(1) < .27) & (T[:, :, 2].max(1) > -.9) & (T[:, :, 1].max(1) > .29)
near &= ~(inside & (c[:, 0] > -.62))
door, body = [], [x for x in T[keep & ~near & ~whole_in]]
for tr in T[near]:
    i1, o1 = cut([tr], LOW); i2, o2 = cut(o1, UP)
    for P, x0, k in ((i1, -.640, 0.), (i2, -.600 - .905 * .13 / .398, .13 / .398)):      # a straight cut from the cabin side: whole triangles would leave a saw edge
        for x in P:
            n = np.cross(x[1, :3] - x[0, :3], x[2, :3] - x[0, :3]); cowl = abs(n[1]) > .5 * np.linalg.norm(n) and x[:, 2].max() < -.66 and x[:, 1].min() > .80      # the panel between bonnet and windscreen stays on the car
            i, o = split_d(x, lambda p: (-.785 if cowl else x0 + k * p[1]) - p[0]); door += i; body += o
    body += o2
old_card = [x for x in door if x[0, 9] == 6]; door = [x for x in door if x[0, 9] != 6] + [x for x in T[whole_in & keep] if x[0, 9] != 6]
D = np.array(door); B = np.array(body); print('door', len(D), D[:, :, :3].min((0, 1)).round(3), D[:, :, :3].max((0, 1)).round(3), 'old card', len(old_card), 'body', len(B))
# edges: a painted return round the door and round the hole it leaves
P = [];
for (z0, y0), (z1, y1) in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
    k = max(1, int(np.hypot(z1 - z0, y1 - y0) / .04)); P += [(z0 + (z1 - z0) * i / k, y0 + (y1 - y0) * i / k) for i in range(k)]
P = np.array(P); allp = np.concatenate([D.reshape(-1, 10), B.reshape(-1, 10)]); allp = allp[(allp[:, 0] < -.5) & (allp[:, 9] != 6) & (allp[:, 8] != 1)]
xo = np.array([allp[np.hypot(allp[:, 2] - z, allp[:, 1] - y) < .05][:, 0].min() if (np.hypot(allp[:, 2] - z, allp[:, 1] - y) < .05).any() else np.nan for z, y in P]); xo[xo < -.93] = np.nan; i = np.arange(len(P)); ok = ~np.isnan(xo); xo = np.interp(i, i[ok], xo[ok], period=len(P)); xo = (np.roll(xo, 1) + xo + np.roll(xo, -1)) / 3 + .004
cen = np.array([-.33, .80])
def ribbon(P, x0, x1, kind, lay=0, skip=None):
    o = []; m = len(P)
    for i in range(m):
        j = (i + 1) % m
        if skip is not None and skip[i] and skip[j]: continue
        d = P[j] - P[i]; nn = np.array([0, d[0], -d[1]]) / (np.hypot(*d) + 1e-9); Q = [(x0[i], *P[i]), (x0[j], *P[j]), (x1[j], *P[j]), (x1[i], *P[i])]; C = [np.array([q[0], q[2], q[1], *nn, 0, 0, kind, lay]) for q in Q]; o += [np.array([C[0], C[1], C[2]]), np.array([C[0], C[2], C[3]])]
    return o
shrink = lambda P, e: P + (cen - P) / np.linalg.norm(cen - P, axis=1, keepdims=True) * e
xi = np.array([-.672 if y < .90 else -.672 + (y - .90) / .40 * .13 for z, y in P])
door += ribbon(shrink(P, .006), xo, np.minimum(xi - .0, xo + .16), 0); cw = (P[:, 1] > .89) & (P[:, 0] < -.70); body += ribbon(P, xo, np.where(cw, -.785, np.maximum(xi + .02, xo + .05)), 0) + ribbon(shrink(P, .012), xi - .012, xi + .012, 6, 0, cw) + ribbon(P, xi + .012, xi + .012 + 1e-4, 6, 0, cw)
# upper frame of the door, inner face; and the inner lining of the opening
def face(A, B2, xa, xb, kind):
    o = []; m = len(A)
    for i in range(m): j = (i + 1) % m; C = [np.array([x, p[1], p[0], 1, 0, 0, 0, 0, kind, 0]) for x, p in ((xa[i], A[i]), (xa[j], A[j]), (xb[j], B2[j]), (xb[i], B2[i]))]; o += [np.array([C[0], C[1], C[2]]), np.array([C[0], C[2], C[3]])]
    return o
up = P[:, 1] > .905; door += [q for i, q in enumerate(face(shrink(P, .006), shrink(P, .050), np.minimum(xi, xo + .16), np.minimum(xi, xo + .16), 6)) if up[i // 2] and up[(i // 2 + 1) % len(P)]]
D = np.array(door); B = np.array(body); D[:, :, :3] -= HINGE
for nme, X in (('our-door', D), ('our-body', B)): X = X.reshape(-1, 10); X[:, 3:6] /= np.linalg.norm(X[:, 3:6], axis=1, keepdims=True) + 1e-9; save(nme, X[:, :3], X[:, 3:6], X[:, 6:8], X[:, 8:10])
