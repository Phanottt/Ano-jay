// The titan's legs: hand-set keys for hip, ankle and foot, solved to four bones per leg.
import * as THREE from 'three';
import { WATER } from '../shared/water.js';
import { HITS } from '../film/strike.js';
const V = (a) => new THREE.Vector3(...a);
export const SCALE = 130, REST = [[0.100, 0.850, -0.005], [0.140, 0.462, -0.022], [0.173, 0.080, -0.052], [0.205, 0.018, 0.058]];
const L1 = V(REST[0]).distanceTo(V(REST[1])) * SCALE, L2 = V(REST[1]).distanceTo(V(REST[2])) * SCALE;
export function keyed(K, t) { // [[t, [values]], ...] smooth through every key (Catmull-Rom on uneven times)
  if (t <= K[0][0]) return K[0][1]; const n = K.length - 1; if (t >= K[n][0]) return K[n][1]; let i = 0; while (t > K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, p = K[i - 1], q = K[i + 2];
  return a.map((v, k) => { const s = (b[k] - v) / h, m0 = K[i][2]?.stop || !p ? 0 : lim((v - p[1][k]) / (t0 - p[0]), s), m1 = K[i + 1][2]?.stop || !q ? 0 : lim((q[1][k] - b[k]) / (q[0] - t1), s), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m1; });
}
const lim = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));       // no overshoot
const basis = (down, fwd) => { const y = down.clone().normalize().negate(), x = new THREE.Vector3().crossVectors(y, fwd).normalize(), z = new THREE.Vector3().crossVectors(x, y); return new THREE.Matrix4().makeBasis(x, y, z); };
// side: 1 as modelled, -1 mirrored. yaw: where the body faces (0 = towards +z). foot: [yaw, pitch] relative
export function solve({ hip, ankle, yaw, foot = [0, 0], toe = 0, side, knee = 0 }) {
  const D = Math.PI / 180, J = REST.map(([x, y, z]) => new THREE.Vector3(x * side, y, z)), H = V(hip), A = V(ankle), d = A.clone().sub(H), len = Math.min(d.length(), (L1 + L2) * 0.9985); d.normalize(); const A2 = H.clone().addScaledVector(d, len);
  const f = new THREE.Vector3(Math.sin((yaw + knee) * D), 0.0, Math.cos((yaw + knee) * D)), pole = f.clone().addScaledVector(d, -f.dot(d)).normalize(), c = (L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), K = H.clone().addScaledVector(d, L1 * c).addScaledVector(pole, L1 * Math.sqrt(Math.max(0, 1 - c * c)));
  const q = (from, to, i, j) => { const F0 = new THREE.Vector3(0, 0, 1), R = basis(J[j].clone().sub(J[i]), F0), T = basis(to.clone().sub(from), pole.clone().multiplyScalar(0.999).addScaledVector(d, -1e-3)); return new THREE.Quaternion().setFromRotationMatrix(T.multiply(R.transpose())); };
  const q0 = q(H, K, 0, 1), q1 = q(K, A2, 1, 2), qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(foot[1] * D, (yaw + foot[0]) * D, 0, 'YXZ')), T = A2.clone().add(J[3].clone().sub(J[2]).multiplyScalar(SCALE).applyQuaternion(qf)), qt = qf.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), toe * D));
  const qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, yaw * D, 0, 'YXZ'));   // the body above the hip stays upright
  return { pos: [H, K, A2, T, H], quat: [q0, q1, qf, qt, qb], over: d.dot(A.clone().sub(H)) - len };
}
export const legUniforms = (side) => ({ uJ: { value: [...REST, REST[0]].map(V) }, uT: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) }, uQ: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4()) }, uSide: { value: side }, uScale: { value: SCALE } });
export function applyLeg(u, s) { s.pos.forEach((p, i) => u.uT.value[i].copy(p)); s.quat.forEach((q, i) => u.uQ.value[i].set(q.x, q.y, q.z, q.w)); }

