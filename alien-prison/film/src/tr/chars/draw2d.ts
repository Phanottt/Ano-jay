// The Man from Taured: the cast, drawn exactly like the Hinterkaifeck cast (src/hk/chars/draw.ts): flat 2D cut-outs,
// round heads, tube limbs, dot eyes, bold brows, one thick ink outline, 2–3 flat tones per garment.
// Units are metres, origin between the feet, y up. Views: front, three-quarter, side (+ back). Same rig sizes as Andreas,
// so they stand in the world (and in Cutout) the same way.
//   drawTraveller  · the man from Taured: fedora, short beard, taupe suit, tie, briefcase, passport
//   drawOfficer    · customs officer: peaked cap, round glasses, navy uniform, rubber stamp / passport
//   drawGuard      · the two hotel guards ('tall' and 'stout'): slate-teal tunic, white gloves
//   drawDetective  · the police file: trench coat, no hat, notebook
import {P} from '../palette';

export type View = 'front' | 'threeq' | 'side' | 'back';
export type Expr = 'sad' | 'calm' | 'smile' | 'puzzled' | 'insistent' | 'uneasy' | 'suspicious' | 'shocked' | 'bored' | 'skeptical';
type C = CanvasRenderingContext2D;

let LW = 0.012;
export const setLine = (m: number) => { LW = m; };

