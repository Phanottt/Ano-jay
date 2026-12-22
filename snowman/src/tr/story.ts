// "How to keep a snowman alive in the desert" as a pure function of time (seconds), timed to the real voice-over (vo.ts).
// One continuous take that loops: the last frame is frame 0 (the thermometer insert). Blender coordinates (X east, Y north, Z up).
// Site: the snowman stands on the painted X at SN = (0.7, 0); the freezer box spans x -1.5..1.5, y -0.75..1.25 (front wall at y = -0.75).
import {type Key, makeCam, type CamState} from './camera';
import {clamp, impulse, inv, lerp, plin, psmooth, smooth, smoother, stepResp} from './math';
import {TOTAL, WORDS} from './vo';
import {pose, type Arm, type Pose3} from './chars/cast3d';
import type {Mood} from './mood';
import {FREEZER, SN, SOCKET, TH_OUT} from './world/desert';

type V = [number, number, number];
export const MOOD: Mood = 'clean';
export const LOOP = TOTAL;

// ------------------------------------------------------------------ voice-over times
const byLine: number[][] = [];
WORDS.forEach((w) => { (byLine[w[3]] ??= []).push(w[1]); });
export const W = (line: number, k: number) => byLine[line - 1][k];   // start of the k-th word of line (1-based)

// ------------------------------------------------------------------ camera
const H = (t: number, o: Partial<Key> = {}): Key => ({t, p: [0, -7, 3.2], at: [0, 0.25, 1.1], mm: 28, ...o});
/** frame 0 and the last frame: the finished snowman, close (payoff first); the film cuts to the thermometer at HOOK_END */
export const HOOK_END = 0, HOOK_T = 73.0;   // for t < HOOK_END the world is shown as it is at HOOK_T + t (the finished state)
const START: Key = {t: 0, p: [4.6, -4.4, 1.95], at: [4.6, -2.2, 0.85], mm: 40};

const ypOf = (k: Key): [number, number] => {
  if (!k.at) return [k.yaw!, k.pitch!];
  const dx = k.at[0] - k.p[0], dy = k.at[1] - k.p[1], dz = k.at[2] - k.p[2];
  return [k.yaw ?? (Math.atan2(dy, dx) * 180) / Math.PI, k.pitch ?? (Math.atan2(dz, Math.hypot(dx, dy)) * 180) / Math.PI];
};
/** whip-pan cut between frames n and n+1 (60 fps): spin away from key a, cut, land spinning into key b */
const whip = (a: Key, b: Key, n: number, deg = 75, to: Partial<Key> = {}): Key[] => {
  const tc = n / 60 + 0.005, [ya, pa] = ypOf(a), [yb, pb] = ypOf(b);
  return [{t: tc, p: a.p, yaw: ya + deg, pitch: pa, mm: a.mm}, {t: tc + 0.004, p: b.p, yaw: yb - deg, pitch: pb, mm: b.mm, spin: 1, ...to}];
};
const fr = (s: number) => Math.round(s * 60);

const K_L2a: Key = {t: 8.8, p: [-0.4, -3.1, 1.05], at: [SN[0], 0, 0.95], mm: 40, stop: true};
const K_L2b: Key = {t: 8.95, p: [4.4, -1.8, 0.9], at: [-1.8, 0.3, 0.95], mm: 35};
const K_L2bE: Key = {t: 11.5, p: [5.4, -4.8, 1.6], at: [-0.5, 0.2, 1.0], mm: 36, stop: true};
const K_L3: Key = {t: 11.7, p: [0.7, -3.9, 0.6], at: [0.7, 0, 0.95], mm: 24};
const K_L3E: Key = {t: 13.6, p: [0.7, -3.75, 0.6], at: [0.7, 0, 0.95], mm: 24};
const K_L5: Key = {t: 15.8, p: [-2.3, -1.65, 1.72], at: [-0.62, -1.0, 1.7], mm: 50};
const K_L6: Key = {t: 17.52, p: [-2.6, -3.8, 1.5], at: [-0.4, -0.9, 1.5], mm: 32};
const K_L8: Key = {t: 23.4, p: [-1.55, -3.4, 2.7], at: [-0.7, -0.9, 1.8], mm: 35};
const K_L9: Key = {t: 27.35, p: [3.0, -1.9, 1.0], at: [SOCKET[0], SOCKET[1], 0.65], mm: 50};
const K_L10: Key = {t: 31.2, p: [1.8, -3.2, 4.5], at: [0, 0.25, 2.6], mm: 32};
const K_TI: Key = {t: 35.62, p: [-0.95, -1.45, 1.2], at: [-1.0, 1.1, 1.2], mm: 55};
const K_L12: Key = {t: 41.5, p: [-2.6, -3.3, 0.85], at: [-1.4, -1.0, 0.7], mm: 35};
const K_ST: Key = {t: 46.4, p: [0.4, -9.5, 0.7], at: [0.3, -6.2, 1.4], mm: 24};
const K_MOUND: Key = {t: 48.45, p: [0, -7.2, 2.2], at: [0, 0.1, 1.6], mm: 24};
const K_L15: Key = {t: 52.62, p: [0.77, -1.5, 1.6], at: [SN[0], 0, 1.52], mm: 50};
const K_L16: Key = {t: 53.97, p: [0.25, -1.7, 1.68], at: [SN[0], -0.2, 1.58], mm: 50};
const K_L17: Key = {t: 58.35, p: [-1.3, -3.7, 2.0], at: [0.5, -0.7, 1.55], mm: 40};
const K_L17b: Key = {t: 60.12, p: [0.5, -1.7, 1.62], at: [SN[0], -0.2, 1.56], mm: 50};
const K_L18: Key = {t: 60.5, p: [0.0, -1.55, 2.4], at: [SN[0], -0.3, 1.5], mm: 45};
const K_L19: Key = {t: 62.5, p: [-1.35, -1.42, 1.5], at: [-1.0, 1.0, 1.2], mm: 35};

