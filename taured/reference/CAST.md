# The Man from Taured · cast (new; drawn in the Tiny Plots style)
Code: `code/src/taured/chars/draw.ts` (same rig, outline and helpers as `src/hk/chars/draw.ts`), colours `code/src/taured/palette.ts`.
Sheet: `TAURED_CAST_SHEET.png`, or the Remotion composition `TauredCharSheet`, or `npx tsx scripts/taured_sheet.ts`.
All five are 2D cut-outs, used with `Cutout` exactly like Andreas. One `Pose` type for everyone:
`view` (front/threeq/side/back) · `flip` · `expr` · `look` · `walk`+`phase` · `headTilt` · `bob` · `armL`/`armR` (extra swing) ·
`propL`/`propR` (briefcase, passport, passportOpen, stamp, notebook, point, checks) · `shrug`.

| Role (kit role) | Look | Expressions used | Acts |
|---|---|---|---|
| The traveller (the one we follow) | dark fedora with a pinched crown, short dark beard, taupe suit `#7A7064`, red tie, brown briefcase, maroon passport | calm, smile, puzzled, insistent, uneasy, shocked | walk with briefcase, hand over passport, point at the map, shrug, turn to lens |
| Customs officer (the witness) | navy uniform, stiff peaked cap with silver badge, round glasses | calm, suspicious, puzzled, shocked | read passport, raise stamp, stamp frozen mid-air |
| Hotel guards ×2 (the witnesses) | slate-teal tunic, belt, white gloves; `tall` (thin, small moustache) and `stout` (round) | bored, uneasy, shocked | stand at the door, reach and open it |
| Detective (the police file) | stone-grey trench coat, turned-up collar, no hat, notebook. Generic, not a likeness of the real officer | calm, skeptical, suspicious | open the file, write, close it |

Palette rule kept: nothing on the cast is amber (badges and clasps are silver). The traveller is the only warm-neutral figure,
so the eye finds him in every wide shot. No real photos or likenesses of real people.
