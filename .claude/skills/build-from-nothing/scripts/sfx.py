#!/usr/bin/env python3
"""sfx.py --cues lighthouse_cues.json castle_cues.json ... --sounds DIR --out sfx.wav [--bed music.wav]
DIR holds recorded samples named by cue kind: stone_1.wav, stone_2.wav, plank_a.wav, amb_lighthouse.wav ...
Impacts land on the exact frame (leading silence trimmed), rotate through variants, get +-6% pitch and pan by x.
Missing kinds stay silent and are listed. Worlds play back to back in the order given."""
import argparse, glob, json, os, random
import librosa, numpy as np, soundfile as sf
SR = 48000
GAIN = dict(stone=-9, plank=-12, wood=-11, thud=-6, thatch=-15, tick=-18, treefall=-10, rustle=-14, rustle_short=-16, splash=-12, flag=-16, fire=-14, glass=-10, gate=-6, lamp_on=-6, scaffold_down=-9, mill_turn=-15)
MINGAP = dict(stone=.075, plank=.07, wood=.08, tick=.09, treefall=.12, thatch=.1)      # denser hits turn to mush
def load(p, trim=True):
    y, _ = librosa.load(p, sr=SR, mono=True); y = librosa.effects.trim(y, top_db=38, hop_length=64)[0] if trim else y; return y/(np.abs(y).max()+1e-9)
def main():
    a = argparse.ArgumentParser(); a.add_argument('--cues', nargs='+', required=True); a.add_argument('--sounds', required=True); a.add_argument('--out', required=True); a.add_argument('--bed'); a.add_argument('--bed-db', type=float, default=-15); a.add_argument('--amb-db', type=float, default=-27, help='ambience RMS'); a.add_argument('--tail', type=float, default=1); a = a.parse_args()
    W = [json.load(open(c)) for c in a.cues]; N = int((sum(w['T'] for w in W)+a.tail)*SR); mix = np.zeros((N, 2)); rng = random.Random(7); cache, missing, last, off, used = {}, {}, {}, 0, 0
    def put(y, t, db, x=0):
        i = int(round(t*SR)); y = y[:max(0, N-i)]; g = 10**(db/20); th = (max(-1, min(1, x))*.6+1)*np.pi/4; mix[i:i+len(y), 0] += y*g*np.cos(th)*1.414; mix[i:i+len(y), 1] += y*g*np.sin(th)*1.414
    def bank(k):
        if k not in cache: cache[k] = [load(p) for p in sorted(glob.glob(os.path.join(a.sounds, k+'_*.*'))+glob.glob(os.path.join(a.sounds, k+'.*')))]
        return cache[k]
    for w in W:
        amb = bank('amb_'+w['world'])
        if amb: n = int((w['T']+.25)*SR); y = np.tile(amb[0], n//len(amb[0])+1)[:n].copy(); f = int(.25*SR); y[:f] *= np.linspace(0 if off else .6, 1, f); y[-f:] *= np.linspace(1, 0, f); put(y/(np.sqrt((y**2).mean())+1e-9)*10**(a.amb_db/20), off, 0)
        else: missing['amb_'+w['world']] = 1
        for c in w['cues']:
            k, t = c['kind'], off+c['t']; b = bank(k)
            if not b: missing[k] = missing.get(k, 0)+1; continue
            if t-last.get(k, -9) < MINGAP.get(k, 0): continue
            last[k] = t; y = b[rng.randrange(len(b))]; r = rng.uniform(.94, 1.06); y = np.interp(np.arange(0, len(y)-1, r), np.arange(len(y)), y)
            if c.get('dur'): n = min(len(y), int(c['dur']*SR)); y = y[:n].copy(); f = min(n//3, SR//4); y[-f:] *= np.linspace(1, 0, f)
            put(y, t, GAIN.get(k, -12)+rng.uniform(-2, 1), c.get('x') or 0); used += 1
        off += w['T']
    if a.bed: b = load(a.bed, False)[:N]; f = min(len(b), SR*2); b[-f:] *= np.linspace(1, 0, f); put(b, 0, a.bed_db)
    mix = np.tanh(mix*1.1); mix *= .84/(np.abs(mix).max()+1e-9); sf.write(a.out, mix, SR, subtype='PCM_24'); print(f'{used} hits placed, {N/SR:.1f}s ->', a.out); print('MISSING (left silent):', missing or 'none')
if __name__ == '__main__': main()