export const KEYS: Key[] = [
  START,
  {t: 1.0, p: [4.66, -4.4, 1.96], at: [4.66, -2.2, 0.86], mm: 40},
  // 1b the surroundings: pull away from the thermometer, over the dunes and rocks to the east, across the cacti to the west, down onto the lot
  {t: 1.7, p: [4.9, -5.4, 2.4], at: [6.5, 0.5, 1.4], mm: 32},
  {t: 2.5, p: [5.2, -6.4, 2.9], at: [9.0, 4.5, 1.8], mm: 28},
  {t: 3.3, p: [2.8, -7.0, 3.5], at: [-3.0, 6.0, 1.7], mm: 26},
  {t: 4.1, p: [1.0, -6.9, 3.3], at: [0.4, 0.3, 1.0], mm: 28},
  {t: 5.2, p: [0.3, -7.0, 3.2], at: [0.2, 0.25, 1.1], mm: 28},
  H(6.35, {stop: true}),
  // 2a descend and push in on the stack
  {t: 7.3, p: [0.1, -4.6, 1.8], at: [SN[0], -0.2, 0.7], mm: 32},
  {t: 8.2, p: [-0.3, -3.3, 1.0], at: [SN[0], -0.2, 0.7], mm: 36},
  // one moving camera: from the stack, round the front of the lot to the truck (no cut)
  {...K_L2a, t: 8.5, stop: false},
  {t: 9.0, p: [3.4, -4.8, 1.3], at: [-0.4, 0.3, 1.0], mm: 36},
  {...K_L2b, t: 9.7},
  {t: 10.1, p: [4.5, -2.3, 1.1], at: [-1.9, 0.3, 1.0], mm: 34},
  {t: 10.8, p: [5.0, -4.0, 1.4], at: [-0.9, 0.2, 1.0], mm: 36},
  // 3 knee height, straight on: eased round from the truck to the snowman
  {...K_L2bE, t: 11.2, stop: false},
  {...K_L3, t: 12.1}, K_L3E,
  // 4 whip onto H, slow dolly in
  ...whip(K_L3E, H(13.8), fr(13.7), 75),
  H(13.8),
  // 5 the dolly-in ends beside the guy at the wall, then one pull back shows him and the box
  {t: 15.5, p: [-0.9, -3.8, 1.9], at: [-0.5, -0.4, 1.5], mm: 38},
  {t: 16.6, p: [-1.2, -5.0, 2.5], at: [-0.2, 0, 1.4], mm: 32},
  H(17.35, {mm: 30}),
  // 6 glass wall: the camera glides on from H along the front (no cut)
  {t: 18.1, p: [-2.4, -4.0, 1.6], at: [-0.4, -0.9, 1.5], mm: 32},
  {t: 18.6, p: [-0.6, -3.6, 1.5], at: [0.1, -0.6, 1.4], mm: 36}, {t: 19.1, p: [0.4, -2.5, 1.5], at: [SN[0], 0, 1.45], mm: 44},
  // 7 the sun pours in: close and slow, then tilt down to the plant
  {t: 21.0, p: [0.5, -1.95, 1.5], at: [SN[0], 0, 1.4], mm: 50},
  {t: 21.4, p: [0.3, -1.9, 1.2], at: [-0.1, 0, 0.95], mm: 45},
  {t: 22.3, p: [0.0, -1.8, 0.55], at: [-0.35, 0, 0.4], mm: 40, stop: true},
  // 8 mirror film: behind the shoulder on the ladder, then follow the reflected beam up
  {t: 23.1, p: [0.0, -1.8, 0.55], at: [-0.35, 0, 0.4], mm: 40},
  {...K_L8, t: 24.2},
  {t: 25.5, p: [-1.45, -3.3, 2.65], at: [-0.65, -0.9, 1.75], mm: 35},
  {t: 26.1, p: [0.2, -4.8, 1.8], at: [2.2, -2.2, 3.4], mm: 32},
  {t: 26.8, p: [0.3, -6.2, 2.9], at: [0.6, 0, 1.6], mm: 28},
  H(27.15, {stop: true}),
  // 9 power: plug close-up, pull back along the cord to a high wide
  ...whip(H(27.15, {stop: true}), K_L9, fr(27.28), 70),
  K_L9, {t: 28.2, p: [2.95, -1.9, 1.0], at: [SOCKET[0], SOCKET[1], 0.65], mm: 50},
  {t: 28.9, p: [2.2, -5.5, 3.8], at: [5.0, -1.0, 0.5], mm: 30},
  {t: 29.8, p: [1.0, -8, 6.0], at: [8, -1, 0.6], mm: 24},
  {t: 31.0, p: [1.6, -8.5, 6.3], at: [9, -1, 0.6], mm: 24, stop: true},
  // 10 solar panels on the roof; tilt up to the sun; whip to the thermometer inside
  ...whip({t: 31.0, p: [1.6, -8.5, 6.3], at: [9, -1, 0.6], mm: 24}, K_L10, fr(31.12), 70),
  K_L10, {t: 32.6, p: [1.4, -3.0, 4.2], at: [0, 0.25, 2.6], mm: 32}, {t: 33.7, p: [0.6, -3.4, 4.0], at: [0, 0.25, 2.8], mm: 32},
  {t: 34.5, p: [0.1, -6.0, 2.4], yaw: 90, pitch: 30, mm: 24},
  {t: 35.4, p: [0.0, -6.0, 2.4], yaw: 90, pitch: 38, mm: 24, stop: true},
  ...whip({t: 35.4, p: [0.0, -6.0, 2.4], yaw: 90, pitch: 38, mm: 24}, K_TI, fr(35.55), 75),
  K_TI, {t: 36.5, p: [-0.95, -1.5, 1.2], at: [-1.0, 1.1, 1.2], mm: 55},
  {t: 37.15, p: [0.4, -2.7, 1.6], at: [SN[0], 0, 1.3], mm: 40, stop: true},
  // 11 night: H locked with a creep
  ...whip({t: 37.15, p: [0.4, -2.7, 1.6], at: [SN[0], 0, 1.3], mm: 40}, H(37.58), fr(37.5), 75),
  H(37.58), H(41.3, {p: [0.1, -6.9, 3.2]}),
  // 12 batteries: truck along the row, then H for the time-lapse
  ...whip(H(41.3, {p: [0.1, -6.9, 3.2]}), K_L12, fr(41.38), 70),
  K_L12, {t: 42.85, p: [-0.4, -3.3, 0.85], at: [0.8, -1.0, 0.7], mm: 35},
  ...whip({t: 42.85, p: [-0.4, -3.3, 0.85], at: [0.8, -1.0, 0.7], mm: 35}, H(43.05), fr(42.95), 70),
  H(43.05), H(46.2, {p: [0.1, -6.9, 3.2], mm: 29}),
  // 13 sandstorm: look back, the wall hits, whip with the wind onto the mound
  ...whip(H(46.2, {p: [0.1, -6.9, 3.2], mm: 29}), K_ST, fr(46.3), 80),
  K_ST, {t: 46.95, p: [0.4, -9.5, 0.7], yaw: 90, pitch: 4, mm: 24},
  {t: 47.4, p: [0.4, -9.5, 0.7], yaw: -92, pitch: 5, mm: 24}, {t: 47.95, p: [0.4, -9.5, 0.7], yaw: -92, pitch: 5, mm: 24},
  ...whip({t: 47.95, p: [0.4, -9.5, 0.7], yaw: -92, pitch: 5, mm: 24}, K_MOUND, fr(48.35), 90),
  K_MOUND, {t: 48.95, p: [0, -7.0, 2.2], at: [0, 0.1, 1.6], mm: 24},
  // 14 curve the roof
  ...whip({t: 48.95, p: [0, -7.0, 2.2], at: [0, 0.1, 1.6], mm: 24}, H(49.08, {p: [-0.3, -6.6, 2.9]}), fr(49.02), 70),
  H(49.08, {p: [-0.3, -6.6, 2.9]}), {t: 50.7, p: [0.2, -7.5, 3.4], at: [0, 0.25, 1.4], mm: 30},
  {t: 51.3, p: [1.1, -6.3, 3.7], at: [0, 0.25, 2.9], mm: 36}, H(52.1),
  // 15 extreme close-up on the blank face (held on purpose): a quick eased push in from H
  {...K_L15, t: 52.95}, {t: 53.4, p: [0.74, -1.4, 1.6], at: [SN[0], 0, 1.52], mm: 52}, {t: 53.9, p: [0.74, -1.38, 1.6], at: [SN[0], 0, 1.52], mm: 52, stop: true},
  // 16 the face: push in on the eyes, glide down to the nose, pull back to the scarf
  ...whip({t: 53.9, p: [0.74, -1.38, 1.6], at: [SN[0], 0, 1.52], mm: 52, stop: true}, K_L16, fr(53.92), 60),
  K_L16, {t: 55.4, p: [0.3, -1.5, 1.65], at: [SN[0], -0.2, 1.57], mm: 56}, {t: 56.0, p: [0.35, -1.5, 1.5], at: [SN[0], -0.25, 1.5], mm: 50},
  {t: 56.8, p: [0.4, -2.0, 1.65], at: [SN[0], 0, 1.5], mm: 44}, {t: 57.7, p: [0.5, -2.3, 1.7], at: [SN[0], 0, 1.45], mm: 40},
  // 17 camel: one eased glide round to over-the-shoulder, a quick pan to the shocked face (no cuts)
  {...K_L17, t: 58.75},
  {t: 59.6, p: [-1.2, -3.6, 2.0], at: [0.5, -0.7, 1.55], mm: 40},
  {...K_L17b, t: 60.3},
  {t: 60.55, p: [0.52, -1.65, 1.62], at: [SN[0], -0.2, 1.56], mm: 50},
  // 18 swap the carrot, look back at the camel, glide on along the front
  {...K_L18, t: 61.0},
  {t: 61.45, p: [0.35, -1.45, 2.3], at: [SN[0], -0.3, 1.5], mm: 45},
  {t: 61.75, p: [-0.4, -1.4, 1.8], at: [0.7, -0.3, 1.5], mm: 40}, {t: 62.1, p: [-0.4, -1.4, 1.75], at: [0.85, -1.7, 1.5], mm: 40},
  // 19 the checklist: truck along the front, rise over the roof, tilt down to the face
  {...K_L19, t: 62.9},
  {t: 63.8, p: [-0.2, -1.42, 1.5], at: [0.2, 1.0, 1.4], mm: 35}, {t: 64.8, p: [0.6, -2.6, 3.5], at: [0, 0.25, 2.6], mm: 32},
  {t: 66.5, p: [0.9, -3.0, 3.9], at: [0, 0.25, 2.8], mm: 34}, {t: 67.4, p: [0.8, -1.9, 1.7], at: [SN[0], -0.2, 1.55], mm: 50},
  // 20 the portrait, the wink, then the lift and swoop back to frame 0
  {t: 68.4, p: [0.7, -1.7, 1.65], at: [SN[0], -0.2, 1.56], mm: 50, stop: true}, {t: 71.6, p: [0.72, -1.68, 1.65], at: [SN[0], -0.2, 1.56], mm: 50},
  {t: 72.5, p: [3.2, -3.8, 3.0], at: [4.2, -2.2, 1.2], mm: 36},
  {...START, t: LOOP},
];
const camBase = makeCam(KEYS);

