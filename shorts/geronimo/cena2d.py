# cena2d.py : characters and gags inside the 3D sets. One function per scene, same names as plano.py.
from castor import *
from ator25 import Ator2 as Ator, parede
from bonecos import EL, D, simples
import plano
from plano import xg
EL['oficial'] = D(EL['trab2'], chapeu=EL['sold'].chapeu, cab='#6A4630', cab2='#452C1E', roupa=lambda *a: simples(*a, cor=('#F4D88A', '#D9B04E', '#B08834', '#6E5220'), cinto='#4A3A24'))
_ex = exclama
def exclama(Q, q, P, q0, cor='#FFD23E', **k): _ex(Q, q, P, q0, cor, **k)   # no red outside the bandana
def no(c, x, y, k, fn): c.save(); c.translate(x, y); c.scale(k, k); fn(c); c.restore()
def rampa_(q, a, b): return suav((q - a) / max(b - a, 1))
def corda3(Q, q, A, B, queda=.25, w=.035, cor='#E8D8AC'):
    """slack rope between two world points"""
    P = []
    for t in np.linspace(0, 1, 12):
        p, z, f = proj(q, np.array(A) * (1 - t) + np.array(B) * t - [0, 0, queda * 4 * t * (1 - t)])
        if z < .3: return
        P.append((float(p[0]), float(p[1]), w * f / z))
    k = np.mean([p[2] for p in P]); Q.pinta(lambda c: [c.drawPath(cur([p[:2] for p in P]), S(k * e, cr)) for e, cr in ((1.9, TR), (1., cor))])

