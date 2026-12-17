// The snowfield (faceted, three snow tones from the moon), the far forest ring, the mountains, the trail of prints and the
// warm light pools under the windows. Blender coordinates (X east, Y north, Z up).
import * as THREE from 'three';
import {P} from '../palette';
import {toon, ink, newId, Z} from '../materials';
import {fbm, rng, smooth, clamp, lerp} from '../math';
import {mesh} from './geo';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- ground
const FINE = {x0: -200, x1: 200, y0: -130, y1: 270, cell: 10};
function breaks(a0: number, a1: number, cell: number, far: number) {
  const b: number[] = [];
  for (let v = a0; v <= a1 + 1e-6; v += cell) b.push(v);
  let s = cell * 1.6, v = a1; while (v < far) { v += s; s *= 1.6; b.push(Math.min(v, far)); if (v >= far) break; }
  s = cell * 1.6; v = a0; const lo: number[] = []; while (v > -far) { v -= s; s *= 1.6; lo.push(Math.max(v, -far)); if (v <= -far) break; }
  return [...lo.reverse(), ...b];
}
/** the trail: from the tree line (14, 92) to the back door step (12, 8.6), with a slow wander */
export const trailX = (y: number) => { const u = (y - 8.6) / (92 - 8.6); return lerp(12, 14, u) + 1.35 * Math.sin(u * Math.PI * 2.15) * Math.sin(u * Math.PI); };
const rectDist = (x: number, y: number, x0: number, x1: number, y0: number, y1: number) => {
  const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1); return Math.hypot(dx, dy);
};
/** raw (smooth) drift height at a grid vertex */
function rawH(x: number, y: number) {
  let h = 0.5 * fbm(x / 24 + 3.1, y / 24 - 1.7) + 1.0 * fbm(x / 75 - 5.2, y / 75 + 2.9);
  let k = smooth(3, 16, rectDist(x, y, -16, 16, 0, 8)) * smooth(3, 12, rectDist(x, y, -40, -32, 0, 8));
  k *= 0.35 + 0.65 * smooth(2, 9, Math.abs(x - trailX(clamp(y, 8.6, 92))) * (y > 4 && y < 96 ? 1 : 3));
  k *= smooth(3, 10, Math.hypot(x - 12.4, y - 16.3));                         // where Andreas stands
  k *= smooth(2, 7, rectDist(x, y, -30, 14, 4, 18));                          // his walk to the neighbours
  k *= 1 - smooth(140, 195, Math.max(Math.abs(x), Math.abs(y - 70) * 1.0));   // flat at the grid edge
  return h * k * 1.25;
}
let XB: number[] = [], YB: number[] = [], HV: Float32Array;
const bisect = (a: number[], v: number) => { let lo = 0, hi = a.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
/** exact height of the faceted surface (same triangle split as the mesh) */
export function groundH(x: number, y: number) {
  if (!HV) return 0;
  if (x <= XB[0] || x >= XB[XB.length - 1] || y <= YB[0] || y >= YB[YB.length - 1]) return 0;
  const i = bisect(XB, x), j = bisect(YB, y), nx = XB.length;
  const u = (x - XB[i]) / (XB[i + 1] - XB[i]), v = (y - YB[j]) / (YB[j + 1] - YB[j]);
  const h00 = HV[j * nx + i], h10 = HV[j * nx + i + 1], h01 = HV[(j + 1) * nx + i], h11 = HV[(j + 1) * nx + i + 1];
  // split along (0,0)-(1,1)
  return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
}
export function groundN(x: number, y: number) {
  const e = 0.05; const hx = groundH(x + e, y) - groundH(x - e, y), hy = groundH(x, y + e) - groundH(x, y - e);
  return new THREE.Vector3(-hx / (2 * e), -hy / (2 * e), 1).normalize();
}

export function buildGround() {
  XB = breaks(FINE.x0, FINE.x1, FINE.cell, 5000); YB = breaks(FINE.y0, FINE.y1, FINE.cell, 5000);
  const nx = XB.length, ny = YB.length; HV = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const inFine = XB[i] > FINE.x0 && XB[i] < FINE.x1 && YB[j] > FINE.y0 && YB[j] < FINE.y1;
    // jitter interior vertices a little so the facets are not a visible checkerboard
    HV[j * nx + i] = inFine ? rawH(XB[i], YB[j]) : 0;
  }
  const pos: number[] = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const p = (ii: number, jj: number) => [XB[ii], YB[jj], HV[jj * nx + ii]];
    const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  const m = mesh(g, {lit: P.snow, mid: P.snowMid, shade: P.snowShade, bands: 3, t2: 0.6, t1: 0.53, snowField: '#BBC7D8'}, 'line');
  m.userData.ground = true;
  return m;
}

