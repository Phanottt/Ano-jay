"""Tile stills into a labelled sheet: python3 scripts/sheet.py <dir> <out.jpg> [cols]"""
import sys, glob, re
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
fs = sorted(glob.glob(d + '/*.png'), key=lambda f: int(re.findall(r'(\d+)\.png', f)[0]))
ims = [Image.open(f).convert('RGB') for f in fs]; w, h = ims[0].size
sheet = Image.new('RGB', (w * cols, h * ((len(ims) + cols - 1) // cols)), 'white')
for i, (f, im) in enumerate(zip(fs, ims)):
    dr = ImageDraw.Draw(im); t = int(re.findall(r'(\d+)\.png', f)[0]) / 60
    dr.rectangle([0, h - 22, 70, h], fill='black'); dr.text((6, h - 18), f'{t:.2f}s', fill='white')
    sheet.paste(im, (i % cols * w, i // cols * h))
sheet.save(out, quality=88)
