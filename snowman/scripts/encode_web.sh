#!/usr/bin/env bash
# Same picture recipe as encode.sh, but 2-pass to a fixed size (~90 MB) so the file fits under GitHub's 100 MB limit.
#   bash scripts/encode_web.sh [out.mp4] [mix.wav] [video kbps]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-final/man_from_taured_web.mp4}"; MIX="${2:-public/mix.wav}"; VB="${3:-8100}"; N=5160
[ "$(ls out/frames | wc -l)" -eq "$N" ] || { echo "out/frames must hold $N frames"; exit 1; }
mkdir -p "$(dirname "$OUT")"; LOG="$(mktemp -d)/x264"
TOF='scale=in_range=pc:in_color_matrix=bt601:flags=accurate_rnd+full_chroma_int,format=gbrp'
TO709='scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p'
V="-frames:v $N -c:v libx264 -preset slow -b:v ${VB}k -maxrate $((VB*2))k -bufsize $((VB*4))k -profile:v high -r 60 -g 120 -passlogfile $LOG"
C="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -y -v error -framerate 60 -start_number 0 -i out/frames/f%04d.jpg -vf "$TOF,$TO709" $V -pass 1 $C -an -f mp4 /dev/null
ffmpeg -y -v error -framerate 60 -start_number 0 -i out/frames/f%04d.jpg -i "$MIX" \
  -filter_complex "[0:v]$TOF,$TO709[v]" -map '[v]' -map 1:a -af apad -shortest -c:a aac -b:a 192k -ar 48000 \
  $V -pass 2 $C -movflags +faststart "$OUT"
ls -la "$OUT"
