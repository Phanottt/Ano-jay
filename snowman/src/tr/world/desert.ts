// The desert lot and everything built on it (Blender coordinates: X east, Y north, Z up, metres). The static scenery is
// built once; every animated part is its own group so story.ts can drive it as a pure function of time.
// Site layout: the painted X-circle and the snowman at (0,0). The freezer is 3.0 m wide (x), 2.0 m deep (y), 2.3 m tall.
import * as THREE from 'three';
import {mergeAll, box as boxG, cylZ, sphere as sphG} from './kit';
import {ink, newId, toon, type Ink, type ToonOpts, Z} from '../materials';
import {D} from '../palette';
import {shadeOf} from '../chars/cast3d';
import {clamp, rng, smooth} from '../math';

export type V = [number, number, number];
const FW = 1.5, FD = 1.0, FH = 2.3, TH = 0.12;      // half width, half depth, wall height, wall thickness
export const FREEZER = {hw: FW, hd: FD, h: FH, th: TH, roofTop: FH + TH};
export const SN: [number, number] = [0.7, 0];       // the snowman and the painted X-circle
export const TH_OUT: V = [4.6, -2.2, 0];            // the giant thermometer standing in the sand
export const SOCKET: V = [FW + 0.02, -0.55, 0.62];  // the power socket on the freezer's east wall
export const BATT_X = [-1.95, -1.5, -1.05, -0.6, -0.15];   // five batteries in a row in front of the freezer
export const BATT_Y = -1.85;

// ------------------------------------------------------------------ ground
const h21 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (h21(ix, iy) * (1 - ux) + h21(ix + 1, iy) * ux) * (1 - uy) + (h21(ix, iy + 1) * (1 - ux) + h21(ix + 1, iy + 1) * ux) * uy; };
const sm = (a: number, b: number, x: number) => smooth(a, b, x);
/** the sand surface height: flat inside the lot, faceted dunes beyond; one small dune carries the extension cord */
export function groundH(x: number, y: number) {
  const r = Math.hypot(x, y);
  const A = sm(15, 38, r) * 6 + sm(70, 170, r) * 26;
  const n = vn(x * 0.045, y * 0.05) * 0.65 + vn(x * 0.12 + 9, y * 0.11) * 0.35;
  const ridge = Math.abs(Math.sin((x * 0.55 + y * 0.35) * 0.08 + vn(x * 0.03, y * 0.03) * 3));
  let h = A * (0.3 + 0.7 * n) * (0.35 + 0.65 * ridge);
  h += 1.5 * Math.exp(-((x - 11.8) ** 2 + (y + 1.1) ** 2) / 13);
  return h;
}

/** a mesh with a toon material and ink */
function mesh(g: THREE.BufferGeometry, lit: string, shade?: string, o: Partial<ToonOpts> = {}, role: Ink = 'crease') {
  const m = ink(new THREE.Mesh(g, toon({lit, shade: shade ?? shadeOf(lit), zone: Z.out, ...o})), role, newId()); m.frustumCulled = false; return m;
}
const bx = (p: THREE.Object3D, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, lit: string, shade?: string, o: Partial<ToonOpts> = {}, role: Ink = 'crease') => {
  const m = mesh(boxG(x0, y0, z0, x1, y1, z1), lit, shade, o, role); p.add(m); return m;
};
const glassMat = (lit = '#DDF6FA', a = 0.22) => toon({lit, shade: shadeOf(lit), zone: Z.out, opacity: a, depthWrite: false, fog: false});
function glassBox(p: THREE.Object3D, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, a = 0.22, lit = '#DDF6FA') {
  const m = new THREE.Mesh(boxG(x0, y0, z0, x1, y1, z1), glassMat(lit, a)); m.userData.ink = 'none'; m.userData.noShadow = true; m.renderOrder = 5; m.frustumCulled = false; p.add(m); return m;
}
const flat = (lit: string, o: Partial<ToonOpts> = {}) => toon({lit, emissive: true, zone: Z.out, fog: false, ...o});

// ------------------------------------------------------------------ a thermometer (a pale board with an amber mercury bar)
export class Thermometer {
  g = new THREE.Group(); bar: THREE.Mesh; len: number; h: number;
  constructor(h: number, w = 0.22, post = true) {
    this.h = h; this.len = h - 0.3;
    bx(this.g, -w / 2, -0.03, 0.12, w / 2, 0.03, h, D.paint, '#D8C79A');              // the board
    bx(this.g, -0.012, 0.03, 0.2, 0.012, 0.034, h - 0.1, '#5A4034', '#5A4034', {}, 'none');    // the dark channel
    const b = mesh(sphG(0, 0.03, 0.15, w * 0.34, 1, 0.5, 1, 14), D.mercury, D.mercury, {emissive: true, fog: false}, 'line'); this.g.add(b);
    this.bar = mesh(boxG(-0.011, 0.034, 0, 0.011, 0.04, 1), D.mercury, D.mercury, {emissive: true, fog: false}, 'none'); this.g.add(this.bar);
    for (let i = 0; i <= 6; i++) bx(this.g, w * 0.12, 0.031, 0.25 + ((h - 0.45) * i) / 6, w * 0.4, 0.036, 0.262 + ((h - 0.45) * i) / 6, '#5A4034', '#5A4034', {}, 'none');
    if (post) { bx(this.g, -w * 0.5 + 0.02, -0.03, -0.3, w * 0.5 - 0.02, 0.03, 0.14, D.rock, D.rockShade);   // the post sunk in the sand
      const hp = new THREE.IcosahedronGeometry(1, 1); hp.scale(0.3, 0.26, 0.11); hp.translate(0, 0.02, 0.0);
      this.g.add(mesh(hp, D.sand, D.sandShade, {t1: 0.05, sandField: 0.5}, 'line'));   // a little heap of sand packed round the post
      bx(this.g, -w * 0.5 + 0.015, -0.02, 0.0, -w * 0.5 + 0.045, 0.02, 0.25, '#7E5230', '#5E3A20'); }
    this.set(1);
  }
  /** f: 0..1 of the scale */
  set(f: number) { const l = Math.max(0.001, this.len * clamp(f) - 0.05); this.bar.scale.set(1, 1, l); this.bar.position.z = 0.2; }
}

