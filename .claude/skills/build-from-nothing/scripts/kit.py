"""Diorama build-timelapse kit for Blender (bpy): terrain, foliage, buildings, people, build timing.

A World holds *pieces*. Each piece has an arrival time and a mode, and World.apply(t) poses the whole
scene for time t. Nothing is keyframed, so any frame renders on its own (stills, parallel chunks).
World.cues lists every landing for the sound pass.
"""
import math, random
import bpy
import numpy as np
from mathutils import Matrix, Vector, Euler

# ---------- noise / easing ----------
def vnoise(x, y, seed=0):
    x, y = np.asarray(x, float), np.asarray(y, float)
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    u, v = x - xi, y - yi
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    def h(a, b):
        n = np.sin(a*127.1 + b*311.7 + seed*74.7)*43758.5453
        return n - np.floor(n)
    return (h(xi, yi)*(1-u)+h(xi+1, yi)*u)*(1-v) + (h(xi, yi+1)*(1-u)+h(xi+1, yi+1)*u)*v

def fbm(x, y, seed=0, octaves=4):
    s, a, out = 1.0, .5, 0
    for o in range(octaves):
        out = out + a*vnoise(np.asarray(x)*s, np.asarray(y)*s, seed+o); s *= 2.03; a *= .5
    return out/(1-.5**octaves)

def sstep(a, b, x):
    k = np.clip((x-a)/(b-a), 0, 1); return k*k*(3-2*k)

def lerp(a, b, k): return a+(b-a)*k
def mixc(a, b, k): return tuple(lerp(x, y, k) for x, y in zip(a, b))
def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in c)

def back(k, s=1.5):
    k = min(max(k, 0), 1)-1; return k*k*((s+1)*k+s)+1

def bounce(k):
    """0 -> 1 fall with one small rebound; first contact at k=.62"""
    k = min(max(k, 0), 1)
    if k < .62: return (k/.62)**2
    j = (k-.62)/.38; return 1-.09*4*j*(1-j)

def seg_dist(x, y, pts):
    """distance to a polyline, and 0..1 position along it"""
    best = np.full(np.shape(x), 1e9); along = np.zeros(np.shape(x))
    L = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; tot = sum(L); acc = 0
    for (ax, ay), (bx, by), l in zip(pts, pts[1:], L):
        k = np.clip(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/(l*l), 0, 1)
        d = np.hypot(x-ax-k*(bx-ax), y-ay-k*(by-ay)); m = d < best
        best = np.where(m, d, best); along = np.where(m, (acc+k*l)/tot, along); acc += l
    return best, along

def smooth_path(pts, n=8):
    P = [pts[0]]+list(pts)+[pts[-1]]; out = []
    for i in range(1, len(P)-2):
        for j in range(n):
            t = j/n; q = []
            for k in (0, 1):
                a, b, c, d = (P[i+m][k] for m in (-1, 0, 1, 2))
                q.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
            out.append(tuple(q))
    return out+[tuple(pts[-1])]

# ---------- materials ----------
MATS = {}
def _mat(name, rough=.8, noise=6, amount=.25, bump=.2, translucent=0, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = .25
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; src = a.outputs['Color']
    if amount:
        g = N.new('ShaderNodeNewGeometry'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = noise; t.inputs['Detail'].default_value = 3
        L.new(g.outputs['Position'], mp.inputs['Vector']); L.new(mp.outputs[0], t.inputs['Vector'])
        r = N.new('ShaderNodeMapRange')
        for i, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (.3, .7, 1-amount, 1+amount)): r.inputs[i].default_value = v
        L.new(t.outputs['Fac'], r.inputs['Value'])
        x = N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'
        L.new(src, x.inputs[0]); L.new(r.outputs[0], x.inputs['Scale']); src = x.outputs[0]
        if bump:
            u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .1
            L.new(t.outputs['Fac'], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
    L.new(src, b.inputs['Base Color'])
    if translucent:
        tr = N.new('ShaderNodeBsdfTranslucent'); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = translucent
        L.new(src, tr.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], N['Material Output'].inputs[0])
    MATS[name] = m; return m

def _glow():
    m = bpy.data.materials.new('glow'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']; a = N.new('ShaderNodeAttribute'); a.attribute_name = 'Col'
    L.new(a.outputs['Color'], b.inputs['Base Color']); L.new(a.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1; MATS['glow'] = m

def _puff(name, col, dens):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF']); d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*col, 1)
    e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = .35
    ad = N.new('ShaderNodeAddShader'); L.new(d.outputs[0], ad.inputs[0]); L.new(e.outputs[0], ad.inputs[1])
    tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5
    oi = N.new('ShaderNodeObjectInfo'); f = N.new('ShaderNodeMath'); f.operation = 'SUBTRACT'; f.inputs[0].default_value = 1
    p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 1.8
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q2 = N.new('ShaderNodeMath'); q2.operation = 'MULTIPLY'; q2.inputs[1].default_value = dens
    L.new(lw.outputs['Facing'], f.inputs[1]); L.new(f.outputs[0], p.inputs[0]); L.new(p.outputs[0], q.inputs[0])
    L.new(oi.outputs['Alpha'], q.inputs[1]); L.new(q.outputs[0], q2.inputs[0]); L.new(q2.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1]); L.new(ad.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    MATS[name] = m

def init_materials():
    MATS.clear()
    _mat('wood', .75, 3, .32, .3, stretch=(1.5, 1.5, 1.5)); _mat('stone', .85, 2.5, .28, .5)
    _mat('rock', .9, .9, .38, .9); _mat('leaf', .6, 1, 0, 0, .35); _mat('thatch', .95, 9, .35, .6, stretch=(1, 1, .4))
    _mat('cloth', .85, 2, .1, .1, .2); _mat('plain', .7, 2, .08, 0); _mat('snow', .55, 1.4, .05, .15)
    _glow(); _puff('smoke', (.9, .9, .92), .5); _puff('dust', (.62, .5, .36), .55); _puff('snowdust', (.95, .97, 1), .6)

# ---------- mesh builder ----------
CUBE_V = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)])
CUBE_F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]

