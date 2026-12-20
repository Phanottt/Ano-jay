# Camera moves and transitions: the field guide

> **Living document.** Every time a film uses a move or transition that is not listed here, add a row (and its three frames
> to `guide_frames.json` + `guide_img/`), then rebuild both PDFs: `python3 references/make_guides.py`.
> Last updated: The Man from Taured (26 moves, 7 transitions) + the props and places library (16 sets, section D).

Every camera move and every transition this studio can do, what it looks like, when to use it, and how it is written in
`code/src/tr/story.ts`. Times like "(Taured 0:04)" point at the place in "The Man from Taured" where you can watch it.

## How a move is written
A move is two or more **keys** in `KEYS` (story.ts). Between keys the camera glides on smooth curves (PCHIP: no overshoot).
```ts
{t: 23.3, p: [x, y, z], at: [x, y, z], mm: 50}         // t seconds; p camera position; at the point it looks at; mm lens
{t: 25.4, p: [...], yaw: 90, pitch: -89, mm: 40, stop: true}   // or yaw/pitch in degrees; stop = arrive at rest (a hold)
```
- Coordinates: X east, Y north, Z up, metres. Yaw 0 = east, 90 = north; pitch −89 = straight down.
- **Lens (mm):** 24–28 wide (outdoors, big rooms) · 32–35 rooms · 40 top-down inserts · 45–50 faces · 100 long-lens creep.
- `spin: 1 / -1` forces the long way round (for whips). `top(t, x, y, z, mm)` is a shortcut for a top-down key.
- Small jolts on impacts: add `[time, strength]` to `SHAKES`.

---

## A. Camera moves

| # | Move | What you see | Use it for | How (keys) | Watch |
|---|---|---|---|---|---|
| 1 | **Top-down insert** | Straight down on an object on a desk, slow drift | The hook object; documents; "notice this" | `top(t, x, y, z)` keys 0.4–0.8 m above, tiny drift between them | Taured 0:00, 0:15, 0:46 |
| 2 | **Push-in on a detail** | Top-down or angled, slowly closer to one line or mark | The giveaway (a date, a stamp, a word) | 2–3 keys, z or distance shrinking, same `at` | Taured 0:47–0:50 (born 1988) |
| 3 | **Glide along** | Sideways slide over a page or counter | Reading along; a row of things | top-down keys moving in x/y | Taured 0:27–0:31 (visa stamps) |
| 4 | **Crane up and back** | Rises and pulls away to show the whole place | Place and date; scale; after the hook | 2–3 keys climbing 3–5 m, lens widening 50 → 28 | Taured 0:05–0:09 |
| 5 | **Descend and push in** | Comes down from high to a person at a desk | Arriving at the story's centre | keys dropping height while moving closer | Taured 0:10–0:14 |
| 6 | **Over-the-shoulder** | Behind one person's head and shoulder, looking at the other | Conversations, confrontation | camera 1–1.3 m behind A, 0.3 m above his head, `at` = B's face | Taured 0:17–0:19 |
| 7 | **Reverse angle** | The other side of the same conversation | The reaction | mirror of #6 from B's side | Taured 0:21 (from the officer's side) |
| 8 | **Tilt up to the face** | From hands/object up to the eyes | Emotion after action | keep `p`, move `at` from object to face | Taured 0:22–0:23 |
| 9 | **Close-up push** | Face fills more of the frame | Insisting, realising, fear | 2 keys, 45 → 50 mm, 10–30 cm closer, `stop` | Taured 0:23–0:25 |
| 10 | **Spin whip (no cut)** | Fast pan from one face to another in the same room | Reaction, "a thousand years old" | next key 0.3 s later, `spin: 1`, big yaw change | Taured 0:25.7 |
| 11 | **Aerial swing** | Night sky over the city, swings round to one building | New place, new night | wide 28 mm, high keys curving toward the target | Taured 0:33–0:34 |
| 12 | **Dolly through glass** | Flies to a window and through the pane centre into the room | Looking in on someone | keys through the middle of the pane (≥ 0.3 m from frame), near clip | Taured 0:34.9–0:35.4 |
| 13 | **Back out through a door** | Inside the room, backs out through the doorway still facing in | Leaving someone alone; guards outside | keys backing through the opening, near clip on the door | Taured 0:36.3–0:37 |
| 14 | **Locked with a creep** | Nearly still, 5–10 cm/s drift | Waiting, tension, silence | 2 keys a few cm apart over 1–3 s | Taured 0:37–0:40 (corridor) |
| 15 | **Push through a doorway** | Moves through an opened door into the room | Discovery ("empty") | keys through the doorway's free half, clear of the door leaf | Taured 0:41 |
| 16 | **Look back** | Turns to the people behind | Their reaction | `at` swings to them, slight move | Taured 0:43 |
| 17 | **Pull out through a window** | Backs out of the room through the window to the building | Ending a place | reverse of #12 | Taured 0:43.9–0:45 |
| 18 | **Dive through the floor** | Pushes down into a photo/desk and through the floor into the room below | One take between floors | top-down keys dropping, near clip rising with the floor (`nearAt`) | Taured 0:55 |
| 19 | **Truck along** | Slides sideways along a counter past windows | "Two banks", a row, a list | keys moving parallel to the counter | Taured 1:01 |
| 20 | **High pass past a shoulder** | Rises past a person and looks down on what is in front of him | Bringing an object into view | keys rising ≥ 0.8 m above the head, passing to one side | Taured 1:02 |
| 21 | **Push past bars** | Moves past cell bars to a detail on the wall | Time passing (calendar) | keys between bars, clear of them | Taured 1:07–1:09 |
| 22 | **Follow a moving thing** | Turns with a plane taking off | Departure, "deported" | `at` keys following the object's path | Taured 1:09–1:10 |
| 23 | **Pull back reveal** | From a detail back to the person and the room | Closing a beat, the sceptic | keys backing away, lens 40 → 36 | Taured 1:18–1:20 |
| 24 | **Look into the lens** | The character turns to camera, close | The final question | close 50 mm key, the actor turns his head to the lens | Taured 1:22–1:25 |
| 25 | **Loop close** | The last move lands exactly on frame 0 | A seamless loop | last key = `{...START, t: LOOP}` | Taured 1:25–1:26 |
| 26 | **Impact jolt** | A tiny decaying shake | A slam, a stamp, a door clang | `SHAKES.push([t, 0.3–0.7])` | Taured 0:02.6, 1:07.5 |

