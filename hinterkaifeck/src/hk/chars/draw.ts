// The PDF's cast, drawn as flat 2D cut-outs (Option A "flat cold storybook"): round heads, tube limbs, dot eyes,
// bold brows, thick dark outline. Units are metres, origin between the feet, y up. Same outfit and colours in every scene.
// Rig (as on the model sheet): head (with hat), torso, 2 arms, 2 legs, lantern, face layer. Views: front, three-quarter,
// side (+ back, for "his back to us" in the neighbours' shot). Expressions: calm, uneasy, listening, frightened.
import {P} from '../palette';

export type View = 'front' | 'threeq' | 'side' | 'back';
export type Expr = 'calm' | 'uneasy' | 'listening' | 'frightened';
type C = CanvasRenderingContext2D;

export type APose = {
  view: View; flip: boolean; expr: Expr;
  headTilt: number;            // radians, + leans the head back toward the far side (listening)
  walk: number; phase: number; // walk amount 0..1 and cycle phase in cycles
  lantern: number;             // 0 hanging, 1 raised to head height
  reach: number;               // free (near) hand reaching up to a hook 0..1
  climb: number;               // 0..1 ladder pose
  sound: number;               // 0..1 the listening marks
  look: [number, number];      // eye offset -1..1
  lit: number;                 // lantern glass lit 1 / dark 0
  bob: number;                 // whole body vertical offset (m)
  turn: number;                // 0..1 head already turned to front during a 3q->front change (unused: views swap whole)
};
export const A0: APose = {view: 'front', flip: false, expr: 'calm', headTilt: 0, walk: 0, phase: 0, lantern: 0, reach: 0, climb: 0,
  sound: 0, look: [0, 0], lit: 1, bob: 0, turn: 0};

let LW = 0.012;             // outline width in metres (set per draw from the on-screen size)
export const setLine = (m: number) => { LW = m; };

const fs = (ctx: C, fill: string | null, close = true, lw = LW) => {
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = P.ink; ctx.stroke(); }
};
const ell = (ctx: C, x: number, y: number, rx: number, ry: number, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); };
const circ = (ctx: C, x: number, y: number, r: number) => ell(ctx, x, y, r, r);
const rrect = (ctx: C, x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
};
const dot = (ctx: C, x: number, y: number, r: number, col: string = P.ink) => { circ(ctx, x, y, r); ctx.fillStyle = col; ctx.fill(); };
const line = (ctx: C, pts: number[], w = LW * 1.05, col: string = P.ink) => {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
};
const curve = (ctx: C, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = LW, col: string = P.ink) => {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
};

/** a tube limb from a pivot: angle 0 hangs down, + swings toward +x. Returns the end point. */
function tube(ctx: C, px: number, py: number, len: number, w: number, a: number, fill: string) {
  ctx.save(); ctx.translate(px, py); ctx.rotate(a);
  rrect(ctx, -w / 2, -len, w, len + w * 0.35, w / 2); fs(ctx, fill);
  ctx.restore();
  return [px + Math.sin(a) * len, py - Math.cos(a) * len];
}

// ---------------------------------------------------------------- Andreas
const AH = {hip: 0.49, shoulder: 1.17, neck: 1.24, head: 1.441, headR: 0.158, armL: 0.585, armW: 0.122, legW: 0.142, handR: 0.052};

/** where the lantern glass was last drawn, in canvas pixels (read by the cut-out to place the 2D glow and the lamp) */
export const LANTERN = {px: 0, py: 0, ok: false};
function lanternAt(ctx: C, hx: number, hy: number, lit: number, s = 1) {
  // hangs straight down from the hand (gravity), handle in the fist
  const w = 0.134 * s, top = hy - 0.025 * s, cap = 0.034 * s, glassH = 0.15 * s;
  line(ctx, [hx, hy + 0.01, hx, top], LW * 0.9);
  rrect(ctx, hx - w * 0.42, top - cap, w * 0.84, cap, 0.012 * s); fs(ctx, P.hat);
  rrect(ctx, hx - w / 2, top - cap - glassH, w, glassH, 0.016 * s); fs(ctx, lit > 0.5 ? P.lantern : P.glassDark);
  line(ctx, [hx - w * 0.17, top - cap - 0.008, hx - w * 0.17, top - cap - glassH + 0.008], LW * 1.0);
  line(ctx, [hx + w * 0.17, top - cap - 0.008, hx + w * 0.17, top - cap - glassH + 0.008], LW * 1.0);
  rrect(ctx, hx - w * 0.36, top - cap - glassH - 0.022 * s, w * 0.72, 0.022 * s, 0.008); fs(ctx, P.hat);
  const m = ctx.getTransform(), gy = top - cap - glassH / 2;
  LANTERN.px = m.a * hx + m.c * gy + m.e; LANTERN.py = m.b * hx + m.d * gy + m.f; LANTERN.ok = true;
}

