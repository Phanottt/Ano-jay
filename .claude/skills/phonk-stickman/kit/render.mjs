// node render.mjs <episode> still 0,1.5,3      -> episodes/<ep>/stills/*.jpg and sheet.jpg
// node render.mjs <episode> video [workers]    -> episodes/<ep>/<ep>.mp4, with the song
// Needs node, ffmpeg and playwright with chromium. Reads scene.js and timed.json from the episode folder.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { spawn, execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), [, , ep, mode = 'video', arg] = process.argv, E = path.join(here, 'episodes', ep);
let pw; for (const b of [import.meta.url, '/opt/node22/lib/node_modules/', process.cwd() + '/']) { try { pw = createRequire(b)('playwright'); break } catch { } } if (!pw) { console.error('playwright not found: npm i playwright && npx playwright install chromium'); process.exit(1) }
const T = JSON.parse(fs.readFileSync(path.join(E, 'timed.json'))), N = Math.round(T.duration * T.fps);
const esc = s => s.replace(/<\/script/g, '<\\/script');
const html = `<script>window.T=${esc(JSON.stringify(T))}</script><script>${esc(fs.readFileSync(path.join(here, 'engine.js'), 'utf8'))}</script><script>${esc(fs.readFileSync(path.join(E, 'scene.js'), 'utf8'))}</script>`;
let bad = null; const brs = [];   // one browser per worker: pages of one browser can end up sharing a core
async function page() { const br = await pw.chromium.launch(); brs.push(br); const p = await br.newPage(); p.on('pageerror', e => { bad = bad || e.message }); await p.setContent(html); if (bad) { console.error('SCENE ERROR', bad); process.exit(1) }
  const miss = await p.evaluate(() => window.T.shots.filter(s => !window.SHOTS?.[s.id]).map(s => s.id)); if (miss.length) { console.error('scene.js has no shot function for:', miss.join(', ')); process.exit(1) } return p }
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a]);
if (mode === 'still') {
  const d = path.join(E, 'stills'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); const p = await page(), ts = arg.split(',').map(Number);
  for (const [i, t] of ts.entries()) fs.writeFileSync(path.join(d, String(i).padStart(3, '0') + '.jpg'), Buffer.from(await p.evaluate(f => window.frame(f), Math.min(N - 1, Math.round(t * T.fps))), 'base64'));
  const cols = Math.min(6, ts.length); ff('-i', path.join(d, '%03d.jpg'), '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(ts.length / cols)}`, '-frames:v', '1', path.join(E, 'sheet.jpg')); console.log(path.join(E, 'sheet.jpg'));
} else {
  const k = Math.max(1, +(arg || 4)), t0 = Date.now(); const part = i => path.join(E, `part${i}.mp4`);
  await Promise.all([...Array(k).keys()].map(async i => { const p = await page(), a = Math.floor(N * i / k), z = Math.floor(N * (i + 1) / k);
    const f = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', T.fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', part(i)], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise(r => f.on('close', r));
    for (let n = a; n < z; n++) { const j = await p.evaluate(n => window.frame(n), n); if (!f.stdin.write(Buffer.from(j, 'base64'))) await new Promise(r => f.stdin.once('drain', r)) } f.stdin.end(); if (await done) { console.error('encoder failed'); process.exit(1) } }));
  fs.writeFileSync(path.join(E, 'parts.txt'), [...Array(k).keys()].map(i => `file part${i}.mp4`).join('\n')); const out = path.join(E, ep + '.mp4');
  const song = T.song && [T.song, path.join(E, T.song), path.join(E, path.basename(T.song))].find(s => fs.existsSync(s)); if (!song) console.log('NOTE: song file not found, rendering silent');
  ff('-f', 'concat', '-safe', '0', '-i', path.join(E, 'parts.txt'), ...(song ? ['-ss', String(T.window_start || 0), '-i', song, '-map', '0:v', '-map', '1:a', '-af', `afade=t=out:st=${T.duration - 1}:d=1,loudnorm=I=-14:TP=-1.5:LRA=11`, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'copy', '-t', String(N / T.fps), '-movflags', '+faststart', out);
  for (let i = 0; i < k; i++) fs.rmSync(part(i)); fs.rmSync(path.join(E, 'parts.txt')); console.log(out, `${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
for (const b of brs) await b.close(); if (bad) { console.error('SCENE ERROR', bad); process.exit(1) }
