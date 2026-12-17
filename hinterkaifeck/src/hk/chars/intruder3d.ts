// The intruder as a real 3D figure: big, hunched, hooded, in a heavy coat with a ragged hem, flat near-black
// (P.silhouette), no face. A knife in his right hand is the only pale thing on him.
// The camera passes right by him after it goes through the kitchen window, so he needs volume, not a cut-out.
// Local frame (three.js): y up, facing +z, origin between the feet.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {contactShadow} from '../fx';
import {ink, newId, toon, Z} from '../materials';
import {P} from '../palette';

/** watch: 1 = standing at the glass, knife raised at the chest; 0 = walking, knife low */
export type I3Pose = {walk: number; phase: number; tilt: number; lean: number; look: number; watch: number; breath: number};

const flat = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); n.deleteAttribute('normal'); return n; };
/** a limb segment hanging down from its pivot */
const limb = (len: number, r0: number, r1: number, n = 7) => { const g = new THREE.CylinderGeometry(r0, r1, len, n, 1); g.translate(0, -len / 2, 0); return flat(g); };
/** a lathe whose lowest ring is torn into a ragged hem */
function ragged(prof: [number, number][], segs: number, jag: number, seed: number, zScale: number) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  const pos = g.getAttribute('position') as THREE.BufferAttribute, y0 = prof[0][1];
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getY(i) - y0) > 1e-5) continue;
    const a = Math.atan2(pos.getX(i), pos.getZ(i)), k = ((Math.round((a / (Math.PI * 2)) * segs) % segs) + segs) % segs;
    const h = Math.sin(k * 12.9898 + seed) * 43758.5453; const r = h - Math.floor(h);
    pos.setY(i, y0 + (k % 2 ? jag * (0.55 + 0.45 * r) : jag * 0.15 * r));
  }
  g.scale(1, 1, zScale);
  return flat(g);
}

export class Intruder3D {
  root = new THREE.Group(); body = new THREE.Group(); torso = new THREE.Group(); head = new THREE.Group();
  hip: THREE.Group[] = []; knee: THREE.Group[] = []; sh: THREE.Group[] = []; el: THREE.Group[] = []; knife = new THREE.Group();
  shadow = contactShadow(0.46, 0.26);
  private id = newId();
  private mat = toon({lit: '#0C1322', shade: P.silhouette, t1: 0.25, zone: Z.out, side: THREE.DoubleSide});
  private steel = toon({lit: '#DCE5EE', shade: '#9AAAC2', t1: -0.6, zone: Z.out, side: THREE.DoubleSide});

