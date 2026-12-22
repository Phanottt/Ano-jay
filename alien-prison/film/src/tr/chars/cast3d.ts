// The Taured cast as solid 3D figures in the Boot Crumb look (the kit's "vol" style): the traveller, the customs officer,
// the two hotel guards (tall, stout) and the detective. Same build as the kit's people3d.ts (lathe bodies, capsule limbs,
// toon shading with smooth normals, one ink id per part, a face decal canvas redrawn with ~4 px lines), dressed from the
// Taured cast sheet (CAST.md, draw2d.ts). Nothing on the cast is amber. No likeness of any real person.
// Local frame (three.js): y up, facing +z, origin between the feet. Arm index 0 = the figure's LEFT (+x), 1 = RIGHT (-x).
import * as THREE from 'three';
import {contactShadow} from '../fx';
import {ink, newId, toon, U, type ToonOpts} from '../materials';
import {P, hex} from '../palette';
import type {Expr} from './draw2d';
import {D} from '../palette';

/** the shade tone of a palette colour: darker and a touch bluer (the night's shadow side) */
export const shadeOf = (c: string) => {
  const [r, g, b] = hex(c), f = (v: number) => Math.round(Math.min(255, Math.max(0, v * 255))).toString(16).padStart(2, '0');
  return '#' + f(r * 0.7) + f(g * 0.72) + f(b * 0.8);
};

// ------------------------------------------------------------------ geometry helpers (all smooth-normal)
const sph = (r: number, sx = 1, sy = 1, sz = 1, w = 20, h = 14) => { const g = new THREE.SphereGeometry(r, w, h); g.scale(sx, sy, sz); return g; };
/** a limb hanging down from its pivot: a capsule from 0 to -len */
const limb = (len: number, r: number) => { const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 5, 12); g.translate(0, -len / 2, 0); return g; };
/** a turned body from a (radius, height) profile, flattened front to back */
const lathe = (prof: [number, number][], zScale: number, segs = 28) => {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), segs); g.scale(1, 1, zScale); g.computeVertexNormals(); return g;
};
/** radius of a lathe profile at height y */
export const profR = (prof: [number, number][], y: number) => {
  for (let i = 1; i < prof.length; i++) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
    if ((y - y0) * (y - y1) <= 0 && y0 !== y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); }
  return prof[prof.length - 1][0];
};
/** a flat 2D shape (x, y) bent onto the front of a lathe body (so a waistcoat or an apron hugs the coat) */
function onFront(shape: THREE.Shape, prof: [number, number][], zScale: number, lift = 0.004, seg = 24) {
  const g = new THREE.ShapeGeometry(shape, seg);
  // subdivide by re-tessellating densely enough: ShapeGeometry keeps the outline points, so add a grid of interior points
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), r = profR(prof, y);
    pos.setZ(i, Math.sqrt(Math.max(r * r - x * x, 0.0001)) * zScale + lift);
  }
  g.computeVertexNormals();
  return g;
}
/** a flat polygon, triangulated exactly and then split until no edge is longer than maxLen, so it can be bent onto a curved body */
function gridShape(pts: [number, number][], maxLen = 0.03) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g0 = new THREE.ShapeGeometry(sh).toNonIndexed();
  let tri: number[][] = []; const a = g0.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i += 3) tri.push([a.getX(i), a.getY(i), a.getX(i + 1), a.getY(i + 1), a.getX(i + 2), a.getY(i + 2)]);
  for (let pass = 0; pass < 12; pass++) {
    const out: number[][] = []; let split = false;
    for (const t of tri) {
      const e = [0, 1, 2].map((k) => Math.hypot(t[k * 2] - t[((k + 1) % 3) * 2], t[k * 2 + 1] - t[((k + 1) % 3) * 2 + 1]));
      const k = e.indexOf(Math.max(...e));
      if (e[k] <= maxLen) { out.push(t); continue; }
      split = true;
      const i0 = k, i1 = (k + 1) % 3, i2 = (k + 2) % 3, mx = (t[i0 * 2] + t[i1 * 2]) / 2, my = (t[i0 * 2 + 1] + t[i1 * 2 + 1]) / 2;
      out.push([t[i0 * 2], t[i0 * 2 + 1], mx, my, t[i2 * 2], t[i2 * 2 + 1]], [mx, my, t[i1 * 2], t[i1 * 2 + 1], t[i2 * 2], t[i2 * 2 + 1]]);
    }
    tri = out; if (!split) break;
  }
  const v: number[] = []; for (const t of tri) v.push(t[0], t[1], 0, t[2], t[3], 0, t[4], t[5], 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}
/** (old grid version, unused) */
function gridShapeOld(pts: [number, number][], step = 0.03) {
  // polygon -> triangles of a fine grid clipped to the polygon (point-in-polygon on cell centres)
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const inside = (x: number, y: number) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const v: number[] = [];
  for (let x = x0; x < x1 - 1e-6; x += step) for (let y = y0; y < y1 - 1e-6; y += step) {
    const xa = x, xb = Math.min(x + step, x1), ya = y, yb = Math.min(y + step, y1);
    if (!inside((xa + xb) / 2, (ya + yb) / 2)) continue;
    v.push(xa, ya, 0, xb, ya, 0, xb, yb, 0, xa, ya, 0, xb, yb, 0, xa, yb, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}
function bend(g: THREE.BufferGeometry, prof: [number, number][], zScale: number, lift = 0.004) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), r = profR(prof, y);
    pos.setZ(i, Math.sqrt(Math.max(r * r - x * x, 0.0001)) * zScale + lift); }
  g.computeVertexNormals(); return g;
}
void onFront; void gridShapeOld;
/** a head: an ellipsoid whose lower half can narrow towards the chin (taper 0 = plain ellipsoid). Pass phi to make a part of it. */
function headGeo(rx: number, ry: number, rz: number, taper = 0, w = 28, h = 20, phiStart = 0, phiLen = Math.PI * 2, thStart = 0, thLen = Math.PI) {
  const g = new THREE.SphereGeometry(1, w, h, phiStart, phiLen, thStart, thLen); const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = 1 - taper * Math.pow(Math.max(0, -y), 1.6);
    pos.setXYZ(i, pos.getX(i) * k * rx, y * ry, pos.getZ(i) * k * rz); }
  g.computeVertexNormals(); return g;
}

void onFront; void gridShapeOld;

/** a shell over the head between two smooth boundary lines: th0(a)..th1(a) (polar angle from the crown, radians) for each
 *  azimuth a (0 = the face, +-PI = the back of the head), a in [a0, a1]. Same taper as headGeo, so it hugs the skull
 *  everywhere (no z-fight, no seams), and its edges are clean curves (a hairline, a nape, a jaw line). */
