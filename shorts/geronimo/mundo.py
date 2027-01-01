# mundo.py : 3D sets, one function per scene. Metres, ground at z = 0.
from kit import *
import paisagem as PG, natureza as N, joias as JO, verde as VD, plano
from refina import chao4
from plano import xg
_cx = N.caixote
def caixote_(p, d=(.7, .45, .42), rot=0, **k): return _cx(p, d, rot, m=mtex('caixote_g', 'tabuado9', (1.1, 1.1), alt='tabuado9_alt', fb=.6, rug=.85, tinta='#B8B09C', cor_mul=1.9), **k)
N.caixote = caixote_
def rg(s): return np.random.default_rng(s)
VERDE = ('#4C6E34', '#6C9142', '#8FAE54', '#B4C672'); TERRA = ('#8A6844', '#B08C5C', '#CDAA74', '#E6CC98')
CAP = ('#7E9E46', '#5F8438', '#A2B858', '#8AA64C')
def chao(cores=VERDE, rastro=None, cascalho=.35, tam=900, z=0.):
    m = chao4('g', cores, 1., cascalho=cascalho, racha=0., rastro=rastro, neb=('#BCD6DC', 70, 800, .7)); n = 60; r = np.linspace(-1, 1, n); r = np.sign(r) * np.abs(r) ** 2.2 * tam; X, Y = np.meshgrid(r, r); D = np.hypot(X, Y); Z = z + np.where(D > 40, np.sin(X * .02) * np.cos(Y * .017) * np.clip((D - 40) / 200, 0, 1) * 4, 0)
    V = np.c_[X.ravel(), Y.ravel(), Z.ravel()]; I = np.arange(n * n).reshape(n, n); F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4); malha('chao', V, F, m, V[F.ravel()][:, :2], liso=True)
def pinheiros(P, H, seed=1, n=11, cam=6, pal=('#2F6A44', '#3E7E4C', '#28583E', '#4E8E50')):
    """conifers: stacked ragged cones in one mesh with vertex colour. P (m,2 or 3), H heights"""
    r = rg(seed); P = np.asarray(P, float); P = np.c_[P, np.zeros(len(P))] if P.shape[1] == 2 else P; V, F, C = [], [], []; k = 0; pc = [np.array(lin(c)) for c in pal]; tr = np.array(lin('#6A4A38')); a = np.arange(2 * n) * math.pi / n
    for p, h in zip(P, H):
        cr = pc[r.integers(len(pc))] * r.uniform(.85, 1.2); g = h * .030
        t = np.arange(6) * math.pi / 3; V += [np.c_[p[0] + g * np.cos(t), p[1] + g * np.sin(t), np.full(6, p[2] - .05)], np.c_[p[0] + g * np.cos(t), p[1] + g * np.sin(t), np.full(6, p[2] + h * .3)]]; C += [np.tile(tr, (12, 1))]; F += [(k + i, k + (i + 1) % 6, k + 6 + (i + 1) % 6) for i in range(6)] + [(k + i, k + 6 + (i + 1) % 6, k + 6 + i) for i in range(6)]; k += 12
        for j in range(cam):
            u = j / cam; z0 = p[2] + h * (.13 + .80 * u); R = h * .215 * (1 - u) ** .85 + h * .018; z1 = z0 + h * (.27 - .10 * u); f = r.uniform(0, 6); rr = R * np.where(np.arange(2 * n) % 2, .72, 1.) * r.uniform(.88, 1.1, 2 * n); zz = z0 - np.where(np.arange(2 * n) % 2, 0, h * .022)
            V += [np.c_[p[0] + rr * np.cos(a + f), p[1] + rr * np.sin(a + f), zz], np.array([[p[0], p[1], z1]]), np.array([[p[0], p[1], z0 + h * .03]])]; C += [np.where((np.arange(2 * n) % 2)[:, None], cr * .75, cr * 1.15), (cr * .8)[None], (cr * .35)[None]]; F += [(k + i, k + (i + 1) % (2 * n), k + 2 * n) for i in range(2 * n)] + [(k + (i + 1) % (2 * n), k + i, k + 2 * n + 1) for i in range(2 * n)]; k += 2 * n + 2
    return malha('pinheiros', np.concatenate(V), np.array(F), mat('pinho', rug=.9, esp=.05, atrib='cor'), cor=np.concatenate(C))
