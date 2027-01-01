# plano.py : as cenas, a camera e a troca de uma para outra. 30 quadros por segundo.
import json, os
H = os.path.dirname(os.path.abspath(__file__))
NQ = 270                      # duracao do filme em quadros (9 s). O comando "voz" diz o numero certo para a sua gravacao
try: BOCA = json.load(open(H + '/som/tempo.json'))['boca'] or [0] * NQ
except Exception: BOCA = [0] * NQ

SOL = (-.62, .50, -.62)       # para onde a luz vai: um lado so, o filme inteiro
TONS = dict(csombra='#7A3A5E', esc='#8A5A98', luz='#FFE2AE', ar=('#F4B98C', 30, 420, .42), florada=.24, vinheta=.20)

# E(quadro, onde a camera esta, para onde olha, lente)   x = direita, y = fundo, z = altura, em metros
E = lambda q, C, A, f, c='pico', g=0: (q, C, A, f, c, g)

# q = (primeiro quadro, ultimo quadro). As cenas se sobrepoem uns 10 quadros na troca.
# fo = distancia do que esta em foco, ao longo do tempo
CLIPES = dict(
    A=dict(q=(0, 140), fo=[(0, 1.6), (26, 2.6), (90, 2.8), (140, 5.0)],
           cam=[E(0, (-1.7, -1.9, .55), (-.5, .2, .8), 1080), E(34, (-1.1, -2.3, 1.0), (0, .5, 1.25), 1230),
                E(84, (1.5, -2.0, 1.5), (.05, .5, 1.25), 1280), E(140, (2.6, -2.9, 3.0), (.2, 2.4, .9), 1180)]),
    B=dict(q=(131, 269), fo=[(131, 3.4), (190, 3.0), (222, 5.6), (269, 3.6)],
           cam=[E(131, (-2.8, -2.4, 1.3), (-.1, .6, 1.15), 1200), E(176, (-.6, -3.0, .85), (.05, .6, 1.25), 1260),
                E(214, (.5, -1.9, 1.7), (.1, 2.6, 1.25), 1230), E(269, (.05, .5, 1.75), (.12, 4.0, 1.45), 1330)],
           treme=[(222, .02, 5)]))

# troca de cena: um objeto 3D passa rente a lente. (de, para, quadro, direcao da camera, objeto)
# objetos: tronco tronco2 trigo caixotes sacos barris coluna cortina trelica poste (lado) | viga tijolo (em pe)
EMENDAS = [('A', 'B', 136, (1, 0), 'tronco')]
import camera as _CM
_CM.liga_emendas(CLIPES, EMENDAS)
