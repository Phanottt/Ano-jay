"""Build worker.glb / worker.obj from the four reference renders in ../refs.
Units while modelling are reference-image pixels; X = character's left, Y = up, Z = forward."""
import json, math, struct, io, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
REF = {n: np.array(Image.open(ROOT/'refs'/f'{n}.jpg').convert('RGB'), float) for n in ('front','back','left','right')}
CX, GROUND, Z0, Z0L = 336, 1344, 330, 346
SCALE = 1.80 / (GROUND - 357)
rng = np.random.default_rng(7)

# ---------- occlusion clean-up: side views for parts hidden behind arm / hand / headband ----------
def fill_rows(img, ys, xa, xb, src):
    """Replace columns xa(y)..xb(y) with the strip beside them (keeps horizontal stripes)."""
    for y in range(*ys):
        a, b, s = int(xa(y)), int(xb(y)), int(src(y))
        n = b - a
        strip = img[y, s:s+34]
        xs = np.linspace(0, len(strip)-1, n)
        img[y, a:b] = np.stack([np.interp(xs, np.arange(len(strip)), strip[:, c]) for c in range(3)], 1)
ramp = lambda pts: (lambda y: np.interp(y, [p[0] for p in pts], [p[1] for p in pts]))
CLEAN = {k: v.copy() for k, v in REF.items()}
r, l = CLEAN['right'], CLEAN['left']
fill_rows(r, (522, 815), ramp([(522,285),(545,263),(815,265)]), ramp([(522,325),(545,352),(600,362),(700,336),(815,333)]), ramp([(522,330),(545,358),(600,368),(700,342),(815,340)]))
fill_rows(l, (522, 880), ramp([(522,350),(545,334),(815,345)]), ramp([(522,385),(545,418),(600,428),(815,438)]), ramp([(522,320),(600,310),(815,322)]))
fill_rows(r, (815, 975), lambda y: 264, lambda y: 336, lambda y: 340)
fill_rows(l, (815, 975), lambda y: 340, lambda y: 440, lambda y: 304)
fill_rows(r, (355, 415), lambda y: 315, lambda y: 335, lambda y: 338)
fill_rows(l, (355, 415), lambda y: 342, lambda y: 368, lambda y: 326)

# ---------- geometry ----------
parts = []
def superring(cx, cz, rx, rz, n, e, twist):
    t = np.linspace(0, 2*math.pi, n, endpoint=False) + twist
    c, s = np.cos(t), np.sin(t)
    return np.stack([cx + rx*np.sign(s)*np.abs(s)**(2/e), cz + rz*np.sign(c)*np.abs(c)**(2/e)], 1)

def loft(name, rows, n=16, e=2.4, jitter=0.025, opts=None):
    """rows: (img_y, front_x0, front_x1, side_z0, side_z1) in front / right-view pixels."""
    rings = []
    for i, (y, x0, x1, z0, z1) in enumerate(rows):
        pts = superring((x0+x1)/2-CX, (z0+z1)/2-Z0, (x1-x0)/2, (z1-z0)/2, n, e, 0)
        c = pts.mean(0)
        if 0 < i < len(rows)-1:
            pts = c + (pts-c) * (1 + rng.uniform(-jitter, jitter, (n,1)))
        rings.append(np.stack([pts[:,0], np.full(n, GROUND-y, float), pts[:,1]], 1))
    rings = np.array(rings)
    # ordered bottom -> top, closed with a centre point at each end
    if rings[0,0,1] > rings[-1,0,1]: rings = rings[::-1]
    cap0 = np.repeat(rings[0].mean(0)[None,None], n, 1); cap1 = np.repeat(rings[-1].mean(0)[None,None], n, 1)
    g = np.concatenate([cap0, rings, cap1])
    g = np.concatenate([g, g[:, :1]], 1)          # duplicate seam column for UVs
    parts.append(dict(name=name, grid=g, **(opts or {})))

def dense(rows, step=26):
    out = [rows[0]]
    for a, b in zip(rows, rows[1:]):
        k = max(1, int(round(abs(b[0]-a[0])/step)))
        out += [tuple(np.array(a)+(np.array(b)-a)*i/k) for i in range(1, k+1)]
    return out

def mirror_x(rows): return [(y, 2*CX-x1, 2*CX-x0, z0, z1) for y,x0,x1,z0,z1 in rows]

