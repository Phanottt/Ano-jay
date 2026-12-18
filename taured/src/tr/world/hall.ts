// The customs hall at Haneda, 1954 (night): tiled floor, coffered ceiling, tall north windows onto the apron, three customs
// booths, benches, luggage, plants, posters, a departures board, ceiling fans, pendant lamps; outside: the apron, a parked
// four-engine propeller airliner, a second one for the take-off, the runway lights, hangars and the control tower.
// Blender coordinates. Hall interior x -14..14, y -8..10, z 0..7.5. The main booth's desk top is at (0, 0, DESK_Z).
import * as THREE from 'three';
import {P} from '../palette';
import {Z, ink, newId, toon} from '../materials';
import {Batch, bench, box, canvasTex, chair, clockTex, cylAx, cylZ, doorPanel, panel, pendant, plant, rbox, shadeHex, slabZ, sphere, suitcase, wall, type V} from './kit';
import {rng} from '../math';

export const HALL = {x0: -14, x1: 14, y0: -8, y1: 10, h: 7.5};
export const DESK_Z = 1.06;
export const WIN_XS = [-10.5, -5.25, 0, 5.25, 10.5];
const WIN_W = 3.2, WIN_Z0 = 1.0, WIN_Z1 = 6.4;
export const NDOOR = {x: 2.62, w: 1.5, h: 2.8};

export type Plane = {g: THREE.Group; props: THREE.Group[]; set(x: number, y: number, z: number, yaw: number, pitch: number, spin: number): void};

/** a four-engine propeller airliner (generic, 1950s), built along +x (nose at +x), in its own group (Blender coords) */
export function buildPlane(parent: THREE.Object3D, lit = true): Plane {
  const g = new THREE.Group(); parent.add(g);
  const b = new Batch();
  const body = {lit: P.plane, shade: P.planeShade, zone: Z.out, side: THREE.DoubleSide};
  // fuselage: a lathe along x (profile radius over x)
  const prof: [number, number][] = [[0, 15.6], [0.55, 15.3], [1.15, 14.4], [1.55, 12.6], [1.7, 10], [1.7, -6], [1.5, -9.5], [1.0, -12.5], [0.45, -14.6], [0.15, -15.4]];
  const lat = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), 24); lat.rotateZ(-Math.PI / 2); lat.translate(0, 0, 3.2);
  b.add(body, lat);
  // stripe band along the windows + cheat line
  const stripe = new THREE.CylinderGeometry(1.715, 1.715, 22, 24, 1, true, Math.PI * 0.18, Math.PI * 0.64); stripe.rotateZ(-Math.PI / 2); stripe.translate(1.5, 0, 3.2);
  const stripe2 = stripe.clone(); stripe2.rotateZ(0); // mirrored side
  const s2 = new THREE.CylinderGeometry(1.715, 1.715, 22, 24, 1, true, Math.PI * 1.18, Math.PI * 0.64); s2.rotateZ(-Math.PI / 2); s2.translate(1.5, 0, 3.2);
  b.add({lit: P.planeStripe, shade: shadeHex(P.planeStripe), zone: Z.out, side: THREE.DoubleSide}, [stripe, s2], 'line');
  // wings (swept slabs) + engines + nacelles
  for (const s of [-1, 1]) {
    const wing = new THREE.BufferGeometry();
    const root = 1.2, tip = 18.5;
    const pts: V[] = [[2.6, s * root, 2.35], [-2.6, s * root, 2.35], [-1.4, s * tip, 2.95], [0.6, s * tip, 2.95]];
    const thick = 0.22;
    const v: number[] = [];
    const q = (a: V, bq: V, c: V, d: V) => v.push(...a, ...bq, ...c, ...a, ...c, ...d);
    const up = pts.map((p) => [p[0], p[1], p[2] + thick] as V);
    if (s > 0) { q(up[0], up[1], up[2], up[3]); q(pts[3], pts[2], pts[1], pts[0]); q(pts[0], pts[3], up[3], up[0]); q(pts[2], pts[1], up[1], up[2]); q(pts[3], pts[2], up[2], up[3]); }
    else { q(up[3], up[2], up[1], up[0]); q(pts[0], pts[1], pts[2], pts[3]); q(up[0], up[3], pts[3], pts[0]); q(up[2], up[1], pts[1], pts[2]); q(up[3], up[2], pts[2], pts[3]); }
    wing.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    b.add(body, wing);
    for (const yy of [5.2, 10.2]) {
      const nac = new THREE.CylinderGeometry(0.55, 0.42, 4.2, 14); nac.rotateZ(-Math.PI / 2); nac.translate(1.4, s * yy, 2.45);
      b.add(body, nac);
      b.add({lit: '#3A4458', shade: '#2A3244', zone: Z.out}, sphere(3.55, s * yy, 2.45, 0.32, 0.8, 1, 1, 10), 'line');
    }
    // stabiliser
    const st = rbox(-13.2, s * 3.0, 3.9, 2.4, 6.0, 0.14, 0, 0, 0); b.add(body, st);
    // landing gear
    b.add({lit: '#2A2F3A', shade: '#1B1F28', zone: Z.out}, [cylZ(1.2, s * 5.2, 0.6, 2.2, 0.1, 0.1, 8), cylAx('y', 1.2, s * 5.2, 0.55, 0.7, 0.55, 14)]);
  }
  // tail fin
  const fin = new THREE.BufferGeometry(); const fv: V[] = [[-10.5, 0, 4.4], [-15.2, 0, 4.4], [-16.0, 0, 9.0], [-14.2, 0, 9.0]];
  const fz = 0.12; const v: number[] = [];
  const fq = (a: V, bq: V, c: V, d: V) => v.push(...a, ...bq, ...c, ...a, ...c, ...d);
  const L = fv.map((p) => [p[0], p[1] - fz, p[2]] as V), R = fv.map((p) => [p[0], p[1] + fz, p[2]] as V);
  fq(L[3], L[2], L[1], L[0]); fq(R[0], R[1], R[2], R[3]); fq(L[2], L[3], R[3], R[2]); fq(L[0], L[1], R[1], R[0]); fq(L[3], L[0], R[0], R[3]); fq(L[1], L[2], R[2], R[1]);
  fin.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.add(body, fin);
  b.add({lit: P.planeStripe, shade: shadeHex(P.planeStripe), zone: Z.out}, rbox(-14.6, 0, 7.6, 2.4, 0.27, 0.6, 0, 0.35), 'line');
  // nose gear
  b.add({lit: '#2A2F3A', shade: '#1B1F28', zone: Z.out}, [cylZ(12.2, 0, 0.5, 1.8, 0.08, 0.08, 8), cylAx('y', 12.2, 0, 0.45, 0.4, 0.45, 12)]);
  // cockpit glass and the row of cabin windows (lit warm: lamplight from inside)
  b.add({lit: '#1A2538', shade: '#121A28', zone: Z.out}, [rbox(13.6, 0.75, 4.1, 1.3, 0.3, 0.42, 0.5), rbox(13.6, -0.75, 4.1, 1.3, 0.3, 0.42, -0.5)], 'line');
  const wins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) { const x = -8.5 + i * 1.25; for (const s of [-1, 1]) wins.push(rbox(x, s * 1.69, 3.5, 0.42, 0.06, 0.48)); }
  b.add(lit ? {lit: P.amber, emissive: true, zone: Z.out} : {lit: '#1A2538', shade: '#121A28', zone: Z.out}, wins, 'line');
  b.build(g);
  // propellers: one group per engine, spun by set()
  const props: THREE.Group[] = [];
  for (const s of [-1, 1]) for (const yy of [5.2, 10.2]) {
    const pg = new THREE.Group(); pg.position.set(3.75, s * yy, 2.45); g.add(pg);
    const pb = new Batch();
    for (let k = 0; k < 3; k++) { const bl = rbox(0, 0, 1.1, 0.06, 0.22, 2.2, 0, 0, 0); bl.rotateX((k * Math.PI * 2) / 3); pb.add({lit: '#1E2430', shade: '#141820', zone: Z.out}, bl, 'line'); }
    pb.build(pg); props.push(pg);
  }
  return {g, props, set(x, y, z, yaw, pitch, spin) {
    g.position.set(x, y, z); g.rotation.set(0, -pitch, yaw, 'ZYX');
    for (const p of props) p.rotation.set(spin, 0, 0);
  }};
}

