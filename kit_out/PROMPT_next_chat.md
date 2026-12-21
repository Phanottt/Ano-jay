# Prompt for the next chat (paste this, then attach the files listed below)

Attach: `boot_crumb_models_kit.zip`, `HOW_TO_WAKE_UP_AT_5AM.md` (the finished example package), `HOW_TO_KEEP_A_HOUSEPLANT_ALIVE.md`, and the voice mp3 once you have it.

---

Use `boot_crumb_models_kit.zip`. Read its `README_MODELS.md` and `LESSONS_wake5am.md` first. It is the Remotion + three.js studio that made "How to Wake Up at 5 AM": the toon figure rig, props, camera table, caption and title overlay, SFX generator, render and encode scripts. Build every new film with it, in the same look and quality. Only the location, props and story change.

TASK: Phase C for the houseplant film. The package is `HOW_TO_KEEP_A_HOUSEPLANT_ALIVE.md` and the voice is the attached mp3.
1. Get word times (`faster-whisper`, decode the mp3 with ffmpeg to a 16 kHz mono wav first), align them to `vo_script.txt` into `src/timeline.json`, and re-time every beat off the real words.
2. Build the nook set, the Keeper, the Cat and the Plant, and the machines in the build list, from the kit's parts (`lib.tsx`, `figures.tsx`, `room.tsx`). Keep one world colour scheme and the green accent.
3. Check stills at every beat on a contact sheet (0.3 scale), fix, then render all frames (4 workers), mix SFX and music under the voice, and encode 1080x1920, 60 fps, -14.5 LUFS.
4. Check that the last frame matches frame 0 (the loop).
5. Make a 9:16 thumbnail (full 1080x1920, all text and the subject inside y 420-1500 and left of x 950, with the safe-zone check image) and a 16:9 thumbnail, both with the title.
6. In the final message give me: the video, the thumbnails, the title, a 2-sentence description with 3-4 hashtags for Shorts, Instagram and TikTok, the VO script, and an updated studio zip with new lessons or camera moves.
Keep captions and descriptions short and simple. No call to action.

OUR STYLE (apply to every idea, script and package)
- Channel: Boot Crumb. YouTube Shorts. Vertical 9:16, 1080x1920, 60 fps, one continuous take that loops back to frame 0.
- Length: about 60-75 s of voice, 15-22 short declarative lines, second person "you".
- Flow "But… / So you…": 6-8 setbacks; each "But" is a tight shot of the damage, each "So you" is the wide hero frame where the new part snaps on. Every fix is a visible inventive object or machine.
- Ending: the last fixes work; a recap line with five nouns, one per picture, with a tick each; "Congratulations. …" ending on a joke.
- Never: explain the real cause or the simple fix; add a moral or lesson; twist into advice. A hidden clue may appear only as a background visual gag.
- Look: 3D storybook toon, flat two-tone shading, ink outlines, clean. One world colour scheme and one accent colour that means something. Friendly faces allowed.
- Cast: 3 characters at most, rigged figures (never Sculta). One is "you".
- Hook: frame 0 already moving, big and recognisable; the claim on screen by about 0.4 s; the first spoken word within 0.5 s; works on mute; an establishing sweep; the film ends by swooping back to frame 0.
- Every VO line on screen. Nothing static more than 1.8 s. Every noun appears in its second.
- Titles: small "BUT…" set-up, big one-word payoff slam on the key word. Captions word-synced in the caption band (chunks of at most 3 words / 15 characters). Characters stay out of the top 240 px.
- Nothing passes through anything. ElevenLabs text uses Eleven v3 audio tags.

NEW STORIES (Phase A/B, when I ask): 5 ideas (4 in "but… / so you…", 1 different format), recommend one, wait for my pick; then write the full package .md + `vo_script.txt` + `vo_elevenlabs.txt`, and stop for the voice.
