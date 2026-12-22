// The air strike and every splash, keyed in seconds. Plain numbers only: the picture, the bake and the sound all read it.
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const spline = (K, t) => { const n = K.length - 1; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, p = K[i - 1], q = K[i + 2], u2 = u * u, u3 = u2 * u;
  return a.map((v, k) => { const m0 = p ? (b[k] - p[1][k]) / (t1 - p[0]) : (b[k] - v) / h, m1 = q ? (q[1][k] - v) / (q[0] - t0) : (b[k] - v) / h; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m1; }); };
const wing = (K, off, dt) => K.map(([t, p]) => [t + dt, p.map((v, i) => v + off[i])]);
// three passes: a far pair out of the fog on the left, a pair low over our heads, a last pair out of the fog on the right with the big salvo
const P1 = [[13.9, [-190, 66, -215]], [15.0, [-88, 58, -178]], [15.7, [-26, 57, -150]], [16.3, [20, 74, -112]], [17.0, [62, 122, -48]]];
const P2 = [[16.6, [-22, 40, 72]], [17.25, [-13, 39, -10]], [17.8, [-5, 45, -78]], [18.4, [-34, 66, -142]], [19.2, [-112, 100, -214]]];
const P3 = [[17.4, [330, 110, -190]], [18.2, [236, 84, -172]], [18.9, [163, 74, -150]], [19.5, [108, 84, -112]], [20.1, [66, 112, -62]], [20.8, [20, 150, 0]]];      // comes in from the right, where we are looking, and breaks over our heads
// after its shot the wingman of the first pair breaks the other way, up and back into the fog
const W1 = [...wing(P1, [-20, 9, -12], 0.16).slice(0, 2), [15.84, [-50, 70, -172]], [16.45, [-14, 100, -196]], [17.1, [-2, 152, -236]]];
export const JETS = [P1, W1, P2, wing(P2, [19, 6, 26], 0.2), P3, wing(P3, [16, 10, -14], 0.16)].map((K) => ({ K, from: K[0][0], to: K.at(-1)[0] }));
const G0 = 9.81, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const L = Math.hypot(...a) || 1; return a.map((v) => v / L); };
export function jetAt(j, t) { // position, speed, nose direction, up through the canopy, bank
  const K = JETS[j].K, e = 0.03, w = 0.22, a = spline(K, t - e), p = spline(K, t), b = spline(K, t + e), v = p.map((_, i) => (b[i] - a[i]) / (2 * e)), dir = unit(v);
  // a jet turns by rolling first and then pulling: its lift points along gravity plus the pull of the path, eased over half a second
  const g = p.map((_, i) => (spline(K, t + w + e)[i] - spline(K, t + w - e)[i] - spline(K, t - w + e)[i] + spline(K, t - w - e)[i]) / (2 * e * 2 * w)), lift = [g[0], g[1] + G0 * 1.6, g[2]], k = dot(lift, dir), up = unit(lift.map((x, i) => x - dir[i] * k)), right = unit(cross(dir, [0, 1, 0])), top = cross(right, dir);
  return { p, v, dir, up, right: cross(dir, up), bank: Math.atan2(dot(up, right), dot(up, top)) };
}
// jet, release, hit, where it lands on the raised-and-stomping leg (0) or the standing leg (1): bone 0 thigh / 1 shin, share of the way down it, how it leaves (0 pushed off by an ejector, 1 off a rail)
const SHOTS = [[0, 14.50, 15.92, 0, 1, 0.30, 0], [1, 14.78, 16.26, 0, 1, 0.12, 0], [2, 17.50, 18.22, 0, 1, 0.22, 1], [3, 17.82, 18.46, 0, 0, 0.90, 1], [4, 18.62, 19.72, 1, 1, 0.10, 0], [5, 18.69, 19.95, 1, 0, 0.88, 0], [4, 18.92, 20.06, 1, 1, 0.24, 0], [5, 19.12, 20.28, 1, 1, 0.16, 0]];
export const STATIONS = [[-3.1, -0.62, 1.3], [3.1, -0.62, 1.3], [-4.7, -0.58, 2.2], [4.7, -0.58, 2.2]];      // under the wings: right, up, back
const taken = {};
export const MISSILES = SHOTS.map(([jet, t0, t1, leg, bone, down, rail], i) => { const n = (taken[jet] = (taken[jet] ?? -1) + 1), lit = t0 + (rail ? 0.02 : 0.38 + 0.03 * (i % 3)); return { jet, t0, t1, leg, bone, down, rail, lit, station: STATIONS[n], side: STATIONS[n][0] < 0 ? -1 : 1 }; });
export const hang = (j, st) => j.p.map((v, i) => v + j.right[i] * st[0] + j.up[i] * st[1] - j.dir[i] * st[2]);
// how hard and which way each hit pushes the body
export const HITS = MISSILES.map((m) => { const j = jetAt(m.jet, m.t0).p, d = [60 - j[0], 0, -135 - j[2]], L = Math.hypot(...d); return { t: m.t1, dir: d.map((x) => x / L), push: 0.9 }; });
// One flight, integrated like the real thing. Ejector: pushed down at 8.5 m/s, falls about 3.5 m unpowered (as seen in weapons-bay tests), then the
// motor lights. Rail: the motor lights first and it slides off forwards. After that steady thrust (a real one gives about 11 g), a short wait
// before the fins may steer, then proportional navigation with a limit on how hard it can turn. The thrust is solved so that it arrives on its second.
const DT = 1 / 480, WAIT = 0.10, TURN = 420;
function fly(m, to, thrust) {
  const j = jetAt(m.jet, m.t0), P = [], n = Math.round((m.t1 - m.t0) / DT); let p = hang(j, m.station), v = j.v.map((x, i) => x - (m.rail ? 0 : 8.5 * j.up[i])), nose = j.dir, best = 1e9, at = n, len = 0;
  for (let k = 0; k <= n + 240; k++) {
    const s = m.t0 + k * DT, on = s >= m.lit; P.push({ p, v, nose, len }); const d = to.map((x, i) => x - p[i]), R = Math.hypot(...d); if (R < best) { best = R; at = k; } else if (k > n) break;
    let a = [0, -G0, 0]; if (m.rail && s < m.t0 + 0.12) a = [0, 0, 0];
    if (on) { const f = Math.min(1, (s - m.lit) / 0.05); a = a.map((x, i) => x + nose[i] * thrust * f); }
    if (s > m.lit + WAIT) { // steer: turn the flight path at four times the rate at which the line to the target turns, and first of all point at it
      const los = unit(d), vd = unit(v), V = Math.hypot(...v), tgo = Math.max(0.06, R / V), k2 = Math.min(1, (s - m.lit - WAIT) / 0.12); let q = los.map((x, i) => (x - vd[i] * dot(los, vd)) * V * (3.2 / tgo)); q[1] += G0; const L = Math.hypot(...q); if (L > TURN) q = q.map((x) => (x * TURN) / L); a = a.map((x, i) => x + q[i] * k2);
    }
    v = v.map((x, i) => x + a[i] * DT); p = p.map((x, i) => x + v[i] * DT); len += Math.hypot(...v) * DT;
    const want = on ? unit(v) : unit([v[0], v[1] * 0.5, v[2]]), rate = on ? 0.05 : 0.012; nose = unit(nose.map((x, i) => x + (want[i] - x) * rate));      // the body swings into the wind a moment after the path turns
  }
  return { P, at, miss: best };
}
export function flight(m, to) { // -> path sampled from release to hit, and the thrust it took
  if (m.path) return m.path; const n = Math.round((m.t1 - m.t0) / DT); let best = [1e9, 0, null]; const test = (k) => { const F = fly(m, to, k), q = F.P[n], e = q ? Math.hypot(...to.map((x, i) => x - q.p[i])) : 1e9; if (e < best[0]) best = [e, k, F]; };
  for (let k = 20; k <= 300; k += 8) test(k); for (let w = 4; w > 0.2; w /= 2) { const c = best[1]; test(c - w); test(c + w); } const [, thrust, F] = best, P = F.P.slice(0, n + 1), e = to.map((x, i) => x - P[Math.min(n, P.length - 1)].p[i]);
  while (P.length < n + 1) P.push(P.at(-1)); P.forEach((q, k) => { const u = (k / n) ** 4; q.p = q.p.map((x, i) => x + e[i] * u); }); return (m.path = { P, thrust, miss: Math.hypot(...e) });
}
export function missileAt(m, to, t) { // place, nose direction, metres flown
  if (t < m.t0) { const j = jetAt(m.jet, t); return { p: hang(j, m.station), nose: j.dir, len: 0 }; }
  const { P } = flight(m, to), u = Math.min(P.length - 1, (t - m.t0) / DT), i = Math.min(P.length - 2, Math.floor(u)), f = u - i, a = P[i], b = P[i + 1], w = t - m.lit, shake = w > 0 ? 0.045 * Math.exp(-w * 7) * Math.sin(w * 42) : 0, nose = lerp(a.nose, b.nose, f); nose[1] += shake; return { p: lerp(a.p, b.p, f), nose: unit(nose), len: a.len + (b.len - a.len) * f };
}
// the cries of the titan: second, length, strength
export const CRIES = [[16.05, 1.5, 0.45], [18.35, 1.5, 0.7], [19.82, 2.15, 1.0]];
// water thrown up: second, place, ring size, height. leg: which leg is there
export const SPLASHES = [{ t: 13.15, leg: 0, R: 7, H: 14 }, { t: 14.35, leg: 1, R: 7, H: 14 }, { t: 15.45, leg: 1, R: 8, H: 18 }, { t: 16.85, leg: 0, R: 9, H: 21 }, { t: 19.58, leg: 1, R: 10, H: 25 }, { t: 20.02, leg: 0, R: 8, H: 20 }, { t: 22.86, leg: 0, R: 15, H: 44, big: 1 }];
export { lerp };
