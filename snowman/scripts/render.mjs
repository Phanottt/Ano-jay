// Parallel, resumable full render (after the kit's cloud/render.mjs): one browser per worker, every K-th chunk of frames.
//   node scripts/render.mjs bundle          -> out/bundle_film (its own bundle, so checks can rebundle out/bundle meanwhile)
//   node scripts/render.mjs <k> <K> [chunk]  -> out/frames/f0000.jpg ... (JPEG q95; frames already on disk are skipped)
import {renderFrames, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleSite} from './common.mjs';
const scale = +(process.env.SCALE || 1);   // SCALE=0.5 renders a preview into its own folder
const out = path.join(ROOT, scale === 1 ? 'out/frames' : 'out/frames_preview'), bdir = path.join(ROOT, 'out/bundle_film');
fs.mkdirSync(out, {recursive: true});
if (process.argv[2] === 'bundle') { await bundleSite(bdir); console.log('bundled', bdir); process.exit(0); }
const [k, K] = [+process.argv[2], +process.argv[3]], C = +(process.argv[4] || 60);
const opts = chromium(), inputProps = {audio: ''};
const composition = await selectComposition({serveUrl: bdir, id: 'Film', inputProps, ...opts});
const N = composition.durationInFrames, name = (n) => path.join(out, `f${String(n).padStart(4, '0')}.jpg`);
for (let a = k * C; a < N; a += K * C) {
  const b = Math.min(N - 1, a + C - 1); let s = a; while (s <= b && fs.existsSync(name(s))) s++; if (s > b) continue;
  const t = Date.now(), tmp = path.join(ROOT, `out/tmp${k}`); fs.rmSync(tmp, {recursive: true, force: true}); fs.mkdirSync(tmp, {recursive: true});
  await renderFrames({composition, serveUrl: bdir, inputProps, outputDir: tmp, imageFormat: 'jpeg', jpegQuality: 95, frameRange: [s, b], concurrency: 1, scale,
    onStart: () => {}, onFrameUpdate: () => {}, ...opts});
  const files = fs.readdirSync(tmp).filter((f) => /\d+\.jpe?g$/.test(f)).map((f) => [+f.match(/(\d+)\.jpe?g$/)[1], f]).sort((x, y) => x[0] - y[0]);
  if (files.length !== b - s + 1) throw new Error(`chunk ${s}-${b}: ${files.length} files`);
  const base = files[0][0] === s ? 0 : s - files[0][0];
  for (const [n, f] of files) fs.renameSync(path.join(tmp, f), name(n + base));
  console.log(new Date().toISOString().slice(11, 19), 'w' + k, s, b, ((Date.now() - t) / 1000 / (b - s + 1)).toFixed(2), 's/frame');
}
console.log('DONE w' + k);