function shellGeo(rx: number, ry: number, rz: number, taper: number, th0: (a: number) => number, th1: (a: number) => number, a0 = -Math.PI, a1 = Math.PI, na = 56, nt = 14) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= na; i++) {
    const a = a0 + ((a1 - a0) * i) / na, t0 = th0(a), t1 = th1(a);
    for (let j = 0; j <= nt; j++) {
      const th = t0 + ((t1 - t0) * j) / nt, y = Math.cos(th), k = 1 - taper * Math.pow(Math.max(0, -y), 1.6);
      pos.push(Math.sin(a) * Math.sin(th) * k * rx, y * ry, Math.cos(a) * Math.sin(th) * k * rz);
    }
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < nt; j++) { const p = i * (nt + 1) + j, q = p + nt + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const PI = Math.PI;
/** hairline: low at the nape, up over the ears, a sideburn in front of each ear, high at the brow */
const hairline = (front: number, ear: number, back: number, burn: number) => (a: number) => {
  const u = (1 - Math.cos(a)) / 2;   // 0 face .. 1 back
  return PI * (front + (back - front) * Math.pow(u, 0.9) + (ear - (front + (back - front) * Math.pow(0.5, 0.9))) * Math.exp(-(((Math.abs(a) - PI / 2) / 0.5) ** 2)) + burn * Math.exp(-(((Math.abs(a) - 1.2) / 0.16) ** 2)));
};

// ------------------------------------------------------------------ pose
export type Prop = 'none' | 'briefcase' | 'passport' | 'stamp' | 'checks' | 'notebook' | 'finger' | 'shovel' | 'squeegee' | 'plug' | 'carrot' | 'stones' | 'panelP' | 'plastic' | 'pole';
export type Arm = [number, number, number];    // shoulder pitch (- = forward/up), shoulder out (+ = away from body), elbow bend (+)
export type Pose3 = {
  walk: number; phase: number; bob: number; lean: number; twist: number; sit: number; shrug: number; squat?: number;
  armL: Arm; armR: Arm; head: [number, number, number];   // yaw, pitch (+ = down), tilt
  expr: Expr; look: [number, number]; propL: Prop; propR: Prop; propOpen?: number;
};
export const POSE0: Pose3 = {walk: 0, phase: 0, bob: 0, lean: 0, twist: 0, sit: 0, shrug: 0, armL: [0, 0.1, 0.15], armR: [0, 0.1, 0.15], head: [0, 0, 0],
  expr: 'calm', look: [0, 0], propL: 'none', propR: 'none'};
export const pose = (p: Partial<Pose3>): Pose3 => ({...POSE0, ...p});

type Kind = 'traveller' | 'officer' | 'guardTall' | 'guardStout' | 'detective' | 'teller' | 'builder' | 'labguard';
type Spec = {
  kind: Kind; skin: string; coat: string; coatShade?: string; trousers: string; shoe: string; hair: string;
  hipY: number; shY: number; neckY: number; headY: number; headR: [number, number, number]; taper: number;
  body: [number, number][]; bodyZ: number; armR: number; legR: number; upper: number; fore: number; thigh: number; shin: number; legX: number; shX: number;
  hand: string; t1?: number;
};

// ------------------------------------------------------------------ the face decal
class Face {
  canvas = document.createElement('canvas'); ctx = this.canvas.getContext('2d')!; tex: THREE.CanvasTexture; mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  key = ''; S = 0.22;
  constructor(public kind: Kind, rx: number, ry: number, rz: number, taper: number, proud = 1.006, N = 1024) {
    this.canvas.width = this.canvas.height = N;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.anisotropy = 4; this.tex.colorSpace = THREE.NoColorSpace;
    const g = headGeo(rx * proud, ry * proud, rz * proud, taper, 40, 30, 0, Math.PI);
    const pos = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + this.S) / (2 * this.S), (pos.getY(i) + this.S) / (2 * this.S));
    this.mat = toon({lit: '#FFFFFF', shade: '#D2C8C6', smooth: true, map: this.tex, cutout: true, t1: -0.3, charLit: true});
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.userData.ink = 'none';
  }
  draw(expr: Expr, look: [number, number], lw: number) {
    const key = `${expr}|${look[0].toFixed(2)}|${look[1].toFixed(2)}|${lw.toFixed(4)}`;
    if (key === this.key) return; this.key = key;
    const c = this.ctx, N = this.canvas.width, k = N / (2 * this.S);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
    c.setTransform(k, 0, 0, -k, this.S * k, this.S * k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const INK = P.ink;
    const L = (pts: number[], w = lw, col: string = INK) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const dot = (x: number, y: number, r: number, col: string = INK) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
    const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = lw, col: string = INK) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const brow = (x0: number, y0: number, x1: number, y1: number, w: number, col: string = INK, bow = 0) => {
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n, mx = (x0 + x1) / 2 + nx * bow, my = (y0 + y1) / 2 + ny * bow;
      c.beginPath(); c.moveTo(x0 + nx * w / 2, y0 + ny * w / 2); c.quadraticCurveTo(mx + nx * w * 0.4, my + ny * w * 0.4, x1 + nx * w * 0.18, y1 + ny * w * 0.18);
      c.lineTo(x1 - nx * w * 0.18, y1 - ny * w * 0.18); c.quadraticCurveTo(mx - nx * w * 0.4, my - ny * w * 0.4, x0 - nx * w / 2, y0 - ny * w / 2); c.closePath(); c.fillStyle = col; c.fill(); };
    const eye = (x: number, y: number, r: number) => { dot(x, y, r); dot(x - r * 0.32, y + r * 0.36, r * 0.3, '#FFFFFF'); };
    const eyeW = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = P.button; c.fill(); c.lineWidth = lw * 0.85; c.strokeStyle = INK; c.stroke(); };
    const openMouth = (y: number, rx: number, ry: number) => { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
      c.save(); c.clip(); c.beginPath(); c.ellipse(0, y - ry * 0.7, rx * 0.6, ry * 0.4, 0, 0, Math.PI * 2); c.fillStyle = '#8E3E40'; c.fill(); c.restore(); };
    const lx = look[0] * 0.012, ly = look[1] * 0.018;
    const kind = this.kind;
    // per-kind layout: eye height/spacing, brow weight, mouth height, line tone for creases
    const lay = {traveller: {ey: 0.018, ex: 0.05, bw: 2.0, my: -0.085, cr: '#B08868'}, officer: {ey: 0.018, ex: 0.054, bw: 1.4, my: -0.08, cr: '#B08868'},
      guardTall: {ey: 0.02, ex: 0.046, bw: 2.3, my: -0.09, cr: '#A88060'}, guardStout: {ey: 0.026, ex: 0.058, bw: 2.0, my: -0.07, cr: '#B88A68'},
      builder: {ey: 0.02, ex: 0.052, bw: 1.9, my: -0.08, cr: '#C98A6A'}, detective: {ey: 0.02, ex: 0.05, bw: 2.4, my: -0.085, cr: '#A88060'}, teller: {ey: 0.02, ex: 0.05, bw: 1.8, my: -0.085, cr: '#B08868'},
      labguard: {ey: 0.02, ex: 0.052, bw: 1.6, my: -0.075, cr: '#C98A6A'}}[kind];
    const {ey, ex, bw, my, cr} = lay;
    const xs = [-ex, ex];
    // creases and cheeks (who they are)
    if (kind === 'guardStout') for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.09, -0.03, 0.032, 0.022, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(214,120,100,0.45)'; c.fill(); }
    if (kind === 'detective') { for (let i = 0; i < 22; i++) { const a = i * 2.39996, r = 0.03 + (i % 6) * 0.012; dot(Math.cos(a) * r * 1.6, -0.1 + Math.sin(a) * r * 0.5, 0.0024, 'rgba(60,64,72,0.45)'); }
      for (const s of [-1, 1]) L([s * 0.028, -0.025, s * 0.05, -0.06], lw * 0.55, cr); }
    if (kind === 'officer') curve(-0.04, 0.085, 0, 0.09, 0.04, 0.085, lw * 0.5, cr);
    if (kind === 'builder') { c.beginPath(); c.ellipse(0, -0.036, 0.03, 0.022, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(214,92,72,0.55)'; c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.1, -0.03, 0.026, 0.018, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(224,110,90,0.35)'; c.fill(); } }
    for (const s of [-1, 1]) curve(s * 0.028, -0.034, s * 0.034, -0.044, s * 0.022, -0.048, lw * 0.6, cr);  // nose wings
    // eyes
    const shocked = expr === 'shocked';
    if (shocked) { for (const x of xs) { eyeW(x, ey + 0.004, 0.026); eye(x + lx * 0.4, ey + 0.004 + ly * 0.4, 0.01); } }
    else {
      for (const x of xs) eye(x + lx, ey + ly, kind === 'guardStout' ? 0.013 : 0.0145);
      if (expr === 'bored') for (const s of [-1, 1]) { const x = xs[(s + 1) / 2]; c.beginPath(); c.moveTo(x - 0.02, ey + 0.004); c.lineTo(x + 0.02, ey + 0.004); c.lineTo(x + 0.02, ey + 0.03); c.lineTo(x - 0.02, ey + 0.03); c.closePath();
        c.fillStyle = kind === 'guardStout' ? '#E0BB95' : '#E0BB95'; c.fill(); L([x - 0.02, ey + 0.004, x + 0.02, ey + 0.004], lw * 0.9); }
      // (no smile creases: the film is a mystery, nobody looks friendly)
      if (kind === 'teller') for (const x of xs) { c.beginPath(); c.arc(x, ey, 0.03, 0, Math.PI * 2); c.lineWidth = lw * 0.55; c.strokeStyle = INK; c.stroke(); }
      if (expr === 'suspicious' || expr === 'skeptical') for (const s of [-1, 1]) { const x = xs[(s + 1) / 2]; L([x - 0.02, ey + 0.012, x + 0.02, ey + 0.012], lw * 0.9); }
    }
    // brows by expression
    const B = (s: number, yIn: number, yOut: number, bow = 0) => { const x0 = s * (ex - 0.022), x1 = s * (ex + 0.034); brow(x0, yIn, x1, yOut, lw * bw, kind === 'traveller' || kind === 'detective' || kind === 'officer' ? P.oHair : INK, bow); };
    const by = ey + 0.04;
    switch (expr) {
      case 'sad': B(-1, by + 0.016, by - 0.012, -0.004); B(1, by + 0.016, by - 0.012, -0.004); break;
      case 'shocked': B(-1, by + 0.022, by + 0.014, 0.006); B(1, by + 0.022, by + 0.014, 0.006); break;
      case 'insistent': case 'suspicious': B(-1, by - 0.008, by + 0.012); B(1, by - 0.008, by + 0.012); break;
      case 'uneasy': B(-1, by + 0.012, by - 0.006); B(1, by + 0.012, by - 0.006); break;
      case 'puzzled': B(-1, by, by + 0.002); B(1, by + 0.012, by + 0.026, 0.006); break;
      case 'skeptical': B(-1, by - 0.006, by + 0.004); B(1, by + 0.014, by + 0.03, 0.008); break;
      case 'bored': B(-1, by - 0.002, by - 0.004); B(1, by - 0.002, by - 0.004); break;
      default: B(-1, by - 0.006, by + 0.006); B(1, by - 0.006, by + 0.006);   // heavy, level-to-low brows: wary, never friendly
    }
    // mouth by expression (the traveller's sits on his beard: drawn light-on-dark)
    const mc = kind === 'traveller' ? '#E9D3BC' : INK, mw = lw * 0.95;
    if (kind === 'labguard' && (expr === 'smile' || expr === 'calm' || expr === 'sad')) {
      for (const q of [-1, 1]) { c.beginPath(); c.ellipse(q * 0.095, -0.04, 0.026, 0.017, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(224,110,90,0.32)'; c.fill(); }
      if (expr === 'smile') curve(-0.045, my + 0.012, 0, my - 0.03, 0.045, my + 0.012, mw * 1.15, mc);
      else if (expr === 'sad') curve(-0.032, my - 0.016, 0, my + 0.012, 0.032, my - 0.016, mw * 1.1, mc);
      else curve(-0.028, my + 0.002, 0, my - 0.009, 0.028, my + 0.002, mw, mc);
      this.tex.needsUpdate = true; return;
    }
    switch (expr) {
      case 'smile': case 'calm':
        if (kind === 'builder') { if (expr === 'smile') { curve(-0.05, my + 0.014, 0, my - 0.034, 0.05, my + 0.014, mw * 1.15, mc); L([-0.05, my + 0.014, -0.058, my + 0.026], mw * 0.8, mc); L([0.05, my + 0.014, 0.058, my + 0.026], mw * 0.8, mc); }
          else curve(-0.026, my, 0, my - 0.006, 0.026, my, mw, mc); break; }
        curve(-0.022, my - 0.004, 0, my + 0.003, 0.022, my - 0.004, mw, mc); break;   // a tight, slightly turned-down mouth
      case 'insistent': c.beginPath(); c.roundRect(-0.022, my - 0.012, 0.044, 0.018, 0.008); c.fillStyle = kind === 'traveller' ? '#2A1E18' : INK; c.fill(); break;
      case 'shocked': openMouth(my - 0.004, 0.014, 0.02); break;
      case 'uneasy': c.beginPath(); c.moveTo(-0.026, my); c.quadraticCurveTo(-0.013, my + 0.01, 0, my); c.quadraticCurveTo(0.013, my - 0.01, 0.026, my); c.lineWidth = mw; c.strokeStyle = mc; c.stroke(); break;
      case 'puzzled': L([-0.022, my - 0.004, 0.022, my + 0.006], mw, mc); break;
      case 'skeptical': curve(-0.022, my - 0.002, 0.004, my + 0.002, 0.024, my - 0.007, mw, mc); break;   // pressed, one corner down: no smirk
      default: L([-0.018, my, 0.018, my], mw, mc);
    }
  }
}

