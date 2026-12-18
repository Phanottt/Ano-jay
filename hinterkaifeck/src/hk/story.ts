// The film as a pure function of time (seconds, video clock). Beats A-K of the script, re-timed to the real voice-over
// (vo.ts): the camera keys, who stands where, which windows are lit, the prints, the dawn and the loop back to frame 0.
import {A0, type APose, type Expr, N0, type NPose, type View} from './chars/draw';
import {type Key, makeCam} from './camera';
import {clamp, easeInOut, impulse, inv, lerp, plin, psmooth, smooth, smoother, stepResp} from './math';
import {TOTAL} from './vo';
import {trailPrints} from './world/terrain';

type V = [number, number, number];
/** the cast: 'vol' = solid 3D figures (chars/people3d.ts), 'cut' = the flat 2D cut-outs (cast.ts + draw.ts) */
export const CHAR_STYLE: 'vol' | 'cut' = 'vol';
export const LOOP = TOTAL;            // 52.0 s; the last frame flows back into frame 0
/** the hero print: the first one we see, 4.6 m from the back door; frame 0 looks straight down at it (toe to the top) */
const PRINTS = trailPrints();
export const HERO = PRINTS.findIndex((p) => p.y < 16.6);
const HP = PRINTS[HERO];
export const START: Key = {t: 0, p: [HP.x, HP.y - 0.13, 0.95], yaw: (HP.yaw * 180) / Math.PI, pitch: -89, mm: 45};

// ------------------------------------------------------------------ camera (Blender coordinates)
export const KEYS: Key[] = [
  START,
  // A  hook: close top-down on the print as it stamps in, rise and follow the trail to the open back door (GO IN, it slams),
  //    whip round the east gable to the front: untouched snow (NONE COME OUT)
  {t: 0.55, p: [HP.x + 0.1, HP.y - 0.6, 1.25], yaw: (HP.yaw * 180) / Math.PI + 1.5, pitch: -52, mm: 40},
  {t: 1.15, p: [12.55, 14.2, 1.75], at: [12.0, 8.0, 0.8], mm: 35, stop: true},
  {t: 1.92, p: [12.5, 13.55, 1.72], at: [12.0, 8.0, 0.8], mm: 35, stop: true},
  {t: 2.08, p: [21.0, 6.0, 2.3], at: [12.0, 3.0, 1.4], mm: 30},
  {t: 2.2, p: [18.0, -5.0, 2.0], at: [8.0, 0.0, 1.0], mm: 32},
  // the front door, framed exactly like the back one: the same door, the same step, clean snow, no prints
  {t: 2.36, p: [6.95, -7.4, 0.9], at: [6.5, 0.0, 2.2], mm: 28, stop: true},
  {t: 3.75, p: [6.82, -6.5, 0.92], at: [6.5, 0.0, 2.15], mm: 28},
  // B  crane up and round the farm ("Germany, 1922. A farm called Hinterkaifeck."): the trail coming out of the forest
  {t: 5.75, p: [30.0, -27.0, 15.0], at: [4.0, 4.0, 2.0], mm: 28},
  {t: 7.0, p: [33.0, 21.0, 14.5], at: [5.0, 4.0, 3.0], mm: 28},
  {t: 7.7, p: [10.3, 21, 11.5], at: [9.2, 4, 5.5], mm: 28},
  {t: 7.98, p: [10.36, 20.2, 10.9], at: [9.25, 3.6, 5.4], mm: 28, stop: true},
  // C  whip round and down to knee height: the tree line on a long lens, the prints coming out of it (P1)
  {t: 8.34, p: [13.67, 23.6, 0.62], yaw: 89.6, pitch: 3, mm: 100, stop: true, spin: 1},
  {t: 10.1, p: [14.0, 24.85, 0.8], yaw: 89.2, pitch: 2.7, mm: 100},
  {t: 11.0, p: [14.22, 25.3, 0.92], yaw: 89.0, pitch: 2.4, mm: 100, stop: true},
  // D  whip back to the farmstead (P3 wide, Andreas 200-300 px), slow push-in on him
  {t: 11.42, p: [18.0, 31.0, 3.8], at: [10.8, 15.0, 0.9], mm: 35, stop: true, spin: 1},
  {t: 12.9, p: [16.9, 27.4, 3.35], at: [10.9, 15.3, 1.0], mm: 35},
  {t: 14.3, p: [15.6, 22.6, 2.6], at: [11.4, 16.3, 1.1], mm: 35},
  {t: 16.15, p: [16.45, 17.62, 2.0], at: [11.3, 16.25, 0.78], mm: 50, stop: true},
  // E  (16.2 .. 17.8 a tracking camera rides beside him, see trackCam) then arcs in behind him to the amber doorway
  {t: 17.75, p: [-22.4, 11.6, 2.4], at: [-29.4, 5.4, 1.3], mm: 35},
  {t: 18.6, p: [-21.8, 10.6, 2.7], at: [-32.2, 3.6, 0.85], mm: 45},
  {t: 19.88, p: [-22.2, 10.05, 2.62], at: [-32.2, 3.6, 0.4], mm: 50, stop: true},
  // F  whip east across the dark field, through the west wall, the barn, into the kitchen; rise through the ceiling
  {t: 20.16, p: [-23.0, 4.5, 2.1], yaw: 0, pitch: -2, mm: 35, stop: true, spin: -1},
  {t: 21.0, p: [-19.2, 4.0, 2.15], yaw: 0, pitch: -2.5, mm: 35},
  {t: 21.62, p: [-8.0, 3.0, 2.1], yaw: 1.5, pitch: -3, mm: 35},
  {t: 22.3, p: [1.6, 4.05, 1.95], at: [6.3, 4.25, 1.1], mm: 35},
  // close on him listening (PDF shot 5), then up through the ceiling
  {t: 23.05, p: [4.75, 4.12, 1.72], at: [6.3, 4.25, 1.42], mm: 50},
  {t: 23.3, p: [4.85, 4.05, 2.0], yaw: 42, pitch: -4, mm: 45},          // he leaves frame right before the tilt up
  {t: 23.52, p: [5.0, 4.0, 1.9], yaw: 60, pitch: 46, mm: 28},          // look up and hold: the joists, dust shaking down with each step
  {t: 23.92, p: [5.25, 3.95, 2.1], yaw: 64, pitch: 52, mm: 28},
  {t: 24.2, p: [7.2, 3.15, 6.45], yaw: 180, pitch: -18, mm: 35, spin: 1},
  // G  the attic: lantern glow up the hatch, he climbs in and walks to the dark; "Nobody."; slow arc during the pause
  {t: 25.3, p: [7.6, 3.2, 6.4], at: [4.0, 3.0, 5.6], mm: 35},
  {t: 27.0, p: [4.7, 3.3, 6.4], at: [0.6, 3.2, 5.75], mm: 35},
  {t: 28.75, p: [3.35, 5.9, 6.35], at: [1.0, 3.25, 5.8], mm: 35},
  {t: 29.05, p: [3.7, 4.5, 6.15], yaw: 165, pitch: -22, mm: 35},          // pan off him first (he leaves frame left), then tilt down
  // H  down through the hatch: top-down on the newspaper, tilt up to the empty key hook, push in to his frightened face
  {t: 29.55, p: [4.05, 3.05, 5.9], yaw: 100, pitch: -86, mm: 35},
  {t: 30.35, p: [5.16, 2.97, 2.05], yaw: 100, pitch: -88.5, mm: 50},
  {t: 30.9, p: [5.05, 2.4, 1.95], yaw: 92, pitch: -45, mm: 40},
  {t: 31.3, p: [5.0, 1.4, 1.75], yaw: 95, pitch: -10, mm: 35},             // straight on: the table, the window behind (P5)
  {t: 31.75, p: [3.3, 0.85, 1.75], at: [0.5, 4.27, 0.62], mm: 50},        // pan left: he comes in from the left, at the hook
  {t: 32.15, p: [2.85, 2.2, 1.7], at: [0.75, 4.5, 1.0], mm: 50},
  {t: 32.6, p: [2.45, 3.95, 1.62], at: [0.75, 4.5, 1.42], mm: 50},
  {t: 34.55, p: [1.9, 4.47, 1.5], at: [0.78, 4.58, 1.5], mm: 50},
  // I  pan to the north window, dolly in on the silhouette at the glass, pass through the glass into the empty yard
  {t: 35.35, p: [2.6, 5.15, 1.68], at: [5.05, 8.0, 1.62], mm: 35},
  {t: 36.8, p: [4.32, 6.62, 1.66], at: [5.08, 8.0, 1.7], mm: 35},
  {t: 37.05, p: [5.0, 7.45, 1.84], at: [5.28, 9.4, 1.97], mm: 35},
  {t: 37.4, p: [5.26, 8.7, 1.97], yaw: 81, pitch: -1, mm: 35},
  {t: 38.0, p: [5.6, 11.8, 2.5], yaw: 88, pitch: 1.5, mm: 28},
  // J  rise and turn back to the farm, pull away: six windows go dark one by one
  {t: 39.9, p: [6.4, 20.5, 8.6], at: [4.5, 4.5, 3.2], mm: 28, spin: 1},
  {t: 42.0, p: [6.2, 34, 17.5], at: [4.0, 4.5, 3.0], mm: 28},
  {t: 44.2, p: [6.0, 50, 25], at: [4.5, 6.0, 2.0], mm: 28},
  // K  hang over the trail for the end card, then dive back down onto the first print (the loop): the back door creeps open
  {t: 48.0, p: [7.5, 66, 27], at: [8, 10, 1], mm: 28},
  {t: 50.5, p: [9.0, 58, 23.5], at: [10, 10, 1], mm: 28},
  {t: 51.35, p: [12.0, 24.0, 4.2], at: [12.2, 14.0, 0.0], mm: 32},
  {...START, t: LOOP},
];
const keyCam = makeCam(KEYS);
/** near clip: tiny while the lens passes through walls, glass and floors */
export const nearAt = (t: number) => (t > 19.95 && t < 38.3 ? 0.035 : 0.3);

// ------------------------------------------------------------------ Andreas
export type Who = {show: boolean; p: V; face: number; pose: APose; zone: 'out' | 'kitchen' | 'attic'; glow: number; lamp: number; view?: View; flip?: boolean};
const STRIDE = 0.78;

function polyAt(pts: [number, number][], s: number) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= s || i === pts.length - 1) { const u = clamp((s - acc) / d); return {x: lerp(pts[i - 1][0], pts[i][0], u), y: lerp(pts[i - 1][1], pts[i][1], u),
      dir: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180 / Math.PI}; }
    acc += d;
  }
  return {x: pts[0][0], y: pts[0][1], dir: 0};
}
const polyLen = (pts: [number, number][]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

// the walk to the neighbours: slow start, a time-compressed middle (speed ramp), a natural arrival
const WALK: [number, number][] = [[11.3, 16.2], [9.6, 15.9], [2, 14.8], [-8, 13.2], [-17, 10.6], [-23.4, 7.6], [-27.3, 5.9]];
const WALK_L = polyLen(WALK);
const walkS = (t: number) => {
  // distance along the path: 0.5 m at walking pace, then the ramp, then the last 0.9 m at walking pace
  if (t < 16.25) return 0;
  if (t < 16.6) return 1.45 * (t - 16.25) * smooth(16.25, 16.45, t) ;
  const s0 = 0.5075, s1 = WALK_L - 0.9;   // s0 = where the slow start leaves him at 16.6 (no jump)
  if (t < 17.45) return lerp(s0, s1, smoother(16.6, 17.45, t) * 0.5 + inv(16.6, 17.45, t) * 0.5);
  // the last 0.9 m: in at walking pace (1.45 m/s), eased to a stop on the doorstep at 18.07 (no snap into the stand)
  const u = clamp((t - 17.45) / 0.62);
  return s1 + 0.9 * (u + u * u - u * u * u);
};
/** heading along the walk in degrees: a central difference over 10 m, so the corners of the path turn smoothly
 *  (the segment direction jumped 7 and 9 degrees at two corners: a one-frame camera jolt during the track) */
const walkHeading = (s: number) => {
  const p = polyAt(WALK, Math.max(0, s - 5)), q = polyAt(WALK, Math.min(WALK_L, s + 5));
  return (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
};

/** the track during the speed-ramped walk: rides behind his right shoulder, looking past him along the path */
function trackCam(t: number) {
  const s = walkS(t), a = polyAt(WALK, s), h = (walkHeading(s) * Math.PI) / 180, side = h - Math.PI / 2;
  const p: V = [a.x + Math.cos(side) * 5.6 - Math.cos(h) * 3.2, a.y + Math.sin(side) * 5.6 - Math.sin(h) * 3.2, 2.2];
  const at: V = [a.x + Math.cos(h) * 0.56, a.y + Math.sin(h) * 0.56, 0.95];
  return {p, at};
}
const DEG = 180 / Math.PI;
const camBase = (t: number) => {
  const k = keyCam(t);
  const w = smooth(16.15, 16.55, t) * (1 - smooth(17.35, 17.8, t));
  if (w <= 0) return k;
  const tr = trackCam(t), a = andreasAt(t);
  // the key camera's own target: as far along its view as he is
  const d = Math.hypot(a.p[0] - k.p.x, a.p[1] - k.p.y), cy = Math.cos(k.pitch / DEG);
  const kt: V = [k.p.x + Math.cos(k.yaw / DEG) * cy * d, k.p.y + Math.sin(k.yaw / DEG) * cy * d, k.p.z + Math.sin(k.pitch / DEG) * d];
  k.p.set(lerp(k.p.x, tr.p[0], w), lerp(k.p.y, tr.p[1], w), lerp(k.p.z, tr.p[2], w));
  const at: V = [lerp(kt[0], tr.at[0], w), lerp(kt[1], tr.at[1], w), lerp(kt[2], tr.at[2], w)];
  let yaw = Math.atan2(at[1] - k.p.y, at[0] - k.p.x) * DEG;
  while (yaw - k.yaw > 180) yaw -= 360; while (yaw - k.yaw < -180) yaw += 360;
  k.yaw = yaw; k.pitch = Math.atan2(at[2] - k.p.z, Math.hypot(at[0] - k.p.x, at[1] - k.p.y)) * DEG;
  return k;
};
/** the footsteps overhead (F): each step jolts the camera a little and shakes dust (or snow, outside) down */
export const STEPS = [20.78, 21.42, 22.06, 22.7, 23.3, 23.75];
export type DustBurst = {t: number; box: [number, number, number, number, number, number]; n: number; out: boolean};
export const DUST: DustBurst[] = [
  {t: 20.78, box: [-16.5, -16.15, 2.3, 5.7, 3.3, 4.5], n: 260, out: true},     // snow off the barn door lintel
  {t: 21.42, box: [-9.5, -4.5, 2.0, 6.0, 3.3, 4.4], n: 280, out: false},       // the barn loft
  {t: 22.06, box: [2.0, 6.5, 3.0, 5.5, 4.45, 4.85], n: 280, out: false},       // the kitchen ceiling
  {t: 22.7, box: [4.5, 7.5, 3.2, 5.2, 4.45, 4.85], n: 300, out: false},
  {t: 23.3, box: [5.0, 7.5, 2.6, 4.6, 4.45, 4.85], n: 320, out: false},
  {t: 23.75, box: [5.2, 7.2, 2.6, 4.4, 4.45, 4.85], n: 320, out: false},
];
export const camAt = (t: number) => {
  const k = camBase(t);
  for (const t0 of STEPS) {
    const a = t - t0; if (a < 0 || a > 0.45) continue;
    const e = Math.exp(-a / 0.08) * Math.sin(a * Math.PI * 2 * 13);
    k.p.z -= 0.014 * e; k.pitch += 0.45 * e; k.yaw += 0.15 * e;
  }
  return k;
};

export function andreasAt(t: number): Who {
  const pose: APose = {...A0, look: [0, 0]};
  const hide = {show: false, p: [0, 0, 0] as V, face: 0, pose, zone: 'out' as const, glow: 0, lamp: 0};
  // ---- D / E: the yard and the walk to the neighbours (11.2 .. 19.95)
  if (t >= 10.25 && t < 19.95) {
    if (t < 16.25) {
      pose.expr = t < 14.75 ? 'calm' : 'uneasy';
      // lantern lifts on "found them" (14.60): a pushed spring, not a sine
      // ... and comes down after "snow." (16.14), before he turns at 16.25, so no raised arm swaps sides in the turn
      pose.lantern = clamp(stepResp(t - 14.55, 1.6, 0.62) * 0.62) * (1 - smooth(15.95, 16.3, t));
      pose.look = [0.15 + 0.3 * smooth(14.6, 15.1, t), -0.7 + 0.45 * smooth(14.6, 15.2, t)];
      pose.headTilt = 0.08 * smooth(14.6, 15.2, t);
      const face = lerp(25, 14, smooth(12, 16, t));
      return {show: true, p: [11.3, 16.2, 0], face, pose, zone: 'out', glow: 1, lamp: 0};
    }
    const s = walkS(t), at = polyAt(WALK, s);
    const sp = (walkS(t + 0.01) - walkS(t - 0.01)) / 0.02;
    pose.walk = clamp(sp / 1.2) * (sp > 4 ? 0.85 : 1);
    pose.phase = sp > 4 ? 0.25 : s / (2 * STRIDE);
    pose.expr = 'uneasy'; pose.lantern = 0.62 * (1 - smooth(15.95, 16.3, t));
    const hd = walkHeading(s);
    let face = t < 16.5 ? lerp(14, hd, smooth(16.15, 16.5, t)) : hd;
    face = lerp(face, -160, smooth(WALK_L - 0.45, WALK_L, s));   // settles to face the door (200 deg)
    return {show: true, p: [at.x, at.y, 0], face, pose, zone: 'out', glow: 1, lamp: 0};
  }
  // ---- F: the kitchen, listening (20.9 .. 23.9)
  if (t >= 20.9 && t < 23.95) {
    pose.expr = t < 21.4 ? 'uneasy' : 'listening';
    pose.headTilt = -0.16 * smooth(21.2, 21.9, t);
    pose.look = [0.25, 0.95 * smooth(21.3, 21.8, t)];
    pose.sound = smooth(20.8, 21.1, t) * (1 - smooth(23.6, 23.9, t)) * (0.75 + 0.25 * Math.sin(t * 9));
    pose.lantern = 0.15;
    return {show: true, p: [6.3, 4.25, 0], face: 186, pose, zone: 'kitchen', glow: 1, lamp: 1};
  }
  // ---- G: the attic (24.4 .. 28.9)
  if (t >= 24.4 && t < 29.25) {
    if (t < 25.3) {
      // climbing the ladder (foot at y 2.37 on the kitchen floor, top on the hatch's north rim): up through the opening
      const u = smoother(24.4, 25.3, t);
      pose.climb = 1 - smooth(25.0, 25.3, t); pose.lantern = 0.4 * (1 - u);
      pose.expr = 'uneasy';
      return {show: true, p: [4.0, lerp(2.75, 3.0, u), lerp(3.05, 5.0, u)], face: 90, pose, zone: 'attic', glow: 1, lamp: 1};
    }
    const s = clamp((t - 25.45) * 1.55, 0, 2.75) * smooth(25.4, 25.7, t + 0.15);
    const x = 4.0 - s, y = lerp(3.1, 3.22, s / 2.75);
    const sp = t > 25.45 && t < 27.2 ? 1.55 : 0;
    pose.walk = sp > 0 ? 1 - smooth(26.95, 27.2, t) : 0; pose.phase = s / (2 * STRIDE);
    pose.expr = t < 26.7 ? 'uneasy' : 'listening';
    pose.lantern = smooth(26.3, 26.8, t) * 0.92;
    pose.look = [0.4 * smooth(27.3, 27.8, t) - 1.0 * smooth(27.95, 28.07, t), 0.35 * smooth(27.6, 28.2, t)];
    pose.headTilt = -0.1 * smooth(27.4, 28.0, t);
    if (t > 27.95) pose.expr = 'uneasy';
    let face = lerp(90, 180, smooth(25.3, 25.55, t));
    face = lerp(face, 52, smooth(26.85, 27.35, t));
    // the step in the dark: the lantern gutters
    const g = 1 - 0.6 * smooth(27.97, 28.03, t) * (1 - smooth(28.1, 28.45, t)) * (0.7 + 0.3 * Math.sin(t * 70));
    return {show: true, p: [x, y, 5.0], face, pose, zone: 'attic', glow: g, lamp: g};
  }
  // ---- H: the kitchen again: the empty key hook, the turn, the frightened face (31.2 .. 34.9)
  if (t >= 31.2 && t < 35.1) {
    pose.reach = smooth(31.42, 31.8, t) * (1 - smooth(32.25, 32.6, t));
    pose.expr = t < 32.45 ? 'uneasy' : 'frightened';
    pose.lantern = 0;
    pose.look = t < 32.5 ? [-0.6, 0.4] : [0.1 * Math.sin(t * 3), 0];
    const face = lerp(-140, -6, smooth(32.3, 32.75, t));
    return {show: true, p: [0.8, 4.55, 0], face, pose, zone: 'kitchen', glow: 0.8, lamp: 1};
  }
  return hide;
}

// ------------------------------------------------------------------ the neighbours in their doorway
export function neighboursAt(t: number) {
  const man: NPose = {...N0}, woman: NPose = {...N0};
  const show = t > 16.0 && t < 20.4;
  man.expr = t < 17.9 ? 'calm' : 'uneasy'; woman.expr = t < 17.7 ? 'calm' : 'uneasy';
  // an uneasy glance between them (18.3), a shrug on "police" (19.08)
  woman.glance = smooth(18.2, 18.45, t) * (1 - smooth(18.95, 19.2, t));
  man.glance = smooth(18.35, 18.6, t) * (1 - smooth(18.95, 19.15, t));
  man.shrug = clamp(stepResp(t - 19.02, 2.2, 0.55)) * (1 - smooth(19.55, 19.8, t));
  man.headTilt = 0.12 * man.shrug;
  woman.headTilt = -0.06 * woman.glance;
  const door = smooth(16.9, 17.35, t) * (1 - smooth(19.5, 19.88, t));
  const lit = t > 16.98 && t < 19.86 ? 1 : 0;
  return {show, man, woman, door, lit};
}

// ------------------------------------------------------------------ windows, prints, dawn, lamps
export const DARK_AT = [41.95, 42.28, 42.61, 42.94, 43.27, 43.60];     // "One by one, the lights went out."
// the order they go dark: east to west, which reads left to right from the forest side
export const DARK_ORDER = [5, 4, 3, 2, 1, 0];
export function windowsAt(t: number) {
  const out = new Array(6).fill(1);
  const back = smooth(LOOP - 0.62, LOOP - 0.08, t);      // they warm back up with the night, for the loop
  DARK_ORDER.forEach((w, k) => { if (t >= DARK_AT[k]) out[w] = back; });
  return out;
}
/** prints: the trail from the tree line is already there; from the hero print on they STAMP in one by one to the door
 *  (scale overshoot 1.35 -> 1 in a few frames), all gone again for the loop */
export const printK = (i: number, n: number, t: number) => {
  const fade = 1 - smooth(LOOP - 0.62, LOOP - 0.12, t);
  if (i < HERO) return fade;
  const ti = i === HERO ? 0.02 : 0.3 + (i - HERO - 1) * 0.088;
  if (t < ti) return 0;
  return (1 + 0.35 * Math.exp(-(t - ti) / 0.035)) * fade;
};
/** the back door: open (the prints lead into the dark), slammed shut at 1.5 s, creeping open again for the loop */
export const backDoorAt = (t: number) => {
  if (t < 1.5) return 1;
  if (t < 3) { const u = t - 1.5; return Math.max(0, 1 - u / 0.11) + (u > 0.11 ? 0.05 * Math.exp(-(u - 0.11) / 0.06) * Math.sin((u - 0.11) * 60) : 0); }
  return smooth(LOOP - 1.05, LOOP - 0.15, t);
};
export const dawnAt = (t: number) => smooth(47.35, 48.9, t) * (1 - smooth(LOOP - 0.62, LOOP - 0.08, t));
export const kitchenLampAt = (t: number) => (t >= DARK_AT[DARK_ORDER.indexOf(4)] ? smooth(LOOP - 0.62, LOOP - 0.08, t) : 1);
/**
 * the intruder outside the kitchen window: a whole 3D figure standing in the snow, 0.8 m off the wall. He is already
 * there before the window comes into frame (31.5 .. 35.1 it is off screen), watches with the knife raised at his chest, a slow lean and a tilt of the hood,
 * and as the lamp gutters he turns and walks off into the yard, north-east. The camera goes through the glass and passes
 * him on his left: he has stopped, and his head and shoulders turn to follow it.
 * face: Blender heading in degrees (0 east, -90 south = toward the window); look: 1 = head and body turn to the camera.
 */
export type Intruder = {show: boolean; x: number; y: number; face: number; walk: number; phase: number; tilt: number; lean: number; look: number; watch: number; breath: number};
export const INTRUDER_X = 5.28, INTRUDER_Y = 8.9, INTRUDER_TO = [5.86, 10.25];
export const intruderAt = (t: number): Intruder => {
  const show = t > 32.0 && t < 38.4;
  const k = smooth(36.42, 37.12, t), dx = INTRUDER_TO[0] - INTRUDER_X, dy = INTRUDER_TO[1] - INTRUDER_Y;
  const turn = smooth(36.28, 36.55, t);
  const walk = smooth(36.4, 36.56, t) * (1 - smooth(36.95, 37.15, t));
  const watch = 1 - turn;
  const tilt = watch * (0.06 + 0.2 * smooth(33.2, 35.9, t) + 0.03 * Math.sin(t * 1.3));
  const lean = watch * (0.02 * Math.sin(t * 0.9 + 0.4) + 0.05 * smooth(34.8, 36.1, t));
  const head = (Math.atan2(dy, dx) * 180) / Math.PI;
  return {show, x: INTRUDER_X + dx * k, y: INTRUDER_Y + dy * k, face: lerp(-90, head, turn), walk, phase: (k * Math.hypot(dx, dy)) / 1.3,
    tilt, lean, look: smooth(36.95, 37.25, t), watch, breath: t * 2.3};
};
/**
 * MELT (the airplane story's radial dissolve): instead of flying through a wall, the wall melts open around the lens as it
 * comes, from a point outward with a crumbly inked edge, and heals again once the camera has passed and looks away.
 * region: which surfaces (materials flagged melt: [i] in world/farm.ts); c: centre (Blender coords); open/close: [t0, t1, rMax].
 * The radius is driven from LINEAR progress p and shaped slow-then-fast (r = rMax (0.55 p^1.6 + 0.45 p^6)): the edge visibly eats
 * into the wall first, then the rest goes in a few frames (what worked on the plane body).
 */
export type Melt = {c: V; open: [number, number, number]; close: [number, number]; style?: PassStyle};
/**
 * TWO WAYS THROUGH A WALL, both kept, pick per crossing:
 *  'phase' — the lens simply passes through the surface (near clip 0.035 m inside, nearAt): the wall slices past in a frame
 *            or two, the classic one-take "through the wall" move. Nothing on the set changes.
 *  'melt'  — the airplane story's fade: the wall melts open around the lens first, then heals behind it (the lens still
 *            passes the same way, so 'melt' = phase + dissolve).
 * PASS_STYLE sets every crossing at once; 'each' uses each region's own `style` (default 'melt').
 */
export type PassStyle = 'phase' | 'melt';
export const PASS_STYLE: PassStyle | 'each' = 'each';
export const passStyleOf = (m: Melt): PassStyle => (PASS_STYLE === 'each' ? m.style ?? 'melt' : PASS_STYLE);
export const MELTS: Melt[] = [
  // set style: 'phase' on any line to pass straight through that surface instead of melting it
  {c: [-16.0, 3.64, 2.14], open: [20.72, 21.19, 2.1], close: [21.55, 21.9], style: 'melt'},     // 0: the barn's west gable (barn doors)
  {c: [-0.12, 3.86, 2.0], open: [21.78, 22.1, 1.75], close: [22.32, 22.62], style: 'melt'},     // 1: barn east wall / kitchen west wall
  {c: [6.42, 3.46, 4.9], open: [23.9, 24.07, 1.45], close: [24.14, 24.42], style: 'melt'},      // 2: kitchen ceiling / attic floor (the lens rises through)
  {c: [6.2, 5.75, 4.8], open: [23.5, 23.98, 1.25], close: [24.16, 24.46], style: 'melt'},       // 3: "right above him": the ceiling opens on the dark attic
];
const meltShape = (p: number) => 0.55 * Math.pow(p, 1.6) + 0.45 * Math.pow(p, 6);
/** radius of each melt region at t (-1 = off) */
export const meltAt = (t: number) => MELTS.map((m) => {
  const [a, b, rMax] = m.open, [c, d] = m.close;
  if (passStyleOf(m) === 'phase' || t <= a || t >= d) return -1;
  const r = rMax * meltShape(inv(a, b, t)) * (1 - smooth(c, d, t));
  return r > 0.002 ? r : -1;
});
/** a quick gutter of the kitchen lamp as the camera rushes the glass */
export const gutterAt = (t: number) => 1 - 0.55 * smooth(36.72, 36.84, t) * (1 - smooth(36.95, 37.15, t));