def mata(area, n, h=(4, 8), seed=2, fora=None, **k):
    r = rg(seed); P = np.c_[r.uniform(area[0], area[1], n), r.uniform(area[2], area[3], n)]; P = P[~fora(P[:, 0], P[:, 1])] if fora else P; return pinheiros(P, r.uniform(*h, len(P)), seed, **k)
def tufos(area, n, seed=2, t=(.06, .20), fora=None, pal=CAP):
    r = rg(seed); P = np.c_[r.uniform(area[0], area[1], n), r.uniform(area[2], area[3], n), np.zeros(n)]; P = P[~fora(P[:, 0], P[:, 1])] if fora else P; return VD.capim(P, r.uniform(*t, len(P)) * np.clip(np.hypot(P[:, 0], P[:, 1]) / 14, 1, 2.2), seed, pal=pal, n=(10, 18) if n < 500 else (7, 12), seco=0.)
def seixos(area, n, seed=3, t=(.015, .06), fora=None, pal=('#9A948E', '#B8B0A4', '#7E7A7C', '#CFC6B4')):
    r = rg(seed); P = np.c_[r.uniform(area[0], area[1], n), r.uniform(area[2], area[3], n), np.zeros(n) - .005]; P = P[~fora(P[:, 0], P[:, 1])] if fora else P; return pedras('seixos', P, r.uniform(*t, len(P)), seed, 1, pal=list(pal))
def base(rot=20, cores=VERDE, rastro=None, cascalho=.35, serras=1):
    mundo('ceu4_dia', amb='#8CB0F4', forca=.66, rot=rot, chao='#8FA860'); sol(plano.SOL, 4.3, '#FFF0CE'); chao(cores, rastro, cascalho)
    for i, (d, h, c) in enumerate(((880, 150, '#7E96C0'), (620, 84, '#5E86A0'), (380, 36, '#4E8068'))): PG.serra(c, d, h, 0, 360, serras + i)
def flores(L_): [JO.flor((x, y, 0), s, c, i) for i, (x, y, s, c) in enumerate(L_)]
MAD = lambda c='#C8B89C': mtex('tab' + c, 'tabuado9', (.5, .5), alt='tabuado9_alt', fb=.6, rug=.9, tinta=c, cor_mul=1.7)
PAU = lambda: mtex('pau_g', 'dormente', (1, 1), alt='dormente_alt', rug=.9, tinta='#9A8878')
def placa(x, y, z, w, h, pe=True, cor='#E8E0CC', lousa=False):
    caixa('placa', (w, .07, h), (x, y, z), mat('lousa', '#2C4A40', rug=.9) if lousa else MAD(cor), eixo=0, bis=.015)
    for a, b in (((w + .12, .11, .09), (x, y, z + h / 2)), ((w + .12, .11, .09), (x, y, z - h / 2)), ((.09, .11, h + .09), (x - w / 2, y, z)), ((.09, .11, h + .09), (x + w / 2, y, z))): caixa('mold', a, b, PAU(), bis=.015)
    if pe: [caixa('pe', (.10, .10, z), (x + s * w * .38, y + .07, z / 2), PAU(), bis=.012) for s in (-1, 1)]
def tomba(antes, p, chaves_):
    """parents everything created since `antes` to a pivot and swings it"""
    v = vazio('pivo', p)
    for o in [o for o in bpy.data.objects if o not in antes and o is not v and o.parent is None]: o.parent = v; o.matrix_parent_inverse = Matrix.Translation([-a for a in p])
    chaves(v, 'rotation_euler', chaves_); return v
