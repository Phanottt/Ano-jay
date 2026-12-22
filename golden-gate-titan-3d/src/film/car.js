// The first 11 seconds: our car, its door, the driver's eye and hands. Everything is keyed in seconds.
// Car space: origin on the road under the car, x right, y up, -z ahead (as in assets/ourcar.py).
import * as THREE from 'three';
export const OUT = 11, PARK = [-1.60, 0, 2.95], SEAT = [-0.35, 1.14, 0.13], HINGE = [-0.885, 0, -0.865];
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, D = Math.PI / 180;
// creep at walking pace, then brake to a stop at 3.0 s. z: metres still to go
// the queue has stood still since long before we wake: V0 (m/s) is how fast it creeps
const V0 = 0, B0 = 1.75, B1 = 3.0;
export const togo = (t, b0 = B0, b1 = B1) => { const T = b1 - b0; if (t >= b1) return 0; if (t > b0) { const u = (b1 - t) / T; return V0 * T * u * u * u * (1 - u / 2) * 1; } return V0 * T * 0.5 + V0 * (b0 - t); };
export const drive = (t) => { const k = 0 * t; return { z: togo(t), x: 0.10 * Math.sin(t * 0.95 - 0.4) * k, yaw: 0.8 * Math.cos(t * 0.95 - 0.4) * k }; };
export const speed = (t) => (togo(t - 0.02) - togo(t + 0.02)) / 0.04;
// distant steps we feel before we see anything: [second, weight]. The big ones stay in timeline.js
export const THUDS = [[3.0, 0.10], [3.95, 0.30], [6.8, 0.20], [8.4, 0.22], [10.0, 0.24], [11.6, 0.27]];
const ring = (t, f, k, p = 0) => THUDS.reduce((s, [t0, a]) => { const q = t - t0; return q > 0 ? s + a * Math.min(1, q * 18) * Math.exp(-q * k) * Math.sin(q * f + p) : s; }, 0);
// nose down while braking, one rebound when it stops, a shiver at each thud
export const ourCar = (t) => { const d = drive(t), s = t - B1, dive = 0 * ease(B0, B0 + 0.5, t) * (s < 0 ? 1 : Math.exp(-s * 4.2) * Math.cos(s * 9)), hum = 0.006 * Math.sin(t * 31) * (1 - ease(2.6, 3, t)); return { pos: [PARK[0] + d.x, 0.010 * ring(t, 34, 5), PARK[2] + d.z], quat: new THREE.Quaternion().setFromEuler(new THREE.Euler((dive + hum + 0.35 * ring(t, 26, 5)) * D, -d.yaw * D, 0, 'YXZ')) }; };
export const place = (car, p) => new THREE.Vector3(...(Array.isArray(p) ? p : p.toArray())).applyQuaternion(car.quat).add(new THREE.Vector3(...car.pos));
export const doorAngle = (t) => { const s = t - 6.55; return t < 5.70 ? 0 : 3 * ease(5.70, 5.80, t) + 40 * ease(5.82, 6.34, t) + 7 * ease(6.15, 6.55, t) - 24 * ease(6.74, 7.55, t) + (s > 0 ? 1.8 * Math.exp(-s * 3.5) * Math.sin(s * 11) : 0) + 1.2 * ring(t, 19, 3); };
export const doorQuat = (t) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -doorAngle(t) * D);
export const onDoor = (t, p) => new THREE.Vector3(p[0] - HINGE[0], p[1], p[2] - HINGE[2]).applyQuaternion(doorQuat(t)).add(new THREE.Vector3(...HINGE));

