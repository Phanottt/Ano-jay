# Skin crop for the hands, and tiling surface textures, all packed as plain images.
import os, numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C = R + '/assets/cache/'; O = R + '/public/tex/'
for a, b in (('diffuse', 'skin'), ('NRM', 'skin-n')):
    im = Image.open(C + f'Aksel_Skin_{a}.png').convert('RGB'); w, h = im.size; print(w, h); im.crop((int(.56 * w), int(.12 * h), int(.77 * w), h)).resize((768, 2048), Image.LANCZOS).save(O + b + '.jpg', quality=93)
def nr(name, out, s):       # normal xy + roughness in one image
    n = np.array(Image.open(C + f'tex/{name}_nor_gl.jpg').convert('RGB').resize((s, s), Image.LANCZOS)); r = np.array(Image.open(C + f'tex/{name}_rough.jpg').convert('L').resize((s, s), Image.LANCZOS)); n[..., 2] = r; Image.fromarray(n).save(O + out + '-nr.jpg', quality=94, subsampling=0)
for n, o, s in (('asphalt_02', 'asphalt', 2048), ('cracked_concrete', 'concrete', 1024), ('concrete_debris', 'debris', 1024), ('brown_leather', 'leather', 1024), ('rust_coarse_01', 'rust', 1024), ('denim_fabric', 'denim', 1024)):
    nr(n, o, s)
    if os.path.exists(C + f'tex/{n}_diff.jpg'): Image.open(C + f'tex/{n}_diff.jpg').convert('RGB').resize((s, s), Image.LANCZOS).save(O + o + '.jpg', quality=92)
