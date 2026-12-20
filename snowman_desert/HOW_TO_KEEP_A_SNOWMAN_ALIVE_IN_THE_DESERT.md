# How to Keep a Snowman Alive in the Desert
Tiny Plots studio package · 1080x1920 · 60 fps · target 1:33 (20 VO lines, 208 words, about 147 wpm)

Mood: `clean` (no grain; friendly faces are allowed). One continuous take that loops back to frame 0.
All times are estimates from word counts. After ElevenLabs, run `scripts/vo_prepare.py` and re-time everything off the real word times.

Everything is in this one file (the VO text is in sections 9 and 10). The two .txt files are the same VO, split out for copy-paste:
- `vo_script.txt` goes into `code/data/vo_script.txt` (one line per VO line, the format the pipeline reads).
- `vo_elevenlabs.txt` is the same text with pause tags, to paste into ElevenLabs.
- this file holds the look, the cast, the build list, the shot list and the prompts.

---

## 1. Format: problem, fix, problem, fix

Eight problems, each fixed by a bigger machine. The camera repeats one rhythm so the viewer learns it by problem 2:

| Beat | Camera | Transition in |
|---|---|---|
| **PROBLEM** line | tight: close-up, insert or low angle, looking at the damage | cut in from the previous fix |
| **SO YOU...** line | wide: back to the **hero frame H**, the new part snaps on | whip-pan (T1) from the damage to the fix |

**Hero frame H** (the match frame, T6): the camera 3/4 front of the site, 7 m back, 3.2 m up, looking slightly down, 28 mm, the freezer centred in the lower two thirds so the top 240 px stays sky. Every fix lands on H. The viewer sees the build grow in one fixed frame.

Hook rule: frame 0 shows the noun of the first words (the 45 degree thermometer), close and readable.
Loop rule: the last move is the reverse of the opening (T7), so the last frame equals frame 0.

---

## 2. Look block (paste in front of every image prompt)

**STYLE:**
> Vertical 9:16. 3D storybook toon render: flat two-tone cel shading (one lit band, one shade band, no gradients on surfaces), faceted flat-shaded sets, smooth solid 3D toon characters with simple drawn-on faces, 4 px dark brown ink outlines on object edges and silhouettes only (no ink on fine details), clean matte surfaces, no film grain, no photorealism, no fine repeating patterns. Hard sun from the upper left. A few soft dust specks in the air.

**PALETTE** (proposed for this film; the kit's navy-night palette is Taured's, not locked here):

