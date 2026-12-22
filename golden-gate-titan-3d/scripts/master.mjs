// FFmpeg puts the film together.
//   node scripts/master.mjs audio   premaster -> public/audio/mix.wav at the loudness target, stems at the same gain
//   node scripts/master.mjs film    [--dir=out/chunks] [--out=out/vase-drop.mp4] [--crf=17]   chunks + mix.wav -> one MP4
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOTAL } from '../src/film/timeline.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (p) => path.join(ROOT, p), [what = 'film', ...rest] = process.argv.slice(2), arg = Object.fromEntries(rest.map((a) => a.replace(/^--/, '').split('='))), TARGET = -14.5, CEILING = -1.6;
const AAC = ['-c:a', 'aac', '-b:a', '320k', '-aac_pns', 0, '-aac_tns', 0, '-aac_is', 0];   // with these tools on, one hit came back 1.6 dB louder than it went in
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a.map(String)], { stdio: 'inherit' });
const loudness = (file) => { const t = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', 'a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('Summary:')[1], g = (k) => +t.match(new RegExp(`${k}:\\s+(-?[\\d.]+)`))[1]; return { lufs: g('I'), range: g('LRA'), peak: g('Peak') }; };

fs.mkdirSync(at('out'), { recursive: true }); fs.mkdirSync(at('public/audio'), { recursive: true });
if (what === 'audio') {
  const src = at('audio/stems/premaster.wav'), out = at('public/audio/mix.wav'), before = loudness(src); let gain = TARGET - before.lufs, after;
  // the limiter works on four times as many samples, so peaks between samples are caught too; two passes settle the loudness
  for (let i = 0; i < 2; i++) { ff('-i', src, '-af', `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${(10 ** (CEILING / 20)).toFixed(4)}:attack=2:release=90:asc=1:asc_level=0.4:level=0,aresample=48000:osf=s32`, '-c:a', 'pcm_s24le', out); after = loudness(out); gain += TARGET - after.lufs; if (Math.abs(TARGET - after.lufs) < 0.15) break; }
  ff('-i', out, ...AAC, '-movflags', '+faststart', out.replace('.wav', '.m4a'));      // what Remotion Studio plays
  for (const s of ['score', 'effects']) ff('-i', at(`audio/stems/${s}.wav`), '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.94:level=0`, '-c:a', 'pcm_s24le', at(`out/${s}.wav`));
  console.log('before', before, 'after', after);
} else {
  const dir = at(arg.dir ?? 'out/chunks'), film = at(arg.out ?? 'out/vase-drop.mp4'), files = fs.readdirSync(dir).filter((f) => /^\d+-\d+\.mp4$/.test(f)).sort(); let next = 0;
  for (const f of files) { const [a, b] = f.match(/\d+/g).map(Number); if (a !== next) throw new Error(`frames ${next} to ${a - 1} are missing`); next = b + 1; } if (next !== TOTAL) throw new Error(`film stops at ${next} of ${TOTAL}`);
  const wav = at('public/audio/mix.wav'), full = fs.existsSync(wav);      // without the full-size master, the coded copy goes in as it is
  const table = path.join(dir, 'list.txt'); fs.writeFileSync(table, files.map((f) => `file '${f}'`).join('\n'));
  ff('-f', 'concat', '-safe', 0, '-i', table, '-i', full ? wav : wav.replace('.wav', '.m4a'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', arg.crf ?? 17, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', ...(full ? AAC : ['-c:a', 'copy']), '-movflags', '+faststart', '-metadata', 'title=Turquoise vase, 50 cm', '-t', (TOTAL / 30).toFixed(3), film);
  console.log(film, (fs.statSync(film).size / 1e6).toFixed(1), 'MB', loudness(film));
}
