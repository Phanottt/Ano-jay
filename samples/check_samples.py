"""Sanity-check the sample pack so nothing ships broken.

  python3 check_samples.py            (from samples/)

Checks: files exist and are non-trivial, image sizes, alpha present on the RGBA assets, frames are not black/blank,
loop reports say LOOP OK, video durations. Exits non-zero if anything fails.
"""
import glob
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
fails, oks = [], []


def ok(msg):
    oks.append(msg)
    print("  ok  ", msg)


def bad(msg):
    fails.append(msg)
    print("  FAIL", msg)


def image(path, size=None, alpha=False, min_mean=3.0):
    if not os.path.exists(path):
        return bad("missing " + path)
    im = Image.open(path)
    if size and im.size != size:
        bad("%s is %s, expected %s" % (os.path.basename(path), im.size, size))
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    if alpha:
        if im.mode != "RGBA" or a[..., 3].max() < 200 or a[..., 3].min() > 5:
            return bad("%s has no usable alpha" % os.path.basename(path))
        mean = a[..., :3][a[..., 3] > 128].mean() if (a[..., 3] > 128).any() else 0
    else:
        mean = a[..., :3].mean()
    if mean < min_mean:
        return bad("%s looks black/blank (mean %.2f)" % (os.path.basename(path), mean))
    if a[..., :3].std() < 2.0:
        return bad("%s has no detail (std %.2f)" % (os.path.basename(path), a[..., :3].std()))
    ok("%s %s mean=%.1f" % (os.path.basename(path), im.size, mean))


def video(path, seconds, tol=0.4):
    if not os.path.exists(path):
        return bad("missing " + path)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True)
    d = float(json.loads(r.stdout)["format"]["duration"])
    (ok if abs(d - seconds) < tol else bad)("%s duration %.2fs (expected ~%.1fs)" % (os.path.basename(path), d, seconds))


def report(path):
    if not os.path.exists(path):
        return bad("missing " + path)
    txt = open(path).read()
    for line in txt.strip().splitlines():
        if "LOOP" in line:
            (ok if "LOOP OK" in line else bad)(line.strip())


print("lantern")
fr = sorted(glob.glob(os.path.join(root, "lantern", "frames", "f*.png")))
(ok if len(fr) == 36 else bad)("36 lantern frames (found %d)" % len(fr))
for f in fr[::9]:
    image(f, (768, 960), alpha=True, min_mean=8.0)
image(os.path.join(root, "lantern", "lantern_still.png"), (768, 960), alpha=True, min_mean=8.0)
report(os.path.join(root, "lantern", "loop_report.txt"))
video(os.path.join(root, "lantern", "preview.mp4"), 4.5)
print("plates")
image(os.path.join(root, "door_window_plate.png"), (1080, 1920), min_mean=15.0)
image(os.path.join(root, "snow_trail_plate.png"), (1080, 1920), min_mean=15.0)
print("environment plates (pack 2)")
image(os.path.join(root, "kitchen_plate.png"), (1080, 1920), min_mean=12.0)
image(os.path.join(root, "yard_plate.png"), (1080, 1920), min_mean=15.0)
print("props (transparent, 1024 px renders, trimmed)")
PROPS = ["table", "storage", "chop", "well", "fence", "hay", "candle", "rocks", "barn", "stove",
         "well_snow", "fence_snow", "rocks_snow", "storage_snow", "chop_snow", "barn_snow"]
for nme in PROPS:
    path = os.path.join(root, "props", nme + ".png")
    if not os.path.exists(path):
        bad("missing " + path)
        continue
    im = Image.open(path)
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    solid = (a[..., 3] > 200).mean()
    if im.mode != "RGBA" or a[..., 3].min() > 5:
        bad("%s has no transparency" % nme)
    elif solid < 0.02:
        bad("%s is nearly empty (%.1f%% solid)" % (nme, 100 * solid))
    elif a[..., :3][a[..., 3] > 200].std() < 6.0:
        bad("%s has no detail" % nme)
    else:
        ok("%s %s solid=%.0f%%" % (nme, im.size, 100 * solid))
print("the traveller (character)")
for nme, size, mean in (("traveller_hero.png", (1024, 1536), 8.0), ("traveller_front.png", (800, 1200), 8.0), ("traveller_threeq.png", (800, 1200), 8.0),
                        ("traveller_side.png", (800, 1200), 8.0), ("traveller_back.png", (800, 1200), 8.0)):
    image(os.path.join(root, "traveller", nme), size, alpha=True, min_mean=mean)
for ex in ("calm", "smile", "puzzled", "shocked", "insistent", "uneasy"):
    image(os.path.join(root, "traveller", "traveller_face_%s.png" % ex), (900, 900), alpha=True, min_mean=8.0)
print("fx loops")
report(os.path.join(root, "fx", "loop_report.txt"))
for nme, sec in (("snow_preview.mp4", 24), ("fog_preview.mp4", 18)):
    video(os.path.join(root, "fx", nme), sec, tol=0.6)
for nme in ("snow_loop.webm", "fog_loop.webm"):
    p = os.path.join(root, "fx", nme)
    (ok if os.path.exists(p) and os.path.getsize(p) > 20000 else bad)("%s present" % nme)

print("\n%d ok, %d failed" % (len(oks), len(fails)))
sys.exit(1 if fails else 0)