/** decaying jolts (deg): [time, strength] */
export const PANEL_T = [31.55, 31.95, 32.35, 32.75, 33.1, 33.45];
const SHAKES: [number, number][] = [[10.56, 0.5], [14.2, 0.35], [14.5, 0.35], [14.55, 0.3], [14.92, 0.5], [15.32, 0.6], [16.5, 0.15], [16.75, 0.15], [18.55, 0.5], ...PANEL_T.map((x) => [x + 0.12, 0.16] as [number, number]),
  [47.92, 0.9], [50.66, 0.5], [56.05, 0.3], [59.88, 0.5], [61.4, 0.2], [8.85, 0.2]];
/** thumbnails: a stills-only camera override */
export const OVERRIDE: {cam: ((t: number) => CamState) | null} = {cam: null};
export function camAt(t: number): CamState {
  if (OVERRIDE.cam) return OVERRIDE.cam(t);
  const s = camBase(t);
  let dp = 0, dy = 0;
  for (const [t0, a] of SHAKES) { const u = t - t0; if (u < 0 || u > 0.6) continue; const e = Math.exp(-u / 0.12) * a; dp += e * Math.sin(u * 71); dy += e * 0.6 * Math.sin(u * 53 + 1); }
  s.pitch += dp; s.yaw += dy; return s;
}
export function nearAt(t: number) {
  const close = [[0, 3], [15.7, 17.3], [19, 23.3], [27.3, 29], [35.5, 37.2], [52.5, 58], [60, 62.4], [62.4, 64.4], [67, 74]];
  for (const [a, b] of close) if (t >= a && t <= b) return 0.05;
  return 0.12;
}

// ------------------------------------------------------------------ light and sky
const sm = smooth;
/** weights of the four looks: day, dusk (orange/violet), night, storm */
export function skyAt(t: number) {
  let night = 0, dusk = 0, storm = 0;
  // L11 sunset (dusk 38.8..40.7, night from 40.7 to 43.1)
  dusk += sm(38.4, 39.6, t) * (1 - sm(40.0, 40.9, t));
  night += sm(40.1, 40.9, t) * (1 - sm(43.05, 43.45, t));
  // L12b time-lapse: dawn glow, day, dusk, night
  dusk += sm(43.0, 43.2, t) * (1 - sm(43.2, 43.6, t)) * 0.8 + sm(44.3, 44.8, t) * (1 - sm(44.8, 45.1, t));
  night += sm(44.7, 45.1, t) * (1 - sm(46.15, 46.3, t));
  storm = sm(46.45, 46.95, t) * (1 - sm(47.9, 48.15, t));
  night = clamp(night, 0, 1); dusk = clamp(dusk, 0, 1 - night); storm = clamp(storm, 0, 1 - night - dusk);
  return {day: 1 - night - dusk - storm, dusk, night, storm};
}
/** where the light comes from: azimuth (deg, Blender: 0 = east, 90 = north) and elevation */
export function sunDirAt(t: number): {az: number; el: number} {
  let az = 168, el = 56;
  if (t > 11.6 && t < 13.7) { const u = inv(11.62, 13.65, t); az = lerp(20, 168, u); el = 14 + 58 * Math.sin(Math.PI * u); }
  else if (t >= 37.4 && t < 43.1) { az = 105; el = 46 * (1 - sm(37.55, 40.5, t)) - 3 * sm(40.3, 40.9, t); if (t > 40.6) { az = 125; el = 55; } }
  else if (t >= 43.1 && t < 46.2) {
    if (t < 44.9) { const u = inv(43.15, 44.8, t); az = lerp(30, 150, u); el = 62 * Math.sin(Math.PI * u) - 2; } else { az = 125; el = 55; }
  } else if (t >= 46.2 && t < 48.4) { az = 168; el = 38; }
  return {az, el};
}
/** the sun disc: its own direction (it moves above the freezer for the "grumpy sun" joke) and its face */
export function sunDiscAt(t: number) {
  const d = sunDirAt(t); const k = sm(33.6, 34.2, t) * (1 - sm(35.5, 35.9, t));
  return {az: lerp(d.az, 90, k), el: lerp(d.el, 52, k), face: t > 33.8 && t < 35.15 ? 'grumpy' : t >= 35.15 && t < 35.9 ? 'shocked' : '', k};
}
/** is the sun above the horizon and should the moon show instead */
export const moonAt = (t: number) => skyAt(t).night;

