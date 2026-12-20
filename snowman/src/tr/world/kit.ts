// Set-building kit for the Taured sets: a batch that merges every part by material (few draw calls, lots of detail),
// textured panels (signs, posters, papers), and the props the sets share (pendant lamps, benches, suitcases, plants, doors,
// windows, chairs, clocks). Blender coordinates (X east, Y north, Z up, metres), inside the world group.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ink, newId, toon, type Ink, type ToonOpts} from '../materials';
import {P} from '../palette';
import {boxG, gridFace} from './geo';

export type V = [number, number, number];

export function mergeAll(gs: THREE.BufferGeometry[]) {
  const clean = gs.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'uv') c.deleteAttribute(k);
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    return c;
  });
  return mergeGeometries(clean, false)!;
}

/** collects geometries by material, then builds one mesh per material */
export class Batch {
  groups = new Map<string, {o: ToonOpts; gs: THREE.BufferGeometry[]; role: Ink}>();
  add(o: ToonOpts, g: THREE.BufferGeometry | THREE.BufferGeometry[], role: Ink = 'crease') {
    const key = JSON.stringify(o) + '|' + role;
    let e = this.groups.get(key); if (!e) { e = {o, gs: [], role}; this.groups.set(key, e); }
    if (Array.isArray(g)) e.gs.push(...g); else e.gs.push(g);
  }
  build(parent: THREE.Object3D) {
    const out: THREE.Mesh[] = [];
    for (const e of this.groups.values()) {
      if (!e.gs.length) continue;
      const m = ink(new THREE.Mesh(mergeAll(e.gs), toon(e.o)), e.role, newId());
      parent.add(m); out.push(m);
    }
    return out;
  }
}

// ---------------------------------------------------------------- primitive geometry (Blender coords)
export const box = boxG;
/** cylinder standing on z (axis along Blender Z) */
export function cylZ(x: number, y: number, z0: number, z1: number, r0: number, r1 = r0, n = 14) {
  const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, n); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g;
}
/** cylinder along X or Y */
export function cylAx(ax: 'x' | 'y', cx: number, cy: number, cz: number, len: number, r: number, n = 12) {
  const g = new THREE.CylinderGeometry(r, r, len, n);
  if (ax === 'x') g.rotateZ(Math.PI / 2); // along y by default in three -> Blender: three y = Blender y here (raw geometry)
  g.translate(cx, cy, cz); return g;
}
export function sphere(x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1, n = 14) {
  const g = new THREE.SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7))); g.scale(sx, sy, sz); g.translate(x, y, z); return g;
}
/** an open-ended cone / lampshade (z0 bottom radius r0, z1 top radius r1) */
export function shade(x: number, y: number, z0: number, z1: number, r0: number, r1: number, n = 16) {
  const g = new THREE.CylinderGeometry(r1, r0, z1 - z0, n, 1, true); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g;
}
/** box rotated about z */
export function rbox(cx: number, cy: number, cz: number, lx: number, ly: number, lz: number, yaw = 0, pitch = 0, roll = 0) {
  const g = new THREE.BoxGeometry(lx, ly, lz);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, pitch, yaw, 'ZYX')));
  g.translate(cx, cy, cz); return g;
}
/** a wall face (single-sided) with rectangular holes. side: which way it faces. */
export function wall(side: 'n' | 's' | 'e' | 'w', fixed: number, a0: number, a1: number, z0: number, z1: number, holes: [number, number, number, number][] = [], step = 2) {
  if (side === 'n' || side === 's') return gridFace([a0, a1], [z0, z1], (u, v) => [u, fixed, v], [0, side === 'n' ? 1 : -1, 0], holes, step);
  return gridFace([a0, a1], [z0, z1], (u, v) => [fixed, u, v], [side === 'e' ? 1 : -1, 0, 0], holes, step);
}
/** a floor (faces up) or ceiling (faces down) */
export function slabZ(x0: number, x1: number, y0: number, y1: number, z: number, up = true, holes: [number, number, number, number][] = [], step = 3) {
  return gridFace([x0, x1], [y0, y1], (u, v) => [u, v, z], [0, 0, up ? 1 : -1], holes, step);
}

