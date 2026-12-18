// node scripts/sheet.mjs <comp> <outDir> <everyNth> [from] [to] [--rebundle] [--conc 3]
// renders every Nth frame (jpeg) for a contact sheet / spot checks
import {renderFrames, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleSite} from './common.mjs';
const [comp, outDir, nth, from, to] = process.argv.slice(2);
const conc = +(process.argv.includes('--conc') ? process.argv[process.argv.indexOf('--conc') + 1] : 3);
const bdir = path.join(ROOT, 'out/bundle');
if (process.argv.includes('--rebundle') || !fs.existsSync(bdir)) await bundleSite(bdir);
fs.mkdirSync(outDir, {recursive: true});
const opts = chromium();
const composition = await selectComposition({serveUrl: bdir, id: comp, inputProps: {}, ...opts});
const t0 = Date.now();
await renderFrames({composition, serveUrl: bdir, outputDir: outDir, imageFormat: 'jpeg', jpegQuality: 90, everyNthFrame: +nth,
  frameRange: from !== undefined && !from.startsWith('--') ? [+from, +to] : null, concurrency: conc, inputProps: {},
  onStart: ({frameCount}) => console.log('frames', frameCount), ...opts});
console.log('done', ((Date.now() - t0) / 1000).toFixed(1) + 's');
