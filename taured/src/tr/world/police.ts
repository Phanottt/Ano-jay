// The 1959 police file: a two-storey building west of the hall. Upstairs the detective's office (desk, file, lamp, cabinets,
// corkboard with the traveller's card, venetian-blind window); downstairs a bank hall (marble, teller grilles, a vault door)
// and, at the west end, a cell (block walls, cot, a barred window, a calendar, a barred door that swings shut).
// Blender coordinates: building x -36..-22, y -6..6. Bank floor z 0, office floor z OFFICE_Z.
import * as THREE from 'three';
import {P} from '../palette';
import {Z, toon, ink, newId} from '../materials';
import {Batch, box, canvasTex, chair, clockTex, cylAx, cylZ, panel, pendant, plant, rbox, shadeHex, slabZ, sphere, wall, type V} from './kit';
import {mergeG} from './hall';
import {rng} from '../math';

export const PB = {x0: -36, x1: -22, y0: -6, y1: 6};
export const OFFICE_Z = 4.4, OFFICE_TOP = 8.0;
export const PDESK = {x: -28, y: 0, z: OFFICE_Z + 0.76};       // the detective's desk top centre
export const BANK = {x0: -32, x1: -22, counterY: 1.5, winX: [-29.5, -27, -24.5], top: 1.12};
export const CELL = {x0: -36, x1: -32.2, y0: -5, y1: 0, h: 3.4, doorX0: -34.7, doorW: 1.0};

export type PoliceHandles = {officeLamps: {p: THREE.Vector3; r: number}[]; bankLamps: {p: THREE.Vector3; r: number}[]; cellLamp: THREE.Vector3; cellDoor: THREE.Group};
const T = (v: V) => new THREE.Vector3(v[0], v[2], -v[1]);
const FONT = '"Space Grotesk", "DejaVu Sans", sans-serif';