Older kits also had ready-made move functions (`MV.creep`, `snapPush`, `orbitPush`, `revealPullback`, `craneReveal`, `whipTo`,
`lowAngle`, `tiltPunch`, `trackWalk`, `rackFocus`, ...). Their recipes are in `from_main_kit/15_CAMERA_MOVES_3D.md` and
`17_ENVIRONMENT_DETAIL.md`: in this engine you write them as the keys above.

## B. Transitions (getting from one place to another)

| # | Transition | What you see | Use it for | How | Watch |
|---|---|---|---|---|---|
| T1 | **Whip-pan cut** (default) | The camera spins away in a blur, and lands spinning into a different place | Any jump between rooms, cities, floors, times | `...whip(keyA, keyB, frame, degrees)` in KEYS; put a whoosh on the cut in `scripts/sound.py` | Taured 0:31.8, 0:45.1, 1:05.5, 1:09.2, 1:21.7 |
| T2 | **Phase-through** | The lens passes straight through a wall, ceiling or floor; it slices past in a frame or two | Speed, staying in one take | `PHASES: [{t0, t1}]` in story.ts (near clip 0.035 m while inside). Flat surfaces only, never through people or furniture | Taured 0:55 (the dive through the desk and the floor). Avoid it through walls at eye level: viewers read that as a glitch |
| T3 | **Melt ("plane fade")** | The wall dissolves open round the lens in a ragged, inked hole, the camera passes, the wall heals behind | A reveal: "right behind this wall..." | `MELTS: [{c: [x,y,z], open: [t0, t1, radius], close: [t2, t3]}]` and give the wall `melt: [0]` in its world file (up to 4 regions). Open 0.3–0.5 s before the lens arrives | Hinterkaifeck kit 0:21–0:24; demo frames in the visual guide |
| T4 | **Fade to colour** | The whole frame fades to a colour (navy, black, dawn) and back | Time jumps, a dream, the end card | `FADES: [{t0, t1, t2, t3, col: P.navy}]`: out t0→t1, held, back in t2→t3 | Not in Taured; demo frames in the visual guide |
| T5 | **Through the pane / doorway** | A real opening, crossed cleanly | Into or out of a room | keys through the opening's centre; `nearAt` clips the frame or door while it is too close | Taured 0:35, 0:36.3, 0:43.9 |
| T6 | **Match frame** | Two places framed the same way, so the cut feels like one move | "The other side", then vs now | same lens, height and framing in the keys either side of a whip | Taured 0:45 (the same passport, now at night again) |
| T7 | **Reverse of the opening** | The ending plays the first move backwards | Loops | ending keys mirror the opening keys | Taured 1:22 → 0:00 |

