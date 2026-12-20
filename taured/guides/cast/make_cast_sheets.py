"""Character reference sheets from the film's own engine (no Sculta: characters always come from cast3d.ts).

1. render the CastSheet frames (one per character x view), from the project folder:
     node scripts/stills.mjs CastSheet out/castsheet $(seq -s, 0 65) --scale 0.5 --rebundle
   (frames = len(CAST) * len(VIEWS) - 1; both lists are in src/tr/CastSheet.tsx)
2. python3 guides/cast/make_cast_sheets.py out/castsheet
   -> guides/cast/img/<id>_<view>.jpg  and  guides/cast/Character_References.pdf
Needs pillow and a Chromium (BROWSER_EXE, or the Playwright one) for the PDF.
"""
import glob, os, shutil, subprocess, sys, tempfile, datetime
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))

# keep in step with CAST / VIEWS in src/tr/CastSheet.tsx
CAST = [
    ('traveller', 'The traveller', 'Suit and tie, turned-up collar, fedora pulled low, short beard. The tallest figure (legs x1.3, body x1.12). Props: briefcase, passport.', '1.68', '1.84 (+ hat)'),
    ('officer', 'Officer', 'Navy uniform, stand collar, peaked cap, round glasses, silver badge. Props: passport, rubber stamp.', '1.59', '1.75 (+ cap)'),
    ('guard_tall', 'Guard, tall', 'Slate-teal tunic with belt, white gloves, peaked cap, moustache. Long narrow head.', '1.69', '1.85 (+ cap)'),
    ('guard_stout', 'Guard, stout', 'Same uniform on a broad body: wide shoulders, deep chest, round head, cap low over the eyes.', '1.54', '1.69 (+ cap)'),
    ('detective', 'Detective', 'Trench coat with belt and double buttons, shirt and tie, side-parted hair, no hat. Prop: notebook.', '1.59', '1.75'),
    ('teller', 'Clerk / teller', 'Long grey coat, shirt and tie, grey hair. Works seated behind a counter (sit 1).', '1.59', '1.75'),
]
VIEWS = ['front', 'threeq', 'side', 'back', 'walk', 'face_calm', 'face_puzzled', 'face_uneasy', 'face_suspicious', 'face_shocked', 'face_smile']
BODY = [('front', 'front'), ('threeq', '3/4'), ('side', 'side'), ('back', 'back'), ('walk', 'walking')]
FACES = [v for v in VIEWS if v.startswith('face_')]

CSS = """@page{size:A4;margin:11mm} body{font-family:DejaVu Sans,Arial,sans-serif;color:#1F2A44;margin:0}
h1{font-size:21pt;margin:0 0 1mm} h2{font-size:15pt;margin:0 0 1mm} .sub{color:#5A6B7F;font-size:9pt;margin-bottom:4mm}
.pg{page-break-before:always} .row{display:flex;gap:2mm;margin-bottom:3mm} figure{margin:0;text-align:center;flex:1}
figure img{width:100%;border-radius:3px;display:block} figcaption{font-size:7.5pt;color:#5A6B7F;margin-top:1mm}
table{border-collapse:collapse;width:100%;font-size:8.6pt;margin-top:3mm} td,th{border-bottom:1px solid #ccd;padding:3px 5px;text-align:left;vertical-align:top}
th{background:#1F2A44;color:#fff} .lineup{display:flex;gap:1mm} .lineup img{width:100%;border-radius:3px}
.faces{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm} .faces figure img{width:100%}
.note{font-size:8.4pt;color:#3E4A5E;margin-top:3mm;line-height:1.4}"""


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


def main(frames_dir):
    img = os.path.join(HERE, 'img'); os.makedirs(img, exist_ok=True)
    frames = sorted(glob.glob(os.path.join(frames_dir, 'CastSheet_*.png')))
    assert len(frames) >= len(CAST) * len(VIEWS), f'need {len(CAST) * len(VIEWS)} frames, found {len(frames)}'
    for f in frames:
        i = int(os.path.basename(f)[10:14]); cid, v = CAST[i // len(VIEWS)][0], VIEWS[i % len(VIEWS)]
        im = Image.open(f).convert('RGB')
        if v.startswith('face_'):   # square crop round the head
            w, h = im.size; im = im.crop((0, int(h * 0.04), w, int(h * 0.04) + w))
        im.save(os.path.join(img, f'{cid}_{v}.jpg'), quality=86)
    src = lambda cid, v: f'file://{img}/{cid}_{v}.jpg'
    rows = ''.join(f'<tr><td><b>{n}</b><br><code>{c}</code></td><td>{hc}</td><td>{top}</td><td>{d}</td></tr>' for c, n, d, hc, top in CAST)
    lineup = ''.join(f"<figure><img src='{src(c, 'front')}'><figcaption>{n}</figcaption></figure>" for c, n, *_ in CAST)
    pages = ''
    for c, n, d, hc, top in CAST:
        body = ''.join(f"<figure><img src='{src(c, v)}'><figcaption>{lab}</figcaption></figure>" for v, lab in BODY)
        faces = ''.join(f"<figure><img src='{src(c, v)}'><figcaption>{v[5:]}</figcaption></figure>" for v in FACES)
        pages += (f"<div class='pg'><h2>{n}</h2><div class='sub'><code>{c}</code> · head centre {hc} m · top of head {top} m · {d}</div>"
                  f"<div class='row'>{body}</div><div class='faces'>{faces}</div></div>")
    html = f"""<html><head><meta charset='utf-8'><style>{CSS}</style></head><body>
<h1>Characters</h1><div class='sub'>Tiny Plots studio · the film engine's own rigged cast (cast3d.ts) · rendered {datetime.date.today():%d %b %Y}</div>
<div class='lineup'>{lineup}</div>
<table><tr><th>character</th><th>head centre m</th><th>top of head m</th><th>look</th></tr>{rows}</table>
<p class='note'>These are the original characters: Person3D figures built in <code>code/src/tr/chars/cast3d.ts</code>, rendered with the film's
toon shading, drawn faces (9 expressions in <code>draw2d.ts</code>) and ink outline. Build a new film's cast the same way: start from the
closest factory (<code>makeTraveller</code>, <code>makeOfficer</code>, <code>makeGuardTall</code>, <code>makeGuardStout</code>,
<code>makeDetective</code>, <code>makeTeller</code>), change the colours, head shape, body profile and clothes, keep the <code>tall()</code>
proportions. Sculta is for things and places only, never for characters.</p>{pages}</body></html>"""
    out = os.path.join(HERE, 'Character_References.pdf')
    with tempfile.NamedTemporaryFile('w', suffix='.html', dir=HERE, delete=False) as f: f.write(html); tmp = f.name
    try:
        subprocess.run([browser(), '--headless', '--no-sandbox', '--no-pdf-header-footer', f'--print-to-pdf={out}', 'file://' + tmp],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally: os.remove(tmp)
    print('wrote', out)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'out/castsheet')
