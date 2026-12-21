# Boot Crumb models kit (from "How to Wake Up at 5 AM")
A working Remotion + three.js project. Same animation and quality for any new location: replace the set and props, keep the figures, camera, overlay, SFX and scripts.

## Run
```
cd film && npm install
node cloud/stills.mjs out/s1 0,2.5,10 0.4     # stills at those seconds (about 1 s each)
python3 cloud/sheet.py out/s1 4                # contact sheet
node cloud/render.mjs bundle && for k in 0 1 2 3; do node cloud/render.mjs $k 4 & done; wait
python3 -I audio/sfx.py && bash cloud/finish.sh   # mix + encode (needs 3300 frames: set the count in finish.sh for other lengths)
node cloud/thumbs.mjs                            # 9:16 + 16:9 thumbnails
```
Chromium is found in `/opt/pw-browsers`. Software GL renders 1080x1920 at about 0.33 s/frame with 4 workers.

## Files (all in `film/src`)
| File | What it is | Reuse |
|---|---|---|
| `lib.tsx` | palette `P`, `Part` (toon two-tone + ink hull), `Bone`, 2-bone IK `ik2` (stretches), `xf` (world/local), `Arcs` (sound arcs), `Blob` shadow, `kf`/`ramp`/`pulse` helpers, `G.dawn` + `T()` tint | as is |
| `figures.tsx` | `Figure` (rigged person: pose by hand/foot targets, faces, outfit, hair, jacket), `Rooster`, `Clock` | as is; add new creatures the same way (Cat, Plant) |
| `room.tsx` | the bedroom and its props: bed, phone, earmuffs, tuba, drum, cymbal, winch, sun machine, conveyor, shower, sign, bubbles | swap for the new location's props |
| `Scene.tsx` | the whole film: layout constants, camera table `KEYS`, `sleeper()` animation, scene assembly, loop reset | copy as the template for a new story |
| `Overlay.tsx` | titles (set-up + slam), word-synced captions, checklist | change the `TITLES` / `CHECK` tables |
| `Root.tsx` | compositions `Film`, `Thumb916`, `Thumb169`; whip blur from camera speed | change the thumbnail text and camera |
| `timeline.json`, `words.json` | real word times for the 5 AM voice | regenerate for each voice |

## New story checklist
1. Voice -> `faster-whisper` words -> align to the script -> `timeline.json`.
2. New `room.tsx` (set + machines), new characters in `figures.tsx`.
3. Write each beat's animation as a function of `t` in `Scene.tsx`; key the camera in `KEYS`.
4. Contact-sheet stills, fix, render, mix, encode, check the loop seam.
Read `LESSONS_wake5am.md` and `CAMERA_MOVES_wake5am.md`.

## Not included
The Boot Crumb studio skill, `new_film.sh` and the camera guide were never available; this kit replaces them. It was built on the animated-shorts-kit v8.17 dependencies (Remotion, three.js, react-three-fiber), listed in `film/package.json`.