  constructor() {
    this.mat.transparent = true; this.steel.transparent = true;
    // drawn after the window glass (renderOrder 7, depth-tested): seen through the panes he stays black, not glass-tinted
    const m = (g: THREE.BufferGeometry, mat = this.mat) => { const o = ink(new THREE.Mesh(g, mat), 'occlude', this.id); o.frustumCulled = false; o.renderOrder = 7; return o; };
    // legs: heavy boots under the coat
    for (const k of [1, -1]) {
      const hip = new THREE.Group(); hip.position.set(k * 0.12, 0.86, 0);
      hip.add(m(limb(0.44, 0.095, 0.08)));
      const knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee);
      knee.add(m(limb(0.34, 0.075, 0.065)));
      const boot = new THREE.BoxGeometry(0.14, 0.12, 0.3); boot.translate(0, -0.36, 0.05); knee.add(m(flat(boot)));
      this.body.add(hip); this.hip.push(hip); this.knee.push(knee);
    }
    // the coat: broad, padded shoulders, long to the shins, torn at the hem; pivots at the hips so he can hunch
    this.torso.position.set(0, 0.86, 0);
    const coat = ragged([[0.4, 0.2], [0.34, 0.5], [0.29, 0.85], [0.28, 1.08], [0.33, 1.34], [0.39, 1.5], [0.36, 1.6], [0.22, 1.69], [0.0, 1.71]], 14, 0.16, 3.1, 0.62);
    coat.translate(0, -0.86, 0);
    this.torso.add(m(coat));
    // high collar standing up around the hood
    const collar = new THREE.CylinderGeometry(0.2, 0.25, 0.2, 9, 1, true); collar.scale(1, 1, 0.75); collar.translate(0, 0.86, -0.02);
    this.torso.add(m(flat(collar)));
    // arms: thick sleeves with flared cuffs, big hands
    for (const k of [1, -1]) {
      const s = new THREE.Group(); s.position.set(k * 0.34, 0.62, 0); s.rotation.z = k * 0.1;
      s.add(m(limb(0.36, 0.09, 0.078)));
      const e = new THREE.Group(); e.position.set(0, -0.36, 0); s.add(e);
      e.add(m(limb(0.27, 0.078, 0.09)));
      const hand = new THREE.IcosahedronGeometry(0.068, 0); hand.scale(0.9, 1.15, 0.85); hand.translate(0, -0.33, 0.01); e.add(m(flat(hand)));
      this.torso.add(s); this.sh.push(s); this.el.push(e);
    }
    // the knife, in his left hand (+x: the side toward the window centre and toward the camera as it passes): black grip, a long pale blade, flat side to the front
    this.knife.position.set(0, -0.33, 0.01);
    const grip = new THREE.CylinderGeometry(0.02, 0.022, 0.13, 6); grip.translate(0, 0.01, 0); this.knife.add(m(flat(grip)));
    const guard = new THREE.BoxGeometry(0.075, 0.014, 0.03); guard.translate(0, -0.06, 0); this.knife.add(m(flat(guard)));
    const bl = new THREE.Shape(); bl.moveTo(-0.028, 0); bl.lineTo(0.026, 0); bl.lineTo(0.022, 0.22); bl.quadraticCurveTo(0.016, 0.3, -0.006, 0.35); bl.quadraticCurveTo(-0.028, 0.22, -0.028, 0);
    const blade = new THREE.ExtrudeGeometry(bl, {depth: 0.006, bevelEnabled: false}); blade.translate(0, 0, -0.003); blade.rotateZ(Math.PI); blade.translate(0, -0.066, 0);
    this.knife.add(m(flat(blade), this.steel));
    this.el[0].add(this.knife);
    // the hood: a deep cowl with a forward peak, no face inside
    this.head.position.set(0, 0.82, 0.04);
    const neck = new THREE.CylinderGeometry(0.07, 0.08, 0.12, 6); neck.translate(0, 0.03, 0);
    const hood = new THREE.LatheGeometry([[0.17, 0.0], [0.19, 0.1], [0.18, 0.2], [0.14, 0.3], [0.07, 0.37], [0.0, 0.39]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
    hood.scale(0.95, 1, 1.12); hood.translate(0, 0.04, 0.0);
    const peak = new THREE.ConeGeometry(0.07, 0.16, 5); peak.rotateX(Math.PI / 2 + 0.5); peak.translate(0, 0.33, 0.13);
    this.head.add(m(flat(mergeGeometries([flat(neck), flat(hood), flat(peak)]))));
    this.torso.add(this.head);
    this.body.add(this.torso);
    this.root.add(this.body);
    this.shadow.mat.uniforms.uA.value = 0.34;
  }
  addTo(scene: THREE.Object3D) { scene.add(this.root, this.shadow.obj); this.hide(); }
  hide() { this.root.visible = false; this.shadow.obj.visible = false; }

  /** pos: feet (three.js world), yaw: three.js rotation.y (0 = facing +z) */
  update(pos: THREE.Vector3, yaw: number, p: I3Pose) {
    this.root.visible = true; this.shadow.obj.visible = true;
    const ph = p.phase * Math.PI * 2, w = p.walk, wt = p.watch;
    const bob = w * 0.025 * Math.abs(Math.cos(ph));
    this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0);
    this.body.position.y = bob - w * 0.03;
    for (let i = 0; i < 2; i++) {
      const q = ph + i * Math.PI, sw = Math.sin(q);
      this.hip[i].rotation.x = -w * 0.5 * sw;
      this.knee[i].rotation.x = w * 0.8 * Math.max(0, Math.cos(q + 0.6)) ** 1.4;
    }
    // the empty arm hangs heavy and swings; the other holds the knife across his chest while he watches, low when he walks
    this.sh[1].rotation.x = w * 0.4 * Math.sin(ph) - 0.08;
    this.el[1].rotation.x = -0.25 - w * 0.2;
    this.sh[0].rotation.x = -0.62 * wt + w * 0.22 * Math.sin(ph + Math.PI) - 0.12 * (1 - wt);
    this.sh[0].rotation.z = 0.1 * (1 - wt) - 0.04 * wt;
    this.el[0].rotation.x = -1.95 * wt - 0.35 * (1 - wt);
    this.el[0].rotation.y = -0.75 * wt;
    // knife: blade up in the raised fist, pointing down and forward when the arm hangs
    this.knife.rotation.x = -0.5 * wt + 0.25 * (1 - wt);
    this.knife.rotation.y = 1.1 * wt;
    // hunched: the shoulders roll forward, the hood hangs low, breathing lifts the shoulders
    const br = 0.012 * Math.sin(p.breath);
    this.torso.rotation.set(0.17 + p.lean + w * 0.06 + br, 0, w * 0.04 * Math.sin(ph));
    this.torso.scale.set(1 + br * 0.6, 1, 1 + br * 0.6);
    this.head.rotation.set(0.28 * (1 - w) + 0.08, p.look, p.tilt);
    this.shadow.obj.position.set(pos.x, pos.y + 0.012, pos.z); this.shadow.obj.rotation.set(0, yaw, 0);
    this.root.updateMatrixWorld(true);
  }
}
