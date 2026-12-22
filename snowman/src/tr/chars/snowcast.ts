// The Snowman and the Camel of "How to keep a snowman alive in the desert". Both are rigged toon figures built in code
// (never Sculta). Local frame (three.js): y up, facing +z, origin on the ground. The Builder lives in cast3d.ts.
import * as THREE from 'three';
import {ink, newId, toon, U, type ToonOpts} from '../materials';
import {D, P, hex} from '../palette';
import {shadeOf} from './cast3d';
import {clamp, lerp, smooth} from '../math';

const sph = (r: number, sx = 1, sy = 1, sz = 1, w = 24, h = 16) => { const g = new THREE.SphereGeometry(r, w, h); g.scale(sx, sy, sz); return g; };
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

// ------------------------------------------------------------------ the Snowman
export type SnowFace = 'blank' | 'smile' | 'shocked' | 'wink';
export type SnowState = {
  melt: number; sag: number;            // 0..1: the L3 melt, the L7 droop
  face: SnowFace; stones: number;       // 0..1: how many stones are pressed in (eyes first, then the smile)
  nose: 'none' | 'carrot' | 'bitten' | 'plastic'; noseK: number; scarf: number;
  yaw: number; wobble: number; squash: number; armUp: number; sweat: number; breath: number;
};
export const SNOW0: SnowState = {melt: 0, sag: 0, face: 'blank', stones: 0, nose: 'none', noseK: 1, scarf: 0, yaw: 0, wobble: 0, squash: 0, armUp: 0, sweat: 0, breath: 0};

