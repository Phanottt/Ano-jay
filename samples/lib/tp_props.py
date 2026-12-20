"""tp_props: detailed reusable props (lantern, pine, boot prints, door/window pieces) built on tp_lib."""
import math
import random

import bpy
import bmesh
from mathutils import Vector

from tp_lib import (PAL, hexc, painted_metal, weathered_wood, plaster, glass_mat, emission_mat, simple_mat,
                    obj_from_bm, lathe, box_bm, tube_curve, empty, point)


def cyl_bm(bm, c, r, h, axis="z", segs=24, r2=None):
    """Closed cylinder / frustum. axis in x|y|z. Returns created verts."""
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    for v in res["verts"]:
        x, y, z = v.co.x, v.co.y, v.co.z
        if axis == "x":
            x, y, z = z, y, -x
        elif axis == "y":
            x, y, z = x, z, -y
        v.co = Vector((c[0] + x, c[1] + y, c[2] + z))
    return res["verts"]


def circle_profile(R, r, z, n=10):
    return [(R + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def _lerp_profile(pts, z):
    """radius of an (r, z)-polyline at height z (pts sorted by z)."""
    if z <= pts[0][1]:
        return pts[0][0]
    for (r0, z0), (r1, z1) in zip(pts[:-1], pts[1:]):
        if z0 <= z <= z1:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return pts[-1][0]


GLASS_OUT = [(0.047, 0.088), (0.0495, 0.100), (0.0555, 0.118), (0.0585, 0.138), (0.0555, 0.158), (0.0475, 0.176),
             (0.0385, 0.192), (0.0365, 0.204)]
HANG_Z = 0.315          # pivot height above the lantern base


def build_lantern(snow=0.0, flame_energy=26.0, flame_color=PAL["amber"], seed=3, name="lantern"):
    """Hurricane lantern ~31 cm tall. Origin at the base. Returns dict with root, pivot (swing about the hang ring),
    flame, light. Rotate `pivot` to swing; scale `flame`/`light` to flicker."""
    rng = random.Random(seed)
    bpy.context.view_layer.update()
    root = empty(name + "_root")
    pivot = empty(name + "_pivot", (0, 0, HANG_Z), parent=root)
    bpy.context.view_layer.update()

    paint = painted_metal(name + "_paint", paint="#1A263C", wear=0.75, rust=0.5, snow=snow)
    steel = painted_metal(name + "_steel", paint="#2A303B", wear=0.95, rust=0.6, snow=snow, rough=0.45)
    glass = glass_mat(name + "_glass", tint="#E8EEF3", rough=0.03, dirt=0.4, soot=0.4)
    slot_m = simple_mat(name + "_slot", "#05070B", 0.8)
    wick_m = simple_mat(name + "_wick", "#CDBFA0", 0.95)
    burnt_m = simple_mat(name + "_burnt", "#0A0806", 0.95)
    flame_m = emission_mat(name + "_flame", PAL["amber"], 1.5, edge=0.3, core="#FFC964",
                           gradient_z=(0.0, 0.05, "#E88A2A", "#F2A93C"))
    parts = {}

    def add(label, bm, mat, bevel=None, smooth=True):
        ob = obj_from_bm(name + "_" + label, bm, mat, smooth=smooth, bevel=bevel, parent=pivot)
        parts[label] = ob
        return ob

    # --- font (oil reservoir) with rolled bead and base ring
    bm = bmesh.new()
    lathe([(0.0, 0.0), (0.060, 0.0), (0.064, 0.003), (0.064, 0.013), (0.057, 0.019), (0.070, 0.028), (0.077, 0.042),
           (0.075, 0.058), (0.066, 0.069), (0.056, 0.074), (0.0, 0.074)], 56, bm=bm)
    add("font", bm, paint, bevel=0.0012)
    bm = bmesh.new()
    lathe(circle_profile(0.0655, 0.0048, 0.020, 10), 56, close_loop=True, bm=bm)
    lathe(circle_profile(0.0715, 0.0042, 0.0095, 10), 56, close_loop=True, bm=bm)
    add("beads", bm, steel)
    # galley seat that holds the globe
    bm = bmesh.new()
    lathe([(0.040, 0.074), (0.056, 0.074), (0.058, 0.084), (0.0535, 0.095), (0.0495, 0.095), (0.0485, 0.087), (0.040, 0.082)],
          56, close_loop=True, bm=bm)
    add("seat", bm, steel, bevel=0.0008)
    # filler cap + side knob
    bm = bmesh.new()
    cyl_bm(bm, (0.0, 0.074, 0.060), 0.0145, 0.020, "y", 24)
    cyl_bm(bm, (0.0, 0.0875, 0.060), 0.0105, 0.008, "y", 24)
    add("filler", bm, steel, bevel=0.0007)
    bm = bmesh.new()
    cyl_bm(bm, (0.0805, 0.0, 0.050), 0.0155, 0.007, "x", 28)
    cyl_bm(bm, (0.0865, 0.0, 0.050), 0.0035, 0.008, "x", 12)
    for i in range(18):                       # serrated rim
        a = 2 * math.pi * i / 18
        box_bm(bm, (0.0805, 0.0155 * math.cos(a), 0.050 + 0.0155 * math.sin(a)), (0.007, 0.0035, 0.0035), 0.0)
    add("knob", bm, steel)
    # burner: tube, cone, wick (burnt tip)
    bm = bmesh.new()
    cyl_bm(bm, (0, 0, 0.0845), 0.0155, 0.020, "z", 28)
    cyl_bm(bm, (0, 0, 0.0975), 0.0225, 0.004, "z", 28)
    add("burner", bm, steel, bevel=0.0006)
    bm = bmesh.new()
    box_bm(bm, (0, 0, 0.1025), (0.0225, 0.0048, 0.010))
    add("wick", bm, wick_m)
    bm = bmesh.new()
    box_bm(bm, (0, 0, 0.1085), (0.0225, 0.0052, 0.0026))
    add("wick_burnt", bm, burnt_m)

    # --- glass globe (thin shell) + soot gradient material
    bm = bmesh.new()
    inner = [(r - 0.0022, z) for r, z in GLASS_OUT]
    lathe(GLASS_OUT + inner[::-1], 72, close_loop=True, bm=bm)
    add("glass", bm, glass)

    # --- top cap with vents, rivets and slots
    bm = bmesh.new()
    lathe([(0.034, 0.198), (0.046, 0.198), (0.050, 0.204), (0.049, 0.212), (0.040, 0.216), (0.033, 0.222), (0.031, 0.232),
           (0.036, 0.236), (0.036, 0.244), (0.028, 0.250), (0.014, 0.254), (0.0, 0.2545)], 48, bm=bm)
    add("cap", bm, paint, bevel=0.0010)
    bm = bmesh.new()
    cyl_bm(bm, (0, 0, 0.258), 0.0105, 0.010, "z", 20)
    lathe(circle_profile(0.0105, 0.003, 0.264, 8), 20, close_loop=True, bm=bm)
    add("cap_knob", bm, steel)
    bm = bmesh.new()
    for i in range(16):                       # rivets on the collar
        a = 2 * math.pi * i / 16
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0021)
        for v in res["verts"]:
            v.co += Vector((0.0502 * math.cos(a), 0.0502 * math.sin(a), 0.207))
    add("rivets", bm, steel)
    bm = bmesh.new()
    for i in range(10):                       # vent slots
        a = 2 * math.pi * i / 10 + 0.15
        box_bm(bm, (0.0364 * math.cos(a), 0.0364 * math.sin(a), 0.240), (0.0032, 0.0085, 0.0095), a + math.pi / 2)
    add("slots", bm, slot_m)

    # --- cage wires, bale and hang ring
    zs = [0.088 + 0.118 * i / 15 for i in range(16)]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        pts = []
        for z in zs:
            r = _lerp_profile(GLASS_OUT, z) + 0.0075
            pts.append((r * math.cos(a), r * math.sin(a), z))
        pts.insert(0, (pts[0][0], pts[0][1], 0.078))
        pts.append((pts[-1][0] * 0.98, pts[-1][1] * 0.98, 0.208))
        parts["cage%d" % k] = tube_curve(name + "_cage%d" % k, pts, 0.0023, steel, parent=pivot)
    arch = []
    for i in range(25):
        th = math.pi * i / 24
        arch.append((0.0535 * math.cos(th), 0.0, 0.206 + 0.092 * math.sin(th)))
    parts["bale"] = tube_curve(name + "_bale", arch, 0.0028, steel, parent=pivot)
    for sx in (-1, 1):                        # swivel pins
        bm = bmesh.new()
        cyl_bm(bm, (sx * 0.0545, 0.0, 0.206), 0.0048, 0.008, "x", 12)
        add("pin%d" % sx, bm, steel)
    bm = bmesh.new()
    lathe(circle_profile(0.0125, 0.0028, 0.0, 8), 28, close_loop=True, bm=bm)
    ring = add("ring", bm, steel)
    ring.rotation_euler = (0.0, math.pi / 2, 0.0)
    ring.location = (0.0, 0.0, 0.2985)

    # --- flame and its light, inside the globe
    fprof = [(0.0, 0.0), (0.0038, 0.0014), (0.0082, 0.0085), (0.0108, 0.017), (0.0098, 0.027), (0.0062, 0.037), (0.0024, 0.0455), (0.0, 0.052)]
    bm = bmesh.new()
    lathe(fprof, 24, bm=bm)
    flame = add("flame", bm, flame_m, smooth=True)
    flame.location = (0, 0, 0.1105)
    light = point(name + "_light", (0, 0, 0.128), flame_energy, hexc(flame_color), 0.012, parent=pivot)
    return dict(root=root, pivot=pivot, flame=flame, light=light, parts=parts, light_energy=flame_energy)


def flicker(t, period=1.0, phase=0.0):
    """Looping flame flicker: sum of integer harmonics, so t and t+period are identical. Returns (height, lean_x, lean_y, power)."""
    a = 2 * math.pi * (t / period)
    h = 1.0 + 0.10 * math.sin(3 * a + phase) + 0.06 * math.sin(5 * a + 1.7 + phase) + 0.035 * math.sin(8 * a + 0.4)
    lx = 0.10 * math.sin(2 * a + 0.7 + phase) + 0.06 * math.sin(7 * a + 2.1)
    ly = 0.07 * math.sin(4 * a + 1.2) + 0.04 * math.sin(6 * a)
    p = 1.0 + 0.16 * math.sin(3 * a + phase + 0.2) + 0.10 * math.sin(5 * a + 1.9 + phase) + 0.07 * math.sin(8 * a + 0.9)
    return h, lx, ly, p
