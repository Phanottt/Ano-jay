# Shared by the asset scripts: Blender mesh -> one small binary the film can load.
import json, os, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CACHE = ROOT + '/assets/cache/'; OUT = ROOT + '/public/models/'
def corners(me, M=np.eye(4)):
    """triangle soup of a mesh: pos, normal, uv, material index per corner"""
    me.calc_loop_triangles(); nt = len(me.loop_triangles); li = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('loops', li); mi = np.empty(nt, 'i4'); me.loop_triangles.foreach_get('material_index', mi)
    vi = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    nn = np.empty(len(me.loops) * 3, 'f4'); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); uv = np.zeros((len(me.loops), 2), 'f4')
    if me.uv_layers.active: b = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.uv.foreach_get('vector', b); uv = b.reshape(-1, 2)
    A = M[:3, :3]; p = co[vi[li]] @ A.T + M[:3, 3]; n = nn[li] @ np.linalg.inv(A); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; u = uv[li]
    if np.linalg.det(A) < 0: p, n, u = [q.reshape(-1, 3, q.shape[1])[:, ::-1].reshape(-1, q.shape[1]) for q in (p, n, u)]
    return p, n, u, np.repeat(mi, 3)
def save(name, p, n, uv, info, extra=None):
    """merge equal corners and write name.bin + name.json"""
    a = np.concatenate([p, n, uv, info] + ([extra] if extra is not None else []), 1).astype('f4'); r = np.ascontiguousarray(np.round(a, 4) + 0.0); _, first, inv = np.unique(r.view(np.dtype((np.void, r.dtype.itemsize * r.shape[1]))).reshape(-1), return_index=True, return_inverse=True); inv = inv.reshape(-1); v = a[first]
    t = inv.reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; os.makedirs(OUT, exist_ok=True)
    with open(OUT + name + '.bin', 'wb') as f: f.write(v.tobytes()); f.write(t.astype('u4').tobytes())
    json.dump({'verts': len(v), 'tris': len(t), 'stride': a.shape[1], 'min': v[:, :3].min(0).round(3).tolist(), 'max': v[:, :3].max(0).round(3).tolist()}, open(OUT + name + '.json', 'w')); print('SAVED', name, len(v), 'verts', len(t), 'tris', v[:, :3].min(0).round(2), v[:, :3].max(0).round(2))
