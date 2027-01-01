// Geometry kit: everything static is pushed into one buffer per material.
import * as T from 'three';
export const B = {};                         // buckets
let M = new T.Matrix4(); const stack = [];
const v = new T.Vector3(), cc = new T.Color(), cache = {};
let seed = 7; export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const pick = a => a[Math.floor(rnd(a.length))];
export function at(x, y, z, ry, fn, s = 1) {
  stack.push(M.clone());
  M.multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(s, s, s)));
  fn(); M = stack.pop();
}
const lin = c => cache[c] || (cache[c] = new T.Color(c).toArray());
export const shade = (c, k) => '#' + cc.set(c).convertLinearToSRGB().multiplyScalar(k).convertSRGBToLinear().getHexString();
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
// polygon fan. pts counter-clockwise from outside, col = one colour or one per point
export function poly(mat, col, pts, uv, nn) {
  const b = B[mat] || (B[mat] = { p: [], n: [], u: [], c: [] });
  const w = pts.map(p => v.set(...p).applyMatrix4(M).toArray());
  let n = [0, 0, 0];
  for (let i = 2; i < w.length; i++) cross(sub(w[i - 1], w[0]), sub(w[i], w[0])).forEach((x, k) => n[k] += x);
  n = norm(n);
  const ns = nn && nn.map(q => v.set(...q).transformDirection(M).toArray());
  for (let i = 2; i < w.length; i++) for (const k of [0, i - 1, i]) {
    b.p.push(...w[k]); b.n.push(...(ns ? ns[k] : n));
    b.c.push(...lin(Array.isArray(col) ? col[k] : col));
    if (uv) b.u.push(...uv[k]); else if (Math.abs(n[1]) > .6) b.u.push(w[k][0] * .35, w[k][2] * .35); else b.u.push((w[k][0] + w[k][2]) * .35, w[k][1] * .35);
  }
}
export const LONG = { rail: [2, 1], wood: [2, 1] };     // u runs along the longest side, v fits
export const TILE = { siding: 3.4, c: 2.5, deck: 6.4 };
export function box(mat, col, x, y, z, w, h, d, o = {}) {
  const X = w / 2, Y = h / 2, Z = d / 2, t = o.taper ?? 1, r = o.rx || 0, rz = o.rz || 0, off = rnd(1);
  const P = (a, b, c) => { let px = a * X * (b > 0 ? t : 1), py = b * Y, pz = c * Z * (b > 0 ? t : 1);
    if (r) [py, pz] = [py * Math.cos(r) - pz * Math.sin(r), py * Math.sin(r) + pz * Math.cos(r)];
    if (rz) [px, py] = [px * Math.cos(rz) - py * Math.sin(rz), px * Math.sin(rz) + py * Math.cos(rz)];
    return [x + px, y + py, z + pz]; };
  const F = [[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],w,h],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],w,h],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1],d,h],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1],d,h],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1],w,d],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],w,d]];
  F.forEach((f, i) => {
    if (o.skip && o.skip.includes(i)) return;
    const [a, b] = [f[4], f[5]]; let uv;
    if (LONG[mat]) { const s = LONG[mat][0]; uv = a >= b ? [[off,0],[off+a/s,0],[off+a/s,1],[off,1]] : [[off,0],[off,1],[off+b/s,1],[off+b/s,0]]; }
    else { const s = TILE[mat] || 2; uv = [[off,0],[off+a/s,0],[off+a/s,b/s],[off,b/s]]; }
    poly(mat, col, f.slice(0, 4).map(p => P(...p)), uv);
  });
}
// tapered prism between two points
export function tube(mat, col, a, b, r0, r1 = r0, n = 6, cap = false, smooth = n > 5) {
  const d = norm(sub(b, a)), up = Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0], s = norm(cross(d, up)), t = cross(s, d);
  const L = Math.hypot(...sub(b, a)), ring = (c, r) => [...Array(n + 1)].map((_, i) => { const q = (i + .5) / n * 2 * Math.PI; return [0, 1, 2].map(k => c[k] + r * (Math.cos(q) * s[k] + Math.sin(q) * t[k])); });
  const A = ring(a, r0), Z = ring(b, r1), o = [0, 0, 0], N = ring(o, 1), lg = LONG[mat] ? 2 : 2.5;
  for (let i = 0; i < n; i++) poly(mat, col, [A[i + 1], A[i], Z[i], Z[i + 1]], [[0, (i + 1) / n], [0, i / n], [L / lg, i / n], [L / lg, (i + 1) / n]], smooth && [N[i + 1], N[i], N[i], N[i + 1]]);
  if (cap) { poly(mat, col, A.slice(0, n)); poly(mat, col, Z.slice(0, n).reverse()); }
}
export function ball(mat, col, x, y, z, r, sy = 1, n = 10) {
  const P = (i, j) => { const a = i / n * 2 * Math.PI, b = j / (n / 2) * Math.PI; return [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]; };
  for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)]; poly(mat, col, q.map(p => [x + p[0] * r, y + p[1] * r * sy, z + p[2] * r]), null, q); }
}
// quad facing +z (local) showing an atlas cell
export let RECT = {}; export const setRects = r => RECT = r;
export const cell = (n, a = 0, b = 0, c = 1, d = 1) => { const r = RECT[n], U = k => r[0] + (r[2] - r[0]) * k, V = k => r[1] + (r[3] - r[1]) * k; return [[U(a), V(b)], [U(c), V(b)], [U(c), V(d)], [U(a), V(d)]]; };
export const pic = (n, x, y, z, w, h, col = '#fff') => poly('atlas', col, [[x - w/2, y - h/2, z], [x + w/2, y - h/2, z], [x + w/2, y + h/2, z], [x - w/2, y + h/2, z]], cell(n));
export const blob = (x, y, z, w, d, k = '#000') => poly('blob', k, [[x - w/2, y, z + d/2], [x + w/2, y, z + d/2], [x + w/2, y, z - d/2], [x - w/2, y, z - d/2]], [[0,0],[1,0],[1,1],[0,1]]);
export function loft(mat, col, secs, caps = true) {           // secs: rings of equal length, ordered along +z
  for (let s = 1; s < secs.length; s++) { const a = secs[s - 1], b = secs[s], n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; poly(mat, col, [a[i], a[j], b[j], b[i]]); } }
  if (caps) { poly(mat, col, [...secs[0]].reverse()); poly(mat, col, secs.at(-1)); }
}
export function meshes(mats) {
  return Object.entries(B).map(([k, b]) => { const g = new T.BufferGeometry();
    for (const [n, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    const m = new T.Mesh(g, mats[k]); m.name = k; m.castShadow = !['blob', 'glow'].includes(k); m.receiveShadow = !['glow', 'blob'].includes(k); m.matrixAutoUpdate = false; return m; });
}