# head: traced from the two profile photos. Columns: img_y, front outline, face surface, back of head, half width
PROFILE = [(385,376,372,276,34),(395,378,374,272,37),(405,377,376,273,38),(412,378,377,274,38),(416,381.5,377,274,38),
    (420,380,377,275,38),(425,379.5,377.5,276,38),(430,383.5,378,277,38),(436,387,378.5,279,37.5),(440,390,379,280,37),
    (443,393.5,379,281,36.5),(446,394.5,379,282,36.5),(449,392,379.5,284,36),(451,388,380,285,35.5),(454,386.5,380,287,35),
    (457,390,380,288,34.5),(460,389,379.5,289,34),(464,386.5,379,291,33),(468,389.5,379,291,32),(470,390,378.5,292,32),
    (473,387,378,292,31),(476,383,377,291,30.5),(482,384,376,291,29),(486,383,374,291,27.5),(489,378,370,291,27),
    (492,371,362,290,28),(496,356,355,290,28),(505,353,353,291,28),(515,350,350,292,28)]
def head_ring(y, front, face, back, w, e=2.3):
    # how far each feature spreads sideways from the centre line (px of |x| -> share of the protrusion)
    if y <= 421:   fx, fv = [0,14,24,32], [1,.9,.5,0]          # brow
    elif y < 453:  fx, fv = [0,4,8,13], [1,.7,.25,0]           # nose
    elif y < 475:  fx, fv = [0,5,10,17], [1,.9,.6,0]           # lips
    else:          fx, fv = [0,9,15,22], [1,.9,.55,0]          # chin
    cz, rzf = (back+face)/2 - Z0, (face-back)/2
    half = np.array([0,.11,.22,.37,.55,.73,.89,1.0])
    xs = np.concatenate([-half[::-1], half[1:]]) * w
    zf = cz + rzf*np.clip(1-np.abs(xs/w)**e, 0, 1)**(1/e) + (front-face)*np.interp(np.abs(xs), fx, fv)
    t = np.linspace(math.pi/2, 3*math.pi/2, 11)[1:-1]
    xb = w*np.sign(np.sin(t))*np.abs(np.sin(t))**(2/e)
    zb = cz + rzf*np.sign(np.cos(t))*np.abs(np.cos(t))**(2/e)
    x, z = np.concatenate([xs, xb]), np.concatenate([zf, zb])
    return np.stack([x, np.full(len(x), GROUND-y, float), z], 1)
head_grid = np.array([head_ring(*r) for r in PROFILE[::-1]])
head_grid = np.concatenate([np.repeat(head_grid[0].mean(0)[None,None], head_grid.shape[1], 1), head_grid,
                            np.repeat(head_grid[-1].mean(0)[None,None], head_grid.shape[1], 1)])
head_grid = np.roll(head_grid, -19, 1)        # texture seam at the back of the head
parts.append(dict(name='head', grid=np.concatenate([head_grid, head_grid[:, :1]], 1), kind='head'))
loft('cap', dense([(413,296,376,271,383),(397,296,376,270,390),(382,299,373,275,383),(369,308,364,290,370),(360,322,350,312,350)], 12), n=16, e=2.1, opts=dict(kind='head'))
loft('torso', dense([(812,237,436,257,423),(760,237,435,255,422),(700,238,433,258,417),(650,239,432,258,412),(600,240,432,255,404),
    (560,241,432,261,390),(538,245,428,267,378),(522,266,410,274,365),(508,298,374,285,356),(494,301,371,287,357)], 30), n=22, e=3.2, opts=dict(kind='torso'))
loft('hips', dense([(912,262,410,285,385),(885,234,437,267,406),(840,238,434,263,409),(790,243,429,264,406)], 25), n=20, e=2.8, opts=dict(kind='hips'))
leg = [(870,234,335,268,402),(940,229,327,272,394),(1000,230,318,276,386),(1060,231,306,278,379),(1100,229,302,275,373),
       (1140,229,302,271,369),(1200,226,301,265,363),(1235,216,304,261,365),(1262,219,298,257,367),(1288,224,291,255,364)]
legL = [(870,337,438,268,402),(940,345,443,272,394),(1000,353,441,276,386),(1060,359,442,278,379),(1100,368,444,275,373),
       (1140,370,445,271,369),(1200,372,449,265,363),(1235,369,457,261,365),(1262,374,453,257,367),(1288,382,448,255,364)]
