"""tp_props2: reusable detailed props. Every builder returns an Asset (a root empty + its parts).

    a = table_stool(seed=1, snow=0.0)
    a.place((x, y, z), rot_z=radians, scale=1.0)

Units are metres, Z up, origin at the ground under the prop's centre. Build first, place after (children follow the root).
Props take `snow` (0..1) so the same asset works indoors (0) and outdoors (snow settles on up-facing surfaces).
"""
import math
import random

import numpy as np

import bpy
import bmesh
from mathutils import Vector, noise

from tp_lib import (PAL, hexc, NT, principled, mat_new, painted_metal, weathered_wood, simple_mat, emission_mat, glass_mat,
                    obj_from_bm, lathe, box_bm, tube_curve, empty, point)
from tp_mats import (stone_mat, rock_mat, burlap_mat, hay_mat, wax_mat, paper_mat, log_mat, rope_mat, enamel_mat)

WARM = dict(base="#6A6258", dark="#4A443E")          # indoor / barn timber (kit palette)
COLD = dict(base=PAL["timberOut"], dark=PAL["timberOutShade"])


class Asset:
    def __init__(self, name):
        bpy.context.view_layer.update()
        self.name = name
        self.root = empty(name + "_root")
        self.objs = []

    def add(self, label, bm, mat, bevel=None, smooth=True):
        ob = obj_from_bm("%s_%s" % (self.name, label), bm, mat, smooth=smooth, bevel=bevel, parent=self.root)
        self.objs.append(ob)
        return ob

    def curve(self, label, pts, radius, mat, cyclic=False):
        ob = tube_curve("%s_%s" % (self.name, label), pts, radius, mat, parent=self.root, cyclic=cyclic)
        self.objs.append(ob)
        return ob

    def place(self, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
        self.root.location = loc
        self.root.rotation_euler = (0, 0, rot_z)
        self.root.scale = (scale, scale, scale)
        return self

    def bounds(self):
        """World-space (min, max) of all parts (call after place)."""
        bpy.context.view_layer.update()
        lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
        for ob in self.objs:
            if ob.type not in ("MESH", "CURVE"):
                continue
            for c in ob.bound_box:
                w = ob.matrix_world @ Vector(c)
                lo = Vector((min(lo[i], w[i]) for i in range(3)))
                hi = Vector((max(hi[i], w[i]) for i in range(3)))
        return lo, hi


# --------------------------------------------------------------------------- geometry helpers
def frustum_bm(bm, p0, p1, r0, r1, segs=16):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r0, radius2=r1, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    mid = (p0 + p1) / 2
    for v in res["verts"]:
        v.co = mid + q @ v.co
    return res["verts"]


def log_bm(bm, r, L, rng, segs=44, rings=9, taper=0.0, jag=0.07, knots=2, origin=(0, 0, 0)):
    """Rough log along +Z from origin. Wobbly cross-section, optional taper and knots, dished end caps."""
    ph = rng.uniform(0, 100)
    rows = []
    for i in range(rings):
        z = L * i / (rings - 1)
        row = []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            rr = r * (1 + taper * (z / L - 0.5)) * (1 + jag * noise.noise(Vector((math.cos(a) * 1.3 + ph, math.sin(a) * 1.3, z * 2.2))))
            for k in range(knots):
                ka, kz = ph * 0.37 * (k + 1) % (2 * math.pi), L * (0.25 + 0.5 * ((k * 0.618 + ph) % 1.0))
                da = math.atan2(math.sin(a - ka), math.cos(a - ka))
                rr += 0.35 * r * 0.2 * math.exp(-(da / 0.35) ** 2 - ((z - kz) / (0.08 * L + 0.02)) ** 2)
            row.append(bm.verts.new((origin[0] + rr * math.cos(a), origin[1] + rr * math.sin(a), origin[2] + z)))
        rows.append(row)
    for i in range(rings - 1):
        for j in range(segs):
            j2 = (j + 1) % segs
            bm.faces.new((rows[i][j], rows[i][j2], rows[i + 1][j2], rows[i + 1][j]))
    for row, zz, flip in ((rows[0], -0.004, True), (rows[-1], 0.004, False)):
        c = bm.verts.new((origin[0], origin[1], origin[2] + (0 if flip else L) + zz))
        for j in range(segs):
            j2 = (j + 1) % segs
            bm.faces.new((c, row[j2], row[j]) if flip else (c, row[j], row[j2]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def strands_mesh(name, P0, D, L, W, bend, mat, parent):
    """Many thin curved blades at once (hay, grass). Arrays: start P0 (n,3), unit direction D (n,3), length L (n), width W (n),
    bend (n,3) offset of the midpoint. Each blade is 4 triangles."""
    n = len(P0)
    up = np.array([0, 0, 1.0])
    side = np.cross(D, up)
    side[np.linalg.norm(side, axis=1) < 1e-4] = np.array([1.0, 0, 0])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    mid = P0 + D * (L[:, None] * 0.5) + bend
    end = P0 + D * L[:, None] + bend * 1.8
    hw = (W * 0.5)[:, None] * side
    V = np.stack([P0 - hw, P0 + hw, mid - hw * 0.8, mid + hw * 0.8, end], 1).reshape(-1, 3).astype(np.float32)
    b = (np.arange(n) * 5)[:, None]
    tri = np.stack([b[:, 0] + 0, b[:, 0] + 1, b[:, 0] + 3, b[:, 0] + 0, b[:, 0] + 3, b[:, 0] + 2, b[:, 0] + 2, b[:, 0] + 3, b[:, 0] + 4], 1).reshape(-1, 3)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(tri.size)
    me.loops.foreach_set("vertex_index", tri.astype(np.int32).ravel())
    me.polygons.add(len(tri))
    me.polygons.foreach_set("loop_start", np.arange(len(tri), dtype=np.int32) * 3)
    me.update(calc_edges=True)
    me.polygons.foreach_set("use_smooth", np.ones(len(tri), dtype=bool))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()
    return ob


def nail(bm, c, r=0.005, axis="y"):
    res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in res["verts"]:
        x, y, z = v.co.x, v.co.y * (0.55 if axis == "y" else 1), v.co.z * (0.55 if axis == "z" else 1)
        v.co = Vector((c[0] + x, c[1] + y, c[2] + z))


def board(bm, c, s, rng, warp=0.004, rot=0.0):
    """Slightly irregular board (box) with random tilt."""
    r = bmesh.ops.create_cube(bm, size=1.0)
    ca, sa = math.cos(rot), math.sin(rot)
    tilt = [rng.uniform(-warp, warp) for _ in range(3)]
    for v in r["verts"]:
        x, y, z = v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]
        z += tilt[0] * x / max(s[0], 1e-6) + tilt[1] * y / max(s[1], 1e-6)
        v.co = Vector((c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2] + z))


# --------------------------------------------------------------------------- 1. farmhouse table and stool
def table_stool(seed=1, snow=0.0, wood=WARM):
    rng = random.Random(seed)
    a = Asset("table")
    top_m = weathered_wood("TableTop", axis="x", wear=0.9, obj_tint=0.16, **wood)
    leg_m = weathered_wood("TableLeg", axis="z", wear=1.0, obj_tint=0.1, **wood)
    iron = painted_metal("TableIron", paint="#1F232B", wear=1.0, rust=0.6, rough=0.5)
    L, Wd, H, T = 1.55, 0.84, 0.76, 0.045
    bm = bmesh.new()
    nP = 4
    pw = Wd / nP
    for i in range(nP):                                      # planks of the top, small gaps, uneven overhang
        y = -Wd / 2 + pw * (i + 0.5)
        board(bm, (rng.uniform(-0.01, 0.01), y, H - T / 2 + rng.uniform(-0.0012, 0.0012)), (L + rng.uniform(-0.012, 0.012), pw - 0.005, T), rng, 0.0012)
    a.add("top", bm, top_m, bevel=0.0035)
    bm = bmesh.new()
    for sx in (-1, 1):                                       # turned legs
        for sy in (-1, 1):
            lathe([(0, 0), (0.034, 0), (0.031, 0.05), (0.027, 0.3), (0.036, 0.37), (0.031, 0.43), (0.029, 0.58),
                   (0.043, 0.67), (0.043, H - T - 0.005), (0, H - T - 0.005)], 20, bm=bm, offset=(sx * (L / 2 - 0.1), sy * (Wd / 2 - 0.09), 0))
    a.add("legs", bm, leg_m, bevel=0.001)
    bm = bmesh.new()
    zA = H - T - 0.055
    for sy in (-1, 1):                                       # long aprons
        board(bm, (0, sy * (Wd / 2 - 0.09), zA), (L - 0.2, 0.022, 0.1), rng, 0.0008)
    for sx in (-1, 1):                                       # short aprons
        board(bm, (sx * (L / 2 - 0.1), 0, zA), (0.022, Wd - 0.18, 0.1), rng, 0.0008)
    for sy in (-1, 1):                                       # low stretchers
        board(bm, (0, sy * (Wd / 2 - 0.09), 0.2), (L - 0.2, 0.028, 0.04), rng, 0.0008)
    board(bm, (0, 0, 0.2), (0.03, Wd - 0.18, 0.04), rng, 0.0008)
    a.add("frame", bm, leg_m, bevel=0.0015)
    bm = bmesh.new()                                         # drawer front + pull
    board(bm, (0.12, -(Wd / 2 - 0.09) - 0.003, zA - 0.002), (0.44, 0.02, 0.088), rng, 0.0004)
    a.add("drawer", bm, top_m, bevel=0.002)
    bm = bmesh.new()
    lathe([(0, 0), (0.012, 0), (0.017, 0.012), (0.018, 0.022), (0.011, 0.03), (0, 0.032)], 20, bm=bm)
    for v in bm.verts:                                       # knob points toward -Y
        v.co = Vector((v.co.x + 0.12, -(Wd / 2 - 0.09) - 0.013 - v.co.z, v.co.y + zA - 0.002))
    a.add("knob", bm, leg_m, bevel=0.0008)
    bm = bmesh.new()
    for i in range(10):                                      # pegs and old nail heads in the top
        nail(bm, (rng.uniform(-L / 2 + 0.08, L / 2 - 0.08), -Wd / 2 + pw * (rng.randint(0, 3) + 0.5), H + 0.0004), 0.0055, "z")
    a.add("pegs", bm, iron)
    # stool
    sm = weathered_wood("Stool", axis="z", wear=1.0, obj_tint=0.1, **wood)
    sx0, sy0 = 0.95, 0.55
    bm = bmesh.new()
    lathe([(0, 0.455), (0.165, 0.455), (0.178, 0.462), (0.178, 0.488), (0.16, 0.496), (0.0, 0.485)], 40, bm=bm, offset=(sx0, sy0, 0))
    a.add("stool_seat", bm, top_m, bevel=0.002)
    bm = bmesh.new()
    for k in range(3):
        ang = 2 * math.pi * k / 3 + 0.4
        frustum_bm(bm, (sx0 + 0.09 * math.cos(ang), sy0 + 0.09 * math.sin(ang), 0.46), (sx0 + 0.19 * math.cos(ang), sy0 + 0.19 * math.sin(ang), 0.0), 0.022, 0.016, 14)
    a.add("stool_legs", bm, sm, bevel=0.001)
    bm = bmesh.new()
    lathe([(0.145, 0.2), (0.157, 0.2), (0.157, 0.222), (0.145, 0.222)], 40, close_loop=True, bm=bm, offset=(sx0, sy0, 0))
    a.add("stool_ring", bm, sm)
    return a


# --------------------------------------------------------------------------- 2. barrel, crates, sack, bucket
def barrel_bm(bm, R=0.30, h=0.88, staves=26, rng=None, bulge=0.13, origin=(0, 0, 0)):
    rng = rng or random.Random(1)
    seg = 4
    rings = 22
    off = [rng.uniform(-0.0035, 0.0035) for _ in range(staves)]
    rows = []
    for i in range(rings):
        z = h * i / (rings - 1)
        t = 2 * z / h - 1
        rr = R * (1 + bulge * (1 - t * t)) * (1 - 0.015 * (abs(t) ** 8))
        row = []
        for j in range(staves * seg):
            s, f = divmod(j, seg)
            f /= seg
            g = 0.011 * R * (math.exp(-(f / 0.16) ** 2) + math.exp(-((1 - f) / 0.16) ** 2))
            a = 2 * math.pi * j / (staves * seg)
            r2 = rr - g + off[s]
            row.append(bm.verts.new((origin[0] + r2 * math.cos(a), origin[1] + r2 * math.sin(a), origin[2] + z)))
        rows.append(row)
    n = staves * seg
    for i in range(rings - 1):
        for j in range(n):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
    return lambda z: R * (1 + bulge * (1 - (2 * z / h - 1) ** 2))


def barrel(bm_wood, bm_hoop, R=0.30, h=0.88, loc=(0, 0, 0), rng=None, lid=True):
    rng = rng or random.Random(2)
    rad = barrel_bm(bm_wood, R, h, rng=rng, origin=loc)
    if lid:                                                  # recessed head with chime
        lathe([(0, h - 0.045), (rad(h) * 0.93, h - 0.045), (rad(h) * 0.93, h - 0.02), (rad(h) * 0.985, h - 0.012), (0, h - 0.03)], 48, bm=bm_wood, offset=loc)
    for zf in (0.10, 0.27, 0.73, 0.90):
        z = h * zf
        r0 = rad(z) + 0.003
        lathe([(r0, z - 0.022), (r0 + 0.007, z - 0.022), (r0 + 0.007, z + 0.022), (r0, z + 0.022)], 64, close_loop=True, bm=bm_hoop, offset=loc)


def _sack_profile(t):
    def sm(a, b, x):
        u = min(max((x - a) / (b - a), 0.0), 1.0)
        return u * u * (3 - 2 * u)
    if t < 0.06:
        return 0.80 + 0.20 * sm(0, 0.06, t)
    if t < 0.62:
        return 1.0 - 0.10 * ((t - 0.40) / 0.40) ** 2
    if t < 0.84:
        return 0.95 - 0.75 * sm(0.62, 0.84, t)
    if t < 0.90:
        return 0.20
    if t < 0.96:
        return 0.20 + 0.24 * sm(0.90, 0.96, t)
    return 0.44 * (1 - sm(0.96, 1.0, t)) ** 0.5


def sack_bm(bm, rng, w=0.42, d=0.30, h=0.62, lean=0.07, origin=(0, 0, 0)):
    """Slumped sack: flat-ish bottom, soft belly, gathered neck, ruffled mouth, wrinkles."""
    res = bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=44, radius=1.0)
    ph = rng.uniform(0, 50)
    for v in res["verts"]:
        x, y, z = v.co.x, v.co.y, v.co.z
        t = (z + 1) / 2
        f = _sack_profile(t)
        ang = math.atan2(y, x)
        ruffle = 1 + (0.18 * math.sin(7 * ang + ph) if t > 0.9 else 0.0)
        wrinkle = 1 + 0.06 * noise.noise(Vector((x * 3.0 + ph, y * 3.0, z * 4.0))) + 0.03 * noise.noise(Vector((x * 9, y * 9 + ph, z * 9)))
        norm = max(math.hypot(x, y), 1e-6)
        ux, uy = x / norm, y / norm
        rx, ry = 0.5 * w * f * wrinkle * ruffle, 0.5 * d * f * wrinkle * ruffle
        px = ux * rx + lean * t * t
        py = uy * ry
        v.co = Vector((origin[0] + px, origin[1] + py, origin[2] + t * h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def bucket_parts(a, enamel, loc=(0, 0, 0), r=0.15, h=0.26, hang=False):
    bm = bmesh.new()
    lathe([(0, 0.0), (r * 0.86, 0.0), (r * 0.9, 0.012), (r * 0.98, h * 0.5), (r * 1.06, h - 0.012), (r * 1.08, h), (r * 1.02, h), (r * 1.0, h - 0.01),
           (r * 0.92, h * 0.55), (r * 0.82, 0.016), (0, 0.016)], 56, bm=bm, offset=loc)
    lathe([(r * 1.07, h - 0.006), (r * 1.11, h - 0.006), (r * 1.11, h + 0.006), (r * 1.07, h + 0.006)], 56, close_loop=True, bm=bm, offset=loc)
    a.add("bucket_%d" % len(a.objs), bm, enamel, bevel=0.0008)
    pts = [(loc[0] + r * 1.07 * math.cos(t), loc[1] + 0.0, loc[2] + h + r * 1.1 * math.sin(t)) for t in [math.pi * i / 16 for i in range(17)]]
    a.curve("bucket_handle_%d" % len(a.objs), pts, 0.0032, painted_metal("BucketWire", paint="#20242C", wear=1.0, rust=0.5))


def barrel_group(seed=2, snow=0.0, wood=WARM):
    rng = random.Random(seed)
    a = Asset("storage")
    stave = weathered_wood("BarrelStaves", axis="z", wear=1.0, obj_tint=0.14, **wood)
    hoop = painted_metal("BarrelHoops", paint="#2A2F3A", wear=1.0, rust=0.85, snow=snow * 0.5, rough=0.5)
    crate_m = weathered_wood("CrateBoards", axis="x", wear=1.0, obj_tint=0.2, snow=snow, **wood)
    sack_m = burlap_mat()
    twine = rope_mat("Twine")
    enamel = enamel_mat("Bucket", "#B8C3CF", wear=1.0)
    bw, bh = bmesh.new(), bmesh.new()
    barrel(bw, bh, 0.30, 0.88, (0, 0, 0), rng)
    barrel(bw, bh, 0.27, 0.80, (0.64, 0.12, 0), rng)
    a.add("barrel_wood", bw, stave, bevel=0.0012, smooth=True)
    a.add("barrel_hoops", bh, hoop, bevel=0.0008)
    # crates: slatted, stacked, top one slightly askew
    bm = bmesh.new()
    def crate(c, sz, rot=0.0):
        cx, cy, cz = c
        lx, ly, lz = sz
        nb = 3
        bh_ = (lz - 0.01) / nb
        for side in (-1, 1):
            for k in range(nb):
                z = cz + 0.005 + bh_ * (k + 0.5)
                board(bm, (cx, cy + side * (ly / 2 - 0.009), z), (lx, 0.018, bh_ - 0.006), rng, 0.0015, rot)
                board(bm, (cx + side * (lx / 2 - 0.009), cy, z), (0.018, ly - 0.036, bh_ - 0.006), rng, 0.0015, rot)
        for sx in (-1, 1):
            for sy in (-1, 1):
                board(bm, (cx + sx * (lx / 2 - 0.022), cy + sy * (ly / 2 - 0.022), cz + lz / 2), (0.044, 0.044, lz), rng, 0.001, rot)
        for k in range(4):
            board(bm, (cx, cy - ly / 2 + (k + 0.5) * ly / 4, cz + lz + 0.009 + (0.012 if k == 3 else 0)), (lx - 0.01, ly / 4 - 0.008, 0.018), rng, 0.003, rot)
    crate((-0.72, 0.05, 0), (0.62, 0.44, 0.40), 0.05)
    crate((-0.70, 0.04, 0.436), (0.50, 0.40, 0.34), -0.18)
    a.add("crates", bm, crate_m, bevel=0.0018)
    bm = bmesh.new()
    sack_bm(bm, rng, origin=(0.18, -0.52, 0))
    sack = a.add("sack", bm, sack_m, bevel=None)
    sub = sack.modifiers.new("sub", "SUBSURF")
    sub.levels, sub.render_levels = 1, 1
    bm = bmesh.new()
    lathe([(0.052, 0.0), (0.066, 0.0), (0.066, 0.012), (0.052, 0.012)], 20, close_loop=True, bm=bm, offset=(0.18 + 0.06, -0.52, 0.505))
    a.add("tie", bm, twine)
    bucket_parts(a, enamel, (-0.18, -0.55, 0.0))
    return a


# --------------------------------------------------------------------------- 3. chopping block, axe, firewood
def chop_axe(seed=3, snow=0.0):
    rng = random.Random(seed)
    a = Asset("choppingblock")
    lm = log_mat("BlockLog", snow=snow, axis="z")
    bm = bmesh.new()
    log_bm(bm, 0.215, 0.46, rng, taper=-0.08, jag=0.06, knots=1)
    a.add("block", bm, lm, bevel=None)
    # cut grooves on the block top from earlier chopping
    gm = simple_mat("Gouge", "#2A2118", 0.95)
    bm = bmesh.new()
    for k in range(7):
        ang = rng.uniform(0, math.pi)
        c = (0.12 * math.cos(ang + 1) * rng.uniform(0.2, 1), 0.12 * math.sin(ang + 1) * rng.uniform(0.2, 1), 0.459)
        board(bm, c, (rng.uniform(0.06, 0.13), 0.004, 0.003), rng, 0.0004, ang)
    a.add("gouges", bm, gm)
    # axe: S-curved handle + steel head. Head blade faces -X; the assembly pivots on the middle of the cutting edge.
    hm = weathered_wood("AxeHandle", axis="z", base="#8B7E68", dark="#5B5242", wear=1.0)
    steel = painted_metal("AxeHead", paint="#3A404A", wear=1.0, rust=0.55, rough=0.4)
    piv = Vector((-0.125, 0.0, 0.84))
    bm = bmesh.new()
    prof = [(0, 0.0), (0.020, 0.0), (0.024, 0.02), (0.017, 0.12), (0.014, 0.45), (0.0155, 0.70), (0.019, 0.80), (0.0, 0.80)]
    lathe(prof, 20, bm=bm)
    for v in bm.verts:
        t = v.co.z / 0.80
        v.co = Vector((v.co.x * 0.8 + 0.05 * t * t, v.co.y * 1.25, v.co.z)) - piv
    ax = a.add("axe_handle", bm, hm, bevel=None)
    bm = bmesh.new()
    pts = [(0.040, 0.70), (0.040, 0.82), (-0.005, 0.84), (-0.055, 0.905), (-0.115, 0.945), (-0.125, 0.78), (-0.115, 0.715),
           (-0.055, 0.76), (-0.005, 0.70)]
    th = 0.036
    top = [bm.verts.new((x, th / 2, z)) for x, z in pts]
    bot = [bm.verts.new((x, -th / 2, z)) for x, z in pts]
    bm.faces.new(top[::-1])
    bm.faces.new(bot)
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((top[i], top[j], bot[j], bot[i]))
    for v in bm.verts:                                       # wedge the bit: thinner toward the cutting edge
        if v.co.x < -0.03:
            v.co.y *= max(0.08, 1.0 - (-v.co.x - 0.03) / 0.095 * 0.95)
        v.co -= piv
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ah = a.add("axe_head", bm, steel, bevel=0.0015)
    for ob in (ax, ah):                                      # edge buried in the top, handle leaning up and away
        ob.rotation_euler = (0, math.radians(-135), math.radians(8))
        ob.location = (0.02, 0.0, 0.455)
    # firewood: small round logs stacked behind (rotated about Y so normals stay outward)
    bm = bmesh.new()
    for ri, cnt in enumerate((5, 4, 3)):
        for k in range(cnt):
            r = rng.uniform(0.052, 0.072)
            y = 0.62 + (k - (cnt - 1) / 2) * 0.135 + rng.uniform(-0.008, 0.008)
            z = 0.07 + ri * 0.118
            lg = bmesh.new()
            log_bm(lg, r, rng.uniform(0.36, 0.42), rng, segs=24, rings=5, jag=0.08, knots=1)
            for v in lg.verts:                               # z-axis -> x-axis: rotation about Y by +90 deg (x' = z, z' = -x)
                v.co = Vector((v.co.z - 0.2, y + v.co.y, z - v.co.x))
            tmp = bpy.data.meshes.new("t")
            lg.to_mesh(tmp)
            lg.free()
            bm.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    a.add("firewood", bm, log_mat("Firewood", snow=snow, axis="x"), bevel=None)
    return a


# --------------------------------------------------------------------------- 4. stone well with roof, windlass, rope, bucket
def well(seed=4, snow=0.0, wood=COLD):
    rng = random.Random(seed)
    a = Asset("well")
    st = stone_mat("WellStone", snow=snow, moss=0.35, cell=5.0)
    wd = weathered_wood("WellTimber", axis="z", wear=1.0, snow=snow, obj_tint=0.1, **wood)
    wdh = weathered_wood("WellBeam", axis="x", wear=1.0, snow=snow, obj_tint=0.1, **wood)
    shingle = weathered_wood("WellShingle", axis="x", wear=1.0, snow=snow, obj_tint=0.18, **wood)
    iron = painted_metal("WellIron", paint="#1F232B", wear=1.0, rust=0.65, snow=snow * 0.5)
    bm = bmesh.new()
    Rout, Rin, ch = 0.78, 0.52, 0.19
    for c in range(5):
        n = 15
        off = (c % 2) * 0.5
        for k in range(n):
            ang = 2 * math.pi * (k + off) / n + rng.uniform(-0.02, 0.02)
            rmid = (Rout + Rin) / 2 + rng.uniform(-0.012, 0.012)
            ln = 2 * math.pi * Rout / n * rng.uniform(0.92, 1.02)
            hh = ch * rng.uniform(0.94, 1.0) if c < 4 else ch * rng.uniform(0.8, 0.96)
            box_bm(bm, (rmid * math.cos(ang), rmid * math.sin(ang), c * ch + hh / 2), (ln - 0.018, Rout - Rin + rng.uniform(-0.02, 0.025), hh - 0.006), ang + math.pi / 2)
    a.add("stones", bm, st, bevel=0.022)
    water = simple_mat("WellWater", "#05080D", 0.04)
    bm = bmesh.new()
    lathe([(0, 0.45), (Rin - 0.02, 0.45), (Rin - 0.02, 0.1), (0, 0.1)], 48, bm=bm)
    a.add("water", bm, water)
    # timber frame: posts with foot braces, ridge beam
    bm = bmesh.new()
    for sx in (-1, 1):
        board(bm, (sx * 0.92, 0.0, 1.0), (0.12, 0.12, 2.0), rng, 0.002)
        for sy in (-1, 1):
            frustum_bm(bm, (sx * 0.92, 0.0, 0.42), (sx * 0.92, sy * 0.52, 0.0), 0.035, 0.035, 8)
    board(bm, (0, 0.0, 1.98), (2.1, 0.14, 0.13), rng, 0.002)
    a.add("posts", bm, wd, bevel=0.006)
    # roof: shingles built flat (x across, y down-slope), then rotated onto the slope and mirrored
    slope = math.radians(36)
    bm = bmesh.new()
    for side in (-1, 1):
        for row in range(7):
            for col in range(9):
                x = -1.02 + col * 0.255 + (0.125 if row % 2 else 0.0) + rng.uniform(-0.01, 0.01)
                y = 0.08 + row * 0.165
                lx, ly, lz = 0.245, 0.22, 0.016
                r = bmesh.ops.create_cube(bm, size=1.0)
                tw = rng.uniform(-0.012, 0.012)
                for v in r["verts"]:
                    px, py, pz = v.co.x * lx, v.co.y * ly, v.co.z * lz + tw * v.co.y
                    yy = y + py                                # along the slope
                    yr = yy * math.cos(slope) + (pz + 0.02 * row) * math.sin(slope)
                    zr = -yy * math.sin(slope) + (pz + 0.02 * row) * math.cos(slope)
                    v.co = Vector((x + px, side * yr, 2.06 + zr))
    a.add("shingles", bm, shingle, bevel=0.002)
    bm = bmesh.new()
    board(bm, (0, 0, 2.1), (2.3, 0.16, 0.07), rng, 0.002)
    a.add("ridge", bm, wdh, bevel=0.004)
    if snow > 0.2:
        from tp_snow import snow_material
        bm = bmesh.new()
        for side in (-1, 1):
            r = bmesh.ops.create_cube(bm, size=1.0)
            for v in r["verts"]:
                px, py, pz = v.co.x * 2.3, (v.co.y * 0.5 + 0.5) * 1.15 + 0.04, v.co.z * 0.09 * snow
                pz += 0.05 * snow
                yr = py * math.cos(slope) + (pz + 0.12) * math.sin(slope)
                zr = -py * math.sin(slope) + (pz + 0.12) * math.cos(slope)
                v.co = Vector((px, side * yr, 2.11 + zr))
        sl = a.add("roof_snow", bm, snow_material("WellRoofSnow"), bevel=0.03)
        sub = sl.modifiers.new("sub", "SUBSURF")
        sub.levels = sub.render_levels = 2
        sl.modifiers.move(len(sl.modifiers) - 1, 0)
    # windlass, crank, rope coil
    bm = bmesh.new()
    frustum_bm(bm, (-0.99, 0, 1.52), (1.14, 0, 1.52), 0.055, 0.055, 18)
    frustum_bm(bm, (1.14, 0, 1.52), (1.14, 0, 1.30), 0.018, 0.018, 8)
    frustum_bm(bm, (1.14, 0, 1.30), (1.30, 0, 1.30), 0.02, 0.02, 10)
    a.add("windlass", bm, wd, bevel=0.002)
    ropem = rope_mat("WellRope")
    for k in range(7):                                       # rope coiled on the windlass (rings around the X axis)
        bm = bmesh.new()
        lathe([(0.052, -0.01), (0.066, -0.01), (0.066, 0.01), (0.052, 0.01)], 20, close_loop=True, bm=bm)
        for v in bm.verts:
            v.co = Vector((v.co.z + (k - 3) * 0.024, v.co.y, v.co.x + 1.52))
        a.add("coil%d" % k, bm, ropem)
    rope_strands(a, (0.07, 0.0, 1.49), (0.0, 0.0, 0.92), 0.014, ropem, turns=9, sag=(0.03, 0.0, 0.0))
    bucket_parts(a, enamel_mat("WellBucket", "#6D7683", wear=1.0), (0.0, 0.0, 0.46), r=0.15, h=0.26)
    return a


def rope_strands(a, p0, p1, r, mat, strands=3, turns=8, sag=(0, 0, 0), steps=40):
    p0, p1, sag = Vector(p0), Vector(p1), Vector(sag)
    path = [p0.lerp(p1, i / steps) + sag * math.sin(math.pi * i / steps) for i in range(steps + 1)]
    for k in range(strands):
        pts = []
        for i, p in enumerate(path):
            T = (path[min(i + 1, steps)] - path[max(i - 1, 0)]).normalized()
            N = T.cross(Vector((0, 1, 0)))
            if N.length < 1e-4:
                N = T.cross(Vector((1, 0, 0)))
            N.normalize()
            B = T.cross(N)
            th = 2 * math.pi * k / strands + turns * 2 * math.pi * i / steps
            pts.append(p + (N * math.cos(th) + B * math.sin(th)) * (r * 0.55))
        a.curve("rope%d_%d" % (len(a.objs), k), pts, r * 0.58, mat)


# --------------------------------------------------------------------------- 5. fence with a gate
def fence_gate(seed=5, snow=0.0, wood=COLD):
    rng = random.Random(seed)
    a = Asset("fence")
    post_m = weathered_wood("FencePost", axis="z", wear=1.0, snow=snow, obj_tint=0.1, moss=0.25, **wood)
    rail_m = weathered_wood("FenceRail", axis="x", wear=1.0, snow=snow, obj_tint=0.15, **wood)
    iron = painted_metal("FenceIron", paint="#1F232B", wear=1.0, rust=0.7, snow=snow * 0.5)
    bm = bmesh.new()
    for x in (-2.4, -1.2, 0.0, 1.2):
        h = 1.2 + rng.uniform(-0.03, 0.03)
        lean = rng.uniform(-0.012, 0.012)
        board(bm, (x + lean * h / 2, 0, h / 2), (0.11, 0.11, h), rng, 0.0015)
        frustum_bm(bm, (x + lean * h, 0, h), (x + lean * h, 0, h + 0.06), 0.075, 0.025, 4)
    a.add("posts", bm, post_m, bevel=0.01)
    bm = bmesh.new()
    for si, (x0, x1) in enumerate(((-2.4, -1.2), (-1.2, 0.0))):
        for z in (0.52, 0.98):
            ln = x1 - x0 + 0.1
            yy = -0.075 if si == 0 else 0.075               # rails alternate sides of the posts (never coplanar)
            board(bm, ((x0 + x1) / 2, yy, z + rng.uniform(-0.01, 0.01)), (ln, 0.035, 0.12), rng, 0.0025)
    a.add("rails", bm, rail_m, bevel=0.003)
    # gate hinged on the post at x=0
    bm = bmesh.new()
    gx0, gx1, gz0, gz1 = 0.07, 1.12, 0.14, 1.12
    sag = math.radians(1.2)
    for x in (gx0 + 0.035, gx1 - 0.035):
        board(bm, (x, -0.075, (gz0 + gz1) / 2), (0.07, 0.04, gz1 - gz0), rng, 0.0015)
    for z in (gz0 + 0.07, 0.62, gz1 - 0.07):
        board(bm, ((gx0 + gx1) / 2, -0.075, z), (gx1 - gx0 - 0.07, 0.04, 0.1), rng, 0.0015)
    dx, dz = gx1 - gx0 - 0.12, 0.62 - gz0 - 0.1
    ang = math.atan2(dz * 1.5, dx)
    r = bmesh.ops.create_cube(bm, size=1.0)
    ln = math.hypot(dx, dz * 1.5)
    for v in r["verts"]:
        px, py, pz = v.co.x * ln, v.co.y * 0.04, v.co.z * 0.09
        v.co = Vector(((gx0 + gx1) / 2 + px * math.cos(ang) - pz * math.sin(ang), -0.1 + py, 0.38 + px * math.sin(ang) + pz * math.cos(ang)))
    g = a.add("gate", bm, rail_m, bevel=0.003)
    g.rotation_euler = (0, -sag, 0)
    bm = bmesh.new()
    for z in (0.28, 0.98):                                   # strap hinges, nails, latch
        pts = [(gx0 - 0.01, z - 0.03), (gx0 + 0.42, z - 0.012), (gx0 + 0.48, z), (gx0 + 0.42, z + 0.012), (gx0 - 0.01, z + 0.03)]
        a0 = [bm.verts.new((x, -0.122, zz)) for x, zz in pts]
        b0 = [bm.verts.new((x, -0.132, zz)) for x, zz in pts]
        bm.faces.new(a0[::-1]); bm.faces.new(b0)
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            bm.faces.new((a0[i], a0[j], b0[j], b0[i]))
        for k in range(4):
            nail(bm, (gx0 + 0.06 + 0.1 * k, -0.134, z), 0.007)
    board(bm, (gx1 - 0.06, -0.125, 0.98), (0.2, 0.014, 0.03), rng, 0.0004)
    board(bm, (gx1 + 0.02, -0.075, 0.98), (0.03, 0.03, 0.05), rng, 0.0004)
    a.add("hardware", bm, iron, bevel=0.0012)
    return a


# --------------------------------------------------------------------------- 6. hay bales and loose hay
def hay_bales(seed=6):
    rg = np.random.default_rng(seed)
    a = Asset("hay")
    hm, twine = hay_mat(), rope_mat("BaleTwine", "#B0A27A")
    core_m = simple_mat("BaleCore", "#4A462E", 0.9)
    size = np.array([0.92, 0.46, 0.36])
    bales = [((0.0, 0.0, 0.18), 0.05), ((0.04, 0.02, 0.54), -0.1), ((1.0, 0.25, 0.18), 0.5)]
    allP, allD, allL, allW, allB = [], [], [], [], []
    bm_core, bm_twine = bmesh.new(), bmesh.new()
    for (c, yaw) in bales:
        ca, sa = math.cos(yaw), math.sin(yaw)
        R = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1.0]])
        box_bm(bm_core, c, tuple(size * 0.96), yaw)
        areas = np.array([size[1] * size[2], size[1] * size[2], size[0] * size[2], size[0] * size[2], size[0] * size[1], size[0] * size[1]])
        n = 3600
        face = rg.choice(6, n, p=areas / areas.sum())
        u, v = rg.uniform(-0.5, 0.5, n), rg.uniform(-0.5, 0.5, n)
        P = np.zeros((n, 3))
        N = np.zeros((n, 3))
        for f in range(6):
            m = face == f
            ax = f // 2
            sgn = 1 if f % 2 else -1
            others = [i for i in range(3) if i != ax]
            P[m, ax] = sgn * size[ax] / 2
            P[m, others[0]] = u[m] * size[others[0]]
            P[m, others[1]] = v[m] * size[others[1]]
            N[m, ax] = sgn
        stray = rg.random(n) < 0.07
        D = np.zeros((n, 3))
        D[:, 0] = rg.choice([-1, 1], n)
        D += rg.normal(0, 0.18, (n, 3))
        D[face < 2] = N[face < 2] * 0.7 + rg.normal(0, 0.45, ((face < 2).sum(), 3))             # cut ends point at you
        D[stray] = rg.normal(0, 1, (stray.sum(), 3))
        D /= np.linalg.norm(D, axis=1, keepdims=True)
        Lh = np.where(face < 2, rg.uniform(0.04, 0.12, n), rg.uniform(0.08, 0.26, n))
        Lh = np.where(stray, rg.uniform(0.12, 0.3, n), Lh)
        P = P + N * rg.uniform(-0.01, 0.008, (n, 1))
        P = P @ R.T + np.array(c)
        D = D @ R.T
        allP.append(P); allD.append(D); allL.append(Lh); allW.append(rg.uniform(0.0035, 0.0065, n))
        allB.append(rg.normal(0, 0.012, (n, 3)) + np.array([0, 0, -0.01]))
        for xo in (-0.21, 0.21):                              # twine loops
            for (cc, ss) in (((0, 0, size[2] / 2 + 0.004), (0.011, size[1] + 0.012, 0.007)), ((0, 0, -size[2] / 2 - 0.004), (0.011, size[1] + 0.012, 0.007)),
                             ((0, size[1] / 2 + 0.004, 0), (0.011, 0.007, size[2] + 0.012)), ((0, -size[1] / 2 - 0.004, 0), (0.011, 0.007, size[2] + 0.012))):
                q = np.array([xo + cc[0], cc[1], cc[2]]) @ R.T + np.array(c)
                box_bm(bm_twine, tuple(q), ss, yaw)
    # loose hay on the ground
    n = 650
    ang = rg.uniform(0, 2 * np.pi, n)
    rad = 0.5 + rg.exponential(0.16, n)
    P = np.stack([rad * np.cos(ang) + 0.45, rad * np.sin(ang) * 0.8 + 0.05, rg.uniform(0.0, 0.025, n)], 1)
    D = np.stack([rg.normal(0, 1, n), rg.normal(0, 1, n), rg.uniform(0.0, 0.3, n)], 1)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    allP.append(P); allD.append(D); allL.append(rg.uniform(0.1, 0.32, n)); allW.append(rg.uniform(0.004, 0.007, n))
    allB.append(rg.normal(0, 0.015, (n, 3)) * np.array([1, 1, 0.3]))
    a.objs.append(strands_mesh("hay_strands", np.concatenate(allP), np.concatenate(allD), np.concatenate(allL), np.concatenate(allW),
                               np.concatenate(allB), hm, a.root))
    a.add("cores", bm_core, core_m)
    a.add("twine", bm_twine, twine)
    return a