// ------------------------------------------------------------------ the figure
export class Person3D {
  root = new THREE.Group(); body = new THREE.Group(); pelvis = new THREE.Group(); torso = new THREE.Group(); neck = new THREE.Group(); head = new THREE.Group();
  hip: THREE.Group[] = []; knee: THREE.Group[] = []; sh: THREE.Group[] = []; el: THREE.Group[] = []; hand: THREE.Group[] = [];
  props: Record<string, THREE.Group>[] = [{}, {}];
  shadow: ReturnType<typeof contactShadow>; mats: THREE.ShaderMaterial[] = []; face: Face;
  uLit = {value: 1}; uWarm = {value: new THREE.Vector3()}; uWarmK = {value: 0}; zone = 0;
  passLeaf: THREE.Group | null = null;
  constructor(public s: Spec) {
    this.shadow = contactShadow(0.42, 0.2);
    this.root.add(this.body); this.body.add(this.pelvis);
    const cs = s.coatShade ?? shadeOf(s.coat);
    // legs
    for (const k of [1, -1]) {
      const hip = new THREE.Group(); hip.position.set(k * s.legX, s.hipY, 0); this.pelvis.add(hip);
      this.part(hip, limb(s.thigh - 0.01, s.legR), s.trousers);
      const knee = new THREE.Group(); knee.position.set(0, -s.thigh, 0); hip.add(knee);
      this.part(knee, limb(s.shin - 0.04, s.legR * 0.94), s.trousers);
      const sg = sph(1, s.legR * 1.12, s.legR * 0.9, s.legR * 1.95); sg.translate(0, -s.shin + 0.005, s.legR * 0.55); this.part(knee, sg, s.shoe);
      this.hip.push(hip); this.knee.push(knee);
    }
    this.pelvis.add(this.torso);
    this.part(this.torso, lathe(s.body, s.bodyZ), s.coat, {shade: cs});
    this.neck.position.set(0, s.neckY, 0); this.torso.add(this.neck);
    const ng = new THREE.CylinderGeometry(0.045, 0.05, 0.12, 12); ng.translate(0, 0.03, 0); this.part(this.neck, ng, s.skin);
    this.head.position.set(0, s.headY - s.neckY, 0); this.neck.add(this.head);
    const [rx, ry, rz] = s.headR, headId = newId();
    this.part(this.head, headGeo(rx, ry, rz, s.taper), s.skin, {t1: -0.3}, 'line', headId);
    for (const q of [-1, 1]) { const e = sph(0.04, 0.5, 1, 0.8, 10, 8); e.translate(q * (rx + 0.004), -0.008, -0.01); this.part(this.head, e, s.skin); }
    const nose = sph(0.02, 0.85, 1, 1.8, 14, 10); nose.rotateX(0.3); nose.translate(0, -0.022, rz + 0.008); this.part(this.head, nose, s.skin);
    const beard = s.kind === 'traveller';
    this.face = new Face(s.kind, rx, ry, rz, s.taper, beard ? 1.04 : 1.006); this.head.add(this.face.mesh); this.adopt(this.face.mat);
    // arms
    for (const k of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(k * s.shX, s.shY, 0); this.torso.add(sh);
      this.part(sh, limb(s.upper, s.armR), s.coat, {shade: cs});
      this.part(sh, sph(s.armR * 1.22, 1, 1, 1, 16, 12), s.coat, {shade: cs});               // the shoulder joint
      const el = new THREE.Group(); el.position.set(0, -s.upper, 0); sh.add(el);
      this.part(el, limb(s.fore, s.armR * 0.92), s.coat, {shade: cs});
      this.part(el, sph(s.armR * 1.04, 1, 1, 1, 14, 10), s.coat, {shade: cs});               // the elbow joint
      const cuff = new THREE.CylinderGeometry(s.armR * 1.12, s.armR * 1.06, 0.055, 14); cuff.translate(0, -s.fore + 0.012, 0); this.part(el, cuff, shadeOf(s.coat));   // cuff tucked over the wrist
      const hand = new THREE.Group(); hand.position.set(0, -s.fore - 0.045, 0); el.add(hand);
      this.part(hand, sph(0.05, 1, 1.08, 0.88, 14, 10), s.hand);
      this.sh.push(sh); this.el.push(el); this.hand.push(hand);
    }
    this.dress();
    this.buildProps();
  }
  part(parent: THREE.Object3D, g: THREE.BufferGeometry, lit: string, o: Partial<ToonOpts> = {}, role: 'line' | 'crease' | 'occlude' = 'line', id?: number) {
    const mat = toon({lit, shade: o.shade ?? shadeOf(lit), smooth: true, t1: this.s.t1 ?? 0.12, charLit: !o.emissive, ...o});
    if (mat.defines.CHARLIT !== undefined) { mat.uniforms.uCharLit = this.uLit; mat.uniforms.uCharWarm = this.uWarm; mat.uniforms.uCharWarmK = this.uWarmK; }
    this.mats.push(mat);
    const mesh = ink(new THREE.Mesh(g, mat), role, id ?? newId()); mesh.frustumCulled = false; parent.add(mesh);
    return mesh;
  }
  adopt(mat: THREE.ShaderMaterial) { mat.uniforms.uCharLit = this.uLit; mat.uniforms.uCharWarm = this.uWarm; mat.uniforms.uCharWarmK = this.uWarmK; this.mats.push(mat); }
  /** clothes, hats and faces that make each one who they are */
  dress() {
    const s = this.s, [rx, ry, rz] = s.headR, prof = s.body, Zs = s.bodyZ;
    const front = (pts: [number, number][], col: string, lift = 0.004, role: 'line' | 'crease' = 'line') => this.part(this.torso, bend(gridShape(pts, 0.015), prof, Zs, lift), col, {}, role);
    const buttons = (ys: number[], col: string, x = 0) => { for (const by of ys) { const b = sph(0.014, 1, 1, 0.5, 10, 8); b.translate(x, by, profR(prof, by) * Zs + 0.008); this.part(this.torso, b, col); } };
    const top = s.shY + 0.06;
    if (s.kind === 'traveller') {
      // shirt V, tie, lapels; fedora; short beard and moustache
      front([[-0.075, top + 0.01], [0.075, top + 0.01], [0, s.shY - 0.26]], P.shirt, 0.005);
      front([[-0.018, top - 0.02], [0.018, top - 0.02], [0.026, s.shY - 0.3], [0, s.shY - 0.34], [-0.026, s.shY - 0.3]], P.tie, 0.009);
      front([[-0.11, top], [-0.07, top], [-0.004, s.shY - 0.3], [-0.03, s.shY - 0.3]], shadeOf(P.suit), 0.007);
      front([[0.11, top], [0.07, top], [0.004, s.shY - 0.3], [0.03, s.shY - 0.3]], shadeOf(P.suit), 0.007);
      buttons([s.shY - 0.36, s.shY - 0.48], '#3A3530');
      // coat collar turned up round the neck
      for (const q of [-1, 1]) { const c = new THREE.BoxGeometry(0.12, 0.15, 0.028); c.rotateZ(q * 0.28); c.rotateX(-0.22); c.translate(q * 0.088, s.shY + 0.06, 0.06); this.part(this.torso, c, P.suitShade); }
      const cb = new THREE.CylinderGeometry(0.1, 0.12, 0.13, 18, 1, true, Math.PI * 0.62, Math.PI * 1.76); cb.translate(0, s.shY + 0.07, -0.005); this.part(this.torso, cb, P.suitShade, {side: THREE.DoubleSide});
      // breast pocket square
      front([[0.07, s.shY - 0.12], [0.13, s.shY - 0.12], [0.13, s.shY - 0.135], [0.07, s.shY - 0.135]], '#3A3530', 0.008);
      // beard: from the cheek line down round the jaw and under the chin, its back edge running up into the sideburns
      const bd = shellGeo(rx * 1.03, ry * 1.03, rz * 1.03, s.taper, (a) => PI * (0.56 - 0.07 * Math.pow(Math.abs(a) / 1.32, 2)),
        (a) => PI * (0.93 - 0.3 * Math.pow(Math.abs(a) / 1.32, 1.6)), -1.32, 1.32, 40, 10);
      this.part(this.head, bd, P.tBeard, {side: THREE.DoubleSide, t1: -0.2});
      for (const q of [-1, 1]) { const m = sph(0.042, 1, 0.34, 0.42, 14, 10); m.rotateZ(q * -0.25); m.translate(q * 0.032, -0.055, rz * 0.97); this.part(this.head, m, P.tBeard); }
      // short back and sides under the fedora, sideburns down to the beard
      const hair = shellGeo(rx * 1.025, ry * 1.02, rz * 1.025, s.taper, () => 0.0001, hairline(0.3, 0.47, 0.63, 0.1));
      this.part(this.head, hair, P.tBeard, {side: THREE.DoubleSide, t1: -0.3});
      const hat = new THREE.Group(); hat.position.set(0, ry * 0.58, 0.004); hat.rotation.x = 0.1; this.head.add(hat);   // brim pulled low over the eyes
      const crown = lathe([[0, 0], [0.142, 0], [0.14, 0.05], [0.13, 0.1], [0.104, 0.13], [0.05, 0.138], [0.02, 0.126], [0, 0.13]], 0.9, 32);
      this.part(hat, crown, P.fedora);
      const dent = sph(0.07, 1, 0.22, 1.4, 14, 8); dent.translate(0, 0.128, 0); this.part(hat, dent, shadeOf(P.fedora));
      const band = new THREE.CylinderGeometry(0.1435, 0.1435, 0.032, 32, 1, true); band.scale(1, 1, 0.9); band.translate(0, 0.018, 0); this.part(hat, band, P.fedoraBand, {side: THREE.DoubleSide});
      const brim = lathe([[0, -0.003], [0.215, -0.003], [0.236, 0.006], [0.24, 0.014], [0.232, 0.004], [0.214, 0.006], [0, 0.006]], 0.9, 40);
      this.part(hat, brim, P.fedora);
    } else if (s.kind === 'officer' || s.kind === 'guardTall' || s.kind === 'guardStout') {
      const off = s.kind === 'officer';
      const capC = off ? P.oCap : P.gCap, visor = off ? P.oVisor : P.gVisor;
      // stand collar, buttons, pockets, belt
      const col = new THREE.CylinderGeometry(0.075, 0.085, 0.05, 16, 1, true); col.translate(0, s.neckY - 0.005, 0); this.part(this.torso, col, shadeOf(s.coat), {side: THREE.DoubleSide});
      buttons([s.shY - 0.12, s.shY - 0.26, s.shY - 0.4, s.shY - 0.54], off ? P.badge : '#C9D2DC');
      for (const q of [-1, 1]) front([[q * 0.06, s.shY - 0.1], [q * 0.15, s.shY - 0.1], [q * 0.15, s.shY - 0.2], [q * 0.06, s.shY - 0.2]], shadeOf(s.coat), 0.006);
      if (!off) { const belt = new THREE.CylinderGeometry(profR(prof, s.hipY + 0.12) * 1.03, profR(prof, s.hipY + 0.08) * 1.03, 0.06, 28, 1, true); belt.scale(1, 1, Zs); belt.translate(0, s.hipY + 0.1, 0);
        this.part(this.torso, belt, P.belt, {side: THREE.DoubleSide}); const bk = new THREE.BoxGeometry(0.05, 0.045, 0.012); bk.translate(0, s.hipY + 0.1, profR(prof, s.hipY + 0.1) * Zs * 1.03 + 0.006); this.part(this.torso, bk, '#C9D2DC'); }
      if (off) { const bd = sph(0.018, 1, 1, 0.4, 10, 8); bd.translate(0.1, s.shY - 0.07, profR(prof, s.shY - 0.07) * Zs + 0.01); this.part(this.torso, bd, P.badge); }
      // hair under the cap
      const hair = shellGeo(rx * 1.025, ry * 1.02, rz * 1.025, s.taper, () => 0.0001, hairline(0.3, 0.46, 0.61, 0.03));
      this.part(this.head, hair, s.hair, {side: THREE.DoubleSide, t1: -0.3});
      // peaked cap: band, flared crown, top, visor, badge
      const cap = new THREE.Group(); cap.position.set(0, ry * 0.5, 0.0); cap.rotation.x = -0.05; this.head.add(cap);
      this.part(cap, lathe([[0, 0], [rx * 1.04, 0], [rx * 1.05, 0.05], [rx * 1.22, 0.11], [rx * 1.24, 0.125], [rx * 1.1, 0.135], [0, 0.135]], 0.95, 32), capC);
      const band = new THREE.CylinderGeometry(rx * 1.055, rx * 1.05, 0.045, 32, 1, true); band.scale(1, 1, 0.95); band.translate(0, 0.024, 0); this.part(cap, band, shadeOf(capC), {side: THREE.DoubleSide});
      const vis = new THREE.CylinderGeometry(rx * 1.02, rx * 1.02, 0.012, 24, 1, false, -Math.PI * 0.42, Math.PI * 0.84); vis.scale(1, 1, 1.35); vis.rotateX(0.32); vis.translate(0, 0.002, 0.02);
      this.part(cap, vis, visor);
      const badge = sph(0.026, 1, 1, 0.35, 12, 8); badge.translate(0, 0.075, rz * 1.12); this.part(cap, badge, P.badge);
      if (off) { // round glasses (3D rims)
        for (const q of [-1, 1]) { const t = new THREE.TorusGeometry(0.026, 0.0045, 6, 20); t.translate(q * 0.054, 0.018, rz + 0.016); this.part(this.head, t, '#3A4458'); }
        const br = new THREE.CylinderGeometry(0.003, 0.003, 0.03, 5); br.rotateZ(Math.PI / 2); br.translate(0, 0.022, rz + 0.02); this.part(this.head, br, '#3A4458');
      }
      if (s.kind === 'guardTall') for (const q of [-1, 1]) { const m = sph(0.03, 1, 0.3, 0.4, 12, 8); m.rotateZ(q * -0.2); m.translate(q * 0.022, -0.058, rz * 0.95); this.part(this.head, m, P.oHair); }
    } else if (s.kind === 'labguard') {
      // the lab guard ("you"): navy uniform, stand collar, buttons, two pockets, belt, flat cap; the key ring is a separate group
      const col = new THREE.CylinderGeometry(0.078, 0.09, 0.05, 16, 1, true); col.translate(0, s.neckY - 0.008, 0); this.part(this.torso, col, shadeOf(s.coat), {side: THREE.DoubleSide});
      buttons([s.shY - 0.12, s.shY - 0.25, s.shY - 0.38], '#C9D2DC');
      for (const q of [-1, 1]) front([[q * 0.05, s.shY - 0.1], [q * 0.14, s.shY - 0.1], [q * 0.14, s.shY - 0.19], [q * 0.05, s.shY - 0.19]], shadeOf(s.coat), 0.006);
      const by0 = s.hipY + 0.07; const bp: [number, number][] = [[profR(prof, by0) * 1.04, by0], [profR(prof, by0 + 0.06) * 1.04, by0 + 0.06]];
      this.part(this.torso, lathe(bp, Zs * 1.04), '#1B2230', {side: THREE.DoubleSide});
      const bk = new THREE.BoxGeometry(0.075, 0.055, 0.015); bk.translate(0, by0 + 0.03, profR(prof, by0) * Zs * 1.04 + 0.008); this.part(this.torso, bk, '#C9D2DC');
      const hair = shellGeo(rx * 1.03, ry * 1.025, rz * 1.03, s.taper, () => 0.0001, hairline(0.29, 0.46, 0.64, 0.08));
      this.part(this.head, hair, s.hair, {side: THREE.DoubleSide, t1: -0.3});
      const cap = new THREE.Group(); cap.position.set(0, ry * 0.54, 0.0); cap.rotation.x = -0.08; this.head.add(cap);
      this.part(cap, lathe([[0, 0], [rx * 1.05, 0], [rx * 1.08, 0.04], [rx * 1.2, 0.072], [rx * 1.16, 0.094], [rx * 0.7, 0.104], [0, 0.104]], 0.95, 32), '#24395E');
      const vis = new THREE.CylinderGeometry(rx * 1.04, rx * 1.04, 0.012, 24, 1, false, -Math.PI * 0.4, Math.PI * 0.8); vis.scale(1, 1, 1.34); vis.rotateX(0.24); vis.translate(0, 0.004, 0.018);
      this.part(cap, vis, '#141F36');
    } else if (s.kind === 'builder') {
      // the Builder: orange hi-vis vest over a cream shirt, yellow hard hat with round goggles pushed up on it, sunburnt nose
      const y0 = s.hipY + 0.05, y1 = s.shY - 0.03, rr = (y: number) => profR(prof, y) * 1.045;
      const vp: [number, number][] = [[rr(y0), y0]];
      for (const y of prof.map((q) => q[1]).filter((y) => y > y0 + 0.02 && y < y1 - 0.02)) vp.push([rr(y), y]);
      vp.push([rr(y1), y1]);
      this.part(this.torso, lathe(vp, Zs, 32), D.vest, {shade: D.vestShade, side: THREE.DoubleSide});
      for (const yy of [s.hipY + 0.2, s.hipY + 0.31]) { const st = new THREE.CylinderGeometry(rr(yy) * 1.012, rr(yy) * 1.012, 0.045, 32, 1, true); st.scale(1, 1, Zs); st.translate(0, yy, 0); this.part(this.torso, st, '#F4F8FB', {side: THREE.DoubleSide, shade: '#CFE0EE'}); }
      front([[-0.07, top + 0.012], [0.07, top + 0.012], [0, s.shY - 0.22]], D.shirt, 0.03);
      const col = new THREE.CylinderGeometry(0.075, 0.085, 0.05, 16, 1, true); col.translate(0, s.neckY - 0.005, 0); this.part(this.torso, col, D.shirt, {side: THREE.DoubleSide});
      const hairB = shellGeo(rx * 1.025, ry * 1.02, rz * 1.025, s.taper, () => 0.0001, hairline(0.3, 0.47, 0.64, 0.04));
      this.part(this.head, hairB, '#6B4A2E', {side: THREE.DoubleSide, t1: -0.3});
      const hat = new THREE.Group(); hat.position.set(0, ry * 0.40, 0.0); hat.rotation.x = -0.03; this.head.add(hat);   // the brim rests on the forehead
      const hr = 1.07, dome = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(rx * hr, 0.19, rz * hr); this.part(hat, dome, D.hardhat, {shade: D.hatShade});
      const brim = lathe([[0, -0.006], [rx * hr, -0.006], [rx * 1.2, -0.002], [rx * 1.22, 0.008], [rx * hr, 0.012], [0, 0.012]], 1.0, 36); this.part(hat, brim, D.hardhat, {shade: D.hatShade});   // one brim, merged with the dome
      const ridge = new THREE.BoxGeometry(0.03, 0.02, 0.24); ridge.translate(0, 0.185, 0); this.part(hat, ridge, D.hatShade);
      // goggles resting on the front of the dome: a dark strap hugging it and two lenses lying on it
      const zy = (y: number) => Math.sqrt(Math.max(0.0001, 1 - (y / 0.19) ** 2)), gy = 0.095;
      const strap = new THREE.CylinderGeometry(rx * hr * zy(gy + 0.012) + 0.003, rx * hr * zy(gy - 0.012) + 0.003, 0.024, 30, 1, true); strap.scale(1, 1, rz / rx); strap.translate(0, gy, 0); this.part(hat, strap, '#3A2A22', {side: THREE.DoubleSide});
      for (const q of [-1, 1]) { const ang = q * 0.34, rr = rz * hr * zy(gy) * Math.cos(ang) + 0.012;
        const g = new THREE.TorusGeometry(0.03, 0.0065, 8, 20); g.rotateX(0.5); g.rotateY(ang); g.translate(Math.sin(ang) * rx * hr * zy(gy) * 1.0, gy, rr); this.part(hat, g, '#3A2A22');
        const lens = new THREE.CircleGeometry(0.0265, 20); lens.rotateX(0.5); lens.rotateY(ang); lens.translate(Math.sin(ang) * rx * hr * zy(gy), gy, rr + 0.002); this.part(hat, lens, '#CFE6F0', {side: THREE.DoubleSide}, 'crease'); }
    } else {
      // the detective: trench coat collar, belt, buttons (double row), side-parted hair, no hat
      for (const q of [-1, 1]) { const c = new THREE.BoxGeometry(0.11, 0.13, 0.03); c.rotateZ(q * 0.35); c.rotateX(-0.35); c.translate(q * 0.09, s.shY + 0.02, 0.08); this.part(this.torso, c, P.trenchShade); }
      front([[-0.06, top], [0.06, top], [0, s.shY - 0.2]], '#E9EEF2', 0.005);
      front([[-0.016, top - 0.02], [0.016, top - 0.02], [0.022, s.shY - 0.24], [0, s.shY - 0.27], [-0.022, s.shY - 0.24]], '#3E4652', 0.009);
      buttons([s.shY - 0.26, s.shY - 0.4], '#4A525E', -0.06); buttons([s.shY - 0.26, s.shY - 0.4], '#4A525E', 0.06);
      const belt = new THREE.CylinderGeometry(profR(prof, s.hipY + 0.16) * 1.03, profR(prof, s.hipY + 0.12) * 1.03, 0.055, 28, 1, true); belt.scale(1, 1, Zs); belt.translate(0, s.hipY + 0.14, 0);
      this.part(this.torso, belt, P.trenchBelt, {side: THREE.DoubleSide});
      const bk = new THREE.BoxGeometry(0.06, 0.05, 0.012); bk.translate(0, s.hipY + 0.14, profR(prof, s.hipY + 0.14) * Zs * 1.03 + 0.006); this.part(this.torso, bk, '#3E4652');
      const det = s.kind === 'detective';
      const hair = shellGeo(rx * 1.03, ry * 1.035, rz * 1.03, s.taper, () => 0.0001, hairline(det ? 0.24 : 0.27, 0.45, 0.62, 0.04));
      this.part(this.head, hair, s.hair, {side: THREE.DoubleSide, t1: -0.3});
      if (det) { // a side-parted sweep, lying on the shell
        const sw = shellGeo(rx * 1.07, ry * 1.075, rz * 1.07, s.taper, () => 0.0001, (a) => PI * (0.2 + 0.07 * Math.cos(a)), -0.9, 2.4, 30, 8);
        this.part(this.head, sw, s.hair, {side: THREE.DoubleSide, t1: -0.3});
      }
    }
  }
  /** hand props (shown per pose) */
  buildProps() {
    const mk = (i: number, name: string) => { const g = new THREE.Group(); g.visible = false; this.hand[i].add(g); this.props[i][name] = g; return g; };
    for (const i of [0, 1]) {
      // briefcase: hangs below the hand
      const bc = mk(i, 'briefcase');
      const b = new THREE.BoxGeometry(0.42, 0.3, 0.1); b.translate(0, -0.2, 0); this.part(bc, b, P.briefcase, {shade: P.briefcaseShade});
      const hnd = new THREE.TorusGeometry(0.045, 0.012, 6, 14, Math.PI); hnd.translate(0, -0.05, 0); this.part(bc, hnd, P.briefcaseShade);
      for (const q of [-1, 1]) { const c = new THREE.BoxGeometry(0.035, 0.03, 0.11); c.translate(q * 0.13, -0.075, 0); this.part(bc, c, P.clasp); }
      // passport (small maroon booklet)
      const pp = mk(i, 'passport');
      const pg = new THREE.BoxGeometry(0.09, 0.13, 0.012); pg.translate(0, -0.05, 0.03); this.part(pp, pg, P.passport);
      // rubber stamp: a handle knob, a stem and a block
      const st = mk(i, 'stamp');
      const kn = sph(0.035, 1, 0.9, 1, 12, 8); kn.translate(0, 0.0, 0); this.part(st, kn, P.stampWood);
      const stem = new THREE.CylinderGeometry(0.014, 0.018, 0.08, 10); stem.translate(0, -0.06, 0); this.part(st, stem, P.stampWood);
      const blk = new THREE.BoxGeometry(0.11, 0.035, 0.07); blk.translate(0, -0.11, 0); this.part(st, blk, P.stampWood);
      const rub = new THREE.BoxGeometry(0.1, 0.012, 0.06); rub.translate(0, -0.133, 0); this.part(st, rub, P.stampRubber);
      // checks: a thin stack
      const ck = mk(i, 'checks');
      const c = new THREE.BoxGeometry(0.16, 0.006, 0.075); c.translate(0, -0.03, 0.05); this.part(ck, c, '#C3D0C8');
      // pointing finger (index), continuing the forearm
      const fg = mk(i, 'finger');
      const f1 = new THREE.CylinderGeometry(0.0105, 0.0125, 0.085, 10); f1.translate(0, -0.085, 0.012); this.part(fg, f1, this.s.hand);
      const f2 = sph(0.0108, 1, 1, 1, 10, 8); f2.translate(0, -0.127, 0.012); this.part(fg, f2, this.s.hand);
      // notebook
      const nb = mk(i, 'notebook');
      const n = new THREE.BoxGeometry(0.1, 0.14, 0.02); n.translate(0, -0.05, 0.03); this.part(nb, n, P.notebook);
      if (this.s.kind === 'builder') {
        const sv = mk(i, 'shovel');   // held at the grip: the blade is down
        const h = new THREE.CylinderGeometry(0.018, 0.018, 1.25, 8); h.translate(0, -0.12, 0); this.part(sv, h, '#8A6440');
        const gp = new THREE.TorusGeometry(0.05, 0.014, 6, 12, Math.PI); gp.rotateZ(Math.PI); gp.translate(0, 0.52, 0); this.part(sv, gp, '#8A6440');
        const bl = new THREE.BoxGeometry(0.21, 0.3, 0.022); bl.translate(0, -0.9, 0); this.part(sv, bl, D.steel, {shade: D.steelShade});
        const sq = mk(i, 'squeegee');
        const sh2 = new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8); sh2.translate(0, -0.1, 0); this.part(sq, sh2, '#3A2A22');
        const sb = new THREE.BoxGeometry(0.4, 0.035, 0.05); sb.translate(0, -0.25, 0); this.part(sq, sb, D.steelDark);
        const sr = new THREE.BoxGeometry(0.4, 0.02, 0.012); sr.translate(0, -0.27, 0.03); this.part(sq, sr, '#2A1A14');
        const pg = mk(i, 'plug');
        const pb = new THREE.BoxGeometry(0.075, 0.09, 0.06); pb.translate(0, -0.075, 0); this.part(pg, pb, '#E8762B', {shade: '#B8581C'});
        for (const q of [-1, 0, 1]) { const pr = new THREE.CylinderGeometry(0.005, 0.005, 0.07, 6); pr.translate(q * 0.022, -0.155, q === 0 ? 0.012 : -0.008); this.part(pg, pr, '#D8DEE4'); }
        const st2 = mk(i, 'stones');
        for (const q of [-1, 1]) { const g = sph(0.026, 1, 0.8, 0.7, 10, 8); g.translate(q * 0.03, -0.08, 0.03); this.part(st2, g, D.stone); }
        for (const [name, col, gl] of [['carrot', D.carrot, false], ['plastic', D.carrot, true]] as const) {
          const cr = mk(i, name);
          const cg = new THREE.ConeGeometry(0.036, 0.2, 10); cg.translate(0, -0.14, 0.02); this.part(cr, cg, col, {shade: '#B8581C'});
          if (gl) { const gd = new THREE.CircleGeometry(0.012, 4); gd.translate(0.02, -0.1, 0.056); this.part(cr, gd, '#FFFFFF', {emissive: true, side: THREE.DoubleSide}, 'none' as any); }
        }
      }
    }
  }
  addTo(scene: THREE.Object3D) { scene.add(this.root, this.shadow.obj); this.hide(); }
  hide() { this.root.visible = false; this.shadow.obj.visible = false; }
  setZone(zi: number) {
    this.zone = zi;
    for (const m of this.mats) { m.uniforms.uZone.value = zi; m.uniforms.uUseIn.value = zi === 0 ? 0 : 1; m.uniforms.uFogOn.value = zi === 0 ? 1 : 0; }
  }
  light(lamps: {p: THREE.Vector3; r: number; zone: number; k: number}[], warmScale = 0.45) {
    if (!this.root.visible) return;
    const c = new THREE.Vector3(0, 1.1, 0).applyMatrix4(this.root.matrixWorld);
    let lit = (U.uZoneAmb.value as number[])[this.zone], wk = 0;
    for (const L of lamps) {
      if (L.zone !== this.zone || L.k <= 0.001) continue;
      const d = L.p.distanceTo(c), band = (d < L.r * 0.45 ? 1 : d < L.r ? 0.62 : d < L.r * 1.55 ? 0.3 : 0) * L.k;
      lit = Math.max(lit, band); wk = Math.max(wk, band);
    }
    this.uLit.value = Math.max(lit, 0.62); this.uWarm.value.set(...hex(P.amber)); this.uWarmK.value = wk * warmScale;
  }
  faceLW(cam: THREE.PerspectiveCamera, viewH: number) {
    const hp = new THREE.Vector3(); this.head.getWorldPosition(hp);
    const d = Math.max(cam.near, hp.distanceTo(cam.position));
    const pxPerM = (viewH / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / d;
    return Math.min(0.016, Math.max(0.0045, (4 * (viewH / 1920)) / pxPerM));
  }
  /** place (three.js world position, yaw about +y: 0 = facing +z) and pose */
  update(pos: THREE.Vector3, yaw: number, p: Pose3, zone: number, cam: THREE.PerspectiveCamera, viewH: number, shadow = 1) {
    const s = this.s;
    this.root.visible = true; this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0);
    this.shadow.obj.visible = shadow > 0.01; this.shadow.obj.position.set(pos.x, pos.y + 0.012, pos.z); this.shadow.obj.rotation.set(0, yaw, 0);
    this.shadow.mat.uniforms.uA.value = 0.3 * shadow;
    this.setZone(zone);
    // legs: walk cycle, or sitting
    const ph = p.phase * Math.PI * 2, w = p.walk, sqT = (p.squat ?? 0) * 1.15;   // squat: thighs forward, shins stay vertical, feet stay planted
    for (let i = 0; i < 2; i++) {
      const q = ph + i * Math.PI;
      const hx = -w * 0.5 * Math.sin(q), kx = w * 0.85 * Math.max(0, Math.cos(q + 0.5)) ** 1.5;
      this.hip[i].rotation.set(hx * (1 - p.sit) - p.sit * Math.PI * 0.5 - sqT, 0, 0);
      this.knee[i].rotation.set(kx * (1 - p.sit) + p.sit * Math.PI * 0.5 + sqT, 0, 0);
    }
    const seatDrop = p.sit * (s.hipY - 0.47);
    this.body.position.y = w * 0.018 * Math.abs(Math.cos(ph)) - w * 0.012 + p.bob - seatDrop - s.thigh * (1 - Math.cos(sqT));
    this.body.position.z = -p.sit * 0.02 - s.thigh * Math.sin(sqT);
    this.torso.rotation.set(0.04 * w + p.lean, p.twist, 0.02 * Math.sin(ph) * w);
    // squatting poses lean from the hips (not from the feet), so the torso stays joined to the legs
    if (p.squat !== undefined) { const a = 0.04 * w + p.lean; this.torso.position.set(0, s.hipY * (1 - Math.cos(a)), -s.hipY * Math.sin(a)); } else this.torso.position.set(0, 0, 0);
    // arms (natural swing added while walking)
    const sw = Math.sin(ph) * w;
    const arms = [p.armL, p.armR];
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? 1 : -1, a = arms[i];
      const swing = (i === 0 ? 1 : -1) * 0.3 * sw;
      this.sh[i].position.y = s.shY + 0.03 * p.shrug;
      this.sh[i].rotation.set(a[0] + swing, 0, k * (0.08 + a[1]));
      this.el[i].rotation.set(-Math.abs(a[2]), 0, 0);
    }
    this.neck.position.y = s.neckY + 0.02 * p.shrug;
    this.neck.rotation.set(p.head[1], p.head[0], -p.head[2]);
    // props
    for (let i = 0; i < 2; i++) { const want = i === 0 ? p.propL : p.propR; for (const [n, g] of Object.entries(this.props[i])) g.visible = n === want; }
    // keep the briefcase hanging straight down whatever the arm does
    for (let i = 0; i < 2; i++) { const bc = this.props[i].briefcase; if (bc.visible) { this.root.updateMatrixWorld(true); const q = new THREE.Quaternion(); this.hand[i].getWorldQuaternion(q);
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + Math.PI / 2, 0)); bc.quaternion.copy(q.invert().multiply(want)); } }
    this.root.updateMatrixWorld(true);
    this.face.draw(p.expr, p.look, this.faceLW(cam, viewH));
  }
  /** QA / reach solver: how deep (m) any point of either arm (mid upper arm, elbow, mid forearm, wrist, hand) sits inside the
   *  torso (the lathe body, flattened front to back). 0 = the arms are clear of the body: no limb passing through it. */
  armPen() {
    const s = this.s, v = new THREE.Vector3(); let worst = 0;
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.torso.matrixWorld).invert();
    for (let i = 0; i < 2; i++) {
      const pts: [THREE.Object3D, number][] = [[this.sh[i], -s.upper * 0.55], [this.el[i], 0], [this.el[i], -s.fore * 0.33], [this.el[i], -s.fore * 0.66], [this.hand[i], 0]];
      for (const [g, y] of pts) {
        v.set(0, y, 0).applyMatrix4(g.matrixWorld).applyMatrix4(inv);
        if (v.y < s.body[0][1] + 0.02 || v.y > s.shY - 0.02) continue;
        const r = profR(s.body, v.y), k = Math.hypot(v.x / r, v.z / (r * s.bodyZ));
        if (k < 1) worst = Math.max(worst, (1 - k) * r);
      }
    }
    return worst;
  }
  /** world position of a hand (for props that leave the hand) */
  handPos(i: 0 | 1) { const v = new THREE.Vector3(); this.hand[i].getWorldPosition(v); return v; }
}

