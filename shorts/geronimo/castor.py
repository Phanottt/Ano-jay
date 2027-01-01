# castor.py : beavers, drop box, parachute, mule and plane, drawn as vectors in the engine's outline style.
# Local units: origin on the ground, x right, y down. `sprite` places them in the 3D set.
from ajuda import *
from bonecos import olho, sobr

def letra(c, s, x, y, t, cor='#FFF', borda='#1A1420', esp=.16, ancora=.5, alfa=1., larg=None):
    """same as ajuda.letra, but sets the type at 100 and scales: at tiny sizes the plain capital I disappears"""
    ft = skia.Font(fonte(), 100); w = ft.measureText(s) * t / 100
    if larg and w > larg: t *= larg / w; w = larg
    b = skia.TextBlob.MakeFromString(s, ft); c.save(); c.translate(x - w * ancora, y + t * .36); c.scale(t / 100, t / 100)
    if esp: c.drawTextBlob(b, 0, 0, S(100 * esp, borda, alfa))
    c.drawTextBlob(b, 0, 0, F(cor, alfa)); c.restore(); return w
PELO = dict(   # fur: light, main, dark, belly, face mask, muzzle
    geronimo=('#B08A68', '#8A6448', '#5C4232', '#C9AC8A', '#D8C4A8', '#ECE8E4'),
    a=('#C98A50', '#A3652F', '#6E4020', '#E0B27C', '#E8C490', '#F6E2BE'),
    b=('#B97848', '#8E5630', '#5E3820', '#D8A878', '#E2BA8A', '#F2DCBA'),
    c=('#D89C5C', '#B5763A', '#7C4C24', '#E8C08A', '#EED09C', '#FAEACA'))
FACE = dict(   # o eye, s brow (lift, tilt), b mouth curve (+ smile), ab mouth opening, pu pupil
    neutro=dict(o='ponto', s=(0, 0), b=0), tedio=dict(o='meio', s=(.02, 4), b=-.5, pu=.034), cansado=dict(o='meio', s=(-.01, -16), b=-.8, pu=.030),
    bravo=dict(o='meio', s=(.03, 20), b=-.8, pu=.030), susto=dict(o='anel', s=(-.07, -8), b=-.2, ab=.10, pu=.024), uau=dict(o='anel', s=(-.07, -6), b=.5, pu=.044),
    feliz=dict(o='feliz', s=(-.04, -6), b=1), sorri=dict(o='ponto', s=(-.02, -4), b=.9), orgulho=dict(o='dorme', s=(-.03, -4), b=.7),
    fecho=dict(o='fecho', s=(.0, -8), b=-.6), medo=dict(o='anel', s=(-.05, -20), b=-.9, pu=.022), esperto=dict(o='lido', s=(.01, 10), b=.6))

def tira(c, P, w, cor, borda=E):   # limb: outlined rounded stroke
    q = cur(P); c.drawPath(q, S(w + borda * 1.7)); c.drawPath(q, S(w, cor))

