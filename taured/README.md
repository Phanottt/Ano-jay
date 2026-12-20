# The Man from Taured: animated short

9:16 (1080x1920), 60 fps, 86.0 s, one continuous camera take that loops: the last frame matches frame 0, the passport on the
customs desk. Built on the Tiny Plots storybook-shorts kit (`kits/`, the Hinterkaifeck film), with all-new sets, cast, camera and sound.
Script, beats and facts: `reference/SCRIPT_AND_VO.md`; cast: `reference/CAST.md`; voice: the ElevenLabs read (`data/vo_elevenlabs.mp3`).

Deliverables: `final/man_from_taured.mp4`, the CRF 17 master (about 513 MB, rebuilt with `scripts/encode.sh`), and `final/man_from_taured_web.mp4`, a 2-pass encode of about 90 MB (`scripts/encode_web.sh`). Neither is in git: GitHub rejects files this size. Both are H.264 tagged BT.709 with AAC at 48 kHz, -14.5 LUFS and a true peak of -1.5 dBTP.

## What is on screen

One world, crossed by the camera without cuts:
- **Customs hall, Tokyo airport 1954**: a coffered hall with tall windows, three booths with desk lamps, queue ropes,
  benches, luggage, pendant lamps, ceiling fans, signs (税関 / 到着), a departures board. Outside are the apron, a parked
  four-engine airliner, the runway lights, hangars and a control tower. A second plane lands on "Haneda" and takes off on "deported".
- **The city and the hotel**: streets with tram rails, lamps, telephone wires, parked cars and lit windows, Fuji on the
  horizon. The hotel has one amber window high up, the room (bed, nightstand lamp, briefcase) and the corridor with the two guards.
- **The police building**: the detective's office upstairs (desk, files, typewriter, cabinets, corkboard), the bank hall
  downstairs (marble, teller grilles, a vault door) and the cell with its calendar.
- **Props drawn in code**: the redrawn Taured passport (the drawn traveller in the photo box, born 11 SEP 88, a machine-readable
  zone), the folding map with Andorra, the visa stamps ending in TOKYO, the police record, the homemade passport and checks,
  the Japanese papers and the House of Commons page, the crossed-out wall card. No real photos or faces anywhere.
- **Cast** (`src/tr/chars/cast3d.ts`): solid toon figures of the traveller, the customs officer, two guards and the
  detective, each with an expression face. Arm reaches (the finger on Andorra, the passport across the counter, the checks
  under the grille) are solved at start-up so the hands land on the props.
- **Look**: flat two-tone toon shading, ink outlines, banded amber lamp pools, dawn grade for the morning beats, camera
  motion blur on the whips. The "printed storybook" pass re-seeds every 4 frames (`src/tr/post.ts`). Its strength is a per-film
  mood (`src/tr/mood.ts`): `clean` is the default; this film sets `MOOD = 'mystery'` in story.ts (grain 5.5 %, blotch 7.5 %,
  paper fibres, vignette), because it is a history x mystery short.

## Rebuild

```bash
npm ci
node scripts/render.mjs bundle                                            # out/bundle_film
for k in 0 1 2 3; do node scripts/render.mjs $k 4 60 & done; wait         # out/frames/f0000.jpg ... f5159.jpg (resumable)
bash scripts/encode.sh                                                    # final/man_from_taured.mp4 (master)
bash scripts/encode_web.sh                                                # final/man_from_taured_web.mp4 (~90 MB)
```

Audio (Python 3 with numpy, scipy, soundfile, pyloudnorm):

```bash
python3 scripts/sound.py public/music.wav public/sfx.wav                  # drone + music-box bed, places and effects (seeded)
python3 scripts/kit_mix.py public/voice.wav public/music.wav public/sfx.wav 2580 --music -11 --sfx -7 --out public/mix.wav
```

`scripts/vo_prepare.py` made `public/voice.wav` and `src/tr/vo.ts` from the read, using word timings from faster-whisper
(`data/whisper_words_raw.json`). It added a 0.9 s pause before "Empty." and set the total length to 86.0 s.
Stills: `node scripts/stills.mjs Preview out/check 0,1200,3000 --rebundle`.

Camera clearance check: `node scripts/probe.mjs 0 86 0.0333 out/probe.jsonl --rebundle` renders a tiny depth and
object-ID image of every sampled frame (the `Probe` composition, `Engine.probe`). For each sample it reports the share of the frame nearer
than 0.3 m and 0.5 m to the lens, what is nearest, what sits at the near plane, and the largest lamp glow on screen. Use it
after any camera change: the camera must not pass through heads, walls or ceilings. Moves between rooms are whip-pan cuts
(`whip()` in story.ts), and passes through the hotel window and door go through a pane centre or are clipped by the near plane (`nearAt`).
With `--limbs` it reports any arm inside a body (`Person3D.armPen`) for every figure on screen. With `--sig` it dumps the story state per frame instead, which shows exactly which frames a story change touches.
The camera path, the actors and the prop timings are in `src/tr/story.ts`, the renderer in `src/tr/engine.ts`, the sets in
`src/tr/world/`, and the titles and captions in `src/tr/Overlay.tsx`.

## Transitions

`src/tr/transitions.ts`: whip-pan cuts (`whip()` in story.ts), phase-through (`PHASES`), melt / plane fade (`MELTS`, walls opt in
with `melt: [i]`; `PASS_STYLE` switches all crossings), fade to colour (`FADES`). This film uses whip cuts only (the lists are empty).

## Choices

- The hook follows option A of the beat sheet: the passport top-down on frame 0, its cover already swinging; TAURED CITIZEN
  types in; the stamp drops and freezes on "doesn't exist"; then a whip up to the traveller.
- Beat 3 ("T walks up to the desk") is played as a step up to the counter, because the hook already shows him there.
- The ending plays the opening whip backwards: across the counter, he looks up into the lens, then the camera tilts down onto
  the passport as its cover swings shut and open again, which is frame 0.
- Titles sit in the top band and word-synced captions in the caption band. The cast stays out of both except in face close-ups.
- The newspaper photo was left out, as asked. The English page shows only the heading and the one underlined word "Taured".

## Characters and Sculta
Characters are always the engine's own `Person3D` figures (`src/tr/chars/cast3d.ts`). `guides/cast/` holds their reference sheets:
`Character_References.pdf` and the images, rendered by the `CastSheet` composition. `guides/cast/CHARACTERS.md` explains how
to build a new cast and rebuild the sheets. Sculta is used for things and places only: `guides/props/` holds 77 props and 16 places (everyday plus eight genre sets) (scripts, GLBs, renders,
`Props_and_Places_References.pdf`, `build_all.sh`), loaded in a film with `src/tr/world/sculpt.ts` (`loadSculpt`).
The GLBs are copied to `public/sculpt/`. See `guides/props/PROPS_AND_PLACES.md`.
