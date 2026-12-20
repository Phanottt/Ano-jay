"""Seamless looping overlays for compositing over any shot: falling snow (3 depth layers) and drifting fog.

  python3 fx_loops.py <out_dir> [snow_seconds=8] [fog_seconds=6]

Loops are exact by construction (no cross-fade):
  * snow: every flake's fall distance over the loop is an integer number of its tile heights, sway is a whole number of cycles;
    far flakes fade in/out inside short tiles so they never pop.
  * fog: a sum of travelling plane waves whose temporal frequencies are whole cycles per loop.
Outputs: snow_loop.webm / fog_loop.webm (VP9 + alpha), *_preview.mp4 (over navy), loop_report.txt.
"""
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
T_SNOW = float(sys.argv[2]) if len(sys.argv) > 2 else 8.0
T_FOG = float(sys.argv[3]) if len(sys.argv) > 3 else 6.0
FPS = 30
W, H = 1080, 1920
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(42)
SNOW = (238, 243, 247)           # palette snow
report = []


def encode(frames_dir, pattern, name, alpha=True, bg=None):
    webm = os.path.join(out, name + ".webm")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(frames_dir, pattern),
                    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "34", "-auto-alt-ref", "0", webm], check=True)
    return webm


def clear(d):
    for f in os.listdir(d):
        os.remove(os.path.join(d, f))


