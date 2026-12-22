#!/usr/bin/env bash
# stills at the given times (seconds) as one sheet: bash scripts/check.sh name "1,2,3" [cols] [--rebundle]
cd "$(dirname "$0")/.."
F=$(python3 -c "print(','.join(str(round(t*60)) for t in [$2]))")
rm -rf out/$1; node scripts/stills.mjs Film out/$1 $F --scale 0.35 $4 2>&1 | grep -v "^Film" | head -12
python3 scripts/sheet.py out/$1 out/$1.jpg ${3:-6}