loft('leg_R', dense(leg, 32), n=14, e=2.5, jitter=.035, opts=dict(kind='hips'))
loft('leg_L', dense(legL, 32), n=14, e=2.5, jitter=.035, opts=dict(kind='hips'))
boot = [(1343,221,285,260,425),(1336,217,289,256,434),(1322,218,289,258,434),(1311,221,288,260,423),(1298,226,287,263,392),(1284,229,285,268,370),(1272,234,280,278,352)]
loft('boot_R', boot, n=16, e=3.0, jitter=.015)
loft('boot_L', mirror_x(boot), n=16, e=3.0, jitter=.015)

# arms: (y, x0, x1, z0, z1); side view of the arm sits a little lower than the front view
arm = [(528,240,276,285,330),(545,222,272,266,350),(575,208,258,262,357),(600,198,247,262,358),(660,175,229,266,345),
       (720,145,203,268,335),(780,118,170,268,333),(842,90,141,269,331)]
arm_side_y = ramp([(528,530),(842,869),(925,966)])
hand = [(838,95,119,278,318),(852,88,118,270,324),(870,78,118,268,327),(884,77,110,270,326),(893,77,96,272,322)]
fingers = [([(83,884,278),(79,905,279),(90,921,280)],7.5), ([(84,884,292),(79,908,293),(91,926,294)],8),
           ([(85,884,306),(81,906,307),(92,922,308)],7.5), ([(87,884,319),(83,901,320),(91,914,320)],6.5),
           ([(108,858,322),(110,880,330),(104,897,332)],8)]
for side, m in (('R', False), ('L', True)):
    f = mirror_x if m else (lambda v: v)
    opt = dict(kind='arm', side_y=arm_side_y)
    loft('arm_'+side, dense(f(arm), 30), n=12, e=2.3, jitter=.03, opts=opt)
    loft('hand_'+side, f(hand), n=12, e=2.6, jitter=.02, opts=opt)
    for i, (path, rad) in enumerate(fingers):
        rows = [(y, x-rad, x+rad, z-rad, z+rad) for x,y,z in path]
        last = rows[-1]; rows.append((last[0]+5, last[1]+4, last[2]-4, last[3]+4, last[4]-4))
        loft(f'finger_{side}{i}', f(rows), n=6, e=2, jitter=0, opts=opt)

def sheet(name, rings, **opts):
    g = np.array(rings, float)
    g = np.concatenate([np.repeat(g[0].mean(0)[None,None], g.shape[1], 1), g, np.repeat(g[-1].mean(0)[None,None], g.shape[1], 1)])
    parts.append(dict(name=name, grid=np.concatenate([g, g[:, :1]], 1), **opts))

# cap edge is higher at the front than at the back; the collar is higher at the back
def slope(name, ymin, ymax, front_y, back_y):
    g = next(q for q in parts if q['name'] == name)['grid']
    z = g[..., 2]; y = GROUND - g[..., 1]
    t = np.clip((z - z.min())/(z.max() - z.min()), 0, 1)
    k = np.clip((y - ymin)/(ymax - ymin), 0, 1)
    g[..., 1] = GROUND - (y + k*(front_y + (back_y-front_y)*(1-t) - ymax))
slope('cap', 397, 413, 409, 430)
slope('torso', 522, 494, 503, 489)
# cap brim
t = np.linspace(-math.pi/2, math.pi/2, 11)
def brim(top):          # slopes down from the cap to the tip, sides hang a little lower
    side = [abs(math.sin(a))**1.5 for a in t]
    outer = [(38*math.sin(a), GROUND-((404 if top else 410) + 8*k), 36+54*max(math.cos(a),0)**.7) for a, k in zip(t, side)]
    inner = [(35*math.sin(a), GROUND-((393 if top else 413) + 6*k), 24+18*math.cos(a)) for a, k in zip(t[::-1], side[::-1])]
    return outer + inner
sheet('brim', [brim(False), brim(True)], kind='head', flat=(24,22,22))
# ear defenders: rounded-square cups, black cushions, flat strap running down over each cup (sizes from the photos)
def cup_ring(x, sy, sz, n=20, e=3.4):
    a = np.linspace(0, 2*math.pi, n, endpoint=False)
    c, s_ = np.cos(a), np.sin(a)
    y = GROUND-434 + 24.5*sy*np.sign(s_)*np.abs(s_)**(2/e)
    z = -6 + 18*sz*np.sign(c)*np.abs(c)**(2/e) * np.where(s_ < 0, .93, 1.0)   # slightly narrower at the bottom
    return np.stack([np.full(n, x, float), y, z], 1)
