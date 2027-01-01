"""Word timing from the known sentence starts, each sentence recognised on its own.
usage (skill's Python): align.py PROJECT VOICE.wav   Replaces `short.py voice`, which misplaced a line."""
import sys, os, json, numpy as np, soundfile as sf
M = os.path.expanduser("~/.2-5d-skill/engine/motor"); sys.path[:0] = [M]
import legendas as LG
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
H, G = map(os.path.abspath, sys.argv[1:3]); S = json.load(open(G.rsplit(".", 1)[0] + "-segments.json"))
x, sr = sf.read(G, dtype="float32"); m = WhisperModel("small.en", device="cpu", compute_type="int8"); PRE = []
for text, a, b in S:
    c = resample_poly(x[int(a * sr):int(b * sr)], 2, 3).astype(np.float32); c = np.r_[np.zeros(4800, np.float32), c, np.zeros(8000, np.float32)]
    W = [[w.start - .3 + a, w.end - .3 + a, w.word.strip()] for s in m.transcribe(c, language="en", word_timestamps=True, initial_prompt=text)[0] for w in (s.words or [])]
    n = text.split(); L = np.array([len(w) + 1 for w in n], float); prop = a + (b - a) * np.r_[0, np.cumsum(L)[:-1]] / L.sum()
    if len(W) == len(n): t = np.array([w[0] for w in W]); src = "heard"
    else: t, src = prop, "estimated"
    t[0] = a; t = np.clip(t, a, b)
    if len(t) > 1 and (np.diff(t) < .04).any(): t, src = prop, "estimated"
    PRE += [[w, round(float(v), 3)] for w, v in zip(n, t)]; print(f"{src:9}", " ".join(f"{w}@{int(v * 30)}" for w, v in zip(n, t)), f"| ends {int(b * 30)}")
code = open(M + "/voz.py", encoding="utf-8").read()
old = ("try: W=ouve(w)", "P=LG.alinha(' '.join(L),W,0.,dur+.1)"); assert all(code.count(o) == 1 for o in old), "engine changed"
code = code.replace(old[0], "try: W=[[a,b,t] for t,a,b in SEGS]").replace(old[1], "P=[tuple(p) for p in PRE]")
sys.argv = ["voz.py", H, G]; exec(compile(code, M + "/voz.py", "exec"), dict(__file__=M + "/voz.py", __name__="v", PRE=PRE, SEGS=S))
