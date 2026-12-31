#!/usr/bin/env python3
"""states.py WORLD --out DIR [--n 22] [--samples 3] [--threads 2]      fast path, step 1
The camera is locked, so only ~22 key moments per world are ray-traced (everything landed so far, no movers), each with
an object-id and depth pass. Movers (people, boats, sails) are ray-traced once on transparent film, and every mover's
screen track is exported. comp.py turns these into 30 fps."""
import argparse, json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, OpenEXR
from bpy_extras.object_utils import world_to_camera_view as w2c
from mathutils import Vector
from worlds import WORLDS
a = argparse.ArgumentParser(); a.add_argument('world', choices=WORLDS); a.add_argument('--out', required=True); a.add_argument('--n', type=int, default=22); a.add_argument('--samples', type=int, default=3); a.add_argument('--threads', type=int, default=2)
a.add_argument('--size', default='720x1280'); a.add_argument('--fps', type=int, default=30); a.add_argument('--only', help='comma list of state numbers (tests)'); a = a.parse_args(); t0 = time.time()
D = f'{a.out}/{a.world}'; os.makedirs(D, exist_ok=True); W = WORLDS[a.world](); s = bpy.context.scene; r = s.render; X, Y = map(int, a.size.split('x'))
W.cam.location = W.look-W.camd*W.dist; push = [u for u in W.updaters if u.__name__ == 'push']; W.updaters = [u for u in W.updaters if u.__name__ != 'push']
r.engine = 'CYCLES'; c = s.cycles; c.samples = a.samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_quality = 'FAST'; c.max_bounces = 3; c.diffuse_bounces = c.glossy_bounces = 1; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 3; c.caustics_reflective = c.caustics_refractive = False
r.resolution_x, r.resolution_y = X, Y; r.use_persistent_data = True; r.threads_mode = 'FIXED'; r.threads = a.threads; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35
vl = s.view_layers[0]; vl.use_pass_object_index = vl.use_pass_z = True; bpy.context.view_layer.update()
def px(p): v = w2c(s, W.cam, Vector(p)); return [round(v.x*X, 2), round((1-v.y)*Y, 2), round(v.z, 3)]
def shoot(name, alpha=False):
    bpy.ops.render.render(); im = bpy.data.images['Render Result']; f = r.image_settings
    f.file_format = 'PNG'; f.color_depth = '8'; f.color_mode = 'RGBA' if alpha else 'RGB'; f.compression = 15; im.save_render(f'{D}/{name}.png', scene=s)
    f.media_type = 'MULTI_LAYER_IMAGE'; f.file_format = 'OPEN_EXR_MULTILAYER'; f.color_depth = '32'; im.save_render(f'{D}/tmp.exr', scene=s); f.media_type = 'IMAGE'
    ch = {n: v for q in OpenEXR.File(f'{D}/tmp.exr', separate_channels=True).parts for n, v in q.channels.items()}; g = lambda k: next(v.pixels for n, v in ch.items() if k in n)
    np.savez_compressed(f'{D}/{name}.npz', id=np.rint(g('Object Index')).astype(np.int16), z=g('Depth').astype(np.float16)); os.remove(f'{D}/tmp.exr')
movers = [o for o in s.objects if o.type == 'MESH' and o.name.split('.')[0] in ('worker', 'boat', 'sail', 'puff', 'flakes')]; mv = set(movers); meta = []
for i, p in enumerate(W.pieces):
    o = p['o']; o.pass_index = i+1; end = p['t']+p['d'] if p['t'] > 0 else -9; L = p['loc']; q = px(L); up = px(L+Vector((0, 0, p['h'])))
    if o in mv: end = 1e6
    meta.append(dict(start=round(p['t'], 3), end=round(end, 3), d=p['d'], mode=p['mode'], out=p['out'], fell=bool(p.get('fell')), px=q, lift=round(q[1]-up[1], 1), name=o.name.split('.')[0]))
