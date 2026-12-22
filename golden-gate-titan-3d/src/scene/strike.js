// Jets, missiles, fire, smoke, spray and foam: everything that is not a body in the bake. All of it is a plain function of the second.
import * as THREE from 'three';
import * as G from '../engine/glsl.js';
import { Transforms } from '../engine/stage.js';
import { Builder } from '../engine/assets.js';
import { JETS, MISSILES, SPLASHES, jetAt, missileAt, flight, hang, STATIONS } from '../film/strike.js';
import { titanAt, wade } from './titan.js';
import { WATER } from '../shared/water.js';
import { CONTACT, ease } from '../film/timeline.js';
const rnd = (a, b = 0) => { let h = Math.imul(a * 7919 + b * 104729 + 13, 2654435761) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const MAX = 4000;

// a twin-tailed fighter, 19 m long, nose towards -z
function fighter() {
  const B = new Builder(), ring = (z, w, h, y) => ({ z, w, h, y }), K = [ring(-9.6, 0.05, 0.05, -0.1), ring(-8.4, 0.34, 0.34, -0.06), ring(-6.4, 0.62, 0.66, 0.04), ring(-4.4, 0.85, 0.86, 0.10), ring(-2.0, 1.45, 0.86, 0.04), ring(1.5, 1.75, 0.80, 0), ring(5.0, 1.65, 0.72, 0), ring(7.4, 1.35, 0.55, 0)], m = 14;
  const at = (r, j) => { const a = (j / m) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 0.75; return [Math.sign(c) * Math.abs(c) ** p * r.w, r.y + Math.sign(s) * Math.abs(s) ** p * r.h, r.z]; };
  for (let i = 0; i + 1 < K.length; i++) for (let j = 0; j < m; j++) { const P = [at(K[i], j), at(K[i], j + 1), at(K[i + 1], j + 1), at(K[i + 1], j)], n = (q) => { const c = [q[0] / 2, q[1], 0], L = Math.hypot(...c) || 1; return c.map((v) => v / L); }; B.quad(P, P.map(n), [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0]); }
  const plate = (P, t, k = 0) => { const a = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])), b = new THREE.Vector3(...P[3]).sub(new THREE.Vector3(...P[0])), n = a.cross(b).normalize(); for (const s of [-1, 1]) B.quad(P.map((p, i) => p.map((v, q) => v + n.getComponent(q) * s * t * (i === 1 || i === 2 ? 0.25 : 1))), n.clone().multiplyScalar(s).toArray(), [[0, 0], [0, 0], [0, 0], [0, 0]], [k, 0]); };
  for (const s of [-1, 1]) {
    plate([[s * 1.3, 0.05, -2.6], [s * 6.4, 0.0, 2.6], [s * 6.4, 0.0, 4.2], [s * 1.3, 0.05, 4.8]], 0.13); plate([[s * 0.7, 0.18, -6.2], [s * 1.5, 0.16, -2.6], [s * 1.5, 0.16, -1.4], [s * 0.7, 0.18, -1.4]], 0.07);
    plate([[s * 1.3, 0, 5.2], [s * 3.7, -0.05, 7.6], [s * 3.7, -0.05, 8.8], [s * 1.3, 0, 8.2]], 0.09); plate([[s * 1.35, 0.5, 3.6], [s * 2.2, 3.3, 6.5], [s * 2.2, 3.3, 7.6], [s * 1.35, 0.5, 6.9]], 0.09);
    B.tube([[s * 0.72, 0, 5.6], [s * 0.72, 0, 7.6], [s * 0.72, 0, 8.6]], [0.66, 0.62, 0.48], 12); B.tube([[s * 0.72, 0, 8.45], [s * 0.72, 0, 8.5]], [0.46, 0.02], 12, 9);
    for (const [x, , z] of STATIONS) if (x * s > 0) B.beam([x, -0.26, z - 1.0], [x, -0.26, z + 1.1], 0.10, 0.36, [1, 0, 0], 0, false);      // pylons; the missiles hang on them as bodies of their own
  }
  B.tube([[0, 0.55, -7.2], [0, 0.98, -6.0], [0, 1.08, -5.0], [0, 0.88, -3.4], [0, 0.6, -2.0]], [0.05, 0.36, 0.42, 0.36, 0.1], 12, 5);
  const g = B.build(), k = g.attributes.aInfo.array; for (let i = 0; i < k.length; i += 2) k[i] = k[i + 1] === 9 ? 2 : k[i + 1] === 5 ? 1 : k[i + 1] === 1 ? 3 : 0; return g;
}
// 3.7 m long, 18 cm thick (drawn a little thicker so that it survives the fog), four wings amidships and four fins at the tail
function rocket() { const B = new Builder(); B.tube([[0, 0, -1.85], [0, 0, -1.6], [0, 0, -1.25], [0, 0, 1.8]], [0.01, 0.075, 0.125, 0.125], 12); for (const [x, y] of [[0.707, 0.707], [-0.707, 0.707]]) { B.beam([0, 0, -0.15], [0, 0, 0.35], 0.72, 0.025, [x, y, 0], 0, false); B.beam([0, 0, 1.42], [0, 0, 1.78], 0.80, 0.025, [x, y, 0], 0, false); } B.tube([[0, 0, 1.8], [0, 0, 1.84]], [0.105, 0.01], 12, 9); const g = B.build(), k = g.attributes.aInfo.array; for (let i = 0; i < k.length; i += 2) k[i] = 0; return g; }
const card = () => { const B = new Builder(); B.quad([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], [0, 0, 1], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [0, 0]); return B.build(); };