// ---------------------------------------------------------------- helpers (same as hk/chars/draw.ts)
const fs = (ctx: C, fill: string | null, close = true, lw = LW) => {
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = P.ink; ctx.stroke(); }
};
const ell = (ctx: C, x: number, y: number, rx: number, ry: number, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); };
const circ = (ctx: C, x: number, y: number, r: number) => ell(ctx, x, y, r, r);
const rrect = (ctx: C, x: number, y: number, w: number, h: number, r: number) => {
  if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
  r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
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
function tube(ctx: C, px: number, py: number, len: number, w: number, a: number, fill: string) {
  ctx.save(); ctx.translate(px, py); ctx.rotate(a);
  rrect(ctx, -w / 2, -len, w, len + w * 0.35, w / 2); fs(ctx, fill);
  ctx.restore();
  return [px + Math.sin(a) * len, py - Math.cos(a) * len];
}

// ---------------------------------------------------------------- props (all hang or sit at a hand point)
export type Prop = 'none' | 'briefcase' | 'passport' | 'passportOpen' | 'stamp' | 'notebook' | 'point' | 'checks';

function prop(ctx: C, kind: Prop, hx: number, hy: number, a: number, dir = 1) {
  // a = arm angle (0 hangs down); dir = which way the figure faces on screen (for side view)
  if (kind === 'none') return;
  if (kind === 'briefcase') {               // hangs straight down from the fist
    const w = 0.4, h = 0.28, top = hy - 0.06;
    ctx.beginPath(); ctx.moveTo(hx - 0.07, top); ctx.lineTo(hx - 0.06, hy + 0.012); ctx.lineTo(hx + 0.06, hy + 0.012); ctx.lineTo(hx + 0.07, top);
    ctx.lineWidth = LW * 1.6; ctx.strokeStyle = P.ink; ctx.stroke();
    rrect(ctx, hx - w / 2, top - h, w, h, 0.03); fs(ctx, P.briefcase);
    ctx.beginPath(); ctx.rect(hx - w / 2 + 0.01, top - h + 0.01, w - 0.02, 0.06); ctx.fillStyle = P.briefcaseShade; ctx.fill();
    line(ctx, [hx - w / 2, top - 0.07, hx + w / 2, top - 0.07], LW * 0.8);
    for (const s of [-1, 1]) { rrect(ctx, hx + s * 0.11 - 0.022, top - 0.09, 0.044, 0.04, 0.006); fs(ctx, P.clasp, true, LW * 0.7); }
    return;
  }
  if (kind === 'point') {                   // index finger along the arm direction
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    rrect(ctx, -0.014, -0.1, 0.028, 0.08, 0.014); fs(ctx, P.tSkin, true, LW * 0.8);
    ctx.restore(); return;
  }
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(a * 0.25 * dir);
  if (kind === 'passport') { rrect(ctx, -0.05, -0.02, 0.1, 0.14, 0.01); fs(ctx, P.passport, true, LW * 0.85);
    ell(ctx, 0, 0.07, 0.022, 0.022); ctx.lineWidth = LW * 0.6; ctx.strokeStyle = P.passportPage; ctx.stroke(); }
  if (kind === 'passportOpen') {
    rrect(ctx, -0.11, -0.02, 0.22, 0.15, 0.01); fs(ctx, P.passport, true, LW * 0.85);
    rrect(ctx, -0.1, -0.01, 0.095, 0.13, 0.006); fs(ctx, P.passportPage, true, LW * 0.6);
    rrect(ctx, 0.005, -0.01, 0.095, 0.13, 0.006); fs(ctx, P.passportPage, true, LW * 0.6);
    for (const y of [0.085, 0.06, 0.035]) { line(ctx, [-0.085, y, -0.025, y], LW * 0.5, P.slate); line(ctx, [0.02, y, 0.08, y], LW * 0.5, P.slate); }
  }
  if (kind === 'stamp') {                   // held upright by the knob, rubber face down
    rrect(ctx, -0.024, -0.02, 0.048, 0.1, 0.02); fs(ctx, P.stampWood, true, LW * 0.8);
    circ(ctx, 0, 0.1, 0.034); fs(ctx, P.stampWood, true, LW * 0.8);
    rrect(ctx, -0.065, -0.07, 0.13, 0.05, 0.008); fs(ctx, P.stampWood, true, LW * 0.8);
    rrect(ctx, -0.06, -0.09, 0.12, 0.022, 0.004); fs(ctx, P.stampRubber, true, LW * 0.6);
  }
  if (kind === 'notebook') {
    rrect(ctx, -0.07, -0.03, 0.14, 0.18, 0.008); fs(ctx, P.notebook, true, LW * 0.85);
    for (const y of [0.11, 0.08, 0.05, 0.02]) line(ctx, [-0.045, y, 0.045, y], LW * 0.5, P.slate);
    line(ctx, [-0.07, 0.15, 0.07, 0.15], LW * 0.7);
  }
  if (kind === 'checks') {
    for (const k of [0, 1]) { rrect(ctx, -0.1 + k * 0.02, -0.03 + k * 0.025, 0.19, 0.08, 0.006); fs(ctx, '#DCE5EE', true, LW * 0.7);
      line(ctx, [-0.08 + k * 0.02, 0.005 + k * 0.025, 0.04 + k * 0.02, 0.005 + k * 0.025], LW * 0.5, P.slate); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- faces
type FaceStyle = {skin: string; moustache?: string; beard?: string; glasses?: boolean; brow?: number; mouth?: string};

function eyesBrows(ctx: C, ex: number[], ey: number, e: Expr, look: [number, number], st: FaceStyle) {
  const lx = look[0] * 0.014, ly = look[1] * 0.022, bw = LW * (st.brow ?? 1.25);
  if (e === 'shocked') {
    for (const x of ex) { circ(ctx, x, ey + 0.004, 0.03); fs(ctx, P.button, true, LW * 0.85); dot(ctx, x + lx * 0.5, ey + 0.004 + ly * 0.5, 0.012); }
    line(ctx, [ex[0] - 0.035, ey + 0.068, ex[0] + 0.02, ey + 0.074], bw * 0.92);
    line(ctx, [ex[1] - 0.02, ey + 0.074, ex[1] + 0.035, ey + 0.068], bw * 0.92);
    return;
  }
  for (const x of ex) dot(ctx, x + lx, ey + ly, 0.0165);
  const L = ex[0], R = ex[1];
  if (e === 'bored') {                     // heavy lids: a flat line across the top of each eye
    for (const x of ex) line(ctx, [x - 0.026, ey + 0.008, x + 0.026, ey + 0.008], LW * 1.1);
    line(ctx, [L - 0.04, ey + 0.045, L + 0.025, ey + 0.045], bw); line(ctx, [R - 0.025, ey + 0.045, R + 0.04, ey + 0.045], bw);
  } else if (e === 'calm' || e === 'smile') {
    line(ctx, [L - 0.04, ey + 0.05, L + 0.025, ey + 0.052], bw); line(ctx, [R - 0.025, ey + 0.052, R + 0.04, ey + 0.05], bw);
  } else if (e === 'uneasy') {
    line(ctx, [L - 0.04, ey + 0.042, L + 0.025, ey + 0.064], bw); line(ctx, [R - 0.025, ey + 0.064, R + 0.04, ey + 0.042], bw);
  } else if (e === 'puzzled' || e === 'skeptical') {
    line(ctx, [L - 0.04, ey + 0.046, L + 0.025, ey + 0.04], bw);                     // one brow low
    curve(ctx, R - 0.028, ey + 0.058, R, ey + 0.088, R + 0.04, ey + 0.07, bw);       // one brow up
  } else if (e === 'insistent' || e === 'suspicious') {
    line(ctx, [L - 0.04, ey + 0.062, L + 0.028, ey + 0.04], bw); line(ctx, [R - 0.028, ey + 0.04, R + 0.04, ey + 0.062], bw);   // brows down to the middle
  }
}

function mouth(ctx: C, mx: number, my: number, e: Expr, col: string) {
  const w = LW * 0.95;
  if (e === 'shocked') { ell(ctx, mx, my - 0.012, 0.02, 0.03); ctx.fillStyle = P.ink; ctx.fill(); return; }
  if (e === 'smile') { curve(ctx, mx - 0.04, my + 0.008, mx, my - 0.022, mx + 0.04, my + 0.008, w, col); return; }
  if (e === 'calm') { curve(ctx, mx - 0.03, my + 0.004, mx, my - 0.01, mx + 0.03, my + 0.004, w, col); return; }
  if (e === 'uneasy') { ctx.beginPath(); ctx.moveTo(mx - 0.03, my); ctx.quadraticCurveTo(mx - 0.015, my + 0.014, mx, my);
    ctx.quadraticCurveTo(mx + 0.015, my - 0.016, mx + 0.03, my); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); return; }
  if (e === 'puzzled') { line(ctx, [mx - 0.03, my - 0.006, mx + 0.03, my + 0.008], w, col); return; }
  if (e === 'insistent') { rrect(ctx, mx - 0.032, my - 0.02, 0.064, 0.026, 0.01); fs(ctx, P.ink, true, 0); return; }
  if (e === 'skeptical') { line(ctx, [mx - 0.03, my, mx + 0.012, my], w, col); curve(ctx, mx + 0.012, my, mx + 0.03, my, mx + 0.038, my + 0.012, w, col); return; }
  line(ctx, [mx - 0.028, my, mx + 0.028, my], w, col);           // bored / suspicious: flat
}

function beardFront(ctx: C, cx: number, cy: number, r: number, col: string, hx = 0) {
  ctx.save(); ell(ctx, hx, cy, r - LW * 0.4, r - LW * 0.4); ctx.clip();
  ctx.beginPath(); ctx.moveTo(cx - 0.2, cy - 0.01); ctx.lineTo(cx - 0.13, cy - 0.03);
  ctx.quadraticCurveTo(cx, cy - 0.065, cx + 0.13, cy - 0.03); ctx.lineTo(cx + 0.2, cy - 0.01); ctx.lineTo(cx + 0.2, cy - 0.3); ctx.lineTo(cx - 0.2, cy - 0.3);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
}

function faceFront(ctx: C, cx: number, cy: number, r: number, e: Expr, look: [number, number], q: boolean, st: FaceStyle) {
  const sx = q ? 0.035 : 0, ex = [cx - 0.052 + sx + (q ? 0.012 : 0), cx + 0.052 + sx], ey = cy + 0.012;
  if (st.beard) beardFront(ctx, cx + sx * 0.6, cy, r, st.beard, cx);
  eyesBrows(ctx, ex, ey, e, look, st);
  if (st.glasses) {
    for (const x of ex) { circ(ctx, x, ey + 0.002, 0.036); ctx.globalAlpha = 0.28; ctx.fillStyle = P.lens; ctx.fill(); ctx.globalAlpha = 1;
      ctx.lineWidth = LW * 0.85; ctx.strokeStyle = P.ink; ctx.stroke(); }
    line(ctx, [ex[0] + 0.036, ey + 0.006, ex[1] - 0.036, ey + 0.006], LW * 0.8);
  }
  const nx = cx + sx * 1.25 + (q ? 0.02 : 0.004);
  if (q) line(ctx, [nx - 0.016, ey + 0.002, nx + 0.024, ey - 0.042, nx + 0.004, ey - 0.046], LW * 1.05);
  else line(ctx, [nx + 0.008, ey + 0.004, nx - 0.012, ey - 0.042, nx + 0.012, ey - 0.046], LW * 1.05);
  const mx = cx + sx, my = cy - 0.1;
  if (st.moustache) {
    const y = cy - 0.064, s = 0.75, k = q ? 0.85 : 1;
    ctx.beginPath(); ctx.moveTo(mx, y + 0.012 * s);
    ctx.bezierCurveTo(mx - 0.03 * s * k, y + 0.03 * s, mx - 0.07 * s * k, y + 0.022 * s, mx - 0.088 * s * k, y + 0.002 * s);
    ctx.bezierCurveTo(mx - 0.07 * s * k, y - 0.018 * s, mx - 0.03 * s * k, y - 0.02 * s, mx, y - 0.006 * s);
    ctx.bezierCurveTo(mx + 0.03 * s, y - 0.02 * s, mx + 0.07 * s, y - 0.018 * s, mx + 0.088 * s, y + 0.002 * s);
    ctx.bezierCurveTo(mx + 0.07 * s, y + 0.022 * s, mx + 0.03 * s, y + 0.03 * s, mx, y + 0.012 * s);
    fs(ctx, st.moustache, true, LW * 0.8);
  }
  mouth(ctx, mx, st.moustache ? my - 0.004 : my + 0.018, e, st.mouth ?? '#6b5545');
}

/** profile head facing +x; returns nothing. hair/hat drawn by the caller. */
function faceSide(ctx: C, cy: number, e: Expr, st: FaceStyle) {
  ctx.beginPath();
  ctx.moveTo(0.02, cy + 0.155);
  ctx.bezierCurveTo(-0.17, cy + 0.16, -0.19, cy - 0.15, 0.0, cy - 0.158);
  ctx.bezierCurveTo(0.1, cy - 0.158, 0.135, cy - 0.1, 0.14, cy - 0.04);
  ctx.lineTo(0.205, cy - 0.005); ctx.lineTo(0.142, cy + 0.03);
  ctx.bezierCurveTo(0.14, cy + 0.12, 0.1, cy + 0.155, 0.02, cy + 0.155);
  fs(ctx, st.skin);
  if (st.beard) {
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(-0.07, cy + 0.03); ctx.quadraticCurveTo(-0.02, cy - 0.06, 0.06, cy - 0.055); ctx.lineTo(0.2, cy - 0.06); ctx.lineTo(0.2, cy - 0.3);
    ctx.lineTo(-0.2, cy - 0.3); ctx.closePath(); ctx.fillStyle = st.beard; ctx.fill(); ctx.restore();
    // re-stroke the profile over the beard
    ctx.beginPath(); ctx.moveTo(0.02, cy + 0.155); ctx.bezierCurveTo(-0.17, cy + 0.16, -0.19, cy - 0.15, 0.0, cy - 0.158);
    ctx.bezierCurveTo(0.1, cy - 0.158, 0.135, cy - 0.1, 0.14, cy - 0.04); ctx.lineTo(0.205, cy - 0.005); ctx.lineTo(0.142, cy + 0.03);
    ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
  }
  ell(ctx, -0.055, cy, 0.024, 0.036); fs(ctx, st.skin, true, LW * 0.85);
  const bw = LW * 1.2 * ((st.brow ?? 1.25) / 1.25);
  if (e === 'shocked') { circ(ctx, 0.075, cy + 0.03, 0.026); fs(ctx, P.button, true, LW * 0.8); dot(ctx, 0.08, cy + 0.03, 0.011);
    line(ctx, [0.04, cy + 0.085, 0.11, cy + 0.088], bw); ell(ctx, 0.112, cy - 0.105, 0.014, 0.022); ctx.fillStyle = P.ink; ctx.fill(); }
  else {
    dot(ctx, 0.078, cy + 0.026, 0.016);
    if (e === 'bored') line(ctx, [0.058, cy + 0.034, 0.1, cy + 0.034], LW * 1.05);
    if (e === 'uneasy') line(ctx, [0.04, cy + 0.062, 0.11, cy + 0.08], bw);
    else if (e === 'insistent' || e === 'suspicious') line(ctx, [0.04, cy + 0.078, 0.11, cy + 0.058], bw);
    else if (e === 'puzzled' || e === 'skeptical') curve(ctx, 0.04, cy + 0.07, 0.075, cy + 0.095, 0.11, cy + 0.074, bw);
    else line(ctx, [0.035, cy + 0.068, 0.112, cy + 0.068], bw);
  }
  if (st.glasses) { circ(ctx, 0.082, cy + 0.028, 0.034); ctx.lineWidth = LW * 0.85; ctx.strokeStyle = P.ink; ctx.stroke();
    line(ctx, [0.048, cy + 0.035, -0.04, cy + 0.02], LW * 0.8); }
  if (st.moustache) { ctx.beginPath(); ctx.moveTo(0.07, cy - 0.052); ctx.bezierCurveTo(0.1, cy - 0.036, 0.145, cy - 0.042, 0.158, cy - 0.054);
    ctx.bezierCurveTo(0.145, cy - 0.076, 0.09, cy - 0.076, 0.07, cy - 0.052); fs(ctx, st.moustache, true, LW * 0.8); }
  if (e !== 'shocked') line(ctx, [0.1, cy - 0.09, 0.135, cy - 0.09], LW * 0.9, st.beard ? P.ink : (st.mouth ?? '#6b5545'));
}

// ---------------------------------------------------------------- hats and hair
function fedora(ctx: C, cx: number, by: number, view: View) {
  const side = view === 'side', cw = side ? 0.14 : 0.13, top = by + 0.17;
  ell(ctx, cx + (side ? 0.02 : 0), by, side ? 0.25 : 0.235, 0.04); fs(ctx, P.fedora);           // brim behind the crown
  ctx.beginPath(); ctx.moveTo(cx - cw, by + 0.01);
  ctx.bezierCurveTo(cx - cw - 0.005, top - 0.02, cx - cw * 0.55, top + 0.012, cx - cw * 0.25, top);
  ctx.quadraticCurveTo(cx, top - 0.035, cx + cw * 0.25, top);                                  // the pinched dent on top
  ctx.bezierCurveTo(cx + cw * 0.55, top + 0.012, cx + cw + 0.005, top - 0.02, cx + cw, by + 0.01);
  fs(ctx, P.fedora);
  ctx.beginPath(); ctx.rect(cx - cw + 0.005, by + 0.012, cw * 2 - 0.01, 0.042); ctx.fillStyle = P.fedoraBand; ctx.fill();
  line(ctx, [cx - cw + 0.003, by + 0.055, cx + cw - 0.003, by + 0.055], LW * 0.75);
  // front lip of the brim, dipping a little in front
  ctx.beginPath(); ctx.moveTo(cx - (side ? 0.23 : 0.235), by); ctx.quadraticCurveTo(cx + (side ? 0.12 : 0), by - 0.07, cx + (side ? 0.27 : 0.235), by - (side ? 0.012 : 0));
  ctx.quadraticCurveTo(cx + (side ? 0.12 : 0), by - 0.035, cx - (side ? 0.23 : 0.235), by); fs(ctx, P.fedora, true, LW * 0.9);
}

function peakedCap(ctx: C, cx: number, by: number, view: View, cap: string, visor: string, badge: string | null) {
  const side = view === 'side', back = view === 'back';
  const bw = side ? 0.15 : 0.16, tw = side ? 0.2 : 0.215, top = by + 0.17;
  // crown: wider at the top (the stiff 1950s cap), then the band
  ctx.beginPath(); ctx.moveTo(cx - bw, by); ctx.lineTo(cx - tw, top - 0.03); ctx.quadraticCurveTo(cx, top + 0.03, cx + tw + (side ? 0.02 : 0), top - 0.03);
  ctx.lineTo(cx + bw, by); fs(ctx, cap);
  rrect(ctx, cx - bw, by - 0.004, bw * 2, 0.06, 0.01); fs(ctx, cap, true, LW * 0.9);
  line(ctx, [cx - bw + 0.01, by + 0.045, cx + bw - 0.01, by + 0.045], LW * 0.6, P.ink);
  if (back) return;
  if (badge) { const bx = cx + (view === 'threeq' ? 0.04 : 0) + (side ? 0.1 : 0); circ(ctx, bx, by + 0.1, 0.028); fs(ctx, badge, true, LW * 0.7); }
  // visor
  ctx.beginPath();
  if (side) { ctx.moveTo(cx + 0.06, by + 0.005); ctx.quadraticCurveTo(cx + 0.2, by + 0.01, cx + 0.26, by - 0.035); ctx.quadraticCurveTo(cx + 0.18, by - 0.045, cx + 0.06, by - 0.02); }
  else { const o = view === 'threeq' ? 0.03 : 0; ctx.moveTo(cx - 0.15 + o, by + 0.004); ctx.quadraticCurveTo(cx + o, by - 0.02, cx + 0.15 + o, by + 0.004);
    ctx.quadraticCurveTo(cx + o, by - 0.075, cx - 0.15 + o, by + 0.004); }
  fs(ctx, visor, true, LW * 0.9);
}

/** short side-parted hair for the detective (and under the officer's cap at the back) */
function hairFront(ctx: C, cx: number, cy: number, r: number, col: string, q: boolean) {
  ctx.beginPath();
  ctx.moveTo(cx - r - 0.008, cy + 0.02);
  ctx.bezierCurveTo(cx - r - 0.02, cy + r + 0.06, cx + r + 0.02, cy + r + 0.06, cx + r + 0.008, cy + 0.02);
  ctx.lineTo(cx + r - 0.02, cy + 0.07);
  ctx.quadraticCurveTo(cx + (q ? 0.06 : 0.02), cy + 0.11, cx - 0.04 + (q ? 0.03 : 0), cy + 0.1);  // fringe swept from the part
  ctx.quadraticCurveTo(cx - r + 0.02, cy + 0.11, cx - r + 0.01, cy + 0.06);
  fs(ctx, col);
  line(ctx, [cx - 0.045 + (q ? 0.03 : 0), cy + 0.105, cx - 0.06 + (q ? 0.03 : 0), cy + 0.15], LW * 0.6, P.slate);
}

// ---------------------------------------------------------------- the generic body
type Spec = {
  coat: string; coatShade: string; trousers: string; shoe: string; skin: string;
  w: number; hipX: number; hem: number; shoulder: number; neck: number; head: number; headR: number; armL: number; armW: number; legW: number;
  flare: number;                                         // how much the hem flares past the shoulders (trench coat)
  hands?: string;                                        // white gloves
  front: (ctx: C, ox: number, q: boolean) => void;       // lapels, buttons, tie, belt ...
  headF: (ctx: C, p: Pose, q: boolean) => void;          // face + hair/hat, front / 3q
  headS: (ctx: C, p: Pose) => void;                      // profile
  headB: (ctx: C) => void;                               // back of the head
};
export type Pose = {
  view: View; flip: boolean; expr: Expr; look: [number, number];
  walk: number; phase: number; headTilt: number; bob: number;
  armL: number; armR: number;                            // extra arm swing (radians, + raises the arm outward/forward)
  propL: Prop; propR: Prop;                              // what each hand holds (L = the figure's own left = screen-right in front view)
  shrug: number;
};
export const T0: Pose = {view: 'front', flip: false, expr: 'calm', look: [0, 0], walk: 0, phase: 0, headTilt: 0, bob: 0,
  armL: 0, armR: 0, propL: 'none', propR: 'none', shrug: 0};

function body(ctx: C, s: Spec, p: Pose) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.save();
  if (p.flip) ctx.scale(-1, 1);
  ctx.translate(0, p.bob);
  const sw = Math.sin(p.phase * Math.PI * 2) * p.walk;
  const handFill = s.hands ?? s.skin;

  if (p.view === 'side') {
    const leg = 0.42 * sw;
    // far arm (figure's left) behind the body
    const farA = 0.14 - 0.38 * sw + p.armL;
    const [fx, fy] = tube(ctx, 0.03, s.shoulder, s.armL, s.armW * 0.9, farA, s.coatShade);
    circ(ctx, fx, fy, 0.05); fs(ctx, handFill);
    prop(ctx, p.propL, fx, fy, farA);
    for (const sgn of [-1, 1]) {
      ctx.save(); ctx.translate(0, s.hem + 0.02); ctx.rotate(sgn * leg);
      const L = s.hem + 0.02;
      rrect(ctx, -s.legW / 2, -L + 0.11, s.legW, L - 0.08, 0.03); fs(ctx, s.trousers);
      ctx.beginPath(); ctx.moveTo(-0.075, -L); ctx.lineTo(0.12, -L); ctx.quadraticCurveTo(0.142, -L + 0.115, 0.05, -L + 0.132); ctx.lineTo(-0.075, -L + 0.132); fs(ctx, s.shoe);
      ctx.restore();
    }
    const hw = 0.12 + s.flare * 0.4;
    ctx.beginPath(); ctx.moveTo(-0.12, s.shoulder + 0.07); ctx.lineTo(0.105, s.shoulder + 0.07); ctx.lineTo(hw + 0.01, s.hem);
    ctx.quadraticCurveTo(0, s.hem - 0.03, -hw - 0.01, s.hem); fs(ctx, s.coat);
    line(ctx, [0.08, s.shoulder + 0.06, 0.1, s.hem + 0.25], LW * 0.9);
    rrect(ctx, -0.035, s.neck - 0.005, 0.07, 0.05, 0.01); fs(ctx, s.skin, true, LW * 0.8);
    const nearA = 0.38 * sw + p.armR;
    const [nx, ny] = tube(ctx, 0.0, s.shoulder, s.armL, s.armW, nearA, s.coat);
    circ(ctx, nx, ny, 0.052); fs(ctx, handFill);
    prop(ctx, p.propR, nx, ny, nearA);
    ctx.save(); ctx.translate(-0.02, s.neck); ctx.rotate(p.headTilt); ctx.translate(0.02, -s.neck);
    s.headS(ctx, p);
    ctx.restore(); ctx.restore();
    return;
  }

  const q = p.view === 'threeq', back = p.view === 'back';
  const w = q ? s.w * 0.93 : s.w, hipX = q ? s.hipX * 0.8 : s.hipX;
  const legLift = (k: number) => Math.max(0, Math.sin(p.phase * Math.PI * 2 + (k > 0 ? Math.PI : 0))) * 0.045 * p.walk;
  const sh = s.shoulder + p.shrug * 0.04;
  // figure's left arm is screen-right in front/3q, screen-left from the back
  const Ls = back ? -1 : 1;
  const aL = Ls * (0.06 + p.shrug * 0.6) + Ls * p.armL, aR = -Ls * (0.06 + p.shrug * 0.6) - Ls * p.armR;
  if (q) {   // far arm (left) behind the torso in 3q
    const [hx, hy] = tube(ctx, w - 0.04, sh, s.armL, s.armW * 0.85, 0.03 + p.armL * 0.9 + p.shrug * 0.5, s.coatShade);
    circ(ctx, hx, hy, 0.05); fs(ctx, handFill); prop(ctx, p.propL, hx, hy, 0.03 + p.armL * 0.9);
  }
  for (const k of [-1, 1]) {
    const lift = legLift(k), x = k * hipX;
    rrect(ctx, x - s.legW / 2, 0.11 + lift, s.legW, s.hem + 0.02 - 0.08, 0.02); fs(ctx, s.trousers);
    rrect(ctx, x - 0.092 + (q ? 0.02 : 0), lift, 0.184, 0.132, 0.04); fs(ctx, s.shoe);
  }
  const hw = w + 0.016 + s.flare;
  ctx.beginPath();
  ctx.moveTo(-w, sh + 0.055); ctx.quadraticCurveTo(0, sh + 0.085, w, sh + 0.055);
  ctx.lineTo(hw, s.hem); ctx.quadraticCurveTo(0, s.hem - 0.045, -hw, s.hem); fs(ctx, s.coat);
  if (!back) s.front(ctx, q ? 0.05 : 0, q);
  else line(ctx, [0, sh + 0.06, 0, s.hem + 0.01], LW * 0.8);
  rrect(ctx, -0.042, s.neck - 0.012, 0.084, 0.06, 0.01); fs(ctx, s.skin, true, LW * 0.8);
  // right arm (screen-left in front)
  const rx = -Ls * (w - 0.03);
  const [ax, ay] = tube(ctx, rx, sh, s.armL, s.armW, q ? -0.06 - p.armR - p.shrug * 0.6 : aR, s.coat);
  circ(ctx, ax, ay, 0.052); fs(ctx, handFill); prop(ctx, p.propR, ax, ay, q ? -0.06 - p.armR : aR);
  if (!q) {
    const [hx, hy] = tube(ctx, Ls * (w - 0.03), sh, s.armL, s.armW, aL, s.coat);
    circ(ctx, hx, hy, 0.052); fs(ctx, handFill); prop(ctx, p.propL, hx, hy, aL);
  }
  ctx.save(); ctx.translate(0, s.neck); ctx.rotate(p.headTilt); ctx.translate(0, -s.neck);
  if (back) s.headB(ctx); else s.headF(ctx, p, q);
  ctx.restore(); ctx.restore();
}

const headBase = (ctx: C, cy: number, r: number, skin: string, q: boolean) => {
  circ(ctx, q ? -r : -r - 0.014, cy, 0.036); fs(ctx, skin);
  if (!q) { circ(ctx, r + 0.014, cy, 0.036); fs(ctx, skin); }
  ell(ctx, 0, cy, r, r * 0.995); fs(ctx, skin);
};
const headBackHair = (ctx: C, cy: number, r: number, skin: string, hair: string) => {
  circ(ctx, -r - 0.012, cy, 0.036); fs(ctx, skin); circ(ctx, r + 0.012, cy, 0.036); fs(ctx, skin);
  ell(ctx, 0, cy, r, r); fs(ctx, skin);
  ctx.save(); ell(ctx, 0, cy, r - LW * 0.5, r - LW * 0.5); ctx.clip();
  ctx.beginPath(); ctx.moveTo(-0.2, cy - 0.085); ctx.quadraticCurveTo(0, cy - 0.125, 0.2, cy - 0.085); ctx.lineTo(0.2, cy + 0.2); ctx.lineTo(-0.2, cy + 0.2);
  ctx.closePath(); ctx.fillStyle = hair; ctx.fill(); ctx.restore();
  curve(ctx, -0.15, cy - 0.075, 0, cy - 0.118, 0.15, cy - 0.075, LW * 0.8);
  ell(ctx, 0, cy, r, r); ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
};

// ---------------------------------------------------------------- the traveller
const TR = {shoulder: 1.17, neck: 1.24, head: 1.441, headR: 0.158};
const tFace: FaceStyle = {skin: P.tSkin, beard: P.tBeard, moustache: P.tBeard, mouth: '#E9D8C4'};
const TRAVELLER: Spec = {
  coat: P.suit, coatShade: P.suitShade, trousers: P.suitTrousers, shoe: P.shoe, skin: P.tSkin,
  w: 0.21, hipX: 0.08, hem: 0.5, shoulder: TR.shoulder, neck: TR.neck, head: TR.head, headR: TR.headR, armL: 0.585, armW: 0.12, legW: 0.138, flare: 0,
  front: (ctx, ox) => {
    // shirt V, tie, lapels, two buttons, breast pocket square line
    ctx.beginPath(); ctx.moveTo(ox - 0.07, TR.shoulder + 0.07); ctx.lineTo(ox + 0.07, TR.shoulder + 0.07); ctx.lineTo(ox, 0.86); fs(ctx, P.shirt, true, LW * 0.85);
    ctx.beginPath(); ctx.moveTo(ox - 0.02, TR.shoulder + 0.055); ctx.lineTo(ox + 0.02, TR.shoulder + 0.055); ctx.lineTo(ox + 0.03, 0.94); ctx.lineTo(ox, 0.9); ctx.lineTo(ox - 0.03, 0.94);
    fs(ctx, P.tie, true, LW * 0.8);
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ox + sgn * 0.07, TR.shoulder + 0.07); ctx.lineTo(ox + sgn * 0.12, TR.shoulder + 0.01);
      ctx.lineTo(ox + sgn * 0.085, 1.0); ctx.lineTo(ox + sgn * 0.005, 0.84); fs(ctx, P.suitShade, true, LW * 0.85); }
    line(ctx, [ox, 0.84, ox, 0.52], LW * 0.8);
    for (const by of [0.78, 0.66]) dot(ctx, ox + 0.025, by, 0.014, P.ink);
    line(ctx, [ox + 0.1, 1.01, ox + 0.17, 1.01], LW * 0.8);
  },
  headF: (ctx, p, q) => { headBase(ctx, TR.head, TR.headR, P.tSkin, q); faceFront(ctx, 0, TR.head, TR.headR, p.expr, p.look, q, tFace);
    ell(ctx, 0, TR.head, TR.headR, TR.headR * 0.995); ctx.lineWidth = LW; ctx.strokeStyle = P.ink; ctx.stroke();
    fedora(ctx, q ? 0.01 : 0, TR.head + 0.13, p.view); },
  headS: (ctx, p) => { faceSide(ctx, TR.head, p.expr, tFace); fedora(ctx, 0.0, TR.head + 0.13, 'side'); },
  headB: (ctx) => { headBackHair(ctx, TR.head, TR.headR, P.tSkin, P.tBeard); fedora(ctx, 0, TR.head + 0.13, 'back'); },
};
/** the man from Taured, mid-30s, conventional-looking: fedora, short dark beard, taupe suit, red tie. */
export const drawTraveller = (ctx: C, p: Pose) => body(ctx, TRAVELLER, p);