# --------------------------------------------------------------------------- 7. candle, key, newspaper, matches on a plank board
def candle_desk(seed=7, flame_energy=14.0, wood=WARM, lit=True, with_board=True):
    from tp_snow import mesh_from_arrays
    rng = random.Random(seed)
    a = Asset("candledesk")
    top_m = weathered_wood("DeskPlanks", axis="x", wear=1.0, obj_tint=0.18, **wood)
    iron = painted_metal("KeyIron", paint="#252A33", wear=1.0, rust=0.55, rough=0.4)
    enamel = enamel_mat("CandleHolder", "#C9D2DC", wear=1.0)
    wax = wax_mat()
    # planks (top surface at z = 0.04)
    base = 0.04 if with_board else 0.0                      # height of the surface the items stand on
    if with_board:
        bm = bmesh.new()
        for i in range(3):
            board(bm, (0, -0.15 + 0.15 * i, 0.02), (0.82, 0.146, 0.04), rng, 0.0008)
        a.add("planks", bm, top_m, bevel=0.003)
    # newspaper: gridded sheet with a centre fold, curled edges and crumple
    gx, gy = 40, 30
    xs, ys = np.linspace(-0.23, 0.23, gx), np.linspace(-0.17, 0.17, gy)
    X, Y = np.meshgrid(xs, ys)
    Z = 0.0065 + 0.0035 * np.array([[noise.noise(Vector((x * 7 + 3, y * 7, 0))) for x in xs] for y in ys]) \
        + 0.006 * np.exp(-(X / 0.012) ** 2) + 0.012 * np.clip((np.abs(Y) - 0.15) / 0.02, 0, 1) ** 2 + 0.01 * np.clip((np.abs(X) - 0.2) / 0.03, 0, 1) ** 2
    ca, sa = math.cos(0.32), math.sin(0.32)
    V = np.stack([X * ca - Y * sa - 0.14, X * sa + Y * ca - 0.02, Z + base], -1).reshape(-1, 3).astype(np.float32)
    idx = np.arange(gx * gy, dtype=np.int32).reshape(gy, gx)
    Q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4).astype(np.int32)
    me = mesh_from_arrays("paper", V, Q)
    me.materials.append(paper_mat())
    pob = bpy.data.objects.new("candledesk_paper", me)
    bpy.context.scene.collection.objects.link(pob)
    pob.parent = a.root
    pob.matrix_parent_inverse = a.root.matrix_world.inverted()
    a.objs.append(pob)
    shift = base - 0.04
    # key on the paper
    bm = bmesh.new()
    lathe([(0.0105, 0.0), (0.0145, 0.0), (0.0145, 0.003), (0.0105, 0.003)], 24, close_loop=True, bm=bm)         # bow
    for v in bm.verts:
        v.co = Vector((v.co.x * 1.0 - 0.05, v.co.y * 1.0 - 0.02, v.co.z + 0.0475))
    frustum_bm(bm, (-0.035, -0.02, 0.0505), (0.045, -0.02, 0.0505), 0.0042, 0.0038, 12)
    box_bm(bm, (0.040, -0.02, 0.0505 - 0.006), (0.016, 0.004, 0.014))
    box_bm(bm, (0.028, -0.02, 0.0505 - 0.005), (0.007, 0.004, 0.010))
    a.add("key", bm, iron, bevel=0.0004)
    # matchbox
    mm = paper_mat("MatchLabel", ink=False)
    bm = bmesh.new()
    box_bm(bm, (-0.26, 0.12, 0.0475), (0.056, 0.036, 0.015), 0.5)
    a.add("matchbox", bm, mm, bevel=0.0012)
    # candlestick: dished base, turned stem, cup, finger ring
    cx, cy = 0.2, 0.02
    bm = bmesh.new()
    lathe([(0, 0.04), (0.06, 0.04), (0.066, 0.045), (0.064, 0.05), (0.04, 0.056), (0.012, 0.06), (0.011, 0.09), (0.019, 0.098), (0.013, 0.105),
           (0.014, 0.125), (0.026, 0.132), (0.027, 0.142), (0.02, 0.14), (0.0, 0.13)], 40, bm=bm, offset=(cx, cy, 0))
    a.add("holder", bm, enamel, bevel=0.0006)
    pts = [(cx + 0.02 + 0.045 * math.sin(math.pi * i / 14), cy, 0.065 + 0.055 * i / 14) for i in range(15)]
    a.curve("ring", pts, 0.004, enamel)
    # candle with melted top, a pool, drips and a wick
    bm = bmesh.new()
    lathe([(0, 0.142), (0.0125, 0.142), (0.0125, 0.255), (0.0112, 0.262), (0.0085, 0.258), (0.0042, 0.256), (0.0, 0.2565)], 32, bm=bm, offset=(cx, cy, 0), jitter=0.02, rng=rng)
    for k in range(6):                                       # drips
        ang = rng.uniform(0, 2 * math.pi)
        ln = rng.uniform(0.015, 0.06)
        r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.0042)
        for v in r["verts"]:
            v.co = Vector((cx + (0.0128 + v.co.x * 0.6) * math.cos(ang) - v.co.y * 0.3 * math.sin(ang), cy + (0.0128 + v.co.x * 0.6) * math.sin(ang) + v.co.y * 0.3 * math.cos(ang), 0.255 - ln / 2 + v.co.z * ln / 0.0084 * 0.5))
    r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.03)           # puddle on the holder cup
    for v in r["verts"]:
        v.co = Vector((cx + v.co.x * 0.9, cy + v.co.y * 0.9, 0.1415 + v.co.z * 0.045))
    a.add("candle", bm, wax, bevel=None)
    bm = bmesh.new()
    frustum_bm(bm, (cx, cy, 0.2545), (cx, cy, 0.272), 0.0016, 0.0012, 6)
    a.add("wick", bm, simple_mat("Wick", "#0B0907", 0.9))
    if lit:
        fl = emission_mat("CandleFlame", PAL["amber"], 1.7, edge=0.3, core="#FFC964", gradient_z=(0.0, 0.035, "#E88A2A", "#F2A93C"))
        bm = bmesh.new()
        lathe([(0, 0.0), (0.0033, 0.002), (0.0066, 0.010), (0.0088, 0.020), (0.0079, 0.032), (0.0050, 0.046), (0.0018, 0.058), (0.0, 0.066)], 24, bm=bm)
        f = a.add("flame", bm, fl)
        f.location = (cx, cy, 0.268)
        point("candle_light", (cx, cy, 0.30), flame_energy, hexc(PAL["amber"]), 0.01, parent=a.root)
    for ob in a.objs:
        if ob.name.endswith("_paper") or ob.name.endswith("_planks"):
            continue
        ob.location.z += shift
    if lit:
        for ob in a.root.children:
            if ob.type == "LIGHT":
                ob.location.z += shift
    return a


