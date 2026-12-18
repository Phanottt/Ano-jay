// The cast as real 3D figures (the kit's "vol" idea, in the Tiny Plots look): Andreas, the neighbour man and the neighbour
// woman. Same proportions, colours and faces as the 2D model sheet (draw.ts), but solid: a body keeps ONE heading in the
// world and turns relative to the lens when the camera moves, so an orbit, a crane or a look down never shows a paper card.
// - Toon shading with smooth normals: one clean terminator per part (a 2-tone storybook ball, not facets).
// - Every part has its own ink id, so the 4 px outline pass draws each shape like the drawings (arm over coat, hat over head).
// - Faces: eyes, brows and mouth are drawn into a canvas and wrapped onto the front of the head (a decal), with the line width
//   set from the head's size on screen every frame (always ~4 px, like the drawings). Nose, ears, moustache, beard, hat,
//   cap and headscarf are 3D.
// Local frame (three.js): y up, facing +z, origin between the feet. His LEFT hand (+x) holds the lantern.
import * as THREE from 'three';
import {contactShadow} from '../fx';
import {ink, newId, toon, U, Z, type ToonOpts} from '../materials';
import {P, hex} from '../palette';
import type {APose, Expr, NPose} from './draw';

export type Zone = 'out' | 'kitchen' | 'attic' | 'neigh';
const ZONE = {out: Z.out, kitchen: Z.kitchen, attic: Z.attic, neigh: Z.neigh};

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
const profR = (prof: [number, number][], y: number) => {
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

// each of the three has their own skin tone (all from the sheet's warm range): Andreas weathered, the man ruddy, the woman fair
const MAN_SKIN = '#E6BC98', WOMAN_SKIN = '#EED0B0';
// ------------------------------------------------------------------ the face decal
type FaceKind = 'andreas' | 'man' | 'woman';
/** a canvas painted with the face features (metres, head centre at 0,0, y up), wrapped on the front of the head */
class FaceDecal {
  canvas = document.createElement('canvas'); ctx = this.canvas.getContext('2d')!; tex: THREE.CanvasTexture; mesh: THREE.Mesh;
  key = ''; S = 0.22; mat: THREE.ShaderMaterial;
  constructor(public kind: FaceKind, rx: number, ry: number, rz: number, taper = 0, N = 1024) {
    this.canvas.width = this.canvas.height = N;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.anisotropy = 4; this.tex.colorSpace = THREE.NoColorSpace;
    // front half of the head (same shape, 0.6 % proud of it); uv = planar projection from the front
    const g = headGeo(rx * 1.006, ry * 1.006, rz * 1.006, taper, 40, 30, 0, Math.PI);
    const pos = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + this.S) / (2 * this.S), (pos.getY(i) + this.S) / (2 * this.S));
    this.mat = toon({lit: '#FFFFFF', shade: '#D2C8C6', smooth: true, map: this.tex, cutout: true, t1: -0.3, charLit: true});
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.userData.ink = 'none';
  }
  /** lw: line width in metres; redraws only when something changed */
  draw(expr: Expr, look: [number, number], lw: number, glance = 0) {
    const key = `${expr}|${look[0].toFixed(2)}|${look[1].toFixed(2)}|${lw.toFixed(4)}|${glance.toFixed(2)}`;
    if (key === this.key) return; this.key = key;
    const c = this.ctx, N = this.canvas.width, k = N / (2 * this.S);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
    c.setTransform(k, 0, 0, -k, this.S * k, this.S * k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const L = (pts: number[], w = lw, col: string = P.ink) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const dot = (x: number, y: number, r: number, col: string = P.ink) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
    const eyeW = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = P.button; c.fill(); c.lineWidth = lw * 0.85; c.strokeStyle = P.ink; c.stroke(); };
    const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w = lw, col: string = P.ink) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const lx = look[0] * 0.014, ly = look[1] * 0.022;
    /** a filled brow: a tapered bar from (x0,y0) to (x1,y1), thick w at the inner end (x0) */
    const brow = (x0: number, y0: number, x1: number, y1: number, w: number, col: string = P.ink, bow = 0) => {
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n, mx = (x0 + x1) / 2 + nx * bow, my = (y0 + y1) / 2 + ny * bow;
      c.beginPath(); c.moveTo(x0 + nx * w / 2, y0 + ny * w / 2); c.quadraticCurveTo(mx + nx * w * 0.4, my + ny * w * 0.4, x1 + nx * w * 0.18, y1 + ny * w * 0.18);
      c.lineTo(x1 - nx * w * 0.18, y1 - ny * w * 0.18); c.quadraticCurveTo(mx - nx * w * 0.4, my - ny * w * 0.4, x0 - nx * w / 2, y0 - ny * w / 2);
      c.closePath(); c.fillStyle = col; c.fill(); };
    const openMouth = (y: number, rx: number, ry: number, teeth = true) => { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill();
      if (!teeth) return; c.save(); c.clip(); c.fillStyle = P.button; c.fillRect(-rx, y + ry * 0.45, rx * 2, ry); // a row of top teeth
      c.beginPath(); c.ellipse(0, y - ry * 0.75, rx * 0.6, ry * 0.4, 0, 0, Math.PI * 2); c.fillStyle = '#8E3E40'; c.fill(); c.restore(); }; // and the tongue
    /** a pupil with a catchlight (the small white glint that makes an eye look alive) */
    const eye = (x: number, y: number, r: number) => { dot(x, y, r); dot(x - r * 0.32, y + r * 0.36, r * 0.3, '#FFFFFF'); };
    /** a few soft spots (freckles / age spots), fixed per face so they never crawl */
    const spots = (pts: number[][], col: string) => { for (const [x, y, r] of pts) dot(x, y, r, col); };
    if (this.kind === 'andreas') {
      // ANDREAS, about 60: a long weathered face. Small deep-set eyes under heavy straight brows, bags under the eyes,
      // crow's feet, two forehead lines and cheek lines running down into the big moustache (the mouth hides under it).
      const ex = [-0.05, 0.05], ey = 0.014, wr = '#A27D60', fw = lw * 0.62;
      const scared = expr === 'frightened';
      // age lines (drawn first, so the brows sit on top)
      if (!scared) curve(-0.05, 0.08, 0, 0.087, 0.05, 0.08, fw, wr);
      c.strokeStyle = wr;
      for (const s of [-1, 1]) {
        const x = ex[(s + 1) / 2];
        L([x - 0.018, ey - 0.027, x + 0.002, ey - 0.032, x + 0.02, ey - 0.027], fw, wr); // the bag under the eye
        for (const k of [-1, 0, 1]) L([x + s * 0.034, ey + k * 0.007, x + s * 0.047, ey + k * 0.013], fw, wr); // crow's feet: three short fanning lines
        L([s * 0.03, -0.022, s * 0.056, -0.05, s * 0.07, -0.074], fw, wr); // cheek line into the moustache
        curve(s * 0.03, -0.036, s * 0.036, -0.046, s * 0.024, -0.05, fw, wr); // the nose wing
      }
      // age spots at the temple and forehead, grey stubble on the chin, the chin crease under the hidden mouth
      spots([[-0.092, 0.06, 0.007], [-0.082, 0.074, 0.005], [0.09, 0.066, 0.006]], 'rgba(160,112,80,0.45)');
      for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = 0.018 + (i % 5) * 0.009; dot(Math.cos(a) * r * 1.5, -0.142 + Math.sin(a) * r * 0.5, 0.0028, 'rgba(110,104,98,0.55)'); }
      curve(-0.024, -0.168, 0, -0.176, 0.024, -0.168, fw, wr);
      if (scared) {
        for (const x of ex) { eyeW(x, ey + 0.004, 0.029); eye(x + lx * 0.5, ey + 0.004 + ly * 0.5, 0.011); }
        brow(ex[0] - 0.006, ey + 0.068, ex[0] - 0.045, ey + 0.058, lw * 1.9, P.ink, 0.006); brow(ex[1] + 0.006, ey + 0.068, ex[1] + 0.045, ey + 0.058, lw * 1.9, P.ink, 0.006);
        openMouth(-0.11, 0.019, 0.028);
      } else {
        for (const x of ex) eye(x + lx, ey + ly, 0.0155);
        // heavy upper lids: an old man's hooded eyes
        for (const s of [-1, 1]) { const x = ex[(s + 1) / 2]; curve(x - s * 0.02, ey + 0.016, x, ey + 0.027, x + s * 0.024, ey + 0.012, lw * 0.75); }
        if (expr === 'calm') { brow(ex[0] + 0.024, ey + 0.04, ex[0] - 0.042, ey + 0.038, lw * 2.1); brow(ex[1] - 0.024, ey + 0.04, ex[1] + 0.042, ey + 0.038, lw * 2.1); }
        else if (expr === 'uneasy') { brow(ex[0] + 0.024, ey + 0.05, ex[0] - 0.042, ey + 0.032, lw * 2.1); brow(ex[1] - 0.024, ey + 0.05, ex[1] + 0.042, ey + 0.032, lw * 2.1);
          c.beginPath(); c.moveTo(-0.03, -0.1); c.quadraticCurveTo(-0.015, -0.086, 0, -0.102); c.quadraticCurveTo(0.015, -0.118, 0.03, -0.102); c.lineWidth = lw * 0.95; c.strokeStyle = P.ink; c.stroke(); }
        else { brow(ex[0] + 0.024, ey + 0.04, ex[0] - 0.042, ey + 0.038, lw * 2.1); brow(ex[1] - 0.024, ey + 0.05, ex[1] + 0.042, ey + 0.064, lw * 2.1, P.ink, 0.008); }
      }
    } else if (this.kind === 'man') {
      // THE NEIGHBOUR MAN: a wide round friendly face. Small bright eyes that crinkle when he smiles, bushy grey brows,
      // big ruddy cheeks above the beard (the bulb nose and the beard are 3D), a small mouth in the beard.
      const gx = glance * 0.016, ey = 0.034, ex = [-0.058, 0.058], bc = '#7E776C', cheek = 'rgba(214,120,100,0.55)';
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.092, -0.022, 0.034, 0.024, 0, 0, Math.PI * 2); c.fillStyle = cheek; c.fill(); }
      // freckles over the ruddy cheeks, one weathered forehead line, the lower lip under the mouth
      spots([[-0.104, -0.012, 0.004], [-0.088, -0.03, 0.0035], [-0.076, -0.014, 0.003], [0.1, -0.016, 0.004], [0.084, -0.032, 0.0035], [0.074, -0.012, 0.003]], 'rgba(150,80,60,0.55)');
      curve(-0.06, 0.112, 0, 0.122, 0.06, 0.112, lw * 0.6, '#B07E62');
      curve(-0.014, -0.099, 0, -0.104, 0.014, -0.099, lw * 0.55, '#8A6A58');
      for (const s of [-1, 1]) curve(s * 0.024, -0.034, s * 0.04, -0.048, s * 0.034, -0.062, lw * 0.6, '#B07E62'); // the smile folds beside the nose
      const bushy = (s: number, yIn: number, yOut: number) => { const x0 = s * 0.03, x1 = s * 0.098;
        brow(x0, yIn, x1, yOut, lw * 2.4, bc, 0.01);
        for (let k = 0; k < 3; k++) { const u = 0.2 + k * 0.3, x = x0 + (x1 - x0) * u, y = yIn + (yOut - yIn) * u + 0.012; L([x, y, x + s * 0.012, y + 0.008], lw * 0.7, bc); } };
      if (expr === 'frightened') {
        for (const x of ex) { eyeW(x, ey, 0.026); eye(x, ey, 0.01); }
        bushy(-1, ey + 0.068, ey + 0.058); bushy(1, ey + 0.068, ey + 0.058);
        openMouth(-0.078, 0.016, 0.022);
      } else {
        for (const x of ex) eye(x + gx + lx, ey + ly, 0.0145);
        if (expr === 'calm') { // smiling eyes: a lower lid arc and a crinkle at the outer corner
          for (const s of [-1, 1]) { const x = ex[(s + 1) / 2]; curve(x - 0.02, ey - 0.016, x, ey - 0.028, x + 0.02, ey - 0.016, lw * 0.7); L([x + s * 0.03, ey - 0.004, x + s * 0.042, ey - 0.012], lw * 0.6); }
          bushy(-1, ey + 0.042, ey + 0.05); bushy(1, ey + 0.042, ey + 0.05);
          curve(-0.026, -0.068, 0, -0.088, 0.026, -0.068, lw * 0.9);
        } else if (expr === 'uneasy') {
          bushy(-1, ey + 0.058, ey + 0.036); bushy(1, ey + 0.058, ey + 0.036);
          c.beginPath(); c.moveTo(-0.026, -0.076); c.quadraticCurveTo(-0.013, -0.064, 0, -0.076); c.quadraticCurveTo(0.013, -0.088, 0.026, -0.076); c.lineWidth = lw * 0.85; c.strokeStyle = P.ink; c.stroke();
        } else { bushy(-1, ey + 0.044, ey + 0.046); bushy(1, ey + 0.05, ey + 0.068); openMouth(-0.076, 0.01, 0.011, false); }
      }
    } else {
      // THE NEIGHBOUR WOMAN: a narrow oval face with a pointed chin. Dark hair parted in the middle under the scarf,
      // thin arched brows, eyes with a lid line and a lash flick, rosy cheeks, small rose lips.
      const gx = -glance * 0.016, ey = 0.004, ex = [-0.046, 0.046], hc = '#5B3A2A', lip = '#B4545A';
      c.beginPath(); c.moveTo(-0.11, 0.098); c.lineTo(0.11, 0.098); c.lineTo(0.1, 0.07); c.quadraticCurveTo(0.05, 0.062, 0.006, 0.088);
      c.lineTo(-0.006, 0.088); c.quadraticCurveTo(-0.05, 0.062, -0.1, 0.07); c.closePath(); c.fillStyle = hc; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = P.ink; c.stroke();
      for (const s of [-1, 1]) dot(s * 0.07, -0.038, 0.021, P.blush);
      // light freckles over the nose, the dip above the lip, a beauty mark
      spots([[-0.03, -0.02, 0.003], [-0.02, -0.03, 0.0025], [0.022, -0.028, 0.003], [0.032, -0.018, 0.0025], [-0.008, -0.012, 0.0022]], 'rgba(170,100,80,0.5)');
      L([-0.005, -0.044, -0.004, -0.056], lw * 0.4, '#C49A80'); L([0.005, -0.044, 0.004, -0.056], lw * 0.4, '#C49A80');
      dot(0.05, -0.084, 0.0042, '#6B4632');
      const lid = (x: number, s: number, up = 0) => { curve(x - 0.017, ey + 0.008 + up, x, ey + 0.02 + up, x + 0.017, ey + 0.008 + up, lw * 0.75);
        L([x + s * 0.017, ey + 0.008 + up, x + s * 0.026, ey + 0.016 + up], lw * 0.65); };
      const arch = (s: number, lift: number, inner = 0) => curve(s * 0.022, ey + 0.036 + lift + inner, s * 0.046, ey + 0.05 + lift, s * 0.07, ey + 0.036 + lift, lw * 0.62);
      if (expr === 'frightened') {
        for (const s of [-1, 1]) { const x = ex[(s + 1) / 2]; eyeW(x, ey, 0.024); eye(x, ey, 0.009); L([x + s * 0.02, ey + 0.016, x + s * 0.03, ey + 0.026], lw * 0.65); arch(s, 0.022); }
        c.beginPath(); c.ellipse(0, -0.07, 0.014, 0.02, 0, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = lip; c.stroke();
      } else {
        for (const s of [-1, 1]) { const x = ex[(s + 1) / 2]; eye(x + gx + lx, ey + ly - 0.002, 0.0135); lid(x, s);
          curve(x - 0.014, ey - 0.016, x, ey - 0.021, x + 0.014, ey - 0.016, lw * 0.45, '#A9826C'); // the lower lid
          curve(x - 0.016, ey + 0.026, x, ey + 0.034, x + 0.018, ey + 0.024, lw * 0.45, '#A9826C'); } // the lid crease
        if (expr === 'calm') { arch(-1, 0); arch(1, 0);
          c.beginPath(); c.moveTo(-0.022, -0.064); c.quadraticCurveTo(-0.01, -0.056, 0, -0.06); c.quadraticCurveTo(0.01, -0.056, 0.022, -0.064); c.quadraticCurveTo(0, -0.084, -0.022, -0.064);
          c.fillStyle = lip; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = P.ink; c.stroke();
          curve(-0.018, -0.065, 0, -0.069, 0.018, -0.065, lw * 0.45, '#7E3036'); dot(0.006, -0.073, 0.003, 'rgba(255,220,220,0.8)'); }
        else if (expr === 'uneasy') { arch(-1, 0.004, -0.008); arch(1, 0.004, -0.008);
          c.beginPath(); c.moveTo(-0.024, -0.07); c.quadraticCurveTo(-0.012, -0.058, 0, -0.07); c.quadraticCurveTo(0.012, -0.082, 0.024, -0.07); c.lineWidth = lw * 0.85; c.strokeStyle = lip; c.stroke(); }
        else { arch(-1, 0); arch(1, 0.008);
          c.beginPath(); c.ellipse(0, -0.069, 0.016, 0.006, 0, 0, Math.PI * 2); c.fillStyle = lip; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = P.ink; c.stroke(); }
      }
    }
    this.tex.needsUpdate = true;
  }
}