def castor(c, pelo='geronimo', cara='neutro', vira=0., mE=(-.44, -.52), mD=(.44, -.52), inc=0., cab=0., ag=0., rabo=0., lado=1, passo=0., anda=0., g=(0, 0), t=0., velho=None, flor=False, cruza=False, pernas=True, pisca=False):
    """vira -1..1 turns head and body; mE/mD hands; ag crouch 0..1; rabo tail angle; lado side the tail is on; passo walk phase; cruza = arms folded"""
    lt, co, dk, ba, ma, fo = PELO[pelo]; velho = pelo == 'geronimo' if velho is None else velho; f = dict(FACE[cara]) if isinstance(cara, str) else dict(cara)
    bob = -.05 * anda * abs(math.sin(2 * math.pi * passo)); gin = 5 * anda * math.sin(2 * math.pi * passo); k = 1 - .30 * ag
    # tail: flat paddle with a scale pattern (hidden when sitting inside something)
    c.save(); pernas or c.clipRect(skia.Rect.MakeEmpty()); c.translate(lado * .30, -.14); c.rotate(-lado * (18 + rabo)); c.scale(lado, 1); q = cur([(0, -.10), (.34, -.19), (.72, -.20), (.98, -.05), (.95, .10), (.68, .17), (.32, .13), (0, .08)], True, 1.15)
    c.drawPath(q, F('#5A463E', 1, gl((0, -.2), (0, .2), ['#8A7062', '#66504A', '#43333A'], None))); c.save(); c.clipPath(q, doAntiAlias=True)
    for i in range(-3, 11): c.drawLine(i * .12, -.25, i * .12 + .22, .25, S(.014, '#3A2B33', .55)); c.drawLine(i * .12 + .22, -.25, i * .12, .25, S(.014, '#3A2B33', .55))
    c.restore(); c.drawPath(q, S(E)); c.restore()
    c.save(); c.rotate(inc + gin); c.translate(0, bob)
    if pernas:
        for s in (-1, 1):
            a = math.sin(2 * math.pi * passo + (0 if s < 0 else math.pi)) * anda; fx, fy = s * .25 + .16 * a, -.05 - .10 * max(0, a) - bob
            q = cur([(fx - .19, fy + .05), (fx - .12, fy - .07), (fx + .10, fy - .07), (fx + .22 + .04 * vira, fy + .05)], True, .7); c.drawPath(q, F('#6E5548')); c.drawPath(q, S(E * .9)); [c.drawLine(fx + d, fy - .01, fx + d * 1.25, fy + .05, S(.016)) for d in (-.06, .06)]
    c.save(); c.scale(1 + .10 * ag, k)
    q = cur([(-.24, -1.16), (-.44, -.80), (-.56, -.40), (-.42, -.07), (0, -.01), (.42, -.07), (.56, -.40), (.44, -.80), (.24, -1.16)], True, 1.15); c.drawPath(q, F(co, 1, gl((-.5, -1.1), (.5, 0), [lt, co, dk], [0, .5, 1])))
    c.save(); c.clipPath(q, doAntiAlias=True); c.drawPath(el(.20 * vira, -.44, .36, .46), F(ba, .95)); [traco(c, [(.20 * vira + x, y), (.20 * vira + x + .03, y + .07), (.20 * vira + x + .09, y + .09)], [.010, .020, .006], dk, .35, 8) for x, y in ((-.16, -.62), (.04, -.50), (-.10, -.30), (.14, -.24))]; c.restore(); c.drawPath(q, S(E)); c.restore()
    hy = -1.40 * k - .04 * ag   # head height follows the crouch
    def braco(s, m):
        a = (s * .40 + .05 * vira, -.98 * k); b = m; mid = ((a[0] + b[0]) / 2 + s * .10, (a[1] + b[1]) / 2 + .06); tira(c, [a, mid, b], .155, co); q = el(b[0], b[1], .095, .085); c.drawPath(q, F(dk)); c.drawPath(q, S(E * .8)); [c.drawLine(b[0] + d, b[1] + .01, b[0] + d * 1.2, b[1] + .06, S(.014, '#2E2028')) for d in (-.03, .03)]
    if cruza:
        for s, y in ((-1, -.66), (1, -.60)): tira(c, [(s * .40, -.96 * k), (s * .46, y * k - .02), (-s * .20, y * k + .03)], .155, co); q = el(-s * .24, y * k + .03, .09, .08); c.drawPath(q, F(dk)); c.drawPath(q, S(E * .8))
    alto = [m[1] < hy + .35 for m in (mE, mD)]
    if not cruza: [braco(s, m) for s, m, a in ((-1, mE, alto[0]), (1, mD, alto[1])) if not a]
    if velho:   # the red bandana: the only red in the film
        c.save(); c.translate(.06 * vira, hy + .36); R_ = ['#F2584A', '#D8302A', '#A01E22']; q = cur([(-.34, -.03), (0, .08), (.34, -.03), (.24, .15), (.02, .36), (-.22, .15)], True, .5); c.drawPath(q, F(R_[1], 1, gl((-.3, -.1), (.3, .3), R_, None))); c.drawPath(q, S(E * .9)); [c.drawPath(el(x, y, .024, .024), F('#FFF4E4')) for x, y in ((-.16, .08), (.0, .17), (.15, .08), (-.03, .28))]; c.restore()
    c.save(); c.translate(.05 * vira, hy); c.rotate(cab); cabeca_(c, f, (lt, co, dk, ba, ma, fo), vira, g, velho, flor, t, pisca); c.restore()
    if not cruza: [braco(s, m) for s, m, a in ((-1, mE, alto[0]), (1, mD, alto[1])) if a]
    c.restore()

