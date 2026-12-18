// A turntable / faces demo video: node scripts/turndemo.mjs <TurnAll|TurnFaces|...> <out.mp4> [scale=0.5]
import {renderMedia, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleSite} from './common.mjs';
const [comp, out, sc] = process.argv.slice(2);
const bdir = path.join(ROOT, 'out/bundle');
if (!fs.existsSync(bdir)) await bundleSite(bdir);
const opts = chromium();
const composition = await selectComposition({serveUrl: bdir, id: comp, ...opts});
await renderMedia({composition, serveUrl: bdir, codec: 'h264', crf: 22, outputLocation: out, scale: +(sc || 0.5), concurrency: 4, muted: true, ...opts});
console.log('wrote', out);
