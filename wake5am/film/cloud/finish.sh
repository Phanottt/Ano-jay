#!/usr/bin/env bash
# bash cloud/finish.sh  -> out/how_to_wake_up_at_5am.mp4 (1080x1920, 60 fps, H.264 + AAC, -14.5 LUFS)
set -e; cd "$(dirname "$0")/.."
N=$(ls out/frames | wc -l); [ "$N" -eq 3300 ] || { echo "need 3300 frames, have $N"; exit 1; }
# voice (padded to 55 s) + sfx/music ducked under the voice
ffmpeg -v error -y -i public/vo.mp3 -i audio/sfx_music.wav -filter_complex \
"[0:a]aresample=48000,apad=whole_dur=55,atrim=0:55,asplit=2[v][vs];[1:a]volume=-9dB[s];[s][vs]sidechaincompress=threshold=0.02:ratio=8:attack=5:release=250[sd];[v][sd]amix=inputs=2:normalize=0,alimiter=limit=0.95[m]" -map "[m]" -ac 2 out/mix_raw.wav
M=$(ffmpeg -hide_banner -nostats -i out/mix_raw.wav -af loudnorm=I=-14.5:TP=-1.5:LRA=9:print_format=json -f null - 2>&1 | python3 -c "
import sys,json,re;t=sys.stdin.read();j=json.loads(t[t.rindex('{'):]);print(f\"measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}\")")
ffmpeg -v error -y -i out/mix_raw.wav -af "loudnorm=I=-14.5:TP=-1.5:LRA=9:$M:linear=true,aresample=48000" out/mix.wav
ffmpeg -v error -y -framerate 60 -i out/frames/f%04d.jpg -i out/mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -r 60 -c:a aac -b:a 192k -movflags +faststart -t 55 out/how_to_wake_up_at_5am.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of compact out/how_to_wake_up_at_5am.mp4
ffmpeg -hide_banner -nostats -i out/how_to_wake_up_at_5am.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2
