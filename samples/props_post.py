"""Trim transparent props to their content (alpha bounding box + margin).  python3 props_post.py <dir> [margin=0.05]"""
import glob
import os
import sys

import numpy as np
from PIL import Image

d = sys.argv[1]
margin = float(sys.argv[2]) if len(sys.argv) > 2 else 0.05
for f in sorted(glob.glob(os.path.join(d, "*.png"))):
    im = Image.open(f).convert("RGBA")
    a = np.asarray(im)[..., 3]
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        print("EMPTY", f)
        continue
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    mx, my = int((x1 - x0) * margin) + 6, int((y1 - y0) * margin) + 6
    box = (max(0, x0 - mx), max(0, y0 - my), min(im.width, x1 + mx), min(im.height, y1 + my))
    im.crop(box).save(f)
    print(os.path.basename(f), im.size, "->", (box[2] - box[0], box[3] - box[1]))
