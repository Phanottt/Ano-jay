# mundo.py : um lugar por funcao, com o mesmo nome da cena no plano.py. Tudo em metros; o chao e z = 0.
from kit import *
import paisagem as L, natureza as N, joias as JO, plano
from refina import chao4

def rg(s): return np.random.default_rng(s)

def base(giro_do_ceu=20):
    mundo('ceu4_dia', amb='#7C94F4', forca=.62, rot=giro_do_ceu, chao='#C9724E')      # ceu
    sol(plano.SOL, 4.6, '#FFE0B4')                                                     # luz
    # chao rachado que ondula longe
    m = chao4('terra', ('#A8703A', '#CE9A54', '#E8BE7C', '#F8DCA4'), 1.0, neb=('#F0A878', 60, 700, .75))
    n = 60; r = np.linspace(-1, 1, n); r = np.sign(r) * np.abs(r) ** 2.2 * 900
    X, Y = np.meshgrid(r, r); D = np.hypot(X, Y)
    Z = np.where(D > 40, np.sin(X * .02) * np.cos(Y * .017) * np.clip((D - 40) / 200, 0, 1) * 3, 0)
    V = np.c_[X.ravel(), Y.ravel(), Z.ravel()]; I = np.arange(n * n).reshape(n, n)
    F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
    malha('chao', V, F, m, V[F.ravel()][:, :2], liso=True)
    # montanhas ao fundo
    for i, (d, h) in enumerate(((900, 60), (600, 30))): L.serra(('#B0608A', '#8C5A9A')[i], d, h, 0, 360, 4 + i)
    rocha = L.estrato('rocha', 'estratos_fogo', (.02, .05), neb=('#F2A884', 80, 700, .60))
    for x, y, raio, h, s in ((-150, 330, 60, 46, 3), (170, 420, 80, 60, 5), (60, 560, 70, 52, 11)): L.mesa((x, y, -2), raio, h, rocha, seed=s)

def pedrinhas(area, n, seed=3):
    r = rg(seed); P = np.c_[r.uniform(area[0], area[1], n), r.uniform(area[2], area[3], n), np.zeros(n) - .005]
    pedras('seixos', P, r.uniform(.015, .07, n), seed, 1, pal=['#B8623C', '#D98A58', '#8A4432', '#E6AA78', '#9C5A4A'])

def A():
    base(60)
    N.trigo((-15, 15, 3.2, 24), 26000, 2)                                              # trigal que balanca
    for p, s in (((-9, 22, 0), 2.0), ((8, 25, 0), 2.1), ((1.5, 40, 0), 2.2)): N.arvore(p, s, int(p[1]))
    N.casa((-7.5, 26, 0), 1.15, .25); N.cata((6.5, 27, 0), 9.5, -20, 160, .06)         # casa e cata-vento
    pedrinhas((-6, 6, -5, 4), 1600)
    # primeiro plano: objetos detalhados, que saem de foco quando a camera passa
    N.caixote((-1.15, -.75, 0), (.62, .46, .40), .12); JO.lampiao((-1.12, -.78, .40), s=1.15)
    JO.frente('trigo', [(2.3, -.9, .9), (2.6, -.5, 1.0), (-2.2, -.4, .8)])

def B():
    base(130)
    N.trigo((-15, 15, 5.4, 24), 26000, 5); N.cerca((-16, 5.0, 0), (16, 5.0, 0))
    for p, s in (((-5.6, 14, 0), 1.7), ((6.8, 17, 0), 1.8), ((14, 28, 0), 2.0)): N.arvore(p, s, int(p[1]))
    pedrinhas((-6, 6, -5, 5), 1600)
    JO.rolo_corda((-1.5, -.6, 0), .24); JO.frente('seco', [(1.9, -1.1, .55), (-2.1, -.9, .45)])
