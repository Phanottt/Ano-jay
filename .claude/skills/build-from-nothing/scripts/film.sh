#!/bin/bash
# film.sh OUT_DIR SOUNDS_DIR world1 world2 world3      fast path: key moments -> 30 fps -> sound -> film.mp4 (1080x1920)
# About 10 minutes for three worlds on 4 CPU cores. SAMPLES, N and MUSIC=file.wav can be set in the environment.
set -e; K="$(cd "$(dirname "$0")" && pwd)"; O="$1"; SND="$2"; shift 2; mkdir -p "$O"; T0=$(date +%s)
pids=(); for w in "$@"; do python3 "$K/states.py" "$w" --out "$O" --n "${N:-22}" --samples "${SAMPLES:-4}" --threads 2 > "$O/$w.log" 2>&1 & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || { echo "states failed, see $O/*.log"; exit 1; }; done; echo "states $(( $(date +%s)-T0 ))s"
pids=(); for w in "$@"; do python3 "$K/comp.py" --states "$O" --world "$w" --out "$O/$w.mp4" & pids+=($!); done; for p in "${pids[@]}"; do wait "$p" || exit 1; done; echo "comp $(( $(date +%s)-T0 ))s"
C=(); : > "$O/list.txt"; for w in "$@"; do C+=("$O/${w}_cues.json"); echo "file '$w.mp4'" >> "$O/list.txt"; done
python3 "$K/sfx.py" --cues "${C[@]}" --sounds "$SND" --out "$O/sfx.wav" --tail 0 ${MUSIC:+--bed "$MUSIC"}
I=$(ffmpeg -hide_banner -nostats -i "$O/sfx.wav" -af ebur128 -f null - 2>&1 | awk '/^ *I:/{v=$2} END{print v}'); G=$(python3 -c "print(round(-14-($I),2))")   # fixed gain + limiter: no pumping
ffmpeg -v error -y -f concat -safe 0 -i "$O/list.txt" -i "$O/sfx.wav" -c:v copy -af "volume=${G}dB,alimiter=limit=0.8:level=false" -ar 48000 -c:a aac -b:a 256k -movflags +faststart -shortest "$O/film.mp4"; echo "film $(( $(date +%s)-T0 ))s -> $O/film.mp4"
