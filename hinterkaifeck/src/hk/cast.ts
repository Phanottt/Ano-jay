// Flat 2D cut-outs standing in the 3D world: a yaw-only billboard (always upright, turned to the camera) carrying a canvas the
// character is redrawn into every frame. The canvas covers only the part of the figure that is on screen, at about 1.3 texels per
// screen pixel, so a full-body wide shot and a face close-up are equally crisp.
import * as THREE from 'three';
import {idMat, newId, U} from './materials';
import {contactShadow} from './fx';
import {LANTERN, setLine} from './chars/draw';

export type Bounds = {x0: number; x1: number; y0: number; y1: number};

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform sampler2D map; uniform vec3 uTint; uniform vec3 uWarm; uniform float uWarmK; uniform float uA;
varying vec2 vUv;
void main(){
  vec4 c = texture2D(map, vUv);
  float a = clamp((c.a - 0.5) / max(fwidth(c.a), 1e-3) + 0.5, 0.0, 1.0);
  if (a < 0.01) discard;
  vec3 col = c.rgb / max(c.a, 1e-3);
  col = col * uTint;
  col = mix(col, col * vec3(1.12, 1.0, 0.8) + uWarm * 0.08, uWarmK);
  gl_FragColor = vec4(col, a * uA);
}`;

const SCREEN = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export class Cutout {
  canvas = document.createElement('canvas');
  ctx = this.canvas.getContext('2d')!;
  tex = new THREE.CanvasTexture(this.canvas);
  mat: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
  holder = new THREE.Group();
  shadow = contactShadow();
  /** local rect currently drawn (metres) and canvas scale (px per metre) */
  rect: Bounds = {x0: -1, x1: 1, y0: 0, y1: 2}; k = 100;
  lantern: THREE.Vector3 | null = null;
  constructor(public bounds: Bounds, public name: string, shadowR: [number, number] = [0.42, 0.16]) {
    this.tex.minFilter = THREE.LinearFilter; this.tex.magFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.tex.premultiplyAlpha = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: false, alphaToCoverage: true, side: THREE.DoubleSide,
      uniforms: {map: {value: this.tex}, uTint: {value: new THREE.Vector3(1, 1, 1)}, uWarm: {value: new THREE.Vector3(0.95, 0.7, 0.3)},
        uWarmK: {value: 0}, uA: {value: 1}},
    });
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0.5, 0.5, 0);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.userData.ink = 'occlude';
    const im = idMat(newId(), false, false, this.tex); im.side = THREE.DoubleSide; im.uniforms.uDyn.value = 1;
    this.mesh.userData.idMat = im;
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.holder.add(this.mesh);
    this.shadow.obj.scale.set(shadowR[0] / 0.42, 1, shadowR[1] / 0.16);
  }
  addTo(scene: THREE.Object3D) { scene.add(this.holder); scene.add(this.shadow.obj); }
  hide() { this.holder.visible = false; this.shadow.obj.visible = false; this.lantern = null; }

  /**
   * pos: feet, three.js world. faceCam: yaw toward the camera. draw(ctx) paints in metres, origin between the feet, y up.
   * Returns false when nothing of the figure is on screen.
   */
  update(pos: THREE.Vector3, cam: THREE.PerspectiveCamera, viewH: number, draw: (ctx: CanvasRenderingContext2D) => void,
    o: {tint?: number[]; warm?: number; alpha?: number; shadow?: number; groundY?: number; yaw?: number; lineK?: number} = {}) {
    const yaw = o.yaw ?? Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z);
    this.holder.position.copy(pos); this.holder.rotation.set(0, yaw, 0); this.holder.visible = true;
    this.holder.updateMatrixWorld(true);
    // which part of the plane is on screen: cast the 4 screen-corner rays onto the billboard plane
    const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const B = this.bounds; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ok = true;
    cam.updateMatrixWorld(); const camPos = cam.position;
    for (const [sx, sy] of SCREEN) {
      const p = new THREE.Vector3(sx, sy, 0.5).unproject(cam), d = p.sub(camPos).normalize();
      const den = d.dot(n); if (Math.abs(den) < 1e-5) { ok = false; break; }
      const tt = pos.clone().sub(camPos).dot(n) / den; if (tt <= 0) { ok = false; break; }
      const hit = camPos.clone().addScaledVector(d, tt).sub(pos);
      const lx = hit.dot(r), ly = hit.y; x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); y0 = Math.min(y0, ly); y1 = Math.max(y1, ly);
    }
    let R: Bounds = ok ? {x0: Math.max(B.x0, x0), x1: Math.min(B.x1, x1), y0: Math.max(B.y0, y0), y1: Math.min(B.y1, y1)} : {...B};
    if (R.x1 <= R.x0 || R.y1 <= R.y0) { this.hide(); return false; }
    // the camera is in front of the plane? (it always is: the plane turns to it)
    const mg = 0.04 * Math.max(R.x1 - R.x0, R.y1 - R.y0);
    R = {x0: Math.max(B.x0, R.x0 - mg), x1: Math.min(B.x1, R.x1 + mg), y0: Math.max(B.y0, R.y0 - mg), y1: Math.min(B.y1, R.y1 + mg)};
    // texels per metre from the nearest corner's depth
    const view = cam.matrixWorldInverse; let dmin = Infinity;
    for (const [lx, ly] of [[R.x0, R.y0], [R.x1, R.y0], [R.x1, R.y1], [R.x0, R.y1]]) {
      const w = pos.clone().addScaledVector(r, lx); w.y += ly; const vz = -w.applyMatrix4(view).z; dmin = Math.min(dmin, vz);
    }
    dmin = Math.max(dmin, cam.near);
    const pxPerM = (viewH / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / dmin;
    const W = R.x1 - R.x0, H = R.y1 - R.y0;
    let k = pxPerM * 1.3; k = Math.min(k, 2048 / Math.max(W, H)); k = Math.max(k, 24 / Math.max(W, H));
    const cw = Math.max(8, Math.ceil(W * k)), ch = Math.max(8, Math.ceil(H * k));
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.tex.dispose(); }
    const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch);
    c.setTransform(k, 0, 0, -k, -R.x0 * k, R.y1 * k);
    setLine((4 * (o.lineK ?? 1)) / pxPerM * 1.0);
    LANTERN.ok = false;
    draw(c);
    this.tex.needsUpdate = true;
    this.rect = R; this.k = k;
    this.mesh.position.set(R.x0, R.y0, 0); this.mesh.scale.set(W, H, 1);
    // lantern in world space
    if (LANTERN.ok) {
      const lx = LANTERN.px / k + R.x0, ly = R.y1 - LANTERN.py / k;
      this.lantern = pos.clone().addScaledVector(r, lx); this.lantern.y += ly;
    } else this.lantern = this.lanternFromPose ?? null;
    const t = o.tint ?? [1, 1, 1]; (this.mat.uniforms.uTint.value as THREE.Vector3).set(t[0], t[1], t[2]);
    this.mat.uniforms.uWarmK.value = o.warm ?? 0; this.mat.uniforms.uA.value = o.alpha ?? 1;
    this.mat.transparent = this.forceT || (o.alpha ?? 1) < 0.999;
    // contact shadow on the ground under the feet
    const sh = o.shadow ?? 1;
    this.shadow.obj.visible = sh > 0.01; this.shadow.obj.position.set(pos.x, (o.groundY ?? pos.y) + 0.012, pos.z);
    this.shadow.obj.rotation.set(0, yaw, 0); this.shadow.mat.uniforms.uA.value = 0.26 * sh;
    return true;
  }
  lanternFromPose: THREE.Vector3 | null = null;
  forceT = false;
}

export {U};