function hat(ctx: C, cx: number, by: number, side = false) {
  // crown (dome) + band + brim ellipse
  const cw = side ? 0.15 : 0.143, top = by + 0.19;
  ctx.beginPath(); ctx.moveTo(cx - cw, by); ctx.bezierCurveTo(cx - cw, top + 0.01, cx + cw, top + 0.01, cx + cw, by); fs(ctx, P.hat);
  ctx.beginPath(); ctx.rect(cx - cw + 0.004, by + 0.004, cw * 2 - 0.008, 0.05); ctx.fillStyle = P.hatBand; ctx.fill();
  line(ctx, [cx - cw, by + 0.054, cx + cw, by + 0.054], LW * 0.8);
  ell(ctx, cx + (side ? 0.012 : 0), by - 0.002, side ? 0.235 : 0.262, 0.046); fs(ctx, P.hat);
}

function moustache(ctx: C, cx: number, y: number, s = 1, k = 1) {
  ctx.beginPath();
  ctx.moveTo(cx, y + 0.012 * s);
  ctx.bezierCurveTo(cx - 0.03 * s * k, y + 0.03 * s, cx - 0.07 * s * k, y + 0.022 * s, cx - 0.088 * s * k, y + 0.002 * s);
  ctx.bezierCurveTo(cx - 0.07 * s * k, y - 0.018 * s, cx - 0.03 * s * k, y - 0.02 * s, cx, y - 0.006 * s);
  ctx.bezierCurveTo(cx + 0.03 * s, y - 0.02 * s, cx + 0.07 * s, y - 0.018 * s, cx + 0.088 * s, y + 0.002 * s);
  ctx.bezierCurveTo(cx + 0.07 * s, y + 0.022 * s, cx + 0.03 * s, y + 0.03 * s, cx, y + 0.012 * s);
  fs(ctx, P.moustache, true, LW * 0.8);
}

function face(ctx: C, cx: number, cy: number, e: Expr, look: [number, number], q: boolean) {
  // q = three-quarter: features shifted toward the facing side (+x), far eye a touch closer
  const sx = q ? 0.035 : 0, ex = [cx - 0.052 + sx + (q ? 0.012 : 0), cx + 0.052 + sx], ey = cy + 0.012;
  const lx = look[0] * 0.014, ly = look[1] * 0.022;
  if (e === 'frightened') {
    for (const x of ex) { circ(ctx, x, ey + 0.004, 0.03); fs(ctx, P.button, true, LW * 0.85); dot(ctx, x + lx * 0.5, ey + 0.004 + ly * 0.5, 0.012); }
    // high brows
    line(ctx, [ex[0] - 0.035, ey + 0.068, ex[0] + 0.02, ey + 0.074], LW * 1.15);
    line(ctx, [ex[1] - 0.02, ey + 0.074, ex[1] + 0.035, ey + 0.068], LW * 1.15);
  } else {
    for (const x of ex) dot(ctx, x + lx, ey + ly, 0.0165);
    if (e === 'calm') {
      line(ctx, [ex[0] - 0.04, ey + 0.05, ex[0] + 0.025, ey + 0.052], LW * 1.25);
      line(ctx, [ex[1] - 0.025, ey + 0.052, ex[1] + 0.04, ey + 0.05], LW * 1.25);
    } else if (e === 'uneasy') {
      // brows pinch up toward the middle
      line(ctx, [ex[0] - 0.04, ey + 0.042, ex[0] + 0.025, ey + 0.064], LW * 1.25);
      line(ctx, [ex[1] - 0.025, ey + 0.064, ex[1] + 0.04, ey + 0.042], LW * 1.25);
    } else {
      // listening: one brow raised
      line(ctx, [ex[0] - 0.04, ey + 0.05, ex[0] + 0.025, ey + 0.052], LW * 1.25);
      curve(ctx, ex[1] - 0.028, ey + 0.058, ex[1], ey + 0.082, ex[1] + 0.04, ey + 0.066, LW * 1.25);
    }
  }
  // nose: a short slanted line with a foot
  const nx = cx + sx * 1.25 + (q ? 0.02 : 0.004);
  if (q) line(ctx, [nx - 0.016, ey + 0.002, nx + 0.024, ey - 0.042, nx + 0.004, ey - 0.046], LW * 1.05);
  else line(ctx, [nx + 0.008, ey + 0.004, nx - 0.012, ey - 0.042, nx + 0.012, ey - 0.046], LW * 1.05);
  const my = cy - 0.058;
  if (e === 'frightened') { ell(ctx, cx + sx, my - 0.05, 0.02, 0.03); ctx.fillStyle = P.ink; ctx.fill(); }
  if (e === 'uneasy') { const mx = cx + sx; ctx.beginPath(); ctx.moveTo(mx - 0.03, my - 0.042); ctx.quadraticCurveTo(mx - 0.015, my - 0.028, mx, my - 0.044);
    ctx.quadraticCurveTo(mx + 0.015, my - 0.06, mx + 0.03, my - 0.044); ctx.lineWidth = LW * 0.95; ctx.strokeStyle = P.ink; ctx.stroke(); }
  moustache(ctx, cx + sx * 1.1, my, 1, q ? 0.85 : 1);
}