for side, s in (('R',-1), ('L',1)):
    sheet('muffpad_'+side, [cup_ring(s*x, k, k) for x, k in ((34,.86),(36,1.02),(40,1.05),(42,.9))], kind='head', flat=(27,26,26))
    sheet('muff_'+side, [cup_ring(s*x, ky, kz) for x, ky, kz in
        ((41,.94,.94),(43,1,1),(49,1,1),(52.5,.92,.9),(54,.76,.72),(54.4,.45,.4))], kind='head', flat=(170,34,32))
half = [(56.5,440),(57.5,432),(57.5,418),(55,404),(50,390),(41,374),(28,362.5),(14,357),(0,355.5)]
band = [(-x, GROUND-y) for x, y in half] + [(x, GROUND-y) for x, y in half[-2::-1]]
def strap(name, path, thick, width, colour):
    rings = []
    for i, (x, y) in enumerate(path):
        a, b = np.array(path[max(i-1,0)]), np.array(path[min(i+1,len(path)-1)])
        d = (b-a)/np.linalg.norm(b-a); nx, ny = -d[1], d[0]
        rings.append([(x+nx*thick*u, y+ny*thick*u, -7+width*v) for u, v in ((-1,-.7),(-1,.7),(-.6,1),(.6,1),(1,.7),(1,-.7),(.6,-1),(-.6,-1))])
    sheet(name, rings, kind='head', flat=colour)
strap('headband', band, 2.4, 6.2, (46,44,42))
for side, s in (('R',-1), ('L',1)):         # the buckle at the end of the strap
    strap('buckle_'+side, [(s*57.6, GROUND-y) for y in (441,437,428,424)], 2.9, 7.0, (36,34,33))

# ---------- normals (outward) ----------
def grid_normals(g):
    du = np.roll(g[:, :-1], -1, 1) - np.roll(g[:, :-1], 1, 1)
    dv = np.empty_like(du); G = g[:, :-1]
    dv[1:-1] = G[2:] - G[:-2]; dv[0] = G[1]-G[0]; dv[-1] = G[-1]-G[-2]
    n = np.cross(du, dv)
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
    n[0] = (0,-1,0); n[-1] = (0,1,0)
    cen = G.mean(1, keepdims=True)
    if np.sum(n[1:-1]*(G-cen)[1:-1]) < 0: n[1:-1] *= -1
    return np.concatenate([n, n[:, :1]], 1)

# ---------- bake one texture atlas from the four views ----------
def sample(img, u, v):
    h, w, _ = img.shape
    u = np.clip(u, 0, w-1.001); v = np.clip(v, 0, h-1.001)
    x, y = u.astype(int), v.astype(int); fx, fy = (u-x)[...,None], (v-y)[...,None]
    return (img[y,x]*(1-fx)*(1-fy) + img[y,x+1]*fx*(1-fy) + img[y+1,x]*(1-fx)*fy + img[y+1,x+1]*fx*fy)

def row_limits(p):
    g = p['grid'][1:-1]; o = np.argsort(g[:, :, 1].mean(1)); g = g[o]
    ys = g[:, :, 1].mean(1)
    return ys, g[:,:,0].min(1), g[:,:,0].max(1), g[:,:,2].min(1), g[:,:,2].max(1)

# sleeve + hand outlines in the side views: (img_y, px0, px1)
SIDE_ARM = {'right': [(522,292,322),(545,272,342),(575,266,352),(600,265,354),(700,271,332),(840,272,328),(866,272,327),(900,270,328),(935,272,322),(962,284,316)],
            'left':  [(522,372,402),(545,358,410),(575,343,418),(600,340,421),(700,366,430),(840,377,432),(866,381,430),(900,376,435),(935,390,428),(962,394,416)]}
def outline(view, iy):
    t = np.array(SIDE_ARM[view], float)
    return np.interp(iy, t[:,0], t[:,1]), np.interp(iy, t[:,0], t[:,2])

