// The first 9.4 seconds: our car, its door, the driver's eye and hands. Everything is keyed in seconds.
// Car space: origin on the road under the car, x right, y up, -z ahead (as in assets/ourcar.py).
import * as THREE from 'three';
export const OUT = 9.4, PARK = [-1.8, 0, 5.6], SEAT = [-0.35, 1.14, 0.13], HINGE = [-0.885, 0, -0.865];
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, D = Math.PI / 180;
// creep at walking pace, then brake to a stop at 3.0 s. z: metres still to go
const V0 = 1.45, B0 = 1.75, B1 = 3.0;
export const togo = (t, b0 = B0, b1 = B1) => { const T = b1 - b0; if (t >= b1) return 0; if (t > b0) { const u = (b1 - t) / T; return V0 * T * u * u * u * (1 - u / 2) * 1; } return V0 * T * 0.5 + V0 * (b0 - t); };
export const drive = (t) => { const k = 1 - ease(1.6, 2.9, t); return { z: togo(t), x: 0.10 * Math.sin(t * 0.95 - 0.4) * k, yaw: 0.8 * Math.cos(t * 0.95 - 0.4) * k }; };
export const speed = (t) => (togo(t - 0.02) - togo(t + 0.02)) / 0.04;
// distant steps we feel before we see anything: [second, weight]. The big ones stay in timeline.js
export const THUDS = [[3.0, 0.10], [4.5, 0.30], [6.8, 0.20], [8.4, 0.22], [10.0, 0.24], [11.6, 0.27]];
const ring = (t, f, k, p = 0) => THUDS.reduce((s, [t0, a]) => { const q = t - t0; return q > 0 ? s + a * Math.min(1, q * 18) * Math.exp(-q * k) * Math.sin(q * f + p) : s; }, 0);
// nose down while braking, one rebound when it stops, a shiver at each thud
export const ourCar = (t) => { const d = drive(t), s = t - B1, dive = -0.75 * ease(B0, B0 + 0.5, t) * (s < 0 ? 1 : Math.exp(-s * 4.2) * Math.cos(s * 9)), hum = 0.02 * Math.sin(t * 31) * (1 - ease(2.6, 3, t)); return { pos: [PARK[0] + d.x, 0.010 * ring(t, 34, 5), PARK[2] + d.z], quat: new THREE.Quaternion().setFromEuler(new THREE.Euler((dive + hum + 0.35 * ring(t, 26, 5)) * D, -d.yaw * D, 0, 'YXZ')) }; };
export const place = (car, p) => new THREE.Vector3(...(Array.isArray(p) ? p : p.toArray())).applyQuaternion(car.quat).add(new THREE.Vector3(...car.pos));
export const doorAngle = (t) => { const s = t - 6.95; return t < 5.82 ? 0 : 3 * ease(5.82, 5.92, t) + 45 * ease(5.95, 6.62, t) + 11 * ease(6.35, 6.95, t) + (s > 0 ? 1.8 * Math.exp(-s * 3.5) * Math.sin(s * 11) : 0) + 1.2 * ring(t, 19, 3); };
export const doorQuat = (t) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -doorAngle(t) * D);
export const onDoor = (t, p) => new THREE.Vector3(p[0] - HINGE[0], p[1], p[2] - HINGE[2]).applyQuaternion(doorQuat(t)).add(new THREE.Vector3(...HINGE));

