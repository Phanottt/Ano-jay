// node cloud/render.mjs bundle | node cloud/render.mjs <k> <K>   -> out/frames/fNNNN.jpg (resumable)
import {renderFrames, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleStory} from './common.mjs';
const out = path.join(ROOT, 'out/frames'), bundleDir = path.join(ROOT, 'out/bundle'); fs.mkdirSync(out, {recursive: true});
if (process.argv[2] === 'bundle') { await bundleStory(bundleDir); console.log('bundled'); process.exit(0); }
const [k, K] = [+process.argv[2], +process.argv[3]], opts = chromium();
const composition = await selectComposition({serveUrl: bundleDir, id: 'Film', ...opts});
const N = composition.durationInFrames, C = +(process.env.CHUNK || 60), done = (n) => fs.existsSync(path.join(out, `f${String(n).padStart(4, '0')}.jpg`));
for (let a = k * C; a < N; a += K * C) {
  const b = Math.min(N - 1, a + C - 1); let s = a; while (s <= b && done(s)) s++; if (s > b) continue;
  const t = Date.now(), tmp = path.join(out, `../tmp${k}`); fs.rmSync(tmp, {recursive: true, force: true});
  await renderFrames({composition, serveUrl: bundleDir, outputDir: tmp, imageFormat: 'jpeg', jpegQuality: 95, frameRange: [s, b], concurrency: 1, onStart: () => {}, onFrameUpdate: () => {}, ...opts});
  for (const f of fs.readdirSync(tmp)) { const n = +f.match(/(\d+)\./)[1]; fs.renameSync(path.join(tmp, f), path.join(out, `f${String(n).padStart(4, '0')}.jpg`)); }
  console.log(new Date().toISOString().slice(11, 19), 'w' + k, s, b, ((Date.now() - t) / 1000 / (b - s + 1)).toFixed(2), 's/frame');
}
console.log('DONE w' + k);
