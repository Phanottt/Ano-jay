"""Render the traveller (the man from Taured) from lib/tp_traveller.py.

  python render_traveller.py <out_dir> <mode> [width height samples]
modes: hero   one 3/4 full-body portrait lit by a warm lamp with cold moon rim
       turn   front / three-quarter / side / back, neutral cold studio
       faces  head close-ups: calm smile puzzled shocked insistent uneasy
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
from tp_lib import *  # noqa: E402,F401,F403
import tp_traveller as T  # noqa: E402

out_dir, mode = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
H = int(sys.argv[4]) if len(sys.argv) > 4 else 1536
SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 96
os.makedirs(out_dir, exist_ok=True)


def studio(expr, az_deg, face=False, warm=True, name="x", w=W, h=H):
    new_scene()
    setup_render(w, h, SPP, transparent=True, exposure=0.10 if not face else 0.30)
    night_world(stars=False, strength=0.5, top="#16243F", horizon="#2B4577")
    man = T.build_traveller(expr=expr)
    man.place((0, 0, 0))
    az = math.radians(az_deg)
    if face:
        tgt, dist, lens = Vector((0.0, -0.02, 1.605)), 1.05, 85.0
        cam_h = 1.62
    else:
        tgt, dist, lens = Vector((0.0, -0.05, 0.95)), 3.7, 85.0
        cam_h = 1.0
    cam_loc = Vector((tgt.x + dist * math.sin(az), tgt.y - dist * math.cos(az), cam_h))
    camera(cam_loc, tgt, lens=lens, dof=None)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=14.0)
    me = bpy.data.meshes.new("ground")
    bm.to_mesh(me)
    bm.free()
    gr = bpy.data.objects.new("ground", me)
    bpy.context.scene.collection.objects.link(gr)
    gr.is_shadow_catcher = True
    # lights, placed relative to the camera so every view is lit the same way
    def rel(x, y, z):                     # x right of the camera, y toward the subject, z up
        c, s = math.cos(az), math.sin(az)
        right = Vector((c, s, 0))
        fwd = Vector((-s, c, 0))
        return tgt + right * x + fwd * (-dist + y) + Vector((0, 0, z - tgt.z + (cam_h if False else 0)))
    if warm:
        point("lamp_key", rel(-1.6, 0.4, 1.15), 210.0 if not face else 45.0, hexc(PAL["amber"]), 0.25)
    else:
        area("key", rel(-1.4, 0.8, 2.0), tuple(tgt), 120.0, hexc("#C8D6EE"), 1.6)
    area("fill", rel(1.8, 1.0, 1.4), tuple(tgt), 60.0 if not face else 40.0, hexc("#7F95C0"), 2.0)
    if face:
        area("eye_light", rel(0.15, 0.1, tgt.z - 0.10), tuple(tgt), 3.0, hexc("#B9CBEA"), 0.5)
    sun("moon_rim", (-math.sin(az) * -0.5 + 0.35, math.cos(az) * 0.8 + 0.2, 0.6), 3.2, hexc("#B9CBEA"), 1.0)
    path = os.path.join(out_dir, "%s.png" % name)
    render_to(path)
    print("wrote", path, flush=True)


if mode == "hero":
    studio("calm", 28, warm=True, name="traveller_hero")
elif mode == "turn":
    for nm, az in (("front", 0), ("threeq", 34), ("side", 90), ("back", 180)):
        studio("calm", az, warm=False, name="traveller_%s" % nm, w=800, h=1200)
elif mode == "faces":
    for ex in (os.environ.get("EXPR", "calm,smile,puzzled,shocked,insistent,uneasy")).split(","):
        studio(ex, 20, face=True, warm=True, name="traveller_face_%s" % ex, w=900, h=900)
