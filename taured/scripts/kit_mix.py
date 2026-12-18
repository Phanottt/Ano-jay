"""Mix voice + music + sfx per QUALITY_RULES_v2:
 - voice untouched (no edits, no re-timing, no processing beyond the one global gain)
 - music and SFX each at 50% of the voice (-6 dB gated RMS), SFX peaks <= 0.7x voice peak
 - no ducking; one linear gain + a look-ahead peak limiter -> ~-14.5 LUFS, true peak <= -1 dBTP
Writes mix.wav (48k stereo) and prints the numbers.
Usage: python3 mix.py voice.mp3 work/music.wav work/sfx.wav [timeline_frames_at_30fps] [--music DB] [--sfx DB] [--out mix.wav]
  timeline_frames defaults to the voice length + 1 s tail (the loop tail), rounded to 30-fps frames.
  v8.10: --music / --sfx = their gated RMS in dB relative to the voice (default -6 / -6, the QUALITY_RULES level); a story whose script
  asks for a quieter bed passes e.g. --music -12. Still one static level each: no ducking, no compression."""
import numpy as np, subprocess, wave, sys, json, pyloudnorm as pyln

SR = 48000
_a = sys.argv[1:]; OPT = {'--music': -6.0, '--sfx': -6.0, '--out': 'mix.wav'}
for _k in list(OPT):
    if _k in _a: _i = _a.index(_k); OPT[_k] = _a[_i + 1] if _k == '--out' else float(_a[_i + 1]); del _a[_i:_i + 2]
sys.argv = [sys.argv[0]] + _a
VO, MU, FX = (sys.argv[1:4] + ["voice.mp3", "work/music.wav", "work/sfx.wav"][len(sys.argv[1:4]):])
if len(sys.argv) > 4: TOTAL = int(sys.argv[4])
else:
    dur = float(json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", VO], capture_output=True, check=True).stdout)["format"]["duration"])
    TOTAL = int(round((dur + 1.0) * 30))
N = int(round(TOTAL / 30 * SR))

def rd(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); out = np.zeros(N); out[: min(N, len(x))] = x[:N]; return out

def gated_rms(x, blk=0.4, gate_db=-30):
    n = int(blk * SR); b = x[: len(x) // n * n].reshape(-1, n); r = np.sqrt((b ** 2).mean(1) + 1e-20)
    keep = r > r.max() * 10 ** (gate_db / 20); return np.sqrt((r[keep] ** 2).mean())

db = lambda v: 20 * np.log10(v)
voice, music, sfx = rd(VO), rd(MU), rd(FX)
vr, vp = gated_rms(voice), np.abs(voice).max()
from scipy.ndimage import minimum_filter1d, maximum_filter1d
def tame(x, crest_db):  # fast look-ahead peak limiter on an FX stem so its crest factor fits under the voice
    c = gated_rms(x) * 10 ** (crest_db / 20); pk = maximum_filter1d(np.abs(x), int(0.004 * SR))
    gg = np.minimum(1, c / np.maximum(pk, 1e-12)); gg = minimum_filter1d(gg, int(0.006 * SR)); gg = np.convolve(gg, np.ones(int(0.004 * SR)) / int(0.004 * SR), 'same')
    return x * np.minimum(gg, minimum_filter1d(np.minimum(1, c / np.maximum(np.abs(x), 1e-12)), 3))
LM, LS = 10 ** (OPT['--music'] / 20), 10 ** (OPT['--sfx'] / 20)
sfx = tame(sfx, db(0.7 * vp / (LS * vr)) - 1.0)
gm = LM * vr / gated_rms(music)
gs = LS * vr / gated_rms(sfx); gs = min(gs, 0.7 * vp / np.abs(sfx).max())
music *= gm; sfx *= gs
# tail: let the last sting ring out to silence before the loop point (music/sfx only; voice ends at 45.44 s)
k = int(0.6 * SR); sfx[-k:] *= np.linspace(1, 0, k) ** 2
mix = voice + music + sfx

meter = pyln.Meter(SR)
st = lambda x: np.stack([x, x], 1)
def master(mix0, g):
    mix = mix0 * g
    ceil = 10 ** (-1.6 / 20)
    up = np.abs(np.fft.irfft(np.pad(np.fft.rfft(mix), (0, 3 * (len(mix) // 2))), len(mix) * 4) * 4).reshape(-1, 4).max(1)
    need = np.minimum(1, ceil / np.maximum(up, 1e-9))
    la = int(0.005 * SR); rel = int(0.08 * SR)
    gmin = minimum_filter1d(need, 2 * la + 1)
    env = np.empty_like(gmin); a = np.exp(-1 / rel); cur = 1.0
    for i in range(len(gmin)):
        cur = gmin[i] if gmin[i] < cur else gmin[i] + (cur - gmin[i]) * a; env[i] = cur
    env = np.convolve(np.pad(env, (la, la), mode="edge"), np.ones(la) / la, "same")[la:-la]; env = np.minimum(env, gmin)
    return mix * env, env
# one linear gain + the look-ahead limiter (ceiling -1.6 dBFS on 4x-oversampled peaks); the gain is re-solved twice so the
# limited mix lands on the target loudness
TARGET = -14.5
g = 10 ** ((TARGET - meter.integrated_loudness(st(mix))) / 20)
for _ in range(3):
    out, env = master(mix, g)
    g *= 10 ** ((TARGET - meter.integrated_loudness(st(out))) / 20)
mix, env = master(mix, g)
lufs = meter.integrated_loudness(st(mix))
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(OPT['--out'], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.repeat(pcm, 2).tobytes())
print(f"voice gated RMS {db(vr):.1f} dBFS  music {db(gated_rms(music)):.1f} ({db(gated_rms(music)/vr):+.1f} dB vs voice)  "
      f"sfx {db(gated_rms(sfx)):.1f} ({db(gated_rms(sfx)/vr):+.1f} dB)  sfx peak/voice peak {np.abs(sfx).max()/vp:.2f}")
print(f"gain {db(g):+.2f} dB  limiter max GR {db(env.min()):.2f} dB  LUFS {lufs:.2f}  sample peak {db(np.abs(mix).max()):.2f} dBFS")
