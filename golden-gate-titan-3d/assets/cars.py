# CC-BY car models by Daniel Zhabotinsky -> packed meshes without badges, plus one texture array.
import bpy, glob, hashlib, io, os, struct, json, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import *
from PIL import Image
NAMES = {'e2678da9': 'sedan', '5c17c582': 'sport', '8509a7f8': 'limo', 'aa0becb6': 'wagon', '22015d18': 'suv', '6c48c94b': 'pickup', '892b2684': 'saloon'}
PAINT, GLASS, CHROME, TEX, LAMP, PLATE, DARK = range(7)
layers = {}; base = []; nrm = []; S = 1024
def layer(j, bi, m):
    p = m.get('pbrMetallicRoughness', {})
    def im(t):
        if t is None: return None
        bv = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; o = bv.get('byteOffset', 0); return bi[o:o + bv['byteLength']]
    B, R, N = im(p.get('baseColorTexture')), im(p.get('metallicRoughnessTexture')), im(m.get('normalTexture'))
    if B is None: return -1
    k = hashlib.md5(B).hexdigest()
    if k in layers: return layers[k]
    op = lambda b, mode: np.array(Image.open(io.BytesIO(b)).convert(mode).resize((S, S), Image.LANCZOS))
    b = op(B, 'RGBA'); q = np.zeros((S, S, 4), 'u1'); q[..., :2] = 128; q[..., 2] = int(255 * min(1, p.get('roughnessFactor', 1))); q[..., 3] = int(255 * p.get('metallicFactor', 0) * 0.3)
    if N: q[..., :2] = op(N, 'RGB')[..., :2]
    if R: r = op(R, 'RGB'); q[..., 2] = r[..., 1]; q[..., 3] = r[..., 2]
    layers[k] = len(base); base.append(b); nrm.append(q); return layers[k]
for f in sorted(glob.glob(CACHE + 'cars/*.glb')):
    raw = open(f, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); bi = raw[28 + n:]
    L = {m['name'][:60]: layer(j, bi, m) for m in j['materials'] if 'BADGE' not in m['name'].upper() and 'late' not in m['name'] and 'GLASS_CLEAN' not in m['name']}
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update(); P = []; F = []; Rr = []
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        p, nn, uv, mi = corners(o.data, np.array(o.matrix_world)); kinds = np.zeros((len(p), 2), 'f4')
        for i, m in enumerate(o.data.materials):
            low = m.name.lower(); s = mi == i; lay = L.get(m.name, -1)
            k = -9 if 'badge' in low else PLATE if 'plate' in low else PAINT if low.startswith('body') else GLASS if low.startswith('ucb_glass') else LAMP if 'light' in low else DARK if lay < 0 else TEX
            kinds[s] = (k, max(lay, 0))
        uv[:, 1] = 1 - uv[:, 1]; P.append([p, nn, uv, kinds]); c = p.mean(0); low = o.name.lower()
        if 'front' in low or 'headlight' in low: F.append(c)
        if 'rear' in low or 'taillight' in low or 'brakelight' in low: Rr.append(c)
    p, nn, uv, k = [np.concatenate([q[i] for q in P]) for i in range(4)]; keep = np.repeat(k.reshape(-1, 3, 2)[:, 0, 0] >= 0, 3); p, nn, uv, k = p[keep], nn[keep], uv[keep], k[keep]
    ext = p.max(0) - p.min(0); sc = 1 if ext.max() < 10 else 1 / 39.37; p = p * sc; d = np.mean(F, 0) - np.mean(Rr, 0); d[2] = 0; a = 0 if abs(d[0]) > abs(d[1]) else 1; d = np.eye(3)[a] * np.sign(d[a]); up = np.array([0, 0, 1.]); r = np.cross(d, up)
    M = np.stack([r, up, -d]); p = p @ M.T; nn = nn @ M.T; lo, hi = p.min(0), p.max(0); p = p - np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    q = p.reshape(-1, 3, 3); kk = k.reshape(-1, 3, 2)[:, 0, 0]; bonnet = p[(k[:, 0] == 0) & (np.abs(p[:, 0]) < .05) & (p[:, 2] < p[:, 2].min() + .55)][:, 1].max()
    star = (kk == TEX) & (np.abs(q[:, :, 0]).max(1) < .05) & (q[:, :, 1].max(1) > bonnet + .012) & (q[:, :, 2].max(1) < p[:, 2].min() + .5) & (p[:, 1].max() < 1.6); keep = np.repeat(~star, 3); p, nn, uv, k = p[keep], nn[keep], uv[keep], k[keep]; print('ORNAMENT', star.sum())   # no maker's emblem on the bonnet
    save('car-' + NAMES[os.path.basename(f)[:8]], p, nn, uv, k); print('LAYERS', {m[:18]: v for m, v in L.items()})
T = ROOT + '/public/tex/'
for i, (b, q) in enumerate(zip(base, nrm)):          # colour, normal xy + roughness, alpha + metalness
    m = np.zeros((S, S, 3), 'u1'); m[..., 0] = b[..., 3]; m[..., 1] = q[..., 3]; Image.fromarray(b[..., :3]).save(f'{T}car{i:02d}-b.jpg', quality=92); Image.fromarray(q[..., :3]).save(f'{T}car{i:02d}-n.jpg', quality=92, subsampling=0); Image.fromarray(m).save(f'{T}car{i:02d}-a.jpg', quality=88, subsampling=0)
json.dump({'size': S, 'layers': len(base)}, open(T + 'cars.json', 'w')); print('SAVED', len(base), 'layers')
