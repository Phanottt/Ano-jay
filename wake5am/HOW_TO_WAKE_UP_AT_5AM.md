# How to Wake Up at 5 AM
Boot Crumb studio package · 1080x1920 · 60 fps · target 1:12 (18 VO lines, 151 words, about 150 wpm) · made for YouTube Shorts

Mood: `clean` (no grain; friendly faces are allowed). One continuous take that loops back to frame 0.
All times are estimates from word counts. After ElevenLabs, run `workflow/new_film.sh` and re-time everything off the real word times.
Files: this md · `vo_script.txt` (plain, one line per VO line) · `vo_elevenlabs.txt` (with audio tags).

---

## 1. Format: but..., so you..., but..., so you...

Seven "But…" setbacks, each answered by a bigger machine. The camera repeats one rhythm so the viewer learns it by the second "But":

| Beat | Camera | Transition in |
|---|---|---|
| **BUT** line | tight: close-up, insert or low angle on the damage | cut in from the previous fix |
| **SO YOU...** line | wide: back to the **hero frame H**, the new part snaps on | whip-pan (T1) from the damage to the fix |

**Hero frame H** (the match frame, T6): the camera 3/4 front of the bed, 3.6 m back, 2.2 m up, looking slightly down, 28 mm, the bed centred in the lower two thirds so the top 240 px stays wall (titles). The wall clock hangs on the back wall top-right and **reads 2:00 in every wide shot** (never mentioned: a clue for people who look).
Every fix lands on H. The viewer sees the room fill up with machines in one fixed frame.

Hook rule: frame 0 is a giant ringing alarm clock reading 5:00, big, close, already shaking, "5 AM" slams in as the claim.
Loop rule: the last move is the reverse of the opening (T7): the camera swoops back down to the ringing clock, so the last frame equals frame 0.
Style rule: no explanation of the real cause and no lesson. The film escalates with machines, recaps with a checklist, and ends on "Congratulations" and a joke.

---

## 2. Look block (paste in front of every image prompt)

**STYLE:**
> Vertical 9:16. 3D storybook toon render: flat two-tone cel shading (one lit band, one shade band, no gradients on surfaces), faceted flat-shaded sets, smooth solid 3D toon characters with simple drawn-on faces, 4 px dark ink outlines on object edges and silhouettes only (no ink on fine details), clean matte surfaces, no film grain, no photorealism, no fine repeating patterns. Soft moonlight from the window at the upper left. A few dust specks in the light.

**PALETTE:**

| Role | Hex |
|---|---|
| Wall lit / shade | `#4A4F8F` / `#363A70` |
| Floor wood lit / shade | `#9A6448` / `#744A36` |
| Ink | `#1E1A33` |
| Sheets lit / shade | `#EDE8FA` / `#C9C2E3` |
| Blanket | `#5B6CC9` |
| Pyjamas | `#4F7BD9` with `#F4F8FB` stripes |
| Skin | `#F0C3A0` |
| Rooster body / comb | `#D9692B` / `#D93B3B` |
| Clock face / metal | `#F4F8FB` / `#B9C2CC` |
| Moon key | `#B9C7FF` |
| **Wake-up yellow, the one hot colour (means "noise / morning is here")** | `#FFC933` |
| Dawn key (L16 onward only) | `#FFD9A0` |

The room is all cool night. The single accent is hot yellow: it appears only on alarm rings, the phone screen, the sunrise machine and the rooster's crow arcs.

**NEGATIVE:**
> photo, realistic, gradient shading, film grain, text, letters, numbers, logos, watermark, thin hairline outlines, busy patterns, lens flare, vignette, anime, flat 2D vector, extra limbs, blurry subject

**Rules from the kit to repeat in every video-model prompt:** nothing passes through anything; characters stay out of the top 240 px and the caption band (1440-1680 px) except in face close-ups; no hold longer than 1.8 s without something moving in frame.

---

## 3. Cast (build as rigged figures in `cast3d.ts` / `snowcast.ts`, never with Sculta)