class M:
    """Accumulates coloured primitives, in a local frame `xf`, into one object."""
    def __init__(s, xf=None): s.v, s.f, s.m, s.c, s.n, s.xf, s.smooth = [], [], [], [], 0, xf or Matrix(), []
    def raw(s, V, F, mat, col, smooth=False):
        V = np.asarray(V, float); A = np.array(s.xf); s.v.append(V@A[:3, :3].T+A[:3, 3])
        s.f += [tuple(i+s.n for i in f) for f in F]; s.m += [mat]*len(F); s.n += len(V); s.smooth += [smooth]*len(F)
        c = np.asarray(col, float); s.c.append(np.broadcast_to(c, (len(V), 3)))
        return s
    def box(s, c, size, mat='wood', col=(.3, .2, .1), rot=(0, 0, 0), taper=1.0):
        V = CUBE_V*np.array(size, float)
        if taper != 1: V[CUBE_V[:, 2] > 0, :2] *= taper
        R = np.array(Euler(rot).to_matrix()); return s.raw(V@R.T+np.array(c), CUBE_F, mat, col)
    def beam(s, a, b, w=.18, h=None, mat='wood', col=(.3, .2, .1)):
        a, b = Vector(a), Vector(b); d = b-a; R = np.array(d.to_track_quat('X', 'Z').to_matrix())
        V = CUBE_V*np.array([d.length, w, h or w]); return s.raw(V@R.T+np.array((a+b)/2), CUBE_F, mat, col)
    def cyl(s, a, b, r0, r1=None, n=10, mat='wood', col=(.3, .2, .1), cap=True, smooth=True):
        r1 = r0 if r1 is None else r1; a, b = Vector(a), Vector(b); R = np.array((b-a).to_track_quat('Z', 'Y').to_matrix())
        an = np.arange(n)*2*math.pi/n; ring = np.stack([np.cos(an), np.sin(an), 0*an], 1)
        V = np.concatenate([ring*r0@R.T+np.array(a), ring*r1@R.T+np.array(b)])
        s.raw(V, [(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)], mat, col, smooth)
        if cap: s.raw(V, [tuple(range(n))[::-1], tuple(range(n, 2*n))], mat, col)
        return s
    def ball(s, c, r, mat='plain', col=(1, 1, 1), sub=2, jitter=0, seed=0, flat=True):
        V, F = ico(sub); V = V.copy()
        if jitter:
            k = 1+jitter*(vnoise(V[:, 0]*1.7+seed*3.1+9, V[:, 1]*1.7+V[:, 2]*2.3+20, seed)-.5)*2
            V = V*k[:, None]
        return s.raw(V*np.array(r)+np.array(c), F, mat, col, not flat)
    def obj(s, name='piece', pivot=None):
        V = np.concatenate(s.v)
        if pivot is None: lo, hi = V.min(0), V.max(0); pivot = np.array([(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]])
        me = bpy.data.meshes.new(name); me.from_pydata((V-pivot).tolist(), [], s.f)
        names = sorted(set(s.m)); [me.materials.append(MATS[k]) for k in names]; ix = {k: i for i, k in enumerate(names)}
        me.polygons.foreach_set('material_index', [ix[k] for k in s.m]); me.polygons.foreach_set('use_smooth', s.smooth)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); C = np.concatenate(s.c)
        ca.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype(np.float32).ravel()); me.update()
        o = bpy.data.objects.new(name, me); o.location = pivot; bpy.context.collection.objects.link(o); return o

_ICO = {}
def ico(sub):
    if sub not in _ICO:
        import bmesh
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); b.verts.ensure_lookup_table()
        _ICO[sub] = (np.array([v.co[:] for v in b.verts]), [tuple(v.index for v in f.verts) for f in b.faces]); b.free()
    return _ICO[sub]

def inst(o, loc, scale=1, rot=0, name=None):
    n = bpy.data.objects.new(name or o.name, o.data); n.location = loc; n.rotation_euler = (0, 0, rot)
    n.scale = (scale,)*3 if np.isscalar(scale) else scale; bpy.context.collection.objects.link(n); return n

def jit(rng, col, a=.18): k = 1+rng.uniform(-a, a); return tuple(max(0, c*k) for c in col)

# ---------- foliage prototypes (made once, instanced) ----------
def cards(rng, P, size, cols, up=.3):
    n = len(P); d = rng.normal(size=(n, 3)); d[:, 2] += up; d /= np.linalg.norm(d, axis=1)[:, None]
    e = np.cross(d, rng.normal(size=(n, 3))); e /= np.linalg.norm(e, axis=1)[:, None]; f = np.cross(d, e)
    s = size*rng.uniform(.6, 1.3, (n, 1)); V = np.stack([P-e*s, P-f*s*.6, P+e*s, P+f*s*.6], 1).reshape(-1, 3)
    return V, [(4*i, 4*i+1, 4*i+2, 4*i+3) for i in range(n)], np.repeat(cols, 4, 0)