// ---------------------------------------------------------------- textured panels
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** a flat picture: centre, size, facing (n/s/e/w/up/down), optional yaw for 'up' */
export function panel(parent: THREE.Object3D, tex: THREE.Texture, c: V, w: number, h: number, face: 'n' | 's' | 'e' | 'w' | 'up' | 'down', o: Partial<ToonOpts> = {}, role: Ink = 'line', yaw = 0) {
  const g = new THREE.PlaneGeometry(w, h); // in XY, facing +Z
  const m = new THREE.Matrix4();
  // PlaneGeometry faces +z (raw). Blender coords: up = +Z.
  if (face === 'up') m.makeRotationZ(yaw);
  else if (face === 'down') m.makeRotationX(Math.PI);
  else {
    const r = new THREE.Matrix4().makeRotationX(Math.PI / 2); // now faces -Y, upright (v along +Z)
    const turn = {s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2}[face];
    m.makeRotationZ(turn).multiply(r);
  }
  g.applyMatrix4(m); g.translate(c[0], c[1], c[2]);
  const mat = toon({lit: '#FFFFFF', shade: '#C9CED6', map: tex, ...o});
  const mesh = ink(new THREE.Mesh(g, mat), role, newId());
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- shared props
const WOOD = {lit: P.deskWood, shade: P.deskWoodShade};
const METAL = {lit: '#8C96A4', shade: '#646E7C'};
const DARK = {lit: '#2A3244', shade: '#1C2232'};

/** pendant lamp: rod, shade (cone), bulb (amber, emissive). returns the bulb position */
export function pendant(b: Batch, x: number, y: number, zc: number, zLamp: number, zone: number, r = 0.42): V {
  b.add({...DARK, zone, interior: true}, [cylZ(x, y, zLamp + 0.25, zc, 0.012, 0.012, 6), cylZ(x, y, zc - 0.04, zc, 0.08, 0.08, 10)]);
  b.add({lit: '#36415A', shade: '#262F44', zone, interior: true, side: THREE.DoubleSide}, shade(x, y, zLamp - 0.05, zLamp + 0.25, r, 0.09, 18));
  b.add({lit: P.amber, emissive: true, zone}, sphere(x, y, zLamp - 0.02, 0.09, 1, 1, 0.8, 10), 'line');
  return [x, y, zLamp - 0.12];
}
/** a wooden bench (seat + back + legs), facing +f (1 = faces +y / +x) */
export function bench(b: Batch, x: number, y: number, len: number, alongX: boolean, f: 1 | -1, zone: number) {
  const o = {lit: P.bench, shade: shadeHex(P.bench), zone, interior: true};
  const gs: THREE.BufferGeometry[] = [];
  const L = (dx: number, dy: number) => alongX ? [x + dx, y + dy * f] : [x + dy * f, y + dx];
  const bx = (dx0: number, dx1: number, dy0: number, dy1: number, z0: number, z1: number) => {
    const [ax, ay] = L(dx0, dy0), [bx2, by] = L(dx1, dy1); gs.push(box(Math.min(ax, bx2), Math.min(ay, by), z0, Math.max(ax, bx2), Math.max(ay, by), z1)); };
  bx(-len / 2, len / 2, -0.22, 0.22, 0.42, 0.47);
  bx(-len / 2, len / 2, -0.26, -0.22, 0.5, 0.95);
  for (const s of [-1, 1]) { bx(s * len / 2 - 0.04, s * len / 2 + 0.04, -0.24, 0.22, 0, 0.47); bx(s * len / 2 - 0.04, s * len / 2 + 0.04, -0.27, -0.21, 0.0, 0.98); }
  for (let k = 1; k < 3; k++) bx(-len / 2 + (len * k) / 3 - 0.03, -len / 2 + (len * k) / 3 + 0.03, -0.24, 0.2, 0, 0.42);
  b.add(o, gs);
}
/** a suitcase (box + handle + straps) */
export function suitcase(b: Batch, x: number, y: number, z: number, lx: number, ly: number, lz: number, yaw: number, col: string, zone: number) {
  b.add({lit: col, shade: shadeHex(col), zone, interior: true}, rbox(x, y, z + lz / 2, lx, ly, lz, yaw));
  b.add({lit: '#2A2622', shade: '#1C1916', zone, interior: true}, [
    rbox(x, y, z + lz + 0.03, lx * 0.3, 0.025, 0.025, yaw),
    rbox(x + Math.cos(yaw) * lx * 0.28, y + Math.sin(yaw) * lx * 0.28, z + lz / 2, 0.03, ly + 0.01, lz + 0.01, yaw),
    rbox(x - Math.cos(yaw) * lx * 0.28, y - Math.sin(yaw) * lx * 0.28, z + lz / 2, 0.03, ly + 0.01, lz + 0.01, yaw)]);
}
/** a potted plant: pot + a fan of leaves */
export function plant(b: Batch, x: number, y: number, zone: number, h = 1.4, seed = 1) {
  b.add({lit: '#6E5A4C', shade: '#4E3E34', zone, interior: true}, cylZ(x, y, 0, 0.42, 0.17, 0.24, 14));
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996 + seed, tilt = 0.35 + (i % 3) * 0.25, L = h * (0.55 + (i % 4) * 0.12);
    const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.075, 0.022, L * 0.5);
    g.translate(0, 0, L * 0.5); g.rotateY(tilt); g.rotateZ(a); g.translate(x, y, 0.38);
    leaves.push(g);
  }
  b.add({lit: '#3E5A54', shade: '#2A403C', zone, interior: true}, leaves, 'line');
}
/** a panelled door in a wall (closed, flat), facing side */
export function doorPanel(b: Batch, side: 'n' | 's' | 'e' | 'w', fixed: number, a: number, w: number, h: number, zone: number, col = P.door) {
  const o = {lit: col, shade: shadeHex(col), zone, interior: true};
  const d = side === 'n' || side === 'e' ? 0.03 : -0.03;
  const gs: THREE.BufferGeometry[] = [];
  const B = (a0: number, a1: number, z0: number, z1: number, t0: number, t1: number) => {
    if (side === 'n' || side === 's') gs.push(box(a0, fixed + t0 * Math.sign(d), z0, a1, fixed + t1 * Math.sign(d), z1));
    else gs.push(box(fixed + t0 * Math.sign(d), a0, z0, fixed + t1 * Math.sign(d), a1, z1));
  };
  B(a - w / 2, a + w / 2, 0, h, 0, 0.04);
  // frame
  B(a - w / 2 - 0.08, a - w / 2, 0, h + 0.08, 0, 0.07); B(a + w / 2, a + w / 2 + 0.08, 0, h + 0.08, 0, 0.07); B(a - w / 2 - 0.08, a + w / 2 + 0.08, h, h + 0.08, 0, 0.07);
  // two raised panels
  B(a - w / 2 + 0.1, a + w / 2 - 0.1, h * 0.55, h - 0.12, 0.04, 0.06); B(a - w / 2 + 0.1, a + w / 2 - 0.1, 0.15, h * 0.47, 0.04, 0.06);
  b.add(o, gs);
  const kn = side === 'n' || side === 's' ? sphere(a + w / 2 - 0.1, fixed + d * 2.2, 1.0, 0.035) : sphere(fixed + d * 2.2, a + w / 2 - 0.1, 1.0, 0.035);
  b.add({...METAL, zone, interior: true}, kn, 'line');
}
/** wall clock (face texture is drawn once) */
export function clockTex() {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#E3DCCB'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 6, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = P.ink; g.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 8;
      g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 96, w / 2 + Math.sin(a) * 96); g.lineTo(w / 2 + Math.cos(a) * 110, w / 2 + Math.sin(a) * 110); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + 40, w / 2 - 50); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 - 70, w / 2 + 20); g.stroke();
    g.fillStyle = P.ink; g.beginPath(); g.arc(w / 2, w / 2, 9, 0, Math.PI * 2); g.fill();
  });
}
/** a simple chair (seat, back, four legs) facing yaw (radians, 0 = faces +x) */
export function chair(b: Batch, x: number, y: number, yaw: number, zone: number, col: string = P.deskWood) {
  const o = {lit: col, shade: shadeHex(col), zone, interior: true};
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (f: number, l: number): [number, number] => [x + c * f - s * l, y + s * f + c * l];
  const gs: THREE.BufferGeometry[] = [rbox(x, y, 0.46, 0.44, 0.44, 0.05, yaw)];
  for (const [f, l] of [[0.18, 0.18], [0.18, -0.18], [-0.18, 0.18], [-0.18, -0.18]]) { const [px, py] = at(f, l); gs.push(rbox(px, py, 0.22, 0.04, 0.04, 0.44, yaw)); }
  const [bx2, by] = at(-0.2, 0); gs.push(rbox(bx2, by, 0.75, 0.04, 0.42, 0.55, yaw));
  b.add(o, gs);
}

/** darker, slightly bluer shade of a hex colour */
export function shadeHex(c: string, k = 0.74) {
  const n = parseInt(c.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, bb = n & 255;
  const f = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return '#' + f(r * k) + f(g * (k + 0.02)) + f(bb * (k + 0.08));
}
export {WOOD, METAL, DARK};