Lock these descriptions word for word in every prompt.

| id | Lock text | Faces needed |
|---|---|---|
| **sleeper** ("you") | "the Sleeper: soft round toon figure, blue striped pyjamas, messy brown hair, small eye bags, bare feet, no beard" (start from `makeBuilder()`, new `kind`) | asleep, calm, grumpy, shocked, wide-awake |
| **rooster** | "the Rooster: plump orange toon rooster, big red comb, yellow beak, long curved tail feathers, round proud eyes" (new `makeRooster()`) | proud, crowing, defeated, smug |
| **clock** | "the Runaway Clock: round white alarm clock with two bells on top and two stubby legs, two dot eyes on the face" | ringing, running, squashed |
| **band** (L12-13) | "three marching musicians in yellow-trimmed blue uniforms: tuba, bass drum, cymbals" (recolours of the Sleeper rig) | deadpan |

---

## 4. Build list

**From the props library (`references/props_and_places/glb/`):** `bed`, `window`, `wall_clock`, `low_table` (nightstand), `chair`, `rug`, `door`, `room_shell` (bedroom), `stack_of_books`.

**New with Sculta (things only):**

| New | Used in | Notes |
|---|---|---|
| `bedroom` place | all | one room, window upper left, wall clock top right (2:00), laundry corner, dresser far right |
| `alarm_clock` x21 | L1-L9 | two bells and a hammer; one hero clock, twenty as instances |
| `phone` | L6-L7 | glowing yellow screen |
| `runaway_clock` | L8-L9 | same clock with legs |
| `earmuffs` | L11 | fluffy, bright |
| `tuba`, `bass_drum`, `cymbals` | L12-L13 | |
| `tipping_bed` | L14-L15 | bed frame on a hinge with a winch |
| `laundry_pile` | L15 | |
| `sunrise_machine` | L16 | big lamp disc on a stand with flat rays |
| `pancake_conveyor` | L16 | three pancakes on a belt |
| `shower_nozzle` | L16 | drops from the ceiling |
| `raise_sign` | L18 | a coin with an up arrow (no text) |

**FX (engine, not Sculta):** flat ring arcs for sound, snore "z" bubbles, steam, water drips, sun rays, confetti, dust specks.

---

## 5. Shot list: per VO line (animation, camera, lighting, sound, prompts)

**How to read each block**
- **ANIMATION** is the script of what moves, beat by beat, with estimated times.
- **CAMERA** gives angle, height, lens, the move (kit row number from `CAMERA_AND_TRANSITIONS.md`: A1-A28 moves, T1-T7 transitions) and speed.
- **LIGHTING** gives key, fill, accent and how the light changes during the shot.
- **TITLE / TRANSITION / SOUND** are the overlay and audio cues.
- **PROMPT** is the image prompt (append after STYLE + PALETTE + the lighting line below). **VIDEO** is the plain-language motion prompt.

### 5.0 Lighting bible (applies to every shot unless a block says otherwise)

| Item | Rule |
|---|---|
| **Key (the moon)** | One cool moon key `#B9C7FF` through the window, upper left, about 45 degrees. Shadows fall to the lower right, hard and flat. Same direction in every night shot. |
| **Bands** | Two flat bands: lit and shade. No soft gradients. Walls `#4A4F8F` / `#363A70`. |
| **Fill** | A violet-blue fill, about half the key, so shade is never black. |
| **Accent** | Wake-up yellow `#FFC933`: flat glow discs, ring arcs and light pools. It is the only warm colour in the night room. |
| **Face light** | Faces stay bright and readable in every shot, with a small warm rim on the Sleeper from the yellow bursts. |
| **Colour temperature** | NIGHT until the middle of L16. The sunrise machine cross-fades the room to DAWN (`#FFD9A0` key, warm fill) and it stays dawn to the end. This is the only light change in the film. |
| **Glass and metal** | Flat white reflection shapes. Clock faces catch the moon as one flat white diamond. |
| **Light FX** | Rays are flat hard-edged shafts. Dust specks catch the key. |

