# Detail samples for the next animations

Detailed (non-flat) assets built for the Hinterkaifeck / Tiny Plots world: cold navy night, snow, pines, one warm amber
lamp. Everything is made from real geometry and real light (Blender Cycles), then dropped into the project as images or
loops. Nothing here is a flat 3D model with a colour on it: surfaces have wear, grime, cracks, snow settling on ledges,
glass that behaves like glass, and lights that actually light the things around them.

| Sample | File(s) in `out/` | What it is |
|---|---|---|
| **Lantern loop** | `lantern/frames/f000..f035.png` (768x960, RGBA), `lantern/preview.mp4`, `lantern/lantern_still.png`, `lantern/light_pool.png` | Hurricane lantern: chipped paint, rust, rivets, serrated knob, vent slots, caged glass with soot, wick and flame with its own light. Swings and flickers; **loops exactly** (36 frames, 24 fps = 1.5 s). `light_pool.png` is a warm ground pool to add under it. |
| **Snow trail plate** | `snow_trail_plate.png` (1080x1920) | Real-geometry snowfield: boot prints with pressed floors, tread lugs and pushed-up rims, sastrugi, wind ripples, rare bright crystal glints; snow-laden pines, far mountains, stars, moon, volumetric mist, the lantern half-buried at left. |
| **Door and window wall** | `door_window_plate.png` (1080x1920) | Plaster farmhouse wall (hairline cracks, damp stains, a few peeled patches), plank door with battens, strap hinges, nails, latch ring and keyhole, stone step, lit window behind glass, half-open shutter, eave snow, icicles, boot prints to the step. |
| **Snow fall loop** | `fx/snow_loop.webm` (alpha), `fx/snow_preview.mp4` | 3 depth layers (fine / medium / big soft out-of-focus flakes), 8 s, exact loop. |
| **Fog drift loop** | `fx/fog_loop.webm` (alpha), `fx/fog_preview.mp4` | Soft ground-hugging mist, 6 s, exact loop. |

`out/contact_sheet.jpg` shows everything side by side. `python3 check_samples.py` re-checks all of it (files, sizes, alpha, blank frames, loop wrap, durations).

## Using them in Remotion (not yet tried in `hinterkaifeck/`: check against your Remotion version)

```tsx
// lantern loop (24 fps source, any composition fps): hold each source frame
const f = Math.floor((frame * 24) / fps) % 36;
<Img src={staticFile(`lantern/f${String(f).padStart(3, '0')}.png`)} />

// snow / fog overlays: transparent webm, loop it
<OffthreadVideo src={staticFile('fx/snow_loop.webm')} transparent loop style={{mixBlendMode: 'screen'}} />
```

Copy the PNG frames / webm files into `hinterkaifeck/public/`. The still plates can be used as backgrounds for a shot (a
slow push-in on a still works well) or as references for the 3D sets in `src/hk/world/`.
Keep amber for the lamp and lit window only (`06_LOOK.md`): the plates already follow that.

## Re-rendering and changing things

One-time setup (Blender as a Python module; needs Python 3.13 and about 1 GB):

```bash
python3 -m venv bpyenv && bpyenv/bin/pip install bpy numpy
```

```bash
cd samples
bpyenv/bin/python lantern_loop.py  raw_dir 36 768 960 96          # frames (about 30 s each on 4 cores)
python3 lantern_post.py raw_dir out/lantern                       # warm bloom, loop check, preview
bpyenv/bin/python snow_trail_plate.py   out/snow_trail_plate.png 1080 1920 192
bpyenv/bin/python door_window_plate.py  out/door_window_plate.png 1080 1920 160
python3 fx_loops.py out/fx 8 6                                    # snow seconds, fog seconds (numpy + Pillow + ffmpeg)
```

Quick preview while editing: use `540 960 24` for size and samples (about 1 to 3 minutes; plates are heavy because the snow is a mesh of over a million vertices).