// ------------------------------------------------------------------ the five
const SUIT: [number, number][] = [[0, 0.46], [0.205, 0.465], [0.218, 0.52], [0.21, 0.75], [0.2, 1.0], [0.208, 1.14], [0.185, 1.21], [0.115, 1.24], [0.045, 1.25], [0, 1.25]];
const TUNIC: [number, number][] = [[0, 0.5], [0.2, 0.505], [0.205, 0.56], [0.198, 0.78], [0.196, 1.0], [0.2, 1.14], [0.18, 1.21], [0.11, 1.24], [0.045, 1.25], [0, 1.25]];
const STOUT: [number, number][] = [[0, 0.48], [0.25, 0.485], [0.272, 0.6], [0.278, 0.8], [0.255, 1.0], [0.228, 1.13], [0.19, 1.2], [0.11, 1.23], [0.045, 1.24], [0, 1.24]];
const TRENCH: [number, number][] = [[0, 0.3], [0.245, 0.305], [0.238, 0.42], [0.215, 0.62], [0.2, 0.8], [0.198, 1.0], [0.206, 1.14], [0.184, 1.21], [0.115, 1.24], [0.045, 1.25], [0, 1.25]];
/** taller, longer-legged figures (the mystery look): legs x1.2, the body above the hips x1.08, arms x1.1; heads unchanged */
export const LEG_K = 1.2, BODY_K = 1.08;
function tall<S extends {hipY: number; shY: number; neckY: number; headY: number; thigh: number; shin: number; upper: number; fore: number; body: [number, number][]}>(s: S, LK = LEG_K, BK = BODY_K): S {
  const h = s.hipY, y = (v: number) => (v <= h ? v * LK : h * LK + (v - h) * BK);
  return {...s, hipY: y(s.hipY), shY: y(s.shY), neckY: y(s.neckY), headY: y(s.headY), thigh: s.thigh * LK, shin: s.shin * LK, upper: s.upper * 1.1, fore: s.fore * 1.1,
    body: s.body.map(([r, v]) => [r, y(v)] as [number, number])};
}
const base = {hipY: 0.5, shY: 1.16, neckY: 1.22, headY: 1.42, taper: 0.12, bodyZ: 0.62, armR: 0.056, legR: 0.066, upper: 0.29, fore: 0.27, thigh: 0.24, shin: 0.26, legX: 0.08, shX: 0.21, shoe: '#1B1F28'};

