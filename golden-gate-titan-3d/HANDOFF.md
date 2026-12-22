# HANDOFF: titan_reference.mp4 remade as a realistic 32 s 3D film (28 s before the last round) with sound (ammo.js, three.js, Remotion, FFmpeg)
Work in the repo folder `golden-gate-titan-3d/`, branch `claude/admiring-bohr-b1e1l6`. Not in the repo, so I attach them again: `titan_reference.mp4` (controls shots, camera, layout, timing; not its blocky models or flat look), `QUALITY.md` (still checklist in section 9) and `vase-drop-source.zip` (has never arrived in a cloud session; the rough sound was made without it).
Stages 1 and 2 are approved, and from Stage 3A the stomp, collapse and fall. Keep the approved look, models, fog, materials and dust.
## Communication rules (mine)
- Work silently: no plans, progress updates or explanations between steps. Message me only when a stage is done or you're blocked.
- At the end of each stage send only the result, the render time if there is one, and any problems, in 5 lines or fewer. Never hide a failure or a skipped item to keep it short. Work in 4 stages. Stop after each one and wait for my OK.
## Token rules (mine)
- No subagents. At most 12 small reference frames, on one sheet. At most 4 images per round and 3 rounds per stage before asking me.
- Test at quality 4 and small size. Keep logs quiet. Don't redo anything I've approved. Read only the source files you need.
## Shot list (one continuous first-person take)
- -3-0 s: black, eyes open, we wake up in the car. 0-2.2 s: "How long is this gonna take?", a slap on the wheel.
- 0-11 s: inside the car (standing in the queue, thuds at 3 and 3.95 s, look up, hold, turn to the door), out through the LEFT door 5.66-7.15 s, round the front of the car to the double yellow line.
- 11-13 s: standing on the road by the double yellow line, looking down the bridge. Look left, then back to center.
- 13-15.5 s: heavy footsteps shake the camera. From about 13.5 s, a very faint leg shape appears in the fog, right of the tower.
- 15.5-20 s: look up. The leg gets clearer and closer behind the right cable: thigh, knee, calf. The second leg separates from it.
- 20-22 s: one knee bends and the foot rises high over the deck.
- 22.0-22.4 s: the foot comes down fast onto the road ahead. First contact at exactly 22.4 s, with a short pale dust flash.
- 22.4-24.5 s: the foot punches through and goes down into the water. Dust, chunks of road and steel fly, the main cables snap and hang.
- 24.5-26 s: the deck ahead drops away, far cars slide in, then the yellow car tips nose-down into the gap.
- 26-27.7 s: our section drops, we fall on the road looking up, a red car comes down on us. Black to 29 s, then the film starts again.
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
- World: the standing eye is at x 0, z 0, looking to -z. Lanes at x = +/-1.8, 5.4, 9; cables at +/-13.7; tower z -172; the ankle lands at x 4.2, z -54, foot turned 10 degrees left. Our car is parked at (-1.6, 0, 2.95); the driver's eye is at (-0.35, 1.14, 0.13) in car space.
- `audio/mix.py`: the whole sound, from `cues.json` (numpy, scipy, ffmpeg); CC0 recordings are fetched into `out/snd`. Writes `out/mix.wav`.
- `src/film/car.js`: all of 0-11 s: car drive, eye keys, steps, `THUDS`, door angle, hands, charm, mirror, coffee, wipers. `assets/ourcar.py` cuts the driver's door out of the saloon model; `assets/interior.py` (dash, door card, cup, charm); `assets/hands.py` (4 blended poses + sleeve; needs the MPFB files in `CREDITS.md`).
- `assets/*.py`: build the packed models and textures already in `public/`. Only needed to rebuild them: Python 3.13 with `bpy==5.1.2 numpy pillow`, and the raw downloads (sources in `CREDITS.md`), which are not in the zip.
## Commands (Node 22, FFmpeg; run in golden-gate-titan-3d/)
- `npm install`, then stills: `node scripts/render.mjs stills --at=22.4,23.5 --quality=4 --width=640 --dir=out/draft`
- Bake: `node sim/bridge-break.mjs`, then `node sim/check.mjs`
## DO THIS NEXT (my words)
"Final fixes can you make the firing of missle behave how an jet fires a missle. And also question is it hard for you to add running people when the explosions starts. Also i want the ending to be the pov drops on the bridge then gets smashed byta piece of the bridge or car then goes dark for a bit then make the video a loop. So first you wake up complaining about the traffic taking too long so you go out then continue with the scene plus the fixes."
All of it is built and approved. My answer to the preview: "yes add the running people and start the final render do it in another chat".
Done: the final render (1080p, 60 fps, quality 8, runners in, about 5.5 h) is `stills/final/titan-bridge-1080p60.mp4`, with `titan-bridge-sound.wav` and a source zip beside it. Joined by `scripts/master.mjs`. Measured in the encoded file: sound equal to the mix to within one sample; contact flash on frame 1524 and the blow crossing 10% of full scale at 25.4001 s; picture black from frame 1844; first and last frames black, no audio jump at the join. Nothing is left to do unless I ask.
## The last round (stage 5)
- Two clocks: the scene clock (every key in the code, `cues.json`, the times in this file) starts at -3. Film time = scene time + `LEAD` (3 s); `render.mjs --at/--from/--to` use film time. Film length 32 s; the clock still reaches zero at `CONTACT` 22.4.
- Opening, -3 to 3 s, `src/film/car.js`: `lids` (eyelids, drawn in `FRAG_FINAL`), wake keys in `KEYS`, `SLAP` (hand on the wheel). The queue stands still now (`V0` 0).
- Missiles, `src/film/strike.js`: `fly()` integrates each flight. Six are pushed off (8.5 m/s down, about 3.9 m below the jet when the motor lights), two leave a rail. Thrust is solved so each hits on its second: 103-116 m/s2 for six of them, 62 and 43 for two (a real one: about 110). They hang under the wings until fired. The third pair now comes from the right.
- Ending: at 26.02 our section drops at its front end (`lurch` in deck.js), we are thrown on our back, and the car thrown up by the blow at 22.43 (`flung`, free fall) lands on us at `SMASH` 27.72. Black to 29, then on into the closed eyes of the start.
- Sound loop: what starts before -3 s is written to the end of the film (`PRE` in mix.py); filters and limiter run across the join.
- Runners: `src/scene/people.js`, `assets/people.py`, in the film; `--people=0` leaves them out.
## The water, the jets, the words (stage 4)
- `src/shared/water.js`: `WATER` -17 m. Both legs stand on the bed (`BED` in `titan.js`), so the hips are about 17 m lower than before. The stomp goes on through the deck: sole in the water at about 22.85, on the bed by 23.7. `wade(t)`: where each leg meets the surface. The bake brakes whatever falls below the surface.
- `src/film/strike.js`: jets (three pairs), eight missiles (`SHOTS`), `HITS` (flinches), `CRIES`, `SPLASHES`; picture, bake and sound all read it. `src/scene/strike.js` draws them: jets, missiles, water, foam and one list of puffs (smoke, fire, spray). Shaders at the end of `glsl.js`.
- `src/remotion/Words.jsx`: caption -1.1 to 3.9 s; clock from 6.4 s, zero at `CONTACT`. Uses the Inter font installed on the machine.
- `timeline.js` is now 60 fps, 1920x1080. Quick test: `--fps=24 --width=640 --quality=4`.
- Sound: `cry()` in `audio/mix.py` is the titan; the other new sounds are recordings.
## Where that work stands
- Timing: look up 3.98-4.58, hold to 4.88, turn to the latch to 5.48, lean, duck and rise 5.66-7.15, walk 6.55-11.
- Sound: made by `audio/mix.py` because the vase zip never arrived. -17.5 LUFS, 3 dB under the vase master, so the blow keeps its punch; limiter ceiling -1.6 dB. No sound was checked by ear, only by measurement. Missing: a real steel cable snapping (stand-in: a metal hit and a forced metal door).
- Walk: `KEYS` (eye and gaze), `ROUTE`, `pace`, `STRIDE` in car.js. 1.50 m/s plus a soft bob, about 2 m/s for a moment while getting out, ends on `approved(11)`. `PARK` is now (-1.6, 0, 2.95). The door swings half shut as we pass it. `node sim/check-walk.mjs`: pace, jumps, clearances; `node sim/check-exit.mjs`: eye to body and door. The camera from frame 264 on was checked equal to the old one.
- Tension: `FELT` in index.js (all thuds and steps before the blow) drives `uThud`: puddle rings in `FRAG_ROAD`, trembling cables in `VERT_ROPE` (picture only, the bake is untouched).
- Upper leg: drawn as its own blended part (`UPPER`, stage.add `fade`) that thins out slowly from the knee (0.50 of the body height) into the fog, hips never drawn; ankle blend in `VERT_LEG`.
- Car shadows (`FRAG_UNDER`, `lie()` in index.js) last the whole film and go only when a car lifts, tips or slides off its deck.
- `out/` is not in the repo. The old frames are in `stills/stage3a/preview-28s-q4.mp4`. Preview: `node scripts/render.mjs film --width=640 --quality=4 --dir=out/preview` (26 min for all 28 s; `--from`, `--to` for a part; it joins the chunks). Cues: `node scripts/cues.mjs`.
- Final render (approved): `node scripts/render.mjs film --quality=Q` (1080p, 60 fps are the defaults; about 7 h at quality 8 for 32 s, scaled up from an estimate on a few frames). It picks up again where it stopped; push finished chunks, the container can be reclaimed.
## Known problems
- Final film: in the last few frames before the smash the edges of the falling car still show fine stepped copies (8 samples are too few for that speed).
- Car bodies don't crumple; cars under the sole ignore the foot; cables snap and deck strips let go at set times.
- The cars are CC-BY and need the credit in `CREDITS.md`.
- Raised leg, 19.5-21.7 s: seen end-on, the bent knee still reads as a rounded top; the thigh fades out behind it. At 18 s the fade still ends in a faint soft top above the cable.
- About 7 s: a dark gap at the rear corner of our fender while the door swings.
