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

## 5. Shot list: per VO line (animation, camera, lighting, sound, prompts)

**How to read each block**
- **ANIMATION** is the script of what moves, beat by beat, with estimated times.
- **CAMERA** gives angle, height, lens, the move (kit row number from `CAMERA_AND_TRANSITIONS.md`: A1-A26 moves, T1-T7 transitions) and speed.
- **LIGHTING** gives key, fill, accent and how the light changes during the shot.
- **TITLE / TRANSITION / SOUND** are the overlay and audio cues.
- **PROMPT** is the image prompt (append after STYLE + PALETTE + the lighting line below). **VIDEO** is the plain-language motion prompt.

### 5.0 Lighting bible (applies to every shot unless a block says otherwise)

| Item | Rule |
|---|---|
| **Key (the sun)** | One warm-white sun `#FFF1D0`, upper left, about 40 degrees up, the same direction in every day shot. Shadows fall to the lower right. Never move it between shots; only L3 (time-lapse), L11 and L12 (sunset, night) move it on purpose. |
| **Bands** | Two flat bands: lit and shade. Sand `#E8C27A` lit / `#C99A55` shade. Snow `#F4F8FB` / `#CFE0EE`. No soft gradients on surfaces. Shadows are hard flat shapes. |
| **Fill** | A cool sky fill, so shade areas lean slightly blue-violet, not black. Fill is about half the key. |
| **Accent** | Cyan `#7FE3F0` flat glow discs and light pools. It appears for the first time in L4 (the freezer light), so cyan means "cold is here". Amber appears only as the sun's beams, the thermometer's mercury and the sun disc. |
| **Face light** | Faces stay bright and readable in every shot, including backlit ones. Add a small cool rim on the Builder when he is in shade. |
| **Colour temperature** | One per scene: DAY = warm key + cool fill. NIGHT = navy `#13213C` key, no warm fill, cyan accent only. Never mix them in one shot, except the dusk cross-fade in L11. |
| **Glass and mirror** | Glass shows flat white reflection shapes (no gradients). Mirror film reflects the sky as one flat band. Their glow discs fade out when near the lens. |
| **Light FX** | Sun beams are flat amber shafts with hard edges. Heat shimmer is a faint wobble, never a blur. Dust specks catch the key. |

Add this one line to every prompt: **LIGHT:** `hard warm sun from the upper left at 40 degrees, two flat tone bands, hard flat cast shadows to the lower right, cool blue-violet fill in the shade`.

---

### L1 · 0:00-0:07 · "It's forty-five degrees in the desert. You want a snowman. And he's going to live here forever."

**Shot 1a · 0:00-0:02.6 · "It's forty-five degrees in the desert."**
- ANIMATION:
  - 0:00 Frame 0. A giant glass thermometer stands in the sand. The mercury sits at the top mark.
  - 0:00-0:02.6 Heat shimmer lines rise off the sand. Grains skitter across the frame. The mercury jiggles once as if it is boiling.
  - 0:00.9 The title slams over it (see below).
- CAMERA: **A1 top-down insert.** Straight down (pitch -89), 0.5 m above the thermometer top, 40 mm. A slow drift of 6 cm/s to the right so the 2.6 s hold is not dead.
- LIGHTING: noon, sun almost overhead, so the thermometer's shadow is a short hard band to the lower right. Two sand bands. The mercury is the only amber glow, a flat bar. No cyan anywhere.
- TITLE: set-up (96 px) "A SNOWMAN IN THE DESERT", payoff (190 px) "45°" slams on "forty-five" (about 0:00.9) and holds 1.3 s.
- SOUND: dry wind bed starts. A low boom on the slam.
- PROMPT: `top-down view of a giant glass thermometer standing in sand, amber mercury at the very top, a short hard shadow to the lower right, heat shimmer lines, 0.5 m above`
- VIDEO: `slow top-down drift over a thermometer in sand, heat haze wobbling, almost still`

