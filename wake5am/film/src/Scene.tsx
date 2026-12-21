import React from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {P, V3, G, kf, kl, ramp, lin, lerp, lerpV, pulse, sstep, hash, D2R, xf, Bone, Part, Arcs, add, sub, mul, T, Blob, clamp} from './lib';
import {Figure, Rooster, Clock, OUT_SLEEPER, OUT_BAND} from './figures';
import {Room, Laundry, Bed, Blanket, Phone, Earmuffs, Tuba, BassDrum, Cymbal, Winch, HingeBlock, SunMachine, Conveyor, ShowerNozzle, RaiseSign, ZBubble, BED_PIVOT} from './room';

export const DUR = 55.0;
const TAU = Math.PI * 2;

// ---------------- layout ----------------
const C0: V3 = [-1.3, 0.82, -2.6];           // hero clock on the nightstand
const LY: V3 = [-0.25, 0.82, -0.93];         // sleeper (feet origin) lying in bed
const SIDE: V3 = [1.05, 0, -0.05];
const DST: V3 = [1.75, 0, -2.0];
const S0: V3 = [-1.2, 0, 0.65];              // upright spot on the rug
const PILE: V3 = [-1.7, 0, -0.1];
const PHONE_REST: V3 = [1.62, 1.02, -2.5];
const HEADW: V3 = [-0.25, 0.84, -2.55];

// the 20 clocks (x, y, z); y is the centre height
const CLK: V3[] = [
  [-2.5, 1.3, -2.85], [-1.9, 1.3, -2.85], [-1.3, 1.3, -2.85],
  [-2.1, 0.27, -2.2], [-2.65, 0.27, -1.6], [-1.9, 0.27, -1.5], [-2.6, 0.27, -0.7],
  [-0.6, 0.27, -0.55], [0.0, 0.27, -0.5], [0.6, 0.27, -0.55], [1.2, 0.27, -2.4],
  [1.95, 1.17, -2.7], [2.25, 1.17, -2.7], [2.55, 1.17, -2.7],
  [2.55, 0.27, -1.0], [2.6, 0.27, -1.6],
  [2.8, 1.795, -0.9], [2.8, 1.795, -1.3], [2.8, 1.795, -1.7], [2.8, 1.795, -2.1],
];
const CLK_ORDER = CLK.map((c, i) => i).sort((a, b) => CLK[a][0] - CLK[b][0]);
const CLK_POP0 = 7.68, CLK_POPDT = 0.065;   // L4 pops
const SLAP0 = 10.15, SLAPDT = 0.125;        // L5 slaps (sorted left -> right)
const slapT = (i: number) => SLAP0 + CLK_ORDER.indexOf(i) * SLAPDT;
const popT = (i: number) => CLK_POP0 + i * CLK_POPDT;

// ---------------- global timelines ----------------
export const dawnAt = (t: number) => ramp(t, 41.5, 43.0) * (1 - ramp(t, 54.0, 54.85));
export const tiltAt = (t: number) => 0.78 * ramp(t, 34.7, 36.4) * (1 - ramp(t, 38.0, 39.4));
const doorAt = (t: number) => ramp(t, 29.0, 29.35) * (1 - ramp(t, 34.6, 35.2));
const bandHits = [30.35, 30.62, 31.3, 32.1, 32.8, 33.5];

// clock reading at the nightstand (hero clock)
function heroTime(t: number) {
  let m = 0; // minutes past 5:00
  if (t > 52) return {min: 0, hr: 150};
  if (t > 4.32) m = 9; if (t > 5.58) m = 18; if (t > 6.74) m = 27;
  return {min: (m * 6) % 360, hr: 150 + m * 0.5};
}
const heroRingOn = (t: number) => (t < 4.32 && t > 3.45) || (t > 4.85 && t < 5.58) || (t > 6.1 && t < 6.74) || (t >= 20.1 && t < 23.7) || t < 1.7 || t > 53.5;
const slapAt = (t: number, i: number) => t >= slapT(i);