// ------------------------------------------------------------------ the freezer and its fittings
const fall = (t: number, t0: number, dur: number, h = 6.5) => {
  if (t < t0) return h; const u = (t - t0) / dur;
  if (u < 1) return h * (1 - u * u);
  const a = t - t0 - dur; return 0.045 * Math.exp(-a / 0.07) * Math.abs(Math.sin(a * 26));
};
export function freezerAt(t: number) {
  const built = t >= 13.65;
  const steelFrontX = t < 14.92 ? -4.6 : t < 17.55 ? -4.6 * (1 - Math.pow(smooth(14.95, 15.3, t), 0.6)) : 8 * smooth(17.55, 18.15, t);
  return {
    built,
    floor: built ? 0 : 6.5, back: fall(t, 14.0, 0.3), left: fall(t, 14.28, 0.3), right: fall(t, 14.33, 0.3), roof: fall(t, 14.62, 0.3),
    frontX: steelFrontX, frontShow: t >= 14.8 && t < 18.3,
    glassZ: t < 17.4 ? 6.5 : fall(t, 17.85, 0.7), glassShow: t >= 17.4,
    door: 1.75 * (smooth(53.8, 53.95, t) * (1 - smooth(62.55, 62.95, t))),
    crane: t > 17.4 && t < 19.0,
    filmCover: smooth(23.7, 25.4, t),
    filmA: 0.5 - 0.38 * (smooth(52.4, 52.6, t) * (1 - smooth(53.8, 53.9, t)) + smooth(67.2, 67.5, t) * (1 - smooth(72.2, 72.5, t))),
    ladder: t > 23.0 && t < 46.2, ladderShow: t > 23.0 && t < 46.2,
  };
}
export function roofAt(t: number) {
  const nFlat = PANEL_T.map((p) => t >= p);
  const lid = t < 49.9 ? -1.5 : -1.5 * (1 - smoother(49.95, 50.65, t));
  return {flatShow: t < 50.7, panelDrop: PANEL_T.map((p) => (t < p ? 0.7 : 0.7 * (1 - smooth(p, p + 0.12, t)) * 1)), nFlat, domeShow: t >= 49.9, lid, panelsGlint: pulse(t, 65.49) + pulse(t, 31.9) * 0.4};
}
const pulse = (t: number, t0: number) => (t < t0 ? 0 : Math.exp(-(t - t0) / 0.35));
export const glintAt = (t: number) => ({glass: pulse(t, 63.95), mirror: pulse(t, 64.69), panels: pulse(t, 65.49), sand: pulse(t, 66.34)});
export function cyanAt(t: number) {
  if (t < 15.35) return 0;
  if (t < 15.65) return Math.floor((t - 15.35) / 0.07) % 2 === 0 ? 1 : 0.15;
  let k = 1 - 0.7 * sunInAt(t);
  if (t > 27.8 && t < 28.6) k *= 0.55 + 0.45 * Math.sin(t * 55);
  if (t >= 40.0 && t < 41.65) k = t < 40.9 ? (Math.floor((t - 40.0) / 0.15) % 2 === 0 ? 0.9 : 0.1) * (1 - sm(40.5, 40.9, t)) : 0;
  if (t >= 41.65 && t < 41.95) k = Math.floor((t - 41.65) / 0.08) % 2 === 0 ? 1 : 0.25;
  return clamp(k);
}
/** the amber sun streaming in through the glass (L7), 0 once the mirror film is on */
export const sunInAt = (t: number) => sm(19.9, 20.7, t) * (1 - sm(25.2, 25.9, t));
export const plantAt = (t: number) => (t < 21.2 ? 0 : 2 * smooth(21.3, 23.0, t)) - 1.5 * smooth(36.3, 37.0, t) * (t > 21 ? 1 : 0);
export const tempIn = (t: number) => plin([[0, 30], [20, 30], [23, 42], [25.6, 42], [26.5, 30], [35.55, 30], [36.8, -10], [40.6, -10], [41.4, 8], [42.4, 8], [43.3, -10], [100, -10]], t);
export const tempFrac = (c: number) => clamp((c + 20) / 70);
export const frostAt = (t: number) => sm(36.3, 37.3, t) * (1 - sm(40.6, 41.4, t));
export function battAt(t: number) {
  const show = t >= 41.38 && !(t > 47.9 && t < 49.7);
  const fill = t < 42.8 ? 0 : t < 43.2 ? 0.1 : t < 44.5 ? lerp(0.1, 1, inv(43.3, 44.5, t)) : t < 46.3 ? lerp(1, 0.45, inv(44.9, 46.2, t)) : 0.85;
  const fifth = t < 42.05 ? -1.6 : -1.6 * (1 - smooth(42.05, 42.8, t));
  return {show, fill, fifth, flash: pulse(t, 42.8)};
}
export const cordAt = (t: number) => ({draw: t < 27.7 ? 0 : 1 - Math.pow(1 - inv(27.9, 29.8, t), 2), show: t > 27.3 && t < 72.4});
export const shovelAt = (t: number): {mode: 'lean' | 'held' | 'stuck' | 'hidden'} => (t < 3 ? {mode: 'hidden'} : t < 5.15 ? {mode: 'lean'} : t < 5.4 ? {mode: 'held'} : t < 46.2 ? {mode: 'stuck'} : t < 49.3 ? {mode: 'hidden'} : t < 52.8 ? {mode: 'held'} : {mode: 'hidden'});