**Shot 1b · 0:02.6-0:06.9 · "You want a snowman. And he's going to live here forever."**
- ANIMATION:
  - 0:02.6 The thermometer slides down out of frame as the camera rises.
  - 0:03.4 The Builder walks into frame from the right and stops beside a painted X-circle on the sand. A shovel leans in the sand next to it.
  - 0:04.2 "snowman": he sweeps one hand over the circle, drawing the outline of a snowman in the air.
  - 0:05.5 "forever": he jams the shovel into the sand, hands on hips. His face goes from "calm" to a determined "smile".
  - 0:06.4 He holds the pose for the last 0.5 s while the camera creeps.
- CAMERA: **A4 crane up and back.** Rises 4 m while pulling back about 5 m, lens 50 -> 28 mm, tilting from straight down to a 3/4 view. Arrives on **H** (the hero frame) at 0:06.4 with `stop` and a 4 cm creep.
- LIGHTING: day key from the upper left stays fixed while the camera moves, so the Builder's long shadow swings across the X-circle as the angle changes. Sky haze `#F7E3B5` as a flat band at the horizon.
- SOUND: wind widens. A shovel "thunk" on "forever".
- PROMPT: `the Builder: [lock text], standing on a flat desert lot, hands on hips beside a painted circle on the sand, shovel stuck in the sand, faceted dunes behind, hero frame, 3/4 view from 3 m up, wide 28 mm`
- VIDEO: `crane up and back from a thermometer in the sand to reveal a stocky worker in a hard hat standing in a wide empty desert lot`

---

### L2 · 0:07-0:12 · "Step one. Build him. You truck in ten tonnes of snow."

**Shot 2a · 0:07.4-0:09.8 · "Step one. Build him."**
- ANIMATION:
  - 0:07.4 The Builder drops to a crouch and rolls a small snowball across the sand. It grows. He rolls a second and a third.
  - 0:08.8 He stacks them: large, medium, small. The stack wobbles, then settles. No face, no arms.
- CAMERA: **A5 descend and push in.** Starts at H height and lowers to 0.9 m, 35 mm, 3/4 front, ends on the stack at 40 mm.
- LIGHTING: day key. The snow's lit band is bright white, its shade band is `#CFE0EE` with a hint of violet. The Builder's shadow falls across the snow ball in a hard shape.
- SOUND: crunchy snow rolls. A soft thud on each ball.

**Shot 2b · 0:09.8-0:11.9 · "You truck in ten tonnes of snow."**
- ANIMATION:
  - 0:09.8 A boxy dump truck backs into frame from the left, beeping.
  - 0:10.5 The bed rises. A huge pile of snow pours out beside the snowman. The pile ends taller than the Builder.
  - 0:11.3 The Builder, in the foreground, wipes his brow, "uneasy" about the pile.
- CAMERA: **A22 follow a moving thing.** Low (0.8 m), 35 mm, tracks behind the truck as it reverses, then **A23 pull back reveal** to the pile and the Builder at 36 mm. **A26** jolt (0.4) when the bed hits its stop.
- LIGHTING: the truck throws a long hard shadow onto the sand. Snow dust specks fall through the sun and flash as white points.
- SOUND: reversing beeper, hydraulic whine, a heavy whump of snow.
- PROMPT: `a boxy dump truck tipping a huge pile of white snow onto desert sand, the Builder small beside it, a three-ball snowman standing behind, low angle, 35 mm`
- VIDEO: `camera tracks low behind a reversing dump truck as the bed tips and snow pours onto the sand`

---

### L3 · 0:12.3-0:15.2 · "Problem. In twenty minutes, he's a puddle."

- ANIMATION:
  - 0:12.3 The snowman stands whole in full sun. The sun disc races across the sky in a flat arc (3 s for "twenty minutes").
  - 0:13.0 His head sags, the middle ball bulges. Drips run down.
  - 0:14.2 The top ball slides off with a plop. The middle ball slumps.
  - 0:14.8 End: a round puddle with the twig arms floating in it and a small orange sand ring around it. The Builder's boot steps into the edge of the frame.
- CAMERA: **A14 locked with a creep.** Knee height (0.6 m), 24 mm, straight-on, drifting 8 cm/s toward the snowman. **A26** impact jolt (0.5) on the plop.
- LIGHTING: the sun moves, so the shadow swings from the left to the right across the sand during the time-lapse. The snow's lit band shrinks as it melts. The puddle is a flat pale blue disc with one white glint shape.
- TITLE: set-up "PROBLEM 1" (96 px), payoff "PUDDLE." (190 px), slams on "Problem" (0:12.3).
- SOUND: boom on the slam, drip drops, a sizzle, a plop.
- PROMPT: `a three-sphere white snowman melting in hard desert sun, top ball sliding off, puddle on orange sand, knee-height low angle, 24 mm`
- VIDEO: `fast time-lapse, the sun races across the sky while a snowman melts into a puddle, camera nearly still at knee height`

