"""Stills with captions on one sheet: quadro.py OUT.jpg A:130 B:222 ... (after `short.py proof`)"""
import sys, os; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.expanduser('~/.2-5d-skill/engine/motor')]
import cv2, numpy as np, legendas
L = [l.rstrip('\n').split('\t') for l in open(H + '/som/legendas.tsv', encoding='utf-8')]; I = []
for it in sys.argv[2:]:
    c, q = it.split(':'); im = cv2.imread(f'{H}/_prova/k/{c}/q{int(q):04d}.jpg'); t = next((x[2] for x in L if int(x[0]) <= int(q) < int(x[1])), None)
    if t: x, y, rgb, al = legendas.desenha(t, im.shape[1] / 1080); h, w = al.shape[:2]; r = im[y:y + h, x:x + w].astype(np.float32); im[y:y + h, x:x + w] = (r * (1 - al) + rgb[..., ::-1] * 255 * al).clip(0, 255)
    I.append(im)
n = 5; I += [np.zeros_like(I[0])] * (-len(I) % n); cv2.imwrite(sys.argv[1], np.vstack([np.hstack(I[i:i + n]) for i in range(0, len(I), n)]), [1, 92])
