# How to Keep Your Houseplant Alive
Boot Crumb studio package · 1080x1920 · 60 fps · 18 VO lines, 142 words · made for YouTube Shorts

Mood: `clean` (no grain; friendly faces allowed). One continuous take that loops back to frame 0.
Times are estimates (about 2.75 words/s plus 0.3 s between lines, the pace of your last voice). After ElevenLabs, re-time everything off the real word times. At 2.4 words/s the voice would be about 59 s.
Files: this md · `vo_script.txt` · `vo_elevenlabs.txt`.

---

## 1. Format: but..., so you..., but..., so you...
Seven "But…" setbacks (L3, 5, 7, 9, 11, 13, 15), each answered by a bigger machine.

| Beat | Camera | Transition in |
|---|---|---|
| **BUT** line | tight: close-up, insert or low angle on the damage | cut in from the fix |
| **SO YOU...** line | wide: back to **hero frame H**, the new part snaps on | whip-pan (T1) |

**Hero frame H** (match frame, T6): camera 3/4 front of the window-nook table, 3.2 m back, 2.0 m up, slightly down, 28 mm. The plant pot is centred in the lower two thirds; the top 240 px stays wall (titles). The wall calendar behind the plant never changes (clue below).
**Hidden clue (background gag only, never mentioned):** the little plant tag in the pot shows a drawn cactus. It is in every wide shot.
**Hook:** frame 0 is a giant droopy leaf, shaking, with a moisture dial beside it, needle in the red. "HOW TO KEEP A PLANT ALIVE" is on screen by 0.4 s.
**Loop:** the last move swoops back to that dial and leaf. The cat has fallen asleep on the job, the needle drops back to red and the leaf droops: the last frame equals frame 0.
**No explanation of the real cause, no moral, no advice twist.**

---

## 2. Look block (paste in front of every image prompt)
**STYLE:**
> Vertical 9:16. 3D storybook toon render: flat two-tone cel shading (one lit band, one shade band, no gradients on surfaces), faceted flat-shaded sets, smooth solid 3D toon characters with simple drawn-on faces, 4 px dark ink outlines on object edges and silhouettes only, clean matte surfaces, no film grain, no photorealism, no fine repeating patterns. Warm daylight from a window at the upper left.

**PALETTE**

| Role | Hex |
|---|---|
| Wall lit / shade | `#F2E3C4` / `#D9C39A` |
| Floor / table wood lit / shade | `#B9835A` / `#8E5F3E` |
| Ink | `#2A2018` |
| Pot terracotta lit / shade | `#D9703F` / `#B3552E` |
| Sick plant | `#8FA06A` (dull) |
| Cat | `#8C8F9E` body, `#F4F0E8` belly and paws |
| Keeper (you) | `#3F7AA8` apron / `#F0C3A0` skin / `#5A3A2A` hair |
| Glass / metal | `#CFE8EE` / `#B9C2CC` |
| Water | `#6FC3E8` |
| Lamp / sun disc | `#FFE08A` |
| **Alive green, the one accent (means "it is working / alive")** | `#4CCB6A` |

The room is all warm cream and terracotta. Green appears only on healthy leaves, the mister's spray, the dial's good zone and the checklist ticks. The sick plant is dull olive; it becomes bright green only as the fixes work.

**NEGATIVE:** photo, realistic, gradient shading, film grain, text, letters, numbers, logos, watermark, thin hairline outlines, busy patterns, lens flare, vignette, anime, flat 2D vector, extra limbs, blurry subject

**Repeat in every video prompt:** nothing passes through anything; characters stay out of the top 240 px and the caption band (1440-1680 px) except in face close-ups; nothing static longer than 1.8 s.

---