---

### L4 · 0:15.6-0:18.5 · "So you build a freezer around him."

- ANIMATION:
  - 0:15.6 A whip lands on H. A fresh snowman stands on the X (rebuilt, no face).
  - 0:16.0 Steel panels drop from above, one at a time: floor (0:16.0), back wall (0:16.4), two side walls (0:16.7), roof (0:17.1). Each bounces once.
  - 0:17.6 The door slides in. A cyan light blinks on inside. The first cyan in the film.
  - 0:18.1 The box stands complete and humming.
- CAMERA: **T1 whip** (0.12 s spin, 120 degrees) landing on **H** at 28 mm, then a slow dolly-in to 32 mm. **A26** jolts on each panel (0.2, 0.3, 0.3, 0.5).
- LIGHTING: day key. The steel panels have a lit and a shade band, and cast hard shadows onto the sand. Once the door closes, a cyan glow disc and a flat cyan pool appear on the sand in front of the door.
- SOUND: whoosh on the whip, a metal clang per panel, a rising hum on the cyan light.
- PROMPT: `steel freezer box assembling around a white snowman on desert sand, flat roof, door with a cyan glowing edge, flat cyan glow pool on the sand, hero frame 3/4 view`
- VIDEO: `whip pan lands on a desert lot, steel panels drop one by one around a snowman and lock into a box, small shakes on each impact`

---

### L5 · 0:18.9-0:21.4 · "Problem. Now nobody can see him."

- ANIMATION:
  - 0:18.9 Close on the Builder's face pressed sideways against the steel wall, one ear to it, "puzzled". He knocks twice with a knuckle.
  - 0:20.0 Pull back: it is a plain grey box with a small cyan seam under the door, and nothing else to see.
  - 0:20.6 He shrugs.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, 20 cm closer, stop at 0:19.8. Then **A23 pull back reveal** to H at 28 mm.
- LIGHTING: the Builder's face is in the box's shadow, so use a cool rim light from the sky fill and keep his face readable. The steel wall is flat grey with a single lit band.
- TITLE: set-up "PROBLEM 2" (96 px), payoff "INVISIBLE." (150 px so it fits).
- SOUND: two hollow knocks, a boom on the slam.
- PROMPT: `the Builder: [lock text], ear pressed to a blank grey steel wall, puzzled face, extreme close-up, 45 mm, cool blue rim light on his cheek`
- VIDEO: `slow push in on a worker pressing his ear to a steel wall, then pull back to reveal a blank steel box in the desert`

---

### L6 · 0:21.8-0:24.3 · "So you add a glass wall."

- ANIMATION:
  - 0:21.8 Whip. A crane hook lowers a tall glass pane in front of the box.
  - 0:22.6 The Builder guides it with both hands. The pane clicks into the front, replacing the steel.
  - 0:23.4 The cyan glow inside now shows a white snowman silhouette. The camera ends on him through the glass.
- CAMERA: **T1 whip**, then **A3 glide along**: slides left to right along the front at 1.5 m, 35 mm, ending on the snowman at 45 mm with a creep for 0.8 s. Stay at least 0.3 m from the frame.
- LIGHTING: the glass reflects flat white shapes (sky band, a cloud shape). The snowman inside is lit only by cyan, so he reads white-blue, with a cool shade band. The sun's reflection is a flat white diamond.
- SOUND: whoosh, a glass slide, a soft thunk, a hum swell.
- PROMPT: `a tall glass wall being lowered onto the front of a steel freezer, cyan glow inside, white snowman silhouette behind the glass, flat white reflection shapes on the glass`
- VIDEO: `whip pan then a sideways glide along a freezer as a glass wall lowers into place, revealing a snowman inside`

---

### L7 · 0:24.7-0:29.6 · "Problem. The sun pours in, and the freezer turns into a greenhouse."

