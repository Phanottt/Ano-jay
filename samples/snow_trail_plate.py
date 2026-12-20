"""Snow trail plate (portrait): real-geometry snowfield with boot prints, wind ripples and sparkle, detailed snow-laden pines,
far mountains, moon, volumetric fog, and the lantern prop half-buried in the foreground.

  python snow_trail_plate.py <out.png> [w=1080] [h=1920] [samples=128]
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
from tp_props import build_lantern  # noqa: E402
import tp_snow as sn  # noqa: E402

OUT = sys.argv[1]
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1080
H = int(sys.argv[3]) if len(sys.argv) > 3 else 1920
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 128

new_scene()
setup_render(W, H, SPP, exposure=-0.35, max_bounces=5)
night_world(top="#0C1730", horizon="#243E70", strength=1.5, stars=True)
fog_box(center=(0, 120, 24), size=(500, 300, 60), density=0.0062, color="#51668C", aniso=0.45)

# --- ground
prints = sn.make_prints(-1.3, 30.0)
snow, (GX, GY, GH) = sn.snow_field(prints=prints)
snow.data.materials.append(sn.snow_material())


def ground_z(x, y):
    i = int(np.argmin(np.abs(GY[:, 0] - y)))
    j = int(np.clip(np.searchsorted(GX[i], x), 0, GX.shape[1] - 1))
    return float(GH[i, j])


# flat snow beyond the mesh up to the mountains
fp = bpy.data.meshes.new("FarPlain")
fp.from_pydata([(-900, 120, -0.05), (900, 120, -0.05), (900, 700, -0.05), (-900, 700, -0.05)], [], [(0, 1, 2, 3)])
fp.materials.append(simple_mat("FarSnow", PAL["snowField"], 0.7))
bpy.context.scene.collection.objects.link(bpy.data.objects.new("FarPlain", fp))
sn.mountains()

# --- pines (4 variants, instanced)
mats = sn.pine_materials()
variants = [sn.make_pine_objects(seed, 10.0, 0.8, mats) for seed in (11, 12, 13, 14)]
rng = random.Random(21)
count = 0
for k in range(150):
    y = 34.0 + (rng.random() ** 1.4) * 92.0
    xe = 4.5 + 1.1 * y
    x = rng.uniform(-0.95, 0.95) * xe
    if y < 52.0 and abs(x - float(sn.trail_x(30.0))) < 2.6:
        continue                                    # the trail runs on into the trees
    if y < 40.0 and abs(x) < 3.0:
        continue
    s = rng.uniform(0.85, 1.45)
    root = empty("tree%d" % k, (x, y, ground_z(x, y) - 0.1))
    root.rotation_euler = (0, 0, rng.uniform(0, 6.28))
    root.scale = (s, s, s * rng.uniform(0.9, 1.15))
    me_t, me_n, me_c = variants[k % 4]
    for label, me in (("t", me_t), ("n", me_n), ("c", me_c)):
        ob = bpy.data.objects.new("tree%d%s" % (k, label), me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root
    count += 1
print("pines placed:", count)

# --- lantern in the foreground (the prop from lantern_loop), half sunk in the snow
L = build_lantern(snow=0.85, flame_energy=120.0, name="lanternFG")
lx, ly = -1.05, 1.15
L["root"].location = (lx, ly, ground_z(lx, ly) - 0.035)
L["root"].rotation_euler = (math.radians(4), math.radians(-6), math.radians(28))
L["pivot"].rotation_euler = (0, 0, 0)
L["flame"].scale = (1.0, 1.0, 1.08)

# --- moon (disc + light), rim-lighting prints and pines from behind
mdir = Vector((-0.34, 0.88, 0.33)).normalized()
sun("moon", mdir, 3.0, hexc("#C8D6EE"), 0.7)                      # rim light from behind the trees
sun("moon_key", (-0.85, 0.18, 0.40), 4.4, hexc("#B9CBEA"), 1.0)   # side key: models the prints and ripples
disc = bpy.data.meshes.new("MoonDisc")
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=9.0)
bm.to_mesh(disc)
bm.free()
disc.materials.append(emission_mat("Moon", "#DCE7F7", 1.6))
mo = bpy.data.objects.new("MoonDisc", disc)
mo.location = mdir * 850.0
bpy.context.scene.collection.objects.link(mo)
area("sky_fill", (0, -6, 12), (0, 20, 0), 520.0, hexc("#5F7CB8"), 30.0)

camera((0.05, -1.5, 0.50), (0.35, 14.0, -1.7), lens=34.0, dof=(2.6, 14.0))
render_to(OUT)
print("wrote", OUT)
