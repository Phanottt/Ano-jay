#!/usr/bin/env python3
"""Place per-line ElevenLabs clips on the cue times from vo_cues.json.
Usage: python3 assemble_vo.py <folder with 01.mp3..20.mp3> [out.wav]
Needs ffmpeg + ffprobe on PATH."""
import json, subprocess, sys, os, tempfile

folder = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(folder, "voice.wav")
here = os.path.dirname(os.path.abspath(__file__))
cues = json.load(open(os.path.join(here, "vo_cues.json")))
total = cues[-1]["start"] + cues[-1]["slot"] + 1.0

def dur(p):
    r = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",p],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())

inputs, filters, labels, report = [], [], [], []
for i, c in enumerate(cues):
    path = os.path.join(folder, c["file"])
    if not os.path.exists(path):
        sys.exit(f"missing {path}")
    d = dur(path)
    ms = int(round(c["start"] * 1000))
    inputs += ["-i", path]
    filters.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}:all=1[a{i}]")
    labels.append(f"[a{i}]")
    flag = "OK"
    if d > c["slot"]: flag = f"TOO LONG by {d - c['slot']:.2f}s (overlaps next line)"
    elif d < c["target_len"] * 0.8: flag = "short (animation will hold)"
    report.append(f"{c['line']:02d}  start {c['start']:5.1f}  real {d:5.2f}s  target {c['target_len']:4.1f}s  slot {c['slot']:4.1f}s  {flag}")

graph = ";".join(filters) + ";" + "".join(labels) + f"amix=inputs={len(cues)}:normalize=0:dropout_transition=0,apad=whole_dur={total:.2f}[m]"
subprocess.run(["ffmpeg","-y","-v","error", *inputs, "-filter_complex", graph, "-map","[m]","-t",f"{total:.2f}","-ar","48000",out], check=True)
open(os.path.join(folder, "vo_report.txt"), "w").write("\n".join(report) + "\n")
print("\n".join(report)); print("wrote", out)