**Shot 7a · 0:24.7-0:27.3 · "Problem. The sun pours in,"**
- ANIMATION:
  - 0:24.7 Close behind the glass. Flat amber sun bands slide across the snowman from the upper left.
  - 0:25.6 He sags. Drips run down him. The cyan glow flickers weaker.
  - 0:26.6 The glass fogs at the corners.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, a slow creep, the amber bands moving across the frame.
- LIGHTING: the key is now streaming through glass: 2-3 flat amber shafts with hard edges, moving slowly. The cyan fades as the amber bands take over.
- TITLE: set-up "PROBLEM 3" (96 px), payoff "GREENHOUSE." (150 px).

**Shot 7b · 0:27.3-0:29.6 · "and the freezer turns into a greenhouse."**
- ANIMATION:
  - 0:27.3 The camera slides down. A tiny `potted_plant` beside the snowman's base sprouts: stem, two leaves, then a flower.
  - 0:28.4 The plant doubles in size while the snowman shrinks a ball.
  - 0:29.2 The glass fog sets in.
- CAMERA: **A8 tilt down** from the sagging head to the plant, 40 mm, ends on the plant.
- LIGHTING: warm amber fills the freezer. The plant is lit green-yellow with a hard shade band.
- SOUND: sizzle, drips, a springy "boing" as the plant grows.
- PROMPT: `inside a glass freezer, sun streaming in as flat amber bands across a melting snowman, a small potted plant growing beside him, fogged glass, 45 mm`
- VIDEO: `slow push in on a snowman behind glass as amber light bands slide across him and he droops, then tilt down to a plant sprouting at his feet`

---

### L8 · 0:30.1-0:35.0 · "So you coat the glass in mirror film. The light bounces off."

**Shot 8a · 0:30.1-0:32.2 · "So you coat the glass in mirror film."**
- ANIMATION:
  - 0:30.1 Whip. The Builder is on a ladder pulling a roll of silver film down the glass with a squeegee.
  - 0:31.0 Where the film goes, the glass turns a flat mirror-silver and shows the sky as one band.
  - 0:31.8 He finishes the last strip and slaps the squeegee against his palm.
- CAMERA: **T1 whip**, then **A6 over-the-shoulder**: behind and above his shoulder, 35 mm, a 5 cm/s creep.
- LIGHTING: the mirror film catches the key as a flat white-gold diamond. His face is in shade with a cool rim.

**Shot 8b · 0:32.2-0:35.0 · "The light bounces off."**
- ANIMATION:
  - 0:32.2 A flat amber beam hits the mirror and bounces off at an angle, up into the sky.
  - 0:33.0 Inside, the snowman straightens up and the drips stop. The cyan glow returns.
  - 0:34.0 The camera lands on H, with the beam still leaving.
- CAMERA: **A22 follow a moving thing**: pans up along the reflected beam, 35 -> 28 mm, then **A23 pull back** to H.
- LIGHTING: the beam is one hard flat amber shaft. The inside shifts from amber back to cyan. The sky stays haze.
- SOUND: whoosh, squeegee squeak, a bright "ting" at the bounce.
- PROMPT: `a worker on a ladder pulling silver mirror film down a glass wall, sun beam bouncing off the mirror into the sky as a flat amber shaft`
- VIDEO: `behind the shoulder of a worker applying mirror film to glass, then the camera follows a reflected sunbeam up into the sky and back down to a wide shot`

---

### L9 · 0:35.4-0:40.3 · "Problem. The freezer needs power. And the desert has no power lines."

**Shot 9a · 0:35.4-0:37.6 · "Problem. The freezer needs power."**
- ANIMATION:
  - 0:35.4 Close on the Builder's hand holding a three-prong plug at the freezer's socket. He pushes it in. Nothing happens. The cyan light flickers.
  - 0:36.8 The cord starts to slide backward out of his hand as the camera pulls back.
- CAMERA: **A23 pull back reveal**, 50 -> 24 mm, rising 6 m over 2 s, following the cord.
- LIGHTING: day key. The plug and the cord are orange against the sand. The cyan glow stutters.
- TITLE: set-up "PROBLEM 4" (96 px), payoff "NO POWER." (170 px).