def leafcloud(m, rng, blobs, n, size, pal):
    P, C = [], []
    for (c, r) in blobs:
        k = max(20, int(n*r*r/sum(b[1]**2 for b in blobs))); d = rng.normal(size=(k, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        p = d*r*rng.uniform(.72, 1.05, (k, 1))*[1, 1, .85]+c; base = np.array(pal[rng.integers(len(pal))])
        shade = .55+.6*sstep(-.6, .9, d[:, 2:3]); P.append(p); C.append(base*shade*rng.uniform(.75, 1.25, (k, 1)))
        m.ball(c, (r*.8, r*.8, r*.68), 'leaf', base*.4, 2)
    V, F, C = cards(rng, np.concatenate(P), size, np.concatenate(C)); m.raw(V, F, 'leaf', C)

def broadleaf(seed, pal, h=5.5, n=2600):
    rng = np.random.default_rng(seed); m = M(); tr = (.12, .075, .045)
    m.cyl((0, 0, -.3), (.1, 0, h*.55), .26, .13, 8, 'wood', tr); blobs = []
    for i in range(8):
        a = i*2.4; r = rng.uniform(.5, 1.25) if i else 0; z = h*(.52+.42*rng.random()) if i else h*.85
        c = (r*math.cos(a)*1.1, r*math.sin(a)*1.1, z); blobs.append((c, h*rng.uniform(.17, .25)))
        m.cyl((.05, 0, h*.35), c, .09, .04, 5, 'wood', tr)
    leafcloud(m, rng, blobs, n, .17, pal); return m.obj('tree', (0, 0, 0))

def conifer(seed, pal, h=7, snow=0.0, n=2600):
    rng = np.random.default_rng(seed); m = M(); m.cyl((0, 0, -.3), (0, 0, h*.95), .2, .04, 7, 'wood', (.09, .055, .035))
    k = rng.random(n)**.75; tier = 9; z = h*(.13+.87*(1-k)); saw = ((1-k)*tier) % 1
    R = h*.25*k*(1.12-.55*saw)+.04; r = R*np.sqrt(rng.uniform(.25, 1, n)); a = rng.random(n)*2*math.pi
    P = np.stack([r*np.cos(a), r*np.sin(a), z-.28*r], 1); base = np.array([pal[i] for i in rng.integers(len(pal), size=n)])
    C = base*(.45+.75*(r/R))[:, None]*rng.uniform(.75, 1.25, (n, 1))
    if snow: w = (rng.random(n) < snow*(.35+.65*(r/R)))[:, None]; C = np.where(w, [.86, .9, .97], C)
    V, F, C = cards(rng, P, .2, C, 1.3); m.raw(V, F, 'leaf', C)
    m.cyl((0, 0, h*.12), (0, 0, h*.93), h*.15, .02, 9, 'leaf', np.array(pal[0])*.3); return m.obj('pine', (0, 0, 0))

def palm(seed, pal, h=6):
    rng = np.random.default_rng(seed); m = M(); lean = rng.uniform(.5, 1.6); prev = Vector((0, 0, -.3))
    for i in range(1, 9):
        k = i/8; p = Vector((lean*k*k, .2*math.sin(k*3), h*k)); m.cyl(prev, p, .2-.1*k+.02*(i % 2), .17-.1*k, 8, 'wood', (.3, .2, .12)); prev = p
    V, F, C = [], [], []
    for j in range(13):
        a = j*2*math.pi/13+rng.uniform(-.15, .15); L = rng.uniform(2.2, 2.9); up = rng.uniform(.3, 1.1)
        for i in range(16):
            k = (i+1)/16; q = Vector((math.cos(a)*L*k, math.sin(a)*L*k, up*k*1.5-2.1*k*k))+prev
            side = Vector((-math.sin(a), math.cos(a), 0)); fw = Vector((math.cos(a), math.sin(a), -.6*k)); w = .75*math.sin(math.pi*min(1, k*.88+.12))+.08
            col = np.array(pal[rng.integers(len(pal))])*rng.uniform(.7, 1.3)
            for sg in (-1, 1):
                b = len(V); V += [q, q+fw*.17, q+side*sg*w+fw*.4+Vector((0, 0, -.25*w))]; F.append((b, b+1, b+2)); C += [col]*3
    m.raw(V, F, 'leaf', C)
    for i in range(4): m.ball(prev+Vector((.2*math.cos(i*1.6), .2*math.sin(i*1.6), -.15)), .13, 'plain', (.2, .11, .05), 1)
    return m.obj('palm', (0, 0, 0))

def bush(seed, pal, n=520, size=.13, flowers=None):
    rng = np.random.default_rng(seed); m = M()
    leafcloud(m, rng, [((rng.uniform(-.5, .5), rng.uniform(-.5, .5), rng.uniform(.2, .5)), rng.uniform(.35, .62)) for _ in range(4)], n, size, pal)
    if flowers:
        for i in range(16):
            a, r = rng.random()*6.3, rng.random()*.8; m.ball((r*math.cos(a), r*math.sin(a), .95-.45*r*r), .07, 'plain', flowers[i % len(flowers)], 1)
    return m.obj('bush', (0, 0, 0))

def rock(seed, col, top=None, sub=3):
    m = M(); V, F = ico(sub); rng = np.random.default_rng(seed); V = V.copy()
    for _ in range(14):   # cut planar facets: reads as broken stone, not potato
        d = rng.normal(size=3); d /= np.linalg.norm(d); o = rng.uniform(.62, .9); e = V@d; V -= np.outer(np.maximum(e-o, 0), d)
    V *= (1+.08*(vnoise(V[:, 0]*4+9, V[:, 1]*4+V[:, 2]*3+9, seed)-.5))[:, None]; V *= [1, rng.uniform(.75, 1), rng.uniform(.7, 1)]
    C = np.broadcast_to(np.array(col), V.shape).copy()
    if top is not None: C = np.where((V[:, 2] > .38)[:, None], np.array(top), C)
    m.raw(V, F, 'rock', C); return m.obj('rock', (0, 0, 0))

# ---------- world ----------
class World:
    def __init__(s, name, T, seed=1):
        bpy.ops.wm.read_factory_settings(use_empty=True); init_materials()
        s.name, s.T, s.rng, s.nr = name, T, random.Random(seed), np.random.default_rng(seed)
        s.pieces, s.cues, s.people, s.updaters, s.puffs = [], [], [], [], []
        s.dust_kind = 'dust'; s.pathnode = None; s.sun = s.sky = None; s.lights = []; s.dusk = None; s.keep = []

    # -- ground & water
    def ground(s, height, colour, paths=(), path_col=(.42, .3, .17), step=.28, water=None, water_z=0, ext=(-32, 32, -38, 70)):
        s.H = height; x, y = np.arange(ext[0], ext[1], step), np.arange(ext[2], ext[3], step); X, Y = np.meshgrid(x, y); Z = height(X, Y)
        gy, gx = np.gradient(Z, step); C = colour(X, Y, Z, np.hypot(gx, gy)); ny, nx = X.shape
        idx = np.arange(nx*ny).reshape(ny, nx); F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
        P = np.zeros(X.shape); A = np.ones(X.shape)*9; s.paths = paths
        for pts, w, t0, t1 in paths:
            d, a = seg_dist(X, Y, pts); d = d+(fbm(X*.9, Y*.9, 5)-.5)*1.1; k = 1-sstep(w*.55, w*1.1, d); m = k > P
            A = np.where(m, t0+(t1-t0)*a, A); P = np.maximum(P, k)
        o = s._grid('ground', X, Y, Z, F, C); me = o.data
        for n, v in (('path', P), ('pathT', A)): at = me.attributes.new(n, 'FLOAT', 'POINT'); at.data.foreach_set('value', v.astype(np.float32).ravel())
        mt = _mat('ground', .95, .8, .2, .35); N, L = mt.node_tree.nodes, mt.node_tree.links; b = N['Principled BSDF']; src = b.inputs['Base Color'].links[0].from_socket
        a1, a2 = N.new('ShaderNodeAttribute'), N.new('ShaderNodeAttribute'); a1.attribute_name, a2.attribute_name = 'path', 'pathT'
        tv = N.new('ShaderNodeValue'); s.pathnode = tv.outputs[0]; sb = N.new('ShaderNodeMath'); sb.operation = 'SUBTRACT'; L.new(tv.outputs[0], sb.inputs[0]); L.new(a2.outputs['Fac'], sb.inputs[1])
        r = N.new('ShaderNodeMapRange'); r.inputs['From Max'].default_value = .35; L.new(sb.outputs[0], r.inputs['Value'])
        ml = N.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; L.new(r.outputs[0], ml.inputs[0]); L.new(a1.outputs['Fac'], ml.inputs[1])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(ml.outputs[0], mx.inputs[0]); L.new(src, mx.inputs[6]); mx.inputs[7].default_value = (*path_col, 1); L.new(mx.outputs[2], b.inputs['Base Color'])
        me.materials.clear(); me.materials.append(mt)
        if water: s._water(X, Y, Z, F, water, water_z)
        return o
    def _grid(s, name, X, Y, Z, F, C):
        me = bpy.data.meshes.new(name); me.vertices.add(X.size); me.vertices.foreach_set('co', np.stack([X, Y, Z], -1).astype(np.float32).ravel())
        me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32))
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', [True]*len(F)); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', np.concatenate([C, np.ones(X.shape+(1,))], -1).astype(np.float32).ravel()); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
    def _water(s, X, Y, Z, F, w, wz):
        d = wz-Z; k1, k2 = sstep(.05, 1.0, d)[..., None], sstep(.9, 3.2, d)[..., None]
        C = np.array(w['shallow'])*(1-k1)+np.array(w['mid'])*k1; C = C*(1-k2)+np.array(w['deep'])*k2
        C = C*(.85+.3*fbm(X*.25, Y*.25, 8))[..., None]
        o = s._grid('water', X, Y, np.full(X.shape, wz), F, C); at = o.data.attributes.new('depth', 'FLOAT', 'POINT'); at.data.foreach_set('value', d.astype(np.float32).ravel())
        m = _mat('water', w.get('rough', .12), 1, 0, 0); N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .5
        g = N.new('ShaderNodeNewGeometry'); off = N.new('ShaderNodeVectorMath'); s.flow = off.inputs[1]; L.new(g.outputs['Position'], off.inputs[0])
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.1; t.inputs['Detail'].default_value = 4; L.new(off.outputs[0], t.inputs['Vector'])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = w.get('waves', .35); bp.inputs['Distance'].default_value = .3; L.new(t.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
        a = N.new('ShaderNodeAttribute'); a.attribute_name = 'depth'; ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = -1.1; L.new(t.outputs['Fac'], ad.inputs[0]); L.new(a.outputs['Fac'], ad.inputs[2])
        r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = -.45, -.25; r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = .85, 0; L.new(ad.outputs[0], r.inputs['Value'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; src = b.inputs['Base Color'].links[0].from_socket; L.new(r.outputs[0], mx.inputs[0]); L.new(src, mx.inputs[6]); mx.inputs[7].default_value = (.85, .93, .95, 1); L.new(mx.outputs[2], b.inputs['Base Color'])
        o.data.materials.clear(); o.data.materials.append(m)
    def z(s, x, y): return float(s.H(np.array([x], float), np.array([y], float))[0])
    def clear_of(s, x, y, pad=0):
        if any(math.hypot(x-a, y-b) < r+pad for a, b, r in s.keep): return False
        return all(seg_dist(np.array([x]), np.array([y]), p[0])[0][0] > p[1]*1.15+pad*.5 for p in s.paths)
    def grass(s, n, pal, ok, h=.3, xr=(-24, 24), yr=(-34, 50), w=.045):
        x, y = s.nr.uniform(*xr, n), s.nr.uniform(*yr, n); z = s.H(x, y); m = ok(x, y, z)
        for a, b, r in s.keep: m &= np.hypot(x-a, y-b) > r*.8
        for p in s.paths: m &= seg_dist(x, y, p[0])[0] > p[1]*.85
        x, y, z = x[m], y[m], z[m]; n = len(x); a = s.nr.random(n)*6.3; hh = h*s.nr.uniform(.5, 1.4, n); lx, ly = s.nr.normal(0, .1, (2, n)); dx, dy = np.cos(a)*w, np.sin(a)*w
        V = np.stack([np.c_[x-dx, y-dy, z-.03], np.c_[x+dx, y+dy, z-.03], np.c_[x+lx, y+ly, z+hh]], 1).reshape(-1, 3)
        C = np.array(pal)[s.nr.integers(len(pal), size=n)]*s.nr.uniform(.7, 1.3, (n, 1)); M().raw(V, np.arange(3*n).reshape(-1, 3).tolist(), 'leaf', np.repeat(C, 3, 0)).obj('grass', (0, 0, 0))

    # -- pieces
    def add(s, o, t, dur=.34, mode='drop', snd=None, out=None, h=4, puff=0):
        if mode in ('drop',): s.pieces.append(dict(o=o, t=t-dur*.62, d=dur, mode=mode, out=out, h=h, loc=o.location.copy(), rot=o.rotation_euler.copy(), sc=o.scale.copy()))
        else: s.pieces.append(dict(o=o, t=t, d=dur, mode=mode, out=out, h=h, loc=o.location.copy(), rot=o.rotation_euler.copy(), sc=o.scale.copy()))
        if snd: s.cues.append(dict(t=round(t, 3), kind=snd, x=round(o.location.x/14, 2), size=round(max(o.dimensions), 1)))
        if puff: s.puff(tuple(o.location), t, puff)
        return o
    def cue(s, t, kind, x=0, dur=None): s.cues.append(dict(t=round(t, 3), kind=kind, x=x, dur=dur))
    def spread(s, items, t0, t1, **k):
        n = max(1, len(items)-1)
        for i, o in enumerate(items): s.add(o, t0+(t1-t0)*i/n, **k)
    def puff(s, p, t, r=1, n=5, kind=None):
        if not hasattr(s, '_ball'): s._ball = {}
        kind = kind or s.dust_kind
        if kind not in s._ball: b = M().ball((0, 0, 0), 1, kind, (1, 1, 1), 3, flat=False).obj('puff', (0, 0, 0)); b.location.z = -500; s._ball[kind] = b
        for i in range(n):
            a = i*2*math.pi/n+s.rng.random(); s.puffs.append(dict(o=inst(s._ball[kind], (0, 0, -500)), p=p, t=t, a=a, r=r*s.rng.uniform(.7, 1.2), d=s.rng.uniform(.45, .75)))
    def smoke(s, p, t, n=9, r=.5, rise=5.5):
        s.puff((0, 0, 0), 1e6, n=0, kind='smoke'); os = [inst(s._ball['smoke'], (0, 0, -500)) for _ in range(n)]
        def up(now):
            for i, o in enumerate(os):
                age = ((now-t)*.36+i/n) % 1; alive = now-t > 0 and (now-t)*.36+i/n >= 1
                alive = alive or (now-t > 0 and age < (now-t)*.36)
                o.location = (p[0]+1.5*age**1.5+.15*math.sin(i*2+age*7), p[1]+.5*age, p[2]+rise*age) if alive else (0, 0, -500)
                o.scale = (r*(.35+1.5*age),)*3; o.color = (1, 1, 1, .8*(1-age)**1.3*min(1, age*8))
        s.updaters.append(up)
    def clear_wave(s, items, t0, t1, key, snd='rustle'):
        items = sorted(items, key=key); n = max(1, len(items)-1)
        for i, o in enumerate(items):
            t = t0+(t1-t0)*i/n; big = o.name.startswith(('tree', 'pine', 'palm')); s.pieces.append(dict(o=o, t=-9, d=.1, mode='pop', out=t, h=0, loc=o.location.copy(), rot=o.rotation_euler.copy(), sc=o.scale.copy(), fell=big))
            if big: s.cues.append(dict(t=round(t, 3), kind='treefall', x=o.location.x/14)); s.puff(tuple(o.location), t+.28, .9, 4)
        s.cues.append(dict(t=t0, kind=snd, x=0, dur=t1-t0))

    # -- people
    def worker(s, keys, shirt, hat=None, scale=1.0):
        m = M(); sk = (.6, .36, .22)
        for sg in (-1, 1): m.cyl((.13*sg, 0, 0), (.12*sg, 0, .62), .1, .12, 6, 'cloth', (.07, .055, .05)); m.cyl((.3*sg, 0, 1.12), (.33*sg, .24, .78), .085, .07, 6, 'cloth', shirt); m.ball((.33*sg, .27, .76), .075, 'plain', sk, 1)
        m.cyl((0, 0, .58), (0, 0, 1.22), .25, .22, 8, 'cloth', shirt); m.ball((0, 0, 1.43), .19, 'plain', sk, 2, flat=False)
        m.ball((0, -.03, 1.52), (.2, .2, .16), 'plain', hat or (.1, .05, .03), 2, flat=False); o = m.obj('worker', (0, 0, 0)); o.scale = (scale,)*3
        s.people.append((o, keys, scale, s.rng.random()*6))
    def crew(s, n, stops, shirts, hats=(None,), t0=0.0, scale=1.0):
        """stops: [(t, x, y, radius)] - everyone hurries to the active site, then works around it"""
        for i in range(n):
            keys = []
            for j, (t, x, y, r) in enumerate(stops):
                a = i*2.4+j*1.3; p = (x+r*math.cos(a), y+r*math.sin(a)*.8); t = t+t0+i*.05
                if keys: keys.append((max(keys[-1][0]+.02, t-.6), *keys[-1][1:]))
                keys.append((t, *p))
            s.worker(keys, shirts[i % len(shirts)], hats[i % len(hats)], scale)

    # -- pose everything for time t
    def apply(s, t):
        if s.pathnode: s.pathnode.default_value = t
        if hasattr(s, 'flow'): s.flow.default_value = (t*.35, t*.6, t*.25)
        for p in s.pieces:
            o, k = p['o'], (t-p['t'])/p['d']; gone = p['out'] is not None and t >= p['out']; vis = k > 0 or p['t'] <= 0
            if gone:
                j = (t-p['out'])/(.42 if p.get('fell') else .26); vis = j < 1
                if vis and p.get('fell'): o.rotation_euler = (p['rot'][0]-1.35*j*j, p['rot'][1]+.25*j, p['rot'][2]); o.scale = p['sc']*(1 if j < .7 else 1-(j-.7)/.31)
                elif vis: o.scale = p['sc']*(1-j)
            elif vis:
                k = min(k, 1); o.location = p['loc']; o.scale = p['sc']; o.rotation_euler = p['rot']
                if p['mode'] == 'drop' and k < 1: o.location = p['loc']+Vector((0, 0, p['h']*(1-bounce(k)))); o.scale = p['sc']*min(1, .3+k*2.2)
                elif p['mode'] == 'pop' and k < 1: o.scale = p['sc']*max(.001, back(k))
                elif p['mode'] == 'grow' and k < 1: e = max(.001, back(k, 1)); o.scale = (p['sc'][0], p['sc'][1], p['sc'][2]*e)
                elif p['mode'] == 'rise' and k < 1: o.location = p['loc']-Vector((0, 0, p['h']*(1-back(k, 1))))
            o.hide_render = not vis
        for q in s.puffs:
            k = (t-q['t'])/q['d']; o = q['o']; on = 0 < k < 1; o.hide_render = not on
            if on: e = 1-(1-k)**2; o.location = (q['p'][0]+math.cos(q['a'])*e*1.5*q['r'], q['p'][1]+math.sin(q['a'])*e*1.5*q['r'], q['p'][2]+.25+.7*e); o.scale = (q['r']*(.25+.65*e),)*3; o.color = (1, 1, 1, (1-k)**1.4)
        for o, K, sc, ph in s.people:
            i = max([j for j, a in enumerate(K) if a[0] <= t], default=None); o.hide_render = i is None
            if i is None: continue
            a = K[i]; b = K[i+1] if i+1 < len(K) else a; k = 0 if b is a else (t-a[0])/max(1e-6, b[0]-a[0]); x, y = lerp(a[1], b[1], k), lerp(a[2], b[2], k)
            mv = math.hypot(b[1]-a[1], b[2]-a[2]) > .3; o.location = (x, y, s.floor(x, y)+(abs(math.sin(t*16+ph))*.16 if mv else 0))
            o.rotation_euler = (0, .1*math.sin(t*16+ph), math.atan2(b[2]-a[2], b[1]-a[1])-math.pi/2) if mv else (-.22-.22*math.sin(t*13+ph), 0, ph)
        for u in s.updaters: u(t)
        s._light(t)
    decks = ()
    def floor(s, x, y):
        for x0, x1, y0, y1, z in s.decks:
            if x0 <= x <= x1 and y0 <= y <= y1: return z
        return s.z(x, y)

    # -- light, camera, render settings
    def stage(s, sun=(1, .86, .66), energy=4.6, elev=38, azim=-55, sky=(.45, .62, .95), sky_e=.75, look=(0, 3, 0), dist=95, pitch=41, vfov=30, blur=1.9, yaw=0):
        sc = bpy.context.scene; L = bpy.data.lights.new('sun', 'SUN'); L.angle = math.radians(1.2); s.sun = bpy.data.objects.new('sun', L); sc.collection.objects.link(s.sun); s.sun.rotation_euler = (math.radians(90-elev), 0, math.radians(azim)); s.L0 = (sun, energy, sky, sky_e, elev, azim)
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; s.sky = w.node_tree.nodes['Background']
        c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); sc.collection.objects.link(o); sc.camera = o; c.sensor_fit = 'VERTICAL'; c.lens_unit = 'FOV'; c.angle = math.radians(vfov); c.clip_end = 500
        p, a = math.radians(pitch), math.radians(yaw); d = Vector((-math.sin(a)*math.cos(p), math.cos(a)*math.cos(p), -math.sin(p))); s.cam, s.camd, s.look, s.dist = o, d, Vector(look), dist
        o.location = s.look-d*dist; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.dof.use_dof = True; c.dof.focus_distance = dist; c.dof.aperture_fstop = c.lens/1000/blur
        def push(t): o.location = s.look-d*(dist*(1.03-.06*t/s.T))   # barely visible push-in
        s.updaters.append(push)
    def lamp(s, p, t, e=120, col=(1, .55, .2), r=.25):
        l = bpy.data.lights.new('lamp', 'POINT'); l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); o.location = p; bpy.context.collection.objects.link(o); s.lights.append((l, t, e))
    def _light(s, t):
        k = float(sstep(s.dusk[0], s.dusk[1], t)) if s.dusk else 0; sun, e, sky, se, el, az = s.L0
        s.sun.data.color = mixc(sun, (1, .42, .2), k); s.sun.data.energy = lerp(e, e*.5, k); s.sun.rotation_euler = (math.radians(90-lerp(el, 13, k)), 0, math.radians(lerp(az, az-22, k)))
        s.sky.inputs[0].default_value = (*mixc(sky, (.24, .28, .58), k), 1); s.sky.inputs[1].default_value = lerp(se, se*1.25, k)
        b = MATS['glow'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = lerp(.7, 7, k)
        for l, t0, en in s.lights: l.energy = en*lerp(.12, 1, k)*(1 if t > t0 else 0)*(1+.08*math.sin(t*23+en))

# ---------- buildings: every function schedules its own pieces between t0 and t1 ----------
def frame(x, y, z, rot): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')

def house(W, x, y, rot, w, d, h, t0, t1, wood=(.2, .115, .06), wall=None, roof=('thatch', (.62, .43, .17)), pitch=1.0, stone=(.36, .34, .32), chimney=True, snow=0):
    z = W.z(x, y); X = frame(x, y, z, rot); R = W.rng; T = lambda k: t0+(t1-t0)*k; dark = tuple(c*.55 for c in wood); hw, hd = w/2, d/2; wall = wall or wood
    ring = []
    for a, b, L in (((-hw, -hd), (hw, -hd), w), ((hw, -hd), (hw, hd), d), ((hw, hd), (-hw, hd), w), ((-hw, hd), (-hw, -hd), d)):
        m = M(X); n = int(L/.6)
        for i in range(n+1): k = i/n; m.box((lerp(a[0], b[0], k), lerp(a[1], b[1], k), .1), (R.uniform(.5, .68), R.uniform(.5, .65), R.uniform(.5, .75)), 'stone', jit(R, stone), (R.uniform(-.06, .06), 0, R.uniform(-.2, .2)))
        ring.append(m.obj('found'))
    W.spread(ring, T(0), T(.12), dur=.3, snd='stone', puff=.7)
    m = M(X)
    for i in range(int(w/.35)): m.box((-hw+.18+i*.35, 0, .38), (.33, d-.1, .1), 'wood', jit(R, wood))
    W.add(m.obj('floor'), T(.18), .3, snd='plank')
    posts = [M(X).box((px*hw, py*hd, h/2+.35), (.26, .26, h+.1), 'wood', jit(R, dark)).obj('post') for px in (-1, 0, 1) for py in (-1, 1)]
    W.spread(posts, T(.22), T(.36), dur=.3, snd='wood')
    top = h+.4; rh = hd*pitch
    pl = [M(X).beam((-hw-.3, sy*hd, top), (hw+.3, sy*hd, top), .24, col=dark).obj('plate') for sy in (-1, 1)]; W.spread(pl, T(.38), T(.42), snd='wood')
    walls = []
    for ax, sg, L in (('x', -1, w), ('y', 1, d), ('x', 1, w), ('y', -1, d)):
        half = 2 if L > 3 else 1
        for q in range(half):
            m = M(X); n = max(3, int(L/half/.3))
            for i in range(n):
                u = -L/2+(q+(i+.5)/n)*L/half; ph = h
                if ax == 'y': ph = h+max(0, (1-abs(u)/hd))*rh
                c = jit(R, wall, .14); door = ax == 'x' and sg < 0 and abs(u-.0) < .55
                if door: continue
                p = (u, sg*hd, .35+ph/2) if ax == 'x' else (sg*hw, u, .35+ph/2); sz = (L/half/n*.97, .12, ph) if ax == 'x' else (.12, L/half/n*.97, ph); m.box(p, sz, 'wood', c)
            for uu in ((q+.5)*L/half-L/2,):
                if L > 3 and h > 1.5:
                    p = (uu, sg*(hd+.07), h*.62+.35) if ax == 'x' else (sg*(hw+.07), uu, h*.62+.35); f = (.8, .1, .85) if ax == 'x' else (.1, .8, .85); g = (.6, .14, .65) if ax == 'x' else (.14, .6, .65); b = (.07, .17, .7) if ax == 'x' else (.17, .07, .7)
                    m.box(p, f, 'wood', dark); m.box(p, g, 'glow', (1, .6, .22)); m.box(p, b, 'wood', dark)
            if ax == 'x' and sg < 0 and q == 0: m.box((0, -hd-.02, 1.25), (1.0, .1, 1.8), 'wood', dark); m.box((.3, -hd-.09, 1.2), (.08, .06, .08), 'plain', (.6, .45, .1))
            walls.append(m.obj('wall'))
    W.spread(walls, T(.45), T(.64), dur=.32, mode='grow', snd='plank')
    raf = []
    for i in range(5):
        u = -hw-.25+(w+.5)*i/4; m = M(X)
        for sy in (-1, 1): m.beam((u, sy*(hd+.5), top-.5*pitch), (u, -sy*.22, top+rh+.22*pitch), .15, col=dark)
        raf.append(m.obj('rafter'))
    W.spread(raf, T(.66), T(.76), snd='wood'); kind, rc = roof; rows = []; nr = 5 if kind == 'thatch' else 7; ang = math.atan(pitch); sl = math.hypot(hd+.5, (hd+.5)*pitch)
    for i in range(nr):
        m = M(X)
        for sy in (-1, 1):
            k = (i+.5)/nr; yy = sy*(hd+.5)*(1-k); zz = top-.5*pitch+(hd+.5)*pitch*k+.14; n = int(w/(.24 if kind == 'thatch' else .42))+3
            for j in range(n):
                u = -hw-.45+(w+.9)*(j+.5)/n; c = jit(R, rc, .22)
                if kind == 'thatch': m.box((u, yy, zz+R.uniform(-.03, .05)), ((w+.9)/n*1.05, sl/nr*1.35, .3), 'thatch', c, (-sy*ang+sy*.1, R.uniform(-.05, .05), 0))
                else: m.box((u, yy, zz), ((w+.9)/n*.94, sl/nr*1.25, .09), kind, c, (-sy*ang+sy*.13, 0, 0))
            if snow > 0: m.box((0, yy, zz+.16), (w+.85, sl/nr*1.16, .2), 'snow', (.88, .92, .98), (-sy*ang, 0, 0))
        rows.append(m.obj('roof'))
    W.spread(rows, T(.78), T(.95), dur=.28, snd='thatch' if kind == 'thatch' else 'plank', h=2.5)
    W.add(M(X).beam((-hw-.5, 0, top+rh+.2), (hw+.5, 0, top+rh+.2), .3, col=(.88, .92, .98) if snow else dark, mat='snow' if snow else 'wood').obj('ridge'), T(.98), snd='wood', puff=.8)
    if chimney:
        m = M(X); cx, cy = hw*.5, hd*.35; b = top+rh*.45
        for i in range(6): m.box((cx, cy, b+i*.32), (.72, .72, .31), 'stone', jit(R, stone), (0, 0, R.uniform(-.05, .05)))
        m.box((cx, cy, b+1.9), (.9, .9, .14), 'stone', stone); o = m.obj('chimney'); W.add(o, T(1), snd='stone'); p = X@Vector((cx, cy, b+2)); W.smoke(p, T(1)+.15)
    W.lamp(X@Vector((0, -hd-1.1, 1.7)), T(1), 90); W.keep.append((x, y, max(w, d)*.62))

def round_tower(W, x, y, r0, r1, h, t0, t1, courses, col, z=None, windows=(), dust=.8, h_drop=5, block=.75):
    z = W.z(x, y)-.2 if z is None else z; R = W.rng; os = []; ch = h/courses
    for i in range(courses):
        k = (i+.5)/courses; r = lerp(r0, r1, k); m = M(frame(x, y, z+i*ch, 0)); n = max(8, int(2*math.pi*r/block)); c = col(i, k) if callable(col) else col
        for j in range(n):
            a = (j+.5*(i % 2))*2*math.pi/n; m.box((math.cos(a)*(r-.16), math.sin(a)*(r-.16), ch/2), (.36, 2*math.pi*r/n*.985, ch*.97), 'stone', jit(R, c, .1), (0, 0, a))
        m.cyl((0, 0, 0), (0, 0, ch), r-.24, r-.24, 16, 'stone', tuple(v*.35 for v in c))
        for wi, a in windows:
            if wi == i: m.box((math.cos(a)*(r+.02), math.sin(a)*(r+.02), ch*.5), (.14, .62, ch*.95), 'wood', (.06, .04, .03), (0, 0, a)); m.box((math.cos(a)*(r+.06), math.sin(a)*(r+.06), ch*.5), (.12, .4, ch*.75), 'glow', (1, .6, .22), (0, 0, a))
        os.append(m.obj('course'))
    W.spread(os, t0, t1, dur=.3, snd='stone', h=h_drop); W.puff((x, y, z+.3), t0, r0*.8, 7); W.keep.append((x, y, r0*1.25)); return z+h

def cone_roof(W, x, y, z, r, h, t, col, mat='plain', snow=0, flag=None):
    m = M(frame(x, y, z, 0)); R = W.rng; rows = 7
    for i in range(rows):
        k0, k1 = i/rows, (i+1.25)/rows; n = 18
        for j in range(n):
            a0, a1 = (j+.5*(i % 2))*2*math.pi/n, (j+1+.5*(i % 2))*2*math.pi/n; ra, rb = r*(1-k0)+.05, max(.01, r*(1-min(1, k1))); c = (.88, .92, .98) if snow and vnoise(a0*1.6, i*.45, int(x*7+y*3) % 97) < snow+.12*(i < 1) else jit(R, col, .15)
            m.raw([(ra*math.cos(a0), ra*math.sin(a0), h*k0-.02), (ra*math.cos(a1), ra*math.sin(a1), h*k0-.02), (rb*math.cos(a1), rb*math.sin(a1), h*min(1, k1)), (rb*math.cos(a0), rb*math.sin(a0), h*min(1, k1))], [(0, 1, 2, 3)], 'snow' if c[0] > .8 else mat, c)
    m.cyl((0, 0, -.05), (0, 0, .02), r, r, 18, 'wood', (.08, .05, .03)); W.add(m.obj('cone'), t, .4, snd='thud', h=5, puff=1)
    if flag:
        p = Vector((x, y, z+h)); o = M().cyl((0, 0, 0), (0, 0, 1.7), .05, .05, 5, 'wood', (.1, .07, .05)).obj('pole', (0, 0, 0)); o.location = p; W.add(o, t+.3, .2, 'grow')
        V = [(.05+.17*i, 0, 1.65-s*(.8-.04*i)) for i in range(9) for s in (0, 1)]; f = M().raw(V, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(8)], 'cloth', flag).obj('flag', (0, 0, 0)); f.location = p; W.add(f, t+.45, .25, 'pop', snd='flag'); base = np.array(V)
        def wave(now, f=f, base=base):
            v = base.copy(); v[:, 1] = .2*np.sin(now*9-v[:, 0]*4)*v[:, 0]; f.data.vertices.foreach_set('co', v.astype(np.float32).ravel()); f.data.update()
        W.updaters.append(wave)

def stone_wall(W, a, b, h, th, t0, t1, col, snow=0, chunk=1.5, snd='stone'):
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b-a).length; n = max(1, round(L/chunk)); R = W.rng; os = []; rot = math.degrees(math.atan2(b.y-a.y, b.x-a.x)); cw = L/n
    for i in range(n):
        p = a.lerp(b, (i+.5)/n); m = M(frame(p.x, p.y, W.z(p.x, p.y)-.4, rot)); rows = int((h+.4)/.42)
        for r in range(rows):
            for q in range(3):
                w = cw/2; u = -cw/2+(q+.0 if r % 2 else q-.0)*w/1.5+w/3; m.box((u, 0, (r+.5)*.42), (w/1.5*.97, th*(1+R.uniform(-.02, .05)), .41), 'stone', jit(R, col, .16))
        zt = rows*.42; m.box((0, 0, zt+.06), (cw, th*1.18, .14), 'stone', jit(R, col, .08))
        for u in (-cw/4,): m.box((u, -th*.42, zt+.45), (cw*.48, .3, .7), 'stone', jit(R, col)); 
        if snow: m.box((0, .08, zt+.17), (cw, th*.8, .12), 'snow', (.88, .92, .98)); m.box((-cw/4, -th*.42, zt+.84), (cw*.5, .34, .1), 'snow', (.88, .92, .98))
        os.append(m.obj('rampart'))
    W.spread(os, t0, t1, dur=.32, mode='rise', h=h+1, snd=snd, puff=.8)

