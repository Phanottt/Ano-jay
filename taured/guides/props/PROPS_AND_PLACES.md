# Props and places (made with Sculta)

**Sculta is for things and places only.** Characters are always the engine's own `Person3D` figures (`cast3d.ts`, see
`references/characters/`).

There are 77 props and 16 places: 27 everyday props and 6 everyday places that suit any film, plus 50 props and 10 places
grouped by genre (sci-fi, fantasy, horror, western, home and cozy, school, sea and outdoors, crime and noir). They are
starting pieces you dress and recolour per film.
`Props_and_Places_References.pdf` shows every one rendered in the film's look: toon shading, ink outline and lamplight glow.

| folder / file | what it is |
|---|---|
| `src/props/*.sculta`, `src/places/*.sculta` | Sculta-Pipe scripts. Open one in the Sculta MCP (`eval`, `scene=true`) to preview or edit it. |
| `glb/*.glb` | the models: Y-up, metres, origin on the floor at the centre, front facing +Z. Copies are in `code/public/sculpt/`. |
| `gen_props.py` | writes all the scripts. Every prop is a Python builder, and places are built from the same builders. |
| `build_all.sh` | rebuilds everything: scripts, GLBs, `public/sculpt`, engine renders, images and the PDF. |
| `attach_check.py` | the attachment check: every part must touch the rest of its object (no floating parts). `build_all.sh` runs it and stops if anything is loose. |
| `make_prop_sheets.py` | builds the PDF from the engine renders (the `PropSheet` composition). |
| `img/` | the renders: a three-quarter view (`_hero`) and a front view (`_front`). |

## What's included
* **Furniture:** chair, armchair, table, desk with drawers, single bed, wardrobe, bookshelf with books, counter with a glass
  screen, rug.
* **Building parts:** a door with its frame, a window with its sill.
* **Lamps:** desk lamp, ceiling lamp, street lamp. Their bulbs and lanterns are the only amber, as lamplight.
* **Small things:** wall clock, picture frame, suitcase, telephone.
* **Outdoor:** crate, barrel, park bench, picket fence (2.4 m), signpost, post box.
* **Nature:** tree, bush.
* **Vehicles:** an old saloon car.
* **Places:**
  * bedroom;
  * office / study;
  * street corner (two buildings, shop fronts, lamps, a car);
  * park (paths, trees, benches, a fence);
  * waiting hall (counter, benches, a clock);
  * an empty room shell (4 × 4.5 × 2.8 m) to furnish.

### Genre sets
| genre | props | place |
|---|---|---|
| **Sci-fi** | control console (glowing screen), cryo pod, cargo container, sliding door, hologram table, pilot chair | spaceship bridge |
| **Fantasy** | treasure chest, throne on a dais, wall torch, village well, wall banner, hay cart | castle hall |
| **Horror** | coffin, gravestone, grave cross, iron gate, iron fence, dead tree, candelabra, old lantern | graveyard with a crypt |
| **Western** | water trough, hitching post, wagon wheel, cactus, notice board (blank posters) | western street (saloon, store, boardwalk) |
| **Home and cozy** | sofa, fireplace, potted plant, kitchen counter, floor lamp, coffee table | living room |
| **School** | school desk and chair, chalkboard, lockers, globe, stack of books | classroom |
| **Sea and outdoors** | rowboat, anchor, bollard with rope, lighthouse, tent, campfire, log seat | harbour, campsite |
| **Crime and noir** | filing cabinet, typewriter, coat rack with hat, evidence board, window with blinds, metal table, hanging bare bulb | interrogation room, detective office |

Colours:
* screens and sci-fi lights use `screen_glow`, a pale cyan;
* flames, candles and bulbs use `fire_glow` or `lamp_glow`, the amber lamplight.

Both have `glow` in the material name, so the engine makes them emissive.
Wall pieces (torch, banner, chalkboard, evidence board, blinds window) have their back at y = 0, so they sit flush on a wall.

The places keep the film's rules:
* the front wall of every room is open for the camera;
* skirting and rails sit 8 mm off the wall, so no two surfaces share a plane (z-fighting flicker);
* the door and window holes are real openings, so the camera can pass through them.

## Use one in a film
```ts
import {loadSculpt} from './world/sculpt';
const [h] = useState(() => delayRender('props'));
useEffect(() => {
  loadSculpt(staticFile('sculpt/desk.glb'), Z.office).then((desk) => {
    desk.position.set(...B2T(2.0, 1.2, 0));   // Blender axes -> three.js
    desk.rotation.y = Math.PI / 2;            // turn as needed
    W.add(desk); continueRender(h);
  });
}, []);
```
`loadSculpt` gives each part the toon material in its own colour plus the ink outline:
* materials with `glow` in the name become emissive lamplight (pair them with a lamp in the scene's lamp list);
* `glass` becomes see-through with no outline.

Use the zone of the room the prop stands in, so the right ambient light and lamps apply. Parts keep their names, for example
`desk_drawer_1` or `lamp_bulb`. Find one with `getObjectByName` to move or hide it.

## Make a new prop or place
1. Add a builder to `gen_props.py`. Build each part centred and place it with `b.box(name, sx, sy, sz, (x, y, z), mat)` or
   `b.p(name, "<sculta expr>", (x, y, z), mat, ops="...")`:
   * Z is up; the front faces −Y;
   * the origin is on the floor at the centre;
   * colours come from `PAL`.
   Add a line to `PROPS`, or for a place compose builders with `b.sub(prefix, x, y, z, yaw)` and add a line to `PLACES`.
2. Run `./build_all.sh`, or just `python3 gen_props.py src` and the Sculta `eval` for one file to preview it.
   Parts must touch: a knob sits on its door, a slat meets its rail, a lamp hangs from a beam.
   `python3 attach_check.py <sculta.mjs> src/props/<id>.sculta` lists anything loose and its gap in mm.
3. Give the user the updated `Props_and_Places_References.pdf`.

**Sculta-Pipe tips:**
* `box`, `cyl`, `cone` and `sphere` are centred on their origin;
* `rot()` turns a part about its own centre, so rotate first and `move` after;
* use `cut(box(..), at=(..))` for door and window holes;
* always export with `--scene`;
* identifiers can't contain `-`;
* `extrude2d(points, z0, z1)` uses absolute coordinates, and `rot()` on it turns about the origin, not the part's centre.