// ------------------------------------------------------------------ the whole site
export class Desert {
  g = new THREE.Group();
  /** everything of the freezer sits in this group: the box spans y -0.75 .. 1.25 (front wall at y = -0.75) */
  fz = new THREE.Group();
  plant = new THREE.Group(); plantParts: THREE.Mesh[] = []; plantFlower = new THREE.Group();
  casters: THREE.Object3D[] = [];
  therm = new Thermometer(1.2); thermIn = new Thermometer(0.62, 0.15, false);
  // freezer parts
  steel: Record<'floor' | 'back' | 'left' | 'right' | 'roof' | 'front', THREE.Group>;
  seam: THREE.Mesh; frontGlow: THREE.Mesh;
  glassWall = new THREE.Group(); doorLeaf = new THREE.Group(); filmMain = new THREE.Group(); filmDoor = new THREE.Group(); filmMats: THREE.ShaderMaterial[] = [];
  flatPanels: THREE.Group[] = []; domePanels: THREE.Group[] = []; flatSet = new THREE.Group(); dome = new THREE.Group(); domeShell: THREE.Mesh;
  batteries: {g: THREE.Group; bars: THREE.Mesh[]}[] = []; battBar: THREE.ShaderMaterial[] = [];
  cord: THREE.Mesh; cordTip = new THREE.Group(); cordPath: THREE.CatmullRomCurve3; cordIdx: number;
  truck = new THREE.Group(); bed = new THREE.Group(); wheels: THREE.Mesh[] = []; pile = new THREE.Group(); chunks: THREE.Mesh[] = [];
  balls: THREE.Mesh[] = []; mound = new THREE.Group(); moundPanel = new THREE.Group();
  ladder = new THREE.Group(); crane = new THREE.Group(); cable: THREE.Mesh; hook = new THREE.Group();
  shovel = new THREE.Group(); tumble = new THREE.Group(); chair = new THREE.Group(); sandSlide: THREE.Mesh[] = [];
  /** interior light uniforms (cyan lamp, amber sun): the lining and the thermometer inside share them */
  inL = {value: new THREE.Vector3(0, 0.5, 0.86)}; inMul = {value: new THREE.Vector3(1, 1, 1)}; inAdd = {value: new THREE.Vector3()};
  inMats: THREE.ShaderMaterial[] = [];
  sandPlane: THREE.Mesh; groundMat: THREE.ShaderMaterial;

  constructor(W: THREE.Group) {
    W.add(this.g); this.fz.position.set(0, 0.25, 0); this.g.add(this.fz);
    this.buildGround();
    this.buildFreezer();
    this.buildProps();
    this.buildVehicles();
    this.g.traverse((o) => { if (o.userData.noShadow) return; });
    for (const c of [this.therm.g, this.steel.floor, this.steel.back, this.steel.left, this.steel.right, this.steel.roof, this.steel.front, this.glassWall, this.flatSet, this.dome, ...this.batteries.map((b) => b.g),
      this.truck, this.pile, this.mound, this.ladder, this.shovel, this.chair, this.crane, this.cordTip, this.tumble, this.cord, ...this.balls]) this.casters.push(c);
  }