def dock(W, a, b, z, w, t0, t1, wood=(.3, .19, .1), snow=0):
    a, b = Vector((*a, z)), Vector((*b, z)); d = (b-a).normalized(); s = Vector((-d.y, d.x, 0)); L = (b-a).length; R = W.rng; n = int(L/.36); posts = []
    for i in range(int(L/2.2)+1):
        p = a+d*min(L-.15, i*2.2+.15); m = M()
        for sg in (-1, 1): m.cyl(p+s*sg*w/2-Vector((0, 0, 2.6)), p+s*sg*w/2+Vector((0, 0, .55)), .17, .15, 8, 'wood', jit(R, tuple(c*.6 for c in wood)))
        m.beam(p-s*w/2-Vector((0, 0, .15)), p+s*w/2-Vector((0, 0, .15)), .2, col=tuple(c*.6 for c in wood)); posts.append(m.obj('pile'))
    W.spread(posts, t0, lerp(t0, t1, .7), dur=.3, snd='thud'); pk = []
    rot = math.atan2(d.y, d.x)
    for i in range(0, n, 2):
        m = M()
        for j in (i, i+1): p = a+d*(j+.5)*L/n; m.box(p, (L/n*.92, w+R.uniform(-.1, .22), .12), 'snow' if R.random() < snow else 'wood', jit(R, wood if not snow else (.42, .36, .32), .2), (0, 0, rot+R.uniform(-.03, .03)))
        pk.append(m.obj('plank'))
    W.spread(pk, lerp(t0, t1, .15), t1, dur=.24, snd='plank', h=2)