Layout: `lib/tp_lib.py` (palette, wear / cavity / snow-on-ledge shaders, glass, fog box, world, camera, render setup),
`lib/tp_props.py` (lantern), `lib/tp_snow.py` (snowfield, boot prints, pines, mountains). New props should reuse these.

## Rules that kept it from being buggy (learned the hard way, worth keeping)

- **Mix nodes by socket index, never by name.** The node has hidden duplicate sockets; a name lookup can link the wrong one
  silently (my first shaders did this).
- **No fog on the world.** An infinite world volume swallows the whole sky and renders it black. Use `fog_box` (finite).
- **No stochastic transparency on emitters** (flame): it leaves speckle the denoiser cannot clean. Fade emission instead.
- **Glass lets shadow rays through** (`glass_mat`): no black shadows, no caustic fireflies from a small lamp inside.
- **Loops by construction, not cross-fade**: integer harmonics for flicker and swing, whole-cycle sway and fall distances for
  snow, whole-cycle travelling waves for fog. Every loop is measured (wrap diff vs neighbour diff).
- **Depth of field off where the detail is.** A soft focus on the foreground hid the footprints; focus where the story is.
- **Test small, look, then render big**: every picture was first rendered at 400 to 540 px and 12 to 32 samples. Look at the **full-size crop** of the final too: two details (coarse footprints, dotted sparkle) only showed up there, and a mesh grid must be finer than the smallest thing you stamp into it (3 cm tread pitch needs about 4 mm spacing).

## Known limits

- The plates are stills. A moving camera needs re-rendering per frame (measured: 25 to 30 minutes each at 1080x1920 on 4 CPU cores, 128 to 160 samples), so use them
  as backgrounds with a push-in, or bake only the shots that matter.
- The pines are one of four instanced shapes; the far trees are in fog on purpose.
- The lantern's bloom is added in post (`lantern_post.py`), so it is part of the PNG frames, not a live effect.
- The window room is an emissive card plus a light, not a modelled interior.


---

# Pack 2: props and environments for general use

Same quality bar, same palette, same library (`lib/`). Everything is a **builder function**: build, `place()`, render. The
props render as transparent PNGs (1024 px, soft contact shadow in the alpha); the same builders also assemble the environment
plates, so nothing in a plate is a one-off.

| Asset | Builder (`lib/tp_props2.py`) | What it is |
|---|---|---|
| Farmhouse table + stool | `table_stool` | plank top with gaps and pegs, turned legs, stretchers, drawer with knob, three-legged stool |
| Barrel, crates, sack, bucket | `barrel_group` | staved, bulged barrels with rusty hoops; slatted crates; slumped burlap sack with tie; chipped enamel bucket |
| Chopping block, axe, firewood | `chop_axe` | rough block with gouges, S-curved axe handle and wedge-edged steel head, stacked logs with growth rings |
| Stone well | `well` | 75 individual stones, shingled roof, windlass with coiled rope, bucket |
| Fence and gate | `fence_gate` | hewn posts, rails, braced gate with strap hinges and latch |
| Hay bales | `hay_bales` | about 11,000 individual blades, twine, loose hay |
| Candle, key, newspaper, matches | `candle_desk` | lit candle with melted top and drips, iron key, crumpled newsprint with type; works on a plank board or on any table (`with_board=False`) |
| Boulders, stump, dry grass | `rocks_stump` | faceted boulders with moss and snow, broken stump with root flare, grass clumps |
| Barn facade | `barn_wall` | board-and-batten wall, braced double door ajar with warm light inside, loft hatch with hoist and rope, eave snow, icicles, lantern bracket |
| Cast-iron stove | `stove` | glowing firebox slits, rings, pot, chimney pipe |

Every prop takes `snow=0..1` (snow settles on up-facing surfaces; indoors leave it at 0). Files: `out/props/<name>.png` and
`<name>_snow.png` (well, fence, rocks, storage, chop, barn).