// ---------------- camera ----------------
type CK = [number, V3, V3, number];
const H_P: V3 = [1.35, 2.4, 3.5], H_L: V3 = [0.5, 0.62, -1.8];
const K0_P: V3 = [C0[0] + 0.05, C0[1] + 0.42, C0[2] + 1.25], K0_L: V3 = [C0[0], C0[1] + 0.02, C0[2]];
const KEYS: CK[] = [
  [0.0, K0_P, K0_L, 40],
  [1.45, [C0[0] + 0.16, C0[1] + 0.46, C0[2] + 1.3], [C0[0] + 0.02, C0[1] + 0.03, C0[2]], 40],
  [1.8, [-0.7, 1.7, -0.9], [-1.8, 1.8, -3.0], 54],
  [2.15, [0.6, 2.2, 1.4], [0.2, 1.5, -2.5], 60],
  [2.5, H_P, H_L, 62],
  [3.2, add(H_P, [-0.1, 0.05, -0.12]), H_L, 62],
  [3.5, [C0[0] + 0.6, C0[1] + 0.6, C0[2] + 1.25], [C0[0], C0[1] + 0.12, C0[2]], 46],
  [7.35, [C0[0] + 0.45, C0[1] + 0.5, C0[2] + 1.0], [C0[0], C0[1] + 0.1, C0[2]], 46],
  [7.65, H_P, H_L, 62],
  [9.25, [1.0, 2.25, 3.0], H_L, 62],
  [10.1, [-0.1, 1.9, 1.9], [-1.3, 0.9, -1.8], 56],
  [12.7, [-0.5, 1.5, 0.9], [-1.5, 0.85, -2.2], 54],
  [13.0, [0.2, 1.9, -1.3], [-0.25, 0.9, -2.55], 44],
  [13.3, H_P, H_L, 62],
  [15.9, add(H_P, [0.2, -0.1, -0.25]), [0.4, 0.6, -1.9], 62],
  [16.4, [1.2, 1.1, 3.0], [0.9, 0.9, -1.0], 58],
  [17.2, [2.0, 1.1, 2.5], [1.5, 0.9, -1.8], 58],
  [18.1, [0.6, 1.2, 1.5], [1.8, 1.0, -2.3], 56],
  [19.0, [1.4, 1.1, 2.4], [0.3, 0.8, -1.3], 58],
  [19.9, H_P, H_L, 62],
  [20.05, H_P, H_L, 62],
  [22.0, [1.5, 2.2, 3.0], [-0.3, 0.7, -1.4], 62],
  [23.2, [0.9, 2.1, 2.8], [-0.5, 0.7, -1.9], 62],
  [23.55, [0.3, 1.95, -1.3], [-0.4, 0.8, -2.5], 46],
  [25.7, [0.2, 1.85, -1.45], [-0.4, 0.82, -2.5], 44],
  [25.95, H_P, H_L, 62],
  [27.3, [1.0, 2.25, 3.0], H_L, 62],
  [27.42, [0.35, 2.3, -0.95], [-0.25, 0.9, -2.55], 44],
  [29.0, [0.3, 2.25, -1.0], [-0.25, 0.9, -2.55], 44],
  [29.2, H_P, H_L, 62],
  [30.9, add(H_P, [0.1, 0.0, -0.3]), H_L, 62],
  [31.2, [2.6, 3.0, 0.3], [-0.25, 0.9, -2.5], 54],
  [33.9, [2.65, 2.9, 0.2], [-0.25, 0.9, -2.5], 52],
  [34.15, H_P, H_L, 62],
  [36.8, [1.5, 3.1, 3.7], [-0.1, 0.9, -1.3], 58],
  [37.4, [0.9, 2.4, 2.6], [-1.2, 0.5, -0.2], 54],
  [38.4, [0.1, 2.0, 2.4], [-1.6, 0.5, 0.0], 50],
  [40.4, [-0.4, 1.9, 2.3], [-1.7, 0.6, 0.1], 46],
  [40.65, H_P, H_L, 62],
  [41.3, [-0.4, 1.9, 2.6], [-2.2, 1.2, -1.0], 56],
  [42.8, [0.6, 1.6, 2.8], [-0.2, 0.7, 0.65], 56],
  [44.4, [0.0, 2.0, 2.9], [-1.2, 1.4, 0.65], 56],
  [44.95, [0.2, 1.5, 3.3], [-1.2, 1.0, 0.65], 54],
  [47.9, [-0.3, 1.5, 3.0], [-1.2, 1.1, 0.65], 50],
  [48.35, [-0.7, 1.8, 2.6], [-1.2, 1.65, 0.65], 40],
  [48.9, [-1.0, 1.75, 2.35], [-1.2, 1.62, 0.65], 36],
  [54.2, [-1.1, 1.74, 2.3], [-1.2, 1.62, 0.65], 36],
  [54.65, [-0.3, 2.8, 2.0], [-1.4, 0.9, -1.2], 50],
  [55.0, K0_P, K0_L, 40],
];
// whip cuts: a camera segment shorter than 0.4 s is eased harder
export function camAt(t: number): {pos: V3; look: V3; fov: number} {
  let i = 1; while (i < KEYS.length - 1 && t > KEYS[i][0]) i++;
  const a = KEYS[i - 1], b = KEYS[i];
  const dt = b[0] - a[0];
  let k = clamp((t - a[0]) / dt); k = dt < 0.5 ? k * k * k * (k * (6 * k - 15) + 10) : sstep(k);
  // drift: periodic over the whole film so the loop is clean
  const ph = TAU * t / DUR;
  const dr: V3 = [Math.sin(ph * 13) * 0.018, Math.cos(ph * 11) * 0.014, Math.sin(ph * 9) * 0.014];
  let pos = add(lerpV(a[1], b[1], k), dr), look = lerpV(a[2], b[2], k);
  // jolts
  let j = 0;
  for (const [t0, amp] of JOLTS) j += amp * pulse(t, t0, 0.28) * Math.sin((t - t0) * 80);
  pos = add(pos, [j * 0.03, j * 0.03, 0]);
  return {pos, look, fov: lerp(a[3], b[3], k)};
}
const JOLTS: [number, number][] = [[4.32, 1], [5.58, 1], [6.74, 1], [9.3, 0.6], [28.5, 0.8], [30.35, 1.4], [30.62, 1.4], [31.3, 0.9], [32.1, 0.9], [32.8, 0.9], [33.5, 1.2], [38.1, 1.1], [34.62, 0.6], [4.4, 0], [46.36, 0.5], [47.5, 0.4]];

export const THUMB: {cam: null | {pos: V3; look: V3; fov: number}} = {cam: null};
export const CamRig = ({t}: {t: number}) => {
  const {camera} = useThree();
  const c = THUMB.cam || camAt(t);
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...c.pos); cam.fov = c.fov; cam.near = 0.05; cam.far = 60;
  cam.up.set(0, 1, 0); cam.lookAt(c.look[0], c.look[1], c.look[2]); cam.updateProjectionMatrix();
  return null;
};

