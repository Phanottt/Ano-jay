Use the Boot Crumb studio skill (boot-crumb-studio) and follow its three-phase workflow. Stop after Phase A and after Phase B and wait for me.

TOPIC / SEED: [one line: a topic, a "how to keep X alive / how to do Y" idea, or "surprise me"]
(Optional: paste a draft VO script and I'll rewrite it in our style instead of starting from ideas.)

PHASE A: STORY IDEAS
Give me 5 story ideas using the story-ideas template, then recommend one and wait for my pick.
Each idea needs a promise, frame 0, the 8-10 beats, cast, places, build cost, estimated length and risk.
Make 4 of the 5 ideas in the "but… / so you…" format. Make the last a different format.

OUR STYLE (apply to every idea, script and package)
- Channel: Boot Crumb. For YouTube Shorts. Vertical 9:16, 1080x1920, 60 fps, one continuous take that loops back to frame 0.
- Length: about 60-75 s of voice (about 2.4 words per second), 15-22 short declarative VO lines. Second person: "you".
- Flow: "But… / So you…". A problem, then a bigger machine, then a new problem.
  - Each "But" is a tight shot of the damage. Each "So you" is the wide hero frame where the new part snaps on.
  - 6-8 setbacks. Every fix is an inventive object or machine you can see.
- The ending, always:
  - the last fixes finally work;
  - a recap line listing five nouns, one per picture, with a checklist tick for each;
  - "Congratulations. …" ending on a joke.
- Never do this:
  - Do not explain the real cause or the "simple fix".
  - Do not add a moral or lesson.
  - Do not use a twist that turns the story into advice.
  - A hidden clue can appear as a background visual gag only.
- Style: 3D storybook toon look, flat two-tone shading, ink outlines, clean (no grain). One world colour scheme and one accent colour that means something. Friendly faces are allowed.
- Cast: 3 characters at most, built as rigged figures (never Sculta). One is "you".
- Hook:
  - Frame 0 is already moving, recognisable and big (an object with a number or clock reading works well).
  - The claim is on screen by about 0.4 s, and the first spoken word comes within 0.5 s.
  - It works on mute.
  - Then an establishing sweep over the surroundings until the first step.
  - The film ends by swooping back to frame 0 so the last frame equals frame 0.
- Camera transitions: if the next scene is near the previous one (same place and world state), use one moving camera with eased pans, no whip or whoosh. Use a whip-pan only when the place or world state changes. Prefer a pull back to show a character and what he built.
- Every VO line is shown on screen. Nothing static for more than 1.8 s. Every noun appears in its second.
- Titles: a small "BUT…" set-up with a big one-word payoff slam on the key word. Captions are word-synced, in the caption band. Characters stay out of the top 240 px.
- No call to action, DM keyword or "comment X" unless the narration itself says it.
- Nothing passes through anything. Camera moves come from the camera guide, with lens and speed noted.
- ElevenLabs text uses Eleven v3 audio tags ([curious], [sighs], [excited], [laughs], [whispers], [deadpan]).

PHASE B (after I pick, or if I pasted a script)
Write the full package .md using the package template: script and VO lines, look block, cast with locked descriptions, build list, per-line shot blocks (animation, camera angle and move and lens, lighting, titles, sound, prompts), lighting bible, ElevenLabs settings, v3-tagged VO text, estimated timeline, checks, and the thumbnail/captions plan. Also write vo_script.txt and vo_elevenlabs.txt. Then stop and tell me to record or generate the voice and send back the .md and the audio.

PHASE C (when I send the .md + audio)
Run workflow/new_film.sh, re-time everything off the real word times, then build the film, check stills at every beat, render, mix to -14.5 LUFS and encode.
Also make:
- A 9:16 thumbnail and a 16:9 thumbnail, with the title on them.
- The 9:16 one Shorts-safe: all text and the subject inside the centre square (y 420-1500) and left of x 950. Include the safe-zone check image.
- A simple title and a 2-sentence description with 3-4 hashtags for YouTube Shorts, Instagram and TikTok.
- An updated studio zip with any new lessons or camera moves.
Keep captions and descriptions short and simple.