// ---- the eye. World keys once the car has stopped: [s, [x, y, z, yaw (right +), pitch (up +), roll]]
const E = [PARK[0] + SEAT[0], SEAT[1], PARK[2] + SEAT[2]];
const KEYS = [
  // asleep with the chin on the chest and the head against the door side; it jerks up, sinks a little, then we sit up and look at the queue
  [-3, [E[0] - 0.05, 1.045, E[2] - 0.10, -9, -37, -13], 1], [-2.05, [E[0] - 0.05, 1.045, E[2] - 0.10, -9, -36, -13], 1], [-1.45, [E[0] - 0.03, 1.09, E[2] - 0.05, -3, -19, -6]], [-1.1, [E[0] - 0.02, 1.10, E[2] - 0.04, 0, -17, -5]], [-0.45, [...E, 4, -5, 0], 1],
  // along the queue to the right, back, and down at the wheel as the hand comes down on it
  [0.35, [...E, 15, -4.5, 1.2], 1], [0.72, [...E, 13, -5, 1]], [1.30, [E[0], E[1] - 0.006, E[2] - 0.01, 2, -9.5, 0], 1], [2.2, [E[0], E[1] - 0.012, E[2] + 0.015, -5, -5, -1.2], 1], [3.0, [...E, 3, -7, 0]], [3.98, [...E, 3, -7, 0], 1], [4.58, [E[0] + 0.03, 1.11, E[2] - 0.16, 4, 16, 0], 1], [4.88, [E[0] + 0.03, 1.11, E[2] - 0.16, 4, 16, 0], 1],      // look up over 0.6 s, hold 0.3 s
  [5.48, [E[0] + 0.02, 1.13, E[2] - 0.04, -50, -23, 0], 1], [5.66, [E[0] + 0.01, 1.13, E[2] - 0.03, -51, -21, -0.5]],      // turn to the latch over 0.6 s
  [5.98, [E[0] - 0.22, 1.05, E[2] - 0.07, -50, -14, -4]], [6.28, [E[0] - 0.62, 1.05, E[2] + 0.04, -37, -12, -4]],      // lean, duck under the frame, rise
  [6.55, [0, 1.27, 0, -20, -10, -2]], [7.15, [0, 1.60, 0, 6, -9, 0]], [7.60, [0, 1.655, 0, 28, -13, 0]], [8.45, [0, 1.665, 0, 56, -23, 0]], [8.95, [0, 1.67, 0, 53, -17, 0]], [9.70, [0, 1.68, 0, 25, -7, 0]], [10.35, [0, 1.69, 0, -4, -3, 0]],
];
// the walk: round the open door, past the headlight, across the front of the car to the yellow lines. Placed by distance, so the pace is a plain curve
export const WALK = [6.55, OUT], ROUTE = [[E[0] - 1.00, E[2] + 0.30], [-3.31, 3.25], [-3.45, 2.72], [-3.06, 1.15], [-2.49, 0.21], [-1.35, 0.04], [0, 0]];
const pace = (t) => (0.72 + 0.28 * ease(WALK[0], WALK[0] + 0.5, t)) * (1 - ease(10.5, OUT, t));
const TRACK = (() => { const P = ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); c.arcLengthDivisions = 800; const L = c.getLength(), n = 2000, h = (WALK[1] - WALK[0]) / n, S = [0]; for (let i = 0; i < n; i++) S.push(S[i] + pace(WALK[0] + (i + 0.5) * h) * h); return { c, L, S, h, n, V: L / S[n] }; })();
export const topSpeed = TRACK.V;
export const walked = (t) => { const u = Math.min(TRACK.n, Math.max(0, (t - WALK[0]) / TRACK.h)), i = Math.min(TRACK.n - 1, Math.floor(u)); return (TRACK.S[i] + (TRACK.S[i + 1] - TRACK.S[i]) * (u - i)) * TRACK.V; };
const at = (s) => TRACK.c.getPointAt(Math.min(1, Math.max(0, s / TRACK.L))), setOff = (() => { const d = at(0.01).sub(at(0)).multiplyScalar(100 * pace(WALK[0]) * TRACK.V); return { 0: d.x, 2: d.z }; })();
// Hermite through the keys, arriving at the approved view with its own place and speed (end = [value, change per second])
export function eyePath(t, end) {
  const go = at(0), K = [...KEYS.map((k) => (k[0] === WALK[0] ? [k[0], [go.x, k[1][1], go.z, ...k[1].slice(3)], setOff] : k)), [OUT, end[0]]], n = K.length - 1; if (t <= K[0][0]) return K[0][1]; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++;
  const tan = (j, k) => { if (j === 0 || K[j][2] === 1) return 0; if (K[j][2]?.[k] !== undefined) return K[j][2][k]; if (j === n) return end[1][k]; const [a, p] = K[j - 1], [b, q] = K[j], [c, r] = K[j + 1], s0 = (q[k] - p[k]) / (b - a), s1 = (r[k] - q[k]) / (c - b), m = (s0 * (c - b) + s1 * (b - a)) / (c - a), lim = 3 * Math.min(Math.abs(s0), Math.abs(s1)); return s0 * s1 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), lim); };
  const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u, o = a.map((v, k) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * tan(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * tan(i + 1, k));
  if (t > WALK[0]) { const p = at(walked(t)); o[0] = p.x; o[2] = p.z; } return o;
}
// a soft bob, lowest as each heel lands, that grows and dies with the pace: one step every 0.74 m
export const STRIDE = 0.74, footfalls = () => { const o = [6.25, 6.6]; for (let t = WALK[0], k = Math.ceil(walked(t) / STRIDE + 0.25); t < OUT; t += 0.002) if (walked(t) / STRIDE >= k) { o.push(+t.toFixed(3)); k++; } return o; };
export const steps = (t) => { const w = ease(WALK[0], WALK[0] + 0.6, t) * pace(t), p = (walked(t) / STRIDE) * Math.PI * 2; return { y: -0.017 * w * Math.cos(p), side: 0.012 * w * Math.sin(p / 2), roll: 0.35 * w * Math.sin(p / 2) }; };
export function carEye(t, end) {
  const [x, y, z, yaw, pitch, roll] = eyePath(t, end), car = ourCar(t), sit = 1 - ease(5.85, 6.5, t), p = place(car, [x - PARK[0], y, z - PARK[2]]), k = sit, br = t - B1, w = steps(t), n = (f, q) => Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 1.73 + q * 2.1) * 0.4;
  const lurch = 0 * ease(B0, B0 + 0.55, t) * (br < 0 ? 1 : Math.exp(-br * 5) * Math.cos(br * 8)), side = [Math.cos(yaw * D) * w.side, Math.sin(yaw * D) * w.side], eye = [x * (1 - k) + p.x * k + side[0], y * (1 - k) + p.y * k + w.y, z * (1 - k) + p.z * k - 0.035 * lurch * k + side[1]]; eye[1] += 0.006 * ring(t, 24, 4) + 0.002 * n(2.1, 0) * k; if (t < 3) eye[1] += 0.0012 * n(17, 1);
  const d = drive(t), still = 1 - ease(8.9, OUT, t); return { eye, yaw: yaw + d.yaw + 0.5 * n(0.7, 2) * k + 0.4 * ring(t, 17, 3.4) * still, pitch: pitch - 1.6 * lurch * k + 0.25 * n(0.9, 1) * k + 1.3 * ring(t, 21, 3.6) * still, roll: roll + w.roll + 0.3 * n(0.6, 4) * k + 0.6 * ring(t, 13, 3) * still, fov: 60 - 2 * ease(7.3, 9.2, t) };
}

