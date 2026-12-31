#!/usr/bin/env python3
"""assemble.py --frames DIR --worlds lighthouse windmill castle --audio sfx.wav --out film.mp4 [--fps 30] [--days 120]
Hard cuts between worlds, day counter burned in, audio to -14 LUFS / -1 dBTP."""
import argparse, glob, json, os, subprocess, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from overlay import day, layer
a = argparse.ArgumentParser(); a.add_argument('--frames', required=True); a.add_argument('--worlds', nargs='+', required=True); a.add_argument('--audio'); a.add_argument('--out', required=True); a.add_argument('--fps', type=int, default=30); a.add_argument('--days', type=int, default=120); a = a.parse_args(); jobs = []
for w in a.worlds:
    T = json.load(open(f'{a.frames}/{w}_cues.json'))['T']; need = [f'{a.frames}/{w}_{i:04d}.png' for i in range(round(T*a.fps))]; miss = [p for p in need if not os.path.exists(p)]
    if miss: sys.exit(f'{w}: {len(miss)} frames missing, first {miss[0]}')
    jobs += [(p, day(i/a.fps, T, a.days)) for i, p in enumerate(need)]
size = Image.open(jobs[0][0]).size; cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size, '-r', str(a.fps), '-i', '-']
if a.audio: cmd += ['-i', a.audio, '-af', 'loudnorm=I=-14:TP=-1:LRA=8', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest']
p = subprocess.Popen(cmd+['-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a.out], stdin=subprocess.PIPE); cache = {}
for f, d in jobs:
    im = Image.open(f).convert('RGBA'); cache.setdefault(d, layer(size, d)); im.alpha_composite(cache[d]); p.stdin.write(im.convert('RGB').tobytes())
p.stdin.close(); sys.exit(p.wait())