## 3. Cast (rigged figures, never Sculta)
| id | Lock text | Faces |
|---|---|---|
| **keeper** ("you") | "the Keeper: soft round toon figure, blue apron over a cream shirt, messy dark-brown hair, round glasses, bare forearms, no beard" | hopeful, worried, deadpan, proud |
| **cat** | "the Cat: round grey toon cat with a white belly and paws, tall ears, half-lidded eyes, long tail" | sly, drinking, bored, smug, asleep |
| **plant** | "the Plant: leafy toon plant in a terracotta pot with a tiny drawn face on the pot, six broad leaves" | droopy, soggy, thirsty, singed, perky |

## 4. Build list
**New with Sculta (things only):** `nook` place (window upper left, table, wall calendar, shelf); `plant_pot` (cactus tag in it); `dial_gauge`; `watering_can`; `fish_tank_pot` (water + two fish); `drain_pump` (pipe, tank, tubes); `drip_clock` (clock with a dripping spout); `cat_fountain`; `glass_dome`; `hanging_lamp` (with melt-proof leaf scorch FX); `rail_sun` (two rails, cart, big sun disc on a stand); `mister`; `cat_gate`; `cooler_lamp`.
**FX (engine):** water drops, splash rings, steam, spray, sun rays, checklist ticks, dust specks.

## 5. Shot list
**ANIMATION** = what moves with estimated times. **CAMERA** = angle, height, lens, move (kit row), speed. **LIGHTING / TITLE / SOUND / PROMPT / VIDEO** as in the last package.

### 5.0 Lighting bible
| Item | Rule |
|---|---|
| Key | warm window daylight `#FFF1D0`, upper left, 45 degrees; hard flat shadows lower right |
| Bands | two flat bands: lit and shade; no soft gradients |
| Fill | cool cream-blue, about half the key |
| Accent | alive green `#4CCB6A` (flat), only on health |
| Lamps | the lamp and the sun disc are flat `#FFE08A` discs with flat rays; the cooler lamp is pale blue-white |
| Time | one daylight state all film; the lamp and sun add flat warm light pools only |
Add to every prompt: **LIGHT:** `warm window daylight from the upper left at 45 degrees, two flat tone bands, hard flat shadows to the lower right, cool fill in the shade`.

---

### L1 · 0:00-2.8 · "You want to keep a houseplant alive."
**1a · 0:00-1.3 hook** — ANIMATION: a giant droopy leaf shakes; the moisture dial beside it, needle in the red, wobbles. Title on at 0.4 s. CAMERA: **A1 insert**, 45 mm, 0.6 m, 5 cm/s drift. TITLE: set-up (84 px) "HOW TO KEEP A", payoff (190 px) "PLANT ALIVE." slams on "houseplant" (about 1.5 s). SOUND: a low wobble, a sad little sting. PROMPT: `giant droopy olive-green leaf next to a round dial gauge with the needle in the red, terracotta pot, close, 45 mm`. VIDEO: `close insert on a shaking droopy leaf and a dial with a trembling needle`.
**1b · 1.3-2.8 surroundings** — ANIMATION: pull up and sweep: the window, the wall calendar, the shelf, the cat asleep on the sofa arm, down to the pot on the table. CAMERA: **A28 sweep** into **A4 crane up and back**, 45 -> 28 mm, lands on **H** with `stop`. SOUND: whoosh, a soft cat purr. PROMPT: `wide cozy toon window nook, a pot plant on a table, a grey cat asleep nearby, hero frame, 28 mm`. VIDEO: `sweep from a droopy leaf across a cozy nook to the plant on a table`.

### L2 · 2.8-4.6 · "So you water it."
ANIMATION: H. The Keeper tilts a watering can; a thin stream pours into the pot. CAMERA: **T1 whip** onto H, **A14 locked creep**, 28 mm, 4 cm/s. SOUND: pour, a pleased hum. PROMPT: `toon keeper in a blue apron pouring a watering can into a terracotta pot plant, hero frame`. VIDEO: `locked wide shot, someone waters a plant`.

