# The Man from Taured · script, hook and beat sheet

Format: 1080x1920, 60 fps, one continuous take, loops back to frame 0. Tiny Plots look (`references/06_LOOK.md`).
Length: **about 86 s** (209 words at ~145 wpm). Why not 60: this story has two acts. The legend (0–38 s) and the
real police file (38–80 s). The reveal at ~38 s ("But Japanese police records tell a different story") works as a
second hook, so the viewer who stayed for the mystery stays again for the answer. Cutting to 60 s would mean dropping
the reveal, and the reveal is what makes this version different from the hundred other Taured shorts.

## Facts (checked; do not sharpen)
The legend (told as legend, "that's how the story goes"):
- July 1954, Haneda Airport, Tokyo. A man in a suit; passport from "Taured".
- Asked to show it on a map, he points to Andorra; says Taured is between France and Spain and over 1,000 years old.
- His passport has stamps from many airports, including earlier visits to Tokyo.
- Put in a hotel room with two guards outside; room high up, no balcony. Next day the room is empty; never found.

The record (Japanese press of the time and police officer Atsuyuki Sasa's account, as reported by Skeptoid #961):
- October 1959, not 1954. A man calling himself John Zegrus.
- About three months after arriving he tried to cash traveller's checks at two Tokyo banks with a homemade,
  crudely forged passport. He claimed to be a diplomat of a country that does not exist ("Negusi-Habesi").
- Police could verify none of his claims. Tried for attempted fraud, served one year, deported (to Hong Kong).
- "Taured" is not in the Japanese reports. It first appears in a British MP's speech in the House of Commons,
  29 July 1960.
The passport image that circulates online (`reference/online_taured_passport_fanmade.png`) is NOT from 1954: its
birth date is 11 SEP 1988 and it has a modern machine-readable zone. The film uses a redrawn version of it as the legend's
passport, then exposes the birth date at ~37 s. Never present it as a real document.
Left out on purpose: his common-law wife (would need a sixth character), and an incident at his sentencing.

## Hook (0–3 s): three options

**A · The passport (picked)** — board: `lookdev/hook_1.6s_textured.png`
- 0.0 s  Top-down, close: the Taured passport (the online one, redrawn: UNITED KINGDOM OF TAURED, the drawn traveller in the
  photo box) fills ~60 % of the frame, cover already swinging open. Officer's navy cuffs at
  the edges. Title builds: THIS PASSPORT IS FROM (96 px). VO starts at 0.1 s on "This passport".
- 0.5 s  The page lands open. Nationality: T-A-U-R-E-D C-I-T-I-Z-E-N types in letter by letter (typewriter clacks).
- 1.2 s  Title: A COUNTRY THAT … The officer's stamp drops into frame above the page.
- 1.6 s  **DOESN'T EXIST.** slams (200 px). The stamp stops one centimetre above the page and freezes. Thud, then
  silence. Hold to 2.4 s.
- 2.4 s  Whip up across the counter to the traveller: calm, polite half-smile, fedora, briefcase. → "Tokyo, July 1954."
- Checklist: moving on frame 0 ✓ · instantly readable object (a passport) ✓ · biggest element ≥ 40 % and moving ✓ ·
  extraordinary event before 3 s (the frozen stamp) ✓ · payoff lands 1.6 s ✓ · first word 0.1 s and it is the subject ✓ ·
  works on mute ✓ · speaks to the viewer's own world (everyone has stood at passport control) ✓

**B · The empty room** — "Two guards. One locked door. By morning, he was gone." Opens on the door handle turning, door
swings, empty bed. Strong, but it spends the best twist of the legend in second one and leaves the middle flat.

**C · The map** — "He pointed at this spot and said: my country." A finger lands on Andorra, the label peels off and
TAURED is written underneath, then rubbed out. Good, but a map is abstract on a phone at frame 0; the passport reads faster.

**Why A:** it is a recognisable object, close, on frame 0, already moving, and the payoff is a physical event (the stamp
that refuses to land) instead of a still card. Same shape as the Hinterkaifeck hook that worked: show the noun, slam the payoff.

## Voice-over (plain, for the voice generator)
This passport is from a country that doesn't exist. Tokyo, July 1954. At least, that's how the story goes. A man in a suit lands at Haneda Airport. Customs opens his passport. Country: Taured. Nobody has ever heard of it. So they hand him a map. He points to Andorra, between France and Spain. Taured, he insists. A thousand years old. His passport is full of stamps. Some from earlier trips to Tokyo. So they lock him in a hotel room, high up, no balcony. Two guards outside the door. The next morning, they open it. Empty. He's never seen again. And that passport you've seen online? Look at the birth date. 1988. But Japanese police records tell a different story. October 1959. A man calling himself John Zegrus tries to cash traveller's checks at two Tokyo banks. His passport is homemade. His country doesn't exist either. He didn't vanish. He went to prison for a year, then he was deported. And the name Taured? It's not in the Japanese reports at all. It first appears the next summer, in a speech in the British Parliament. Police never confirmed a single thing he said about himself. So who was he? And where did he really come from?

Delivery: documentary narrator, low and calm, ~145 wpm. One intended pause: ~1.5 s before "Empty." Lift the energy
slightly on "But Japanese police records…" (the turn). Last two questions softer and slower.

## Beats
Cast: T = the traveller · O = customs officer · G1/G2 = the guards · D = the detective. Places marked * are new sets.

| # | ~Time | VO line | On screen in that second | Place | Move | Sound |
|---|---|---|---|---|---|---|
| 1 | 0.0 | This passport is from a country that doesn't exist. | Hook A above. O's hands, passport, frozen stamp | *customs desk, top-down | static → whip up 2.4 s | page flip, clacks, stamp thud, silence |
| 2 | 3.0 | Tokyo, July 1954. At least, that's how the story goes. | T across the counter, calm; behind him the 1950s hall, amber hanging lamps, a propeller plane outside the tall windows. "JULY 1954" stamps onto screen, then a ripple warps it on "story goes" | *customs hall | crane up and back over the counters | hall murmur, prop engine far off |
| 3 | 7.5 | A man in a suit lands at Haneda Airport. Customs opens his passport. Country: Taured. | T walks up to the desk (walk, briefcase); hands over the passport; O opens it, suspicious brow | customs hall | track with T, push in to the desk | footsteps on tile |
| 4 | 13.0 | Nobody has ever heard of it. So they hand him a map. | O turns to a second officer (O re-used, back view); a folded map slaps onto the counter and unfolds | customs desk | tilt down, top-down on the map | paper unfold |
| 5 | 16.0 | He points to Andorra, between France and Spain. Taured, he insists. A thousand years old. | T's finger lands on the tiny dot between France and Spain; T insistent face close-up; O's eyebrow climbs | *map + desk | push to T's face, 50 mm | finger tap |
| 6 | 21.5 | His passport is full of stamps. Some from earlier trips to Tokyo. | Top-down: pages fan, stamps thud in one by one (like the boot prints), the last ones read TOKYO | customs desk | top-down glide along the pages | stamp thuds every 0.1 s |
| 7 | 25.5 | So they lock him in a hotel room, high up, no balcony. Two guards outside the door. | Camera rises through the ceiling into night sky, swings round to a tall 1950s hotel: one amber window high up. Push through the glass: T sits on the bed, briefcase beside him. Back out through the door: G1 and G2 either side, bored | *hotel exterior, *room, *corridor | crane + push through glass + through door | city hum, key turning in lock |
| 8 | 31.5 | The next morning, they open it. … Empty. | Dawn grey floods the corridor window. G2 reaches, door swings. **Pause.** The bed is made, the window shut, the briefcase gone. "Empty." G1 alarmed | corridor → room | slow push through the doorway | door creak, silence (music out) |
| 9 | 36.0 | He's never seen again. | Pull out through the window: the hotel at dawn, the one window now dark | hotel exterior | pull back and up | wind, one low note |
| 9b | 37.5 | And that passport you've seen online? Look at the birth date. 1988. | **First crack.** Whip down from the hotel to the desk: the same passport as frame 0. Push in on the birth date; a red pencil circles "11 SEP /SEPT 88" on "birth date"; "born 1988" lands as a caption on "1988". Board: `lookdev/reveal_born_1988_textured.png` | customs desk, top-down | whip + push in | pencil squeak, one low hit on "1988" |
| 10 | 43.0 | But Japanese police records tell a different story. | **The turn.** The passport is swept aside; a file folder slams onto the desk; D (detective) opens it. Rubber stamp on the cover | *police office | whip pan, 8 frames | folder slam, music re-enters harder |
| 11 | 46.0 | October 1959. A man calling himself John Zegrus tries to cash traveller's checks at two Tokyo banks. His passport is homemade. His country doesn't exist either. | "OCTOBER 1959" stamps over "JULY 1954" (the date from beat 2 gets crossed out). T — same man — at a bank counter, slides checks across. Close on the passport: glue, crooked stamp, hand-drawn crest | *bank counter, desk top-down | push through the folder photo into the bank | cash drawer, pen scratch |
| 12 | 57.5 | He didn't vanish. He went to prison for a year, then he was deported. | Hard contrast with beat 8: a cell door closes on T (uneasy). A calendar flips 12 pages. A plane lifts off from the same windows as beat 2 | *cell, customs hall windows | push past bars, whip to windows | cell door clang, calendar flicks, engine |
| 13 | 63.5 | And the name Taured? It's not in the Japanese reports at all. It first appears the next summer, in a speech in the British Parliament. | Top-down: Japanese newspaper columns scroll past, no TAURED anywhere (D runs a finger down). Then a printed English page slides over it, one word underlined in red pencil: Taured | desk top-down | glide | paper slide, pencil scratch |
| 14 | 73.5 | Police never confirmed a single thing he said about himself. | D closes the file, skeptical. Behind him on the wall, T's mugshot-style card (drawn, no real photo) with every line of text crossed out | police office | slow pull back | |
| 15 | 77.5 | So who was he? And where did he really come from? | T in the customs hall again, turning to look straight into the lens, polite half-smile. Camera falls past him down onto the desk: his passport, cover swinging shut … and open again = frame 0 | customs hall → desk | crane down to top-down, match frame 0 | music thins to the hook's silence |

## End card (beat 15, as in the Hinterkaifeck film)
Centred stack, one line per sentence, rising in as spoken: "So who was he?" / "And where did he really come from?"

## Check before building
- [x] Every noun in the VO is on screen in its second (passport, map, Andorra, stamps, hotel room, guards, checks, banks, prison, Parliament)
- [x] No silence > 0.8 s without an action (the 1.5 s pause before "Empty." = the door swinging open)
- [x] No hold > 1.8 s without movement in frame
- [x] No violence; no real photos of real people; the detective is a generic figure, not a likeness of the real officer
- [x] Ends on a question; last frame = frame 0

## Texture (not smooth): the "printed storybook" pass
Every frame goes through `code/src/taured/texture.ts` after the ink pass (or on each cut-out canvas and prop card):
- **wobble** 2.2 px: outlines and edges pushed by soft noise, so lines look hand-cut, not vector-perfect
- **blotch** 11 %: big soft patches of uneven ink in every flat fill (gouache / risograph feel)
- **grain** 10 %: paper tooth on every pixel; **fibres**: faint paper fibres and specks
- **boil**: re-seed the texture every 4 frames (15 fps "on fours"), so the paper lives like stop-motion while the camera
  stays smooth. Pass the frame number as `boil`.
Brightness only, never hue: amber stays amber, the palette stays locked. Compare `lookdev/*_smooth.png` with `*_textured.png`.

## New sets this story needs (the kit ships only the Hinterkaifeck farm)
Customs desk + hall (1950s, amber hanging lamps, tall windows, a propeller plane), wall/fold-out map, Tokyo hotel exterior
(window grid — re-use the window light/"lights out" system from the farmhouse), hotel corridor and room, police office desk,
bank counter, a cell door. Keep the locked palette: night navy outside, amber only for lamps and lit windows, dawn grey for beat 8–9.

## Post caption
A passport from a country that doesn't exist (check the birth date). A man who vanished from a guarded hotel room. That's the legend. The police file says something stranger. Which version do you believe? #mystery #unsolved #mantaured #taured #urbanlegend

Pinned comment: The legend is told as the internet tells it. The real case is from Japanese police records and press reports from 1959–60.