function headFront(ctx: C, p: APose, q: boolean) {
  const cy = AH.head, r = AH.headR;
  // ears: both in front view; only the back-side (screen-left) ear in three-quarter
  circ(ctx, q ? -0.158 : -0.172, cy, 0.036); fs(ctx, P.skin);
  if (!q) { circ(ctx, 0.172, cy, 0.036); fs(ctx, P.skin); }
  ell(ctx, 0, cy, r, r * 0.995); fs(ctx, P.skin);
  face(ctx, 0, cy, p.expr, p.look, q);
  hat(ctx, 0, cy + 0.15);
}

function headSide(ctx: C, p: APose) {
  const cy = AH.head;
  // skull + face profile with a pointed nose toward +x
  ctx.beginPath();
  ctx.moveTo(0.02, cy + 0.155);
  ctx.bezierCurveTo(-0.17, cy + 0.16, -0.19, cy - 0.15, 0.0, cy - 0.158);
  ctx.bezierCurveTo(0.1, cy - 0.158, 0.135, cy - 0.1, 0.14, cy - 0.04);
  ctx.lineTo(0.205, cy - 0.005); ctx.lineTo(0.142, cy + 0.03);
  ctx.bezierCurveTo(0.14, cy + 0.12, 0.1, cy + 0.155, 0.02, cy + 0.155);
  fs(ctx, P.skin);
  ell(ctx, -0.055, cy, 0.024, 0.036); fs(ctx, P.skin, true, LW * 0.85);
  const e = p.expr;
  if (e === 'frightened') { circ(ctx, 0.075, cy + 0.03, 0.026); fs(ctx, P.button, true, LW * 0.8); dot(ctx, 0.08, cy + 0.03, 0.011);
    line(ctx, [0.04, cy + 0.085, 0.11, cy + 0.088], LW * 1.15); }
  else {
    dot(ctx, 0.078, cy + 0.026, 0.016);
    if (e === 'uneasy') line(ctx, [0.04, cy + 0.062, 0.11, cy + 0.08], LW * 1.2);
    else if (e === 'listening') curve(ctx, 0.04, cy + 0.07, 0.075, cy + 0.09, 0.11, cy + 0.072, LW * 1.2);
    else line(ctx, [0.035, cy + 0.068, 0.112, cy + 0.068], LW * 1.2);
  }
  if (e === 'frightened') { ell(ctx, 0.112, cy - 0.105, 0.014, 0.022); ctx.fillStyle = P.ink; ctx.fill(); }
  // moustache (side): a single lobe under the nose
  ctx.beginPath(); ctx.moveTo(0.06, cy - 0.052); ctx.bezierCurveTo(0.1, cy - 0.032, 0.15, cy - 0.04, 0.165, cy - 0.055);
  ctx.bezierCurveTo(0.15, cy - 0.085, 0.09, cy - 0.085, 0.06, cy - 0.052); fs(ctx, P.moustache, true, LW * 0.8);
  hat(ctx, 0.005, cy + 0.15, true);
}

