# HOW TO IMPRISON AN ALIEN
Boot Crumb studio package · 1080x1920 · 60 fps · target 1:05.5 (18 VO lines, 134 words)

Mood: `clean`. One continuous take that loops back to frame 0.
All times are estimates. After ElevenLabs, run the pipeline and re-time everything off the real word times.
(Files: this md · `vo_script.txt` · `vo_elevenlabs.txt`.)

---
## 1. Format: but… / so you…

| Beat | Camera | Transition in |
|---|---|---|
| Hook (L1) | Frame F0, jar close, 2% creep | loop seam |
| Sweep (L2) | A28 establishing sweep, lands on H | eased move |
| "So you" | Wide hero frame H, new cell drops from the hoist | pull back (A23) |
| "But" | Tight on the damage | push in (A2 / A5 / A9 / A22) |
| Recap (L17) | Truck along the wreck shelf | turn to the shelf (A16) |
| End (L18) | H, then back to F0 | reverse of the opening (T7) |

**Hero frame H** (the match frame): `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Plinth centred, GUARD at right, counter board top right, back wall above.
**Frame 0 (F0):** `P((0, -1.7, 1.35), (0, 0, 1.12), 40)`.
Hook rule: frame 0 shows ALIEN in the jar with the lid already turning; the claim is on screen by 0.4 s; the first word is at 0.15 s.
Loop rule: every state at 65.5 s equals the state at 0 s, and the last camera key is F0.

## 2. Look block (paste in front of every image prompt)
**STYLE:** 3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist.

**PALETTE:**

| Role | Hex |
|---|---|
| Lab wall / floor | `#3B4A5E` / `#2A3444` |
| Steel (plinth, box, hoist) | `#8C949E` mid, `#5F6772` shade |
| Ink | `#0B1320` |
| GUARD uniform / skin | `#2F4C7A` / `#F0BC92` |
| Sofa / lasers | `#C8463C` / `#FF4B4B` |
| Room lamp (L15-L18 only) | `#F2B24C` |
| **Accent: ALIEN and anything it touched** | `#9BE22D` |

**NEGATIVE:** no gore, no weapons, no frightened or hurt alien, no grain, no real logos, no extra characters.
Rules to repeat in every video prompt: nothing passes through anything; characters stay out of the top 240 px and the caption band (1440-1680 px) except face close-ups; no hold longer than 1.8 s without something moving.

## 3. Cast

| id | lock text (word for word in every prompt) | faces needed |
|---|---|---|
| GUARD | "you": a round-shouldered young lab guard, 1.75 m, navy uniform, flat cap, key ring on the belt | calm, puzzled, shocked, smile, sad |
| ALIEN | a small round lime-green jelly alien, 0.45 m, three big eyes, stubby arms, two short antennae, very polite face | smile, calm, surprised, smug |

Both are rigged figures built in the engine (never Sculta). ALIEN is a new rig in the style of the Snowman rig, with squash-stretch and a puddle state.

## 4. Build list
From the props library: metal_table (basis for the shelf), sofa, ceiling_lamp, cryo_pod (basis for the freezer).

| New | Used in | Notes |
|---|---|---|
| Lab shell, 5.2 x 4.4 m, open front | all | back wall y = +2.2, side walls x = ±2.6 |
| Plinth, r 0.5, top z 0.9 | all | centre of the world |
| Ceiling hoist on a rail | L5-L18 | lifts, travels, lowers |
| Counter board on a swing arm | all | F0 position (0.22, 0.30, 1.55); swung out (0.80, 0.30, 2.20) from L3, back in at L18 |
| Short steel ramp from plinth top to floor | L11-L12 | arrives with the freezer |
| Jar (r 0.18, h 0.55), tape, holed base | L1-L4, L17-L18 | |
| Steel box with keyhole, 0.5 m | L5-L6, L17 | |
| Water tank, 0.6 x 0.6 x 0.75 | L7-L8, L17 | |
| Laser ring, d 0.8, six beams | L9-L10, L17 | |
| Freezer, 0.55 x 0.55 x 0.8 | L11-L12, L17 | |
| Magnet chamber, d 0.85 | L13-L14 | |
| Tiny room, 0.95 x 0.7 x 0.7, door with lock, TV | L15-L18 | |
| Wreck shelf at x = -2.2, five bays at y = -1.6 … 1.6 | L17 | |

FX: sparks, water surface, bubble, frost, ice trail, beam ribbons, ring glow, check-mark stamps.

