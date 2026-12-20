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