Add this one line to every prompt: **LIGHT:** `soft cool moonlight from the window at the upper left at 45 degrees, two flat tone bands, hard flat cast shadows to the lower right, violet-blue fill in the shade`.

---

### L1 · 0:00-0:03.3 · "You want to wake up at five AM."

**Shot 1a · 0:00-0:01.7 · hook**
- ANIMATION:
  - 0:00 Frame 0. A giant alarm clock reads 5:00 and is already ringing: the hammer blurs between the bells, the whole clock shakes, flat yellow ring arcs ripple out.
  - 0:00.4 The set-up title is on screen. 0:01.4 on "five" the payoff slams in.
- CAMERA: **A1 top-down insert** at 40 mm, tilted 25 degrees, 0.5 m from the clock, a slow drift of 6 cm/s so it is never still.
- LIGHTING: moon key from the upper left, yellow accent rings on the nightstand wood, hard shadow lower right.
- TITLE: set-up (84 px) "HOW TO WAKE UP", payoff (200 px) "5 AM." slams on "five" (about 0:01.4).
- SOUND: a dry bell ring bed, a low boom on the slam.
- PROMPT: `giant round alarm clock with two bells reading five o'clock, ringing, flat yellow ring arcs, on a wooden nightstand, close, 40 mm`
- VIDEO: `close insert on a shaking ringing alarm clock, bell hammer blurring, slow drift`

**Shot 1b · 0:01.7-0:03.3 · the surroundings**
- ANIMATION:
  - 0:01.7 The clock slides out of frame as the camera pulls up and sweeps across the room: the window and moon, the wall clock reading 2:00, the laundry corner, the dresser.
  - 0:02.6 The sweep lands on the bed: a lump under the blanket, snoring, a "z" bubble rising.
- CAMERA: **A28 establishing sweep** into **A4 crane up and back**, lens 40 -> 26 -> 28, arriving on **H** at 0:03.3 with `stop`.
- LIGHTING: the moon shaft crosses the floor; yellow only on the clock behind.
- SOUND: whoosh, the bell fades, a snore.
- PROMPT: `wide toon bedroom at night, moonlight from the window, a lump asleep in a bed, a wall clock top right, laundry pile in the corner, hero frame, 3/4 view, 28 mm`
- VIDEO: `sweep away from a ringing clock across a moonlit bedroom to a sleeping lump in bed`

---

### L2 · 0:03.8-0:05.8 · "So you set an alarm."
- ANIMATION:
  - 0:03.8 H. An arm slides out from the blanket and sets the alarm dial: tick, tick, tick.
  - 0:05.0 The hammer clicks up, a flat yellow marker pops on the clock face, the arm slides back under.
- CAMERA: **T1 whip** from the end of L1, then **A14 locked with a creep** at H, 28 mm, 4 cm/s.
- LIGHTING: moon key, the clock on the nightstand is the warm spot.
- SOUND: three dial ticks, a click, a soft blanket rustle.
- PROMPT: `toon bedroom at night, an arm reaching from a blanket to set an alarm clock on the nightstand, hero frame`
- VIDEO: `locked wide shot, an arm slides out of a bed and sets an alarm clock, then retreats`

---

### L3 · 0:06.2-0:09.8 · "But you snooze it. Then again. Then again."
- ANIMATION:
  - 0:06.2 The clock rings at 5:00. A hand slams the big snooze button (hit 1) and the ring arcs collapse. The clock jumps to 5:09.
  - 0:07.4 Rings again, hit 2, 5:18. 0:08.6 hit 3, 5:27. Each hit squashes the clock.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, 20 cm closer in total, with an **A26** jolt (0.4) on every slam.