def cabeca_(c, f, cores, vira=0., g=(0, 0), velho=False, flor=False, t=0., pisca=False):
    lt, co, dk, ba, ma, fo = cores; m = .17 * vira
    for s in (-1, 1): x = s * .38 - m * .5; c.drawPath(el(x, -.35, .135, .135), F(co)); c.drawPath(el(x, -.35, .135, .135), S(E)); c.drawPath(el(x + .01, -.33, .07, .07), F(dk))
    q = cur([(0, -.47), (.34, -.38), (.52, -.08), (.53, .18), (.34, .38), (0, .43), (-.34, .38), (-.53, .18), (-.52, -.08), (-.34, -.38)], True, 1.15); c.drawPath(q, F(co, 1, gl((-.4, -.45), (.35, .4), [lt, co, dk], [0, .55, 1])))
    c.save(); c.clipPath(q, doAntiAlias=True); [c.drawPath(el(m + s * .20, -.06, .235, .225), F(ma)) for s in (-1, 1)]; c.drawPath(el(m * 1.3, .22, .37, .25), F(fo)); c.restore(); c.drawPath(q, S(E))
    if velho:   # scruffy grey tuft
        for a, l in ((-28, .17), (-6, .23), (16, .19), (36, .13)): r_ = math.radians(a + 2 * math.sin(t * 2 + a)); traco(c, [(a * .004, -.42), (a * .005 + l * .6 * math.sin(r_), -.45 - l * .6), (a * .005 + l * math.sin(r_) * 1.5, -.45 - l)], [.075, .055, .010], TR, 1, 10); traco(c, [(a * .004, -.42), (a * .005 + l * .6 * math.sin(r_), -.45 - l * .55), (a * .005 + l * math.sin(r_) * 1.4, -.45 - l * .9)], [.045, .028, .004], '#D8D4D2', 1, 10)
    if flor: x, y = -.36 - m * .4, -.40; [c.drawPath(el(x + .075 * math.cos(a), y + .075 * math.sin(a), .058, .058), F('#FFE06A')) for a in np.arange(5) * 1.2566]; [c.drawPath(el(x + .075 * math.cos(a), y + .075 * math.sin(a), .058, .058), S(.014)) for a in np.arange(5) * 1.2566]; c.drawPath(el(x, y, .045, .045), F('#F08A2C'))
    M = m * 1.45
    for s in (-1, 1):   # whiskers
        for j in range(3): a = math.radians((-14, 4, 22)[j] + 2 * math.sin(t * 3 + j)); x0, y0 = M + s * .26, .17 + j * .045; L_ = .40 if velho else .32; traco(c, [(x0, y0), (x0 + s * L_ * .55 * math.cos(a), y0 + L_ * .55 * math.sin(a) - .015), (x0 + s * L_ * math.cos(a), y0 + L_ * math.sin(a))], [.026, .020, .008], '#F4F0EC' if velho else TR, 1, 12)
    b, ab = f.get('b', 0), f.get('ab', 0)   # mouth, then buck teeth over it
    if ab: q = el(M, .30, .10, .05 + ab * .6); c.drawPath(q, F('#4A1A24')); c.drawPath(q, S(.022))
    c.drawPath(cur([(M - .17, .245 - .055 * b), (M - .07, .262 + .02 * b), (M, .245), (M + .07, .262 + .02 * b), (M + .17, .245 - .055 * b)]), S(.030, '#2E2028'))
    q = ret(M - .075, .245, M + .075, .385, .022); c.drawPath(q, F('#FFF3CE' if velho else '#FFFDF2')); c.drawLine(M, .25, M, .38, S(.014)); c.drawPath(q, S(.024))
    q = cur([(M - .13, .045), (M, .005), (M + .13, .045), (M + .07, .135), (M, .165), (M - .07, .135)], True, 1.15); c.drawPath(q, F('#3A2A30')); c.drawPath(q, S(.02)); c.drawPath(el(M - .045, .05, .030, .016), F('#FFFFFF', .65))
    o = 'fecho' if pisca else f.get('o', 'ponto'); sep = .195 * (1 - .22 * abs(vira)); s0, s1 = f.get('s', (0, 0))
    for s in (-1, 1):
        x = m * 1.15 + s * sep; K_ = 1.22 * (1 - .12 * max(0, s * vira)); olho(c, o, x, -.085, s, g, max(0, s1), K_, f.get('pu', .031))
        if velho: c.save(); c.translate(x, -.26 + s0); c.rotate(s * -s1); [traco(c, [(-.11, .02), (0, -.03), (.11, .015)], [w, w * 1.5, w], cr, 1, 14) for w, cr in ((.060, TR), (.034, '#E4E0DE'))]; c.restore()
        else: sobr(c, x, -.255 + s0, s, s1)
        if flor and o not in ('fecho', 'feliz', 'dorme'): [c.drawLine(x + s * .085, -.13 + d, x + s * .15, -.165 + d * 1.6, S(.018, '#2E2028')) for d in (0, .035)]

