// CAMERA MOVE PRESETS for the one-take camera (camera.ts Key), ported from the main kit's camera/moves.ts (its measured 3D
// reference reels: median move 1.8 s, speed peak around 50 % of a move, camera moving about half the time) to this kit's
// world-point keys. Every preset returns the Keys of one move, first key at `at`; splice them into story.ts KEYS in time
// order. Coordinates are Blender (X east, Y north, Z up, metres); `at` points are look-at targets; mm is the lens.
//
//   import {MV} from './moves';
//   export const KEYS: Key[] = [START, ...MV.craneReveal(3.75, {p: [8, -6, 1.2], at: [6.5, 0, 1.5]}, {p: [30, -27, 15], at: [4, 4, 2]}, {dur: 2}), ...];
//
// MOVE_FOR_BEAT (bottom) says which move sells which beat of a mystery short. All moves ease (PCHIP between keys, no
// overshoot); `stop: true` on the last key = the camera arrives at rest. The melt helper pairs a push through a wall with
// a story.ts Melt so the wall opens round the lens (the airplane story's fade).
import type {Key} from './camera';
import type {Melt} from './story';

type V = [number, number, number];
export type Eye = {p: V; at: V; mm?: number};
type O = {mm?: number; dur?: number; stop?: boolean};
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const lerpV = (a: V, b: V, u: number): V => add(a, mul(sub(b, a), u));
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
const deg = Math.PI / 180;
/** a point at distance d from c, at azimuth az (0 = east, 90 = north) and elevation el (degrees) */
export const around = (c: V, d: number, az: number, el: number): V => [c[0] + Math.cos(az * deg) * Math.cos(el * deg) * d, c[1] + Math.sin(az * deg) * Math.cos(el * deg) * d, c[2] + Math.sin(el * deg) * d];