**Switch all melt crossings at once:** `PASS_STYLE` in story.ts: `'phase'` (no dissolve), `'melt'`, or `'each'` (each line's own `style`).

## D. Shooting the props and places
The Sculta library (`references/props_and_places/`, `PROPS_AND_PLACES.md`) gives every film ready sets. This is how to shoot
each one: the moves (numbers from section A) and transitions (section B) that suit it, and what the camera can really pass
through. Every room has an **open front** for the camera, a **real window hole** in the back wall and a **real door hole** in
the right wall. The camera can cross those (T5, #12, #13, #15, #17). Anything marked *painted* is solid: whip past it (T1)
instead.

| # | Set | Props in it | Moves that suit it | Transitions in and out | Watch out |
|---|---|---|---|---|---|
| P1 | **Bedroom** (everyday) | bed, wardrobe, rug, desk lamp, picture frame, ceiling lamp | #5 descend to the bed, #14 creep, #9 close-up push, #24 look into the lens | T5 in through the back window (#12) or the right door (#15); T4 fade for night | Keep the lens out of the wardrobe: ≥ 0.3 m from its doors |
| P2 | **Office / study** (everyday) | desk with drawers, chair, bookshelf, desk lamp, telephone, wall clock | #1 top-down insert on the desk, #2 push-in, #6/#7 across the desk, #18 dive through the desk | T2 phase down through the desk top (flat), T5 out the door (#13) | Desk lamp bulb is lamplight: list it in the zone's lamps |
| P3 | **Street corner** (everyday) | two buildings with shop fronts, street lamps, car, post box, signpost | #4 crane up and back, #11 aerial swing, #19 truck along the shop fronts | T1 whip in; T3 melt a facade to go inside | The buildings are solid with *painted* windows (no rooms inside): never dolly through them. Lamps at 3.9 m: crane keys ≥ 0.5 m clear of the lantern heads |
| P4 | **Park** (everyday) | paths, trees, benches, picket fence | #4 crane, #22 follow someone along the path, #23 pull back reveal | T1 whip, T6 match frame on a bench | Trees: pass between canopies, never through foliage |
| P5 | **Waiting hall** (everyday) | counter with a glass screen, benches, wall clock, doors | #19 truck along the counter, #6/#7 over the counter, #20 high pass | T5 through the right door; the counter glass is real (#12 works through the screen) | Glass screen is thin: cross its centre |
| P6 | **Empty room shell** (everyday) | walls, window, door, skirting | any interior move | T5 window and door | Furnish from the prop list first |
| P7 | **Spaceship bridge** (sci-fi) | 3 control consoles (cyan screens), pilot chairs, hologram table, cargo container, sliding door | #4 crane up off the hologram, #10 spin whip between consoles, #19 truck along the consoles, #2 push-in on a screen | #12 through the big viewport glass (real) from space; T5 out the sliding door hole (right wall); T3 melt a wall panel | The sliding door leaves are solid: cross the hole only when you hide them (`getObjectByName`). Cyan screens glow: set their zone's ambient low so they read |
| P8 | **Castle hall** (fantasy) | throne on a dais, red runner, banners, wall torches, long table and chairs, treasure chest, candelabra | #5 descend down the runner to the throne, #4 crane to the high ceiling, #1 top-down on the chest, #23 pull back from the throne | T5 through the arched doorway (left wall, real hole); T1 whip | Torches are amber lamplight: add them to the zone's lamps. 5 m ceiling: wide lens (24–28 mm) |
| P9 | **Graveyard** (horror) | gravestones, crosses, crypt, dead trees, iron gate and fence, lantern post | #14 locked creep, #4 crane over the gate, #22 follow along the path, #26 jolt on a sound | T4 fade to black; T1 whip; the crypt door is *painted* | The gate bars are 13 cm apart: never push through them (#21 needs wider gaps); crane over instead. Mystery mood (grain) suits it |
| P10 | **Western street** (western) | saloon and store false fronts, boardwalk, hitching post, water trough, notice board, wagon wheel, barrels, cactus, hay cart | #19 truck along the boardwalk, #4 crane up to the false fronts, #1 top-down on the notice board posters, #10 spin whip (stand-off) | T1 whip; T6 match frame between two faces | The saloon doorway behind the bat-wing doors is *painted* (solid): whip, don't push in. False fronts are flat: don't show them from behind |
| P11 | **Living room** (home and cozy) | sofa, armchair, fireplace (fire glow), coffee table, floor lamp, bookshelf, rug, potted plant | #14 creep toward the fire, #9 close-up push, #6/#7 sofa to armchair, #23 pull back | T5 through the back window (#12) or door; T4 fade for "years later" | Fire and lamp are lamplight: list both. Fireplace sits on the left wall |
| P12 | **Classroom** (school) | 12 school desks, chalkboard, teacher's desk, globe, books, lockers, clock | #19 truck along the desk rows, #2 push-in on the chalkboard writing, #20 high pass over the rows | T5 through the door or back window | Rows are 1.35 m apart: lens ≥ 0.3 m above the desk tops when passing |
| P13 | **Harbour** (sea) | quay, wooden jetty on piles, rowboat, bollards, anchor, crates, barrel, lighthouse, street lamp | #4 crane, #11 aerial swing to the lighthouse, #22 follow the boat, #3 glide along the jetty | T1 whip; T4 fade to dawn | The sea is a flat plane 0.6 m below the quay: never dip the lens under it |
| P14 | **Campsite** (outdoors) | tent, campfire (fire glow), log seats, lantern, pack, trees, bushes | #14 creep toward the fire, #5 descend through the trees, #24 look into the lens by the fire | T5 into the tent (its front is open); T4 fade to night | Fire is the only light at night: make it the zone's lamp |
| P15 | **Interrogation room** (crime) | metal table, two chairs, hanging bare bulb, filing cabinet, one-way mirror | #6/#7 over the shoulder across the table, #9 close-up push, #14 creep, #26 jolt on a slammed folder | T5 through the door; the mirror is *painted* (solid) | Bulb hangs at 2.0 m: keys ≥ 0.4 m from it. Mystery mood suits it |
| P16 | **Detective office** (noir) | desk with typewriter, desk lamp and phone, visitor chair, filing cabinet, coat rack with hat, evidence board | #1 top-down on the typewriter, #2 push-in on the evidence board strings, #12 in through the back window, #23 pull back | T5 window or door; T6 match frame board → face | The evidence board is on the left wall: frame it face-on (yaw 180) |

**Props on their own** (inserts and hero shots):

* **Top-down insert (#1) and push-in (#2):** these show their detail best from above or face-on: typewriter, evidence board, notice board, treasure chest, coffin lid (the cross), globe, stack of books, control console, hologram table, chalkboard.
* **Low angle up (#8 reversed):** these read as tall and threatening from low: throne, lighthouse, dead tree, iron gate, cryo pod.
* **Light-led shots (#14 creep):** these give the frame its light: candelabra, old lantern, campfire, fireplace, bare bulb, floor lamp. Put them in the zone's lamp list so the light falls on what is near.

## C. Rules that keep it clean
- Nothing passes through people or furniture. Between rooms, use T1 unless the film wants T2/T3 on purpose.
- Openings: cross through the centre, ≥ 0.3 m from frames and door leaves.
- After any camera change run the clearance check: `node scripts/probe.mjs 0 <len> 0.0333 out/p.jsonl --rebundle`.
- Holds (camera still ≥ 0.8 s) must be earned (a title, a face, a silence) and ≤ 1.8 s; otherwise add a creep (#14).
- Faces stay out of the title band (top 240 px) and caption band (1440–1680 px) except in close-ups.
- One whoosh per whip cut, timed on the cut frame; a soft thud on impact jolts.