// ---------------------------------------------------------------- trees
/**
 * a snowy pine (height 1, base radius ~0.62): stacked star-shaped tiers whose branch tips droop, each tier carrying a cap
 * of snow with a ragged lower edge (attribute aSnow = 1 on the snow). `tiers` and `pts` set the detail level.
 */
function pineGeo(tiers: [number, number, number][], pts: number, seed: number) {
  const R = rng(seed), pos: number[] = [], snow: number[] = [];
  const tri = (a: number[], b: number[], c: number[], k: number) => { pos.push(...a, ...b, ...c); snow.push(k, k, k); };
  tiers.forEach(([z0, r, h], ti) => {
    const n = pts * 2, rot = R() * 6.283, apex = [0, 0, z0 + h];
    const base: number[][] = [], cap: number[][] = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2, tip = i % 2 === 0;
      const rr = r * (tip ? 1.0 + (R() - 0.5) * 0.16 : 0.66), zz = z0 + (tip ? -0.035 * (1 + R()) : 0.03);
      base.push([Math.cos(a) * rr, Math.sin(a) * rr, zz]);
      // the snow reaches further down on the branch tips than in the valleys: a ragged edge
      const f = tip ? 0.5 + R() * 0.16 : 0.3 + R() * 0.1, top = ti === tiers.length - 1 ? 0.8 : 1;
      cap.push([apex[0] + (base[i][0] - apex[0]) * f * top, apex[1] + (base[i][1] - apex[1]) * f * top, apex[2] + (zz - apex[2]) * f * top]);
    }
    const under = [0, 0, z0 + 0.05];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(apex, cap[i], cap[j], 1);
      tri(cap[i], base[i], base[j], 0); tri(cap[i], base[j], cap[j], 0);
      tri(under, base[j], base[i], 0);
    }
  });
  const tr = new THREE.CylinderGeometry(0.05, 0.07, 0.12, 5); tr.rotateX(Math.PI / 2); tr.translate(0, 0, 0.06);
  const tp = tr.toNonIndexed().getAttribute('position').array as Float32Array;
  for (let i = 0; i < tp.length; i++) pos.push(tp[i]);
  for (let i = 0; i < tp.length / 3; i++) snow.push(0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSnow', new THREE.Float32BufferAttribute(snow, 1));
  return g;
}
const PINE_NEAR: [number, number, number][] = [[0.06, 0.64, 0.34], [0.25, 0.54, 0.31], [0.42, 0.44, 0.28], [0.58, 0.33, 0.25], [0.72, 0.21, 0.26]];
const PINE_FAR: [number, number, number][] = [[0.06, 0.62, 0.44], [0.34, 0.47, 0.38], [0.6, 0.31, 0.38]];