  /** a soft dark ellipse on the sand under something (contact shadow / ambient occlusion band) */
  ao(x: number, y: number, rx: number, ry: number, a = 0.3) {
    const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: {uA: {value: a}, uCol: {value: new THREE.Vector3(0.28, 0.17, 0.08)}},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uA; uniform vec3 uCol; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uCol, uA * (1.0 - smoothstep(0.35, 1.0, d))); }'});
    const g = new THREE.PlaneGeometry(rx * 2, ry * 2); g.translate(x, y, 0.014);
    const mesh2 = new THREE.Mesh(g, m); mesh2.userData.ink = 'none'; mesh2.userData.noShadow = true; mesh2.renderOrder = 2; mesh2.frustumCulled = false; this.g.add(mesh2); return mesh2;
  }
  // ---------------------------------------------------------------- ground, dunes, rocks, cacti, the painted circle
  private buildGround() {
    const rings = 62, segs = 96, pos: number[] = [], idx: number[] = [];
    const rad = (i: number) => (i === 0 ? 0 : 1.1 * Math.pow(1.118, i - 1));
    for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2 + (i % 2) * (Math.PI / segs), r = rad(i), x = Math.cos(a) * r, y = Math.sin(a) * r;
      pos.push(x, y, i === 0 ? 0 : groundH(x, y));
    }
    const v = (i: number, j: number) => i === 0 ? 0 : i * segs + (j % segs);
    for (let j = 0; j < segs; j++) idx.push(0, 1 * segs + j, 1 * segs + ((j + 1) % segs));
    for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) { const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    // the centre vertex index 0 is the first ring-0 vertex (all ring-0 vertices coincide at the origin)
    this.sandPlane = mesh(g, D.sand, D.sandShade, {t1: 0.05, sandField: 1}, 'line'); this.groundMat = this.sandPlane.material as THREE.ShaderMaterial; this.g.add(this.sandPlane);
    // rock stacks (faceted)
    const r = rng(41);
    for (const [x, y, s] of [[-7.5, 7, 1.2], [8.5, 9.5, 1.5], [-13, -4, 1], [15, 6, 1.1]] as const) {
      const grp = new THREE.Group(); grp.position.set(x, y, groundH(x, y));
      for (let k = 0; k < 3; k++) { const ic = new THREE.IcosahedronGeometry(1, 0); ic.scale(1 - k * 0.25, 0.9 - k * 0.2, 1 - k * 0.2); ic.translate((r() - 0.5) * 0.3, 0, 0);
        const m = mesh(ic, D.rock, D.rockShade); m.scale.setScalar(s * 1.2); m.position.z = 0.5 * s + k * 1.0 * s; m.rotation.set(r(), r(), r()); grp.add(m); }
      this.g.add(grp); this.casters.push(grp); this.ao(x, y, 1.9 * s, 1.5 * s, 0.38);
    }
    // cacti
    for (const [x, y, s] of [[-5, 5.5, 1], [6.2, 4.2, 0.8], [-8, -3.5, 0.9], [4.5, -7.8, 0.7]] as const) {
      const c = new THREE.Group(); c.position.set(x, y, groundH(x, y));
      const trunk = mesh(new THREE.CapsuleGeometry(0.22, 1.4, 4, 8), D.cactus, D.cactusShade, {smooth: true, t1: 0}); trunk.rotation.x = Math.PI / 2; trunk.position.z = 0.9; c.add(trunk);
      for (const [dx, h] of [[-0.55, 0.9], [0.5, 1.2]] as const) { const arm = mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), D.cactus, D.cactusShade, {smooth: true, t1: 0}); arm.rotation.x = Math.PI / 2; arm.position.set(dx, 0, h); c.add(arm);
        const el = mesh(new THREE.CapsuleGeometry(0.12, 0.3, 4, 8), D.cactus, D.cactusShade, {smooth: true, t1: 0}); el.position.set(dx * 1.12, 0, h); el.rotation.x = Math.PI / 2; c.add(el); }
      c.scale.setScalar(s); this.g.add(c); this.casters.push(c); this.ao(x, y, 0.7 * s, 0.55 * s, 0.4);
    }
    // pebbles, dry grass tufts and soft contact shadows (all on the flat lot, none where the work happens)
    { const pr2 = rng(123), pebs: THREE.BufferGeometry[] = [], tufts: THREE.BufferGeometry[] = [];
      const blocked = (x: number, y: number) => (x > -2.9 && x < 3.0 && y > -3.6 && y < 1.8) || Math.hypot(x - 4.6, y + 2.2) < 0.9 || (x > 1.2 && y > -2.2 && y < -0.2 && x < 17) || Math.hypot(x - 2.7, y + 2.8) < 1.0 || Math.hypot(x + 9, y + 3) < 0.9;
      let n = 0, guard = 0;
      while (n < 150 && guard++ < 4000) { const x = (pr2() - 0.5) * 22, y = -11 + pr2() * 17; if (blocked(x, y) || Math.hypot(x, y) > 12.5) continue;
        const r = 0.025 + pr2() * pr2() * 0.07; const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, 0.75 + pr2() * 0.4, 0.55); g.rotateZ(pr2() * 6); g.translate(x, y, r * 0.3); pebs.push(g); n++; }
      this.g.add(mesh(mergeAll(pebs), '#CFA06A', '#A07846', {}, 'none')); this.casters.push(this.g.children[this.g.children.length - 1]);
      let t2 = 0; guard = 0;
      while (t2 < 60 && guard++ < 4000) { const x = (pr2() - 0.5) * 22, y = -11 + pr2() * 17; if (blocked(x, y) || Math.hypot(x, y) > 12.5) continue;
        for (let k = 0; k < 4; k++) { const a = (k / 4) * 3 + pr2(), h = 0.12 + pr2() * 0.12; const g = new THREE.ConeGeometry(0.012, h, 4); g.translate(0, 0, h / 2); g.rotateY(0.35 * (k - 1.5)); g.rotateZ(a); g.translate(x, y, 0); tufts.push(g); } t2++; }
      const tm = mesh(mergeAll(tufts), '#A89A52', '#7E7238', {}, 'none'); tm.userData.noShadow = true; this.g.add(tm); }
    // the painted X-circle (never inked: it is paint)
    const paint = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, toon({lit: D.paint, shade: shadeOf(D.paint), zone: Z.out, offset: 3})); m.userData.ink = 'none'; m.userData.noShadow = true; m.frustumCulled = false; this.g.add(m); return m; };
    const ring = new THREE.RingGeometry(1.0, 1.14, 40); ring.translate(SN[0], SN[1], 0.012); paint(ring);
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const bar = new THREE.PlaneGeometry(1.55, 0.13); bar.rotateZ(a); bar.translate(SN[0], SN[1], 0.012); paint(bar); }
  }

  // ---------------------------------------------------------------- the freezer
  private panelGroup(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, ribs: 'x' | 'y' | 'z' | null, lining?: [number, number, number, number, number, number], outward = 1, ribAxis: 'x' | 'y' = 'y') {
    const g = new THREE.Group();
    bx(g, x0, y0, z0, x1, y1, z1, D.steel, D.steelShade);
    if (ribs) {
      const gs: THREE.BufferGeometry[] = [];
      const lo = ribs === 'x' ? x0 : ribs === 'y' ? y0 : z0, hi = ribs === 'x' ? x1 : ribs === 'y' ? y1 : z1, n = Math.max(2, Math.round((hi - lo) / 0.42));
      for (let i = 0; i < n; i++) { const c = lo + ((i + 0.5) * (hi - lo)) / n, w = 0.05; const out = 0.025;
        const yi = outward > 0 ? y0 + 0.03 : y0 - out, yo = outward > 0 ? y1 + out : y1 - 0.03, xi = outward > 0 ? x0 + 0.03 : x0 - out, xo = outward > 0 ? x1 + out : x1 - 0.03;
        if (ribs === 'x') gs.push(boxG(c - w / 2, ribAxis === 'x' ? yi : yi, z0, c + w / 2, yo, z1)); else if (ribs === 'y') gs.push(boxG(xi, c - w / 2, z0, xo, c + w / 2, z1)); else gs.push(boxG(x0 - out, y0 - out, c - w / 2, x1 + out, y1 + out, c + w / 2)); }
      const rm = mesh(mergeAll(gs), D.steelShade, D.steelDark); g.add(rm); rm.userData.noShadow = true;
    }
    if (lining) { const m = mesh(boxG(...lining), '#E4EFF3', '#B9CFD9', {t1: -0.4}, 'crease'); this.useIn(m); g.add(m); }
    this.fz.add(g); return g;
  }
  /** make a mesh take its light from the freezer's interior lamp */
  private useIn(m: THREE.Mesh) { const mat = m.material as THREE.ShaderMaterial; mat.uniforms.uL = this.inL; mat.uniforms.uMul = this.inMul; mat.uniforms.uAdd = this.inAdd; this.inMats.push(mat); }

  private buildFreezer() {
    const t = TH, w = FW, d = FD, h = FH;
    const S = (this as any);
    S.steel = {
      floor: this.panelGroup(-w, -d, 0, w, d, t, null, [-w + t, -d + t, t, w - t, d - t, t + 0.012]),
      back: this.panelGroup(-w, d - t, t, w, d, h, 'x', [-w + t, d - t - 0.012, t, w - t, d - t, h], 1),
      left: this.panelGroup(-w, -d, t, -w + t, d - t, h, 'y', [-w + t, -d + t, t, -w + t + 0.012, d - t, h], -1),
      right: this.panelGroup(w - t, -d, t, w, d - t, h, 'y', [w - t - 0.012, -d + t, t, w - t, d - t, h], 1),
      roof: this.panelGroup(-w, -d, h, w, d, h + t, null, [-w + t, -d + t, h - 0.012, w - t, d - t, h]),
      front: this.panelGroup(-w + t, -d, t, w - t, -d + t, h, 'x', undefined, -1),
    };
    // front steel: handle, vent, and the cyan seam under the door (the first cyan in the film)
    const f = this.steel.front;
    bx(f, 0.55, -d - 0.05, 1.0, 0.62, -d, 1.4, '#5E6773', '#3E4650'); bx(f, 0.55, -d - 0.05, 1.34, 1.05, -d - 0.02, 1.4, '#5E6773', '#3E4650');
    this.seam = mesh(boxG(-w + 0.3, -d - 0.01, 0.16, w - 0.3, -d + 0.005, 0.2), D.cyan, D.cyan, {emissive: true, fog: false}, 'none'); f.add(this.seam);
    this.frontGlow = this.seam;
    // interior fittings: the thermometer on the back wall
    this.thermIn.g.position.set(-1.0, d - t - 0.04, 1.15); this.thermIn.g.rotation.z = Math.PI; this.fz.add(this.thermIn.g);
    this.thermIn.g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.uniforms && !m.uniforms.uEmissive?.value) { m.uniforms.uL = this.inL; m.uniforms.uMul = this.inMul; m.uniforms.uAdd = this.inAdd; this.inMats.push(m); } });
    // the glass wall: frame + fixed pane + a door leaf on the east side (hinged at the east post), all in front of the box
    const y0 = -d - 0.06, y1 = -d + 0.0, gw = this.glassWall;
    bx(gw, -w, y0, 0, w, y1, 0.12, D.steelDark, '#3E4650');                       // sill
    bx(gw, -w, y0, h - 0.1, w, y1, h, D.steelDark, '#3E4650');                    // head
    bx(gw, -w, y0, 0.12, -w + 0.09, y1, h - 0.1, D.steelDark, '#3E4650');       // west post
    bx(gw, 0.14, y0, 0.12, 0.22, y1, h - 0.1, D.steelDark, '#3E4650');          // mullion between pane and door (the hinge)
    bx(gw, w - 0.09, y0, 0.12, w, y1, h - 0.1, D.steelDark, '#3E4650');         // east post
    glassBox(gw, -w + 0.09, y0 + 0.03, 0.12, 0.14, y0 + 0.035, h - 0.1, 0.2);
    // door leaf: pivot at the east hinge, the leaf extends west
    this.doorLeaf.position.set(w - 0.09, y0 - 0.02, 0);   // hinged on the east post; closed, the leaf runs west to the mullion; open it swings out to the south
    const lw = w - 0.09 - 0.22;
    bx(this.doorLeaf, -lw, -0.03, 0.12, 0, 0.03, 0.2, D.steelDark, '#3E4650'); bx(this.doorLeaf, -lw, -0.03, h - 0.17, 0, 0.03, h - 0.1, D.steelDark, '#3E4650');
    bx(this.doorLeaf, -lw, -0.03, 0.2, -lw + 0.07, 0.03, h - 0.17, D.steelDark, '#3E4650'); bx(this.doorLeaf, -0.07, -0.03, 0.2, 0, 0.03, h - 0.17, D.steelDark, '#3E4650');
    glassBox(this.doorLeaf, -lw + 0.07, -0.005, 0.2, -0.07, 0.005, h - 0.17, 0.2);
    bx(this.doorLeaf, -lw + 0.1, -0.07, 1.0, -lw + 0.15, -0.01, 1.35, '#5E6773', '#3E4650');   // the handle
    this.fz.add(gw); gw.add(this.doorLeaf);
    // mirror film: flat silver sheets on the glass (origin at the top edge so they can be pulled down), with flat sky bands
    const filmMat = () => { const m = toon({lit: D.mirror, shade: '#A9B9C6', zone: Z.out, opacity: 0.5, depthWrite: false, fog: false, emissive: false}); this.filmMats.push(m); return m; };
    const bandMat = () => { const m = toon({lit: '#FFFFFF', emissive: true, opacity: 0.45, depthWrite: false, fog: false}); this.filmMats.push(m); return m; };
    const filmSheet = (grp: THREE.Group, x0: number, x1: number, z0: number, z1: number, bands: [number, number, number][]) => {
      const sh = new THREE.Mesh(boxG(x0, -0.02, z0, x1, 0.0, z1), filmMat()); sh.userData.ink = 'none'; sh.userData.noShadow = true; sh.renderOrder = 6; sh.frustumCulled = false; grp.add(sh);
      for (const [a, b, c] of bands) { const bg = new THREE.BufferGeometry(); const zz = (u: number) => z1 - u * (z1 - z0);
        const pts = [[x0 + (x1 - x0) * a, zz(0.12)], [x0 + (x1 - x0) * b, zz(0.12)], [x0 + (x1 - x0) * (b + c), zz(0.55)], [x0 + (x1 - x0) * (a + c), zz(0.55)]];
        const pos = pts.flatMap(([x, z]) => [x, -0.025, z]); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
        const bm = new THREE.Mesh(bg, bandMat()); bm.userData.ink = 'none'; bm.userData.noShadow = true; bm.renderOrder = 7; bm.material.side = THREE.DoubleSide; bm.frustumCulled = false; grp.add(bm); }
    };
    // main film: group origin at the glass top (z = h - 0.1), geometry hangs below it
    this.filmMain.position.set(0, y0 - 0.005, h - 0.1); this.gwFilm(this.filmMain, -w + 0.09, 0.14, -(h - 0.22), 0, filmSheet);
    this.filmDoor.position.set(0, -0.045, h - 0.1); this.gwFilm(this.filmDoor, -lw + 0.07, -0.07, -(h - 0.3), 0, filmSheet);
    gw.add(this.filmMain); this.doorLeaf.add(this.filmDoor);
    // flat roof and its panels
    const P6 = (parent: THREE.Group, flatTop: number) => {
      const arr: THREE.Group[] = [];
      for (let i = 0; i < 6; i++) { const p = this.makePanel(); arr.push(p); parent.add(p); }
      void flatTop; return arr;
    };
    this.fz.add(this.flatSet); this.flatPanels = P6(this.flatSet, h + t);
    this.flatPanels.forEach((p, i) => { const c = i % 3, r = Math.floor(i / 3); p.position.set(-1.0 + c * 1.0, -0.4 + r * 0.8, h + t + 0.03); });
    // the curved roof: a shallow arch with the panels laid on it (hinged at the west edge so it can roll on like a lid)
    const R = 2.6, half = Math.asin(1.62 / R), sag = R - Math.sqrt(R * R - 1.62 * 1.62);
    const arc = new THREE.CylinderGeometry(R, R, 2.3, 28, 1, true, -half, half * 2);   // axis along Blender y, arch up (+z)
    arc.translate(0, 0, -(R - sag));
    this.domeShell = mesh(arc, D.steel, D.steelShade, {side: THREE.DoubleSide}); this.dome.add(this.domeShell);
    const apex = new THREE.Group(); this.dome.add(apex);
    for (let i = 0; i < 6; i++) { const p = this.makePanel(); const c = i % 3, r = Math.floor(i / 3), x = -0.95 + c * 0.95; const a = Math.asin(x / R);
      p.position.set(x, -0.4 + r * 0.8, Math.cos(a) * R - (R - sag) + 0.03); p.rotation.y = a; this.dome.add(p); this.domePanels.push(p); }
    // pivot: the dome rolls about its west foot, located at (−1.62, 0, h + t)
    this.dome.position.set(0, 0, h + t); // the arch springs from the roof level
    this.fz.add(this.dome);
    this.dome.userData.restZ = this.dome.position.z; this.dome.userData.sag = sag;
  }
  private gwFilm(g: THREE.Group, x0: number, x1: number, z0: number, z1: number, sheet: (g: THREE.Group, x0: number, x1: number, z0: number, z1: number, bands: [number, number, number][]) => void) {
    sheet(g, x0, x1, z0, z1, [[0.12, 0.2, 0.3], [0.42, 0.06, 0.3]]);
  }
  private makePanel() {
    const g = new THREE.Group();
    bx(g, -0.46, -0.33, -0.02, 0.46, 0.33, 0.03, D.panelFrame, '#6F8097');
    const face = mesh(boxG(-0.43, -0.3, 0.03, 0.43, 0.3, 0.04), D.panel, '#203A62', {t1: 0.15}, 'crease'); g.add(face);
    for (const x of [-0.143, 0.143]) { const l = new THREE.Mesh(boxG(x - 0.006, -0.3, 0.04, x + 0.006, 0.3, 0.043), toon({lit: '#1A3052', emissive: true, fog: false})); l.userData.ink = 'none'; l.userData.noShadow = true; g.add(l); }
    const gl = new THREE.CircleGeometry(0.06, 4); gl.scale(1.0, 0.6, 1); gl.translate(0.2, 0.17, 0.046);
    const gm = new THREE.Mesh(gl, toon({lit: '#FFFFFF', emissive: true, fog: false, side: THREE.DoubleSide, polygonOffset: true} as any)); gm.userData.ink = 'none'; gm.userData.noShadow = true; gm.name = 'glint'; g.add(gm);
    return g;
  }

  // ---------------------------------------------------------------- props: batteries, cord, ladder, crane, shovel, tumbleweed, chair, snow pile, mound
  private buildProps() {
    // batteries (the bars show the charge)
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(); g.position.set(BATT_X[i], BATT_Y, 0);
      bx(g, -0.2, -0.17, 0, 0.2, 0.17, 0.62, '#7C8794', '#59636F'); bx(g, -0.22, -0.19, 0.58, 0.22, 0.19, 0.66, '#5E6773', '#3E4650');
      bx(g, -0.05, -0.2, 0.66, 0.05, -0.14, 0.72, '#C9D2DC', '#8C97A5');
      const bars: THREE.Mesh[] = [];
      for (let k = 0; k < 4; k++) { const m = mesh(boxG(-0.12 + k * 0.065, -0.185, 0.14, -0.075 + k * 0.065, -0.17, 0.46), D.cyan, '#2A5A66', {emissive: true, fog: false}, 'none'); g.add(m); bars.push(m); }
      this.batteries.push({g, bars}); this.g.add(g);
    }
    // extension cord (a thick orange tube) from the socket over the small dune to a cut tip
    const pts: THREE.Vector3[] = [new THREE.Vector3(...SOCKET)];
    const gz = (x: number, y: number) => groundH(x, y) + 0.06;
    pts.push(new THREE.Vector3(SOCKET[0] + 0.25, SOCKET[1] - 0.05, 0.3), new THREE.Vector3(SOCKET[0] + 0.55, SOCKET[1] - 0.1, 0.07));
    for (const [x, y] of [[3.6, -1.0], [5.2, -1.6], [6.8, -1.1], [8.4, -0.5], [10, -1.3], [11.4, -1.0], [12.8, -0.8], [14.2, -1.2], [15.6, -0.9]] as const) pts.push(new THREE.Vector3(x, y, gz(x, y)));
    this.cordPath = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
    const tube = new THREE.TubeGeometry(this.cordPath, 180, 0.045, 8, false);
    this.cordIdx = tube.index!.count;
    this.cord = mesh(tube, D.cord, '#B8581C', {smooth: true, t1: 0}, 'line'); this.g.add(this.cord);
    const end = pts[pts.length - 1];
    const tip = mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 8), D.copper, '#8A5A2B', {}, 'line'); tip.rotation.set(0, 0, Math.PI / 2); this.cordTip.add(tip);
    for (let k = 0; k < 3; k++) { const wr = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), D.copper, '#8A5A2B', {}, 'none'); wr.position.set(0.1, 0.02 * (k - 1), 0.01 * k); wr.rotation.set(0, 0, Math.PI / 2 + 0.25 * (k - 1)); this.cordTip.add(wr); }
    this.cordTip.position.copy(end); this.g.add(this.cordTip);
    this.therm.g.position.set(...TH_OUT); this.therm.g.rotation.z = Math.PI; this.g.add(this.therm.g);
    this.buildPlant();
    // ladder (leans on the front of the freezer, west end)
    const L = this.ladder;
    for (const x of [-0.25, 0.25]) bx(L, x - 0.03, -0.03, 0, x + 0.03, 0.03, 2.5, '#C9A06A', '#8A6A3E');
    for (let i = 0; i < 7; i++) bx(L, -0.25, -0.025, 0.3 + i * 0.33, 0.25, 0.025, 0.34 + i * 0.33, '#8A6A3E', '#5E4528');
    L.position.set(-1.05, -1.65, 0.0); L.rotation.x = -0.22; this.g.add(L);
    // crane hook and cable (it lowers the glass wall)
    this.cable = mesh(new THREE.CylinderGeometry(0.03, 0.03, 12, 8), '#3A2A22', '#2A1A14', {}, 'line'); this.cable.rotation.x = Math.PI / 2; this.cable.position.z = 6;
    this.crane.add(this.cable);
    const hk = mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 14, Math.PI * 1.5), D.steelDark, '#3E4650', {}, 'line'); hk.rotation.set(Math.PI / 2, 0, 0); hk.position.z = -0.1; this.hook.add(hk);
    this.crane.add(this.hook); this.crane.position.set(0, -1.1, 0); this.g.add(this.crane);
    // shovel standing in the sand
    const hd = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 8), '#8A6440', '#5E4528', {}, 'line'); hd.rotation.x = Math.PI / 2; hd.position.z = 0.75; this.shovel.add(hd);
    const bl = mesh(boxG(-0.11, -0.012, -0.1, 0.11, 0.012, 0.22), D.steel, D.steelShade, {}, 'line'); this.shovel.add(bl);
    const gr = mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 12, Math.PI), '#8A6440', '#5E4528', {}, 'none'); gr.position.z = 1.42; this.shovel.add(gr);
    { const cr = new THREE.RingGeometry(0.07, 0.26, 20); cr.translate(0, 0, 0.012); const crm = new THREE.Mesh(cr, toon({lit: '#B98A4A', shade: '#9A6E36', zone: Z.out})); crm.userData.ink = 'none'; crm.userData.noShadow = true; this.shovel.add(crm);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, h = new THREE.IcosahedronGeometry(0.06, 0); h.scale(1, 0.8, 0.5); h.translate(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.02); this.shovel.add(mesh(h, D.sand, D.sandShade, {sandField: 0.5}, 'none')); } }
    this.g.add(this.shovel);
    // tumbleweed
    const tw = new THREE.IcosahedronGeometry(0.4, 1);
    const twm = mesh(tw, D.tumble, D.tumbleShade, {}, 'line'); this.tumble.add(twm);
    const tw2 = new THREE.IcosahedronGeometry(0.27, 0); const t2 = mesh(tw2, D.tumbleShade, '#6A4F28', {}, 'none'); t2.rotation.set(1, 2, 0); this.tumble.add(t2);
    this.g.add(this.tumble);
    // deck chair
    const C = this.chair;
    const fr = '#8A6440';
    for (const x of [-0.3, 0.3]) { bx(C, x - 0.025, -0.45, 0, x + 0.025, -0.4, 0.5, fr, '#5E4528'); bx(C, x - 0.025, 0.35, 0, x + 0.025, 0.4, 0.4, fr, '#5E4528'); }
    const seat = mesh(boxG(-0.33, -0.5, 0.44, 0.33, 0.25, 0.47), '#C8403A', '#92302B', {}, 'line'); seat.rotation.x = -0.15; C.add(seat);
    const back = mesh(boxG(-0.33, -0.03, -0.55, 0.33, 0.0, 0.5), '#C8403A', '#92302B', {}, 'line'); back.position.set(0, 0.38, 0.45); back.rotation.x = -0.55; C.add(back);
    C.position.set(2.7, -2.8, 0); C.rotation.z = 0.25; this.g.add(C);
    // snow pile (L2): a few faceted lumps, plus the chunks that tumble out of the truck
    const pr = rng(9);
    for (let i = 0; i < 6; i++) { const ic = new THREE.IcosahedronGeometry(1, 0); const m = mesh(ic, '#FFF9EE', '#A9C0EC', {snowSurf: 1, t1: -0.4}, 'crease'); const a = (i / 6) * Math.PI * 2;
      m.scale.set(0.8 + pr() * 0.3, 0.8 + pr() * 0.3, 0.7 + pr() * 0.3); m.position.set(Math.cos(a) * 0.45 * (i > 0 ? 1 : 0), Math.sin(a) * 0.45 * (i > 0 ? 1 : 0), 0.55 + (i === 0 ? 0.7 : 0)); m.rotation.set(pr(), pr(), pr()); this.pile.add(m); }
    this.pile.position.set(-1.7, 0.5, 0); this.g.add(this.pile);
    for (let i = 0; i < 14; i++) { const c = mesh(new THREE.IcosahedronGeometry(0.14 + (i % 3) * 0.04, 0), '#FFF9EE', '#A9C0EC', {snowSurf: 1, t1: -0.4}, 'line'); c.userData.noShadow = true; this.chunks.push(c); this.g.add(c); }
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.SphereGeometry(1, 20, 14), '#FFF9EE', '#A9C0EC', {smooth: true, t1: -0.4, snowSurf: 1}, 'line'); this.balls.push(b); this.g.add(b); }
    // sand mound over the freezer (after the storm) and a panel corner poking out of it
    const mg = new THREE.IcosahedronGeometry(1, 3); const pos = mg.getAttribute('position') as THREE.BufferAttribute; const mr = rng(77);
    for (let i = 0; i < pos.count; i++) { const k = 1 + (mr() - 0.5) * 0.045; pos.setXYZ(i, pos.getX(i) * 3.6 * k, pos.getY(i) * 3.0 * k, Math.max(pos.getZ(i), -0.2) * 3.5 * k); }
    mg.computeVertexNormals();
    const mm = mesh(mg, D.sand, D.sandShade, {t1: 0.05, sandField: 0.8, smooth: true}, 'line'); this.mound.add(mm); this.mound.position.set(0, 0, 0.0); this.g.add(this.mound);
    const pn = this.makePanel(); pn.position.set(0.3, 0.1, 3.55); pn.rotation.set(0.6, 0.35, 0.2); this.moundPanel.add(pn); this.mound.add(this.moundPanel);
    // sand sliding over the dome (L14): a stream of flat orange chips
    for (const x of BATT_X) this.ao(x, BATT_Y, 0.34, 0.28, 0.4);
    this.ao(TH_OUT[0], TH_OUT[1], 0.4, 0.3, 0.4); this.ao(2.7, -2.8, 0.7, 0.7, 0.3); this.ao(-1.05, -1.6, 0.4, 0.15, 0.35);
    for (let i = 0; i < 26; i++) { const c = mesh(boxG(-0.07, -0.07, -0.015, 0.07, 0.07, 0.015), D.sand, D.sandShade, {}, 'none'); c.userData.noShadow = true; this.sandSlide.push(c); this.g.add(c); }
  }

  // ---------------------------------------------------------------- the greenhouse sprout (a potted plant inside the freezer)
  private buildPlant() {
    const P = this.plant, lit = (m: THREE.Mesh) => this.useIn(m);
    const pot = mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.15, 12), '#C8703A', '#92502A', {}, 'line'); pot.rotation.x = Math.PI / 2; pot.position.z = 0.075; lit(pot); P.add(pot);
    const soil = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 12), '#5A3A28', '#3E2818', {}, 'none'); soil.rotation.x = Math.PI / 2; soil.position.z = 0.15; lit(soil); P.add(soil);
    const stem = mesh(new THREE.CylinderGeometry(0.012, 0.016, 1, 6), '#7C9A45', '#5D7A32', {}, 'line'); stem.rotation.x = Math.PI / 2; stem.userData.stem = true; lit(stem); P.add(stem); this.plantParts.push(stem);
    for (const k of [-1, 1]) { const lf = mesh(sphG(0, 0, 0, 0.1, 1.5, 0.35, 0.8, 10), '#8CB04A', '#5D7A32', {}, 'line'); lit(lf); lf.userData.leaf = k; P.add(lf); this.plantParts.push(lf); }
    for (let i = 0; i < 5; i++) { const pe = mesh(sphG(0, 0, 0, 0.045, 1, 0.5, 1.5, 8), '#F5D142', '#C9A020', {}, 'none'); lit(pe); pe.rotation.z = (i / 5) * Math.PI * 2; pe.position.set(Math.cos((i / 5) * Math.PI * 2) * 0.06, Math.sin((i / 5) * Math.PI * 2) * 0.06, 0); this.plantFlower.add(pe); }
    const ce = mesh(sphG(0, 0, 0, 0.03, 1, 1, 1, 8), '#E8762B', '#B8581C', {}, 'none'); lit(ce); this.plantFlower.add(ce); P.add(this.plantFlower);
    P.position.set(-0.35, -0.25, 0.12 + 0.0); this.fz.add(P);
  }
  /** g: 0 = just the pot, 1 = stem and two leaves, 2 = taller with a flower */
  setPlant(g: number) {
    const h = 0.04 + 0.32 * Math.min(g, 1) + 0.28 * Math.max(0, g - 1);
    for (const m of this.plantParts) {
      if (m.userData.stem) { m.scale.set(1, h, 1); m.position.z = 0.15 + h / 2; }
      else { const k = m.userData.leaf as number, ls = Math.min(1, g * 1.2) * (1 + 0.5 * Math.max(0, g - 1)); m.scale.setScalar(Math.max(0.001, ls)); m.position.set(k * 0.11 * ls, 0, 0.15 + h * 0.62); m.rotation.y = k * 0.5; }
    }
    this.plantFlower.visible = g > 1.05; this.plantFlower.position.set(0, 0, 0.15 + h + 0.03); this.plantFlower.scale.setScalar(Math.min(1, (g - 1.05) * 3));
  }

  // ---------------------------------------------------------------- the dump truck
  private buildVehicles() {
    const T = this.truck;     // faces -x (cab at the west end); origin under the rear axle
    bx(T, -4.1, -0.9, 0.35, 0.3, 0.9, 0.62, D.steelDark, '#3E4650');             // chassis
    bx(T, -4.2, -0.92, 0.5, -2.6, 0.92, 2.0, D.truck, D.truckShade);              // cab
    bx(T, -4.25, -0.8, 1.15, -4.18, 0.8, 1.85, '#DDF6FA', '#B9CFD9', {opacity: 0.6} as any);   // windscreen
    bx(T, -4.35, -0.95, 0.4, -4.2, 0.95, 0.7, D.steelDark, '#3E4650');           // bumper
    for (const [x, y] of [[-3.5, 0.95], [-3.5, -0.95], [-0.2, 0.95], [-0.2, -0.95], [-1.3, 0.95], [-1.3, -0.95]] as const) {
      const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14), D.wheel, '#2A1A14', {}, 'line'); w.rotation.x = Math.PI / 2; w.position.set(x, y > 0 ? y + 0.05 : y - 0.05, 0.5); T.add(w); this.wheels.push(w);
    }
    this.bed.position.set(0.3, 0, 0.75);   // hinge at the rear
    const bd = this.bed;
    bx(bd, -3.4, -0.95, 0, 0, 0.95, 0.12, D.steel, D.steelShade); bx(bd, -3.4, -1.0, 0.1, 0, -0.9, 1.35, D.truck, D.truckShade); bx(bd, -3.4, 0.9, 0.1, 0, 1.0, 1.35, D.truck, D.truckShade);
    bx(bd, -3.45, -1.0, 0.1, -3.35, 1.0, 1.5, D.truck, D.truckShade);
    const load = mesh(new THREE.IcosahedronGeometry(1, 1), '#FFF9EE', '#A9C0EC', {snowSurf: 1, t1: -0.4}, 'crease'); load.scale.set(1.6, 0.8, 0.45); load.position.set(-1.7, 0, 1.15); load.name = 'load'; bd.add(load);
    T.add(bd); T.visible = false; this.g.add(T);
  }
}
