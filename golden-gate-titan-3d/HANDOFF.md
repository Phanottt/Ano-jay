# HANDOFF: titan_reference.mp4 remade as a realistic 28 s 3D film with sound (ammo.js, three.js, Remotion, FFmpeg)
Work in the repo folder `golden-gate-titan-3d/`, branch `claude/admiring-bohr-b1e1l6`. Not in the repo, so I attach them again: `titan_reference.mp4` (controls shots, camera, layout, timing; not its blocky models or flat look), `QUALITY.md` (still checklist in section 9) and `vase-drop-source.zip` (unzip to `vase-drop/`, never edit; needed for the Stage 4 sound).
Stages 1 and 2 are approved, and from Stage 3A the stomp, collapse and fall. Keep the approved look, models, fog, materials and dust. The 0-9.4 s car scene is rebuilt; its stills wait for my OK.
## Communication rules (mine)
- Work silently: no plans, progress updates or explanations between steps. Message me only when a stage is done or you're blocked.
- At the end of each stage send only the result, the render time if there is one, and any problems, in 5 lines or fewer. Never hide a failure or a skipped item to keep it short. Work in 4 stages. Stop after each one and wait for my OK.
## Token rules (mine)
- No subagents. At most 12 small reference frames, on one sheet. At most 4 images per round and 3 rounds per stage before asking me.
- Test at quality 4 and small size. Keep logs quiet. Don't redo anything I've approved. Read only the source files you need.
## Shot list (one continuous first-person take)
- 0-9.4 s: inside the car, out through the LEFT door, round the front of the car to the double yellow line: see part 1 under DO THIS NEXT.
- 9.4-13 s: standing on the road by the double yellow line, looking down the bridge. Look left, then back to center.
- 13-15.5 s: heavy footsteps shake the camera. From about 13.5 s, a very faint leg shape appears in the fog, right of the tower.
- 15.5-20 s: look up. The leg gets clearer and closer behind the right cable: thigh, knee, calf. The second leg separates from it.
- 20-22 s: one knee bends and the foot rises high over the deck.
- 22.0-22.4 s: the foot comes down fast onto the road ahead. First contact at exactly 22.4 s, with a short pale dust flash.
- 22.4-24.5 s: the foot punches through. Dust, chunks of road and steel fly, the main cables snap and hang.
- 24.5-26 s: the deck ahead drops away, far cars slide in, then the yellow car tips nose-down into the gap.
- 26-27.6 s: our section goes. The camera rolls and falls, seeing the broken deck edge and the titan's bent leg above. Fade to black, hold to 28 s.
## Physics and look rules
- PHYSICS: 1 unit = 1 m, gravity 9.81. The vase used 1 unit = 10 cm, so re-tune every size, margin, density and bond strength. Animate the legs by hand. The foot is a moving collider. ammo.js can't work out cracks, so cut the deck in advance and hold it with breakable bonds, like the vase's porcelain drop. Bake deck, cars, cables and debris offline. Dust and small bits can be particles. Save the most steps around 22.4 s.
- LOOK: keep the vase's sub-frame renderer; motion blur, depth of field, antialiasing, soft shadows and ambient occlusion all come from it, never post-process versions. No softboxes, long lens, 100 BPM grid, labels or wireframe split-screen. Bright overcast sky dome, weak soft light, brake lights glowing in fog. Fog in the shaders by distance and height, with drifting noise. Match the reference's wide view and main colors: cold grey fog, orange-red bridge, red, blue and yellow cars.
- LOOK, detail: wet asphalt, painted steel with rivets and rust, car paint, glass, rubber, broken concrete with rebar, detailed car interior, natural hands. Titan: anatomical legs and feet with muscle, toes, folds, veins, rough wet skin; no ball joints or smooth tubes; original design, not a known character; slow and heavy, except for the stomp. Prefer CC0 models and textures. No car logos. If downloads are blocked, list exactly what I should attach; don't work around it.
## Later stages
- STAGE 4, sound: adapt the vase sound pipeline. Real recordings, except sub-bass and rumble, which can be synthesized. No music. In the car: muffled engines, wipers, distant horns. Outside: wind, clearer traffic. Footsteps: deep booms, louder each time, with rattles and car alarms. 22.0-22.4 s: near silence. Then the impact, cracking concrete, tearing metal, snapping cables, sliding cars, rushing wind, and a cut at black. Use the vase master settings. Measure sync in the encoded file. List missing sounds instead of faking them. Give me the MP4, a WAV, and a source zip with a README.
## Key files (in golden-gate-titan-3d/) and settings
- `src/film/timeline.js`: fps, length, `CONTACT` 22.4, camera keys `[s, [x, y, z, yaw, pitch, roll]]`, fov 58, shutter 0.5. `src/film/film.js`: draws one frame, fades.
- `src/engine/stage.js`: renderer and `DEFAULT_LOOK` (exposure 0.42, fog 0.0072 at the road with height scale 55 m, contrast 0.30, halo 0.006), two sky shadow maps, half-size mirror pass for the wet road, dust pass. `src/engine/glsl.js`: every material.
- `src/scene/index.js`: builds the set and plays the bake. `traffic.js`: every car. `bridge.js`: towers, ropes, rails, road, cut deck, truss, rubble. `titan.js`: `SCALE` 130, hip, ankle and foot keys, leg solver, `veil` (fog on each leg), `roughen` (muscle). `src/shared/deck.js`: deck cuts, release times, cable breaks.
- World: the standing eye is at x 0, z 0, looking to -z. Lanes at x = +/-1.8, 5.4, 9; cables at +/-13.7; tower z -172; the ankle lands at x 4.2, z -54, foot turned 10 degrees left. Our car is parked at (-1.8, 0, 5.6); the driver's eye is at (-0.35, 1.14, 0.13) in car space.
- `src/film/car.js`: all of 0-9.4 s: car drive, eye keys, steps, `THUDS`, door angle, hands, charm, mirror, coffee, wipers. `assets/ourcar.py` cuts the driver's door out of the saloon model; `assets/interior.py` (dash, door card, cup, charm); `assets/hands.py` (4 blended poses + sleeve; needs the MPFB files in `CREDITS.md`).
- `assets/*.py`: build the packed models and textures already in `public/`. Only needed to rebuild them: Python 3.13 with `bpy==5.1.2 numpy pillow`, and the raw downloads (sources in `CREDITS.md`), which are not in the zip.
## Commands (Node 22, FFmpeg; run in golden-gate-titan-3d/)
- `npm install`, then stills: `node scripts/render.mjs stills --at=22.4,23.5 --quality=4 --width=640 --dir=out/draft`
- Bake: `node sim/bridge-break.mjs`, then `node sim/check.mjs`
## DO THIS NEXT (my words)
Stomp, collapse and fall approved. Don't change the camera, physics or timing after 9.4 s, except fix 3.
1. REBUILD THE CAR SCENE, 0-9.4 s: DONE except the changes below. Keep its creep and brake (0-3 s), first thud at 3 s, stronger thud with alarm and lean forward at 4.5 s.
2. TENSION, 9.4-15 s. Small thuds continue about every 1.6 s, growing into the existing big ones. Puddles ripple, cables tremble, alarm lights flash.
3. TITAN'S UPPER LEG. Remove the ragged smoky cut-off in every shot. Use a smooth, gradual fade into the fog with height. The thigh stays faintly visible and connected to the knee. Hips stay hidden.
4. ROUGH SOUND. Update cues.json, then adapt the vase sound pipeline. Real recordings except sub-bass and rumble. No music. In the car: muffled engine, rain, wipers, quiet radio that breaks into static at the second thud. Door opens: outside sound becomes loud and wide. Footsteps get deeper and louder, with rattles, alarms and creaking steel. 22.0-22.4 s: near silence. Then a massive impact, concrete, tearing metal, snapping cables, sliding cars, rushing wind. Cut dead at black. List missing sounds instead of faking them.
CHANGES (my words, newest; they win over the text above). Stills approved. Continue with parts 2 to 4.
- Walk: you may now change the camera up to 11 s, but nothing after that and no physics. Start opening the door at 5 s. Walk at a natural 1.5 m/s or less with soft footstep bob, then ease into the existing view by 11 s.
- 8.5 s: keep more of our car in frame, with its open door or headlights, and the traffic and bridge ahead. Don't look straight at the SUV. 6.5 s: the hand should clearly pull the handle, then push the door. Fix the jagged bonnet edge behind the door window.
- Keep the new car shadows for the whole film if they don't cause flicker, instead of fading them out. Make sure no downloaded packages are committed to the repo.
- Before adding sound, check 0-11 s in motion for jumps, sliding and passing through solid parts. Then send the one full preview (640x360, quality 4) with rough sound, and stop. No final render yet. Work silently, 5 lines or fewer plus problems, commit and push.
## Where that work stands
- Part 1 is built. Quality 16 stills at 2, 6.5 and 8.5 s are in `stills/stage3b/`. Approved, with the changes above; not yet seen in motion.
- `camera(t)` from 9.4 s on is the old code, checked equal at frames 226-671. The join `OUT` (car.js) now moves from 9.4 to 11 s: end `eyePath` on `approved(11)` and its speed, and leave `approved()` and `CAM` alone, so frames 264-671 stay equal. `phase()`, near, focus, aperture, fov and the near shadow map also key on 9.4. The small thuds at 10.0 and 11.6 s are in `THUDS` (car.js) and must not shake the camera.
- `node sim/check-exit.mjs`: eye to body, door and cabin. Closest now 0.12 m seated, 0.13 m to the open door. The walk is about 8 m if it ends at x 0, z 0, which is too far for 1.5 m/s; `PARK` z 5.6 was only that far back for the old 9.4 s join, so parking about 1.5-2 m further forward should shorten it (check the gap to the blue car and that our car is out of view after 11 s).
- Done early for part 2: alarm flashes (`ALARM` in traffic.js, `fl` in index.js). Still to do: puddle ripples, trembling cables. Parts 3 and 4 are not started. `vase-drop-source.zip` is missing: I attach it in the chat; if it isn't there, do all the rest first and then ask. No .whl or other package was ever committed (`*.whl` is now ignored). `audio/` does not exist yet and `scripts/master.mjs` is an unadapted vase copy. It needs `vase-drop-source.zip`, which I attach.
- Upper leg: `gone` in `FRAG_TITAN` (noise makes the ragged edge) and the hard discard above 0.70 in `FRAG_PRE_TITAN`. This changes every frame with a leg in it, about 13-28 s.
- `out/` is not in the repo. The old frames are in `stills/stage3a/preview-28s-q4.mp4`. Preview: `node scripts/render.mjs film --width=640 --quality=4 --dir=out/preview` (26 min for all 28 s; `--from`, `--to` for a part; it joins the chunks). Cues: `node scripts/cues.mjs`.
- Final render, only after my OK (about 3.5 h): `node scripts/render.mjs film --quality=16`; 60 fps: add `--fps=60` (about 9 h).
## Known problems
- Cars got a soft dark patch under them (`FRAG_UNDER`), fading out from 9.4 to 12.6 s so the approved shots keep their look.
- The front lower corner of the open door's window shows a slightly jagged edge of the bonnet.
- Car bodies don't crumple; cars under the sole ignore the foot; cables snap and deck strips let go at set times.
- The cars are CC-BY and need the credit in `CREDITS.md`.