export const makeTraveller = () => new Person3D(tall({...base, kind: 'traveller', skin: P.tSkin, hand: P.tSkin, coat: P.suit, coatShade: P.suitShade, trousers: P.suitTrousers, hair: P.tBeard,
  headR: [0.15, 0.16, 0.142], body: SUIT, shoe: '#2A2420'}, 1.3, 1.12));   // the tallest in every room
export const makeOfficer = () => new Person3D(tall({...base, kind: 'officer', skin: P.oSkin, hand: P.oSkin, coat: P.oJacket, coatShade: P.oJacketShade, trousers: P.oTrousers, hair: P.oHair,
  headR: [0.148, 0.155, 0.14], taper: 0.05, body: TUNIC}));
export const makeGuardTall = () => new Person3D(tall({...base, kind: 'guardTall', skin: P.gSkin, hand: P.glove, coat: P.gTunic, coatShade: P.gTunicShade, trousers: P.gTrousers, hair: P.oHair,
  hipY: 0.54, shY: 1.24, neckY: 1.3, headY: 1.5, thigh: 0.26, shin: 0.28, upper: 0.31, fore: 0.28, headR: [0.13, 0.165, 0.13], taper: 0.2, body: TUNIC.map(([r, y]) => [r * 0.92, y * 1.065]) as [number, number][]}));
