"""Hurricane lantern: swinging + flickering loop, rendered with transparent background (RGBA PNG sequence).

  python lantern_loop.py <raw_dir> [frames=36] [w=768] [h=960] [samples=96] [only_frame ...]

The loop is exact by construction: the swing and the flame flicker use integer harmonics of the loop length.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402
from tp_lib import *  # noqa: E402,F401,F403
from tp_props import build_lantern, flicker  # noqa: E402

out_dir = sys.argv[1]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 36
W = int(sys.argv[3]) if len(sys.argv) > 3 else 768
H = int(sys.argv[4]) if len(sys.argv) > 4 else 960
SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 96
ONLY = [int(a) for a in sys.argv[6:]]
os.makedirs(out_dir, exist_ok=True)

new_scene()
setup_render(W, H, SPP, transparent=True, exposure=0.2)
night_world(stars=False, strength=0.35, top="#101B30", horizon="#22345A")
L = build_lantern(snow=0.0, flame_energy=26.0)
camera((0.0, -0.98, 0.17), (0.0, 0.0, 0.165), lens=85.0, dof=(0.98, 9.0))
sun("moon_rim", (-0.6, 0.9, 0.5), 2.6, hexc(PAL["moon"]), 1.0)
area("fill", (0.9, -1.1, 0.5), (0, 0, 0.16), 28.0, hexc("#9DB4D8"), 1.4)
point("ground_bounce", (0.0, -0.25, -0.22), 4.0, hexc(PAL["amber"]), 0.1)

pivot, flame, light = L["pivot"], L["flame"], L["light"]
for f in (ONLY or range(N)):
    t = f / N
    a = 2 * math.pi * t
    swing = math.radians(5.5) * math.sin(a)
    pivot.rotation_euler = (math.radians(1.6) * math.sin(a + 1.2), swing, math.radians(1.0) * math.sin(a + 0.4))
    h, lx, ly, p = flicker(f, N)
    flame.scale = (1.0 / math.sqrt(h), 1.0 / math.sqrt(h), h)
    flame.rotation_euler = (ly, lx, 0.0)
    light.data.energy = L["light_energy"] * p
    bpy.context.view_layer.update()
    render_to(os.path.join(out_dir, "f%03d.png" % f))
    print("frame", f, flush=True)