export class Snowman {
  root = new THREE.Group();
  /** per-figure light: inside the freezer he is lit by the cyan glow (or the amber sun), never by the key */
  uL = {value: new THREE.Vector3(0, 0.5, 0.86).normalize()}; uMul = {value: new THREE.Vector3(1, 1, 1)}; uAdd = {value: new THREE.Vector3()};
  mats: THREE.ShaderMaterial[] = [];
  base: THREE.Mesh; mid: THREE.Mesh; head = new THREE.Group(); headMesh: THREE.Mesh; faceMesh: THREE.Mesh; faceMat: THREE.ShaderMaterial;
  canvas = document.createElement('canvas'); ctx = this.canvas.getContext('2d')!; tex: THREE.CanvasTexture; key = '';
  nose: Record<string, THREE.Group> = {}; scarf = new THREE.Group(); arms: THREE.Group[] = []; puddle: THREE.Mesh; glint: THREE.Mesh;
  wet: THREE.Mesh; sheen: THREE.Mesh; puddleWet: THREE.Mesh; crumbs: THREE.Mesh[] = []; ripples: THREE.Mesh[] = []; time = 0;
  S = 0.27;
  static R = [0.42, 0.32, 0.24];
  constructor() {
    const R = Snowman.R;
    const SN_L = '#FFF9EE', SN_S = '#A9C0EC';
    this.base = this.mk(sph(R[0], 1, 1, 1, 40, 28), SN_L, SN_S, false, {snowSurf: 1, t1: -0.4}); this.root.add(this.base);
    this.mid = this.mk(sph(R[1], 1, 1, 1, 36, 24), SN_L, SN_S, false, {snowSurf: 1, t1: -0.4}); this.root.add(this.mid);
    this.root.add(this.head);
    this.headMesh = this.mk(sph(R[2], 1, 1, 1, 36, 26), SN_L, SN_S, false, {snowSurf: 0.9, t1: -0.4}); this.head.add(this.headMesh);
    // the face: a decal on the front half of the head (stone eyes, stone smile, round mouth)
    this.canvas.width = this.canvas.height = 512;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 4;
    const g = new THREE.SphereGeometry(R[2] * 1.008, 40, 30, 0, Math.PI);
    const pos = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + this.S) / (2 * this.S), (pos.getY(i) + this.S) / (2 * this.S));
    this.faceMat = this.own(toon({lit: '#FFFFFF', shade: '#E3EDF4', smooth: true, map: this.tex, cutout: true, t1: -0.5}));
    this.faceMesh = new THREE.Mesh(g, this.faceMat); this.faceMesh.userData.ink = 'none'; this.head.add(this.faceMesh);
    // noses: a real carrot, a bitten one, the glossy plastic one with a tag (all point +z)
    const carrot = (len: number, lit: string, shade: string, bitten = false, plastic = false) => {
      const gr = new THREE.Group();
      const cg = new THREE.ConeGeometry(0.04, len, 12); cg.rotateX(Math.PI / 2); cg.translate(0, 0, len / 2);
      gr.add(this.mk(cg, lit, shade));
      if (bitten) { const bt = sph(0.02, 1, 1, 1, 8, 6); bt.translate(0.02, 0.012, len - 0.02); const m = this.mk(bt, D.snow, D.snowShade); m.userData.ink = 'none'; gr.add(m); }
      if (plastic) {
        const gd = new THREE.CircleGeometry(0.013, 4); gd.translate(0.016, 0.024, len * 0.4);
        const gm = this.own(toon({lit: '#FFFFFF', emissive: true, side: THREE.DoubleSide, fog: false})); const gmesh = new THREE.Mesh(gd, gm); gmesh.userData.ink = 'none'; gmesh.rotation.y = 0.5; gr.add(gmesh);
        const tg = new THREE.BoxGeometry(0.03, 0.04, 0.004); tg.translate(-0.012, -0.05, len * 0.22); gr.add(this.mk(tg, '#F4F8FB', '#CFE0EE', true));
      }
      gr.position.set(0, -0.012, R[2] * 0.93); gr.visible = false; this.head.add(gr); return gr;
    };
    this.nose.carrot = carrot(0.22, D.carrot, '#B8581C'); this.nose.bitten = carrot(0.13, D.carrot, '#B8581C', true); this.nose.plastic = carrot(0.22, D.carrot, '#C85A18', false, true);
    // scarf: a red ring round the neck and two tails
    const sc = new THREE.TorusGeometry(R[2] * 0.82, 0.045, 10, 28); sc.rotateX(Math.PI / 2); this.scarf.add(this.mk(sc, D.scarf, shadeOf(D.scarf), true));
    const tl = new THREE.BoxGeometry(0.075, 0.2, 0.022); tl.translate(0.07, -0.12, R[2] * 0.8); const tm = this.mk(tl, D.scarf, shadeOf(D.scarf)); tm.rotation.z = 0.1; this.scarf.add(tm);
    const tl2 = new THREE.BoxGeometry(0.07, 0.14, 0.022); tl2.translate(0.03, -0.09, R[2] * 0.86); this.scarf.add(this.mk(tl2, '#B03A34', shadeOf(D.scarf)));
    this.scarf.visible = false; this.root.add(this.scarf);
    // twig arms
    for (const k of [1, -1]) {
      const a = new THREE.Group();
      const tw = new THREE.CylinderGeometry(0.014, 0.022, 0.62, 6); tw.translate(0, -0.31, 0); a.add(this.mk(tw, D.twig, shadeOf(D.twig)));
      for (const [y, l, an] of [[-0.3, 0.17, 0.9], [-0.47, 0.12, -0.8]] as const) { const br = new THREE.CylinderGeometry(0.008, 0.013, l, 5); br.translate(0, -l / 2, 0); const m = this.mk(br, D.twig, shadeOf(D.twig)); m.position.set(0, y, 0); m.rotation.z = an * k; a.add(m); }
      this.arms.push(a); this.root.add(a);
    }
    // wet sand round the base (it darkens and grows as he melts), meltwater sheen, snow crumbs
    const flatDisc = (r: number, y: number) => { const g = new THREE.CircleGeometry(r, 40); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
    this.wet = new THREE.Mesh(flatDisc(1, 0.006), this.own(toon({lit: '#B88A4C', shade: '#9A6E36', zone: 0}))); this.wet.userData.ink = 'none'; this.wet.userData.noShadow = true; this.wet.visible = false; this.root.add(this.wet);
    this.sheen = new THREE.Mesh(flatDisc(1, 0.011), this.own(toon({lit: '#D6EAF2', shade: '#B8D2E0', zone: 0, opacity: 0.4, depthWrite: false, fog: false}))); this.sheen.userData.ink = 'none'; this.sheen.userData.noShadow = true; this.sheen.visible = false; this.root.add(this.sheen);
    for (let i = 0; i < 8; i++) { const a = i * 2.4, rr = 0.55 + (i % 4) * 0.16, c = new THREE.IcosahedronGeometry(0.03 + (i % 3) * 0.015, 0); c.translate(Math.cos(a) * rr, 0.025, Math.sin(a) * rr);
      const m = this.mk(c, '#FFF9EE', '#9DB6E8', true, {snowSurf: 0.5}); m.visible = false; this.crumbs.push(m); }
    // the puddle (L3): a dark wet ring, water that picks up the sky, two glints, slow ripples, sticks partly sunk
    this.puddleWet = new THREE.Mesh(flatDisc(1.2, 0.008), this.own(toon({lit: '#A87A3E', shade: '#8A6030', zone: 0}))); this.puddleWet.userData.ink = 'none'; this.puddleWet.userData.noShadow = true; this.puddleWet.visible = false; this.root.add(this.puddleWet);
    this.puddle = this.mk(flatDisc(1, 0.014), '#BFE0EC', '#9CC4D6', true); this.puddle.visible = false; this.root.add(this.puddle);
    const gl = new THREE.CircleGeometry(0.12, 5); gl.rotateX(-Math.PI / 2); gl.scale(1.8, 1, 0.45); gl.translate(-0.25, 0.02, -0.2);
    this.glint = new THREE.Mesh(gl, this.own(toon({lit: '#FFFFFF', emissive: true, fog: false}))); this.glint.userData.ink = 'none'; this.puddle.add(this.glint);
    const gl2 = new THREE.CircleGeometry(0.07, 5); gl2.rotateX(-Math.PI / 2); gl2.scale(1.6, 1, 0.4); gl2.translate(0.3, 0.02, 0.18);
    const g2m = new THREE.Mesh(gl2, this.glint.material); g2m.userData.ink = 'none'; this.puddle.add(g2m);
    for (let k = 0; k < 2; k++) { const rg = new THREE.RingGeometry(0.92, 1.0, 40); rg.rotateX(-Math.PI / 2); rg.translate(0, 0.022, 0);
      const rm = new THREE.Mesh(rg, this.own(toon({lit: '#FFFFFF', emissive: true, opacity: 0.6, depthWrite: false, fog: false}))); rm.userData.ink = 'none'; rm.userData.noShadow = true; this.puddle.add(rm); this.ripples.push(rm); }
    this.root.visible = false;
  }
  private own(m: THREE.ShaderMaterial) { m.uniforms.uL = this.uL; m.uniforms.uMul = this.uMul; m.uniforms.uAdd = this.uAdd; this.mats.push(m); return m; }
  private mk(g: THREE.BufferGeometry, lit: string, shade: string, flat = false, o: Partial<ToonOpts> = {}) {
    const m = this.own(toon({lit, shade, smooth: !flat, t1: -0.1, ...o})); const mesh = ink(new THREE.Mesh(g, m), 'line', newId()); mesh.frustumCulled = false;
    this.root.add(mesh); return mesh;
  }
  drawFace(face: SnowFace, stones: number, sweat: number, lw: number) {
    const key = `${face}|${stones.toFixed(2)}|${sweat.toFixed(2)}`; if (key === this.key) return; this.key = key;
    const c = this.ctx, N = 512, k = N / (2 * this.S);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N); c.setTransform(k, 0, 0, -k, this.S * k, this.S * k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const stone = (x: number, y: number, rx: number, ry = rx) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = D.stone; c.fill(); c.lineWidth = lw * 0.6; c.strokeStyle = P.ink; c.stroke();
      c.beginPath(); c.arc(x - rx * 0.3, y + ry * 0.35, Math.min(rx, ry) * 0.28, 0, Math.PI * 2); c.fillStyle = '#FFFFFF'; c.fill(); };
    if (face === 'blank') return;
    const eyes = clamp(stones * 2.4, 0, 2);   // 0..2 eyes
    for (const [i, x] of [[0, -0.075], [1, 0.075]] as const) {
      if (eyes <= i) continue;
      const pop = clamp(eyes - i, 0, 1);
      if (face === 'shocked') { c.beginPath(); c.arc(x, 0.035, 0.036, 0, Math.PI * 2); c.fillStyle = '#F4F8FB'; c.fill(); c.lineWidth = lw * 0.9; c.strokeStyle = P.ink; c.stroke(); stone(x, 0.035, 0.014); }
      else if (face === 'wink' && i === 1) { c.beginPath(); c.moveTo(x - 0.028, 0.034); c.quadraticCurveTo(x, 0.014, x + 0.028, 0.034); c.lineWidth = lw * 1.8; c.strokeStyle = D.stone; c.stroke(); }
      else stone(x, 0.035, 0.024 * pop, 0.027 * pop);
    }
    const sm = clamp((stones - 0.42) / 0.58, 0, 1);
    if (face === 'shocked') { stone(0, -0.08, 0.026, 0.034); }
    else if (sm > 0) {
      const N2 = 7;
      for (let i = 0; i < N2; i++) { if (i / N2 > sm) break; const a = Math.PI * (1.14 + (0.72 * i) / (N2 - 1)); stone(Math.cos(a) * 0.105, 0.012 + Math.sin(a) * 0.095, 0.0125, 0.0115); }
    }
    if (sweat > 0.01) { const sx = 0.14, sy = 0.16 - sweat * 0.02; c.beginPath(); c.moveTo(sx, sy + 0.04); c.quadraticCurveTo(sx + 0.026, sy - 0.006, sx, sy - 0.02); c.quadraticCurveTo(sx - 0.026, sy - 0.006, sx, sy + 0.04); c.fillStyle = '#CFEFF6'; c.fill(); c.lineWidth = lw * 0.7; c.strokeStyle = P.ink; c.stroke(); }
    this.tex.needsUpdate = true;
  }
  /** pose the figure (all in local space; place it with root.position / root.rotation) */
  set(st: SnowState) {
    const R = Snowman.R, m = clamp(st.melt), k = Math.max(Math.pow(m, 0.7), st.sag), wob = st.wobble;
    const gone = 1 - smooth(0.94, 1.0, m);
    const sy0 = 1 - 0.78 * k, sx0 = 1 + 0.55 * k, sy1 = 1 - 0.72 * k, sx1 = 1 + 0.5 * k, sy2 = 1 - 0.35 * k * (1 - smooth(0.7, 0.9, m)), sx2 = 1 + 0.25 * k;
    const sq = 1 - 0.07 * st.squash;
    const hb = 2 * R[0] * sy0, cb = hb / 2;
    const hm = 2 * R[1] * sy1, cm = hb - 0.1 * sy1 + hm / 2;
    const hh = 2 * R[2] * sy2, slide = smooth(0.68, 0.9, m), chStack = cm + hm / 2 - 0.08 + hh / 2;
    const ch = lerp(chStack, R[2] * sy2 * 0.9, slide);
    this.base.scale.set(sx0 * gone, sy0 * gone * sq, sx0 * gone); this.base.position.set(0, cb * gone, 0);
    this.mid.scale.set(sx1 * gone, sy1 * gone * sq, sx1 * gone); this.mid.position.set(Math.sin(wob) * 0.01, cm * gone, 0);
    this.head.position.set(lerp(Math.sin(wob * 1.3) * 0.015, 0.62, slide), ch, lerp(0, 0.12, slide)); this.head.scale.set(sx2 * (1 - 0.0), sy2 * sq, sx2);
    this.head.scale.multiplyScalar(lerp(1, 0.0001 + 1 - smooth(0.9, 1, m), slide));
    this.head.rotation.set(0, 0, lerp(Math.sin(wob * 1.7) * 0.02, -0.5, slide));
    this.root.rotation.y = st.yaw;
    // face parts follow the head and are drawn bigger on a squashed head
    this.faceMesh.visible = st.face !== 'blank' && slide < 0.5;
    // noses
    for (const [n, g] of Object.entries(this.nose)) { g.visible = st.nose === n && slide < 0.5; g.position.z = R[2] * 0.93 + (1 - st.noseK) * 0.16; }
    // scarf: pops on, sits at the base of the head
    this.scarf.visible = st.scarf > 0.01 && slide < 0.5; this.scarf.position.set(this.head.position.x, ch - R[2] * sy2 * 0.78, 0); this.scarf.scale.setScalar(st.scarf);
    // arms
    const armY = cm + hm * 0.05;
    this.arms.forEach((a, i) => {
      const side = i === 0 ? 1 : -1;
      const ground = m;
      a.position.set(side * R[1] * sx1 * 0.92 * (1 - ground) + side * 0.35 * ground, armY * (1 - ground) + 0.02 * ground, 0.02 * (1 - ground) - 0.1 * ground * side);
      a.rotation.set(0, 0, side * lerp(0.95 - 0.9 * st.armUp + 0.1 * Math.sin(wob * 2 + i), 1.5, ground));
      a.rotation.x = ground * 1.3 * side; a.visible = true;
    });
    // puddle
    const pu = smooth(0.12, 1, m), pv = m > 0.15 && st.nose === 'none';
    this.puddle.visible = pv; this.puddleWet.visible = pv; this.puddle.scale.set(0.4 + 0.75 * pu, 1, 0.4 + 0.75 * pu); this.puddleWet.scale.set(0.4 + 0.78 * pu, 1, 0.4 + 0.78 * pu);
    this.ripples.forEach((r, i) => { const u = (this.time * 0.45 + i * 0.5) % 1; r.scale.set(0.25 + 0.75 * u, 1, 0.25 + 0.75 * u); (r.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.55 * (1 - u); });
    // wet sand and meltwater sheen round the base while he is still standing; crumbs come off him as he melts
    const wetOn = m > 0.02 && !pv; this.wet.visible = wetOn; this.sheen.visible = wetOn;
    const wr = 0.55 + 0.7 * smooth(0.02, 0.8, m); this.wet.scale.set(wr, 1, wr); this.sheen.scale.set(wr * 0.82, 1, wr * 0.82);
    this.crumbs.forEach((c, i) => { c.visible = m > 0.08 + i * 0.07 && !pv; });
    this.root.visible = true;
  }
  light(l: THREE.Vector3, mul: THREE.Vector3, add: THREE.Vector3) { this.uL.value.copy(l).normalize(); this.uMul.value.copy(mul); this.uAdd.value.copy(add); }
  /** world position of the nose tip and of the mouth (for breath), in scene space */
  mouthPos() { const v = new THREE.Vector3(0, -0.09, Snowman.R[2] * 0.98); this.head.updateWorldMatrix(true, false); return v.applyMatrix4(this.head.matrixWorld); }
}