# ---------------------------------------------------------------- the drop box: two lidless halves that open like a suitcase
MAD = ('#E2BC84', '#C4955A', '#8E6236'); BW, BH = 1.28, .62
def tabua(c, x0, y0, x1, y1, cor=MAD, n=3, furos=()):
    q = ret(x0, y0, x1, y1, .035); c.drawPath(q, F(cor[1], 1, gl((x0, y0), (x1, y1), list(cor), [0, .45, 1]))); c.save(); c.clipPath(q, doAntiAlias=True)
    for i in range(1, n): y = y0 + (y1 - y0) * i / n; c.drawLine(x0, y, x1, y, S(.020, cor[2])); c.drawLine(x0, y + .018, x1, y + .018, S(.010, '#FFFFFF', .30))
    for j in range(7): x = x0 + (x1 - x0) * ((j * .37 + .11) % 1); y = y0 + (y1 - y0) * ((j * .53 + .2) % 1); traco(c, [(x, y), (x + .12, y + .012), (x + .26, y)], [.004, .014, .003], cor[2], .55, 8)
    [(c.drawPath(el(x, y, .045, .045), F('#2E1E22')), c.drawPath(el(x, y, .045, .045), S(.014, cor[2]))) for x, y in furos]; c.restore(); c.drawPath(q, S(E))