Environment plates (1080x1920) in `out/`:
- `yard_plate.png`: barnyard at night, built only from props: barn, well, fence, storage group, hay, chopping block, boulders, a
  lantern on the barn bracket, boot prints to the door, pines behind.
- `kitchen_plate.png`: plank floor, plaster walls, beams, moonlit window, door ajar to the cold yard, stove, the table with
  candle / key / newspaper, hanging lantern, key hook, shelf, storage group. Warm (stove, candle, lantern) against cold (moon, open door).

`out/contact_sheet_pack2.jpg` shows all of it.

```bash
bpyenv/bin/python render_props.py out/props 1024 96 well fence:snow barn     # any subset; name:snow for a snowy variant
python3 props_post.py out/props                                              # trim empty margins (run once)
bpyenv/bin/python yard_plate.py    out/yard_plate.png    1080 1920 128      # about 35 min on 4 cores
bpyenv/bin/python kitchen_plate.py out/kitchen_plate.png 1080 1920 256      # about 60 min (interior light needs the samples)
```

To make a new scene, copy `yard_plate.py`: it is about 100 lines of "build props, place them, add a moon and a camera".

## New lessons from this pack

- **Coplanar boards go black.** Two boards sharing a plane (rails meeting at a post, a brace flush with its rails) z-fight and the
  cavity shader turns the overlap solid black. Offset them (alternate sides, or a few millimetres).
- **A dip below the surface under it vanishes.** The newspaper's crumple dipped under the tabletop and the planks showed through as
  black patches. Keep the base height above the noise amplitude.
- **Axis swaps must be rotations, not mirrors.** Swapping z and x to lay a log on its side flipped its normals and rendered it
  black. Use `(x, z) -> (z, -x)`.
- **A light inside the shot must be hidden from the camera** (`visible_camera = False`) or it blows out the window it shines through.
- **Look at the full-size crop, then at the composition**: three of the plates needed a re-frame or a stronger accent light
  (the lantern was a speck until its power was raised) after a first render that was technically correct.

## Pack 2 known limits

- The roof snow on the well is a flat slab and reads as an oval; snow on the fence is subtle. Props are lit by one cold key, so a
  prop dropped into a warm scene needs its own warm light.
- The kitchen floor grain is stretched along the boards and reads a little streaky up close.
- The barn's door gap shows only a thin warm slit; the lantern does most of the warm work.
- The stove looks pale in its stand-alone render because its own amber light hits bare metal; it is correct in the kitchen.


---

# Pack 3: the traveller ("the man from Taured") in 3D

Built from the kit's cast design (`taured_story_and_cast.zip`: `CAST.md`, `palette.ts`, the cast sheet): dark fedora with a pinched
crown, short dark beard and moustache, taupe suit, white shirt, red tie, brown briefcase with silver clasps, maroon passport. His
colours come straight from `palette.ts`; nothing on him is amber.

| File (`out/traveller/`) | What it is |
|---|---|
| `traveller_hero.png` (1024x1536) | full body, 3/4 view, warm lamp key and cold moon rim, transparent with a contact shadow |
| `traveller_front / threeq / side / back.png` (800x1200) | turnaround in a cold studio (the suit reads greyer than the taupe under warm light) |
| `traveller_face_<calm, smile, puzzled, shocked, insistent, uneasy>.png` (900x900) | head and shoulders, the six expressions the cast sheet uses |
| `compare_2d_vs_3d.jpg`, `expressions_sheet.jpg` | the 2D sheet next to the 3D turnaround; all six expressions |