type Tree = {x: number; y: number; h: number; w: number; rot: number};
export function buildTrees(scene: THREE.Object3D) {
  const R = rng(42), trees: Tree[] = [];
  const add = (x: number, y: number, h: number, w: number) => trees.push({x, y, h, w, rot: R() * 6.283});
  // the tree line: small trees at the very edge, then medium, then the tall wall behind ("pine cones in 3 sizes")
  for (let y = 94; y < 330; y += 0) {
    const sp = y < 100 ? 3.4 : y < 125 ? 4.2 : y < 180 ? 6.5 : 9.5;
    for (let x = -230; x < 230; x += sp * (0.75 + R() * 0.5)) {
      const yy = y + (R() - 0.5) * sp * 0.8, edge = yy - 95;
      if (edge < 0 && R() < 0.65) continue;
      if (Math.abs(x - 14) < 2.2 && yy < 97) continue;                 // keep the mouth of the trail clear
      const size = edge < 2.5 ? 5.5 + R() * 2.5 : edge < 9 ? 8.5 + R() * 3.5 : 12.5 + R() * 6;
      add(x, yy, size, size * (0.42 + R() * 0.1));
    }
    y += sp;
  }
  // a far ring of forest closing the horizon on the other sides
  for (let i = 0; i < 2600; i++) {
    const a = R() * Math.PI * 2, d = 240 + Math.pow(R(), 0.8) * 260;
    const x = 0 + Math.cos(a) * d, y = 40 + Math.sin(a) * d * 1.05;
    if (y > 120) continue;
    const s = 13 + R() * 14; add(x, y, s, s * (0.4 + R() * 0.1));
  }
  // a few lone trees and small groups in the field so it has scale (not in the trail, not near the farm)
  for (const [cx, cy, n] of [[-62, 58, 5], [58, 72, 4], [-95, 20, 6], [80, -30, 5], [-50, -55, 4], [40, -80, 6], [110, 40, 5], [-130, 80, 6]] as number[][]) {
    for (let k = 0; k < n; k++) { const s = 6 + R() * 6; add(cx + (R() - 0.5) * 16, cy + (R() - 0.5) * 12, s, s * 0.45); }
  }
  // two detail levels: the tree line and the field groups near the farm get 5 star tiers, the far ring 3
  const geos = {near: [pineGeo(PINE_NEAR, 9, 5), pineGeo(PINE_NEAR, 8, 6)], far: [pineGeo(PINE_FAR, 7, 7)]};
  const mat = toon({lit: P.pine, shade: P.pineShade, t1: 0.12, snowCap: ['#C3CFDF', '#5D6F8E']});
  // chunks of 80 m so the renderer can skip what is off screen
  const chunks = new Map<string, Tree[]>();
  const lod = (t: Tree) => (Math.hypot(t.x - 5, (t.y - 40) * 0.8) < 170 ? 'near' : 'far');
  for (const t of trees) { const k = `${Math.floor(t.x / 80)},${Math.floor(t.y / 80)},${lod(t)},${t.rot > 3.14 ? 1 : 0}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k)!.push(t); }
  const id = newId();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (const [key, list] of chunks) {
    const [, , lv, v] = key.split(','), near = lv === 'near';
    const geo = near ? geos.near[+v] : geos.far[0];
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), t.rot); s.set(t.w * 1.0, t.w * 1.0, t.h);
      p.set(t.x, t.y, groundH(t.x, t.y) - 0.25); m4.compose(p, q, s); im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    ink(im, near ? 'crease' : 'line', id);
    scene.add(im);
  }
  return trees.length;
}

// ---------------------------------------------------------------- mountains
export function buildMountains() {
  const R = rng(9), pos: number[] = [];
  const peaks: [number, number, number, number][] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + (R() - 0.5) * 0.12, d = 1700 + R() * 700;
    let h = 110 + Math.pow(R(), 1.3) * 230 + (Math.sin(a * 3 + 1) > 0.4 ? 70 : 0);
    // keep the range low under the moon (south-west, about 13 deg west of south) so it hangs clear in the opening frame
    const da = Math.abs(((a * 180 / Math.PI - 257 + 540) % 360) - 180);
    h *= 0.38 + 0.62 * smooth(16, 42, da);
    peaks.push([Math.cos(a) * d, 40 + Math.sin(a) * d, h, 300 + R() * 300]);
  }
  for (const [cx, cy, h, rb] of peaks) {
    const n = 5 + Math.floor(R() * 2), apex = [cx + (R() - 0.5) * rb * 0.3, cy + (R() - 0.5) * rb * 0.3, h];
    const base: number[][] = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + R() * 0.5; const rr = rb * (0.75 + R() * 0.5); base.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, -2]); }
    for (let k = 0; k < n; k++) { const b0 = base[k], b1 = base[(k + 1) % n]; pos.push(...b0, ...b1, ...apex); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return mesh(g, {lit: P.mountLit, shade: P.mountShade, t1: 0.18, fog: false, lamps: false}, 'line');
}

// ---------------------------------------------------------------- prints
export type PrintRec = {x: number; y: number; yaw: number; t: number};
export function trailPrints(): PrintRec[] {
  // walking from the tree line (y 92) to the back door (y 8.6): stride 0.78 m, feet 0.13 m either side
  const out: PrintRec[] = []; const stride = 0.78;
  // arc length along the wandering path
  const pts: [number, number][] = []; for (let y = 92; y >= 8.6; y -= 0.05) pts.push([trailX(y), y]);
  let acc = 0, next = 0, side = 1;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const d = Math.hypot(x1 - x0, y1 - y0); acc += d;
    if (acc >= next) {
      const dx = (x1 - x0) / d, dy = (y1 - y0) / d, nxp = -dy, nyp = dx;
      out.push({x: x1 + nxp * 0.17 * side, y: y1 + nyp * 0.17 * side, yaw: Math.atan2(dy, dx), t: 0});
      side = -side; next += stride;
    }
  }
  return out;
}
function bootOutline() {
  // a boot sole in soft snow (toe toward +x): rounded toe, a waist, and the heel a little apart
  const sole = new THREE.Shape(), n = 28;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    const x = 0.06 + c * 0.125, w = 0.062 * (1 + 0.2 * c) * (c < -0.3 ? 0.82 : 1);   // wider at the ball, narrower at the waist
    const pt = new THREE.Vector2(x, sn * w); if (i === 0) sole.moveTo(pt.x, pt.y); else sole.lineTo(pt.x, pt.y);
  }
  const heel = new THREE.Shape();
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2; const x = -0.135 + Math.cos(a) * 0.052, y = Math.sin(a) * 0.052;
    if (i === 0) heel.moveTo(x, y); else heel.lineTo(x, y); }
  return [sole, heel];
}
function printShape() {
  return new THREE.ShapeGeometry(bootOutline(), 1).toNonIndexed();
}
/** the tread: hobnail bars across the sole and the heel, pressed deeper (darker) */
function treadShape() {
  const g: THREE.BufferGeometry[] = [];
  const bar = (x: number, w: number, h: number) => { const b = new THREE.PlaneGeometry(w, h); b.translate(x, 0, 0); g.push(b.toNonIndexed()); };
  for (const [x, h] of [[0.15, 0.085], [0.115, 0.1], [0.08, 0.108], [0.045, 0.108], [0.01, 0.1], [-0.025, 0.085]]) bar(x, 0.018, h);
  for (const [x, h] of [[-0.11, 0.07], [-0.145, 0.075], [-0.175, 0.05]]) bar(x, 0.016, h);
  return mergeGeometries(g.map((x) => { x.deleteAttribute('normal'); x.deleteAttribute('uv'); return x; }), false)!;
}
export function buildPrints(list: PrintRec[]) {
  const geo = printShape(), tg = treadShape();
  for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
  const mat = toon({lit: '#55688E', emissive: true, offset: 3, depthWrite: false});
  const tmat = toon({lit: '#3A4A6B', emissive: true, offset: 5, depthWrite: false});
  const im = new THREE.InstancedMesh(geo, mat, list.length), it = new THREE.InstancedMesh(tg, tmat, list.length);
  const obj = new THREE.Group(); obj.add(im, it);
  for (const m of [im, it]) { m.frustumCulled = false; m.userData.ink = 'none'; }
  im.renderOrder = 1; it.renderOrder = 1.5;
  const base = list.map((p) => {
    const n = groundN(p.x, p.y), z = groundH(p.x, p.y) + 0.018;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), p.yaw));
    return {p: new THREE.Vector3(p.x, p.y, z), q};
  });
  const m4 = new THREE.Matrix4(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 0.002);
  return {obj, set(k: (i: number) => number) {
    for (let i = 0; i < list.length; i++) {
      const v = k(i) * 1.12;
      if (v < 0.001) s.set(0, 0, 0); else s.set(v, v, 1);
      m4.compose(base[i].p, base[i].q, s); im.setMatrixAt(i, m4);
      m4.compose(base[i].p.clone().add(up), base[i].q, s); it.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true; it.instanceMatrix.needsUpdate = true;
  }};
}

// ---------------------------------------------------------------- flat translucent shapes lying on the snow
export function flatShape(pts: [number, number][], color: string, alpha: number, z = 0.02) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ShapeGeometry(s); g.translate(0, 0, z);
  const m = new THREE.ShaderMaterial({
    uniforms: {uCol: {value: new THREE.Color(color)}, uA: {value: alpha}},
    vertexShader: /* glsl */ `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
  });
  const me = new THREE.Mesh(g, m); me.renderOrder = 2; me.userData.ink = 'none';
  return {obj: me, base: alpha, setA(a: number) { m.uniforms.uA.value = a; me.visible = a > 0.002; }};
}
export {Z};