// ---------------------------------------------------------------- the customs officer
const oFace: FaceStyle = {skin: P.oSkin, glasses: true, brow: 1.4};
const OFFICER: Spec = {
  coat: P.oJacket, coatShade: P.oJacketShade, trousers: P.oTrousers, shoe: P.shoe, skin: P.oSkin,
  w: 0.205, hipX: 0.078, hem: 0.52, shoulder: 1.15, neck: 1.22, head: 1.42, headR: 0.155, armL: 0.575, armW: 0.118, legW: 0.136, flare: 0,
  front: (ctx, ox) => {
    ctx.beginPath(); ctx.moveTo(ox - 0.06, 1.22); ctx.lineTo(ox + 0.06, 1.22); ctx.lineTo(ox, 1.1); fs(ctx, P.shirt, true, LW * 0.8);
    ctx.beginPath(); ctx.moveTo(ox - 0.016, 1.205); ctx.lineTo(ox + 0.016, 1.205); ctx.lineTo(ox, 1.1); fs(ctx, P.ink, true, 0);
    line(ctx, [ox, 1.1, ox, 0.53], LW * 0.8);
    for (const by of [1.03, 0.9, 0.77, 0.64]) dot(ctx, ox + 0.026, by, 0.015, P.badge);
    for (const sgn of [-1, 1]) { rrect(ctx, ox + sgn * 0.12 - 0.045, 0.94, 0.09, 0.07, 0.01); fs(ctx, P.oJacketShade, true, LW * 0.7); }   // breast pockets
    rrect(ctx, -0.205, 1.13, 0.06, 0.035, 0.008); fs(ctx, P.badge, true, LW * 0.6);                                          // shoulder board
  },
  headF: (ctx, p, q) => { headBase(ctx, 1.42, 0.155, P.oSkin, q); faceFront(ctx, 0, 1.42, 0.155, p.expr, p.look, q, oFace);
    peakedCap(ctx, q ? 0.01 : 0, 1.42 + 0.1, p.view, P.oCap, P.oVisor, P.badge); },
  headS: (ctx, p) => { faceSide(ctx, 1.42, p.expr, oFace); peakedCap(ctx, 0.0, 1.42 + 0.1, 'side', P.oCap, P.oVisor, P.badge); },
  headB: (ctx) => { headBackHair(ctx, 1.42, 0.155, P.oSkin, P.oHair); peakedCap(ctx, 0, 1.42 + 0.1, 'back', P.oCap, P.oVisor, null); },
};
/** customs officer at Haneda: peaked cap, round glasses, navy uniform. Holds the stamp or the passport. */
export const drawOfficer = (ctx: C, p: Pose) => body(ctx, OFFICER, p);

