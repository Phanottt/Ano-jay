// Hinterkaifeck farmstead (P3) with its kitchen (P5), attic (P4) and barn, plus the neighbours' house (P6).
// Blender coordinates. Outer walls face out and inner walls face in (single-sided), so the camera can pass through them.
import * as THREE from 'three';
import {P} from '../palette';
import {toon, setToon, Z, ink, newId, type ToonOpts, type Ink} from '../materials';
import {gridFace, tris, boxG, merge, mesh, beam} from './geo';
import {flatShape} from './terrain';
import {rng} from '../math';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {KITCHEN_LAMP_PARTS} from './kitchenLamp';
import {STOVE_PARTS} from './stoveModel';

type V = [number, number, number];
const WOOD = {lit: '#5E6A78', shade: '#434E5C'};          // cold grey timber (outdoors)
const WOOD_IN = {lit: '#6A6258', shade: '#4A443E'};       // timber indoors (warms under the lamps)
const HAY = {lit: '#8B8670', shade: '#666250'};
const PLASTER = {lit: '#7D8794', shade: '#5E6773'};

export const WIN_X = [-13.5, -9.5, -5.5, -1.5, 5, 14.5];   // six windows on the north wall (the kitchen's is x = 5)
export const WIN = {z0: 0.95, z1: 2.25, w: 1.0};
export const DOOR_X = 12;

/** closed box from a quad (a, b, c, d counter-clockwise seen from `out`) extruded by `off` */
function slab(a: V, b: V, c: V, d: V, off: V) {
  const o = (p: V): V => [p[0] + off[0], p[1] + off[1], p[2] + off[2]];
  const A = o(a), B = o(b), C = o(c), D = o(d);
  const cen = [a, b, c, d, A, B, C, D].reduce((s, p) => [s[0] + p[0] / 8, s[1] + p[1] / 8, s[2] + p[2] / 8], [0, 0, 0]);
  const face = (q: V[]) => { const fc = q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
    return tris([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], [fc[0] - cen[0], fc[1] - cen[1], fc[2] - cen[2]]); };
  return merge([face([a, b, c, d]), face([A, B, C, D]), face([a, b, B, A]), face([b, c, C, B]), face([c, d, D, C]), face([d, a, A, D])]);
}
const add = (parent: THREE.Object3D, gs: THREE.BufferGeometry[], o: ToonOpts, role: Ink = 'crease') => { const m = mesh(merge(gs), o, role); parent.add(m); return m; };

function cyl(x: number, y: number, z0: number, z1: number, r: number, n = 7, rot = 0) {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, n, 1, false, rot); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g.toNonIndexed();
}

/** meshes from a baked sculta model (see scripts/glb2ts.mjs): placed at `at`, scaled by `k`, one toon material per sculta material name */
function addBaked(parent: THREE.Object3D, parts: {name: string; mat: string; pos: number[]}[], at: V, k: number, mats: Record<string, ToonOpts>, role: Ink = 'line') {
  for (const part of parts) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
    g.scale(k, k, k); g.translate(...at);
    const mo = mats[part.mat] ?? Object.values(mats)[0];
    if (mo.smooth) { g = mergeVertices(g, 1e-4); g.computeVertexNormals(); }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    parent.add(mesh(g, mo, role));
  }
}

// ---------------------------------------------------------------- newspaper texture (generic: no real paper, no readable text)
function paperTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 360; const g = c.getContext('2d')!;
  g.fillStyle = '#E7E2D6'; g.fillRect(0, 0, 512, 360);
  g.fillStyle = '#2A2F3A'; g.font = '700 54px Georgia, serif'; g.textAlign = 'center'; g.fillText('ZEITUNG', 256, 66);
  g.fillRect(24, 82, 464, 4); g.fillRect(24, 90, 464, 1.5);
  g.font = '600 15px Georgia, serif'; g.fillText('1922', 256, 112);
  const R = rng(5);
  for (let col = 0; col < 3; col++) {
    const x0 = 24 + col * 158;
    g.fillStyle = '#3A3F4A'; g.fillRect(x0, 128, 140, 9);
    for (let l = 0; l < 15; l++) { g.fillStyle = '#8D8B86'; g.fillRect(x0, 148 + l * 13, 110 + R() * 30, 5); }
  }
  g.strokeStyle = '#B9B3A6'; g.lineWidth = 3; g.beginPath(); g.moveTo(256, 120); g.lineTo(256, 350); g.stroke();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export type FarmHandles = {
  setWindow(i: number, lit: number): void;
  kitchenLamp: THREE.Vector3; stove: THREE.Vector3; hatchSpill: THREE.Vector3;
  hook: V; table: V; paper: V;
  setNeighDoor(open: number): void; neighLamp: THREE.Vector3; setNeighLit(k: number): void;
  lampFlame: THREE.Mesh;
  setBackDoor(open: number): void;
};