// ---- the eye. World keys once the car has stopped: [s, [x, y, z, yaw (right +), pitch (up +), roll]]
const E = [PARK[0] + SEAT[0], SEAT[1], PARK[2] + SEAT[2]];
const KEYS = [
  [0, [...E, 3, -7.5, 0]], [4.62, [...E, 3, -7, 0], 1], [5.10, [E[0] + 0.03, 1.10, E[2] - 0.24, 5, 19, 0]], [5.32, [E[0] + 0.03, 1.10, E[2] - 0.24, 3, 20, 0]],      // lean forward, look up
  [5.76, [E[0] + 0.02, 1.14, E[2] - 0.04, -45, -24, 0]], [6.1, [E[0] + 0.01, 1.13, E[2], -55, -20, -1]], [6.5, [E[0] - 0.05, 1.10, E[2] - 0.02, -57, -13, -3]],      // the latch, the door
  [6.82, [E[0] - 0.38, 1.02, E[2] - 0.24, -50, -13, -7]], [7.08, [E[0] - 0.86, 1.07, E[2] - 0.14, -36, -13, -4]], [7.34, [E[0] - 1.50, 1.36, E[2] + 0.04, -10, -11, 0]],  // under the frame, up on our feet
  [7.62, [-4.06, 1.57, 5.08, 22, -10, 1]], [7.98, [-3.84, 1.62, 4.02, 50, -12, 1]], [8.32, [-3.26, 1.63, 2.98, 82, -16, 1]], [8.62, [-2.44, 1.63, 2.32, 96, -17, 0]], [8.94, [-1.40, 1.60, 2.12, 70, -12, -1]], [9.20, [-0.50, 1.57, 2.05, 34, -9, 0]],
];
// Hermite through the keys, arriving at the approved view with its own place and speed (end = [value, change per second])
export function eyePath(t, end) {
  const K = [...KEYS, [OUT, end[0]]], n = K.length - 1; if (t <= K[0][0]) return K[0][1]; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++;
  const tan = (j, k) => { if (j === 0 || K[j][2]) return 0; if (j === n) return end[1][k]; const [a, p] = K[j - 1], [b, q] = K[j], [c, r] = K[j + 1], s0 = (q[k] - p[k]) / (b - a), s1 = (r[k] - q[k]) / (c - b), m = (s0 * (c - b) + s1 * (b - a)) / (c - a), lim = 3 * Math.min(Math.abs(s0), Math.abs(s1)); return s0 * s1 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), lim); };
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u; return a.map((v, k) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * tan(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * tan(i + 1, k));
}
// steps: quick at first, easing into the pace the approved shot walks at (11 radians a second from 8.7 s)
const phase = (t) => 11 * (t - 8.7) - 1.5 * Math.max(0, OUT - t) ** 2;
export const steps = (t) => { const w = ease(7.25, 7.6, t); return { y: 0.035 * w * Math.sin(phase(t)), roll: 0.8 * w * Math.sin(phase(t) / 2) }; };
export const footfalls = () => { const o = []; for (let t = 7.2; t < 10.3; t += 0.002) if (Math.sin(phase(t)) > Math.sin(phase(t - 0.002)) !== Math.sin(phase(t + 0.002)) > Math.sin(phase(t)) && Math.sin(phase(t)) < 0) o.push(+t.toFixed(3)); return o; };
export function carEye(t, end) {
  const [x, y, z, yaw, pitch, roll] = eyePath(t, end), car = ourCar(t), sit = 1 - ease(6.5, 7.1, t), p = place(car, [x - PARK[0], y, z - PARK[2]]), k = sit, br = t - B1, w = steps(t), n = (f, q) => Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 1.73 + q * 2.1) * 0.4;
  const lurch = ease(B0, B0 + 0.55, t) * (br < 0 ? 1 : Math.exp(-br * 5) * Math.cos(br * 8)), eye = [x * (1 - k) + p.x * k, y * (1 - k) + p.y * k + w.y, z * (1 - k) + p.z * k - 0.035 * lurch * k]; eye[1] += 0.006 * ring(t, 24, 4) + 0.002 * n(2.1, 0) * k; if (t < 3) eye[1] += 0.0012 * n(17, 1);
  const d = drive(t), still = 1 - ease(8.9, OUT, t); return { eye, yaw: yaw + d.yaw + 0.5 * n(0.7, 2) * k + 0.4 * ring(t, 17, 3.4) * still, pitch: pitch - 1.6 * lurch * k + 0.25 * n(0.9, 1) * k + 1.3 * ring(t, 21, 3.6) * still, roll: roll + w.roll + 0.3 * n(0.6, 4) * k + 0.6 * ring(t, 13, 3) * still, fov: 60 - 2 * ease(7.3, 9.2, t) };
}

// ---- small things that move
const G0 = 9.4; // the charm: a pendulum pushed by the brakes and by the ground
export const charm = (t) => { const s = t - B1, b = s > 0 ? 0.16 * Math.exp(-s * 0.75) * Math.sin(s * G0 + 1.2) : 0.15 * ease(B0, B0 + 0.45, t); return [b * -1 + 0.55 * ring(t, G0, 0.6) + 0.02 * Math.sin(t * 5.1), 0.05 * Math.sin(t * 8.3) * Math.exp(-Math.max(0, t - 2) * 0.5) + 0.85 * ring(t, G0 * 0.985, 0.55, 0.4)]; };
export const mirrorShake = (t) => [0.05 * ring(t, 52, 4.5), 0.07 * ring(t, 47, 4.2, 1), 0.03 * ring(t, 60, 5)];
export const WIPE = 1.5; export const wiper = (t) => 0.06 + 1.72 * (0.5 - 0.5 * Math.cos(((t % WIPE) / WIPE) * Math.PI * 2));
// the last two thuds, for rings on the coffee: [age, weight, age, weight]
export const ripples = (t, list = THUDS) => { const q = list.filter(([a]) => a <= t).slice(-2); while (q.length < 2) q.unshift([-99, 0]); return q.flatMap(([a, w]) => [t - a, w]); };