def bake(p, W, H):
    g = p['grid']; nr, nc = g.shape[:2]
    n = grid_normals(g)
    uu, vv = np.meshgrid((np.arange(W))/(W-1)*(nc-1), (np.arange(H))/(H-1)*(nr-1))
    i, j = np.minimum(vv.astype(int), nr-2), np.minimum(uu.astype(int), nc-2)
    fv, fu = (vv-i)[...,None], (uu-j)[...,None]
    lerp = lambda a: (a[i,j]*(1-fu)*(1-fv) + a[i,j+1]*fu*(1-fv) + a[i+1,j]*(1-fu)*fv + a[i+1,j+1]*fu*fv)
    P, N = lerp(g), lerp(n)
    if p.get('flat'):
        return np.array(p['flat'], float) * (1.0 + .45*N[...,1] + .15*N[...,2])[...,None]
    if p['name'].startswith('finger'):       # too thin to project: skin tone measured from the photos, shaded by facing
        skin = np.median(REF['right'][880:915, 280:315].reshape(-1,3), 0)
        return skin * (.86 + .16*np.clip(N[...,2]*.6 - np.abs(N[...,0])*.2 + N[...,1]*.4, -.6, 1))[...,None]
    X, Y, Z = P[...,0], P[...,1], P[...,2]
    ys, x0, x1, z0, z1 = row_limits(p)
    m = {'arm':6.0,'hand':6.0,'head':5.0,'finger':3.0}.get(p['name'].split('_')[0], 3.0)
    def clampto(v, lo, hi):
        a, b = np.interp(Y, ys, lo)+m, np.interp(Y, ys, hi)-m
        mid = (a+b)/2
        return np.clip(v, np.minimum(a,mid), np.maximum(b,mid))
    Xc, Zc = clampto(X, x0, x1), clampto(Z, z0, z1)
    if p['name'] == 'head':
        m = 3.0; Zc = clampto(Z, z0, z1)
    Yc = np.clip(Y, ys.min()+2, ys.max()-2) if p['name'] not in ('hips','head') else Y
    iy = GROUND - Yc
    Xf = Xc
    if p['name'].startswith('arm'):      # keep sleeve samples off the vest
        vest = np.where(iy < 815, np.interp(iy, [505,522,538,600,815], [45,80,97,101,103]), 0)
        Xf = np.sign(x0.mean())*np.maximum(np.abs(Xc), vest)
    sy = p['side_y'](iy) if 'side_y' in p else iy
    src = CLEAN if p.get('kind') in ('torso','hips','head') else REF
    cols = [sample(REF['front'], CX+Xf, iy), sample(REF['back'], CX-Xf, iy-1),
            sample(src['right'], Z0+Zc, sy), sample(src['left'], (350 if p['name'] == 'head' else Z0L)-Zc, sy+2 if p['name'] == 'head' else sy-1)]
    if p.get('kind') == 'arm':            # stretch each row of the sleeve/hand onto its outline in the side photos
        zl, zh = np.interp(Y, ys, z0), np.interp(Y, ys, z1)
        if p['name'].startswith(('hand','finger')):
            zl, zh = -62.0 + 0*Y, 0.0 + 0*Y
        t = np.clip((Z - zl)/np.maximum(zh - zl, 1), 0.04, 0.96)
        a, b = outline('right', sy); cols[2] = sample(REF['right'], a + t*(b-a), sy)
        a, b = outline('left', sy);  cols[3] = sample(REF['left'], b - t*(b-a), sy-1)
    if p['name'].startswith(('hips','leg')):   # the hand covers this area in the side photos
        k = np.clip((iy-790)/20, 0, 1) * np.clip((1000-iy)/35, 0, 1)
        sx = np.where(X > 0, 1.0, -1.0)
        alt = sample(REF['front'], CX + sx*(55 + np.clip(Z, -60, 70)*.4), iy)
        cols[2] = cols[2]*(1-k[...,None]) + alt*k[...,None]
        cols[3] = cols[3]*(1-k[...,None]) + alt*k[...,None]
    nx, nz = N[...,0], N[...,2]
    w = [np.clip(d,0,None)**6 for d in (nz, -nz, -nx, nx)]
    if p['name'] == 'head':
        w[0] = np.where(Z < -20, 0, w[0] + np.where(N[...,1] < -.25, .15, .03)*((Z > 15) & (np.abs(X) < 24)))
        w[1] = np.where(Z > 0, 0, w[1])
    tot = sum(w)
    flatdir = tot < 1e-3
    w = [np.where(flatdir, [1.0,0,0,0][k], wk) for k, wk in enumerate(w)]
    return sum(c*wk[...,None] for c, wk in zip(cols, w)) / sum(w)[...,None]

