"""QA + preview material for the v2 upgrade.  python3 scripts/qa_v2.py <before.mp4> <after.mp4> <outdir>
 - 12 matched before/after stills, side by side (preview_before_after/)
 - preview_6s.mp4 (a day-desert shot, the snowman melt, the cable shot)
 - audio md5, duration, caption-pixel check, sand flicker check (printed as JSON)"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
before, after, out = sys.argv[1:4]
os.makedirs(out + "/preview_before_after", exist_ok=True)
def frame(mp4, t, path): subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", mp4, "-frames:v", "1", path], check=True)
TIMES = [(5.6, "day desert wide"), (8.3, "snowballs"), (13.0, "snowman melting"), (19.5, "worker at the glass wall"), (30.0, "cable and thermometer"), (33.0, "roof panels"),
         (38.8, "dusk"), (41.8, "night"), (47.4, "sandstorm"), (49.5, "dome and digging"), (56.0, "stone eyes and carrot"), (70.8, "ending portrait")]
for i, (t, name) in enumerate(TIMES, 1):
    a, b = f"/tmp/_b{i}.png", f"/tmp/_a{i}.png"; frame(before, t, a); frame(after, t, b)
    A, B = Image.open(a).convert("RGB"), Image.open(b).convert("RGB"); w, h = A.size
    im = Image.new("RGB", (w * 2 + 10, h), "white"); im.paste(A, (0, 0)); im.paste(B, (w + 10, 0))
    im = im.resize((im.width // 2, im.height // 2)); d = ImageDraw.Draw(im); d.text((10, 10), f"{t:.1f}s {name}: before | after", fill=(255, 0, 0))
    im.save(f"{out}/preview_before_after/{i:02d}_{t:04.1f}s_{name.replace(' ', '_')}.jpg", quality=90)
segs = [(4.0, 2.0), (12.0, 2.0), (29.0, 2.0)]
cmd = ["ffmpeg", "-v", "error", "-y"]
for ss, d in segs: cmd += ["-ss", str(ss), "-t", str(d), "-i", after]
cmd += ["-filter_complex", "".join(f"[{i}:v]setpts=PTS-STARTPTS[v{i}];" for i in range(3)) + "[v0][v1][v2]concat=n=3:v=1:a=0[v]", "-map", "[v]", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", out + "/preview_6s.mp4"]
subprocess.run(cmd, check=True)
def md5(mp4): return subprocess.run(["ffmpeg", "-v", "error", "-i", mp4, "-map", "0:a", "-f", "md5", "-"], capture_output=True, text=True).stdout.strip()
def probe(mp4): return json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height,r_frame_rate,duration,codec_type,nb_frames", "-of", "json", mp4], capture_output=True, text=True).stdout)
def rawframes(mp4, t0, n):
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t0), "-i", mp4, "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).reshape(-1, 1920, 1080).astype(np.float32)
res = {"audio_md5_before": md5(before), "audio_md5_after": md5(after), "probe_before": probe(before), "probe_after": probe(after)}
# flicker: sand strip with nothing moving (bottom 200 px), mean abs frame-to-frame difference, a slow-camera stretch
fb, fa = rawframes(before, 38.0, 60)[:, 1700:1900], rawframes(after, 38.0, 60)[:, 1700:1900]
db, da = float(np.abs(np.diff(fb, axis=0)).mean()), float(np.abs(np.diff(fa, axis=0)).mean())
res["flicker_sand_strip"] = {"before": db, "after": da, "ratio": da / max(db, 1e-6)}
# captions: text fill pixels (near white) inside the caption band must be unchanged
cb, ca = [], []
for t in (3.0, 15.0, 25.0, 40.0, 55.0, 65.0):
    A = np.asarray(Image.open(f"/tmp/_c0.png" if False else (frame(before, t, "/tmp/_cb.png") or "/tmp/_cb.png")).convert("L"))[1490:1660]
    B = np.asarray(Image.open((frame(after, t, "/tmp/_ca.png") or "/tmp/_ca.png")).convert("L"))[1490:1660]
    m = A > 245
    if m.sum() > 200: cb.append(float((np.abs(A.astype(int) - B.astype(int))[m] < 8).mean()))
res["caption_fill_pixels_unchanged_fraction"] = cb
print(json.dumps(res, indent=1))