// a point on the skin of a leg: bone, share of the way down it, on the side that faces the shooter
function spot(m, t) { const S = titanAt(t), l = m.leg ? S.stand : S.stomp, a = l.pos[m.bone], b = l.pos[m.bone + 1], c = a.clone().lerp(b, m.down), j = jetAt(m.jet, m.t0).p, d = new THREE.Vector3(j[0], c.y, j[2]).sub(c).normalize(), R = m.bone ? 6.4 + 1.2 * (1 - m.down) : 7.6; return c.addScaledVector(d, R).toArray(); }

export function strike(stage, B, tracks) {
  const add = (o) => stage.add(o), u = (v) => ({ value: v }), jx = new Transforms(JETS.length), CARRY = JETS.flatMap((_, j) => STATIONS.map((st) => [j, st])).filter(([j, st]) => !MISSILES.some((m) => m.jet === j && m.station === st)), NM = MISSILES.length, mx = new Transforms(NM + CARRY.length), px = new Transforms(MAX), FO = 160, fx = new Transforms(FO);
  add({ geometry: fighter(), frag: G.FRAG_JET, xf: jx, instances: JETS.length, shadow: false }); add({ geometry: rocket(), frag: G.FRAG_JET, xf: mx, instances: NM + CARRY.length, shadow: false });
  const uLegA = u(new THREE.Vector4()), uLegB = u(new THREE.Vector4()), uRing = u(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0))), sea = new Builder(), S = [0, 25, 60, 120, 240, 480, 900]; for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) sea.quad([[sx * S[i], WATER, sz * S[j]], [sx * S[i + 1], WATER, sz * S[j]], [sx * S[i + 1], WATER, sz * S[j + 1]], [sx * S[i], WATER, sz * S[j + 1]]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0]);
  add({ geometry: sea.build(), frag: G.FRAG_WATER, uniforms: { uLegA, uLegB, uRing }, shadow: false, mirror: false, order: 2 });
  const flat = new Builder(); flat.quad([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, 1, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [0, 0]); const foam = add({ geometry: flat.build(), frag: G.FRAG_FOAM, xf: fx, instances: FO, glass: true, shadow: false, mirror: false, order: -1 });
  const puffs = add({ geometry: card(), vert: G.VERT_PUFF, frag: G.FRAG_PUFF, xf: px, instances: MAX, glass: true, shadow: false }), uBlast = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0));
  const hits = MISSILES.map((m) => ({ ...m, to: spot(m, m.t1), at: jetAt(m.jet, m.t0).p })); hits.forEach((m) => { const { P } = flight(m, m.to), n = P.length - 1; m.puffs = []; for (let k = 0, next = 0; k <= n; k++) { const q = m.t0 + (k / n) * (m.t1 - m.t0); if (q < m.lit) { next = P[k].len; continue; } while (P[k].len >= next) { m.puffs.push({ t: q, p: P[k].p.map((v, a) => v - P[k].nose[a] * 1.9) }); next += 0.85; } } });

  // everything big enough to see that falls into the bay in the bake
  const falls = []; for (const [track, size] of tracks) for (let k = 0; k < track.n; k++) { const s = size(k); if (s < 1) continue; for (let f = 1; f < track.times.length; f++) { const o = (f * track.n + k) * 7, q = ((f - 1) * track.n + k) * 7; if (track.d[o + 1] < WATER && track.d[q + 1] >= WATER) { falls.push({ t: track.times[f], p: [track.d[o], WATER, track.d[o + 2]], s }); break; } } }
  falls.sort((a, b) => a.t - b.t);
  const spl = SPLASHES.map((s) => { const w = wade(s.t)[s.leg]; return { ...s, p: [w[0], WATER, w[1]] }; }).sort((a, b) => a.t - b.t);

  const P = []; let n = 0; const put = (p, size, kind, seed, col, a, heat = 0, rag = 0.5, fog = 1, stretch = 1, turn = 0) => { if (!(a > 0.003) || size <= 0 || n >= MAX) return; const q = (P[n++] ??= {}); Object.assign(q, { p, size, kind, seed, col, a, heat, rag, fog, stretch, turn }); };
  const TRAIL = [1.20, 1.21, 1.22], SMOKE = [0.50, 0.49, 0.485], SOOT = [0.20, 0.185, 0.175], SPRAY = [1.22, 1.25, 1.26], drift = (s) => [1.2 * s, 0.25 * s, 0.5 * s];

  const SURGE = [2.3, 2.35, 2.35];
  function smoke(t) {
    JETS.forEach((j, i) => { if (t < j.from || t > j.to) return; const J = jetAt(i, t), r = J.dir; for (const s of [0, 1, 2, 3]) put(J.p.map((v, k) => v - r[k] * (9 + 2.0 * s)), 1.25 - 0.22 * s, 1, i, [9, 4.2, 1.7], 0.55 - 0.10 * s, 0, 0, 0.35); put(J.p, 1.5, 1, i, [8, 1.0, 0.6], 0.7 * (((t * 2.6 + i * 0.37) % 1) < 0.12 ? 1 : 0), 0, 0, 0.4);
      for (let k = 0; k < 14; k++) { const q = t - 0.03 - k * 0.022; if (q < j.from) break; const W = jetAt(i, q); put(W.p.map((v, a) => v - W.dir[a] * 10), 0.7 + k * 0.10, 0, i * 3 + (k % 7) * 0.13, SMOKE, 0.13 * (1 - k / 14), 0, 0.5, 0.8); } });
    hits.forEach((m, i) => {
      // the trail: laid down where the motor burns, one puff to the metre. Clear and hot at the nozzle, a tight white rope behind it, then slowly torn open by its own turbulence and the wind
      if (t > m.lit && t < m.t1 + 3.4) { const F = m.puffs, now = Math.min(t, m.t1); for (let k = 0; k < F.length; k++) { const f = F[k]; if (f.t > now) break; const s = t - f.t, d = drift(s), w = 0.10 + 0.55 * (1 - Math.exp(-s * 1.6)); put([f.p[0] + d[0] + (rnd(i, k) - 0.5) * w * 2, f.p[1] + d[1] + (rnd(i, k + 500) - 0.5) * w * 2 + 0.2 * s, f.p[2] + d[2] + (rnd(i, k + 900) - 0.5) * w], 0.42 + 1.25 * Math.sqrt(s) + 0.25 * s, 0, rnd(i, k), TRAIL, 0.82 * Math.min(1, s * 45) * Math.exp(-s * 0.75) * (1 - ease(2.4, 3.3, s)), 0.7 * Math.exp(-s * 40), 0.18 + 0.35 * Math.min(1, s / 1.6), 0.34); } }
      if (t > m.lit && t < m.t1) { const M = missileAt(m, m.to, t), w = t - m.lit, on = Math.min(1, w * 25), fl = 0.88 + 0.12 * Math.sin(t * 190 + i * 2), back = (q) => M.p.map((v, k) => v - M.nose[k] * (1.9 + q)); // the flame: a white-hot root and a tongue behind it, longest in the first moments
        const L = 1 + 0.8 * Math.exp(-w * 9); for (let k = 0; k < 7; k++) put(back(0.15 + k * 0.42 * L), (0.34 - 0.032 * k) * L, 1, 0, [20 - 1.8 * k, 11 - 1.35 * k, 6 - 0.85 * k], 0.95 * on * fl * (1 - k / 8.5), 0, 0, 0.25); put(back(0.4), 2.6, 1, 0, [7, 3.4, 1.4], 0.22 * on * fl, 0, 0, 0.3);
        if (w < 0.16) { put(back(0.6), 3.0, 1, 0, [10, 7, 4], 0.55 * (1 - w / 0.16), 0, 0, 0.3); } }
      // ignition kicks out one ball of smoke that the jet leaves behind
      if (t > m.lit && t < m.lit + 1.6) { const s = t - m.lit, c = m.puffs[0].p; for (let k = 0; k < 9; k++) put(c.map((v, q) => v + (rnd(i + 50, k * 3 + q) - 0.5) * 3.2 * (1 - Math.exp(-s * 5)) + drift(s)[q]), 0.5 + 1.5 * Math.sqrt(s), 0, rnd(i + 50, k), TRAIL, 0.55 * Math.min(1, s * 40) * (1 - s / 1.6), 0.6 * Math.exp(-s * 25), 0.4, 0.34); }
      const s = t - m.t1; if (s < 0 || s > 5.5) return; const c = m.to, j = jetAt(m.jet, m.t0).p, o = new THREE.Vector3(j[0] - c[0], 0, j[2] - c[2]).normalize();
      if (s < 0.9) { put(c, 34, 1, 0, [9, 4.2, 1.6], 0.42 * Math.exp(-s * 7), 0, 0, 0.22); put(c, 12, 1, 0, [18, 12, 7], 0.85 * Math.exp(-s * 18), 0, 0, 0.2); }
      for (let k = 0; k < 30; k++) { const a = rnd(i, k) * 6.283, e = rnd(i, k + 40) * 2 - 0.7, v = 5 + 11 * rnd(i, k + 80), g = (1 - Math.exp(-s * 4.2)) / 4.2, x = Math.cos(a) * v, y = e * v * 0.8, z = Math.sin(a) * v, hot = k < 18, late = rnd(i, k + 120), d = drift(s);
        put([c[0] + (x + o.x * 9) * g + d[0], c[1] + y * g + 2.4 * s * (0.5 + late) + (hot ? 0 : 1), c[2] + (z + o.z * 9) * g + d[2]], (hot ? 2.0 + 3.0 * late : 2.6 + 3.2 * late) * (0.45 + 1.25 * (1 - Math.exp(-s * 3.4)) + 0.16 * s), 0, rnd(i, k + 160), SOOT.map((q, b) => q + (SMOKE[b] - q) * Math.min(1, 0.1 + s * 0.28)), 0.88 * Math.min(1, s * 40) * Math.exp(-Math.max(0, s - 0.5) * (0.42 + 0.3 * late)) * (1 - ease(4.0, 5.4, s)), hot ? 2.3 * Math.exp(-s * (3.2 + 2.6 * late)) : 0.5 * Math.exp(-s * 7), 0.30 + 0.45 * Math.min(1, s / 2.5), 0.24 + 0.40 * ease(0.2, 2.2, s)); }
      if (s < 1.5) for (let k = 0; k < 34; k++) { const a = rnd(i, k + 200) * 6.283, v = 16 + 30 * rnd(i, k + 240), e = rnd(i, k + 280) * 1.5 - 0.45, g = (1 - Math.exp(-s * 1.5)) / 1.5; put([c[0] + (Math.cos(a) * v + o.x * 14) * g, c[1] + e * v * g - 4.9 * s * s, c[2] + (Math.sin(a) * v + o.z * 14) * g], 0.20 + 0.28 * rnd(i, k + 320), 2, 0, [12, 5.0, 1.4], Math.exp(-s * (2 + 3 * rnd(i, k + 360))), 0, 0, 0.35); }
    });
  }
  const jet = (id, at, s, R, H, big) => { // one crown of water: a ring that leans out and a core that climbs, both falling back by their own weight
    const N = big ? 120 : 64, V = Math.sqrt(2 * 9.81 * H); for (let k = 0; k < N; k++) { const a = rnd(id, k) * 6.283, core = k % 3 === 0, r0 = core ? R * 0.5 * rnd(id, k + 100) : R * (0.75 + 0.25 * rnd(id, k + 100)), dl = 0.18 * rnd(id, k + 200), q = s - dl; if (q <= 0) continue; const v = V * (core ? 0.55 + 0.45 * rnd(id, k + 300) : 0.30 + 0.45 * rnd(id, k + 300)), out = (core ? 1.5 : 5) + 4 * rnd(id, k + 400), y = v * q - 4.905 * q * q; if (y < -2) continue; const vy = v - 9.81 * q, life = (2 * v) / 9.81, f = q / life;
      put([at[0] + Math.cos(a) * (r0 + out * q), at[1] + y, at[2] + Math.sin(a) * (r0 + out * q)], (H * 0.055 + 0.6) * (0.55 + 1.7 * Math.sqrt(f)) * (0.7 + 0.6 * rnd(id, k + 500)), 3, rnd(id, k + 600), SPRAY, 0.80 * Math.min(1, q * 12) * Math.max(0, 1 - f) ** 1.2, 0, 0.22 + 0.38 * f, 0.7, 1 + Math.min(1.1, Math.abs(vy) * 0.045), (rnd(id, k + 700) - 0.5) * 0.5); }
    for (let k = 0; k < (big ? 26 : 12); k++) { const a = rnd(id, k + 800) * 6.283, r = R * (0.6 + rnd(id, k + 900)) + 5 * Math.sqrt(s); put([at[0] + Math.cos(a) * r, at[1] + 1.5 + 2.6 * s * rnd(id, k + 950), at[2] + Math.sin(a) * r], (3 + 3 * rnd(id, k + 970)) * (0.6 + 0.7 * Math.sqrt(s)), 0, rnd(id, k + 990), SPRAY, 0.15 * Math.min(1, s * 5) * Math.exp(-s * 1.1) * (1 - ease(2.5, 4, s)), 0, 0.15, 1); } };
  function water(t) {
    const W = wade(t), stir = (i) => Math.max(0.15, ...spl.filter((e) => e.leg === i && t > e.t).map((e) => Math.exp(-(t - e.t) * 0.35)));
    // the water breaking against each leg, all the time it stands there: low white surge and a little thrown spray
    W.forEach((w, i) => { if (w[2] < 1) return; const up = stir(i); for (let k = 0; k < 80; k++) { const per = 1.5 + rnd(20 + i, k), c = Math.floor(t / per + rnd(20 + i, k + 50)), q = (t / per + rnd(20 + i, k + 50)) % 1, a = rnd(c + i * 97, k + 100) * 6.283, s = q * per, v = (3 + 5 * rnd(c, k + 150)) * (0.65 + 0.6 * up), y = v * s - 4.905 * s * s, r = w[2] + 0.4 + 4.2 * rnd(c, k + 250) + 2.6 * q * (1 + up), low = k % 2; put([w[0] + Math.cos(a) * r, WATER + 0.5 + (low ? 0.5 : Math.max(-1, y)), w[1] + Math.sin(a) * r], (low ? 2.0 + 1.9 * q : 1.0 + 1.5 * q) * (0.8 + 0.4 * up), 3, rnd(c + 7, k + 200), SURGE, (low ? 0.80 : 0.70) * Math.min(1, q * 6) * (1 - q), 0, 0.25 + 0.3 * q, i ? 0.24 : 0.5, 1); } });
    spl.forEach((e, i) => { const s = t - e.t; if (s > 0 && s < 7) jet(300 + i, e.p, s, e.R, e.H, e.big); }); let f = 0;
    for (let i = 0; i < falls.length; i++) { const e = falls[i], s = t - e.t; if (s <= 0) break; if (s > 4) continue; const H = Math.min(13, 2.5 + e.s * 2.2), R = e.s * 0.42; if (s < 2.4) { const V = Math.sqrt(19.6 * H); for (let k = 0; k < Math.min(8, 1 + e.s * 1.2); k++) { const a = rnd(i, k) * 6.283, v = V * (0.45 + 0.55 * rnd(i, k + 20)), y = v * s - 4.905 * s * s; if (y < -1) continue; const q = (s * 9.81) / (2 * v), o = R + (1 + 3 * rnd(i, k + 40)) * s; put([e.p[0] + Math.cos(a) * o, WATER + y, e.p[2] + Math.sin(a) * o], (0.5 + e.s * 0.24) * (0.6 + 1.5 * Math.sqrt(q)), 3, rnd(i, k + 60), SPRAY, 0.55 * Math.min(1, s * 14) * Math.max(0, 1 - q) ** 0.8, 0, 0.25 + 0.4 * q, 0.8, 1.6 - 0.6 * q); } }
      if (f < FO) { fx.set(f, [e.p[0], WATER + 0.12 + f * 0.0006, e.p[2]], [0, 0, 0, 1], (e.s * 0.8 + 1) * (1 + 1.1 * Math.sqrt(s))); fx.data.set([s, 4, rnd(i, 77) * 40, 0.9], f * 16 + 8); f++; } }
    foam.show(f > 0); foam.mesh.geometry.instanceCount = f;
    [uLegA, uLegB].forEach((U, i) => U.value.set(W[i][0], W[i][1], t < 12.5 ? 0 : W[i][2], stir(i))); spl.slice(-6).forEach((e, i) => uRing.value[i].set(e.p[0], e.p[2], e.t, e.big ? 1.5 : 0.8));
    // water running off the lifted foot
    if (t > 20 && t < 22.35) { const T = titanAt(t).stomp, A = T.pos[2], F = T.pos[3]; for (let k = 0; k < 70; k++) { const per = 1.1, ph = (t + rnd(9, k) * per) % per, b = t - ph; if (b < 19.98) continue; const Q = titanAt(b).stomp, a = Q.pos[2], c = Q.pos[3], w = rnd(9, k + 100) * 1.25 - 0.25, side = (rnd(9, k + 200) - 0.5) * 9, y = a.y + (c.y - a.y) * w - 8.5; const wear = Math.exp(-(b - 20) * 1.1); put([a.x + (c.x - a.x) * w + side, y - 4.905 * ph * ph, a.z + (c.z - a.z) * w + side * 0.4], 0.45 + 0.9 * ph, 3, rnd(9, k + 300), SPRAY, 0.60 * wear * (1 - ph / per), 0, 0.9, 0.8, 2.6); } void A; void F; }
  }
  const inv = new THREE.Vector3(), q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), aim = (d, bank) => { m4.lookAt(O, inv.set(...d), UP); q4.setFromRotationMatrix(m4).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -bank)); return [q4.x, q4.y, q4.z, q4.w]; };
  return { uBlast, falls, update(t, eye) {
    JETS.forEach((j, i) => { if (t < j.from || t > j.to) return jx.set(i, [0, -500, 0], [0, 0, 0, 1]); const J = jetAt(i, t); jx.set(i, J.p, aim(J.dir, J.bank)); }); const off = [0, -500, 0], still = [0, 0, 0, 1];
    hits.forEach((m, i) => { const j = JETS[m.jet]; if (t < j.from || t > m.t1) return mx.set(i, off, still); const M = missileAt(m, m.to, t); mx.set(i, M.p, aim(M.nose, jetAt(m.jet, Math.min(t, m.t0)).bank)); });
    CARRY.forEach(([k, st], i) => { const j = JETS[k]; if (t < j.from || t > j.to) return mx.set(NM + i, off, still); const J = jetAt(k, t); mx.set(NM + i, hang(J, st), aim(J.dir, J.bank)); });
    uBlast.forEach((v) => (v.w = 0)); hits.map((m) => [m, t - m.t1]).filter(([, s]) => s >= 0 && s < 1.6).sort((a, b) => a[1] - b[1]).slice(0, 4).forEach(([m, s], i) => uBlast[i].set(...m.to.map((v, k) => v + (jetAt(m.jet, m.t0).p[k] - v) * 0.03), 900 * (Math.exp(-s * 9) + 0.35 * Math.exp(-s * 2.8))));
    n = 0; if (t > 12.5) { smoke(t); water(t); } else { foam.show(false); uLegA.value.z = uLegB.value.z = 0; }
    const L = P.slice(0, n); for (const q of L) q.d = (q.p[0] - eye[0]) ** 2 + (q.p[1] - eye[1]) ** 2 + (q.p[2] - eye[2]) ** 2; L.sort((a, b) => b.d - a.d); const D = px.data; L.forEach((q, i) => { const o = i * 16; D[o] = q.p[0]; D[o + 1] = q.p[1]; D[o + 2] = q.p[2]; D[o + 3] = q.size; D[o + 4] = q.seed; D[o + 5] = q.kind; D[o + 6] = q.stretch; D[o + 7] = q.turn; D[o + 8] = q.col[0]; D[o + 9] = q.col[1]; D[o + 10] = q.col[2]; D[o + 11] = q.a; D[o + 12] = q.heat; D[o + 13] = q.rag; D[o + 14] = q.fog; }); px.dirty = n > 0; puffs.show(n > 0); puffs.mesh.geometry.instanceCount = n; void CONTACT;
  } };
}
