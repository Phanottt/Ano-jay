// node scripts/stills.mjs <comp> <outDir> <frames,comma,separated> [--scale 0.5] [--rebundle]
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleSite} from './common.mjs';
const [comp, outDir, framesArg] = process.argv.slice(2);
const scale = +(process.argv.includes('--scale') ? process.argv[process.argv.indexOf('--scale') + 1] : 1);
const bdir = path.join(ROOT, 'out/bundle');
if (process.argv.includes('--rebundle') || !fs.existsSync(bdir)) await bundleSite(bdir);
fs.mkdirSync(outDir, {recursive: true});
const opts = chromium();
const composition = await selectComposition({serveUrl: bdir, id: comp, ...opts});
for (const f of framesArg.split(',').map(Number)) {
  const t = Date.now();
  await renderStill({composition, serveUrl: bdir, output: path.join(outDir, `${comp}_${String(f).padStart(4, '0')}.png`), frame: f, scale, ...opts});
  console.log(comp, f, ((Date.now() - t) / 1000).toFixed(1) + 's');
}