// ---------------- sleeper ----------------
type SState = {pos: V3; rotY: number; rotX: number; hands: [V3 | null, V3 | null]; feet: [V3 | null, V3 | null]; head: V3; eyes: number; mouth: number; open: number; brow: number; red: boolean; hairFlat: number; jacket: number; inBed: boolean; look: [number, number]; stretch: number; handsLocal?: boolean};
const LYX = xf(LY, 0, -Math.PI / 2);
const walkFeet = (phi: number): [V3, V3] => {
  const f = (o: number): V3 => { const s = Math.sin(phi + o), c = Math.cos(phi + o); return [o ? 0.14 : -0.14, 0.08 + Math.max(0, c) * 0.16, s * 0.3]; };
  return [f(0), f(Math.PI)];
};
const REST_L: V3 = [-0.5, 0.9, -1.75];   // left hand inside the blanket (world)

function sleeper(t: number, tilt: number): SState {
  const S: SState = {pos: LY, rotY: 0, rotX: -Math.PI / 2, hands: [null, null], feet: [null, null], head: [0, 0, 0], eyes: 0, mouth: 0.2, open: 0, brow: 0, red: false, hairFlat: 0, jacket: 0, inBed: true, look: [0, 0], stretch: 3};
  const L = (p: V3) => LYX.toLocal(p);
  S.pos = [LY[0], LY[1] + Math.sin(t * 2.0) * 0.01, LY[2]];
  // --- L2: set the alarm
  if (t > 2.4 && t < 3.45) {
    const tgt: V3 = [C0[0] + 0.24, C0[1] - 0.02, C0[2] + 0.02];
    const tick = Math.max(0, Math.sin((t - 2.8) * 22)) * 0.035 * lin(t, 2.75, 2.8) * (1 - lin(t, 3.15, 3.2));
    const p = kf(t, [[2.4, REST_L], [2.8, tgt], [3.15, tgt], [3.45, REST_L]]);
    S.hands[0] = L(add(p, [0, tick, 0]));
  }
  // --- L3: snooze slams
  if (t >= 3.45 && t < 7.4) {
    const B: V3 = [C0[0] + 0.02, C0[1] + 0.3, C0[2] + 0.03], R: V3 = [C0[0] - 0.12, C0[1] + 0.78, C0[2] + 0.12];
    const keys: [number, V3][] = [[3.45, REST_L], [3.85, R], [4.15, R], [4.32, B], [4.62, B], [4.88, R], [5.2, R], [5.58, B], [5.86, B], [6.12, R], [6.42, R], [6.74, B], [7.05, B], [7.4, REST_L]];
    S.hands[0] = L(kf(t, keys));
  }
  // --- L5: slaps the 20 clocks without waking
  if (t >= 9.9 && t < 13.2) {
    const keys: [number, V3][] = [[9.9, REST_L]];
    CLK_ORDER.forEach((ci) => {
      const c = CLK[ci], ts = slapT(ci);
      keys.push([ts - 0.07, add(c, [0, 0.55, 0])], [ts, add(c, [0, 0.24, 0])]);
    });
    const last = CLK[CLK_ORDER[19]];
    keys.push([slapT(CLK_ORDER[19]) + 0.15, add(last, [0, 0.5, 0])], [13.1, REST_L]);
    S.hands[0] = L(kf(t, keys));
    S.mouth = -0.4;
  }
  // --- L7: gets up, switches the phone off, walks back
  if (t >= 16.3 && t < 19.8) {
    const up = kf(t, [[16.3, 1], [17.0, 0], [19.2, 0], [19.78, 1]]);
    const along = kf(t, [[16.3, 0], [16.95, 0], [17.95, 1], [18.2, 1]]);
    const back = kf(t, [[18.55, 0], [19.3, 1]]);
    let base: V3 = lerpV(LY, SIDE, sstep(lin(t, 16.3, 17.0)));
    base = t < 18.5 ? lerpV(base, DST, along) : lerpV(DST, SIDE, back);
    if (t >= 19.2) base = lerpV(SIDE, LY, sstep(lin(t, 19.2, 19.78)));
    const lay = up;
    base[1] = lerp(0, LY[1], lay) + (lay < 0.99 ? 0 : 0);
    let yaw = kf(t, [[16.3, 0], [17.0, 2.75], [18.2, 2.75], [18.55, 5.9], [19.2, 5.9], [19.78, TAU]]);
    S.pos = base; S.rotY = yaw; S.rotX = -Math.PI / 2 * lay; S.inBed = lay > 0.99;
    const walking = (t > 16.95 && t < 18.2) || (t > 18.55 && t < 19.3);
    const phi = t * TAU * 1.35;
    if (lay < 0.5) {
      const wf = walking ? walkFeet(phi) : [null, null];
      S.feet = wf as any;
      if (walking) S.pos = [base[0], base[1] + Math.abs(Math.sin(phi)) * 0.03, base[2]];
      // sleepwalker: arms out, one hand swipes the phone
      const out: V3 = [0.32, 1.2, 0.55];
      S.hands[1] = out;
      if (t > 17.6 && t < 18.4) {
        const sw = ramp(t, 17.6, 17.98) * (1 - ramp(t, 18.15, 18.4));
        const ph = xf(base, yaw, 0);
        const target = ph.toLocal([PHONE_REST[0] + Math.sin((t - 17.98) * 30) * 0.05 * (t > 17.98 && t < 18.15 ? 1 : 0), PHONE_REST[1] - 0.02, PHONE_REST[2] + 0.1]);
        S.hands[0] = lerpV([-0.32, 1.2, 0.5], target, sw);
      } else S.hands[0] = [-0.32, 1.2, 0.5];
    } else S.hands = [null, null];
    S.eyes = 0.0; S.mouth = 0;
    if (t > 19.3) S.mouth = 0.5;
  }
  // --- L8-L9 lying; the catch
  if (t >= 23.2 && t < 26.0) {
    const clk = clockRun(t);
    const target = add(clk.pos, [0.0, 0.02, 0.0]);
    const keys: [number, V3][] = [[23.2, REST_L], [23.75, add(clockRun(23.75).pos, [0, 0.12, 0.1])], [24.0, add(clockRun(24.0).pos, [0.12, 0.05, 0.05])], [24.9, add(clockRun(24.9).pos, [-0.12, 0.03, 0.12])], [25.9, add(clockRun(25.9).pos, [-0.05, 0.04, 0.2])]];
    S.hands[0] = L(kf(t, keys)); S.stretch = 3.5;
    S.mouth = t > 24.9 ? 0.8 : 0.1;
  }
  if (t >= 26.0 && t < 34.7) { S.hands[0] = L(add(clockRun(26).pos, [-0.05, 0.04, 0.2])); S.mouth = 0.3; }
  // hair blown flat by the tuba
  for (const h of bandHits.slice(2)) S.hairFlat = Math.max(S.hairFlat, pulse(t, h, 0.5));
  // --- L14: slides off the tilting bed, L15 lands in the laundry
  if (t >= 34.7 && t < 36.7) {
    const slide = ramp(t, 35.5, 36.7);
    S.hands[0] = null;
  }
  if (t >= 34.7 && t < 36.8) {
    const slide = ramp(t, 35.4, 36.75);
    const loc: V3 = [LY[0] - BED_PIVOT[0], LY[1], LY[2] - BED_PIVOT[2] + slide * 1.35];
    const c = Math.cos(tilt), s = Math.sin(tilt);
    S.pos = [loc[0] + BED_PIVOT[0], loc[1] * c - loc[2] * s, loc[1] * s + loc[2] * c + BED_PIVOT[2]];
    S.rotX = -Math.PI / 2 + tilt; S.inBed = false;
    S.mouth = 0.2;
  }
  if (t >= 36.8 && t < 38.12) {
    const k = lin(t, 36.8, 38.1);
    const start: V3 = [LY[0], 0.5, LY[2] + 1.35 + 0.25], end: V3 = [PILE[0] + 0.1, 0.8, PILE[2] + 0.85];
    const p = lerpV(start, end, sstep(k));
    p[1] += Math.sin(k * Math.PI) * 0.75 + (1 - sstep(k)) * 0.2;
    S.pos = p; S.rotX = lerp(-Math.PI / 2 + 0.78, -Math.PI / 2 - TAU, sstep(k)); S.rotY = 0.35 * sstep(k); S.inBed = false;
    S.mouth = -0.5; S.eyes = 0;
  }
  if (t >= 38.1 && t < 45.8) {
    S.pos = [PILE[0] + 0.1, 0.8 + Math.sin(t * 2.2) * 0.012, PILE[2] + 0.85]; S.rotX = -Math.PI / 2; S.rotY = 0.35; S.inBed = false;
    S.head = [0, 0, 0.1]; S.mouth = ramp(t, 38.3, 38.8) * 1.0; S.eyes = 0;
    const sock: V3 = add(S.pos, [0.0, 0.3, 0.9]);
    S.hands[1] = null;
  }
  // --- L17: upright, dressed, fed, soaked, awake
  if (t >= 45.8) {
    const up = ramp(t, 45.55, 46.0);
    const from: V3 = [PILE[0] + 0.1, 0.8, PILE[2] + 0.85];
    S.pos = lerpV(from, S0, up); S.pos[1] = lerp(0.8, 0, up);
    S.rotX = -Math.PI / 2 * (1 - up); S.rotY = lerp(0.35, 0, up); S.inBed = false;
    S.head = [0, 0, 0.1 * (1 - up)];
    const sway = Math.sin(t * 5) * 0.06 * (1 - ramp(t, 48.4, 48.6));
    S.rotY += sway * 0.3; S.head = add(S.head, [0, 0, sway * 0.5]) as V3;
    S.jacket = 1.15 * (1 - ramp(t, 46.7, 46.9)) * pulse(t, 46.36, 1) * 0 + (t >= 46.36 ? lerp(0, 1, ramp(t, 46.36, 46.5)) + 0.18 * pulse(t, 46.36, 0.25) : 0);
    S.eyes = t < 48.5 ? 0 : kf(t, [[48.5, 0], [48.58, 1.45], [48.9, 1.15]]);
    S.red = t > 48.5;
    S.mouth = 0;
    S.open = t > 46.7 && t < 47.35 ? 0.8 : (t > 48.55 && t < 49.3 ? 0.35 : 0);
    S.brow = t > 48.5 ? 0.6 : 0;
    if (t > 53.7) { S.eyes = 1.15 + Math.sin((t - 53.7) * 60) * 0.18 * (1 - ramp(t, 53.7, 54.1)); S.brow = -0.5; S.mouth = 0; S.open = 0; }
    S.hands = [[-0.4, 0.82, 0.1], [0.4, 0.82, 0.1]];
    if (t > 46.7 && t < 47.3) S.hands[1] = [0.12, 1.4, 0.3];
  }
  // snore breathing already; eyes closed by default
  return S;
}

