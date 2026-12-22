// The titan's legs: hand-set keys for hip, ankle and foot, solved to four bones per leg.
import * as THREE from 'three';
const V = (a) => new THREE.Vector3(...a);
export const SCALE = 105, REST = [[0.100, 0.850, -0.005], [0.140, 0.462, -0.022], [0.173, 0.080, -0.052], [0.205, 0.018, 0.058]];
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
  return { pos: [H, K, A2, T], quat: [q0, q1, qf, qt] };
}
export const legUniforms = (side) => ({ uJ: { value: REST.map(V) }, uT: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uQ: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uSide: { value: side }, uScale: { value: SCALE } });
export function applyLeg(u, s) { s.pos.forEach((p, i) => u.uT.value[i].copy(p)); s.quat.forEach((q, i) => u.uQ.value[i].set(q.x, q.y, q.z, q.w)); }

// ---- the walk. Times in seconds; contact at 22.4 exactly.
const YAW = -36;
const STOMP = { // the leg that breaks the bridge
  hip: [[13, [66, 84, -128]], [16, [58, 83, -118]], [18, [51, 82, -109]], [20, [45, 82, -101]], [21.5, [37, 84, -92], { stop: 1 }], [22.0, [36, 85, -90], { stop: 1 }], [22.4, [27, 75, -80]], [22.8, [22, 69, -76]], [24, [18, 66, -73]], [28, [16, 65, -71]]],
  ankle: [[13, [60, 0, -124]], [16, [56, 1, -116]], [18, [52, 3, -106]], [20, [42, 12, -92]], [21.5, [12, 37, -62], { stop: 1 }], [22.0, [9, 40, -59], { stop: 1 }], [22.4, [1.0, 8.4, -49]], [22.55, [0.2, 4.5, -48]], [23, [-0.4, 1.5, -47.5]], [28, [-0.6, -3, -47]]],
  foot: [[13, [0, 0, 0]], [20, [0, 10, 0]], [21.5, [4, 34, -8]], [22.0, [4, 26, -10]], [22.3, [4, -4, -14]], [22.4, [4, 0, 0]], [23, [4, 5, -10]], [28, [4, 8, -12]]],
};
const STAND = {
  hip: [[13, [84, 84, -128]], [16, [76, 83, -118]], [18, [69, 82, -110]], [20, [63, 81, -104]], [22, [57, 80, -100]], [22.8, [46, 72, -92]], [28, [42, 69, -88]]],
  ankle: [[13, [82, 1, -128]], [16, [66, 2, -110]], [18, [60, 0, -104]], [28, [59, 0, -103]]], foot: [[13, [6, 0, 0]], [28, [6, 0, 0]]],
};
export function titanAt(t) { const f = (L, side, knee) => { const [a, b, c] = keyed(L.foot, t); return solve({ hip: keyed(L.hip, t), ankle: keyed(L.ankle, t), yaw: YAW, foot: [a, b], toe: c, side, knee }); }; return { stomp: f(STOMP, -1, 4), stand: f(STAND, 1, -4), veil: keyed([[13, [2.6]], [15.5, [1.7]], [18, [1.12]], [20, [0.95]], [21.5, [0.85]], [22.5, [0.6]], [28, [0.55]]], t)[0] }; }
