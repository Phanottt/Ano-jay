# cena2d.py : os personagens 2D dentro do mundo 3D. Uma funcao por cena, com o mesmo nome do plano.py.
from ajuda import *                                    # texto, susto, confete, moeda, poeira, emu...
from ator25 import Ator2 as Ator
import plano

# Ator(nome no elenco, caminho, gestos, expressoes, primeiro quadro, ultimo quadro, U = tamanho da cabeca em metros)
#   caminho:    [(quadro, (x, y)), ...]                parado = um item so
#   gestos:     {quadro: dict(...)}   E e D = maos (fora, altura; negativo sobe)   r = para onde o corpo vira, em graus (0 = camera)
#               inc = tomba de lado   ag = agacha   pula   cab = inclina a cabeca   ramp = quadros que o gesto leva
#   expressoes: [(quadro, 'nome'), ...]                troca seca, com um rebote
#   olhar:      [(quadro, ponto do mundo ou None)]     o olho vai primeiro, a cabeca depois

@uma
def _A():
    return Ator('fazend', [(0, (0, .5))],
                {0: dict(E=(-.42, .90), D=(.42, .90), r=10), 18: dict(E=(-.62, -.35), D=(.62, -.35), inc=-3), 34: dict(E=(-.50, .30), D=(.70, -.55), cab=5),
                 62: dict(D=(.86, -.20), r=-24, inc=4), 84: dict(E=(-.72, -.50), D=(.72, -.50), pula=.14, ramp=4), 90: dict(pula=0, ag=.12), 108: dict(E=(-.42, .60), D=(.42, .60), ag=0)},
                [(0, 'neutro'), (12, 'susto'), (34, 'fala'), (62, 'uau'), (84, 'grita'), (108, 'duvida')], 0, 140, U=.64, sem=2, olhar=[(0, None), (58, (2.4, 5, 1.6)), (82, None)])

def A(Q, q):
    pinta(Q, q, [_A()])
    exclama(Q, q, (.55, .5, 2.05), 12)                 # ponto de exclamacao que salta

@uma
def _B():
    rindo = lambda q0: {q0 + i * 9: dict(E=(-.40, .15), D=(.40, .15), ag=.16 if i % 2 else .02, inc=5 if i % 2 else -5, ramp=5) for i in range(9)}
    a = Ator('riso2', [(131, (-.72, .7))], {131: dict(r=20), **rindo(138), 226: dict(E=(-.42, .8), D=(.42, .8), ag=0, inc=0, r=160)}, [(131, 'feliz'), (214, 'duvida'), (232, 'susto')], 131, 269, U=.62, sem=3, olhar=[(131, None), (222, (.15, 4.2, 1.6))])
    b = Ator('riso3', [(131, (.92, .8))], {131: dict(r=-20), **rindo(142), 230: dict(E=(-.42, .8), D=(.42, .8), ag=0, inc=0, r=-160)}, [(131, 'feliz'), (218, 'duvida'), (236, 'medo')], 131, 269, U=.62, sem=5, olhar=[(131, None), (226, (.15, 4.2, 1.6))])
    emu = Emu([(131, (.15, 4.0))], {131: dict(cab=(0, .3), inc=10), 200: dict(cab=(0, 0), inc=0), 224: dict(cab=(-.05, -.16), inc=-6)}, [(131, dict(pu=.022)), (222, dict(olho_='feliz'))], 131, 269, U=.70, dir=-1, sem=2)
    return a, b, emu

def B(Q, q):
    a, b, emu = _B()
    emu.desenha(Q, q); pinta(Q, q, [a, b])
    if q >= 222: exclama(Q, q, (.15, 4.0, 2.9), 222, txt='?', cor='#FFD23E', esc=1.2, dur=40)
    titulo(Q, q, 142, 176, 'HA HA!', P=(0, .7, 2.25), t=130, cor='#FFFFFF')
