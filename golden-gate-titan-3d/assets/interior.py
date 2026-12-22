# The car interior, modelled here from scratch. Origin = the driver's eye, metres, x right, y up, -z ahead.
import bpy, bmesh, math, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import *
SOFT, HARD, METAL, SCREEN, DIAL, CLOTH, MIRROR, GLASS, RUBBER, THREAD, WOVEN = range(11)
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
# ---- dashboard: one lofted skin, from the foot of the windscreen over the brow and down to the knees
prof = spline([[-1.55, -0.330], [-1.30, -0.300], [-1.06, -0.262], [-0.93, -0.258], [-0.885, -0.272], [-0.880, -0.300], [-0.905, -0.330], [-0.915, -0.40], [-0.885, -0.47], [-0.80, -0.56], [-0.78, -0.80]], 90)
def dash(u, v):
    x = -1.0 + 2.05 * u; z, y = prof[min(89, int(round(v * 89)))]; b = math.exp(-((x + 0.255) / 0.23) ** 4); w = math.exp(-((z + 0.93) / 0.12) ** 2)
    y += 0.040 * b * w + 0.004 * math.cos(x * 2.0); z += 0.05 * b * w - 0.05 * (abs(x - 0.02)) ** 2.0 * (z < -0.9); c = math.exp(-((x - 0.21) / 0.24) ** 6); z += 0.035 * c * math.exp(-((y + 0.42) / 0.14) ** 4); return (x, y, z)
grid('cabin', SOFT, dash, 150, 90)
for s in (-1, 1): tube('cabin', THREAD, [np.array(dash(u, 0.385)) + [0, 0.0012 * s + 0.0016, 0.004 * s] for u in np.linspace(0.01, 0.99, 160)], 0.0011, 5)
# metal trim spear and centre stack
tube('cabin', METAL, [np.array(dash(u, 0.545)) + [0, 0, 0.004] for u in np.linspace(0.46, 0.99, 60)], 0.0045, 8)
tilt = R('x', -9)
box('cabin', HARD, (0.205, -0.352, -0.852), (0.300, 0.178, 0.020), tilt, 0.007, 0, 4); plate('cabin', SCREEN, (0.205, -0.352, -0.8405), 0.274, 0.152, tilt)
for i, x in enumerate((0.10, 0.31)):   # vents under the screen
    box('cabin', HARD, (x, -0.482, -0.842), (0.155, 0.050, 0.03), tilt, 0.006); [box('cabin', METAL if k == 1 else HARD, (x, -0.482 + (k - 1) * 0.013, -0.826), (0.142, 0.0028, 0.014), R('x', 24), 0.001, 0, 2) for k in range(3)]
for i in range(6): box('cabin', HARD, (0.085 + i * 0.048, -0.532, -0.822), (0.040, 0.020, 0.018), tilt, 0.003, i + 1)
for x in (0.055, 0.355): tube('cabin', METAL, [(x, -0.575, -0.815 + k * 0.004) for k in range(7)], [0.021, 0.022, 0.022, 0.021, 0.0205, 0.018, 0.0], 28)
for x, w in ((-0.80, 0.16), (0.80, 0.20)):
    box('cabin', HARD, (x, -0.375, -0.905), (w, 0.065, 0.03), R('x', -6), 0.008); [box('cabin', HARD, (x, -0.393 + k * 0.012, -0.888), (w - 0.016, 0.003, 0.012), R('x', 20), 0.001, 0, 2) for k in range(4)]
# ---- gauges in their hood
GX, GY, GZ = -0.205, -0.232, -0.815; T2 = R('x', -14)
for k, x in enumerate((GX - 0.083, GX + 0.083)):
    c = np.array([x, GY, GZ])
    grid('cabin', HARD, lambda u, v: c + T2 @ np.array([math.cos(u * 6.28318) * (0.064 + 0.005 * v), math.sin(u * 6.28318) * (0.064 + 0.005 * v), 0.035 * v]), 64, 4, 0, True)
    tube('cabin', METAL, [c + T2 @ np.array([math.cos(a) * 0.0655, math.sin(a) * 0.0655, 0.012]) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)], 0.0018, 8, 0, True); plate('cabin', DIAL, c + T2 @ np.array([0, 0, 0.004]), 0.130, 0.130, T2, k)