// ---- the walk. Times in seconds; contact at 22.4 exactly.
export const YAW = -36, SOLE = 0.08566;                 // SOLE: ankle height over the lowest point of the sole, unscaled
const DOWN = [4.2, -54];                          // where the ankle comes down; from contact on it only sinks
const Y0 = SOLE * SCALE, BED = WATER - 3.5;         // BED: ankle height of a planted foot, well under the surface
const STOMP = { // the leg that breaks the bridge: planted, slow lift, a hang, then down in 0.4 s
  hip: [[13, [82, 77.5, -176]], [16, [68, 77.5, -150]], [17.6, [60, 78, -138]], [18.6, [58, 78, -136]], [20, [55, 77.5, -133]], [21.0, [49, 77.5, -129]], [21.45, [46, 77.5, -126]], [21.85, [42, 80, -123]], [22.15, [36, 84, -114]], [22.4, [21.5, 86, -97]], [22.7, [20, 81, -90]], [23.2, [18.5, 74, -86]], [24.2, [17.5, 72.5, -85]], [25.2, [16.5, 71.5, -84]], [28, [15.5, 69, -82]]],
  // from contact on the foot goes straight down: through the deck, into the water (sole at WATER 0.45 s later) and on to the bed of the bay
  ankle: [[13, [84, BED, -172]], [15.3, [70, BED + 6, -151]], [16.9, [56, BED, -126], { stop: 1 }], [19.6, [56, BED, -126], { stop: 1 }], [20.2, [52, 6, -114]], [20.65, [45, 34, -98]], [21.0, [35, 48, -77.5]], [21.25, [22.5, 49, -66]], [21.5, [14.5, 46.2, -60]], [21.72, [12.5, 46, -58.5]], [21.95, [10.5, 45, -57.6]], [22.12, [7.6, 39, -56.4]], [22.25, [5.6, 26.5, -55.2]], [22.4, [DOWN[0], Y0, DOWN[1]]], [22.46, [DOWN[0], Y0 - 2.4, DOWN[1]]], [22.56, [DOWN[0], Y0 - 5.4, DOWN[1]]], [22.7, [DOWN[0], Y0 - 10.6, DOWN[1]]], [22.85, [DOWN[0], Y0 - 17, DOWN[1]]], [23.05, [DOWN[0], Y0 - 24.6, DOWN[1]]], [23.3, [DOWN[0], Y0 - 29.8, DOWN[1]]], [23.7, [DOWN[0], Y0 - 31.4, DOWN[1]]], [25, [DOWN[0], Y0 - 32.2, DOWN[1]]], [28, [DOWN[0], Y0 - 33, DOWN[1]]]],
  foot: [[13, [0, 0, 0]], [19.7, [0, 0, 0]], [20.2, [0, 16, -10]], [20.6, [2, 17, -10]], [21.0, [3, 6, -2]], [21.15, [4, 9, -2]], [21.55, [4, 31, -8]], [21.9, [6, 28, -9]], [22.2, [20, 6, -6]], [22.36, [26, 0, 0]], [22.4, [26, 0, 0], { stop: 1 }], [22.8, [26, 2.5, 0]], [28, [26, 4, 0]]],
};
const STAND = { // takes one last step out from behind the other leg, then carries the weight
  hip: [[13, [92, 77.5, -196]], [16, [78, 77.5, -168]], [18, [67, 77.5, -150]], [19.6, [66, 73.5, -126]], [20.4, [67.5, 71.5, -119]], [21.6, [67, 72.5, -115]], [22.0, [63, 72.5, -111]], [22.4, [54, 71, -97]], [22.8, [46, 67, -84]], [23.4, [43, 65, -79]], [25.2, [41, 62, -77]], [28, [40, 58, -75]]],
  ankle: [[13, [96, BED, -198]], [15.45, [80, BED, -170], { stop: 1 }], [16.4, [80, BED, -170], { stop: 1 }], [18, [69, BED + 2, -147]], [18.8, [71.5, BED + 6, -127]], [19.6, [72, BED - 3.5, -113], { stop: 1 }], [22.35, [72, BED - 3.5, -113], { stop: 1 }], [23.2, [71.4, BED - 3, -112.4], { stop: 1 }], [28, [71.4, BED - 3, -112.4]]],
  foot: [[13, [6, 0, 0]], [18.0, [6, 6, 0]], [18.8, [6, 14, -6]], [19.6, [6, 0, 0], { stop: 1 }], [22.35, [6, 0, 0], { stop: 1 }], [23.2, [6, 6, -6], { stop: 1 }], [28, [6, 7, -7]]],
};
const VEIL = [[13, [2.6, 3.2]], [15.5, [1.7, 2.6]], [18, [0.92, 1.75]], [19.4, [0.85, 1.2]], [20.4, [0.75, 0.85]], [21.5, [0.52, 0.58]], [22.5, [0.42, 0.46]], [28, [0.42, 0.46]]];
// a slow breath of weight on the standing side while the other foot hangs in the air
const sway = (t) => { const k = Math.exp(-(((t - 21.4) / 1.0) ** 2)); const o = [0.7 * k * Math.sin(t * 2.1), 0.45 * k * Math.sin(t * 3.1 + 1), 0];
  for (const h of HITS) { const s = t - h.t; if (s > 0 && s < 3) { const e = h.push * Math.min(1, s * 12) * Math.exp(-s * 2.6) * Math.cos(s * 7); o[0] += h.dir[0] * e; o[1] -= 0.35 * Math.abs(e); o[2] += h.dir[2] * e; } } return o; };   // each missile makes it flinch
