// FFmpeg puts the film together: out/chunks-60 (or --dir) + out/mix.wav -> one MP4.
//   node scripts/master.mjs [--dir=out/chunks-60] [--out=out/titan-bridge-1080p60.mp4] [--crf=17]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS, SECONDS } from '../src/film/timeline.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (p) => path.resolve(ROOT, p), arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))), TOTAL = FPS * SECONDS;
const AAC = ['-c:a', 'aac', '-b:a', '320k', '-aac_pns', 0, '-aac_tns', 0, '-aac_is', 0];   // with these tools on, one hit came back 1.6 dB louder than it went in
const loudness = (file) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', 'a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('Summary:')[1].match(/(I|LRA|Peak):\s+-?[\d.]+/g).join(', ');
const dir = at(arg.dir ?? 'out/chunks-60'), film = at(arg.out ?? 'out/titan-bridge-1080p60.mp4'), files = fs.readdirSync(dir).filter((f) => /^\d+-\d+\.mp4$/.test(f)).sort(); let next = 0;
for (const f of files) { const [a, b] = f.match(/\d+/g).map(Number); if (a !== next) throw new Error(`frames ${next} to ${a - 1} are missing`); next = b + 1; } if (next !== TOTAL) throw new Error(`film stops at ${next} of ${TOTAL}`);
const table = path.join(dir, 'list.txt'); fs.writeFileSync(table, files.map((f) => `file '${f}'`).join('\n'));
execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-f', 'concat', '-safe', 0, '-i', table, '-i', at('out/mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', arg.crf ?? 17, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', ...AAC, '-movflags', '+faststart', '-metadata', 'title=POV: Titan destroys bridge on your way home', '-metadata', 'comment=Voice: "how_long.wav" by shawshank73, freesound.org/s/96825, CC BY 3.0. Cars by Daniel Zhabotinsky, CC BY 4.0. More in CREDITS.md', '-t', SECONDS, film].map(String), { stdio: 'inherit' });
console.log(film, (fs.statSync(film).size / 1e6).toFixed(1), 'MB', loudness(film));
