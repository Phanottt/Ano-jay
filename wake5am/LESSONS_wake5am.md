# Lessons from "How to Wake Up at 5 AM" (studio update notes)

Built on `animated-shorts-kit v8.17` (Remotion + three.js). The Boot Crumb studio zip (skill, templates, `new_film.sh`, camera guide) was not available, so everything below is written against the kit.

## Voice and timing
- The real voice was 54.6 s (about 166 wpm), not the 72 s the package estimated. Always re-time from the audio: the whole film reads its beats from `src/timeline.json`.
- `faster-whisper` works offline for word times. Its `av` decode path can fail on newer `av` builds: decode the mp3 with ffmpeg to a 16 kHz mono wav and pass a numpy array instead.
- Whisper gives digits and splits words ("5", "a" ".m.", "ear" "muffs"). Align it to the script text word by word (merge those cases) so captions use the script spelling.
- "But" and "So" lines arrive back to back (no pauses). Plan each fix as a 0.3 s whip plus 1 s of action, not a long beat.

## Look (3D storybook toon, no external assets)
- Flat two-tone shading = `MeshToonMaterial` with a 2-texel nearest-filtered gradient map. Ink = an inverted-hull `BackSide` mesh scaled by +2 w on every axis. No ink on faces' small details.
- Unlit (`MeshBasicMaterial`) for clock faces and sound arcs keeps them white and flat under any light. Fake cast shadows with a flat dark blob offset to the lower right.
- Sound arcs = partial `TorusGeometry` (arc = pi/2), thick tube. At close cameras they land off-screen: size them to the visible width, not the object.
- Dawn is one global value that lerps the key colour, ambient colour and the set colours. It must fade back to night before the loop seam.

## Rigs without Sculta
- One figure rig (torso, head, 2-bone IK arms and legs, face from flat parts) re-coloured for the band. Elastic IK (bones stretch up to 3x) lets a sleeping arm reach 20 clocks without teleporting.
- A lying figure = `rotation order 'YXZ'`, pitch -90 degrees. Convert world targets to figure space with an `Object3D` matrix.
- Land a tumbling figure face-up if the face must be seen in the next beat. A face-down landing hides it.

## Camera
- One keyed table `[t, pos, look, fov]`. Segments shorter than 0.5 s use a quintic ease (the whip); screen blur comes from the measured camera speed, so every cut gets a matching whip blur for free.
- Drift = sines whose period divides the film length, so frame 0 and the last frame match.
- Hero frame H must include the dresser (phone) and the clocks: check it at 0.3 scale, not only the bed.
- Close-ups: keep 1.2 m or more from a head at 36-46 degrees fov. 0.5-0.8 m crops the subject.
- Over-the-shoulder shots need height (3 m), or the shoulder blocks the target.

## Loop
- At the seam: the hero clock returns to the nightstand at 5:00 and rings, the 20 clocks scale away under the blur, the dawn fades to night, the machines hide. Check frame 0 against the last frame side by side.

## Captions
- Chunk by a 15-character budget (max 3 words). Scale the font from the character count. Single long words (CONGRATULATIONS) otherwise overflow.

## Speed (4 cores, software GL)
- 1080x1920, 60 fps, about 0.33 s per frame with 4 browser workers, 60-frame chunks. 3,300 frames in about 6 minutes. Full-res stills: about 1.2 s.
- Stills at 0.3 scale (about 1 s each) in a contact sheet found almost every problem. Do this before any full render.