// ------------------------------------------------------------------ vehicles, piles, storm
export function truckAt(t: number) {
  if (t < 8.7 || t > 12.4) return {show: false, x: 0, bed: 0, y: 0.3};
  const x = t < 10.4 ? lerp(-9.5, -2.7, 1 - Math.pow(1 - inv(8.7, 10.4, t), 2)) : t < 11.7 ? -2.7 : -2.7 - 18 * Math.pow(inv(11.7, 12.4, t), 2);
  return {show: true, x, bed: 0.78 * smooth(10.45, 10.75, t) * (1 - smooth(11.3, 11.65, t)), y: 0.3};
}
export const pileAt = (t: number) => ({show: t > 10.4 && t < 13.5, s: smooth(10.5, 11.4, t) * (1 - smooth(11.9, 13.3, t))});
export function chunkAt(t: number, i: number) { // snow chunks falling out of the rear of the bed into the pile
  const a = t - 10.6 - i * 0.045; if (a < 0 || t > 11.5) return null; const u = (a % 0.5) / 0.5;
  return [lerp(-2.75, -1.9 - (i % 3) * 0.15, u), 0.3 + ((i % 5) - 2) * 0.12, lerp(1.4, 0.7 + 0.5 * (1 - u), u * u) - 0.4 * u * u] as V;
}
/** the three snowballs rolled and stacked (L2a): position and radius */
export function ballsAt(t: number) {
  const [sx, sy] = SN;
  const ball = (i: number, t0: number, t1: number, from: [number, number], to: [number, number], r1: number, up0: number, up1: number, topZ: number) => {
    if (t < t0) return {show: false, p: [0, 0, 0] as V, r: 0.01};
    const u = inv(t0, t1, t), r = lerp(0.08, r1, u);
    let x = lerp(from[0], to[0], u), y = lerp(from[1], to[1], u), z = r;
    const l = smooth(up0, up1, t); if (l > 0) { x = lerp(to[0], sx, l); y = lerp(to[1], sy, l); z = lerp(r1, topZ, l) + 0.5 * Math.sin(Math.PI * l); }
    return {show: t < 8.82, p: [x, y, z] as V, r};
  };
  return [ball(0, 6.95, 7.65, [1.9, -0.9], [sx, sy], 0.42, 99, 100, 0.42), ball(1, 7.3, 7.95, [-0.8, -1.1], [1.55, -0.55], 0.32, 8.2, 8.55, 1.06), ball(2, 7.7, 8.2, [1.4, 0.95], [-0.15, 0.85], 0.24, 8.5, 8.85, 1.54)];
}
export const stormAt = (t: number) => ({k: sm(46.6, 47.0, t) * (1 - sm(47.9, 48.12, t)), wallY: lerp(-80, -9.2, Math.pow(inv(46.8, 47.92, t), 1.4)), fade: smooth(47.82, 47.9, t) * (1 - smooth(48.15, 48.34, t))});
export const moundAt = (t: number) => (t < 47.95 ? 0 : t < 49.1 ? 1 : 1 - smooth(49.1, 50.0, t));
export const digAt = (t: number) => (t > 49.1 && t < 50.1 ? t - 49.1 : -1);
export const slideAt = (t: number) => inv(50.9, 52.0, t);
export const tumbleAt = (t: number) => ({show: t > 28.9 && t < 31.2, x: lerp(9, -1.5, inv(28.9, 31.1, t)), y: -4.4 + 0.3 * Math.sin(t * 2)});
export const chairShow = (t: number) => t > 43.0 && t < 46.2;

// ------------------------------------------------------------------ the cast
export type Actor = {show: boolean; p: V; face: number; pose: Pose3; reachL?: V; reachR?: V};
const HIDE: Actor = {show: false, p: [0, 0, 0], face: 0, pose: pose({})};
const arm = (a: Arm, b: Arm, u: number): Arm => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const bump = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
const heading = (x0: number, y0: number, x1: number, y1: number) => (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
function walker(keys: [number, number, number][], t: number, stride = 1.2) {
  let dist = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0, y0] = keys[i], [t1, x1, y1] = keys[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
    if (t <= t0 && i === 0) return {x: x0, y: y0, head: heading(x0, y0, x1, y1), walk: 0, phase: 0};
    if (t < t1) { const u = inv(t0, t1, t), s = u * u * (3 - 2 * u), v = (L * 6 * u * (1 - u)) / (t1 - t0);
      return {x: lerp(x0, x1, s), y: lerp(y0, y1, s), head: heading(x0, y0, x1, y1), walk: clamp(v / 1.0), phase: (dist + L * s) / stride}; }
    dist += L;
  }
  const k = keys[keys.length - 1]; return {x: k[1], y: k[2], head: 0, walk: 0, phase: dist / stride};
}
const AK: Arm = [0.1, 0.95, 1.55];            // hands on hips
const UP: Arm = [-2.5, 0.25, 0.35];            // arm raised (thumbs up)
const SNf = (z: number): V => [SN[0], SN[1] - 0.24, z];   // a point on the snowman's face line