// ---------------- runaway clock ----------------
function clockRun(t: number): {pos: V3; rotY: number; run: boolean; hop: number} {
  const rest: V3 = C0;
  if (t < 20.15) return {pos: rest, rotY: 0, run: false, hop: 0};
  const end: V3 = [-1.15, 0.27, -1.35];
  if (t >= 20.15 && t < 20.55) {   // hop to the floor
    const k = lin(t, 20.15, 20.55);
    const p = lerpV(rest, [-1.2, 0.27, -1.8], sstep(k)); p[1] += Math.sin(k * Math.PI) * 0.3;
    return {pos: p, rotY: 0.6, run: true, hop: 0};
  }
  if (t < 22.25) {   // circuit
    const a = lerp(Math.PI * 0.9, Math.PI * 0.9 + TAU * 0.95, lin(t, 20.55, 22.25));
    const p: V3 = [0.0 + Math.cos(a) * 1.7, 0.27 + Math.abs(Math.sin(t * 16)) * 0.04, 0.9 + Math.sin(a) * 0.7];
    return {pos: p, rotY: Math.atan2(-Math.sin(a) * 1.7, Math.cos(a) * 0.7) + 0.0, run: true, hop: 0};
  }
  if (t < 22.75) {
    const a = Math.PI * 0.9 + TAU * 0.95;
    const s: V3 = [Math.cos(a) * 1.7, 0.27, 0.9 + Math.sin(a) * 0.7];
    const k = lin(t, 22.25, 22.75), p = lerpV(s, [-1.15, 0.27, -0.2], sstep(k));
    return {pos: [p[0], 0.27 + Math.abs(Math.sin(t * 16)) * 0.03, p[2]], rotY: Math.atan2(-1.15 - s[0], -0.2 - s[2]), run: true, hop: 0};
  }
  if (t < 23.3) { const k = lin(t, 22.75, 23.15); return {pos: lerpV([-1.15, 0.27, -0.2], end, sstep(k)), rotY: Math.PI, run: k < 1, hop: 0}; }
  if (t < 24.0) return {pos: end, rotY: Math.PI * 0.2, run: false, hop: 0};
  // dragged to the pillow
  const k = ramp(t, 24.0, 24.9);
  const to: V3 = [-0.62, 0.8, -2.5];
  const p = lerpV(end, to, k); p[1] += Math.sin(k * Math.PI) * 0.18;
  return {pos: p, rotY: lerp(0.6, 1.3, k), run: t < 25.3, hop: 0};
}