export function titanAt(t) {
  const s = sway(t), f = (L, side, knee) => { const [a, b, c] = keyed(L.foot, t); return solve({ hip: keyed(L.hip, t).map((v, i) => v + s[i]), ankle: keyed(L.ankle, t), yaw: YAW, foot: [a, b], toe: c, side, knee }); }, [v0, v1] = keyed(VEIL, t);
  return { stomp: f(STOMP, -1, 4), stand: f(STAND, 1, -4), veil: [v0, v1] };
}
// the mass both thighs grow out of, in the leg's own units: a pelvis that carries on up into the cloud
export function pelvis() {
  const P = [], N = [], I = [], m = 40, K = [[0.700, 0.004], [0.708, 0.045], [0.735, 0.085], [0.78, 0.125], [0.84, 0.158], [0.92, 0.172], [1.02, 0.160], [1.14, 0.150], [1.40, 0.175]];
  K.forEach(([y, r], i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i + 1)], s = -(b[1] - a[1]) / (b[0] - a[0]); for (let j = 0; j <= m; j++) { const t = (j / m) * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), L = Math.hypot(x, z / 0.72, s); P.push(x * r, y, z * r * 0.72); N.push(x / L, s / L, z / 0.72 / L); if (i && j < m) { const q = (i - 1) * (m + 1) + j; I.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); } } });
  const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', P, 3); A('normal', N, 3); A('aUv', new Array((P.length / 3) * 2).fill(0), 2); A('aInfo', new Array((P.length / 3) * 2).fill(0), 2); g.setIndex(I); return g;
}
// The scan is a calm human leg. Here it gets heavier muscle, cords and knots, and carries on above the hip into the cloud.
// The five toes on the rest foot: [web x, z], [nail x, z], half width
const TOES = [[[0.214, 0.092], [0.222, 0.1235], 0.0150], [[0.2338, 0.089], [0.2448, 0.1155], 0.0092], [[0.250, 0.083], [0.257, 0.1035], 0.0084], [[0.260, 0.072], [0.2645, 0.0885], 0.0074], [[0.265, 0.061], [0.268, 0.0725], 0.0062]];
// draws the toes apart
function toes(g) {
  const S = g.meta.stride, v = g.raw, n = g.meta.verts, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) { const o = i * S, x = v[o], y = v[o + 1], z = v[o + 2]; if (y > 0.05 || z < 0.05) continue;
    let best = null; for (const [a, b, w] of TOES) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), s = ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L), side = ((x - a[0]) * dz - (z - a[1]) * dx) / L, off = Math.abs(side) / w; if (s > -0.25 && off < 1.8 && (!best || off < best.off)) best = { s, side, off, w, ux: dz / L, uz: -dx / L, L }; }
    if (!best) continue; const { s, side, ux, uz } = best, k = 0.30 * sm(-0.05, 0.35, s); v[o] -= ux * side * k; v[o + 2] -= uz * side * k;
  }
}
export function roughen(g) {
  const S = g.meta.stride, v = g.raw, n = g.meta.verts, h3 = (x, y, z) => { let a = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0; a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const N = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map((q) => q * q * (3 - 2 * q)); let s = 0; for (let c = 0; c < 8; c++) { const a = c & 1, b = (c >> 1) & 1, d = c >> 2; s += h3(i + a, j + b, k + d) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2]); } return s; }, rg = (...p) => 1 - (N(...p) * 2 - 1) ** 2 * 1.4;
  const height = (x, y, z) => { const wx = x + 0.02 * N(x * 16, y * 9, z * 16 + 5), wz = z + 0.02 * N(x * 16 + 9, y * 9, z * 16), up = Math.min(1, Math.max(0, (y - 0.07) / 0.06)), kn = Math.exp(-(((y - 0.465) / 0.05) ** 2)), an = Math.exp(-(((y - 0.10) / 0.035) ** 2));
    return up * (0.0080 * (rg(wx * 21, y * 4.2, wz * 21) - 0.55) + 0.0022 * (rg(wx * 40 + 3, y * 8, wz * 40) - 0.55)) + 0.0030 * (kn + an) * (rg(wx * 34, y * 40 + 9 * N(x * 20, y * 6, z * 20), wz * 34) - 0.5) + 0.0014 * (N(x * 48, y * 40, z * 48) - 0.5) + (1 - up) * 0.0009 * (rg(wx * 60, y * 30, wz * 26) - 0.5); };
  for (let i = 0; i < n; i++) { const o = i * S, k = Math.min(1, Math.max(0, (v[o + 1] - 0.70) / 0.10)), w = k * k * (3 - 2 * k), dx = v[o] - 0.099, dz = v[o + 2] - 0.021, L = Math.hypot(dx / 0.092, dz / 0.092) || 1; // a plain, full thigh where the scan was cut off
    v[o] += (0.099 + dx / L - v[o]) * w; v[o + 2] += (0.021 + dz / L - v[o + 2]) * w; { const nx = dx, nz = dz, m = Math.hypot(nx, nz) || 1; v[o + 3] += (nx / m - v[o + 3]) * w; v[o + 4] *= 1 - w; v[o + 5] += (nz / m - v[o + 5]) * w; } }
  for (let i = 0; i < n; i++) { const o = i * S, x = v[o], y = v[o + 1], z = v[o + 2], h = height(x, y, z), e = 0.002, gx = (height(x + e, y, z) - h) / e, gy = (height(x, y + e, z) - h) / e, gz = (height(x, y, z + e) - h) / e, a = v[o + 3], b = v[o + 4], c = v[o + 5], d = gx * a + gy * b + gz * c; let nx = a - (gx - d * a) * 0.8, ny = b - (gy - d * b) * 0.8, nz = c - (gz - d * c) * 0.8; const L = Math.hypot(nx, ny, nz) || 1; v[o] = x + a * h; v[o + 1] = y + b * h; v[o + 2] = z + c * h; v[o + 3] = nx / L; v[o + 4] = ny / L; v[o + 5] = nz / L;
    if (y > 0.80) { const u = (y - 0.80) / 0.069; v[o + 1] = 0.80 + u * 0.52 + b * h; v[o] = 0.098 + (v[o] - 0.098) * (1 + 0.30 * u) - 0.02 * u; v[o + 2] = 0.021 + (v[o + 2] - 0.021) * (1 + 0.30 * u) - 0.02 * u; } }
  toes(g); g.attributes.position.data.needsUpdate = true; return g;
}

// where each leg stands in the water: [x, z, half width of the leg there (0 = it is above the surface), height of the sole]
export function wade(t) { const S = titanAt(t); return [S.stomp, S.stand].map((l) => { const [, K, A, T] = l.pos, k = Math.min(1, Math.max(0, (WATER - A.y) / (K.y - A.y))), sole = Math.min(A.y, T.y) - SOLE * SCALE * (T.y < A.y ? 0.25 : 1), inn = Math.min(1, Math.max(0, (WATER - sole) / 5)); return [A.x + (K.x - A.x) * k, A.z + (K.z - A.z) * k, 5.2 * inn, sole]; }); }