# ------------------------------------------------ 1 orchard
def A():
    base(60); N.casa((-4.6, 17, 0), 1.15, .22, '#F2E4C4', '#4E7A8A'); bpy.data.objects['cham'].data.materials[0] = mat('cinza_c', '#8C8078', rug=.9); tufos((-12, 12, 3, 40), 900, 2); tufos((-5, 5, -3, 3), 120, 5, (.05, .12)); mata((-60, 60, 48, 110), 260, (7, 13), 4); seixos((-5, 5, -4, 6), 250)
    for i, (x, y) in enumerate(((4.9, 9.5), (-7.5, 10.5), (7.6, 14), (1.9, 15), (5.2, 20), (-1.2, 24))): VD.arvore((x, y, 0), 1.05, i + 2, tr='#A08470'); pedras('fruta', np.c_[rg(i).normal(x, .8, 16), rg(i + 9).normal(y - .6, .5, 16), rg(i + 5).uniform(2.4, 4., 16)], np.full(16, .10), i, 1, pal=['#F2C23A', '#F0A830'])
    N.cerca((-14, 5.2, 0), (-1.7, 5.2, 0), seed=2); N.cerca((3.2, 5.2, 0), (14, 5.2, 0), seed=5); ant = set(bpy.data.objects); N.cerca((-1.7, 5.2, 0), (3.2, 5.2, 0), seed=7); tomba(ant, (.7, 5.2, 0), [(0, (0, 0, 0)), (113, (0, 0, 0)), (117, (1.25, 0, .05)), (150, (1.25, 0, .05))])
    ant = set(bpy.data.objects); VD.arvore((2.75, 4.6, .25), 1.0, 31, tr='#B89878'); tomba(ant, (2.75, 4.6, .25), [(0, (0, 0, 0)), (92, (0, -.03, 0)), (102, (0, -.16, 0)), (109, (0, -.70, 0)), (114, (0, -1.42, 0)), (117, (0, -1.32, 0)), (121, (0, -1.40, 0)), (150, (0, -1.40, 0))])
    torno('toco', [(.20, 0), (.17, .12), (.04, .36), (.001, .38)], (2.75, 4.6, 0), mat('toco', '#F0D8A0', rug=.8), n=14); placa(-1.25, .9, 1.38, 1.25, .78)
    N.caixote((1.55, 1.3, 0), (.72, .5, .42), -.15); N.caixote((-2.1, 2.9, 0), (.8, .55, .5), .2); JO.frente('seco', [(-2.0, -.9, .30), (1.7, -2.1, .28)])
# ------------------------------------------------ 2 mountain trail
def B():
    base(150, rastro=None, serras=5); tr = lambda x, y: np.abs(y - 1.4 - .25 * np.sin(x * .8)) < 1.15
    caminho = [((x, 1.4 + .25 * math.sin(x * .8), .012), (0, 1, 0)) for x in np.linspace(-16, 16, 60)]; varre('trilha', [(-1.0, 0), (1.0, 0)], caminho, mtex('trilha', 'terra', (.5, .5), rug=.98, tinta='#AEB4A8', cor_mul=1.35), fecha=False)
    tufos((-14, 14, 2.6, 26), 800, 3, fora=tr); tufos((-7, 7, -4, .1), 130, 8, (.06, .16), fora=tr); seixos((-8, 8, -3, 5), 700, 4); pedras('rochas', np.array([[-3.4, 4.2, .1], [3.9, 4.6, .2], [5.4, 3.7, 0], [-5.6, 5.5, .3]]), np.array([.7, 1.0, .5, 1.2]), 4, 2, pal=['#9A92A0', '#B0A8B0'])
    mata((-34, 34, 7, 60), 230, (4, 9), 6); mata((-9, 9, 6.0, 9), 8, (3, 5), 12); JO.frente('seco', [(-2.6, -1.5, .3), (2.9, -1.2, .32)]); flores([(-1.2, -.6, 1.1, '#FFE06A'), (-.9, -.9, .9, '#FFFFFF'), (2.4, -.3, 1., '#FFE06A')])