// ---------------- scene ----------------
const Lights = ({t}: {t: number}) => {
  const d = G.dawn;
  const key = new THREE.Color('#DDE5FF').lerp(new THREE.Color('#FFD9A0'), d);
  const amb = new THREE.Color('#7E86D6').lerp(new THREE.Color('#F2CDB4'), d * 0.6);
  return (
    <>
      <ambientLight color={amb} intensity={1.55} />
      <directionalLight color={key} intensity={2.7} position={[-4, 6, 4]} />
    </>
  );
};

const yellowFlash = (t: number) => {
  let f = 0;
  for (const h of bandHits) f = Math.max(f, pulse(t, h, 0.3));
  return f;
};

export const Scene = ({t}: {t: number}) => {
  G.dawn = dawnAt(t);
  const tilt = tiltAt(t);
  const S = sleeper(t, tilt);
  const clk = clockRun(t);
  const ringPh = t * 6;
  const heroT = heroTime(t);

  // hero clock state
  const heroPressed = [4.32, 5.58, 6.74].some((h) => t >= h && t < h + 0.22);
  const heroSquash = Math.max(...[4.32, 5.58, 6.74].map((h) => pulse(t, h, 0.3)), 0);
  const heroRing = heroRingOn(t) && !(t > 22.75 && t < 24.0 && false);
  let heroPos: V3 = clk.pos;
  if (t > 3.3 && t < 7.4) heroPos = [C0[0], C0[1] - heroSquash * 0.04 + (heroRingOn(t) ? Math.sin(t * 90) * 0.004 : 0), C0[2]];
  const hopY = t > 3.3 && t < 7.4 ? 0 : 0;
  const heroRun = clk.run && t > 20.1;
  const heroMuffled = t > 24.9;
  const heroRingNow = t >= 53.5 ? true : t > 25.4 ? false : (t > 24.9 ? Math.sin(t * 50) > 0 : heroRing);
  const late = t >= 53.0;
  const hero = (
    <Clock pos={t >= 25 ? [0, 0, 0] : heroPos} rotY={t > 20.1 && !late ? clk.rotY : 0} min={heroT.min} hr={heroT.hr} ring={heroRingNow ? (heroMuffled ? 0.4 : 1) : 0} ringPh={ringPh} squash={heroSquash} shake={heroRingNow ? 1 : 0} legs={heroRun || (t > 24 && t < 25.4) ? t : -1} eyes={t > 20.0 && !late}
      rotX={t >= 25 ? -1.3 : 0} />
  );

  // blanket slide
  const blanketOff = (ramp(t, 16.3, 16.9) * (1 - ramp(t, 19.3, 19.8)));
  const slideZ = ramp(t, 35.4, 36.75) * 0.7;

  // rooster
  const perched = t >= 26.75;
  const flyK = lin(t, 25.8, 26.75);
  const roosterWorld: V3 = lerpV([-3.0, 3.0, -0.6], [-0.25, 1.375 + 0.05, -2.9], sstep(flyK));
  const roosterWorldY = roosterWorld[1] + Math.sin(flyK * Math.PI) * 0.7;
  const crowOn = (t > 26.85 && t < 27.35) || (t > 27.5 && t < 28.55);
  const flap = !perched || t < 27 ? Math.sin(t * 30) : 0;

  // band
  const bandActive = t > 29.0 && t < 34.9;
  const marchK = (i: number) => lin(t, 29.05 + i * 0.12, 30.0 + i * 0.12);
  const exitK = (i: number) => lin(t, 33.95 + i * 0.1, 34.7 + i * 0.1);
  const door: V3 = [2.75, 0, 0.35];
  const stations: V3[] = [[1.5, 0, -1.5], [0.7, 0, 0.1], [2.1, 0, -0.55]];
  const yaws = [-2.11, -2.79, -2.27];
  const bandFig = (i: number) => {
    const k = marchK(i), ek = exitK(i);
    const st = stations[i];
    let pos = lerpV(door, st, sstep(k)); if (ek > 0) pos = lerpV(st, [3.5, 0, 0.35], sstep(ek));
    const marching = (k > 0 && k < 1) || (ek > 0 && ek < 1);
    const dirYaw = marching ? (ek > 0 ? Math.atan2(3.5 - st[0], 0.35 - st[2]) : Math.atan2(st[0] - door[0], st[2] - door[2])) : yaws[i];
    const hit = Math.max(...bandHits.map((h) => pulse(t, h, 0.3)), 0);
    const phi = t * TAU * 2.2;
    const feet = marching ? walkFeet(phi) : [null, null];
    const bob = marching ? Math.abs(Math.sin(phi)) * 0.04 : hit * 0.03;
    let hands: [V3 | null, V3 | null] = [null, null]; let rootKids: React.ReactNode = null; let handKids: [React.ReactNode, React.ReactNode] | undefined;
    const blast = i === 0 && !marching ? Math.max(0, ...[31.3, 32.1, 32.8, 33.5].map((h) => pulse(t, h, 0.45)), pulse(t, 30.35, 0.4), pulse(t, 30.62, 0.4)) : 0;
    if (i === 0) { hands = [[-0.28, 1.18, 0.4], [0.24, 0.95, 0.34]]; rootKids = <Tuba pos={[0, 0.82, 0.18]} blast={blast} ph={t * 3} />; }
    if (i === 1) { const hh = hit * 0.12; hands = [[-0.22, 1.2 + hh, 0.62], [0.22, 1.2 - hh, 0.62]]; rootKids = <BassDrum pos={[0, 1.0, 0.45]} hit={hit} />; }
    if (i === 2) { const o = hit > 0.01 ? 0 : 0.28; hands = [[-0.12 - o, 1.25, 0.45], [0.12 + o, 1.25, 0.45]]; handKids = [<Cymbal rotZ={1.4} rotX={0} />, <Cymbal rotZ={-1.4} rotX={0} />]; }
    return <Figure key={i} pos={[pos[0], bob, pos[2]]} rotY={dirYaw} outfit={OUT_BAND} eyes={1} mouth={0} bags={false} feet={feet as any} hands={hands} rootKids={rootKids} handKids={handKids} />;
  };

  // sunrise / conveyor / shower
  const sunRise = ramp(t, 41.2, 42.2);
  const conv = ramp(t, 42.5, 43.2);
  const showerDrop = ramp(t, 44.0, 44.6);
  const showerOn = showerDrop > 0.9 && t < 49.4 ? 1 : 0;

  // earmuffs
  const emK = ramp(t, 28.2, 28.5);
  const earmuffs = t >= 28.2 && t < 37.1;
  const emFall = t >= 37.0 && t < 38.2 ? lin(t, 37.0, 38.2) : 0;

  // alarm clocks (20)
  const clocks = CLK.map((c, i) => {
    const tp = popT(i);
    if (t < tp) return null;
    const pop = Math.min(1.2, lin(t, tp, tp + 0.12) * 1.2) - 0.2 * ramp(t, tp + 0.12, tp + 0.22);
    const ts = slapT(i);
    const ringing = t >= 9.3 && t < ts;
    const squash = pulse(t, ts, 0.3);
    const rj = (hash(i) - 0.5) * 0.9;
    const tm = (5 * 60 + 0) * 0; const min = hash(i + 3) * 0; // all read 5:00
    const bounce = t > 30.3 && t < 34.0 ? Math.max(...bandHits.map((h) => pulse(t, h, 0.25)), 0) * 0.04 : 0;
    return <Clock key={i} pos={[c[0], c[1] + bounce - squash * 0.03, c[2]]} rotY={rj * (c[1] > 1.1 && c[0] > 2.7 ? 0 : 1) + (c[0] > 2.7 ? -Math.PI / 2 : 0)} scale={0.9 * Math.max(pop, 0.001) * (1 - 0.999 * ramp(t, 54.2, 54.55))} ring={ringing ? 1 : 0} ringPh={ringPh + i * 0.13} shake={ringing ? 1 : 0} squash={squash} min={0} hr={150} />;
  });

  // phone
  const ghostK = lin(t, 13.05, 14.55);
  const phonePos: V3 = t < 14.55 ? lerpV([3.3, 1.5, -0.3], [PHONE_REST[0], PHONE_REST[1], PHONE_REST[2]], sstep(ghostK)) : PHONE_REST;
  const phoneRing = t > 14.7 && t < 18.0 ? 1 : 0;
  const phoneOn = t > 13.0 && t < 18.12;
  const ghostRetract = ramp(t, 14.6, 15.1);

  // rooster as a child of the bed after landing
  const roosterOnBed = perched && t < 52.2;
  const roosterSigh = ramp(t, 38.8, 39.3);

  // L18 rooster on the shoulder
  const rsK = lin(t, 52.45, 52.95);
  const shoulder: V3 = [S0[0] + 0.27, 1.5, S0[2] + 0.05];
  const rPos = lerpV([S0[0] + 2.4, 2.8, S0[2] + 0.2], shoulder, sstep(rsK));
  rPos[1] += Math.sin(rsK * Math.PI) * 0.5;
  const signUp = ramp(t, 53.75, 54.0) * (1 - ramp(t, 54.25, 54.45));

  // sun disc behind the face (L18)
  const sunK = ramp(t, 51.55, 52.2);

  // z bubbles
  const zK = (t * 0.6) % 1;
  const sleeping = t > 2.4 && t < 16.3 || (t > 19.8 && t < 34.7);

  const lyHead = xf(S.pos, S.rotY, S.rotX).toWorld([0, 1.62, 0.02]);

  const showFlash = yellowFlash(t);

  return (
    <>
      <color attach="background" args={[T('#2A2E5E')]} />
      <Lights t={t} />
      <CamRig t={t} />
      <Room doorOpen={doorAt(t)} />

      {/* bed + everything on it */}
      <HingeBlock pos={[BED_PIVOT[0], 0, BED_PIVOT[2]]} />
      <Bed tilt={tilt}>
        <group position={[-0.15, 0, slideZ * 0]}>
          <Part c={T(P.sheetL)} ink={false} p={[0, 0.0, 0]} s={0.001} />
        </group>
        <group position={[-0.15 - blanketOff * 0.55, -blanketOff * 0.28, slideZ]} scale={[1, 1 - blanketOff * 0.55, 1]}><Blanket /></group>
        {t >= 25 && t < 52.5 && <group position={[-0.62 + 0.1, 0.8 - 0.05, -2.5 + 0.88]} rotation={[0, 0, 0]}><Clock pos={[0, 0, 0]} rotY={1.3} rotX={-1.3} min={heroT.min} hr={heroT.hr} legs={t < 25.4 ? t : -1} ring={t < 25.3 ? 0.35 : 0} ringPh={ringPh} eyes /></group>}
        {roosterOnBed && <group position={[-0.15, 1.38, -2.05]}><Rooster pos={[0, 0, 0]} rotY={0} scale={0.8} flap={t < 27.0 ? Math.sin(t * 30) : 0} beak={crowOn ? 0.5 + 0.5 * Math.sin(t * 25) : 0} crow={crowOn ? 1 : 0} sad={roosterSigh} rotX={0} /></group>}
      </Bed>
      {/* sleeper */}
      {t < 25 && <group />}
      <Figure pos={S.pos} rotY={S.rotY} rotX={S.rotX} hands={S.hands} feet={S.feet} head={S.head} eyes={S.eyes} mouth={S.mouth} open={S.open} brow={S.brow} red={S.red} hairFlat={S.hairFlat} jacket={S.jacket} stretch={S.stretch}
        headKids={<>
          {earmuffs && <group position={[0, 0, 0.6 * (1 - emK) + emFall * 0.0]} rotation={[0, 0, 0]}><Earmuffs /></group>}
          {t > 46.7 && t < 47.5 && <Part g="cyl" c="#D99A4E" p={[0, -0.12, 0.3]} s={[0.22 * (1 - ramp(t, 47.2, 47.5)), 0.05, 0.22 * (1 - ramp(t, 47.2, 47.5))]} r={[Math.PI / 2, 0, 0]} />}
        </>} />
      {t >= 37.1 && t < 45.8 && <group position={[PILE[0] - 0.5, 0.6 - emFall * 0.0, PILE[2] + 0.25]}><Earmuffs /></group>}

      {/* L1-L9 hero clock on the nightstand / floor */}
      {t < 25 && hero}
      {late && <Clock pos={C0} min={0} hr={150} ring={t >= 53.5 ? 1 : 0} ringPh={ringPh} shake={t >= 53.5 ? 1 : 0} />}
      {/* 20 clocks */}
      {clocks}

      {/* phone + the unseen hand */}
      {phoneOn && <Phone pos={phonePos} rotX={-0.25} rotY={-0.5} ring={phoneRing} ph={t * 4} glow={t > 18.05 ? 0 : 1} />}
      {t > 13.0 && t < 15.2 && <group>
        <Bone a={[4.3, 1.7, 0.0]} b={add(phonePos, [0.07, 0.0, 0.1])} r={0.07} c="#F4F8FB" />
        <Part c={P.skin} p={add(phonePos, [0.07, 0.0, 0.1])} s={0.15} />
      </group>}

      {/* band */}
      {bandActive && [0, 1, 2].map(bandFig)}

      {/* tipping-bed machinery */}
      {t > 34.0 && t < 38.9 && <>
        <Winch pos={[1.25 + (1 - ramp(t, 34.0, 34.5)) * 1.5, 0, -2.6]} crank={t * 6} />
        {(() => {
          const c = Math.cos(tilt), s = Math.sin(tilt);
          const loc: V3 = [0.72, 1.3, -2.12];
          const e: V3 = [loc[0] + BED_PIVOT[0], loc[1] * c - loc[2] * s, loc[1] * s + loc[2] * c + BED_PIVOT[2]];
          return <Bone a={[1.25 + 0.2 + (1 - ramp(t, 34.0, 34.5)) * 1.5, 0.45, -2.6]} b={e} r={0.014} c="#7A5A3A" w={0.01} />;
        })()}
      </>}

      {/* laundry pile */}
      <Laundry pos={PILE} />
      {/* sock */}
      {t > 38.4 && t < 45.6 && <Part c="#FFFFFF" p={[PILE[0] - 0.3, 0.98, PILE[2] - 0.1]} s={[0.12, 0.3, 0.1]} r={[0, 0, 0.4]} />}

      {/* L16 machines */}
      {t >= 41.2 && t < 54.6 && <SunMachine pos={[-2.65, 0, -1.3]} rise={sunRise} spin={t * 0.6} />}
      {t >= 42.5 && <Conveyor pos={[0.2, 0, 0.65]} belt={t * 0.55} slide={conv} />}
      {t >= 44.0 && <ShowerNozzle pos={[S0[0], 2.65, S0[2]]} drop={showerDrop} spray={showerOn} t={t} />}
      {t >= 42.9 && t < 46.7 && (
        <group>{Array.from({length: 18}).map((_, i) => {
          const k = i / 17, tt = t * 3 - i * 0.25;
          const x = lerp(-0.7, S0[0] + 0.15, k), y = lerp(0.8, 1.55, k) + Math.sin(tt) * 0.06, z = lerp(0.65, S0[2] + 0.3, k) + Math.sin(tt * 1.3 + i) * 0.05;
          return <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.028 + k * 0.008, 8, 8]} /><meshBasicMaterial color={P.yellow} transparent opacity={0.85 * ramp(t, 42.9, 43.4) * (1 - ramp(t, 46.3, 46.7))} /></mesh>;
        })}</group>
      )}
      {/* pancake flipping into the mouth */}
      {t > 46.55 && t < 46.85 && (() => { const k = lin(t, 46.55, 46.85); const p = lerpV([-0.75, 0.75, 0.65], [S0[0] + 0.02, 1.52, S0[2] + 0.3], sstep(k)); p[1] += Math.sin(k * Math.PI) * 0.4; return <Part g="cyl" c="#D99A4E" p={p} s={[0.3, 0.06, 0.3]} r={[k * 9, 0, 0]} />; })()}
      {/* jacket snap flash */}
      {/* drips on the face */}
      {t > 47.5 && t < 49.5 && Array.from({length: 7}).map((_, i) => {
        const k = ((t - 47.5) * 1.4 + hash(i) * 2) % 1;
        const x = S0[0] + (hash(i + 4) - 0.5) * 0.42;
        return <mesh key={i} position={[x, S0[1] + 1.75 - k * 0.55, S0[2] + 0.18 + hash(i + 8) * 0.2]} scale={[0.6, 1.6, 0.6]}><sphereGeometry args={[0.026, 8, 8]} /><meshBasicMaterial color="#8FD3FF" transparent opacity={0.9 * (1 - k * 0.6)} /></mesh>;
      })}

      {/* L18 sun disc, rooster and sign */}
      {t > 51.5 && t < 54.4 && (
        <group position={[S0[0], 1.5 + (1 - sunK) * -1.5, S0[2] - 1.1]} scale={(0.001 + sunK) * (1 - ramp(t, 54.2, 54.4) * 0.999)}>
          <Part g="cyl" c={P.yellow} unlit ink={true} s={[1.5, 0.05, 1.5]} r={[Math.PI / 2, 0, 0]} />
          {Array.from({length: 14}).map((_, i) => { const a = (i / 14) * TAU + t * 0.3; return <Part key={i} g="box" c={P.yellow} unlit ink={false} p={[Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0]} s={[0.4, 0.1, 0.04]} r={[0, 0, a]} />; })}
        </group>
      )}
      {t > 52.4 && t < 54.45 && <>
        <Rooster pos={rPos} rotY={0.3} scale={0.42} flap={rsK < 1 ? Math.sin(t * 40) : 0} tie beak={0} />
        <RaiseSign pos={[rPos[0] + 0.05, 1.5 + 0.55 * signUp - 0.5 * (1 - signUp) - 0.0, S0[2] + 0.35]} scale={0.8 * Math.max(0.01, signUp)} />
      </>}

      {/* snore bubbles */}
      {sleeping && S.inBed && <ZBubble pos={[lyHead[0] + 0.3, lyHead[1] + 0.2, lyHead[2]]} k={zK} />}

      {/* ring flash light on the sleeper during band hits */}
      <pointLight color={P.yellow} intensity={showFlash * 8} distance={5} position={[-0.2, 1.5, -1.8]} />
    </>
  );
};
