# som/cena.py : musica e efeitos por codigo. Cada efeito cai no quadro em que a imagem mostra a acao.
from sons import *
PANCADAS = ((222, 4, .4),)          # (quadro, quantos dB a musica recua, por quanto tempo)
CAM = -12                           # volume do vento da camera

def efeitos(X):                     # X(som, quadro, volume em dB, lado de -1 a 1)
    X.amb(norm(vento(5.0, 1)), 0, 140, -27); X.amb(norm(vento(5.0, 4)), 131, 269, -27)
    X(pop(500, 1300), 12, -13, .2)
    X(baque(.4, 60, 1), 90, -15)
    for q in range(140, 206, 11): X(pop(300 + q % 5 * 40, 520), q, -20, -.3 if q % 2 else .3)
    X(grasnido(.45, 112, 3), 222, -10, .1); X(estalo(300, 1000), 224, -20)

def musica(Mu):
    m = Mu(15, 6)                   # 15 quadros por batida = 120 BPM
    t = m.toca
    for i in range(16):             # baixo no tempo, acorde no contratempo
        c = ['C3 E4 G4 C5', 'F2 F4 A4 C5', 'G2 F4 G4 B4', 'C3 E4 G4 C5'][(i // 4) % 4]
        t('baixo', baixo, i, c.split()[0], .6, .9, g=-12); m.ac('dedo', pizz, i + .5, c.split()[1:], .3, .8, g=-16, pan=.2)
        t('perc', bumbo, i, None, None, .8 if i % 2 == 0 else .5, g=-15)
    m.mel('sopro', assobio, 0, 'G4:.5! G4:.25 G4:.25 C5:1! E5:.5 C5:.5 G5:1! F5:.5 D5:.5 C5:1 A4:.5 C5:.5 F5:1! E5:.5 D5:.5 C5:1!', oit=1, g=-19, pan=.15, rev=-10)
    return m