plate('cabin', HARD, (GX, GY, GZ - 0.004), 0.36, 0.17, T2); plate('cabin', DIAL, (GX, GY - 0.018, GZ + 0.002), 0.026, 0.046, T2, 2)
def cowl(u, v):      # the hood over the gauges
    a = math.pi * (1.06 - 1.12 * u); e = 0.62; k = 1 + 0.10 * math.sin(math.pi * min(1, v * 1.4)) - 0.10 * v; lip = [0, 0.004, 0.010, 0.014][min(3, int(v * 24))] if v < 0.125 else 0.016
    return (GX + math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * (0.174 + lip) * k, GY - 0.010 + math.copysign(abs(math.sin(a)) ** e, math.sin(a)) * (0.082 + lip) * k - 0.05 * v * v, GZ + 0.060 - 0.24 * max(0, v - 0.06))
grid('cabin', SOFT, cowl, 70, 26)
tube('cabin', THREAD, [np.array(cowl(u, 0.22)) + [0, 0.0012, 0] for u in np.linspace(0.05, 0.95, 90)], 0.0009, 5)

# ---- pillars, roof, header, doors
def bar(kind, a, b, w, d, name='cabin'):   # rounded box from a to b
    pts = spline(a, 24) if b is None else np.linspace(a, b, 12); P = np.array(pts)
    def f(u, v): k = int(round(u * (len(P) - 1))); t = np.gradient(P, axis=0)[k]; t = t / np.linalg.norm(t); s = np.cross(t, [0, 0, 1.0]); s /= np.linalg.norm(s); q = np.cross(s, t); a = v * 2 * math.pi; e = 0.45; return P[k] + s * w / 2 * math.copysign(abs(math.cos(a)) ** e, math.cos(a)) + q * d / 2 * math.copysign(abs(math.sin(a)) ** e, math.sin(a))
    grid(name, kind, f, len(P), 33, 0, False, 50)
for s in (-1, 1):
    x1, x0 = (1.02, 0.66) if s > 0 else (-0.98, -0.62)
    bar(WOVEN, [(x1 + 0.03 * s, -0.40, -1.10), (x1 - 0.03 * s, -0.10, -0.97), ((x0 + x1) / 2 + 0.04 * s, 0.16, -0.83), (x0 + 0.03 * s, 0.335, -0.66), (x0 + 0.06 * s, 0.40, -0.40)], None, 0.085, 0.10)
    bar(RUBBER, [(x1 - 0.022 * s, -0.36, -1.12), (x1 - 0.078 * s, -0.08, -0.995), ((x0 + x1) / 2 - 0.008 * s, 0.17, -0.86), (x0 - 0.02 * s, 0.33, -0.70)], None, 0.010, 0.02)
    grid('cabin', SOFT, lambda u, v: (x1 + s * (0.03 - 0.05 * math.sin(v * 3.1) + 0.10 * (v < 0.02)), -0.36 - 0.5 * v, -1.05 + 1.9 * u), 30, 20)
