"""Props and places reference PDF from the PropSheet renders (the film engine's look).

From the project folder:
  node scripts/stills.mjs PropSheet out/propsheet $(seq -s, 0 <2*items-1>) --scale 0.5 --rebundle
  python3 guides/props/make_prop_sheets.py out/propsheet
-> guides/props/img/<id>_hero.jpg, <id>_front.jpg and guides/props/Props_and_Places_References.pdf
Needs pillow and a Chromium (BROWSER_EXE, or the Playwright one).
"""
import datetime, glob, json, os, shutil, struct, subprocess, sys, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))

CSS = """@page{size:A4;margin:11mm} body{font-family:DejaVu Sans,Arial,sans-serif;color:#1F2A44;margin:0}
h1{font-size:21pt;margin:0 0 1mm} h2{font-size:14pt;margin:4mm 0 2mm;border-bottom:2px solid #1F2A44;break-after:avoid} .sub{color:#5A6B7F;font-size:9pt;margin-bottom:4mm}
.pg{page-break-before:always} .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm}
.card{break-inside:avoid;border:1px solid #d5d9e2;border-radius:4px;padding:2mm} .card .im{display:flex;gap:1mm} .card img{width:50%;border-radius:3px}
.card b{font-size:9pt} .card div.t{font-size:7.6pt;color:#5A6B7F;margin-top:1mm} .place img{width:50%}
.places{display:grid;grid-template-columns:1fr;gap:4mm} .places .card img{width:50%} .cover{display:grid;grid-template-columns:repeat(6,1fr);gap:1.5mm}
.cover img{width:100%;border-radius:3px} .note{font-size:8.4pt;color:#3E4A5E;margin-top:3mm;line-height:1.4}"""


def browser():
    if os.environ.get('BROWSER_EXE'): return os.environ['BROWSER_EXE']
    pats = ['/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell',
            os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell'),
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    for p in pats:
        hit = sorted(glob.glob(p))
        if hit: return hit[-1]
    for n in ('chromium', 'chromium-browser', 'google-chrome', 'chrome'):
        if shutil.which(n): return shutil.which(n)
    sys.exit('No Chromium found: set BROWSER_EXE to a Chrome/Chromium executable.')


def glb_size(path):
    """width x depth x height (m) from the GLB's node translations + accessor bounds (glTF is Y-up)."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    lo, hi = [1e9] * 3, [-1e9] * 3
    def rot(q, v):  # rotate v by unit quaternion q = (x, y, z, w)
        x, y, z, w = q; vx, vy, vz = v
        tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
        return (vx + w * tx + y * tz - z * ty, vy + w * ty + z * tx - x * tz, vz + w * tz + x * ty - y * tx)
    for nd in j.get('nodes', []):
        if 'mesh' not in nd: continue
        t = nd.get('translation', [0, 0, 0]); s = nd.get('scale', [1, 1, 1]); q = nd.get('rotation', [0, 0, 0, 1])
        for pr in j['meshes'][nd['mesh']]['primitives']:
            a = j['accessors'][pr['attributes']['POSITION']]
            for cx in (a['min'][0], a['max'][0]):
                for cy in (a['min'][1], a['max'][1]):
                    for cz in (a['min'][2], a['max'][2]):
                        p = rot(q, (cx * s[0], cy * s[1], cz * s[2]))
                        for k in range(3):
                            lo[k] = min(lo[k], t[k] + p[k]); hi[k] = max(hi[k], t[k] + p[k])
    return hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]


def main(frames_dir):
    idx = json.load(open(os.path.join(HERE, 'src/index.json')))
    items = [dict(p, kind='prop') for p in idx['props']] + [dict(p, kind='place') for p in idx['places']]
    img = os.path.join(HERE, 'img'); os.makedirs(img, exist_ok=True)
    frames = sorted(glob.glob(os.path.join(frames_dir, 'PropSheet_*.png')))
    assert len(frames) >= 2 * len(items), f'need {2 * len(items)} frames, found {len(frames)}'
    for f in frames:
        i = int(os.path.basename(f)[10:14])
        if i >= 2 * len(items): continue
        Image.open(f).convert('RGB').save(os.path.join(img, f"{items[i // 2]['id']}_{'hero' if i % 2 == 0 else 'front'}.jpg"), quality=86)
    src = lambda i, v: f"file://{img}/{i}_{v}.jpg"
    def card(it):
        w, d, h = glb_size(os.path.join(HERE, 'glb', it['id'] + '.glb'))
        return (f"<div class='card'><div class='im'><img src='{src(it['id'], 'hero')}'><img src='{src(it['id'], 'front')}'></div>"
                f"<b>{it['name']}</b><div class='t'><code>{it['id']}</code> · {w:.2f} × {d:.2f} × {h:.2f} m · {it['parts']} parts</div></div>")
    groups = []
    for it in items:
        g = it.get('group', 'Places')
        if g not in groups: groups.append(g)
    cover = ''.join(f"<img src='{src(it['id'], 'hero')}'>" for it in items)
    body = ''
    for gi, g in enumerate(groups):
        cards = ''.join(card(it) for it in items if it.get('group', 'Places') == g)
        klass = 'places' if g == 'Places' else 'grid'
        body += f"<h2{' class=pg' if g == 'Places' else ''}>{g}</h2><div class='{klass}'>{cards}</div>"
    html = f"""<html><head><meta charset='utf-8'><style>{CSS}</style></head><body>
<h1>Props and places</h1><div class='sub'>Boot Crumb studio · modelled in Sculta, rendered in the film engine's look · {len(idx['props'])} props, {len(idx['places'])} places · {datetime.date.today():%d %b %Y}</div>
<div class='cover'>{cover}</div>
<p class='note'>Genre-neutral starting pieces. Each one is a Sculta script (<code>src/</code>, generated by <code>gen_props.py</code>) and a GLB
(<code>glb/</code>, also in <code>code/public/sculpt/</code>). Load a GLB in a film with <code>code/src/tr/world/sculpt.ts</code>
(<code>loadSculpt</code>): toon shading, ink outline, lamplight glow. Sizes are width × depth × height. Sculta is for things and places only;
characters are always the engine's own figures. See PROPS_AND_PLACES.md.</p>
<div class='pg'></div>{body}</body></html>"""
    out = os.path.join(HERE, 'Props_and_Places_References.pdf')
    with tempfile.NamedTemporaryFile('w', suffix='.html', dir=HERE, delete=False) as f: f.write(html); tmp = f.name
    try:
        subprocess.run([browser(), '--headless', '--no-sandbox', '--no-pdf-header-footer', f'--print-to-pdf={out}', 'file://' + tmp],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally: os.remove(tmp)
    print('wrote', out)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'out/propsheet')
