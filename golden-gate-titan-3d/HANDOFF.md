# HANDOFF: titan_reference.mp4 remade as a realistic 28 s 3D film with sound (ammo.js, three.js, Remotion, FFmpeg)
Work in the repo folder `golden-gate-titan-3d/`, branch `claude/admiring-bohr-b1e1l6`. Not in the repo, so I attach them again: `titan_reference.mp4` (controls shots, camera, layout, timing; not its blocky models or flat look), `QUALITY.md` (still checklist in section 9) and `vase-drop-source.zip` (unzip to `vase-drop/`, never edit; needed for the Stage 4 sound).

## Status
- Stage 1 is **approved**. Stage 2: the leg now clears the cables; the new 21.5 s still and quality 4 preview of 20-25 s are in `stills/stage2/`, seen by me. My fixes are under DO THIS NEXT.
- Approved, do not change or redo: the look, framing, models, lighting, fog, materials, hands, cabin and dust of the stills at 3, 18, 21.5 and 23.5 s, except the fixes under "Known problems".
- My corrections: the communication rules below; at 21.5 s a darker, clearer thigh and a higher knee; at 18 s one dominant leg; orange-red near cables, only the far tower grey; less haze and more contrast near the camera; rougher, wetter titan skin; foot and ankle readable through the dust at 23.5 s.

## Communication rules (mine)
- Work silently: no plans, progress updates or explanations between steps. Message me only when a stage is done or you're blocked.
- At the end of each stage send only the result, the render time if there is one, and any problems, in 5 lines or fewer. Never hide a failure or a skipped item to keep it short.
- Work in 4 stages. Stop after each one and wait for my OK.
## Token rules (mine)
- No subagents. At most 12 small reference frames, on one sheet. At most 4 images per round and 3 rounds per stage before asking me.
- Test at quality 4 and small size. Keep logs quiet. Don't redo anything I've approved. Read only the source files you need.

## Shot list (one continuous first-person take)
- 0-7.3 s: inside the car, both hands on the wheel, glowing gauges, center screen, mirror, wipers moving. Fade in from dark. Stop-and-go traffic, the view drifting left and right. Blue car ahead with brake lights on, red car on the left, yellow car facing us across the double yellow line, dark vehicle close on the right. Bridge tower fading into fog, dead center.
- 7.3-9.4 s: hands leave the wheel, look right, duck out under the door frame. The dark frame briefly fills the view.
- 9.4-13 s: standing on the road by the double yellow line, looking down the bridge. Look left, then back to center.
- 13-15.5 s: heavy footsteps shake the camera. From about 13.5 s, a very faint leg shape appears in the fog, right of the tower.
- 15.5-20 s: look up. The leg gets clearer and closer behind the right cable: thigh, knee, calf. The second leg separates from it.
- 20-22 s: one knee bends and the foot rises high over the deck.
- 22.0-22.4 s: the foot comes down fast onto the road ahead. First contact at exactly 22.4 s, with a short pale dust flash.
- 22.4-24.5 s: the foot punches through. Dust, chunks of road and steel fly, the main cables snap and hang.
- 24.5-26 s: the deck ahead drops away, far cars slide in, then the yellow car tips nose-down into the gap.
- 26-27.6 s: our section goes. The camera rolls and falls, seeing the broken deck edge and the titan's bent leg above. Fade to black, hold to 28 s.

## STAGE 2 (next): test shot
- Render 20-25 s, silent. Tell me the time per frame and the full estimate. Stop.
- PHYSICS: 1 unit = 1 m, gravity 9.81. The vase used 1 unit = 10 cm, so re-tune every size, margin, density and bond strength. Animate the legs by hand. The foot is a moving collider. ammo.js can't work out cracks, so cut the deck in advance and hold it with breakable bonds, like the vase's porcelain drop. Bake deck, cars, cables and debris offline. Dust and small bits can be particles. Save the most steps around 22.4 s.
- LOOK: keep the vase's sub-frame renderer; motion blur, depth of field, antialiasing, soft shadows and ambient occlusion all come from it, never post-process versions. No softboxes, long lens, 100 BPM grid, labels or wireframe split-screen. Bright overcast sky dome, weak soft light, brake lights glowing in fog. Fog in the shaders by distance and height, with drifting noise. Match the reference's wide view and main colors: cold grey fog, orange-red bridge, red, blue and yellow cars.
- LOOK, detail: wet asphalt, painted steel with rivets and rust, car paint, glass, rubber, broken concrete with rebar, detailed car interior, natural hands. Titan: anatomical legs and feet with muscle, toes, folds, veins, rough wet skin; no ball joints or smooth tubes; original design, not a known character; slow and heavy, except for the stomp. Prefer CC0 models and textures. No car logos. If downloads are blocked, list exactly what I should attach; don't work around it.
## Later stages
- STAGE 3, silent film: 1280x720, 24 fps, no text. Time motion in seconds and make fps one setting. Render in chunks that can resume, one render at a time. Export cues.json. Give me the 24 and 60 fps commands. Stop.
- STAGE 4, sound: adapt the vase sound pipeline. Real recordings, except sub-bass and rumble, which can be synthesized. No music. In the car: muffled engines, wipers, distant horns. Outside: wind, clearer traffic. Footsteps: deep booms, louder each time, with rattles and car alarms. 22.0-22.4 s: near silence. Then the impact, cracking concrete, tearing metal, snapping cables, sliding cars, rushing wind, and a cut at black. Use the vase master settings. Measure sync in the encoded file. List missing sounds instead of faking them. Give me the MP4, a WAV, and a source zip with a README.

