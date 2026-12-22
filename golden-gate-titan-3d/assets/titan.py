# CC0 realistic male base mesh (Blender Studio) -> one titan leg, posed at rest, with skinning weights and extra folds.
import bpy, glob, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import *
bpy.ops.wm.open_mainfile(filepath=glob.glob(CACHE + '*.blend')[0]); o = bpy.data.objects['GEO-body_male_realistic']
sc = bpy.context.scene
if o.name not in sc.collection.all_objects: sc.collection.objects.link(o)
o.hide_viewport = False; o.hide_set(False) if o.name in bpy.context.view_layer.objects else None
for m in o.modifiers: print('MOD', m.type, getattr(m, 'levels', None), getattr(m, 'total_levels', None)); 
for m in o.modifiers:
    if m.type == 'MULTIRES': m.levels = 3
me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p, n, uv, mi = corners(me); print('BODY', len(p) // 3, p.min(0), p.max(0))
M = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], 'f4'); p = p @ M.T; n = n @ M.T      # y up, facing +z
q = p.reshape(-1, 3, 3); p0 = p
np.savez(CACHE + 'body.npz', p=p, n=n, uv=uv)
for y in np.arange(0.02, 1.0, 0.07):
    s = p[(np.abs(p[:, 1] - y) < 0.01) & (p[:, 0] > 0.0)]; s = s[s[:, 0] < 0.33]; print('SLICE', round(y, 2), s.min(0).round(3), s.max(0).round(3))
for m in o.modifiers:
    if m.type == 'MULTIRES': m.levels = 2
o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh_clear(); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p, n, uv, mi = corners(me); p = p @ M.T; n = n @ M.T; q = p.reshape(-1, 3, 3)
k = np.repeat((q[:, :, 1].min(1) < 0.86) & (q[:, :, 0].min(1) > -0.004) & (q[:, :, 0].max(1) < 0.27), 3); p, n = p[k], n[k]
save('titan-leg', p, n, np.zeros((len(p), 2)), np.zeros((len(p), 2)))
