"""Character sheet: folha.py OUT.png (run with the skill's Python)"""
import sys, os; sys.path[:0] = [os.path.expanduser('~/.2-5d-skill/engine/motor'), os.path.dirname(os.path.abspath(__file__))]
from castor import *
W, H = 1500, 1500; s = skia.Surface(W, H); c = s.getCanvas(); c.clear(hx('#CFE0D0'))
def em(x, y, k, fn): c.save(); c.translate(x, y); c.scale(k, k); fn(); c.restore()
for i, (cara, kw) in enumerate((('tedio', {}), ('susto', dict(mE=(-.62, -1.2), mD=(.62, -1.2))), ('cansado', dict(inc=-5, ag=.3, vira=.5)), ('orgulho', dict(vira=-.5)), ('bravo', dict(cruza=True)))): em(160 + i * 295, 370, 150, lambda: castor(c, 'geronimo', cara, **kw))
for i, (p, cara, kw) in enumerate((('a', 'sorri', dict(flor=True)), ('b', 'feliz', dict(flor=True, vira=.6, passo=.2, anda=1)), ('c', 'uau', dict(flor=True, vira=-.6)))): em(150 + i * 270, 740, 130, lambda: castor(c, p, cara, **kw))
em(960, 740, 120, lambda: caixa2(c, 0, nome='GERONIMO')); em(1310, 740, 120, lambda: caixa2(c, 1, lambda c: (c.save(), c.translate(0, -.1), castor(c, cara='bravo', cruza=True, pernas=False), c.restore()), 'GERONIMO'))
def par(c):
    c.save(); c.translate(-.1, -.05); c.scale(.62, .62); [(c.save(), c.translate(x, -.35), castor(c, p, k, vira=v, pernas=False), c.restore()) for x, p, k, v in ((-.62, 'a', 'feliz', -.4), (.62, 'b', 'sorri', .4))]; tabua(c, -1.35, -.70, 1.35, 0); c.restore()
em(270, 1420, 130, lambda: mula(c, cara='bravo', olha=1, carga=par)); em(700, 1440, 75, lambda: (paraquedas(c), caixa2(c)))
def gente(c): c.save(); c.scale(.72, .72); [(c.save(), c.translate(x, y), castor(c, p, k, flor=p != 'geronimo', vira=v, pernas=False), c.restore()) for x, y, p, k, v in ((-.9, -.1, 'a', 'feliz', .4), (.9, -.1, 'b', 'uau', -.4), (.05, .1, 'geronimo', 'susto', 0))]; c.restore()
em(1170, 1330, 82, lambda: aviao(c, 0, gente)); s.makeImageSnapshot().save(sys.argv[1], skia.kPNG)