- LIGHTING: the yellow flashes brighten the sleeper's hand and fade each time.
- TITLE: set-up "BUT…" (96 px), payoff "SNOOZE." (190 px), slams on "snooze" (about 0:06.6).
- SOUND: bell, a thwack, silence, repeated three times, each a little shorter.
- PROMPT: `close on a hand slamming the snooze button of a ringing alarm clock, flat yellow ring arcs, clock face squashed, 45 mm`
- VIDEO: `close push on a hand smacking an alarm clock three times, the clock jumping each time`

---

### L4 · 0:10.2-0:12.2 · "So you set twenty alarms."
- ANIMATION:
  - 0:10.2 H. Twenty alarm clocks pop onto the dresser, the floor, the shelf, the rug, one every 0.08 s, each flashing yellow.
  - 0:11.6 The room is a wall of clocks, all set to 5:00.
- CAMERA: **T1 whip** onto H, then a **dolly-in** to 32 mm.
- LIGHTING: yellow flashes pulse across the walls, the moon key stays.
- SOUND: a pop per clock, climbing in pitch, a rising ticking carpet.
- PROMPT: `toon bedroom, twenty alarm clocks lined up on a dresser, shelf and floor around a bed, hero frame`
- VIDEO: `whip pan lands on a bedroom as twenty alarm clocks pop into place one by one`

---

### L5 · 0:12.7-0:16.6 · "But you turn off all twenty… in your sleep."
- ANIMATION:
  - 0:12.7 All twenty ring at 5:00, the room shakes with yellow ring arcs.
  - 0:13.6 A sleeping arm swings out of the bed, eyes shut, and slaps each clock in turn, left to right, without looking. Slap, slap, slap.
  - 0:15.4 The last one stops. The arm drops back. A snore.
- CAMERA: **A19 truck along** the row at 0.9 m, 35 mm, 50 cm/s, ending on the sleeping face.
- LIGHTING: the yellow dies clock by clock, leaving moonlight.
- TITLE: set-up "BUT…" (96 px), payoff "IN YOUR SLEEP." (150 px so it fits), slams on "sleep" (about 0:15.2).
- SOUND: twenty bells stacked, then a slap and a cut-off per clock, a snore.
- PROMPT: `a sleeping arm with eyes closed slapping a long row of ringing alarm clocks, flat yellow ring arcs, low angle`
- VIDEO: `truck along a row of ringing clocks as a sleeping arm slaps each one silent`

---

### L6 · 0:17.1-0:20.3 · "So you put the phone across the room."
- ANIMATION:
  - 0:17.1 H. A glowing phone is carried across the room by an unseen hand and set on the far dresser.
  - 0:19.0 The phone starts ringing: yellow rings pulse, the screen glows.
- CAMERA: **T1 whip** onto H, **A14 creep** at 28 mm.
- LIGHTING: the phone screen is a small yellow light on the far wall.
- SOUND: footsteps, a thunk, a phone ringtone far away.
- PROMPT: `toon bedroom, a glowing yellow phone on a far dresser across the room from a bed, hero frame`
- VIDEO: `locked wide shot, a phone is placed on a dresser across the room and starts to ring`

---

### L7 · 0:20.7-0:26.3 · "But you get up, switch it off… and walk right back to bed."
- ANIMATION:
  - 0:20.7 Low angle on bare feet: the Sleeper stands, eyes shut, and sleepwalks to the dresser, one arm out.
  - 0:23.0 His hand finds the phone and swipes it off. The yellow vanishes.
  - 0:24.2 He turns around and marches back, flops on the bed, and pulls the blanket up.
- CAMERA: **A22 follow a moving thing**: low (0.3 m), 35 mm, tracks the feet there; **A16 look back** to follow them home; lands on H at 0:26.0.
- LIGHTING: moon shaft across the floor, his shadow stretching to the lower right.
- TITLE: set-up "BUT…" (96 px), payoff "BACK TO BED." (130 px), slams on "bed" (about 0:25.4).
- SOUND: soft footsteps, a swipe, a flop, a snore.
- PROMPT: `low angle on bare feet in blue striped pyjamas walking across a wooden floor in moonlight, a glowing phone on a dresser ahead`
- VIDEO: `low camera follows sleepwalking feet to a phone, then back to a bed`

