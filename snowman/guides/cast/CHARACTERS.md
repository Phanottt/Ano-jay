# Characters

Characters are always the engine's own rigged figures (`Person3D` in `code/src/tr/chars/cast3d.ts`). They never come from
Sculta: **Sculta is for things and places only** (props, furniture, vehicles, buildings, set pieces).

`Character_References.pdf` shows the original cast, rendered by the film engine with the film's look: front, 3/4, side, back,
walking, and six of the nine drawn expressions. The images are in `img/<id>_<view>.jpg`.

| id | factory | look |
|---|---|---|
| `traveller` | `makeTraveller()` | suit and tie, turned-up collar, fedora, short beard; the tallest (legs ×1.3, body ×1.12) |
| `officer` | `makeOfficer()` | navy uniform, stand collar, peaked cap, round glasses |
| `guard_tall` | `makeGuardTall()` | tunic and belt, white gloves, peaked cap, moustache, long head |
| `guard_stout` | `makeGuardStout()` | the same uniform on a broad body, round head |
| `detective` | `makeDetective()` | trench coat, double buttons, side-parted hair, no hat |
| `teller` | `makeTeller()` | long grey coat, shirt and tie, grey hair; seated |

## Make a new film's cast (same style)
1. Copy the closest factory at the bottom of `cast3d.ts` and give it a new `kind`.
2. Change the spec:
   - colours: `skin`, `coat` / `coatShade`, `trousers`, `hair`, `shoe`, `hand` (add them to `palette.ts`);
   - `headR` (width, height, depth) and `taper` for the head shape;
   - `body` (the lathe profile: `SUIT`, `TUNIC`, `STOUT`, `TRENCH`, or a new one) and `bodyZ` for depth;
   - limb lengths and radii, `shX`, `legX`.
   Keep the `tall()` wrapper: legs ×1.2 and body ×1.08 by default, more for a figure that should loom.
3. Clothes, hair, hats and beards go in `dress()` under the new `kind`:
   - hair and beards are `shellGeo` shells with a `hairline()`;
   - flat details on the chest are `front()` shapes;
   - hats are small lathes in a group on the head.
4. Faces are drawn (`draw2d.ts`, 9 expressions: calm, smile, puzzled, insistent, uneasy, suspicious, shocked, bored, skeptical).
   Mystery films use no friendly or smiling faces.
5. Check: `node scripts/probe.mjs 0 <len> 0.1 out/l.jsonl --limbs` (no arm through a body).

## Rebuild the reference sheets (after adding or changing a character)
1. Add the character to `CAST` in `code/src/tr/CastSheet.tsx`, and to `CAST` in `make_cast_sheets.py`.
2. Render all the views, from the project folder. The frame count is the number of characters × 11 views, minus 1:
   ```bash
   node scripts/stills.mjs CastSheet out/castsheet $(seq -s, 0 65) --scale 0.5 --rebundle
   ```
3. Build the images and the PDF:
   ```bash
   python3 guides/cast/make_cast_sheets.py out/castsheet
   ```
4. Give the user the updated `Character_References.pdf`.
