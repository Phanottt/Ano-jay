#!/usr/bin/env bash
# Encode out/frames/f0000.jpg ... + public/mix.wav into the delivery MP4 (same recipe as the kit's cloud/encode.py):
#   Remotion JPEG frames are BT.601 full range -> convert to BT.709 limited range and tag it, so players show true colours.
#   bash scripts/encode.sh [out.mp4] [mix.wav]
set -euo pipefail
cd "$(dirname "$0")/.."
TOTAL=$(grep -oE 'TOTAL = [0-9.]+' src/tr/vo.ts | head -1 | grep -oE '[0-9.]+$'); N=$(python3 -c "print(round($TOTAL*60))")
OUT="${1:-final/film.mp4}"; MIX="${2:-public/mix.wav}"
[ "$(ls out/frames | wc -l)" -eq "$N" ] || { echo "out/frames must hold $N frames"; exit 1; }
mkdir -p "$(dirname "$OUT")"
TOF='scale=in_range=pc:in_color_matrix=bt601:flags=accurate_rnd+full_chroma_int,format=gbrp'
TO709='scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p'
ffmpeg -y -v error -framerate 60 -start_number 0 -i out/frames/f%04d.jpg -i "$MIX" \
  -filter_complex "[0:v]$TOF,$TO709[v]" -map '[v]' -map 1:a -af apad -shortest -c:a aac -b:a 256k -ar 48000 \
  -frames:v $N -c:v libx264 -preset slow -crf 17 -profile:v high -r 60 -g 120 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart "$OUT"
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,pix_fmt,color_space,color_range -of csv=p=0 "$OUT"
ls -la "$OUT"