bpy.data.objects['water'].pass_index = 30000
ends = [m['end'] for m in meta if 0 < m['end'] < 1e5]+[m['out'] for m in meta if m['out']]+([W.dusk[1]] if W.dusk else []); last = max(ends)+.05
ts = [0.0]+[round(float(t), 3) for t in np.linspace(min(ends)+.25, last, a.n-1)]
# tracks for every output frame
N = round(W.T*a.fps); tr = dict(workers=[], boats=[], sails=[], puffs=[]); wk = [w[0] for w in W.people]; bo = [o for o in movers if o.name.startswith('boat')]; sa = [o for o in movers if o.name.startswith('sail')]; pu = [o for o in movers if o.name.startswith('puff')]
sd = (W.sun.rotation_euler.to_matrix()@Vector((0, 0, -1))); sh = Vector((sd.x, sd.y, 0))/max(.2, -sd.z)*1.5
for f in range(N):
    W.apply(f/a.fps)
    tr['workers'].append([None if o.hide_render else px(o.location)+px(o.location+Vector((0, 0, 1.6)))[:2]+px(o.location+sh)[:2]+[round(o.rotation_euler.z, 2), round(o.rotation_euler.x, 2)] for o in wk])
    tr['boats'].append([None if o.hide_render else px(o.location)+[round(o.rotation_euler.x, 3)] for o in bo]); tr['sails'].append([o.rotation_euler.y for o in sa])
    tr['puffs'].append([px(o.location)+[round(px(o.location+Vector((o.scale.x, 0, 0)))[0]-px(o.location)[0], 1), round(o.color[3], 2), int('smoke' in o.data.materials[0].name)] for o in pu if not o.hide_render and o.location.z > -100])
info = dict(world=a.world, T=W.T, size=[X, Y], fps=a.fps, ts=ts, dusk=W.dusk, pieces=meta, tracks=tr, sail0=[0]*len(sa), sailt=min([p['t'] for p in W.pieces if p['o'] in sa], default=None), snow=W.dust_kind == 'snowdust')
# sprites of the movers
W.apply(W.T); W._light(0); vis = {o: o.hide_render for o in s.objects}; lights = [l for l, _, _ in W.lights]
def solo(keep):
    for o in s.objects: o.hide_render = o.type != 'LIGHT' and o not in keep
r.film_transparent = True; W.cam.data.dof.use_dof = False; c.samples = 12
if not a.only:
    if bo:
        for i, o in enumerate(bo): o.pass_index = 100+i
        info['boat0'] = [px(o.location) for o in bo]; solo(set(bo)); shoot('boats', True)
    if sa:
        for o in sa: o.pass_index = 200
        info['sail0'] = [o.rotation_euler.y for o in sa]; H = sa[0].location; info['hub'] = [px(H), px(H+Vector((1, 0, 0))), px(H+Vector((0, 0, 1)))]; solo(set(sa)); shoot('sails', True)
    grid = []; new = []                                     # each worker in 8 headings, at true film scale
    for i, o in enumerate(wk):
        for d in range(8):
            n = o.copy(); s.collection.objects.link(n); n.location = (-12+24*(i+.5)/len(wk), W.look.y-14+4*d, W.look.z); n.rotation_euler = (0, 0, d*math.pi/4); n.scale = (1, 1, 1); n.pass_index = 1000+i*8+d; new.append(n); grid.append(px(n.location))
    bpy.context.view_layer.update(); info['wgrid'] = grid; solo(set(new)); shoot('workers', True)
    for n in new: bpy.data.objects.remove(n)
json.dump(info, open(f'{D}/info.json', 'w')); json.dump(dict(world=a.world, T=W.T, cues=sorted(W.cues, key=lambda q: q['t'])), open(f'{a.out}/{a.world}_cues.json', 'w'))
r.film_transparent = False; W.cam.data.dof.use_dof = True; c.samples = a.samples; print('setup+sprites', round(time.time()-t0, 1), flush=True)
for o in s.objects: o.hide_render = False
hidden = set(movers)|{o for o in s.objects if o.location.z < -200}
for o in hidden: o.hide_render = True
for k, t in enumerate(ts):
    if a.only and str(k) not in a.only.split(','): continue
    t1 = time.time(); W.pathnode.default_value = t; W._light(t)
    for p, m in zip(W.pieces, meta):
        o = p['o']
        if o in mv: continue
        o.location, o.scale, o.rotation_euler = p['loc'], p['sc'], p['rot']; o.hide_render = not (m['end'] <= t and (p['out'] is None or t < p['out']))
    shoot(f's{k:02d}'); print(f's{k:02d} t={t}', round(time.time()-t1, 1), flush=True)
print('DONE', a.world, round(time.time()-t0, 1))