export const makeGuardStout = () => new Person3D(tall({...base, kind: 'guardStout', skin: P.gSkin, hand: P.glove, coat: P.gTunic, coatShade: P.gTunicShade, trousers: P.gTrousers, hair: P.oHair,
  hipY: 0.48, shY: 1.12, neckY: 1.18, headY: 1.37, thigh: 0.23, shin: 0.245, shX: 0.255, legX: 0.1, bodyZ: 0.7, headR: [0.165, 0.152, 0.152], taper: -0.05, body: STOUT, legR: 0.075, armR: 0.062}));
export const makeTeller = () => new Person3D(tall({...base, kind: 'teller', skin: P.oSkin, hand: P.oSkin, coat: '#3C4250', coatShade: '#2C313C', trousers: '#2A2E38', hair: '#8A8C90',
  headR: [0.146, 0.156, 0.14], taper: 0.1, body: TRENCH, shoe: '#22262E'}));
export const makeDetective = () => new Person3D(tall({...base, kind: 'detective', skin: P.dSkin, hand: P.dSkin, coat: P.trench, coatShade: P.trenchShade, trousers: P.dTrousers, hair: P.dHair,
  headR: [0.14, 0.158, 0.138], taper: 0.16, body: TRENCH, shoe: '#22262E'}));

