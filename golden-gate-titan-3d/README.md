# POV: Titan destroys bridge on your way home

A 32 second looping first-person film, 1920x1080, 60 fps, with sound. Everything is drawn in code with three.js, simulated with ammo.js, rendered frame by frame with Remotion and joined with FFmpeg.

## You need
- Node 22 or newer, FFmpeg, Python 3 with `numpy` and `scipy`, and the Inter font installed (captions and clock).
- Internet once: `npm install`, and `audio/mix.py` downloads its recordings from freesound.org.
- The render ran on Linux with software WebGL and 4 cores. On other machines Remotion downloads its own browser the first time.

## Make the film
Run these in this folder:
1. `npm install`
2. `python3 audio/mix.py` makes `out/mix.wav` from `cues.json`
3. `node scripts/render.mjs film --quality=8` draws all 1920 frames. This took about 5.5 hours on 4 cores without a graphics card. If it stops, run it again: it skips the pieces that are finished.
4. `node scripts/master.mjs` joins picture and sound into `out/titan-bridge-1080p60.mp4`

Quick test: `node scripts/render.mjs film --fps=24 --width=640 --quality=4 --dir=out/preview`. Single pictures: `node scripts/render.mjs stills --at=25.4,27.5 --quality=8`. `--people=0` leaves the runners out. After a change in the code, delete `out/chunks-60` or use a new `--dir`.

## Where things are
- `src/film/`: clock, camera, the part in the car. `src/scene/`: bridge, traffic, titan, runners, jets. `src/engine/`: renderer and materials.
- `sim/`: the bridge collapse. The result is already in `public/`; `node sim/bridge-break.mjs` makes it again.
- `audio/mix.py`: the whole sound. `scripts/cues.mjs` writes `cues.json`.
- `assets/`: Python scripts that built the packed models. Not needed for a render.
- `HANDOFF.md`: working notes. The times in the code are 3 s behind film time.

## Credits you must show when you publish
- Voice: "how_long.wav" by shawshank73, freesound.org/s/96825, CC BY 3.0 (creativecommons.org/licenses/by/3.0), shortened and given a small room.
- Cars: low-poly cars by Daniel Zhabotinsky (Sketchfab), CC BY 4.0 (creativecommons.org/licenses/by/4.0), repainted, badges removed.

The full list of sources is in `CREDITS.md`.
