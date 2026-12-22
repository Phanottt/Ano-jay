// Builds the lab once and renders any time t (frames can come in any order: everything is a function of t).
import * as THREE from 'three';
import {hex} from './palette';
import {U, toon, ink, newId} from './materials';
import {Post, type BlurInfo} from './post';
import {contactShadow, makeGlow} from './fx';
import {applyCam} from './camera';
import {Burst, Puffs, Ribbon} from './world/fx2';
import * as Lab from './world/lab';
import {cylZ, box, sphere} from './world/kit';
import {makeLabGuard, profR, type Arm, type Person3D, type Pose3} from './chars/cast3d';
import {Alien, drawAlienFace} from './chars/alien';
import * as S from './story';
import {clamp, inv, lerp, smooth, stepResp} from './math';
import {MOODS} from './mood';

const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const V2T = (v: S.V) => B2T(v[0], v[1], v[2]);
const yawOf = (deg: number) => { const r = (deg * Math.PI) / 180; return Math.atan2(Math.cos(r), -Math.sin(r)); };
const dirOf = (az: number, el: number) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return B2T(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).normalize(); };

/** a lime tube along a curve, shown from its start to fraction u (the melt stream and the keyhole noodle) */
function tube(parent: THREE.Object3D, pts: S.V[], r: number) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 80, r, 10);
  const m = ink(new THREE.Mesh(g, toon({lit: '#9BE22D', shade: '#62B41C', smooth: true, side: THREE.DoubleSide, rim: '#E6FF9A'})), 'line', newId());
  m.frustumCulled = false; parent.add(m);
  const n = g.index!.count, seg = 80, per = n / seg;
  return {m, set(a: number, b: number) { const i0 = Math.floor(a * seg) * per, i1 = Math.ceil(b * seg) * per; g.setDrawRange(i0, Math.max(0, i1 - i0)); m.visible = i1 > i0; }};
}

