"""tp_snow: real-geometry snowfield (numpy height map), boot prints, detailed pines, far mountains.

The snow is an actual mesh (hundreds of thousands of vertices, finer near the camera) so prints, rims, wind ripples and
sastrugi catch light and cast shadows instead of being painted on.
"""
import math
import random

import numpy as np

import bpy
import bmesh
from mathutils import Vector

from tp_lib import (PAL, hexc, NT, principled, mat_new, obj_from_bm, lathe, empty, simple_mat, finish_snow)


# --------------------------------------------------------------------------- numpy noise
def _hash2(ix, iy, seed=0):
    h = (ix.astype(np.int64) * 73856093) ^ (iy.astype(np.int64) * 19349663) ^ (int(seed) * 83492791)
    h &= 0x7FFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0x7FFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFF).astype(np.float32) / 65535.0


def vnoise(x, y, seed=0):
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = (x - ix).astype(np.float32), (y - iy).astype(np.float32)
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = _hash2(ix, iy, seed), _hash2(ix + 1, iy, seed)
    c, d = _hash2(ix, iy + 1, seed), _hash2(ix + 1, iy + 1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(x, y, octaves=4, seed=0, gain=0.5, lac=2.03):
    s, amp, tot = np.zeros_like(x, dtype=np.float32), 1.0, 0.0
    for o in range(octaves):
        s += amp * vnoise(x * (lac ** o), y * (lac ** o), seed + o * 31)
        tot += amp
        amp *= gain
    return s / tot - 0.5          # roughly -0.5 .. 0.5


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# --------------------------------------------------------------------------- trail + boot prints
def trail_x(y):
    return -0.55 + 1.5 * np.sin(np.asarray(y) * 0.115) + 0.6 * np.sin(np.asarray(y) * 0.043 + 1.0)


def make_prints(y0=0.6, y1=30.0, step=0.74, seed=5):
    rng = random.Random(seed)
    prints = []
    y, side = y0, 1
    while y < y1:
        eps = 0.01
        x = float(trail_x(y))
        dx = float(trail_x(y + eps) - trail_x(y - eps)) / (2 * eps)
        heading = math.atan2(1.0, dx)               # direction of travel (angle from +X axis)
        hx, hy = math.cos(heading), math.sin(heading)
        off = 0.105 * side
        px, py = x + (-hy) * off + rng.uniform(-0.015, 0.015), y + hx * off * 0 + rng.uniform(-0.03, 0.03)
        prints.append((px, py, heading + rng.uniform(-0.07, 0.07) + side * 0.04, side))
        y += step * 0.5 * (1.0 / max(hy, 0.5))
        side = -side
    return prints


def stamp_print(H, X, Y, px, py, ang, side, depth=0.060):
    """Press one boot into height field H (in place): outlined sole (waist, wide ball, round toe) + separate heel block,
    steep walls, tread lugs, a boot-welt lip, and a torn rim of pushed-up snow. Toe points along `ang`."""
    reach = 0.40
    m = (np.abs(X - px) < reach) & (np.abs(Y - py) < reach)
    if not m.any():
        return
    dx, dy = (X[m] - px).astype(np.float32), (Y[m] - py).astype(np.float32)
    ca, sa = math.cos(ang - math.pi / 2), math.sin(ang - math.pi / 2)
    u = dx * ca + dy * sa                          # across the boot
    v = -dx * sa + dy * ca                         # along the boot (toe = +v)
    if side < 0:
        u = -u
    t = (v + 0.035) / 0.225                        # 0 at the sole's heel end, 1 at the toe
    tt = np.clip(t, 0.0, 1.0)
    w = 0.058 * np.sqrt(np.clip(1 - (2 * tt - 1) ** 2, 0, 1)) ** 0.75 * (0.86 + 0.34 * tt) * (1 - 0.20 * np.exp(-((tt - 0.28) / 0.13) ** 2))
    sd_sole = np.where((t > 0) & (t < 1), w - np.abs(u), -1.0)
    qh = (np.abs((u + 0.002) / 0.041) ** 3.0 + np.abs((v + 0.113) / 0.040) ** 3.0) ** (1 / 3.0)
    sd_heel = (1.0 - qh) * 0.040
    sd = np.maximum(sd_sole, sd_heel)              # >0 inside (roughly metres from the edge)
    inside = smoothstep(0.0, 0.011, sd)
    dep = depth * (0.85 + 0.30 * np.where(sd_sole > sd_heel, tt, 0.15))
    d = -dep * inside
    # tread: transverse lugs on the sole, bars on the heel, a raised welt lip just inside the edge, centre groove
    lug = smoothstep(0.55, 0.85, 0.5 + 0.5 * np.cos(2 * np.pi * v / 0.028))
    hbar = smoothstep(0.55, 0.85, 0.5 + 0.5 * np.cos(2 * np.pi * v / 0.019))
    in_sole = (sd_sole > sd_heel)
    floor = smoothstep(0.012, 0.024, sd)
    d += -0.012 * floor * np.where(in_sole, lug, hbar)
    d += 0.007 * inside * (1 - floor) * smoothstep(0.004, 0.009, sd)                    # welt lip
    d += -0.006 * floor * (np.abs(u) < 0.006) * in_sole                                   # centre groove
    outer = np.clip(-sd, 0.0, None)
    torn = 0.7 + 0.6 * vnoise(dx * 70.0 + 11.0, dy * 70.0 - 7.0, 3)
    rim = (0.017 * np.exp(-((outer - 0.012) / 0.009) ** 2) + 0.006 * np.exp(-((outer - 0.042) / 0.02) ** 2)) * torn * (1 - inside)
    H[m] = H[m] + d + rim


# --------------------------------------------------------------------------- the snow mesh
def snow_field(y_min=-3.0, y_max=130.0, cols=900, base_dy=0.006, prints=None, seed=1, cam_y=-1.5):
    """Build the mesh: rows finest around the camera, columns finest near the centre line and widening with distance.
    Returns (object, (X, Y, H))."""
    ys_l, y = [], float(y_min)
    while y < y_max:
        ys_l.append(y)
        y += base_dy * (1.0 + abs(y - cam_y) / (3.0 if y > cam_y else 6.0))
    ys = np.array(ys_l, dtype=np.float64)
    R = len(ys)
    us = np.linspace(-1.0, 1.0, cols)
    gx = us * (0.4 + 0.6 * us ** 2)                  # dense near the middle (about 4 mm), coarse at the edges
    xe = 4.5 + 1.1 * np.maximum(ys, 0.0)
    X = (xe[:, None] * gx[None, :]).astype(np.float32)
    Y = np.broadcast_to(ys[:, None].astype(np.float32), X.shape).copy()
    near = np.clip(1.0 - Y / 28.0, 0.0, 1.0)
    big = 0.16 * fbm(X * 0.09, Y * 0.09, 4, seed)
    sas = 0.095 * fbm(X * 0.38, Y * 1.3, 4, seed + 5)
    rip = 0.011 * np.sin(Y * 27.0 + 26.0 * fbm(X * 0.55, Y * 0.35, 3, seed + 9)) * near * np.clip(0.2 + 2.2 * (fbm(X * 0.35, Y * 0.3, 2, seed + 11) + 0.5), 0, 1.4)
    crust = 0.006 * fbm(X * 6.0, Y * 6.0, 3, seed + 21) * near                              # wind crust, mid frequency
    micro = 0.0030 * fbm(X * 38.0, Y * 38.0, 2, seed + 13) * near
    dist_trail = np.abs(X - trail_x(Y)) * (Y < 31.0)
    pack = smoothstep(0.9, 0.2, dist_trail) * (Y < 31.0)
    H = big + (sas + rip + crust + micro) * (1.0 - 0.7 * pack) - 0.012 * pack
    H = H.astype(np.float32)
    for (px, py, ang, side) in (prints or []):
        stamp_print(H, X, Y, px, py, ang, side)
    V = np.stack([X, Y, H], -1).reshape(-1, 3).astype(np.float32)
    idx = np.arange(R * cols, dtype=np.int32).reshape(R, cols)
    quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4).astype(np.int32)
    me = mesh_from_arrays("SnowField", V, quads)
    ob = bpy.data.objects.new("SnowField", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, (X, Y, H)


def mesh_from_arrays(name, V, quads):
    """Fast numpy -> Blender mesh (millions of vertices in about a second); smooth-shaded."""
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set("vertex_index", quads.ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set("loop_start", np.arange(len(quads), dtype=np.int32) * 4)
    me.update(calc_edges=True)
    me.polygons.foreach_set("use_smooth", np.ones(len(quads), dtype=bool))
    return me


def snow_material(name="Snow", sparkle=1.0, tint=PAL["snowField"]):
    """Cold night snow: soft subsurface, blue shade, wind-polished sheen, tiny sparkling crystals."""
    m = mat_new(name)
    nt = NT(m)
    wp = nt.coords("Object")
    # slight blue/grey patchiness, brighter where the surface faces up
    pat = nt.noise(0.35, 4.0, 0.5, vec=wp)
    col = nt.mix(nt.rng(pat, 0.3, 0.7, 0.0, 1.0), hexc(PAL["snowShade"], 0.95), hexc(PAL["snow"], 1.0))
    col = nt.mix(0.25, col, hexc(tint))
    # crystals: about 1% of ~1 mm cells catch the light as bright glints (emission), never as dark specks
    vor_col = nt.voronoi(1100.0, "F1", "Color", vec=wp, rand=1.0)
    sep = nt.node("ShaderNodeSeparateColor")
    nt.link(vor_col, sep.inputs["Color"])
    spark = nt.rng(sep.outputs["Red"], 0.990, 0.9995, 0.0, 1.0)
    glint = nt.math("MULTIPLY", spark, nt.rng(sep.outputs["Green"], 0.0, 1.0, 0.4, 1.6))
    fine = nt.bump(nt.noise(420.0, 3.0, 0.5, vec=wp), 0.12, 0.002)
    b = principled(nt, col, 0.6, 0.0, fine, Emission_Strength=glint, Emission_Color=(0.85, 0.93, 1.0))
    b.inputs["Subsurface Weight"].default_value = 0.45
    b.inputs["Subsurface Radius"].default_value = (0.9, 1.0, 1.1)
    b.inputs["Subsurface Scale"].default_value = 0.03
    b.inputs["Specular IOR Level"].default_value = 0.65
    b.inputs["Coat Weight"].default_value = 0.0
    return m


# --------------------------------------------------------------------------- pines
def _strip(bm, pts, wv, hw_list, up=0.22, down=0.10):
    """V-section strip along pts (list of Vectors). Returns the verts rings."""
    rings = []
    for p, hw in zip(pts, hw_list):
        vl = bm.verts.new(p + wv * hw + Vector((0, 0, up * hw)))
        vc = bm.verts.new(p + Vector((0, 0, -down * hw)))
        vr = bm.verts.new(p - wv * hw + Vector((0, 0, up * hw)))
        rings.append((vl, vc, vr))
    for a0, a1 in zip(rings[:-1], rings[1:]):
        for quad in ((a0[0], a1[0], a1[1], a0[1]), (a0[1], a1[1], a1[2], a0[2])):
            try:
                bm.faces.new(quad)
            except ValueError:
                pass
    return rings


def _branch(bm_n, bm_c, origin, a, L, droop, rng, snow_load, depth=0, w_scale=0.24):
    """One drooping branch (V-section strip, serrated width) starting at `origin`, heading at angle a.
    depth 0 also grows twigs ON the branch and (randomly) carries a snow cap."""
    segs = 9
    rv = Vector((math.cos(a), math.sin(a), 0.0))
    wv = Vector((-math.sin(a), math.cos(a), 0.0))
    ph = rng.uniform(0, 6.28)
    pts, hws = [], []
    for k in range(segs + 1):
        s = k / segs
        z = 0.20 * L * s * (1 - s) * (1.0 if depth == 0 else 0.4) - droop * s * s
        pts.append(origin + rv * (L * s) + Vector((0, 0, z)))
        hw = w_scale * L * (1.0 - s) ** 0.55 * (0.8 + 0.3 * math.sin(s * 23 + ph)) * (1.0 if depth == 0 else 0.8)
        hws.append(max(hw, 0.004))
    _strip(bm_n, pts, wv, hws)
    if depth == 0:
        if bm_c is not None and snow_load > 0 and rng.random() < snow_load:
            cp, ch = [], []
            for k in range(1, segs - 1):
                s = k / segs
                f = 0.78 * math.sin(math.pi * min(1.0, s * 1.15)) ** 0.5 * snow_load
                cp.append(pts[k] + Vector((0, 0, 0.035 + 0.1 * hws[k])))
                ch.append(hws[k] * 0.8 * f)
            _strip(bm_c, cp, wv, ch, up=0.35, down=-0.9)
        for sk in (3, 3, 5, 5, 7, 7):
            if rng.random() < 0.8:
                side = 1 if rng.random() < 0.5 else -1
                ta = a + side * rng.uniform(0.55, 0.9)
                _branch(bm_n, None, pts[sk], ta, L * (1 - sk / segs) * rng.uniform(0.5, 0.8) + 0.12,
                        droop * 0.5 + 0.08, rng, 0.0, depth=1, w_scale=0.26)


def build_pine(seed=1, height=10.0, snow_load=0.75):
    """Returns (trunk_bm, needles_bm, caps_bm) for one pine. Origin at the base."""
    rng = random.Random(seed)
    trunk, needles, caps = bmesh.new(), bmesh.new(), bmesh.new()
    lathe([(0, 0), (0.26, 0), (0.20, 1.2), (0.12, height * 0.55), (0.05, height * 0.92), (0, height)], 10, bm=trunk,
          jitter=0.08, rng=rng)
    tiers = 11
    for t in range(tiers):
        u = t / (tiers - 1)
        z = 1.5 + u * (height - 2.4)
        reach = ((1 - u) ** 0.85) * height * 0.30 + 0.30
        n = int(7 + (1 - u) * 9)
        for k in range(n):
            a = 2 * math.pi * (k / n + rng.uniform(-0.05, 0.05)) + t * 0.8
            L = reach * rng.uniform(0.8, 1.1)
            droop = L * (0.20 + 0.28 * (1 - u)) * rng.uniform(0.8, 1.2)
            _branch(needles, caps, Vector((0, 0, z + rng.uniform(-0.12, 0.12))), a, L, droop, rng, snow_load)
    lathe([(0, height - 1.1), (0.09, height - 1.1), (0.03, height - 0.3), (0, height + 0.25)], 6, bm=needles)
    return trunk, needles, caps


def make_pine_objects(seed, height, snow_load, mats, collection=None):
    trunk, needles, caps = build_pine(seed, height, snow_load)
    outs = []
    for label, bm, m in (("trunk", trunk, mats[0]), ("needles", needles, mats[1]), ("caps", caps, mats[2])):
        me = bpy.data.meshes.new("pine%d_%s" % (seed, label))
        bm.to_mesh(me)
        bm.free()
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.materials.append(m)
        outs.append(me)
    return outs


def pine_materials():
    pine = mat_new("PineNeedles")
    nt = NT(pine)
    obj = nt.coords("Object")
    var = nt.noise(1.4, 4.0, 0.55, vec=obj)
    col = nt.mix(nt.rng(var, 0.3, 0.7, 0.0, 1.0), hexc(PAL["pineShade"], 0.85), hexc("#1A2A3F", 1.0))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.25), (1, 1, 1), (0.25, 0.28, 0.34)), 1.0)
    needles = nt.noise(260.0, 2.0, 0.5, vec=nt.mapping(obj, (1.0, 1.0, 1.0)))
    nrm = nt.bump(needles, 0.5, 0.01)
    principled(nt, col, 0.62, 0.0, nrm)
    bark = mat_new("PineBark")
    nb = NT(bark)
    o2 = nb.coords("Object")
    g = nb.noise(14.0, 8.0, 0.6, vec=nb.mapping(o2, (6.0, 6.0, 0.6)), distortion=0.4)
    c2 = nb.mix(nb.rng(g, 0.3, 0.7, 0.0, 1.0), hexc("#171B24"), hexc("#3A3A3F"))
    principled(nb, c2, 0.85, 0.0, nb.bump(g, 0.8, 0.02))
    snow = mat_new("PineSnow")
    ns = NT(snow)
    o3 = ns.coords("Object")
    sc = ns.mix(ns.rng(ns.noise(9.0, 5.0, 0.5, vec=o3), 0.3, 0.7, 0.0, 1.0), hexc(PAL["snowShade"]), hexc(PAL["snow"]))
    b = principled(ns, sc, 0.7, 0.0, ns.bump(ns.noise(60.0, 4.0, 0.5, vec=o3), 0.25, 0.01))
    b.inputs["Subsurface Weight"].default_value = 0.4
    b.inputs["Subsurface Radius"].default_value = (0.9, 1.0, 1.1)
    b.inputs["Subsurface Scale"].default_value = 0.05
    return pine, bark, snow


