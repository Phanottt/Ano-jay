// The air strike and every splash, keyed in seconds. Plain numbers only: the picture, the bake and the sound all read it.
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const spline = (K, t) => { const n = K.length - 1; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, p = K[i - 1], q = K[i + 2], u2 = u * u, u3 = u2 * u;
  return a.map((v, k) => { const m0 = p ? (b[k] - p[1][k]) / (t1 - p[0]) : (b[k] - v) / h, m1 = q ? (q[1][k] - v) / (q[0] - t0) : (b[k] - v) / h; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m1; }); };
const wing = (K, off, dt) => K.map(([t, p]) => [t + dt, p.map((v, i) => v + off[i])]);
// three passes: a far pair out of the fog on the left, a pair low over our heads, a last pair with the big salvo
const P1 = [[13.9, [-190, 66, -215]], [15.0, [-88, 58, -178]], [15.7, [-26, 57, -150]], [16.3, [20, 74, -112]], [17.0, [62, 122, -48]]];
const P2 = [[16.6, [-22, 40, 72]], [17.25, [-13, 39, -10]], [17.8, [-5, 45, -78]], [18.4, [-34, 66, -142]], [19.2, [-112, 100, -214]]];
const P3 = [[18.2, [-190, 78, -150]], [19.0, [-104, 62, -128]], [19.55, [-46, 57, -108]], [20.1, [4, 70, -74]], [20.8, [52, 112, 0]]];
export const JETS = [P1, wing(P1, [-20, 9, -12], 0.16), P2, wing(P2, [19, 6, 13], 0.12), P3, wing(P3, [-17, 10, -13], 0.15)].map((K) => ({ K, from: K[0][0], to: K.at(-1)[0] }));
export function jetAt(j, t) { // position, nose direction, bank
  const K = JETS[j].K, e = 0.03, a = spline(K, t - e), p = spline(K, t), b = spline(K, t + e), v = p.map((_, i) => (b[i] - a[i]) / (2 * e)), c = p.map((_, i) => (b[i] - 2 * p[i] + a[i]) / (e * e)), L = Math.hypot(...v), side = (c[0] * -v[2] + c[2] * v[0]) / Math.hypot(v[0], v[2]); return { p, v, dir: v.map((x) => x / L), bank: Math.max(-1.25, Math.min(1.25, side / 90)) };
}
// jet, launch, hit, where it lands on the raised-and-stomping leg (0) or the standing leg (1): bone 0 thigh / 1 shin, share of the way down it
const SHOTS = [[0, 15.10, 15.92, 0, 1, 0.30], [1, 15.38, 16.26, 0, 1, 0.12], [2, 17.62, 18.22, 0, 1, 0.22], [3, 17.80, 18.46, 0, 0, 0.90], [4, 18.95, 19.72, 0, 1, 0.10], [5, 19.12, 19.95, 0, 0, 0.88], [4, 19.32, 20.06, 1, 1, 0.16], [5, 19.50, 20.28, 0, 1, 0.20]];
export const MISSILES = SHOTS.map(([jet, t0, t1, leg, bone, down], i) => ({ jet, t0, t1, leg, bone, down, side: i % 2 ? 1 : -1 }));
// how hard and which way each hit pushes the body
export const HITS = MISSILES.map((m) => { const j = jetAt(m.jet, m.t0).p, d = [60 - j[0], 0, -135 - j[2]], L = Math.hypot(...d); return { t: m.t1, dir: d.map((x) => x / L), push: 0.9 }; });
export function missileAt(m, to, t) { // drops off the rail, lights, then runs straight at the target point
  const T = m.t1 - m.t0, u = Math.min(1, Math.max(0, (t - m.t0) / T)), j = jetAt(m.jet, m.t0), u2 = u * u, u3 = u2 * u, d = to.map((v, i) => v - j.p[i]), v0 = j.v.map((v, i) => v * 0.9 + (i === 1 ? -14 : 0)), h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, 3 * u2 - 2 * u3, u3 - u2], s = [m.side * 2.6, -1.4, 0];
  return j.p.map((p, i) => h[0] * (p + s[i]) + h[1] * T * v0[i] + h[2] * to[i] + h[3] * d[i] * 1.5);
}
// the cries of the titan: second, length, strength
export const CRIES = [[16.05, 1.5, 0.45], [18.35, 1.5, 0.7], [19.82, 2.15, 1.0]];
// water thrown up: second, place, ring size, height. leg: which leg is there
export const SPLASHES = [{ t: 13.15, leg: 0, R: 7, H: 14 }, { t: 14.35, leg: 1, R: 7, H: 14 }, { t: 15.45, leg: 1, R: 8, H: 18 }, { t: 16.85, leg: 0, R: 9, H: 21 }, { t: 19.58, leg: 1, R: 10, H: 25 }, { t: 20.02, leg: 0, R: 8, H: 20 }, { t: 22.86, leg: 0, R: 15, H: 44, big: 1 }];
export { lerp };
