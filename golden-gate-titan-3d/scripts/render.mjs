// Renders the Remotion composition with several browsers side by side.
//   node scripts/render.mjs stills --at=3,18,21.5 [--quality=16] [--width=1920] [--dir=out/stills]   -> one image per second mark
//   node scripts/render.mjs film [--from=20 --to=25] [--fps=60] [--quality=16] [--jobs=4] [--people=1]  -> chunks that a stopped render picks up again
import { execFileSync, fork } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { FPS, SECONDS, WIDTH } from '../src/film/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [mode = 'film', ...rest] = process.argv.slice(2), arg = Object.fromEntries(rest.map((a) => a.replace(/^--/, '').split('=')));
const quality = +(arg.quality ?? 16), fps = +(arg.fps ?? FPS), width = +(arg.width ?? WIDTH), jobs = +(arg.jobs ?? 4), serveUrl = path.join(ROOT, 'out', mode === 'stills' ? '.bundle-stills' : '.bundle');
const local = '/opt/pw-browsers/chromium', shared = { ...(fs.existsSync(local) ? { browserExecutable: local, chromeMode: 'chrome-for-testing' } : {}), chromiumOptions: { gl: 'angle' }, timeoutInMilliseconds: 280000 };
if (process.send) { // worker: one browser, takes jobs until there are none
  const puppeteerInstance = await openBrowser('chrome', { ...shared, forceDeviceScaleFactor: 1 }), inputProps = { quality, fps, width, people: arg.people === '1' }, composition = await selectComposition({ serveUrl, id: 'Titan', inputProps, puppeteerInstance, ...shared });
  process.on('message', async (job) => {
    if (!job) { await puppeteerInstance.close({ silent: true }); process.exit(0); }
    const t = Date.now(), onBrowserLog = (l) => { if (l.type === 'error' && !/404/.test(l.text)) console.log('browser:', l.text.slice(0, 1500)); };
    try {
      if (job.still) await renderStill({ composition, serveUrl, inputProps, puppeteerInstance, frame: job.frame, output: job.file, imageFormat: 'png', overwrite: true, onBrowserLog, ...shared });
      else { const tmp = job.file.replace(/\.mp4$/, '.part.mp4'); await renderMedia({ composition, serveUrl, inputProps, puppeteerInstance, codec: 'h264', crf: 9, x264Preset: 'veryfast', pixelFormat: 'yuv420p', colorSpace: 'bt709', imageFormat: 'jpeg', jpegQuality: 98, concurrency: 1, muted: true, frameRange: job.range, outputLocation: tmp, overwrite: true, logLevel: 'error', onBrowserLog, ...shared }); fs.renameSync(tmp, job.file); }
      process.send({ done: job, ms: Date.now() - t });
    } catch (e) { process.send({ failed: job, error: String(e?.stack ?? e).slice(0, 900) }); }
  });
  process.send({ ready: true });
} else {
  let list = [];
  if (mode === 'stills') { const dir = path.resolve(ROOT, arg.dir ?? 'out/stills'); fs.mkdirSync(dir, { recursive: true }); list = arg.at.split(',').map((s) => ({ still: true, frame: Math.round(+s * fps), frames: 1, file: path.join(dir, `t${s}.png`) })); } else {
    const dir = path.join(ROOT, arg.dir ?? `out/chunks-${fps}`), SIZE = +(arg.chunk ?? 24), a0 = Math.round(+(arg.from ?? 0) * fps), b0 = Math.round(+(arg.to ?? SECONDS) * fps); fs.mkdirSync(dir, { recursive: true });
    for (let a = a0; a < b0; a += SIZE) { const b = Math.min(b0, a + SIZE) - 1, file = path.join(dir, `${String(a).padStart(4, '0')}-${String(b).padStart(4, '0')}.mp4`); if (!fs.existsSync(file)) list.push({ range: [a, b], frames: b - a + 1, file }); }
  }
  const total = list.reduce((s, j) => s + j.frames, 0), t0 = Date.now(); if (!total && mode !== 'film') { console.log('nothing to render'); process.exit(0); }
  if (total) fs.rmSync(serveUrl, { recursive: true, force: true }); if (total) await bundle({ entryPoint: path.join(ROOT, 'src/remotion/index.jsx'), outDir: serveUrl, publicDir: path.join(ROOT, 'public'), symlinkPublicDir: true }); let done = 0, failed = 0, live = 0;
  if (total) await new Promise((resolve) => { for (let i = 0; i < Math.min(jobs, list.length); i++) {
    live++; const w = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { env: { ...process.env, CHROMIUM_WEBGL_RENDERER: process.env.CHROMIUM_WEBGL_RENDERER ?? 'lavapipe', CHROMIUM_LAVAPIPE_THREADS: process.env.CHROMIUM_LAVAPIPE_THREADS ?? '0' } });
    w.on('message', (m) => { if (m.done) { done += m.done.frames; const s = (Date.now() - t0) / 1000; console.log(`${m.done.range?.join('-') ?? 'frame ' + m.done.frame} ${(m.ms / m.done.frames / 1000).toFixed(1)} s/frame, ${done}/${total}, ${((s / done) * (total - done) / 60).toFixed(1)} min left`); } if (m.failed) { failed++; console.log('FAILED', JSON.stringify(m.failed), m.error); const j = m.failed; if (!j.retried && !j.still) list.push({ ...j, retried: true }); } w.send(list.shift() ?? null); });
    w.on('exit', () => { if (!--live) resolve(); });
  } });
  if (mode === 'film' && !failed) { // join this run's range: every chunk file of it, in frame order, without re-encoding
    const dir = path.join(ROOT, arg.dir ?? `out/chunks-${fps}`), list2 = path.join(dir, 'list.txt'), a0 = Math.round(+(arg.from ?? 0) * fps), b0 = Math.round(+(arg.to ?? SECONDS) * fps);
    fs.writeFileSync(list2, fs.readdirSync(dir).filter((f) => /^\d{4}-\d{4}\.mp4$/.test(f) && +f.slice(0, 4) >= a0 && +f.slice(0, 4) < b0).sort().map((f) => `file '${f}'`).join('\n'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list2, '-c', 'copy', '-an', `${dir}.mp4`]); console.log('joined', `${dir}.mp4`);
  }
  console.log(`finished in ${((Date.now() - t0) / 60000).toFixed(1)} min, ${failed} failures`); process.exit(done >= total ? 0 : 1);
}