def nome_(c, s, y, t=.235): letra(c, s, 0, y, t, '#3A241C', esp=0, larg=1.36)
def caixa2(c, abre=0., dentro=None, nome=None, corda=True):
    """abre 0 shut .. 1 open. dentro(c) draws whoever is inside, between the two halves"""
    a = min(max(abre, 0), 1.15); th = a * math.radians(112); alt = BH * math.cos(th); d = .30
    if a > .02:   # lid seen from inside, hinged at the back rim
        y0 = -BH - d * .55; y1 = y0 - 1.02 * math.sin(min(th, math.pi / 2)) * (1 - .10 * max(0, a - .8)); q = pol([(-BW * .97, y0), (BW * .97, y0), (BW * 1.02, y1), (-BW * 1.02, y1)]); c.drawPath(q, F('#8E6236', 1, gl((0, y1), (0, y0), ['#B98A54', '#7A5230'], None))); [c.drawLine(-BW, y0 + (y1 - y0) * u, BW, y0 + (y1 - y0) * u, S(.018, '#5A3A22')) for u in (.33, .66)]; c.drawPath(q, S(E))
        q = pol([(-BW, -BH), (BW, -BH), (BW * .97, -BH - d * .55), (-BW * .97, -BH - d * .55)]); c.drawPath(q, F('#3E2A26')); c.drawPath(q, S(E * .8))
        if dentro: dentro(c)
    tabua(c, -BW, -BH, BW, 0, furos=[(-1.10, -.42), (-.95, -.42), (1.10, -.42), (.95, -.42)])
    if a <= .45: y = -BH - (.95 * math.sin(th)); tabua(c, -BW, y - BH * max(.12, math.cos(th * 1.6)), BW, y, furos=[] if a > .2 else [(-1.10, y - .2), (-.95, y - .2), (1.10, y - .2), (.95, y - .2)])
    if corda:
        for s in (-1, 1): x = s * .76; y = -BH * (2 if a < .05 else 1); [c.drawLine(x, 0, x, y, S(w, cr)) for w, cr in ((.085, TR), (.048, '#E8D8AC'))]
    if nome: nome_(c, nome, -BH * .5)

def paraquedas(c, t=0., abre=1., topo=-5.2, y0=-1.24, cor=('#FFFFFF', '#F2EBDC', '#C9C0CC'), al=('#9CC46A', '#7EA84C', '#58803C')):
    """canopy above the box; y0 = where the lines meet the box"""
    w = 2.45 * (.25 + .75 * abre) * (1 + .03 * math.sin(t * 3)); h = 1.65 * (1.25 - .25 * abre); yb = topo + h; n = 6; X = [(-w + 2 * w * i / n) for i in range(n + 1)]
    for i, x in enumerate(X): c.drawLine(x * .99, yb - .02, (-.76 if i < n / 2 else .76 if i > n / 2 else 0), y0, S(.030, '#5A4A50'))
    for i in range(n):   # gores
        a, b = X[i], X[i + 1]; u = lambda x: topo + h * (1 - math.sqrt(max(0, 1 - (x / w) ** 2))); p = skia.Path(); p.moveTo(0, topo); p.quadTo(a * .86, topo + .05, a, yb); p.quadTo((a + b) / 2, yb - .26, b, yb); p.quadTo(b * .86, topo + .05, 0, topo); p.close(); k = al if i % 2 else cor; c.drawPath(p, F(k[1], 1, gl((-w, topo), (w, yb), [k[0], k[1], k[2]], [0, .5, 1]))); c.drawPath(p, S(E * .9))
    p = skia.Path(); p.moveTo(-w, yb); p.quadTo(-w * .86, topo + .05, 0, topo); p.quadTo(w * .86, topo + .05, w, yb); c.drawPath(p, S(E * 1.3))

