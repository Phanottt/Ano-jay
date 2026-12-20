"""Word timings for the voice-over: data/vo_elevenlabs.mp3 -> data/whisper_words_raw.json (what vo_prepare.py reads).
Needs faster-whisper. Audio is decoded with ffmpeg and passed as an array (some faster-whisper/av combinations fail on file paths).
usage: python3 scripts/transcribe.py [data/vo_elevenlabs.mp3] [data/whisper_words_raw.json]"""
import json, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
src = sys.argv[1] if len(sys.argv) > 1 else "data/vo_elevenlabs.mp3"; out = sys.argv[2] if len(sys.argv) > 2 else "data/whisper_words_raw.json"
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, capture_output=True).stdout
audio = np.frombuffer(raw, dtype=np.float32)
segs, _ = WhisperModel("small.en", device="cpu", compute_type="int8").transcribe(audio, word_timestamps=True, language="en")
words = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words]
json.dump(words, open(out, "w")); print(len(words), "words ->", out)