// ---- waking up. How far the eyes are open: a crack, shut again, open, two quick blinks to clear them; 0 is black
const LID = [[-3, 0], [-2.55, 0], [-2.25, 0.20], [-2.05, 0.16], [-1.88, 0], [-1.74, 0], [-1.42, 0.62], [-1.24, 0.70], [-1.15, 0.06], [-1.09, 0.06], [-0.92, 0.90], [-0.62, 1], [-0.55, 0.10], [-0.51, 0.10], [-0.36, 1]];
export const lids = (t) => { if (t >= LID.at(-1)[0]) return 1; let i = 0; while (t > LID[i + 1][0]) i++; const [a, u] = LID[i], [b, v] = LID[i + 1]; return u + (v - u) * ease(a, b, t); };
export const BLACK = 27.72;      // the smash: black from this moment to the end, and on into the closed eyes of the start

// ---- small things that move
const G0 = 9.4; // the charm: a pendulum pushed by the brakes and by the ground
export const charm = (t) => { const s = t - B1, h = t - SLAP, b = h > 0 ? 0.05 * Math.exp(-h * 1.1) * Math.sin(h * G0) : 0; void s; return [b * -1 + 0.55 * ring(t, G0, 0.6) + 0.02 * Math.sin(t * 5.1), 0.05 * Math.sin(t * 8.3) * Math.exp(-Math.max(0, t - 2) * 0.5) + 0.85 * ring(t, G0 * 0.985, 0.55, 0.4)]; };
export const mirrorShake = (t) => [0.05 * ring(t, 52, 4.5), 0.07 * ring(t, 47, 4.2, 1), 0.03 * ring(t, 60, 5)];
export const WIPE = 1.5; export const wiper = (t) => 0.06 + 1.72 * (0.5 - 0.5 * Math.cos(((t % WIPE) / WIPE) * Math.PI * 2));
// the last two thuds, for rings on the coffee: [age, weight, age, weight]
export const ripples = (t, list = THUDS) => { const q = list.filter(([a]) => a <= t).slice(-2); while (q.length < 2) q.unshift([-99, 0]); return q.flatMap(([a, w]) => [t - a, w]); };

