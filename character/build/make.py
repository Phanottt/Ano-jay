import base64, pathlib
here = pathlib.Path(__file__).resolve().parent; m = here.parent/'model'
js = (here/'bundle.js').read_text(); glb = base64.b64encode((m/'worker.glb').read_bytes()).decode()
bar = ''.join(f'<button data-a="{a}">{t}</button>' for a,t in (('0','Front'),('90','Left side'),('180','Back'),('-90','Right side'),('spin','Spin on/off')))
rows = ''.join('<label><span></span><input type="range" step="1"></label>' for _ in 'xyz')
(here.parent/'viewer.html').write_text(f'''<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Worker 360 view</title>
<style>html,body{{margin:0;height:100%;overflow:hidden;background:linear-gradient(#999b9c,#d9dbdd 70%,#e4e4e4);touch-action:none}}
#b{{position:fixed;bottom:12px;left:0;right:0;display:flex;gap:6px;justify-content:center;flex-wrap:wrap}}
#pose{{position:fixed;top:10px;left:10px;font:13px system-ui;background:#fffc;padding:8px 10px;border-radius:10px;max-width:230px}}
#pose select,#pose label{{display:block;width:210px;margin:6px 0}}#pose input{{width:100%}}
button{{font:14px system-ui;padding:8px 14px;border:0;border-radius:18px;background:#222;color:#fff;cursor:pointer}}</style></head>
<body><details id="pose"><summary>Pose joints</summary><select id="joint"></select>{rows}<button id="reset">Reset pose</button></details><div id="b">{bar}</div><script>window.GLB="{glb}"</script><script>{js}</script></body></html>''')
