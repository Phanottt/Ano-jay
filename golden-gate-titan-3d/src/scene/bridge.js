// The bridge, modelled in code after the Golden Gate's dimensions: 27.4 m between cables, 15.24 m panels.
import * as THREE from 'three';
import { Builder } from '../engine/assets.js';
export const HALF = 10.95, CABLE_X = 13.7, PANEL = 15.24, TOWER_Z = -172, TOP = 128;
export const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
export const cableY = (z) => (z > TOWER_Z ? 13.5 + (TOP - 13.5) * ((z + 2) / (TOWER_Z + 2)) ** 2 : 13.5 + (TOP - 13.5) * ((z - 2 * TOWER_Z - 2) / (-TOWER_Z - 2)) ** 2 * (z < 2 * TOWER_Z ? 0 : 1));
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function towers() {
  const B = new Builder(), y0 = -45, lv = [[y0, 14, 8.6, 11.0], [14, 46, 7.6, 9.8], [46, 78, 6.6, 8.6], [78, 106, 5.6, 7.4], [106, TOP + 4, 4.6, 6.2]];
  for (const s of [-1, 1]) for (const [a, b, w, d] of lv) { // stepped legs with sunk flutes, as on the real towers
    B.beam([s * CABLE_X, a, TOWER_Z], [s * CABLE_X, b, TOWER_Z], w * 0.72, d); B.beam([s * CABLE_X, a, TOWER_Z], [s * CABLE_X, b - 1.2, TOWER_Z], w, d * 0.74); B.beam([s * CABLE_X, a, TOWER_Z], [s * CABLE_X, b - 0.6, TOWER_Z], w * 0.87, d * 0.88);
    for (const e of [-1, 1]) for (const k of [-0.22, 0, 0.22]) B.beam([s * CABLE_X + k * w, a, TOWER_Z + (e * d) / 2], [s * CABLE_X + k * w, b - 1.6, TOWER_Z + (e * d) / 2], w * 0.075, 0.45);
  }
  for (const [y, h] of [[42, 7.6], [74, 6.8], [102, 6.0], [124, 5.4]]) { // portal struts with stepped brackets
    B.beam([-11, y, TOWER_Z], [11, y, TOWER_Z], 5.4, h, [0, 0, 1]); B.beam([-11, y + h * 0.43, TOWER_Z], [11, y + h * 0.43, TOWER_Z], 6.2, h * 0.14, [0, 0, 1]); B.beam([-11, y - h * 0.43, TOWER_Z], [11, y - h * 0.43, TOWER_Z], 6.2, h * 0.14, [0, 0, 1]);
    for (let i = -6; i <= 6; i++) B.beam([i * 1.55, y - h * 0.36, TOWER_Z + 2.75], [i * 1.55, y + h * 0.36, TOWER_Z + 2.75], 0.42, 0.36);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.beam([s * (10.6 - k * 1.1), y - h / 2 - 3.2 + k * 1.05, TOWER_Z], [s * (10.6 - k * 1.1), y - h / 2, TOWER_Z], 1.2, 4.6);
  }
  for (const y of [-6, -24]) { B.beam([-11, y, TOWER_Z], [11, y - 14, TOWER_Z], 2.4, 2.4, [0, 0, 1]); B.beam([-11, y - 14, TOWER_Z], [11, y, TOWER_Z], 2.4, 2.4, [0, 0, 1]); }
  return B.build();
}
const span = (a, b, st) => { const o = []; for (let z = a; z > b; z -= st) o.push(z); o.push(b); return o; };
const wireDown = (B, x, z, top, bot) => { for (const dx of [-0.16, 0.16]) for (const dz of [-0.24, 0.24]) B.tube([[x + dx, top - 0.2, z + dz * 0.8], [x + dx, bot, z + dz]], 0.047, 8, 2); B.beam([x, top - 0.75, z], [x, top + 0.52, z], 1.16, 0.75, [1, 0, 0]); B.beam([x, bot - 0.1, z], [x, bot + 0.5, z], 0.75, 0.8); };
// cables and hangers. broken: null, or how far the break has gone (0..1)
export function cables(broken = null) {
  const B = new Builder(), k = broken ?? 0;
  for (const s of [-1, 1]) {
    const x = s * CABLE_X, cut = s < 0 ? -24 : -21, cut2 = s < 0 ? -62 : -58;
    if (broken === null) { B.tube(span(70, TOWER_Z, 3).map((z) => [x, cableY(z), z]), 0.47, 18, 1); for (let z = 53.34; z > TOWER_Z + 6; z -= PANEL) wireDown(B, x, z, cableY(z), 0.4); } else {
      const droop = (z) => cableY(z) - k * 1.8 * step(30, cut, z), near = span(70, cut, 2).map((z) => [x + s * k * 0.5 * step(20, cut, z), droop(z), z]), e = near[near.length - 1];
      const e1 = near[near.length - 2], sl = (e[1] - e1[1]) / 2; for (let i = 1; i <= 24; i++) { const u = i / 24, a = u * 1.25 * k; near.push([e[0] - s * 1.1 * u * u, e[1] + sl * 13 * u * (1 - u * 0.6) - 8.5 * u ** 2.1 * k, e[2] - 10.5 * u * Math.cos(a * 0.75)]); } B.tube(near, 0.47, 18, 1);
      const rn = rng(s + 5), end = near[near.length - 1]; for (let i = 0; i < 26; i++) { const a = rn() * 6.28, r = rn() * 0.42, q = [end[0] + Math.cos(a) * r, end[1], end[2] + Math.sin(a) * r], L = 1 + rn() * 2.4, w = [rn() - 0.5, -0.6 - rn(), rn() - 0.7]; B.tube([q, [q[0] + w[0] * L * 0.5, q[1] + w[1] * L * 0.6, q[2] + w[2] * L * 0.4], [q[0] + w[0] * L * 1.5, q[1] + w[1] * L * 0.8, q[2] + w[2] * L]], 0.028, 5, 2); }   // burst strands
      const far = [], N = 40; for (let i = 0; i <= N; i++) { const u = i / N, z = cut2 + (TOWER_Z - cut2) * u; far.push([x + s * 1.5 * (1 - u), cableY(z) * (1 - 0.0) - k * 14 * (1 - u) ** 1.4 * Math.sin(Math.PI * Math.min(1, u + 0.35)), z]); } const f0 = far[0]; far.unshift([f0[0] + s * 0.4, f0[1] - 2.8, f0[2] + 0.5], [f0[0] + s * 0.1, f0[1] - 1.2, f0[2] + 0.7]); B.tube(far, 0.47, 14, 1);
      for (let z = 53.34; z > TOWER_Z + 6; z -= PANEL) { if (z > cut) wireDown(B, x, z, droop(z), 0.4); else if (z < cut2 - 4) { const u = (z - cut2) / (TOWER_Z - cut2), i = 2 + u * N, y = far[Math.min(far.length - 1, Math.round(i))][1]; wireDown(B, x, z, y, z < -88 ? 0.4 : y - 9); } }
    }
  }
  return B.build();
}
export function rails(gap = null) {
  const B = new Builder(), open = (z) => gap && z < gap[0] && z > gap[1];
  for (const s of [-1, 1]) {
    for (let z = 45.72; z > TOWER_Z; z -= PANEL / 4) { if (open(z)) continue; const e = z - PANEL / 4, X = s * 14.6; B.beam([X, 0.2, z], [X, 1.5, z], 0.16, 0.16); if (open(e)) continue; B.beam([X, 1.45, z], [X, 1.45, e], 0.17, 0.10, [1, 0, 0], 0, false); B.beam([X, 0.42, z], [X, 0.42, e], 0.10, 0.08, [1, 0, 0], 0, false); if (z > -110) for (let i = 1; i < 18; i++) B.beam([X, 0.42, z - (i * PANEL) / 72], [X, 1.42, z - (i * PANEL) / 72], 0.045, 0.020, [0, 0, 1], 0, false); }
    for (let z = 45.72; z > TOWER_Z; z -= PANEL / 6) { if (open(z)) continue; const X = s * 11.25; B.beam([X, 0.2, z], [X, 0.95, z], 0.11, 0.11, [1, 0, 0], 0, false); if (!open(z - PANEL / 6)) for (const y of [0.55, 0.9]) B.beam([X, y, z], [X, y, z - PANEL / 6], 0.10, 0.09, [1, 0, 0], 0, false); }
    for (let z = 45.72; z > TOWER_Z; z -= PANEL) if (!open(z)) { B.beam([s * CABLE_X, 0.15, z], [s * CABLE_X, 2.0, z], 0.62, 0.5); }
  }
  return B.build();
}
export function lampPosts(gap = null) { // tapered posts with a bracket and the angular lantern
  const B = new Builder(), L = new Builder();
  for (const s of [-1, 1]) for (let z = (s < 0 ? 21.5 : 21.5); z > TOWER_Z; z -= 2 * PANEL) {
    if (gap && z < gap[0] && z > gap[1]) continue; const x = s * 11.75; B.beam([x, 0.2, z], [x, 1.2, z], 0.52, 0.52); B.beam([x, 1.2, z], [x, 7.9, z], 0.34, 0.34, [1, 0, 0], 0, false, 0.20, 0.20); B.beam([x + s * 0.1, 7.85, z], [x - s * 1.7, 8.15, z], 0.16, 0.20, [0, 0, 1], 0, false); B.beam([x - s * 0.1, 6.9, z], [x - s * 0.9, 7.95, z], 0.09, 0.09, [0, 0, 1], 0, false);
    const q = x - s * 1.75; B.beam([q, 7.72, z], [q, 8.2, z], 0.62, 0.62, [1, 0, 0], 0, false, 0.34, 0.34); B.beam([q, 8.2, z], [q, 8.42, z], 0.40, 0.40, [1, 0, 0], 0, false, 0.1, 0.1); L.beam([q, 7.44, z], [q, 7.72, z], 0.34, 0.34, [1, 0, 0], 0, false, 0.52, 0.52);
  }
  return { posts: B.build(), lights: L.build() };
}
export function road() {
  const B = new Builder(), z0 = 70, z1 = -340, n = 90;
  for (let i = 0; i < n; i++) { const a = z0 + ((z1 - z0) * i) / n, b = z0 + ((z1 - z0) * (i + 1)) / n; for (let j = 0; j < 6; j++) { const x0 = -HALF + (2 * HALF * j) / 6, x1 = x0 + (2 * HALF) / 6; B.quad([[x0, 0, a], [x1, 0, a], [x1, 0, b], [x0, 0, b]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0]); } }
  for (const s of [-1, 1]) { B.beam([s * 12.95, 0.08, z0], [s * 12.95, 0.08, z1], 4.0, 0.24, [1, 0, 0]); }
  return B.build();
}
export function understeel() { // floor beams and stiffening truss, seen once the deck opens
  const B = new Builder(); for (let z = 53.34; z > TOWER_Z; z -= PANEL / 2) B.beam([-14, -1.3, z], [14, -1.3, z], 0.5, 2.0, [0, 0, 1]);
  for (const s of [-1, 1]) { const x = s * 14.2; for (const y of [-0.7, -8.0]) B.beam([x, y, 60], [x, y, TOWER_Z], 0.8, 0.9); for (let z = 53.34, i = 0; z > TOWER_Z; z -= PANEL / 2, i++) { B.beam([x, -0.7, z], [x, -8, z], 0.45, 0.45); B.beam([x, i % 2 ? -0.7 : -8, z], [x, i % 2 ? -8 : -0.7, z - PANEL / 2], 0.5, 0.5); } } return B.build();
}
// one irregular slab or lump per body, with rebar out of its broken sides. Bodies: [{size:[x,y,z], kind}]
export function rubble(bodies) {
  const P = [], N = [], U = [], K = [], add = (tri, n, id, kind, top) => { tri.forEach((v) => { P.push(...v); N.push(...n); U.push(top, 0); K.push(kind, id); }); };
  bodies.forEach((b, id) => {
    const R = rng(id * 77 + 13), [sx, sy, sz] = b.size, m = 5 + Math.floor(R() * 4), ring = Array.from({ length: m }, (_, i) => { const a = ((i + (R() - 0.5) * 0.7) / m) * Math.PI * 2, r = 0.36 + 0.26 * R(); return [Math.cos(a) * r * sx, Math.sin(a) * r * sz]; });
    if (b.kind === 2) { const B = new Builder(); B.beam([-sx / 2, 0, 0], [sx / 2, 0, 0], sz, sy * 0.16, [0, 0, 1], 0, false); for (const e of [-1, 1]) B.beam([-sx / 2, 0, (e * sz) / 2], [sx / 2, 0, (e * sz) / 2], sz * 0.12, sy, [0, 0, 1], 0, false); const g = B.build(), I = g.index.array, p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) add([0, 1, 2].map((j) => [...p.slice(I[i + j] * 3, I[i + j] * 3 + 3)]), [...n.slice(I[i] * 3, I[i] * 3 + 3)], id, 2, 0); return; }
    const lay = [0.5, 0.18, -0.2, -0.5].map((h, l) => ring.map(([x, z]) => { const k = 1 + (l ? (R() - 0.45) * 0.26 : 0); return [x * k, h * sy + (l && l < 3 ? (R() - 0.5) * 0.18 * sy : 0), z * k]; })), face = (a, b, c) => { const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize().toArray(); add([a, b, c], n, id, 0, sy / 2); };
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; face([0, sy / 2, 0], lay[0][j], lay[0][i]); face([0, -sy / 2, 0], lay[3][i], lay[3][j]); for (let l = 0; l < 3; l++) { face(lay[l][i], lay[l][j], lay[l + 1][j]); face(lay[l][i], lay[l + 1][j], lay[l + 1][i]); } }
    if (sx > 1.7) for (let i = 0; i < 6; i++) { const q = ring[Math.floor(R() * m)], l = 0.2 + 0.55 * R(), T = new Builder(), d = Math.hypot(...q), y = (R() - 0.6) * sy * 0.5; T.tube([[q[0] * 0.8, y, q[1] * 0.8], [q[0] * (1 + (0.4 * l) / d), y + (R() - 0.5) * 0.1, q[1] * (1 + (0.4 * l) / d)], [q[0] * (1 + l / d) + (R() - 0.5) * 0.3, y - l * 0.5 * R(), q[1] * (1 + l / d) + (R() - 0.5) * 0.3]], 0.016, 5); const g = T.build(), I = g.index.array, p = g.attributes.position.array, n = g.attributes.normal.array; for (let t = 0; t < I.length; t++) { P.push(...p.slice(I[t] * 3, I[t] * 3 + 3)); N.push(...n.slice(I[t] * 3, I[t] * 3 + 3)); U.push(0, 0); K.push(1, id); } }
  });
  const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', P, 3); A('normal', N, 3); A('aUv', U, 2); A('aInfo', K, 2); return g;
}
