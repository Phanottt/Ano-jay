# Base characters (made with Sculta)

There are ten genre-neutral body types. They are starting points for a film's cast, not finished characters. Every
one is a watertight Sculta model built from named parts. Each comes as:

| file | what it is |
|---|---|
| `glb/<id>.glb` | the 3D model: Y-up, metres, feet on y = 0, facing +Z. It is ready for three.js (GLTFLoader) or Blender. |
| `src/<id>.sculta` | the Sculta-Pipe script that builds it. Open it in the Sculta MCP (`eval`) or run it with the CLI. |
| `sheets/<id>.png` | a turnaround sheet with front, side, back and 3/4 views plus heights. |
| `gen.py` | the generator. All ten characters come from one table (`CAST`). Edit the table and re-run it. |
| `build_all.sh` | rebuilds everything in one go: scripts, GLBs, renders, sheets and the PDF. |
| `Character_References.pdf` | every sheet plus the lineup, for looking at. |
| `glb/lineup.glb`, `sheets/lineup_front.png` | all ten side by side, 0.62 m apart. |

## The cast

| id | height | head centre | shoulders | crotch | notes |
|---|---|---|---|---|---|
| `man_average` | 1.78 | 1.66 | 1.47 | 0.81 | jacket and tie; the default adult |
| `woman_average` | 1.68 | 1.56 | 1.38 | 0.76 | long hair, top and calf-length skirt |
| `man_tall_thin` | 1.96 | 1.84 | 1.65 | 0.89 | long limbs; a figure that looms in the frame |
| `man_stout` | 1.72 | 1.59 | 1.40 | 0.78 | broad, deep chest (depth 0.75) |
| `woman_elder` | 1.60 | 1.48 | 1.30 | 0.73 | bun, glasses, cane, head forward (stoop 16°) |
| `man_elder` | 1.70 | 1.58 | 1.39 | 0.77 | bald crown, glasses, cane, stoop 18° |
| `teen` | 1.58 | 1.46 | 1.28 | 0.72 | slight build, cropped hair |
| `child` | 1.20 | 1.09 | 0.94 | 0.52 | bigger head for the body |
| `uniformed` | 1.82 | 1.70 | 1.51 | 0.83 | peaked cap and belt: guard, officer, conductor, staff |
| `coat_and_hat` | 1.86 | 1.74 | 1.55 | 0.85 | long coat with turned-up collar and a brimmed hat |

**Proportions.** These follow the engine's stylised figures: a head radius of about 0.11–0.12 m, about 7.5 heads
tall, a lathe-shaped torso squashed front to back (depth 0.62), tapered capsule limbs and a soft A-pose. Faces are
neutral: level brows and a straight mouth. For a mystery film, tilt the brows (`brow_tilt` 8–12) and they read as
wary. For a light film, set `brow_tilt` to 0.

**Part names** (the same in every GLB): `head jaw nose ear_L/R eye_L/R brow_L/R mouth hair (hair_back hair_bun)
neck torso collar tie shoulder_L/R upperarm_L/R elbow_L/R forearm_L/R hand_L/R leg_L/R shoe_L/R`, plus extras
where present: `skirt coat coat_collar belt lens_L/R bridge cane cane_handle hat_brim hat_crown hat_band
cap_crown cap_band cap_peak cap_badge`. **Materials** are named after the palette (`navy`, `slate`,
`skin1`–`skin4`, `hair_*`, `ink` and so on). The toon shader takes each part's colour from its material.

## Use one in a film (three.js / Remotion engine)

1. Copy the GLB into the project: `code/public/cast/man_average.glb`.
2. Load it with `code/src/tr/chars/baseCast.ts`. It swaps every material for the film's flat two-tone toon
   material and registers the figure for the ink outline:
   ```ts
   import {loadBaseCast} from './chars/baseCast';
   const [h] = useState(() => delayRender('cast'));
   useEffect(() => {
     loadBaseCast(staticFile('cast/man_average.glb'), Z.hall).then((fig) => {
       fig.position.set(...B2T(2.0, 1.5, 0));   // world position, Blender axes
       fig.rotation.y = Math.PI;                 // turn to face the camera as needed
       scene.add(fig); continueRender(h);
     });
   }, []);
   ```
3. Pose it by name: `fig.getObjectByName('forearm_R')`. Each part is its own mesh, so you can hide the hat, swap
   the hair colour, and so on.

These GLB figures are **static**. They serve as reference, background extras, crowd fill and lookdev. Speaking,
walking or pointing leads still use the engine's rigged `Person3D` (`cast3d.ts`), which has the reach solver,
walk cycle and drawn faces. Match a `Person3D` to its sheet with the same colours and heights. Its `tall()`
stretch (legs ×1.2, body ×1.08) gives the same leg-to-body ratio as these models.

## Make a new body type or variant (Sculta)

* **Fastest:** add a row to `CAST` in `gen.py` and run `./build_all.sh`. It starts from `BASE`, so only list what changes: `H`, `head_r`,
  `sh_w`, `hip_w`, `chest`, `waist`, `depth`, `skin`, `hair`, `hair_style` (`short | crop | long | bun | bald`),
  `top`, `legs`, `skirt`, `coat`, `hat` (`brim | peaked`), `glasses`, `cane`, `belt`, `tie`, `stoop`,
  `brow_tilt`. To do the build steps by hand instead:
  ```bash
  python3 gen.py src                       # writes src/*.sculta and cast.json
  SC="npx -y -p sculta-3d sculta"          # or: node <sculta pkg>/bin/sculta.mjs
  $SC eval --scene --out glb/<id>.glb --render png/<id>_front.png --view front --size 700 src/<id>.sculta
  # views: front right back iso quad top. Repeat for right, back and iso, then:
  python3 sheet.py                         # sheets/<id>.png  (needs pillow)
  ```
  Always pass `--scene`. Without it Sculta exports only the last part.
* **In a chat with the Sculta MCP connected:** paste a `.sculta` file into the `eval` tool (`scene=true`) to preview
  it, change a line (for example a hat or a different hair cap), then `export` to a GLB.
* **Sculta-Pipe tips learned building these:**
  * `cone` and `cyl` are centred on their origin, not based at z = 0.
  * `rot()` turns a part about its own centre, so rotate first and `move` after.
  * The front view looks from −Y, so build faces toward −Y.
  * Units are metres with `units("m")`.

## Rules these keep

* No real person's likeness. These are generic toon figures, and so is any variant you make. Never model a real
  person from a photo.
* Keep skin tones and builds varied across a cast.
* Characters stay out of the title band (top 240 px) and the caption band (1440–1680 px) except in face close-ups.
  Those bands are a framing rule, so they apply to these figures too.