function headBack(ctx: C) {
  const cy = AH.head;
  circ(ctx, -0.17, cy, 0.036); fs(ctx, P.skin); circ(ctx, 0.17, cy, 0.036); fs(ctx, P.skin);
  ell(ctx, 0, cy, AH.headR, AH.headR); fs(ctx, P.skin);
  // grey-brown hair over the back of the skull, skin only at the nape
  ctx.save(); ell(ctx, 0, cy, AH.headR - LW * 0.5, AH.headR - LW * 0.5); ctx.clip();
  ctx.beginPath(); ctx.moveTo(-0.2, cy - 0.085); ctx.quadraticCurveTo(0, cy - 0.125, 0.2, cy - 0.085); ctx.lineTo(0.2, cy + 0.2); ctx.lineTo(-0.2, cy + 0.2);
  ctx.closePath(); ctx.fillStyle = '#4F463C'; ctx.fill(); ctx.restore();
  curve(ctx, -0.15, cy - 0.075, 0, cy - 0.118, 0.15, cy - 0.075, LW * 0.8);
  ell(ctx, 0, cy, AH.headR, AH.headR); ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
  hat(ctx, 0, cy + 0.15);
}

function soundMarks(ctx: C, x: number, y: number, k: number) {
  if (k <= 0.01) return;
  ctx.globalAlpha = k;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(x - i * 0.05, y, 0.06 + i * 0.03, Math.PI * 0.72, Math.PI * 1.28); ctx.lineWidth = LW * 1.1; ctx.strokeStyle = i ? P.slate : P.ink; ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** Andreas Gruber, farmer, about 60. Felt hat, grey wool jacket, waistcoat, collarless shirt, boots, lantern. */
export function drawAndreas(ctx: C, p: APose) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.save();
  if (p.flip) ctx.scale(-1, 1);
  ctx.translate(0, p.bob);
  const v = p.view, sw = Math.sin(p.phase * Math.PI * 2) * p.walk;

  if (v === 'side') {
    // facing +x. Far arm holds the lantern (behind the body), then legs, torso, near arm, head.
    const leg = 0.42 * sw;
    const farA = 0.14 - 0.38 * sw + p.lantern * 1.45 + p.climb * 2.45;
    const [fx, fy] = tube(ctx, 0.03, AH.shoulder, AH.armL, AH.armW * 0.9, farA, P.jacket);
    circ(ctx, fx, fy, AH.handR * 0.95); fs(ctx, P.skin);
    lanternAt(ctx, fx + 0.004, fy - 0.004, p.lit);
    for (const [s, far] of [[-1, true], [1, false]] as [number, boolean][]) {
      const a = s * leg + (p.climb > 0 ? (far ? 0.15 : 0.75) * p.climb : 0);
      ctx.save(); ctx.translate(0.0, AH.hip); ctx.rotate(a);
      rrect(ctx, -AH.legW / 2, -AH.hip + 0.11, AH.legW, AH.hip - 0.06, 0.03); fs(ctx, P.trousers);
      ctx.beginPath(); ctx.moveTo(-0.075, -AH.hip); ctx.lineTo(0.12, -AH.hip); ctx.quadraticCurveTo(0.142, -AH.hip + 0.115, 0.05, -AH.hip + 0.132);
      ctx.lineTo(-0.075, -AH.hip + 0.132); fs(ctx, P.shoe);
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(-0.115, AH.shoulder + 0.07); ctx.lineTo(0.1, AH.shoulder + 0.07); ctx.lineTo(0.128, 0.5);
    ctx.quadraticCurveTo(0.0, 0.47, -0.13, 0.5); fs(ctx, P.jacket);
    line(ctx, [0.075, AH.shoulder + 0.06, 0.1, 0.72], LW * 0.9);
    rrect(ctx, -0.035, AH.neck - 0.005, 0.07, 0.05, 0.01); fs(ctx, P.skin, true, LW * 0.8);
    const nearA = 0.38 * sw + p.reach * 2.35 + p.climb * 2.75;
    const [nx, ny] = tube(ctx, 0.0, AH.shoulder, AH.armL, AH.armW, nearA, P.jacket);
    circ(ctx, nx, ny, AH.handR); fs(ctx, P.skin);
    ctx.save(); ctx.translate(-0.02, AH.neck); ctx.rotate(p.headTilt); ctx.translate(0.02, -AH.neck);
    headSide(ctx, p); soundMarks(ctx, -0.21, AH.head + 0.03, p.sound);
    ctx.restore();
    ctx.restore();
    return;
  }

  const q = v === 'threeq', back = v === 'back';
  const hipX = q ? 0.066 : 0.083, w = q ? 0.2 : 0.215;
  const legLift = (s: number) => Math.max(0, Math.sin(p.phase * Math.PI * 2 + (s > 0 ? Math.PI : 0))) * 0.045 * p.walk;
  const lanternSide = back ? -1 : 1;              // the lantern is always in his LEFT hand
  const liftA = p.lantern * (q ? 2.25 : 2.35);
  if (q) {                                        // far (lantern) arm behind the torso
    const [hx, hy] = tube(ctx, w - 0.04, AH.shoulder, AH.armL, AH.armW * 0.82, 0.03 + liftA * 0.9 - 0.06 * sw, P.jacket);
    circ(ctx, hx, hy, AH.handR * 0.95); fs(ctx, P.skin);
    lanternAt(ctx, hx, hy - 0.004, p.lit);
  }
  for (const s of [-1, 1]) {
    const lift = legLift(s), x = s * hipX;
    rrect(ctx, x - AH.legW / 2, 0.11 + lift, AH.legW, AH.hip - 0.08, 0.02); fs(ctx, P.trousers);
    rrect(ctx, x - 0.092 + (q ? 0.02 : 0), lift, 0.184, 0.132, 0.04); fs(ctx, P.shoe);
  }
  ctx.beginPath();
  ctx.moveTo(-w, AH.shoulder + 0.055); ctx.quadraticCurveTo(0, AH.shoulder + 0.085, w, AH.shoulder + 0.055);
  ctx.lineTo(w + 0.016, 0.52); ctx.quadraticCurveTo(0, 0.475, -w - 0.016, 0.52); fs(ctx, P.jacket);
  if (!back) {
    const ox = q ? 0.05 : 0;
    ctx.beginPath(); ctx.moveTo(ox - 0.074, AH.shoulder + 0.07); ctx.lineTo(ox + 0.074, AH.shoulder + 0.07); ctx.lineTo(ox + 0.052, 0.68);
    ctx.lineTo(ox - 0.052, 0.68); fs(ctx, P.waistcoat);
    ctx.beginPath(); ctx.moveTo(ox - 0.042, AH.shoulder + 0.07); ctx.lineTo(ox + 0.042, AH.shoulder + 0.07); ctx.lineTo(ox, AH.shoulder - 0.02); fs(ctx, P.button, true, LW * 0.8);
    for (const by of [1.038, 0.916, 0.794]) dot(ctx, ox, by, 0.0155, P.button);
  } else line(ctx, [0, AH.shoulder + 0.06, 0, 0.53], LW * 0.8);
  rrect(ctx, -0.042, AH.neck - 0.012, 0.084, 0.06, 0.01); fs(ctx, P.skin, true, LW * 0.8);
  // free (right) hand: screen-left in front / 3q, screen-right in the back view
  const fside = -lanternSide;
  const freeA = q ? -0.06 + p.reach * 2.6 : fside * (0.06 + p.reach * 2.5);
  const [ax, ay] = tube(ctx, fside * (w - 0.03), AH.shoulder, AH.armL, AH.armW, freeA, P.jacket);
  circ(ctx, ax, ay, AH.handR); fs(ctx, P.skin);
  if (!q) {
    const [hx, hy] = tube(ctx, lanternSide * (w - 0.03), AH.shoulder, AH.armL, AH.armW, lanternSide * (0.06 + liftA), P.jacket);
    circ(ctx, hx, hy, AH.handR); fs(ctx, P.skin);
    lanternAt(ctx, hx + lanternSide * 0.004, hy - 0.004, p.lit);
  }
  ctx.save(); ctx.translate(0, AH.neck); ctx.rotate(p.headTilt); ctx.translate(0, -AH.neck);
  if (back) headBack(ctx); else headFront(ctx, p, q);
  soundMarks(ctx, -0.23, AH.head - 0.01, p.sound);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- the neighbours (one farming couple)
export type NExpr = 'calm' | 'uneasy' | 'listening' | 'frightened';
export type NPose = {expr: NExpr; shrug: number; glance: number; headTilt: number; bob: number};
export const N0: NPose = {expr: 'calm', shrug: 0, glance: 0, headTilt: 0, bob: 0};

export function drawNeighbourMan(ctx: C, p: NPose) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.save(); ctx.translate(0, p.bob);
  const sh = 1.245 + p.shrug * 0.045, w = 0.248;
  for (const s of [-1, 1]) { rrect(ctx, s * 0.072 - 0.072, 0.11, 0.144, 0.38, 0.02); fs(ctx, P.manTrousers);
    rrect(ctx, s * 0.095 - 0.095, 0, 0.19, 0.128, 0.04); fs(ctx, P.brownShoe); }
  // long jacket with the button line
  ctx.beginPath(); ctx.moveTo(-w, sh - 0.01); ctx.quadraticCurveTo(0, sh + 0.035, w, sh - 0.01); ctx.lineTo(w + 0.006, 0.49);
  ctx.quadraticCurveTo(0, 0.455, -w - 0.006, 0.49); fs(ctx, P.manJacket);
  line(ctx, [0, sh + 0.01, 0, 0.475], LW * 0.95);
  // arms: shrug = elbows out, palms up
  for (const s of [-1, 1]) {
    const a = s * (0.07 + p.shrug * 0.62);
    const [hx, hy] = tube(ctx, s * (w - 0.03), sh - 0.035, 0.6 - p.shrug * 0.05, 0.134, a, P.manJacket);
    circ(ctx, hx, hy, 0.058); fs(ctx, P.nSkin);
  }
  const cy = 1.472 + p.shrug * 0.03;
  ctx.save(); ctx.translate(0, 1.29); ctx.rotate(-p.headTilt); ctx.translate(0, -1.29);
  for (const s of [-1, 1]) { circ(ctx, s * 0.19, cy, 0.04); fs(ctx, P.nSkin); }
  ell(ctx, 0, cy, 0.168, 0.188); fs(ctx, P.nSkin);
  // beard wraps the jaw
  ctx.save(); ell(ctx, 0, cy, 0.168 - LW * 0.4, 0.188 - LW * 0.4); ctx.clip();
  ctx.beginPath(); ctx.moveTo(-0.2, cy + 0.0); ctx.quadraticCurveTo(0, cy - 0.075, 0.2, cy + 0.0); ctx.lineTo(0.2, cy - 0.3); ctx.lineTo(-0.2, cy - 0.3);
  ctx.closePath(); ctx.fillStyle = P.beard; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.moveTo(-0.163, cy - 0.01); ctx.quadraticCurveTo(0, cy - 0.085, 0.163, cy - 0.01); ctx.lineWidth = LW * 0.9; ctx.strokeStyle = P.ink; ctx.stroke();
  ell(ctx, 0, cy, 0.168, 0.188); ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
  const gx = p.glance * 0.016, ey = cy + 0.03;
  if (p.expr === 'frightened') {
    for (const x of [-0.055, 0.055]) { circ(ctx, x, ey, 0.028); fs(ctx, P.button, true, LW * 0.8); dot(ctx, x, ey, 0.011); }
  } else for (const x of [-0.055, 0.055]) dot(ctx, x + gx, ey, 0.017);
  if (p.expr === 'uneasy') { line(ctx, [-0.09, ey + 0.045, -0.03, ey + 0.06], LW); line(ctx, [0.03, ey + 0.06, 0.09, ey + 0.045], LW); }
  if (p.expr === 'listening') line(ctx, [0.03, ey + 0.065, 0.09, ey + 0.055], LW);
  circ(ctx, 0, cy - 0.025, 0.03); fs(ctx, P.nSkin, true, LW * 0.85);
  const my = cy - 0.11;
  if (p.expr === 'calm') curve(ctx, -0.035, my + 0.008, 0, my - 0.012, 0.035, my + 0.008, LW * 0.85, '#6b5545');
  else if (p.expr === 'uneasy') curve(ctx, -0.035, my, 0, my + 0.02, 0.035, my - 0.004, LW * 0.85, '#6b5545');
  else if (p.expr === 'listening') line(ctx, [-0.025, my + 0.004, 0.025, my + 0.004], LW * 0.85, '#6b5545');
  else { ell(ctx, 0, my - 0.01, 0.016, 0.024); ctx.fillStyle = P.ink; ctx.fill(); }
  // flat cap with the peak to screen right
  ctx.beginPath(); ctx.moveTo(-0.17, cy + 0.07); ctx.bezierCurveTo(-0.17, cy + 0.255, 0.16, cy + 0.27, 0.172, cy + 0.085);
  ctx.quadraticCurveTo(0.27, cy + 0.07, 0.29, cy + 0.04); ctx.quadraticCurveTo(0.2, cy + 0.035, 0.15, cy + 0.055);
  ctx.quadraticCurveTo(0, cy + 0.04, -0.17, cy + 0.07); fs(ctx, P.cap);
  ctx.restore();
  ctx.restore();
}

export function drawNeighbourWoman(ctx: C, p: NPose) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.save(); ctx.translate(0, p.bob);
  for (const s of [-1, 1]) { rrect(ctx, s * 0.062 - 0.054, 0, 0.108, 0.095, 0.03); fs(ctx, P.brownShoe); }
  const sh = 1.15 + p.shrug * 0.035;
  // long dress
  ctx.beginPath(); ctx.moveTo(-0.16, sh - 0.1); ctx.lineTo(0.16, sh - 0.1); ctx.lineTo(0.284, 0.085); ctx.quadraticCurveTo(0, 0.06, -0.284, 0.085); fs(ctx, P.dress);
  // apron
  ctx.beginPath(); ctx.moveTo(-0.15, 0.8); ctx.lineTo(0.15, 0.8); ctx.lineTo(0.165, 0.17); ctx.quadraticCurveTo(0, 0.15, -0.165, 0.17); fs(ctx, P.apron);
  // shawl over the shoulders
  ctx.beginPath(); ctx.moveTo(-0.215, sh); ctx.quadraticCurveTo(0, sh + 0.03, 0.215, sh); ctx.lineTo(0.19, 0.835); ctx.quadraticCurveTo(0, 0.8, -0.19, 0.835); fs(ctx, P.shawl);
  // clasped hands
  ell(ctx, 0, 0.765 + p.shrug * 0.02, 0.075, 0.036); fs(ctx, P.nSkin);
  const cy = 1.412 + p.shrug * 0.025;
  ctx.save(); ctx.translate(0, 1.2); ctx.rotate(-p.headTilt); ctx.translate(0, -1.2);
  // headscarf: hood around the face, knotted under the chin
  ctx.beginPath(); ctx.moveTo(-0.205, cy - 0.16); ctx.bezierCurveTo(-0.24, cy + 0.27, 0.24, cy + 0.27, 0.205, cy - 0.16);
  ctx.lineTo(0.03, cy - 0.17); ctx.lineTo(0, cy - 0.2); ctx.lineTo(-0.03, cy - 0.17); fs(ctx, P.scarf);
  ell(ctx, 0, cy - 0.005, 0.138, 0.15); fs(ctx, P.nSkin);
  // scarf band over the forehead
  ctx.save(); ell(ctx, 0, cy - 0.005, 0.138 - LW * 0.45, 0.15 - LW * 0.45); ctx.clip();
  ctx.beginPath(); ctx.moveTo(-0.16, cy + 0.07); ctx.quadraticCurveTo(0, cy + 0.12, 0.16, cy + 0.07); ctx.lineTo(0.16, cy + 0.2); ctx.lineTo(-0.16, cy + 0.2);
  ctx.closePath(); ctx.fillStyle = P.scarf; ctx.fill(); ctx.restore();
  curve(ctx, -0.138, cy + 0.065, 0, cy + 0.118, 0.138, cy + 0.065, LW * 0.9);
  ell(ctx, 0, cy - 0.005, 0.138, 0.15); ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
  for (const s of [-1, 1]) { circ(ctx, s * 0.072, cy - 0.04, 0.022); ctx.fillStyle = P.blush; ctx.fill(); }
  const gx = -p.glance * 0.016, ey = cy + 0.0;
  if (p.expr === 'frightened') {
    for (const x of [-0.048, 0.048]) { circ(ctx, x, ey, 0.026); fs(ctx, P.button, true, LW * 0.8); dot(ctx, x, ey, 0.01); }
    ell(ctx, 0, cy - 0.075, 0.016, 0.022); ctx.fillStyle = P.ink; ctx.fill();
  } else {
    for (const x of [-0.048, 0.048]) dot(ctx, x + gx, ey, 0.0155);
    if (p.expr === 'calm') { line(ctx, [-0.075, ey + 0.04, -0.025, ey + 0.045], LW * 0.95); line(ctx, [0.025, ey + 0.045, 0.075, ey + 0.04], LW * 0.95);
      curve(ctx, -0.03, cy - 0.065, 0, cy - 0.088, 0.03, cy - 0.065, LW * 0.9); }
    else if (p.expr === 'uneasy') { line(ctx, [-0.075, ey + 0.032, -0.025, ey + 0.05], LW * 0.95); line(ctx, [0.025, ey + 0.05, 0.075, ey + 0.032], LW * 0.95);
      ctx.beginPath(); ctx.moveTo(-0.03, cy - 0.075); ctx.quadraticCurveTo(-0.015, cy - 0.06, 0, cy - 0.075); ctx.quadraticCurveTo(0.015, cy - 0.09, 0.03, cy - 0.075);
      ctx.lineWidth = LW * 0.9; ctx.strokeStyle = P.ink; ctx.stroke(); }
    else { line(ctx, [-0.075, ey + 0.042, -0.025, ey + 0.042], LW * 0.95); line(ctx, [0.025, ey + 0.05, 0.075, ey + 0.035], LW * 0.95);
      line(ctx, [-0.022, cy - 0.074, 0.022, cy - 0.074], LW * 0.9); }
  }
  ctx.restore();
  ctx.restore();
}