---

### L8 · 0:26.7-0:30.3 · "So you buy an alarm clock that runs away."
- ANIMATION:
  - 0:26.7 H. The Runaway Clock hops onto the nightstand, rings, and sprints off on stubby legs around the room: across the bed, under the rug, up the curtain.
  - 0:28.8 It runs a full circle and skids to a stop by the window, still ringing.
- CAMERA: **T1 whip** onto H, then **A22 follow a moving thing** at 35 mm along the floor.
- LIGHTING: yellow rings trail behind the clock like a comet.
- SOUND: bell, little scampering taps, a skid.
- PROMPT: `a round white alarm clock with two stubby legs and dot eyes running across a bedroom floor, ringing, flat yellow ring arcs`
- VIDEO: `follow a running alarm clock with little legs around a bedroom`

---

### L9 · 0:30.8-0:35.1 · "But you catch it. And use it as a pillow."
- ANIMATION:
  - 0:30.8 A sleepy hand lunges and grabs the clock. It wriggles, ringing.
  - 0:32.8 The Sleeper tucks it under his head. The bell is muffled, the legs kick, then go still.
  - 0:34.0 The Sleeper smiles, asleep. The yellow arcs squash and die.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, stop at 0:33.5, then a 3 cm creep.
- LIGHTING: warm rim from the clock, fading to moon.
- TITLE: set-up "BUT…" (96 px), payoff "PILLOW." (190 px), slams on "pillow" (about 0:33.2).
- SOUND: muffled bell, a squeak, a sigh.
- PROMPT: `close on a sleeping face with a wriggling alarm clock tucked under the head like a pillow, flat yellow arcs squashed`
- VIDEO: `slow push in on a sleeper hugging a struggling alarm clock until it goes still`

---

### L10 · 0:35.6-0:37.6 · "So you get a rooster."
- ANIMATION:
  - 0:35.6 H. The Rooster flaps in through the window and lands on the headboard, chest out.
  - 0:36.8 It takes a breath and crows: big yellow arcs sweep the room. The Sleeper twitches.
- CAMERA: **T1 whip** onto H, a dolly-in to 32 mm.
- LIGHTING: the crow arcs are the only hot light; the Rooster's comb catches the moon.
- SOUND: wing flaps, a loud crow.
- PROMPT: `a plump orange rooster with a big red comb standing proudly on a bed headboard in a moonlit bedroom, mid-crow, yellow sound arcs`
- VIDEO: `a rooster lands on a headboard and crows over a sleeping person`

---

### L11 · 0:38.0-0:40.0 · "But you put on earmuffs."
- ANIMATION:
  - 0:38.0 Close on the Sleeper's ears. Fluffy earmuffs drop on with a thump.
  - 0:38.9 Behind him the Rooster crows his heart out, and nothing comes out: the room goes silent, the arcs freeze mid-air and fall off.
- CAMERA: **A9 close-up push**, 45 -> 50 mm, 15 cm, with an **A26** jolt (0.3) on the thump.
- LIGHTING: the Rooster stays out of focus in the back, face lit by moon only.
- TITLE: set-up "BUT…" (96 px), payoff "EARMUFFS." (150 px), slams on "earmuffs" (about 0:38.9).
- SOUND: a fluffy thump; everything drops to silence.
- PROMPT: `close on a sleeping face in fluffy yellow earmuffs, a blurry rooster crowing behind him, flat yellow arcs frozen in the air`
- VIDEO: `push in on earmuffs landing on a sleeper while a rooster crows silently behind him`

---

### L12 · 0:40.5-0:42.9 · "So you hire a marching band."
- ANIMATION:
  - 0:40.5 H. The door bursts open: a tuba, a bass drum and cymbals march in and fill the room around the bed.
  - 0:42.0 They hit a chord. The room shakes, the clocks bounce, dust jumps off the shelves.
