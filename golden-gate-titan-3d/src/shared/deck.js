// The roadway cut into convex pieces before the blow: small near the foot, large slabs further out. Units: metres, seconds.
import { CONTACT } from '../film/timeline.js';
export const Z0 = 14, Z1 = -118, EDGE = 10.95, OUT = 14.95, ROAD_T = 0.55;
const YAWF = (-10 * Math.PI) / 180;                                            // body -36, foot 26: see titan.js
export const FOOT = { ankle: [4.2 - 4.3 * Math.cos(YAWF), -54 + 4.3 * Math.sin(YAWF)], dir: [Math.sin(YAWF), Math.cos(YAWF)], heel: -7.6, toe: 24.3, half: 7.6 };   // ankle: on the middle line of the sole
export const footMid = [FOOT.ankle[0] + FOOT.dir[0] * 8, FOOT.ankle[1] + FOOT.dir[1] * 8];
// distance from the sole's outline on the road (negative under the foot)
export function footDist(x, z) { const a = FOOT.heel + 5.5, b = FOOT.toe - 5.5, dx = x - FOOT.ankle[0], dz = z - FOOT.ankle[1], u = Math.min(b, Math.max(a, dx * FOOT.dir[0] + dz * FOOT.dir[1])); return Math.hypot(dx - FOOT.dir[0] * u, dz - FOOT.dir[1] * u) - 6.6; }
const rand = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// when a piece loses its floor beams and hangers. Until then it is part of the bridge that still stands
export function releaseAt(x, z, r = 0.5) {
  if (x > 0.2 && x < 4.2 && z > -9.6 && z < -2.5) return (z > -6.4 ? 25.15 : 25.40) + 0.06 * r;      // a bite out of the road under the yellow car's nose
  const d = footDist(x, z); if (d < 3.5) return CONTACT - 0.004; if (d < 10 && z < -22) return CONTACT + 0.01 + d * 0.012 + 0.10 * r;
  if (z < footMid[1]) return 24.20 + Math.max(0, -64 - z) * 0.008 + 0.2 * r;                      // far side
  if (x > 4.2 && z > -16) return 28.4;                                                            // the right side holds: its broken edge is what we see as we fall
  if (z < -7) return 24.50 + Math.min(1, Math.max(0, (z + 25) / 18)) * 0.55 + 0.06 * r;        // the deck ahead, coming towards us
  return 40;                                                                                     // our own section lurches (see lurch) but never lets go: we land on it
}
// ---- how the deck moves while it still hangs together: the ripple from the blow, then a sag and a twist towards the hole
export const WAVE_V = 110; const ez = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, h1 = (x, z) => { const q = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return q - Math.floor(q); };
export const arrive = (x, z) => CONTACT + Math.max(0, Math.hypot(x - footMid[0], z - footMid[1]) - 6) / WAVE_V;
export function ripple(x, z, t) { const s = t - arrive(x, z); if (s <= 0) return 0; const d = (arrive(x, z) - CONTACT) * WAVE_V; return 0.36 * Math.exp(-d / 32) * Math.sin(s * 20) * (1 - Math.exp(-s * 18)) * Math.exp(-s * 2.8) * Math.min(1, Math.max(0, (z - Z1) / 20), Math.max(0, (Z0 - z) / 12)); }
export function sag(x, z, t) { if (t < 22.7) return 0; const S = 0.3 * ez(22.7, 23.05, t) + 0.8 * ez(23.05, 23.8, t) + 3.4 * ez(23.6, 24.5, t) + 1.4 * ez(24.5, 26, t), u = z > footMid[1] ? Math.max(0, (1 - z) / 22) : Math.max(0, (z + 104) / 32); return -S * Math.min(u * u, 1.6) * (z > footMid[1] ? 1 : 1.6) * (1 + (0.75 * x) / 11); }
// our own section gives way at its front end at 26 s, drops against its last hangers and hangs there, tilted into the gap
export const GIVE = 26.02; export function lurch(z, t) { const s = t - GIVE; if (s <= 0) return 0; const f = s < 0.36 ? (s / 0.36) ** 2 : 1 + 0.13 * Math.exp(-(s - 0.36) * 4) * Math.sin((s - 0.36) * 17); return -1.75 * f * Math.min(1.3, Math.max(0, (Z0 - z) / 20)); }
export const CRACK_V = 22, crackAt = (x, z) => CONTACT + 0.05 + Math.max(0, footDist(x, z) - 1) / CRACK_V;
export function deckPose(c, t) { // where a piece that has not let go yet is: [position, quaternion], or null at rest
  const [x, y, z] = c.c; if (t < CONTACT || (t < arrive(x, z) && t < 22.7)) return null; const own = c.t > 28, H = (a, b) => ripple(a, b, t) + sag(a, b, t) + (own ? lurch(b, t) : 0), e = 1.2, k = ez(0, 0.12, t - crackAt(x, z)), j = (n) => (h1(x + n, z - n) - 0.5) * k, gx = (H(x + e, z) - H(x - e, z)) / (2 * e) + j(1) * 0.022, gz = (H(x, z + e) - H(x, z - e)) / (2 * e) + j(2) * 0.022, q = [-gz / 2, 0, gx / 2, 1], L = Math.hypot(...q);
  return [[x, y + H(x, z) + j(3) * 0.07, z], q.map((v) => v / L)];
}
// the main cables still held near us, set swinging by the blow: sideways and up-and-down
export function swing(s, z, t) { const e = t - CONTACT - 0.2; if (e <= 0) return [0, 0]; const k = (Math.max(0, 70 - z) / 83) ** 1.5, a = Math.min(1, e * 3); return [s * 0.55 * k * a * Math.sin(3.3 * e) * Math.exp(-0.32 * e), 0.30 * k * a * Math.sin(7 * e) * Math.exp(-0.7 * e)]; }
// the road under a point that has not let go: ripple and sag together
export const deckY = (x, z, t) => ripple(x, z, t) + sag(x, z, t) + (z > -16 ? lurch(z, t) : 0);
// One car close to the foot is thrown up by the blow and comes down on us at SMASH, five seconds later. Free flight, nothing else.
export const SMASH = 27.72, FLUNG = { t0: 22.43 /* just after CONTACT, which is not loaded yet when this line runs */, turn: 3 * Math.PI - 0.75, axis: [0.86, 0.12, 0.49] };
export function flung(c, t, end) { // c: [x, y, z] of its middle on the road. end: where its middle is as it hits us
  const T = SMASH - FLUNG.t0, s = Math.max(0, t - FLUNG.t0), a = (FLUNG.turn * s) / T, v = [(end[0] - c[0]) / T, (end[1] - c[1]) / T + 4.905 * T, (end[2] - c[2]) / T], L = Math.hypot(...FLUNG.axis), n = Math.sin(a / 2) / L;
  return { p: [c[0] + v[0] * s, c[1] + v[1] * s - 4.905 * s * s, c[2] + v[2] * s], q: [FLUNG.axis[0] * n, FLUNG.axis[1] * n, FLUNG.axis[2] * n, Math.cos(a / 2)] };
}
// A car's own short hop as the ripple reaches it: each end leaves the road on its own clock, then the springs take the landing.
// i: the car's number. Returns height, pitch (nose up +), roll, sideways and forward slide, heading, spring squash (+ down).
export function hop(i, x, z, t) {
  const R = rand(1000 + i), d = Math.hypot(x - footMid[0], z - footMid[1]), t0 = arrive(x, z) + 0.07 * R(), h = (0.11 + 0.19 * R()) * Math.min(1, Math.max(0.55, 1 - (d - 45) / 110));
  const lag = (R() < 0.7 ? 1 : -1) * (0.025 + 0.035 * R()), T = 0.29 + 0.045 * R(), k = 0.55 + 0.45 * R(), rl = (R() - 0.5) * 0.10, sx = (R() - 0.5) * 0.22, sz = (R() - 0.5) * 0.26, yw = (R() - 0.5) * 0.06;
  const end = (delay, hh) => { const u = (t - t0 - delay) / T; return u > 0 && u < 1 ? 4 * hh * u * (1 - u) : 0; };
  const f = end(Math.max(0, -lag), lag > 0 ? h : h * k), r = end(Math.max(0, lag), lag > 0 ? h * k : h), u = Math.min(1, Math.max(0, (t - t0) / (T + Math.abs(lag)))), s = t - t0 - T - Math.abs(lag) / 2;
  const land = s > 0 ? Math.exp(-s * 6.5) * Math.sin(s * 19) : 0;
  return { y: (f + r) / 2, pitch: Math.atan((f - r) / 2.9) + 0.020 * land * (lag > 0 ? 1 : -1), roll: rl * 4 * u * (1 - u) + 0.3 * rl * land, dx: sx * u, dz: sz * u, yaw: yw * u,
    squash: s > 0 ? (0.05 + 0.20 * h) * Math.exp(-s * 6.5) * Math.sin(Math.min(s * 19, 1.5708) + Math.max(0, s * 19 - 1.5708)) : -0.045 * Math.sin(Math.PI * u) };
}
function clip(P, nx, nz, d, tag) { // keep nx*x + nz*z <= d. P: [[x, z, tag of the edge that starts here]]
  const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = nx * a[0] + nz * a[1] - d, db = nx * b[0] + nz * b[1] - d; if (da <= 0) { o.push(a); if (db > 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, tag]); } } else if (db <= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]]); } } return o;
}
const centroid = (P) => { let A = 0, x = 0, z = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c; }); return [x / (3 * A), z / (3 * A), Math.abs(A) / 2]; };
export function makeDeck({ seed = 5 } = {}) {
  const R = rand(seed), sites = [], gap = (x, z) => { const d = Math.max(0, footDist(x, z)); return Math.min(4.8, 1.05 + d * 0.085 + Math.max(0, d - 12) * 0.12); };
  for (let k = 0; k < 90000; k++) { const x = (R() * 2 - 1) * EDGE, z = Z1 + (Z0 - Z1) * R(), g = gap(x, z); if (sites.every((s) => (s[0] - x) ** 2 + (s[1] - z) ** 2 > g * g)) sites.push([x, z, 0]); }
  for (const s of [-1, 1]) for (let z = Z0 - 1.9; z > Z1; z -= 3.81) sites.push([s * (12.95 + (R() - 0.5) * 0.8), z + (R() - 0.5) * 0.9, s]);
  let cells; for (let it = 0; it < 2; it++) {
    cells = sites.map((s, i) => { const x0 = s[2] === 0 ? -EDGE : s[2] < 0 ? -OUT : EDGE, x1 = s[2] === 0 ? EDGE : s[2] < 0 ? -EDGE : OUT; let P = [[x0, Z1, -1], [x1, Z1, -2], [x1, Z0, -3], [x0, Z0, -4]];
      sites.map((q, j) => [j, q[2] === s[2] && j !== i ? (q[0] - s[0]) ** 2 + (q[1] - s[1]) ** 2 : 1e9]).filter((q) => q[1] < 400).sort((a, b) => a[1] - b[1]).slice(0, 26).forEach(([j]) => { const q = sites[j], nx = q[0] - s[0], nz = q[1] - s[1]; P = clip(P, nx, nz, (q[0] ** 2 + q[1] ** 2 - s[0] ** 2 - s[1] ** 2) / 2, j); }); return { P, side: s[2] }; });
    if (it === 0) cells.forEach((c, i) => { const m = centroid(c.P); if (sites[i][2] === 0) { sites[i][0] = m[0] * 0.6 + sites[i][0] * 0.4; sites[i][1] = m[1] * 0.6 + sites[i][1] * 0.4; } });
  }
  const f = (v) => +v.toFixed(4), out = cells.map(({ P, side }) => { const Q = P.filter((a, i) => { const b = P[(i + 1) % P.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-3; }), m = centroid(Q), top = side ? 0.2 : 0, bot = side ? -0.45 : -ROAD_T; return { side, top, bot, area: f(m[2]), c: [f(m[0]), (top + bot) / 2, f(m[1])], poly: Q.map((a) => [f(a[0]), f(a[1]), a[2]]), t: f(releaseAt(m[0], m[1], R())) }; });
  const bonds = []; out.forEach((c, i) => c.poly.forEach((a, k) => { const b = c.poly[(k + 1) % c.poly.length], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (a[2] > i && L > 0.12) bonds.push({ a: i, b: a[2], p: [(a[0] + b[0]) / 2, c.c[1], (a[1] + b[1]) / 2], len: L });
    if (c.side && a[2] < 0 && Math.abs(Math.abs(a[0]) - EDGE) < 1e-3 && Math.abs(Math.abs(b[0]) - EDGE) < 1e-3) out.forEach((q, j) => { if (q.side) return; q.poly.forEach((u, m) => { const v = q.poly[(m + 1) % q.poly.length]; if (Math.abs(u[0] - a[0]) > 1e-3 || Math.abs(v[0] - a[0]) > 1e-3) return; const lo = Math.max(Math.min(a[1], b[1]), Math.min(u[1], v[1])), hi = Math.min(Math.max(a[1], b[1]), Math.max(u[1], v[1])); if (hi - lo > 0.12) bonds.push({ a: i, b: j, p: [a[0], -0.2, (lo + hi) / 2], len: hi - lo }); }); }); }));
  return { cells: out, bonds };
}
export const inside = (P, x, z) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (Math.abs(c) < 1e-9) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
export const cellAt = (cells, x, z) => cells.findIndex((c) => Math.abs(c.c[0] - x) < 8 && Math.abs(c.c[2] - z) < 8 && inside(c.poly, x, z));

// ---- cables and hangers as chains of points
export const SNAP = { '-1': 22.52, 1: 22.58 }, BREAK = { '-1': -37.5, 1: -34 }, HOLD = -13;
export function makeRopes(cableY, CABLE_X, TOWER_Z, PANEL) {
  const ropes = []; for (const s of [-1, 1]) { const x = s * CABLE_X, B = BREAK[s], P = (z) => [x, cableY(z), z], near = [], far = []; for (let z = 70; z > HOLD + 0.1; z -= 4.15) near.push(P(z)); const n = Math.round((HOLD - B) / 1.75); const held = near.length; for (let i = 0; i <= n; i++) near.push(P(HOLD + ((B - HOLD) * i) / n));
    const m = Math.round((B - TOWER_Z) / 2.3); for (let i = 0; i <= m; i++) far.push(P(B + ((TOWER_Z - B) * i) / m)); ropes.push({ kind: 'near', s, r: 0.47, pts: near, held }, { kind: 'far', s, r: 0.47, pts: far, held: 0 });
    for (let z = 53.34; z > TOWER_Z + 6; z -= PANEL) { const k = Math.min(8, Math.max(3, Math.round(cableY(z) / 3.4))), top = cableY(z) - 0.2, bot = 0.4; ropes.push({ kind: 'hanger', s, z, r: 0.047, pts: Array.from({ length: k + 1 }, (_, i) => [x, top + ((bot - top) * i) / k, z]) }); } } return ropes;
}