def fence(W, pts, t0, t1, col=(.24, .15, .08), h=.9):
    os = []; R = W.rng
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.dist((ax, ay), (bx, by))/1.5))
        for i in range(n):
            p, q = [(lerp(ax, bx, k), lerp(ay, by, k)) for k in (i/n, (i+1)/n)]; za, zb = W.z(*p), W.z(*q); m = M(); m.cyl((*p, za-.2), (*p, za+h), .09, .08, 6, 'wood', jit(R, col))
            for zz in (.4, .72): m.beam((*p, za+zz*h/.9), (*q, zb+zz*h/.9+R.uniform(-.05, .05)), .08, .11, col=jit(R, col))
            os.append(m.obj('fence'))
    W.spread(os, t0, t1, dur=.22, mode='rise', h=1.2, snd='tick')

def props(W, x, y, t, kind='mix', rot=0):
    R = W.rng; z = W.floor(x, y); m = M(frame(x, y, z, rot)); c = (.27, .16, .08)
    if kind in ('mix', 'barrel'):
        for px, py in ((0, 0), (.62, .12)):
            m.cyl((px, py, 0), (px, py, .42), .24, .3, 10, 'wood', c); m.cyl((px, py, .42), (px, py, .85), .3, .24, 10, 'wood', c)
            for zz in (.18, .62): m.cyl((px, py, zz), (px, py, zz+.07), .3, .3, 10, 'plain', (.05, .05, .055))
    if kind in ('mix', 'crate'): m.box((-.75, .1, .32), (.64, .64, .64), 'wood', (.36, .24, .13), (0, 0, .2)); m.box((-.75, .1, .8), (.46, .46, .4), 'wood', (.32, .2, .1), (0, 0, .7))
    if kind == 'logs':
        for i, (a, b) in enumerate(((-.42, .2), (0, .2), (.42, .2), (-.2, .55), (.2, .55), (0, .9))): m.cyl((-1.3, a, b), (1.3+R.uniform(-.15, .15), a, b), .21, .21, 8, 'wood', jit(R, (.2, .12, .065)))
    if kind == 'stones':
        for i in range(12): m.box((R.uniform(-.8, .8), R.uniform(-.6, .6), .18+.3*(i > 7)), (.5, .4, .34), 'stone', jit(R, (.4, .38, .36)), (0, 0, R.random()*3))
    if kind == 'fire':
        for i in range(8): a = i*math.pi/4; m.box((.55*math.cos(a), .55*math.sin(a), .1), (.28, .28, .25), 'stone', (.2, .19, .18), (0, 0, a))
        for i in range(4): a = i*1.6; m.beam((.4*math.cos(a), .4*math.sin(a), .1), (0, 0, .5), .12, col=(.08, .04, .02))
        W.lamp((x, y, z+.9), t, 160, (1, .42, .1)); f = M(frame(x, y, z, 0)); [f.cyl((.1*math.cos(i*2), .1*math.sin(i*2), .15), (.03*i, 0, .8+.25*(i % 2)), .19, .01, 6, 'glow', (1, .28+.1*i, .03)) for i in range(4)]; W.add(f.obj('flame'), t+.1, .2, 'pop', snd='fire'); W.smoke((x, y, z+1), t+.2, 7, .32, 4)
    return W.add(m.obj('prop'), t, .26, 'drop', snd='tick', h=2)