// ---------------------------------------------------------------- the two guards
export type Build = 'tall' | 'stout';
const guardSpec = (b: Build): Spec => {
  const tall = b === 'tall';
  const sh = tall ? 1.26 : 1.1, hr = tall ? 0.15 : 0.165, head = sh + 0.27 + hr - 0.158;
  const face: FaceStyle = {skin: P.gSkin, moustache: tall ? P.oHair : undefined, brow: tall ? 1.15 : 1.45};
  return {
    coat: P.gTunic, coatShade: P.gTunicShade, trousers: P.gTrousers, shoe: P.shoe, skin: P.gSkin, hands: P.glove,
    w: tall ? 0.19 : 0.25, hipX: tall ? 0.072 : 0.095, hem: tall ? 0.56 : 0.48, shoulder: sh, neck: sh + 0.07, head, headR: hr,
    armL: tall ? 0.62 : 0.54, armW: tall ? 0.11 : 0.135, legW: tall ? 0.13 : 0.15, flare: tall ? 0 : 0.03,
    front: (ctx, ox) => {
      const bw = tall ? 0.19 : 0.27;
      rrect(ctx, -bw, (tall ? 0.6 : 0.56), bw * 2, 0.06, 0.01); fs(ctx, P.belt, true, LW * 0.8);     // belt
      rrect(ctx, ox - 0.035, (tall ? 0.6 : 0.56), 0.07, 0.06, 0.01); fs(ctx, P.badge, true, LW * 0.7);  // buckle
      line(ctx, [ox, sh + 0.06, ox, (tall ? 0.66 : 0.62)], LW * 0.8);
      for (const by of tall ? [1.12, 0.98, 0.84, 0.72] : [0.98, 0.86, 0.74]) dot(ctx, ox + 0.025, by, 0.014, P.badge);
      ctx.beginPath(); ctx.moveTo(ox - 0.075, sh + 0.075); ctx.lineTo(ox + 0.075, sh + 0.075); ctx.lineTo(ox, sh - 0.02); fs(ctx, P.gTunicShade, true, LW * 0.8);   // high collar
    },
    headF: (ctx, p, q) => { headBase(ctx, head, hr, P.gSkin, q); faceFront(ctx, 0, head, hr, p.expr, p.look, q, face);
      peakedCap(ctx, q ? 0.01 : 0, head + hr * 0.63, p.view, P.gCap, P.gVisor, P.badge); },
    headS: (ctx, p) => { ctx.save(); ctx.translate(0, head); ctx.scale(hr / 0.158, hr / 0.158); ctx.translate(0, -head);
      faceSide(ctx, head, p.expr, face); ctx.restore(); peakedCap(ctx, 0, head + hr * 0.63, 'side', P.gCap, P.gVisor, P.badge); },
    headB: (ctx) => { headBackHair(ctx, head, hr, P.gSkin, P.oHair); peakedCap(ctx, 0, head + hr * 0.63, 'back', P.gCap, P.gVisor, null); },
  };
};
const GUARDS = {tall: guardSpec('tall'), stout: guardSpec('stout')};
/** the hotel guards: 'tall' (thin, small moustache) and 'stout' (round). Bored at the door, alarmed at the empty room. */
export const drawGuard = (ctx: C, b: Build, p: Pose) => body(ctx, GUARDS[b], p);

