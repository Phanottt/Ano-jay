// QA: camera-to-geometry clearance over the film.  node scripts/probe.mjs <t0> <t1> <dt> <out.jsonl> [--rebundle]
// Each line: t, near, minDepth (closest hit, view depth), minWho, close (share of the frame nearer than 0.3 m), cut (share cut by the near plane), top.
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleSite} from './common.mjs';
const [t0, t1, dt, out] = process.argv.slice(2);
const bdir = path.join(ROOT, 'out/bundle');
if (process.argv.includes('--rebundle') || !fs.existsSync(bdir)) await bundleSite(bdir);
const opts = chromium(), inputProps = {t0: +t0, t1: +t1, dt: +dt, sig: process.argv.includes('--sig'), limbs: process.argv.includes('--limbs')};
const composition = await selectComposition({serveUrl: bdir, id: 'Probe', inputProps, ...opts});
const lines = [];
await renderStill({composition, serveUrl: bdir, output: path.join(ROOT, 'out/probe.png'), frame: 0, inputProps, ...opts,
  onBrowserLog: (l) => { if (l.text.startsWith('PROBE ')) lines.push(l.text.slice(6)); else if (l.type === 'error') console.error(l.text); }});
fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.length, 'samples ->', out);
