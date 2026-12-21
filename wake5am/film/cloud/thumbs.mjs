import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'path'; import fs from 'fs';
import {ROOT, chromium, bundleStory} from './common.mjs';
fs.mkdirSync('out/thumbs', {recursive: true});
const serveUrl = await bundleStory(path.join(ROOT, 'out/bundle_thumbs')); const opts = chromium();
for (const id of ['Thumb916', 'Thumb169']) {
  const composition = await selectComposition({serveUrl, id, ...opts});
  await renderStill({composition, serveUrl, output: `out/thumbs/${id}.png`, frame: 0, ...opts}); console.log(id);
}