### L3 · 4.6-8.5 · "But it drowns. The pot is a fish tank now."
ANIMATION: water rises over the soil, then the pot swells with water; two fish swim past the leaves; the leaves sag. The plant's face looks soggy. CAMERA: **A9 close push**, 45 -> 50 mm, with an **A26** jolt on "drowns". TITLE: "BUT…" (96) + "DROWNS." (190), slams on "drowns" (about 5.2 s). SOUND: gurgle, bubble pops, a bloop. PROMPT: `terracotta pot filled with water like a fish tank, two fish swimming past soggy plant leaves, close, 45 mm`. VIDEO: `push in as a pot fills with water and fish swim by`.

### L4 · 8.5-11.7 · "So you add a drain and a pump."
ANIMATION: H. A drain pipe snaps into the pot base; a small pump box clamps on with two tubes; its green light blinks. CAMERA: **T1 whip**, then dolly-in to 32 mm. SOUND: clank, a motor start. PROMPT: `terracotta pot plant on a table with a drain pipe and a small pump box with two tubes attached, hero frame`. VIDEO: `whip pan lands on a pot as a drain and pump snap on`.

### L5 · 11.7-14.6 · "But the pump drinks every last drop."
ANIMATION: the pump slurps the water down; the pot drains to dry cracked soil; the plant face looks thirsty; the dial needle drops to red. CAMERA: **A8 tilt down** from the leaves to the dry soil, 35 mm. TITLE: "BUT…" + "BONE DRY." (140), slams on "drop" (about 13.9 s). SOUND: loud slurp, a dry creak. PROMPT: `cracked dry soil in a terracotta pot, a pump tube, wilting leaves above, close, 35 mm`. VIDEO: `tilt down as the water drains away`.

### L6 · 14.6-17.1 · "So you build a drip clock."
ANIMATION: H. A big clock with a dripping spout slides over the pot; one drop hangs on the spout and falls on the soil each second. CAMERA: **T1 whip**, **A14 creep**. SOUND: tick, drip. PROMPT: `a clock with a dripping spout above a terracotta pot plant, hero frame`. VIDEO: `a drip clock arrives and drips on a plant`.

### L7 · 17.1-19.6 · "But the cat drinks the drip."
ANIMATION: the Cat wakes, walks up the table, and licks each drop before it lands; the pot stays dry. CAMERA: **A22 follow** low (0.3 m), 35 mm, tracks the cat to the spout. TITLE: "BUT…" + "THE CAT." (170), slams on "cat" (about 18.0 s). SOUND: lap lap lap, a purr. PROMPT: `grey toon cat with white paws licking a water drop from a clock spout above a dry pot, low angle`. VIDEO: `low camera follows a cat that licks the drip`.

### L8 · 19.6-22.4 · "So you give the cat a fountain."
ANIMATION: H. A cat fountain appears on the floor: a bowl, a little waterfall, a green on-light. The Cat sits and watches. CAMERA: **T1 whip**, dolly-in to 32 mm. SOUND: a trickle, a chime. PROMPT: `a toon cat fountain bowl with a small waterfall on a floor beside a table with a pot plant, hero frame`. VIDEO: `a cat fountain appears and the cat watches it`.

### L9 · 22.4-24.9 · "But the cat tips it over."
ANIMATION: the Cat pats the fountain; it tips; a wave sweeps across the floor and slides under the pot. CAMERA: **A9 close push**, 45 -> 50 mm, **A26** jolt on the tip. TITLE: "BUT…" + "TIPPED." (180), slams on "tips" (about 23.6 s). SOUND: a paw tap, splash, a slosh. PROMPT: `a grey cat tipping a water fountain bowl, a wave of water spilling, close, 45 mm`. VIDEO: `push in as a cat knocks a fountain over`.

