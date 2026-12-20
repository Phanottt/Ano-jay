import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageChops
meta = json.load(open("src/cast.json"))
def crop(p):
    im = Image.open(p).convert("RGB")
    bg = Image.new("RGB", im.size, im.getpixel((im.width-2, im.height-2)))
    d = ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 18 else 0)
    d.paste(0, (0, 0, 60, 24))       # drop the view label
    x0, y0, x1, y1 = d.getbbox()
    px = im.load()
    for y in range(im.height):            # flatten the render's gradient to the sheet colour
        b = px[2, y]
        for x in range(im.width):
            p = px[x, y]
            if abs(p[0]-b[0]) + abs(p[1]-b[1]) + abs(p[2]-b[2]) < 14:
                px[x, y] = (238, 240, 245)
    return im.crop((max(0, x0-14), max(0, y0-14), min(im.width, x1+14), min(im.height, y1+14)))
try:
    F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
except Exception:
    F = f = ImageFont.load_default()
for m in meta:
    views = [crop(f"png/{m['id']}_{v}.png") for v in ("front", "right", "back", "iso")]
    H = 620
    views = [v.resize((int(v.width*H/v.height), H)) for v in views]
    W = sum(v.width for v in views) + 40*5
    sh = Image.new("RGB", (max(W, 1200), H+150), (238, 240, 245))
    dr = ImageDraw.Draw(sh)
    dr.text((40, 22), m["name"], fill=(20, 24, 36), font=F)
    dr.text((40, 62), f'id {m["id"]}   ·   height {m["H"]:.2f} m   ·   head centre {m["head_c"]:.2f} m   ·   shoulders {m["sh_z"]:.2f} m   ·   crotch {m["crotch"]:.2f} m', fill=(70, 76, 90), font=f)
    x = 40
    for v, lab in zip(views, ("FRONT", "SIDE", "BACK", "3/4")):
        sh.paste(v, (x, 110)); dr.text((x, H+116), lab, fill=(90, 96, 110), font=f); x += v.width + 40
    sh.save(f"sheets/{m['id']}.png", optimize=True)
print("ok")