/** the listening marks (two arcs beside the head), a small card that always faces the lens */
class SoundMarks {
  canvas = document.createElement('canvas'); tex: THREE.CanvasTexture; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial;
  constructor() {
    this.canvas.width = 128; this.canvas.height = 128; const c = this.canvas.getContext('2d')!;
    c.lineCap = 'round';
    for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(96 - i * 22, 64, 28 + i * 14, Math.PI * 0.72, Math.PI * 1.28); c.lineWidth = 7; c.strokeStyle = i ? P.slate : P.ink; c.stroke(); }
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.MeshBasicMaterial({map: this.tex, transparent: true, depthWrite: false});
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), this.mat); this.mesh.userData.ink = 'none'; this.mesh.renderOrder = 6;
  }
}

// ------------------------------------------------------------------ a figure
type Part = {mesh: THREE.Mesh; mat: THREE.ShaderMaterial};
abstract class Figure3D {
  root = new THREE.Group(); body = new THREE.Group(); torso = new THREE.Group(); head = new THREE.Group(); neck = new THREE.Group();
  hip: THREE.Group[] = []; knee: THREE.Group[] = []; sh: THREE.Group[] = []; el: THREE.Group[] = []; hand: THREE.Group[] = [];
  shadow: ReturnType<typeof contactShadow>;
  mats: THREE.ShaderMaterial[] = [];
  face!: FaceDecal;
  headY = 1.44;
  /** one light level per figure (shared by all its materials): set by light() from the frame's lamps */
  uLit = {value: 1}; uWarm = {value: new THREE.Vector3()}; uWarmK = {value: 0}; zone = 0;
  constructor(shadowR: [number, number]) { this.shadow = contactShadow(shadowR[0], shadowR[1]); this.root.add(this.body); }
  /** a part with its own outline id; colours: lit (and an automatic shade) */
  part(parent: THREE.Object3D, g: THREE.BufferGeometry, lit: string, o: Partial<ToonOpts> = {}, role: 'line' | 'crease' | 'occlude' = 'line', id?: number): Part {
    const mat = toon({lit, shade: o.shade ?? shadeOf(lit), smooth: true, t1: 0.12, charLit: !o.emissive, ...o});
    if (mat.defines.CHARLIT !== undefined) { mat.uniforms.uCharLit = this.uLit; mat.uniforms.uCharWarm = this.uWarm; mat.uniforms.uCharWarmK = this.uWarmK; }
    this.mats.push(mat);
    const mesh = ink(new THREE.Mesh(g, mat), role, id ?? newId()); mesh.frustumCulled = false; parent.add(mesh);
    return {mesh, mat};
  }
  /** share the figure's light with a material made elsewhere (the face decal) */
  adopt(mat: THREE.ShaderMaterial) { mat.uniforms.uCharLit = this.uLit; mat.uniforms.uCharWarm = this.uWarm; mat.uniforms.uCharWarmK = this.uWarmK; this.mats.push(mat); }
  addTo(scene: THREE.Object3D) { scene.add(this.root, this.shadow.obj); this.hide(); }
  hide() { this.root.visible = false; this.shadow.obj.visible = false; }
  /** zone: which lamps light it, and whether the night fog touches it */
  setZone(z: Zone) {
    const zi = ZONE[z]; this.zone = zi;
    for (const m of this.mats) { m.uniforms.uZone.value = zi; m.uniforms.uUseIn.value = z === 'out' ? 0 : 1; m.uniforms.uFogOn.value = z === 'out' ? 1 : 0; }
  }
  /** the figure's light from the frame's lamps (same bands as the sets, measured once at the chest, so no ring crosses it) */
  light(lamps: {p: THREE.Vector3; r: number; zone: number; k: number}[], warmScale = 0.45) {
    if (!this.root.visible) return;
    const c = new THREE.Vector3(0, 1.1, 0).applyMatrix4(this.root.matrixWorld);
    let lit = (U.uZoneAmb.value as number[])[this.zone], wk = 0; const warm = new THREE.Vector3(...hex(P.amber));
    for (const L of lamps) {
      if (L.zone !== this.zone || L.k <= 0.001) continue;
      const d = L.p.distanceTo(c), band = (d < L.r * 0.45 ? 1 : d < L.r ? 0.62 : d < L.r * 1.55 ? 0.3 : 0) * L.k;
      lit = Math.max(lit, band); wk = Math.max(wk, band);
    }
    this.uLit.value = lit; this.uWarm.value.copy(warm); this.uWarmK.value = wk * warmScale;
  }
  /** the face line width for this frame: ~4 px at 1920 high, whatever the distance */
  faceLW(cam: THREE.PerspectiveCamera, viewH: number) {
    const hp = new THREE.Vector3(); this.head.getWorldPosition(hp);
    const d = Math.max(cam.near, hp.distanceTo(cam.position));
    const pxPerM = (viewH / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / d;
    return Math.min(0.016, Math.max(0.0045, (4 * (viewH / 1920)) / pxPerM));
  }
  place(pos: THREE.Vector3, yaw: number, shadow = 1) {
    this.root.visible = true; this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0);
    this.shadow.obj.visible = shadow > 0.01; this.shadow.obj.position.set(pos.x, pos.y + 0.012, pos.z); this.shadow.obj.rotation.set(0, yaw, 0);
    this.shadow.mat.uniforms.uA.value = 0.3 * shadow;
  }
  /** legs: a walk cycle (phase in cycles) with knees that bend on the swing */
  walkLegs(walk: number, phase: number, lift = 0.5) {
    const ph = phase * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const q = ph + i * Math.PI;
      this.hip[i].rotation.set(-walk * lift * Math.sin(q), 0, 0);
      this.knee[i].rotation.set(walk * 0.85 * Math.max(0, Math.cos(q + 0.5)) ** 1.5, 0, 0);
    }
    this.body.position.y = walk * 0.018 * Math.abs(Math.cos(ph)) - walk * 0.012;
  }
}