What is modelled (not textured on): a **face** that is one dense skin mesh (about 165,000 vertices, `lib/tp_face.py`) with the brow ridge,
nose bridge and tip, nostrils, cheekbones, nasolabial folds, chin, lips with a mouth line (and a real open mouth with teeth and tongue),
and **eye openings carved into the skin**, so the lids are skin with a soft rim; vertex colours redden the lid margins, tint the lips and
darken the nostrils and the open mouth. Behind the lids sit eyeballs with an iris, pupil and a glassy cornea (wet highlights), a pink inner
corner and lashes; brows are arched, thicker at the head and move with the expression; the beard grows on the lower cheeks, chin and
sideburns with a fading edge (about 20,000 blades) with a separate moustache; ears have a rim and a hollow. Also: a felt fedora with a centre crease,
front pinches, snapped brim and a grosgrain band with a bow; a jacket loft with an open V front, notched lapels, buttons and pockets;
shirt collar, a silk striped tie; sleeves and trousers with folds; hands with fingers and a thumb; dress shoes; a leather briefcase with
stitching, clasps and handle; a passport with a foil crest and lettering. Materials: skin with subsurface scattering, pores, blush,
darker eye sockets and beard shadow; twill wool; fur felt; cotton weave; silk; leather.

```bash
bpyenv/bin/python render_traveller.py out/traveller hero 1024 1536 128
bpyenv/bin/python render_traveller.py out/traveller turn 800 1200 96
EXPR=calm,shocked bpyenv/bin/python render_traveller.py out/traveller faces 900 900 96     # any subset of expressions
```
In code: `lib/tp_traveller.py` (`build_traveller(expr=..., with_case=True, with_passport=True)` returns an `Asset`; `EXPR` holds the
expression parameters), `lib/tp_char.py` (smooth limbs, open-front garment loft, hands, shoes: reusable for the officer, guards and
detective). Total render time for everything: about 35 minutes on 4 cores.

## Pack 3 honest limits

- It is a **stylised, slightly toy-like** figure, not a sculpted human: procedural modelling gets proportions, materials and
  hair right but not the subtle anatomy a sculptor would (the legs are long and straight, the shoulders square, hands are simple).
- The face is stylised-realistic, not photoreal: soft planes, no wrinkles, a smooth nose; expressions read (smile, shock, frown, puzzled tilt) but are broad, not subtle acting. (The first version had bulging eyes with shell-like lids and a lump for a nose; the face was rebuilt around carved eye openings.)
- Fixed pose (offering the passport, case in the other hand). New poses mean editing the arm points in `build_traveller`;
  there is no rig, so this is not yet usable for walking animation.
- The 3D version is a *different look* from the flat cast sheet: it would not sit in a flat toon scene without a matching toon shader.


## Pack 3, round 3: built against reference images (a realistic male head, and a rotating athletic male body)

- **Head**: proportions taken from the reference head: longer face, strong straight brow ridge low over heavy-lidded eyes, long narrow
  nose bridge, hollow under the cheekbones, angular jaw and square chin, thinner upper / fuller lower lip, larger ears, thicker neck.
  Still stylised: it does **not** reach the reference's scan-level skin, eye-socket shading, crisp nostrils and lips.
- **Body** (`lib/tp_body.py`): the suit is now cut from a body table built to the reference's athletic shape: broad deltoids, a
  pronounced trapezius slope into the neck, a strong V taper (waist about half the shoulder width), thicker arms, thighs and calves.
  Jacket, shirt, sleeves and trousers are the body's sections plus ease, so the build shows through the suit.
- **Not delivered**: a nude anatomy study (`render_traveller.py ... nude`) was tried and dropped. The torso came out as a smooth
  tube with a boxy pelvis and no readable muscle definition, so it is experimental code only. The reference sculpt itself was not
  imported (not available here, and it is someone else's model); only its proportions were used.

### Pack 3, round 4: face from the reference head
Nose rebuilt with real projection (tip beyond the bridge), nostril openings, columella, alar creases, philtrum columns; eye-socket / under-eye / nasolabial shading via a second vertex-colour layer; red-flushed ears; iris with radial fibres and limbal ring; upper lip no longer hidden by the moustache. `NOBEARD=1 NOHAT=1` renders a clean-shaven head for comparison. Still a procedural, stylised-realistic face, not a scan; the store model itself was not used or copied.
