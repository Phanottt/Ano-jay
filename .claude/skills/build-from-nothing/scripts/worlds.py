"""Three example worlds. Copy one, change land / palette / build order, register it in WORLDS.
Build zone that stays in frame at 9:16: x -11..11, y -13..22 (front is -y). Clear, path, base, frame, skin, roof, life, hold."""
import math
import numpy as np
from mathutils import Vector
from kit import *

SHIRTS = [(.12, .22, .42), (.5, .12, .08), (.55, .4, .15), (.16, .32, .18), (.45, .42, .38)]
HATS = [(.6, .42, .16), (.1, .05, .03), (.55, .1, .06), (.6, .42, .16)]
sc = lambda f: (lambda x, y: float(f(np.array([x], float), np.array([y], float))[0]))

def front_trees(W, protos, s=1.0, row=((-13, -25.5), (-8.5, -28), (-3.5, -29.5), (3, -29.5), (8, -28), (12.5, -25))):
    """out-of-focus foreground foliage: sells the miniature look"""
    for i, (x, y) in enumerate(row): inst(protos[i % len(protos)], (x, y, 1.2), s*W.rng.uniform(.95, 1.2), i*1.9)

def lighthouse(T=11.0):
    W = World('lighthouse', T, 4)
    def inside(x, y):
        r = np.hypot((x-.8)/12.2, (y-4.5)/16.5); return 1-r+(fbm(x*.16+3, y*.16+7, 2)-.5)*.42
    far = lambda x, y: np.maximum(1-np.hypot((x+13)/8, (y-46)/9), 1-np.hypot((x-17)/7, (y-39)/7))+(fbm(x*.2, y*.2, 4)-.5)*.3
    def H(x, y):
        d = np.maximum(inside(x, y), far(x, y)); return np.where(d > 0, .25+1.5*sstep(0, .22, d)+.5*(fbm(x*.2, y*.2, 9)-.5), -.05+d*14)*sstep(-3, .02, d)+np.where(d < 0, d*9, 0)
    def col(X, Y, Z, g):
        n = fbm(X*.5, Y*.5, 6)[..., None]; gr = np.array(hexc('5d8a2a'))*(1-n)+np.array(hexc('8fae3c'))*n; sand = np.array(hexc('e2c893'))*(.85+.25*n)
        k = sstep(.55, 1.15, Z+.5*(n[..., 0]-.5))[..., None]; c = sand*(1-k)+gr*k; r = sstep(.9, 1.6, g)[..., None]; return c*(1-r)+np.array((.33, .29, .25))*r
    p1 = (smooth_path([(1.8, -9), (1.2, -5), (2.6, -1.5), (1.4, 3.2), (-1.5, 6), (-3, 9)]), 1.0, 2.3, 3.5); p2 = (smooth_path([(1.9, 1.5), (4.2, 3.6), (6.3, 4.6)]), .8, 3.1, 3.7)
    W.ground(H, col, [p1, p2], hexc('d9b67e'), water=dict(shallow=hexc('5fd3c4'), mid=hexc('1c9db0'), deep=hexc('0b4f86')))
    pal = [hexc(c) for c in ('3f7a1f', '5d9a2b', '86b53a', '2f6b28')]; palms = [palm(i, pal) for i in range(4)]; bushes = [bush(i, pal, flowers=[(.8, .1, .25), (.95, .75, .2)] if i % 2 else None) for i in range(5)]; trees = [broadleaf(i+20, pal, 5) for i in range(3)]
    rocks = [rock(i, (.36, .33, .3), hexc('6d7f3e') if i % 2 else None) for i in range(6)]; [setattr(o, 'location', (0, 0, -300)) for o in palms+bushes+trees+rocks]
    plot = lambda x, y: math.hypot((x-1.2)/8.6, (y-4)/11.5) < 1; IN = sc(inside)
    keep = [(-4.2, 13.2, 3.7), (6.5, 7.3, 3.8), (-4.2, 1.2, 3.0), (1.6, -9, 1.5)]; free = lambda x, y, p: all(math.hypot(x-a, y-b) > r+p for a, b, r in keep) and all(seg_dist(np.array([x]), np.array([y]), q[0])[0][0] > 1.7 for q in (p1, p2))
    st = poisson(W, 26, (-13, 14), (-13, 23), 1.9, lambda x, y: IN(x, y) > .1 and not plot(x, y) and free(x, y, .3) and (y > 3 or abs(x-1) > 7.5)); scatter(W, palms+trees[:1], st, .75, 1.05)
    scatter(W, bushes, poisson(W, 40, (-13, 14), (-13, 23), 1.0, lambda x, y: IN(x, y) > .09 and free(x, y, 0) and not plot(x, y)))
    scatter(W, bushes, poisson(W, 12, (-9, 11), (-9, 19), 1.5, lambda x, y: IN(x, y) > .15 and free(x, y, .3)), .5, .8)
    wild = scatter(W, trees+palms, poisson(W, 34, (-9, 11), (-8, 17), 1.9, lambda x, y: IN(x, y) > .13 and plot(x, y)), .7, 1.05)+scatter(W, bushes, poisson(W, 95, (-9, 11), (-9, 17), .95, lambda x, y: IN(x, y) > .1 and plot(x, y)), .8, 1.4)
    W.clear_wave(wild, .45, 2.4, lambda o: o.location.y+W.rng.uniform(-1, 1))
    scatter(W, rocks, poisson(W, 46, (-14, 16), (-15, 23), 1.5, lambda x, y: -.1 < IN(x, y) < .05 and abs(x-1.6) > 2.4), .5, 1.7, .35)
    for x, y, s in ((-9.8, -7, 2.4), (9.8, -7.8, 2.6), (12, -5.4, 1.8), (-7.8, -9.2, 1.5), (7.6, -10, 1.4)): inst(rocks[int(s*9) % 6], (x, y, -.3), s, x)
    F = sc(far); scatter(W, palms+trees, poisson(W, 26, (-22, 24), (32, 56), 2, lambda x, y: F(x, y) > .15), .8, 1.1)
    # lighthouse
    lx, ly = -4.2, 13.2; red, white = hexc('c8321f'), hexc('efe6d6')
    W.keep += keep[1:3]; ring = [M().box((lx+3.2*math.cos(a), ly+3.2*math.sin(a), W.z(lx, ly)+.05), (.6, 1.1, .7), 'stone', jit(W.rng, (.4, .37, .34)), (0, 0, a)).obj('found') for a in np.arange(18)*math.pi/9]
    W.spread(ring, 2.5, 3.2, snd='stone'); top = round_tower(W, lx, ly, 2.45, 1.5, 11.2, 3.4, 7.4, 18, lambda i, k: red if (i//3) % 2 else white, windows=((4, -1.5), (10, -1.5), (14, -1.5)))
    sca = []
    for j in range(5):
        m = M(); z = W.z(lx, ly)+j*2.2; rr = 3.05
        for i in range(8): a = i*math.pi/4; b = a+math.pi/4; m.cyl((lx+rr*math.cos(a), ly+rr*math.sin(a), z), (lx+rr*math.cos(a), ly+rr*math.sin(a), z+2.25), .07, .07, 5, 'wood', (.34, .21, .1)); m.beam((lx+rr*math.cos(a), ly+rr*math.sin(a), z+2.1), (lx+rr*math.cos(b), ly+rr*math.sin(b), z+2.1), .45, .08, col=jit(W.rng, (.42, .27, .13)))
        sca.append(W.add(m.obj('scaffold'), 3.5+j*.62, .3, 'grow', snd='wood', out=8.0-j*.09))
    W.cue(7.6, 'scaffold_down', lx/14)
    m = M(); m.cyl((lx, ly, top), (lx, ly, top+.3), 2.15, 2.15, 20, 'stone', (.12, .12, .13))
    for i in range(16): a = i*math.pi/8; b = a+math.pi/8; m.cyl((lx+2*math.cos(a), ly+2*math.sin(a), top+.3), (lx+2*math.cos(a), ly+2*math.sin(a), top+1.1), .05, .05, 5, 'plain', (.05, .05, .06)); m.beam((lx+2*math.cos(a), ly+2*math.sin(a), top+1.1), (lx+2*math.cos(b), ly+2*math.sin(b), top+1.1), .08, col=(.05, .05, .06))
    W.add(m.obj('gallery'), 7.65, snd='thud', puff=1); m = M(); m.cyl((lx, ly, top+.3), (lx, ly, top+2), 1.0, 1.0, 12, 'glow', (1, .8, .42))
    for i in range(12): a = i*math.pi/6; m.cyl((lx+1.03*math.cos(a), ly+1.03*math.sin(a), top+.3), (lx+1.03*math.cos(a), ly+1.03*math.sin(a), top+2), .06, .06, 5, 'plain', (.05, .05, .06))
    W.add(m.obj('lantern'), 7.95, snd='glass'); cone_roof(W, lx, ly, top+2, 1.45, 1.5, 8.25, hexc('a8261a')); W.lamp((lx, ly-1.6, top+1.3), 8.8, 500, (1, .75, .4), .5); W.cue(8.9, 'lamp_on', lx/14)
    house(W, 6.5, 7.3, -14, 5.2, 4.2, 2.5, 3.7, 7.7, wood=hexc('8a5a34'), wall=hexc('e8dfcc'), roof=('plain', hexc('c4552c')), pitch=.85)
    house(W, -4.2, 1.2, 12, 3.9, 3.3, 2.1, 4.6, 8.4, wood=hexc('7a4c2a'), wall=hexc('4f8f98'), roof=('thatch', hexc('c79a4c')), pitch=1, chimney=False)
    dock(W, (1.8, -8.2), (2.6, -17.2), .75, 2.2, 3.0, 5.0, hexc('a9794a')); W.decks = [(.6, 3.9, -17.6, -8.2, .82)]
    fence(W, [(4.4, 1.6), (9.4, 1.2), (10.6, 4)], 7.6, 8.5, (.5, .36, .2)); fence(W, [(-7.4, -2.4), (-3.4, -3.2), (-.6, -2.2)], 7.8, 8.6, (.5, .36, .2))
    for x, y, t, k in ((3.6, 4.2, 6.6, 'logs'), (-.8, 9.9, 3.1, 'stones'), (3.4, -4.4, 7.2, 'mix'), (3.1, -13, 8.6, 'mix'), (-1.6, -.6, 8.4, 'barrel')): props(W, x, y, t, k, 15)
    boat(W, 5.8, -14.8, 98, 8.0, 9.6, ((.9, .87, .8), hexc('c8321f')), come=(9, -9)); boat(W, -2.6, -14.2, 78, 8.4, 9.9, ((.9, .87, .8), hexc('2d6f8f')), 4.0, come=(-9, -8))
    W.crew(7, [(.3, 1.5, -7.5, 1.8), (1.1, 1, 0, 3.5), (1.9, 0, 6, 3.4), (2.9, 1.8, -7.6, 1.1), (3.8, 5.8, 3.4, 1.9), (5.2, 3.2, 6.5, 1.4), (7.4, 4.8, 2.9, 1.8), (9.0, 1.9, -5, 1.6)], SHIRTS, HATS); W.crew(5, [(2.6, -1.6, 9.8, 1.6), (4.6, -4, -2.1, 1.5), (6.6, -1.5, 9.4, 1.6), (8.8, 2.1, -12, 1)], SHIRTS[2:], HATS)
    W.grass(90000, pal+[hexc('a9bf4a')], lambda x, y, z: z > 1.0, .32); W.dusk = (8.6, 10.2); W.stage(look=(.6, 2.6, 0), sun=(1, .88, .68), energy=4.4, sky=(.42, .62, .98), dist=94); front_trees(W, palms, 1.5); return W

def windmill(T=11.0):
    W = World('windmill', T, 9)
    river = smooth_path([(-22, -20), (-13, -13.5), (-3, -12.5), (6, -10), (11, -3), (10.5, 6), (13, 14), (11, 24), (15, 36), (12, 52), (16, 75)]); rv = lambda x, y: seg_dist(x, y, river)[0]
    def H(x, y): d = rv(x, y)+(fbm(x*.3, y*.3, 3)-.5)*1.4; return .95*sstep(2.5, 4.2, d)-1.9*(1-sstep(.8, 3.1, d))+.35*(fbm(x*.15, y*.15, 5)-.5)+2.2*sstep(26, 52, y)*fbm(x*.09, y*.09, 2)
    def col(X, Y, Z, g):
        n = fbm(X*.45, Y*.45, 6)[..., None]; gr = np.array(hexc('5a8f2c'))*(1-n)+np.array(hexc('a5bf45'))*n; peb = np.array(hexc('b9aa8c'))*(.8+.35*fbm(X*2, Y*2, 1)[..., None]); k = sstep(.25, .75, Z)[..., None]; return peb*(1-k)+gr*k
    p1 = (smooth_path([(-1.5, -9.6), (-2.2, -6), (-.2, -2), (-1.6, 3), (.8, 8), (-1.5, 14), (1.5, 22), (-2, 34)]), 1.05, 2.2, 3.7); p2 = (smooth_path([(-.6, -.5), (3, .6), (5, 2.6)]), .8, 3.2, 3.8); p3 = (smooth_path([(-1.7, 3.5), (-4, 5), (-5.6, 7)]), .8, 3.3, 3.9); p4 = (smooth_path([(-1, -16), (-3, -21), (-9, -26)]), 1.05, 2.0, 2.4)
    W.ground(H, col, [p1, p2, p3, p4], hexc('cda56b'), water=dict(shallow=hexc('8fdccb'), mid=hexc('2fa3b4'), deep=hexc('15739a'), waves=.6))
    pink = [hexc(c) for c in ('f0a3bd', 'e77fa3', 'f8ccd8', 'd9648c')]; gre = [hexc(c) for c in ('4d8a24', '6da233', '8fb842', '36702a')]; bl = [broadleaf(i, pink, 5.4) for i in range(3)]; gt = [broadleaf(i+9, gre, 5.6) for i in range(3)]; pn = [conifer(i, [hexc('2f6b35'), hexc('3f7f3a'), hexc('24583a')], 7.5) for i in range(3)]
    bushes = [bush(i, gre, flowers=[(.9, .85, .3), (.95, .95, .95), (.85, .3, .5)] if i % 2 else None) for i in range(5)]; rocks = [rock(i, (.45, .43, .4)) for i in range(6)]; [setattr(o, 'location', (0, 0, -300)) for o in bl+gt+pn+bushes+rocks]
    R = sc(rv); plot = lambda x, y: math.hypot((x+.2)/9, (y-4.5)/13.5) < 1 and R(x, y) > 3.6; road = lambda x, y, d: all(seg_dist(np.array([x]), np.array([y]), p[0])[0][0] > d for p in (p1, p2, p3, p4)); keep = [(-5.6, 9.4, 3.6), (5, 4.4, 3.6), (-5.2, -2.2, 3.2), (4, 14, 3.2)]; free = lambda x, y: all(math.hypot(x-a, y-b) > r for a, b, r in keep)
    scatter(W, bl+gt[:2], poisson(W, 40, (-17, 18), (-28, 30), 2.4, lambda x, y: R(x, y) > 4.2 and not plot(x, y) and road(x, y, 2) and not (x > 1 and 5 < y < 18)), .8, 1.1); scatter(W, pn+gt+bl[:1], poisson(W, 90, (-26, 28), (27, 66), 2.2, lambda x, y: R(x, y) > 4 and road(x, y, 2)), .8, 1.25)
    scatter(W, bushes, poisson(W, 70, (-15, 17), (-24, 28), 1.0, lambda x, y: R(x, y) > 3.5 and not plot(x, y) and road(x, y, 1.6)), .6, 1.1); scatter(W, bushes, poisson(W, 14, (-9, 9), (-8, 18), 1.4, lambda x, y: plot(x, y) and road(x, y, 1.6) and free(x, y)), .45, .75)
    wild = scatter(W, bl+gt, poisson(W, 40, (-10, 10), (-9, 18), 2, plot), .7, 1.05)+scatter(W, bushes, poisson(W, 110, (-10, 10), (-9, 18), .95, plot), .8, 1.4); W.clear_wave(wild, .4, 2.3, lambda o: o.location.y+W.rng.uniform(-1, 1))
    scatter(W, rocks, poisson(W, 120, (-18, 20), (-20, 40), .75, lambda x, y: 2.0 < R(x, y) < 3.3 and road(x, y, 1.5)), .22, .75, .15)
    # windmill
    mx, my = -5.6, 9.4; top = round_tower(W, mx, my, 2.7, 1.75, 7.6, 3.2, 6.6, 13, lambda i, k: hexc('8d8378') if i < 3 else hexc('f0e8d8'), windows=((4, -1.45), (9, -1.45))); W.keep += keep[1:]
    m = M(); m.cyl((mx, my, W.z(mx, my)+2.0), (mx, my, W.z(mx, my)+2.16), 3.5, 3.5, 20, 'wood', hexc('8a5a34'))
    for i in range(20): a = i*math.pi/10; c, s = math.cos(a), math.sin(a); z = W.z(mx, my)+2.1; m.cyl((mx+3.4*c, my+3.4*s, z), (mx+3.4*c, my+3.4*s, z+.8), .05, .05, 5, 'wood', hexc('6d4526')); m.beam((mx+3.4*c, my+3.4*s, z+.8), (mx+3.4*math.cos(a+.314), my+3.4*math.sin(a+.314), z+.8), .08, col=hexc('6d4526')); m.beam((mx+3.2*c, my+3.2*s, z-.1), (mx+2.6*c, my+2.6*s, z-1.4), .1, col=hexc('6d4526'))
    W.add(m.obj('balcony'), 6.85, snd='thud', puff=1); cone_roof(W, mx, my, top, 2.15, 2.1, 7.2, hexc('8b3a24'), 'wood'); hub = Vector((mx+.25, my-2.35, top+.5)); W.add(M().cyl(hub+Vector((0, 2.2, 0)), hub+Vector((0, -.15, 0)), .22, .2, 8, 'wood', hexc('5a371f')).obj('axle'), 7.6, snd='wood'); sails = []
    for q in range(4):
        m = M(); m.beam((0, 0, 0), (0, 0, 4.6), .16, col=hexc('5a371f'))
        for i in range(9): m.beam((0, 0, 1+i*.43), (1.15, 0, 1+i*.43), .06, col=hexc('7a4c2a'))
        m.beam((1.15, 0, 1), (1.15, 0, 4.45), .07, col=hexc('7a4c2a')); m.raw([(.08, .05, 1), (1.12, .05, 1), (1.12, .05, 4.4), (.08, .05, 4.4)], [(0, 1, 2, 3)], 'cloth', hexc('f3ead2')); o = m.obj('sail', (0, 0, 0)); o.location = hub; W.add(o, 7.8+q*.17, .24, 'pop', snd='wood'); sails.append(o)
    def spin(t):
        a = .5*max(0, t-8.6)**1.6 if t < 10 else .5*1.4**1.6+.98*(t-10)
        for q, o in enumerate(sails): o.rotation_euler = (0, a+q*math.pi/2+.5, 0)
    W.updaters.append(spin); W.cue(8.6, 'mill_turn', mx/14, T-8.6)
    house(W, 5, 4.4, 14, 5.4, 4.2, 2.4, 3.6, 7.5, wood=hexc('6d4526'), wall=hexc('efe3cb'), roof=('thatch', hexc('cfa24e')), pitch=1.05); house(W, -5.2, -2.2, -10, 4.2, 3.5, 2.1, 4.4, 8.2, wood=hexc('6d4526'), wall=hexc('9a6a3e'), roof=('thatch', hexc('b98c42')), chimney=False); house(W, 4, 14, 6, 4.4, 3.6, 2.1, 5.0, 8.7, wood=hexc('6d4526'), wall=hexc('b5563a'), roof=('plain', hexc('7d8791')), pitch=.9)
    dock(W, (-1.4, -9.0), (-1.1, -16.4), 1.02, 2.3, 2.7, 4.3, hexc('9c6a3c')); W.decks = [(-2.7, .2, -16.5, -8.9, 1.08)]; rail = []
    for sx in (-1.15, 1.15):
        for i in range(5): y = -9.2-i*1.75; m = M(); m.cyl((-1.25+sx, y, 1), (-1.25+sx, y, 1.95), .09, .08, 6, 'wood', hexc('6d4526')); (m.beam((-1.25+sx, y, 1.9), (-1.25+sx, y-1.75, 1.9), .1, col=hexc('8a5a34')) if i < 4 else 0); rail.append(m.obj('rail'))
    W.spread(rail, 4.4, 5.1, snd='tick')
    crop = []                                                         # field rows
    for r in range(9):
        y = -6.6+r*.62; m = M(); xe = max(q for q in np.arange(2, 7, .1) if R(q, y) > 4.3)
        for i in range(150): x = W.rng.uniform(1.6, xe); yy = y+W.rng.uniform(-.1, .1); z = W.z(x, yy); h = W.rng.uniform(.6, .95); m.raw([(x-.05, yy, z), (x+.05, yy, z), (x+W.rng.uniform(-.08, .08), yy, z+h)], [(0, 1, 2)], 'leaf', jit(W.rng, hexc('e0b040') if i % 4 else hexc('9fb23c'), .25))
        m.box(((1.5+xe)/2, y, W.z(3, y)-.02), (xe-1.3, .36, .14), 'thatch', hexc('6b4526')); crop.append(m.obj('crop'))
    W.keep.append((4.2, -4.1, 3.4)); W.spread(crop, 5.6, 7.6, dur=.45, mode='grow', snd='rustle_short'); fence(W, [(1.2, -7.2), (1.2, -1.4), (7, -1.3)], 7.7, 8.7, (.5, .34, .18))
    for x, y, t, k in ((1.4, 6.4, 6.4, 'logs'), (-1.9, 9.2, 2.9, 'stones'), (-2.6, -4.6, 8.0, 'mix'), (2.2, 2.7, 7.9, 'barrel'), (.9, 12.2, 8.9, 'mix')): props(W, x, y, t, k, -12)
    boat(W, 5.8, -11.2, 22, 8.7, 10.2, ((.95, .92, .85), hexc('e0a030')), 3.6, come=(-13, -4), z=.05)
    W.crew(7, [(.3, -1.5, -7, 1.8), (1.1, 0, 1, 4), (1.9, 0, 9, 4), (2.8, -1.4, -8, 1), (3.7, 4.2, .9, 1.4), (5.6, 3.4, -4, 2), (7.8, .2, -4, 1.3), (9.2, -1.3, -11, 1.1)], SHIRTS, HATS); W.crew(5, [(2.7, -2.4, 7, 1.3), (4.6, -4.6, -5.1, 1.3), (6.6, -2.3, 7, 1.3), (8.8, 1.3, 10.3, 1.2)], SHIRTS[1:], HATS)
    W.grass(150000, gre+[hexc('b9cc55')], lambda x, y, z: z > .62, .34); W.stage(look=(.3, 1.8, 0), sun=(1, .9, .72), energy=4.8, elev=42, azim=-48, sky=(.45, .65, .98), dist=94); front_trees(W, bl, 1.15); return W

def castle(T=12.5):
    W = World('castle', T, 12); W.dust_kind = 'snowdust'
    def shore(x, y): return y+11.5+2.2*np.sin(x*.28+1)+(fbm(x*.25, y*.25, 3)-.5)*4
    def H(x, y): s = shore(x, y); n = fbm(x*.13, y*.13, 7); side = sstep(11, 20, np.abs(x+.6)); return -1.6+2.7*sstep(-2.2, 1.6, s)+.3*(n-.5)+side*n*3.4*sstep(-6, 6, y)+7*sstep(27, 50, y)*(.35+n)
    def col(X, Y, Z, g):
        n = fbm(X*.4, Y*.4, 6)[..., None]; sn = np.array(hexc('dfe8f4'))*(1-n)+np.array(hexc('f8fafd'))*n; r = sstep(.85, 1.35, g)[..., None]; w = sstep(.15, -.15, Z)[..., None]; return (sn*(1-r)+np.array((.27, .26, .28))*r)*(1-w)+np.array(hexc('9cc3cf'))*w
    p1 = (smooth_path([(0, -11), (.3, -7), (0, -3), (.2, 3), (0, 8)]), 1.2, 2.2, 3.3); p2 = (smooth_path([(-5.2, -.5), (0, .8), (5.4, -.4)]), .85, 3.0, 3.7)
    W.ground(H, col, [p1, p2], hexc('a98d6b'), water=dict(shallow=hexc('a8dbe4'), mid=hexc('3f93ad'), deep=hexc('174f78'), waves=.3))
    pc = [hexc('2c5a45'), hexc('356a4a'), hexc('234a42')]; pn = [conifer(i, pc, 7.6, .75) for i in range(5)]; pg = [conifer(i+9, pc, 6.6, .3) for i in range(3)]; rocks = [rock(i, (.3, .29, .31), (.9, .93, .98)) for i in range(6)]; bushes = [bush(i, [hexc('dfe8f4'), hexc('b9c9dc'), hexc('4b6b58')]) for i in range(4)]; [setattr(o, 'location', (0, 0, -300)) for o in pn+pg+rocks+bushes]
    S = sc(shore); plot = lambda x, y: abs(x) < 10.2 and -7.6 < y < 20.5 and S(x, y) > 2.2
    scatter(W, pn, poisson(W, 170, (-26, 26), (-9, 62), 2.1, lambda x, y: S(x, y) > 2.5 and (abs(x) > 11.2 or y > 22)), .75, 1.3); scatter(W, rocks, poisson(W, 26, (-15, 15), (-16, -6), 1.3, lambda x, y: -.9 < S(x, y) < 1.2 and abs(x) > 2.2), .4, 1.3, .3)
    for x, y, s in ((-10.5, -9.5, 2.3), (10.6, -8.2, 2.5), (-12.6, -7.4, 1.8), (8.4, -11.3, 1.5)): inst(rocks[int(s*9) % 6], (x, y, -.4), s, x)
    wild = scatter(W, pn+pg, poisson(W, 74, (-10, 10), (-8, 20), 1.9, plot), .65, 1.05)+scatter(W, bushes, poisson(W, 70, (-10, 10), (-8, 20), 1.1, plot), .7, 1.2); W.clear_wave(wild, .4, 2.4, lambda o: o.location.y+W.rng.uniform(-1, 1))
    st = hexc('a39e9a'); st2 = hexc('b8b0a6'); slate = hexc('3d5470'); banner = hexc('b3261e'); FL, FR, BL, BR = (-8.6, -5), (8.6, -5), (-8.6, 17), (8.6, 17)
    stone_wall(W, (-6.9, -5), (-2.6, -5), 3, 1.1, 3.2, 4.3, st, 1); stone_wall(W, (2.6, -5), (6.9, -5), 3, 1.1, 3.3, 4.4, st, 1); stone_wall(W, (-8.6, 15.4), (-8.6, -3.4), 3, 1.1, 3.6, 5.2, st, 1); stone_wall(W, (8.6, -3.4), (8.6, 15.4), 3, 1.1, 3.7, 5.3, st, 1); stone_wall(W, (7, 17), (-7, 17), 3, 1.1, 4.3, 5.4, st, 1)
    for i, (x, y) in enumerate((FL, FR, BL, BR)): z = round_tower(W, x, y, 1.75, 1.6, 5.4, 3.0+i*.45, 5.3+i*.4, 10, st2, windows=((5, -1.5), (8, -1.5))); cone_roof(W, x, y, z, 2.15, 3.1, 6.2+i*.3, slate, snow=.45, flag=banner if i < 2 else None)
    for sx in (-1, 1): z = round_tower(W, sx*2.1, -5, 1.05, .98, 4.6, 3.5, 5.2, 9, st2, block=.6); cone_roof(W, sx*2.1, -5, z, 1.35, 2.0, 5.9+sx*.1, slate, snow=.45)
    m = M(); gz = W.z(0, -5); m.box((0, -5, gz+3.5), (2.6, 1.2, 1.1), 'stone', st); m.box((0, -5, gz+4.15), (2.7, 1.3, .16), 'snow', (.9, .93, .98)); [m.box((u, -5.3, gz+1.5), (.1, .1, 3), 'wood', (.05, .035, .03)) for u in np.linspace(-1, 1, 8)]; [m.box((0, -5.3, gz+v), (2.1, .1, .1), 'wood', (.05, .035, .03)) for v in (2.1, 2.7)]; W.add(m.obj('gate'), 6.0, snd='gate', puff=1.2)
    # keep: square mass in courses, then the great tower
    kz = W.z(0, 11)-.2; os = []
    for i in range(13):
        m = M(frame(0, 11.4, kz+i*.45, 0)); m.box((0, 0, .22), (8, 5.2, .44), 'stone', tuple(c*.4 for c in st2))
        for sx, sy, L, ax in ((0, -2.7, 8.4, 0), (0, 2.7, 8.4, 0), (-4.1, 0, 5.4, 1), (4.1, 0, 5.4, 1)):
            n = int(L/.8)
            for j in range(n):
                u = -L/2+(j+(.5 if i % 2 else .3)+.1)*L/n; m.box((sx+(0 if ax else u), sy+(u if ax else 0), .22), ((.35, L/n*.98, .435) if ax else (L/n*.98, .35, .435)), 'stone', jit(W.rng, st2, .13))
        for u in (-2.9, -1.5, 1.5, 2.9):
            if i in (4, 5, 6, 9, 10): m.box((u, -2.89, .22), (.62, .1, .45), 'glow', (1, .6, .22)); m.box((u, -2.95, .22), (.07, .1, .45), 'wood', (.06, .04, .03))
        if i < 5: m.box((0, -2.92, .22), (1.5-.22*max(0, i-3), .14, .45), 'wood', (.14, .075, .04))
        os.append(m.obj('course'))
    W.spread(os, 4.2, 6.9, snd='stone', h=5); W.puff((0, 8.5, kz+.3), 4.2, 1.6, 8); top = kz+13*.45; W.keep.append((0, 11.4, 5))
    rows = []
    for i in range(8):
        m = M(frame(0, 11.4, top, 0))
        for sy in (-1, 1):
            k = (i+.5)/8
            for j in range(18): c = (.9, .93, .98) if k < .2+.75*vnoise(j*.55, sy*9+20, 5) else jit(W.rng, slate, .15); m.box((-4.25+8.5*(j+.5)/18, sy*3.1*(1-k), 3.4*k+.05), (.46, .62, .1), 'snow' if c[0] > .8 else 'plain', c, (-sy*.83+sy*.12, 0, 0))
        for sx in (-1, 1): m.box((sx*4.05, 0, 3.4*(i+.5)/8), (.3, 5.7*(1-(i+.5)/8), .43), 'stone', jit(W.rng, st2))
        rows.append(m.obj('roof'))
    W.spread(rows, 7.0, 7.9, dur=.28, snd='plank', h=2.5); z = round_tower(W, 0, 14.6, 2.1, 1.85, 11.5, 5.6, 8.1, 19, st2, windows=((12, -1.57), (16, -1.57), (16, -.7), (16, -2.4))); cone_roof(W, 0, 14.6, z, 2.55, 4.4, 8.6, slate, snow=.4, flag=banner)
    for sx in (-1, 1): z = round_tower(W, sx*4.1, 8.9, 1.15, 1.05, 8.0, 5.0, 7.6, 15, st2, block=.6, windows=((9, -1.57), (12, -1.57))); cone_roof(W, sx*4.1, 8.9, z, 1.5, 2.7, 8.1+sx*.12, slate, snow=.45, flag=banner)
    house(W, -5.6, 1.6, 82, 3.6, 2.9, 1.7, 5.6, 8.6, wood=hexc('5f3d24'), wall=hexc('7a5233'), roof=('wood', hexc('5f3d24')), snow=1); house(W, 5.7, 2.4, -82, 3.6, 2.9, 1.7, 5.9, 8.9, wood=hexc('5f3d24'), wall=hexc('7a5233'), roof=('wood', hexc('5f3d24')), snow=1)
    dock(W, (0, -9.4), (0, -17.8), .75, 2.1, 2.8, 4.6, hexc('7d5736'), snow=.25); W.decks = [(-1.2, 1.2, -18, -9.4, .82)]; boat(W, 3.9, -15.2, 95, 8.4, 10, ((.88, .86, .82), hexc('b3261e')), 5.2, come=(8, -9)); boat(W, -4, -14.6, 84, 8.9, 10.4, ((.88, .86, .82), hexc('2f4f7a')), 4.6, come=(-9, -8))
    for x, y, t, k in ((0, 3.9, 9.0, 'fire'), (-3, -8, 9.3, 'fire'), (3.0, -2.6, 3.1, 'stones'), (-3.2, -2.4, 4.2, 'logs'), (2.6, 5.2, 8.8, 'mix'), (3.3, -8.2, 8.6, 'mix')): props(W, x, y, t, k, 10)
    for sx in (-1, 1): W.lamp((sx*1.6, -6.4, 3), 6.4, 130); W.lamp((sx*2.4, 7.2, 3), 8.6, 160)
    W.crew(8, [(.3, 0, -7.6, 1.8), (1.2, 0, 1, 5), (2.0, 0, 11, 6), (3.0, 0, -7.2, 1.8), (4.2, 0, 7, 2.2), (6.0, 0, -1.6, 2), (8.2, 0, 5.8, 2), (9.6, 0, 3.8, 1.9)], [(.3, .1, .08), (.1, .16, .3), (.32, .22, .12), (.2, .2, .22)], HATS); W.crew(5, [(2.7, -4.2, -8, 1.1), (4.9, -3.4, .9, 1), (7.4, 3.4, .5, 1), (9.4, 0, -13, 1.3)], SHIRTS, HATS)
    rn = np.random.default_rng(3); n = 420; P0 = np.c_[rn.uniform(-16, 16, n), rn.uniform(-24, 30, n), rn.uniform(0, 26, n)]; m = M()
    for p in P0: m.ball((0, 0, 0), .001, 'snow', (.95, .97, 1), 1)
    fl = m.obj('flakes', (0, 0, 0)); V0 = ico(1)[0]*.055; k = len(V0)
    def snowfall(t):
        P = P0.copy(); P[:, 2] = (P[:, 2]-t*3.2) % 26; P[:, 0] += .6*np.sin(t*1.2+P0[:, 1]); fl.data.vertices.foreach_set('co', (P[:, None]+V0[None]).astype(np.float32).ravel()); fl.data.update()
    W.updaters.append(snowfall); W.dusk = (8.8, 10.8); W.stage(look=(0, 6.4, 0), sun=(1, .9, .78), energy=3.3, elev=34, azim=-50, sky=(.5, .66, 1), sky_e=.7, dist=99); front_trees(W, pn, 1.1); return W

WORLDS = dict(lighthouse=lighthouse, windmill=windmill, castle=castle)