## 5. Shot list: per VO line
World: X right, Y away from the camera, Z up, metres. A framing is `P(position, lookAt, mm)`; vertical field of view = 2·atan(18/mm).
The camera is still between moves (a drift of 2% at most). Every move eases with smootherstep, except the recap truck.

### 5.0 Lighting bible
- **Key:** one soft ceiling key from front-left, 40° up, neutral-cool (about 5000 K). Direction never changes.
- **Bands:** two-tone toon, lit and shade. **Fill:** half of key. **Rim:** thin, from back-right, on ALIEN and glass.
- **Accent:** lime on ALIEN and what it touched. **Face light:** faces stay in the lit band (t1 = -0.3).
- **Colour temperature:** one cool family for the lab; the only warm light is inside the tiny room.
- **Glass:** one diagonal highlight stripe and an ink rim, no true reflections.
- **Shadows:** soft contact ellipses under everything that stands on a surface.
- LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).

### L1 · 0:00.0-0:03.0 · "This alien has never stayed locked up."
**Shot 1 · 0:00.0-0:03.0**
- ANIMATION: Frame 0: ALIEN stands in a glass jar on the plinth, waving. The lid is already turning from the inside (starts at 40 degrees). Counter board reads DAYS WITHOUT ESCAPE: 0. At 1.6 s the lid pops off and ALIEN catches it.
- CAMERA: Hold F0 with a 2% creep in. No move.
- LIGHTING: Key on the jar, a thin rim from back-right so the glass edge reads.
- PHYSICS: Lid turns at 2.2 rad/s. At 1.6 s it hops 8 cm (arc, about 0.26 s) into ALIEN's hands. Jar stays still: it is the heavier body.
- TITLE: set-up (96 px) "THIS ALIEN" payoff (190 px) "NEVER STAYS" slams on "stayed". Word-synced caption of the line in the caption band.
- SOUND: Glass squeak of the lid from 0.0 s; pop at 1.6 s.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. ALIEN waving inside a glass jar on a steel plinth, lid unscrewing, flip counter showing 0. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Frame 0: ALIEN stands in a glass jar on the plinth, waving. The lid is already turning from the inside (starts at 40 degrees). Counter board reads DAYS WITHOUT ESCAPE: 0. At 1.6 s the lid pops off and ALIEN catches it. Camera: static. Nothing passes through anything.`

### L2 · 0:03.0-0:06.8 · "You've got one jar, and it's already open."
**Shot 2 · 0:03.0-0:06.8**
- ANIMATION: Sweep over the lab: empty wreck shelf, hoist rail, back wall. GUARD walks in from the right (x 2.0 to 0.75) and stops as the camera lands. ALIEN climbs out, screws the lid back on, sits on it.
- CAMERA: **A28 establishing sweep**, 3.0-5.6 s (2.6 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`, via P((1.2, -2.6, 1.9), (-1.2, 0.6, 0.9), 28): sweeps past the empty shelf and back wall. Hold after each move.
- LIGHTING: Ceiling strip lights pass overhead during the sweep.
- PHYSICS: GUARD walk locked to the floor (lockPace, stride 0.77 m, 1.6 cycles). ALIEN climbs with three reach-and-pull steps, lid settles with impulse(0.035, 0.12).
- TITLE: payoff (190 px) "ONE JAR" slams on "jar". Word-synced caption of the line in the caption band.
- SOUND: Footsteps; hoist hum; tiny lid clink.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. wide view of the lab, GUARD walking to the plinth, ALIEN sitting on top of the closed jar. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Sweep over the lab: empty wreck shelf, hoist rail, back wall. GUARD walks in from the right (x 2.0 to 0.75) and stops as the camera lands. ALIEN climbs out, screws the lid back on, sits on it. Camera: establishing sweep. Nothing passes through anything.`

### L3 · 0:06.8-0:09.6 · "So you tape the lid shut."
**Shot 3 · 0:06.8-0:09.6**
- ANIMATION: Hero frame. GUARD drops ALIEN back in and winds tape round the lid in three loops. Counter swings out on its arm and flips to 1.
- CAMERA: **Hold H.** No move; the action carries the beat.
- LIGHTING: Unchanged.
- PHYSICS: Tape path is a helix, 3 turns, radius 0.19 m, outside the glass. Counter arm uses stepResponse(1.6 Hz, damping 0.5).
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "TAPE IT" slams on "tape". Word-synced caption of the line in the caption band.
- SOUND: Tape rip ×3; flip-card clack.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. GUARD wrapping silver tape around the jar lid, ALIEN inside looking polite. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Hero frame. GUARD drops ALIEN back in and winds tape round the lid in three loops. Counter swings out on its arm and flips to 1. Camera: static. Nothing passes through anything.`

