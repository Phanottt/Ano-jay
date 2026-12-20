# How to Keep a Snowman Alive in the Desert: animated short

9:16 (1080x1920), 60 fps, 74.0 s, one continuous take that loops: it opens on the 45° thermometer, sweeps over the dunes, rocks and cacti to the empty lot, and ends by swooping back to the thermometer (last frame = frame 0).
Built with the Boot Crumb studio engine (Remotion + three.js). Script and shot list: `reference/SCRIPT_AND_SHOTLIST.md`;
voice-over: the ElevenLabs read, saved as `data/vo_elevenlabs.mp3` (72.1 s of speech, so the film is 74 s instead of the 93 s estimated in the script).
**The mp3 is not in the zip**: put your own read there before `vo_prepare.py`. Without it the stills, layout and code still build (`src/tr/vo.ts` and the word times are included), but there is no voice track.

- `src/tr/story.ts`: the film as a pure function of time (camera, Builder, Snowman, Camel, light, props), timed to `src/tr/vo.ts`.
- `src/tr/world/desert.ts`: the lot, dunes, freezer, solar panels, batteries, cord, truck; `world/fx2.ts`: dust, beams, puffs.
- `src/tr/chars/`: the Builder (`cast3d.ts`), the Snowman and the Camel (`snowcast.ts`). Characters are rigged `Person3D`-style figures, not Sculta.
- `src/tr/engine.ts`: applies the story each frame (sky, grade, hard projected shadows, arm IK, effects). `src/tr/Overlay.tsx`: titles, captions, checklist ticks.

## Rebuild
```bash
npm ci
python3 scripts/vo_prepare.py                                   # public/voice.wav + src/tr/vo.ts (needs data/whisper_words_raw.json)
node scripts/render.mjs bundle
for k in 0 1 2 3; do node scripts/render.mjs $k 4 60 & done; wait   # out/frames/f0000.jpg ... f4439.jpg (resumable)
python3 scripts/sound.py public/music.wav public/sfx.wav
python3 scripts/kit_mix.py public/voice.wav public/music.wav public/sfx.wav 2220 --music -12 --sfx -8 --out public/mix.wav
bash scripts/encode.sh                                          # final/snowman_in_the_desert.mp4
```
Stills: `scripts/sheet2.sh <name> t1 t2 ...` renders the given times and tiles them into `out/<name>/sheet.png`.