# ------------------------------------------------ 3 surplus shed
def C():
    base(200, TERRA, cascalho=.3); w = MAD('#A8A294'); caixa('fundo', (7, .12, 5.2), (0, 4.2, 2.6), w, eixo=2); [caixa('lado', (.12, 6, 5.2), (s * 3.1, 1.6, 2.6), w, eixo=2) for s in (-1, 1)]; [caixa('coluna', (.18, .18, 5.2), (x, 4.05, 2.6), PAU()) for x in (-2.9, -1, 1, 2.9)]; caixa('viga', (7, .2, .22), (0, 4.0, 3.7), PAU(), eixo=0)
    placa(0, 3.84, 2.75, 2.7, .85, False, '#E8E0CC')
    lona = [mtex('pk' + c, 'lona', (2.2, 2.2), rug=.95, tinta=c, cor_mul=1.5) for c in ('#A8B07A', '#C8BC90', '#8E9C70')]; r = rg(3); co = mat('cinta', '#E8DEC0', rug=.9)
    for i in range(46):
        x = r.choice((-1, 1)) * r.uniform(.85, 2.6); x = r.uniform(-2.6, 2.6) if i % 4 == 0 else x; y = r.uniform(2.9, 3.8); z = .13 + .25 * (i // 9) * r.uniform(.75, 1.); a = r.uniform(-.25, .25); caixa('pacote', (.62, .42, .27), (x, y, z), lona[i % 3], (r.uniform(-.12, .12), r.uniform(-.12, .12), a), bis=.09); caixa('cinta', (.05, .44, .285), (x, y, z), co, (0, 0, a), bis=.02)
    N.caixote((1.05, 1.55, 0), (.95, .62, .48), -.08); N.caixote((-1.75, .55, 0), (.8, .55, .5), .2); N.caixote((-1.75, .58, .5), (.62, .46, .38), -.1); JO.lampiao((-1.75, .55, .89), s=1.2); JO.rolo_corda((1.55, .0, 0), .24)
# ------------------------------------------------ 4-6 flying field
def campo(rot=20, seed=1):
    base(rot, TERRA, cascalho=.5, serras=seed + 8); tufos((-30, 30, 7, 60), 1300, seed + 2); tufos((-7, 7, -4, 7), 90, seed + 7, (.05, .13), fora=lambda x, y: np.abs(x) < 1.9); seixos((-7, 7, -4, 9), 900, seed + 3); mata((-70, 70, 52, 110), 330, (7, 14), seed + 4)
    z = mtex('zinco_h', 'verde_ond', (.5, .5), alt='verde_ond_alt', fb=.5, rug=.6, esp=.35, tinta='#B8CCD0', cor_mul=1.9); cil('hangar', 4.2, 9, (-8.5, 27, .2), z, (math.pi / 2, 0, 0), 40); caixa('porta_h', (5.4, .1, 3.1), (-8.5, 22.4, 1.5), mat('esc_h', '#3A3440', rug=.9)); tubo('mastro', [(3.9, 11, 0), (3.9, 11, 4.3)], .05, mat('mast', '#F4F0E8'), 10)
def G():
    campo(60, 1); N.caixote((-1.9, 2.6, 0), (.9, .6, .55), .2); N.caixote((-1.85, 2.6, .55), (.7, .5, .42), -.15); JO.rolo_corda((-1.35, .5, 0), .22); JO.frente('seco', [(1.9, -.9, .22), (-2.3, -.6, .26)])
def H(): campo(60, 1); placa(-1.50, 2.9, 1.55, 1.25, 1.15, True, lousa=True); JO.rolo_corda((1.75, 2.1, 0), .24); JO.frente('seco', [(2.0, -1.0, .24), (-2.2, -1.3, .22)])
def I(): campo(60, 1); placa(-1.95, 3.6, 1.55, 1.25, 1.15, True, lousa=True); N.caixote((3.1, 6.0, 0), (.9, .6, .55), .2); JO.frente('seco', [(1.9, -1.2, .24), (-2.0, -1.0, .26)])
# ------------------------------------------------ 7 under the parachutes
def K(): base(120, serras=3); tufos((-20, 20, 2.6, 40), 900, 4); tufos((-4, 4, -2.4, 2.6), 130, 9, (.06, .15)); mata((-45, 45, 15, 70), 300, (6, 12), 7); flores([(-.9, .6, 1.2, '#FFE06A'), (1.2, .3, 1.1, '#FFFFFF'), (1.5, .7, 1.2, '#FFE06A'), (-1.4, 1.2, 1., '#FFFFFF')]); seixos((-5, 5, -3, 6), 200, 5)
# ------------------------------------------------ 8 over the forest
def L_rio(pts, larg, z=.02):
    pts = np.array(pts, float); d = np.gradient(pts, axis=0); d /= np.hypot(*d.T)[:, None]; varre('rio', [(-larg, 0), (larg, 0)], [((p[0], p[1], z), (-t[1], t[0], 0)) for p, t in zip(pts, d)], mat('agua', '#58B4E0', rug=.12, esp=.9, emi=.12), fecha=False)
def L():
    base(30, serras=12); t = np.linspace(-60, 130, 90); rio = lambda x: 34 + 9 * np.sin(x * .07) + 4 * np.sin(x * .17); L_rio(np.c_[t, rio(t)], 2.6, .05); mata((-70, 150, 4, 190), 2600, (6, 12), 9, lambda x, y: np.abs(y - rio(x)) < 5, cam=4)
    r = rg(5); m = mat('nuvem', '#FFFFFF', rug=1., emi=.35)
    for i in range(9): x, y, z = r.uniform(-20, 75), r.uniform(18, 60), r.uniform(33, 44); pedras('nuvem', np.array([x, y, z]) + r.normal(0, 1, (12, 3)) * [3.2, 1.2, .7], r.uniform(1., 2.3, 12), i, 2, pal=['#FFFFFF', '#F2F6FF'], ach=(.5, .6))
# ------------------------------------------------ 9-10 meadow with a stream
def campina():
    base(100, serras=21); t = np.linspace(-26, 26, 70); rio = lambda x: 5.4 + 1.1 * np.sin(x * .45 + .8); L_rio(np.c_[t, rio(t)], .95); fo = lambda x, y: np.abs(y - rio(x)) < 1.05; r = rg(8); x = r.uniform(-14, 14, 190); s = r.choice((-1, 1), 190); pedras('margem', np.c_[x, rio(x) + s * r.uniform(.9, 1.2, 190), np.zeros(190)], r.uniform(.07, .24, 190), 3, 1, pal=['#A8A2A4', '#C4BCB4', '#8C8890'])
    tufos((-22, 22, 2.8, 40), 1000, 6, fora=fo); tufos((-5, 5, -3, 3), 150, 11, (.05, .13)); mata((-45, 45, 11, 70), 260, (5, 11), 8); mata((-9, 9, 8.3, 10.5), 9, (3.4, 5.5), 15)
    flores([(-1.9, .7, 1.2, '#FFE06A'), (1.9, .5, 1.1, '#FFFFFF'), (2.2, .9, 1.2, '#FFE06A'), (-2.2, 1.3, 1., '#FFFFFF'), (.35, .15, .9, '#FFE06A')]); JO.frente('seco', [(-2.3, -1.3, .26), (2.3, -1.5, .26)])
def R(): campina()
T = R
