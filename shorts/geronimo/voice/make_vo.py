"""Generate the voiceover with Kokoro (Apache-2.0). usage: make_vo.py VOICE OUT.wav [MODEL_DIR]"""
import sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
voice, out = sys.argv[1:3]; M = sys.argv[3] if len(sys.argv) > 3 else "/opt/tts"
# (sentence, speed, silence after in seconds)
L = [("Idaho, 1948.", .95, .35), ("Too many beavers, in the wrong places.", 1, .45),
     ("Moving them by mule went badly.", 1, .30), ("The mules hated it.", .95, .50),
     ("So a Fish and Game man tried leftover war parachutes.", 1, .50),
     ("His test pilot was an old beaver named Geronimo.", 1, .50),
     ("They dropped him.", .95, .60), ("Then they dropped him again.", 1, .45), ("And again.", .9, .55),
     ("Eventually, he'd see them coming and climb back in the box.", 1, .60),
     ("Seventy-six beavers were dropped.", 1, .30), ("Seventy-five made it.", .95, .60),
     ("Geronimo got the first flight out, with three females.", 1, .50),
     ("They landed.", .95, .35), ("The females went exploring.", 1, 1.0),
     ("Geronimo stayed in the box.", .9, 1.2)]
k = Kokoro(f"{M}/kokoro-v1.0.onnx", f"{M}/voices-v1.0.bin"); parts = []; segs = []; pos = .15
for text, speed, gap in L:
    a, sr = k.create(text, voice=voice, speed=speed, lang="en-gb" if voice[0] == "b" else "en-us")
    loud = np.where(np.abs(a) > .01)[0]; a = a[max(0, loud[0] - int(.03 * sr)):loud[-1] + int(.08 * sr)].copy()
    n = int(.01 * sr); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    segs.append([text, round(pos, 4), round(pos + len(a) / sr, 4)]); pos += len(a) / sr + int(gap * sr) / sr
    parts += [a, np.zeros(int(gap * sr), a.dtype)]
x = np.concatenate([np.zeros(int(.15 * sr), np.float32)] + parts); sf.write(out, x / np.abs(x).max() * .89, sr)
print(voice, f"{len(x) / sr:.1f} s")
json.dump(segs, open(out.rsplit(".", 1)[0] + "-segments.json", "w"), indent=0)