**Shot 9b · 0:37.6-0:40.3 · "And the desert has no power lines."**
- ANIMATION:
  - 0:37.6 High and wide. The cord runs over a dune and stops at a cut tip in the middle of nothing.
  - 0:38.6 A tumbleweed rolls through the foreground. A tiny puff of sand at the cord end.
  - 0:39.6 The Builder, small in the frame, scratches his head under the hard hat ("uneasy").
- CAMERA: **A14 locked with a creep**, 24 mm, high angle (6 m), 6 cm/s drift. The tumbleweed is the earned movement.
- LIGHTING: day key, long dune shadows. The horizon band is hazy.
- SOUND: wind swells, a flat one-note "bonk".
- PROMPT: `a thick orange extension cord running across a desert dune and ending in a cut tip in the sand, a tumbleweed, high wide view, 24 mm`
- VIDEO: `pull back from a hand holding a plug, following a very long cable over a dune to its cut end, a tumbleweed rolling through the foreground`

---

### L10 · 0:40.8-0:48.5 · "So you cover the roof in solar panels. The same sun that wants him melted now keeps him frozen."

**Shot 10a · 0:40.8-0:44.6 · "So you cover the roof in solar panels."**
- ANIMATION:
  - 0:40.8 Whip to the Builder on the flat roof. He sets a panel down. Click.
  - 0:41.4-0:43.8 Five more panels click in, in a neat blue grid.
  - 0:44.2 He steps back with a thumbs-up.
- CAMERA: **T1 whip**, then **A20 high pass past a shoulder**: rises to 0.8 m over his head and looks down, 32 mm. **A26** jolts (0.15) on each click.
- LIGHTING: the panels are `#2C4A7A`, with a lit band and a flat white glint diamond on each. The key shadow of each panel is a hard band on the roof.

**Shot 10b · 0:44.6-0:48.5 · "The same sun that wants him melted now keeps him frozen."**
- ANIMATION:
  - 0:44.6 Tilt up to the sun disc. It has a grumpy drawn face.
  - 0:45.6 A flat amber beam goes into a panel. The grumpy face turns to "shocked" as it realises.
  - 0:46.4 Whip down to the inside thermometer: the mercury drops from +30 to -10 in 1.2 s.
  - 0:47.6 Cyan frost spreads over the snowman's surface; a puff of cold breath.
- CAMERA: **A8 tilt up** to the sun, 24 mm. **T1 whip** down to the inside thermometer. **A2 push-in** on the mercury, 50 mm, stop.
- LIGHTING: the sun disc is the only amber. The amber beam turns cyan as it passes through the panel: that colour change is the joke. The freezer inside is deep cyan with white sparkle points.
- SOUND: click per panel, whoosh, ice crackle, a rising chime on the freeze.
- PROMPT: `a cartoon sun with a grumpy drawn face above blue solar panels, flat amber beam into the panel; next frame a freezer thermometer dropping to minus 10, cyan frost spreading on a snowman`
- VIDEO: `tilt up to a grumpy sun, whip pan down to a thermometer inside the freezer as the mercury falls and frost spreads over the snowman`

---

### L11 · 0:49.0-0:53.9 · "Problem. Night comes. The sun goes down, and so does the power."

- ANIMATION:
  - 0:49.0 H, locked. The sun slides down toward the dunes.
  - 0:50.4 It touches the horizon. The sky bands shift from haze to orange to violet.
  - 0:51.4 The panels go dark. The cyan glow flickers three times and dies.
  - 0:52.4 Full navy night. The inside thermometer starts climbing. First drip from the snowman's head.
- CAMERA: **A14 locked with a creep** at H, 28 mm, 4 cm/s. **T4 fade to colour** (navy `#13213C`): out 0:51.2-0:51.7, held 0.3 s, back in 0:52.0-0:52.5.
- LIGHTING: this is the one scene where light changes colour temperature: DAY -> DUSK -> NIGHT. Key goes from warm white to a low orange, then to a cold navy moon key from the upper left, with no warm fill. The cyan glow is the only accent and it dies. Shadows lengthen, then disappear.
- TITLE: set-up "PROBLEM 5" (96 px), payoff "NIGHT." (190 px).
- SOUND: wind drops, a power-down whine, a soft thud when the lights go out.
- PROMPT: `desert dusk to night, navy sky, a glass freezer with its cyan light dying, dark solar panels, the snowman starting to drip, hero frame 28 mm`
- VIDEO: `locked wide shot of a desert freezer as the sun drops behind the dunes, the sky turns navy, the cyan light flickers and goes out, a single drip falls`