# ---------------------------------------------------------------- mule: side body, head turned to the lens when `olha` = 1
def mula(c, t=0., passo=0., anda=0., cara='tedio', olha=0., carga=None, puxa=0.):
    P_ = ('#9A8A90', '#766870', '#4E424C'); f = FACE[cara] if isinstance(cara, str) else cara; b = .03 * math.sin(4 * math.pi * passo) * anda + .01 * math.sin(t * 2); tail = math.sin(t * 2.3) * .10
    traco(c, [(-1.52, -2.25 + b), (-1.80, -2.0), (-1.78 + tail, -1.45)], [.14, .11, .07], TR, 1, 18); traco(c, [(-1.78 + tail, -1.5), (-1.80 + tail * 1.5, -1.2), (-1.74 + tail * 2, -.95)], [.10, .22, .03], TR, 1, 14)
    def perna_(x, ph, esc): a = math.sin(2 * math.pi * (passo + ph)) * anda; l = max(0, math.cos(2 * math.pi * (passo + ph))) * anda; kx, ky = x + .18 * a + .04, -.78 - .12 * l; fx, fy = x + .34 * a, -.10 - .18 * l; P = [(x, -1.55 + b), (kx, ky), (fx, fy)]; cr = P_[2] if esc else P_[1]; tira(c, P, .25, cr); q = cur([(fx - .16, fy + .10), (fx - .12, fy - .07), (fx + .12, fy - .07), (fx + .20, fy + .10)], True, .5); c.drawPath(q, F('#3E3038')); c.drawPath(q, S(E))
    perna_(-.92, .5, 1); perna_(.86, 0, 1)
    q = cur([(-1.50, -2.25 + b), (-.9, -2.48 + b), (.3, -2.38 + b), (1.05, -2.60 + b), (1.35, -2.05 + b), (1.05, -1.45 + b), (.1, -1.25 + b), (-1.0, -1.38 + b), (-1.55, -1.75 + b)], True, .85); c.drawPath(q, F(P_[1], 1, gl((0, -2.5), (0, -1.2), list(P_), None))); c.drawPath(q, S(E * 1.1)); perna_(-1.12, 0, 0); perna_(1.02, .5, 0)
    if carga: c.save(); c.translate(-.20, -2.36 + b); c.rotate(2 * math.sin(4 * math.pi * passo) * anda); q = ret(-.95, -.10, .95, .22, .1); c.drawPath(q, F('#5E8AB0')); c.drawPath(q, S(E)); carga(c); c.restore(); tira(c, [(-.15, -2.2 + b), (-.18, -1.8 + b), (-.15, -1.33 + b)], .10, '#8A5A3A')
    hx_, hy = 1.95 - .25 * olha, -3.25 + b + .12 * puxa; q = cur([(.85, -2.35 + b), (1.20, -2.95 + b), (hx_ - .35, hy - .05), (hx_ + .05, hy + .35), (1.62, -2.45 + b), (1.22, -1.85 + b)], True, .85); c.drawPath(q, F(P_[1], 1, gl((.9, -3.2), (1.7, -1.9), list(P_), None))); c.drawPath(q, S(E * 1.1)); [traco(c, [(1.0 + i * .13, -2.62 - i * .16 + b), (.88 + i * .12, -2.80 - i * .17 + b), (.95 + i * .12, -2.95 - i * .17 + b)], [.13, .09, .02], TR, 1, 8) for i in range(4)]
    c.save(); c.translate(hx_, hy); c.rotate(10 * puxa * (1 - olha)); w = 1 - .25 * (1 - olha); v = .30 * (1 - olha); back = math.radians(18 + 46 * (cara in ('bravo', 'medo')))
    for s in (-1, 1): r_ = s * back; e_ = [(s * .20, -.30), (s * .20 + .32 * math.sin(r_) - .09 * math.cos(r_), -.30 - .42 * math.cos(r_)), (s * .20 + .85 * math.sin(r_), -.30 - .85 * math.cos(r_)), (s * .20 + .42 * math.sin(r_) + .11 * math.cos(r_), -.30 - .40 * math.cos(r_) + .05)]; q = cur(e_, True, .85); c.drawPath(q, F(P_[1])); c.drawPath(q, S(E * 1.1)); traco(c, [(s * .20 + .2 * math.sin(r_), -.30 - .2 * math.cos(r_)), (s * .20 + .7 * math.sin(r_), -.30 - .7 * math.cos(r_))], [.09, .03], '#D8B4B0', 1, 8)
    q = cur([(0, -.46), (.36 * w, -.30), (.36 * w + v * .2, .10), (.30 * w + v, .62), (v, .82), (-.30 * w + v, .62), (-.36 * w + v * .2, .10), (-.36 * w, -.30)], True, .85); c.drawPath(q, F(P_[1], 1, gl((-.3, -.4), (.3, .7), list(P_), None))); c.save(); c.clipPath(q, doAntiAlias=True); c.drawPath(el(v, .66, .40, .30), F('#D8C8C4')); c.restore(); c.drawPath(q, S(E * 1.1))
    [c.drawPath(el(v + s * .12, .52, .036, .05), F('#3A2A30')) for s in (-1, 1)]; k_ = f.get('b', 0); c.drawPath(cur([(v - .17, .70 - .06 * k_), (v, .70 + .03 * k_), (v + .17, .70 - .06 * k_)]), S(.032, '#2E2028'))
    for s in (-1, 1): olho(c, f['o'], v * .35 + s * .17 * w, -.06, s, f.get('g', (0, 0)), max(0, f['s'][1]), 1.35, f.get('pu', .031)); c.save(); c.translate(v * .35 + s * .17 * w, -.06); c.scale(1.4, 1.4); sobr(c, 0, -.14 + f['s'][0], s, f['s'][1]); c.restore()
    tira(c, [(-.33 * w + v * .45, .30), (v * .6, .36), (.33 * w + v * .45, .30)], .050, '#8A5A3A', .03); c.drawPath(cur([(-.10, -.44), (-.16, -.20), (-.02, -.26), (.05, -.16), (.10, -.42)], True, .5), F(TR)); c.restore()
    return hx_ + .28, hy + .36

