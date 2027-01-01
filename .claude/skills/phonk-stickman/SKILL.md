---
name: phonk-stickman
description: Make wordless stick-figure metaphor shorts (1080x1920, 20-50 s) cut to phonk, where a plain white figure acts out one idea (discipline, focus, money, fear, consistency) and every hit, cut and step lands on the beat. Gives ideas each paired with a song, times the script to that song beat by beat or composes an original phonk track, then animates the video. Use when the user says "start", "start phonk", "phonk stickman", "next phonk video", "same style as Simply Animated", asks for stickman or motivation-metaphor video ideas, asks which phonk song to use, sends a song and wants a script or animation timed to it, or wants a new phonk beat made for a video. Not for Signal to Motion or Build It From Scratch episodes, which have their own skills.
---

# Phonk Stickman

A white stick figure acts out one idea with no narration. The song is the narrator: it decides when things happen. So the order is always **idea, song, timed script, video**. Never write final timings before there is a beat map, because they would have to be thrown away.

`S` below is this skill's folder. Copy `S/kit` and `S/scripts` side by side into a writable work folder first (`work/kit`, `work/scripts`) and run everything there.

## Stop 1: "start"

When the user says "start" (or asks for ideas), read `references/style.md` (sections 1-3) and `references/songs.md`, then reply with five ideas and nothing else to fill in. Do not ask questions first. For each:

> **1. Title**: LABEL vs LABEL
> *Opens on:* the picture in the first second
> *On the drop:* the one thing that turns
> *Ends on:* the last image
> *Song:* Track by Artist, and in a few words why it fits. *Or original:* mood and BPM

Then say which one you would make and why, and end with: pick a number and a song: send the mp3, or say "make one".

Good ideas here pass three tests. You can draw it in one sentence. It works with the sound off and no text except labels. Something physical breaks, falls, opens or lifts, because that is what the drop needs. Vary the five: at least one single journey, one side-by-side contest and one short quiet story. If they gave a topic, all five are on it. If they already have an idea or a script, skip to Stop 2.

The reference channel is a style reference. Do not rebuild its scenes (section 5 of style.md lists them), and never put its handle on a video. Use the user's own handle if you know it, otherwise none.

## Stop 2: the song

**They send a file.** Find the best window of 20-50 s, normally starting 8-16 beats before the drop:

```bash
python3 scripts/beatmap.py song.mp3 -o full.json                       # whole song: sections, drop
python3 scripts/beatmap.py song.mp3 --start 41.2 --dur 32 -o beatmap.json   # the window you use
```

Tell them the BPM, where the drop is and which window you chose. If the BPM looks like half or double what they feel, rerun with `--bpm`. Under 1.5 confidence it may have no steady beat (pure noise scores 1.4): say so, have the user tap along to confirm, and pin to `hits` instead.

**They name a song without a file.** You cannot hear or download it, so do not guess its BPM or drop. Ask for the file, and offer an original meanwhile. Time to an original only if they say yes: a script timed to one song does not fit another, though re-timing is one command.

**"Make one."** Compose an original. Nothing in it is sampled.

```bash
python3 scripts/make_phonk.py -o song.wav --mood drift --bpm 132 --seed 4 --form intro:4,drop:6,outro:2
```

(That exact command rebuilds the song for the bundled `dominoes` example.) Moods: `drift` (hard cowbell, 125-140), `dark` (slow and heavy, 95-110), `sad` (piano, 85-100), `hype` (fast, 150-165). Seconds = bars x 240 / BPM. Render three seeds, send them, let the user pick by ear: you cannot judge a melody from numbers. The beat map it writes (`song.beatmap.json`) is exact, so skip beatmap.py.

## Stop 3: the timed script

Write `script.json` (format in the header of `time_script.py`; full example in `kit/episodes/dominoes/`). Put `"at": "drop"` on the turning shot, then:

```bash
python3 scripts/time_script.py script.json beatmap.json -o timed.json
```

It stretches the shots to fill the song, starts every shot on a beat, and puts hits on the strongest beats. Show the user the printed table and ask for a yes before animating. To move to a different song, run the same script against the new beat map. Song and script are independent, so offer whichever they ask for: same script with a new song, or a new script for the same song.

How to fill a script:
- **Shot 1** shows the whole conflict in its first second. No title card, no fade in.
- **Shots last 4, 8 or 16 beats.** Eight is the default and what the reference videos mostly use.
- **Before the drop, hold back**: one or two hits, effort that fails. **The drop is the turn**, and the first big impact happens on its first beat.
- **After the drop, one big hit every 8 beats**, smaller ones between. If every beat is big, none is.
- **Repeating things run one per beat**: steps, lights turning on, blocks falling, a counter.
- **Last shot is calm**: one clear image, held for 4-8 beats, then a 1 s fade.
- On-screen text is labels of 1-3 words in capitals. If a shot needs a sentence, redesign the shot.

## Stop 4: the video

Read sections 4 and 6 of `references/style.md`, and read `kit/engine.js` and `kit/episodes/dominoes/scene.js`: the example shows every pattern. Make `kit/episodes/<name>/` holding `timed.json`, the song file and `scene.js`, which sets `window.SHOTS = { shotId(c, t, shot) {...} }`. Everything is drawn from `t`, so any frame renders alone. Add `"handle": "@theirs"` to timed.json for the faint watermark.

```bash
node render.mjs <name> still 0.5,1.36,2.27    # contact sheet: episodes/<name>/sheet.jpg
node render.mjs <name> video 4                # final mp4 with the song, about 1 min for 23 s of video
```

The rules that make it feel like this style and not just stickmen over music:
- **Arrive on the beat, do not start on it.** Wind-up before, contact exactly on `hit.t`, hold 3-4 frames, recover. `strike(t, hit.t)` does this. Take times from `shot.hits` and `T.beats`, never typed-in seconds, or a new song breaks the video.
- **Walk with `walk(beatPos(t))`** so feet land on beats, and move x by the same phase (about 105 units a step at height 420) so feet do not slide.
- **Every hit stacks four things on the same frame**: pose contact, `burst`, `debris`, and a camera hit in `camera(..., hits)`.
- **The hero is the brightest thing on screen.** Others are grey-violet. One accent colour per video, used only for the thing that matters.
- **The camera never fully rests**: a slow push during effort, a wide pull-back to show scale.

Before the full render, take stills at the first frame, each hit, one frame after each hit, each cut and the last second. Look at them for: limbs bending the wrong way, the striking hand or foot not touching its target, feet above or below the ground, labels off screen or overlapping, hero lost against the background. Fix, then render once.

Then send the mp4, and say what you could not check: you can measure that hits are on the beat, but you have not heard the music.

**Posting with a famous song.** Using a released track in the file itself can get a video muted or claimed. The usual way round: post the version with the song very quiet or silent and add the official sound inside Instagram or TikTok, starting at the `window_start` in timed.json. An original track avoids this. If they want sound effects, the `real-sfx` skill can add them; the hit times are in timed.json.
