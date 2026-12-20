"""Build Character_References.pdf from sheets/*.png and src/cast.json (run after gen.py, the renders and sheet.py)."""
import glob, json, os, shutil, subprocess, sys, tempfile, datetime
HERE = os.path.dirname(os.path.abspath(__file__))

CSS = """@page{size:A4;margin:12mm} body{font-family:DejaVu Sans,Arial,sans-serif;color:#1F2A44;margin:0}
h1{font-size:22pt;margin:0 0 2mm} .sub{color:#5A6B7F;font-size:9.5pt;margin-bottom:5mm}
table{border-collapse:collapse;width:100%;font-size:8.6pt} td,th{border-bottom:1px solid #ccd;padding:3px 5px;text-align:left}
th{background:#1F2A44;color:#fff} img.line{width:100%;border-radius:4px;margin:3mm 0 5mm}
.pg{page-break-before:always} .pg img{width:100%;border-radius:4px} .note{font-size:8.5pt;color:#5A6B7F;margin-top:3mm}"""

def browser():
    if os.environ.get('BROWSER_EXE'): return os.environ['BROWSER_EXE']
    pats = ['/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell',
            os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell'),
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    for p in pats:
        hit = sorted(glob.glob(p)); 
        if hit: return hit[-1]
    for n in ('chromium', 'chromium-browser', 'google-chrome', 'chrome'):
        if shutil.which(n): return shutil.which(n)
    sys.exit('No Chromium found: set BROWSER_EXE to a Chrome/Chromium executable.')


def pdf(html_text, out):
    with tempfile.NamedTemporaryFile('w', suffix='.html', dir=HERE, delete=False) as f: f.write(html_text); tmp = f.name
    try:
        subprocess.run([browser(), '--headless', '--no-sandbox', '--no-pdf-header-footer', f'--print-to-pdf={out}', 'file://' + tmp],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally: os.remove(tmp)
    print('wrote', out)




def main():
    meta = json.load(open(os.path.join(HERE, 'src/cast.json')))
    notes = {r.split('|')[1].strip().strip('`'): r.split('|')[6].strip() for r in open(os.path.join(HERE, 'CHARACTERS.md')).read().splitlines()
             if r.startswith('| `') and r.count('|') >= 7}
    rows = ''.join(f"<tr><td><b>{m['name']}</b><br><code>{m['id']}</code></td><td>{m['H']:.2f}</td><td>{m['head_c']:.2f}</td>"
                   f"<td>{m['sh_z']:.2f}</td><td>{m['crotch']:.2f}</td><td>{notes.get(m['id'], '')}</td></tr>" for m in meta)
    pages = ''.join(f"<div class='pg'><img src='file://{HERE}/sheets/{m['id']}.png'><p class='note'>Model <code>glb/{m['id']}.glb</code> · "
                    f"script <code>src/{m['id']}.sculta</code> · {notes.get(m['id'], '')}</p></div>" for m in meta)
    html = f"""<html><head><meta charset='utf-8'><style>{CSS}</style></head><body>
<h1>Base characters</h1><div class='sub'>Tiny Plots studio · made with Sculta · genre-neutral starting cast · updated {datetime.date.today():%d %b %Y}</div>
<img class='line' src='file://{HERE}/sheets/lineup_front.png'>
<table><tr><th>character</th><th>height m</th><th>head centre</th><th>shoulders</th><th>crotch</th><th>notes</th></tr>{rows}</table>
<p class='note'>Y-up, metres, feet on y = 0, facing +Z. Load with <code>code/src/tr/chars/baseCast.ts</code> (toon shading + ink outline).
Add or change a body type in <code>gen.py</code>, then see CHARACTERS.md.</p>{pages}</body></html>"""
    pdf(html, os.path.join(HERE, 'Character_References.pdf'))

if __name__ == '__main__':
    main()
