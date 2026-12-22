// ALIEN: a small round lime-green jelly, three big eyes, stubby arms, two short antennae, very polite face.
// Local frame (three.js): y up, facing +z, origin under its bottom. Body radius 0.13, height 0.31, antenna tips 0.41.
import * as THREE from 'three';
import {ink, newId, toon, type ToonOpts} from '../materials';
import {P} from '../palette';

export const LIME = '#9BE22D', LIME_S = '#62B41C', LIME_R = '#E6FF9A';
export type AlienFace = 'smile' | 'calm' | 'surprised' | 'smug';
type V = [number, number, number];
export type AlienPose = {
  face: AlienFace; look?: [number, number];
  /** vertical squash/stretch; x and z keep the volume */
  sy: number; maxXZ?: number;
  /** hand positions in local space */
  handL?: V; handR?: V;
  /** antenna swing (rad) */
  ant: number;
};
const REST_L: V = [0.152, 0.085, 0.045], REST_R: V = [-0.152, 0.085, 0.045];

export class Alien {
  root = new THREE.Group(); squash = new THREE.Group();
  uMul = {value: new THREE.Vector3(1, 1, 1)}; uAdd = {value: new THREE.Vector3()};
  canvas = document.createElement('canvas'); tex: THREE.CanvasTexture; key = '';
  arms: {tube: THREE.Mesh; hand: THREE.Mesh; sh: THREE.Vector3}[] = [];
  ants: THREE.Group[] = [];
  faceMesh: THREE.Mesh;
  constructor() {
    this.canvas.width = this.canvas.height = 768;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 4;
    // the body: a soft dome with a flat-ish bottom
    const prof = [[0, 0], [0.075, 0.002], [0.115, 0.022], [0.132, 0.07], [0.132, 0.14], [0.124, 0.2], [0.104, 0.255], [0.07, 0.292], [0.034, 0.308], [0, 0.312]].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.LatheGeometry(prof, 40); body.computeVertexNormals();
    this.add(this.squash, body, LIME);
    // face decal: the front of the body, pushed out a hair
    const fp = prof.map((p) => new THREE.Vector2(p.x * 1.008 + 0.0008, p.y));
    const fg = new THREE.LatheGeometry(fp, 40, -1.25, 2.5);
    const pos = fg.getAttribute('position') as THREE.BufferAttribute, uv = fg.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.28 + 0.5, (pos.getY(i) - 0.03) / 0.28);
    fg.computeVertexNormals();
    const fm = this.own(toon({lit: '#FFFFFF', shade: '#D6E8C8', smooth: true, map: this.tex, cutout: true, t1: -0.3}));
    this.faceMesh = new THREE.Mesh(fg, fm); this.faceMesh.userData.ink = 'none'; this.faceMesh.frustumCulled = false; this.squash.add(this.faceMesh);
    for (const k of [1, -1]) {
      const a = new THREE.Group(); a.position.set(k * 0.045, 0.3, 0); this.squash.add(a);
      const st = new THREE.CylinderGeometry(0.0065, 0.009, 0.085, 8); st.translate(0, 0.04, 0); this.add(a, st, LIME_S);
      const tip = new THREE.SphereGeometry(0.022, 14, 10); tip.translate(0, 0.092, 0); this.add(a, tip, LIME);
      a.rotation.z = -k * 0.4; this.ants.push(a);
    }
    for (const k of [1, -1]) {
      const g = new THREE.CylinderGeometry(0.022, 0.028, 1, 10); g.translate(0, 0.5, 0);
      const tube = this.add(this.root, g, LIME), hand = this.add(this.root, new THREE.SphereGeometry(0.03, 14, 10), LIME);
      this.arms.push({tube, hand, sh: new THREE.Vector3(k * 0.112, 0.125, 0.02)});
    }
    this.root.add(this.squash);
  }
  own(m: THREE.ShaderMaterial) { m.uniforms.uMul = this.uMul; m.uniforms.uAdd = this.uAdd; return m; }
  private add(parent: THREE.Object3D, g: THREE.BufferGeometry, lit: string, o: Partial<ToonOpts> = {}) {
    const m = this.own(toon({lit, shade: LIME_S, smooth: true, t1: -0.05, rim: LIME_R, ...o}));
    const mesh = ink(new THREE.Mesh(g, m), 'line', newId()); mesh.frustumCulled = false; parent.add(mesh); return mesh;
  }
  private draw(face: AlienFace, look: [number, number]) {
    const key = `${face}|${look[0].toFixed(2)}|${look[1].toFixed(2)}`; if (key === this.key) return; this.key = key;
    drawAlienFace(this.canvas.getContext('2d')!, 768, face, look); this.tex.needsUpdate = true;
  }
  set(p: AlienPose) {
    const sy = Math.max(0.12, p.sy), sx = Math.min(p.maxXZ ?? 2.6, 1 / Math.sqrt(sy));
    this.squash.scale.set(sx, sy, sx);
    this.draw(p.face, p.look ?? [0, 0]);
    this.ants.forEach((a, i) => { const k = i === 0 ? 1 : -1; a.rotation.z = -k * 0.4 + p.ant; });
    [p.handL ?? REST_L, p.handR ?? REST_R].forEach((h, i) => {
      const a = this.arms[i], from = a.sh.clone().multiply(new THREE.Vector3(sx, sy, sx)), to = new THREE.Vector3(h[0], h[1] * (p.handL || p.handR ? 1 : sy), h[2]);
      if (!(i === 0 ? p.handL : p.handR)) to.set(h[0] * sx, h[1] * sy, h[2] * sx);
      const d = to.clone().sub(from), len = Math.max(0.01, d.length());
      a.tube.position.copy(from); a.tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); a.tube.scale.set(1, len, 1);
      a.hand.position.copy(to);
    });
  }
}

