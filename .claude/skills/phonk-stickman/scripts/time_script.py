#!/usr/bin/env python3
"""Lock a script to a song: every shot starts on a beat, the turn lands on the drop.

  python3 time_script.py script.json beatmap.json [-o timed.json] [--fps 30]

script.json: {"title": "...", "shots": [
  {"id": "climb", "see": "what happens", "beats": 8, "label": "DISCIPLINE", "hits": ["kicks the TV"]},
  {"id": "turn",  "see": "...", "beats": 8, "at": "drop"} ]}
beats  = wished length (a weight; stretched to fill the song). "fixed": true keeps it exact.
at     = "drop" puts the shot on the drop. A number puts it on that second (nearest beat).
hits   = impacts inside the shot, in order. {"do": "...", "beat": 4} pins one to a beat of the shot.
Prints the timed script as a table and writes timed.json for the animation.
"""
import argparse, json, sys

def spread(shots, a, b):
    """Integer beat counts for shots so they fill beats a..b exactly, favouring whole 4s."""
    n = b - a; fix = sum(s["beats"] for s in shots if s.get("fixed")); flex = [s for s in shots if not s.get("fixed")]
    if n - fix < 2 * len(flex) or (not flex and n != fix):
        sys.exit(f"Shots {[s['id'] for s in shots]} do not fit: {n} beats available, {fix} fixed + {len(flex)} flexible (2 beats minimum each). "
                 "Cut a shot, free a fixed one, or start the song earlier/later.")
    w = sum(s["beats"] for s in flex) or 1; out, used, acc, k = [], 0, 0., 0
    for s in shots:
        if s.get("fixed"): out.append(s["beats"]); continue
        k += 1; acc += s["beats"] / w * (n - fix); left = len(flex) - k
        want = acc - used
        v = n - fix - used if left == 0 else 4 * round(want / 4) if want >= 3 else 2
        v = max(2, min(v, n - fix - used - 2 * left)); used += v; out.append(v)
    return out

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script"); ap.add_argument("beatmap"); ap.add_argument("-o", "--out", default="timed.json"); ap.add_argument("--fps", type=int, default=30)
    a = ap.parse_args(); S = json.load(open(a.script)); M = json.load(open(a.beatmap)); B = M["beats"]; end = M["duration"]
    if len(B) < 8: sys.exit("Fewer than 8 beats in this song window.")
    shots = S["shots"]; nb = len(B)
    for s in shots: s.setdefault("beats", 8)
    near = lambda t: min(range(nb), key=lambda i: abs(B[i] - t))
    bt = lambda i: 0. if i <= 0 else B[i] if i < nb else end        # shot 1 always opens on frame 0
    pins = [(0, 0)]
    for i, s in enumerate(shots):
        if "at" not in s: continue
        t = M.get("drop") if s["at"] == "drop" else s["at"]
        if t is None: sys.exit("This song has no clear drop. Give the shot a second instead, e.g. \"at\": 12.5")
        if i == 0:
            if near(t) > 0: print("note: the first shot always starts at 0, its \"at\" is ignored", file=sys.stderr)
            continue
        pins.append((i, near(t)))
    pins.append((len(shots), nb)); cur = []
    for (i, x), (j, y) in zip(pins, pins[1:]):
        if y <= x: sys.exit("Pinned shots are out of order.")
        if j > i: cur += spread(shots[i:j], x, y)
    strong = {}
    for t, v in M["hits"]:
        k = near(t)
        if abs(B[k] - t) < .07: strong[k] = max(v, strong.get(k, 0))
    bars = {near(t) for t in M["bars"]}
    b0 = 0; out = []
    for s, n in zip(shots, cur):
        hs = s.get("hits", []); hits = []; prev = b0
        for q, h in enumerate(hs):
            h = dict(h) if isinstance(h, dict) else {"do": h}
            if "beat" in h: k = b0 + h["beat"]
            else:
                mid = b0 + (q + 1) * n / (len(hs) + 1)
                c = [k for k in range(prev + 1, b0 + n) if abs(k - mid) <= max(1, n / (len(hs) + 1) / 2)] or [prev + 1]
                k = max(c, key=lambda k: strong.get(k, 0) + .5 * (k in bars) - .15 * abs(k - mid))
            if not (b0 <= k < b0 + n): sys.exit(f"Hit '{h['do']}' falls outside shot '{s['id']}' ({n} beats). Fewer hits or a longer shot.")
            prev = k; t = bt(k); hits.append(dict(do=h["do"], beat=k - b0, t=round(t, 3), frame=round(t * a.fps)))
        t0, t1 = bt(b0), bt(b0 + n)
        out.append({**{k: v for k, v in s.items() if k not in ("hits", "at", "fixed")}, "beats": n, "start": round(t0, 3), "end": round(t1, 3),
                    "f0": round(t0 * a.fps), "f1": round(t1 * a.fps), "hits": hits}); b0 += n
    json.dump(dict(title=S.get("title", ""), fps=a.fps, bpm=M["bpm"], duration=end, drop=M.get("drop"), song=M.get("song"),
                   window_start=M.get("window_start", 0), beats=B, bars=M["bars"], shots=out), open(a.out, "w"), indent=1)
    print(f"**{S.get('title','')}** - {end:.1f} s, {M['bpm']} BPM, drop at {M.get('drop')}\n\n| Time | Beats | On screen | Label | Hits on the beat |\n|---|---|---|---|---|")
    for s in out:
        d = " **DROP**" if M.get("drop") is not None and abs(s["start"] - M["drop"]) < .05 else ""
        lab = s.get("label", ""); lab = " / ".join(lab) if isinstance(lab, list) else lab
        print(f"| {s['start']:.2f}-{s['end']:.2f}{d} | {s['beats']} | {s.get('see','')} | {lab} | {'; '.join(h['do'] + ' @' + format(h['t'], '.2f') for h in s['hits'])} |")
main()