/** the Builder ("you") */
export function builderAt(t: number): Actor {
  const mk = (p: V, face: number, o: Partial<Pose3> = {}, rl?: V, rr?: V): Actor => ({show: true, p, face, pose: pose(o), reachL: rl, reachR: rr});
  const faceTo = (x: number, y: number, tx: number, ty: number) => heading(x, y, tx, ty);
  // 1. walks in, sweeps the air over the circle, fetches the shovel, jams it in
  if (t < 3.0) return HIDE;
  if (t < 6.8) {
    const w = walker([[3.0, 5.8, -1.7], [4.4, 1.95, -1.5], [4.95, 1.95, -1.5], [5.2, 1.95, -0.95]], t);
    const sweep = bump(t, 3.95, 4.2, 4.8, 5.0), grab = bump(t, 5.1, 5.25, 5.42, 5.55);
    let armR: Arm = [0, 0.1, 0.15], armL: Arm = [0, 0.1, 0.15];
    if (sweep > 0) armR = [-1.35, 0.15 + 0.7 * (0.5 + 0.5 * Math.sin((t - 3.95) * 5)), 0.25];
    const face = w.walk > 0.05 ? w.head : (t > 5.0 ? faceTo(w.x, w.y, SN[0], SN[1]) : lerp(w.head, faceTo(w.x, w.y, SN[0], SN[1]), smooth(4.3, 4.6, t)));
    let expr: Pose3['expr'] = 'calm'; let propR: Pose3['propR'] = 'none';
    if (t > 5.15 && t < 5.4) propR = 'shovel';
    if (t > 5.1 && t < 5.4) { armR = arm(armR, [-1.0, 0.1, 0.9], grab); }
    if (t >= 5.4) { expr = 'smile'; const h = smooth(5.45, 5.7, t); armR = arm(armR, AK, h); armL = arm(armL, AK, h); }
    return mk([w.x, w.y, 0], face, {walk: w.walk, phase: w.phase, armL, armR, expr, propR, lean: 0.08 * grab}, undefined, undefined);
  }
  // 2. rolls three snowballs and stacks them
  if (t < 8.9) {
    const [a, b, c] = ballsAt(t);
    const active = t < 7.7 ? a : t < 8.2 ? b : c;
    const stack = t > 8.15;
    const pos: [number, number] = stack ? [1.35, -0.75] : [active.p[0] + 0.5, active.p[1] - 0.45];
    const tgt: V = [active.p[0], active.p[1], active.p[2] + active.r * 0.9];
    const p0 = t < 6.95 ? lerp(0, 1, smooth(6.8, 6.95, t)) : 1;
    const x0 = lerp(1.5, pos[0], p0), y0 = lerp(-1.35, pos[1], p0);
    return mk([x0, y0, 0], faceTo(x0, y0, active.p[0], active.p[1]), {squat: stack ? 0 : 0.5, lean: stack ? 0.0 : 0.62, expr: 'calm', head: [0, 0.25, 0]}, stack ? [SN[0] - 0.05, SN[1] - 0.45, 1.15 + 0.4 * Math.sin(Math.PI * smooth(8.2, 8.8, t))] : tgt, stack ? [SN[0] + 0.45, SN[1] - 0.45, 1.15 + 0.4 * Math.sin(Math.PI * smooth(8.2, 8.8, t))] : tgt);
  }
  // 3. waves the truck in, wipes his brow
  if (t < 11.62) {
    const wave = bump(t, 8.95, 9.2, 9.9, 10.2), brow = bump(t, 10.9, 11.15, 11.5, 11.62);
    return mk([1.9, -1.6, 0], faceTo(1.9, -1.6, -1, 0.5), {armR: arm([0, 0.1, 0.15], [-2.3 + 0.4 * Math.sin(t * 9), 0.5, 0.3], wave), expr: brow > 0.3 ? 'uneasy' : 'calm', head: [0, 0.05, 0]}, undefined, brow > 0.01 ? [1.9, -1.6, 1.95] : undefined);
  }
  if (t < 13.7) {
    if (t < 12.9) { const w = walker([[11.62, 1.9, -1.6], [12.9, 8.5, -3.2]], t); return mk([w.x, w.y, 0], heading(1.9, -1.6, 8.5, -3.2), {walk: w.walk, phase: w.phase, expr: 'calm'}); }
    const u = smooth(13.2, 13.7, t); return t < 13.2 ? HIDE : mk([lerp(3.2, 1.6, u), -2.0, 0], 180, {walk: 0.7 * Math.sin(Math.PI * u), phase: u * 1.5}); }
  // 4. watches the freezer go up, then walks to the wall
  if (t < 15.72) { const w = walker([[13.7, -2.4, -2.0], [14.95, -2.4, -2.0], [15.65, -0.55, -1.12]], t);
    return mk([w.x, w.y, 0], w.walk > 0.05 ? w.head : (t < 15 ? 40 : 90), {walk: w.walk, phase: w.phase, armL: AK, armR: AK, expr: 'calm'}); }
  // 5. ear to the wall, knocks twice, shrugs
  if (t < 17.45) {
    const kn = (t > 16.4 && t < 16.95) ? Math.max(0, Math.sin((t - 16.4) * Math.PI * 4)) : 0;
    const shrug = bump(t, 17.0, 17.15, 17.3, 17.45);
    const ear = 1 - smooth(16.95, 17.15, t);
    return mk([-0.55, -1.12, 0], 90, {head: [1.25 * ear, 0.05, -0.5 * ear], expr: t < 16.95 ? 'puzzled' : 'calm', shrug, armL: AK, armR: AK}, undefined, t > 16.3 && t < 17.0 ? [-0.2, -0.84 - 0.05 * (1 - kn), 1.45] : undefined);
  }
  // 6. guides the glass pane down
  if (t < 19.4) {
    const gz = freezerAt(t).glassZ;
    return mk([-0.1, -1.5, 0], 90, {expr: 'calm', head: [0, -0.1, 0]}, [-1.0, -0.98, 1.0 + 0.55 + Math.min(gz, 1.2) * 0.4], [0.9, -0.98, 1.0 + 0.55 + Math.min(gz, 1.2) * 0.4]);
  }
  // 7. waits and worries
  if (t < 23.28) return mk([-1.05, -1.78, 0], 90, {armL: [0.05, 0.1, 0.2], armR: [0.05, 0.1, 0.2], expr: 'uneasy', head: [0, 0.0, 0]});
  // 8. mirror film from the ladder
  if (t < 27.3) {
    const cov = freezerAt(t).filmCover, sx = -0.85 + 0.5 * Math.sin(t * 2.2) * (cov > 0 && cov < 1 ? 1 : 0), sz = lerp(2.2, 1.3, cov);
    const down = smooth(26.0, 26.6, t);
    const slap = bump(t, 25.55, 25.7, 25.8, 25.95);
    const up = smooth(23.3, 23.9, t), z = 1.05 * up * (1 - down);
    const ay = down > 0 ? lerp(-1.52, -1.7, down) : lerp(-1.78, -1.52, up);
    return mk([-1.05, ay, z], 90, {propR: t < 26.8 ? 'squeegee' : 'none', expr: t < 25.5 ? 'calm' : 'smile', head: [0, -0.15, 0], lean: 0.1}, slap > 0.4 ? [-1.0, -1.38, 1.05 + 1.5] : [-1.3, -1.12, 1.05 + 1.5], t < 25.5 ? [sx, -1.1, 1.05 + sz - 0.2] : (t < 26.8 ? [-0.75, -1.4, 1.05 + 1.4] : undefined));
  }
  // 9. the plug (L9a), then scratches his head under the hard hat (L9b)
  if (t < 31.1) {
    if (t < 28.5) { const ins = smooth(27.5, 27.85, t); return mk([2.3, -0.55, 0], 180, {propR: t < 27.85 ? 'plug' : 'none', expr: t < 28 ? 'calm' : 'uneasy', lean: 0.1, head: [0, 0.1, 0]}, undefined, [lerp(SOCKET[0] + 0.35, SOCKET[0] + 0.07, ins), SOCKET[1], 0.62]); }
    const w = walker([[28.5, 2.3, -0.55], [29.4, 3.6, -2.3]], t);
    const sc = bump(t, 30.0, 30.2, 30.8, 31.0);
    return mk([w.x, w.y, 0], w.walk > 0.05 ? w.head : 200, {walk: w.walk, phase: w.phase, expr: 'uneasy', head: [0, 0.1, 0]}, undefined, sc > 0.01 ? [w.x - 0.02, w.y, 2.08] : undefined);
  }
  // 10. on the roof: six panels, a thumbs-up, then he glares at the sun
  if (t < 37.5) {
    const rz = FREEZER.roofTop;
    let i = 0; PANEL_T.forEach((p, k) => { if (t >= p - 0.3) i = k; });
    const gx = -1.0 + (i % 3) * 1.0, gy = (i < 3 ? -0.15 : 0.65);
    const placing = t < 33.55;
    const px = placing ? gx : -0.2, py = placing ? Math.min(1.05, gy + 0.6) : 1.0;
    const tp = PANEL_T[i];
    const lean = 0.3 * (placing ? bump(t, tp - 0.3, tp - 0.05, tp + 0.05, tp + 0.3) : 0);
    const thumbs = bump(t, 33.6, 33.8, 35.2, 35.5);
    return mk([px, py, rz], placing ? -90 : -90, {expr: thumbs > 0.5 ? 'smile' : 'calm', lean, head: [0, thumbs > 0.5 ? -0.3 : 0.2, 0], armL: AK}, undefined,
      placing ? [gx, gy, rz + 0.1 + 0.25 * bump(t, tp - 0.25, tp - 0.1, tp, tp + 0.15)] : thumbs > 0.1 ? undefined : undefined);
  }
  // 11. dusk and night: he watches the sun go
  if (t < 41.38) return mk([-2.4, -2.3, 0], 40, {armL: [0.05, 0.1, 0.2], armR: [0.05, 0.1, 0.2], expr: t > 40.4 ? 'shocked' : 'uneasy', head: [0, -0.35 * (1 - smooth(40.2, 40.6, t)), 0], shrug: t > 40.4 ? 0.5 : 0});
  // 12a. slides the fifth battery in
  if (t < 42.95) { const bx = BATT_FIFTH(t); return mk([bx + 0.6, -2.3, 0], 180, {walk: 0.6 * Math.sin(Math.PI * inv(42.05, 42.8, t)), phase: t * 1.3, expr: 'calm', lean: 0.1}, undefined, [bx + 0.15, -1.95, 0.55]); }
  // 12b. dozes in the deck chair
  if (t < 46.2) {
    const w = walker([[43.0, -2.4, -2.4], [43.5, -2.4, -2.4], [44.15, 2.7, -2.95]], t, 1.3);
    const sit = smooth(44.1, 44.3, t);
    return mk([w.x, w.y, 0], sit > 0.5 ? -90 : (w.walk > 0.05 ? w.head : 0), {walk: w.walk * (1 - sit), phase: w.phase, sit, bob: -0.05 * sit, lean: -0.25 * sit, expr: sit > 0.5 ? 'bored' : 'calm', head: [0, 0.25 * sit, 0.1 * sit], armL: sit > 0.5 ? [0.2, 0.2, 0.9] : [0, 0.1, 0.15], armR: sit > 0.5 ? [0.2, 0.2, 0.9] : [0, 0.1, 0.15]});
  }
  // 13. the storm: he holds his hat on
  if (t < 47.95) return mk([0.3, -6.2, 0], -90 + 8 * Math.sin(t * 11) * smooth(47.0, 47.6, t), {expr: t < 46.9 ? 'calm' : 'shocked', lean: 0.12 * smooth(46.9, 47.5, t), head: [0, 0, 0]}, undefined, [0.3, -6.2, 1.98]);
  // 14. digs the freezer out, thumbs-up at the clean dome
  if (t < 52.8) {
    const d = digAt(t) > 0 ? Math.sin((t - 49.1) * 9) : 0;
    const th = bump(t, 51.8, 52.0, 52.7, 52.8);
    const fx = Math.cos(0.8), fy = Math.sin(0.8), bx0 = -1.55, by0 = -2.85, dig = t < 50.0;
    return mk([bx0, by0, 0], 46, {propR: dig ? 'shovel' : 'none', armL: AK, armR: th > 0.5 ? UP : AK, lean: 0.28 * (dig ? 0.5 + 0.5 * d : 0), expr: th > 0.5 ? 'smile' : 'calm'},
      dig ? [bx0 + 0.42 * fx - 0.1, by0 + 0.42 * fy + 0.1, 1.38 + 0.1 * d] : undefined, dig ? [bx0 + 0.6 * fx + 0.08, by0 + 0.6 * fy - 0.08, 1.02 + 0.2 * d] : undefined);
  }
  if (t < 53.95) return HIDE;
  // 16. stone eyes, a stone smile, a carrot, a tiny scarf
  if (t < 58.3) {
    const bp: V = [1.2, -0.75, FREEZER.th];
    const eye = (x: number): V => [SN[0] + x, SN[1] - 0.25, 1.64];
    let rr: V | undefined, rl: V | undefined; let propR: Pose3['propR'] = 'none';
    if (t < 54.65) { rr = [1.15, -0.75, 1.35]; propR = 'stones'; }
    else if (t < 54.9) { rr = eye(-0.075); propR = 'stones'; }
    else if (t < 55.15) { rr = eye(0.075); propR = 'stones'; }
    else if (t < 55.75) { const u = inv(55.15, 55.7, t); rr = [SN[0] - 0.1 + 0.2 * u, SN[1] - 0.22, 1.54 - 0.02]; propR = 'stones'; }
    else if (t < 56.5) { const u = smooth(55.9, 56.05, t) * (1 - smooth(56.2, 56.45, t)); propR = 'carrot'; rr = [SN[0] + 0.12 - 0.12 * u, SN[1] - 0.52 - 0.1 * (1 - u) + 0.14 * u, 1.55]; }
    else if (t < 57.6) { rr = [SN[0] - 0.12 + 0.1 * Math.sin(t * 5), SN[1] - 0.2, 1.33]; rl = [SN[0] + 0.14, SN[1] - 0.2, 1.31 + 0.02 * Math.sin(t * 5)]; }
    else { rr = [1.15, -0.8, 1.2]; }
    return mk(bp, 138, {propR, lean: 0.12, expr: 'smile', head: [0.25, 0.05, 0]}, rl, rr);
  }
  // 17. steps back to admire (then gasps)
  if (t < 60.42) {
    const w = walker([[58.3, 1.15, -0.6], [58.9, -0.4, -1.75]], t);
    const gasp = smooth(59.8, 59.95, t);
    return mk([w.x, w.y, w.y > -0.8 ? FREEZER.th : 0], w.walk > 0.05 ? w.head : 50, {walk: w.walk, phase: w.phase, armL: arm(AK, [-0.6, 0.9, 0.5], gasp), armR: arm(AK, [-0.6, 0.9, 0.5], gasp), expr: gasp > 0.5 ? 'shocked' : 'smile', head: [0, -0.05, 0]});
  }
  // 18. pulls out the chewed carrot, presses in the plastic one, watches the camel
  if (t < 62.35) {
    const pull = bump(t, 60.55, 60.8, 60.95, 61.1), press = bump(t, 61.1, 61.25, 61.4, 61.6);
    const propR: Pose3['propR'] = t < 61.2 ? 'carrot' : t < 61.55 ? 'plastic' : 'none';
    const rr: V | undefined = t < 61.6 ? [SN[0] + 0.1 * (1 - pull) + 0.02, SN[1] - 0.3 - 0.35 * (1 - Math.max(pull, press)), 1.55] : [1.15, -0.8, 1.2];
    return mk([1.2, -0.75, FREEZER.th], 138, {propR, lean: 0.1, expr: t > 61.6 ? 'uneasy' : 'calm', head: [t > 61.6 ? -0.4 : 0, 0.05, 0]}, undefined, rr);
  }
  // 19-20. stands back, pleased (thumbs-up in the reflection)
  if (t < 72.6) { const th = bump(t, 69.8, 70.0, 71.6, 71.8); return mk([-1.2, -2.7, 0], 90, {armL: AK, armR: th > 0.5 ? UP : AK, expr: 'smile'}); }
  return HIDE;
}
export const BATT_FIFTH = (t: number) => 2.4 - 2.55 * smooth(42.05, 42.8, t);
export const thumbsRefl = (t: number) => bump(t, 69.9, 70.1, 71.5, 71.8);

// ---- the snowman
export type SnowAct = {show: boolean; z: number; st: import('./chars/snowcast').SnowState; breath: number[]};
import type {SnowState} from './chars/snowcast';
export function snowmanAt(t: number): {show: boolean; z: number; st: SnowState} {
  const st: SnowState = {melt: 0, sag: 0, face: 'blank', stones: 0, nose: 'none', noseK: 1, scarf: 0, yaw: 0, wobble: 0, squash: 0, armUp: 0, sweat: 0, breath: 0};
  if (t < 8.84) return {show: false, z: 0, st};
  if (t < 13.7) { st.melt = t < 11.9 ? 0 : clamp(Math.pow(inv(11.9, 13.4, t), 1.25)); st.wobble = t < 9.6 ? (t - 8.84) * 22 : 0; st.squash = t < 8.84 + 0.3 ? 1 : 0; return {show: true, z: 0, st}; }
  const z = FREEZER.th * (t >= 13.65 ? 1 : 0);
  st.sag = 0.3 * sm(20.3, 22.8, t) * (1 - sm(25.7, 26.5, t)) + 0.1 * sm(40.9, 41.5, t) * (1 - sm(42.0, 42.8, t));
  st.wobble = t > 20.5 && t < 26 ? t * 3 : 0;
  if (t >= 54.6) { st.face = 'smile'; st.stones = plin([[54.6, 0], [54.85, 0.2], [55.1, 0.42], [55.7, 1]], t); }
  if (t >= 55.9) { st.nose = 'carrot'; st.noseK = sm(55.95, 56.15, t); }
  if (t >= 56.0) st.squash = impulse(t - 56.05, 0.02, 0.15);
  st.scarf = sm(57.0, 57.35, t) * (t >= 57 ? 1 : 0);
  if (t >= 59.85 && t < 62.3) { st.nose = t < 60.85 ? 'bitten' : t < 61.3 ? 'none' : 'plastic'; st.noseK = t >= 61.3 ? sm(61.3, 61.45, t) : 1; }
  if (t >= 59.85 && t < 60.75) { st.face = 'shocked'; st.sweat = 1; st.squash = 0.8 * impulse(t - 59.88, 0.02, 0.25); }
  else if (t >= 60.75 && t < 62.3) { st.face = 'smile'; }
  if (t >= 59.85 && t < 61.5 && t >= 60.7) st.face = 'smile';
  if ((t >= 70.74 && t < 71.5)) st.face = 'wink';
  if (t >= 61.5) st.nose = st.nose === 'none' ? 'plastic' : st.nose;
  st.breath = 1;
  return {show: true, z, st};
}
/** cold breath puffs (start times) */
export const BREATH = [36.9, 37.1, 53.2, 53.45, 56.7, 58.0, 63.3, 65.0, 66.7, 68.9, 69.5, 70.3, 71.0, 71.5];
export const DRIPS = [{a: 12.2, b: 13.5}, {a: 20.8, b: 25.4}, {a: 41.1, b: 42.5}, {a: 53.5, b: 53.9}];

// ---- the camel
export function camelAt(t: number) {
  if (t < 58.0 || t > 64.2) return {show: false, p: [0, 0, 0] as V, face: 0, walk: 0, phase: 0, reach: 0, jaw: 0, lids: 0.55, lip: 0, chew: 0, sniff: 0, crumb: -1};
  let p: V = [0.9, -2.7, 0], face = 100, walk = 0, phase = 0;
  if (t < 59.3) { const u = smooth(58.0, 59.3, t); const x = lerp(5.2, 0.9, u), y = lerp(-6.0, -2.9, u); p = [x, y, 0]; face = lerp(145, 100, smooth(58.8, 59.4, t)); walk = 0.8 * Math.sin(Math.PI * Math.min(1, inv(58.0, 59.4, t))); phase = u * 3.2; }
  else if (t > 62.2) { const u = smooth(62.2, 64.2, t); p = [0.9 + 6 * u, -2.7 - 0.8 * u, 0]; face = lerp(100, -10, smooth(62.2, 62.8, t)); walk = 0.8 * Math.min(1, inv(62.2, 62.6, t)); phase = 3.2 + u * 3.2; }
  const bite = bump(t, 59.35, 59.78, 59.95, 60.3), sniff = bump(t, 61.35, 61.6, 62.1, 62.4);
  const reach = Math.max(bite, sniff * 0.92);
  const jaw = bump(t, 59.5, 59.7, 59.84, 59.9) * 1 + bump(t, 61.85, 61.95, 62.0, 62.05) * 0.5;
  const chew = (t > 59.9 && t < 60.5) ? t - 59.9 : (t > 62.0 && t < 62.4) ? t - 62.0 : 0;
  const lip = bump(t, 62.0, 62.1, 62.3, 62.5);
  return {show: true, p, face, walk, phase, reach, jaw, lids: lerp(0.55, t > 59.9 ? 0.5 : 0.7, 1) - 0.25 * lip, lip, chew, sniff, crumb: t > 62.1 && t < 62.8 ? t - 62.1 : -1};
}

// ------------------------------------------------------------------ titles
export const CUES = {
  hook: [W(1, 0), W(1, 1)] as [number, number], x: [W(3, 0), W(3, 6)], invisible: [W(5, 0), W(5, 4)], greenhouse: [W(7, 0), W(7, 10)], power: [W(9, 0), W(9, 4)], night: [W(11, 0), W(11, 1)],
  sandstorm: [W(13, 0), W(13, 2)], face: [W(15, 0), W(15, 4)], camel: [W(17, 0), W(17, 2)], cool: [W(20, 0), W(20, 4)],
  ticks: [W(19, 2), W(19, 3), W(19, 4), W(19, 5), W(19, 6), W(19, 8)],
};
void stepResp; void psmooth; void TH_OUT; void smoother; void inv;