def aviao(c, t=0., porta=None):
    """small unmarked cabin plane flying right, big open door; porta(c) draws the passengers in the doorway (origin = door sill)"""
    A = ('#FFF6DC', '#F0DDAE', '#B89A78'); G = ('#5CA88A', '#35806A', '#1F5248')
    q = pol([(-4.0, -1.15), (-4.75, -2.75), (-4.1, -2.80), (-3.0, -1.35)]); c.drawPath(q, F(G[1], 1, gl((-4.6, -2.8), (-3, -1.1), list(G), None))); c.drawPath(q, S(.07))
    q = cur([(-4.5, -1.05), (-2.2, -1.55), (-.9, -2.05), (1.1, -2.05), (1.9, -1.45), (3.1, -1.20), (3.35, -.45), (2.9, .22), (.6, .48), (-1.6, .30), (-4.4, -.62)], True, .85); c.drawPath(q, F(A[1], 1, gl((0, -2.1), (0, .5), list(A), None))); c.save(); c.clipPath(q, doAntiAlias=True); c.drawPath(cur([(-4.8, -.72), (-1.5, -.30), (1, -.25), (3.6, -.42), (3.6, .0), (1, .12), (-1.5, .05), (-4.8, -.55)], True, .6), F(G[1])); c.restore(); c.drawPath(q, S(.075))
    q = pol([(1.05, -1.90), (1.68, -1.38), (1.50, -.95), (.98, -.95)]); c.drawPath(q, F('#8CC8E8', 1, gl((1, -1.9), (1.6, -1), ['#E4F6FF', '#7CB8DC'], None))); c.drawPath(q, S(.055))
    q = ret(-1.55, -1.75, .72, .14, .12); c.drawPath(q, F('#35262E')); c.save(); c.clipPath(q, doAntiAlias=True); c.drawPath(ret(-1.55, -.05, .72, .2), F('#7A5A44')); c.restore(); c.drawPath(q, S(.09))
    if porta: c.save(); c.translate(-.42, .02); porta(c); c.restore()
    c.drawPath(ret(-1.62, .02, .80, .20, .05), F(A[2])); c.drawPath(ret(-1.62, .02, .80, .20, .05), S(.06))
    q = pol([(-2.3, -2.12), (2.1, -2.12), (2.25, -2.30), (1.9, -2.46), (-2.1, -2.42), (-2.45, -2.26)]); c.drawPath(q, F(G[1], 1, gl((0, -2.5), (0, -2.1), list(G), None))); c.drawPath(q, S(.07)); tira(c, [(1.15, -2.1), (1.25, -1.0), (1.3, .15)], .07, A[2])
    for x in (.9, 1.9): tira(c, [(1.4, .3), (x, .75)], .09, G[1]); c.drawPath(el(x, .92, .27, .27), F('#3A2E38')); c.drawPath(el(x, .92, .27, .27), S(.05)); c.drawPath(el(x, .92, .10, .10), F('#C8BCC4'))
    q = cur([(3.1, -.85), (3.62, -.55), (3.1, -.15)], True, .6); c.drawPath(q, F(G[0])); c.drawPath(q, S(.06))
    for i in range(3): a = t * 31 + i * 2.1; c.drawPath(el(3.56, -.5, .07 + .03 * math.sin(a), 1.25), F('#FFFFFF', .20)); 
    c.drawLine(3.56, -.5 - 1.2 * math.cos(t * 31), 3.56, -.5 + 1.2 * math.cos(t * 31), S(.07, '#5A4A50', .55))