def boat(W, x, y, rot, t0, t1, sail=((.85, .8, .7), (.65, .08, .06)), L=4.6, come=(-6, -14), z=0):
    m = M(); n = 11; V = []; F = []; C = []
    for i in range(n):
        u = -1+2*i/(n-1); w = .95*(1-abs(u)**2.6); keel = -.35+.55*abs(u)**3; top = .62+.75*abs(u)**3
        V += [(u*L/2, -w, top), (u*L/2, -w*.62, keel+.25), (u*L/2, 0, keel), (u*L/2, w*.62, keel+.25), (u*L/2, w, top), (u*L/2, 0, keel+.42)]
    for i in range(n-1):
        for j in range(4): F.append((6*i+j, 6*i+j+1, 6*i+j+7, 6*i+j+6))
        F += [(6*i, 6*i+5, 6*i+11, 6*i+6), (6*i+4, 6*i+5, 6*i+11, 6*i+10)]
    C = [(.24, .13, .065) if i % 6 in (1, 2, 3) else (.42, .25, .12) for i in range(6*n)]; m.raw(V, F, 'wood', C); m.cyl((0, 0, 0), (0, 0, 4.1), .08, .06, 7, 'wood', (.14, .08, .05)); m.beam((0, -1.4, 3.6), (0, 1.4, 3.6), .09, col=(.14, .08, .05))
    st = 6
    for i in range(st):
        ya, yb = -1.35+2.7*i/st, -1.35+2.7*(i+1)/st; S = [(.12+.5*math.sin(math.pi*k/6), yy, 3.6-2.5*k/6) for k in range(7) for yy in (ya, yb)]; m.raw(S, [(2*k, 2*k+1, 2*k+3, 2*k+2) for k in range(6)], 'cloth', sail[i % 2])
    o = m.obj('boat', (0, 0, 0)); W.cue(t0, 'splash', x/14, t1-t0)
    def mv(t):
        o.hide_render = t < t0; k = min(1, max(0, (t-t0)/(t1-t0))); k = 1-(1-k)**3; o.location = (x+come[0]*(1-k), y+come[1]*(1-k), z+.05*math.sin(t*2.4+x)); o.rotation_euler = (.05*math.sin(t*2+y), .03*math.sin(t*1.7), math.radians(rot))
    W.updaters.append(mv)

def scatter(W, protos, pts, smin=.8, smax=1.25, sink=.05):
    return [inst(W.rng.choice(protos), (x, y, W.z(x, y)-sink), W.rng.uniform(smin, smax), W.rng.random()*6.3) for x, y in pts]

def poisson(W, n, xr, yr, dmin, ok, tries=40):
    out = []
    for _ in range(n*tries):
        x, y = W.rng.uniform(*xr), W.rng.uniform(*yr)
        if all((x-a)**2+(y-b)**2 > dmin*dmin for a, b in out) and ok(x, y): out.append((x, y))
        if len(out) >= n: break
    return out