# ------------------------------------------------ A  too many beavers, in the wrong places
@uma
def _A():
    fz = Ator('fazend', [(0, (-.15, 2.9))], {0: dict(E=(-.42, .90), D=(.42, .90), r=12), 62: dict(E=(-.40, .35), D=(.40, .35), inc=-2), 84: dict(r=-35, E=(-.66, -.20), D=(.66, -.20), inc=4), 98: dict(r=35, inc=-4), 110: dict(ag=.22, E=(-.34, -.50), D=(.34, -.50), r=10, ramp=3), 126: dict(ag=.05, E=(-.62, .25), D=(.62, .25), r=0)},
              [(0, 'calmo'), (66, 'duvida'), (84, 'susto'), (110, 'medo'), (128, 'cansado')], 0, 150, U=.62, sem=2, olhar=[(0, None), (84, (-1.5, 2.9, .6)), (97, (1.6, 1.3, .9)), (126, None)])
    B_ = []
    def pop(x, y, z, q0, pelo, cara, U=.50, h=.0, **k): B_.append((q0, Castor([(0, (x, y, z))], {0: dict(ag=.2), q0: dict(pula=.28, ramp=3), q0 + 5: dict(pula=0, ramp=3), q0 + 16: dict(mD=(.62, -1.25)), q0 + 30: dict(mD=(.44, -.52), cab=6)}, [(0, cara)], 0, 150, pelo=pelo, U=U, sem=len(B_) * 3, lado=-1 if x < 0 else 1, vis=lambda q, a=q0: q >= a, **k)))
    pop(1.50, 1.32, .44, 80, 'a', 'feliz', .48); pop(-2.05, 2.9, .52, 84, 'b', 'sorri', .48); pop(-1.05, 3.5, 0, 88, 'c', 'uau'); pop(1.0, 3.5, 0, 92, 'b', 'feliz', .52); pop(-.62, 1.9, 0, 96, 'a', 'sorri', .44); pop(-3.2, 4.6, 0, 86, 'c', 'feliz')
    ro = Castor([(0, (2.28, 4.4))], {0: dict(vira=.9, mE=(.20, -.85), mD=(.62, -.95)), **{q: dict(cab=10 if (q // 5) % 2 else -4, ramp=4) for q in range(0, 108, 5)}, 112: dict(vira=-.2, mE=(-.6, -1.2), mD=(.6, -1.2), cab=0, pula=.1, ramp=3), 118: dict(pula=0)}, [(0, 'esperto'), (110, 'feliz')], 0, 150, pelo='a', U=.56, sem=9)
    return fz, B_, ro
def A(Q, q):
    fz, B_, ro = _A(); 
    ro.desenha(Q, q)
    for i in range(10):   # wood chips
        t = (q + i * 3) % 14 / 14; p, z, f = proj(q, (2.55 - t * (.5 + .05 * i), 4.3, .32 + .5 * t - .8 * t * t)); q < 106 and Q.pinta(lambda c: c.drawLine(float(p[0]), float(p[1]), float(p[0]) + 6, float(p[1]) + 3, S(.035 * f / z, '#F4DCA4')))
    L_ = [(2.9, fz)] + [(b.W[0][1], b) for a, b in B_ if q >= a]; [o.desenha(Q, q) for _, o in sorted(L_, key=lambda x: -x[0])]
    def sinal(c): letra(c, 'IDAHO', 0, -.14, .36, '#4A2A22', esp=0); letra(c, '1948', 0, .19, .27, '#2F6A80', esp=0)
    parede(Q, q, (-1.25, .855, 1.38), 1., sinal, (-.7, .7, -.45, .45)); exclama(Q, q, (.42, 2.8, 2.30), 86); [poeira(Q, q, (x, 4.7, .05), (.8), 114, 6, vida=16, alfa=.45, seed=i) for i, x in enumerate((-1.2, 0, 1.2, 2.2))]

# ------------------------------------------------ B  the mules hated it
UB = .60
def xm(q): return float(np.interp(q, [134, 196, 204], [-1.75, -.12, 0]))
@uma
def _B(): return Ator('oficial', [(134, (.75, .95)), (200, (1.98, 1.1)), (258, (1.98, 1.1))], {134: dict(E=(-.72, .30), D=(.42, .90), r=70), 204: dict(E=(-.80, .10), D=(-.50, .20), r=-50, inc=14, ag=.15), 222: dict(inc=18), 234: dict(inc=12), 246: dict(inc=18)}, [(134, 'calmo'), (196, 'susto'), (206, 'foco'), (224, 'medo')], 134, 258, U=.62, sem=3, olhar=[(134, None), (206, (.9, 1.5, 1.9))])
def B(Q, q):
    of = _B(); X = xm(q); an = 1 - rampa_(q, 196, 205); ol = rampa_(q, 210, 217); t = q / 30.; bat = max(0, 1 - abs(q - 177) / 5) + max(0, 1 - abs(q - 165) / 4)
    def carga(c):
        def rabao(c, x, a):   # the slap: a tail swings over the side of the crate
            c.save(); c.translate(x, -.42); c.rotate(a); q_ = cur([(0, -.09), (.30, -.17), (.66, -.16), (.80, 0), (.66, .15), (.30, .13), (0, .08)], True, 1.5); c.drawPath(q_, F('#66504A')); c.drawPath(q_, S(.05)); [c.drawLine(d, -.14, d + .10, .14, S(.014)) for d in (.2, .32, .44, .56, .68)]; c.restore()
        c.save(); c.translate(-.02, -.05); c.scale(.66, .66); [(c.save(), c.translate(x, y), castor(c, p, k, vira=v, pernas=False, cab=cb, inc=cb, t=t + x), c.restore()) for x, y, p, k, v, cb in ((-.66, -.30 + .03 * math.sin(t * 9), 'a', 'feliz' if q < 212 else 'uau', -.4, 5 * math.sin(t * 7)), (.66, -.30 + .03 * math.sin(t * 9 + 2), 'b', 'esperto' if q < 212 else 'uau', .5, 5 * math.sin(t * 7 + 1)))]; rabao(c, -1.0, 165 - 70 * bat); tabua(c, -1.38, -.74, 1.38, 0, furos=[(-.9, -.3), (-.7, -.3), (.9, -.3), (.7, -.3)]); c.restore()
    m = sprite(Q, q, (X, 1.6, 0), UB, lambda c: mula(c, t, X / (UB * 1.36), an, 'tedio' if q < 176 else 'cansado' if q < 211 else 'bravo', ol, carga, 1 - an), (-2.4, 3.1, -4.9, .3))
    hal = np.array([X + (2.22 - .30 * ol) * UB, 1.55, (2.62 - .10 * ol) * UB]); i = int(np.clip(q - of.q0, 0, of.n - 1)); mao = of.W[i] + [-.30, -.05, 1.17]; corda3(Q, q, hal, mao, .22 * an + .03); of.desenha(Q, q)
    if 176 <= q < 186: p, z, f = proj(q, (X - .75, 1.5, 1.60)); Q.estrela(float(p[0]), float(p[1]), 90 * math.sin((q - 176) / 10 * math.pi), '#FFFFFF', 1, 12)
    for s in (-1, 1):   # steam from the nostrils
        q >= 216 and poeira(Q, q, (X + 1.7 * UB + s * .16, 1.45, 1.55), .28, 216, 4, vida=16, vx=s * .8, vz=.1, alfa=.75, cor=('#E8EEF4', '#FFFFFF', '#FFFFFF'), cont=(216, 258), prof=False)
    poeira(Q, q, (X, 1.5, .03), .5, 134, 5, vida=20, alfa=.35, cont=(134, 200))

# ------------------------------------------------ C  leftover war parachutes
def pano_(c, s, q):   # an armful of parachute cloth
    a, b = np.array(s.J['E']), np.array(s.J['D']); u = rampa_(q, 318, 328); q_ = None; n = 6; w = b - a; L_ = .35 + .95 * u
    for i in range(n):
        p0, p1 = a + w * i / n, a + w * (i + 1) / n; d = .05 * math.sin(q * .18 + i); p = skia.Path(); p.moveTo(*map(float, p0)); p.lineTo(*map(float, p1)); p.lineTo(float(p1[0]) + d, float(p1[1]) + L_); p.quadTo(float((p0 + p1)[0] / 2) + d, float(p0[1]) + L_ - .14, float(p0[0]) + d, float(p0[1]) + L_); p.close(); k = ('#9CC46A', '#7EA84C', '#58803C') if i % 2 else ('#FFFFFF', '#F2EBDC', '#C9C0CC'); c.drawPath(p, F(k[1], 1, gl((0, float(a[1])), (0, float(a[1]) + L_), list(k), None))); c.drawPath(p, S(.035))
@uma
def _C():
    of = Ator('oficial', [(242, (-1.15, 1.7)), (292, (-.28, 1.6)), (369, (-.28, 1.6))], {242: dict(E=(-.42, .9), D=(.42, .9), r=60), 288: dict(r=0, E=(-.40, .75), D=(.40, .75)), 302: dict(ag=.35, fr=10), 318: dict(ag=0, fr=0, E=(-.80, .18), D=(.80, .18), ramp=6), 340: dict(r=22, cab=4), 352: dict(inc=3)}, [(242, 'duvida'), (292, 'foco'), (322, 'uau'), (338, dict(o='lido', b='canto', s=(.0, 10, -.05, -4))), (350, 'esperto')], 242, 369, U=.62, sem=4, frente=lambda c, s, q: q >= 312 and pano_(c, s, q), olhar=[(242, None), (300, (-.2, 1.2, .8)), (336, (1.05, 1.45, 1.1))])
    be = Castor([(242, (1.05, 1.5, .50))], {242: dict(vira=-.3, cab=0), 300: dict(cab=-6), 341: dict(vira=-.7, cab=0), 352: dict(vira=0, mE=(-.60, -.95), mD=(.60, -.95), inc=3)}, [(242, 'neutro'), (344, 'tedio'), (351, 'susto')], 242, 369, pelo='geronimo', U=.55, sem=5)
    return of, be
def C(Q, q):
    def tx(c): letra(c, 'WAR SURPLUS', 0, 0, .34, '#4A2A22', esp=0, larg=2.05)
    parede(Q, q, (0, 3.79, 2.75), 1., tx, (-1.4, 1.4, -.5, .5)); of, be = _C(); of.desenha(Q, q); be.desenha(Q, q); exclama(Q, q, (1.05, 1.4, 1.95), 351)

# ------------------------------------------------ G  the test pilot
@uma
def _G(): return Castor([(353, (-.38, 1.2))], {353: dict(vira=-.6, mE=(-.52, -.42), mD=(.52, -.42), inc=0), 398: dict(vira=.1), 428: dict(vira=.3, cab=-3), 442: dict(cab=4)}, [(353, 'orgulho'), (404, 'tedio'), (440, 'bravo')], 353, 470, U=.62, sem=1, lado=-1, cruza=lambda q: q >= 424)
def manga_(Q, q, P=(3.9, 11, 4.2)):   # windsock
    def fn(c):
        for i in range(5): a, b = i * .42, (i + 1) * .42; y = lambda x: .10 * x * x + .07 * math.sin(q * .3 + x * 3) * x; w0, w1 = .30 - .035 * i, .30 - .035 * (i + 1); p = pol([(a, y(a) - w0), (b, y(b) - w1), (b, y(b) + w1), (a, y(a) + w0)]); c.drawPath(p, F('#F49A2E' if i % 2 == 0 else '#FFFFFF')); c.drawPath(p, S(.05))
    sprite(Q, q, P, 1., fn, (-.3, 2.5, -.7, 1.2), sombra=0)
def fundo_campo(Q, q): manga_(Q, q); sprite(Q, q, (4.6, 19, 0), .72, lambda c: (c.translate(0, -1.2), c.scale(-1, 1), aviao(c, 0)), (-5, 5, -4.2, .3))
def G(Q, q):
    fundo_campo(Q, q); sprite(Q, q, (.85, 1.5, 0), .58, lambda c: caixa2(c, 0, nome='GERONIMO'), (-1.6, 1.6, -1.6, .2)); _G().desenha(Q, q); poeira(Q, q, (-3, 3.5, .1), 1.1, 340, 6, vida=60, vx=1.6, alfa=.28, cont=(340, 470))

# ------------------------------------------------ H  dropped, again, and again
POUSO = (471, 520, 566); CORTE = (454, 497, 544, 605)
def lousa(Q, q, P, n):
    def fn(c): letra(c, 'DROPS', 0, -.30, .24, '#F4F0E4', esp=0); [traco(c, [(-.26 + i * .26, -.06), (-.24 + i * .26, .16), (-.27 + i * .26, .40)], [.045, .055, .040], '#FFF6DC', 1, 10) for i in range(n)]
    parede(Q, q, P, 1., fn, (-.65, .65, -.6, .6))
def H(Q, q):
    k = 0 if q < CORTE[1] else 1 if q < CORTE[2] else 2; q0 = POUSO[k]; fundo_campo(Q, q); lousa(Q, q, (-1.50, 2.855, 1.55), sum(q >= p + 5 for p in POUSO))
    t = q - q0; U = .60; z = max(0, -t) * .125; ab = salta(t - 3, 1., .35, .55) if t >= 3 else 0; inc = (7 * math.sin(q * .22)) * (t < 0); sq = .14 * math.exp(-max(t, 0) * .5) * (t >= 0); cara = (('susto', 'uau'), ('tedio', 'bravo'), ('cansado', 'fecho'))[k][0 if t < 14 else 1]
    def quem(c): c.save(); up = salta(t - 4, .9, .35, .6) if t >= 4 else 0; c.translate(0, .55 - .72 * up); castor(c, 'geronimo', cara, pernas=False, t=q / 30, cab=(0, -5, 14)[k], inc=(0, 0, 7)[k], mE=(-.62, -1.0) if k == 0 and t < 16 else (-.5, -.62), mD=(.62, -1.0) if k == 0 and t < 16 else (.5, -.62), g=(0, .3 if k else 0)); c.restore()
    def fn(c):
        c.save(); c.rotate(inc); c.scale(1 + sq * .5, 1 - sq)
        if t < 0: paraquedas(c, q / 30, 1)
        caixa2(c, ab, quem, 'GERONIMO'); c.restore()
    if t >= 0:   # canopy settles behind the box
        v = rampa_(t, 0, 16); sprite(Q, q, (.38 + .55 * v, 1.95, 0), U, lambda c: (c.save(), c.rotate(38 * v), c.scale(1 + .1 * v, 1 - .74 * v), paraquedas(c, q / 30, 1 - .1 * v, -5.2 + 2.6 * v), c.restore()) if v < .97 else None, (-4.5, 5.5, -6, .5), sombra=.3)
        c_ = [(-1.5, 0), (-1.1, -.34), (-.5, -.28), (0, -.50), (.6, -.30), (1.2, -.38), (1.7, 0)]; v > .5 and sprite(Q, q, (1.15, 2.1, 0), U, lambda c: (c.scale(v, v), c.drawPath(cur(c_, False, 1.5), F('#F2EBDC', 1, gl((-1.5, 0), (1.7, 0), ['#FFFFFF', '#9CC46A', '#F2EBDC', '#7EA84C', '#E4DCD4'], [0, .3, .5, .75, 1]))), c.drawPath(cur(c_, False, 1.5), S(E * 1.2))), (-2, 2.2, -.9, .2))
    sprite(Q, q, (.38, 1.4, z), U, fn, (-3.2, 3.2, -5.9, .4), chao=0); [poeira(Q, q, (.38 + s * .7, 1.3, .04), .7, p, 7, vida=14, vx=s * 1.6, alfa=.5, seed=p + s) for p in POUSO for s in (-1, 1) if k == POUSO.index(p)]
    (k == 2 and t > 16) and exclama(Q, q, (1.0, 1.3, 1.75), 584, txt='...', cor='#FFFFFF', esc=.9, dur=40)

# ------------------------------------------------ I  climbs back in the box
@uma
def _I():
    of = Ator('oficial', [(587, (3.3, 2.5)), (634, (1.55, 2.0)), (718, (1.45, 1.95))], {587: dict(E=(-.42, .9), D=(.42, .9), r=-70), 634: dict(r=-35, E=(-.55, .45), D=(.55, .45)), 658: dict(E=(-.70, .10), D=(.45, .80), inc=-3), 684: dict(r=-10, E=(-.66, .30), D=(.66, .30), cab=6, inc=3)}, [(587, 'sorri'), (640, 'duvida'), (662, 'uau'), (688, 'confuso')], 587, 718, U=.62, sem=7, olhar=[(587, None), (636, (-.4, 1.3, .8)), (664, (.15, 1.4, .8)), (696, None)])
    g = Castor([(587, (-1.15, 1.25)), (637, (-1.15, 1.25)), (656, (-.45, 1.25), 'lin'), (664, (.05, 1.38), 'lin')], {587: dict(vira=-.2), 629: dict(vira=.8, cab=-4, ramp=3), 634: dict(ag=.25, cab=10, mE=(-.40, -.25), mD=(.40, -.25)), 652: dict(ag=.1), 656: dict(pula=.50, ag=.1, ramp=5)}, [(587, 'orgulho'), (629, 'susto'), (634, 'fecho'), (641, 'cansado')], 587, 718, U=.55, sem=2, lado=-1)
    return of, g
def I(Q, q):
    fundo_campo(Q, q); lousa(Q, q, (-1.95, 3.555, 1.55), 3); of, g = _I(); of.desenha(Q, q); dentro = q >= 662; ab = 1 - rampa_(q, 672, 680) if q >= 672 else 1
    def quem(c): d = rampa_(q, 662, 674); c.save(); c.translate(0, -.16 + .50 * d); castor(c, 'geronimo', 'cansado' if q < 668 else 'fecho', pernas=False, t=q / 30, ag=.15, mE=(-.5, -.62), mD=(.5, -.62)); c.restore()
    sq = .10 * math.exp(-(q - 680) * .4) if q >= 680 else 0; sprite(Q, q, (.15, 1.5, 0), .58, lambda c: (c.scale(1 + sq, 1 - sq), caixa2(c, ab, quem if dentro else None, 'GERONIMO')), (-1.8, 1.8, -2.9, .2)); dentro or g.desenha(Q, q, frente=.35)
    exclama(Q, q, (-1.05, 1.2, 1.65), 629); [poeira(Q, q, (.15 + s * .7, 1.35, .04), .5, 680, 5, vida=16, vx=s * .8, alfa=.5, seed=s) for s in (-1, 1)]

# ------------------------------------------------ K  seventy-six dropped, seventy-five made it
@uma
def _K():
    hat = lambda c, s, q: q >= 806 and (c.save(), c.translate(float(s.J['D'][0]) - .10, float(s.J['D'][1]) - .02), c.rotate(-12), c.scale(.80, .80), c.translate(0, .42), HAT[EL['oficial'].chapeu](c, D(vira=0, hp=2)), c.restore())
    of = Ator('oficial', [(701, (.15, 1.8))], {701: dict(E=(-.42, .9), D=(.42, .9), r=0, cab=0), 786: dict(E=(-.42, .9), D=(.42, .9)), 796: dict(D=(.40, -.62), E=(-.42, .9), ramp=6), 806: dict(D=(.02, .42), E=(-.16, .50), cab=8, fr=8, ramp=7)}, [(701, 'uau'), (782, 'susto'), (800, 'triste')], 701, 835, U=.62, sem=3, frente=hat, semchapeu=lambda q: q >= 806, olhar=[(701, (0, 6, 9)), (790, None)])
    r = random.Random(4); L_ = []
    for j in range(24): y = 7 + j * 1.25; L_.append((r.uniform(-.34, .34) * (y + 4) * .95, y, (y + 3) * r.uniform(.42, 1.18) + 1.6, r.uniform(0, 6), r.uniform(.030, .045), j))
    return of, L_
def K(Q, q):
    of, L_ = _K(); caras = ('feliz', 'uau', 'susto', 'sorri')
    for x, y, z, a, v, j in reversed(L_):
        def fn(c, a=a, j=j):
            c.save(); c.rotate(6 * math.sin(q * .06 + a)); paraquedas(c, q / 30 + a, 1, cor=('#FFFFFF', '#F2EBDC', '#C9C0CC'), al=[('#9CC46A', '#7EA84C', '#58803C'), ('#FFD878', '#F0B03C', '#B87C20'), ('#8CCCEC', '#4E9CCC', '#2E6C98')][j % 3]); caixa2(c, 0); c.restore()
        sprite(Q, q, (x + .25 * math.sin(q * .03 + a), y, max(z - v * (q - 701), .0)), .62, fn, (-3.2, 3.2, -5.9, .4), sombra=0)
    of.desenha(Q, q)
    if q >= 715:   # the counter
        cai = q >= 778; t = q - (778 if cai else 715); k = salta(t, .8, .3, .6); y = 470 + (0 if cai else 0); a = min(1, (835 - q) / 5)
        Q.pinta(lambda c: (c.save(), c.translate(540, y), c.scale(k, k), c.rotate(4 * math.sin(t * .8) * math.exp(-t * .15)), letra(c, '75' if cai else '76', 0, 0, 330, '#FFFFFF' if cai else '#FFD23E'), c.restore()), alfa=a)
        if cai and t < 22: Q.pinta(lambda c: (c.save(), c.translate(860 + t * 3, 330 - t * 5), letra(c, '-1', 0, 0, 120, '#F49A2E'), c.restore()), alfa=1 - t / 22)

# ------------------------------------------------ L  first flight out, with three females
def L(Q, q):
    t = q / 30.; z = 30 + .10 * math.sin(t * 2.1); g = salta(q - 888, .9, .28, .5) if q >= 888 else 0
    def gente(c):
        c.save(); c.clipRect(skia.Rect.MakeLTRB(-1.10, -1.72, 1.11, .0), doAntiAlias=True); c.scale(.74, .74)
        def um(x, y, p, k, v, d, e=1., **kw): u = salta(q - 888 - d, .9, .30, .5) if q >= 888 + d else 0; c.save(); c.translate(x, y + 2.2 * (1 - u) * (p != 'geronimo')); c.scale(e, e); castor(c, p, k, flor=p != 'geronimo', vira=v, pernas=False, t=t + x, **kw); c.restore()
        um(-.02, -.62, 'c', 'uau', 0, 6, .86); um(-.86, -.02, 'a', 'feliz', .5, 0, .92); um(.86, -.02, 'b', 'sorri', -.5, 3, .92); um(0, .12, 'geronimo', 'orgulho' if q < 896 else 'susto', .35 if q < 896 else 0, 0, .94, mE=(-.5, -.62), mD=(.5, -.62)); c.restore()
    sprite(Q, q, (xg(q), 0, z), .82, lambda c: (c.rotate(1.6 * math.sin(t * 1.7)), aviao(c, t, gente)), (-5.2, 4.2, -3.3, 1.5), sombra=0, chao=0)
    r = random.Random(2)
    for i in range(12):   # wind streaks
        u = ((q * (1.6 + .05 * i) + i * 23) % 90) / 90; x = xg(q) + 5.5 - 11 * u; p, zz, f = proj(q, (x, r.uniform(-2, 4), r.uniform(28.4, 33))); w = 1.1 * f / max(zz, 1); zz > 1 and Q.pinta(lambda c: c.drawLine(float(p[0]), float(p[1]), float(p[0]) + w, float(p[1]), S(.018 * f / zz + 1, '#FFFFFF', .45 * math.sin(math.pi * u))))

# ------------------------------------------------ R, T  they landed; Geronimo stayed
CX = ((-.75, 1.5, 940), (1.10, 2.5, 947))
@uma
def _R():
    f = lambda a, b, x1, y1, x2, y2, p, s: Castor([(922, a), (968 + s, a), (980 + s, (x1, y1), 'lin'), (1012 + s, (x2, y2), 'lin'), (1150, (x2 + .01, y2))], {922: dict(vira=.3), 968 + s: dict(pula=.38, ramp=4), 974 + s: dict(pula=0, ramp=4), 975 + s: dict(vira=.8 if x2 > x1 else -.8), 1016 + s: dict(vira=0, mD=(.60, -1.15)), 1036 + s: dict(mD=(.44, -.52)), 1060 + s: dict(ag=.3, mE=(-.2, -.45), mD=(.3, -.45)), 1084 + s: dict(ag=0), 1110 + s: dict(ag=.3)}, [(922, 'uau'), (976, 'feliz'), (1020, 'sorri')], 922, 1150, pelo=p, U=.52, sem=s, flor=True, vis=lambda q: q >= 966 + s)
    return [f((-.46, 1.45), 0, .10, 1.35, .62, 1.15, 'a', 0), f((.80, 2.4), 0, .55, 2.5, .16, 3.5, 'b', 4), f((1.35, 2.4), 0, 1.35, 1.9, 1.45, 1.55, 'c', 8)]
def caixas(Q, q, fecha=None):
    for j, (x, y, q0) in reversed(list(enumerate(CX))):
        t = q - q0; z = max(0, -t) * .13; ab = salta(t - 8, 1., .35, .55) if t >= 8 else 0; ab = ab if fecha is None or j else ab * fecha; sq = .12 * math.exp(-max(t, 0) * .5) * (t >= 0)
        def quem(c, j=j):
            if j == 0:
                d = (1 - fecha) if fecha is not None else 0; cz = q >= 1036 and q < 1106; cara = 'susto' if q < 966 else 'tedio' if q < 1046 else 'bravo'; g = (0, 0) if q < 1066 else (.8, -.2) if q < 1078 else (-.8, -.2) if q < 1088 else (0, 0); cara = dict(FACE[cara], g=g) if cara != 'susto' else cara; c.save(); c.translate(-.34 if q < 966 else -.34 * (1 - rampa_(q, 968, 984)), -.14 + .45 * d); castor(c, 'geronimo', cara, pernas=False, cruza=cz, t=q / 30, g=g, mE=(-.5, -.62) if q < 1100 else (-.62, -1.05), mD=(.5, -.62) if q < 1100 else (.62, -1.05), pisca=1058 <= q < 1061 or 1096 <= q < 1099); c.restore()
                q < 966 and no(c, .52, -.12, .92, lambda c: castor(c, 'a', 'uau', flor=True, pernas=False, t=q / 30))
            elif q < 970: q < 970 and no(c, -.5, -.12, .92, lambda c: castor(c, 'b', 'sorri', flor=True, pernas=False, t=q / 30)); q < 974 and no(c, .5, -.12, .92, lambda c: castor(c, 'c', 'uau', flor=True, pernas=False, t=q / 30))
        def fn(c, t=t, ab=ab, sq=sq, j=j): c.rotate(6 * math.sin(q * .2 + j) * (t < 0)); c.scale(1 + sq * .5, 1 - sq); t < 0 and paraquedas(c, q / 30 + j, 1); caixa2(c, ab, quem, 'GERONIMO' if j == 0 else None); (j == 0 and q >= 1124 and fecha is not None) and espia(c, q)
        sprite(Q, q, (x, y, z), .55, fn, (-3.2, 3.2, -5.9, .4), chao=0)
        if t >= 0: [poeira(Q, q, (x + s * .6, y - .1, .04), .7, q0, 7, vida=20, vx=s, alfa=.6, seed=j + s, cor=('#A8B878', '#D4DCA8', '#F4F4D8')) for s in (-1, 1)]
def espia(c, q):   # two eyes behind the air holes
    a = min(1, (q - 1124) / 3); f = 3 <= (q - 1130) % 17 < 5; [(c.drawPath(el(s * .30, -.90, .115, .085 * a), F('#2E1E22')), f or c.drawPath(el(s * .30, -.90, .075, .060 * a), F('#FFFFFF')), f or c.drawPath(el(s * .30 + .02, -.895, .030, .036 * a), F('#2E2028'))) for s in (-1, 1)]
def R(Q, q):
    L_ = _R(); [o.desenha(Q, q) for o in L_ if o.W[int(np.clip(q - o.q0, 0, o.n - 1))][1] > 2.45]; caixas(Q, q); [o.desenha(Q, q) for o in L_ if o.W[int(np.clip(q - o.q0, 0, o.n - 1))][1] <= 2.45]
def T(Q, q): _R()[1].desenha(Q, q); caixas(Q, q, 1 - rampa_(q, 1108, 1116)); q >= 1116 and [poeira(Q, q, (-.75 + s * .6, 1.4, .04), .4, 1116, 5, vida=16, vx=s * .7, alfa=.5, seed=s, cor=('#A8B878', '#D4DCA8', '#F4F4D8')) for s in (-1, 1)]