AW, CW, CH, PAD = 2048, 512, 384, 16
cells = len(parts); AH = CH*math.ceil(cells/4)
atlas = np.zeros((AH, AW, 3))
V, UV, NR, F, owner = [], [], [], [], []
base = 0
for k, p in enumerate(parts):
    ox, oy = (k%4)*CW, (k//4)*CH
    atlas[oy:oy+CH, ox:ox+CW] = np.pad(bake(p, CW-2*PAD, CH-2*PAD), ((PAD,PAD),(PAD,PAD),(0,0)), 'edge')
    g = p['grid']; nr, nc = g.shape[:2]; n = grid_normals(g)
    V.append(g.reshape(-1,3)); NR.append(n.reshape(-1,3))
    u = (ox + PAD + .5 + np.arange(nc)/(nc-1)*(CW-2*PAD-1))/AW; v = (oy + PAD + .5 + np.arange(nr)/(nr-1)*(CH-2*PAD-1))/AH
    UV.append(np.stack(np.meshgrid(u, v), -1).reshape(-1,2))
    faces = []
    for i in range(nr-1):
        for j in range(nc-1):
            a, b, c, d = i*nc+j, i*nc+j+1, (i+1)*nc+j+1, (i+1)*nc+j
            faces += [(a,b,c),(a,c,d)] if (i+j)%2 else [(a,b,d),(b,c,d)]
    faces = np.array(faces)
    vv, nn = V[-1], NR[-1]
    tri = vv[faces]; fn = np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0])
    keep = np.linalg.norm(fn,axis=1) > 1e-6; faces, fn = faces[keep], fn[keep]
    # orient every closed part outward (signed volume)
    tri = vv[faces] - vv.mean(0)
    if np.sum(np.einsum('ij,ij->i', tri[:,0], np.cross(tri[:,1], tri[:,2]))) < 0: faces = faces[:, ::-1]
    F.append(faces + base); owner += [p['name']]*len(vv); base += len(vv)
V, UV, NR, F = map(np.concatenate, (V, UV, NR, F))
tex = Image.fromarray(np.clip(atlas,0,255).astype(np.uint8))

# ---------- skeleton ----------
def J(x, y, z=330): return np.array([x-CX, GROUND-y, z-Z0], float)
bones = [('hips',None,J(336,840)), ('spine','hips',J(336,700)), ('neck','spine',J(336,505,320)), ('head','neck',J(336,470,322))]
for s, f in (('R', lambda x: x), ('L', lambda x: 2*CX-x)):
    bones += [(f'upperArm_{s}','spine',J(f(250),555,308)), (f'foreArm_{s}',f'upperArm_{s}',J(f(178),690,305)),
              (f'hand_{s}',f'foreArm_{s}',J(f(108),845,300)),
              (f'thigh_{s}','hips',J(f(285),890,335)), (f'shin_{s}',f'thigh_{s}',J(f(268),1085,325)), (f'foot_{s}',f'shin_{s}',J(f(258),1285,305))]
names = [b[0] for b in bones]; bi = {n:i for i,n in enumerate(names)}
JOINTS = np.zeros((len(V),4), np.uint8); WEIGHTS = np.zeros((len(V),4), np.float32)
def blend(y, at, half=22): return np.clip((GROUND-at - y + half)/(2*half), 0, 1)   # 1 below the joint
for k, (v, o) in enumerate(zip(V, owner)):
    y = v[1]; s = 'L' if v[0] > 0 else 'R'
    if o.startswith(('finger','hand')): w = [('hand_'+o.split('_')[1][0], 1)]
    elif o.startswith('arm'):
        s = o[-1]; e = blend(y, 690); h = blend(y, 838, 8)
        w = [('upperArm_'+s, 1-e), ('foreArm_'+s, e*(1-h)), ('hand_'+s, e*h)]
    elif o.startswith('leg'):
        s = o[-1]; top = 1-blend(y, 900, 35); kn = blend(y, 1085, 30)
        w = [('hips', top), ('thigh_'+s, (1-top)*(1-kn)), ('shin_'+s, (1-top)*kn)]
    elif o.startswith('boot'): w = [('foot_'+o[-1], 1)]
    elif o == 'hips':
        low = float(np.clip((GROUND-850-y)/55, 0, .6)) * float(min(abs(v[0])/50, 1))
        w = [('hips', 1-low), ('thigh_'+s, low)]
    elif o == 'torso':
        low = blend(y, 760, 45); w = [('hips', low), ('spine', 1-low)]
    elif o == 'head':
        a = blend(y, 490, 12); w = [('neck', a), ('head', 1-a)]
    else: w = [('head', 1)]
    w = sorted([(n,x) for n,x in w if x > 1e-4], key=lambda t:-t[1])[:4]
    tot = sum(x for _,x in w)
    for c, (n, x) in enumerate(w): JOINTS[k,c] = bi[n]; WEIGHTS[k,c] = x/tot