## Key files (in golden-gate-titan-3d/) and settings
- `src/film/timeline.js`: fps, length, `CONTACT` 22.4, camera keys `[s, [x, y, z, yaw, pitch, roll]]`, fov 58, shutter 0.5. `src/film/film.js`: draws one frame, fades.
- `src/engine/stage.js`: renderer and `DEFAULT_LOOK` (exposure 0.42, fog 0.0072 at the road with height scale 55 m, contrast 0.30, halo 0.006), two sky shadow maps, half-size mirror pass for the wet road, dust pass. `src/engine/glsl.js`: every material.
- `src/scene/index.js`: builds the set and plays the bake. `traffic.js`: every car. `bridge.js`: towers, ropes, rails, road, cut deck, truss, rubble. `titan.js`: `SCALE` 130, hip, ankle and foot keys, leg solver, `veil` (fog on each leg), `roughen` (muscle). `src/shared/deck.js`: deck cuts, release times, cable breaks.
- World: the standing eye is at x 0, z 0, looking to -z. Lanes at x = +/-1.8, 5.4, 9; cables at +/-13.7; tower z -172; the ankle lands at x 4.2, z -54, foot turned 10 degrees left. Our car's eye is at (-1.6, 1.25, 4.4).
- `assets/*.py`: build the packed models and textures already in `public/`. Only needed to rebuild them: Python 3.13 with `bpy==5.1.2 numpy pillow`, and the raw downloads (sources in `CREDITS.md`), which are not in the zip.
- `scripts/master.mjs` is still an unadapted vase copy. `sim/bridge-break.mjs` bakes 22.35-28 s (about 20 s); `sim/check.mjs` looks for pops, floating pieces and foot sliding. Bake again after any change to the titan keys, traffic or `deck.js`.
## Commands (Node 22, FFmpeg; run in golden-gate-titan-3d/)
- `npm install`, then stills: `node scripts/render.mjs stills --at=22.4,23.5 --quality=4 --width=640 --dir=out/draft`
- Bake: `node sim/bridge-break.mjs`, then `node sim/check.mjs`
- Test shot: `node scripts/render.mjs film --from=20 --to=25 --quality=16` writes resumable 24-frame chunks to `out/chunks-24/`. It keeps chunks that exist, so use a new `--dir` or delete them after a change. Joining chunks is not written yet. `npm run sound` and `npm run master` don't work yet.
## DO THIS NEXT (my words)
Keep the cars, road, fog, bridge, foot timing and 22.4 s contact. Fix only these:
1. Impact: debris, a dust burst and a short pale flash start on the contact frame, not 0.3 s later. Add a fast ground-level dust ring and a ripple through the deck toward the camera.
2. Reaction: when the ripple arrives, near cars bounce on their suspension, slide slightly and rock to rest. The camera gets a hard jolt, drops, then recovers unsteadily. Add swinging cables and lamp posts.
3. Punch-through: the foot breaks the deck and sinks below road level by 23.2 s. Cracks spread toward us, and the deck visibly sags and tilts by 24.5 s, with the far cars starting to slide.
4. Debris: check gravity, scale and playback speed. Pieces must arc and fall, not hover. Large chunks tumble slowly.
5. Skin: dark grey-brown, not black. Replace the white streak lines with broad, soft wet highlights. Show separate toes, nails and creases. The standing leg needs the same skin, faded only by fog.
6. Raised leg, 20.5-22 s: keep the thigh faintly visible so it clearly connects the knee to the body.
Then render the 21.5 s and 23.5 s stills at quality 16, and a new 640x360, quality 4 preview of 20-26 s. Send those and stop. No full-quality video yet.
- Where to look: debris start times `bits` and `launch()`, ripple `wave()`, slab kick `free()` and speed caps in `sim/bridge-break.mjs`; release times `releaseAt()` and `SNAP` in `src/shared/deck.js`; foot depth `STOMP.ankle`, leg fog `VEIL` and `roughen()` in `src/scene/titan.js`; jolt `STEPS` and `body()` in `src/film/timeline.js`; `FRAG_TITAN` and `FRAG_DUST` in `src/engine/glsl.js`; thigh cloud `uCloud` in `src/scene/index.js`. Lamp posts ride rigidly on deck pieces (`VERT_DECK`).
- After a bake run `sim/check.mjs` and `sim/check-leg.mjs`: the leg must stay clear of every cable and hanger.
## Known problems
- Fixed: the leg no longer passes through the cables. `node sim/check-leg.mjs from=13 to=28` measures both legs against every cable and hanger on every frame. Run it after any change to the titan keys or the bake.
- The bake covers the 24.5-28 s collapse, but nothing after 25 s has been looked at. The camera fall doesn't exist yet.
- Only 18-25 s has finished camera and leg motion; the rest (hands leaving the wheel, getting out, glances) is rough or missing.
- Cars are rigid: they don't crumple. Cars under the sole ignore the foot. Cables snap and deck strips let go at set times; everything after that is simulated.
- Speed at 1280x720, quality 16, 4 jobs on 4 cores: about 16 s per finished frame (62-66 s per job), measured on 12 frames at 23 s. In-car frames are not measured. The cars are CC-BY and need the credit in `CREDITS.md`.