// ------------------------------------------------------------------ Andreas Gruber
const A = {hip: 0.49, shoulder: 1.17, neck: 1.24, head: 1.441, headR: 0.158, upper: 0.29, fore: 0.27, armR: 0.059, legR: 0.068, handR: 0.052};
const JACKET: [number, number][] = [[0.0, 0.47], [0.226, 0.475], [0.233, 0.52], [0.226, 0.75], [0.218, 1.0], [0.216, 1.15], [0.19, 1.215], [0.12, 1.24], [0.045, 1.25], [0.0, 1.25]];
const JZ = 0.6;

export class Andreas3D extends Figure3D {
  lanternG = new THREE.Group(); glass!: Part; lantern: THREE.Vector3 | null = null; marks = new SoundMarks();
  constructor() {
    super([0.42, 0.18]);
    this.headY = A.head;
    // legs and boots
    for (const k of [1, -1]) {
      const hip = new THREE.Group(); hip.position.set(k * 0.083, A.hip, 0); this.body.add(hip);
      this.part(hip, limb(0.22, A.legR), P.trousers);
      const knee = new THREE.Group(); knee.position.set(0, -0.23, 0); hip.add(knee);
      this.part(knee, limb(0.17, A.legR * 0.96), P.trousers);
      const boot = new THREE.Group(); boot.position.set(0, -0.2, 0); knee.add(boot);
      const bg = sph(1, 0.075, 0.062, 0.13); bg.translate(0, -0.005, 0.035);
      this.part(boot, bg, P.shoe);
      this.hip.push(hip); this.knee.push(knee);
    }
    // the jacket (a turned bean), the waistcoat bent onto its front, the shirt's V and three buttons
    this.torso.position.set(0, 0, 0); this.body.add(this.torso);
    this.part(this.torso, lathe(JACKET, JZ), P.jacket);
    const wc = gridShape([[-0.076, 1.226], [0.076, 1.226], [0.054, 0.68], [-0.054, 0.68]], 0.02);
    this.part(this.torso, bend(wc, JACKET, JZ, 0.004), P.waistcoat);
    const v = gridShape([[-0.044, 1.228], [0.044, 1.228], [0, 1.15]], 0.01);
    this.part(this.torso, bend(v, JACKET, JZ, 0.007), P.button, {}, 'line');
    for (const by of [1.038, 0.916, 0.794]) { const b = sph(0.016, 1, 1, 0.5, 10, 8); b.translate(0, by, profR(JACKET, by) * JZ + 0.008); this.part(this.torso, b, P.button); }
    // neck and head
    this.neck.position.set(0, A.neck - 0.02, 0); this.torso.add(this.neck);
    const ng = new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12); ng.translate(0, 0.03, 0); this.part(this.neck, ng, P.skin);
    this.head.position.set(0, A.head - (A.neck - 0.02), 0); this.neck.add(this.head);
    const headId = newId();
    this.part(this.head, headGeo(A.headR, A.headR * 1.05, A.headR * 0.94, 0.12), P.skin, {t1: -0.3}, 'line', headId);
    // grey-brown hair over the back of the skull, under the hat, skin only at the nape
    const hair = headGeo(A.headR * 1.014, A.headR * 1.05 * 1.006, A.headR * 0.954, 0.12, 24, 12, Math.PI, Math.PI, Math.PI * 0.18, Math.PI * 0.5);
    this.part(this.head, hair, '#4F463C', {side: THREE.DoubleSide, t1: -0.3}, 'line', headId);
    for (const s of [-1, 1]) { const e = sph(0.042, 0.5, 1, 0.8, 10, 8); e.translate(s * 0.163, -0.005, -0.01); this.part(this.head, e, P.skin); }
    // the inner ear: a shallow darker bowl inside each ear, outlined
    for (const s of [-1, 1]) { const e = sph(0.042, 0.16, 0.62, 0.48, 10, 8); e.translate(s * 0.18, -0.006, -0.004); this.part(this.head, e, '#C99C7C'); }
    // a long nose (the model sheet's side view): a stretched drop, tipped down
    const nose = sph(0.021, 0.82, 1, 2.1, 14, 10); nose.rotateX(0.32); nose.translate(0, -0.024, A.headR * 0.94 + 0.012); this.part(this.head, nose, P.skin);
    // the moustache: two soft lobes under the nose
    for (const s of [-1, 1]) { const m = sph(0.05, 1, 0.38, 0.42, 14, 10); m.rotateZ(s * -0.22); m.translate(s * 0.04, -0.058, A.headR * 0.86); this.part(this.head, m, P.moustache, {}, 'line'); }
    this.face = new FaceDecal('andreas', A.headR, A.headR * 1.05, A.headR * 0.94, 0.12); this.head.add(this.face.mesh); this.adopt(this.face.mat);
    // the felt hat: domed crown, band, wide brim
    // (model sheet: it sits DOWN on the head, the brim just above the brows; a low rounded crown a little narrower than the
    //  head, a slim band, a brim about 1.4x the head's width)
    const hat = new THREE.Group(); hat.position.set(0, 0.1, 0); this.head.add(hat);
    const crown = lathe([[0.0, 0.0], [0.134, 0.0], [0.132, 0.05], [0.124, 0.096], [0.104, 0.124], [0.06, 0.137], [0.0, 0.14]], 0.93, 32);
    this.part(hat, crown, P.hat);
    const band = new THREE.CylinderGeometry(0.1365, 0.1365, 0.03, 32, 1, true); band.scale(1, 1, 0.93); band.translate(0, 0.017, 0); this.part(hat, band, P.hatBand, {side: THREE.DoubleSide});
    // the brim: a thin disc whose edge turns down a touch (a felt brim, not a plate)
    const brim = lathe([[0.0, -0.003], [0.198, -0.003], [0.218, -0.008], [0.226, -0.01], [0.222, -0.002], [0.2, 0.006], [0.0, 0.006]], 0.9, 40); // counter-clockwise, so both faces point out
    brim.translate(0, -0.002, 0.006); this.part(hat, brim, P.hat);
    // arms: sleeve tubes, round hands
    for (const k of [1, -1]) {
      const s = new THREE.Group(); s.position.set(k * 0.222, A.shoulder, 0); this.torso.add(s);
      this.part(s, limb(A.upper, A.armR), P.jacket);
      const e = new THREE.Group(); e.position.set(0, -A.upper, 0); s.add(e);
      this.part(e, limb(A.fore, A.armR * 0.93), P.jacket);
      const h = new THREE.Group(); h.position.set(0, -A.fore - 0.035, 0); e.add(h);
      this.part(h, sph(A.handR, 1, 1.05, 0.9, 14, 10), P.skin);
      this.sh.push(s); this.el.push(e); this.hand.push(h);
    }
    // the lantern in his left hand: handle, cap, glass (amber, or dark when out), top; it always hangs straight down
    this.hand[0].add(this.lanternG);
    const lid = newId();
    const handle = new THREE.CylinderGeometry(0.004, 0.004, 0.05, 5); handle.translate(0, -0.03, 0); this.part(this.lanternG, handle, P.ink, {}, 'line', lid);
    const cap = new THREE.CylinderGeometry(0.045, 0.058, 0.034, 10); cap.translate(0, -0.072, 0); this.part(this.lanternG, cap, P.hat);
    const gl = new THREE.CylinderGeometry(0.06, 0.06, 0.15, 10); gl.translate(0, -0.164, 0);
    this.glass = this.part(this.lanternG, gl, P.lantern, {emissive: true});
    for (const a of [0, Math.PI / 2]) { const bar = new THREE.BoxGeometry(0.008, 0.15, 0.126); bar.rotateY(a); bar.translate(0, -0.164, 0); this.part(this.lanternG, bar, P.hat); }
    const base = new THREE.CylinderGeometry(0.066, 0.06, 0.024, 10); base.translate(0, -0.25, 0); this.part(this.lanternG, base, P.hat);
    this.root.add(this.marks.mesh);
  }
  addTo(scene: THREE.Object3D) { super.addTo(scene); }
  hide() { super.hide(); this.lantern = null; }
  update(pos: THREE.Vector3, yaw: number, p: APose, zone: Zone, cam: THREE.PerspectiveCamera, viewH: number, shadow = 1) {
    this.place(pos, yaw, shadow);
    this.setZone(zone);
    this.body.position.y = 0;
    const sw = Math.sin(p.phase * Math.PI * 2) * p.walk;
    this.walkLegs(p.walk, p.phase, 0.48);
    this.body.position.y += p.bob;
    // the lantern arm (left, +x): hangs, swings a little on the walk, lifts forward and out to head height
    const L = p.lantern;
    this.sh[0].rotation.set(-L * 1.95 + 0.22 * sw * (1 - L) - p.climb * 2.7, 0, 0.12 + L * 0.38);
    this.el[0].rotation.set(-0.18 - L * 0.55 - p.climb * 0.3, 0, 0);
    // the free arm (right, -x): swings opposite, reaches up and forward to the hook, grips the ladder
    this.sh[1].rotation.set(-0.22 * sw - p.reach * 2.25 - p.climb * 2.45, 0, -0.12 + p.reach * 0.05);
    this.el[1].rotation.set(-0.15 - p.reach * 0.25 - p.climb * 0.5, 0, 0);
    // climbing: one knee up on a rung, the other leg straighter
    if (p.climb > 0.01) {
      this.hip[0].rotation.x = -1.05 * p.climb; this.knee[0].rotation.x = 1.5 * p.climb;
      this.hip[1].rotation.x = -0.35 * p.climb; this.knee[1].rotation.x = 0.5 * p.climb;
    }
    // torso: a slight lean into the walk; head: tilt (listening), turn and lift with the eyes
    this.torso.rotation.set(0.04 * p.walk + 0.12 * p.climb, 0, 0.02 * sw);
    this.neck.rotation.set(-p.look[1] * 0.22, p.look[0] * 0.32, -p.headTilt);
    this.root.updateMatrixWorld(true);
    // the lantern hangs plumb whatever the arm does (gravity)
    const hq = new THREE.Quaternion(); this.hand[0].getWorldQuaternion(hq);
    const up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.lanternG.quaternion.copy(hq.invert().multiply(up));
    const sway = 0.06 * sw * (1 - L);
    this.lanternG.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), sway));
    this.root.updateMatrixWorld(true);
    (this.glass.mat.uniforms.cLit.value as THREE.Vector3).set(...hex(p.lit > 0.5 ? P.lantern : P.glassDark));
    this.lantern = new THREE.Vector3(0, -0.164, 0).applyMatrix4(this.lanternG.matrixWorld);
    // face and listening marks
    this.face.draw(p.expr, p.look, this.faceLW(cam, viewH));
    const mk = this.marks;
    mk.mesh.visible = p.sound > 0.01; mk.mat.opacity = p.sound;
    if (mk.mesh.visible) {
      const hp = new THREE.Vector3(-0.25, 0.02, 0).applyMatrix4(this.head.matrixWorld);
      this.root.worldToLocal(hp); mk.mesh.position.copy(hp);
      mk.mesh.quaternion.copy(this.root.quaternion).invert().multiply(cam.quaternion);
    }
  }
}