# --------------------------------------------------------------------------- 8. rocks, a broken stump, dry grass
def rock_bm(bm, rng, size, origin=(0, 0, 0)):
    ph = rng.uniform(0, 100)
    sx, sy, sz = size * rng.uniform(0.9, 1.15), size * rng.uniform(0.7, 1.0), size * rng.uniform(0.5, 0.75)
    planes = [(Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1) * 0.8)).normalized(), rng.uniform(0.62, 0.9)) for _ in range(rng.randint(8, 14))]
    res = bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    for v in res["verts"]:
        p = Vector((v.co.x, v.co.y, v.co.z))
        for nv, d in planes:
            s = p.dot(nv)
            if s > d:
                p -= nv * (s - d) * 0.92
        p = Vector((p.x * sx, p.y * sy, p.z * sz))
        p *= 1 + 0.10 * noise.noise(p * 1.7 / size + Vector((ph, 0, 0))) + 0.035 * noise.noise(p * 7.0 / size + Vector((0, ph, 0)))
        p.z = max(p.z, -0.32 * sz)
        v.co = p + Vector(origin)


def stump_bm(bm, rng, r=0.27, h=0.42, origin=(0, 0, 0)):
    segs, rings = 56, 12
    ph1, ph2 = rng.uniform(0, 6.28), rng.uniform(0, 100)
    rows = []
    top = []
    for j in range(segs):
        a = 2 * math.pi * j / segs
        top.append(h + 0.10 * abs(noise.noise(Vector((math.cos(a) * 2 + ph2, math.sin(a) * 2, 0.3)))) + 0.07 * max(0.0, math.sin(3 * a + ph1)))
    for i in range(rings):
        t = i / (rings - 1)
        row = []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            z = top[j] * t
            flare = 1 + 0.6 * math.exp(-z / 0.09) * (0.45 + 0.55 * math.sin(5 * a + ph1) ** 2)
            rr = r * flare * (1 + 0.07 * noise.noise(Vector((math.cos(a) * 1.4 + ph2, math.sin(a) * 1.4, z * 2))))
            row.append(bm.verts.new((origin[0] + rr * math.cos(a), origin[1] + rr * math.sin(a), origin[2] + z)))
        rows.append(row)
    for i in range(rings - 1):
        for j in range(segs):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % segs], rows[i + 1][(j + 1) % segs], rows[i + 1][j]))
    c = bm.verts.new((origin[0], origin[1], origin[2] + sum(top) / segs - 0.03))
    for j in range(segs):
        bm.faces.new((c, rows[-1][j], rows[-1][(j + 1) % segs]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def rocks_stump(seed=8, snow=0.0, moss=0.35):
    rng = random.Random(seed)
    rg = np.random.default_rng(seed)
    a = Asset("rocks")
    rm = rock_mat("Boulders", snow=snow, moss=moss)
    bm = bmesh.new()
    for (size, x, y) in ((0.62, 0.0, 0.0), (0.40, 0.85, -0.25), (0.30, -0.62, -0.38), (0.24, 0.50, 0.55), (0.17, -0.25, 0.62), (0.12, 1.2, 0.2)):
        rock_bm(bm, rng, size, (x, y, size * 0.3))
    a.add("boulders", bm, rm, bevel=None)
    bm = bmesh.new()
    stump_bm(bm, rng, 0.26, 0.40, (-1.3, 0.55, 0.0))
    a.add("stump", bm, log_mat("StumpLog", snow=snow, axis="z", moss=moss), bevel=None)
    n = 1500                                                 # dry grass clumps around the rocks
    cl = rg.uniform(0, 2 * np.pi, 14)
    cr = np.stack([rg.uniform(-1.8, 1.6, 14), rg.uniform(-0.7, 0.9, 14)], 1)
    k = rg.integers(0, 14, n)
    P = np.stack([cr[k, 0] + rg.normal(0, 0.09, n), cr[k, 1] + rg.normal(0, 0.09, n), np.zeros(n)], 1)
    ang = rg.uniform(0, 2 * np.pi, n)
    lean = rg.uniform(0.05, 0.5, n)
    D = np.stack([np.cos(ang) * lean, np.sin(ang) * lean, np.ones(n)], 1)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    gm = mat_new("DryGrass")
    nt = NT(gm)
    o = nt.coords("Object")
    col = nt.mix(nt.rng(nt.noise(3.0, 3.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc("#5C5A3F"), hexc("#9A925E"))
    principled(nt, col, 0.85, 0.0)
    a.objs.append(strands_mesh("grass", P, D, rg.uniform(0.18, 0.5, n), rg.uniform(0.006, 0.011, n), rg.normal(0, 0.03, (n, 3)) + np.array([0, 0, -0.04]), gm, a.root))
    return a


# --------------------------------------------------------------------------- 9. barn facade: boards, battens, big door ajar with warm light, loft hoist, eave snow
def barn_wall(seed=9, snow=0.0, wood=COLD, ajar_deg=8.0, glow=True):
    rng = random.Random(seed)
    a = Asset("barn")
    Wd, Ht, DW, DH = 8.0, 4.8, 1.3, 3.05          # wall width/height, half door width, door height
    board_m = weathered_wood("BarnBoards", axis="z", wear=1.0, snow=snow, moss=0.3, plank_w=0.23, plank_x0=-Wd / 2, **wood)
    batten_m = weathered_wood("BarnBattens", axis="x", wear=1.0, snow=snow, obj_tint=0.12, **wood)
    door_m = weathered_wood("BarnDoor", axis="z", base="#58667A", dark="#3B4658", wear=1.0, snow=0.0, moss=0.2, plank_w=0.25, plank_x0=-1.3)
    iron = painted_metal("BarnIron", paint="#1F232B", wear=1.0, rust=0.7, snow=snow * 0.5)
    bm = bmesh.new()
    pw, gap = 0.23, 0.008
    n = int(Wd / pw)
    for i in range(n):
        x = -Wd / 2 + pw * (i + 0.5)
        for (z0, z1) in ((0.0, Ht),):
            top = Ht + rng.uniform(-0.05, 0.03)
            if abs(x) < DW + 0.08:                           # above the door opening only
                z0 = DH + 0.2
            if abs(x) < 0.62:                                # hatch for the hay loft
                a0, a1 = 3.6, 4.4
                board(bm, (x, 0.015, (z0 + a0) / 2), (pw - gap, 0.03, a0 - z0), rng, 0.002)
                board(bm, (x, 0.015, (a1 + top) / 2), (pw - gap, 0.03, top - a1), rng, 0.002)
            else:
                board(bm, (x, 0.015, (z0 + top) / 2), (pw - gap, 0.03, top - z0), rng, 0.002)
    a.add("boards", bm, board_m, bevel=0.0035)
    bm = bmesh.new()
    for z in (0.55, 2.3, 4.05):                              # horizontal battens (broken at the door)
        segs = [(-Wd / 2, -DW - 0.1), (DW + 0.1, Wd / 2)] if z < DH else [(-Wd / 2, Wd / 2)]
        for (xa, xb) in segs:
            board(bm, ((xa + xb) / 2, -0.012, z), (xb - xa, 0.028, 0.12), rng, 0.002)
    for x in (-Wd / 2 + 0.1, Wd / 2 - 0.1, -DW - 0.1, DW + 0.1):    # posts and door jambs
        board(bm, (x, -0.02, (Ht - 0.1) / 2 if abs(x) > 2 else DH / 2 + 0.05), (0.17, 0.07, Ht - 0.1 if abs(x) > 2 else DH + 0.1), rng, 0.002)
    board(bm, (0, -0.02, DH + 0.12), (2 * DW + 0.5, 0.09, 0.2), rng, 0.002)                  # lintel
    board(bm, (0, -0.02, 3.55), (1.4, 0.06, 0.1), rng, 0.002)                                # hatch frame
    board(bm, (0, -0.02, 4.45), (1.4, 0.06, 0.1), rng, 0.002)
    a.add("battens", bm, batten_m, bevel=0.004)
    # interior seen through the door gap and the hatch: dark box + warm glow card
    bm = bmesh.new()
    box_bm(bm, (0, 1.0, 1.6), (2 * DW, 0.1, 3.2))
    box_bm(bm, (0, 1.0, 4.0), (1.2, 0.1, 0.8))
    a.add("interior", bm, simple_mat("BarnDark", "#05070B", 1.0))
    # door leaves: the right one stands ajar
    leaves = []
    for side in (-1, 1):
        bm = bmesh.new()
        lw = DW - 0.02
        for k in range(5):
            xx = side * (0.012 + lw * (k + 0.5) / 5)
            board(bm, (xx, 0.06, DH / 2), (lw / 5 - 0.007, 0.034, DH - 0.02 - rng.uniform(0, 0.02)), rng, 0.0015)
        for z in (0.5, 2.5):
            board(bm, (side * (0.012 + lw / 2), 0.03, z), (lw, 0.03, 0.15), rng, 0.0015)
        dx, dz = lw, 2.0
        ang = math.atan2(dz, dx)
        r = bmesh.ops.create_cube(bm, size=1.0)
        ln = math.hypot(dx, dz)
        for v in r["verts"]:
            px, py, pz = v.co.x * ln, v.co.y * 0.03, v.co.z * 0.13
            v.co = Vector((side * (0.012 + lw / 2) + side * (px * math.cos(ang) - pz * math.sin(ang)) * 1.0, 0.032 + py, 1.5 + px * math.sin(ang) + pz * math.cos(ang)))
        if side == 1:                                        # the right leaf stands ajar, hinged on its jamb at x = DW
            ca_, sa_ = math.cos(math.radians(-ajar_deg)), math.sin(math.radians(-ajar_deg))
            for v in bm.verts:
                dx_, dy_ = v.co.x - DW, v.co.y
                v.co.x, v.co.y = DW + dx_ * ca_ - dy_ * sa_, dx_ * sa_ + dy_ * ca_
        leaves.append(a.add("leaf%d" % side, bm, door_m, bevel=0.0035))
    # hardware: strap hinges with nails, latch bar, ring
    bm = bmesh.new()
    for side in (-1, 1):
        for z in (0.7, 2.35):
            x0 = side * (DW - 0.03)
            xe = side * 0.12
            pts = [(x0, z - 0.04), (xe, z - 0.016), (xe - side * 0.03, z), (xe, z + 0.016), (x0, z + 0.04)]
            a0 = [bm.verts.new((x, -0.026, zz)) for x, zz in pts]
            b0 = [bm.verts.new((x, -0.036, zz)) for x, zz in pts]
            bm.faces.new(a0[::-1]); bm.faces.new(b0)
            for i in range(len(pts)):
                j = (i + 1) % len(pts)
                bm.faces.new((a0[i], a0[j], b0[j], b0[i]))
            for k in range(6):
                nail(bm, (x0 + (xe - x0) * (0.12 + 0.15 * k), -0.038, z), 0.008)
    board(bm, (0, -0.045, 1.45), (2 * DW - 0.15, 0.04, 0.09), rng, 0.0015)                  # wooden latch bar
    a.add("hardware_front", bm, iron, bevel=0.0015)
    # loft hoist beam, pulley and hanging rope
    bm = bmesh.new()
    board(bm, (0, -0.55, 4.62), (0.15, 1.3, 0.15), rng, 0.002)
    board(bm, (0, -0.15, 4.35), (0.1, 0.1, 0.5), rng, 0.002)
    a.add("hoist", bm, batten_m, bevel=0.004)
    bm = bmesh.new()
    lathe([(0.0, -0.02), (0.07, -0.02), (0.085, -0.008), (0.085, 0.008), (0.07, 0.02), (0.0, 0.02)], 28, bm=bm)
    for v in bm.verts:
        v.co = Vector((v.co.z, v.co.y - 1.05, v.co.x + 4.45))
    a.add("pulley", bm, iron, bevel=0.001)
    ropem = rope_mat("BarnRope")
    rope_strands(a, (0.0, -1.1, 4.45), (0.0, -1.0, 2.2), 0.016, ropem, turns=18, sag=(0.0, -0.12, 0.0))
    # loose hay at the hatch
    rg = np.random.default_rng(seed)
    m = 260
    P = np.stack([rg.uniform(-0.55, 0.55, m), np.full(m, 0.05), np.full(m, 3.62)], 1)
    D = np.stack([rg.normal(0, 0.5, m), -rg.uniform(0.3, 1.0, m), -rg.uniform(0.1, 0.8, m)], 1)
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    a.objs.append(strands_mesh("barn_hay", P, D, rg.uniform(0.12, 0.45, m), rg.uniform(0.005, 0.008, m), rg.normal(0, 0.02, (m, 3)) + np.array([0, 0, -0.05]), hay_mat("BarnHay"), a.root))
    # eave with rafter tails, snow mass, icicles
    bm = bmesh.new()
    board(bm, (0, -0.42, Ht + 0.08), (Wd + 0.7, 1.0, 0.14), rng, 0.002)
    for i in range(int(Wd / 0.5) + 1):
        board(bm, (-Wd / 2 - 0.3 + i * 0.5, -0.8, Ht - 0.03), (0.1, 0.3, 0.13), rng, 0.002)
    a.add("eave", bm, batten_m, bevel=0.004)
    bm = bmesh.new()
    for i in range(110):
        x = -Wd / 2 - 0.3 + (Wd + 0.6) * i / 109 + rng.uniform(-0.03, 0.03)
        ln = rng.uniform(0.06, 0.5) * (1 + 0.9 * (math.sin(i * 0.5) > 0.4))
        cyl_ice(bm, (x, -0.88, Ht - 0.02 - ln / 2), ln)
    a.add("icicles", bm, glass_mat("BarnIce", tint="#BFD6EE", rough=0.12, ior=1.31, dirt=0.9))
    if snow > 0.2:
        from tp_snow import snow_material
        bm = bmesh.new()
        for i in range(34):
            x = -Wd / 2 - 0.3 + (Wd + 0.6) * i / 33
            res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rng.uniform(0.16, 0.28))
            for v in res["verts"]:
                v.co = Vector((x + v.co.x * 1.5, -0.85 + v.co.y * 0.9 + rng.uniform(-0.05, 0.05), Ht + 0.26 + v.co.z * 0.6))
        slab = bmesh.new()
        r = bmesh.ops.create_cube(slab, size=1.0)
        for v in r["verts"]:
            v.co = Vector(((v.co.x) * (Wd + 0.8), -0.45 + v.co.y * 1.0 + 0.2 * (v.co.z + 0.5) * 1.5, Ht + 0.46 + v.co.z * 0.5))
        bm.from_mesh(_to_mesh(slab))
        sl = a.add("eave_snow", bm, snow_material("BarnSnow"), bevel=0.03)
        sub = sl.modifiers.new("sub", "SUBSURF")
        sub.levels = sub.render_levels = 2
        sl.modifiers.move(len(sl.modifiers) - 1, 0)
    # lantern bracket beside the door
    bm = bmesh.new()
    board(bm, (2.0, -0.07, 2.6), (0.07, 0.12, 0.5), rng, 0.001)
    frustum_bm(bm, (2.0, -0.1, 2.75), (2.0, -0.55, 2.75), 0.015, 0.015, 8)
    frustum_bm(bm, (2.0, -0.55, 2.75), (2.0, -0.55, 2.62), 0.012, 0.012, 8)
    a.add("bracket", bm, iron, bevel=0.001)
    # warm glow and light from inside through the ajar door (the story: someone is home)
    if glow:
        bm = bmesh.new()
        box_bm(bm, (0.9, 1.6, 1.6), (1.6, 0.02, 3.0))
        a.add("glow_card", bm, emission_mat("BarnGlow", PAL["amber"], 0.9, gradient_z=(0.0, 3.2, "#B5651E", "#F2B24C")))
        point("barn_inner_light", (0.9, 1.4, 1.5), 900.0, hexc(PAL["amber"]), 0.25, parent=a.root)
    return a


def cyl_ice(bm, c, ln):
    frustum_bm(bm, (c[0], c[1], c[2] + ln / 2), (c[0], c[1], c[2] - ln / 2), 0.017, 0.0015, 8)


def _to_mesh(b):
    me = bpy.data.meshes.new("tmp")
    b.to_mesh(me)
    b.free()
    return me


# --------------------------------------------------------------------------- 10. cast-iron stove with pipe, glowing slits, pot
def stove(seed=10, lit=True, glow_energy=90.0):
    rng = random.Random(seed)
    a = Asset("stove")
    iron = painted_metal("StoveIron", paint="#1C2027", wear=1.0, rust=0.35, rough=0.42)
    brass = painted_metal("StoveTrim", paint="#4A4030", wear=1.0, rust=0.25, rough=0.35)
    soot = simple_mat("StoveSoot", "#08090B", 0.85)
    L, Wd, H = 0.62, 0.42, 0.78
    bm = bmesh.new()
    box_bm(bm, (0, 0, 0.18 + (H - 0.18) / 2), (L, Wd, H - 0.18))                 # body
    box_bm(bm, (0, 0, H + 0.02), (L + 0.04, Wd + 0.04, 0.04))                    # top plate
    for sx in (-1, 1):
        for sy in (-1, 1):                                                        # legs
            frustum_bm(bm, (sx * (L / 2 - 0.04), sy * (Wd / 2 - 0.04), 0.18), (sx * (L / 2 - 0.02), sy * (Wd / 2 - 0.01), 0.0), 0.022, 0.03, 10)
    box_bm(bm, (0, 0, 0.19), (L + 0.03, Wd + 0.03, 0.025))                        # base plate
    a.add("body", bm, iron, bevel=0.004)
    bm = bmesh.new()
    for cx in (-0.14, 0.14):                                                      # hot-plate rings
        lathe([(0, 0), (0.085, 0), (0.1, 0.004), (0.1, 0.014), (0.085, 0.018), (0.0, 0.018)], 32, bm=bm, offset=(cx, 0, H + 0.04))
        lathe(circle_ring(0.056, 0.0035, 0.049), 24, close_loop=True, bm=bm, offset=(cx, 0, H + 0.04))
    a.add("rings", bm, iron, bevel=0.0008)
    bm = bmesh.new()
    frustum_bm(bm, (-0.19, -0.2, H + 0.04), (-0.19, -0.2, H + 0.34), 0.05, 0.05, 20)   # chimney pipe going up
    frustum_bm(bm, (-0.19, -0.2, H + 0.34), (-0.19, -0.2, H + 1.45), 0.047, 0.047, 20)
    lathe(circle_ring(0.052, 0.006, H + 0.55), 20, close_loop=True, bm=bm, offset=(-0.19, -0.2, 0))
    lathe(circle_ring(0.052, 0.006, H + 1.0), 20, close_loop=True, bm=bm, offset=(-0.19, -0.2, 0))
    a.add("pipe", bm, iron, bevel=0.0008)
    # firebox door on the front (-Y) with trim, handle and glowing slits
    bm = bmesh.new()
    box_bm(bm, (0.0, -Wd / 2 - 0.012, 0.52), (0.26, 0.022, 0.28))
    box_bm(bm, (0.0, -Wd / 2 - 0.028, 0.52), (0.30, 0.012, 0.012))
    box_bm(bm, (0.0, -Wd / 2 - 0.028, 0.38), (0.30, 0.012, 0.012))
    box_bm(bm, (0.14, -Wd / 2 - 0.045, 0.52), (0.014, 0.05, 0.1))
    a.add("door", bm, brass, bevel=0.002)
    bm = bmesh.new()
    for k in range(5):
        box_bm(bm, (0.0, -Wd / 2 - 0.0245, 0.60 - k * 0.032), (0.18, 0.004, 0.009))
    a.add("slits", bm, emission_mat("StoveGlow", PAL["amber"], 3.0 if lit else 0.0, gradient_z=(0.44, 0.62, "#B5651E", "#F2B24C")) if lit else soot)
    bm = bmesh.new()                                                              # ash drawer
    box_bm(bm, (0.0, -Wd / 2 - 0.01, 0.27), (0.3, 0.018, 0.07))
    box_bm(bm, (0.0, -Wd / 2 - 0.03, 0.27), (0.09, 0.03, 0.012))
    a.add("ash", bm, iron, bevel=0.002)
    # pot with lid on the left ring
    bm = bmesh.new()
    lathe([(0, 0.0), (0.072, 0.0), (0.082, 0.01), (0.092, 0.07), (0.088, 0.14), (0.095, 0.145), (0.095, 0.152), (0.083, 0.152), (0.084, 0.143)], 36, bm=bm, offset=(-0.14, 0, H + 0.058))
    lathe([(0.0, 0.152), (0.092, 0.152), (0.093, 0.158), (0.05, 0.172), (0.012, 0.18), (0.012, 0.19), (0.0, 0.19)], 36, bm=bm, offset=(-0.14, 0, H + 0.058))
    a.add("pot", bm, painted_metal("StovePot", paint="#7A8189", wear=1.0, rust=0.4, rough=0.35), bevel=0.0008)
    if lit:
        point("stove_light", (0.0, -Wd / 2 - 0.12, 0.5), glow_energy, hexc(PAL["amber"]), 0.06, parent=a.root)
    return a


def circle_ring(R, r, z, n=8):
    return [(R + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