# ------------------------------------------------------------------ snow
def snow_loop():
    N = int(T_SNOW * FPS)
    tmp = os.path.join(out, "_snow")
    os.makedirs(tmp, exist_ok=True)
    layers = [   # count, radius range, alpha range, k (tile cycles per loop), tile height, blur, sway px
        dict(n=1300, r=(1.0, 1.9), a=(0.35, 0.8), k=1, D=1000, blur=0.5, sway=22, fade=True),
        dict(n=420, r=(2.2, 4.0), a=(0.55, 0.9), k=1, D=H + 140, blur=0.7, sway=34, fade=False),
        dict(n=90, r=(6.0, 13.0), a=(0.25, 0.55), k=2, D=H + 260, blur=3.2, sway=60, fade=False),
    ]
    for L in layers:
        n = L["n"]
        L["x"] = rng.uniform(-40, W + 40, n)
        L["y"] = rng.uniform(0, L["D"], n)
        L["r"] = rng.uniform(*L["r"], n)
        L["al"] = rng.uniform(*L["a"], n)
        L["ph"] = rng.uniform(0, 2 * math.pi, n)
        L["m"] = rng.integers(1, 3, n)                         # sway cycles per loop (whole numbers)
        L["kk"] = L["k"] * (1 + (rng.random(n) < 0.35))          # some flakes fall twice as fast (integer multiple)
    for f in range(N):
        t = f / N
        full = Image.new("L", (W, H), 0)
        for L in layers:
            img = Image.new("L", (W, H), 0)
            d = ImageDraw.Draw(img)
            D = L["D"]
            for i in range(L["n"]):
                y = (L["y"][i] + L["kk"][i] * D * t) % D
                x = L["x"][i] + L["sway"] * math.sin(2 * math.pi * L["m"][i] * t + L["ph"][i])
                a = L["al"][i]
                if L["fade"]:
                    a *= math.sin(math.pi * y / D) ** 1.5
                r = L["r"][i]
                for j in (range(int(H // D) + 2) if L["fade"] else [0]):
                    yy = y + j * D
                    if -30 < yy < H + 30:
                        d.ellipse([x - r, yy - r * 1.15, x + r, yy + r * 1.15], fill=int(255 * min(1.0, a)))
            if L["blur"] > 0.1:
                img = img.filter(ImageFilter.GaussianBlur(L["blur"]))
            full = Image.fromarray(np.maximum(np.asarray(full), np.asarray(img)))
        a = np.asarray(full)
        rgba = np.zeros((H, W, 4), np.uint8)
        rgba[..., :3] = SNOW
        rgba[..., 3] = a
        Image.fromarray(rgba, "RGBA").save(os.path.join(tmp, "s%04d.png" % f))
    # loop check: wrap difference vs a typical neighbour difference (frame N == frame 0 by construction)
    a0 = np.asarray(Image.open(os.path.join(tmp, "s0000.png")))[..., 3].astype(np.float32)
    a1 = np.asarray(Image.open(os.path.join(tmp, "s0001.png")))[..., 3].astype(np.float32)
    aN = np.asarray(Image.open(os.path.join(tmp, "s%04d.png" % (N - 1))))[..., 3].astype(np.float32)
    dn, dw = float(np.mean(np.abs(a1 - a0))), float(np.mean(np.abs(a0 - aN)))
    report.append("snow: %d frames, neighbour diff %.4f, wrap diff %.4f -> %s" % (N, dn, dw, "LOOP OK" if dw < 1.5 * dn + 1e-6 else "LOOP JUMP"))
    encode(tmp, "s%04d.png", "snow_loop")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-stream_loop", "2", "-i", os.path.join(tmp, "s%04d.png"),
                    "-f", "lavfi", "-i", "color=c=0x13213C:s=%dx%d:r=%d" % (W, H, FPS), "-filter_complex", "[1:v][0:v]overlay=shortest=1",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", os.path.join(out, "snow_preview.mp4")], check=True)
    clear(tmp)
    os.rmdir(tmp)


# ------------------------------------------------------------------ fog
def fog_loop():
    N = int(T_FOG * FPS)
    w, h = 270, 480
    tmp = os.path.join(out, "_fog")
    os.makedirs(tmp, exist_ok=True)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xx /= w
    yy /= w                                               # same scale on both axes

    def waves(n, kmin, kmax, seed, wind):
        r = np.random.default_rng(seed)
        ang = r.uniform(0, 2 * np.pi, n)
        k = np.exp(r.uniform(np.log(kmin), np.log(kmax), n)) * 2 * np.pi
        amp = (k / (2 * np.pi)) ** -0.9
        ph = r.uniform(0, 2 * np.pi, n)
        m = r.integers(-2, 3, n) + (wind if wind else 0)     # whole cycles per loop (signed = direction)
        return ang, k, amp / amp.sum(), ph, m

    A = waves(30, 0.7, 3.6, 1, 1)
    B = waves(12, 0.6, 2.0, 2, 0)

    def field(Wv, X, Y, t):
        ang, k, amp, ph, m = Wv
        acc = np.zeros_like(X)
        for i in range(len(ang)):
            acc += amp[i] * np.sin(k[i] * (X * math.cos(ang[i]) + Y * math.sin(ang[i])) + 2 * math.pi * m[i] * t + ph[i])
        return acc

    for f in range(N):
        t = f / N
        wx = field(B, xx, yy, t) * 0.14
        wy = field(B, xx + 3.1, yy - 1.7, t) * 0.14
        v = field(A, xx + wx, yy + wy, t)
        if f == 0:                                        # one fixed normalisation for the whole loop
            lo, hi = np.percentile(v, 2), np.percentile(v, 99)
        den = np.clip((v - lo) / (hi - lo + 1e-6), 0, 1)
        den = den * den * (3 - 2 * den)
        # denser toward the ground, thinner at the top (matches a ground-hugging mist)
        height = np.clip(0.25 + 0.95 * (yy / yy.max()) ** 1.3, 0, 1)
        alpha = np.clip((0.22 + 0.78 * den) * height * 0.68, 0, 1)
        img = Image.fromarray((alpha * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        a = np.asarray(img)
        rgba = np.zeros((H, W, 4), np.uint8)
        rgba[..., 0], rgba[..., 1], rgba[..., 2] = 110, 130, 165               # cold blue-grey
        rgba[..., 3] = a
        Image.fromarray(rgba, "RGBA").save(os.path.join(tmp, "g%04d.png" % f))
        if f == 0:
            a_first = a.astype(np.float32)
        if f == 1:
            a_second = a.astype(np.float32)
        a_last = a.astype(np.float32)
    dn, dw = float(np.mean(np.abs(a_second - a_first))), float(np.mean(np.abs(a_first - a_last)))
    report.append("fog: %d frames, neighbour diff %.4f, wrap diff %.4f -> %s" % (N, dn, dw, "LOOP OK" if dw < 1.5 * dn + 1e-6 else "LOOP JUMP"))
    encode(tmp, "g%04d.png", "fog_loop")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-stream_loop", "2", "-i", os.path.join(tmp, "g%04d.png"),
                    "-f", "lavfi", "-i", "color=c=0x13213C:s=%dx%d:r=%d" % (W, H, FPS), "-filter_complex", "[1:v][0:v]overlay=shortest=1",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", os.path.join(out, "fog_preview.mp4")], check=True)
    clear(tmp)
    os.rmdir(tmp)


if __name__ == "__main__":
    which = sys.argv[4] if len(sys.argv) > 4 else "both"
    if which in ("both", "snow"):
        snow_loop()
    if which in ("both", "fog"):
        fog_loop()
    open(os.path.join(out, "loop_report.txt"), "a").write("\n".join(report) + "\n")
    print("\n".join(report))
