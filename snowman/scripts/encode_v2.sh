#!/usr/bin/env bash
# v2 video from out/frames + the ORIGINAL audio stream copied untouched from the earlier encode.
#   bash scripts/encode_v2.sh [before.mp4] [out.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
BEFORE="${1:-final/snowman_in_the_desert_v1_before.mp4}"; OUT="${2:-final/snowman_in_the_desert_v2.mp4}"
TOTAL=$(grep -oE 'TOTAL = [0-9.]+' src/tr/vo.ts | head -1 | grep -oE '[0-9.]+$'); N=$(python3 -c "print(round($TOTAL*60))")
[ "$(ls out/frames | wc -l)" -eq "$N" ] || { echo "out/frames must hold $N frames"; exit 1; }
TOF='scale=in_range=pc:in_color_matrix=bt601:flags=accurate_rnd+full_chroma_int,format=gbrp'
TO709='scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p'
ffmpeg -y -v error -framerate 60 -start_number 0 -i out/frames/f%04d.jpg -i "$BEFORE" \
  -filter_complex "[0:v]$TOF,$TO709[v]" -map '[v]' -map 1:a -c:a copy \
  -frames:v $N -c:v libx264 -preset slow -crf 17 -profile:v high -r 60 -g 120 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart "$OUT"
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,pix_fmt -of csv=p=0 "$OUT"; ls -la "$OUT"