- CAMERA: **T1 whip** onto H, **A26** jolts (0.5) on each drum hit.
- LIGHTING: yellow flashes on every cymbal crash.
- SOUND: a marching drum roll, a tuba, a cymbal crash.
- PROMPT: `toon bedroom, three marching musicians with a tuba, bass drum and cymbals crammed around a bed, hero frame`
- VIDEO: `a marching band bursts into a bedroom and plays around a sleeping person`

---

### L13 · 0:43.3-0:46.1 · "But you sleep right through the tuba."
- ANIMATION:
  - 0:43.3 Over the tuba's bell, looking down: the Sleeper sleeps with earmuffs on.
  - 0:44.2 The tuba blasts: his hair, the blanket and the pillow blow flat, and he snores on, a "z" bubble inflating and popping.
- CAMERA: **A6 over-the-shoulder** behind the tuba player, 40 mm, a small creep; **A26** jolts (0.4) on each blast.
- LIGHTING: yellow blast arcs sweep the Sleeper's face, then he is back in moon.
- TITLE: set-up "BUT…" (96 px), payoff "TUBA." (190 px), slams on "tuba" (about 0:45.5).
- SOUND: a huge tuba blast, a tiny snore.
- PROMPT: `over the shoulder of a tuba player, the bell blasting yellow arcs at a sleeping person in earmuffs, hair blown flat`
- VIDEO: `over the tuba bell, a sleeper's hair blows flat and he keeps snoring`

---

### L14 · 0:46.6-0:51.0 · "So you build a bed that tips you onto the floor."
- ANIMATION:
  - 0:46.6 H. A hinge and a winch snap onto the bed's foot end with a clank.
  - 0:48.4 The winch cranks and the bed tilts up slowly, steeper and steeper.
  - 0:50.2 The Sleeper slides down the sheets, still asleep.
- CAMERA: **T1 whip** onto H, then **A4 crane up and back** to a higher view, lens 28 -> 26.
- LIGHTING: moon key, the metal hinge catches a flat white glint.
- SOUND: a clank, a ratchet, the bed creaking.
- PROMPT: `a toon bed tilting up on a hinge and winch in a moonlit bedroom, a person asleep sliding down the sheets, hero frame`
- VIDEO: `a winch tilts a bed up while a sleeper slides toward the floor`

---

### L15 · 0:51.4-0:55.4 · "But you land on the laundry pile. Very comfy."
- ANIMATION:
  - 0:51.4 The Sleeper tumbles off the bed and lands face first in the pile of clothes. A puff of fluff.
  - 0:53.0 He settles in, snuggles a sock, and smiles. The Rooster on the bedpost sighs and looks away.
- CAMERA: **A8 tilt down** from the tilted bed to the pile, 35 mm, ends on the face.
- LIGHTING: moon key, soft shade on the pile.
- TITLE: set-up "BUT…" (96 px), payoff "LAUNDRY." (150 px), slams on "laundry" (about 0:53.6).
- SOUND: a tumble, a muffled thump, a satisfied sigh.
- PROMPT: `a sleeping person in blue pyjamas landing face first in a pile of laundry, smiling, a bed tilted up behind`
- VIDEO: `tilt down from a tilted bed to a sleeper snuggled into a pile of laundry`

---

### L16 · 0:55.8-1:01.0 · "So you add a sunrise machine, a pancake smell and a cold shower."
- ANIMATION:
  - 0:55.8 (sunrise machine) H. A big lamp disc on a stand rises behind the bed with flat rays, and the room cross-fades from night to dawn.
  - 0:57.6 (pancake smell) A conveyor slides in with three pancakes and a wiggling yellow smell trail drifts into the Sleeper's nose.
  - 0:59.4 (cold shower) A shower nozzle drops from the ceiling and sprays.