grid('cabin', WOVEN, lambda u, v: (-0.95 + 1.95 * u, 0.352 + 0.035 * math.sin(math.pi * u) + 0.10 * v ** 0.7, -0.72 + 1.5 * v), 50, 24)
bar(WOVEN, [(-0.66, 0.335, -0.70), (-0.30, 0.358, -0.735), (0.02, 0.364, -0.745), (0.36, 0.358, -0.735), (0.70, 0.335, -0.70)], None, 0.055, 0.045)
for x in (-0.33, 0.42): box('cabin', WOVEN, (x, 0.350, -0.60), (0.36, 0.014, 0.15), R('x', 8), 0.006)
# ---- mirror
tube('cabin', HARD, spline([(0.085, 0.335, -0.765), (0.085, 0.29, -0.74), (0.085, 0.262, -0.71)], 10), 0.008, 10)
mr = R('y', -13) @ R('x', 6); mc = np.array([0.085, 0.222, -0.685])
def shell(u, v): a = u * 2 * math.pi; e = 0.42; k = [1, 1.0, 0.93, 0.6, 0.0][min(4, int(round(v * 4)))]; return mc + mr @ np.array([math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * 0.088 * k, math.copysign(abs(math.sin(a)) ** e, math.sin(a)) * 0.033 * k, [0.006, -0.012, -0.022, -0.030, -0.032][min(4, int(round(v * 4)))]])
grid('cabin', HARD, shell, 56, 5, 0, True, 50); plate('cabin', MIRROR, mc + mr @ np.array([0, 0, 0.0045]), 0.166, 0.058, mr); box('cabin', HARD, mc + mr @ np.array([0, -0.030, 0.004]), (0.012, 0.006, 0.006), mr, 0.002)
# ---- windscreen
plate_pts = lambda u, v: np.array([(-0.98 + 1.99 * u) * (1 - v) + (-0.62 + 1.28 * u) * v, -0.345 + 0.70 * v, -1.17 + 0.48 * v - 0.16 * math.sin(math.pi * u) * (1 - 0.6 * v)])
grid('glass', GLASS, plate_pts, 60, 36, 0, False, 80)
# ---- wheel, centred on its own axis (turned and placed by the film)
W = 'wheel'; r = 0.183
tube(W, SOFT, [(math.cos(a) * r, math.sin(a) * r, 0) for a in np.linspace(0, 2 * math.pi, 128, endpoint=False)], 0.0148, 20, 1, True)
for a0 in (0, 180, 270):
    A = R('z', a0); P = [A @ np.array(q) for q in [(0.045, 0, -0.022), (0.09, -0.004 if a0 != 270 else 0, -0.020), (0.14, -0.002 if a0 != 270 else 0, -0.008), (r - 0.004, 0, 0)]]; bar(HARD, P, None, 0.040 if a0 != 270 else 0.030, 0.016, W)
    if a0 != 270: bar(METAL, [q + np.array([0, -0.014, 0.0068]) for q in P[1:]], None, 0.007, 0.006, W); [box(W, HARD, A @ np.array([0.083 + 0.021 * k, 0.004 * (1 if a0 == 0 else -1), -0.005 + k * 0.003]), (0.017, 0.017, 0.008), np.eye(3), 0.003, 7 + k) for k in range(2)]
grid(W, SOFT, lambda u, v: np.array([math.cos(u * 6.28318) * 0.066 * math.sin(v * 1.5708) ** 0.6 * (1.12 if abs(math.cos(u * 6.28318)) > 0.7 else 1.0), math.sin(u * 6.28318) * 0.060 * math.sin(v * 1.5708) ** 0.6 - 0.004, 0.012 * math.cos(v * 1.5708) ** 0.8 - 0.012]), 72, 16, 0, True); tube(W, HARD, [(0, 0, -0.012), (0, -0.0, -0.05), (0, 0, -0.16)], 0.045, 24)
tube(W, THREAD, [(math.cos(a) * (r - 0.0150), math.sin(a) * (r - 0.0150), 0.001 + 0.0018 * (-1) ** k) for k, a in enumerate(np.linspace(0, 2 * math.pi, 360, endpoint=False))], 0.0007, 4, 0, True)
for s in (-1, 1): bar(HARD, [(0.03 * s, 0.01, -0.055), (0.10 * s, 0.022, -0.05), (0.165 * s, 0.040, -0.042)], None, 0.016, 0.010, 'stalks')
# ---- wiper: pivot at the origin, lies along +x on the glass
bar(HARD, [(0, 0, 0), (0.12, 0.006, 0.0), (0.30, 0.012, 0), (0.36, 0.010, 0)], None, 0.016, 0.010, 'wiper'); bar(RUBBER, [(0.08, 0.0, -0.004), (0.34, 0.001, -0.005), (0.60, 0.0, -0.004)], None, 0.007, 0.010, 'wiper'); tube('wiper', HARD, [(0, 0, -0.02), (0, 0, 0.0), (0, 0, 0.012), (0, 0, 0.014)], [0.014, 0.014, 0.012, 0.0], 16)
for k, q in parts.items(): save('in-' + k, *[np.concatenate([a[i] for a in q]) for i in range(4)])