/** the intruder: one flat near-black shape, no outline, no face, no hat. Head tilted against the glass. */
export type IPose = {walk: number; phase: number; side: number; tilt: number; lean: number};
export const I0: IPose = {walk: 0, phase: 0, side: 0, tilt: 0.22, lean: 0};
/** the whole figure, feet on the ground (origin between the feet, metres, y up). side 0 = facing us, 1 = profile walking +x */
export function drawIntruder(ctx: C, p: IPose = I0) {
  ctx.fillStyle = P.silhouette; ctx.strokeStyle = P.silhouette; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const sd = p.side, sw = 1 - 0.42 * sd;                          // shoulders narrow as he turns
  const ph = p.phase * Math.PI * 2, st = p.walk;
  const bob = st * 0.02 * Math.abs(Math.sin(ph));
  // legs: a stance from the front, a stride in profile
  for (const k of [1, -1]) {
    const sw2 = Math.sin(ph + (k > 0 ? 0 : Math.PI));
    const hipX = k * 0.09 * (1 - sd), footX = hipX + st * sd * 0.26 * sw2 + k * 0.035 * (1 - sd);
    const lift = st * Math.max(0, -Math.cos(ph + (k > 0 ? 0 : Math.PI))) * 0.07;
    const knX = (hipX + footX) / 2 + st * sd * 0.05, knY = 0.36 + lift;
    ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(hipX, 0.72 + bob); ctx.lineTo(knX, knY); ctx.lineTo(footX, 0.07 + lift); ctx.stroke();
    ell(ctx, footX + 0.04 * sd, 0.045 + lift, 0.075 + 0.03 * sd, 0.05); ctx.fill();   // boot
  }
  ctx.save(); ctx.translate(0, 0.6 + bob); ctx.rotate(-p.lean - 0.06 * st * sd); ctx.translate(0, -0.6);
  // long coat, shoulders to below the knee, flaring a little at the hem; swings with the stride
  const hs = st * sd * 0.05 * Math.sin(ph);
  ctx.beginPath();
  ctx.moveTo(-0.25 * sw, 1.5);
  ctx.bezierCurveTo(-0.29 * sw, 1.44, -0.25 * sw, 1.05, -0.22 * sw, 0.95);
  ctx.lineTo(-0.29 * sw + hs, 0.5); ctx.quadraticCurveTo(0 + hs, 0.47, 0.29 * sw + hs, 0.5);
  ctx.lineTo(0.22 * sw, 0.95);
  ctx.bezierCurveTo(0.25 * sw, 1.05, 0.29 * sw, 1.44, 0.25 * sw, 1.5);
  ctx.quadraticCurveTo(0, 1.6, -0.25 * sw, 1.5); ctx.closePath(); ctx.fill();
  // arms hang close; in the stride they swing against the legs
  for (const k of [1, -1]) {
    const a = st * sd * 0.35 * Math.sin(ph + (k > 0 ? Math.PI : 0));
    const sx = k * 0.24 * sw, sy = 1.46;
    ctx.lineWidth = 0.1;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    const ex = sx + k * 0.035 * (1 - sd) + Math.sin(a) * 0.3, ey = sy - Math.cos(a) * 0.3;
    const hx = ex + Math.sin(a * 1.3) * 0.28 + k * 0.01, hy = ey - Math.cos(a * 1.3) * 0.28;
    ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ell(ctx, hx, hy - 0.02, 0.05, 0.06); ctx.fill();
  }
  // collar, neck and the head, tilted toward the glass
  ctx.beginPath(); ctx.moveTo(-0.13 * sw, 1.5); ctx.lineTo(-0.1, 1.6); ctx.lineTo(0.1, 1.6); ctx.lineTo(0.13 * sw, 1.5); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(0.02 * sd, 1.58); ctx.rotate(p.tilt);
  ctx.beginPath(); ctx.rect(-0.05, -0.02, 0.1, 0.1); ctx.fill();
  ell(ctx, 0.015 * sd, 0.16, 0.112 + 0.01 * sd, 0.135); ctx.fill();
  ctx.restore();
  ctx.restore();
}
/** the old bust (kept for the character sheet) is now the top of the whole figure */
export function drawWindowSilhouette(ctx: C, tilt = 0.22) { drawIntruder(ctx, {...I0, tilt}); }
