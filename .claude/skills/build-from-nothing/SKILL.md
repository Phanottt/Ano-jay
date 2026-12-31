---
name: build-from-nothing
description: Make 30-40 second vertical "build from nothing" timelapse videos - a tilt-shift 3D diorama where wild land is cleared and a settlement (lighthouse, windmill village, castle, harbour, town) builds itself piece by piece, with synced construction sound effects and no voice-over. Real 3D rendered in code with Blender (bpy). Use when the user wants a building/base-building/settlement timelapse, a city-builder or strategy-game-ad style reel, "satisfying construction" shorts, a new world for this series, or stills from one.
---

# Build from nothing

Empty land, then a finished place, in about 11 seconds. Three worlds back to back make one 30-40 s reel.
The viewer stays because an unfinished build is an open loop, and every second closes a small one.

**Always show stills and wait for a yes before rendering the film.** Changing a world after the film is made means rendering it again.

## The format (measured from the reference ad)

| Element | Rule |
|---|---|
| Frame | 9:16, 30 fps, one locked high camera per world (about 41 degrees down, long lens). No cuts inside a world, at most a slow push-in |
| Miniature look | Blurred foliage in the front edge, blurred distance, crisp build zone, low warm sun with long shadows |
| Length | 3 worlds x 11-12 s (reference: 4 x 9.2 s, hard cuts, then an ad end card) |
| Contrast between worlds | Change season, water, palette **and** hero building. Never two alike in a row |
| People | 8-13 tiny workers who hurry to whichever site is active. They make it feel built, not spawned |
| Voice | None. Music plus build sounds |
| Text | A small `DAY n` counter only |

Build order inside a world, as a share of its length T:

1. `0-.04` wild, untouched land. Keep it short: movement must start before half a second
2. `.04-.21` clearing sweeps front to back, trees topple
3. `.20-.33` paths draw themselves, stone footings land, dock or bridge
4. `.30-.60` frames and tower courses rise, two or three sites overlapping
5. `.55-.80` walls, rafters, roof rows; scaffold comes down
6. `.75-.85` the hero's crown: lamp room, sails, great tower roof
7. `.80-1` life: smoke, boats, flags, fire, lit windows. Hold the finished picture for at least 1 s

Something must land every 0.1-0.3 s from step 2 to step 6. A gap over half a second feels broken.

## Do not copy

Keep the format, not the reference's assets: no Viking Rise name, logo, characters or shots. Never add award laurels,
star ratings, store badges or "best game" claims: they would be invented. If the video advertises a real product, use
only claims the user supplies.

## Workflow

Setup once: `pip install bpy scipy librosa soundfile pillow OpenEXR opencv-python-headless` and ffmpeg. Work in a scratch folder, not in this skill.

1. **Pick three worlds.** Existing: `lighthouse` (tropical island, dusk), `windmill` (blossom valley, day),
   `castle` (snow, dusk). For a new one copy a function in `scripts/worlds.py`, change land, palette, build list, and
   register it in `WORLDS`. End the reel on the strongest dusk payoff.
2. **Draft** at `--size 405x720 --samples 8`, at the start, middle and end. One process per world with `--threads 1`.
   Look at every image and go through the checklist below.
   ```
   python scripts/render.py castle --out draft --at 0,6,11.8 --size 405x720 --samples 8 --threads 1
   ```
3. **Stills for approval**: 1080x1920, three per world (wild, half built, finished). Add the counter with `overlay.py`.
   Send them, then stop and wait.
4. **Film, fast path (default, about 10 minutes for three worlds on 4 cores):**
   ```
   scripts/film.sh OUT assets/sounds lighthouse windmill castle      # MUSIC=track.wav adds a bed
   ```
   Run it in the background. The camera is locked, so `states.py` ray-traces only 22 key moments per world with object
   ids, and `comp.py` rebuilds 30 fps: pieces fall as cut-outs, shadows and dusk cross-fade, movers follow exported tracks.
   To change only motion, text or sound, rerun `comp.py` / `sfx.py` (about 1 minute); the key moments are reused.
   Check single moments first with `comp.py --at 5.0,8.2 --stills DIR`.
5. **Slow path, only if asked:** `render.py --frames A:B` ray-traces every frame (about 5 hours), then `assemble.py`.
6. **Sound.** `WORLD_cues.json` holds the exact landing time, kind and position of each piece. `assets/sounds` is a ready
   CC0 bank (see its SOURCES.md). Better or extra recordings: add files named by kind (`stone_6.wav`). Kinds: stone plank
   wood thud thatch tick treefall rustle rustle_short splash flag fire glass gate lamp_on scaffold_down mill_turn, plus
   `amb_WORLD` for each world. A new world needs its own ambience. Missing kinds are listed; fill or report them.
   Do not use synthesized effects. Music must be licensed or supplied by the user.
7. **New movers** need names `boat`, `sail`, `worker` or `puff` to be tracked by the fast path; anything else is static.
8. **Check the film**: duration 30-40 s, a frame every second viewed, no flicker, hits line up with landings. You cannot hear:
   say what you measured and ask the user to listen.

## Checklist for every still

- Hero is readable at phone size, and nothing stands in front of a door or the hero (trees grow back over houses easily:
  add the footprint to `keep`)
- Crops, props and people stand on land, boats on water, nobody inside a wall
- Build zone is sharp; if not, lower `blur` in `W.stage`
- Dusk still shows the ground; if not, raise the night values in `World._light`
- Snow or shingle patterns look clumped, not like a checkerboard
- Counter is clear of roofs and flags

## Kit reference (`scripts/kit.py`)

- `World.ground(height, colour, paths, path_col, water)`: numpy functions of x, y. A path is `(points, width, t0, t1)`
- `World.add(obj, t, dur, mode, snd, out)`: modes `drop`, `pop`, `grow`, `rise`; `out` removes it. `spread` staggers a list
- `World.clear_wave`, `crew`, `smoke`, `puff`, `lamp`, `stage`; `World.dusk = (start, end)`
- `house`, `round_tower`, `cone_roof`, `stone_wall`, `dock`, `fence`, `props`, `boat`: each schedules itself between `t0` and `t1`
- `broadleaf`, `conifer`, `palm`, `bush`, `rock`: make a few, then `scatter` them. Hide the originals below ground
- `M()` builds custom pieces from `box`, `beam`, `cyl`, `ball`; colour is per vertex, use `hexc('c8321f')`
- Visible build zone: x -11..11, y -13..22; the camera looks from -y. Keep tall things toward the back

Example output: `assets/stills.jpg`.