---

### L12 · 0:54.3-1:00.1 · "So you add batteries. They charge all day, and run the freezer all night."

**Shot 12a · 0:54.3-0:56.6 · "So you add batteries."**
- ANIMATION:
  - 0:54.3 Whip. Four chunky battery boxes sit in a row beside the freezer, their cyan bars at zero.
  - 0:55.4 The Builder wheels in a fifth on a trolley and slots it in. Its bars flash once.
- CAMERA: **T1 whip**, then **A19 truck along** the row at 0.8 m, 35 mm, 25 cm/s.
- LIGHTING: night key still on, the battery bars are the only cyan, each a flat glowing bar with a small floor pool.

**Shot 12b · 0:56.6-1:00.1 · "They charge all day, and run the freezer all night."**
- ANIMATION:
  - 0:56.6 H, locked. Time-lapse: dawn, sun arcs overhead, the battery bars fill with a cyan "rise". A flat cyan arrow "IN" (no text, just an arrow) shows on "charge".
  - 0:58.4 Sunset, moon arcs. The bars drain while the freezer glow stays on. A flat cyan arrow "OUT" on "run".
  - 0:59.4 The Builder sleeps in a deck chair and snores, a "z" bubble.
- CAMERA: **A14 creep** at H, 28 mm.
- LIGHTING: a quick DAY -> NIGHT cycle. The freezer's cyan is steady the whole time. The key colour swaps warm -> navy at 0:58.2, quickly.
- SOUND: charging bleeps rising, a warm hum, a snore, wind.
- PROMPT: `row of four chunky battery boxes with cyan charge bars beside a glass freezer, the Builder asleep in a deck chair, sun and moon arcs, hero frame`
- VIDEO: `locked wide time-lapse of day and night over a desert freezer, battery bars filling then draining, the freezer glowing throughout`

---

### L13 · 1:00.5-1:03.4 · "Problem. A sandstorm buries the whole thing."

- ANIMATION:
  - 1:00.5 Low at the dune line. A wall of orange sand rolls toward the camera across the lot.
  - 1:01.4 The Builder holds his hat on, "shocked". The camera turns to see the wall (look back).
  - 1:02.0 The wall hits. The frame goes solid orange for 4-5 frames.
  - 1:02.5 The storm passes. A sand mound sits where the freezer was, with one corner of a solar panel poking out.
- CAMERA: **A16 look back**, 24 mm, 0.5 m up, a quick 90 degree pan. **A26** big shake (0.7) on the hit. **T1 whip** with the wind (spin) to land on the mound, 24 mm, **A14 creep**.
- LIGHTING: the sun is dimmed to a dull orange, and the key becomes a flat orange wash with no hard shadows (the dust blocks the sun). The sky band goes brown. After the hit, the key returns, thin and clear.
- TITLE: set-up "PROBLEM 6" (96 px), payoff "SANDSTORM." (140 px).
- SOUND: rising wind roar, a hard whoosh on the hit, then near silence and one grain trickle.
- PROMPT: `a huge orange sandstorm wall rolling over a desert lot, low angle, faceted flat shapes, dull orange light; next frame a sand mound burying a freezer with one panel corner sticking out`
- VIDEO: `low camera, a wall of sand sweeps in and engulfs the scene, then the camera settles on a buried mound with a solar panel corner poking out`

---

### L14 · 1:03.8-1:08.3 · "So you curve the roof, and the sand slides right over."

- ANIMATION:
  - 1:03.8 Whip to H. The Builder digs the freezer out with the shovel. Sand flies.
  - 1:04.6 A curved dome roof rolls on over the top like a lid and locks with a clack.
  - 1:05.6 A second gust of sand arrives. It slides up the curve and over the top, then pours down the back like water.
  - 1:07.2 The Builder gives a thumbs-up. The dome is clean.
