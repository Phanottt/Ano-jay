// The film as a pure function of time (seconds). One continuous take through one world: the customs hall, the hotel
// (room + corridor), the police building (office upstairs, bank downstairs, the cell) and back to the customs desk.
// Beats 1-15 of reference/SCRIPT_AND_VO.md, timed to the real voice-over (vo.ts). Blender coordinates (X east, Y north, Z up).
import {type Key, makeCam, type CamState} from './camera';
import {clamp, impulse, inv, lerp, psmooth, smooth, smoother, stepResp, TAU} from './math';
import {TOTAL} from './vo';
import {type Arm, pose, type Pose3} from './chars/cast3d';
import {DESK_Z} from './world/hall';
import {ROOM} from './world/city';
import {BANK, OFFICE_Z, PDESK} from './world/police';
import {Z} from './materials';
import type {Mood} from './mood';
import {fadeAt, meltRadii, phaseNear, type Fade, type Melt, type PassStyle, type Phase} from './transitions';

type V = [number, number, number];
/** this film's paper mood (mood.ts): grain only because it is a history x mystery short */
export const MOOD: Mood = 'mystery';
export const LOOP = TOTAL; // 86.0 s: the last frame flows back into frame 0
const DZ = DESK_Z, RZ = ROOM.z0, OZ = OFFICE_Z, PZ = PDESK.z;

// ------------------------------------------------------------------ where things are
export const PD: V = [0.2, 0.02, DZ];                 // the Taured passport on the customs desk (page centre)
export const T_DESK: [number, number] = [0.15, 0.82];   // the traveller at the counter
const T_BACK: [number, number] = [0.25, 1.55];          // one step back (the hook)
const O_POS: [number, number] = [0.5, -0.84];           // the customs officer behind the desk
/** the map is placed so that Andorra sits exactly under the traveller's fingertip (engine solves the reach) */
export const ANDORRA: V = [-0.04, 0.3, DZ + 0.05];   // straight out in front of his right shoulder: a natural reach
export const MAPC: V = [ANDORRA[0] + 0.053, ANDORRA[1] + 0.053, DZ + 0.004];
export const PSIDE: V = [0.85, -0.22, DZ];             // passport pushed aside while the map is out
export const FILE_P: V = [-28.05, -0.2, PZ + 0.004];
export const PHOTO: V = [FILE_P[0] - 0.113, FILE_P[1] + 0.05, PZ];
export const PAPER_P: V = [-27.7, -0.1, PZ + 0.002];
export const HOME_P: V = [-27.45, 1.22, BANK.top + 0.002];
export const T_BANK: [number, number] = [-27.0, 0.8];
export const CHECKS_HAND: V = [-27.08, 1.2, BANK.top + 0.04]; // where the checks meet the counter (engine solves the reach)
const T_CELL: [number, number] = [-34.2, -1.25];
const T_BED: [number, number] = [-0.5, -52.9];
const G1_POS: [number, number] = [0.32, -55.48], G2_POS: [number, number] = [2.12, -55.48];
const D_POS: [number, number] = [PDESK.x, PDESK.y + 0.92];
export const CAL_P: V = [-32.0, -2.6, 1.98];
export const CARD_P: V = [-27.9, 5.905, OZ + 2.0];

/** arm solutions filled in once by the engine (reach.ts): the pointing finger and the checks slide */
export const REACH: {point: Arm; checks: Arm; take: Arm} = {point: [-1.4, 0.0, 0.2], checks: [-1.3, 0.0, 0.3], take: [-1.4, 0, 0.2]};

// ------------------------------------------------------------------ camera
const TOPZ = DZ + 0.8;
export const START: Key = {t: 0, p: [0.2, 0.0, TOPZ], yaw: 90, pitch: -89, mm: 40};
const top = (t: number, x: number, y: number, z: number, mm = 40, o: Partial<Key> = {}): Key => ({t, p: [x, y, z], yaw: 90, pitch: -89, mm, ...o});
const TF: V = [T_DESK[0], T_DESK[1], 1.71];            // T's face at the counter
const OF: V = [O_POS[0], O_POS[1], 1.6];              // O's face
const ypOf = (k: Key): [number, number] => {
  if (!k.at) return [k.yaw!, k.pitch!];
  const dx = k.at[0] - k.p[0], dy = k.at[1] - k.p[1], dz = k.at[2] - k.p[2];
  return [k.yaw ?? (Math.atan2(dy, dx) * 180) / Math.PI, k.pitch ?? (Math.atan2(dz, Math.hypot(dx, dy)) * 180) / Math.PI];
};
/** whip-pan cut between frames n and n+1 (60 fps): spin away from key a, cut, land spinning into key b.
 *  Used where the old move flew through ceilings and walls: the motion blur of the spin carries the cut. */
const whip = (a: Key, b: Key, n: number, deg = 75, to: Partial<Key> = {}): Key[] => {
  const tc = n / 60 + 0.005, [ya, pa] = ypOf(a), [yb, pb] = ypOf(b);
  return [{t: tc, p: a.p, yaw: ya + deg, pitch: pa, mm: a.mm}, {t: tc + 0.004, p: b.p, yaw: yb - deg, pitch: pb, mm: b.mm, spin: 1, ...to}];
};
/** TRANSITIONS (transitions.ts): whip cuts are above; phase, melt and fade crossings are listed here. This film uses whip cuts
 *  and near-plane clips only, so the lists are empty. Example lines (copy, then flag the wall's material with melt: [0]):
 *    MELTS: {c: [x, y, z], open: [t0, t1, radius], close: [t2, t3], style: 'melt'}   // the wall dissolves open round the lens
 *    PHASES: {t0, t1}                                                                  // the lens slices straight through
 *    FADES: {t0, t1, t2, t3, col: P.navy}                                              // fade out t0..t1, back in t2..t3 */
export const PASS_STYLE: PassStyle | 'each' = 'each';
export const MELTS: Melt[] = [];
export const PHASES: Phase[] = [];
export const FADES: Fade[] = [];
export const meltAt = (t: number) => meltRadii(MELTS, PASS_STYLE, t);
export const fadeNow = (t: number) => fadeAt(FADES, t);
export const CUTS = {rise: 1921, hotelOut: 2707, cell: 3931, hall: 4160, end: 4900};
const K_STAMPS = top(31.9, 0.27, 0.02, DZ + 0.4, 40, {stop: true});
const K_CITY: Key = {t: 33.35, p: [0.4, -13.5, 30.5], yaw: -90, pitch: -5, mm: 28};
const K_HOTEL_OUT: Key = {t: 45.0, p: [0.0, -34.5, 30.4], at: [0, -50, 27.3], mm: 28, stop: true};
const K_REVEAL = top(45.5, 0.2, 0.0, DZ + 0.66, 40);
const K_HOME = top(65.4, HOME_P[0], HOME_P[1], BANK.top + 0.38, 40, {stop: true});
const K_CELL: Key = {t: 65.95, p: [-33.0, 2.7, 1.62], at: [T_CELL[0], T_CELL[1], 1.64], mm: 35};
const K_CAL: Key = {t: 69.22, p: [-32.85, -1.45, 1.72], at: [-32.0, -2.62, 1.72], mm: 35, stop: true};
const K_PLANE: Key = {t: 69.55, p: [-5.3, 7.6, 2.15], at: [-5.0, 36, 2.4], mm: 35};
const K_CARD: Key = {t: 81.55, p: [-27.88, 2.2, 6.42], at: [CARD_P[0], CARD_P[1], CARD_P[2]], mm: 45, stop: true};
const K_END: Key = {t: 81.95, p: [0.44, -0.32, 1.61], at: [T_DESK[0], T_DESK[1], 1.71], mm: 50};

export const KEYS: Key[] = [
  START,
  // 1  hook: top-down on the passport, cover landing open, typing, the stamp dropping in and freezing
  top(1.5, 0.2, 0.01, DZ + 0.72, 40, {yaw: 90.8}),
  top(2.58, 0.2, 0.015, DZ + 0.66, 40, {yaw: 91.2}),
  top(3.62, 0.205, 0.02, DZ + 0.63, 40, {yaw: 91.3, stop: true}),
  // whip up across the counter to the traveller (calm, half-smile, fedora, briefcase)
  {t: 3.95, p: [0.36, -0.3, 1.59], at: [0.25, 1.55, 1.71], mm: 50},
  {t: 4.5, p: [0.36, -0.36, 1.63], at: [0.25, 1.55, 1.69], mm: 50},
  // 2  crane up and back over the counters: the hall, the hanging lamps, the plane outside the tall windows
  {t: 5.15, p: [0.05, -0.9, 2.1], at: [0.25, 1.6, 1.5], mm: 46},          // up past the officer's west shoulder, clear of his cap
  {t: 6.0, p: [1.3, -2.4, 2.9], at: [0.3, 2.2, 1.2], mm: 40},
  {t: 7.6, p: [1.6, -4.6, 4.9], at: [0.1, 4.5, 1.6], mm: 30},
  {t: 9.2, p: [0.6, -6.2, 4.6], at: [0.0, 10.0, 2.7], mm: 28},
  // 3  "lands at Haneda": the plane touches down beyond the windows behind him; down and in to the desk
  {t: 10.9, p: [0.2, -5.6, 2.7], at: [0.0, 10.0, 2.3], mm: 28},
  {t: 12.0, p: [0.6, -3.4, 2.05], at: [0.2, 1.2, 1.3], mm: 32},
  {t: 12.9, p: [1.5, -1.75, 1.8], at: [0.1, 0.55, 1.22], mm: 35},
  {t: 13.7, p: [1.42, -1.45, 1.85], at: [0.22, 0.2, 1.12], mm: 38},
  {t: 14.25, p: [0.8, -0.42, 2.0], yaw: 108, pitch: -66, mm: 40},
  top(14.9, 0.2, 0.0, DZ + 0.6),
  top(16.25, 0.2, 0.03, DZ + 0.44),
  top(16.85, 0.2, 0.035, DZ + 0.42, 40, {stop: true}),
  {t: 17.08, p: [-0.6, 0.42, 1.88], at: OF, mm: 40},                       // swing round west of him, clear of his hat
  // 4  over the traveller's shoulder: the officer shakes his head ("Nobody has ever heard of it")
  {t: 17.3, p: [-0.68, 1.98, 2.1], at: OF, mm: 45},
  {t: 19.3, p: [-0.62, 1.92, 2.12], at: [OF[0], OF[1], 1.45], mm: 45, stop: true},
  {t: 19.5, p: [-0.68, 0.72, 2.3], at: [MAPC[0], MAPC[1], DZ], mm: 38},      // rise west of him, clear of his hat
  // the map slaps onto the counter and unfolds (top-down)
  top(19.72, MAPC[0], MAPC[1] - 0.02, DZ + 1.4, 36),
  top(20.6, MAPC[0], MAPC[1] - 0.03, DZ + 1.3, 36),
  // 5  the finger lands on Andorra; push in on the dot
  // (from the officer's side of the desk, west of him: the traveller faces us across the map)
  {t: 21.1, p: [-0.42, -0.66, 1.78], at: [ANDORRA[0], ANDORRA[1] + 0.16, DZ + 0.3], mm: 31},
  {t: 22.3, p: [-0.32, -0.52, 1.72], at: [ANDORRA[0], ANDORRA[1] + 0.14, DZ + 0.26], mm: 34, stop: true},
  // tilt up to his face: insistent ("Taured, he insists"), push in close
  {t: 23.3, p: [0.28, -0.28, 1.67], at: TF, mm: 50},
  {t: 25.38, p: [0.22, 0.06, 1.69], at: [TF[0], TF[1], 1.72], mm: 50, stop: true},
  // whip-pan to the officer's eyebrow ("A thousand years old")
  {t: 25.72, p: [0.25, 0.16, 1.62], at: OF, mm: 50, spin: 1},
  {t: 27.15, p: [0.3, 0.0, 1.62], at: OF, mm: 50, stop: true},
  // 6  top-down: the visa pages fan, stamps thud in, the last ones TOKYO; glide along the spread
  top(27.75, 0.12, 0.01, DZ + 0.52, 40),
  top(29.4, 0.16, 0.015, DZ + 0.44, 40),
  K_STAMPS,
  // 7  whip-pan cut into the night sky over the city, swing round to the hotel: one amber window high up
  ...whip(K_STAMPS, K_CITY, CUTS.rise, 75, {p: [0.6, -6.5, 33.5]}),
  K_CITY,
  {t: 34.2, p: [0.15, -36.5, 28.3], at: [0, -50, 27.35], mm: 30},
  {t: 34.95, p: [-0.36, -47.7, 27.15], at: [-0.36, -50, 27.05], mm: 32},
  // through the glass: he sits on the bed, briefcase beside him
  {t: 35.4, p: [-0.38, -50.9, 27.05], at: [-0.45, -53.1, 26.35], mm: 32},
  {t: 35.95, p: [0.35, -51.55, 27.0], at: [-0.5, -52.9, 26.88], mm: 35},
  // back out through the door, still facing him: the two guards either side of it, bored
  {t: 36.35, p: [1.15, -54.15, 27.05], yaw: 92, pitch: -4, mm: 30, spin: -1},
  {t: 36.66, p: [1.2, -55.6, 27.08], yaw: 90, pitch: -2, mm: 32},
  {t: 37.08, p: [1.2, -59.1, 27.12], yaw: 90, pitch: -1, mm: 34},
  {t: 38.4, p: [1.22, -59.3, 27.12], at: [1.2, -55, 26.95], mm: 34},
  // 8  dawn grey; the guard opens the door; the pause; push through: the bed made, the briefcase gone
  {t: 40.45, p: [1.18, -59.15, 27.12], at: [1.2, -55, 26.95], mm: 34},
  {t: 41.25, p: [1.3, -56.6, 26.98], at: [1.2, -52, 26.85], mm: 28},   // through the doorway's east half, clear of the opening door
  {t: 41.95, p: [1.2, -54.1, 27.1], yaw: 132, pitch: -14, mm: 24},
  {t: 42.35, p: [0.85, -53.4, 27.25], yaw: 132, pitch: -10, mm: 24},
  // look back at the guards in the doorway
  {t: 43.1, p: [0.2, -51.9, 27.2], at: [1.15, -55.3, 26.95], mm: 28},
  // 9  pull out through the window: the hotel at dawn, the window now dark
  {t: 43.9, p: [0.36, -49.3, 27.1], at: [0.3, -55, 27.0], mm: 28},
  K_HOTEL_OUT,
  // 9b whip down to the customs desk: the same passport; push in on the birth date; the red circle; "born 1988"
  ...whip(K_HOTEL_OUT, K_REVEAL, CUTS.hotelOut),
  K_REVEAL,
  top(47.75, 0.2, 0.005, DZ + 0.58, 40),
  top(48.6, 0.195, 0.006, DZ + 0.25, 40),
  top(50.55, 0.197, 0.008, DZ + 0.235, 40, {stop: true}),
  // 10 whip pan to the police office: the folder slams down, the detective opens it
  {t: 50.84, p: [-13.5, -0.4, 4.2], yaw: 175, pitch: -28, mm: 28},
  top(51.05, FILE_P[0], FILE_P[1] - 0.02, PZ + 0.95, 40, {spin: 1}),
  top(53.4, FILE_P[0] - 0.08, FILE_P[1] - 0.01, PZ + 0.86, 40),
  // 11 "OCTOBER 1959": push down into the photo and through the floor into the bank below
  top(54.95, PHOTO[0], PHOTO[1], PZ + 0.3, 40),
  top(55.62, PHOTO[0] + 0.05, PHOTO[1] - 0.05, 3.1, 30),
  {t: 56.7, p: [-28.85, -1.55, 1.78], at: [-27.0, 1.2, 1.25], mm: 35},
  {t: 58.55, p: [-28.35, -0.7, 1.62], at: [-27.05, 1.35, 1.2], mm: 40},
  {t: 59.5, p: [-28.2, -0.45, 1.6], at: [-27.0, 1.4, 1.2], mm: 40},
  // "two Tokyo banks": truck along the counter past the next window
  {t: 61.3, p: [-25.8, -0.6, 1.75], at: [-24.5, 1.6, 1.4], mm: 35},
  {t: 61.75, p: [-26.0, -0.1, 2.3], at: [HOME_P[0], HOME_P[1], BANK.top + 0.3], mm: 38},
  {t: 62.12, p: [-26.6, 1.0, 2.65], at: [HOME_P[0], HOME_P[1], BANK.top], mm: 40},   // up past his shoulder from the east, well clear of the hat
  // the homemade passport, close: glue, a crooked stamp, a hand-drawn crest
  top(62.6, HOME_P[0], HOME_P[1] - 0.01, BANK.top + 0.52, 40),
  K_HOME,
  // 12 whip-pan cut to the cell: the door closes on him ("prison"); push past the bars to the calendar
  ...whip(K_HOME, K_CELL, CUTS.cell),
  K_CELL,
  {t: 67.45, p: [-33.2, 1.55, 1.6], at: [T_CELL[0], T_CELL[1], 1.67], mm: 40},
  {t: 68.25, p: [-32.95, -1.25, 1.72], at: [-32.0, -2.6, 1.72], mm: 35},
  K_CAL,
  // whip-pan cut: the plane lifts off beyond the same tall windows ("deported")
  ...whip(K_CAL, K_PLANE, CUTS.hall, 60),
  K_PLANE,
  {t: 70.42, p: [-5.1, 7.65, 2.2], at: [-12.0, 36, 4.2], mm: 35, stop: true},
  // 13 top-down on the police desk: Japanese columns scroll past, then the English page and the red underline
  top(70.8, PAPER_P[0], PAPER_P[1] - 0.02, PZ + 0.8, 40, {spin: 1}),
  top(74.6, PAPER_P[0], PAPER_P[1], PZ + 0.72, 40),
  top(76.6, PAPER_P[0] - 0.01, PAPER_P[1] + 0.01, PZ + 0.62, 40),
  top(77.75, PAPER_P[0] - 0.01, PAPER_P[1] + 0.01, PZ + 0.6, 40, {stop: true}),
  // 14 pull back: he closes the file, sceptical; behind him the card, every line crossed out
  {t: 78.6, p: [-28.0, -0.75, PZ + 0.95], yaw: 90, pitch: -50, mm: 36},
  {t: 79.9, p: [-27.85, -2.9, 5.95], at: [-27.95, 4.0, 5.95], mm: 36},
  K_CARD,
  // 15 the traveller turns to the lens; then the camera falls past him onto the desk = frame 0
  // (the opening whip, played backwards: across the counter, he looks up into the lens; then down onto the passport)
  ...whip(K_CARD, K_END, CUTS.end),
  K_END,
  {t: 84.8, p: [0.37, -0.16, 1.65], at: [TF[0], TF[1], 1.73], mm: 50, stop: true},
  {t: 85.5, p: [0.26, -0.04, 1.8], yaw: 91, pitch: -55, mm: 44},
  {...START, t: LOOP},
];
const camBase = makeCam(KEYS);

/** small decaying jolts at the slams (deg of pitch / yaw) */
const SHAKES: [number, number][] = [[2.58, 0.55], [19.75, 0.3], [51.05, 0.6], [67.52, 0.7], [48.92, 0.25], [53.86, 0.3]];
export function camAt(t: number): CamState {
  const s = camBase(t);
  let dp = 0, dy = 0;
  for (const [t0, a] of SHAKES) { const u = t - t0; if (u < 0 || u > 0.6) continue; const e = Math.exp(-u / 0.12) * a; dp += e * Math.sin(u * 71); dy += e * 0.6 * Math.sin(u * 53 + 1); }
  s.pitch += dp; s.yaw += dy;
  return s;
}

/** near clip: tiny for the desk-top close-ups, large while the lens sits behind a wall it looks through */
export function nearAt(t: number, p: {x: number; y: number; z: number}) {
  const ph = phaseNear(PHASES, t); if (ph !== undefined) return ph;   // a phase crossing
  // hotel room door: the lens backs out through it facing the room; clip the door until it is 1.25 m away
  if (t > 36.3 && t < 36.9 && p.y < -54.9 && p.y > -56.13) return clamp(-54.88 - p.y, 0.2, 1.3);
  // hotel corridor: the camera backs through the corridor's south wall (y = -57.3) to frame the door
  if (t > 36.5 && t < 41.6 && p.y < -57.2) return clamp(-57.3 - p.y + 0.45, 0.06, 3.2);
  // the dive through the police desk and floor into the bank
  if (t > 54.9 && t < 55.8) return p.z < 5.15 ? clamp(p.z - 4.05, 0.05, 1.3) : 0.04;
  const close = [[-1, 4.1], [12.3, 17.05], [19.4, 22.6], [27.4, 32.4], [45.3, 50.75], [50.85, 55.0], [62.2, 65.6], [70.6, 78.4], [84.7, 87]];
  for (const [a, b] of close) if (t >= a && t <= b) return 0.04;
  return 0.2;
}

// ------------------------------------------------------------------ dawn, lamps, windows
const T_BACK_NIGHT = CUTS.hotelOut / 60 + 0.007;   // back to the night of the first scene on the whip cut
export function dawnAt(t: number) { return t > T_BACK_NIGHT ? 0 : smooth(38.35, 39.4, t); }
export const roomLit = (t: number) => (t < 38.35 || t > T_BACK_NIGHT ? 1 : 0);

// ------------------------------------------------------------------ actors
export type Actor = {show: boolean; p: V; face: number; pose: Pose3; zone: number};
const HIDE: Actor = {show: false, p: [0, 0, 0], face: 0, pose: pose({}), zone: 0};

/** walk along keys [t, x, y] (each segment eases in and out): position, heading, walk amount, phase */
function walker(keys: [number, number, number][], t: number, stride = 1.25) {
  let dist = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0, y0] = keys[i], [t1, x1, y1] = keys[i + 1], L = Math.hypot(x1 - x0, y1 - y0);
    if (t <= t0 && i === 0) return {x: x0, y: y0, head: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, walk: 0, phase: 0};
    if (t < t1) {
      const u = inv(t0, t1, t), s = u * u * (3 - 2 * u), v = (L * 6 * u * (1 - u)) / (t1 - t0);
      return {x: lerp(x0, x1, s), y: lerp(y0, y1, s), head: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, walk: clamp(v / 1.0), phase: (dist + L * s) / stride};
    }
    dist += L;
  }
  const k = keys[keys.length - 1];
  return {x: k[1], y: k[2], head: 0, walk: 0, phase: dist / stride};
}
/** smoothed angle keys (degrees, unwrapped by the caller) */
const ang = (keys: [number, number][], t: number) => psmooth(keys, t);
const arm = (a: Arm, b: Arm, u: number): Arm => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const bump = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

const A_DOWN: Arm = [0.02, 0.08, 0.18];
const A_CASE: Arm = [0.04, 0.1, 0.08];

/** the end pose: at the counter, turned to the lens with the polite half-smile (also frames 0..3.6 so the loop is seamless) */
function travellerEnd(t: number): Actor {
  const up = smoother(82.0, 82.7, t);
  return {show: true, p: [T_DESK[0], T_DESK[1], 0], face: -90 + 6 * up, zone: Z.hall,
    pose: pose({armL: A_CASE, armR: A_DOWN, propL: 'briefcase', expr: t > 82.45 || t < 4 ? 'suspicious' : 'calm',
      head: [0.04 * up, lerp(0.32, -0.04, up), 0.07 * up], look: [0.1 * up, lerp(0.5, 0.0, up)], bob: -0.01 * (1 - up)})};
}

export function travellerAt(t: number): Actor {
  if (t < 3.68) return travellerEnd(LOOP);
  if (t < 32.0) {
    // the hall: one step back, the step up, the passport across, the map, the finger, insisting
    const w = walker([[11.0, T_BACK[0], T_BACK[1]], [11.75, T_DESK[0], T_DESK[1]]], t);
    let armR = A_DOWN, armL = A_CASE, lean = 0, expr: Pose3['expr'] = 'calm', propR: Pose3['propR'] = 'none';
    let head: [number, number, number] = [0, 0, 0];
    // looking round the hall while he waits (4.5..10.5)
    head = [0.35 * Math.sin((t - 4.5) * 0.9) * bump(t, 4.6, 5.4, 9.8, 10.6), -0.05, 0];
    // passport out of the jacket, then across the counter
    const out = smooth(11.7, 12.15, t), across = smooth(12.35, 12.95, t), back = smooth(13.25, 13.8, t);
    if (t > 11.6 && t < 13.9) {
      const chest: Arm = [-0.65, 0.12, 1.7];
      armR = arm(arm(A_DOWN, chest, out), REACH.take, across);
      armR = arm(armR, A_DOWN, back);
      propR = t < 13.22 ? 'passport' : 'none';
      lean = 0.12 * across * (1 - back);
    }
    if (t > 17.2) expr = 'puzzled';
    if (t > 19.6 && t < 20.6) head = [0, 0.32 * smooth(19.6, 19.9, t), 0];
    // the finger on Andorra
    const pt = smooth(20.55, 21.06, t), ret = smooth(22.5, 23.1, t);
    if (t > 20.5 && t < 23.2) { armR = arm(arm(A_DOWN, REACH.point, pt), A_DOWN, ret); lean = 0.12 * pt * (1 - ret); head = [0, 0.25 * pt * (1 - ret), 0]; expr = 'insistent'; propR = pt > 0.3 && ret < 0.7 ? 'finger' : 'none'; }
    // insisting: the forearm up, a small nod on each beat
    if (t >= 23.1 && t < 27.4) {
      const g = smooth(23.1, 23.5, t) * (1 - smooth(26.6, 27.2, t));
      armR = arm(A_DOWN, [-0.75, 0.12, 1.35], g); expr = 'insistent';
      head = [0, -0.06 + 0.07 * impulse(t - 23.72, 0.05, 0.2) + 0.06 * impulse(t - 24.6, 0.05, 0.2) + 0.05 * impulse(t - 25.7, 0.05, 0.2), 0.06];
    }
    if (t >= 27.4) { expr = 'calm'; head = [0, 0.1, 0]; }
    const face = w.walk > 0.02 ? lerp(-90, w.head, clamp(w.walk * 2)) : -90;
    return {show: true, p: [w.x, w.y, 0], face, zone: Z.hall,
      pose: pose({walk: w.walk, phase: w.phase, lean, armL, armR, propL: 'briefcase', propR, expr, head, look: [0, 0.15]})};
  }
  if (t < 33.0) return HIDE;
  if (t < 38.45) {
    // locked in: sitting on the end of the bed, hands on his knees
    const sigh = 0.03 * Math.sin((t - 33) * 1.3);
    return {show: true, p: [T_BED[0], T_BED[1], RZ], face: 0, zone: Z.room,
      pose: pose({sit: 1, armL: [-0.55, 0.12, 0.5], armR: [-0.55, 0.12, 0.5], expr: 'uneasy', head: [0.25 * Math.sin((t - 33) * 0.6), 0.12 + sigh, 0], look: [0.2, 0.3], bob: sigh * 0.3})};
  }
  if (t < 55.0) return HIDE;
  if (t < 65.6) {
    // the bank: at the teller window, the checks slid under the grille
    const sl = smooth(58.35, 58.8, t), rel = smooth(59.15, 59.6, t);
    const armR = arm(arm([-0.45, 0.1, 1.2], REACH.checks, sl), [-0.45, 0.1, 1.2], rel);
    return {show: true, p: [T_BANK[0], T_BANK[1], 0], face: 90, zone: Z.bank,
      pose: pose({armL: A_CASE, armR, propL: 'briefcase', propR: t < 58.7 ? 'checks' : 'none', lean: 0.12 * sl * (1 - rel), expr: t > 60 ? 'uneasy' : 'calm', head: [0.1 * Math.sin(t * 0.7), 0.08, 0]})};
  }
  if (t < 69.3) {
    // the cell: hands together, uneasy; flinches at the clang
    const fl = impulse(t - 67.52, 0.04, 0.25);
    return {show: true, p: [T_CELL[0], T_CELL[1], 0], face: 90, zone: Z.cell,
      pose: pose({armL: [-0.42, -0.12, 1.05], armR: [-0.42, -0.12, 1.05], expr: 'uneasy', shrug: fl, bob: -0.02 * fl, head: [0.15 * Math.sin((t - 65.6) * 0.8), 0.15 - 0.1 * fl, 0], look: [0.1, 0.2]})};
  }
  if (t < 81.7) return HIDE;
  return travellerEnd(t);
}

export function officerAt(t: number): Actor {
  const inHall = t < 32.5 || (t > 45.2 && t < 50.9) || t > 81.6;
  if (!inHall) return HIDE;
  let armL: Arm = [-0.35, 0.1, 0.55], armR: Arm = [-0.35, 0.1, 0.55], head: [number, number, number] = [0, 0.05, 0], lean = 0.04, twist = 0;
  let expr: Pose3['expr'] = 'bored';
  // takes the passport (13.0..13.4), opens it (13.7..14.1)
  const tk = bump(t, 12.85, 13.2, 13.5, 13.75), op = bump(t, 13.6, 13.78, 14.1, 14.4);
  armL = arm(armL, [-1.45, 0.05, 0.15], tk); armR = arm(armR, [-1.45, -0.12, 0.2], op);
  lean += 0.16 * Math.max(tk, op);
  if (t > 13.6 && t < 17.2) { expr = 'suspicious'; head = [0, 0.3 * smooth(13.6, 14, t), 0]; }
  // "Nobody has ever heard of it": shakes his head
  if (t > 17.2 && t < 18.7) { expr = 'suspicious'; head = [0.28 * Math.sin((t - 17.25) * TAU * 1.7) * bump(t, 17.25, 17.45, 18.3, 18.65), 0.04, 0]; }
  // turns, bends for the map, slaps it down
  const fetch = bump(t, 18.75, 19.05, 19.35, 19.6), slap = bump(t, 19.45, 19.62, 19.85, 20.2);
  twist = -0.5 * fetch; lean += 0.35 * fetch;
  armR = arm(armR, [-0.2, 0.05, 0.3], fetch); armL = arm(armL, [-0.2, 0.05, 0.3], fetch);
  armR = arm(armR, [-1.5, -0.05, 0.12], slap); armL = arm(armL, [-1.5, -0.05, 0.12], slap); lean += 0.12 * slap;
  if (t > 19.6 && t < 25.6) { expr = 'suspicious'; head = [0, 0.18, 0]; }
  // "A thousand years old": the eyebrow climbs
  if (t >= 25.6 && t < 32.5) { expr = 'skeptical'; head = [0.04, -0.04 + 0.05 * smooth(25.7, 26.4, t), -0.08 * smooth(25.7, 26.4, t)]; }
  if (t > 81.6) { expr = 'suspicious'; head = [0.25, 0.0, 0]; }
  return {show: true, p: [O_POS[0], O_POS[1], 0], face: 90, zone: Z.hall, pose: pose({armL, armR, head, lean, twist, expr, look: [0, 0]})};
}

export function guardsAt(t: number): [Actor, Actor] {
  if (t < 34.0 || t > T_BACK_NIGHT) return [HIDE, HIDE];   // on guard until the whip cut: never pop out of a shot
  const yawn = impulse(t - 37.3, 0.4, 0.8);
  // G2 (stout) turns to the door and pushes it open
  const reach = bump(t, 39.45, 39.85, 40.75, 41.1);
  const g2face = lerp(-90, 160, smooth(39.35, 39.8, t)) + (smooth(41.0, 41.4, t) * (-90 - 160));
  // after "Empty" G1 steps into the doorway, alarmed; G2 peers in behind him
  const g1w = walker([[42.15, G1_POS[0], G1_POS[1]], [42.85, 1.15, -55.12]], t);
  const g2w = walker([[42.3, G2_POS[0], G2_POS[1]], [42.95, 1.85, -55.55]], t);
  const shocked = t > 42.05;
  const g1: Actor = {show: true, p: [g1w.x, g1w.y, RZ], face: shocked ? lerp(-90, 90, smooth(42.05, 42.45, t)) : -90, zone: Z.corr,
    pose: pose({walk: g1w.walk, phase: g1w.phase, armL: [0.05, 0.06, 0.25], armR: [0.05, 0.06, 0.25], expr: shocked ? 'shocked' : 'bored',
      head: [0.15 * Math.sin(t * 0.5), -0.05 + 0.12 * yawn, 0], shrug: shocked ? 0.6 * impulse(t - 42.05, 0.05, 0.4) : 0})};
  const g2: Actor = {show: true, p: [g2w.x, g2w.y, RZ], face: shocked ? lerp(g2face, 105, smooth(42.1, 42.5, t)) : g2face, zone: Z.corr,
    pose: pose({walk: g2w.walk, phase: g2w.phase, armL: [-0.1, 0.05, 0.3], armR: arm([-0.1, 0.05, 0.3], [-1.35, 0.05, 0.15], reach), expr: shocked ? 'shocked' : 'bored',
      head: [0, 0.02, 0.05]})};
  return [g1, g2];
}

export function detectiveAt(t: number): Actor {
  if (t < 50.6 || t > 81.75) return HIDE;
  let armL: Arm = [-1.0, 0.12, 0.85], armR: Arm = [-1.0, 0.12, 0.85], lean = 0.12, head: [number, number, number] = [0, 0.35, 0];
  let expr: Pose3['expr'] = 'calm';
  // slams the folder down, opens it
  const slam = bump(t, 50.75, 50.95, 51.1, 51.4); armR = arm(armR, [-1.45, 0.0, 0.1], slam); armL = arm(armL, [-1.45, 0.0, 0.1], slam);
  const op = bump(t, 52.4, 52.7, 53.25, 53.6); armR = arm(armR, [-1.4, -0.35, 0.25], op); lean += 0.1 * op;
  if (t > 53.6 && t < 70.6) expr = 'skeptical';
  // runs a finger down the Japanese columns
  const fin = bump(t, 71.0, 71.4, 74.2, 74.6); armL = arm(armL, [-1.35 + 0.12 * Math.sin((t - 71) * 1.1), 0.28, 0.25], fin); lean += 0.12 * fin;
  if (t > 74.6) expr = 'suspicious';
  // closes the file, sits back, arms folded, sceptical
  const cl = bump(t, 77.85, 78.1, 78.45, 78.75); armR = arm(armR, [-1.4, -0.35, 0.25], cl);
  const fold = smooth(78.7, 79.3, t);
  armL = arm(armL, [-0.95, 0.16, 0.75], fold); armR = arm(armR, [-0.95, 0.16, 0.75], fold); lean = lerp(lean, 0.02, fold);
  if (t > 78.0) { expr = 'skeptical'; head = [0.1 * Math.sin((t - 78) * 0.9), lerp(0.35, 0.0, smooth(78.2, 78.9, t)), 0.08 * fold]; }
  return {show: true, p: [D_POS[0], D_POS[1], OZ], face: -90, zone: Z.office, pose: pose({sit: 1, armL, armR, lean, head, expr, look: [0, 0.1]})};
}

// ------------------------------------------------------------------ props
export type PassAt = {show: boolean; p: V; yaw: number; cover: number; typed: number; circle: number; visa: number; stampsN: number; flip: number; underline: number};
function coverHook(t: number) { const u = clamp(t / 0.55); return 2.35 * Math.pow(1 - u, 2.2); }  // already swinging open on frame 0
export function passportAt(t: number): PassAt {
  const base = {yaw: 0, typed: 1, circle: 0, visa: 0, stampsN: 0, flip: 0, cover: 0, underline: 0};
  if (t < 3.9) return {...base, show: true, p: PD, cover: coverHook(t), typed: smooth(0.5, 1.2, t) * 0.999 + (t > 1.2 ? 0.001 : 0)};
  if (t < 13.2) return {...base, show: false, p: PD};
  if (t < 32.8) {
    const aside = t > 19.3 && t < 26.5;
    const cover = Math.PI * (1 - smoother(13.72, 14.15, t));
    const flip = inv(27.6, 28.5, t), visa = t > 28.05 ? 1 : 0;
    const stampsN = Math.min(10, Math.floor(10 * inv(28.9, 31.25, t) + 0.0001) + (t > 31.25 ? 1 : 0));
    return {...base, show: true, p: aside ? PSIDE : PD, cover, flip, visa, stampsN, underline: smooth(15.0, 15.8, t)};   // the officer's red line under TAURED
  }
  if (t < T_BACK_NIGHT) return {...base, show: false, p: PD};   // back on the desk from the whip cut on
  if (t < 51.0) {
    const sw = smoother(50.6, 50.88, t);
    return {...base, show: true, p: [PD[0] + 0.7 * sw, PD[1] - 0.06 * sw, PD[2]], yaw: -0.25 * sw, circle: smooth(48.02, 48.9, t), underline: 1};
  }
  if (t < 81.7) return {...base, show: false, p: PD};
  // the end: open on the desk, swings shut, typed text reset under the cover, then opens again into frame 0
  if (t < 85.45) return {...base, show: true, p: PD, cover: Math.PI * smoother(84.9, 85.45, t), typed: t > 85.3 ? 0 : 1};
  const u = inv(85.45, LOOP, t);
  return {...base, show: true, p: PD, typed: 0, cover: Math.PI - (Math.PI - 2.35) * u * u};
}
/** the officer's cuffs and the hand stamp (hook, end) */
export function cuffsAt(t: number) {
  const show = t < 3.95 || t > 84.8;
  const lin = t > 84.8 ? smooth(84.8, 85.6, t) : 1;
  // stamp: drops into frame at 1.5, slams to 1 cm above the page at 2.58 and freezes
  const drop = smooth(1.45, 2.25, t), slam = smooth(2.38, 2.58, t);
  const stampZ = DZ + 0.0034 + 0.01 + 0.139 + 0.2 * (1 - slam) + 0.25 * (1 - drop);
  const stampY = lerp(-0.55, -0.02, drop);
  return {show, leftIn: lin, stamp: t > 1.4 && t < 3.95, stampP: [0.27, stampY, stampZ] as V};
}
/** red pencil circling the birth date */
export function pencilAt(t: number) {
  const show = t > 47.7 && t < 49.6;
  const c = smooth(48.02, 48.9, t);
  const a = -2.6 + c * Math.PI * 2.15;
  // the circle centre in page-local metres (drawPassport: centre (480, 410) px, radii 178 x 34 px of a 1028-px page)
  const k = 0.27 / 1028, cx = -0.005, cy = -0.01;
  const tip: V = [PD[0] + cx + Math.cos(a) * 178 * k, PD[1] + cy - Math.sin(a) * 34 * k, PD[2] + 0.004];
  const lift = (1 - smooth(47.7, 48.02, t)) * 0.12 + smooth(48.95, 49.4, t) * 0.12;
  const off = (1 - smooth(47.7, 48.0, t)) * 0.25 + smooth(49.0, 49.6, t) * 0.3;
  return {show, tip: [tip[0] + off * 0.6, tip[1] - off, tip[2] + lift] as V};
}
export function mapAt(t: number) {
  const show = t > 19.55 && t < 26.5;
  const fall = 1 - smooth(19.55, 19.75, t);
  return {show, p: [MAPC[0], MAPC[1], MAPC[2] + 0.22 * fall * fall] as V, unfold: smoother(19.8, 20.5, t)};
}
export function fileAt(t: number) {
  const show = t > 50.85 && t < 81.75;
  const fall = 1 - smooth(50.85, 51.05, t);
  const bounce = 0.012 * Math.max(0, Math.sin((t - 51.05) * 22)) * Math.exp(-(t - 51.05) / 0.08) * (t > 51.05 ? 1 : 0);
  const open = smoother(52.5, 53.3, t) * (1 - smoother(77.9, 78.5, t));
  return {show, p: [FILE_P[0], FILE_P[1], FILE_P[2] + 0.35 * fall * fall + bounce] as V, open};
}
export function papersAt(t: number) {
  const show = t > 70.5 && t < 81.75;
  return {show, p: PAPER_P, jpY: 0.5 * smooth(70.8, 74.7, t), enIn: smoother(74.85, 75.5, t), underline: smooth(76.7, 77.45, t)};
}
export function bankPropsAt(t: number) {
  const show = t > 54.9 && t < 65.7;
  const slide = smoother(58.7, 59.2, t);
  const cp: V = [lerp(CHECKS_HAND[0], -27.0, slide), lerp(CHECKS_HAND[1], 1.68, slide), BANK.top + 0.003];
  return {show, home: HOME_P, checks: cp, checksShow: show && t > 58.7};
}
export const calendarAt = (t: number) => 12 * smooth(68.0, 69.15, t);
export const wallCardAt = (t: number) => smooth(78.8, 81.2, t);
export const cellDoorAt = (t: number) => {
  const c = smooth(67.12, 67.52, t);
  return 1.45 * (1 - c) + (t > 67.52 ? 0.04 * Math.sin((t - 67.52) * 40) * Math.exp(-(t - 67.52) / 0.1) : 0);
};
export const roomDoorAt = (t: number) => (t < 39.85 ? 0 : 1.7 * stepResp(t - 39.85, 0.55, 0.75));
export const roomStateAt = (t: number) => ({briefcase: t < 38.4, rumpled: t < 38.4});
/** the plane: lands (9..14), parked away, then takes off (69..71). Returns x, z, pitch */
export function planeAt(t: number) {
  if (t < 15) {
    const u = inv(9.0, 11.98, t);
    if (t < 11.98) return {x: lerp(-330, 0, u), z: 30 * Math.pow(1 - u, 1.5), pitch: 0.06, vis: true};
    const r = t - 11.98; return {x: 0 + 70 * r - 10 * r * r, z: 0, pitch: 0, vis: true};
  }
  return {x: -400, z: 0, pitch: 0, vis: false};
}
/** the plane parked in front of the windows: it is the one that takes him away (rolls west, lifts off), back in place off-screen */
export function parkedAt(t: number) {
  if (t < 68.4 || t > 75) return {x: -2, z: 0, pitch: 0, roll: 0.1};
  const r = t - 68.4, x = -2 - 2.5 * r * r, lift = Math.max(0, -6 - x);
  return {x, z: 0.35 * lift + 0.05 * lift * lift, pitch: clamp(lift / 8) * 0.22, roll: 1};
}
export const T_TELLER: V = [-27.0, 2.1, 0.0];   // behind the middle window, on a stool: his face sits in the window opening
export function tellerAt(t: number): Actor {
  if (t < 55.4 || t > 65.6) return HIDE;
  return {show: true, p: T_TELLER, face: -90, zone: Z.bank,
    pose: pose({sit: 1, lean: 0.1, armL: [-0.75, 0.12, 0.9], armR: [-0.75, 0.12, 0.9], expr: t > 60 ? 'skeptical' : 'suspicious', head: [0.05 * Math.sin(t * 0.5), 0.14, 0], look: [0, -0.15]})};
}
/** titles: when each stamped card appears (overlay) */
export const CUES = {july: 5.4, ripple: [8.85, 9.75] as [number, number], born: 48.92, oct: 53.86};
void stepResp;