export const MV = {
  /** nothing happens: a slow creep (5-10 cm/s) keeps a hold alive */
  creep(at: number, e: Eye, o: O & {by?: number} = {}): Key[] {
    const dur = o.dur ?? 2, by = o.by ?? 0.12 * dur, dir = norm(sub(e.at, e.p)), mm = e.mm ?? o.mm ?? 35;
    return [{t: at, p: e.p, at: e.at, mm}, {t: at + dur, p: add(e.p, mul(dir, by)), at: e.at, mm, stop: o.stop}];
  },
  /** a realisation: a fast push in (dolly + lens) that lands and holds */
  snapPush(at: number, e: Eye, o: O & {by?: number; mm1?: number} = {}): Key[] {
    const dur = o.dur ?? 0.3, mm = e.mm ?? 35, dir = norm(sub(e.at, e.p)), by = o.by ?? len(sub(e.at, e.p)) * 0.35;
    return [{t: at, p: e.p, at: e.at, mm}, {t: at + dur, p: add(e.p, mul(dir, by)), at: e.at, mm: o.mm1 ?? mm * 1.3, stop: true}];
  },
  /** an arc round a subject while closing in (a witness, a presentation) */
  orbitPush(at: number, c: V, o: O & {az0: number; az1: number; d0: number; d1: number; el?: number; aim?: number}): Key[] {
    const dur = o.dur ?? 2, n = 4, el = o.el ?? 8, mm = o.mm ?? 45, aim: V = [c[0], c[1], c[2] + (o.aim ?? 0)];
    return Array.from({length: n + 1}, (_, i) => { const u = i / n;
      return {t: at + dur * u, p: around(c, o.d0 + (o.d1 - o.d0) * u, o.az0 + (o.az1 - o.az0) * u, el), at: aim, mm, stop: i === n ? o.stop : undefined}; });
  },
  /** detail first, then pull back to show where it is (the object, then who owns it) */
  revealPullback(at: number, detail: Eye, wide: Eye, o: O = {}): Key[] {
    const dur = o.dur ?? 2;
    return [{t: at, p: detail.p, at: detail.at, mm: detail.mm ?? 50}, {t: at + dur, p: wide.p, at: wide.at, mm: wide.mm ?? 28, stop: o.stop}];
  },
  /** close to wide by rising: place and date */
  craneReveal(at: number, close: Eye, wide: Eye, o: O = {}): Key[] {
    const dur = o.dur ?? 2.5, mid = lerpV(close.p, wide.p, 0.5); mid[2] = Math.max(close.p[2], wide.p[2]) * 0.85;
    return [{t: at, p: close.p, at: close.at, mm: close.mm ?? 35}, {t: at + dur * 0.55, p: mid, at: lerpV(close.at, wide.at, 0.6), mm: wide.mm ?? 28},
      {t: at + dur, p: wide.p, at: wide.at, mm: wide.mm ?? 28, stop: o.stop}];
  },
  /** a whip: from wherever the camera is to a new eye in <= 16 frames (spin forces the long way round) */
  whipTo(at: number, to: Eye, o: O & {spin?: 1 | -1} = {}): Key[] {
    return [{t: at + (o.dur ?? 0.26), p: to.p, at: to.at, mm: to.mm ?? 35, stop: true, spin: o.spin}];
  },
  /** low and still, looking up: defiance, power, the house looming */
  lowAngle(at: number, c: V, o: O & {az: number; d: number; h?: number}): Key[] {
    const dur = o.dur ?? 1.8, p = around(c, o.d, o.az, 0); p[2] = o.h ?? 0.35;
    return MV.creep(at, {p, at: [c[0], c[1], c[2] + 1.1], mm: o.mm ?? 28}, {dur, by: 0.15, stop: o.stop});
  },
  /** a tilt up from the ground (prints, a door step) to the subject, with a small punch in */
  tiltPunch(at: number, e: Eye, low: V, o: O = {}): Key[] {
    const dur = o.dur ?? 0.8, mm = e.mm ?? 35;
    return [{t: at, p: e.p, at: low, mm}, {t: at + dur, p: add(e.p, mul(norm(sub(e.at, e.p)), 0.25)), at: e.at, mm: mm * 1.15, stop: true}];
  },
  /** ground level, then up into the wide (a journey's start, an arrival) */
  groundRise(at: number, low: Eye, high: Eye, o: O = {}): Key[] {
    const dur = o.dur ?? 2.4;
    return [{t: at, p: low.p, at: low.at, mm: low.mm ?? 28}, {t: at + dur * 0.4, p: lerpV(low.p, high.p, 0.25), at: lerpV(low.at, high.at, 0.5), mm: high.mm ?? 28},
      {t: at + dur, p: high.p, at: high.at, mm: high.mm ?? 28, stop: o.stop}];
  },
  /** a drone push: high and level over a place toward a landmark, optional dive at the end */
  dronePush(at: number, from: Eye, to: Eye, o: O & {dive?: Eye; diveDur?: number} = {}): Key[] {
    const dur = o.dur ?? 3, k: Key[] = [{t: at, p: from.p, at: from.at, mm: from.mm ?? 28}, {t: at + dur, p: to.p, at: to.at, mm: to.mm ?? 28}];
    if (o.dive) k.push({t: at + dur + (o.diveDur ?? 1), p: o.dive.p, at: o.dive.at, mm: o.dive.mm ?? 32, stop: o.stop});
    return k;
  },
  /** a crane that also dollies: sideways and up at once (the farm from the corner) */
  craneDolly(at: number, from: Eye, to: Eye, o: O = {}): Key[] {
    const dur = o.dur ?? 2.5, mid = lerpV(from.p, to.p, 0.5); mid[2] += 0.15 * len(sub(to.p, from.p));
    return [{t: at, p: from.p, at: from.at, mm: from.mm ?? 28}, {t: at + dur / 2, p: mid, at: lerpV(from.at, to.at, 0.5), mm: to.mm ?? 28},
      {t: at + dur, p: to.p, at: to.at, mm: to.mm ?? 28, stop: o.stop}];
  },
  /** tilt up to the sky (a time skip, dawn): eye fixed, the look rises */
  skyMatch(at: number, e: Eye, o: O & {rise?: number} = {}): Key[] {
    const dur = o.dur ?? 1.6, up: V = [e.at[0], e.at[1], e.at[2] + (o.rise ?? 12)];
    return [{t: at, p: e.p, at: e.at, mm: e.mm ?? 28}, {t: at + dur, p: e.p, at: up, mm: e.mm ?? 28, stop: o.stop}];
  },
  /** an FPV glide along a path of points at one speed (the trail, the walk): keys every `step` metres */
  fpvGlide(at: number, path: V[], o: O & {h?: number; ahead?: number; speed?: number} = {}): Key[] {
    const sp = o.speed ?? 3, h = o.h ?? 1.2, ah = o.ahead ?? 4, keys: Key[] = []; let t = at;
    for (let i = 0; i < path.length; i++) {
      if (i > 0) t += len(sub(path[i], path[i - 1])) / sp;
      const nx = path[Math.min(path.length - 1, i + 1)], dir = norm(sub(nx, path[i]));
      const p: V = [path[i][0], path[i][1], path[i][2] + h];
      keys.push({t, p, at: add(p, mul(i === path.length - 1 ? norm(sub(path[i], path[i - 1] ?? path[i])) : dir, ah)), mm: o.mm ?? 28});
    }
    if (o.stop) keys[keys.length - 1].stop = true;
    return keys;
  },
  /** push through a wall, a floor or glass at a point: keys + the Melt that opens it round the lens just in time */
  /** through a wall, glass or floor. style 'melt' (default): also returns a melt region to add to MELTS (the airplane fade);
   *  style 'phase': the lens just passes through (keep nearAt at 0.035 m while inside); the melt comes back with style 'phase', so it stays off */
  pushThrough(at: number, from: Eye, wall: V, to: Eye, o: O & {r?: number; style?: 'melt' | 'phase'} = {}): {keys: Key[]; melt: Melt} {
    const dur = o.dur ?? 1, d0 = len(sub(wall, from.p)), d1 = len(sub(to.p, wall)), tw = at + (dur * d0) / (d0 + d1);
    return {keys: [{t: at, p: from.p, at: from.at, mm: from.mm ?? 35}, {t: at + dur, p: to.p, at: to.at, mm: to.mm ?? 35, stop: o.stop}],
      melt: {c: wall, open: [tw - Math.max(0.3, dur * 0.45), tw - 0.02, o.r ?? 1.8], close: [tw + 0.25, tw + 0.55], style: o.style ?? 'melt'}};
  },
  /** the plain phase-through: the same move with no melt (the wall slices past the lens) */
  phaseThrough(at: number, from: Eye, wall: V, to: Eye, o: O = {}): Key[] { return MV.pushThrough(at, from, wall, to, {...o, style: 'phase'}).keys; },
};
export type MoveName = keyof typeof MV;

