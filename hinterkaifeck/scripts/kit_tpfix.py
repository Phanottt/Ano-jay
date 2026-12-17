#!/usr/bin/env python3
"""v8.5 TRUE-PEAK GUARD for the AAC deliverables (run it on mix.wav when video_qa.py reports a true peak above -1 dBTP).
The kit mixer (qa/mix.py) limits 4x-oversampled peaks to -1.6 dBFS, assuming AAC adds at most ~0.5 dB. A very sharp transient
(a snap, a slam, a synth click) can overshoot more after AAC: in the superpower video one transient read -0.1 dBTP after AAC.
This encodes the mix exactly like cloud/encode.py (AAC 256k, 48 kHz), decodes it at 4x (192 kHz), and wherever the decoded audio is
above the target it dips the WAV's gain locally (raised-cosine, 25 ms half-width, 6 ms flat top) by the overshoot + 0.1 dB;
repeat until the encoded true peak is at or below the target. Everything else in the mix is untouched (gain 1).
usage: python3 qa/tpfix.py mix.wav mix_tp.wav [target_dbtp=-1.3]   (16-bit 48 kHz WAV in, same out; then encode with --mix mix_tp.wav)"""
import subprocess, sys, os, tempfile, re
import numpy as np
from scipy.io import wavfile

src, dst = sys.argv[1], sys.argv[2]
target = float(sys.argv[3]) if len(sys.argv) > 3 else -1.3
sr, pcm = wavfile.read(src)
assert pcm.dtype == np.int16 and sr == 48000, (pcm.dtype, sr)
x = pcm.astype(np.float64) / 32767.0
gain = np.ones(len(x))
tmp = tempfile.mkdtemp()

def encode_check(sig):
    w = os.path.join(tmp, 'cur.wav'), os.path.join(tmp, 'cur.m4a'), os.path.join(tmp, 'cur192.f32')
    wavfile.write(w[0], sr, (np.clip(sig, -1, 1) * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w[0], '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', w[1]], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w[1], '-ar', '192000', '-ac', '2', '-f', 'f32le', w[2]], check=True)
    y = np.fromfile(w[2], dtype=np.float32).reshape(-1, 2)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', w[1], '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tp = float(re.findall(r'Peak:\s+(-?[\d.]+)', r)[-1]); lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
    return np.abs(y).max(1), tp, lufs

lin = 10 ** (target / 20)
for it in range(8):
    m, tp, lufs = encode_check(x * gain[:, None])
    print(f'pass {it}: AAC true peak {tp:+.2f} dBTP  integrated {lufs:.2f} LUFS', flush=True)
    if tp <= target: break
    over = np.nonzero(m > lin)[0]
    if len(over) == 0: target -= 0.1; lin = 10 ** (target / 20); continue   # ebur128 and the 192 kHz decode disagree by a hair
    # group into events (gaps > 20 ms split), one dip per event at the event's peak
    ev, start = [], over[0]
    for a, b in zip(over[:-1], over[1:]):
        if b - a > 0.02 * 192000: ev.append((start, a)); start = b
    ev.append((start, over[-1]))
    n = np.arange(len(x))
    for a, b in ev:
        seg = m[a:b + 1]; pk = a + int(np.argmax(seg)); p_db = 20 * np.log10(seg.max())
        red = 10 ** (-(p_db - target + 0.1) / 20); c = pk / 4.0   # 192 kHz index -> 48 kHz sample
        d = np.abs(n - c) / sr; w = np.where(d <= 0.006, 1.0, np.where(d >= 0.025, 0.0, 0.5 * (1 + np.cos(np.pi * (d - 0.006) / 0.019))))
        gain = np.minimum(gain, 1 - (1 - red) * w)
        print(f'   dip {20 * np.log10(red):+.2f} dB at {c / sr:.3f} s (AAC peak {p_db:+.2f} dB)', flush=True)
out = (np.clip(x * gain[:, None], -1, 1) * 32767).astype(np.int16)
wavfile.write(dst, sr, out)
changed = np.nonzero(gain < 0.9999)[0]
print(f'wrote {dst}: {len(changed)} samples touched ({len(changed) / sr * 1000:.0f} ms), min gain {20 * np.log10(gain.min()):+.2f} dB')