def mountains(y0=260.0, y1=520.0, half=520.0, peak=140.0, seed=3):
    nx, ny = 200, 30
    xs = np.linspace(-half, half, nx)
    ys = np.linspace(y0, y1, ny)
    X, Y = np.meshgrid(xs, ys)
    r = fbm(X * 0.006, Y * 0.006, 5, seed)
    ridge = 1.0 - np.abs(2 * (r + 0.5) - 1.0)
    bell = np.clip(1.0 - np.abs(X) / half, 0, 1) ** 0.6
    H = (peak * (0.25 + 0.9 * ridge ** 1.4) * bell * np.linspace(0.5, 1.0, ny)[:, None]).astype(np.float32)
    V = np.stack([X, Y, H], -1).reshape(-1, 3).astype(np.float32)
    idx = np.arange(ny * nx).reshape(ny, nx)
    q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("Mountains")
    me.from_pydata(V.tolist(), [], q.tolist())
    me.update()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    m = mat_new("MountainSnow")
    nt = NT(m)
    o = nt.coords("Object")
    c = nt.mix(nt.rng(nt.noise(0.02, 6.0, 0.6, vec=o), 0.3, 0.7, 0.0, 1.0), hexc(PAL["mountShade"] if "mountShade" in PAL else "#22345A"),
               hexc("#304778"))
    principled(nt, c, 0.9, 0.0, nt.bump(nt.noise(0.05, 8.0, 0.6, vec=o), 0.8, 1.0))
    me.materials.append(m)
    ob = bpy.data.objects.new("Mountains", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob
