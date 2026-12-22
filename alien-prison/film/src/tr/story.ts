// "How to Imprison an Alien" as a pure function of time (seconds), timed to the real voice-over (vo.ts).
// One continuous take in one room that loops: the last frame is frame 0 (the jar with the lid turning).
// Blender coordinates: X right, Y away from the camera, Z up, metres. Plinth at the origin, top z = 0.9.
import * as THREE from 'three';
import {fovOf, type CamState} from './camera';
import {clamp, impulse, inv, lerp, pchip, smooth, smoother, stepResp} from './math';
import {TOTAL, WORDS} from './vo';
import {pose, type Pose3} from './chars/cast3d';
import type {AlienPose} from './chars/alien';
import type {Mood} from './mood';

export type V = [number, number, number];
export const MOOD: Mood = 'clean';
export const LOOP = TOTAL;
export const TOP = 0.9;

const byLine: number[][] = [];
WORDS.forEach((w) => { (byLine[w[3]] ??= []).push(w[1]); });
/** start of the k-th word (0-based) of line (1-based) */
export const W = (line: number, k: number) => byLine[line - 1][k];
export const L = (line: number) => byLine[line - 1][0];
/** time relative to the loop: negative just before the seam, so idle motion is continuous across it */
export const tau = (t: number) => (t > 47.3 ? t - LOOP : t);

// ------------------------------------------------------------------ camera
export type Pose = {p: V; at: V; mm: number};
const P = (p: V, at: V, mm: number): Pose => ({p, at, mm});
export const F0 = P([0, -1.7, 1.35], [0, 0, 1.12], 40);
export const H = P([0, -3.6, 1.75], [0, 0, 0.9], 32);
const bay = (y: number) => P([-0.85, y, 1.5], [-2.2, y, 0.9], 28);
export const BAYS = [-1.4, -0.7, 0, 0.7, 1.4];
export type Move = {t0: number; t1: number; to: Pose; via?: Pose; name: string};
export const MOVES: Move[] = [
  {t0: 2.75, t1: 5.15, to: H, via: P([1.3, -2.7, 2.0], [-1.6, 0.6, 0.8], 29), name: 'A28 sweep'},
  {t0: 7.3, t1: 8.2, to: P([0, -1.55, 1.15], [0, -0.05, 0.98], 55), name: 'A2 melt'},
  {t0: 9.3, t1: 10.2, to: H, name: 'A23'},
  {t0: 11.7, t1: 12.55, to: P([0.22, -1.55, 1.38], [0.12, -0.22, 1.1], 50), name: 'A2 keyhole'},
  {t0: 14.25, t1: 15.15, to: H, name: 'A23'},
  {t0: 16.5, t1: 17.4, to: P([-0.25, -1.95, 1.60], [0, 0, 1.36], 37), name: 'A5 tank'},
  {t0: 19.3, t1: 20.2, to: H, name: 'A23'},
  {t0: 21.55, t1: 22.45, to: P([0, -1.95, 1.42], [0, 0, 1.24], 48), name: 'A9 rope'},
  {t0: 24.1, t1: 25.0, to: H, name: 'A23'},
  {t0: 26.1, t1: 27.2, to: P([0.45, -3.0, 1.8], [0.28, -0.35, 0.45], 35), name: 'A22 follow'},
  {t0: 28.75, t1: 29.65, to: H, name: 'A23'},
  {t0: 31.05, t1: 31.95, to: P([0.36, -2.3, 1.55], [0.37, 0, 1.38], 41), name: 'A5 keys'},
  {t0: 33.85, t1: 34.75, to: H, name: 'A23'},
  {t0: 36.9, t1: 37.8, to: P([0, -2.15, 1.42], [0, 0, 1.22], 41), name: 'A9 sofa'},
  {t0: 39.95, t1: 40.78, to: bay(BAYS[0]), name: 'A16 turn'},
  {t0: 40.78, t1: 43.55, to: bay(BAYS[4]), name: 'A19 truck'},
  {t0: 43.75, t1: 45.15, to: H, via: P([-1.7, -1.4, 2.0], [0.7, 0.1, 0.95], 31), name: 'A23 return'},
  {t0: 47.25, t1: 48.75, to: F0, name: 'A25 loop'},
];
const truckY = pchip([40.78, W(17, 1) + 0.15, W(17, 2) + 0.12, W(17, 3) + 0.12, 43.55], BAYS);
export function camState(pose_: Pose): CamState {
  const {p, at, mm} = pose_, dx = at[0] - p[0], dy = at[1] - p[1], dz = at[2] - p[2];
  return {p: new THREE.Vector3(...p), yaw: (Math.atan2(dy, dx) * 180) / Math.PI, pitch: (Math.atan2(dz, Math.hypot(dx, dy)) * 180) / Math.PI, mm, fov: fovOf(mm)};
}
export function camPose(t: number): Pose {
  const first: Pose = t < 8 ? {...F0, mm: F0.mm * (1 + 0.02 * clamp(t / 2.75))} : F0;
  let from = first, to = first, u = 0, m: Move | undefined;
  for (const k of MOVES) {
    if (t < k.t0) break;
    from = to; to = k.to; m = k; u = smoother(k.t0, k.t1, t);
  }
  if (m?.name === 'A19 truck' && t < m.t1) return bay(truckY(t));
  const mix = (a: number, v: number | undefined, b: number) => (v === undefined ? lerp(a, b, u) : lerp(lerp(a, v, u), lerp(v, b, u), u));
  const p = [0, 1, 2].map((i) => mix(from.p[i], m?.via?.p[i], to.p[i])) as V;
  // the return from the shelf turns its eyes to the plinth ahead of the travel, so it never pans across bare wall
  const ua = m?.name === 'A23 return' ? smoother(m.t0, m.t0 + 0.85, t) : u;
  const at = [0, 1, 2].map((i) => (m?.name === 'A23 return' ? lerp(from.at[i], to.at[i], ua) : mix(from.at[i], m?.via?.at[i], to.at[i]))) as V;
  let mm = mix(from.mm, m?.via?.mm, to.mm);
  return {p, at, mm};
}
/** thumbnails: a stills-only camera override */
export const OVERRIDE: {cam: Pose | null} = {cam: null};
export const camAt = (t: number): CamState => camState(OVERRIDE.cam ?? camPose(t));

// ------------------------------------------------------------------ helpers
const mixV = (a: V, b: V, u: number): V => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** a hop from a to b between t0 and t1, h above the straight line */
const hop = (a: V, b: V, t0: number, t1: number, h: number, t: number): V => { const u = inv(t0, t1, t), p = mixV(a, b, u); p[2] += 4 * h * u * (1 - u); return p; };
const bump = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
const heading = (x0: number, y0: number, x1: number, y1: number) => (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;

// ------------------------------------------------------------------ the hoist and the prisons
export type PrisonName = 'jar' | 'box' | 'tank' | 'ring' | 'freezer' | 'magnet' | 'room';
const HIGH = 3.6;
/** [arrives from, lands at, leaves from, gone at] */
const STAY: Record<PrisonName, [number, number, number, number][]> = {
  jar: [[-9, -9, 9.42, 10.02], [46.65, 47.25, 99, 99]],
  box: [[9.78, 10.38, 14.3, 14.8]],
  tank: [[14.55, 15.1, 19.36, 19.9]],
  ring: [[19.75, 20.2, 24.15, 24.6]],
  freezer: [[24.4, 24.85, 28.8, 29.35]],
  magnet: [[29.15, 29.8, 33.95, 34.5]],
  room: [[34.3, 35.0, 46.25, 46.95]],
};
/** height offset of a prison above the plinth, or null when it is not on the hoist / plinth */
export function hoistZ(n: PrisonName, t: number): number | null {
  for (const [a, b, c, d] of STAY[n]) {
    if (t < a || t >= d) continue;
    if (t < b) return HIGH * (1 - Math.pow(inv(a, b, t), 0.8) * (2 - Math.pow(inv(a, b, t), 0.8)));
    if (t < c) return 0.035 * impulse(t - b, 0.02, 0.09) * (b > 0 ? 1 : 0);
    return HIGH * Math.pow(inv(c, d, t), 2);
  }
  return null;
}
/** which prison the hoist cable holds right now, and the height offset */
export function cableAt(t: number): {n: PrisonName; z: number} | null {
  let best: {n: PrisonName; z: number} | null = null;
  for (const n of Object.keys(STAY) as PrisonName[]) for (const [a, b, c, d] of STAY[n]) {
    if ((t >= a && t < b) || (t >= c && t < d)) { const z = hoistZ(n, t)!; if (!best || z < best.z) best = {n, z}; }
  }
  return best;
}
export const shelfShow = (t: number) => ({jar: t >= 10.02 && t < 46.65, box: t >= 14.8, tank: t >= 19.9, ring: t >= 24.6, freezer: t >= 29.35});

// the jar
const LID0 = (40 * Math.PI) / 180;
export function jarAt(t: number) {
  const u = tau(t);
  let spin = LID0 + 2.2 * u, lidZ = 0, lidX = 0, lidShow = true, lidY = 0;
  if (t >= 1.6 && t < 4.8) { // pops off into the alien's hands, rides out with it, then is screwed back on
    const q = inv(1.6, 1.9, t), a = alienAt(Math.min(t, 4.3));
    const hand: V = [a.p[0], a.p[1], a.p[2] + 0.36 - TOP - 0.55];
    if (t < 4.3) { lidX = hand[0] * q; lidY = hand[1] * q; lidZ = hand[2] * q + 0.12 * 4 * q * (1 - q); spin = LID0 + 2.2 * 1.6; }
    else { const k = smooth(4.3, 4.8, t); lidX = hand[0] * (1 - k); lidY = hand[1] * (1 - k); lidZ = hand[2] * (1 - k) + 0.3 * Math.sin(Math.PI * k); spin = LID0 + 3.5 + 5 * (1 - k); }
  }
  if (t >= 4.8 && t < 40) spin = LID0 + 3.5;
  if (t >= L(3) && t < W(3, 2)) { const o = bump(t, L(3), L(3) + 0.15, W(3, 2) - 0.12, W(3, 2)); lidX = 0.42 * o; lidZ = 0.12 * o; }   // the guard moves it aside to put the alien back
  if (t >= 9.4 && t < 46) { lidShow = true; }
  if (t > 46) { // the fresh jar: the lid drops on after the alien, then starts turning again
    lidShow = t >= 47.94; lidZ = 0.5 * (1 - Math.pow(inv(47.94, 48.14, t), 2)); spin = LID0 + 2.2 * Math.min(0, Math.max(u, 48.16 - LOOP));
  }
  const rock = t > 47.9 ? 0.05 * impulse(t - 47.92, 0.02, 0.18) * Math.sin((t - 47.92) * 18) : 0;
  const tape = t > 40 ? 0 : clamp(inv(W(3, 2), W(3, 5) + 0.3, t));
  return {spin, lidZ, lidX, lidY, lidShow, rock, tape, hole: t > 7.0 && t < 46};
}

// the other prisons' moving parts
export const boxAt = (t: number) => ({lid: 1 - smooth(10.85, 11.0, t) * 1, weld: bump(t, 11.0, 11.08, 11.55, 11.68), seam: inv(11.0, 11.55, t)});
export function tankAt(t: number) {
  const fill = smooth(14.95, 16.1, t) * (1 - inv(W(8, 2), W(8, 4) + 0.2, t));
  return {level: 0.66 * fill, lid: 0.45 * (1 - smooth(15.85, 16.1, t)) + 0.3 * smooth(18.6, 18.85, t), bolts: smooth(16.1, 16.45, t),
    lime: smooth(W(8, 2), W(8, 4), t), straw: t > 16.62 && t < 18.55, bubble: t > 18.2 && t < 19.3 ? t - 18.2 : -1};
}
export const beamsAt = (t: number) => Array.from({length: 6}, (_, i) => clamp((t - (W(9, 4) - 0.35 + i * 0.12)) * 6 / 0.8));
export const ropeAt = (t: number) => {
  const on = t >= 21.95 && t < 24.0;
  // one turn per hop: the rope is under the feet at the top of each hop
  return {on, unplugged: t >= 21.95 && t < 40, phase: ((t - 22.45) / 0.45) * Math.PI * 2};
};
export const freezerAt = (t: number) => ({
  door: 1.9 * (1 - smooth(25.08, 25.28, t)) + 1.75 * stepResp(t - 26.15, 1.3, 0.3),
  frost: clamp(inv(25.25, 26.0, t)) * (1 - smooth(26.2, 26.7, t)),
  ramp: t >= 24.85,
});
export const magnetAt = (t: number) => ({glow: 0.6 + 0.4 * Math.sin((t - 30) * Math.PI * 2)});
export function roomAt(t: number) {
  const a = t - (W(15, 7) + 0.05);
  return {sofaX: -0.02, sofaShow: t >= 35.05, sofaZ: a < 0 ? 0.04 : 0.04 * Math.abs(Math.cos(a * 16)) * Math.exp(-a / 0.12), sofaSlide: 1 - smooth(35.05, 35.38, t),
    tv: smooth(W(15, 10) - 0.02, W(15, 10) + 0.12, t), door: -1.75 * (1 - smooth(W(16, 5) - 0.1, W(16, 5) + 0.4, t)),
    lock: (Math.PI / 2) * smooth(W(16, 7), W(16, 7) + 0.3, t), cushion: 0.04 * stepResp(t - (W(16, 1) + 0.15), 1.6, 0.35) + 0.015 * stepResp(t - W(16, 3), 1.6, 0.35),
    lamp: smooth(34.9, 35.1, t)};
}
/** the room lamp dims the lab outside by 10 percent */
export const dimAt = (t: number) => 1 - 0.1 * bump(t, 36.9, 37.6, 46.3, 46.9);

// ------------------------------------------------------------------ the counter board
const FLIPS: [number, number][] = [[-9, 0], [W(3, 5), 1], [8.95, 0], [11.05, 1], [13.85, 0], [16.05, 1], [19.0, 0], [21.0, 1], [23.9, 0], [25.45, 1], [28.4, 0], [30.45, 1], [33.55, 0], [36.4, 1], [W(16, 3) + 0.25, 2], [46.6, 0]];
export function counterAt(t: number) {
  let n = 0, since = 9;
  for (const [a, v] of FLIPS) if (t >= a) { n = v; since = t - a; }
  const out = stepResp(t - 5.3, 1.6, 0.5) * (1 - smooth(46.3, 47.4, t));
  return {n, flip: since < 0.14 ? since / 0.14 : 1, p: mixV([0.28, 0.36, 1.49], [0.8, 0.45, 2.02], out)};
}

// ------------------------------------------------------------------ ALIEN
export type AlienAct = AlienPose & {show: boolean; p: V; yaw: number; size: number; warm: number; puddle: number; ice: number; iceSpin: number};
const JARP: V = [0, 0, 0.93];
const FLOORA: V = [-0.58, -0.32, 0];
export function alienAt(t: number): AlienAct {
  const u = tau(t);
  const bob = 1 + 0.025 * Math.sin(u * 5.2);
  const base: AlienAct = {show: true, p: JARP, yaw: 270, size: 1, warm: 0, puddle: 0, ice: 0, iceSpin: 0, face: 'smile', sy: bob, ant: 0.1 * Math.sin(u * 4.1), maxXZ: 1.3};
  const m = (o: Partial<AlienAct>): AlienAct => ({...base, ...o});
  const wave = (k: number): V => [-0.14 + 0.022 * Math.sin(k * 11), 0.23 + 0.012 * Math.cos(k * 11), 0.07];
  // L1: waving in the jar; catches the lid
  if (t < 1.55) return m({handR: wave(u)});
  if (t < 2.75) { const c = smooth(1.55, 1.85, t); return m({face: t < 2.0 ? 'surprised' : 'smile', sy: bob - 0.08 * impulse(t - 1.9, 0.03, 0.12), handL: mixV([0.13, 0.1, 0.05], [0.09, 0.33, 0.06], c), handR: mixV([-0.13, 0.1, 0.05], [-0.09, 0.33, 0.06], c)}); }
  // L2: climbs out in three reach-and-pull steps, screws the lid back on, sits on it
  if (t < 4.3) {
    const k = smooth(2.9, 3.35, t) * 0.33 + smooth(3.4, 3.85, t) * 0.33 + smooth(3.9, 4.3, t) * 0.34;
    const out = smooth(3.9, 4.14, t), down = smooth(4.14, 4.3, t);
    return m({p: [0.3 * out, -0.3 * out, lerp(lerp(0.93, 1.53, k), TOP, down)], face: 'calm', sy: bob + 0.18 * Math.sin(Math.PI * ((k * 3) % 1)), maxXZ: 1.15, handL: [0.09, 0.34, 0.03], handR: [-0.09, 0.34, 0.03]});
  }
  if (t < 4.8) return m({p: [0.3, -0.3, TOP], face: 'calm', handL: [0.06, 0.3, 0.1], handR: [-0.16, 0.36 + 0.04 * Math.sin(t * 24), 0.02]});
  if (t < L(3)) return m({p: t < 5.2 ? hop([0.3, -0.3, TOP], [0, 0, 1.53], 4.8, 5.2, 0.45, t) : [0, 0, 1.53], face: 'smile', sy: bob - 0.15 * impulse(t - 5.2, 0.03, 0.14), handR: t > 5.3 ? wave(t) : undefined});
  // L3: the guard drops it back in and tapes the lid
  if (t < W(3, 2)) return m({p: hop([0, 0, 1.53], JARP, L(3) + 0.1, W(3, 2) - 0.08, 0.22, t), face: 'surprised', sy: 1.08, maxXZ: 1.1});
  if (t < L(4)) return m({face: 'calm', look: [0.7 * Math.sin((t - W(3, 2)) * 7), 0.3], sy: bob - 0.1 * impulse(t - W(3, 2) + 0.05, 0.03, 0.14)});
  // L4: melts through the bottom, runs to the edge, drops, reforms on the floor
  if (t < 9.38) {
    const soft = smooth(L(4) + 0.05, W(4, 3) - 0.05, t), flow = smooth(W(4, 3) - 0.1, W(4, 5) + 0.1, t);
    if (t < W(4, 5) + 0.1) return m({p: [0, -0.02 * flow, 0.93 - 0.02 * flow], face: 'calm', sy: lerp(1, 0.14, soft), maxXZ: 1.3, size: 1 - 0.9 * flow, puddle: flow, handL: [0.15, 0.02, 0.06], handR: [-0.15, 0.02, 0.06]});
    const fall = inv(W(4, 5) + 0.1, W(4, 5) + 0.5, t), ref = stepResp(t - (W(4, 5) + 0.5), 3, 0.25);
    const p: V = [FLOORA[0], FLOORA[1], 0];
    if (fall < 1) return m({p: [lerp(0, FLOORA[0], fall), lerp(-0.52, FLOORA[1], fall), 0.9 * (1 - fall * fall)], face: 'surprised', sy: 1.4, size: 0.55, puddle: 1 - fall, maxXZ: 1});
    return m({p, face: 'smile', sy: lerp(0.3, 1, ref), maxXZ: 1.7, size: lerp(0.8, 1, ref), handR: t > W(4, 5) + 0.9 ? wave(t) : undefined});
  }
  // L5: hops into the steel box
  if (t < 10.5) return m({p: FLOORA, face: 'calm', look: [0.8, 0.6]});
  if (t < 12.3) return m({p: t < 10.9 ? hop(FLOORA, [0, 0, 0.95], 10.5, 10.9, 1.1, t) : [0, 0, 0.95], face: 'calm', sy: t < 10.9 ? 1.12 : bob, size: 0.95, maxXZ: 1.1, show: t < 11.0});
  // L6: a noodle out of the keyhole, piles up, pops back into shape, hands over the key
  if (t < W(6, 2)) return m({show: false});
  if (t < 14.55) {
    const pile = inv(W(6, 2), W(6, 4) + 0.15, t), pop = stepResp(t - (W(6, 4) + 0.15), 3, 0.25);
    const give = smooth(13.75, 14.0, t);
    return m({p: [0.21, -0.4, TOP], size: t < W(6, 4) + 0.15 ? lerp(0.15, 0.85, pile) : lerp(0.85, 0.92, pop), sy: t < W(6, 4) + 0.15 ? 0.35 : lerp(0.35, 1, pop), maxXZ: 1.8, face: t < 13.5 ? 'calm' : 'smile',
      handL: t > 13.65 ? mixV([0.15, 0.09, 0.04], [0.2, 0.2, 0.06], give) : undefined});
  }
  // L7: into the tank
  if (t < 14.85) return m({p: [0.21, -0.4, TOP], size: 0.92, face: 'calm'});
  const TK: V = [0, 0, 1.13];
  if (t < 15.45) return m({p: hop([0.21, -0.4, TOP], [0, -0.02, 1.2], 14.85, 15.45, 0.95, t), size: 0.95, face: 'surprised', sy: 1.1});
  if (t < 16.6) return m({p: [0, -0.02, TK[2] + 0.07 + 0.03 * Math.sin((t - 15.45) * 5)], face: 'calm', sy: 1, ant: 0.25 * Math.sin(t * 3)});
  // L8: drinks the tank, swells, burps, shrinks, slips out
  if (t < 19.45) {
    const k = inv(W(8, 2), W(8, 4) + 0.2, t), size = Math.cbrt(1 + 3.6 * k);
    const shrink = smooth(W(8, 5), W(8, 5) + 0.5, t);
    const z = lerp(1.2, 0.92, k);
    if (t < 18.85) return m({p: [0, 0, lerp(z, 1.69, smooth(18.5, 18.85, t))], size: lerp(size, 0.8, shrink), face: t < 18.15 ? 'calm' : t < 18.5 ? 'surprised' : 'smug', look: [0, -0.6 * (1 - shrink)], sy: 1 - 0.12 * impulse(t - 18.2, 0.04, 0.2), maxXZ: 1.05,
      handL: t < 18.5 ? [0.03, 0.09, 0.15] : undefined, handR: t < 18.5 ? [-0.03, 0.09, 0.15] : undefined});
    // out through the gap under the raised lid: over the front rim first, then down
    if (t < 19.1) return m({p: [0, -0.43 * smooth(18.85, 19.1, t), 1.69], size: 0.8, face: 'smug', sy: 0.9});
    return m({p: hop([0, -0.43, 1.69], [0.02, -0.42, TOP], 19.1, 19.45, 0.02, t), size: 0.8, face: 'smug', sy: 1.1});
  }
  // L9: into the middle of the laser ring
  if (t < 20.2) return m({p: [0.02, -0.42, TOP], size: lerp(0.8, 1, smooth(19.3, 19.8, t)), sy: bob - 0.12 * impulse(t - 19.32, 0.03, 0.12), face: 'calm', look: [0, 0.8]});
  if (t < 21.65) return m({p: t < 20.55 ? hop([0.02, -0.42, TOP], [0, 0, TOP], 20.2, 20.55, 0.42, t) : [0, 0, TOP], face: t < 21 ? 'calm' : 'surprised', look: [t > 21 ? Math.sin((t - 21) * 6) : 0, 0.2]});
  // L10: skips with a beam, then hops out through the gap
  if (t < 24.0) {
    const g = smooth(21.65, 22.0, t);
    let z = TOP; for (const t0 of [22.22, 22.67, 23.12]) { const q = (t - t0) / 0.45; if (q > 0 && q < 1) z = TOP + 0.25 * 4 * q * (1 - q); }
    if (t > 23.6) return m({p: hop([0, 0, TOP], [0.0, -0.43, TOP], 23.6, 24.0, 0.3, t), face: 'smug', sy: 1.08});
    return m({p: [0, -0.01, z], face: 'smile', sy: z > TOP ? 1.06 : bob - 0.08, handL: mixV([0.15, 0.09, 0.05], [0.19, 0.15, 0.05], g), handR: mixV([-0.15, 0.09, 0.05], [-0.19, 0.15, 0.05], g)});
  }
  // L11: into the freezer, frozen solid
  const INF: V = [0, -0.04, 0.95];
  if (t < 24.75) return m({p: [0.0, -0.43, TOP], face: 'calm', look: [0, 0.8]});
  if (t < 25.35) return m({p: hop([0, -0.43, TOP], INF, 24.75, 25.05, 0.16, t), size: 0.95, face: 'calm', handR: t > 25.0 ? wave(t) : undefined});
  if (t < 26.8) return m({p: INF, ice: 1, show: true});
  // L12: the ice cube slides down the ramp and across the floor, then thaws and waves
  if (t < 28.35) {
    const p = slidePos(t);
    return m({p, ice: 1, iceSpin: 0.5 * smooth(27.3, 28.3, t)});
  }
  const END = slidePos(28.35);
  if (t < 29.55) { const th = stepResp(t - 28.35, 3, 0.3); return m({p: END, sy: lerp(0.6, 1, th), face: 'smile', handR: t > 28.55 ? wave(t) : undefined}); }
  // L13: up into the magnet chamber
  const MZ: V = [0, 0, 1.2];
  const hover = (tt: number): V => [0, 0, MZ[2] + 0.02 * Math.sin((tt - 30.2) * Math.PI * 2)];
  if (t < 30.25) return m({p: hop(END, hover(30.25), 29.65, 30.25, 0.55, t), face: 'surprised', sy: 1.1});
  // L14: the keys and the fillings
  if (t < 33.5) return m({p: hover(t), yaw: 270 + (t < 31.0 ? 360 * smoother(30.25, 31.0, t) : 16 * Math.sin((t - 31) * 1.6)), face: t < W(14, 5) ? 'calm' : t < W(14, 6) ? 'smile' : 'smug',
    handL: t > 30.9 ? mixV([0.16, 0.12, 0.05], [0.17, 0.2, 0.1], smooth(W(14, 4), W(14, 5), t)) : undefined, ant: 0.3 * Math.sin(t * 2.4)});
  if (t < 34.05) return m({p: hop(hover(33.5), [0.0, -0.44, TOP], 33.5, 34.05, 0.25, t), face: 'smile'});
  // L15: hides behind the plinth and peeks round it while the room arrives
  if (t < 34.5) return m({p: hop([0, -0.44, TOP], [-0.75, 0.1, 0], 34.05, 34.5, 0.3, t), face: 'calm'});
  if (t < 36.45) { const peek = smooth(35.75, 36.2, t); return m({p: [lerp(-0.6, -0.78, peek), 0.15, 0], face: peek > 0.5 ? 'surprised' : 'calm', look: [0.8, 0.7], ant: 0.25 * (1 - peek), sy: bob + 0.1 * peek}); }
  // L16: walks in, sits, sinks, takes the remote, locks the door
  const SEAT: V = [-0.04, 0.05, 1.09];
  if (t < 37.35) {
    const p: V = t < 36.7 ? hop([-0.78, 0.15, 0], [-0.45, -0.75, 0], 36.45, 36.7, 0.06, t) : t < 37.05 ? hop([-0.45, -0.75, 0], [0, -0.43, 0.94], 36.7, 37.05, 0.35, t) : hop([0, -0.43, 0.94], SEAT, 37.05, 37.33, 0.14, t);
    return m({p, warm: smooth(37.05, 37.25, t), face: 'smile', sy: 1.08});
  }
  const r = roomAt(t);
  const sit = m({p: [SEAT[0], SEAT[1], SEAT[2] - r.cushion], warm: 1, sy: 1 - 0.12 * stepResp(t - W(16, 1), 1.6, 0.35) - 0.05 * impulse(t - 37.3, 0.04, 0.2), maxXZ: 1.2,
    face: t < W(16, 3) ? 'smile' : t < W(16, 4) ? 'calm' : 'smug', handL: t > W(16, 2) ? [0.16, 0.13, 0.11] : undefined});
  if (t < W(16, 5)) return sit;
  if (t < 44.6) { const reach = bump(t, W(16, 7) - 0.3, W(16, 7), W(16, 7) + 0.4, W(16, 7) + 0.7);
    return {...sit, handR: mixV([-0.15, 0.09, 0.05], [0.43, 0.14, 0.34], reach)}; }
  // L18: lounges, waves the guard away; the room is hoisted up with it
  if (t < 46.25) return {...sit, face: 'smug', handR: t > W(18, 1) - 0.4 ? [-0.2 + 0.05 * Math.sin(t * 13), 0.2, 0.12] : undefined, look: [0.6, 0.2]};
  if (t < 46.95) { const z = hoistZ('room', t) ?? HIGH; return {...sit, p: [SEAT[0], SEAT[1], SEAT[2] - r.cushion + z], face: 'smile', handR: wave(t)}; }
  // drops 1.2 m into the fresh jar, lands with a small bounce
  if (t < 47.22) return m({show: false});
  const a = t - 47.22, T = 0.68;
  const z = a < T ? 0.93 + 2.25 * (1 - (a / T) ** 2) : 0.93 + 0.045 * Math.sin(clamp((a - T) / 0.19) * Math.PI);
  return m({p: [0, 0, z], face: a < T ? 'surprised' : 'smile', sy: a < T ? 1.15 : 1 + 0.025 * Math.sin(u * 5.2) - 0.22 * impulse(a - T, 0.03, 0.13),
    handR: t > 48.05 ? mixV([-0.15, 0.09, 0.05], wave(u), smooth(48.05, 48.4, t)) : undefined, ant: 0.1 * Math.sin(u * 4.1), maxXZ: 1.2});
}
/** the ice cube's path: down the ramp, then a curve on the floor with a steady deceleration */
export const RAMP: [V, V] = [[-0.01, -0.5, 0.905], [0.13, -0.98, 0.02]];
export function slidePos(t: number): V {
  const t0 = W(12, 3) - 0.15, ramp = 0.45;
  if (t < t0) return [-0.01 * smooth(t0 - 0.4, t0, t), -0.04 - 0.46 * smooth(t0 - 0.4, t0, t), lerp(0.95, 0.91, smooth(t0 - 0.4, t0, t))];
  if (t < t0 + ramp) { const q = inv(t0, t0 + ramp, t); return mixV([-0.01, -0.5, 0.91], RAMP[1], q * q); }
  const T = 28.3 - t0 - ramp, a = clamp(t - t0 - ramp, 0, T), s = (a - (a * a) / (2 * T)) / (T / 2);
  const A = RAMP[1], B: V = [0.55, -1.05, 0], C: V = [0.66, -0.52, 0];
  return [lerp(lerp(A[0], B[0], s), lerp(B[0], C[0], s), s), lerp(lerp(A[1], B[1], s), lerp(B[1], C[1], s), s), 0.01];
}

// ------------------------------------------------------------------ GUARD
export type Actor = {show: boolean; p: V; face: number; pose: Pose3; reachL?: V; reachR?: V; keys: boolean; torch: number; breath: number};
export const GP: V = [0.76, 0.02, 0];
export function guardAt(t: number): Actor {
  const mk = (o: Partial<Pose3> = {}, rl?: V, rr?: V, face = 232, p: V = GP): Actor => ({show: true, p, face, pose: pose(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))), reachL: rl, reachR: rr, keys: t < W(14, 5) || t > 46, torch: 0, breath: 0});
  const idle = 0.008 * Math.sin(t * 2.3);
  const hips: [number, number, number] = [0.1, 0.55, 1.2];
  const hidden: Actor = {...mk(), show: false};
  if (t < 3.0) return hidden;
  // L2: walks in from the right, stops as the camera lands
  if (t < 5.15) {
    const u = inv(3.0, 5.15, t), s = u * u * (3 - 2 * u), x = lerp(2.15, GP[0], s), dist = (2.15 - GP[0]) * s, v = ((2.15 - GP[0]) * 6 * u * (1 - u)) / 2.15;
    return mk({walk: clamp(v / 0.8), phase: dist / 0.77, expr: 'calm'}, undefined, undefined, lerp(180, 232, smooth(4.75, 5.15, t)), [x, GP[1], 0]);
  }
  if (t < L(3)) return mk({expr: 'puzzled', bob: idle, head: [-0.2, 0.2, 0]});
  // L3: puts the alien back, winds the tape in three loops, steps back pleased
  if (t < W(3, 2)) { const a = alienAt(t).p; return mk({expr: 'calm', lean: 0.16, head: [-0.1, 0.25, 0]}, undefined, [a[0] + 0.14, a[1] - 0.1, a[2] + 0.12]); }
  if (t < W(3, 5) + 0.3) { const th = jarAt(t).tape * Math.PI * 6; return mk({expr: 'calm', lean: 0.2, head: [-0.15, 0.3, 0]}, undefined, [0.27 + 0.05 * Math.cos(th), -0.2 + 0.09 * Math.sin(th), 1.4 + 0.07 * Math.cos(th)]); }
  if (t < L(4)) return mk({expr: 'smile', armL: hips, armR: hips});
  // L4
  if (t < L(5)) return mk({expr: t < W(4, 2) ? 'calm' : 'shocked', lean: 0.12 * smooth(W(4, 2), W(4, 4), t), head: [-0.15 - 0.3 * smooth(9.0, 9.3, t), 0.3, 0]});
  // L5: welds the box shut
  if (t < L(6)) {
    const b = boxAt(t);
    if (t > 10.95 && t < 11.7) { const k = b.seam; return {...mk({expr: 'calm', lean: 0.24, squat: 0.25, head: [-0.1, 0.3, 0]}, undefined, [0.36 - 0.06 * k, -0.33, 1.36 + 0.02 * Math.sin(t * 30)]), torch: b.weld}; }
    return mk({expr: t > 11.6 ? 'smile' : 'calm', bob: idle});
  }
  // L6: takes the key, puzzled
  if (t < L(7)) return mk({expr: t < W(6, 5) ? 'calm' : 'puzzled', lean: 0.14, head: [-0.2, 0.3, 0]}, undefined, t > 13.7 ? [0.46, -0.35, 1.14] : undefined);
  if (t < L(8)) return mk({expr: t > 16.0 ? 'smile' : 'calm', armL: hips, armR: hips, bob: idle, head: [0, 0.05, 0]});
  if (t < L(9)) return mk({expr: t < W(8, 2) ? 'calm' : 'shocked', lean: -0.06 * smooth(W(8, 2), W(8, 4), t), head: [0, 0.05, 0]});
  if (t < L(10)) return mk({expr: t > 20.7 ? 'smile' : 'calm', armL: t > 20.9 ? hips : undefined, armR: t > 20.9 ? hips : undefined, bob: idle});
  if (t < L(11)) return mk({expr: t < W(10, 3) ? 'puzzled' : 'shocked', head: [-0.1, 0.15, 0.2 * smooth(22.4, 22.8, t)], bob: idle});
  // L11: shuts the freezer door, breathes on his hands
  if (t < L(12)) {
    if (t > 24.9 && t < 25.35) { const d = freezerAt(t).door; return mk({expr: 'calm', lean: 0.2, head: [-0.1, 0.25, 0]}, undefined, [-0.25 + 0.55 * Math.cos(d), -0.3 - 0.55 * Math.sin(d), 1.25]); }
    return {...mk({expr: t > 25.4 ? 'smile' : 'calm', armL: hips, armR: hips, bob: idle}), breath: t > 25.3 ? 1 : 0};
  }
  // L12: watches the cube go past the boots
  if (t < L(13)) { const c = slidePos(t); const h = heading(GP[0], GP[1], c[0], c[1]);
    return mk({expr: 'shocked', head: [0, 0.45 * smooth(26.6, 27.4, t), 0], shrug: 0.5 * bump(t, 28.3, 28.5, 28.7, 28.85)}, undefined, undefined, lerp(232, h < 0 ? h + 360 : h, 0.5 * smooth(26.9, 27.4, t) * (1 - smooth(28.5, 28.8, t)))); }
  if (t < L(14)) return mk({expr: t > 30.2 ? 'smile' : 'calm', armL: hips, armR: hips, head: [0, -0.05, 0], bob: idle});
  // L14: leans toward the magnet, pats the empty belt, mouth open
  if (t < L(15)) {
    const pull = smooth(W(14, 4) - 0.1, W(14, 4) + 0.2, t) * (1 - smooth(33.5, 33.9, t));
    const pat = t > W(14, 5) + 0.1 && t < W(14, 7);
    return mk({expr: t > W(14, 4) - 0.1 ? 'shocked' : 'calm', lean: 0.14 * pull, head: [-0.1 * pull, -0.05, 0]}, undefined, pat ? [0.56 + 0.04 * Math.sin(t * 18), -0.2, 0.86] : undefined, 222);
  }
  // L15: slides in the sofa, then the TV
  if (t < L(16)) {
    if (t > 34.95 && t < 35.5) { const s = roomAt(t).sofaSlide; return mk({expr: 'calm', lean: 0.24, squat: 0.3, head: [-0.15, 0.3, 0]}, undefined, [0.26 + 0.12 * s, -0.33 - 0.3 * s, 1.12]); }
    return mk({expr: t > 36.3 ? 'puzzled' : 'smile', bob: idle, head: [t > 35.8 ? 0.35 : -0.1, 0.1, 0]});
  }
  if (t < L(17)) return mk({expr: t < W(16, 5) ? 'smile' : 'puzzled', armL: hips, armR: hips, bob: idle, head: [-0.1, 0.1, 0]});
  // L18: shoulders drop
  if (t < 46.3) { const d = smooth(W(18, 1) - 0.1, W(18, 1) + 0.5, t); return mk({expr: d > 0.3 ? 'sad' : 'calm', lean: 0.14 * d, shrug: -0.8 * d, head: [-0.15, 0.28 * d, 0], armL: [-0.05 * d, 0.02, 0.1], armR: [-0.05 * d, 0.02, 0.1]}); }
  if (t < 48.75) return mk({expr: t < 47.3 ? 'sad' : 'shocked', lean: 0.14 * (1 - smooth(46.4, 46.9, t)), head: [-0.15, 0.25 - 0.45 * bump(t, 46.3, 46.6, 47.1, 47.6), 0]});
  return hidden;
}
/** breath puffs (start times) */
export const BREATH = [25.4, 25.75];

// ------------------------------------------------------------------ flying keys and fillings
export function keysAt(t: number): {show: boolean; p: V; spin: number} {
  const t0 = W(14, 5), dur = 0.5;
  if (t >= 13.62 && t < 14.0) return {show: false, p: [0, 0, 0], spin: 0};
  if (t < t0 || t > 33.75) return {show: false, p: [0, 0, 0], spin: 0};
  const u = Math.pow(inv(t0, t0 + dur, t), 2);
  const from: V = [0.55, -0.18, 0.86], to: V = [0.17, -0.1, 1.4];
  const p = mixV(from, to, u); p[2] += 0.22 * Math.sin(Math.PI * u);
  return {show: t < 33.55, p, spin: u < 1 ? u * 9 : 0.3 * Math.sin((t - t0) * 6)};
}
export function fillingAt(t: number, i: number): {show: boolean; p: V} {
  const t0 = W(14, 7) - 0.05 + i * 0.1;
  if (t < t0 || t > 33.55) return {show: false, p: [0, 0, 0]};
  const u = Math.pow(inv(t0, t0 + 0.45, t), 2);
  const a = (t - t0 - 0.45) * 7 + i * Math.PI;
  const orbit: V = [0.3 * Math.cos(a), 0.3 * Math.sin(a), 1.36 + 0.03 * Math.sin(a * 2)];
  const mouth: V = [0.6, -0.12, 1.5];
  return {show: true, p: mixV(mouth, orbit, u)};
}

