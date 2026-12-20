#!/usr/bin/env bash
# music + sfx stems (scripts/sound.py) -> mix.wav (voice untouched, -14.5 LUFS). Length comes from src/tr/vo.ts.
set -euo pipefail
cd "$(dirname "$0")/.."
TOTAL=$(grep -oE 'TOTAL = [0-9.]+' src/tr/vo.ts | head -1 | grep -oE '[0-9.]+$')
F30=$(python3 -c "print(round($TOTAL*30))")
python3 scripts/sound.py public/music.wav public/sfx.wav
python3 scripts/kit_mix.py public/voice.wav public/music.wav public/sfx.wav $F30 --music -12 --sfx -8 --out public/mix.wav