// ------------------------------------------------------------------ the Camel
export type CamelPose = {
  walk: number; phase: number; neckTo?: THREE.Vector3;   // neckTo: a world point the muzzle reaches for
  neckLift: number; jaw: number; lids: number; lip: number; chew: number; sniff: number; headDip: number;
};
export const CAMEL0: CamelPose = {walk: 0, phase: 0, neckLift: 0, jaw: 0, lids: 0.55, lip: 0, chew: 0, sniff: 0, headDip: 0};

export class Camel {
  root = new THREE.Group(); body = new THREE.Group(); legs: {hip: THREE.Group; knee: THREE.Group}[] = [];
  neckSeg: THREE.Mesh[] = []; neckJ: THREE.Mesh[] = []; head = new THREE.Group(); jaw = new THREE.Group(); lids: THREE.Mesh[] = []; upperLip: THREE.Mesh; lowerLip: THREE.Mesh;
  mats: THREE.ShaderMaterial[] = []; tail: THREE.Group = new THREE.Group();
  static N0 = new THREE.Vector3(0, 1.62, 0.78);
  constructor() {
    this.root.add(this.body);
    const mk = (g: THREE.BufferGeometry, lit: string, shade?: string, parent: THREE.Object3D = this.body, role: 'line' | 'none' = 'line') => {
      const m = toon({lit, shade: shade ?? shadeOf(lit), smooth: true, t1: -0.3}); this.mats.push(m);
      const mesh = new THREE.Mesh(g, m); if (role === 'line') ink(mesh, 'line', newId()); else mesh.userData.ink = 'none'; mesh.frustumCulled = false; parent.add(mesh); return mesh;
    };
    const C = D.camel, CS = D.camelShade;
    mk(sph(0.42, 1, 0.95, 2.1, 26, 18), C, CS).position.set(0, 1.35, 0);
    mk(sph(0.3, 0.9, 1.15, 1.0), C, CS).position.set(0, 1.82, -0.08);        // the hump
    mk(sph(0.34, 0.9, 0.85, 0.9), C, CS).position.set(0, 1.3, -0.6);          // rump
    const tl = new THREE.CylinderGeometry(0.03, 0.05, 0.7, 8); tl.translate(0, -0.35, 0); const tm = mk(tl, C, CS, this.tail); this.tail.position.set(0, 1.5, -0.95); this.tail.rotation.x = -0.35; void tm; this.body.add(this.tail);
    for (const [x, z, front] of [[0.2, 0.55, 1], [-0.2, 0.55, 1], [0.2, -0.6, 0], [-0.2, -0.6, 0]] as const) {
      const hip = new THREE.Group(); hip.position.set(x, 1.1, z); this.body.add(hip);
      const th = new THREE.CapsuleGeometry(0.085, 0.5, 4, 10); th.translate(0, -0.3, 0); mk(th, C, CS, hip);
      const knee = new THREE.Group(); knee.position.set(0, -0.55, 0); hip.add(knee);
      const sh = new THREE.CapsuleGeometry(0.065, 0.42, 4, 10); sh.translate(0, -0.27, 0); mk(sh, C, CS, knee);
      const ft = sph(0.1, 1, 0.55, 1.3, 12, 8); ft.translate(0, -0.55, 0.04); mk(ft, '#8A6A3E', '#6A4F2C', knee);
      this.legs.push({hip, knee}); void front;
    }
    // neck: tapered segments along a curve (rebuilt every frame)
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); const s = mk(cg, C, CS); this.neckSeg.push(s);
      const jg = sph(1, 1, 1, 1, 12, 8); const j = mk(jg, C, CS); this.neckJ.push(j);
    }
    // head
    this.body.add(this.head);
    mk(sph(0.15, 1, 0.95, 1.15), C, CS, this.head);
    const mz = mk(sph(0.1, 0.95, 0.85, 1.35), '#D9B07A', '#B38A55', this.head); mz.position.set(0, -0.03, 0.2);
    this.upperLip = mk(sph(0.075, 1.15, 0.5, 1.1), '#E0B685', '#B8905C', this.head); this.upperLip.position.set(0, -0.075, 0.3);
    this.head.add(this.jaw); this.jaw.position.set(0, -0.07, 0.04);
    const jw = mk(sph(0.08, 0.95, 0.5, 1.5), '#D9B07A', '#B38A55', this.jaw); jw.position.set(0, -0.02, 0.15);
    this.lowerLip = mk(sph(0.06, 1.1, 0.5, 1.0), '#E0B685', '#B8905C', this.jaw); this.lowerLip.position.set(0, -0.03, 0.28);
    for (const q of [-1, 1]) {
      const eye = mk(sph(0.026, 1, 1, 0.8, 10, 8), '#1B100C', '#1B100C', this.head); eye.position.set(q * 0.115, 0.06, 0.1);
      const lid = mk(new THREE.SphereGeometry(0.037, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), C, CS, this.head); lid.position.set(q * 0.116, 0.06, 0.1); lid.rotation.set(0.3, 0, q * 0.5); this.lids.push(lid);
      const ear = new THREE.ConeGeometry(0.04, 0.12, 8); const em = mk(ear, C, CS, this.head); em.position.set(q * 0.1, 0.15, -0.04); em.rotation.z = -q * 0.6;
      const nos = mk(sph(0.012, 1, 1, 0.5, 6, 5), '#3B2A22', '#3B2A22', this.head, 'none'); nos.position.set(q * 0.035, -0.0, 0.33);
    }
    this.root.visible = false;
  }
  /** pose in local space; the neck curve reaches for neckTo (scene space) when given */
  set(p: CamelPose) {
    this.root.visible = true;
    const w = p.walk, ph = p.phase * Math.PI * 2;
    const dirs = [0, Math.PI, Math.PI, 0];  // diagonal pairs: front-left + back-right swing together
    this.legs.forEach((l, i) => { const q = ph + dirs[i]; l.hip.rotation.x = Math.sin(q) * 0.5 * w; l.knee.rotation.x = Math.max(0, Math.cos(q + 0.6)) * 0.7 * w; });
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.03 * w;
    this.tail.rotation.x = -0.35 + Math.sin(ph * 0.5) * 0.15;
    // neck
    this.root.updateMatrixWorld(true);
    const N0 = Camel.N0.clone();
    let H = new THREE.Vector3(0, 2.28 + p.neckLift, 1.42 + 0.1 * p.sniff - 0.15 * p.headDip);
    if (p.neckTo) { H = this.body.worldToLocal(p.neckTo.clone()); H.z -= 0.34; H.y += 0.09; }   // the muzzle (0.34 m in front of the head centre)
    const C1 = N0.clone().add(new THREE.Vector3(0, 0.75, -0.05)).lerp(H.clone().add(new THREE.Vector3(0, 0.3, -0.3)), 0.3);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8, a = N0.clone().multiplyScalar((1 - u) * (1 - u)), b = C1.clone().multiplyScalar(2 * u * (1 - u)), c = H.clone().multiplyScalar(u * u); pts.push(a.add(b).add(c)); }
    for (let i = 0; i < 8; i++) {
      const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), len = d.length(), r0 = lerp(0.2, 0.095, i / 8), r1 = lerp(0.2, 0.095, (i + 1) / 8), r = (r0 + r1) / 2;
      const s = this.neckSeg[i]; s.position.copy(a).add(b).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); s.scale.set(r, len * 1.02, r);
      const j = this.neckJ[i]; j.position.copy(a); j.scale.setScalar(r0);
    }
    this.neckJ[7].position.copy(pts[8]); this.neckJ[7].scale.setScalar(0.097);
    // head sits at the end of the neck, pointing along it then down (or at the target)
    this.head.position.copy(pts[8]);
    const tip = pts[8].clone().sub(pts[7]).normalize();
    const hd = p.neckTo ? new THREE.Vector3(0, -0.05, 1).applyQuaternion(new THREE.Quaternion()).normalize() : new THREE.Vector3(0, -0.45 - 0.3 * p.headDip, 1).normalize();
    const forward = p.neckTo ? new THREE.Vector3(p.neckTo.x, p.neckTo.y, p.neckTo.z).applyMatrix4(this.body.matrixWorld.clone().invert()).sub(pts[8]).normalize() : hd.lerp(tip, 0.25).normalize();
    this.head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), forward);
    // jaw, chew, lids, lip
    const chew = Math.abs(Math.sin(p.chew * 14)) * 0.12 * (p.chew > 0 ? 1 : 0);
    this.jaw.rotation.x = p.jaw * 0.55 + chew; this.lowerLip.position.y = -0.03 - 0.03 * p.jaw;
    this.lids.forEach((l, i) => { l.rotation.x = lerp(-1.1, 0.3, p.lids) + (i === 1 ? 0 : 0); });
    this.upperLip.position.set(0, -0.075 + 0.04 * p.lip, 0.3 - 0.03 * p.lip); this.upperLip.scale.set(1 + 0.2 * p.lip, 1 + 0.4 * p.lip, 1);
  }
}
void U; void hex; void mix3;
