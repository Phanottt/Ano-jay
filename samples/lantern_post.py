"""Lantern post: adds warm bloom around the light, checks the loop, writes previews.

  python3 lantern_post.py <raw_dir> <out_dir>

Inputs are straight-alpha RGBA PNGs from lantern_loop.py. Bloom is added in premultiplied space so edges stay clean.
Outputs: <out_dir>/frames/f000.png ..., preview.mp4 (3 loops on navy), lantern_still.png, light_pool.png, loop_report.txt
"""
import glob
import os
import subprocess
import sys

import numpy as np
from PIL import Image

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(out, "frames"), exist_ok=True)
files = sorted(glob.glob(os.path.join(raw, "f*.png")))
assert files, "no frames found in " + raw
AMBER = np.array([1.0, 0.66, 0.26], np.float32)


def blur(a, sigma):
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    k = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * k)).astype(np.float32)


def srgb2lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def lin2srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


frames = []
for f in files:
    im = np.asarray(Image.open(f).convert("RGBA")).astype(np.float32) / 255.0
    lin = srgb2lin(im[..., :3])
    a = im[..., 3:4]
    pre = lin * a                                              # premultiplied, linear
    warm = np.clip((pre[..., 0] - 0.30) * 3.0, 0, 1) * np.clip((pre[..., 0] - pre[..., 2]) * 5.0, 0, 1)
    glow = 0.55 * blur(warm, 9) + 0.55 * blur(warm, 28) + 0.40 * blur(warm, 80)
    g = glow[..., None] * AMBER[None, None, :]
    pre2 = pre + g * 0.9
    a2 = np.clip(a + glow[..., None] * 0.9, 0, 1)
    rgb = np.where(a2 > 1e-4, pre2 / np.maximum(a2, 1e-4), 0)
    outim = np.concatenate([lin2srgb(rgb), a2], -1)
    frames.append(outim)
    Image.fromarray((np.clip(outim, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(
        os.path.join(out, "frames", os.path.basename(f)))

# ---- loop report: frame N-1 -> 0 must look like any other neighbour pair (frame N == frame 0 by construction)
d = [float(np.mean(np.abs(frames[(i + 1) % len(frames)] - frames[i]))) for i in range(len(frames))]
rep = ["frames: %d" % len(frames), "mean |diff| between neighbours: %.5f" % np.mean(d[:-1]),
       "max neighbour diff: %.5f" % max(d[:-1]), "wrap diff (last -> first): %.5f" % d[-1],
       "LOOP OK" if d[-1] <= 1.6 * max(d[:-1]) else "LOOP JUMP: check the animation"]
open(os.path.join(out, "loop_report.txt"), "w").write("\n".join(rep) + "\n")
print("\n".join(rep))

# ---- previews
Image.fromarray((np.clip(frames[0], 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(out, "lantern_still.png"))
h, w = frames[0].shape[:2]
# warm light pool for the ground (screen/add it under the lantern): elliptical, soft
yy, xx = np.mgrid[0:512, 0:1024].astype(np.float32)
r = np.sqrt(((xx - 512) / 512) ** 2 + ((yy - 256) / 256) ** 2)
p = np.exp(-(r * 1.7) ** 2) * 0.9
pool = np.concatenate([np.broadcast_to(AMBER, (512, 1024, 3)), p[..., None]], -1)
Image.fromarray((np.clip(pool, 0, 1) * 255).astype(np.uint8), "RGBA").save(os.path.join(out, "light_pool.png"))

navy = np.array([0x13, 0x21, 0x3C], np.float32) / 255
tmp = os.path.join(out, "_prev")
os.makedirs(tmp, exist_ok=True)
n = 0
for rep_i in range(3):
    for fr in frames:
        c = fr[..., :3] * fr[..., 3:4] + navy[None, None, :] * (1 - fr[..., 3:4])
        Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(tmp, "p%04d.png" % n))
        n += 1
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "24", "-i", os.path.join(tmp, "p%04d.png"),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", os.path.join(out, "preview.mp4")], check=True)
for f in os.listdir(tmp):
    os.remove(os.path.join(tmp, f))
os.rmdir(tmp)
print("done")