- CAMERA: **T1 whip**, then **A4 crane up and back** at H as the roof locks, then **A22 follow a moving thing**: follows the sand stream up the dome and over, 35 -> 28 mm, landing on H.
- LIGHTING: day key returns, with a crisp lit band on the dome and a flat white glint arc along the curve. The sand stream is a lit-band orange ribbon with a violet shade band.
- SOUND: shovel scrapes, a roof roll-on clunk, a swishy sand slide.
- PROMPT: `curved dome roof on a glass freezer with solar panels, a ribbon of orange sand sliding up and over the curve, the Builder with a shovel, hero frame`
- VIDEO: `camera rises up and back as a curved roof locks on, then follows a stream of sand sliding up the dome and over the top`

---

### L15 · 1:08.7-1:10.8 · "Problem. He has no face."

- ANIMATION:
  - 1:08.7 Extreme close-up of the snowman's blank white head behind the glass. Nothing on it.
  - 1:09.4 A puff of cyan cold breath comes out of where a mouth should be.
  - 1:10.0 A single drip of condensation runs down the glass. He stays blank.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, stop at 1:09.4, then a 3 cm creep to the end. Held 1.4 s on purpose.
- LIGHTING: front-lit by the cyan glow with a soft cool shade band under the chin. No warm light at all. The head is a clean smooth white sphere.
- TITLE: set-up "PROBLEM 7" (96 px), payoff "NO FACE." (170 px).
- SOUND: a low boom on the slam, then dead silence, then one drip.
- PROMPT: `extreme close-up of a blank smooth white snowball head behind glass, no eyes, no mouth, no nose, cyan cold breath puff, cyan rim light, 50 mm`
- VIDEO: `slow push in on a blank white snowman head behind glass, almost still, a puff of cold breath`

---

### L16 · 1:11.2-1:16.5 · "So you give him stone eyes, a carrot nose, and a tiny scarf."

- ANIMATION:
  - 1:11.2 (stone eyes) The Builder's gloved fingers press two dark stones into the head. Pop. Pop. He adds a curve of small stones for a smile.
  - 1:13.0 (carrot nose) The camera slides down. A carrot is pushed in, point first, with a thunk.
  - 1:14.8 (tiny scarf) Pull back. He ties a tiny red scarf. The snowman's face lights up into a "smile".
- CAMERA: **A2 push-in** on the eye line (50 mm), then **A3 glide** down to the nose, then **A23 pull back** to a full portrait at 40 mm. One continuous move, no cuts. **A26** (0.3) on the carrot.
- LIGHTING: cyan front light. The stones are dark ink-brown with a small white glint. The carrot is the strongest colour in the shot (`#E8762B`). The red scarf is the second. Warm-vs-cold contrast on the face.
- SOUND: three stone clicks, a carrot thunk, a soft chime on the smile.
- PROMPT: `a white snowman with two round dark stone eyes, a curved stone smile, an orange carrot nose and a tiny red scarf, inside a glass freezer, cyan glow, portrait`
- VIDEO: `push in on a blank snowman face as stone eyes press in, glide down to a carrot being pushed in, pull back to show him smiling with a tiny scarf`

---

### L17 · 1:17.0-1:20.3 · "Problem. A camel tries to eat the carrot."

- ANIMATION:
  - 1:17.0 The Builder opens the freezer door and steps back to admire his work. Cold air spills out as a cyan puff.
  - 1:18.0 Over his shoulder, a camel's head slides in from the right, mouth open.
  - 1:18.8 Chomp. The carrot tip is gone. The camel chews with a bored face.
  - 1:19.4 Whip to the snowman: "shocked" face, round stone mouth, a snowflake of sweat.
- CAMERA: **A6 over-the-shoulder** behind the Builder, 40 mm. Then **A10 spin whip** to the snowman's face, 50 mm. **A26** jolt (0.4) on the chomp.
- LIGHTING: day key again. The open door spills a cyan fan of light across the sand. The camel is in the key's lit band with a strong shade band on its neck. The snowman's face stays cyan.
- TITLE: set-up "PROBLEM 8" (96 px), payoff "CAMEL." (190 px).
- SOUND: whoosh, a wet crunch, the Builder's gasp.
- PROMPT: `over-the-shoulder behind the Builder, a tan camel head with heavy eyelids leaning in and biting the tip of a carrot nose, a shocked snowman face with stone eyes, freezer door open with a cyan light spill`
- VIDEO: `over the shoulder of a worker, a camel's head slides in and bites a snowman's carrot, a quick whip to the snowman's shocked face`