// ---------------------------------------------------------------- the detective
const dFace: FaceStyle = {skin: P.dSkin, brow: 1.6};
const DH = 1.45;
const DETECTIVE: Spec = {
  coat: P.trench, coatShade: P.trenchShade, trousers: P.dTrousers, shoe: P.shoe, skin: P.dSkin,
  w: 0.22, hipX: 0.08, hem: 0.34, shoulder: 1.18, neck: 1.25, head: DH, headR: 0.156, armL: 0.6, armW: 0.128, legW: 0.136, flare: 0.04,
  front: (ctx, ox) => {
    // turned-up collar, double-breasted buttons, belt with buckle
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ox + sgn * 0.02, 1.2); ctx.lineTo(ox + sgn * 0.12, 1.3); ctx.lineTo(ox + sgn * 0.15, 1.17);
      ctx.lineTo(ox + sgn * 0.09, 1.02); fs(ctx, P.trenchShade, true, LW * 0.85); }
    ctx.beginPath(); ctx.moveTo(ox - 0.02, 1.2); ctx.lineTo(ox + 0.02, 1.2); ctx.lineTo(ox + 0.06, 1.04); ctx.lineTo(ox - 0.06, 1.04); fs(ctx, P.ink, true, 0);
    line(ctx, [ox + 0.06, 1.04, ox + 0.06, 0.36], LW * 0.8);
    for (const by of [0.98, 0.84]) { dot(ctx, ox - 0.03, by, 0.014); dot(ctx, ox + 0.1, by, 0.014); }
    const hw = 0.25;
    ctx.beginPath(); ctx.moveTo(-hw, 0.74); ctx.lineTo(hw, 0.74); ctx.lineTo(hw + 0.004, 0.68); ctx.lineTo(-hw - 0.004, 0.68); fs(ctx, P.trenchBelt, true, LW * 0.8);
    rrect(ctx, ox - 0.04, 0.665, 0.08, 0.09, 0.012); ctx.lineWidth = LW * 1.1; ctx.strokeStyle = P.ink; ctx.stroke();
  },
  headF: (ctx, p, q) => { headBase(ctx, DH, 0.156, P.dSkin, q); faceFront(ctx, 0, DH, 0.156, p.expr, p.look, q, dFace);
    hairFront(ctx, q ? 0.012 : 0, DH, 0.156, P.dHair, q); },
  headS: (ctx, p) => { faceSide(ctx, DH, p.expr, dFace);
    ctx.beginPath(); ctx.moveTo(0.1, DH + 0.105); ctx.bezierCurveTo(0.06, DH + 0.2, -0.17, DH + 0.2, -0.165, DH + 0.02);
    ctx.lineTo(-0.1, DH + 0.03); ctx.quadraticCurveTo(-0.03, DH + 0.12, 0.1, DH + 0.105); fs(ctx, P.dHair); },
  headB: (ctx) => { headBackHair(ctx, DH, 0.156, P.dSkin, P.dHair); },
};
/** the police file: plain-clothes detective, trench coat, no hat. A generic figure, not a likeness of any real officer. */
export const drawDetective = (ctx: C, p: Pose) => body(ctx, DETECTIVE, p);