// ------------------------------------------------------------------ recap ticks
export const TICKS = [0, 1, 2, 3, 4].map((i) => W(17, i) + 0.08);

// ------------------------------------------------------------------ titles: [set-up, payoff, set-up time, payoff time, until]
export const TITLES: [string, string, number, number, number][] = [
  ['THIS ALIEN', 'NEVER STAYS', 0.05, 0.36, 2.7],
  ['', 'ONE JAR', W(2, 3), W(2, 3), L(3) - 0.05],
  ['SO YOU…', 'TAPE IT', L(3), W(3, 2), L(4) - 0.05],
  ['BUT…', 'MELTS', L(4), W(4, 2), L(5) - 0.05],
  ['SO YOU…', 'STEEL', L(5), W(5, 5), L(6) - 0.05],
  ['BUT…', 'KEYHOLE', L(6), W(6, 6), L(7) - 0.05],
  ['SO YOU…', 'SINK IT', L(7), W(7, 6), L(8) - 0.05],
  ['BUT…', 'DRINKS', L(8), W(8, 2), 18.6],
  ['SO YOU…', 'LASERS', L(9), W(9, 6), L(10) - 0.05],
  ['BUT…', 'SKIPPING', L(10), W(10, 6), L(11) - 0.05],
  ['SO YOU…', 'FREEZE IT', L(11), W(11, 2), L(12) - 0.05],
  ['BUT…', 'SLIDES', L(12), W(12, 4), L(13) - 0.05],
  ['SO YOU…', 'MAGNETS', L(13), W(13, 6), L(14) - 0.05],
  ['BUT…', 'YOUR KEYS', L(14), W(14, 5), L(15) - 0.05],
  ['SO YOU…', 'A SOFA', L(15), W(15, 7), L(16) - 0.05],
  ['', 'IT STAYS', W(16, 4), W(16, 4), 39.95],
  ['', '✓ ×5', W(17, 0), W(17, 0), L(18) - 0.15],
  ['CONGRATS', 'YOUR SOFA', L(18), W(18, 3), 47.2],
];