| Role | Hex |
|---|---|
| Sky haze | `#F7E3B5` (low `#F3CF8E`) |
| Sand lit / shade | `#E8C27A` / `#C99A55` |
| Rock | `#A8703F` / `#7E5230` |
| Ink | `#2A1A14` |
| Snow lit / shade | `#F4F8FB` / `#CFE0EE` |
| **Freezer cyan, the one cool colour (means "cold is here")** | `#7FE3F0` (the kit's `screen_glow`) |
| Solar panel | `#2C4A7A` · mirror film `#C9D6E0` · carrot `#E8762B` · scarf `#C8403A` |
| Night (L11-L12 only) | sky `#13213C`, ink `#0B1320` (the kit's own night) |

This inverts the kit's rule: the desert is all warm, so the single accent is cold cyan. Cyan is used only on the freezer glow, the cold breath and the snowman's frost.

**NEGATIVE:**
> photo, realistic, gradient shading, film grain, text, letters, numbers, logos, watermark, thin hairline outlines, busy patterns, lens flare, vignette, anime, flat 2D vector, extra limbs, blurry subject

**Rules from the kit to repeat in every video-model prompt:** nothing passes through anything; characters stay out of the top 240 px and the caption band (1440-1680 px) except in face close-ups; no hold longer than 1.8 s without something moving in frame.

---

## 3. Cast (build as `Person3D` factories in `cast3d.ts`, never with Sculta)

Lock these descriptions word for word in every prompt.

| id | Lock text | Faces needed |
|---|---|---|
| **builder** ("you") | "the Builder: stocky toon figure, orange work vest over a cream shirt, yellow hard hat, round safety goggles pushed up on the hat, brown work trousers, sandy boots, sunburnt nose, no beard" (start from `makeGuardStout()`, new `kind`) | calm, puzzled, uneasy, shocked, smile |
| **snowman** | "the Snowman: three stacked smooth white spheres (large, medium, small), two twig arms, no face at all until told otherwise" | blank (L5-L15), then stone-eye smile, shocked |
| **camel** | "the Camel: tall tan toon camel, one hump, long neck, heavy-lidded eyes, floppy lips, small ink outline" (needs a new `makeCamel()` factory; cheap alternative below) | bored, skeptical, shocked |

Camel shortcut if you do not want a new rig: show only the head and neck entering frame from the side, plus a long shadow and hoof prints. The head is one lathe plus two eyelids.

---

## 4. Build list

**From the props library (`references/props_and_places/glb/`):** `cargo_container` (freezer shell), `window` (glass wall frame), `sf_door` (freezer door), `cactus`, `potted_plant` (the greenhouse sprout), `crate`, `signpost`, `car` (truck cab only, or skip).

**New with Sculta (things only):**

| New | Used in | Notes |
|---|---|---|
| `desert_lot` place | all | flat sand plate, ring of faceted dunes, 2 rock stacks, a painted X-circle on the sand |
| `thermometer_giant` | L1, L9, L19, loop | glass tube with an amber mercury bar, 1.2 m tall, stuck in the sand |
| `dump_truck` | L2 | boxy, rear bed that tips |
| `solar_panel` x6 | L10 | `#2C4A7A`, thin frame |
| `battery_bank` | L12 | 4 stout boxes with cyan charge bars |
| `curved_roof` | L14 | replaces the flat roof; panels sit on it |
| `extension_cord` | L9 | thick tube, ends in a cut tip |
| `carrot` and `plastic_carrot` | L16, L18 | same shape; the plastic one is glossier, with a small tag |
| `scarf` | L16 | tiny, red |

**FX (engine, not Sculta):** heat shimmer, falling sand points (the `fx.ts` dust), sandstorm wall, drips, cyan cold breath, sun beams as flat amber shafts.

---

## 5. Shot list (one block per VO line)

Camera numbers (A1-A26, T1-T7) are rows in `references/CAMERA_AND_TRANSITIONS.md`. `p` = image prompt (append after STYLE + PALETTE). `video` = plain-language motion prompt for a video model.

---

### L1 · 0:00-0:07 · "It's forty-five degrees in the desert. You want a snowman. And he's going to live here forever."

**1a · 0:00-0:02.6 · "It's forty-five degrees in the desert."**
- Shot: top-down on the giant thermometer, mercury at the top mark. Heat shimmer rising off the sand.
- Camera: **A1 top-down insert**, 40 mm, 0.5 m above, creep drift 6 cm/s so the hold is not dead. Frame 0.
- Title: set-up (96 px) "A SNOWMAN IN THE DESERT", payoff (190 px) "45°" slams on "forty-five" (about 0:00.9), held 1.3 s.
- Sound: dry wind bed starts, low thump on the slam.
- p: `top-down view of a giant glass thermometer stuck in sand, amber mercury at the very top, heat shimmer waves, warm sand, camera 0.5 m above`
- video: `slow top-down drift over a thermometer in sand, heat haze wobbling, almost still`

**1b · 0:02.6-0:06.9 · "You want a snowman. And he's going to live here forever."**
- Shot: the camera rises and the thermometer shrinks. The Builder stands with hands on hips beside a painted X-circle on the sand, squinting at the sun. A shovel is stuck in the sand next to him.
- Camera: **A4 crane up and back**: rises 4 m, lens 50 -> 28 mm, tilts from the thermometer to the Builder, arrives on **H** and holds 0.5 s with a creep.
- Face: Builder "calm" -> "smile" (determined) on "forever".
- Sound: wind widens.
- p: `the Builder: [lock text], standing on a flat desert lot with hands on hips beside a painted circle on the sand, shovel in the sand, faceted dunes behind, hero frame, 3/4 view from 3 m up, wide 28 mm`
- video: `crane rises up and back from a thermometer in the sand to reveal a stocky worker in a hard hat standing in a wide empty desert lot`

---

### L2 · 0:07-0:12 · "Step one. Build him. You truck in ten tonnes of snow."

**2a · 0:07.4-0:09.8 · "Step one. Build him."** and **2b · 0:09.8-0:11.9 · "You truck in ten tonnes of snow."** Order the picture to match the words: the truck arrives on "truck in", so show the Builder shaping first, then the truck dumps.
- Shot 2a: low 3/4 front of the Builder rolling three snowballs toward the circle (they are small and rough).
- Shot 2b: dump truck reverses into frame, bed rises, a heap of blue-white snow pours out, the Builder in the foreground wiping his brow. The heap is taller than he is.
- Camera: 2a **A5 descend and push in** from H to knee height, 35 mm. 2b **A22 follow a moving thing**, tracking the truck as it reverses, 35 mm, then **A23 pull back reveal** to the heap and the Builder.
- Sound: truck beeper, a heavy snow whump, impact jolt (A26) when the bed hits its stop.
- p (2b): `a dump truck tipping a huge pile of snow onto desert sand, snow blue-white with shade #CFE0EE, the Builder small beside it, ink outlines`
- video: `camera tracks low behind a reversing dump truck as the bed tips and snow pours out onto the sand`

---

### L3 · 0:12-0:15 · "Problem. In twenty minutes, he's a puddle."

- Shot: the built snowman (three balls, no face, no arms yet) in full sun. The sun disc races across the sky in a flat arc. His body slumps ball by ball. The head drops with a plop. End on a puddle with the twig arms floating in it.
- Camera: **A14 locked with a creep** at knee height, 24 mm, 8 cm/s drift, then **A26 impact jolt** on the plop.
- Title: set-up "PROBLEM 1" (96 px), payoff "PUDDLE." (190 px), slams on "Problem" (0:12.3).
- Face: Builder in the left foreground edge, "shocked" (back half only, out of the title band).
- Sound: drip, sizzle, low boom on the slam.
- p: `a three-sphere white snowman melting in hard desert sun, lower ball sagging, sun disc high, puddle spreading on orange sand, knee-height low angle, 24 mm`
- video: `fast time-lapse: the sun races across the sky as a snowman melts into a puddle, camera nearly still at knee height`

---

### L4 · 0:15.6-0:18.5 · "So you build a freezer around him."

- Shot: **whip-pan** lands on H. A new snowman stands on the X. Steel panels drop one by one from above and slam into place around him: floor, three walls, a flat roof, then the `sf_door`. Cyan light blinks on inside.
- Camera: **T1 whip** (about 0.12 s spin, 120 degrees), land on **H**, slow dolly-in 28 -> 32 mm; **A26 jolt** on each panel (0.2 / 0.3 / 0.3 / 0.5).
- Sound: whoosh on the whip, metal clang per panel, hum starts on the cyan light.
- p: `steel freezer box assembling around a white snowman on desert sand, flat roof, door with a cyan glowing edge, hero frame 3/4 view`
- video: `a whip pan lands on a desert lot, steel panels drop one by one around a snowman and lock into a box, small camera shakes on each impact`

---

### L5 · 0:18.9-0:21.4 · "Problem. Now nobody can see him."

- Shot: the freezer is a blank grey box. Builder (puzzled) with his ear pressed to the steel wall. Pull back: a plain steel block in the desert.
- Camera: **A9 close-up push** on the Builder's face (45 -> 50 mm, 20 cm closer, stop), then **A23 pull back reveal** to the box.
- Title: "PROBLEM 2" / "INVISIBLE." (the word fits at 150 px).
- Face: Builder "puzzled".
- Sound: knocking, hollow thunk.
- p: `the Builder: [lock text], ear pressed to a blank grey steel wall, puzzled face, extreme close-up, 45 mm`
- video: `slow push in on a worker pressing his ear to a steel wall, then pull back to reveal a blank steel box in the desert`

---

### L6 · 0:21.8-0:24.3 · "So you add a glass wall."

- Shot: whip to H. A tall glass pane lowers from above on a crane hook. It replaces the front steel wall. The cyan light inside now shows the snowman's silhouette.
- Camera: **T1 whip**, then **A3 glide along**: slides left to right along the front wall at 1.5 m, 35 mm, ends on the snowman through the glass at 45 mm, held 0.8 s with a creep. Keep >= 0.3 m from the frame.
- Sound: whoosh, glass slide, soft thunk, cyan hum swells.
- p: `a tall glass wall being lowered onto the front of a steel freezer, cyan glow inside, white snowman visible behind the glass, desert sun reflections as flat white shapes`
- video: `whip pan then a sideways glide along a freezer as a glass wall lowers into place, revealing a snowman inside`

---

### L7 · 0:24.7-0:29.6 · "Problem. The sun pours in, and the freezer turns into a greenhouse."

**7a · 0:24.7-0:27.3 · "The sun pours in,"**
- Shot: through the glass (camera outside, close): flat amber sun bands slide across the snowman. He sags; drips run down him. The glass fogs at the edges.
- Camera: **A9 close-up push**, 45 -> 50 mm, a creep, bands of light moving across the frame.
- Title: "PROBLEM 3" / "GREENHOUSE." (150 px).

**7b · 0:27.3-0:29.6 · "...and the freezer turns into a greenhouse."**
- Shot: a tiny `potted_plant` beside him sprouts and grows into a bush while the snowman gets smaller.
- Camera: **A8 tilt**: from the sagging head down to the plant at his feet, ends on the plant (40 mm).
- Sound: sizzle, drips, a springy "boing" as the plant grows.
- p: `inside a glass freezer, sun streaming in as flat amber bands across a melting snowman, a small potted plant growing beside him, fogged glass, 45 mm`
- video: `slow push in on a snowman behind glass as light bands slide across him and he droops, then tilt down to a plant sprouting at his feet`

---

### L8 · 0:30.1-0:35 · "So you coat the glass in mirror film. The light bounces off."

**8a · 0:30.1-0:32.2** · whip to the Builder on a ladder, squeegeeing silver film down the glass. The reflections swallow the sky, the glass goes mirror-silver.
- Camera: **T1 whip**, then **A6 over-the-shoulder** from behind the Builder, 35 mm.

**8b · 0:32.2-0:35** · a flat amber sun beam hits the mirror and bounces off at an angle, up into the sky. The camera follows the bounced beam up, then drops to H. The snowman is dry and sharp behind the mirror.
- Camera: **A22 follow a moving thing**: pans up along the reflected beam, 35 -> 28 mm, then **A23** to H.
- Sound: whoosh, squeegee squeak, a bright "ting" at the bounce.
- p: `a worker on a ladder pulling silver mirror film down a glass wall, sun beam bouncing off the mirror into the sky, flat amber shaft`
- video: `behind the shoulder of a worker applying mirror film to glass, then the camera follows a reflected sunbeam up into the sky and back down to a wide shot`

---

### L9 · 0:35.4-0:40.3 · "Problem. The freezer needs power. And the desert has no power lines."

**9a · 0:35.4-37.6** · close on the Builder's hand holding a plug; the camera pulls back along the extension cord across the sand.
**9b · 0:37.6-40.3** · high and wide: the cord runs over a dune and stops at a cut tip in the middle of nothing. A tumbleweed rolls past (this is the earned movement in the hold).
- Camera: **A23 pull back reveal** from the plug (50 -> 24 mm), rising 6 m, then **A14 creep**.
- Title: "PROBLEM 4" / "NO POWER." (170 px).
- Face: Builder "uneasy".
- Sound: wind swells; a tiny sad trombone sting (or a flat one-note "bonk").
- p: `a thick orange extension cord running across a desert dune and ending in a cut tip in the sand, a tumbleweed, high wide view, 24 mm`
- video: `pull back from a hand holding a plug, following a very long cable over a dune to its cut end, tumbleweed rolling through the foreground`

---

### L10 · 0:40.8-0:48.5 · "So you cover the roof in solar panels. The same sun that wants him melted now keeps him frozen."

**10a · 0:40.8-0:44.6 · "So you cover the roof in solar panels."**
- Shot: whip to the roof. The Builder places panel after panel, each locking with a click. A neat blue grid forms.
- Camera: **T1 whip**, **A20 high pass past a shoulder**: rises 0.8 m above the Builder's head and looks down on the roof; **A26** jolts on the clicks (0.15 each).

**10b · 0:44.6-0:48.5 · "The same sun that wants him melted now keeps him frozen."**
- Shot: tilt up to the sun disc (it gets a grumpy drawn face), a flat amber beam goes into a panel, then whip to the inside thermometer: it falls from 30 to -10 as cyan frost spreads across the snowman.
- Camera: **A8 tilt up** to the sun, **T1 whip** down to the inside thermometer, **A2 push-in** on the mercury.
- Sound: click per panel, whoosh, ice crackle, rising chime on the freeze.
- p (10b): `a cartoon sun with a grumpy drawn face above blue solar panels, flat amber beam into the panel; next frame a freezer thermometer dropping to minus 10 with cyan frost spreading on a snowman`
- video: `tilt up to a grumpy sun, whip pan down to a thermometer inside the freezer as the mercury falls and frost spreads over the snowman`

---

### L11 · 0:49-0:53.9 · "Problem. Night comes. The sun goes down, and so does the power."

- Shot: H, locked. The sun slides down behind the dunes in about 3 s. The sky flips to navy. The panels go dark. The cyan glow flickers and dies. The inside thermometer starts to climb. The first drip falls from the snowman's head.
- Camera: **A14 locked with a creep** at H, 28 mm. **T4 fade to colour** (navy `#13213C`, 0.5 s out, 0.3 s held, 0.5 s in) across the sunset. **A26** soft thud on the lights going out.
- Title: "PROBLEM 5" / "NIGHT." (190 px).
- Sound: wind drops, a power-down whine, a distant thud.
- p: `desert dusk, navy sky, a freezer with its cyan light dying, dark solar panels on the roof, the snowman starting to drip, hero frame 28 mm`
- video: `locked wide shot of a desert freezer as the sun drops behind the dunes, the sky turns navy, the cyan light flickers and goes out, a single drip falls`

---

### L12 · 0:54.3-1:00.1 · "So you add batteries. They charge all day, and run the freezer all night."

**12a · 0:54.3-0:56.6 · "So you add batteries."**
- Shot: whip to a row of four chunky batteries beside the freezer, cyan bars at zero.
- Camera: **T1 whip**, **A19 truck along** the row at 0.8 m, 35 mm.

**12b · 0:56.6-1:00.1 · "They charge all day, and run the freezer all night."**
- Shot: H locked. Time-lapse day and night: the sun passes, the cyan bars fill; moon passes, the bars drain, the freezer glow stays on the whole time. The Builder sleeps in a deck chair and snores.
- Camera: **A14 creep** at H, 28 mm. Two flat cyan arrows (in, out) over the batteries, on the words "charge" and "run".
- Sound: charging bleeps, a warm hum, a snore, wind.
- p: `row of four chunky battery boxes with cyan charge bars beside a glass freezer, the Builder asleep in a deck chair, sun and moon arcs, hero frame`
- video: `locked wide time-lapse of day and night over a desert freezer, battery bars filling then draining, the freezer glowing throughout`

---

### L13 · 1:00.5-1:03.4 · "Problem. A sandstorm buries the whole thing."

- Shot: low at the dune line, a wall of sand rolls in. It hits, the screen goes orange. The aftermath: a mound with one solar panel tip sticking out.
- Camera: **A16 look back** (the camera turns to see the wall), **A26 big shake** (0.7), **T1 whip** with the wind (spin) as the wall hits, land on the buried mound, 24 mm, **A14 creep**.
- Title: "PROBLEM 6" / "SANDSTORM." (140 px).
- Face: Builder holding his hat, "shocked".
- Sound: rising wind roar, a hard whoosh on the hit, then silence.
- p: `a huge orange sandstorm wall rolling over a desert lot, low angle, faceted flat shapes; next frame a sand mound burying a freezer with one panel corner sticking out`
- video: `low camera, a wall of sand sweeps in and engulfs the scene, then the camera settles on a buried mound with a solar panel corner poking out`

---

### L14 · 1:03.8-1:08.3 · "So you curve the roof, and the sand slides right over."

- Shot: whip to H. The Builder digs out the freezer. A new curved dome roof rolls over the top and locks on. A second small sand gust arrives and slides up the curve and over, flowing down the back like water.
- Camera: **T1 whip**, **A4 crane up and back** on the roof building, then **A22 follow a moving thing**: follow the sand stream up the dome and over, 35 -> 28 mm, landing on H.
- Sound: shovel scrapes, a roof roll-on clunk, a swishy sand slide.
- p: `curved dome roof on a glass freezer with solar panels, a stream of orange sand sliding up and over the curve, Builder shovelling, hero frame`
- video: `camera rises up and back as a curved roof locks on, then follows a stream of sand sliding up the dome and over the top`

---

### L15 · 1:08.7-1:10.8 · "Problem. He has no face."

- Shot: extreme close-up of the blank white head behind the glass. Nothing there. He stares straight at the lens. A puff of cyan breath. Hold 1.4 s (earned: the joke).
- Camera: **A9 close-up push**, 45 -> 50 mm, stop, with a 3 cm creep.
- Title: "PROBLEM 7" / "NO FACE." (170 px).
- Sound: low boom on the slam, dead silence under it, one single drip.
- p: `extreme close-up of a blank smooth white snowball head behind glass, no eyes, no mouth, no nose, cyan cold breath puff, 50 mm`
- video: `slow push in on a blank white snowman head behind glass, almost still, a puff of cold breath`

---

### L16 · 1:11.2-1:16.5 · "So you give him stone eyes, a carrot nose, and a tiny scarf."

Three beats, one move.
- 16a (1:11.2-1:13) **stone eyes**: **A2 push-in** on the eye line, two stones press in, then a stone mouth arc forms.
- 16b (1:13-1:14.8) **carrot nose**: **A3 glide** down to the nose. The carrot is pushed in with a "thunk" (**A26** 0.3).
- 16c (1:14.8-1:16.5) **tiny scarf**: **A23 pull back** to the full figure as the scarf is tied; he smiles.
- Face: snowman "smile" (stone eyes, stone mouth, orange carrot).
- Sound: three stone clicks, carrot thunk, a soft chime on the smile.
- p: `a white snowman with two round dark stone eyes, a curved stone smile, an orange carrot nose and a tiny red scarf, inside a glass freezer, cyan glow, portrait`
- video: `push in on a blank snowman face as stone eyes press in, glide down to a carrot being pushed in, pull back to show him smiling with a tiny scarf`

---

### L17 · 1:17-1:20.3 · "Problem. A camel tries to eat the carrot."

- Shot: the Builder opens the freezer door and steps back to admire him. Over his shoulder, a camel's head slides in from the right and chomps the carrot tip. The snowman's face goes "shocked". Stone eyes, round O mouth.
- Camera: **A6 over-the-shoulder** behind the Builder, 40 mm, then the camel head enters frame, **A10 spin whip** to the snowman's shocked face; **A26 jolt** on the chomp (0.4).
- Title: "PROBLEM 8" / "CAMEL." (190 px).
- Face: camel "bored" chewing, snowman "shocked", Builder "shocked".
- Sound: whoosh, a wet crunch, the Builder's gasp.
- p: `over-the-shoulder behind the Builder, a tan camel head with heavy eyelids leaning in and biting the tip of a carrot nose, a shocked snowman face with stone eyes, freezer door open`
- video: `over the shoulder of a worker, a camel's head slides in and bites a snowman's carrot, a quick whip to the snowman's shocked face`

---

### L18 · 1:20.7-1:24 · "So you swap it for a plastic one."

- Shot: top-down on the Builder's hand pressing a glossy plastic carrot (a small tag on it, no text) into the snowman's face. The camera looks back: the camel sniffs, chews, spits out a small orange bit, wrinkles its lips ("skeptical") and walks off. The snowman is smiling again.
- Camera: **A1 top-down insert**, 40 mm, **A16 look back** to the camel, then **A23** to H.
- Sound: plastic squeak, a "ptoo" and a sad camel groan.
- p: `top-down on a hand pressing a glossy plastic orange carrot into a snowman's face; next frame a skeptical camel walking away across sand`
- video: `top-down on a hand swapping a carrot, then the camera swings to a camel sniffing it and walking off disgusted`

---

### L19 · 1:24.4-1:29.3 · "Now he's frozen, visible, shaded, powered, sandproof, and he has a face."

One move, six nouns, each on screen in its second.
- "frozen" the giant thermometer at the base reading -10.
- "visible" the glass wall.
- "shaded" the mirror film glint.
- "powered" the solar panels.
- "sandproof" the curved roof.
- "he has a face" tilt down to the smiling snowman.
- Camera: **A19 truck along** the front at ground level (left to right), 35 mm, then **A20 rise** over the roof, then **A8 tilt down** to the face 0.5 s before "face" (about 1:28.4). Chain, no whips.
- Each noun gets a tiny ink tick mark (flat check mark, no text) that pops at its word.
- Sound: a "ding" per tick, rising pitch, a final chord on the face.
- p: `a finished desert freezer with a curved roof, solar panels, mirror-film glass, a giant thermometer at minus ten, a smiling snowman visible inside, side view, 35 mm`
- video: `smooth sideways truck along a finished glass freezer, then rising over the curved solar roof and tilting down to a smiling snowman`

---

### L20 · 1:29.8-1:33.4 · "Congratulations. You built the coolest guy in the desert."

- Shot: close on the snowman's face (smile, scarf), cold breath. The Builder's thumbs-up reflected in the glass. On "guy" the snowman winks (a drawn 'smile' variant). Confetti of snow flakes.
- Camera: **A24 look into the lens**: 50 mm close, stop. Then **T7 reverse of the opening**: crane down, top-down on the thermometer, landing on frame 0.
- Title: set-up "CONGRATULATIONS" (96 px), payoff "COOL." (190 px) slams on "coolest" (1:31.4).
- Sound: a soft victory chime, a wind-down, loop-clean wind bed.
- p: `close portrait of a smiling snowman with stone eyes, plastic carrot nose and tiny red scarf, cyan cold breath, a worker's thumbs-up reflected in glass, confetti of snowflakes, 50 mm`
- video: `close portrait of a smiling snowman looking into the lens, then the camera lifts and swoops down to a thermometer in the sand`

---

## 6. ElevenLabs

Use `vo_elevenlabs.txt`. Notes:
- **Voice:** calm documentary narrator, slightly dry humour, mid-low pitch, about 145 wpm. The kit's own note: "short declarative lines".
- **Model:** Multilingual v2 or Turbo v2.5 (they support the `<break>` tags). With v3, delete the tags and use `[pause]` or just punctuation.
- **Settings:** stability about 50, similarity 75, style 0-10, speaker boost on, speed 1.0.
- **Length target:** 1:30-1:36. If it runs long, set speed 1.05; if short, lengthen the breaks after "Problem."
- **Delivery tips:** say "Problem." flat and a little deadpan, then pause. Say "So you..." with energy. Slightly warmer on "Congratulations."
- Export an mp3 to `code/data/vo_elevenlabs.mp3`, then `python3 scripts/vo_prepare.py`.

## 7. Estimated timeline

| Line | Start | VO |
|---|---|---|
| 1 | 0:00 | It's forty-five degrees... |
| 2 | 0:07.4 | Step one... |
| 3 | 0:12.3 | Problem (puddle) |
| 4 | 0:15.6 | freezer |
| 5 | 0:18.9 | Problem (invisible) |
| 6 | 0:21.8 | glass |
| 7 | 0:24.7 | Problem (greenhouse) |
| 8 | 0:30.1 | mirror film |
| 9 | 0:35.4 | Problem (power) |
| 10 | 0:40.8 | solar panels |
| 11 | 0:49.0 | Problem (night) |
| 12 | 0:54.3 | batteries |
| 13 | 1:00.5 | Problem (sandstorm) |
| 14 | 1:03.8 | curved roof |
| 15 | 1:08.7 | Problem (no face) |
| 16 | 1:11.2 | face parts |
| 17 | 1:17.0 | Problem (camel) |
| 18 | 1:20.7 | plastic carrot |
| 19 | 1:24.4 | the checklist |
| 20 | 1:29.8 | Congratulations |

## 8. Checks before rendering (from the kit's `08_CHECKS.md`)

- `node scripts/probe.mjs 0 <len> 0.0333 out/p.jsonl --rebundle`: the camera never clips the glass wall, the roof or the Builder's head.
- `node scripts/probe.mjs 0 <len> 0.1 out/l.jsonl --limbs`: the Builder's arms stay outside his body in every reach (the plug, the ladder, the carrot).
- `npx tsx scripts/holds.ts`: only holds you meant (L1 payoff, L15 face), each <= 1.8 s.
- `npx tsx scripts/gate.ts`: no head in the top 240 px, no feet in the bottom 420 px.
- Stills at every beat (`stills.mjs ... --scale 0.5`).
- Glass and mirror film: offset every pane by >= 8 mm from its frame (z-fighting).
- Watch the loop seam: frame 0 must match the last frame.
- Every noun in its second; no dead air over 0.8 s without an action.

---

## 9. VO text (plain)

```text
It's forty-five degrees in the desert. You want a snowman. And he's going to live here forever.
Step one. Build him. You truck in ten tonnes of snow.
Problem. In twenty minutes, he's a puddle.
So you build a freezer around him.
Problem. Now nobody can see him.
So you add a glass wall.
Problem. The sun pours in, and the freezer turns into a greenhouse.
So you coat the glass in mirror film. The light bounces off.
Problem. The freezer needs power. And the desert has no power lines.
So you cover the roof in solar panels. The same sun that wants him melted now keeps him frozen.
Problem. Night comes. The sun goes down, and so does the power.
So you add batteries. They charge all day, and run the freezer all night.
Problem. A sandstorm buries the whole thing.
So you curve the roof, and the sand slides right over.
Problem. He has no face.
So you give him stone eyes, a carrot nose, and a tiny scarf.
Problem. A camel tries to eat the carrot.
So you swap it for a plastic one.
Now he's frozen, visible, shaded, powered, sandproof, and he has a face.
Congratulations. You built the coolest guy in the desert.
```

## 10. VO text for ElevenLabs (with pause tags)

```text
It's forty-five degrees in the desert. <break time="0.3s" /> You want a snowman. <break time="0.25s" /> And he's going to live here forever. <break time="0.5s" />

Step one. Build him. <break time="0.2s" /> You truck in ten tonnes of snow. <break time="0.5s" />

Problem. <break time="0.35s" /> In twenty minutes, he's a puddle. <break time="0.5s" />

So you build a freezer around him. <break time="0.5s" />

Problem. <break time="0.35s" /> Now nobody can see him. <break time="0.5s" />

So you add a glass wall. <break time="0.5s" />

Problem. <break time="0.35s" /> The sun pours in, <break time="0.2s" /> and the freezer turns into a greenhouse. <break time="0.5s" />

So you coat the glass in mirror film. <break time="0.25s" /> The light bounces off. <break time="0.5s" />

Problem. <break time="0.35s" /> The freezer needs power. <break time="0.25s" /> And the desert has no power lines. <break time="0.5s" />

So you cover the roof in solar panels. <break time="0.3s" /> The same sun that wants him melted <break time="0.15s" /> now keeps him frozen. <break time="0.5s" />

Problem. <break time="0.35s" /> Night comes. <break time="0.2s" /> The sun goes down, <break time="0.15s" /> and so does the power. <break time="0.5s" />

So you add batteries. <break time="0.25s" /> They charge all day, <break time="0.15s" /> and run the freezer all night. <break time="0.5s" />

Problem. <break time="0.35s" /> A sandstorm buries the whole thing. <break time="0.5s" />

So you curve the roof, <break time="0.15s" /> and the sand slides right over. <break time="0.5s" />

Problem. <break time="0.35s" /> He has no face. <break time="0.5s" />

So you give him stone eyes, <break time="0.2s" /> a carrot nose, <break time="0.2s" /> and a tiny scarf. <break time="0.5s" />

Problem. <break time="0.35s" /> A camel tries to eat the carrot. <break time="0.5s" />

So you swap it for a plastic one. <break time="0.5s" />

Now he's frozen, <break time="0.1s" /> visible, <break time="0.1s" /> shaded, <break time="0.1s" /> powered, <break time="0.1s" /> sandproof, <break time="0.1s" /> and he has a face. <break time="0.7s" />

Congratulations. <break time="0.4s" /> You built the coolest guy in the desert.
```
