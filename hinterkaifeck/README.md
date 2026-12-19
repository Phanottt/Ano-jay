# Hinterkaifeck (1922): animated short

9:16 (1080x1920), 60 fps, 52.0 s, one continuous camera take that loops (the last frame matches frame 0).
Script and voice-over: `Hinterkaifeck_Script_and_VO_2.md` and the ElevenLabs read (`data/vo_elevenlabs.mp3`).
Look: the characters, the Option A palette and the places P1 to P7 from the Tiny Plots character design PDF.

Deliverable: `final/hinterkaifeck_1922.mp4` (H.264 tagged BT.709, AAC 256k, about -14.5 LUFS, true peak below -1 dBTP).

## Rebuild

```bash
npm ci
node scripts/render.mjs bundle                                            # out/bundle_film
for k in 0 1 2 3; do node scripts/render.mjs $k 4 60 & done; wait         # out/frames/f0000.jpg ... f3119.jpg
bash scripts/encode.sh                                                    # final/hinterkaifeck_1922.mp4
```

Audio (Python 3 with numpy, scipy, soundfile, pyloudnorm):

```bash
python3 scripts/sound.py public/music.wav public/sfx.wav                  # wind/drone bed + effects, seeded
python3 scripts/kit_mix.py public/voice.wav public/music.wav public/sfx.wav 1560 --music -12 --sfx -8 --out public/mix.wav
```

`scripts/vo_prepare.py` made `public/voice.wav`, `data/words.json` and `src/hk/vo.ts` from the read.
Checks: `npx tsx scripts/gate.ts` (Andreas against the caption safe zones, every frame), `npx tsx scripts/jolt.ts` (one-frame camera
jolts), `npx tsx scripts/views.ts` (his sprite view changes), `node scripts/stills.mjs Film out/check 600,1800` (stills).
Story timing and the camera path are in `src/hk/story.ts`; the sets are in `src/hk/world/`, the characters in `src/hk/chars/draw.ts`.

## Where the script and the PDF disagree, and what was chosen

- Camera: the script's single moving take wins over the PDF's locked cameras. The PDF's places and shots are staged inside the
  take: the low forest-edge view (P1) on "They start at the tree line", the farmstead wide (P3, in place of the roof flyover),
  the neighbours' doorway (P6), the attic (P4), a straight-on kitchen (P5), a close-up while he listens, the farm at night (P7).
- Characters: Andreas Gruber, the neighbour couple and the intruder silhouette are drawn from the PDF. The PDF has no back
  view of Andreas, so one was drawn to match for the shots where he walks away from camera.
- 60 fps (the kit's standard) instead of the script's 30.
- Length: 52.0 s, set by the real read (51.5 s) rather than 60 s. The read had no pause after "Nobody."; about 1.5 s of
  silence was added there, as the script asks.
- The moon sits low so it stays clear of the title; the six windows go dark east to west on "One by one, the lights went out".
- Nothing graphic is shown. The window silhouette is dramatized, as the script's pinned comment says.

## 3D props from sculta

Props can be modelled with [sculta](https://www.npmjs.com/package/sculta-3d) instead of hand-assembled boxes.
`models/kitchen_lamp.sculta` is the script (preview + `.glb` alongside); `node scripts/glb2ts.mjs models/kitchen_lamp.glb src/hk/world/kitchenLamp.ts`
bakes it into plain arrays that `src/hk/world/farm.ts` turns into toon-shaded meshes (no loader at render time).
Rebuild: `npx -y -p sculta-3d sculta eval --scene --out models/kitchen_lamp.glb models/kitchen_lamp.sculta`, then the bake line above.