// ------------------------------------------------------------------ the neighbours
const MJ: [number, number][] = [[0.0, 0.44], [0.25, 0.445], [0.256, 0.49], [0.25, 0.8], [0.246, 1.1], [0.24, 1.2], [0.2, 1.255], [0.12, 1.275], [0.0, 1.28]];
export class NeighbourMan3D extends Figure3D {
  constructor() {
    super([0.36, 0.16]);
    this.headY = 1.472;
    for (const k of [1, -1]) {
      const hip = new THREE.Group(); hip.position.set(k * 0.085, 0.47, 0); this.body.add(hip);
      this.part(hip, limb(0.34, 0.068), P.manTrousers);
      const knee = new THREE.Group(); knee.position.set(0, -0.36, 0); hip.add(knee);
      const bg = sph(1, 0.08, 0.06, 0.13); bg.translate(0, -0.05, 0.035); this.part(knee, bg, P.brownShoe);
      this.hip.push(hip); this.knee.push(knee);
    }
    this.body.add(this.torso);
    this.part(this.torso, lathe(MJ, 0.62), P.manJacket);
    const btn = new THREE.BoxGeometry(0.008, 0.78, 0.01); btn.translate(0, 0.88, profR(MJ, 0.88) * 0.62 + 0.002); this.part(this.torso, btn, P.ink, {}, 'line');
    this.neck.position.set(0, 1.27, 0); this.torso.add(this.neck);
    const ng = new THREE.CylinderGeometry(0.05, 0.055, 0.1, 12); ng.translate(0, 0.02, 0); this.part(this.neck, ng, MAN_SKIN);
    this.head.position.set(0, 0.2, 0); this.neck.add(this.head);
    const MAN = {rx: 0.18, ry: 0.172, rz: 0.156};
    this.part(this.head, headGeo(MAN.rx, MAN.ry, MAN.rz, -0.06), MAN_SKIN, {t1: -0.3});
    for (const s of [-1, 1]) { const e = sph(0.04, 0.55, 1, 0.8, 10, 8); e.translate(s * 0.176, 0, -0.01); this.part(this.head, e, MAN_SKIN); }
    for (const s of [-1, 1]) { const e = sph(0.04, 0.17, 0.62, 0.48, 10, 8); e.translate(s * 0.194, -0.002, -0.004); this.part(this.head, e, '#C9977A'); }
    // the beard: a shell round the jaw, front and sides, below the cheekbones
    // its top edge is low at the front (the mouth shows above it) and climbs at the sides into sideburns up to the ears
    const beard = new THREE.SphereGeometry(1, 32, 18, -0.25, Math.PI + 0.5, Math.PI * 0.66, Math.PI * 0.3);
    { const bp = beard.getAttribute('position') as THREE.BufferAttribute, yt = Math.cos(Math.PI * 0.66), yb = Math.cos(Math.PI * 0.96);
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), rr = Math.hypot(x, z) || 1;
        const side = Math.pow(1 - Math.max(0, z / rr), 1.4), w = Math.max(0, (y - yb) / (yt - yb)), y2 = Math.min(0.2, y + side * 0.46 * w), k = Math.sqrt(1 - y2 * y2) / rr;
        bp.setXYZ(i, x * k, y2, z * k); }
      beard.computeVertexNormals(); }
    beard.scale(0.19, 0.19, 0.172); beard.translate(0, -0.012, 0);
    this.part(this.head, beard, P.beard, {side: THREE.DoubleSide});
    // a round bulb of a nose, ruddy
    const nose = sph(0.034, 1.05, 0.92, 0.9, 14, 12); nose.translate(0, -0.02, MAN.rz + 0.006); this.part(this.head, nose, '#DE9F86');
    this.face = new FaceDecal('man', MAN.rx, MAN.ry, MAN.rz, -0.06); this.head.add(this.face.mesh); this.adopt(this.face.mat);
    // flat cap: a soft crown tipped forward and a peak
    const cap = new THREE.Group(); cap.position.set(0, 0.07, 0); cap.rotation.x = 0.12; this.head.add(cap);
    this.part(cap, lathe([[0, 0], [0.178, 0], [0.18, 0.05], [0.16, 0.12], [0.1, 0.16], [0, 0.17]], 1.0, 24), P.cap);
    const peak = new THREE.CylinderGeometry(0.13, 0.13, 0.014, 20, 1, false, -Math.PI / 2, Math.PI); peak.scale(1, 1, 0.75); peak.translate(0, 0.012, 0.14);
    this.part(cap, peak, P.cap);
    for (const k of [1, -1]) {
      const s = new THREE.Group(); s.position.set(k * 0.252, 1.21, 0); this.torso.add(s);
      this.part(s, limb(0.3, 0.064), P.manJacket);
      const e = new THREE.Group(); e.position.set(0, -0.3, 0); s.add(e);
      this.part(e, limb(0.26, 0.06), P.manJacket);
      const h = new THREE.Group(); h.position.set(0, -0.3, 0); e.add(h);
      this.part(h, sph(0.058, 1, 1, 0.85, 14, 10), MAN_SKIN);
      this.sh.push(s); this.el.push(e); this.hand.push(h);
    }
  }
  update(pos: THREE.Vector3, yaw: number, p: NPose, zone: Zone, cam: THREE.PerspectiveCamera, viewH: number, shadow = 0.7) {
    this.place(pos, yaw, shadow); this.setZone(zone);
    this.walkLegs(0, 0);
    this.body.position.y = p.bob;
    const s = p.shrug;
    // the shrug: shoulders up, elbows out, forearms forward with the palms up
    this.torso.position.y = 0; this.neck.position.y = 1.27 + 0.03 * s;
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? 1 : -1;
      this.sh[i].position.y = 1.21 + 0.045 * s;
      this.sh[i].rotation.set(-0.1 * s, 0, k * (0.1 + 0.42 * s));
      this.el[i].rotation.set(-1.25 * s - 0.1, 0, -k * 0.35 * s);
    }
    this.neck.rotation.set(0, -0.55 * p.glance, p.headTilt);
    this.root.updateMatrixWorld(true);
    this.face.draw(p.expr, [0, 0], this.faceLW(cam, viewH), p.glance);
  }
}

