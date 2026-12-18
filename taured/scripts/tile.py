# python3 scripts/tile.py <dir> <out.jpg> <fps> [cols] [cell_w]: tiles the frames of a folder with their timecodes
import sys, os, re
from PIL import Image, ImageDraw, ImageFont
d, out, fps = sys.argv[1], sys.argv[2], float(sys.argv[3])
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 10
cw = int(sys.argv[5]) if len(sys.argv) > 5 else 216
mul = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
off = float(sys.argv[7]) if len(sys.argv) > 7 else 0.0
fs = sorted([f for f in os.listdir(d) if f.endswith(('.jpeg', '.jpg', '.png'))], key=lambda f: int(re.findall(r'(\d+)', f)[-1]))
ims = [Image.open(os.path.join(d, f)) for f in fs]
w0, h0 = ims[0].size; ch = int(cw * h0 / w0)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * cw, rows * (ch + 18)), (20, 20, 24))
dr = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = (i % cols) * cw, (i // cols) * (ch + 18)
    sheet.paste(im.resize((cw, ch)), (x, y + 18))
    n = int(int(re.findall(r'(\d+)', f)[-1]) * mul + off)
    dr.text((x + 4, y + 3), f'{n / fps:.2f}s f{n}', fill=(230, 230, 230))
sheet.save(out, quality=88)
print(out, sheet.size)