- CAMERA: **T1 whip** onto H, then **A19 truck along** the three machines left to right at 28 mm, 40 cm/s.
- LIGHTING: the one colour change: moon `#B9C7FF` cross-fades to dawn `#FFD9A0`; a flat warm disc glows on the wall.
- SOUND: a rising whirr, a sizzle, a pancake flip, a shower hiss.
- PROMPT: `toon bedroom turning to dawn, a big sunrise lamp with flat rays behind a bed, a conveyor of pancakes, a shower nozzle above, hero frame`
- VIDEO: `the room cross-fades from night to dawn as a sunrise lamp, a pancake conveyor and a shower nozzle appear`

---

### L17 · 1:01.5-1:04.7 · "Now you're upright, dressed, fed, soaked, and awake."
- ANIMATION (one noun per beat, each with a flat ink tick that pops with a ding):
  - 1:01.9 "upright": the Sleeper stands on the rug, swaying, eyes still shut.
  - 1:02.6 "dressed": a jacket snaps onto him.
  - 1:03.1 "fed": a pancake flips into his mouth.
  - 1:03.6 "soaked": the shower drenches him, drips run off his nose.
  - 1:04.1 "awake": his eyes snap open, wide and red-rimmed.
- CAMERA: **A19 truck along** at 35 mm, then **A8 tilt up** to the face 0.4 s before "awake".
- LIGHTING: dawn key, clean flat diamond highlights on his wet shoulders.
- SOUND: a ding per tick, each a semitone higher, a final chord on the open eyes.
- PROMPT: `a toon figure in blue pyjamas standing wet and dripping, a pancake in his mouth, a jacket on, eyes wide open, dawn light`
- VIDEO: `truck along a sleeper as he becomes upright, dressed, fed and soaked, then tilt up to wide open eyes`

---

### L18 · 1:05.1-1:10.3 · "Congratulations. You're up at five AM. And the rooster wants a raise."
- ANIMATION:
  - 1:05.1 Close on the Sleeper's face, wide awake, looking into the lens.
  - 1:06.4 On "five" a flat sunrise disc swings up behind him and a quiet ding plays.
  - 1:07.4 On "raise" the Rooster, in a tiny tie, holds up a coin-with-an-up-arrow sign beside him. The Sleeper's eye twitches.
  - 1:08.6 The camera lifts and swoops down to the alarm clock on the nightstand, ringing at 5:00. Frame 0.
- CAMERA: **A24 look into the lens**, 50 mm close, stop. Then **T7 reverse of the opening**: crane back, tilt down to the clock, 28 -> 40 mm, landing exactly on frame 0.
- LIGHTING: warm dawn on his face, a last sun glint. Frame 0's light must match exactly (the moon key, the clock ringing).
- TITLE: set-up "CONGRATULATIONS" (96 px), payoff "AWAKE." (190 px), slams on "five" (about 1:06.4).
- SOUND: a soft victory chime, a rooster coo, a wind-down into the bell of frame 0.
- PROMPT: `close portrait of a wide awake wet figure in a jacket looking at the camera, a rooster in a tiny tie holding a coin sign beside him, dawn light`
- VIDEO: `close portrait looking into the lens, a rooster holds up a raise sign, then the camera lifts and swoops down to a ringing alarm clock`

---

## 6. ElevenLabs

Use `vo_elevenlabs.txt` (section 10). Notes:
- **Voice:** calm documentary narrator, slightly dry humour, mid-low pitch, about 150 wpm. Short declarative lines.
- **Model:** **Eleven v3** (the audio tags like `[sighs]` need it). With Multilingual v2 or Turbo, delete the tags and use the plain text (section 9).
- **Settings:** stability about 50, similarity 75, style 0-10, speaker boost on, speed 1.0.
- **Length target:** 1:08-1:15. If it runs long, set speed 1.05.
- **Delivery tips:** say "But" flat and a little deadpan, then a short pause. Say "So you..." with energy. Warmer on "Congratulations."
- Export an mp3 named `vo_elevenlabs.mp3` and send it back with this md. That's everything needed to make the video.