export function buildPolice(W: THREE.Group): PoliceHandles {
  const b = new Batch(); const R = rng(59);
  const {x0, x1, y0, y1} = PB;
  // ---------------- exterior shell
  const zo = Z.out, EX = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zo});
  const winHoles = (n: number, a0: number, z0: number) => Array.from({length: n}, (_, i) => [a0 + i * 2.6, a0 + i * 2.6 + 1.3, z0, z0 + 1.7] as [number, number, number, number]);
  b.add({...EX('#4A5262', '#3A4150'), pattern: {kind: 7, axis: 1, s: 1.0, c2: '#525A6C', c3: '#323946'}}, [wall('n', y1 + 0.25, x0 - 0.25, x1 + 0.25, 0, OFFICE_TOP + 0.6), wall('s', y0 - 0.25, x0 - 0.25, x1 + 0.25, 0, OFFICE_TOP + 0.6)]);
  b.add({...EX('#4A5262', '#3A4150'), pattern: {kind: 7, axis: 2, s: 1.0, c2: '#525A6C', c3: '#323946'}}, [wall('e', x1 + 0.25, y0 - 0.25, y1 + 0.25, 0, OFFICE_TOP + 0.6), wall('w', x0 - 0.25, y0 - 0.25, y1 + 0.25, 0, OFFICE_TOP + 0.6)]);
  b.add(EX('#2A3448'), slabZ(x0 - 0.25, x1 + 0.25, y0 - 0.25, y1 + 0.25, OFFICE_TOP + 0.6, true));
  b.add(EX('#3A4150', '#2A303C'), [box(x0 - 0.45, y0 - 0.45, OFFICE_TOP + 0.6, x1 + 0.45, y1 + 0.45, OFFICE_TOP + 0.9), box(x0 - 0.35, y0 - 0.35, 4.1, x1 + 0.35, y1 + 0.35, 4.35)]);
  // facade windows: some lit (the office), most dark
  const fl: THREE.BufferGeometry[] = [], fd: THREE.BufferGeometry[] = [];
  for (const [y, side] of [[y1 + 0.27, 'n'], [y0 - 0.3, 's']] as const) for (let i = 0; i < 5; i++) for (const z of [1.2, 5.6]) {
    const x = x0 + 0.9 + i * 2.6; const g = box(x, y, z, x + 1.3, y + 0.03, z + 1.7); ((z > 5 && i === 2 && side === 'n') || R() < 0.2 ? fl : fd).push(g);
  }
  void winHoles;
  // ---------------- the bank hall (ground floor, zone bank)
  const zb = Z.bank, BI = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zb, interior: true});
  const bx0 = BANK.x0;
  b.add({...BI(P.marble, P.marbleShade), pattern: {kind: 1, s: 0.8, c2: '#7A8292', c3: '#5E6676'}}, slabZ(bx0, x1, y0, y1, 0.005, true, [], 2));
  b.add(BI('#4E5666', '#3E4554'), slabZ(bx0, x1, y0, y1, 4.2, false, [], 3));
  const bw = {...BI('#5E6676', '#4A5160'), pattern: {kind: 5 as const, axis: 1 as const, s: 1.3, c2: '#6E7686', c3: '#4E5666'}};
  b.add(bw, [wall('s', y1, bx0, x1, 0, 4.2), wall('n', y0, bx0, x1, 0, 4.2, [[-28, -26, 0, 2.6]])]);
  b.add({...bw, pattern: {...bw.pattern, axis: 2 as const}}, [wall('w', x1, y0, y1, 0, 4.2), wall('e', bx0, y0, y1, 0, 4.2)]);
  b.add(BI('#151D2E', '#101726'), box(-28, y0 - 0.6, 0, -26, y0 - 0.59, 2.6));
  const bbeams: THREE.BufferGeometry[] = [];
  for (let x = -30; x <= -23; x += 2.5) bbeams.push(box(x - 0.12, y0, 3.85, x + 0.12, y1, 4.2));
  b.add(BI('#5E6676', '#3E4554'), bbeams);
  b.add(BI('#3E4554', '#2E3442'), [box(bx0, y0, 0, x1, y0 + 0.06, 0.12), box(bx0, y1 - 0.06, 0, x1, y1, 0.12), box(bx0, y0, 3.6, x1, y0 + 0.1, 3.7), box(bx0, y1 - 0.1, 3.6, x1, y1, 3.7)]);
  // teller counter + grille + windows
  const cy = BANK.counterY, top = BANK.top;
  b.add({...BI(P.marble, P.marbleShade), pattern: {kind: 5, axis: 1, s: 0.9, c2: '#9AA2B0', c3: '#6E7684'}}, box(-31, cy - 0.35, 0, -23, cy + 0.35, top - 0.06));
  b.add({...BI('#A4ACB8', '#7E8694'), pattern: {kind: 5, s: 0.7, c2: '#B4BCC8', c3: '#8E96A4'}}, box(-31.1, cy - 0.45, top - 0.06, -22.9, cy + 0.45, top));
  const grille: THREE.BufferGeometry[] = [];
  grille.push(box(-31, cy - 0.03, 2.35, -23, cy + 0.03, 2.45), box(-31, cy - 0.03, top, -23, cy + 0.03, top + 0.05));
  for (let x = -31; x <= -23.01; x += 0.12) {
    if (BANK.winX.some((w) => Math.abs(x - w) < 0.36)) { grille.push(box(x - 0.01, cy - 0.01, 1.62, x + 0.01, cy + 0.01, 2.35)); continue; }
    grille.push(box(x - 0.012, cy - 0.012, top, x + 0.012, cy + 0.012, 2.35));
  }
  for (const w of BANK.winX) grille.push(box(w - 0.38, cy - 0.04, 1.58, w + 0.38, cy + 0.04, 1.64), box(w - 0.4, cy - 0.04, top, w - 0.36, cy + 0.04, 2.35), box(w + 0.36, cy - 0.04, top, w + 0.4, cy + 0.04, 2.35));
  b.add(BI(P.grille, '#1A1E26'), grille, 'line');
  // teller side: desks, a ledger, a cash drawer, the vault door, a clock
  for (const w of BANK.winX) {
    b.add(BI(P.deskWood, P.deskWoodShade), box(w - 0.6, cy + 0.45, 0.78, w + 0.6, cy + 1.2, 0.82));
    b.add(BI('#3E4554'), [box(w - 0.3, cy + 0.36, top - 0.22, w + 0.3, cy + 0.44, top - 0.08)]);
    chair(b, w, cy + 1.7, -Math.PI / 2, zb);
  }
  b.add(BI('#AEB8C4', '#7E8894'), [cylAx('y', -27, y1 - 0.05, 1.6, 0.25, 1.25, 32)]);
  b.add(BI('#8E98A4', '#646E7C'), [cylAx('y', -27, y1 - 0.2, 1.6, 0.12, 0.9, 32), cylAx('y', -27, y1 - 0.28, 1.6, 0.12, 0.25, 16)], 'line');
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.add(BI('#6E7884', '#4E5864'), rbox(-27 + Math.cos(a) * 0.32, y1 - 0.34, 1.6 + Math.sin(a) * 0.32, 0.5, 0.05, 0.04, 0, -a, 0), 'line'); }
  panel(W, clockTex(), [-24, y1 - 0.03, 3.0], 0.7, 0.7, 's', {zone: zb, interior: true});
  const cashier = canvasTex(256, 80, (g, w, hh) => { g.fillStyle = '#1E2740'; g.fillRect(0, 0, w, hh); g.fillStyle = '#E3DCCB'; g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.fillText('CASHIER', w / 2, 55); });
  for (const w of BANK.winX) panel(W, cashier, [w, cy - 0.05, 2.62], 0.72, 0.22, 's', {zone: zb, interior: true});
  const bsign = canvasTex(512, 120, (g, w, hh) => { g.fillStyle = '#1E2740'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#C3CCD8'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, hh - 16);
    g.fillStyle = '#E3DCCB'; g.font = `700 60px ${FONT}`; g.textAlign = 'center'; g.fillText('BANK  銀行', w / 2, 82); });
  panel(W, bsign, [-27, y1 - 0.03, 3.3], 2.6, 0.6, 's', {zone: zb, interior: true});
  // customer side: a writing desk, benches, plants, posts
  b.add({...BI('#5A4C40', '#433830'), pattern: {kind: 2, s: 0.12, c2: '#4E4238', c3: '#3A3029'}}, [box(-28.2, -3.4, 1.05, -25.8, -2.6, 1.1)]);
  b.add(BI('#433830', '#2E2620'), [box(-28.0, -3.3, 0, -27.9, -2.7, 1.05), box(-26.1, -3.3, 0, -26.0, -2.7, 1.05), box(-28.0, -3.05, 0.2, -26.0, -2.95, 0.3)]);
  for (const [px, py] of [[-27.6, -3.0], [-26.4, -3.0]]) b.add(BI('#2A3244'), [cylZ(px, py, 1.1, 1.16, 0.05, 0.05, 10)], 'line');
  for (let k = 0; k < 5; k++) b.add(BI(P.paper, P.paperShade), rbox(-27.6 + k * 0.28, -2.85, 1.105 + k * 0.001, 0.18, 0.12, 0.004, R() * 0.4 - 0.2), 'none');
  for (const [px, py] of [[-31.4, -5.4], [-22.6, -5.4], [-31.4, 0.6], [-22.6, 0.6]] as const) plant(b, px, py, zb, 1.3, px + py);
  const bankLamps: {p: THREE.Vector3; r: number}[] = [];
  for (const [lx, ly] of [[-29.5, -1.5], [-25, -1.5], [-27, 3.6]]) {
    b.add(BI('#2A3244'), cylZ(lx, ly, 3.1, 3.85, 0.012, 0.012, 6));
    b.add({lit: '#E3DCCB', shade: '#C3B9A4', zone: zb, interior: true}, sphere(lx, ly, 2.95, 0.24, 1, 1, 1, 14), 'line');
    b.add({lit: P.amber, emissive: true, zone: zb}, sphere(lx, ly, 2.9, 0.12, 1, 1, 1, 10), 'none');
    bankLamps.push({p: T([lx, ly, 2.8]), r: 4.2});
  }
  // ---------------- the detective's office (upstairs, zone office)
  const zf = Z.office, OI = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zf, interior: true});
  const oz = OFFICE_Z, ot = OFFICE_TOP;
  b.add({...OI('#5A4C40', '#433830'), pattern: {kind: 2, s: 0.16, c2: '#4E4238', c3: '#3A3029'}}, slabZ(x0, x1, y0, y1, oz, true, [], 2));
  b.add(OI('#5A6270', '#454C5A'), slabZ(x0, x1, y0, y1, ot, false, [], 3));
  const owin: [number, number, number, number] = [-31.6, -30.0, oz + 1.0, oz + 2.7];
  const owin2: [number, number, number, number] = [-25.8, -24.2, oz + 1.0, oz + 2.7];
  const ow = {...OI(P.officeWall, P.officeWallShade)};
  b.add(ow, [wall('s', y1, x0, x1, oz, ot, [owin, owin2]), wall('n', y0, x0, x1, oz, ot, [[-23.6, -22.6, oz, oz + 2.2]]), wall('w', x1, y0, y1, oz, ot), wall('e', x0, y0, y1, oz, ot)]);
  // wainscot + rail + picture rail
  b.add({...OI('#4E4238', '#3A3029'), pattern: {kind: 8, axis: 1, s: 0.9, c2: '#433830', c3: '#2E2620'}}, [box(x0, y1 - 0.04, oz, x1, y1, oz + 1.0), box(x0, y0, oz, -23.6, y0 + 0.04, oz + 1.0)]);
  b.add({...OI('#4E4238', '#3A3029'), pattern: {kind: 8, axis: 2, s: 0.9, c2: '#433830', c3: '#2E2620'}}, [box(x0, y0, oz, x0 + 0.04, y1, oz + 1.0), box(x1 - 0.04, y0, oz, x1, y1, oz + 1.0)]);
  b.add(OI('#3A3029', '#2A221D'), [box(x0, y1 - 0.07, oz + 1.0, x1, y1, oz + 1.06), box(x0, y0, oz + 1.0, -23.6, y0 + 0.07, oz + 1.06), box(x0, y0, oz + 1.0, x0 + 0.07, y1, oz + 1.06), box(x1 - 0.07, y0, oz + 1.0, x1, y1, oz + 1.06)]);
  // windows with venetian blinds (slats), night outside
  for (const w of [owin, owin2]) {
    const sl: THREE.BufferGeometry[] = [];
    for (let z = w[2] + 0.06; z < w[3]; z += 0.075) sl.push(rbox((w[0] + w[1]) / 2, y1 - 0.1, z, w[1] - w[0], 0.07, 0.012, 0, 0, 0.6));
    b.add(OI('#C3CCD8', '#8E9AAD'), sl, 'none');
    b.add(OI('#2A303C'), [box(w[0] - 0.06, y1 - 0.14, w[2] - 0.08, w[1] + 0.06, y1, w[2]), box(w[0] - 0.06, y1 - 0.14, w[3], w[1] + 0.06, y1, w[3] + 0.06)]);
    b.add({lit: P.glassNight, emissive: true, zone: zf}, box(w[0], y1 + 0.05, w[2], w[1], y1 + 0.07, w[3]), 'none');
  }
  // the desk (with drawers), chair, lamp, telephone, typewriter on a side table, ashtray, stacks of files
  const d = PDESK;
  b.add({...OI(P.deskWood, P.deskWoodShade), pattern: {kind: 2, s: 0.11, c2: '#4E4238', c3: '#3A3029'}}, box(d.x - 0.9, d.y - 0.48, d.z - 0.04, d.x + 0.9, d.y + 0.48, d.z));
  b.add({...OI(P.deskWood, P.deskWoodShade), pattern: {kind: 8, axis: 1, s: 0.6, c2: P.deskWoodShade, c3: '#2E2620'}}, [box(d.x - 0.85, d.y - 0.45, oz, d.x - 0.35, d.y + 0.45, d.z - 0.04), box(d.x + 0.35, d.y - 0.45, oz, d.x + 0.85, d.y + 0.45, d.z - 0.04), box(d.x - 0.35, d.y - 0.45, d.z - 0.2, d.x + 0.35, d.y + 0.45, d.z - 0.04)]);
  for (const s of [-1, 1]) for (const z of [0.18, 0.4, 0.6]) b.add(OI('#AEB8C4', '#7E8894'), box(d.x + s * 0.6 - 0.06, d.y + 0.455, oz + z, d.x + s * 0.6 + 0.06, d.y + 0.47, oz + z + 0.025), 'none');
  chair(b, d.x, d.y + 0.95, -Math.PI / 2, zf, '#3A3029');
  // lamp (green-grey shade), its bulb is the office's warm light
  const lx = d.x + 0.62, ly = d.y + 0.25;
  b.add(OI('#3A4458', '#262F44'), [cylZ(lx, ly, d.z, d.z + 0.03, 0.09, 0.09, 12), cylZ(lx, ly, d.z, d.z + 0.38, 0.012, 0.012, 6), rbox(lx - 0.06, ly - 0.06, d.z + 0.42, 0.32, 0.14, 0.09, -0.8)]);
  b.add({lit: P.amber, emissive: true, zone: zf}, rbox(lx - 0.06, ly - 0.06, d.z + 0.375, 0.26, 0.1, 0.012, -0.8), 'line');
  const officeLamps: {p: THREE.Vector3; r: number}[] = [{p: T([lx - 0.2, ly - 0.2, d.z + 0.25]), r: 1.9}];
  b.add(OI('#1E2430', '#141820'), [box(d.x - 0.8, d.y + 0.12, d.z, d.x - 0.56, d.y + 0.34, d.z + 0.06), rbox(d.x - 0.68, d.y + 0.23, d.z + 0.11, 0.28, 0.06, 0.05), sphere(d.x - 0.8, d.y + 0.23, d.z + 0.11, 0.04), sphere(d.x - 0.56, d.y + 0.23, d.z + 0.11, 0.04)], 'line');
  b.add(OI('#5A6472', '#424A56'), [cylZ(d.x + 0.72, d.y - 0.32, d.z, d.z + 0.03, 0.07, 0.06, 12)], 'line');
  for (let k = 0; k < 4; k++) b.add(OI(k % 2 ? P.folder : '#A8986E', P.folderShade), rbox(d.x - 0.75, d.y - 0.3, d.z + 0.012 + k * 0.022, 0.24, 0.18, 0.02, 0.1 * (k - 1.5)), 'line');
  b.add(OI(P.deskWood, P.deskWoodShade), [box(-33.6, 2.6, oz + 0.7, -32.4, 3.4, oz + 0.74), box(-33.55, 2.65, oz, -33.5, 2.7, oz + 0.7), box(-32.5, 2.65, oz, -32.45, 2.7, oz + 0.7), box(-33.55, 3.3, oz, -33.5, 3.35, oz + 0.7), box(-32.5, 3.3, oz, -32.45, 3.35, oz + 0.7)]);
  b.add(OI('#2A303C', '#1C2028'), [box(-33.3, 2.75, oz + 0.74, -32.7, 3.25, oz + 0.86), rbox(-33.0, 3.15, oz + 0.95, 0.56, 0.12, 0.18, 0, 0.5), cylAx('x', -33.0, 3.22, oz + 1.02, 0.66, 0.035, 10)]);
  // filing cabinets along the west wall, a bookshelf, a coat rack, a radiator, a wall map
  for (let k = 0; k < 3; k++) {
    const cy2 = -4.6 + k * 0.62;
    b.add(OI(P.cabinet, P.cabinetShade), box(x0 + 0.02, cy2 - 0.28, oz, x0 + 0.72, cy2 + 0.28, oz + 1.35));
    for (let j = 0; j < 4; j++) b.add(OI('#AEB8C4', '#7E8894'), box(x0 + 0.72, cy2 - 0.07, oz + 0.25 + j * 0.31, x0 + 0.75, cy2 + 0.07, oz + 0.28 + j * 0.31), 'none');
    b.add(OI(P.cabinetShade, '#3E4652'), [box(x0 + 0.72, cy2 - 0.26, oz + 0.33, x0 + 0.725, cy2 + 0.26, oz + 0.335), box(x0 + 0.72, cy2 - 0.26, oz + 0.64, x0 + 0.725, cy2 + 0.26, oz + 0.645), box(x0 + 0.72, cy2 - 0.26, oz + 0.95, x0 + 0.725, cy2 + 0.26, oz + 0.955)], 'none');
  }
  b.add(OI(P.deskWood, P.deskWoodShade), [box(x0 + 0.02, 1.0, oz, x0 + 0.42, 3.0, oz + 0.04), box(x0 + 0.02, 1.0, oz + 2.2, x0 + 0.42, 3.0, oz + 2.24), box(x0 + 0.02, 1.0, oz, x0 + 0.42, 1.04, oz + 2.24), box(x0 + 0.02, 2.96, oz, x0 + 0.42, 3.0, oz + 2.24)]);
  const binders: THREE.BufferGeometry[] = [], binders2: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 4; s++) { b.add(OI(P.deskWood, P.deskWoodShade), box(x0 + 0.02, 1.0, oz + 0.5 + s * 0.45, x0 + 0.42, 3.0, oz + 0.53 + s * 0.45));
    for (let k = 0; k < 18; k++) { const yy = 1.06 + k * 0.105 + R() * 0.01; (R() < 0.5 ? binders : binders2).push(box(x0 + 0.06, yy, oz + 0.53 + s * 0.45, x0 + 0.38, yy + 0.085, oz + 0.53 + s * 0.45 + 0.3 + R() * 0.06)); } }
  b.add(OI('#5A6B7F', '#44526A'), binders, 'line'); b.add(OI('#7A5B45', '#5A4232'), binders2, 'line');
  b.add(OI('#3A3029', '#2A221D'), [cylZ(-23.0, 4.9, oz, oz + 1.8, 0.025, 0.025, 6), cylZ(-23.0, 4.9, oz, oz + 0.03, 0.25, 0.25, 12), rbox(-23.0, 4.9, oz + 1.75, 0.5, 0.03, 0.03, 0.6), rbox(-23.0, 4.9, oz + 1.75, 0.5, 0.03, 0.03, -0.6)]);
  b.add(OI('#46505E', '#36404C'), [cylAx('y', -23.05, 4.9, oz + 1.25, 0.5, 0.18, 10)]); // umbrella? a rolled coat
  b.add(OI('#5A6472', '#424A56'), [box(-29.6, y1 - 0.2, oz + 0.12, -27.6, y1 - 0.08, oz + 0.7)]);
  for (let k = 0; k < 12; k++) b.add(OI('#6E7884', '#545D69'), box(-29.55 + k * 0.165, y1 - 0.22, oz + 0.14, -29.49 + k * 0.165, y1 - 0.07, oz + 0.68), 'none');
  const map = canvasTex(512, 380, (g, w, hh) => { g.fillStyle = '#C9B98F'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#7A6A50'; g.lineWidth = 3;
    for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(R() * w, R() * hh); for (let k = 0; k < 4; k++) g.lineTo(R() * w, R() * hh); g.stroke(); }
    g.fillStyle = '#3E6A7A'; g.beginPath(); g.moveTo(w, hh * 0.5); g.bezierCurveTo(w * 0.7, hh * 0.6, w * 0.75, hh, w * 0.6, hh); g.lineTo(w, hh); g.fill();
    g.fillStyle = '#B8343A'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(R() * w * 0.7, R() * hh * 0.8, 6, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = P.ink; g.lineWidth = 12; g.strokeRect(0, 0, w, hh); });
  panel(W, map, [x1 - 0.03, -2.4, oz + 1.9], 1.6, 1.2, 'w', {zone: zf, interior: true});
  panel(W, clockTex(), [x1 - 0.03, 2.6, oz + 2.5], 0.5, 0.5, 'w', {zone: zf, interior: true});
  // the corkboard behind the desk (north wall): pinned notes; the traveller's card goes on it (props.ts)
  b.add(OI('#3A3029', '#2A221D'), box(-29.4, y1 - 0.06, oz + 1.25, -26.6, y1, oz + 2.75));
  b.add({...OI('#8A7258', '#6E5A44'), pattern: {kind: 6, s: 0.4, c2: '#7A644C', c3: '#9A8268'}}, box(-29.3, y1 - 0.08, oz + 1.33, -26.7, y1 - 0.06, oz + 2.67));
  for (let k = 0; k < 9; k++) {
    const nx2 = -29.1 + (k % 5) * 0.52 + R() * 0.1, nz = oz + 1.5 + Math.floor(k / 5) * 0.62 + R() * 0.1; if (nx2 > -28.4 && nx2 < -27.4 && nz > oz + 1.6) continue;
    b.add(OI(k % 3 ? P.paper : '#C9B98F', P.paperShade), rbox(nx2, y1 - 0.09, nz, 0.28, 0.01, 0.36, 0, 0, (R() - 0.5) * 0.12), 'line');
    b.add(OI('#B8343A'), sphere(nx2, y1 - 0.1, nz + 0.14, 0.018), 'none');
  }
  // ceiling pendant + fan
  const ob = pendant(b, -28, 0.6, ot, ot - 1.1, zf, 0.36); officeLamps.push({p: T(ob), r: 3.6});
  for (const [px, py] of [[-35.5, 5.5], [-22.5, -5.5]] as const) plant(b, px, py, zf, 1.2, px);
  // ---------------- the cell (ground floor, west end; zone cell)
  const zc = Z.cell, CI = (l: string, s?: string) => ({lit: l, shade: s ?? shadeHex(l), zone: zc, interior: true});
  const C = CELL;
  b.add({...CI('#4A5060', '#3A404E'), pattern: {kind: 7, s: 1.0, c2: '#525868', c3: '#363C48'}}, slabZ(x0, bx0, y0, y1, 0.005, true, [], 1.5));
  b.add(CI('#3E4452', '#2E3340'), slabZ(x0, bx0, y0, y1, C.h, false, [], 2));
  const cw = {...CI(P.cellWall, P.cellWallShade), pattern: {kind: 7 as const, axis: 1 as const, s: 0.8, c2: '#525A6A', c3: '#323844'}};
  b.add(cw, [wall('n', C.y0, x0, bx0, 0, C.h, [[-34.6, -33.8, 2.3, 2.9]]), wall('s', y1, x0, bx0, 0, C.h)]);
  b.add({...cw, pattern: {...cw.pattern, axis: 2 as const}}, [wall('e', x0, y0, y1, 0, C.h), wall('w', bx0, y0, y1, 0, C.h)]);
  // high barred window + its moonlight beam and patch
  b.add(CI(P.bars, '#14181E'), [box(-34.6, C.y0 - 0.25, 2.25, -33.8, C.y0, 2.3), box(-34.6, C.y0 - 0.25, 2.9, -33.8, C.y0, 2.95),
    ...[-34.45, -34.25, -34.05, -33.9].map((x) => box(x - 0.02, C.y0 - 0.12, 2.3, x + 0.02, C.y0 - 0.08, 2.9))], 'line');
  b.add({lit: P.glassNight, emissive: true, zone: zc}, box(-34.6, C.y0 - 0.3, 2.3, -33.8, C.y0 - 0.28, 2.9), 'none');
  // cot, blanket, bucket, a stool
  b.add(CI('#3A4150', '#2A303C'), [box(x0 + 0.05, -4.6, 0.4, x0 + 0.85, -2.6, 0.45), cylZ(x0 + 0.15, -4.5, 0, 0.4, 0.025, 0.025, 6), cylZ(x0 + 0.75, -4.5, 0, 0.4, 0.025, 0.025, 6), cylZ(x0 + 0.15, -2.7, 0, 0.4, 0.025, 0.025, 6), cylZ(x0 + 0.75, -2.7, 0, 0.4, 0.025, 0.025, 6)]);
  b.add(CI('#5A5446', '#443F34'), [box(x0 + 0.08, -4.55, 0.45, x0 + 0.82, -2.65, 0.55), sphere(x0 + 0.45, -4.3, 0.6, 0.2, 1.6, 1, 0.35)]);
  b.add(CI('#6E7884', '#545D69'), cylZ(-32.8, -4.5, 0, 0.36, 0.15, 0.18, 14));
  // the barred front (y = 0) with its door (pivots at the west edge of the opening)
  const bars: THREE.BufferGeometry[] = [];
  for (let x = x0 + 0.08; x < bx0 - 0.02; x += 0.16) { if (x > C.doorX0 - 0.02 && x < C.doorX0 + C.doorW + 0.02) continue; bars.push(cylZ(x, C.y1 - 0.05, 0, C.h, 0.022, 0.022, 6)); }
  bars.push(box(x0, C.y1 - 0.09, 2.2, bx0, C.y1 - 0.01, 2.28), box(x0, C.y1 - 0.09, 0.1, bx0, C.y1 - 0.01, 0.16));
  b.add(CI(P.bars, '#14181E'), bars, 'line');
  // the corridor outside (north of the bars, y 0..2.4 inside the same walls)
  const cellLamp = T([-34.2, 1.2, 2.7]);
  b.add(CI('#2A3244'), cylZ(-34.2, 1.2, 2.9, C.h, 0.01, 0.01, 6));
  b.add({lit: P.amber, emissive: true, zone: zc}, sphere(-34.2, 1.2, 2.86, 0.07), 'line');
  b.add(CI('#3A4458', '#262F44'), shade(-34.2, 1.2, 2.86, 3.0, 0.2, 0.06), 'line');
  const cellDoor = new THREE.Group(); cellDoor.position.set(C.doorX0, C.y1 - 0.05, 0); W.add(cellDoor);
  { const db = new Batch(); const g: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= 6; k++) g.push(cylZ(0.04 + k * 0.153, 0, 0.05, 2.25, 0.022, 0.022, 6));
    g.push(box(0, -0.04, 2.15, C.doorW, 0.04, 2.25), box(0, -0.04, 0.05, C.doorW, 0.04, 0.15), box(0, -0.04, 1.05, C.doorW, 0.04, 1.13));
    db.add({lit: P.bars, shade: '#14181E', zone: zc, interior: true}, g, 'line');
    db.add({lit: '#6E7884', shade: '#4E5864', zone: zc, interior: true}, box(C.doorW - 0.2, -0.07, 0.98, C.doorW - 0.02, 0.07, 1.2), 'line');
    db.build(cellDoor); }
  b.build(W);
  { const m = new THREE.Mesh(mergeG(fl), toon({lit: P.amber, emissive: true, zone: zo})); ink(m, 'none'); W.add(m); }
  { const m = new THREE.Mesh(mergeG(fd), toon({lit: P.glassDark, emissive: true, zone: zo})); ink(m, 'none'); W.add(m); }
  void newId;
  return {officeLamps, bankLamps, cellLamp, cellDoor};
}

function shade(x: number, y: number, z0: number, z1: number, r0: number, r1: number, n = 14) {
  const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, n, 1, true); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g;
}