# ---------------------------------------------------------------- actor with springs
class Castor:
    """P [(q,(x,y[,z]),curve)], K {q: dict(mE, mD, inc, cab, ag, rabo, vira, pula, g)}, caras [(q, name)]"""
    PAD = dict(mE=(-.44, -.52), mD=(.44, -.52), inc=0, cab=0, ag=0, rabo=0, vira=0, pula=0, g=(0, 0))
    def __init__(s, P, K, caras, q0, q1, pelo='geronimo', U=.55, sem=0, lado=1, flor=False, cruza=None, vis=None):
        s.q0 = q0 - 20; s.n = q1 - s.q0 + 4; s.pelo, s.U, s.sem, s.lado, s.flor, s.caras, s.cruza, s.vis = pelo, U, sem, lado, flor, caras, cruza, vis; Q_ = np.arange(s.n) + s.q0; KP = [(p[0], np.r_[np.array(p[1], float), 0][:3], p[2] if len(p) > 2 else 'ease') for p in P]
        s.W = np.array([CM.entre(KP, q, 1, .0) if len(KP) > 1 else KP[0][1] for q in Q_]); v = np.r_[0, np.hypot(*np.diff(s.W[:, :2], axis=0).T)] * 30; s.vel = np.convolve(v, np.ones(5) / 5, 'same'); s.fase = np.cumsum(s.vel / 30) / (U * .95); s.and_ = np.clip(s.vel / .5, 0, 1); s.k = {k: mola(alvo(K, k, s.q0, s.n, p, 4), f=3., z=.45, r=-.6) for k, p in s.PAD.items()}
        r = random.Random(sem + 5); s.pis = []; q = q0 + r.randint(10, 50)
        while q < q1: s.pis.append(q); q += r.randint(45, 95)
    def pose(s, q):
        i = int(np.clip(q - s.q0, 0, s.n - 1)); g = {k: (tuple(map(float, v[i])) if v.shape[1] > 1 else float(v[i, 0])) for k, v in s.k.items()}; g.pop('pula'); cara = [f for a, f in s.caras if a <= q] or [s.caras[0][1]]
        return dict(g, pelo=s.pelo, cara=cara[-1], t=q / 30. + s.sem, passo=float(s.fase[i]), anda=float(s.and_[i]), lado=s.lado, flor=s.flor, pisca=any(a <= q < a + 3 for a in s.pis), cruza=bool(s.cruza and s.cruza(q)))
    def pinta(s, c, q, **k): castor(c, **dict(s.pose(q), **k))
    def desenha(s, Q, q, **k):
        if s.vis and not s.vis(q): return
        i = int(np.clip(q - s.q0, 0, s.n - 1)); return sprite(Q, q, s.W[i] + [0, 0, float(s.k['pula'][i, 0])], s.U, lambda c: s.pinta(c, q), (-1.7, 1.7, -2.3, .3), chao=s.W[i][2], **k)