# ---------- write GLB + OBJ ----------
out = ROOT/'model'; out.mkdir(exist_ok=True)
Vm = (V*SCALE).astype(np.float32)
blob = bytearray(); views, accs = [], []
def add(data, ctype=None, typ=None, target=None, mm=False):
    while len(blob)%4: blob.append(0)
    raw = data if isinstance(data, bytes) else data.tobytes()
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), **({'target':target} if target else {})))
    blob.extend(raw)
    if ctype is None: return len(views)-1
    a = dict(bufferView=len(views)-1, componentType=ctype, count=len(data), type=typ)
    if mm: a.update(min=data.min(0).tolist(), max=data.max(0).tolist())
    accs.append(a); return len(accs)-1
pos = add(Vm, 5126,'VEC3',34962, True); nor = add(NR.astype(np.float32),5126,'VEC3',34962)
uvs = add(UV.astype(np.float32),5126,'VEC2',34962); jnt = add(JOINTS,5121,'VEC4',34962); wgt = add(WEIGHTS,5126,'VEC4',34962)
idx = add(F.astype(np.uint32).reshape(-1), 5125,'SCALAR',34963)
head = {n: (p*SCALE) for n,_,p in bones}
ibm = []
for n,_,_ in bones:
    m = np.eye(4, dtype=np.float32); m[3,:3] = -head[n]; ibm.append(m.reshape(-1))   # column-major
ib = add(np.array(ibm, np.float32), 5126, 'MAT4')
png = io.BytesIO(); tex.save(png, 'JPEG', quality=93); img = add(png.getvalue())
RULES = json.loads((ROOT/'joints.json').read_text())
nodes = []
for n, par, p in bones:
    nodes.append(dict(name=n, translation=(head[n]-(head[par] if par else 0)).tolist()))
    if n in RULES: nodes[-1]['extras'] = dict(limits={k: RULES[n][k] for k in 'xyz'})
for i,(n,par,_) in enumerate(bones):
    if par: nodes[bi[par]].setdefault('children', []).append(i)
nodes.append(dict(name='worker', mesh=0, skin=0))
doc = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0, len(nodes)-1])], nodes=nodes,
    meshes=[dict(primitives=[dict(attributes=dict(POSITION=pos,NORMAL=nor,TEXCOORD_0=uvs,JOINTS_0=jnt,WEIGHTS_0=wgt), indices=idx, material=0)])],
    skins=[dict(joints=list(range(len(bones))), inverseBindMatrices=ib, skeleton=0)],
    materials=[dict(name='worker', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=1),
                    extensions=dict(KHR_materials_unlit={}))],
    extensionsUsed=['KHR_materials_unlit'], textures=[dict(source=0, sampler=0)], samplers=[dict(magFilter=9729, minFilter=9987)],
    images=[dict(bufferView=img, mimeType='image/jpeg')], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
js = json.dumps(doc).encode(); js += b' '*(-len(js)%4); blob.extend(b'\0'*(-len(blob)%4))
with open(out/'worker.glb','wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28+len(js)+len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
tex.save(out/'worker_texture.png')
with open(out/'worker.obj','w') as f:
    f.write('mtllib worker.mtl\nusemtl worker\n')
    f.writelines('v %.5f %.5f %.5f\n' % tuple(v) for v in Vm)
    f.writelines('vt %.6f %.6f\n' % (u, 1-v) for u,v in UV)
    f.writelines('f %d/%d %d/%d %d/%d\n' % (a+1,a+1,b+1,b+1,c+1,c+1) for a,b,c in F)
(out/'worker.mtl').write_text('newmtl worker\nKd 1 1 1\nmap_Kd worker_texture.png\n')
print('verts', len(V), 'tris', len(F), 'bones', len(bones))
