#!/usr/bin/env python3
"""render.py WORLD --out DIR (--at 0,5,10 | --frames A:B [--step N]) [--size 1080x1920] [--samples 24] [--fps 30]
Any frame renders independently: split --frames across processes. Always writes DIR/WORLD_cues.json."""
import argparse, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from worlds import WORLDS
a = argparse.ArgumentParser(); a.add_argument('world', choices=WORLDS); a.add_argument('--out', required=True); a.add_argument('--at'); a.add_argument('--frames'); a.add_argument('--step', type=int, default=1)
a.add_argument('--size', default='1080x1920'); a.add_argument('--samples', type=int, default=24); a.add_argument('--fps', type=int, default=30); a.add_argument('--threads', type=int, default=0); a = a.parse_args()
os.makedirs(a.out, exist_ok=True); t0 = time.time(); W = WORLDS[a.world]()
json.dump(dict(world=a.world, T=W.T, cues=sorted(W.cues, key=lambda c: c['t'])), open(f'{a.out}/{a.world}_cues.json', 'w'), indent=0)
s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; c = s.cycles; c.samples = a.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3
r.resolution_x, r.resolution_y = map(int, a.size.split('x')); r.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35
if a.threads: r.threads_mode = 'FIXED'; r.threads = a.threads
print('built', round(time.time()-t0, 1), 's;', len(W.pieces), 'pieces', flush=True)
jobs = [(float(t), f'{a.world}_t{float(t):05.2f}') for t in a.at.split(',')] if a.at else [(f/a.fps, f'{a.world}_{f:04d}') for f in range(*map(int, a.frames.split(':')), a.step)]
for t, n in jobs:
    p = f'{a.out}/{n}.png'
    if a.frames and os.path.exists(p): continue          # resumable
    t1 = time.time(); W.apply(t); r.filepath = p; bpy.ops.render.render(write_still=True); print(n, round(time.time()-t1, 1), 's', flush=True)
