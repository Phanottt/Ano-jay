#!/usr/bin/env python3
"""overlay.py IN.png OUT.png --day 47   (stills)  |  overlay.day(t, T, last) gives the counter for time t.
The only on-screen text: a day counter in the top safe area. No award badges, ratings or store buttons."""
import argparse
from PIL import Image, ImageDraw, ImageFont, ImageFilter
FONTS = ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf')
def font(px):
    for f in FONTS:
        try: return ImageFont.truetype(f, px)
        except OSError: pass
    return ImageFont.load_default(px)
def day(t, T, last): k = min(1, max(0, (t-.4)/(T*.82-.4))); return max(1, round(1+(last-1)*k))
def layer(size, d):
    w, h = size; im = Image.new('RGBA', size); s = f'DAY {d}'; f = font(round(w*.062)); x, y = w/2, h*.08
    sh = Image.new('RGBA', size); ImageDraw.Draw(sh).text((x, y+w*.004), s, (0, 0, 0, 190), f, 'mm'); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(w*.007))); ImageDraw.Draw(im).text((x, y), s, (255, 255, 255, 255), f, 'mm'); return im
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('dst'); a.add_argument('--day', type=int, required=True); a = a.parse_args()
    im = Image.open(a.src).convert('RGBA'); im.alpha_composite(layer(im.size, a.day)); im.convert('RGB').save(a.dst, quality=93)
