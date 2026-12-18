// Geometry helpers. The whole world is authored in the script's Blender coordinates (X east, Y north, Z up, metres)
// inside one group rotated -90 deg about X, so three.js gets (X, Z, -Y).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ink, toon, type Ink, type ToonOpts} from '../materials';

export const toThree = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
export const fromThree = (v: THREE.Vector3) => [v.x, -v.z, v.y] as [number, number, number];

type V = [number, number, number];

/** a single-sided face grid: u-breaks x v-breaks cells mapped to 3D, skipping cells inside holes; winding fixed to `facing` */
export function gridFace(us: number[], vs: number[], map: (u: number, v: number) => V, facing: V, holes: [number, number, number, number][] = [], step = 2.0) {
  const brk = (a: number[], extra: number[]) => {
    const s = new Set<number>(); const lo = Math.min(...a), hi = Math.max(...a);
    for (const x of [...a, ...extra]) if (x >= lo - 1e-6 && x <= hi + 1e-6) s.add(+x.toFixed(4));
    const arr = [...s].sort((p, q) => p - q), out: number[] = [arr[0]];
    for (let i = 1; i < arr.length; i++) { const d = arr[i] - out[out.length - 1]; const n = Math.max(1, Math.ceil(d / step - 1e-6)); for (let k = 1; k <= n; k++) out.push(out[out.length - 1] + d / n * 1); }
    // rebuild exactly (avoid float drift): recompute evenly between original breaks
    const res: number[] = [arr[0]];
    for (let i = 1; i < arr.length; i++) { const d = arr[i] - arr[i - 1]; const n = Math.max(1, Math.ceil(d / step - 1e-6)); for (let k = 1; k <= n; k++) res.push(arr[i - 1] + (d * k) / n); }
    return res;
  };
  const U = brk(us, holes.flatMap((h) => [h[0], h[1]])), Vv = brk(vs, holes.flatMap((h) => [h[2], h[3]]));
  const pos: number[] = [];
  const f = new THREE.Vector3(...facing);
  for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < Vv.length - 1; j++) {
    const cu = (U[i] + U[i + 1]) / 2, cv = (Vv[j] + Vv[j + 1]) / 2;
    if (holes.some((h) => cu > h[0] && cu < h[1] && cv > h[2] && cv < h[3])) continue;
    const a = map(U[i], Vv[j]), b = map(U[i + 1], Vv[j]), c = map(U[i + 1], Vv[j + 1]), d = map(U[i], Vv[j + 1]);
    const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a)));
    if (n.dot(f) >= 0) pos.push(...a, ...b, ...c, ...a, ...c, ...d); else pos.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv = new Float32Array((pos.length / 3) * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** triangle list (fan-free) from explicit 3D triangles, winding fixed to `facing` (null = keep) */
export function tris(list: V[][], facing: V | null = null) {
  const pos: number[] = []; const f = facing ? new THREE.Vector3(...facing) : null;
  for (const t of list) {
    const [a, b, c] = t;
    if (f) { const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))); if (n.dot(f) < 0) { pos.push(...a, ...c, ...b); continue; } }
    pos.push(...a, ...b, ...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

/** axis-aligned box from min/max corners (Blender coords) */
export function boxG(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export function merge(gs: THREE.BufferGeometry[]) {
  const clean = gs.map((g) => { const c = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'uv') c.deleteAttribute(k); if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; });
  return mergeGeometries(clean, false)!;
}

/** mesh with a toon material and an outline role */
export function mesh(g: THREE.BufferGeometry, mat: ToonOpts | THREE.Material, role: Ink = 'crease', id?: number) {
  const m = new THREE.Mesh(g, (mat as THREE.Material).isMaterial ? (mat as THREE.Material) : toon(mat as ToonOpts));
  return ink(m, role, id);
}

/** a plank-ish box rotated about Z (yaw) placed at a centre */
export function beam(cx: number, cy: number, cz: number, lx: number, ly: number, lz: number, yaw = 0, pitch = 0, roll = 0) {
  const g = new THREE.BoxGeometry(lx, ly, lz);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, pitch, yaw, 'ZYX')));
  g.translate(cx, cy, cz);
  return g;
}