### L10 · 24.9-28.5 · "So you trap the cat under a glass dome."
ANIMATION: H. A glass dome drops over the Cat with a thunk; the Cat looks bored; its tail curls. CAMERA: **T1 whip**, **A4 crane up and back**, 28 -> 26 mm. SOUND: a whoosh, a thunk, a soft squeak. PROMPT: `a grey toon cat sitting under a big glass dome on a floor, bored face, hero frame`. VIDEO: `a glass dome drops over a cat`.

### L11 · 28.5-31.7 · "But now the plant sits in the dark."
ANIMATION: the Cat's dome blocks the window light; a shadow sweeps over the plant; the leaves droop; the plant's face is sad. CAMERA: **A9 close push** on the plant face, 45 -> 50 mm. TITLE: "BUT…" + "DARK." (200), slams on "dark" (about 31.0 s). SOUND: a dim hum, a sad note. PROMPT: `a plant in shadow with a sad tiny face on the pot, drooping leaves, a glass dome behind, close, 45 mm`. VIDEO: `push in as a shadow covers a sad plant`.

### L12 · 31.7-33.8 · "So you hang a lamp."
ANIMATION: H. A big lamp swings down from above on a chain and settles over the plant; a flat yellow light pool lands on the leaves. CAMERA: **T1 whip**, **A14 creep**. SOUND: a chain, a click, a buzz. PROMPT: `a big hanging lamp lighting a terracotta pot plant from above, flat yellow light pool, hero frame`. VIDEO: `a lamp swings down and lights a plant`.

### L13 · 33.8-36.3 · "But the lamp melts a leaf."
ANIMATION: the lamp brightens; a leaf curls, goes brown and droops like a candle. Steam puffs. CAMERA: **A8 tilt down**, 35 mm, onto the singed leaf. TITLE: "BUT…" + "MELTS." (190), slams on "melts" (about 35.2 s). SOUND: a sizzle, a droop. PROMPT: `a toon leaf curling and melting under a hot lamp, steam puffs, close, 35 mm`. VIDEO: `tilt down onto a leaf that curls under a lamp`.

### L14 · 36.3-39.1 · "So you put the sun on rails."
ANIMATION: H. Two rails run along the table; a cart with a big flat sun disc rolls slowly across the plant, then back. CAMERA: **T1 whip**, **A19 truck along** the rails, 28 mm, 40 cm/s. SOUND: a rolling rumble, a warm chord. PROMPT: `a big flat sun disc on a little cart rolling on two rails past a pot plant, hero frame`. VIDEO: `a sun on a rail cart rolls past a plant`.

### L15 · 39.1-42.7 · "But the cat rolls the dome down the rails."
ANIMATION: the dome rolls with the Cat inside, running on the glass like a hamster ball, down the rails and into the sun cart; the cart spins. The Cat looks smug. CAMERA: **A22 follow** at 35 mm along the rails; **A26** jolt on the bump. TITLE: "BUT…" + "ROLLS." (190), slams on "rolls" (about 41.0 s). SOUND: a rolling glass rumble, a clunk, a meow. PROMPT: `a grey cat inside a glass dome rolling down two rails toward a sun disc cart, smug face`. VIDEO: `follow a cat in a rolling glass ball down rails`.

### L16 · 42.7-47.3 · "So you bolt on a mister, a gate and a cooler lamp."
ANIMATION (one per beat): 42.9 (mister) a mister nozzle clamps on and sprays a fine green-white mist; 44.5 (gate) a gate snaps across the rails and the dome stops; 45.8 (cooler lamp) the hot lamp swaps for a pale blue-white one. The plant turns bright alive green. CAMERA: **T1 whip**, **A19 truck along** left to right at 28 mm, 40 cm/s. LIGHTING: the plant's green goes from dull to `#4CCB6A`. SOUND: a spray, a clang, a click and a bright chord. PROMPT: `toon plant on a table with a mister, a small gate and a pale blue lamp, bright green leaves, hero frame`. VIDEO: `a mister, a gate and a cooler lamp snap on; the plant turns bright green`.

