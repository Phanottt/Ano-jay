// The bridge, modelled in code after the Golden Gate's dimensions: 27.4 m between cables, 15.24 m panels.
import * as THREE from 'three';
import { Builder } from '../engine/assets.js';
export const HALF = 10.95, CABLE_X = 13.7, PANEL = 15.24, TOWER_Z = -172, TOP = 128;
export const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
export const cableY = (z) => (z > TOWER_Z ? 13.5 + (TOP - 13.5) * ((z + 2) / (TOWER_Z + 2)) ** 2 : 13.5 + (TOP - 13.5) * ((z - 2 * TOWER_Z - 2) / (-TOWER_Z - 2)) ** 2 * (z < 2 * TOWER_Z ? 0 : 1));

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
// every cable and hanger as rings round a chain of points that the simulation moves. aUv = [point along the chain, metres], aInfo.y = style
export function ropeMesh(ropes) {
  const P = [], N = [], U = [], K = [], D = [], I = [], ring = (r, u, rad, m, dx, dz, uv, st) => { const b = P.length / 3; for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI * 2; P.push(Math.cos(a) * rad + dx, Math.sin(a) * rad + dz, u); N.push(Math.cos(a), Math.sin(a), 0); U.push((j / m) * Math.PI * 2 * rad, uv); K.push(0, st); D.push(r.at, r.pts.length); } return b; };
  const strip = (r, us, rads, m, dx, dz, st, step) => { let q = -1; us.forEach((u, i) => { const b = ring(r, u, Array.isArray(rads) ? rads[i] : rads, m, dx, dz, u * step, st); if (q >= 0) for (let j = 0; j < m; j++) I.push(q + j, q + j + 1, b + j + 1, q + j, b + j + 1, b + j); q = b; }); };
  for (const r of ropes) { const n = r.pts.length - 1, L = r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - r.pts[i][k])), 0), step = L / n;
    if (r.kind === 'hanger') { for (const dx of [-0.16, 0.16]) for (const dz of [-0.24, 0.24]) strip(r, Array.from({ length: n * 3 + 1 }, (_, i) => i / 3), r.r, 7, dx, dz, 2, step); const c = 0.42 / step; strip(r, [n - 2 * c, n - 2 * c, n, n], [0.02, 0.46, 0.46, 0.02], 8, 0, 0, 0, step); } else {
      strip(r, Array.from({ length: n * 2 + 1 }, (_, i) => i / 2), r.r, 18, 0, 0, 1, step); for (let z = 53.34; z > TOWER_Z + 6; z -= PANEL) { let k = r.pts.findIndex((p, i) => i < n && p[2] >= z && r.pts[i + 1][2] < z); if (k < 0) continue; const u = k + (r.pts[k][2] - z) / (r.pts[k][2] - r.pts[k + 1][2]), l = Math.hypot(...[0, 1, 2].map((q) => r.pts[k][q] - r.pts[k + 1][q])), e = 0.42 / l; strip(r, [u - e, u - e, u + e, u + e], [0.46, 0.60, 0.60, 0.46], 18, 0, 0, 0, l); }
      const e = r.kind === 'near' ? n : 0, sg = r.kind === 'near' ? 1 : -1, rn = rng(r.at + 7), l = Math.hypot(...[0, 1, 2].map((q) => r.pts[e][q] - r.pts[e - sg][q])); strip(r, [e, e], [0.47, 0.02], 18, 0, 0, 3, l);
      for (let i = 0; i < 9; i++) { // a few broken wire strands: each leaves the stub, kinks once or twice and ends in a ragged point
        const a = (i / 9) * 6.28 + rn() * 0.5, d = 0.14 + rn() * 0.28, x = Math.cos(a) * d, y = Math.sin(a) * d, len = 0.7 + rn() * rn() * 2.6, rad = 0.035 + rn() * 0.030;
        const pts = [[0, x, y]]; let px = x, py = y, q = 0; for (let k = 0; k < 3; k++) { q += len * (0.25 + 0.2 * rn()); const bend = k === 0 ? 0.10 : 0.55; px += Math.cos(a) * bend * rn() + (rn() - 0.5) * bend; py += Math.sin(a) * bend * rn() + (rn() - 0.5) * bend; pts.push([q, px, py]); }
        let p0 = -1; pts.forEach(([v, X, Y], k) => { const b = ring(r, e + (sg * v) / l, k === 3 ? rad * 0.3 : rad, 6, X, Y, v, 4); if (p0 >= 0) for (let j = 0; j < 6; j++) I.push(p0 + j, p0 + j + 1, b + j + 1, p0 + j, b + j + 1, b + j); p0 = b; }); }
    } }
  const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', P, 3); A('normal', N, 3); A('aUv', U, 2); A('aInfo', K, 2); A('aRope', D, 2); g.setIndex(I); return g;
}
export function rails(tag) { // tag(x, z): the piece of deck underneath, or -1
  const B = new Builder(), open = () => false;
  for (const s of [-1, 1]) {
    for (let z = 45.72; z > TOWER_Z; z -= PANEL / 4) { if (open(z)) continue; const e = z - PANEL / 4, X = s * 14.6; B.id = tag(X, z - 1.9); B.beam([X, 0.2, z], [X, 1.5, z], 0.16, 0.16); if (open(e)) continue; B.beam([X, 1.45, z], [X, 1.45, e], 0.17, 0.10, [1, 0, 0], 0, false); B.beam([X, 0.42, z], [X, 0.42, e], 0.10, 0.08, [1, 0, 0], 0, false); if (z > -110) for (let i = 1; i < 18; i++) B.beam([X, 0.42, z - (i * PANEL) / 72], [X, 1.42, z - (i * PANEL) / 72], 0.045, 0.020, [0, 0, 1], 0, false); }
    for (let z = 45.72; z > TOWER_Z; z -= PANEL / 6) { if (open(z)) continue; const X = s * 11.25; B.id = tag(X, z - 1.27); B.beam([X, 0.2, z], [X, 0.95, z], 0.11, 0.11, [1, 0, 0], 0, false); if (!open(z - PANEL / 6)) for (const y of [0.55, 0.9]) B.beam([X, y, z], [X, y, z - PANEL / 6], 0.10, 0.09, [1, 0, 0], 0, false); }
    for (let z = 45.72; z > TOWER_Z; z -= PANEL) { B.id = tag(s * CABLE_X, z); B.beam([s * CABLE_X, 0.15, z], [s * CABLE_X, 2.0, z], 0.62, 0.5); }
  }
  return B.parts();
}
export function lampPosts(tag) { // tapered posts with a bracket and the angular lantern
  const B = new Builder(), L = new Builder();
  for (const s of [-1, 1]) for (let z = (s < 0 ? 21.5 : 21.5); z > TOWER_Z; z -= 2 * PANEL) {
    const x = s * 11.75; B.id = L.id = tag(x, z); B.beam([x, 0.2, z], [x, 1.2, z], 0.52, 0.52); B.beam([x, 1.2, z], [x, 7.9, z], 0.34, 0.34, [1, 0, 0], 0, false, 0.20, 0.20); B.beam([x + s * 0.1, 7.85, z], [x - s * 1.7, 8.15, z], 0.16, 0.20, [0, 0, 1], 0, false); B.beam([x - s * 0.1, 6.9, z], [x - s * 0.9, 7.95, z], 0.09, 0.09, [0, 0, 1], 0, false);
    const q = x - s * 1.75; B.beam([q, 7.72, z], [q, 8.2, z], 0.62, 0.62, [1, 0, 0], 0, false, 0.34, 0.34); B.beam([q, 8.2, z], [q, 8.42, z], 0.40, 0.40, [1, 0, 0], 0, false, 0.1, 0.1); L.beam([q, 7.44, z], [q, 7.72, z], 0.34, 0.34, [1, 0, 0], 0, false, 0.52, 0.52);
  }
  return B.parts();
}
// flat road and footways for a stretch of bridge
export function road(spans) {
  const B = new Builder(); for (const [z0, z1] of spans) { const n = Math.max(1, Math.round((z0 - z1) / 4.5));
    for (let i = 0; i < n; i++) { const a = z0 + ((z1 - z0) * i) / n, b = z0 + ((z1 - z0) * (i + 1)) / n; for (let j = 0; j < 6; j++) { const x0 = -HALF + (2 * HALF * j) / 6, x1 = x0 + (2 * HALF) / 6; B.quad([[x0, 0, a], [x1, 0, a], [x1, 0, b], [x0, 0, b]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0]); } }
    for (const s of [-1, 1]) B.beam([s * 12.95, 0.08, z0], [s * 12.95, 0.08, z1], 4.0, 0.24, [1, 0, 0]); }
  return B.build();
}
export function understeel(tag) { // floor beams and stiffening truss, hung under the pieces they carry
  const B = new Builder(); for (let z = 53.34; z > TOWER_Z; z -= PANEL / 2) for (let i = -4; i < 4; i++) { B.id = tag((i + 0.5) * 3.45, z); B.beam([i * 3.45, -1.3, z], [(i + 1) * 3.45, -1.3, z], 0.5, 1.4, [0, 0, 1]); }
  for (const s of [-1, 1]) { const x = s * 14.2; for (let z = 53.34, i = 0; z > TOWER_Z; z -= PANEL / 2, i++) { B.id = tag(x, z - PANEL / 4); for (const y of [-0.9, -8.0]) B.beam([x, y, z], [x, y, z - PANEL / 2], 0.8, 0.9); B.beam([x, -0.9, z], [x, -8, z], 0.45, 0.45); B.beam([x, i % 2 ? -0.9 : -8, z], [x, i % 2 ? -8 : -0.9, z - PANEL / 2], 0.5, 0.5); } } return B.parts();
}
// the cut deck: each piece keeps its place on the road for the paint and puddles. aInfo.x: 0 top, 1 broken concrete, 2 rebar
export function deckMesh(cells) {
  const P = [], N = [], U = [], K = [], D = [], tri = (a, b, c, k, id, n) => { n ??= (() => { const u = [0, 1, 2].map((q) => b[q] - a[q]), v = [0, 1, 2].map((q) => c[q] - a[q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...m) || 1; return m.map((x) => x / L); })(); for (const p of [a, b, c]) { P.push(...p); N.push(...n); U.push(...(p.e ?? [0, 0])); K.push(k, id); D.push(id); } };
  const h = (x, z, s) => { const q = Math.sin(x * 12.9898 + z * 78.233 + s * 37.7) * 43758.5453; return q - Math.floor(q) - 0.5; }, RR = rng(99);
  cells.forEach((c, id) => { const m = c.poly.length, ring = [], T = c.top, H = T - c.bot, fine = c.t < 23;
    for (let i = 0; i < m; i++) { let a = c.poly[i], b = c.poly[(i + 1) % m]; const sw = a[0] > b[0] + 1e-6 || (Math.abs(a[0] - b[0]) <= 1e-6 && a[1] > b[1]); if (sw) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), edge = Math.abs(Math.abs(a[0]) - 10.95) < 1e-3 && Math.abs(Math.abs(b[0]) - 10.95) < 1e-3, k = edge ? 1 : Math.max(1, Math.round(L / (fine ? 0.38 : 0.6))), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, q = [];
      for (let j = 0; j <= k; j++) { const u = j / k, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, o = j && j < k ? (h(x, z, 1) * 0.20 + Math.sin(u * 3.14) * h(a[0], b[1], 2) * 0.12 * L) * Math.min(1, L) : 0; q.push([x + nx * o, z + nz * o]); } const hs = h((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5) + 0.5; if (sw) q.reverse(); q.pop(); q.forEach((p) => (p.h = hs)); ring.push(...q); }
    const n = ring.length, ctr = [c.c[0], c.c[2]], lay = [T, T - 0.05, T - H * 0.45, T - H * 0.8, c.bot].map((y, l) => ring.map(([x, z]) => { const k = l < 2 ? 1 : 1 - (0.02 + 0.16 * (h(x, z, l + 3) + 0.5)) * Math.min(1, 1.2 / Math.hypot(x - ctr[0], z - ctr[1])); return [ctr[0] + (x - ctr[0]) * k, y + (l > 1 && l < 4 ? h(x, z, l + 9) * 0.10 : 0), ctr[1] + (z - ctr[1]) * k]; }));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; { const a = lay[0][i], b = lay[0][j], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, d = Math.abs((b[0] - a[0]) * (ctr[1] - a[2]) - (b[2] - a[2]) * (ctr[0] - a[0])) / l, H = ring[i].h, e = (p, x) => Object.assign([...p], { e: [x, H] }); tri(e([ctr[0], T, ctr[1]], d), e(a, 0), e(b, 0), 0, id, [0, 1, 0]); } tri([ctr[0], c.bot, ctr[1]], lay[4][j], lay[4][i], 1, id); for (let l = 0; l < 4; l++) { tri(lay[l][i], lay[l + 1][i], lay[l + 1][j], 1, id); tri(lay[l][i], lay[l + 1][j], lay[l][j], 1, id); } }
    if (c.t < 26) for (let i = 0; i < m; i++) { const a = c.poly[i], b = c.poly[(i + 1) % m], L = Math.hypot(a[0] - b[0], a[1] - b[1]), k = Math.floor(L * (fine ? 1.2 : 0.7) + RR()); for (let q = 0; q < k; q++) { const u = (q + 0.2 + 0.6 * RR()) / k, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, dx = x - ctr[0], dz = z - ctr[1], l = Math.hypot(dx, dz), y = T - H * (0.35 + 0.3 * RR()), e = 0.12 + 0.55 * RR() ** 2, B = new Builder(); B.tube([[x - (dx / l) * 0.35, y, z - (dz / l) * 0.35], [x + (dx / l) * e * 0.5, y, z + (dz / l) * e * 0.5], [x + (dx / l) * e, y - e * 0.45 * RR(), z + (dz / l) * e + (RR() - 0.5) * 0.15]], 0.015, 4); for (let t = 0; t < B.i.length; t++) { const v = B.i[t] * 3; P.push(B.p[v], B.p[v + 1], B.p[v + 2]); N.push(B.n[v], B.n[v + 1], B.n[v + 2]); U.push(0, 0); K.push(2, id); D.push(id); } } } });
  const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', P, 3); A('normal', N, 3); A('aUv', U, 2); A('aInfo', K, 2); A('aId', D, 1); return g;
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
