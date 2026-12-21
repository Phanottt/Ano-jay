// node cloud/stills.mjs <outDir> <seconds comma list> [scale=0.5]
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleStory} from './common.mjs';
const [out, secs, scale = '0.5'] = process.argv.slice(2);
fs.mkdirSync(out, {recursive: true});
const serveUrl = await bundleStory(path.join(ROOT, 'out/bundle_stills'));
const opts = chromium(), composition = await selectComposition({serveUrl, id: 'Film', ...opts});
for (const s of secs.split(',').map(Number)) {
  const f = Math.round(s * 60), t = Date.now();
  await renderStill({composition, serveUrl, output: path.join(out, `t${s.toFixed(2)}.png`), frame: f, scale: +scale, ...opts});
  console.log('t', s, ((Date.now() - t) / 1000).toFixed(1) + 's');
}