### L17 · 47.3-52.4 · "Now you've got water, a pump, a timer, a sun and a gate."
ANIMATION (one noun per beat, each with a flat ink tick and a ding): "water" (the can pours); "a pump" (the pump hums); "a timer" (the drip clock ticks); "a sun" (the sun disc rolls past); "a gate" (the gate swings shut). CAMERA: **A19 truck along** at 35 mm, **A8 tilt up** to the plant on the last noun. SOUND: a ding per tick, each a semitone higher. PROMPT: `five toon machines around a happy bright green plant: a watering can, a pump, a drip clock, a sun disc and a gate`. VIDEO: `truck along a row of machines around a happy plant`.

### L18 · 52.4-57.0 · "Congratulations. Your plant is alive. And the cat works for it now."
ANIMATION: 52.4 close on the plant, huge, perky, face smiling at the lens. 53.5 on "alive" a flat green sparkle ring pops and a quiet chime plays. 55.0 on "works" the Cat, in a tiny apron, waters the plant with a tiny can; the Keeper sits back, deadpan. 56.0 the camera lifts and swoops down to the dial and leaf of frame 0: the Cat falls asleep, the needle drops to red, the leaf droops. Last frame = frame 0. CAMERA: **A24 look into the lens**, 50 mm stop; then **T7 reverse of the opening**. TITLE: set-up "CONGRATULATIONS" (84) + payoff "ALIVE." (200), slams on "alive" (about 53.5 s). SOUND: a soft victory chime, a cat purr, a wind-down into frame 0's sad sting. PROMPT: `close portrait of a perky bright green plant with a smiling face, a grey cat in a tiny apron holding a tiny watering can beside it`. VIDEO: `close portrait looking into the lens, the cat waters the plant, then the camera swoops down to a drooping leaf and dial`.

---

## 6. Estimated timeline
| Line | Start | Line | Start |
|---|---|---|---|
| 1 | 0:00 | 10 | 24.9 |
| 2 | 2.8 | 11 | 28.5 |
| 3 | 4.6 | 12 | 31.7 |
| 4 | 8.5 | 13 | 33.8 |
| 5 | 11.7 | 14 | 36.3 |
| 6 | 14.6 | 15 | 39.1 |
| 7 | 17.1 | 16 | 42.7 |
| 8 | 19.6 | 17 | 47.3 |
| 9 | 22.4 | 18 | 52.4 |

## 7. ElevenLabs
Use `vo_elevenlabs.txt`. Voice: the same calm documentary narrator as the 5 AM film. Model: Eleven v3 (with Multilingual v2 or Turbo, delete the tags and use `vo_script.txt`). Stability about 50, similarity 75, style 0-10, speaker boost on, speed 1.0. Say "But" flat and deadpan, "So you…" with energy, "Congratulations" warm. Export `vo_elevenlabs.mp3` and send it back with this md.

## 8. Checks before rendering
- Camera never clips the pot, the dome, the lamp or the Cat.
- Arms and paws stay outside bodies in every reach (can, drip, fountain, dome).
- Only the holds we meant (L18), each at most 1.8 s.
- No head in the top 240 px, no feet in the bottom 420 px except close-ups.
- Stills at every beat; z-fight offset of at least 8 mm on every trim.
- Loop seam: the last frame matches frame 0 (droopy leaf, needle in the red).
- Cactus tag visible in every wide shot, never mentioned.
- Every noun in its second; no dead air over 0.8 s without an action.

## 9. Thumbnail and captions (after the video)
- **Thumbnail (9:16, Shorts-safe):** the perky green Plant in the middle, the Cat in its glass dome beside it, the droopy leaf and dial small at the side. Title "HOW TO KEEP A PLANT ALIVE". All text and the subject inside y 420-1500 and left of x 950.
- **Title:** How to keep a plant alive
- **Description:** You want to keep a houseplant alive. Every fix creates a new problem.
- **Hashtags:** #houseplant #plants #3Danimation #shorts
