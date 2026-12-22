// Every car on the bridge: model, paint, lane, where it stands in the traffic and once we are out on the road.
import * as THREE from 'three';
import { rng } from './bridge.js';
export const CARS = ['sedan', 'sport', 'limo', 'wagon', 'suv', 'pickup', 'saloon'];
export const HALFLEN = { sedan: 2.49, sport: 2.16, limo: 2.45, wagon: 2.51, suv: 2.3, pickup: 2.64, saloon: 2.47 };
const C = { blue: [0.002, 0.046, 0.18], red: [0.36, 0.010, 0.010], yellow: [0.80, 0.41, 0.012], white: [0.70, 0.71, 0.70], grey: [0.20, 0.215, 0.23], silver: [0.42, 0.44, 0.46], dark: [0.012, 0.014, 0.017], green: [0.03, 0.09, 0.07] };
// marks the wheels in a car's mesh (kind + 0.25), so that the body can move on its springs above them
export function markWheels(g) {
  const S = g.meta.stride, v = g.raw, n = g.meta.verts, I = g.index.array, key = new Map(), id = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(v[i * S] * 2000)},${Math.round(v[i * S + 1] * 2000)},${Math.round(v[i * S + 2] * 2000)}`; if (!key.has(k)) key.set(k, key.size); id[i] = key.get(k); }
  const P = Uint32Array.from({ length: key.size }, (_, i) => i), f = (x) => { while (P[x] !== x) x = P[x] = P[P[x]]; return x; }; for (let i = 0; i < I.length; i += 3) { P[f(id[I[i]])] = f(id[I[i + 1]]); P[f(id[I[i]])] = f(id[I[i + 2]]); }
  const B = new Map(); for (let i = 0; i < n; i++) { const r = f(id[i]); let e = B.get(r); if (!e) B.set(r, (e = [9, 9, 9, -9, -9, -9])); for (let q = 0; q < 3; q++) { e[q] = Math.min(e[q], v[i * S + q]); e[q + 3] = Math.max(e[q + 3], v[i * S + q]); } }
  const W = [...B.values()].filter((e) => e[1] < 0.02 && e[4] > 0.45 && e[4] < 0.95 && e[5] - e[2] > 0.4 && e[5] - e[2] < 0.85 && e[3] - e[0] < 0.55), on = new Set(); for (const [r, e] of B) if (W.some((u) => [0, 1, 2].every((q) => e[q] > u[q] - 0.03 && e[q + 3] < u[q + 3] + 0.03))) on.add(r);
  for (let i = 0; i < n; i++) if (on.has(f(id[i]))) v[i * S + 8] += 0.25; return W.length;
}
export const Q = (y, p = 0, r = 0) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, r, 'YXZ')); return [q.x, q.y, q.z, q.w]; };
// hero cars: lane x, z while we sit in the car, z once we stand on the road, heading, brake lights
const HERO = [
  ['sedan', 'blue', -1.8, -8.6, -8.7, 0, 1], ['sport', 'red', -5.45, -4.9, -10.4, 0, 1], ['limo', 'yellow', 2.0, -6.2, -6.9, 1, 0], ['suv', 'dark', 5.5, -3.6, 9.5, 1, 0], ['wagon', 'yellow', 5.5, -11.0, -4.9, 1, 0], ['wagon', 'yellow', -9.0, -4.0, -13.0, 0, 1],
  ['saloon', 'white', 1.8, -13.4, -13.6, 1, 0], ['pickup', 'grey', 5.4, -18.0, -12.2, 1, 0], ['sedan', 'silver', 9.0, -8.0, -9.4, 1, 0], ['sedan', 'yellow', 9.0, -15.0, -17.5, 1, 0], ['suv', 'red', -5.4, -11.8, -17.4, 0, 1], ['saloon', 'dark', -1.8, -15.6, -15.8, 0, 1],
];
// car alarms: when each one starts to flash
const ALARM = { 'limo yellow 2': 4.07, 'suv red -5.4': 6.95, 'pickup grey 5.4': 10.15, 'sedan silver 9': 11.8, 'sport red -5.45': 13.4 };
export function traffic() {
  const R = rng(41), list = HERO.map(([m, c, x, a, b, back, brake]) => ({ m, c: C[c], x, a, b, back, brake, hero: true, alarm: ALARM[`${m} ${c} ${x}`] })), far = { '-9': -20, '-5.4': -24, '-1.8': -22.6, 1.8: -20.6, 5.4: -20, 9: -25 }, pal = ['white', 'silver', 'grey', 'dark', 'red', 'white', 'silver', 'blue', 'grey', 'yellow', 'green'];
  for (const k in far) { const x = +k; for (let z = far[k]; z > -165; z -= 6.4 + R() * 3.2) { const m = CARS[Math.floor(R() * 7)], c = pal[Math.floor(R() * pal.length)]; list.push({ m, c: C[c].map((v) => v * (0.85 + 0.3 * R())), x: x + (R() - 0.5) * 0.4, a: z - 2, b: z, back: x > 0 ? 1 : 0, brake: x < 0 ? 0.55 + 0.45 * R() : 0, head: x > 0 && R() < 0.35 ? 0.5 + R() : 0, turn: (R() - 0.5) * 0.05 }); } for (let z = 12; z < 40; z += 7 + R() * 3) list.push({ m: CARS[Math.floor(R() * 7)], c: C[pal[Math.floor(R() * 11)]], x, a: z + 3, b: z, back: x > 0 ? 1 : 0, brake: 0, behind: true }); }
  { const c = list.filter((q) => !q.behind && !q.hero && Math.abs(q.x + 1.8) < 1).sort((a, b) => Math.abs(a.b + 35) - Math.abs(b.b + 35))[0]; Object.assign(c, { flung: true, m: 'sedan', c: C.red, turn: 0 }); }      // the car that the blow throws up, and that comes down on us
  return list;
}