/** which move sells which beat of a mystery short (measured on the Hinterkaifeck film, references/03_CAMERA.md) */
export const MOVE_FOR_BEAT: Record<string, {moves: MoveName[]; note: string}> = {
  hook: {moves: ['tiltPunch', 'fpvGlide'], note: 'frame 0 = the named thing close (a print top-down); follow it to where it leads'},
  otherSide: {moves: ['whipTo', 'creep'], note: 'whip round, land on the mirror framing, creep while the payoff title holds'},
  placeAndDate: {moves: ['craneReveal', 'craneDolly', 'dronePush'], note: 'one big rising move over the whole place'},
  clue: {moves: ['creep', 'lowAngle'], note: 'knee height on a long lens (100 mm), a slow creep toward the clue'},
  whoFoundIt: {moves: ['whipTo', 'orbitPush'], note: 'whip back to the person, push in as the line names them'},
  journey: {moves: ['fpvGlide', 'groundRise'], note: 'ride beside them; time-compress the middle'},
  witnesses: {moves: ['orbitPush', 'creep'], note: 'arc in behind the visitor to the people in the doorway'},
  escalation: {moves: ['pushThrough', 'phaseThrough', 'whipTo'], note: 'through walls toward the sound (melt them open, or phase straight through); shake on each step'},
  silence: {moves: ['creep', 'skyMatch'], note: 'a held look up while the ceiling melts open on the dark above'},
  smallObject: {moves: ['snapPush', 'revealPullback'], note: 'top-down on the object, then tilt to where it belongs'},
  watcher: {moves: ['pushThrough', 'phaseThrough', 'orbitPush'], note: 'dolly through the glass, pass the figure on its near side'},
  outcome: {moves: ['craneReveal', 'dronePush'], note: 'rise and pull away while the lights go out (implied, never shown)'},
  loop: {moves: ['dronePush'], note: 'end card high over the place, then dive back onto frame 0'},
};