export function buildFarm(W: THREE.Group): FarmHandles {
  // ================================================================= exterior
  const wallO: ToonOpts = {lit: P.wall, shade: P.wallShade, melt: [0]};
  const north = gridFace([-16, 16], [0, 5], (u, v) => [u, 8, v], [0, 1, 0],
    [...WIN_X.map((x) => [x - WIN.w / 2, x + WIN.w / 2, WIN.z0, WIN.z1] as [number, number, number, number]), [DOOR_X - 0.55, DOOR_X + 0.55, -1, 2.1]], 2.5);
  const south = gridFace([-16, 16], [0, 5], (u, v) => [u, 0, v], [0, -1, 0], [], 2.5);
  const gable = (x: number, f: number) => [gridFace([0, 8], [0, 5], (u, v) => [x, u, v], [f, 0, 0], [], 2.5),
    tris([[[x, 0, 5], [x, 8, 5], [x, 4, 10]]], [f, 0, 0])];
  add(W, [north, south, ...gable(16, 1), ...gable(-16, -1)], wallO);
  // plinth band (a darker strip at the foot of the walls) reads the building against the snow
  add(W, [boxG(-16.06, 7.94, 0, 16.06, 8.06, 0.35), boxG(-16.06, -0.06, 0, 16.06, 0.06, 0.35), boxG(15.94, 0, 0, 16.06, 8, 0.35), boxG(-16.06, 0, 0, -15.94, 8, 0.35)],
    {lit: P.wallShade, shade: P.roofShade, melt: [0]}, 'crease');
  // roof: two slabs with eaves and gable overhangs, a ridge cap and a chimney over the kitchen stove
  const ex = 16.45, eY = 0.6, eaveZ = 5 - eY * 1.25, t = 0.24;
  const nRoof = slab([-ex, 8 + eY, eaveZ], [ex, 8 + eY, eaveZ], [ex, 4, 10], [-ex, 4, 10], [0, -0.78 * t, -0.62 * t].map((v) => -v) as V);
  const sRoof = slab([ex, -eY, eaveZ], [-ex, -eY, eaveZ], [-ex, 4, 10], [ex, 4, 10], [0, -0.78 * t, 0.62 * t]);
  add(W, [nRoof, sRoof, boxG(-ex - 0.02, 3.86, 10.05, ex + 0.02, 4.14, 10.32)], {lit: P.roof, shade: P.roofShade});
  add(W, [boxG(1.1, 5.0, 7.2, 1.9, 5.8, 11.5), boxG(0.98, 4.88, 11.5, 2.02, 5.92, 11.68)], {...wallO, melt: []});
  // windows: frame, sill, cross, glass (lit amber / dark) and a warm pool of light on the snow
  const glassMats: THREE.ShaderMaterial[] = [], pools: {inner: ReturnType<typeof flatShape>; outer: ReturnType<typeof flatShape>}[] = [];
  const frameG: THREE.BufferGeometry[] = [], crossG: THREE.BufferGeometry[] = [];
  for (const x of WIN_X) {
    const x0 = x - WIN.w / 2, x1 = x + WIN.w / 2, f = 0.09;
    frameG.push(boxG(x0 - f, 7.97, WIN.z1, x1 + f, 8.1, WIN.z1 + f), boxG(x0 - f, 7.97, WIN.z0 - f, x1 + f, 8.1, WIN.z0),
      boxG(x0 - f, 7.97, WIN.z0, x0, 8.1, WIN.z1), boxG(x1, 7.97, WIN.z0, x1 + f, 8.1, WIN.z1), boxG(x0 - 0.16, 7.97, WIN.z0 - f - 0.08, x1 + 0.16, 8.26, WIN.z0 - f));
    crossG.push(boxG(x - 0.03, 7.99, WIN.z0, x + 0.03, 8.06, WIN.z1), boxG(x0, 7.99, 1.57, x1, 8.06, 1.63));
    const gm = toon({lit: P.amber, emissive: true});
    const glass = new THREE.Mesh(gridFace([x0, x1], [WIN.z0, WIN.z1], (u, v) => [u, 8.0, v], [0, 1, 0], [], 5), gm);
    ink(glass, 'line'); W.add(glass); glassMats.push(gm);
    const inner = flatShape([[x0 - 0.1, 8.12], [x1 + 0.1, 8.12], [x1 + 0.55, 10.2], [x0 - 0.55, 10.2]], P.amber, 0.2);
    const outer = flatShape([[x0 - 0.55, 10.2], [x1 + 0.55, 10.2], [x1 + 1.0, 12.1], [x0 - 1.0, 12.1]], P.amber, 0.1);
    W.add(inner.obj, outer.obj); pools.push({inner, outer});
  }
  add(W, frameG, {lit: P.door, shade: '#162133'});
  add(W, crossG, {lit: P.door, shade: '#162133'}, 'occlude');
  // back door (x = 12) and its step
  add(W, [boxG(DOOR_X - 0.65, 7.97, 0, DOOR_X - 0.55, 8.1, 2.2), boxG(DOOR_X + 0.55, 7.97, 0, DOOR_X + 0.65, 8.1, 2.2), boxG(DOOR_X - 0.65, 7.97, 2.1, DOOR_X + 0.65, 8.1, 2.22)],
    {lit: P.door, shade: '#162133'});
  // the door leaf: hinged on the west jamb, swings out over the step; behind it only darkness
  const backPivot = new THREE.Group(); backPivot.position.set(DOOR_X - 0.55, 7.98, 0); W.add(backPivot);
  backPivot.add(mesh(merge([boxG(0, -0.06, 0, 1.1, 0, 2.1)]), {lit: P.door, shade: '#162133'}, 'crease'));
  backPivot.add(mesh(merge([boxG(0.12, 0.0, 0.3, 1.0, 0.025, 0.38), boxG(0.12, 0.0, 1.7, 1.0, 0.025, 1.78)]), {lit: '#2A3648'}, 'occlude'));
  backPivot.add(mesh(merge([boxG(0.9, 0.0, 0.95, 1.0, 0.05, 1.05)]), {lit: P.slate}, 'none'));
  {
    const dark = new THREE.BoxGeometry(1.1, 1.0, 2.12); dark.translate(DOOR_X, 7.47, 1.06);
    const dm = toon({lit: '#05080F', emissive: true, side: THREE.BackSide, zone: Z.out, fog: false});
    W.add(mesh(dark.toNonIndexed(), dm, 'occlude'));
  }
  add(W, [boxG(DOOR_X - 0.75, 8.0, 0, DOOR_X + 0.75, 8.55, 0.16)], {lit: P.slate, shade: P.wallShade});
  // south side: shuttered windows and the front door (never lit: the household is only the six north windows)
  const shut: THREE.BufferGeometry[] = [];
  for (const x of [-11, -4, 3.5, 8, 13.5]) shut.push(boxG(x - 0.55, -0.1, 1.0, x + 0.55, 0.0, 2.2));
  shut.push(boxG(5.9, -0.1, 0, 7.1, 0.0, 2.2));
  add(W, shut, {lit: P.door, shade: '#162133'});
  // the front door made as readable as the back one (the hook compares them): frame, planks, latch, a stone step
  // under clean snow, no prints
  add(W, [boxG(5.8, -0.14, 0, 5.9, 0.0, 2.3), boxG(7.1, -0.14, 0, 7.2, 0.0, 2.3), boxG(5.8, -0.14, 2.2, 7.2, 0.0, 2.32)], {lit: P.door, shade: '#162133'});
  add(W, [boxG(6.0, -0.125, 0.3, 7.0, -0.1, 0.38), boxG(6.0, -0.125, 1.7, 7.0, -0.1, 1.78)], {lit: '#2A3648'}, 'occlude');
  add(W, [boxG(6.85, -0.15, 0.95, 6.95, -0.1, 1.05)], {lit: P.slate}, 'none');
  add(W, [boxG(5.75, -0.55, 0, 7.25, 0.0, 0.16)], {lit: P.slate, shade: P.wallShade});
  // west gable: barn doors; east gable: the attic vent
  add(W, [boxG(-16.1, 2.5, 0, -16.0, 5.5, 3.6)], {lit: P.door, shade: '#162133', melt: [0]});
  add(W, [beam(-16.12, 4, 1.8, 0.05, 3.3, 0.14, 0, 0, Math.atan2(3.4, 2.8)), boxG(-16.13, 3.97, 0, -16.1, 4.03, 3.6)], {lit: '#2A3648', melt: [0]}, 'occlude');
  add(W, [boxG(16.0, 3.5, 7.0, 16.1, 4.5, 7.7)], {lit: P.ink, shade: P.ink});
  add(W, [boxG(16.08, 3.5, 7.16, 16.14, 4.5, 7.22), boxG(16.08, 3.5, 7.34, 16.14, 4.5, 7.4), boxG(16.08, 3.5, 7.52, 16.14, 4.5, 7.58)], {lit: P.door}, 'occlude');
  // woodpile against the east gable, under a lean-to
  const R = rng(3), logs: THREE.BufferGeometry[] = [], ends: THREE.BufferGeometry[] = [];
  logs.push(boxG(16.12, 0.9, 0, 17.1, 6.3, 1.62));
  for (let row = 0; row < 6; row++) for (let k = 0; k < 20; k++) {
    const y = 1.05 + k * 0.27 + (row % 2) * 0.135, z = 0.14 + row * 0.25; if (y > 6.2) continue;
    const e = new THREE.CircleGeometry(0.115 + R() * 0.02, 6, R()); e.rotateY(Math.PI / 2); e.translate(17.115, y, z); ends.push(e.toNonIndexed());
  }
  add(W, logs, WOOD);
  add(W, ends, {lit: '#9AA4B2', shade: '#7D8796'}, 'line');
  add(W, [slab([16.0, 0.6, 2.5], [16.0, 6.6, 2.5], [17.5, 6.6, 1.95], [17.5, 0.6, 1.95], [0, 0, 0.12]), boxG(17.3, 0.75, 0, 17.42, 0.87, 1.98), boxG(17.3, 6.33, 0, 17.42, 6.45, 1.98)],
    {lit: P.roof, shade: P.roofShade});
  // fence on the east side of the yard
  const fence: THREE.BufferGeometry[] = [];
  for (let y = -6; y <= 30; y += 2.4) fence.push(boxG(26.94, y - 0.06, 0, 27.06, y + 0.06, 1.25));
  fence.push(boxG(26.96, -6, 0.5, 27.04, 30, 0.6), boxG(26.96, -6, 0.95, 27.04, 30, 1.05));
  for (let x = 18; x <= 27; x += 2.25) fence.push(boxG(x - 0.06, -6.06, 0, x + 0.06, -5.94, 1.25));
  fence.push(boxG(18, -6.04, 0.5, 27, -5.96, 0.6), boxG(18, -6.04, 0.95, 27, -5.96, 1.05));
  add(W, fence, WOOD);
  // the well at (22, 14)
  add(W, [cyl(21.5, 23.5, 0, 0.78, 0.85, 8, 0.2)], {lit: '#8592A3', shade: '#64707F'});
  add(W, [cyl(21.5, 23.5, 0.78, 0.8, 0.62, 8, 0.2)], {lit: P.ink, shade: P.ink}, 'occlude');
  add(W, [boxG(20.62, 23.44, 0, 20.74, 23.56, 2.15), boxG(22.26, 23.44, 0, 22.38, 23.56, 2.15), boxG(20.5, 23.45, 1.98, 22.5, 23.55, 2.08)], WOOD);
  add(W, [slab([20.3, 22.8, 2.15], [22.7, 22.8, 2.15], [22.7, 23.5, 2.6], [20.3, 23.5, 2.6], [0, 0, 0.08]), slab([22.7, 24.2, 2.15], [20.3, 24.2, 2.15], [20.3, 23.5, 2.6], [22.7, 23.5, 2.6], [0, 0, 0.08])],
    {lit: P.roof, shade: P.roofShade});
  add(W, [cyl(21.5, 23.5, 1.25, 1.55, 0.14, 7)], WOOD);

  // ================================================================= barn (x -16..0): dark, the camera only flies through it
  const barnO: ToonOpts = {lit: '#5A6474', shade: '#465060', zone: Z.barn, interior: true, melt: [0, 1]};
  add(W, [gridFace([-15.8, -0.12], [0.2, 7.8], (u, v) => [u, v, 0.02], [0, 0, 1], [], 3),
    gridFace([-15.8, -0.12], [0, 4.88], (u, v) => [u, 7.8, v], [0, -1, 0], [], 3), gridFace([-15.8, -0.12], [0, 4.88], (u, v) => [u, 0.2, v], [0, 1, 0], [], 3),
    gridFace([0.2, 7.8], [0, 4.88], (u, v) => [-15.8, u, v], [1, 0, 0], [], 3), gridFace([0.2, 7.8], [0, 4.88], (u, v) => [-0.12, u, v], [-1, 0, 0], [], 3),
    gridFace([-15.8, -0.12], [0.2, 7.8], (u, v) => [u, v, 4.88], [0, 0, -1], [], 3)], barnO);
  const barnP: THREE.BufferGeometry[] = [];
  for (const x of [-12.5, -8.5, -4.5]) barnP.push(boxG(x - 0.13, 3.87, 0, x + 0.13, 4.13, 4.88));
  barnP.push(boxG(-15.8, 3.9, 4.5, -0.12, 4.1, 4.88));
  for (const x of [-14, -10.5, -7]) barnP.push(boxG(x, 5.6, 0, x + 0.08, 7.8, 1.3));
  add(W, barnP, {...WOOD_IN, zone: Z.barn, interior: true});
  add(W, [slab([-15.7, 6.0, 0], [-11.5, 6.0, 0], [-12.2, 7.7, 1.6], [-15.5, 7.7, 1.9], [0, 0.1, 0])], {...HAY, zone: Z.barn, interior: true});
  // cold moonlight through the gaps in the boards: pale diagonal stripes across the barn floor
  for (const x0 of [-14.8, -11.6, -8.4, -5.2, -2.6]) {
    const st = flatShape([[x0, 0.25], [x0 + 0.42, 0.25], [x0 + 2.87, 7.75], [x0 + 2.45, 7.75]], '#C6D2E2', 0.5, 0.03);
    W.add(st.obj);
  }
  // the door through to the kitchen (barn side), lamplight leaking round it
  add(W, [boxG(-0.22, 1.75, 0.02, -0.12, 2.65, 2.0)], {...WOOD_IN, zone: Z.barn, interior: true, melt: [1]});
  add(W, [boxG(-0.125, 1.75, 0.02, -0.115, 2.65, 0.06), boxG(-0.125, 2.65, 0.02, -0.115, 2.7, 2.0)], {lit: P.amber, emissive: true, zone: Z.barn, interior: true, melt: [1]}, 'none');
  { const leak = flatShape([[-0.13, 1.7], [-0.13, 2.7], [-1.6, 3.1], [-1.6, 1.3]], P.amber, 0.14, 0.03); W.add(leak.obj); }
  // board-and-batten on the barn's east wall: the camera pushes through this wall into the kitchen (at y 3.85, z 2), so the
  // battens give the push something to rush past, and lamplight from the kitchen leaks through the gaps between the boards
  {
    const bat: THREE.BufferGeometry[] = [], gap: THREE.BufferGeometry[] = [];
    for (let y = 0.45; y < 7.7; y += 0.45) if (y < 1.6 || y > 2.85) bat.push(boxG(-0.165, y - 0.035, 0.02, -0.12, y + 0.035, 4.86));
    bat.push(boxG(-0.17, 0.2, 2.95, -0.12, 7.8, 3.07));   // tie rail above the door
    add(W, bat, {lit: '#535D6D', shade: '#414B5A', zone: Z.barn, interior: true, melt: [1]});
    for (const [y, z0, z1] of [[2.925, 0.5, 2.4], [3.375, 0.3, 2.85], [3.825, 0.2, 2.9], [4.275, 0.6, 2.6], [4.725, 1.0, 2.2]])
      gap.push(boxG(-0.125, y - 0.011, z0, -0.115, y + 0.011, z1));
    add(W, gap, {lit: P.amber, emissive: true, zone: Z.barn, interior: true, melt: [1]}, 'none');
  }

  // ================================================================= kitchen (x 0..10)
  const kz: ToonOpts = {...PLASTER, zone: Z.kitchen, interior: true, melt: [1]};
  const kWin: [number, number, number, number] = [5 - WIN.w / 2, 5 + WIN.w / 2, WIN.z0, WIN.z1];
  const hatch: [number, number, number, number] = [3.55, 4.45, 2.6, 3.4];
  add(W, [
    gridFace([0.12, 9.88], [0, 4.88], (u, v) => [u, 7.8, v], [0, -1, 0], [kWin], 1.5),          // north wall, window opening
    gridFace([0.12, 9.88], [0, 4.88], (u, v) => [u, 0.2, v], [0, 1, 0], [], 1.5),                // south wall
    gridFace([0.2, 7.8], [0, 4.88], (u, v) => [0.12, u, v], [1, 0, 0], [], 1.5),                 // west wall (key hook)
    gridFace([0.2, 7.8], [0, 4.88], (u, v) => [9.88, u, v], [-1, 0, 0], [], 1.5),                // east wall
  ], kz);
  add(W, [gridFace([0.12, 9.88], [0.2, 7.8], (u, v) => [u, v, 0.02], [0, 0, 1], [], 1.2)], {...WOOD_IN, zone: Z.kitchen, interior: true});
  add(W, [boxG(0.12, 1.75, 0.02, 0.2, 2.65, 2.0)], {...WOOD_IN, zone: Z.kitchen, interior: true, melt: [1]});
  for (const [x0, x1] of [[4.42, 4.93], [5.07, 5.58]] as [number, number][]) for (const [y0, y1] of [[6.05, 6.8], [6.92, 7.68]] as [number, number][]) {
    const pane = flatShape([[x0 - 0.08, y0], [x1 - 0.08, y0], [x1, y1], [x0, y1]], '#C6D2E2', 0.26, 0.035); W.add(pane.obj);
  }
  add(W, [gridFace([0.12, 9.88], [0.2, 7.8], (u, v) => [u, v, 4.88], [0, 0, -1], [hatch], 1.2)], {lit: '#56504A', shade: '#45403B', zone: Z.kitchen, interior: true, melt: [2, 3]});
  // exposed joists under the ceiling, east-west and clear of the hatch (y 2.6..3.4) and the stove pipe: the camera's rise
  // through the ceiling on "right above him" (y 3.6 between the 3.95 joist and the hatch) rushes past them
  add(W, [1.0, 2.05, 3.95, 4.95, 5.95, 7.4].map((y) => boxG(0.12, y - 0.09, 4.62, 9.88, y + 0.09, 4.88)), {...WOOD_IN, zone: Z.kitchen, interior: true, melt: [2, 3]});
  // window reveal, frame and cross seen from inside; the inner glass shows the night (tinted, see-through)
  add(W, [boxG(4.5, 7.8, 0.95, 5.5, 8.0, 0.97), boxG(4.5, 7.8, 2.23, 5.5, 8.0, 2.25), boxG(4.48, 7.8, 0.95, 4.5, 8.0, 2.25), boxG(5.5, 7.8, 0.95, 5.52, 8.0, 2.25),
    boxG(4.35, 7.5, 0.86, 5.65, 7.82, 0.95)], {...WOOD_IN, zone: Z.kitchen, interior: true});
  add(W, [boxG(4.5, 7.88, 0.95, 4.58, 7.98, 2.25), boxG(5.42, 7.88, 0.95, 5.5, 7.98, 2.25), boxG(4.5, 7.88, 0.95, 5.5, 7.98, 1.02), boxG(4.5, 7.88, 2.18, 5.5, 7.98, 2.25),
    boxG(4.97, 7.9, 0.95, 5.03, 7.97, 2.25), boxG(4.5, 7.9, 1.57, 5.5, 7.97, 1.63)], {lit: '#3E3A36', shade: '#2E2B28', zone: Z.kitchen, interior: true}, 'crease');
  const innerGlass = new THREE.Mesh(gridFace([4.5, 5.5], [0.95, 2.25], (u, v) => [u, 7.9, v], [0, -1, 0], [], 5),
    toon({lit: P.glassNight, emissive: true, opacity: 0.38, depthWrite: false, fog: false}));
  innerGlass.renderOrder = 5; innerGlass.userData.ink = 'none'; W.add(innerGlass);
  // table, bench, stool, stove, ladder, key hook board, dresser
  const tableT: THREE.BufferGeometry[] = [boxG(4.5, 2.5, 0.74, 6.3, 3.5, 0.8)];
  for (const [x, y] of [[4.62, 2.6], [6.12, 2.6], [4.62, 3.34], [6.12, 3.34]]) tableT.push(boxG(x, y, 0, x + 0.07, y + 0.07, 0.74));
  tableT.push(boxG(4.65, 1.88, 0.42, 6.15, 2.2, 0.47), boxG(4.75, 1.95, 0, 4.82, 2.13, 0.42), boxG(5.98, 1.95, 0, 6.05, 2.13, 0.42));
  tableT.push(boxG(2.2, 5.6, 0.42, 2.6, 6.0, 0.46), boxG(2.24, 5.64, 0, 2.29, 5.69, 0.42), boxG(2.51, 5.64, 0, 2.56, 5.69, 0.42), boxG(2.24, 5.91, 0, 2.29, 5.96, 0.42), boxG(2.51, 5.91, 0, 2.56, 5.96, 0.42));
  tableT.push(boxG(6.8, 0.2, 0, 8.8, 0.7, 1.9), boxG(6.75, 0.2, 1.9, 8.85, 0.75, 1.98));
  add(W, tableT, {...WOOD_IN, zone: Z.kitchen, interior: true});
  const KZ = {zone: Z.kitchen, interior: true};
  // the stove: a cast-iron range modelled in sculta (models/stove.sculta). Front faces -y; the firebox mouth is at y 6.15..6.20, x 0.745..1.305
  addBaked(W, STOVE_PARTS, [1.025, 6.95, 0], 1, {
    body: {lit: '#4C525C', shade: '#383D45', ...KZ},
    plate: {lit: '#34383F', shade: '#25282E', ...KZ},
    flue: {lit: '#3A3F48', shade: '#2A2E35', smooth: true, ...KZ},
    trim: {lit: '#7A6C4C', shade: '#52492F', smooth: true, ...KZ},
  });
  const fire = new THREE.Mesh(gridFace([0.75, 1.3], [0.22, 0.6], (u, v) => [u, 6.19, v], [0, -1, 0], [], 5), toon({lit: P.amber, emissive: true}));
  ink(fire, 'line'); W.add(fire);
  const lad: THREE.BufferGeometry[] = [];
  const LB: V = [4, 2.37, 0], LT: V = [4, 3.4, 5.0];
  for (const dx of [-0.24, 0.24]) { const a: V = [LB[0] + dx, LB[1], LB[2]], b: V = [LT[0] + dx, LT[1], LT[2]];
    const len = Math.hypot(b[1] - a[1], b[2] - a[2]); lad.push(beam(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.06, 0.08, len, 0, 0, -Math.atan2(b[1] - a[1], b[2] - a[2]))); }
  for (let k = 1; k < 16; k++) { const u = k / 16; lad.push(boxG(3.76, LB[1] + (LT[1] - LB[1]) * u - 0.025, LB[2] + (LT[2] - LB[2]) * u - 0.02, 4.24, LB[1] + (LT[1] - LB[1]) * u + 0.025, LB[2] + (LT[2] - LB[2]) * u + 0.02)); }
  add(W, lad, {...WOOD_IN, zone: Z.kitchen, interior: true});
  add(W, [boxG(0.12, 3.72, 1.53, 0.17, 4.28, 1.67)], {...WOOD_IN, zone: Z.kitchen, interior: true});
  add(W, [beam(0.2, 3.84, 1.6, 0.07, 0.02, 0.02), beam(0.2, 4.0, 1.6, 0.07, 0.02, 0.02), beam(0.2, 4.16, 1.6, 0.07, 0.02, 0.02)],
    {lit: '#2A2F3A', zone: Z.kitchen, interior: true}, 'occlude');
  // the table lamp and the newspaper nobody bought
  // the lamp body is modelled in sculta (models/kitchen_lamp.sculta, baked by scripts/glb2ts.mjs): turned iron foot and stem,
  // a round glass oil font and a brass collar and burner. The flame (lampFlame) sits on the burner.
  addBaked(W, KITCHEN_LAMP_PARTS, [6.0, 3.28, 0.8], 1.5, {   // 1.5x: a full-size table lamp, and big enough that the ink doesn't swallow it
    iron: {lit: '#3E3A36', shade: '#2C2926', ...KZ},
    font: {lit: '#6A7480', shade: '#454E59', smooth: true, t1: 0.1, ...KZ},
    brass: {lit: '#7A6C4C', shade: '#52492F', smooth: true, ...KZ},
  });
  const flame = new THREE.Mesh(cyl(6.0, 3.28, 1.025, 1.15, 0.04, 7), toon({lit: P.amber, emissive: true})); ink(flame, 'line'); W.add(flame);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.31), toon({lit: '#F1EEE6', emissive: false, zone: Z.kitchen, interior: true, map: paperTexture(), offset: 2}));
  paper.position.set(5.12, 2.98, 0.806); paper.rotation.z = 0.2; ink(paper, 'line'); W.add(paper);

  // ================================================================= attic (z 5..10, full length)
  const az: ToonOpts = {...WOOD_IN, zone: Z.attic, interior: true};
  add(W, [gridFace([-15.85, 15.85], [0.15, 7.85], (u, v) => [u, v, 5.0], [0, 0, 1], [hatch], 1.4)], {lit: '#5E5850', shade: '#4A453F', zone: Z.attic, interior: true, melt: [2, 3]});
  // roof underside and the two gable walls, inner faces
  const inN = (u: number, v: number): V => [u, 7.85 - v * 3.82, 5.0 + v * 4.78], inS = (u: number, v: number): V => [u, 0.15 + v * 3.82, 5.0 + v * 4.78];
  add(W, [gridFace([-15.85, 15.85], [0, 1], inN, [0, -0.78, -0.62], [], 1.6), gridFace([-15.85, 15.85], [0, 1], inS, [0, 0.78, -0.62], [], 1.6)],
    {lit: '#4E4A44', shade: '#3E3B36', zone: Z.attic, interior: true});
  add(W, [tris([[[-15.85, 0.15, 5.0], [-15.85, 7.85, 5.0], [-15.85, 4, 9.78]]], [1, 0, 0]), tris([[[15.85, 0.15, 5.0], [15.85, 7.85, 5.0], [15.85, 4, 9.78]]], [-1, 0, 0])],
    {lit: '#4E4A44', shade: '#3E3B36', zone: Z.attic, interior: true});
  // rafters, collar ties, purlins, ridge beam
  const raf: THREE.BufferGeometry[] = [];
  const slope = Math.atan2(4.78, 3.82), rl = Math.hypot(3.82, 4.78);
  for (let x = -15.2; x <= 15.3; x += 1.35) {
    raf.push(beam(x, 5.866, 7.331, 0.12, 0.17, rl, 0, 0, Math.PI / 2 - slope));
    raf.push(beam(x, 2.134, 7.331, 0.12, 0.17, rl, 0, 0, -(Math.PI / 2 - slope)));
    raf.push(boxG(x - 0.05, 2.7, 8.04, x + 0.05, 5.3, 8.16));
  }
  raf.push(boxG(-15.85, 3.9, 9.45, 15.85, 4.1, 9.62));
  for (const [y, z] of [[6.4, 6.55], [1.6, 6.55]]) raf.push(boxG(-15.85, y - 0.08, z - 0.08, 15.85, y + 0.08, z + 0.08));
  add(W, raf, az);
  // hatch frame and the open lid, hay bales (lantern-lit near the hatch, lost in the dark further west)
  add(W, [boxG(3.45, 2.5, 5.0, 4.55, 2.6, 5.08), boxG(3.45, 3.4, 5.0, 4.55, 3.5, 5.08), boxG(3.45, 2.6, 5.0, 3.55, 3.4, 5.08), boxG(4.45, 2.6, 5.0, 4.55, 3.4, 5.08),
    boxG(3.55, 1.6, 5.0, 4.45, 2.42, 5.06), boxG(3.45, 2.5, 4.88, 4.55, 2.6, 5.0), boxG(3.45, 3.4, 4.88, 4.55, 3.5, 5.0),
    boxG(3.45, 2.6, 4.88, 3.55, 3.4, 5.0), boxG(4.45, 2.6, 4.88, 4.55, 3.4, 5.0)], az);
  const bales: THREE.BufferGeometry[] = [];
  const bale = (x: number, y: number, z: number, rot = 0) => bales.push(beam(x, y, z + 0.21, 1.0, 0.5, 0.42, rot));
  bale(-1.2, 0.9, 5.0); bale(-0.1, 0.9, 5.0, 0.05); bale(-0.7, 0.92, 5.42, -0.04); bale(-2.3, 1.0, 5.0, 0.1);
  bale(7.2, 7.0, 5.0); bale(8.3, 7.0, 5.0, -0.06); bale(7.7, 7.0, 5.42, 0.03);
  bale(-5.2, 6.9, 5.0); bale(-6.3, 6.95, 5.0, 0.08); bale(-5.8, 6.9, 5.42, -0.05);
  bale(-10.5, 1.0, 5.0); bale(-11.6, 1.0, 5.0); bale(-11.0, 1.05, 5.42);
  add(W, bales, {...HAY, zone: Z.attic, interior: true});

  // ================================================================= neighbours' house (x -40..-32), door on the east gable at (-32, 4)
  const nx0 = -40, nx1 = -32, nh = 3.6, nr = 7.0;
  add(W, [gridFace([nx0, nx1], [0, nh], (u, v) => [u, 8, v], [0, 1, 0], [], 2), gridFace([nx0, nx1], [0, nh], (u, v) => [u, 0, v], [0, -1, 0], [], 2),
    gridFace([0, 8], [0, nh], (u, v) => [nx1, u, v], [1, 0, 0], [[3.45, 4.55, -1, 2.1]], 1.2), tris([[[nx1, 0, nh], [nx1, 8, nh], [nx1, 4, nr]]], [1, 0, 0]),
    gridFace([0, 8], [0, nh], (u, v) => [nx0, u, v], [-1, 0, 0], [], 2), tris([[[nx0, 0, nh], [nx0, 8, nh], [nx0, 4, nr]]], [-1, 0, 0])], wallO);
  const ne = 0.45, nEz = nh - ne * (nr - nh) / 4;
  add(W, [slab([nx0 - 0.4, 8 + ne, nEz], [nx1 + 0.4, 8 + ne, nEz], [nx1 + 0.4, 4, nr], [nx0 - 0.4, 4, nr], [0, -0.6 * 0.22, -0.8 * 0.22].map((v) => -v) as V),
    slab([nx1 + 0.4, -ne, nEz], [nx0 - 0.4, -ne, nEz], [nx0 - 0.4, 4, nr], [nx1 + 0.4, 4, nr], [0, -0.6 * 0.22, 0.8 * 0.22]),
    boxG(-35.5, 2.6, 5.4, -34.8, 3.3, 7.6)], {lit: P.roof, shade: P.roofShade});
  // door frame, bench, a shuttered window
  add(W, [boxG(nx1, 3.35, 0, nx1 + 0.1, 3.45, 2.2), boxG(nx1, 4.55, 0, nx1 + 0.1, 4.65, 2.2), boxG(nx1, 3.35, 2.1, nx1 + 0.1, 4.65, 2.22),
    boxG(nx1 - 0.02, 6.0, 1.0, nx1 + 0.08, 7.0, 2.0), boxG(nx1 - 0.02, 1.0, 1.0, nx1 + 0.08, 2.0, 2.0)], {lit: P.door, shade: '#162133'});
  add(W, [boxG(nx1 + 0.05, 5.1, 0.42, nx1 + 0.45, 6.8, 0.48), boxG(nx1 + 0.1, 5.2, 0, nx1 + 0.4, 5.28, 0.42), boxG(nx1 + 0.1, 6.62, 0, nx1 + 0.4, 6.7, 0.42)], WOOD);
  // the warm vestibule behind the door: lit by the hanging lamp, the one amber room of the film
  const vest = new THREE.Group(); W.add(vest);
  const nIn = (c: string) => toon({lit: c, emissive: true, zone: Z.neigh});
  const vMats = [nIn('#D9973E'), nIn('#C4863A'), nIn('#A86E2E'), nIn('#8E5C28')];
  const vm = (g: THREE.BufferGeometry, i: number) => { const m = new THREE.Mesh(g, vMats[i]); ink(m, 'crease'); vest.add(m); };
  vm(gridFace([3.0, 5.0], [0, 2.6], (u, v) => [-35, u, v], [1, 0, 0], [], 1), 0);
  vm(merge([gridFace([-35, -32.02], [0, 2.6], (u, v) => [u, 3.0, v], [0, 1, 0], [], 1), gridFace([-35, -32.02], [0, 2.6], (u, v) => [u, 5.0, v], [0, -1, 0], [], 1)]), 1);
  vm(gridFace([-35, -32.02], [3.0, 5.0], (u, v) => [u, v, 0.02], [0, 0, 1], [], 1), 2);
  vm(gridFace([-35, -32.02], [3.0, 5.0], (u, v) => [u, v, 2.6], [0, 0, -1], [], 1), 3);
  const vLit = ['#D9973E', '#C4863A', '#A86E2E', '#8E5C28'], vDark = ['#2C3848', '#263241', '#222C3A', '#1E2836'];
  add(W, [cyl(-32.75, 4, 2.0, 2.6, 0.012, 4)], {lit: P.ink}, 'none');
  add(W, [cyl(-32.75, 4, 1.98, 2.04, 0.09, 6), cyl(-32.75, 4, 1.78, 1.8, 0.1, 6)], {lit: P.hat}, 'crease');
  const nLampGlass = new THREE.Mesh(cyl(-32.75, 4, 1.8, 1.98, 0.075, 6), toon({lit: P.amber, emissive: true})); ink(nLampGlass, 'line'); W.add(nLampGlass);
  // the door: hinged on the north jamb, opens outward
  const doorPivot = new THREE.Group(); doorPivot.position.set(nx1 + 0.05, 3.45, 0); W.add(doorPivot);   // hinged on the south jamb
  const dPanel = mesh(merge([boxG(0, 0, 0, 0.07, 1.1, 2.08)]), {lit: P.door, shade: '#162133'}, 'crease'); doorPivot.add(dPanel);
  const dPlank = mesh(merge([boxG(0.07, 0.69, 0.4, 0.09, 0.75, 1.7), boxG(0.07, 0.35, 0.4, 0.09, 0.41, 1.7)]), {lit: '#2A3648'}, 'occlude'); doorPivot.add(dPlank);
  const pool1 = flatShape([[nx1 + 0.1, 3.4], [nx1 + 0.1, 4.6], [nx1 + 2.6, 5.15], [nx1 + 2.6, 2.85]], P.amber, 0.24);
  const pool2 = flatShape([[nx1 + 2.6, 2.85], [nx1 + 2.6, 5.15], [nx1 + 4.9, 5.7], [nx1 + 4.9, 2.3]], P.amber, 0.12);
  W.add(pool1.obj, pool2.obj);

  const toT = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
  return {
    setWindow(i, lit) {
      const u = Math.min(1, Math.max(0, lit));
      const mix = '#' + [1, 3, 5].map((j) => Math.round(parseInt(P.glassDark.slice(j, j + 2), 16) * (1 - u) + parseInt(P.amber.slice(j, j + 2), 16) * u).toString(16).padStart(2, '0')).join('');
      setToon(glassMats[i], mix);
      pools[i].inner.setA(0.2 * lit); pools[i].outer.setA(0.1 * lit);
    },
    kitchenLamp: toT(6.0, 3.28, 1.08), stove: toT(1.0, 6.0, 0.45), hatchSpill: toT(4, 3, 5.05),
    hook: [0.2, 4.0, 1.6], table: [5.4, 3, 0.8], paper: [5.12, 2.98, 0.806],
    setNeighDoor(open) { doorPivot.rotation.z = -open * 2.5; },
    setBackDoor(open) { backPivot.rotation.z = open * 1.25; },
    neighLamp: toT(-32.75, 4, 1.9),
    setNeighLit(k) {
      vMats.forEach((m, i) => setToon(m, k > 0.5 ? vLit[i] : vDark[i]));
      setToon(nLampGlass.material as THREE.ShaderMaterial, k > 0.5 ? P.amber : P.glassDark);
      pool1.setA(0.24 * k); pool2.setA(0.12 * k);
    },
    lampFlame: flame,
  };
}