## 7. Estimated timeline

| Line | Start | VO |
|---|---|---|
| 1 | 0:00 | You want to wake up at five AM |
| 2 | 0:03.8 | set an alarm |
| 3 | 0:06.2 | But snooze |
| 4 | 0:10.2 | twenty alarms |
| 5 | 0:12.7 | But in your sleep |
| 6 | 0:17.1 | phone across the room |
| 7 | 0:20.7 | But back to bed |
| 8 | 0:26.7 | clock that runs away |
| 9 | 0:30.8 | But pillow |
| 10 | 0:35.6 | rooster |
| 11 | 0:38.0 | But earmuffs |
| 12 | 0:40.5 | marching band |
| 13 | 0:43.3 | But tuba |
| 14 | 0:46.6 | tipping bed |
| 15 | 0:51.4 | But laundry |
| 16 | 0:55.8 | sunrise, pancakes, shower |
| 17 | 1:01.5 | the checklist |
| 18 | 1:05.1 | Congratulations |

## 8. Checks before rendering (from the kit's checks)

- Camera never clips the bed, the wall clock, the window frame or the Sleeper's head.
- The Sleeper's arms stay outside his body in every reach (the alarm dial, the snooze slam, the phone, the earmuffs).
- Only the holds we meant (L9, L18), each at most 1.8 s.
- No head in the top 240 px, no feet in the bottom 420 px except close-ups.
- Stills at every beat.
- Offset every trim from the wall it sits on by at least 8 mm (z-fighting).
- Watch the loop seam: the last frame must match frame 0 (the ringing 5:00 clock).
- The wall clock reads 2:00 in every wide shot.
- Every noun in its second; no dead air over 0.8 s without an action.

---

## 9. VO text (plain)

```text
You want to wake up at five AM.
So you set an alarm.
But you snooze it. Then again. Then again.
So you set twenty alarms.
But you turn off all twenty… in your sleep.
So you put the phone across the room.
But you get up, switch it off… and walk right back to bed.
So you buy an alarm clock that runs away.
But you catch it. And use it as a pillow.
So you get a rooster.
But you put on earmuffs.
So you hire a marching band.
But you sleep right through the tuba.
So you build a bed that tips you onto the floor.
But you land on the laundry pile. Very comfy.
So you add a sunrise machine, a pancake smell and a cold shower.
Now you're upright, dressed, fed, soaked, and awake.
Congratulations. You're up at five AM. And the rooster wants a raise.
```

## 10. VO text for ElevenLabs (Eleven v3 audio tags)

```text
[curious] You want to wake up at five AM.
So you set an alarm.
[deadpan] But you snooze it. Then again. Then again.
[excited] So you set twenty alarms.
[sighs] But you turn off all twenty… in your sleep.
So you put the phone across the room.
[sighs] But you get up, switch it off… and walk right back to bed.
[excited] So you buy an alarm clock that runs away.
[laughs] But you catch it. And use it as a pillow.
So you get a rooster.
[deadpan] But you put on earmuffs.
[excited] So you hire a marching band.
[sighs] But you sleep right through the tuba.
So you build a bed that tips you onto the floor.
[laughs] But you land on the laundry pile. Very comfy.
[excited] So you add a sunrise machine, a pancake smell and a cold shower.
[warm] Now you're upright, dressed, fed, soaked, and awake.
[laughs] Congratulations. You're up at five AM. And the rooster wants a raise.
```

## 11. Thumbnail and captions (written after the video)

- **Thumbnail (9:16, Shorts-safe):** the Sleeper asleep in bed with a pile of alarm clocks around him and the Rooster on the headboard. Title "HOW TO WAKE UP AT 5 AM". All text and the subject inside the centre square (y 420-1500) and left of x 950.
- **Title:** How to wake up at 5 AM
- **Description:** You want to wake up at five AM. Every fix creates a new problem.
- **Hashtags:** #5am #alarm #3Danimation #shorts
