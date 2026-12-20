#!/usr/bin/env python3
"""Rebuild the two camera guides (sections A, B and D get cards in the visual one) from CAMERA_AND_TRANSITIONS.md (the one source of truth):
  Camera_and_Transitions_Guide.pdf   the list (text)
  Camera_and_Transitions_Visual.pdf  the same list, three frames beside every move and transition
Frames per row: guide_frames.json -> guide_img/*.jpg. Add a row to the md AND an entry to the json whenever a film uses a
new move or transition, then run:   python3 references/make_guides.py      (needs: pip install markdown; a Chromium)
"""
import glob, html, json, os, re, shutil, subprocess, sys, tempfile
import markdown

HERE = os.path.dirname(os.path.abspath(__file__))
MD, FR, IMG = (os.path.join(HERE, n) for n in ('CAMERA_AND_TRANSITIONS.md', 'guide_frames.json', 'guide_img'))
CSS = '''body{font-family:"DejaVu Sans",Arial,sans-serif;font-size:9.5pt;line-height:1.4;color:#1d2230;margin:14mm}
h1{color:#1F2A44;border-bottom:3px solid #E7A33E;padding-bottom:6px} h2{color:#1F2A44;border-left:6px solid #E7A33E;padding-left:10px;margin-top:22px}
table{border-collapse:collapse;width:100%;font-size:8.2pt;margin:8px 0} td,th{border:1px solid #c8ccd6;padding:3px 5px;vertical-align:top}
th{background:#1F2A44;color:#fff} tr:nth-child(even) td{background:#f5f6f9} tr{page-break-inside:avoid}
code,pre{font-family:"DejaVu Sans Mono",monospace;font-size:7.8pt;background:#f0f1f5} pre{padding:8px;white-space:pre-wrap}
@page{size:A4;margin:0}'''
VCSS = CSS + '''.card{display:flex;gap:10px;border:1px solid #c8ccd6;border-radius:6px;padding:8px;margin:8px 0;page-break-inside:avoid;background:#fafbfd}
.txt{flex:1;font-size:8.6pt} .txt h3{margin:0 0 4px;color:#1F2A44;font-size:11pt} .txt b{color:#5A6B7F}
.imgs{display:flex;gap:5px} .imgs figure{margin:0;text-align:center} .imgs img{width:31mm;height:55mm;object-fit:cover;border:1px solid #888;border-radius:3px}
.imgs img.sq{width:36mm;height:36mm;object-fit:contain;background:#14203a} .imgs figcaption{font-size:6.8pt;color:#666} .arrow{align-self:center;color:#E7A33E;font-size:14pt}'''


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


def rows(md):
    """the table rows of sections A and B: (key, section, cells, header)"""
    out, sec, head = [], None, None
    for line in md.splitlines():
        if line.startswith('## A.'): sec = 'A'
        elif line.startswith('## B.'): sec = 'B'
        elif line.startswith('## D.'): sec = 'D'
        elif line.startswith('## '): sec = None
        if not sec or not line.startswith('|'): continue
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if set(''.join(cells)) <= set('-: '): continue
        if cells[0] == '#': head = cells; continue
        key = ('A' + cells[0]) if sec == 'A' else cells[0]   # A1.., T1.., P1..
        out.append((key, sec, cells, head))
    return out


def inline(s):  # markdown inline (bold, code) without <p>
    s = re.sub(r'^#', r'\#', s)   # a cell starting '#5 ...' is a move number, not a heading
    return re.sub(r'^<p>|</p>$', '', markdown.markdown(s))


def main():
    md = open(MD, encoding='utf-8').read()
    frames = json.load(open(FR)) if os.path.exists(FR) else {}
    pdf(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>'
        + markdown.markdown(md, extensions=['tables', 'fenced_code']) + '</body></html>', os.path.join(HERE, 'Camera_and_Transitions_Guide.pdf'))
    parts = ['<h1>Camera moves and transitions: visual guide</h1><p>Three frames per row, in order (start → middle → end). '
             'Built from <code>CAMERA_AND_TRANSITIONS.md</code> + <code>guide_frames.json</code> by <code>make_guides.py</code>.</p>']
    missing, cur = [], None
    for key, sec, cells, head in rows(md):
        if sec != cur:
            cur = sec; parts.append('<h2>' + {'A': 'A. Camera moves', 'B': 'B. Transitions', 'D': 'D. Shooting the props and places'}[sec] + '</h2>'
                                    + ('<p>The place, then two of its props (engine renders from <code>references/props_and_places/</code>).</p>' if sec == 'D' else ''))
        fields = ''.join(f'<div><b>{html.escape(h)}:</b> {inline(c)}</div>' for h, c in zip(head[2:], cells[2:]))
        imgs = frames.get(key, [])
        if not imgs: missing.append(key)
        figs = '<span class="arrow">›</span>'.join(
            f'<figure><img class="{"sq" if f.get("square") else ""}" src="file://{os.path.join(IMG, f["img"])}"><figcaption>{html.escape(f.get("cap", ""))}</figcaption></figure>' for f in imgs)
        parts.append(f'<div class="card"><div class="txt"><h3>{html.escape(cells[0])} · {inline(cells[1])}</h3>{fields}</div>'
                     f'<div class="imgs">{figs or "<i>(no frames yet: add them to guide_frames.json)</i>"}</div></div>')
    pdf(f'<!doctype html><html><head><meta charset="utf-8"><style>{VCSS}</style></head><body>{"".join(parts)}</body></html>',
        os.path.join(HERE, 'Camera_and_Transitions_Visual.pdf'))
    if missing: print('rows without frames:', ', '.join(missing))


if __name__ == '__main__':
    main()