// ---- hands. Each is a grip in car space: middle of the grip, and the axes thumb, fingers, palm
export const WHEEL = [-0.35, 0.812, -0.462], WQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, 0)), RIM = 0.190;
const V = (...a) => new THREE.Vector3(...a);
const quatOf = (x, y, z) => { const m = new THREE.Matrix4().makeBasis(x, y, z), f = m.determinant() < 0 ? -1 : 1; if (f < 0) m.makeBasis(x.clone().negate(), y, z); return [new THREE.Quaternion().setFromRotationMatrix(m), f]; };
function onRim(t, side, deg) {
  const a = (deg - wheelTurn(t) * 0) * D, rad = V(Math.cos(a), Math.sin(a), 0), tan = V(-Math.sin(a), Math.cos(a), 0).multiplyScalar(side), roll = -0.62, inw = rad.clone().negate(), away = V(0, 0, -1), y = away.clone().multiplyScalar(Math.cos(roll)).addScaledVector(inw, Math.sin(roll)), z = inw.clone().multiplyScalar(Math.cos(roll)).addScaledVector(away, -Math.sin(roll)), q = WQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), wheelTurn(t))), [h] = quatOf(tan, y, z);
  return { p: rad.multiplyScalar(RIM).applyQuaternion(q).add(V(...WHEEL)), q: q.clone().multiply(h) };
}
export const wheelTurn = (t) => (0.05 * Math.cos(t * 0.95 - 0.4) + 0.025 * Math.sin(t * 2.3)) * (1 - ease(2.2, 3.1, t)) + 0.012 * ring(t, 40, 5);
const DOWN = quatOf(V(0.12, 0.10, -1).normalize(), V(-1, 0.10, -0.11).normalize(), V(0, -1, 0))[0], LATCH = [-0.632, 0.822, -0.452], PULL = [-0.630, 0.744, -0.335];
const tap = (t, a, b, f, o) => { if (t < a || t > b) return 0; const u = ((t - a) * f + o) % 1; return Math.sin(Math.PI * Math.min(1, u / 0.62)) ** 1.4 * ease(a, a + 0.15, t) * (1 - ease(b - 0.2, b, t)); };
// -> [{p, q, flip, lift: [index, middle, open], elbow}] in car space
export function hands(t, eye) {
  const L = onRim(t, -1, 146), R = onRim(t, 1, 37), dq = doorQuat(t), latch = { p: onDoor(t, LATCH), q: dq.clone().multiply(DOWN) }, pull = { p: onDoor(t, PULL), q: dq.clone().multiply(DOWN) }, a = ease(5.38, 5.76, t), b = ease(5.90, 6.10, t), c = ease(6.62, 6.95, t), mix = (A, B, k, up = 0) => ({ p: A.p.clone().lerp(B.p, k).add(V(0.05 * up * Math.sin(k * Math.PI), up * Math.sin(k * Math.PI) * 0.06, 0)), q: A.q.clone().slerp(B.q, k) });
  let l = mix(mix(L, latch, a, 1), pull, b); l = mix(l, { p: V(eye[0] - 0.42, eye[1] - 0.50, eye[2] - 0.12), q: l.q }, c); const r = mix(R, { p: V(-0.12, 0.62, -0.12), q: R.q }, ease(6.35, 6.8, t), 0), still = 1 - ease(4.4, 4.6, t);
  const body = V(eye[0], eye[1], eye[2]), sh = [body.clone().add(V(-0.19, -0.25, 0.10)), body.clone().add(V(0.19, -0.25, 0.10))];
  const open = Math.sin(Math.PI * a) ** 1.2 * 0.9 + Math.sin(Math.PI * b) * 0.55 + c * 0.7;
  return [{ ...l, flip: -1, lift: [0.55 * tap(t, 0.5, 2.0, 1.7, 0.5) * still, 0, Math.min(1, open)], shoulder: sh[0] }, { ...r, flip: 1, lift: [tap(t, 0.35, 2.75, 2.35, 0) * still + 0.8 * tap(t, 3.45, 4.5, 2.35, 0), tap(t, 0.35, 2.75, 2.35, 0.22) * still * 0.9 + 0.7 * tap(t, 3.45, 4.5, 2.35, 0.22), ease(6.35, 6.6, t) * 0.8], shoulder: sh[1] }];
}
// the wrist and elbow as modelled, in hand space
export const WRIST = [-0.0138, -0.0926, -0.0200], FORE = [-0.0566 + 0.0138, -0.3084 + 0.0926, 0.0330 + 0.0200], LF = Math.hypot(...FORE), LU = 0.29;
// how the forearm turns at the wrist so that it points at an elbow the shoulder can reach
export function forearm(h) {
  const w = V(...WRIST); w.x *= h.flip; w.applyQuaternion(h.q).add(h.p); const d = h.shoulder.clone().sub(w), len = Math.min(d.length(), (LF + LU) * 0.995), dir = d.clone().normalize(), c = (LF * LF + len * len - LU * LU) / (2 * LF * len), pole = V(h.flip * 0.55, -1, 0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const e = dir.multiplyScalar(c).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - c * c))), loc = e.applyQuaternion(h.q.clone().invert()); loc.x *= h.flip; const f0 = V(...FORE).normalize(), q = new THREE.Quaternion().setFromUnitVectors(f0, loc.normalize()), ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))), max = 62 * D; return ang > max ? new THREE.Quaternion().slerp(q, max / ang) : q;
}