/** three big eyes and a small polite mouth; the canvas spans x -0.14..0.14, y 0.03..0.31 of the body */
export function drawAlienFace(c: CanvasRenderingContext2D, N: number, face: AlienFace, look: [number, number]) {
  const k = N / 0.28;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
  c.setTransform(k, 0, 0, -k, N / 2, N + 0.03 * k);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const ink_ = '#0B1320';
  const eye = (x: number, y: number, r: number) => {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = 0.0055; c.strokeStyle = ink_; c.stroke();
    const rr = face === 'surprised' ? r * 0.42 : r * 0.58, px = x + look[0] * r * 0.35, py = y + look[1] * r * 0.35;
    c.beginPath(); c.arc(px, py, rr, 0, 7); c.fillStyle = ink_; c.fill();
    c.beginPath(); c.arc(px - rr * 0.35, py + rr * 0.38, rr * 0.34, 0, 7); c.fillStyle = '#FFFFFF'; c.fill();
    if (face === 'smug') { c.save(); c.beginPath(); c.arc(x, y, r * 1.04, 0, 7); c.clip(); c.fillStyle = '#8CCB28'; c.fillRect(x - r * 1.2, y + r * 0.15, r * 2.4, r * 1.2);
      c.beginPath(); c.moveTo(x - r, y + r * 0.15); c.lineTo(x + r, y + r * 0.15); c.stroke(); c.restore(); }
  };
  const r = face === 'surprised' ? 1.12 : 1;
  eye(-0.058, 0.178, 0.028 * r); eye(0.058, 0.178, 0.028 * r); eye(0, 0.232, 0.031 * r);
  c.strokeStyle = ink_; c.fillStyle = ink_; c.lineWidth = 0.008;
  if (face === 'smile') { c.beginPath(); c.moveTo(-0.032, 0.122); c.quadraticCurveTo(0, 0.082, 0.032, 0.122); c.closePath(); c.fillStyle = ink_; c.fill(); c.stroke(); }
  else if (face === 'surprised') { c.beginPath(); c.ellipse(0, 0.11, 0.015, 0.021, 0, 0, 7); c.fill(); }
  else if (face === 'smug') { c.beginPath(); c.moveTo(-0.028, 0.11); c.quadraticCurveTo(0.008, 0.094, 0.034, 0.125); c.stroke(); }
  else { c.beginPath(); c.moveTo(-0.022, 0.116); c.quadraticCurveTo(0, 0.102, 0.022, 0.116); c.stroke(); }
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.085, 0.122, 0.016, 0.01, 0, 0, 7); c.fillStyle = 'rgba(255,140,120,0.5)'; c.fill(); }
  void P;
}