// the palm on the wheel, once, on "gonna take"
export const SLAP = 1.24; const slapAt = (t) => { const s = t - SLAP; return s > 0 ? Math.exp(-s * 9) * Math.sin(s * 40) : 0; };
// ---- hands. Each is a grip in car space: middle of the grip, and the axes thumb, fingers, palm
export const WHEEL = [-0.35, 0.812, -0.462], WQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, 0)), RIM = 0.190;
const V = (...a) => new THREE.Vector3(...a);
const quatOf = (x, y, z) => { const m = new THREE.Matrix4().makeBasis(x, y, z), f = m.determinant() < 0 ? -1 : 1; if (f < 0) m.makeBasis(x.clone().negate(), y, z); return [new THREE.Quaternion().setFromRotationMatrix(m), f]; };
function onRim(t, side, deg) {
  const a = (deg - wheelTurn(t) * 0) * D, rad = V(Math.cos(a), Math.sin(a), 0), tan = V(-Math.sin(a), Math.cos(a), 0).multiplyScalar(side), roll = -0.62, inw = rad.clone().negate(), away = V(0, 0, -1), y = away.clone().multiplyScalar(Math.cos(roll)).addScaledVector(inw, Math.sin(roll)), z = inw.clone().multiplyScalar(Math.cos(roll)).addScaledVector(away, -Math.sin(roll)), q = WQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), wheelTurn(t))), [h] = quatOf(tan, y, z);
  return { p: rad.multiplyScalar(RIM).applyQuaternion(q).add(V(...WHEEL)), q: q.clone().multiply(h) };
}
export const wheelTurn = (t) => 0.012 * ring(t, 40, 5) + 0.02 * slapAt(t);
const DOWN = quatOf(V(0.12, 0.10, -1).normalize(), V(-1, 0.10, -0.11).normalize(), V(0, -1, 0))[0], LATCH = [-0.632, 0.822, -0.452], PUSH = [-0.602, 0.775, -0.235], FLAT = quatOf(V(-0.10, -0.55, -0.83).normalize(), V(-0.12, 0.83, -0.54).normalize(), V(-1, -0.06, 0.05).normalize())[0];
const tap = (t, a, b, f, o) => { if (t < a || t > b) return 0; const u = ((t - a) * f + o) % 1; return Math.sin(Math.PI * Math.min(1, u / 0.62)) ** 1.4 * ease(a, a + 0.15, t) * (1 - ease(b - 0.2, b, t)); };
// -> [{p, q, flip, lift: [index, middle, open], elbow}] in car space
export function hands(t, eye) {
  const L = onRim(t, -1, 146), R = onRim(t, 1, 37), dq = doorQuat(t), tug = ease(5.56, 5.74, t) * (1 - ease(5.80, 5.88, t)), latch = { p: onDoor(t, [LATCH[0] + 0.022 * tug, LATCH[1], LATCH[2] + 0.004 * tug]), q: dq.clone().multiply(DOWN) }, push = { p: onDoor(t, PUSH), q: dq.clone().multiply(FLAT) }, a = ease(5.02, 5.48, t), b = ease(5.76, 5.92, t), c = ease(6.26, 6.54, t), mix = (A, B, k, up = 0) => ({ p: A.p.clone().lerp(B.p, k).add(V(0.05 * up * Math.sin(k * Math.PI), up * Math.sin(k * Math.PI) * 0.06, 0)), q: A.q.clone().slerp(B.q, k) });
  const up = ease(-1.55, -0.75, t), lift = ease(SLAP - 0.42, SLAP - 0.12, t) * (1 - ease(SLAP - 0.10, SLAP, t)), LAP = [{ p: V(-0.485, 0.640, -0.175), q: L.q }, { p: V(-0.215, 0.635, -0.165), q: R.q }]; Object.assign(L, mix(LAP[0], L, up, 0.5)); Object.assign(R, mix(LAP[1], R, ease(-1.40, -0.62, t), 0.5)); R.p.add(V(0, 0.105 * lift, 0.035 * lift)); R.lifted = lift;
  let l = mix(mix(L, latch, a, 1), push, b); l = mix(l, { p: V(eye[0] - 0.42, eye[1] - 0.50, eye[2] - 0.12), q: l.q }, c); const r = mix(R, { p: V(-0.12, 0.62, -0.12), q: R.q }, ease(5.80, 6.14, t), 0), still = 1 - ease(3.85, 4.0, t);
  const body = V(eye[0], eye[1], eye[2]), sh = [body.clone().add(V(-0.19, -0.25, 0.10)), body.clone().add(V(0.19, -0.25, 0.10))];
  const open = Math.sin(Math.PI * a) ** 1.2 * 0.9 + b;
  return [{ ...l, flip: -1, lift: [0.55 * tap(t, 1.7, 2.9, 1.7, 0.5) * still, 0, Math.min(1, open)], shoulder: sh[0] }, { ...r, flip: 1, lift: [tap(t, 1.8, 2.95, 2.35, 0) * still + 0.8 * tap(t, 3.3, 3.95, 2.35, 0), tap(t, 1.8, 2.95, 2.35, 0.22) * still * 0.9 + 0.7 * tap(t, 3.3, 3.95, 2.35, 0.22), ease(5.80, 6.0, t) * 0.8 + 0.9 * R.lifted + 0.35 * ease(SLAP - 0.02, SLAP, t) * (1 - ease(SLAP + 0.25, SLAP + 0.5, t))], shoulder: sh[1] }];
}
// the wrist and elbow as modelled, in hand space
export const WRIST = [-0.0138, -0.0926, -0.0200], FORE = [-0.0566 + 0.0138, -0.3084 + 0.0926, 0.0330 + 0.0200], LF = Math.hypot(...FORE), LU = 0.29;
// how the forearm turns at the wrist so that it points at an elbow the shoulder can reach
export function forearm(h) {
  const w = V(...WRIST); w.x *= h.flip; w.applyQuaternion(h.q).add(h.p); const d = h.shoulder.clone().sub(w), len = Math.min(d.length(), (LF + LU) * 0.995), dir = d.clone().normalize(), c = (LF * LF + len * len - LU * LU) / (2 * LF * len), pole = V(h.flip * 0.55, -1, 0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const e = dir.multiplyScalar(c).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - c * c))), loc = e.applyQuaternion(h.q.clone().invert()); loc.x *= h.flip; const f0 = V(...FORE).normalize(), q = new THREE.Quaternion().setFromUnitVectors(f0, loc.normalize()), ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))), max = 62 * D; return ang > max ? new THREE.Quaternion().slerp(q, max / ang) : q;
}
