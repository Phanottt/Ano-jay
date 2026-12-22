# What the driver sees up close in our car, modelled here from scratch. Car space (see ourcar.py): origin on the road, x right, y up, -z ahead.
# in-door hangs on the door's hinge, in-wheel, in-wiper, in-cup, in-charm and in-mirror are moved by the film. Run ourcar.py first.
import bpy, bmesh, math, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import *
SOFT, HARD, METAL, SCREEN, DIAL, CLOTH, MIRROR, GLASS, RUBBER, THREAD, WOVEN, PAPER, COFFEE, BRASS, WOOD, TASSEL, JEANS, LINING = range(18)
bpy.ops.wm.read_factory_settings(use_empty=True); parts = {}
def emit(name, me, kind, idn=0, angle=40, M=None):
    if angle: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
    p, n, uv, _ = corners(me); 
    if M is not None: p = p @ M[:3, :3].T + M[:3, 3]; n = n @ M[:3, :3].T
    parts.setdefault(name, []).append((p, n, uv, np.tile([kind, idn], (len(p), 1)).astype('f4')))
def mesh(V, F, uv=None, bevel=0, seg=3, sub=0):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.validate()
    if uv is not None: me.uv_layers.new(); me.uv_layers.active.uv.foreach_set('vector', np.array([uv[i] for l in me.polygons for i in l.vertices], 'f4').reshape(-1))
    if bevel or sub:
        o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o)
        if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
        if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = sub
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); return me
def R(ax, d): a = math.radians(d); c, s = math.cos(a), math.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def box(name, kind, c, s, rot=np.eye(3), bevel=0.004, idn=0, seg=3):
    V = [np.array(c) + rot @ (np.array([x, y, z]) * np.array(s) / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]; F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; emit(name, mesh(V, F, bevel=bevel, seg=seg), kind, idn)
def plate(name, kind, c, w, h, rot=np.eye(3), idn=0): V = [np.array(c) + rot @ np.array([x * w / 2, y * h / 2, 0]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; emit(name, mesh(V, [(0, 1, 2, 3)], uv=[(0, 0), (1, 0), (1, 1), (0, 1)]), kind, idn, 0)
def grid(name, kind, f, nu, nv, idn=0, closed=False, angle=35):
    V = [f(i / (nu if closed else nu - 1), j / (nv - 1)) for i in range(nu) for j in range(nv)]; uv = [(i / (nu - 1), j / (nv - 1)) for i in range(nu) for j in range(nv)]; m = nu if closed else nu - 1
    emit(name, mesh(V, [(i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + j + 1, i * nv + j + 1) for i in range(m) for j in range(nv - 1)], uv=uv), kind, idn, angle)
def tube(name, kind, pts, r, n=12, idn=0, closed=False):
    P = np.array(pts, float); N = len(P); r = np.broadcast_to(np.array(r, float), (N,)); up = np.array([0.03, 0.02, 1.0]); T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    def f(u, v): k = min(N - 1, int(round(u * (N if closed else N - 1)))) % N; t = T[k] / np.linalg.norm(T[k]); a = np.cross(t, up); a /= np.linalg.norm(a); b = np.cross(t, a); w = v * 2 * math.pi; return P[k] + r[k] * (math.cos(w) * a + math.sin(w) * b)
    grid(name, kind, f, N, n + 1, idn, closed, 60)
def spline(P, n):
    P = np.array(P, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for u in np.linspace(0, len(P) - 3 - 1e-6, n): i = int(u); t = u - i; a, b, c, d = P[i:i + 4]; out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
# ---- dashboard: one lofted skin, from the foot of the windscreen over the padded top and down to the knees
prof = spline([[-1.00, .905], [-.86, .928], [-.72, .940], [-.655, .940], [-.628, .926], [-.622, .902], [-.638, .872], [-.648, .82], [-.642, .74], [-.622, .675], [-.585, .640], [-.590, .59], [-.640, .53], [-.70, .45]], 110)
DX = -.35                                   # the driver sits here
def dash(u, v):
    x = -.700 + 1.40 * u; z, y = prof[min(109, int(round(v * 109)))]; w = math.exp(-((x - DX) / .245) ** 8); edge = abs(x / .70) ** 6
    y += .004 * math.cos(x * 3) * (v < .5) - .010 * edge * (v < .45); z += .020 * edge * (v > .2)
    top = math.exp(-((z + .69) / .10) ** 2) * (v < .48); y += .034 * w * top; z += .030 * w * (v > .24) * (v < .40)       # hood over the gauges
    if .385 < v < .62 and abs(x - DX) < .205: z -= .055 * min(1, (.205 - abs(x - DX)) / .012) * min(1, (v - .385) / .02) * min(1, (.62 - v) / .03)
    if .42 < v < .69 and abs(x - .035) < .118: z += .012 * min(1, (.118 - abs(x - .035)) / .01) * min(1, (v - .42) / .02) * min(1, (.69 - v) / .02)
    return (x, y, z)
grid('cabin', SOFT, dash, 260, 110)
for s in (-1, 1): tube('cabin', THREAD, [np.array(dash(u, .262)) + [0, .0018 + .001 * s, .003 * s] for u in np.linspace(.01, .99, 240)], .0009, 5)
Z = lambda x, v: dash((x + .70) / 1.40, v)
# gauges: two big, one between
GY, GZ = .832, -.690; T2 = R('x', -13); plate('cabin', HARD, (DX, GY, GZ - .008), .40, .125, T2)
for k, (x, r0) in enumerate(((DX - .098, .052), (DX + .098, .052), (DX, .030))):
    c = np.array([x, GY - (.018 if k == 2 else 0), GZ])
    grid('cabin', HARD, lambda u, v: c + T2 @ np.array([math.cos(u * 6.28318) * (r0 + .001 + .005 * v), math.sin(u * 6.28318) * (r0 + .001 + .005 * v), .022 * v]), 64, 4, 0, True)
    tube('cabin', METAL, [c + T2 @ np.array([math.cos(a) * (r0 + .006), math.sin(a) * (r0 + .006), .022]) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)], .0016, 8, 0, True); plate('cabin', DIAL, c + T2 @ np.array([0, 0, .003]), r0 * 2, r0 * 2, T2, k)
for i in range(4): box('cabin', HARD, (DX - .034 + i * .0226, GY + .034, GZ + .004), (.018, .010, .008), T2, .002, 2 if i in (1, 2) else 0)
# centre stack: vents, radio, heater levers, knobs
CX = .035; tl = R('x', -4); zc = Z(CX, .55)[2]
for sx in (-1, 1):
    x = CX + sx * .055; box('cabin', HARD, (x, .868, -.634), (.098, .046, .020), R('x', 6), .005); [box('cabin', HARD, (x, .853 + k * .0098, -.622), (.086, .0022, .013), R('x', 18), .0008, 0, 2) for k in range(4)]; box('cabin', METAL, (x + .01 * sx, .868, -.6155), (.007, .017, .006), R('x', 18), .002)
box('cabin', HARD, (CX, .800, zc + .004), (.206, .064, .020), tl, .005); plate('cabin', SCREEN, (CX - .004, .808, zc + .0148), .104, .026, tl)
for sx in (-1, 1):
    k = np.array([CX + sx * .080, .802, zc + .014]); tube('cabin', HARD, [k + tl @ np.array([0, 0, d]) for d in (0, .012, .017, .018, .0182)], [.0165, .0158, .0145, .010, 0], 32); tube('cabin', METAL, [k + tl @ np.array([math.cos(a) * .0168, math.sin(a) * .0168, .002]) for a in np.linspace(0, 6.2832, 40, endpoint=False)], .0011, 6, 0, True); box('cabin', METAL, k + tl @ np.array([0, .009, .0185]), (.0018, .008, .0015), tl, .0005, 0, 2)
for i in range(5): box('cabin', HARD, (CX - .042 + i * .019, .781, zc + .017), (.016, .009, .008), tl, .0018, 3 + i)
box('cabin', HARD, (CX, .726, zc + .010), (.206, .050, .016), tl, .004)
for i, x in enumerate((-.03, .045, .02)): box('cabin', HARD, (CX, .742 - .015 * i, zc + .0185), (.150, .0035, .002), tl, .0006, 0, 2); box('cabin', METAL, (CX + x, .742 - .015 * i, zc + .026), (.009, .010, .014), tl, .002)
# trim strip, glove box, end vents
tube('cabin', METAL, [np.array(Z(x, .640)) + [0, 0, .003] for x in np.linspace(.17, .68, 60)], .0030, 8); gz = Z(.42, .53)[2]
def glove(u, v): x = .20 + .43 * u; y = .855 - .150 * v; e = min(u, 1 - u) * .43; f = min(v, 1 - v) * .150; k = min(1, min(e, f) / .010); q = Z(x, .44 + .20 * v); return (x, y, q[2] + .010 * math.sin(k * 1.57))
grid('cabin', SOFT, glove, 60, 40); box('cabin', METAL, (.415, .832, gz + .018), (.034, .016, .010), tl, .003)
for x in (-.625,): box('cabin', HARD, (x, .862, -.632), (.080, .052, .020), R('x', 6), .006); [box('cabin', HARD, (x, .845 + k * .011, -.620), (.066, .0024, .013), R('x', 18), .0008, 0, 2) for k in range(4)]
# things left on the dash: a folded map, a toll receipt that has curled in the sun, a pen
rq = R('y', 14) @ R('x', 1); [box('cabin', PAPER, np.array([.36, .948 + .0022 * k, -.745]) + [.004 * k, 0, .003 * k], (.21, .0016, .105), rq @ R('y', 2.0 * k), .0004, 2, 1) for k in range(4)]
grid('cabin', PAPER, lambda u, v: np.array([-.02, .9445, -.70]) + R('y', -24) @ np.array([(u - .5) * .058, .016 * (abs(v - .42) * 2) ** 2.4, (v - .5) * .125]), 6, 24, 3)
pq = R('y', 62); tube('cabin', HARD, [np.array([.13, .952, -.72]) + pq @ np.array([d, 0, 0]) for d in np.linspace(-.068, .062, 14)] , [.0036] * 12 + [.002, .0006], 12, 2)
# a clip-on cup holder in the right middle vent, and what is in it (the cup moves on its own)
CUP = np.array([.172, .800, -.548]); box('cabin', HARD, CUP + [-.052, .056, -.060], (.070, .012, .034), np.eye(3), .003); box('cabin', HARD, CUP + [-.022, .053, -.042], (.024, .012, .030), np.eye(3), .003)
tube('cabin', HARD, [CUP + np.array([math.cos(a) * .0425, .050, math.sin(a) * .0425]) for a in np.linspace(0, 6.2832, 64, endpoint=False)], .0040, 10, 0, True); tube('cabin', HARD, [CUP + np.array([math.cos(a) * .036, -.030, math.sin(a) * .036]) for a in np.linspace(0, 6.2832, 64, endpoint=False)], .0034, 10, 0, True)
for a in (.6, 2.55, 4.2, 5.4): tube('cabin', HARD, [CUP + np.array([math.cos(a) * r, y, math.sin(a) * r]) for r, y in ((.0425, .050), (.0405, .01), (.036, -.030))], .0034, 8)
cr = lambda y: .0288 + (.0400 - .0288) * y / .112                    # paper cup, 11 cm tall
def cup(u, v):
    a = u * 6.28318; q = v * 1.12
    if q <= 1: y = .112 * q; r = cr(y)
    else: b = (q - 1) / .12 * 4.4; y = .112 + .0022 * math.sin(b); r = cr(.112) + .0022 * (1 - math.cos(b)) * .8
    return (math.cos(a) * r, y - .035, math.sin(a) * r)
grid('cup', PAPER, cup, 72, 60, 0, True); grid('cup', PAPER, lambda u, v: (math.cos(u * 6.28318) * (cr(.112 * v) - .0008), .112 * v - .035, math.sin(u * 6.28318) * (cr(.112 * v) - .0008)), 72, 12, 0, True)
grid('cup', PAPER, lambda u, v: (math.cos(u * 6.28318) * (cr(.030 + .052 * v) + .0016 + .0005 * math.cos(u * 6.28318 * 60)), -.005 + .052 * v, math.sin(u * 6.28318) * (cr(.030 + .052 * v) + .0016 + .0005 * math.cos(u * 6.28318 * 60))), 480, 3, 1, True)
grid('cup', COFFEE, lambda u, v: (math.cos(u * 6.28318) * cr(.103) * v, .068, math.sin(u * 6.28318) * cr(.103) * v), 64, 30, 0, True, 0)
# ---- windscreen, on the model's own glass
S = np.load(CACHE + 'screen.npy'); q = S.reshape(-1, 10)[:, :3]
TRI = S.reshape(-1, 3, 10)[:, :, :3]; lo, hi = q[:, 1].min(), q[:, 1].max()
def cutat(y):        # the glass where it crosses height y, as a line from left to right
    o = []
    for t in TRI:
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if (a[1] - y) * (b[1] - y) < 0: k = (y - a[1]) / (b[1] - a[1]); o.append((a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k))
    return np.array(sorted(o))
SL = {}
def glass(u, v):
    y = lo + (hi - lo) * min(.93, max(.07, v)); k = round(y, 5)
    if k not in SL: SL[k] = cutat(y + 1e-6)
    P_ = SL[k]; x = P_[0, 0] + (P_[-1, 0] - P_[0, 0]) * min(1, max(0, u)); return (x, y, float(np.interp(x, P_[:, 0], P_[:, 1])))
grid('glass', GLASS, glass, 60, 36, 0, False, 80)
# ---- pillar and roof trims by the driver, with a grab of rubber along the glass
def bar(kind, a, b, w, d, name='cabin', idn=0):   # rounded box from a to b
    pts = spline(a, 24) if b is None else np.linspace(a, b, 12); P = np.array(pts)
    def f(u, v): k = int(round(u * (len(P) - 1))); t = np.gradient(P, axis=0)[k]; t = t / np.linalg.norm(t); s = np.cross(t, [0, 0, 1.0]); s /= np.linalg.norm(s); q = np.cross(s, t); a = v * 2 * math.pi; e = 0.45; return P[k] + s * w / 2 * math.copysign(abs(math.cos(a)) ** e, math.cos(a)) + q * d / 2 * math.copysign(abs(math.sin(a)) ** e, math.sin(a))
    grid(name, kind, f, len(P), 33, idn, False, 50)
edge = {}
for s in (-1, 1):       # the trim covers the edge of the glass from inside
    e = [np.array(glass(.5 + .5 * s, v)) for v in (.07, .25, .5, .75, .93)]; e = [e[0] * 1.2 - e[1] * .2] + e[1:] + [e[-1] * 1.35 - e[-2] * .35]; print('EDGE', [np.round(p, 3).tolist() for p in e]); bar(LINING, [p + [-.012 * s, 0, .030] for p in e], None, .062, .052)
bar(LINING, [(-.56, 1.300, -.262), (-.28, 1.316, -.282), (0, 1.320, -.288), (.28, 1.316, -.282), (.56, 1.300, -.262)], None, .034, .044)
grid('cabin', LINING, lambda u, v: (-.60 + 1.20 * u, 1.296 + .036 * math.sin(math.pi * u) ** .6 * min(1, .35 + 2.5 * v), -.275 + 1.10 * v), 40, 30)       # headliner
for x in (-.34, .34): bar(LINING, [(x - .16, 1.296, -.185), (x, 1.300, -.180), (x + .16, 1.296, -.185)], None, .016, .135, idn=1)                       # sun visors, folded up
# ---- mirror on the glass (about its ball joint) and the charm on its string (about the knot)
MIR = np.array([.0, 1.236, -.352]); tube('cabin', HARD, spline([(.0, 1.283, -.352), (.0, 1.272, -.348), (.0, 1.252, -.350)], 8), .007, 10); box('cabin', HARD, (.0, 1.286, -.350), (.034, .012, .030), np.eye(3), .004)
sg = lambda c, e: math.copysign(abs(c) ** e, c); ks = [1, 1, .94, .6, 0]; zs = [.007, -.010, -.020, -.029, -.031]
grid('mirror', HARD, lambda u, v: np.array([sg(math.cos(u * 6.28318), .40) * .112 * ks[min(4, int(round(v * 4)))], sg(math.sin(u * 6.28318), .40) * .031 * ks[min(4, int(round(v * 4)))], zs[min(4, int(round(v * 4)))]]), 56, 5, 0, True, 50); plate('mirror', MIRROR, (0, 0, .0055), .212, .054); box('mirror', HARD, (0, -.031, .001), (.012, .008, .006), np.eye(3), .002)
tube('charm', THREAD, [(0, 0, 0), (0, -.02, 0), (0, -.045, 0), (0, -.068, 0)], .0011, 6)
sph = lambda name, kind, c, r, sy=1.0, idn=0: grid(name, kind, lambda u, v: (c[0] + r * math.sin(math.pi * v) * math.cos(u * 6.28318), c[1] + r * sy * math.cos(math.pi * v), c[2] + r * math.sin(math.pi * v) * math.sin(u * 6.28318)), 32, 18, idn, True)
sph('charm', WOOD, (0, -.074, 0), .0085); sph('charm', BRASS, (0, -.0865, 0), .0042); tube('charm', BRASS, [(math.cos(a) * .0165, -.1085 + math.sin(a) * .0165, 0) for a in np.linspace(0, 6.2832, 64, endpoint=False)], .0021, 10, 0, True)
STAR = [(math.sin(k * math.pi / 5) * (.0135 if k % 2 == 0 else .0060), math.cos(k * math.pi / 5) * (.0135 if k % 2 == 0 else .0060) - .1085) for k in range(10)]; emit('charm', mesh([(x, y, -.0012) for x, y in STAR] + [(x, y, .0012) for x, y in STAR], [tuple(range(10)), tuple(range(19, 9, -1))] + [(i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i) for i in range(10)], bevel=.0005, seg=2), BRASS)
sph('charm', WOOD, (0, -.1315, 0), .0060, 1, 1)
rg = np.random.default_rng(3)
for k in range(46): a = k * 2.4; r = .0052 * math.sqrt((k + .5) / 46); f = 1 + .7 * rg.random(); tube('charm', TASSEL, [(math.cos(a) * r * q * f ** (q > 1), -.136 - .044 * h, math.sin(a) * r * q * f ** (q > 1)) for q, h in ((.6, 0), (1, .12), (1.15, .5), (1.3, 1 + .05 * rg.random()))], .0007, 5)
# ---- wheel, centred on its own axis (turned and placed by the film): thin rim, three spokes, a wide horn pad
W = 'wheel'; r = .190
tube(W, SOFT, [(math.cos(a) * r, math.sin(a) * r, 0) for a in np.linspace(0, 2 * math.pi, 160, endpoint=False)], [.0142 + .0007 * math.cos(a * 4) for a in np.linspace(0, 2 * math.pi, 160, endpoint=False)], 24, 1, True)
for a0 in (-6, 186, 270):
    A = R('z', a0); P = [A @ np.array(q) for q in [(.040, 0, -.030), (.09, 0, -.026), (.14, 0, -.013), (r - .004, 0, 0)]]; bar(HARD, P, None, .034 if a0 != 270 else .044, .013, W); bar(METAL, [q + np.array([0, 0, .0062]) for q in P[1:]], None, .012, .0035, W)
def pad(u, v): a = u * 6.28318; k = math.sin(v * 1.5708) ** .55; return (sg(math.cos(a), .55) * .088 * k, sg(math.sin(a), .55) * .050 * k - .006 + .010 * abs(math.cos(a)) * k, .010 * max(0, math.cos(v * 1.5708)) ** .7 - .014)
grid(W, SOFT, pad, 96, 20, 0, True); tube(W, METAL, [(sg(math.cos(a), .55) * .060, sg(math.sin(a), .55) * .028 - .004, -.0045) for a in np.linspace(0, 6.2832, 72, endpoint=False)], .0010, 6, 0, True)
tube(W, HARD, [(0, 0, -.012), (0, 0, -.05), (0, 0, -.22)], .040, 28); tube(W, THREAD, [(math.cos(a) * (r - .0144), math.sin(a) * (r - .0144), .0018 * (-1) ** k) for k, a in enumerate(np.linspace(0, 2 * math.pi, 420, endpoint=False))], .0007, 4, 0, True)
for s in (-1, 1): bar(HARD, [(.03 * s, .01, -.075), (.10 * s, .020, -.070), (.175 * s, .034, -.060)], None, .013, .011, 'stalks'); sph('stalks', HARD, (.178 * s, .035, -.0595), .0095)
# ---- wiper: pivot at the origin, lies along +x on the glass
bar(HARD, [(0, 0, 0), (0.12, 0.006, 0.0), (0.24, 0.010, 0), (0.29, 0.008, 0)], None, 0.014, 0.008, 'wiper'); bar(RUBBER, [(0.06, 0.0, -0.004), (0.27, 0.001, -0.005), (0.49, 0.0, -0.004)], None, 0.006, 0.009, 'wiper'); tube('wiper', HARD, [(0, 0, -0.02), (0, 0, 0.0), (0, 0, 0.010), (0, 0, 0.012)], [0.012, 0.012, 0.010, 0.0], 16)
# ---- the driver's legs, in jeans
for s in (-1, 1):
    K = np.array([-.35 + s * .13, .585, -.33]); P = spline([(-.35 + s * .085, .50, .10), (-.35 + s * .105, .555, -.12), tuple(K), (-.35 + s * .12, .44, -.50), (-.35 + s * .11, .27, -.62)], 60); rr = np.interp(np.linspace(0, 1, 60), [0, .4, .55, .75, 1], [.098, .086, .072, .066, .060])
    def leg(u, v, P=P, rr=rr, s=s): k = min(59, int(round(u * 59))); t = np.gradient(P, axis=0)[k]; t /= np.linalg.norm(t); a = np.cross(t, [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(t, a); w = v * 6.28318; f = .006 * math.sin(u * 60 + 2.0 * math.sin(w) + s) * math.exp(-((u - .55) / .16) ** 2) + .004 * math.sin(u * 24 + 3 * math.sin(w * 2)); return P[k] + (rr[k] + f) * (math.cos(w) * a + math.sin(w) * b)
    grid('legs', JEANS, leg, 60, 41, 0, False, 80)
# ---- the driver's door from inside: card, padded top, armrest with its pull, latch, window crank, lock knob, sill
H = np.array([-.885, 0, -.865]); w0 = len(parts.get('door', []))
def card(u, v):
    z = -.850 + 1.035 * u; y = .900 - .585 * v; x = -.688; e = min(u * 1.035, (1 - u) * 1.035); x -= .018 * (1 - min(1, e / .025)) ** 2
    if v < .20: x += .020 * math.sin(math.pi * min(1, v / .20)) ** .5                    # padded top roll
    a = min(1, max(0, min(z + .70, .06 - z) / .02)) * min(1, max(0, min(y - .585, .775 - y) / .012)); x += .010 * (1 - (1 - a) ** 2)                      # raised panel
    return (x, y, z)
grid('door', SOFT, card, 170, 120, 2)
seam = lambda q0, q1: tube('door', THREAD, [np.array(card((z + .850) / 1.035, (.900 - y) / .585)) + [.0008, 0, 0] for z, y in zip(np.linspace(q0[0], q1[0], 90), np.linspace(q0[1], q1[1], 90))], .0009, 5)
seam((-.668, .757), (.028, .757)); seam((-.668, .603), (.028, .603)); tube('door', METAL, [np.array(card((z + .850) / 1.035, .550)) + [.004, 0, 0] for z in np.linspace(-.80, .14, 60)], .0032, 8)
bar(SOFT, [(-.652, .690, -.44), (-.640, .700, -.36), (-.636, .702, -.18), (-.644, .700, -.06), (-.656, .690, -.01)], None, .075, .034, 'door', 2)              # armrest
def grip(u, v): a = v * 6.28318; z = -.415 + .165 * u; k = math.sin(math.pi * u) ** .45; return (-.668 + .040 * k + .010 * math.cos(a), .742 + .003 * k + .0085 * math.sin(a), z)
grid('door', HARD, grip, 40, 20)                                                                       # pull handle
LAT = np.array([-.668, .806, -.470]); box('door', METAL, LAT, (.008, .046, .098), np.eye(3), .004, 0, 4); box('door', HARD, LAT + [.004, 0, 0], (.006, .034, .084), np.eye(3), .003)
bar(METAL, [LAT + [.008, .002, -.036], LAT + [.016, .003, -.010], LAT + [.019, .003, .018], LAT + [.015, .002, .040]], None, .018, .0065, 'latch')
CR = np.array([-.672, .640, -.575]); tube('door', METAL, [CR + [d, 0, 0] for d in (0, .010, .016, .017)], [.019, .018, .012, 0], 28); bar(METAL, [CR + [.014, 0, 0], CR + [.022, -.045, .018], CR + [.026, -.088, .034]], None, .012, .007, 'door'); tube('door', HARD, [CR + [.028, -.088, .034], CR + [.040, -.088, .034], CR + [.054, -.088, .034], CR + [.056, -.088, .034]], [.007, .0095, .0095, 0], 18)
tube('door', METAL, [(-.700, .900, .075), (-.700, .925, .075), (-.700, .938, .075), (-.700, .940, .075)], [.0036, .0036, .0052, 0], 14)
bar(RUBBER, [(-.712, .908, -.70), (-.715, .910, -.40), (-.715, .910, -.10), (-.712, .908, .17)], None, .016, .012, 'door')
for i in range(9):
    for j in range(5): tube('door', HARD, [(-.6865, .375 + .017 * j, -.74 + .017 * i), (-.6850, .375 + .017 * j, -.74 + .017 * i), (-.6845, .375 + .017 * j, -.74 + .017 * i)], [.0055, .0050, 0], 10)
for nme in ('door', 'latch'): parts[nme] = [(p - H.astype('f4'), n, uv, k) for p, n, uv, k in parts[nme]]
for k, q in parts.items(): save('in-' + k, *[np.concatenate([a[i] for a in q]) for i in range(4)])