export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; post: Post;
  W = new THREE.Group();
  G = makeLabGuard(); A = new Alien(); Gsh = contactShadow(0.34, 0.26); Ash = contactShadow(0.19, 0.16);
  warm = {mul: new THREE.Vector3(1, 1, 1), add: new THREE.Vector3()};
  jar; boxP; tank; ring; freezer; ramp; magnet; room; wreck; counter;
  cable: THREE.Mesh; trolley = new THREE.Group(); hook: THREE.Mesh;
  puddle: THREE.Mesh; drop: THREE.Mesh; stream; noodle; ice = new THREE.Group(); iceTex: THREE.CanvasTexture; trail: THREE.Mesh[] = [];
  keyG = new THREE.Group(); beltKeys = new THREE.Group(); giftKey = new THREE.Group(); fills: THREE.Mesh[] = []; torch = new THREE.Group(); lidHeld: null = null;
  sparks = new Burst(70, new THREE.Vector3(), new THREE.Vector3(0.7, 0, 0.7), '#FFC066', 0.014, 0.4, 9.81, 4, 1.4);
  torchGlow = makeGlow('#FF9A3D', 0.3, 0.5, 0.2); roomGlow = makeGlow('#F2B24C', 0.34, 0.22, 0.1); magGlow = makeGlow('#7FD8FF', 0.7, 0.14, 0.07); limeGlow = makeGlow('#9BE22D', 0.14, 0.35, 0.15);
  rope: THREE.Mesh; ropeGlow: THREE.Mesh; breath = new Puffs(8, '#EAF6FF');
  caustic: THREE.Mesh[] = []; strip = new Ribbon('#FF4B4B');
  constructor(public canvas: HTMLCanvasElement, public w: number, public h: number) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    this.scene.background = new THREE.Color(0x1d2533);
    U.uInk.value.set(...hex('#0B1320')); U.uFog.value.set(60, 200, 0); U.uFogCol.value.set(...hex('#1D2533'));
    U.uL.value.copy(dirOf(232, 40));
    this.post = new Post(this.r, w, h, U); Object.assign(this.post.paper, MOODS[S.MOOD], {grain: 0, blotch: 0, fibres: 0, wobble: 0.6, vig: 0.16});
    this.W.rotation.x = -Math.PI / 2; this.scene.add(this.W);
    const W = this.W;
    Lab.buildLab(W);
    this.jar = Lab.makeJar(W); this.boxP = Lab.makeBox(W); this.tank = Lab.makeTank(W); this.ring = Lab.makeRing(W); this.freezer = Lab.makeFreezer(W);
    this.ramp = Lab.makeRamp(W); this.magnet = Lab.makeMagnet(W); this.room = Lab.makeRoom(W, this.warm); this.wreck = Lab.wrecks(W); this.counter = Lab.makeCounter(W);
    const steelD = {lit: '#5F6772', shade: '#454C55'};
    // hoist: a trolley on the rail, a cable and a hook
    Lab.mesh(this.trolley, box(-0.14, -0.11, 3.22, 0.14, 0.11, 3.34), {lit: '#C9A23A', shade: '#957628'}); W.add(this.trolley);
    this.cable = Lab.mesh(W, cylZ(0, 0, 0, 1, 0.012, 0.012, 8), steelD, 'line');
    const hg = new THREE.TorusGeometry(0.05, 0.014, 8, 20, Math.PI * 1.5); hg.rotateX(Math.PI / 2); this.hook = Lab.mesh(W, hg, {lit: '#C9A23A', shade: '#957628'}, 'line');
    // lime: puddle, falling drop, the stream over the plinth edge, the keyhole noodle
    const lime = {lit: '#9BE22D', shade: '#62B41C', smooth: true, rim: '#E6FF9A'};
    this.puddle = Lab.mesh(W, new THREE.SphereGeometry(1, 28, 14), lime, 'line');
    this.drop = Lab.mesh(W, new THREE.SphereGeometry(1, 16, 12), lime, 'line');
    this.stream = tube(W, [[0, -0.14, 0.93], [0, -0.3, 0.915], [0, -0.48, 0.915], [-0.01, -0.53, 0.86], [-0.01, -0.54, 0.7]], 0.028);
    this.noodle = tube(W, [[0.12, -0.24, 1.165], [0.12, -0.34, 1.17], [0.17, -0.42, 1.08], [0.22, -0.41, 0.95], [0.21, -0.4, 0.92]], 0.016);
    // the ice cube with a face
    const cube = new THREE.BoxGeometry(0.22, 0.2, 0.2); cube.translate(0, 0.1, 0);
    const cm = ink(new THREE.Mesh(cube, toon({lit: '#B6EE6A', shade: '#86C83C', rim: '#FFFFFF'})), 'crease', newId()); this.ice.add(cm);
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; drawAlienFace(cv.getContext('2d')!, 512, 'smile', [0, 0]);
    this.iceTex = new THREE.CanvasTexture(cv); this.iceTex.colorSpace = THREE.NoColorSpace;
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), toon({lit: '#FFFFFF', emissive: true, map: this.iceTex, cutout: true})); fm.position.set(0, 0.07, 0.102); fm.userData.ink = 'none'; this.ice.add(fm);
    for (const [x, y, sz] of [[-0.07, 0.17, 0.03], [0.075, 0.035, 0.022]] as const) { const g = new THREE.PlaneGeometry(sz, sz * 2.2); g.rotateZ(-0.7); const m = new THREE.Mesh(g, toon({lit: '#FFFFFF', emissive: true})); m.position.set(x, y, 0.104); m.userData.ink = 'none'; this.ice.add(m); }
    this.scene.add(this.ice);
    for (let i = 0; i < 22; i++) { const m = Lab.glass(W, new THREE.CircleGeometry(0.05, 14), '#CFF0FF', 0.45, 4); this.trail.push(m); }
    // the key ring (on the belt, then flying, then in a hand)
    const ringKeys = (g: THREE.Object3D) => {
      const metal = {lit: '#E4E9F0', shade: '#A9B2BF'};
      const t = new THREE.TorusGeometry(0.04, 0.008, 8, 24); t.rotateX(Math.PI / 2); Lab.mesh(g, t, metal, 'line');
      for (const [a, l] of [[-0.45, 0.085], [0.05, 0.1], [0.5, 0.075]] as const) { const k = new THREE.Group(); k.position.z = -0.04; k.rotation.y = a; g.add(k);
        Lab.mesh(k, box(-0.008, -0.004, -l, 0.008, 0.004, 0), metal, 'line'); Lab.mesh(k, box(0.008, -0.004, -l, 0.028, 0.004, -l + 0.022), metal, 'line'); }
    };
    ringKeys(this.keyG); ringKeys(this.beltKeys); W.add(this.keyG, this.beltKeys);
    ringKeys(this.giftKey); W.add(this.giftKey);
    for (let i = 0; i < 2; i++) { const m = Lab.mesh(W, sphere(0, 0, 0, 0.034, 1, 1, 0.8, 10), {lit: '#F2F6FA', shade: '#AEB8C4'}, 'line'); this.fills.push(m); }
    // welding torch
    Lab.mesh(this.torch, cylZ(0, 0, -0.07, 0.05, 0.022, 0.022, 10), {lit: '#C8463C', shade: '#96302A'}, 'line'); Lab.mesh(this.torch, cylZ(0, 0, 0.05, 0.11, 0.009, 0.006, 8), steelD, 'line');
    Lab.mesh(this.torch, sphere(0, 0, 0.13, 0.022, 1, 1, 1.3, 10), {lit: '#FFE1A0', emissive: true}, 'line'); W.add(this.torch);
    // skipping rope (rebuilt each frame)
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), toon({lit: '#FF4B4B', emissive: true})); this.rope.userData.ink = 'none'; this.rope.frustumCulled = false; W.add(this.rope);
    this.ropeGlow = Lab.glass(W, new THREE.BufferGeometry(), '#FF4B4B', 0.3, 6);
    for (let i = 0; i < 4; i++) this.caustic.push(Lab.glass(W, new THREE.RingGeometry(0.9, 1.0, 40), '#CFF2FF', 0.35, 3));
    this.G.addTo(this.scene);
    this.scene.add(this.A.root, this.Gsh.obj, this.Ash.obj, this.sparks.obj, this.breath.obj, this.torchGlow.obj, this.roomGlow.obj, this.magGlow.obj, this.limeGlow.obj);
    this.G.shadow.obj.visible = false;
  }

  // ------------------------------------------------------------- arm IK: put a hand on a scene-space point
  private reach(person: Person3D, i: 0 | 1, target: THREE.Vector3): Arm {
    const s = person.s, invM = new THREE.Matrix4().copy(person.torso.matrixWorld).invert(), T = target.clone().applyMatrix4(invM);
    const k = i === 0 ? 1 : -1, Um = s.upper, F = s.fore + 0.045, Sx = k * s.shX, Sy = s.shY;
    const out = new THREE.Vector3(), e1 = new THREE.Vector3();
    const pt = (a: Arm, vy: number, vz: number, o: THREE.Vector3) => {
      const z = k * (0.08 + a[1]), cz = Math.cos(z), sz = Math.sin(z), c0 = Math.cos(a[0]), s0 = Math.sin(a[0]);
      return o.set(Sx - vy * sz, Sy + vy * cz * c0 - vz * s0, vy * cz * s0 + vz * c0);
    };
    const err = (a: Arm) => {
      const e = Math.abs(a[2]); pt(a, -Um - F * Math.cos(e), F * Math.sin(e), out);
      let c = out.distanceToSquared(T);
      for (const f of [0.55, 1]) { pt(a, f === 1 ? -Um : -Um - f * s.fore * Math.cos(e), f === 1 ? 0 : f * s.fore * Math.sin(e), e1);
        const y = e1.y; if (y > s.body[0][1] + 0.02 && y < s.shY - 0.02) { const r = profR(s.body, y), kk = Math.hypot(e1.x / r, e1.z / (r * s.bodyZ)); if (kk < 1) c += 0.6 * (1 - kk) * r; } }
      return c + 0.0004 * Math.abs(a[1]);
    };
    let best: Arm = [-1, 0.2, 0.5], be = Infinity;
    for (let p = -2.7; p <= 0.5; p += 0.2) for (let o = -0.4; o <= 1.0; o += 0.2) for (let e = 0; e <= 2.0; e += 0.2) { const v = err([p, o, e]); if (v < be) { be = v; best = [p, o, e]; } }
    for (let st = 0.1; st > 0.003; st /= 2) { let imp = true; while (imp) { imp = false; for (let d = 0; d < 3; d++) for (const sg of [-1, 1]) { const a = [...best] as Arm; a[d] += sg * st; const v = err(a); if (v < be) { be = v; best = a; imp = true; } } } }
    return best;
  }
  private guard(a: S.Actor) {
    const f = this.G;
    this.Gsh.obj.visible = a.show;
    if (!a.show) { f.hide(); return; }
    const pos = V2T(a.p), yaw = yawOf(a.face);
    let ps: Pose3 = a.pose;
    if (a.reachL || a.reachR) {
      f.update(pos, yaw, ps, 0, this.cam, this.h, 0);
      ps = {...ps, armL: a.reachL ? this.reach(f, 0, V2T(a.reachL)) : ps.armL, armR: a.reachR ? this.reach(f, 1, V2T(a.reachR)) : ps.armR};
    }
    f.update(pos, yaw, ps, 0, this.cam, this.h, 0);
    f.uLit.value = 1; f.uWarmK.value = 0;
    this.Gsh.obj.position.set(pos.x, 0.013, pos.z); this.Gsh.mat.uniforms.uA.value = 0.34;
  }
  /** a point given in the guard's pelvis frame (three.js local), returned in Blender coordinates */
  private onGuard(x: number, y: number, z: number): S.V { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.G.pelvis.matrixWorld); return [v.x, -v.z, v.y]; }

  render(t: number) { const blur = this.stage(t); this.post.render(this.scene, this.cam, blur); }

  stage(t: number): BlurInfo {
    t = ((t % S.LOOP) + S.LOOP) % S.LOOP;
    if (t > S.LOOP - 1.5 / 60) t = 0;   // the last frame is frame 0
    const cam = this.cam;
    cam.near = 0.1; cam.aspect = this.w / this.h; applyCam(cam, S.camAt(t));
    const vp = (tt: number) => { const c2 = cam.clone(); applyCam(c2, S.camAt(tt)); return new THREE.Matrix4().multiplyMatrices(c2.projectionMatrix, c2.matrixWorldInverse); };
    const prevVP = vp(t - 1 / 240), nextVP = vp(t + 1 / 240);
    let maxPx = 0;
    for (const pv of [new THREE.Vector3(0, 0, -0.8), new THREE.Vector3(0, 0, -2), new THREE.Vector3(0, 0, -5), new THREE.Vector3(0.6, 1, -3), new THREE.Vector3(-0.6, -1, -3)]) {
      const w = pv.clone().applyMatrix4(cam.matrixWorld), a = w.clone().applyMatrix4(prevVP), b = w.clone().applyMatrix4(nextVP);
      maxPx = Math.max(maxPx, Math.hypot((b.x - a.x) * this.w / 2, (b.y - a.y) * this.h / 2) / 2);
    }
    const blur: BlurInfo = maxPx > 3.5 * (this.h / 1920) ? {prevVP, nextVP, maxPx: Math.min(maxPx, 30 * (this.h / 1920))} : null;
    const px = this.h / 1920;
    U.uTime.value = t;
    const dim = S.dimAt(t); U.uMul.value.set(dim, dim, dim);
    const lamp = S.roomAt(t).lamp;
    this.warm.mul.set(1 + 0.12 * lamp, 1 - 0.01 * lamp, 1 - 0.2 * lamp); this.warm.add.set(0.05 * lamp, 0.02 * lamp, 0);

    // ---------------- the hoist and the prisons
    const place = (n: S.PrisonName, root: THREE.Object3D) => { const z = S.hoistZ(n, t); root.visible = z !== null; if (z !== null) root.position.z = z; return z !== null; };
    place('jar', this.jar.root); place('box', this.boxP.root); place('tank', this.tank.root); place('ring', this.ring.root);
    const fz = place('freezer', this.freezer.root), mg = place('magnet', this.magnet.root), rm = place('room', this.room.root);
    const cab = S.cableAt(t);
    const HT: Record<S.PrisonName, number> = {jar: 0.63, box: 0.5, tank: 0.8, ring: 0.75, freezer: 0.8, magnet: 0.9, room: 0.74};
    this.cable.visible = this.hook.visible = !!cab;
    if (cab) { const z0 = S.TOP + cab.z + HT[cab.n]; this.cable.visible = z0 < 3.2; this.cable.position.set(0, 0, z0 + 0.04); this.cable.scale.z = Math.max(0.001, 3.22 - z0 - 0.04); this.hook.position.set(0, 0, z0 + 0.04); }
    this.trolley.position.x = 0;

    const j = S.jarAt(t);
    this.jar.lid.position.set(j.lidX, j.lidY, 0.55 + j.lidZ); this.jar.lid.rotation.z = j.spin; this.jar.lid.visible = j.lidShow;
    this.jar.tilt.rotation.y = j.rock; this.jar.tape.visible = j.tape > 0; this.jar.tape.geometry.setDrawRange(0, Math.floor(j.tape * 260) * 36);
    this.jar.hole.visible = j.hole;

    const bx = S.boxAt(t); this.boxP.lid.rotation.x = -1.9 * bx.lid; this.boxP.seam.visible = t > 11.0 && t < 12.4; this.boxP.seam.scale.x = Math.max(0.01, bx.seam);

    const tk = S.tankAt(t), T = this.tank;
    T.water.visible = tk.level > 0.004; T.water.scale.z = Math.max(0.001, tk.level); T.surf.visible = T.water.visible; T.surf.position.z = 0.033 + tk.level;
    { const pos = T.surf.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.01 * Math.sin(pos.getX(i) * 17 + t * 12.5) * Math.cos(pos.getY(i) * 13 - t * 9)); pos.needsUpdate = true; }
    const wm = (T.water.material as THREE.ShaderMaterial).uniforms.cLit.value as THREE.Vector3; wm.set(...hex('#4FA8E0')).lerp(new THREE.Vector3(...hex('#9BE22D')), 0.75 * tk.lime);
    T.lid.rotation.x = -tk.lid * 2.2; T.bolts.forEach((b, i) => { b.rotation.z = tk.bolts * (6 + i); b.position.z = 0.045 + 0.02 * (1 - tk.bolts); });

    this.ring.beams.forEach((b, i) => { const k = S.beamsAt(t)[i]; b.visible = k > 0.001 && !(i === 0 && S.ropeAt(t).unplugged); b.scale.z = Math.max(0.001, k); });

    const f = S.freezerAt(t); this.freezer.door.rotation.z = -f.door; this.freezer.frost.uniforms.uK.value = f.frost; this.freezer.frostMesh.visible = f.frost > 0.01 && fz;
    this.ramp.root.visible = fz && f.ramp; this.ramp.root.position.z = S.hoistZ('freezer', t) ?? 0;

    const mgs = S.magnetAt(t); this.magnet.glows.forEach((g) => { (g.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.35 + 0.45 * mgs.glow; });
    this.magGlow.set(B2T(0, 0.3, 1.36), cam, mg && t > 29.8 && t < 33.9 ? 0.6 + 0.4 * mgs.glow : 0);

    const r = S.roomAt(t), R = this.room;
    R.sofa.visible = r.sofaShow; R.sofa.position.set(r.sofaX + 0.05 * r.sofaSlide, 0.09 - 0.55 * r.sofaSlide, 0.035 + r.sofaZ);
    R.cush.scale.z = 1; R.cush.position.z = -r.cushion * 0.7;
    R.on.visible = r.tv > 0.5; R.off.visible = r.tv <= 0.5; R.door.rotation.z = r.door; R.lock.rotation.y = r.lock;
    this.roomGlow.set(B2T(0, 0.28, 1.45 + (S.hoistZ('room', t) ?? 0)), cam, rm ? 0.9 * r.lamp : 0);

    // ---------------- shelf
    const sh = S.shelfShow(t);
    [sh.jar, sh.box, sh.tank, sh.ring, sh.freezer].forEach((v, i) => {
      const g = this.wreck.w[i]; g.visible = v;
      const a = t - S.TICKS[i]; g.rotation.x = a > 0 && t < 46 ? 0.052 * Math.sin(a * 16) * Math.exp(-a / 0.22) : 0;
      const tick = this.wreck.ticks[i]; tick.visible = a > 0 && t < 46; if (tick.visible) tick.scale.setScalar(1 + 0.9 * Math.exp(-a / 0.06));
      const pool = this.wreck.pools[i]; pool.visible = a > -0.05 && t < 46;
    });

    // ---------------- counter board
    const c = S.counterAt(t); this.counter.root.position.set(...c.p); this.counter.draw(c.n, c.flip);

    // ---------------- ALIEN
    const a = S.alienAt(t), A = this.A;
    const shown = a.show && a.ice < 0.5 && a.size > 0.12;
    A.root.visible = shown;
    A.root.position.copy(V2T(a.p)); A.root.rotation.y = yawOf(a.yaw); A.root.scale.setScalar(a.size);
    A.set(a);
    A.uMul.value.set(1, 1, 1).lerp(new THREE.Vector3(1.1, 0.99, 0.86), a.warm).multiplyScalar(lerp(dim, 1, a.warm)); A.uAdd.value.set(0.03 * a.warm, 0.01 * a.warm, 0);
    this.ice.visible = a.show && a.ice > 0.5; this.ice.position.copy(V2T(a.p)); this.ice.rotation.y = a.iceSpin;
    this.scene.updateMatrixWorld(true);
    { // contact shadow under the alien, on whatever it stands on
      const [x, y, z] = a.p, onPl = Math.hypot(x, y) < 0.5;
      const ground = onPl ? (z >= S.TOP - 0.01 ? S.TOP : 0) : 0;
      const hgt = Math.max(0, z - ground);
      this.Ash.obj.visible = (shown || this.ice.visible) && hgt < 0.5 && a.warm < 0.5 && !(t > 26.9 && t < 27.4);
      this.Ash.obj.position.copy(B2T(x, y, ground + (ground > 0 ? 0.032 : 0.012))); this.Ash.mat.uniforms.uA.value = 0.34 * (1 - hgt * 2); this.Ash.obj.scale.setScalar(a.size);
    }
    // puddle and drop (L4)
    const L4 = S.L(4);
    const pud = t > L4 && t < 9.4 && a.puddle > 0.01 && a.p[2] > 0.85;
    this.puddle.visible = pud; if (pud) { this.puddle.position.set(0, -0.05 - 0.06 * a.puddle, 0.935); this.puddle.scale.set(0.15 * (1 - 0.8 * a.puddle) + 0.02, 0.15 * (1 - 0.8 * a.puddle) + 0.02, 0.025); }
    { const t0 = S.W(4, 3) - 0.1, t1 = S.W(4, 5) + 0.1; this.stream.set(smooth(t1, t1 + 0.35, t), t < t0 || t > t1 + 0.4 ? 0 : clamp(inv(t0, t0 + 0.55, t))); }
    { const fallT = t - (S.W(4, 3) + 0.3); this.drop.visible = fallT > 0 && fallT < 0.43 && t < S.W(4, 5) + 0.1; if (this.drop.visible) { this.drop.position.set(-0.01, -0.54, 0.72 - 4.9 * fallT * fallT); this.drop.scale.set(0.035, 0.035, 0.055); } }
    this.limeGlow.set(B2T(0, -0.22, 0.95), cam, t > S.W(4, 2) && t < 9.3 ? 0.8 : 0);
    // the noodle (L6)
    { const t0 = S.W(6, 2), t1 = S.W(6, 4) + 0.15; this.noodle.set(smooth(t1 - 0.05, t1 + 0.25, t), t < t0 || t > t1 + 0.3 ? 0 : clamp(inv(t0, t0 + 0.4, t))); }
    // ice trail
    this.trail.forEach((m, i) => { const tt = S.W(12, 3) + 0.3 + i * 0.05; const q = S.slidePos(tt); m.visible = t > tt + 0.05 && t < 29.0 && tt < 28.3; m.position.set(q[0], q[1], 0.0075 + i * 0.0001); m.scale.setScalar(0.7 + 0.3 * Math.sin(i * 2.1)); (m.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.42 * (1 - smooth(28.5, 29.0, t)); });
    // straw and bubble (L8)
    T.straw.visible = tk.straw && T.root.visible;
    if (T.straw.visible) { const k = smooth(16.62, 16.8, t) * (1 - smooth(18.4, 18.55, t)); const mouthZ = a.p[2] - S.TOP + 0.11 * a.size; T.straw.position.set(0, -0.13 * a.size - 0.012, 0.04); T.straw.scale.z = Math.max(0.02, (mouthZ - 0.04) * k); }
    T.bubble.visible = tk.bubble >= 0 && T.root.visible; if (T.bubble.visible) { T.bubble.position.set(0.08 * Math.sin(tk.bubble * 8), -0.28, a.p[2] - S.TOP + 0.25 + 0.3 * tk.bubble); T.bubble.scale.setScalar(0.055 * Math.min(1, tk.bubble * 6)); }
    // caustic rings on the plinth top while the tank is wet
    this.caustic.forEach((m, i) => { const on = T.root.visible && tk.level > 0.1; m.visible = on; if (on) { m.position.set(0, 0, S.TOP + 0.004 + i * 0.001); m.scale.setScalar(0.36 + 0.035 * i + 0.012 * Math.sin(t * 3 + i * 1.7)); } });

    // ---------------- GUARD and what he holds
    const g = S.guardAt(t);
    this.guard(g);
    this.beltKeys.visible = g.show && g.keys && !(t > 13.95 && t < 14.3);
    if (this.beltKeys.visible) { this.beltKeys.position.set(...this.onGuard(-0.2, this.G.s.hipY + 0.05, 0.09)); this.beltKeys.rotation.z = (g.face * Math.PI) / 180 + Math.PI / 2; }
    this.torch.visible = g.show && g.torch > 0.01;
    if (g.show) {
      const hp = this.G.handPos(1); const hb: S.V = [hp.x, -hp.z, hp.y];
      if (this.torch.visible) { this.torch.position.set(hb[0] - 0.02, hb[1] - 0.04, hb[2]); this.torch.rotation.set(0, -Math.PI / 2 - 0.2, 0); }
      this.torchGlow.set(B2T(hb[0] - 0.14, hb[1] - 0.04, hb[2] - 0.02), cam, g.torch * (0.75 + 0.25 * Math.sin(t * 47)));
    } else this.torchGlow.set(B2T(0, 0, 0), cam, 0);
    { const t0 = 11.0; const on = t > t0 && t < 11.9; this.sparks.m.uniforms.uO.value.copy(B2T(0.25, -0.29, 1.37)); this.sparks.update(on ? ((t - t0) % 0.4) + 0.12 : -1, px); this.sparks.obj.visible = on && t < 11.65; }
    // the key the alien hands back (L6)
    { const give = t > 13.55 && t < 14.0; this.giftKey.visible = give || (t >= 14.0 && t < 14.3 && g.show);
      if (give) { const al = a.p; this.giftKey.position.set(al[0] + 0.21, al[1] - 0.05, al[2] + 0.24); }
      else if (this.giftKey.visible) { const hp = this.G.handPos(1); this.giftKey.position.set(hp.x, -hp.z - 0.04, hp.y + 0.02); } }
    // keys and fillings fly to the magnet
    const k = S.keysAt(t); this.keyG.visible = k.show; this.keyG.position.set(...k.p); this.keyG.rotation.y = k.spin;
    this.fills.forEach((m, i) => { const q = S.fillingAt(t, i); m.visible = q.show; m.position.set(...q.p); });
    // skipping rope: from hand to hand, one turn per hop
    const rp = S.ropeAt(t); this.rope.visible = this.ropeGlow.visible = rp.on && t < 23.6;
    if (this.rope.visible) {
      const z = a.p[2] + 0.15, pts: THREE.Vector3[] = [], R2 = 0.25 * smooth(22.0, 22.35, t);
      // theta 0 = the loop straight down (under the feet at the top of a hop)
      for (let i = 0; i <= 24; i++) { const u = i / 24, s = Math.pow(Math.sin(Math.PI * u), 0.6), th = rp.phase; pts.push(new THREE.Vector3(lerp(0.19, -0.19, u) * (1 + 0.25 * s), a.p[1] - 0.05 - R2 * s * Math.sin(th), z - R2 * s * Math.cos(th))); }
      const curve = new THREE.CatmullRomCurve3(pts);
      this.rope.geometry.dispose(); this.rope.geometry = new THREE.TubeGeometry(curve, 48, 0.011, 8);
      this.ropeGlow.geometry.dispose(); this.ropeGlow.geometry = new THREE.TubeGeometry(curve, 48, 0.028, 8);
    }
    // frosty breath
    this.breath.hideAll();
    if (g.show && g.breath) { let n = 0; for (const b0 of S.BREATH) { const u = (t - b0) / 0.7; if (u < 0 || u > 1) continue; for (let i = 0; i < 3; i++) this.breath.put(n++, B2T(0.55 - 0.16 * u - 0.03 * i, -0.17 - 0.1 * u, 1.55 + 0.08 * u + 0.025 * i), 0.025 + 0.05 * u, 0.75 * (1 - u), cam); } }

    this.post.paper.seed = 0;
    void stepResp; void smooth;
    this.scene.updateMatrixWorld(true);
    return blur;
  }
}