### L4 · 0:09.6-0:12.8 · "But it melts straight through the bottom."
**Shot 4 · 0:09.6-0:12.8**
- ANIMATION: ALIEN softens into a lime puddle, sinks through a round hole in the jar base and the plinth lip, reforms on the floor. Counter flips to 0.
- CAMERA: **A2 push-in on a detail**, 9.6-10.6 s (1.0 s) to `P((0, -1.45, 1.1), (0, 0, 0.98), 60)`. Hold after each move.
- LIGHTING: Lime glow from the hole rim.
- PHYSICS: Volume kept: scale y 1 to 0.15, x and z = 1/sqrt(y). Drip falls 0.9 m in 0.43 s, lands with bounceH (e = 0.15). Hole is cut before the puddle enters it.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "MELTS" slams on "melts". Word-synced caption of the line in the caption band.
- SOUND: Wet slurp; plop at landing; clack.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. close shot of the jar base with a neat round hole, lime puddle pouring through. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `ALIEN softens into a lime puddle, sinks through a round hole in the jar base and the plinth lip, reforms on the floor. Counter flips to 0. Camera: push-in on a detail. Nothing passes through anything.`

### L5 · 0:12.8-0:15.9 · "So you weld it a steel box."
**Shot 5 · 0:12.8-0:15.9**
- ANIMATION: Hoist lifts the broken jar to the shelf and lowers a steel box. It snaps on the plinth. GUARD drops ALIEN in and runs a welding torch round the seam. Counter 1.
- CAMERA: **A23 pull back reveal**, 12.8-13.9 s (1.1 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Orange torch point light only while welding, radius 0.6 m.
- PHYSICS: Hoist: lift clear, travel, lower (never through anything). Box lands from 6 cm with impulse. Sparks are ballistic, g = 9.81, life 0.4 s.
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "STEEL" slams on "steel". Word-synced caption of the line in the caption band.
- SOUND: Hoist motor; heavy clunk; welding crackle.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. steel box with a large keyhole on the plinth, GUARD welding the seam, sparks. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Hoist lifts the broken jar to the shelf and lowers a steel box. It snaps on the plinth. GUARD drops ALIEN in and runs a welding torch round the seam. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L6 · 0:15.9-0:19.0 · "But it squeezes out through the keyhole."
**Shot 6 · 0:15.9-0:19.0**
- ANIMATION: Lime noodle pours out of the keyhole, piles up and pops back into shape. It hands GUARD the key. Counter 0.
- CAMERA: **A2 push-in on a detail**, 15.9-16.8 s (0.9 s) to `P((0.35, -1.4, 1.35), (0.12, -0.15, 1.15), 60)`. Hold after each move.
- LIGHTING: Rim light on the keyhole edge.
- PHYSICS: Noodle is a Bezier tube of capsules, radius 1.2 cm inside a 1.6 cm keyhole. Reform uses stepResponse(3 Hz, 0.25) squash-stretch.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "KEYHOLE" slams on "keyhole". Word-synced caption of the line in the caption band.
- SOUND: Balloon squeak; pop.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. extreme close shot of a keyhole with lime jelly squeezing out in a thin strand. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Lime noodle pours out of the keyhole, piles up and pops back into shape. It hands GUARD the key. Counter 0. Camera: push-in on a detail. Nothing passes through anything.`

### L7 · 0:19.0-0:22.5 · "So you seal it in a water tank."
**Shot 7 · 0:19.0-0:22.5**
- ANIMATION: Box goes to the shelf; a glass tank lowers and snaps on. Water fills to the brim. ALIEN floats, lid bolts spin shut. Counter 1.
- CAMERA: **A23 pull back reveal**, 19.0-20.1 s (1.1 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Soft caustic bands on the plinth top.
- PHYSICS: Fill rises 0 to 0.70 m in 1.4 s, surface ripple 1 cm at 2 Hz. ALIEN bobs 3 cm (buoyancy, sine settling).
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "SINK IT" slams on "water". Word-synced caption of the line in the caption band.
- SOUND: Water rush; four bolt ratchets.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. tall glass tank full of water on the plinth, ALIEN floating calmly inside. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Box goes to the shelf; a glass tank lowers and snaps on. Water fills to the brim. ALIEN floats, lid bolts spin shut. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L8 · 0:22.5-0:25.9 · "But it drinks the tank. Every drop."
**Shot 8 · 0:22.5-0:25.9**
- ANIMATION: ALIEN inserts a straw, drains the tank and swells to twice the size, burps one bubble, shrinks and slips out of the lid gap. Counter 0.
- CAMERA: **A5 descend and push in**, 22.5-23.5 s (1.0 s) to `P((-0.25, -1.6, 1.45), (0, 0, 1.22), 55)`. Hold after each move.
- LIGHTING: Lime tint spreads through the water as it drinks.
- PHYSICS: Water height falls linearly to 0 in 1.6 s; ALIEN volume grows by the water lost (radius to the cube root), capped to stay inside the glass. Bubble rises 0.3 m/s.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "DRINKS" slams on "drinks". Word-synced caption of the line in the caption band.
- SOUND: Long straw slurp; burp; clack.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. ALIEN swollen round and huge inside an almost empty tank, straw in its mouth. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `ALIEN inserts a straw, drains the tank and swells to twice the size, burps one bubble, shrinks and slips out of the lid gap. Counter 0. Camera: descend and push in. Nothing passes through anything.`

### L9 · 0:25.9-0:29.0 · "So you build a cage of lasers."
**Shot 9 · 0:25.9-0:29.0**
- ANIMATION: Tank goes to the shelf; a ring base lands and six red beams switch on one by one. Counter 1.
- CAMERA: **A23 pull back reveal**, 25.9-27.0 s (1.1 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Red beam light on the plinth; beams are flat camera-facing ribbons.
- PHYSICS: Ring lands from 6 cm with impulse. Each beam grows upward at 6 m/s, 0.12 s apart.
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "LASERS" slams on "lasers". Word-synced caption of the line in the caption band.
- SOUND: Ring clunk; six rising zaps.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. cylindrical cage of six red laser beams on the plinth, ALIEN in the middle. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Tank goes to the shelf; a ring base lands and six red beams switch on one by one. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L10 · 0:29.0-0:32.5 · "But it's using one as a skipping rope."
**Shot 10 · 0:29.0-0:32.5**
- ANIMATION: ALIEN unplugs one beam, holds both ends and skips three times, then hops out between the gap. Counter 0.
- CAMERA: **A9 close-up push**, 29.0-30.0 s (1.0 s) to `P((0, -1.8, 1.4), (0, 0, 1.28), 55)`. Hold after each move.
- LIGHTING: The unplugged beam lights ALIEN from below as it swings.
- PHYSICS: Hop height 0.25 m, airtime 2·sqrt(2h/g) = 0.45 s. The rope passes under the feet at the top of each hop, never through the body.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "SKIPPING" slams on "skipping". Word-synced caption of the line in the caption band.
- SOUND: Rope whoosh with each hop; a short whistle tune.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. ALIEN mid-hop using a glowing red laser beam as a skipping rope. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `ALIEN unplugs one beam, holds both ends and skips three times, then hops out between the gap. Counter 0. Camera: close-up push. Nothing passes through anything.`

### L11 · 0:32.5-0:35.1 · "So you freeze it solid."
**Shot 11 · 0:32.5-0:35.1**
- ANIMATION: Ring goes to the shelf; a chest freezer lands. GUARD shuts the door on ALIEN; frost creeps over the window. Counter 1.
- CAMERA: **A23 pull back reveal**, 32.5-33.5 s (1.0 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Pale blue inside light.
- PHYSICS: Freezer lands with impulse. Frost covers the window in 0.8 s from the corners in. GUARD's breath: flat puffs.
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "FREEZE IT" slams on "freeze". Word-synced caption of the line in the caption band.
- SOUND: Door thunk; ice crackle.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. small freezer on the plinth with a frosted window, ALIEN as a lime ice cube. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Ring goes to the shelf; a chest freezer lands. GUARD shuts the door on ALIEN; frost creeps over the window. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L12 · 0:35.1-0:38.9 · "But the ice cube slides right out the door."
**Shot 12 · 0:35.1-0:38.9**
- ANIMATION: The door swings open under its own weight. The ALIEN ice cube slides down a short ramp off the plinth, curves across the floor past GUARD's feet and stays in frame, then thaws and waves. Counter 0.
- CAMERA: **A22 follow a moving thing**, 35.1-36.3 s (1.2 s) to `P((0.45, -2.7, 1.6), (0.35, -0.2, 0.5), 40)`. Hold after each move.
- LIGHTING: A wet glint trail behind the cube.
- PHYSICS: Start speed 1.0 m/s, friction 0.03: decel 0.29 m/s², about 1.4 m in 2 s along a curve between x = 0 and 0.9. Cube passes 25 cm in front of GUARD's boots. Door swings with pendulum damping 0.3.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "SLIDES" slams on "slides". Word-synced caption of the line in the caption band.
- SOUND: Door creak; long ice hiss; tiny bonk at the stop.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. lime ice cube with a face sliding across the lab floor, freezer door hanging open. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `The door swings open under its own weight. The ALIEN ice cube slides down a short ramp off the plinth, curves across the floor past GUARD's feet and stays in frame, then thaws and waves. Counter 0. Camera: follow a moving thing. Nothing passes through anything.`

### L13 · 0:38.9-0:42.4 · "So you float it in a magnet chamber."
**Shot 13 · 0:38.9-0:42.4**
- ANIMATION: Freezer goes to the shelf; a magnet ring chamber lands. ALIEN lifts and hovers in the centre, spinning slowly. Counter 1.
- CAMERA: **A23 pull back reveal**, 38.9-40.0 s (1.1 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Cool blue ring glow, pulsing once per second.
- PHYSICS: Hover at 0.45 m above the ring base, bob 2 cm at 1 Hz, spin 1.5 rad/s. No contact with any surface.
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "MAGNETS" slams on "magnet". Word-synced caption of the line in the caption band.
- SOUND: Ring clunk; rising hum.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. two large blue magnet rings with ALIEN hovering between them. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Freezer goes to the shelf; a magnet ring chamber lands. ALIEN lifts and hovers in the centre, spinning slowly. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L14 · 0:42.4-0:46.5 · "But now it has your keys. And your fillings."
**Shot 14 · 0:42.4-0:46.5**
- ANIMATION: GUARD's key ring is yanked off the belt and arcs into ALIEN's hand. Then two tiny silver fillings ping out of GUARD's open mouth and orbit the chamber. Counter 0 as ALIEN floats out.
- CAMERA: **A5 descend and push in**, 42.4-43.4 s (1.0 s) to `P((0.35, -2.1, 1.55), (0.38, 0, 1.35), 45)`. Hold after each move.
- LIGHTING: Silver glints on each metal object.
- PHYSICS: Metal follows a curved pull: speed grows as distance falls, arriving in 0.5 s. Fillings orbit at radius 0.3 m. GUARD leans 8 degrees toward the magnet.
- TITLE: set-up (96 px) "BUT…" payoff (190 px) "YOUR KEYS" slams on "keys". Word-synced caption of the line in the caption band.
- SOUND: Jingle; two high pings; clack.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. GUARD patting an empty belt in shock while keys and two silver specks fly to the floating ALIEN. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `GUARD's key ring is yanked off the belt and arcs into ALIEN's hand. Then two tiny silver fillings ping out of GUARD's open mouth and orbit the chamber. Counter 0 as ALIEN floats out. Camera: descend and push in. Nothing passes through anything.`

### L15 · 0:46.5-0:51.6 · "So you build it a room with a sofa and a TV."
**Shot 15 · 0:46.5-0:51.6**
- ANIMATION: Magnet chamber leaves. The hoist lowers a tiny open-front room. GUARD slides in their own red sofa and a small TV. ALIEN peeks round the plinth, ears up. Counter 1.
- CAMERA: **A23 pull back reveal**, 46.5-47.7 s (1.2 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`. Hold after each move.
- LIGHTING: Warm lamp inside the room, the only warm light in the film.
- PHYSICS: Room lands with impulse; sofa drops 4 cm and bounces (e = 0.25); TV screen flickers on once, no strobing.
- TITLE: set-up (96 px) "SO YOU…" payoff (190 px) "A SOFA" slams on "sofa". Word-synced caption of the line in the caption band.
- SOUND: Soft thud; cushion puff; cosy TV jingle.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. tiny cosy room on the plinth with a red sofa, a small TV and a warm lamp. LIGHT: cool lab outside; inside the tiny room only, one warm lamp (its own box light), two-tone toon bands, lime green only on the alien, 4 px ink outlines, clean.`
- VIDEO: `Magnet chamber leaves. The hoist lowers a tiny open-front room. GUARD slides in their own red sofa and a small TV. ALIEN peeks round the plinth, ears up. Counter 1. Camera: pull back reveal. Nothing passes through anything.`

### L16 · 0:51.6-0:55.9 · "It sits down. It stays. It locks the door."
**Shot 16 · 0:51.6-0:55.9**
- ANIMATION: ALIEN walks in, sits, sinks into the cushion, takes the remote. A door panel closes and ALIEN turns the lock from inside. Counter stays 1, then 2.
- CAMERA: **A9 close-up push**, 51.6-52.6 s (1.0 s) to `P((0, -1.9, 1.35), (0, 0, 1.2), 55)`; then **A16 look back (turn to the shelf)**, 54.8-55.8 s (1.0 s) to `P((-0.9, -1.6, 1.35), (-2.2, -1.6, 0.85), 40)`. Hold after each move.
- LIGHTING: Warm room, lab outside dims 10 percent.
- PHYSICS: Cushion compresses 4 cm with stepResponse(1.6 Hz, 0.35). Door rotates on its hinge with a clear swing path.
- TITLE: payoff (190 px) "IT STAYS" slams on "stays". Word-synced caption of the line in the caption band.
- SOUND: Cushion sigh; door click; lock clunk.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. ALIEN on the red sofa holding a remote, turning the lock of its own door. LIGHT: cool lab outside; inside the tiny room only, one warm lamp (its own box light), two-tone toon bands, lime green only on the alien, 4 px ink outlines, clean.`
- VIDEO: `ALIEN walks in, sits, sinks into the cushion, takes the remote. A door panel closes and ALIEN turns the lock from inside. Counter stays 1, then 2. Camera: close-up push, then look back (turn to the shelf). Nothing passes through anything.`

### L17 · 0:55.9-1:00.4 · "Jar. Box. Tank. Lasers. Freezer."
**Shot 17 · 0:55.9-1:00.4**
- ANIMATION: Truck along the wreck shelf: holed jar, open box, empty tank, unplugged laser ring, open freezer. A checklist tick stamps on each as its word is said.
- CAMERA: **A19 truck along**, 55.9-59.9 s (4.0 s) to `P((-0.9, 1.6, 1.35), (-2.2, 1.6, 0.85), 40)`, pchip keys at y = -1.6, -0.8, 0, 0.8, 1.6, one per noun. Hold after each move.
- LIGHTING: A small pool of light on each wreck as its word lands.
- PHYSICS: Each wreck gives a small wobble (pendulum, 3 degrees, damped) when its tick lands.
- TITLE: payoff (190 px) "✓ ×5" slams on "Jar". Word-synced caption of the line in the caption band.
- SOUND: Five ticks, rising in pitch.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. row of five broken prisons on a steel shelf, each with a big check mark. LIGHT: cool fluorescent underground lab, one soft key from front-left 40 degrees up, fill half of key, two-tone toon bands, soft contact shadows, neutral steel greys, lime green used only on the alien and what it touched, 4 px ink outlines, clean (no grain).`
- VIDEO: `Truck along the wreck shelf: holed jar, open box, empty tank, unplugged laser ring, open freezer. A checklist tick stamps on each as its word is said. Camera: truck along. Nothing passes through anything.`

### L18 · 1:00.4-1:05.5 · "Congratulations. It's your sofa now."
**Shot 18 · 1:00.4-1:05.5**
- ANIMATION: Hero frame: ALIEN lounges behind the locked door, waving GUARD away. GUARD's shoulders drop. From 63.0 the hoist lifts the room up out of frame and sets a fresh jar on the plinth. ALIEN drops into it, lid on, starts unscrewing. Counter 0, arm back in.
- CAMERA: **A23 pull back reveal**, 60.4-61.7 s (1.3 s) to `P((0, -3.6, 1.75), (0, 0, 0.9), 32)`, via P((-1.6, -0.4, 1.9), (-0.6, 0.6, 0.9), 34) to clear the room on the plinth; then **A25 loop close (T7 reverse of the opening)**, 64.0-65.2 s (1.2 s) to `P((0, -1.7, 1.35), (0, 0, 1.12), 40)`. Hold after each move.
- LIGHTING: Warm light leaves with the room; lab light returns to the frame-0 values.
- PHYSICS: Alien drop 1.2 m in 0.49 s, lands with bounceH (e = 0.2). Jar rocks 3 degrees and settles by 65.0 s. All state equals t = 0 by 65.4 s.
- TITLE: set-up (96 px) "CONGRATS" payoff (190 px) "YOUR SOFA" slams on "sofa". Word-synced caption of the line in the caption band.
- SOUND: Sad two-note; hoist; plop; the same lid squeak as 0.0 s.
- PROMPT: `3D storybook toon, flat two-tone shading, ink outlines, vertical 9:16, round underground containment lab with a steel plinth at centre and a ceiling hoist. GUARD staring sadly at ALIEN on the red sofa behind a locked glass door. LIGHT: cool lab outside; inside the tiny room only, one warm lamp (its own box light), two-tone toon bands, lime green only on the alien, 4 px ink outlines, clean.`
- VIDEO: `Hero frame: ALIEN lounges behind the locked door, waving GUARD away. GUARD's shoulders drop. From 63.0 the hoist lifts the room up out of frame and sets a fresh jar on the plinth. ALIEN drops into it, lid on, starts unscrewing. Counter 0, arm back in. Camera: pull back reveal, then loop close (T7 reverse of the opening). Nothing passes through anything.`

### 5.1 Transitions
There are no cuts, whips, fades or melts: the film stays in one room and the camera rules forbid them.

| Change | How it is carried |
|---|---|
| Damage to hero frame | A23 pull back, eased, 1.1 s |
| Hero frame to damage | Push in, eased, 0.9-1.2 s |
| Old prison to new | Hoist lifts the old one clear, sets it on the shelf, lowers the new one (in-world, seen in H) |
| Lab to recap | A16 turn to the shelf, then A19 truck |
| End to start | T7 reverse of the opening, A25 lands on F0 |

### 5.2 Camera move table

| t0 | t1 | s | Move | To |
|---|---|---|---|---|
| 3.0 | 5.6 | 2.6 | A28 establishing sweep | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 9.6 | 10.6 | 1.0 | A2 push-in on a detail | `P((0, -1.45, 1.1), (0, 0, 0.98), 60)` |
| 12.8 | 13.9 | 1.1 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 15.9 | 16.8 | 0.9 | A2 push-in on a detail | `P((0.35, -1.4, 1.35), (0.12, -0.15, 1.15), 60)` |
| 19.0 | 20.1 | 1.1 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 22.5 | 23.5 | 1.0 | A5 descend and push in | `P((-0.25, -1.6, 1.45), (0, 0, 1.22), 55)` |
| 25.9 | 27.0 | 1.1 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 29.0 | 30.0 | 1.0 | A9 close-up push | `P((0, -1.8, 1.4), (0, 0, 1.28), 55)` |
| 32.5 | 33.5 | 1.0 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 35.1 | 36.3 | 1.2 | A22 follow a moving thing | `P((0.45, -2.7, 1.6), (0.35, -0.2, 0.5), 40)` |
| 38.9 | 40.0 | 1.1 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 42.4 | 43.4 | 1.0 | A5 descend and push in | `P((0.35, -2.1, 1.55), (0.38, 0, 1.35), 45)` |
| 46.5 | 47.7 | 1.2 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 51.6 | 52.6 | 1.0 | A9 close-up push | `P((0, -1.9, 1.35), (0, 0, 1.2), 55)` |
| 54.8 | 55.8 | 1.0 | A16 look back (turn to the shelf) | `P((-0.9, -1.6, 1.35), (-2.2, -1.6, 0.85), 40)` |
| 55.9 | 59.9 | 4.0 | A19 truck along | `P((-0.9, 1.6, 1.35), (-2.2, 1.6, 0.85), 40)` |
| 60.4 | 61.7 | 1.3 | A23 pull back reveal | `P((0, -3.6, 1.75), (0, 0, 0.9), 32)` |
| 64.0 | 65.2 | 1.2 | A25 loop close (T7 reverse of the opening) | `P((0, -1.7, 1.35), (0, 0, 1.12), 40)` |

### 5.3 Physics bible
All motion is a pure function of time, in metres and seconds, using `code/src/tr/physics.ts`.

| Thing | Rule | Helper |
|---|---|---|
| Gravity | 9.81 m/s² for every fall and throw | `G`, `arc`, `ballisticY` |
| Landings | A short hit that decays, never a sine wobble | `impulse(t, 0.035, 0.12)` |
| Bounces | Restitution: steel 0.1, cushion 0.25, jelly 0.15-0.2 | `bounceH`, `reboundH` |
| Jelly squash | Volume stays constant: x = z = 1/√y | `stepResponse(t, 3, 0.25)` |
| Swings (door, wobbling wreck) | Damped pendulum | `pendulum` |
| Sliding ice | v(t) = 1.0 - 0.29t until it stops | closed form |
| Hoist | Lift clear, travel, lower; 0.6 m/s at most on screen | eased keys |
| Contact | Props rest on real surfaces; nothing floats except inside the magnet chamber | probe checks |

Deliberate cartoon exceptions: melting, the keyhole squeeze, drinking the tank and riding a laser beam. Each still keeps volume and contact.

## 6. ElevenLabs
- Model: **Eleven v3**. Voice: a warm, dry, quick narrator (the voice used on earlier Boot Crumb films, if you have one).
- Settings: stability Natural, similarity 0.75, style 0, speed 1.0.
- Length target: 57-63 s of speech. Leave about 0.4 s between lines.
- Delivery: keep "But" lines flat and "So you" lines hopeful. Say the five recap nouns about 0.9 s apart.
- v3 uses audio tags and punctuation for pauses, not `<break>` tags.
- Export as `vo_elevenlabs.mp3`.

## 7. Estimated timeline

| Line | Start | VO |
|---|---|---|
| L1 | 0:00.0 | This alien has never stayed locked up. |
| L2 | 0:03.0 | You've got one jar, and it's already open. |
| L3 | 0:06.8 | So you tape the lid shut. |
| L4 | 0:09.6 | But it melts straight through the bottom. |
| L5 | 0:12.8 | So you weld it a steel box. |
| L6 | 0:15.9 | But it squeezes out through the keyhole. |
| L7 | 0:19.0 | So you seal it in a water tank. |
| L8 | 0:22.5 | But it drinks the tank. Every drop. |
| L9 | 0:25.9 | So you build a cage of lasers. |
| L10 | 0:29.0 | But it's using one as a skipping rope. |
| L11 | 0:32.5 | So you freeze it solid. |
| L12 | 0:35.1 | But the ice cube slides right out the door. |
| L13 | 0:38.9 | So you float it in a magnet chamber. |
| L14 | 0:42.4 | But now it has your keys. And your fillings. |
| L15 | 0:46.5 | So you build it a room with a sofa and a TV. |
| L16 | 0:51.6 | It sits down. It stays. It locks the door. |
| L17 | 0:55.9 | Jar. Box. Tank. Lasers. Freezer. |
| L18 | 1:00.4 | Congratulations. It's your sofa now. |
| end | 1:05.5 | loop to 0:00.0 (3930 frames) |

## 8. Checks before rendering
- Camera: every move at least 0.8 s, no frame-to-frame jump, last frame equals frame 0.
- Clearance probe: the camera stays at least 0.3 m from GUARD, the plinth and the shelf.
- Limb probe: no arm inside a body; ALIEN never intersects a cell wall except through a cut hole or the keyhole.
- Caption-safe zones: no faces or feet in the top 240 px or in 1440-1680 px.
- Stills at every beat (start, middle, end of each line).
- Z-fighting: tape, ticks and frost sit at least 8 mm off their surfaces.
- Loop seam: compare frame 0 and frame 3929.
- Every noun on screen in its second; nothing static for more than 1.8 s.
- Sound: -14.5 LUFS, true peak at most -1 dBTP.

## 9. VO text (plain)
```text
This alien has never stayed locked up.
You've got one jar, and it's already open.
So you tape the lid shut.
But it melts straight through the bottom.
So you weld it a steel box.
But it squeezes out through the keyhole.
So you seal it in a water tank.
But it drinks the tank. Every drop.
So you build a cage of lasers.
But it's using one as a skipping rope.
So you freeze it solid.
But the ice cube slides right out the door.
So you float it in a magnet chamber.
But now it has your keys. And your fillings.
So you build it a room with a sofa and a TV.
It sits down. It stays. It locks the door.
Jar. Box. Tank. Lasers. Freezer.
Congratulations. It's your sofa now.
```

## 10. VO text for ElevenLabs (with v3 audio tags)
```text
[curious] This alien has never stayed locked up.
You've got one jar, and it's already open.
[excited] So you tape the lid shut.
[deadpan] But it melts straight through the bottom.
[excited] So you weld it a steel box.
[sighs] But it squeezes out through the keyhole.
[excited] So you seal it in a water tank.
[deadpan] But it drinks the tank. Every drop.
[excited] So you build a cage of lasers.
[laughs] But it's using one as a skipping rope.
[excited] So you freeze it solid.
[sighs] But the ice cube slides right out the door.
[excited] So you float it in a magnet chamber.
[deadpan] But now it has your keys. And your fillings.
[curious] So you build it a room with a sofa and a TV.
[whispers] It sits down. It stays. It locks the door.
[excited] Jar. Box. Tank. Lasers. Freezer.
[deadpan] Congratulations. It's your sofa now.
```

## 11. Thumbnail and captions (written after the video)
- Cover: frame 0 pulled slightly wider. Title "IMPRISON AN ALIEN"; counter "0" large. All text and ALIEN inside y 420-1500 and left of x 950.
- Also a 16:9 version with the same title.
- Title: How to Imprison an Alien
- Description: One jar, one very polite alien, zero days without escape. Can any cell hold it?
- Hashtags: #animation #alien #shorts #funny