---

### L18 · 1:20.7-1:24.0 · "So you swap it for a plastic one."

- ANIMATION:
  - 1:20.7 Top-down on the Builder's hand pulling out the chewed carrot. He presses in a glossy plastic carrot with a small tag.
  - 1:22.0 The camera swings to the camel. It sniffs, takes a small bite, chews, wrinkles its lips ("skeptical"), spits out an orange crumb: "ptoo".
  - 1:23.0 The camel turns and walks off. The snowman smiles again.
- CAMERA: **A1 top-down insert**, 40 mm. **A16 look back** to the camel, 40 mm. **A23** pull back to H at 28 mm.
- LIGHTING: the plastic carrot has a flat white glint diamond, the only shiny object in the film. Day key. The camel's long shadow walks away across the sand.
- SOUND: plastic squeak, a "ptoo", a sad camel groan.
- PROMPT: `top-down on a hand pressing a glossy plastic orange carrot into a snowman's face; next frame a skeptical camel walking away across sand, long shadow`
- VIDEO: `top-down on a hand swapping a carrot, then the camera swings to a camel sniffing it and walking off disgusted`

---

### L19 · 1:24.4-1:29.3 · "Now he's frozen, visible, shaded, powered, sandproof, and he has a face."

- ANIMATION (one noun per beat, each on screen in its second, each with a flat ink tick mark that pops with a ding):
  - 1:24.4 "frozen": the giant thermometer at the base reads -10.
  - 1:25.2 "visible": the glass wall catches a clean flat white reflection.
  - 1:26.0 "shaded": the mirror film flashes a silver glint.
  - 1:26.8 "powered": the roof panels, with a glint on each.
  - 1:27.6 "sandproof": the curved roof, a few grains slide off.
  - 1:28.4 "he has a face": tilt down to the smiling snowman.
- CAMERA: **A19 truck along** the front at 0.5 m, left to right, 35 mm, 40 cm/s, then **A20 rise** over the roof (1.2 m up), then **A8 tilt down** to the face 0.5 s before "face". Chained, no whips.
- LIGHTING: day key, the most "finished" look in the film. All highlights are clean flat diamonds. The face at the end is lit cyan.
- SOUND: a "ding" per tick, each a semitone higher, a final chord on the face.
- PROMPT: `a finished desert freezer with a curved roof, solar panels, mirror-film glass, a giant thermometer at minus ten, a smiling snowman visible inside, side view, 35 mm`
- VIDEO: `smooth sideways truck along a finished glass freezer, then rising over the curved solar roof and tilting down to a smiling snowman`

---

### L20 · 1:29.8-1:33.4 · "Congratulations. You built the coolest guy in the desert."

- ANIMATION:
  - 1:29.8 Close on the snowman's face: stone smile, red scarf, cold breath.
  - 1:30.8 The Builder's thumbs-up shows in the glass reflection.
  - 1:31.4 On "coolest": the snowman winks (one stone eye squashes), snow confetti falls.
  - 1:32.2 The camera lifts and swoops down to the thermometer in the sand. Frame 0.
- CAMERA: **A24 look into the lens**, 50 mm close, stop. Then **T7 reverse of the opening**: crane down and tilt to straight down (pitch -89), 28 -> 40 mm, landing exactly on frame 0.
- LIGHTING: warm key on the Builder's reflection, cyan on the face. A last sun glint on the glass. Frame 0's light must match exactly (noon, a short shadow to the lower right).
- TITLE: set-up "CONGRATULATIONS" (96 px), payoff "COOL." (190 px), slams on "coolest" (1:31.4).
- SOUND: a soft victory chime, a wind-down, a loop-clean wind bed.
- PROMPT: `close portrait of a smiling snowman with stone eyes, plastic carrot nose and tiny red scarf, cyan cold breath, a worker's thumbs-up reflected in the glass, snowflake confetti, 50 mm`
- VIDEO: `close portrait of a smiling snowman looking into the lens, then the camera lifts and swoops down to a thermometer in the sand`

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