export type HallHandles = {
  lamps: {p: THREE.Vector3; r: number}[]; deskLamp: THREE.Vector3; fans: THREE.Group[]; takeoff: Plane; parked: Plane;
  apronLamps: {p: THREE.Vector3; r: number}[];
};

const T = (v: V) => new THREE.Vector3(v[0], v[2], -v[1]);

export function buildHall(W: THREE.Group): HallHandles {
  const b = new Batch(), zh = Z.hall;
  const R = rng(54);
  const IN = (lit: string, shade?: string) => ({lit, shade: shade ?? shadeHex(lit), zone: zh, interior: true});
  const {x0, x1, y0, y1, h} = HALL;
  // ---------------- floor, ceiling, walls (inward-facing)
  b.add({...IN(P.tileA, P.tileB), pattern: {kind: 1, s: 0.6, c2: P.tileB, c3: P.grout}}, slabZ(x0, x1, y0, y1, 0, true, [], 2));
  b.add(IN(P.hallWallShade, P.hallTrim), slabZ(x0, x1, y0, y1, h, false, [], 4));
  const holesN = [...WIN_XS.map((x) => [x - WIN_W / 2, x + WIN_W / 2, WIN_Z0, WIN_Z1] as [number, number, number, number]), [NDOOR.x - NDOOR.w / 2, NDOOR.x + NDOOR.w / 2, 0, NDOOR.h] as [number, number, number, number]];
  b.add(IN(P.hallWall, P.hallWallShade), [wall('s', y1, x0, x1, 0, h, holesN), wall('n', y0, x0, x1, 0, h, [[-1.6, 1.6, 0, 3.6]]),
    wall('w', x1, y0, y1, 0, h, [[-1, 1, 0, 2.6]]), wall('e', x0, y0, y1, 0, h, [[3.2, 5.2, 0, 2.6]])]);
  // doorway voids (dark behind the openings)
  b.add(IN('#151D2E', '#101726'), [box(-1.6, y0 - 1.0, 0, 1.6, y0 - 0.99, 3.6), box(x1 + 0.99, -1, 0, x1 + 1, 1, 2.6), box(x0 - 1, 3.2, 0, x0 - 0.99, 5.2, 2.6)]);
  // wainscot panels (proud of the walls) + dado rail + cornice
  const wain = {...IN(P.counter, P.counterShade), pattern: {kind: 8 as const, axis: 1 as const, s: 1.0, c2: P.counterShade, c3: '#3A3029'}};
  const wainY = {...wain, pattern: {...wain.pattern, axis: 2 as const}};
  const ws: THREE.BufferGeometry[] = [], wsY: THREE.BufferGeometry[] = [];
  // north (between windows, below sills)
  ws.push(box(x0, y1 - 0.05, 0, NDOOR.x - NDOOR.w / 2, y1, WIN_Z0 - 0.05), box(NDOOR.x + NDOOR.w / 2, y1 - 0.05, 0, x1, y1, WIN_Z0 - 0.05));
  ws.push(box(x0, y0, 0, -1.6, y0 + 0.05, 1.2), box(1.6, y0, 0, x1, y0 + 0.05, 1.2));
  wsY.push(box(x1 - 0.05, y0, 0, x1, -1, 1.2), box(x1 - 0.05, 1, 0, x1, y1, 1.2), box(x0, y0, 0, x0 + 0.05, 3.2, 1.2), box(x0, 5.2, 0, x0 + 0.05, y1, 1.2));
  b.add(wain, ws); b.add(wainY, wsY);
  const trim = IN(P.hallTrim, '#1E2740');
  b.add(trim, [box(x0, y0, 1.2, -1.6, y0 + 0.08, 1.28), box(1.6, y0, 1.2, x1, y0 + 0.08, 1.28),
    box(x1 - 0.08, y0, 1.2, x1, -1, 1.28), box(x1 - 0.08, 1, 1.2, x1, y1, 1.28), box(x0, y0, 1.2, x0 + 0.08, 3.2, 1.28), box(x0, 5.2, 1.2, x0 + 0.08, y1, 1.28),
    // cornice
    box(x0, y1 - 0.18, h - 0.45, x1, y1, h - 0.3), box(x0, y0, h - 0.45, x1, y0 + 0.18, h - 0.3), box(x0, y0, h - 0.45, x0 + 0.18, y1, h - 0.3), box(x1 - 0.18, y0, h - 0.45, x1, y1, h - 0.3),
    // skirting
    box(x0, y0, 0, x1, y0 + 0.07, 0.14)]);
  // coffered ceiling beams
  const beams: THREE.BufferGeometry[] = [];
  for (let x = -10.5; x <= 10.6; x += 3.5) beams.push(box(x - 0.16, y0, h - 0.55, x + 0.16, y1, h));
  for (let y = -5; y <= 8; y += 3.25) beams.push(box(x0, y - 0.16, h - 0.55, x1, y + 0.16, h));
  b.add(IN(P.hallWall, P.hallTrim), beams);
  // windows: deep reveals, mullions, transoms, sills; glass (faint) is a separate transparent mesh
  const fr: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];
  for (const x of WIN_XS) {
    const a = x - WIN_W / 2, c = x + WIN_W / 2;
    fr.push(box(a - 0.12, y1 - 0.05, WIN_Z0 - 0.16, c + 0.12, y1 + 0.28, WIN_Z0));           // sill
    fr.push(box(a, y1, WIN_Z0, a + 0.1, y1 + 0.3, WIN_Z1), box(c - 0.1, y1, WIN_Z0, c, y1 + 0.3, WIN_Z1), box(a, y1, WIN_Z1 - 0.1, c, y1 + 0.3, WIN_Z1));
    for (const k of [1, 2]) { const mx = a + (WIN_W * k) / 3; fr.push(box(mx - 0.045, y1 + 0.16, WIN_Z0, mx + 0.045, y1 + 0.22, WIN_Z1)); }
    for (const z of [2.6, 4.8]) fr.push(box(a, y1 + 0.16, z - 0.045, c, y1 + 0.22, z + 0.045));
    glass.push(box(a, y1 + 0.19, WIN_Z0, c, y1 + 0.2, WIN_Z1));
  }
  fr.push(box(NDOOR.x - NDOOR.w / 2 - 0.12, y1 - 0.06, 0, NDOOR.x - NDOOR.w / 2, y1 + 0.3, NDOOR.h + 0.12), box(NDOOR.x + NDOOR.w / 2, y1 - 0.06, 0, NDOOR.x + NDOOR.w / 2 + 0.12, y1 + 0.3, NDOOR.h + 0.12),
    box(NDOOR.x - NDOOR.w / 2 - 0.12, y1 - 0.06, NDOOR.h, NDOOR.x + NDOOR.w / 2 + 0.12, y1 + 0.3, NDOOR.h + 0.12));
  b.add(IN(P.frameDark, '#121A28'), fr);
  const gm = new THREE.Mesh(mergeG(glass), toon({lit: P.glassHall, zone: Z.glass, opacity: 0.16, emissive: true, depthWrite: false}));
  gm.userData.ink = 'none'; gm.renderOrder = 4; W.add(gm);
  // columns (shaft, base, capital)
  const cols: THREE.BufferGeometry[] = [], colTrim: THREE.BufferGeometry[] = [];
  for (const cx of [-8.75, 8.75]) for (const cy of [-4.4, 5.6]) {
    cols.push(cylZ(cx, cy, 0.3, h - 0.6, 0.36, 0.33, 20));
    colTrim.push(box(cx - 0.5, cy - 0.5, 0, cx + 0.5, cy + 0.5, 0.3), box(cx - 0.48, cy - 0.48, h - 0.6, cx + 0.48, cy + 0.48, h - 0.45));
  }
  b.add(IN(P.column, P.columnShade), cols); b.add(IN(P.hallTrim, '#1E2740'), colTrim);
  // ---------------- the three customs booths
  const lamps: {p: THREE.Vector3; r: number}[] = [];
  let deskLamp = new THREE.Vector3();
  for (const bx of [-6, 0, 6]) {
    const main = bx === 0;
    b.add({...IN(P.counter, P.counterShade), pattern: {kind: 8, axis: 1, s: 0.8, c2: P.counterShade, c3: '#3A3029'}}, box(bx - 1.3, -0.45, 0, bx + 1.3, 0.42, 1.0));
    b.add({...IN(P.counterTop, P.counterShade), pattern: {kind: 2, s: 0.13, c2: '#6E5E50', c3: '#4E4238'}}, box(bx - 1.38, -0.55, 1.0, bx + 1.38, 0.52, DESK_Z));
    b.add(IN(P.hallTrim), [box(bx - 1.3, 0.42, 0, bx + 1.3, 0.47, 0.12), box(bx - 1.32, -0.47, 0, bx - 1.25, 0.44, 1.0), box(bx + 1.25, -0.47, 0, bx + 1.32, 0.44, 1.0)]);
    // side screens with a frosted top, and a header board on two posts
    for (const s of [-1, 1]) {
      b.add(IN(P.deskWood, P.deskWoodShade), [box(bx + s * 1.38 - 0.04, -0.55, DESK_Z, bx + s * 1.38 + 0.04, 0.52, 1.95), box(bx + s * 1.38 - 0.05, 0.4, DESK_Z, bx + s * 1.38 + 0.05, 0.5, 2.6)]);
    }
    b.add(IN(P.deskWood, P.deskWoodShade), box(bx - 1.45, 0.38, 2.6, bx + 1.45, 0.52, 3.05));
    // the officer's side: chair, a shelf of forms
    chair(b, bx + 0.9, -1.25, Math.PI / 2, zh);
    b.add(IN(P.deskWoodShade, '#2E2620'), [box(bx - 1.3, -0.55, 0.55, bx + 1.3, -0.25, 0.6)]);
    // desk lamp (amber bulb inside a dark green-grey shade), ink pad, papers, a stamp rack
    const lx = bx - 0.95, ly = -0.32;
    b.add(IN('#3A4458', '#262F44'), [cylZ(lx, ly, DESK_Z, DESK_Z + 0.03, 0.09, 0.09, 12), cylZ(lx, ly, DESK_Z, DESK_Z + 0.36, 0.012, 0.012, 6),
      rbox(lx + 0.08, ly + 0.05, DESK_Z + 0.4, 0.3, 0.14, 0.09, 0.5, 0, 0)]);
    b.add({lit: P.amber, emissive: true, zone: zh}, rbox(lx + 0.08, ly + 0.05, DESK_Z + 0.355, 0.24, 0.1, 0.012, 0.5), 'line');
    lamps.push({p: T([lx + 0.12, ly + 0.08, DESK_Z + 0.25]), r: main ? 1.9 : 1.5});
    if (main) deskLamp = T([lx + 0.12, ly + 0.08, DESK_Z + 0.3]);
    b.add(IN('#1E2430'), box(bx + 0.62, -0.38, DESK_Z, bx + 0.9, -0.22, DESK_Z + 0.025));
    b.add(IN(P.paper, P.paperShade), [rbox(bx - 0.62, -0.25, DESK_Z + 0.004, 0.32, 0.42, 0.008, 0.12), rbox(bx - 0.6, -0.27, DESK_Z + 0.012, 0.3, 0.4, 0.008, 0.2)]);
    b.add(IN(P.stampWood, '#4A443E'), [box(bx + 0.98, -0.48, DESK_Z, bx + 1.3, -0.36, DESK_Z + 0.05)]);
    for (let k = 0; k < 3; k++) b.add(IN(P.stampWood, '#4A443E'), [cylZ(bx + 1.03 + k * 0.1, -0.42, DESK_Z + 0.05, DESK_Z + 0.16, 0.018, 0.018, 8), sphere(bx + 1.03 + k * 0.1, -0.42, DESK_Z + 0.17, 0.028)], 'line');
    // queue posts and ropes in front of each booth
    for (const s of [-1, 1]) {
      const px = bx + s * 1.1, py = 2.2;
      b.add(IN('#8C96A4', '#646E7C'), [cylZ(px, py, 0, 0.95, 0.03, 0.03, 8), cylZ(px, py, 0, 0.04, 0.16, 0.16, 12), sphere(px, py, 0.98, 0.05)], 'line');
      const px2 = bx + s * 1.1, py2 = 4.2;
      b.add(IN('#8C96A4', '#646E7C'), [cylZ(px2, py2, 0, 0.95, 0.03, 0.03, 8), cylZ(px2, py2, 0, 0.04, 0.16, 0.16, 12), sphere(px2, py2, 0.98, 0.05)], 'line');
      const rope = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(px, py, 0.9), new THREE.Vector3(px, 3.2, 0.62), new THREE.Vector3(px2, py2, 0.9)), 12, 0.025, 6);
      b.add(IN(P.poster1), rope, 'line');
    }
  }
  // ---------------- benches, luggage, plants, trolley, a weighing scale
  for (const x of [-10.5, -5.5, 5.5, 10.5]) bench(b, x, y0 + 0.6, 3.2, true, 1, zh);
  for (const y of [-3, 2.5, 7]) { bench(b, x1 - 0.6, y, 2.6, false, -1, zh); bench(b, x0 + 0.6, y, 2.6, false, 1, zh); }
  const cases = ['#5A4232', '#3E4E6A', '#6E6A60', '#7A3B3B', '#4E5E54'];
  for (let i = 0; i < 14; i++) {
    const x = -12 + R() * 24, y = (R() < 0.5 ? y0 + 1.4 : 7.6) + R() * 1.2; if (Math.abs(x) < 3 && y > 6) continue;
    suitcase(b, x, y, 0, 0.62 + R() * 0.2, 0.22, 0.42 + R() * 0.1, R() * 0.6 - 0.3, cases[i % 5], zh);
    if (R() < 0.4) suitcase(b, x, y, 0.5, 0.5, 0.2, 0.34, R() * 0.6 - 0.3, cases[(i + 2) % 5], zh);
  }
  // trolley with bags near the east door
  b.add(IN('#5A6472', '#424A56'), [box(10.2, -1.2, 0.25, 11.8, -0.4, 0.3), box(10.2, -1.2, 0.25, 10.25, -0.4, 1.2), cylZ(10.3, -1.1, 0, 0.25, 0.02, 0.02, 6), cylZ(11.7, -1.1, 0, 0.25, 0.02, 0.02, 6),
    cylZ(10.3, -0.5, 0, 0.25, 0.02, 0.02, 6), cylZ(11.7, -0.5, 0, 0.25, 0.02, 0.02, 6)]);
  suitcase(b, 11.0, -0.8, 0.3, 0.8, 0.5, 0.35, 0, '#5A4232', zh); suitcase(b, 11.1, -0.8, 0.65, 0.6, 0.4, 0.3, 0.1, '#3E4E6A', zh);
  for (const [px, py, s] of [[-13.2, -7.2, 1], [13.2, -7.2, 2], [-13.2, 9.2, 3], [13.2, 9.2, 4], [-2.6, y0 + 0.6, 5], [2.6, y0 + 0.6, 6]] as const) plant(b, px, py, zh, 1.5, s);
  // scale (luggage weigher) beside booth -6
  b.add(IN('#6E7884', '#545D69'), [box(-8.4, 0.6, 0, -7.6, 1.4, 0.12), cylZ(-8.0, 1.3, 0.12, 1.25, 0.04, 0.04, 8)]);
  b.add(IN('#E3DCCB', '#BDB6A6'), cylAx('y', -8.0, 1.3, 1.35, 0.06, 0.18, 18), 'line');
  // standing ashtrays
  for (const [ax, ay] of [[-3.5, -6.6], [3.5, -6.6], [-12.6, 4.6], [12.6, 0.6]]) b.add(IN('#5A6472', '#424A56'), [cylZ(ax, ay, 0, 0.7, 0.04, 0.04, 8), cylZ(ax, ay, 0.68, 0.76, 0.16, 0.14, 14), cylZ(ax, ay, 0, 0.03, 0.18, 0.18, 14)]);
  // ---------------- pendant lamps (two rows), and the hanging booth signs
  for (const x of [-10.5, -3.5, 3.5, 10.5]) for (const y of [-4.6, 5.4]) {
    const bp = pendant(b, x, y, h - 0.55, 4.6, zh, 0.48);
    lamps.push({p: T(bp), r: 4.4});
  }
  for (const bx of [-6, 0, 6]) {
    b.add(IN('#8C96A4', '#646E7C'), [cylZ(bx - 0.7, 0.45, 3.9, h - 0.55, 0.008, 0.008, 4), cylZ(bx + 0.7, 0.45, 3.9, h - 0.55, 0.008, 0.008, 4)]);
  }
  b.build(W);
  // signs and posters (textured)
  const FONT = '"Space Grotesk", "DejaVu Sans", sans-serif';
  const sign = (txt: string, sub = '') => canvasTex(512, 160, (g, w, hh) => {
    g.fillStyle = '#1E2740'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#C3CCD8'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, hh - 20);
    g.fillStyle = '#E3DCCB'; g.textAlign = 'center'; g.font = `700 ${sub ? 58 : 74}px ${FONT}`; g.fillText(txt, w / 2, sub ? 78 : 104);
    if (sub) { g.font = '700 40px "Noto Sans CJK JP", "Noto Sans JP", sans-serif'; g.fillText(sub, w / 2, 130); }
  });
  [-6, 0, 6].forEach((bx, i) => panel(W, sign(`${i + 1}`, ''), [bx, 0.45, 3.65], 0.7, 0.5, 'n', {zone: zh, interior: true}));
  [-6, 0, 6].forEach((bx, i) => panel(W, sign(`${i + 1}`, ''), [bx, 0.45, 3.65], 0.7, 0.5, 's', {zone: zh, interior: true}));
  panel(W, sign('CUSTOMS', '税関'), [0, 0.53, 2.83], 2.4, 0.4, 'n', {zone: zh, interior: true});
  panel(W, sign('ARRIVALS', '到着'), [0, y0 + 0.02, 4.4], 3.6, 1.1, 'n', {zone: zh, interior: true});
  panel(W, clockTex(), [0, y0 + 0.03, 5.9], 1.0, 1.0, 'n', {zone: zh, interior: true});
  // the departures board (east wall)
  const board = canvasTex(1024, 640, (g, w, hh) => {
    g.fillStyle = '#121A28'; g.fillRect(0, 0, w, hh); g.fillStyle = '#C3CCD8'; g.font = `700 60px ${FONT}`; g.textAlign = 'left'; g.fillText('DEPARTURES', 40, 80);
    const rows = [['HONG KONG', '21:40'], ['MANILA', '22:15'], ['HONOLULU', '23:05'], ['SAN FRANCISCO', '23:50'], ['LONDON', '00:30'], ['BANGKOK', '01:10']];
    g.font = '700 46px "Liberation Mono", "DejaVu Sans Mono", monospace';
    rows.forEach(([a, t], i) => { const y = 150 + i * 80;
      for (let k = 0; k < 14; k++) { g.fillStyle = '#1E2738'; g.fillRect(40 + k * 50, y - 44, 44, 58); }
      for (let k = 0; k < 5; k++) { g.fillStyle = '#1E2738'; g.fillRect(790 + k * 40, y - 44, 36, 58); }
      g.fillStyle = '#E3DCCB'; g.fillText(a, 48, y); g.fillText(t, 795, y); });
  });
  panel(W, board, [x1 - 0.03, 1.6, 3.6], 4.2, 2.6, 'w', {zone: zh, interior: true});
  const poster = (kind: number) => canvasTex(360, 520, (g, w, hh) => {
    const bg = ['#3E6A7A', '#C9B98F', '#7A3B3B', '#5A6B7F'][kind];
    g.fillStyle = bg; g.fillRect(0, 0, w, hh);
    g.fillStyle = '#E3DCCB';
    if (kind === 0) { // mountain and a crane bird
      g.fillStyle = '#2B3F62'; g.beginPath(); g.moveTo(20, 400); g.lineTo(180, 150); g.lineTo(340, 400); g.fill();
      g.fillStyle = '#E3DCCB'; g.beginPath(); g.moveTo(140, 212); g.lineTo(180, 150); g.lineTo(220, 212); g.lineTo(200, 200); g.lineTo(180, 220); g.lineTo(160, 200); g.fill();
    } else if (kind === 1) { // a pagoda
      g.fillStyle = '#3A3530'; for (let i = 0; i < 5; i++) { const y = 380 - i * 56; g.fillRect(110 + i * 10, y - 16, 140 - i * 20, 22); g.beginPath(); g.moveTo(80 + i * 8, y - 16); g.lineTo(280 - i * 8, y - 16); g.lineTo(250 - i * 8, y - 30); g.lineTo(110 + i * 8, y - 30); g.fill(); }
      g.fillRect(176, 90, 8, 60);
    } else if (kind === 2) { // an airliner
      g.fillStyle = '#E3DCCB'; g.beginPath(); g.ellipse(180, 240, 150, 26, -0.2, 0, Math.PI * 2); g.fill(); g.fillRect(150, 150, 30, 190);
    } else { // a ship
      g.fillStyle = '#1E2740'; g.fillRect(40, 330, 280, 50); g.fillStyle = '#E3DCCB'; g.fillRect(90, 270, 180, 60); g.fillStyle = '#7A3B3B'; g.fillRect(150, 210, 40, 60);
      g.strokeStyle = '#E3DCCB'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(20, 410 + i * 20); g.bezierCurveTo(120, 400 + i * 20, 240, 420 + i * 20, 340, 410 + i * 20); g.stroke(); }
    }
    g.fillStyle = '#E3DCCB'; g.font = `700 50px ${FONT}`; g.textAlign = 'center'; g.fillText(['FLY EAST', 'KYOTO', 'BY AIR', 'BY SEA'][kind], w / 2, 480);
    g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, hh - 10);
  });
  panel(W, poster(0), [-6.5, y0 + 0.03, 2.4], 1.1, 1.6, 'n', {zone: zh, interior: true});
  panel(W, poster(1), [-9.0, y0 + 0.03, 2.4], 1.1, 1.6, 'n', {zone: zh, interior: true});
  panel(W, poster(2), [6.5, y0 + 0.03, 2.4], 1.1, 1.6, 'n', {zone: zh, interior: true});
  panel(W, poster(3), [9.0, y0 + 0.03, 2.4], 1.1, 1.6, 'n', {zone: zh, interior: true});
  panel(W, poster(2), [x0 + 0.03, -2.0, 2.4], 1.1, 1.6, 'e', {zone: zh, interior: true});
  panel(W, poster(0), [x0 + 0.03, 8.0, 2.4], 1.1, 1.6, 'e', {zone: zh, interior: true});
  // moonlight through the tall windows: cold pale patches on the floor (flat, two tones)
  const mp: THREE.BufferGeometry[] = [];
  for (const x of WIN_XS) for (let k = 0; k < 3; k++) {
    const a = x - WIN_W / 2 + (WIN_W * k) / 3 + 0.08, c = a + WIN_W / 3 - 0.16;
    const sh = new THREE.Shape([new THREE.Vector2(a, y1 - 0.1), new THREE.Vector2(c, y1 - 0.1), new THREE.Vector2(c - 1.2, y1 - 4.4), new THREE.Vector2(a - 1.2, y1 - 4.4)]);
    const g = new THREE.ShapeGeometry(sh); g.translate(0, 0, 0.006); mp.push(g);
  }
  const moonPatch = new THREE.Mesh(mergeG(mp), new THREE.MeshBasicMaterial({color: new THREE.Color(P.glassNight), transparent: true, opacity: 0.0, depthWrite: false}));
  moonPatch.userData.ink = 'none'; void moonPatch;
  {
    const m = toon({lit: '#7F91B0', zone: Z.glass, emissive: true, opacity: 0.11, depthWrite: false, offset: 2});
    const mm = new THREE.Mesh(mergeG(mp), m); mm.userData.ink = 'none'; mm.renderOrder = 2; W.add(mm);
  }
  // ceiling fans
  const fans: THREE.Group[] = [];
  for (const [fx, fy] of [[-7, 0.4], [7, 0.4], [0, -4.6], [0, 5.4]]) {
    const fg = new THREE.Group(); fg.position.set(fx, fy, 0); W.add(fg);
    const fb = new Batch();
    fb.add(IN('#2A3244', '#1C2232'), [cylZ(0, 0, 6.2, h - 0.55, 0.02, 0.02, 6), cylZ(0, 0, 5.95, 6.2, 0.14, 0.1, 14)]);
    for (let k = 0; k < 4; k++) { const bl = rbox(0.62, 0, 6.02, 0.95, 0.16, 0.02, 0, 0.06, 0); bl.rotateZ((k * Math.PI) / 2); fb.add(IN('#5A4C40', '#433830'), bl); }
    const rot = new THREE.Group(); fg.add(rot); fb.build(rot); fans.push(rot);
  }
  // ---------------- exterior shell (outward faces) and the roof
  const ext = new Batch(), zo = Z.out;
  const EX = (lit: string, shade?: string) => ({lit, shade: shade ?? shadeHex(lit), zone: zo});
  const holesO = [...WIN_XS.map((x) => [x - WIN_W / 2, x + WIN_W / 2, WIN_Z0, WIN_Z1] as [number, number, number, number]), [NDOOR.x - NDOOR.w / 2, NDOOR.x + NDOOR.w / 2, 0, NDOOR.h] as [number, number, number, number]];
  ext.add({...EX(P.hallWall, P.hallWallShade), pattern: {kind: 7, axis: 1, s: 1.2, c2: '#4E5B72', c3: '#2E3850'}}, [wall('n', y1 + 0.3, x0 - 0.3, x1 + 0.3, 0, h + 0.8, holesO), wall('s', y0 - 0.3, x0 - 0.3, x1 + 0.3, 0, h + 0.8, [[-1.6, 1.6, 0, 3.6]])]);
  ext.add({...EX(P.hallWall, P.hallWallShade), pattern: {kind: 7, axis: 2, s: 1.2, c2: '#4E5B72', c3: '#2E3850'}}, [wall('e', x1 + 0.3, y0 - 0.3, y1 + 0.3, 0, h + 0.8), wall('w', x0 - 0.3, y0 - 0.3, y1 + 0.3, 0, h + 0.8)]);
  ext.add(EX('#2A3448', '#1E2738'), [slabZ(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, h + 0.8, true)]);
  ext.add(EX(P.hallTrim, '#1E2740'), [box(x0 - 0.5, y0 - 0.5, h + 0.8, x1 + 0.5, y0 - 0.2, h + 1.3), box(x0 - 0.5, y1 + 0.2, h + 0.8, x1 + 0.5, y1 + 0.5, h + 1.3),
    box(x0 - 0.5, y0 - 0.5, h + 0.8, x0 - 0.2, y1 + 0.5, h + 1.3), box(x1 + 0.2, y0 - 0.5, h + 0.8, x1 + 0.5, y1 + 0.5, h + 1.3),
    // roof vents and a water tank
    box(-9, -3, h + 0.8, -7, -1.5, h + 1.9), box(6, 4, h + 0.8, 7.6, 5.2, h + 1.6), cylZ(9.5, -4, h + 0.8, h + 3.2, 1.0, 1.0, 16),
    // canopy over the south entrance
    box(-3, y0 - 2.6, 3.7, 3, y0 - 0.3, 3.9)]);
  ext.add(EX('#3A4458'), [cylZ(-2.8, y0 - 2.4, 0, 3.7, 0.08, 0.08, 8), cylZ(2.8, y0 - 2.4, 0, 3.7, 0.08, 0.08, 8)]);
  // a big roof sign over the north facade (frame only + plain letters board)
  const roofSign = canvasTex(1024, 180, (g, w, hh) => { g.fillStyle = '#1E2740'; g.fillRect(0, 0, w, hh); g.fillStyle = '#C3CCD8'; g.textAlign = 'center';
    g.font = `700 92px ${FONT}`; g.fillText('TOKYO AIRPORT', w / 2, 125); });
  panel(W, roofSign, [0, y1 + 0.32, h + 0.25], 10, 1.4, 'n', {zone: zo});
  // ---------------- the apron, runway, lights, hangars, tower
  ext.add({...EX(P.apron, '#232C3E'), pattern: {kind: 6, s: 2.0, c2: '#323C52', c3: '#3A4458'}}, slabZ(-260, 260, y1 + 0.3, 260, 0, true, [], 40));
  ext.add({...EX(P.street, '#1E2738'), pattern: {kind: 6, s: 3.0, c2: '#2C364A', c3: '#3A4458'}}, slabZ(-260, 260, -260, y0 - 0.3, 0, true, [], 40));
  ext.add({...EX(P.apron, '#232C3E'), pattern: {kind: 6, s: 2.0, c2: '#323C52', c3: '#3A4458'}}, [slabZ(-260, x0 - 0.3, y0 - 0.3, y1 + 0.3, 0, true, [[-36.3, -21.7, -6.3, 6.3]], 20), slabZ(x1 + 0.3, 260, y0 - 0.3, y1 + 0.3, 0, true, [], 20)]);
  // painted lines: lead-in line, stand box, runway centre dashes and edges
  const lines: THREE.BufferGeometry[] = [];
  lines.push(box(-60, 24.9, 0.01, 60, 25.1, 0.012));
  for (let x = -30; x <= 30; x += 15) lines.push(box(x - 0.1, 14, 0.01, x + 0.1, 24.9, 0.012));
  for (let x = -250; x < 250; x += 12) lines.push(box(x, 89.85, 0.01, x + 6, 90.15, 0.014));
  lines.push(box(-260, 80.3, 0.01, 260, 80.5, 0.014), box(-260, 99.5, 0.01, 260, 99.7, 0.014));
  ext.add({lit: '#8E9AAD', shade: '#6E7A8D', zone: zo}, lines, 'none');
  ext.add(EX('#1E2738', '#171E2C'), slabZ(-260, 260, 80, 100, 0.005, true, [], 40), 'none');
  // runway edge lights and apron floodlights (lamps: amber)
  const rl: THREE.BufferGeometry[] = [];
  for (let x = -250; x <= 250; x += 14) { rl.push(sphere(x, 79.6, 0.25, 0.22, 1, 1, 1, 8), sphere(x, 100.4, 0.25, 0.22, 1, 1, 1, 8)); }
  ext.add({lit: P.amber, emissive: true, zone: zo, fog: false}, rl, 'none');
  const apronLamps: {p: THREE.Vector3; r: number}[] = [];
  for (const fx of [-34, 30]) {
    ext.add(EX('#3A4458'), [cylZ(fx, 18, 0, 16, 0.25, 0.16, 10), box(fx - 1.2, 17.6, 16, fx + 1.2, 18.4, 16.3)]);
    ext.add({lit: P.amber, emissive: true, zone: zo}, [box(fx - 1.0, 17.9, 15.8, fx - 0.2, 18.1, 16.05), box(fx + 0.2, 17.9, 15.8, fx + 1.0, 18.1, 16.05)], 'line');
    apronLamps.push({p: T([fx, 22, 9]), r: 16});
  }
  // hangars (arched roofs) and the control tower
  for (const [hx, hy] of [[-90, 140], [-30, 150], [60, 145]]) {
    const a2 = new THREE.CylinderGeometry(16, 16, 36, 24, 1, false, -Math.PI / 2, Math.PI); a2.translate(0, 0, 0); a2.rotateZ(Math.PI / 2); a2.translate(hx, hy, 0);
    ext.add({...EX(P.bldg, P.bldgShade), side: THREE.DoubleSide}, a2);
    ext.add({lit: P.amber, emissive: true, zone: zo}, [box(hx - 7, hy - 16.2, 0.5, hx + 7, hy - 16.0, 9)], 'line');
  }
  ext.add(EX(P.hotel, P.hotelShade), [box(44, 38, 0, 50, 44, 22), box(43, 37, 22, 51, 45, 22.4), box(43.5, 37.5, 25.6, 50.5, 44.5, 26)]);
  ext.add({lit: P.amber, emissive: true, zone: zo}, [box(43.8, 37.8, 22.4, 50.2, 44.2, 25.6)], 'crease');
  ext.add(EX(P.frameDark), [box(43.6, 37.6, 22.4, 44.0, 38.0, 25.6), box(50.0, 37.6, 22.4, 50.4, 38.0, 25.6), box(43.6, 44, 22.4, 44, 44.4, 25.6), box(50, 44, 22.4, 50.4, 44.4, 25.6)]);
  ext.build(W);
  // ---------------- planes: one parked at the stand, one for the take-off
  const parked = buildPlane(W, true); parked.set(-2, 36, 0, Math.PI, 0, 0.3);
  // boarding stairs at the parked plane
  const st = new Batch(); const sx = -1.5, sy = 33.6;
  for (let k = 0; k < 10; k++) st.add(EX('#8E9AAD', '#6E7A8D'), box(sx - 0.6, sy - 3.2 + k * 0.3, 0.3 + k * 0.3, sx + 0.6, sy - 2.9 + k * 0.3, 0.36 + k * 0.3));
  st.add(EX('#3A4458'), [rbox(sx - 0.65, sy - 1.6, 1.8, 0.05, 3.6, 0.05, 0, -0.78), rbox(sx + 0.65, sy - 1.6, 1.8, 0.05, 3.6, 0.05, 0, -0.78), box(sx - 0.7, sy - 3.4, 0, sx + 0.7, sy + 0.2, 0.3)]);
  st.build(W);
  const takeoff = buildPlane(W, true); takeoff.set(-400, 90, 0, 0, 0, 0);
  return {lamps, deskLamp, fans, takeoff, parked, apronLamps};
}

function mergeG(gs: THREE.BufferGeometry[]) {
  const out = gs.map((g) => { const c = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'uv') c.deleteAttribute(k);
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; });
  const n = out.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of out) { pos.set(g.attributes.position.array as Float32Array, o * 3); uv.set(g.attributes.uv.array as Float32Array, o * 2); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export {mergeG, ink, newId};