const BUILDER: [number, number][] = [[0, 0.47], [0.23, 0.475], [0.25, 0.58], [0.258, 0.8], [0.245, 1.0], [0.22, 1.13], [0.18, 1.2], [0.11, 1.23], [0.045, 1.24], [0, 1.24]];
/** the Builder ("you"): stocky, orange work vest over a cream shirt, yellow hard hat, goggles pushed up, sunburnt nose, no beard */
export const makeBuilder = () => new Person3D(tall({...base, kind: 'builder', skin: D.bSkin, hand: D.bSkin, coat: D.shirt, coatShade: shadeOf(D.shirt), trousers: D.bTrousers, hair: '#6B4A2E', shoe: D.bBoots,
  hipY: 0.48, shY: 1.12, neckY: 1.18, headY: 1.37, thigh: 0.24, shin: 0.25, shX: 0.25, legX: 0.095, bodyZ: 0.7, headR: [0.158, 0.152, 0.146], taper: 0.06, body: BUILDER, legR: 0.075, armR: 0.062, t1: -0.3}, 1.12, 1.06));

const GUARDB: [number, number][] = [[0, 0.48], [0.21, 0.485], [0.222, 0.56], [0.214, 0.78], [0.222, 0.98], [0.226, 1.1], [0.2, 1.19], [0.12, 1.235], [0.045, 1.245], [0, 1.245]];
/** GUARD ("you"): a round-shouldered young lab guard, 1.75 m, navy uniform, flat cap */
export const makeLabGuard = () => new Person3D(tall({...base, kind: 'labguard', skin: '#F0BC92', hand: '#F0BC92', coat: '#2F4C7A', coatShade: '#22375C', trousers: '#27406A', hair: '#5A3A28', shoe: '#141A26',
  headY: 1.425, headR: [0.156, 0.158, 0.146], taper: 0.1, body: GUARDB, shX: 0.215, legR: 0.07, armR: 0.058, t1: -0.3}));
