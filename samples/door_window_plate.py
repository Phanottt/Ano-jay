"""Farmhouse door + lit window wall (portrait plate): peeling plaster, weathered plank door with battens, strap hinges and nails,
latch ring, stone step, warm window behind real glass, half-open shutter, icicles, snow on every ledge, boot prints to the step.

  python door_window_plate.py <out.png> [w=1080] [h=1920] [samples=128]
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
from tp_lib import *  # noqa: E402,F401,F403
from tp_props import cyl_bm, circle_profile  # noqa: E402
import tp_snow as sn  # noqa: E402

OUT = sys.argv[1]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
H = int(sys.argv[3]) if len(sys.argv) > 3 else 1920
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 128
rng = random.Random(8)

new_scene()
setup_render(W, H, SPP, exposure=-0.4, max_bounces=6)
night_world(top="#0C1730", horizon="#243E70", strength=1.4, stars=True)
fog_box(center=(0, 20, 6), size=(80, 70, 20), density=0.010, color="#51668C", aniso=0.4, scale=0.12)

# ------------------------------------------------------------------ dimensions (metres, wall at y=0, camera looks +y)
DOOR = (-0.9, 0.1, 2.05)        # x0, x1, height
WIN = (0.7, 1.65, 1.0, 2.0)     # x0, x1, z0, z1
NPLANK = 6
PLANK_W = ((DOOR[1] - DOOR[0]) - 0.1) / NPLANK

# ------------------------------------------------------------------ materials
M_PLASTER = plaster("Plaster", peel=0.05, damp=0.8)
M_WOOD_V = weathered_wood("WoodV", axis="z", snow=0.0, wear=0.8)
M_WOOD_H = weathered_wood("WoodH", axis="x", snow=0.75, wear=0.8)
M_DOOR = weathered_wood("DoorWood", base="#66748A", dark="#46515F", axis="z", snow=0.0, wear=1.0, moss=0.5,
                        plank_w=PLANK_W, plank_x0=DOOR[0] + 0.05)
M_IRON = painted_metal("Iron", paint="#1B1F28", wear=1.0, rust=0.75, snow=0.5, rough=0.55)
M_GLASS = glass_mat("WinGlass", tint="#D7E2EE", rough=0.05, dirt=1.0)
M_ICE = glass_mat("Ice", tint="#BFD6EE", rough=0.12, ior=1.31, dirt=0.9)
def curtain_mat():
    """Room behind the glass: warm light through a folded curtain (vertical folds, weave, brighter at the middle)."""
    m = mat_new("RoomGlow")
    nt = NT(m)
    for nd in list(nt.n):
        if nd.type == "BSDF_PRINCIPLED":
            nt.n.remove(nd)
        elif nd.type == "OUTPUT_MATERIAL":
            out = nd
    o = nt.coords("Object")
    folds = nt.noise(1.0, 3.0, 0.5, vec=nt.mapping(nt.warp(o, 0.15, 3.0), (26.0, 26.0, 1.2)))
    weave = nt.noise(220.0, 2.0, 0.5, vec=o)
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sep.inputs["Vector"])
    vert = nt.rng(sep.outputs["Z"], 1.0, 2.0, 0.0, 1.0)
    lum = nt.math("MULTIPLY", nt.rng(folds, 0.25, 0.75, 0.45, 1.0), nt.rng(weave, 0.3, 0.7, 0.85, 1.0))
    col = nt.mix(vert, hexc("#B5651E"), hexc(PAL["amber"]))
    em = nt.node("ShaderNodeEmission")
    nt.link(col, em.inputs["Color"])
    nt.link(nt.math("MULTIPLY", lum, 2.2), em.inputs["Strength"])
    nt.link(em.outputs["Emission"], out.inputs["Surface"])
    return m


M_GLOW = curtain_mat()
M_BLACK = simple_mat("Black", "#05070B", 0.8)


def stone_mat():
    m = mat_new("StepStone")
    nt = NT(m)
    o = nt.coords("Object")
    v = nt.voronoi(6.0, "F1", "Color", vec=o)
    n1 = nt.noise(3.0, 8.0, 0.6, vec=o)
    col = nt.mix(nt.rng(n1, 0.3, 0.7, 0.0, 1.0), hexc("#4B5058"), hexc("#7C8088"))
    edge = nt.rng(nt.voronoi(9.0, "DISTANCE_TO_EDGE", "Distance", vec=o), 0.0, 0.03, 1.0, 0.0)
    col = nt.mix(edge, col, hexc("#15181D"))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.06), (1, 1, 1), hexc("#2A2D33")), 1.0)
    col, rough, _ = finish_snow(nt, col, nt.rng(n1, 0.3, 0.7, 0.7, 0.95), 0.55, 6.0, o)
    principled(nt, col, rough, 0.0, nt.bump(nt.noise(40.0, 6.0, 0.6, vec=o), 0.5, 0.01))
    return m


M_STONE = stone_mat()
M_SNOW = sn.snow_material("WallSnow")


# ------------------------------------------------------------------ helpers
def extrude_poly(bm, pts_xz, y0, y1):
    """Polygon in the XZ plane extruded along Y."""
    a = [bm.verts.new((x, y0, z)) for x, z in pts_xz]
    b = [bm.verts.new((x, y1, z)) for x, z in pts_xz]
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))


def rot_z_bm(bm, pivot, ang):
    c, s = math.cos(ang), math.sin(ang)
    for v in bm.verts:
        x, y = v.co.x - pivot[0], v.co.y - pivot[1]
        v.co.x, v.co.y = pivot[0] + x * c - y * s, pivot[1] + x * s + y * c


def nail_heads(bm, pts, r=0.0115):
    for (x, y, z) in pts:
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
        for v in res["verts"]:
            v.co = Vector((x + v.co.x, y + v.co.y * 0.6, z + v.co.z))


# ------------------------------------------------------------------ wall with openings (boxes around the holes)
bm = bmesh.new()
X0, X1, T, HT = -2.7, 2.7, 0.42, 3.05
for (xa, xb, za, zb) in ((X0, DOOR[0], 0, HT), (DOOR[1], WIN[0], 0, HT), (WIN[1], X1, 0, HT), (DOOR[0], DOOR[1], DOOR[2], HT),
                         (WIN[0], WIN[1], 0, WIN[2]), (WIN[0], WIN[1], WIN[3], HT)):
    box_bm(bm, ((xa + xb) / 2, T / 2, (za + zb) / 2), (xb - xa, T, zb - za))
wall = obj_from_bm("Wall", bm, M_PLASTER, smooth=False, bevel=0.006)

# ------------------------------------------------------------------ timber frames, lintels, sill
bm = bmesh.new()
for sx in (DOOR[0] + 0.045, DOOR[1] - 0.045):            # door jambs
    box_bm(bm, (sx, 0.06, DOOR[2] / 2), (0.1, 0.16, DOOR[2]))
box_bm(bm, ((DOOR[0] + DOOR[1]) / 2, 0.05, DOOR[2] + 0.07), (DOOR[1] - DOOR[0] + 0.34, 0.2, 0.15))     # door lintel
box_bm(bm, ((WIN[0] + WIN[1]) / 2, 0.05, WIN[3] + 0.07), (WIN[1] - WIN[0] + 0.3, 0.18, 0.14))          # window lintel
for sx in (WIN[0] + 0.04, WIN[1] - 0.04):
    box_bm(bm, (sx, 0.06, (WIN[2] + WIN[3]) / 2), (0.08, 0.16, WIN[3] - WIN[2]))
box_bm(bm, ((WIN[0] + WIN[1]) / 2, -0.01, WIN[2] - 0.04), (WIN[1] - WIN[0] + 0.28, 0.3, 0.08))        # sill
box_bm(bm, (-2.45, 0.0, HT / 2), (0.16, 0.16, HT))                                                       # corner post
box_bm(bm, (2.45, 0.0, HT / 2), (0.16, 0.16, HT))
frames = obj_from_bm("Frames", bm, M_WOOD_H, smooth=False, bevel=0.006)

# ------------------------------------------------------------------ door: planks, battens, straps, nails, latch
bm = bmesh.new()
dw = (DOOR[1] - DOOR[0]) - 0.1
nP = NPLANK
pw = PLANK_W
for i in range(nP):
    x = DOOR[0] + 0.05 + pw * (i + 0.5)
    top = DOOR[2] - 0.03 - rng.uniform(0.0, 0.025)
    box_bm(bm, (x, 0.085 + rng.uniform(-0.004, 0.004), top / 2 + 0.01), (pw - 0.007, 0.04, top))
planks = obj_from_bm("DoorPlanks", bm, M_DOOR, smooth=False, bevel=0.0035)
planks.rotation_euler = (0, 0, 0)
bm = bmesh.new()
for zc in (0.32, 1.0, 1.72):
    box_bm(bm, ((DOOR[0] + DOOR[1]) / 2, 0.048, zc), (dw - 0.02, 0.03, 0.13))
battens = obj_from_bm("DoorBattens", bm, M_DOOR, smooth=False, bevel=0.003)

bm = bmesh.new()
nails = []
for zc in (0.32, 1.72):                                  # tapered strap hinges from the hinge side
    x0 = DOOR[0] + 0.04
    extrude_poly(bm, [(x0, zc - 0.05), (x0 + 0.62, zc - 0.022), (x0 + 0.70, zc), (x0 + 0.62, zc + 0.022), (x0, zc + 0.05)], 0.018, 0.03)
    cyl_bm(bm, (x0 + 0.02, 0.024, zc), 0.032, 0.014, "y", 16)
    for k in range(6):
        nails.append((x0 + 0.1 + 0.095 * k, 0.03, zc))
extrude_poly(bm, [(DOOR[0] + 0.04, 1.0 - 0.05), (DOOR[0] + 0.7, 1.0 - 0.022), (DOOR[0] + 0.78, 1.0), (DOOR[0] + 0.7, 1.0 + 0.022),
                  (DOOR[0] + 0.04, 1.0 + 0.05)], 0.018, 0.03)
box_bm(bm, (DOOR[1] - 0.22, 0.037, 0.97), (0.11, 0.012, 0.19))                # latch plate
box_bm(bm, (DOOR[1] - 0.22, 0.037, 1.18), (0.05, 0.012, 0.05))
box_bm(bm, (DOOR[1] - 0.22, 0.037, 0.83), (0.035, 0.012, 0.075))
nails += [(DOOR[1] - 0.22 + dx, 0.045, 0.97 + dz) for dx in (-0.04, 0.04) for dz in (-0.07, 0.07)]
for zc in (0.32, 1.0, 1.72):                             # nails through every plank into the battens
    for i in range(NPLANK):
        nails.append((DOOR[0] + 0.05 + PLANK_W * (i + 0.5), 0.066, zc + (0.035 if i % 2 else -0.035)))
nail_heads(bm, nails)
iron = obj_from_bm("DoorIron", bm, M_IRON, smooth=True, bevel=0.0015)
bm = bmesh.new()
lathe(circle_profile(0.045, 0.0075, 0.0, 8), 28, close_loop=True, bm=bm)
ring = obj_from_bm("DoorRing", bm, M_IRON, smooth=True)
ring.rotation_euler = (math.radians(90), 0, 0)
ring.location = (DOOR[1] - 0.22, 0.05, 0.99)
bm = bmesh.new()
box_bm(bm, (DOOR[1] - 0.22, 0.043, 0.905), (0.012, 0.004, 0.03))
box_bm(bm, (DOOR[1] - 0.22, 0.043, 0.925), (0.026, 0.004, 0.026))
obj_from_bm("Keyhole", bm, M_BLACK, smooth=False)

# stone step with snow on it
bm = bmesh.new()
box_bm(bm, (-0.4, -0.3, 0.04), (1.3, 0.8, 0.16))
box_bm(bm, (-0.4, -0.78, -0.015), (1.55, 0.35, 0.12))
obj_from_bm("Step", bm, M_STONE, smooth=False, bevel=0.012)

# ------------------------------------------------------------------ window: muntins, glass, warm room behind, shutter
cx, cz = (WIN[0] + WIN[1]) / 2, (WIN[2] + WIN[3]) / 2
bm = bmesh.new()
box_bm(bm, (cx, 0.12, cz), (0.028, 0.04, WIN[3] - WIN[2]))
box_bm(bm, (cx, 0.12, cz), (WIN[1] - WIN[0], 0.04, 0.028))
obj_from_bm("Muntins", bm, M_WOOD_V, smooth=False, bevel=0.002)
bm = bmesh.new()
iw, ih = (WIN[1] - WIN[0] - 0.16) / 2 - 0.014, (WIN[3] - WIN[2]) / 2 - 0.014
for sx in (-1, 1):
    for sz in (-1, 1):
        box_bm(bm, (cx + sx * (iw / 2 + 0.014), 0.125, cz + sz * (ih / 2 + 0.014)), (iw, 0.006, ih))
obj_from_bm("WindowGlass", bm, M_GLASS, smooth=False)
bm = bmesh.new()
box_bm(bm, (cx, 0.36, cz), (WIN[1] - WIN[0] - 0.1, 0.01, WIN[3] - WIN[2] - 0.05))
obj_from_bm("RoomGlow", bm, M_GLOW, smooth=False)
point("window_light", (cx, 0.7, cz + 0.1), 900.0, hexc(PAL["amber"]), 0.12)
spill = point("window_spill", (cx, -0.32, cz - 0.05), 55.0, hexc(PAL["amber"]), 0.32)
spill.visible_glossy = False                       # lights the wall and snow, but is not seen in the glass

bm = bmesh.new()                                         # open shutter, hinged on the right jamb
sw = 0.46
for i in range(3):
    box_bm(bm, (WIN[1] + 0.08 + sw * (i + 0.5) / 3, 0.02, cz), ((sw / 3) - 0.006, 0.035, WIN[3] - WIN[2] + 0.04))
for zc in (cz - 0.34, cz + 0.34):
    box_bm(bm, (WIN[1] + 0.08 + sw / 2, 0.045, zc), (sw, 0.025, 0.09))
rot_z_bm(bm, (WIN[1] + 0.08, 0.02), math.radians(-72))
obj_from_bm("Shutter", bm, M_DOOR, smooth=False, bevel=0.003)

# ------------------------------------------------------------------ eave, icicles, roof snow
bm = bmesh.new()
box_bm(bm, (0, -0.06, HT + 0.06), (X1 * 2 + 0.2, 0.96, 0.14))
for i in range(15):                                      # rafter tails
    box_bm(bm, (-2.55 + i * 0.365, -0.5, HT - 0.03), (0.09, 0.2, 0.14))
obj_from_bm("Eave", bm, M_WOOD_H, smooth=False, bevel=0.004)
bm = bmesh.new()
for i in range(70):
    x = -2.55 + 5.1 * (i / 69.0) + rng.uniform(-0.03, 0.03)
    ln = rng.uniform(0.05, 0.42) * (1.0 + 1.0 * (math.sin(i * 0.7) > 0.5))
    cyl_bm(bm, (x, -0.52, HT - 0.02 - ln / 2), 0.016, ln, "z", 8, r2=0.0015)
ice = obj_from_bm("Icicles", bm, M_ICE, smooth=True)
roof = bmesh.new()
box_bm(roof, (0, 1.1, HT + 0.42), (5.8, 3.2, 0.5))
rp = obj_from_bm("RoofSnow", roof, M_SNOW, smooth=True, bevel=0.07)
rp.rotation_euler = (math.radians(24), 0, 0)
rp.location = (0, 0.15, 0.1)
sm = rp.modifiers.new("lumps", "DISPLACE")
tex = bpy.data.textures.new("lumps", "CLOUDS")
tex.noise_scale = 0.45
sm.texture = tex
sm.strength = 0.16
sub = rp.modifiers.new("sub", "SUBSURF")
sub.levels = 2
sub.render_levels = 2
rp.modifiers.move(len(rp.modifiers) - 1, 0)
bm = bmesh.new()                                         # snow overhanging the eave
for i in range(26):
    x = -2.6 + 5.2 * i / 25.0
    res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rng.uniform(0.14, 0.24))
    for v in res["verts"]:
        v.co = Vector((x + v.co.x * 1.4, -0.5 + v.co.y * 0.9 + rng.uniform(-0.04, 0.04), HT + 0.22 + v.co.z * 0.6))
obj_from_bm("EaveSnow", bm, M_SNOW, smooth=True)

# ------------------------------------------------------------------ snow ground: drifted against the wall, packed to the door, with prints
GXN, GYN = 1300, 1000
xs = np.linspace(-3.2, 3.2, GXN)
ys = np.linspace(-5.2, 0.5, GYN)
GX, GY = np.meshgrid(xs, ys)
drift = 0.62 * np.exp(-np.maximum(GY + 0.05, 0) / 0.001) * 0 + 0.55 * np.exp(-np.abs(GY) / 0.8) * (GY < 0.02)
drift *= 0.7 + 0.6 * (sn.fbm(GX * 0.9, GY * 0.9, 3, 4) + 0.5)
path = np.exp(-((GX + 0.45 + 0.25 * np.sin(GY * 0.9)) / 0.42) ** 2)
clear = np.exp(-(((GX + 0.4) / 0.95) ** 8 + ((GY + 0.25) / 0.7) ** 8))
GH = (0.05 * sn.fbm(GX * 0.6, GY * 0.6, 4, 2) + drift * (1 - 0.95 * np.maximum(path * (GY < -0.15), clear)) + 0.018 * sn.fbm(GX * 9, GY * 9, 3, 3)
      + 0.009 * np.sin(GY * 25 + 14 * sn.fbm(GX * 0.7, GY * 0.5, 3, 6)) * (1 - path) + 0.006 * sn.fbm(GX * 6, GY * 6, 3, 5)).astype(np.float32)
for k in range(9):                                       # boot prints from the door to the camera
    py = -0.75 - 0.52 * k
    px = -0.45 - 0.25 * math.sin(py * 0.9) + (0.105 if k % 2 else -0.105)
    sn.stamp_print(GH, GX.astype(np.float32), GY.astype(np.float32), px, py, math.radians(262 + rng.uniform(-6, 6)), 1 if k % 2 else -1)
V = np.stack([GX, GY, GH], -1).reshape(-1, 3).astype(np.float32)
idx = np.arange(GXN * GYN, dtype=np.int32).reshape(GYN, GXN)
quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4).astype(np.int32)
me = sn.mesh_from_arrays("Snow", V, quads)
me.materials.append(sn.snow_material("GroundSnow"))
bpy.context.scene.collection.objects.link(bpy.data.objects.new("Snow", me))
fl = bpy.data.meshes.new("FarSnow")
fl.from_pydata([(-60, -60, -0.02), (60, -60, -0.02), (60, 4, -0.02), (-60, 4, -0.02)], [], [(0, 1, 2, 3)])
fl.materials.append(simple_mat("FarSnowMat", PAL["snowField"], 0.7))
bpy.context.scene.collection.objects.link(bpy.data.objects.new("FarSnow", fl))

# ------------------------------------------------------------------ light + camera
sun("moon_key", (-0.62, -0.55, 0.50), 4.2, hexc("#B9CBEA"), 0.8)
sun("moon_rim", (0.55, 0.7, 0.45), 1.8, hexc("#8FA8D6"), 1.0)
area("sky_fill", (0, -5, 7), (0, 0, 1.2), 320.0, hexc("#5F7CB8"), 14.0)
camera((0.20, -3.5, 1.10), (-0.12, 0.0, 1.45), lens=29.0, dof=(3.6, 12.0))
render_to(OUT)
print("wrote", OUT)
