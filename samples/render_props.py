"""Render props from lib/tp_props2.py as transparent PNGs (3/4 view, cold moon key, soft contact shadow in the alpha).

  python render_props.py <out_dir> [size=1024] [samples=96] [names ...]
names: table storage chop well fence hay candle rocks barn stove   (default: all)  suffix ':snow' puts snow on it, e.g. fence:snow
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
from tp_lib import *  # noqa: E402,F401,F403
import tp_props2 as P  # noqa: E402

out_dir = sys.argv[1]
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 96
NAMES = sys.argv[4:] or ["table", "storage", "chop", "well", "fence", "hay", "candle", "rocks", "barn", "stove"]
os.makedirs(out_dir, exist_ok=True)

# name -> (builder, kwargs, azimuth deg, elevation deg, framing multiplier, exposure)
CATALOG = {
    "table": (P.table_stool, {}, 32, 16, 1.0, 0.1),
    "storage": (P.barrel_group, {}, 30, 16, 1.0, 0.2),
    "chop": (P.chop_axe, {}, 28, 18, 1.0, 0.3),
    "well": (P.well, {}, 28, 12, 1.0, 0.2),
    "fence": (P.fence_gate, {}, 22, 10, 1.0, 0.2),
    "hay": (P.hay_bales, {}, 32, 16, 1.0, 0.3),
    "candle": (P.candle_desk, {}, 24, 30, 0.95, 0.3),
    "rocks": (P.rocks_stump, {}, 30, 18, 1.0, 0.3),
    "barn": (P.barn_wall, {}, 14, 6, 1.0, 0.3),
    "stove": (P.stove, {}, 30, 14, 1.0, 0.4),
}


def render_one(spec):
    name, _, snowflag = spec.partition(":")
    builder, kw, az, el, fit, expo = CATALOG[name]
    kw = dict(kw)
    if snowflag == "snow":
        kw["snow"] = 0.85
    new_scene()
    setup_render(SIZE, SIZE, SPP, transparent=True, exposure=expo)
    night_world(stars=False, strength=0.55, top="#16243F", horizon="#2B4577")
    asset = builder(**kw)
    asset.place((0, 0, 0))
    lo, hi = asset.bounds()
    c = (lo + hi) / 2
    size = hi - lo
    rad = 0.5 * math.sqrt(size.x ** 2 + size.y ** 2 + size.z ** 2)
    lens = 62.0
    fov = 2 * math.atan(18.0 / lens)
    dist = rad / math.sin(fov / 2) * 1.04 * fit
    a, e = math.radians(az), math.radians(el)
    cam_loc = Vector((c.x + dist * math.sin(a) * math.cos(e), c.y - dist * math.cos(a) * math.cos(e), c.z + dist * math.sin(e)))
    camera(cam_loc, (c.x, c.y, c.z - size.z * 0.03), lens=lens, dof=None)
    # contact-shadow catcher
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=14.0)
    me = bpy.data.meshes.new("ground")
    bm.to_mesh(me)
    bm.free()
    gr = bpy.data.objects.new("ground", me)
    bpy.context.scene.collection.objects.link(gr)
    gr.is_shadow_catcher = True
    sun("moon_key", (-0.55, -0.62, 0.80), 3.4, hexc("#BCCBE8"), 1.2)
    area("fill", (c.x + 2.5, c.y - 3.0, c.z + 2.0), tuple(c), 140.0, hexc("#7F95C0"), 4.0)
    area("rim", (c.x - 2.5, c.y + 3.0, c.z + 2.5), tuple(c), 120.0, hexc("#9DB4DE"), 3.0)
    path = os.path.join(out_dir, "%s%s.png" % (name, "_snow" if snowflag == "snow" else ""))
    render_to(path)
    print("wrote", path, flush=True)


for spec in NAMES:
    render_one(spec)
