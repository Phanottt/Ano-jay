"""Barnyard at night (portrait plate), composed ONLY from library props + snow terrain:
barn facade with the door ajar and a lantern on its bracket, well, fence and gate, storage group, hay bales, chopping block
with axe and firewood, boulders and stump, a trail of boot prints up to the barn door, pines behind.

  python yard_plate.py <out.png> [w=1080] [h=1920] [samples=128]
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
import tp_snow as sn  # noqa: E402

OUT = sys.argv[1]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
H = int(sys.argv[3]) if len(sys.argv) > 3 else 1920
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 128
BARN_Y = 10.5

new_scene()
setup_render(W, H, SPP, exposure=-0.3, max_bounces=6)
night_world(top="#0C1730", horizon="#243E70", strength=1.5, stars=True)
fog_box(center=(0, 70, 24), size=(300, 170, 60), density=0.0080, color="#51668C", aniso=0.45)


# --- terrain: the trail walks up to the barn door
def trail(y):
    y = np.asarray(y, dtype=np.float64)
    return 0.85 * np.sin(0.34 * y) * np.clip(1.0 - y / 9.4, 0.0, None)


sn.trail_x = trail
prints = sn.make_prints(-1.3, 8.4, step=0.72)
snow, (GX, GY, GH) = sn.snow_field(prints=prints, y_max=90.0)
snow.data.materials.append(sn.snow_material())


def gz(x, y):
    i = int(np.argmin(np.abs(GY[:, 0] - y)))
    j = int(np.clip(np.searchsorted(GX[i], x), 0, GX.shape[1] - 1))
    return float(GH[i, j])


fp = bpy.data.meshes.new("FarPlain")
fp.from_pydata([(-900, 85, -0.05), (900, 85, -0.05), (900, 700, -0.05), (-900, 700, -0.05)], [], [(0, 1, 2, 3)])
fp.materials.append(simple_mat("FarSnow", PAL["snowField"], 0.7))
bpy.context.scene.collection.objects.link(bpy.data.objects.new("FarPlain", fp))
sn.mountains(y0=300.0, y1=560.0)

# --- the set, all from the library
SN = 0.85
barn = P.barn_wall(snow=SN, ajar_deg=16.0).place((0, BARN_Y, gz(0, BARN_Y) - 0.05))
P.well(snow=SN).place((-2.7, 4.6, gz(-2.7, 4.6) - 0.04), 0.35, 0.9)
P.fence_gate(snow=SN).place((3.0, 3.6, gz(3.0, 3.6) - 0.03), 0.95)
P.barrel_group(snow=SN * 0.7).place((2.5, 8.0, gz(2.5, 8.0) - 0.03), -0.35, 1.0)
P.hay_bales().place((-3.1, 7.8, gz(-3.1, 7.8) - 0.02), 0.5, 1.05)
P.chop_axe(snow=SN).place((-1.35, 6.5, gz(-1.35, 6.5) - 0.03), 0.4)
P.rocks_stump(seed=8, snow=SN).place((4.6, 6.8, gz(4.6, 6.8) - 0.05), 0.2, 1.1)
P.rocks_stump(seed=21, snow=SN).place((-3.4, 1.6, gz(-3.4, 1.6) - 0.05), 2.4, 0.9)

# lantern hanging from the barn's bracket (the lamp that means "someone is here")
L = build_lantern(snow=0.0, flame_energy=1600.0, name="barnLantern")
L["root"].location = (2.0, BARN_Y - 0.55, 2.75 - HANG_Z)
L["root"].rotation_euler = (0, 0, math.radians(18))
L["pivot"].rotation_euler = (math.radians(1.5), math.radians(-2.0), 0)

# --- pines behind and around (4 shapes, instanced)
mats = sn.pine_materials()
variants = [sn.make_pine_objects(seed, 10.0, 0.8, mats) for seed in (31, 32, 33, 34)]
rng = random.Random(5)
for k in range(130):
    y = BARN_Y + 8.0 + (rng.random() ** 1.3) * 70.0
    x = rng.uniform(-1.0, 1.0) * (6 + 0.8 * y)
    if abs(x) < 6.0 and y < BARN_Y + 12:
        continue
    s = rng.uniform(0.9, 1.5)
    root = empty("tree%d" % k, (x, y, gz(x, min(y, 89.0)) - 0.1))
    root.rotation_euler = (0, 0, rng.uniform(0, 6.28))
    root.scale = (s, s, s * rng.uniform(0.9, 1.15))
    for label, me in zip(("t", "n", "c"), variants[k % 4]):
        ob = bpy.data.objects.new("tree%d%s" % (k, label), me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root

# --- light: one moon key from the front-left, rim from behind, a visible moon disc
sun("moon_key", (-0.70, -0.50, 0.46), 4.2, hexc("#B9CBEA"), 1.0)
sun("moon_rim", (0.40, 0.80, 0.35), 1.8, hexc("#8FA8D6"), 1.0)
mdir = Vector((-0.40, 0.84, 0.36)).normalized()
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=9.0)
me = bpy.data.meshes.new("MoonDisc")
bm.to_mesh(me)
bm.free()
me.materials.append(emission_mat("Moon", "#DCE7F7", 1.6))
mo = bpy.data.objects.new("MoonDisc", me)
mo.location = mdir * 850.0
bpy.context.scene.collection.objects.link(mo)
area("sky_fill", (0, -6, 12), (0, 20, 0), 520.0, hexc("#5F7CB8"), 30.0)

camera((0.30, -1.8, 1.10), (0.0, 9.0, 0.7), lens=33.0, dof=None, shift_y=-0.22)
render_to(OUT)
print("wrote", OUT)
