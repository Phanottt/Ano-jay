"""Farmhouse kitchen at night (portrait plate): plank floor, plaster walls, heavy beams, a moonlit window, a door ajar to the cold
yard, cast-iron stove with glowing slits, the library table + stool with candle / key / newspaper / matches on it, a hanging
lantern, a key hook, a shelf of enamelware, and the storage group in the corner. One warm family (stove, candle, lantern),
one cold family (moon through the window and the open door).

  python kitchen_plate.py <out.png> [w=1080] [h=1920] [samples=160]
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
from tp_props import build_lantern, HANG_Z  # noqa: E402
import tp_props2 as P  # noqa: E402
from tp_mats import enamel_mat, rope_mat  # noqa: E402

OUT = sys.argv[1]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
H = int(sys.argv[3]) if len(sys.argv) > 3 else 1920
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 160
rng = random.Random(12)

new_scene()
setup_render(W, H, SPP, exposure=0.8, max_bounces=9, threshold=0.008)
night_world(top="#0C1730", horizon="#243E70", strength=0.8, stars=True)

RX0, RX1, RY0, RY1, RH = -2.4, 2.4, -0.4, 4.6, 2.35       # room extents and ceiling height
WIN = (0.55, 1.75, 1.05, 2.0)                              # window in the back wall: x0, x1, z0, z1
DOOR = (2.3, 3.3, 2.0)                                     # door in the right wall: y0, y1, height (right wall faces -x)

# ---------------------------------------------------------------- materials
WALL = plaster("KitchenPlaster", base="#8F8878", dark="#645E52", under="#4A443E", peel=0.05, damp=0.55)
FLOOR = weathered_wood("FloorBoards", base="#6A6258", dark="#4A443E", axis="y", wear=1.0, plank_w=0.185, plank_x0=RX0, scale=0.8)
BEAM = weathered_wood("Beams", base="#5C5448", dark="#3A352D", axis="x", wear=1.0, obj_tint=0.08)
TIMBER = weathered_wood("Timber", base="#6A6258", dark="#4A443E", axis="z", wear=1.0, obj_tint=0.12)
IRON = painted_metal("KitchenIron", paint="#1F232B", wear=1.0, rust=0.6, rough=0.5)
GLASS = glass_mat("KWinGlass", tint="#D7E2EE", rough=0.05, dirt=1.0)
NIGHT = emission_mat("NightOutside", PAL["glassNight"], 0.9, gradient_z=(0.0, 3.0, "#1A2538", "#2B3F62"))
DARK = simple_mat("Void", "#03050A", 1.0)

# ---------------------------------------------------------------- shell: floor, ceiling, walls with openings
bm = bmesh.new()
n = int((RX1 - RX0) / 0.185)
for i in range(n):
    x = RX0 + 0.185 * (i + 0.5)
    box_bm(bm, (x, (RY0 + RY1) / 2, -0.015 + rng.uniform(-0.002, 0.002)), (0.178, RY1 - RY0, 0.03), 0.0)
obj_from_bm("Floor", bm, FLOOR, smooth=False, bevel=0.003)
bm = bmesh.new()
box_bm(bm, (0, (RY0 + RY1) / 2, -0.06), (RX1 - RX0 + 0.8, RY1 - RY0 + 0.8, 0.06))
obj_from_bm("Subfloor", bm, DARK, smooth=False)
T = 0.3
bm = bmesh.new()
# back wall (y = RY1) with the window opening
for (xa, xb, za, zb) in ((RX0 - T, WIN[0], 0, RH), (WIN[1], RX1 + T, 0, RH), (WIN[0], WIN[1], 0, WIN[2]), (WIN[0], WIN[1], WIN[3], RH)):
    box_bm(bm, ((xa + xb) / 2, RY1 + T / 2, (za + zb) / 2), (xb - xa, T, zb - za))
# left wall
box_bm(bm, (RX0 - T / 2, (RY0 + RY1) / 2, RH / 2), (T, RY1 - RY0 + 2 * T, RH))
# right wall (x = RX1) with the door opening
for (ya, yb, za, zb) in ((RY0 - T, DOOR[0], 0, RH), (DOOR[1], RY1 + T, 0, RH), (DOOR[0], DOOR[1], DOOR[2], RH)):
    box_bm(bm, (RX1 + T / 2, (ya + yb) / 2, (za + zb) / 2), (T, yb - ya, zb - za))
box_bm(bm, (0, RY0 - T / 2, RH / 2), (RX1 - RX0 + 2 * T, T, RH))                  # front wall (behind the camera)
obj_from_bm("Walls", bm, WALL, smooth=False, bevel=0.004)
bm = bmesh.new()
box_bm(bm, (0, (RY0 + RY1) / 2, RH + 0.1), (RX1 - RX0 + 0.8, RY1 - RY0 + 0.8, 0.2))
obj_from_bm("Ceiling", bm, BEAM, smooth=False)
bm = bmesh.new()
for y in (0.6, 1.9, 3.2, 4.4):                                                  # heavy beams across the room
    box_bm(bm, (0, y, RH - 0.14), (RX1 - RX0, 0.24, 0.28))
for y in np.linspace(RY0 + 0.1, RY1 - 0.1, 11):                                  # ceiling boards between them
    box_bm(bm, (0, y, RH - 0.02), (RX1 - RX0, 0.17, 0.04))
obj_from_bm("Beams", bm, BEAM, smooth=False, bevel=0.012)

# window: frame, muntins, glass, the cold night outside, moonlight coming in
cx, cz = (WIN[0] + WIN[1]) / 2, (WIN[2] + WIN[3]) / 2
bm = bmesh.new()
box_bm(bm, (WIN[0] + 0.04, RY1 - 0.04, cz), (0.08, 0.16, WIN[3] - WIN[2]))
box_bm(bm, (WIN[1] - 0.04, RY1 - 0.04, cz), (0.08, 0.16, WIN[3] - WIN[2]))
box_bm(bm, (cx, RY1 - 0.04, WIN[2] - 0.04), (WIN[1] - WIN[0] + 0.3, 0.3, 0.08))        # sill
box_bm(bm, (cx, RY1 - 0.04, WIN[3] + 0.04), (WIN[1] - WIN[0], 0.16, 0.08))
box_bm(bm, (cx, RY1 - 0.04, cz), (0.028, 0.04, WIN[3] - WIN[2]))
box_bm(bm, (cx, RY1 - 0.04, cz), (WIN[1] - WIN[0], 0.04, 0.028))
obj_from_bm("WindowFrame", bm, TIMBER, smooth=False, bevel=0.003)
bm = bmesh.new()
iw, ih = (WIN[1] - WIN[0] - 0.16) / 2 - 0.014, (WIN[3] - WIN[2]) / 2 - 0.014
for sx in (-1, 1):
    for sz in (-1, 1):
        box_bm(bm, (cx + sx * (iw / 2 + 0.014), RY1 - 0.03, cz + sz * (ih / 2 + 0.014)), (iw, 0.006, ih))
obj_from_bm("WindowGlass", bm, GLASS, smooth=False)
bm = bmesh.new()
box_bm(bm, (cx, RY1 + 0.6, cz), (3.5, 0.02, 3.0))
obj_from_bm("NightOutside", bm, NIGHT, smooth=False)
sun("moon_window", (0.35, 1.0, 0.42), 9.0, hexc("#B9CBEA"), 0.6)
wsky = area("window_sky", (cx, RY1 + 0.35, cz), (cx, RY1 - 2.0, cz - 0.6), 260.0, hexc("#7F95C0"), 1.1)
wsky.visible_camera = False                          # lights the room, never seen through the glass                    # through the glass onto the floor

# door ajar to the cold yard (right wall)
bm = bmesh.new()
for k in range(5):
    yy = DOOR[0] + 0.01 + (DOOR[1] - DOOR[0] - 0.02) * (k + 0.5) / 5
    box_bm(bm, (RX1 - 0.02, yy, (DOOR[2] - 0.03) / 2), (0.034, (DOOR[1] - DOOR[0]) / 5 - 0.008, DOOR[2] - 0.03))
for z in (0.35, 1.0, 1.65):
    box_bm(bm, (RX1 - 0.045, (DOOR[0] + DOOR[1]) / 2, z), (0.03, DOOR[1] - DOOR[0] - 0.03, 0.14))
door = obj_from_bm("Door", bm, TIMBER, smooth=False, bevel=0.003)
ang = math.radians(-38)                                                                # swing inward about the hinge at (RX1, DOOR[1])
for v in door.data.vertices:
    dx, dy = v.co.x - RX1, v.co.y - DOOR[1]
    v.co.x = RX1 + dx * math.cos(ang) - dy * math.sin(ang)
    v.co.y = DOOR[1] + dx * math.sin(ang) + dy * math.cos(ang)
bm = bmesh.new()
box_bm(bm, (RX1 + 0.9, (DOOR[0] + DOOR[1]) / 2, 1.0), (0.02, 1.6, 2.4))
obj_from_bm("YardOutside", bm, emission_mat("YardNight", "#2B3F62", 0.7, gradient_z=(0.0, 2.4, "#C3CFDF", "#2B3F62")), smooth=False)
area("door_cold", (RX1 + 1.2, (DOOR[0] + DOOR[1]) / 2, 1.2), (RX1 - 1.0, (DOOR[0] + DOOR[1]) / 2 - 0.2, 0.3), 260.0, hexc("#8FA8D6"), 1.2)

# ---------------------------------------------------------------- props from the library
tab = P.table_stool(seed=1).place((0.15, 2.3, 0.0), math.radians(8))
desk = P.candle_desk(seed=7, flame_energy=70.0, with_board=False).place((0.45, 2.2, 0.76), math.radians(-12), 1.0)
st = P.stove(glow_energy=140.0).place((RX0 + 0.34, 3.35, 0.0), math.pi / 2)
P.barrel_group(seed=2).place((1.65, 4.05, 0.0), math.radians(200), 0.8)

# hanging lantern (the warm key), on a chain from the middle beam
lan = build_lantern(snow=0.0, flame_energy=260.0, name="kitchenLantern")
lan["root"].location = (-0.55, 1.9, 1.55 - HANG_Z)
lan["pivot"].rotation_euler = (math.radians(2.0), math.radians(3.0), 0)
tube_curve("chain", [(-0.55, 1.9, 1.55), (-0.55, 1.9, 1.75), (-0.55, 1.9, 1.95), (-0.55, 1.9, 2.07)], 0.007, IRON)

# key hook board, shelf with enamelware (small hand-made props, same materials)
bm = bmesh.new()
box_bm(bm, (-1.0, RY1 - 0.04, 1.6), (0.5, 0.05, 0.12))
for k in range(5):
    box_bm(bm, (-1.2 + 0.1 * k, RY1 - 0.085, 1.58), (0.014, 0.05, 0.014))
obj_from_bm("KeyBoard", bm, TIMBER, smooth=False, bevel=0.003)
bm = bmesh.new()
for (kx, kl) in ((-1.1, 0.12), (-0.9, 0.1)):
    P.frustum_bm(bm, (kx, RY1 - 0.1, 1.55), (kx, RY1 - 0.1, 1.55 - kl), 0.004, 0.0035, 8)
obj_from_bm("HangingKeys", bm, IRON, smooth=True)
bm = bmesh.new()
box_bm(bm, (-1.55, RY1 - 0.1, 1.4), (0.9, 0.2, 0.035))
for sx in (-1.95, -1.15):
    box_bm(bm, (sx, RY1 - 0.1, 1.28), (0.03, 0.16, 0.2))
obj_from_bm("Shelf", bm, TIMBER, smooth=False, bevel=0.004)
ename = enamel_mat("ShelfEnamel", "#B8C3CF", wear=1.0)
bm = bmesh.new()
for k, (px, r, h) in enumerate(((-1.88, 0.055, 0.13), (-1.7, 0.045, 0.1), (-1.5, 0.06, 0.09), (-1.3, 0.05, 0.14))):
    lathe([(0, 0), (r * 0.85, 0), (r, 0.01), (r * 1.05, h * 0.6), (r * 0.92, h), (r * 0.8, h), (r * 0.9, h * 0.6), (0, 0.012)], 28, bm=bm, offset=(px, RY1 - 0.1, 1.4175))
obj_from_bm("ShelfPots", bm, ename, smooth=True, bevel=0.0008)

# ---------------------------------------------------------------- camera
camera((-0.55, 0.15, 1.28), (0.35, 4.4, 0.62), lens=24.0, dof=None)
render_to(OUT)
print("wrote", OUT)