const DRESS: [number, number][] = [[0.0, 0.06], [0.284, 0.065], [0.27, 0.2], [0.23, 0.55], [0.19, 0.85], [0.165, 1.02], [0.15, 1.08], [0.08, 1.1], [0.0, 1.1]];
const SHAWL: [number, number][] = [[0.205, 0.82], [0.21, 0.9], [0.22, 1.05], [0.215, 1.13], [0.17, 1.175], [0.09, 1.19], [0.0, 1.195]];
export class NeighbourWoman3D extends Figure3D {
  arms = new THREE.Group();
  constructor() {
    super([0.32, 0.15]);
    this.headY = 1.412;
    for (const k of [1, -1]) { const hip = new THREE.Group(); hip.position.set(k * 0.062, 0.1, 0); this.body.add(hip);
      const bg = sph(1, 0.054, 0.048, 0.1); bg.translate(0, -0.05, 0.06); this.part(hip, bg, P.brownShoe); const knee = new THREE.Group(); hip.add(knee); this.hip.push(hip); this.knee.push(knee); }
    this.body.add(this.torso);
    this.part(this.torso, lathe(DRESS, 0.7), P.dress);
    const ap = gridShape([[-0.15, 0.8], [0.15, 0.8], [0.165, 0.17], [-0.165, 0.17]], 0.02);
    this.part(this.torso, bend(ap, DRESS, 0.7, 0.005), P.apron);
    this.torso.add(this.arms);
    this.part(this.arms, lathe(SHAWL, 0.72), P.shawl, {side: THREE.DoubleSide});
    // clasped hands over the apron
    const hands = sph(1, 0.075, 0.036, 0.05); hands.translate(0, 0.765, profR(DRESS, 0.765) * 0.7 + 0.05); this.part(this.arms, hands, WOMAN_SKIN);
    this.neck.position.set(0, 1.19, 0); this.torso.add(this.neck);
    const ng = new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12); ng.translate(0, 0.03, 0); this.part(this.neck, ng, WOMAN_SKIN);
    this.head.position.set(0, 1.412 - 1.19, 0); this.neck.add(this.head);
    this.part(this.head, headGeo(0.132, 0.156, 0.13, 0.3), WOMAN_SKIN, {t1: -0.3});
    const nose = sph(0.016, 1, 0.9, 1, 10, 8); nose.translate(0, -0.026, 0.127); this.part(this.head, nose, WOMAN_SKIN);
    this.face = new FaceDecal('woman', 0.132, 0.156, 0.13, 0.3); this.head.add(this.face.mesh); this.adopt(this.face.mat);
    // the headscarf: a hood round the head, open at the face, a band over the forehead, knotted under the chin
    const hood = new THREE.SphereGeometry(1, 28, 18, Math.PI * 0.5 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.86); hood.scale(0.168, 0.182, 0.158);
    this.part(this.head, hood, P.scarf, {side: THREE.DoubleSide});
    const brow = new THREE.SphereGeometry(1, 28, 8, 0, Math.PI * 2, 0, Math.PI * 0.3); brow.scale(0.15, 0.162, 0.142);
    this.part(this.head, brow, P.scarf);
    const knot = sph(0.034, 1, 0.8, 0.8, 10, 8); knot.translate(0, -0.18, 0.06); this.part(this.head, knot, P.scarf);
  }
  update(pos: THREE.Vector3, yaw: number, p: NPose, zone: Zone, cam: THREE.PerspectiveCamera, viewH: number, shadow = 0.7) {
    this.place(pos, yaw, shadow); this.setZone(zone);
    this.body.position.y = p.bob;
    this.arms.position.y = 0.025 * p.shrug; this.neck.position.y = 1.19 + 0.025 * p.shrug;
    this.neck.rotation.set(0, 0.55 * p.glance, -p.headTilt);
    this.root.updateMatrixWorld(true);
    this.face.draw(p.expr, [0, 0], this.faceLW(cam, viewH), p.glance);
  }
}
