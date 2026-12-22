// Builds the world once and renders any time t (frames can come in any order: everything is a function of t).
import * as THREE from 'three';
import {D, P, hex} from './palette';
import {U, toon} from './materials';
import {Post, type BlurInfo} from './post';
import {groundShape, makeGlow, makeMoon, makeStars} from './fx';
import {applyCam} from './camera';
import {Desert, FREEZER, SN, BATT_X, TH_OUT} from './world/desert';
import {Burst, Puffs, Ribbon, Specks} from './world/fx2';
import {makeBuilder, profR, type Arm, type Person3D, pose, type Pose3} from './chars/cast3d';
import {Camel, Snowman} from './chars/snowcast';
import * as S from './story';
import {clamp, inv, lerp, smooth} from './math';
import {MOODS} from './mood';

const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const yawOf = (deg: number) => { const r = (deg * Math.PI) / 180; return Math.atan2(Math.cos(r), -Math.sin(r)); };
const dirOf = (az: number, el: number) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return B2T(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).normalize(); };
const c3 = (h: string) => new THREE.Vector3(...hex(h));
const mixc = (a: string, b: string, k: number) => c3(a).lerp(c3(b), k);

// ---- sky: three flat bands, followed by the camera
const SKY = {
  day: ['#F3CF8E', '#F7E3B5', '#FBF0D6'], dusk: ['#F59A3C', '#D4766A', '#6E5496'], night: ['#1E3158', '#17284A', '#13213C'], storm: ['#C77A2A', '#B8782E', '#9A6A30'],
};
const GRADE = {
  day: {mul: [1, 1, 1], add: [0, 0, 0]}, dusk: {mul: [1.0, 0.78, 0.7], add: [0.04, 0.0, 0.02]},
  night: {mul: [0.34, 0.46, 0.82], add: [0.03, 0.05, 0.13]}, storm: {mul: [1.0, 0.72, 0.42], add: [0.1, 0.04, 0.0]},
};

export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; post: Post;
  W = new THREE.Group(); desert: Desert;
  B = makeBuilder(); snow = new Snowman(); camel = new Camel();
  sky: THREE.Mesh; skyU = {cLow: {value: new THREE.Vector3()}, cMid: {value: new THREE.Vector3()}, cHigh: {value: new THREE.Vector3()}};
  sunDisc: THREE.Mesh; sunTex: THREE.CanvasTexture; sunKey = ''; sunCv = document.createElement('canvas');
  moon = makeMoon(dirOf(125, 55), 0.07); stars = makeStars(200);
  glow = makeGlow(D.cyan, 1.3, 0.26, 0.1); poolOuter: ReturnType<typeof groundShape>; poolInner: ReturnType<typeof groundShape>;
  dust = new Specks(260, new THREE.Vector3(16, 8, 16), '#FFF1D0', 0.014, new THREE.Vector3(0.25, 0.02, 0.05), true, 0.25, 5);
  storm = new Specks(1100, new THREE.Vector3(26, 12, 26), '#E3952E', 0.05, new THREE.Vector3(0, 0, -7), true, 0.4, 8);
  confetti = new Specks(170, new THREE.Vector3(2.8, 2.4, 2.8), '#F4F8FB', 0.03, new THREE.Vector3(0.05, -0.35, 0), false, 0.3, 12);
  frost = new Specks(90, new THREE.Vector3(1.3, 2.0, 1.3), '#DFFBFF', 0.016, new THREE.Vector3(0, 0.12, 0), false, 0.15, 14);
  digBurst = new Burst(90, new THREE.Vector3(-2.2, 0.5, 1.5), new THREE.Vector3(2.4, 0, 1.6), D.sand, 0.05, 1.2, 8, 4, 3.5);
  beams = [new Ribbon(D.amber), new Ribbon(D.amber), new Ribbon(D.amber), new Ribbon(D.amber), new Ribbon(D.amber), new Ribbon(D.cyan)];
  breath = new Puffs(24, '#C4F5FB'); drips = new Puffs(10, '#BFE4EE'); crumb = new Puffs(1, D.carrot); zs: THREE.Mesh[] = []; arrows: THREE.Mesh[] = []; refl: THREE.Mesh;
  stormWall: THREE.Mesh[] = [];
  shadowMat: THREE.ShaderMaterial; shadows: {src: THREE.Mesh; sh: THREE.Mesh}[] = [];
  panelGlints: THREE.Mesh[] = []; filmBands: THREE.ShaderMaterial[] = [];
  glowRel = 0;
  constructor(public canvas: HTMLCanvasElement, public w: number, public h: number) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 7000);
    this.scene.background = new THREE.Color(D.skyLow);
    this.post = new Post(this.r, w, h, U); Object.assign(this.post.paper, MOODS[S.MOOD]);
    this.W.rotation.x = -Math.PI / 2; this.scene.add(this.W);
    this.desert = new Desert(this.W);
    this.W.updateMatrixWorld(true);
    // sky dome (bands by elevation) and the sun disc
    const skyMat = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 cLow; uniform vec3 cMid; uniform vec3 cHigh; varying vec3 vD; void main(){ float e = normalize(vD).y; vec3 c = e < 0.07 ? cLow : (e < 0.3 ? cMid : cHigh); gl_FragColor = vec4(c, 1.0); }'});
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 16), skyMat); this.sky.renderOrder = -20; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.sunCv.width = this.sunCv.height = 512; this.sunTex = new THREE.CanvasTexture(this.sunCv); this.sunTex.colorSpace = THREE.NoColorSpace;
    this.sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: this.sunTex, transparent: true, depthWrite: false, depthTest: false, fog: false}));
    this.sunDisc.renderOrder = -9; this.sunDisc.frustumCulled = false; this.scene.add(this.sunDisc);
    this.scene.add(this.stars.obj, this.moon.obj);
    // cyan: glow and the pool of light on the sand in front of the door
    this.scene.add(this.glow.obj);
    const pool = (rx: number, rz: number, a: number) => { const sh = new THREE.Shape(); sh.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0); const g = groundShape(sh, D.cyan, a, 0.02); g.obj.position.set(0.55, 0.02, 1.55); return g; };
    this.poolOuter = pool(1.9, 1.0, 0.1); this.poolInner = pool(1.1, 0.6, 0.1); this.scene.add(this.poolOuter.obj, this.poolInner.obj);
    this.B.addTo(this.scene); this.scene.add(this.snow.root, this.camel.root);
    for (const o of [this.dust.obj, this.storm.obj, this.confetti.obj, this.frost.obj, this.digBurst.obj, this.breath.obj, this.drips.obj, this.crumb.obj, ...this.beams.map((b) => b.mesh)]) this.scene.add(o);
    // z bubbles, arrows, the reflected thumbs-up, the storm wall
    for (let i = 0; i < 3; i++) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.font = '700 96px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 12; g.strokeStyle = P.ink; g.strokeText('z', 64, 70); g.fillStyle = '#F4F8FB'; g.fillText('z', 64, 70);
      const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, fog: false})); m.renderOrder = 9; m.userData.ink = 'none'; m.visible = false; m.frustumCulled = false; this.zs.push(m); this.scene.add(m); }
    for (let i = 0; i < 2; i++) { const sh = new THREE.Shape(); sh.moveTo(-0.5, 0.18); sh.lineTo(0.1, 0.18); sh.lineTo(0.1, 0.4); sh.lineTo(0.55, 0); sh.lineTo(0.1, -0.4); sh.lineTo(0.1, -0.18); sh.lineTo(-0.5, -0.18); sh.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({color: new THREE.Color(...hex(D.cyan)), transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, fog: false})); m.renderOrder = 9; m.visible = false; m.frustumCulled = false; m.userData.ink = 'none'; this.arrows.push(m); this.scene.add(m); }
    { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = 'rgba(255,255,255,0.9)'; g.strokeStyle = 'rgba(255,255,255,0.9)';
      const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
      rr(70, 120, 120, 100, 18); rr(85, 50, 36, 90, 16); rr(60, 130, 20, 80, 6);
      const t = new THREE.CanvasTexture(c); this.refl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({map: t, transparent: true, opacity: 0, depthWrite: false, fog: false}));
      this.refl.position.set(-0.4, -1.03, 1.45); this.refl.rotation.x = Math.PI / 2; this.refl.renderOrder = 8; this.refl.userData.ink = 'none'; this.W.add(this.refl); }
    for (let k = 0; k < 5; k++) { const g = new THREE.PlaneGeometry(110, 12, 22, 1); const pos = g.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setY(i, 6 + Math.sin(pos.getX(i) * 0.6 + k * 1.7) * 1.2 + Math.sin(pos.getX(i) * 1.9 + k) * 0.6);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: new THREE.Color(...hex(['#E09A3A', '#D4852B', '#E3A245', '#C97A28', '#E6AA52'][k])), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false})); m.renderOrder = 7; m.userData.ink = 'none'; m.visible = false; m.frustumCulled = false; this.stormWall.push(m); this.scene.add(m); }
    // shadows: every caster mesh is drawn again, squashed onto the sand along the light direction (hard flat shapes)
    this.shadowMat = toon({lit: D.sandShade, emissive: true, fog: false, side: THREE.DoubleSide, offset: 3});
    const roots: THREE.Object3D[] = [...this.desert.casters, this.B.root, this.snow.root, this.camel.root];
    for (const root of roots) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.noShadow || m.userData.ink === 'none' || (m.material as THREE.Material).transparent) return;
      const sh = new THREE.Mesh(m.geometry, this.shadowMat); sh.matrixAutoUpdate = false; sh.frustumCulled = false; sh.userData.ink = 'none'; sh.renderOrder = 1; this.scene.add(sh); this.shadows.push({src: m, sh}); });
    for (const g of [...this.desert.flatPanels, ...this.desert.domePanels]) g.children.forEach((c) => { if (c.name === 'glint') this.panelGlints.push(c as THREE.Mesh); });
    this.desert.filmMats.forEach((m, i) => { if (i % 3 !== 0) this.filmBands.push(m); });
  }

  // ------------------------------------------------------------- arm IK: put a hand on a scene-space point
  private reach(person: Person3D, i: 0 | 1, target: THREE.Vector3): Arm {
    const s = person.s, inv = new THREE.Matrix4().copy(person.torso.matrixWorld).invert(), T = target.clone().applyMatrix4(inv);
    const k = i === 0 ? 1 : -1, U = s.upper, F = s.fore + 0.045, Sx = k * s.shX, Sy = s.shY;
    const out = new THREE.Vector3();
    const pt = (a: Arm, vy: number, vz: number, o: THREE.Vector3) => {
      const z = k * (0.08 + a[1]), cz = Math.cos(z), sz = Math.sin(z), c0 = Math.cos(a[0]), s0 = Math.sin(a[0]);
      const x1 = -vy * sz, y1 = vy * cz, z1 = vz;           // Rz applied to (0, vy, vz)
      return o.set(Sx + x1, Sy + y1 * c0 - z1 * s0, y1 * s0 + z1 * c0);
    };
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const err = (a: Arm) => {
      const e = Math.abs(a[2]); pt(a, -U - F * Math.cos(e), F * Math.sin(e), out);
      let c = out.distanceToSquared(T);
      for (const f of [0.55, 1]) { pt(a, -U - f * (s.fore) * Math.cos(e) * (f === 1 ? 0 : 1), f === 1 ? 0 : f * s.fore * Math.sin(e), e1); void e2;
        const y = e1.y; if (y > s.body[0][1] + 0.02 && y < s.shY - 0.02) { const r = profR(s.body, y), kk = Math.hypot(e1.x / r, e1.z / (r * s.bodyZ)); if (kk < 1) c += 0.6 * (1 - kk) * r; } }
      return c + 0.0004 * Math.abs(a[1]);
    };
    let best: Arm = [-1, 0.2, 0.5], be = Infinity;
    for (let p = -2.7; p <= 0.5; p += 0.1) for (let o = -0.4; o <= 1.0; o += 0.1) for (let e = 0; e <= 2.0; e += 0.1) { const v = err([p, o, e]); if (v < be) { be = v; best = [p, o, e]; } }
    for (let st = 0.05; st > 0.003; st /= 2) { let imp = true; while (imp) { imp = false; for (let d = 0; d < 3; d++) for (const sg of [-1, 1]) { const a = [...best] as Arm; a[d] += sg * st; const v = err(a); if (v < be) { be = v; best = a; imp = true; } } } }
    return best;
  }
  private actor(f: Person3D, a: S.Actor) {
    if (!a.show) { f.hide(); return; }
    const pos = B2T(a.p[0], a.p[1], a.p[2]), yaw = yawOf(a.face);
    let ps: Pose3 = a.pose;
    if (a.reachL || a.reachR) {
      f.update(pos, yaw, ps, 0, this.cam, this.h, 1);
      const nl = a.reachL ? this.reach(f, 0, B2T(...a.reachL)) : ps.armL, nr = a.reachR ? this.reach(f, 1, B2T(...a.reachR)) : ps.armR;
      ps = {...ps, armL: nl, armR: nr};
    }
    f.update(pos, yaw, ps, 0, this.cam, this.h, 1);
    f.light([]);
  }

  render(t: number) { const blur = this.stage(t); this.post.render(this.scene, this.cam, blur); }

  private drawSun(face: string) {
    if (face === this.sunKey) return; this.sunKey = face;
    const c = this.sunCv.getContext('2d')!, N = 512; c.clearRect(0, 0, N, N);
    c.beginPath(); c.arc(256, 256, 238, 0, Math.PI * 2); c.fillStyle = D.amber; c.fill();
    c.beginPath(); c.arc(256, 256, 206, 0, Math.PI * 2); c.fillStyle = D.sun; c.fill(); c.lineWidth = 12; c.strokeStyle = P.ink; c.stroke();
    if (!face) return;
    c.strokeStyle = P.ink; c.fillStyle = P.ink; c.lineCap = 'round';
    if (face === 'grumpy') {
      for (const s of [-1, 1]) { c.beginPath(); c.arc(256 + s * 62, 250, 17, 0, Math.PI * 2); c.fill(); c.lineWidth = 16; c.beginPath(); c.moveTo(256 + s * 112, 188 - 22 * 1); c.lineTo(256 + s * 22, 222 + 0); c.stroke(); }
      c.lineWidth = 14; c.beginPath(); c.arc(256, 372, 58, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else {
      for (const s of [-1, 1]) { c.beginPath(); c.arc(256 + s * 62, 240, 30, 0, Math.PI * 2); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = 9; c.stroke(); c.beginPath(); c.arc(256 + s * 62, 240, 11, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill();
        c.lineWidth = 14; c.beginPath(); c.moveTo(256 + s * 100, 176); c.lineTo(256 + s * 28, 192); c.stroke(); }
      c.beginPath(); c.ellipse(256, 350, 30, 40, 0, 0, Math.PI * 2); c.fillStyle = P.ink; c.fill();
    }
    this.sunTex.needsUpdate = true;
  }

  /** puts the whole world, the cast and the camera in their state at time t; returns the motion-blur info */
  stage(t: number): BlurInfo {
    t = ((t % S.LOOP) + S.LOOP) % S.LOOP;
    const cam = this.cam, cs = S.camAt(t);
    cam.near = S.nearAt(t); cam.far = 7000; cam.aspect = this.w / this.h; applyCam(cam, cs);
    const vp = (tt: number) => { const c2 = cam.clone(); c2.near = cam.near; applyCam(c2, S.camAt(tt)); return new THREE.Matrix4().multiplyMatrices(c2.projectionMatrix, c2.matrixWorldInverse); };
    const prevVP = vp(t - 1 / 240), nextVP = vp(t + 1 / 240);
    let maxPx = 0;
    for (const pv of [new THREE.Vector3(0, 0, -0.5), new THREE.Vector3(0, 0, -3), new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, -400), new THREE.Vector3(1.2, 2, -6), new THREE.Vector3(-1.2, -2, -6), new THREE.Vector3(3, 0, -10), new THREE.Vector3(-3, 0, -10)]) {
      if (-pv.z < cam.near * 1.5) continue;
      const w = pv.clone().applyMatrix4(cam.matrixWorld), a = w.clone().applyMatrix4(prevVP), b = w.clone().applyMatrix4(nextVP);
      maxPx = Math.max(maxPx, Math.hypot((b.x - a.x) * this.w / 2, (b.y - a.y) * this.h / 2) / 2);
    }
    const blur: BlurInfo = maxPx > 2.2 * (this.h / 1920) ? {prevVP, nextVP, maxPx: Math.min(maxPx, 240 * (this.h / 1920))} : null;
    const px = this.h / 1920, cp = cam.position;
    U.uTime.value = t;
    if (t < S.HOOK_END) t = S.HOOK_T + t;   // the hook shows the finished world; the camera above already used the real time
    const f = S.freezerAt(t), d = this.desert;

    // ---------------- sky, light, grade
    const L = S.skyAt(t), sd = S.sunDirAt(t);
    const mixk = (key: 'mul' | 'add') => { const o = new THREE.Vector3(); for (const k of ['day', 'dusk', 'night', 'storm'] as const) o.add(new THREE.Vector3(...GRADE[k][key] as [number, number, number]).multiplyScalar(L[k])); return o; };
    U.uMul.value.copy(mixk('mul')); U.uAdd.value.copy(mixk('add'));
    U.uL.value.copy(dirOf(sd.az, sd.el));
    const band = (i: number) => { const o = new THREE.Vector3(); for (const k of ['day', 'dusk', 'night', 'storm'] as const) o.add(c3(SKY[k][i]).multiplyScalar(L[k])); return o; };
    this.skyU.cLow.value.copy(band(0)); this.skyU.cMid.value.copy(band(1)); this.skyU.cHigh.value.copy(band(2));
    (this.scene.background as THREE.Color).setRGB(...band(0).toArray() as [number, number, number]);
    U.uFogCol.value.copy(band(0)); U.uFog.value.set(lerp(60, 5, L.storm), lerp(750, 90, L.storm), lerp(0.88, 0.92, L.storm));
    U.uInk.value.copy(mixc(D.ink, D.nightInk, L.night));
    this.sky.position.copy(cp);
    const sdisc = S.sunDiscAt(t); this.drawSun(sdisc.face);
    this.sunDisc.position.copy(cp).addScaledVector(dirOf(sdisc.az, sdisc.el), 2800); this.sunDisc.quaternion.copy(cam.quaternion);
    this.sunDisc.scale.setScalar(2 * Math.tan(0.075) * 2800 * (1 + 0.5 * sdisc.k)); this.sunDisc.visible = L.night < 0.9 && L.storm < 0.8 && sd.el > -3;
    this.stars.update(cp, px, L.night); this.moon.update(cam, L.night);
    // shadow colour = the sand's shade band under the current grade
    { const sc = c3(D.sandShade).multiply(U.uMul.value).add(U.uAdd.value); (this.shadowMat.uniforms.cLit.value as THREE.Vector3).copy(sc); }
    // shadow projection: x' = x - (lx/lz) z, y' = y - (ly/lz) z, z' = 0.014 (Blender coordinates, in the world group)
    const a = (sd.az * Math.PI) / 180, e = (sd.el * Math.PI) / 180, lx = Math.cos(e) * Math.cos(a), ly = Math.cos(e) * Math.sin(a), lz = Math.max(0.12, Math.sin(e));
    const Sm = new THREE.Matrix4().set(1, 0, -lx / lz, 0, 0, 1, -ly / lz, 0, 0, 0, 0, 0.014, 0, 0, 0, 1);
    const Wm = this.W.matrixWorld, Wi = new THREE.Matrix4().copy(Wm).invert(), proj = new THREE.Matrix4().multiplyMatrices(Wm, Sm).multiply(Wi);

    // ---------------- the desert: thermometers, freezer, roof, batteries, cord, vehicles, props
    d.thermIn.g.visible = f.built; d.therm.set(S.tempFrac(45)); d.thermIn.set(S.tempFrac(S.tempIn(t)));
    const st = d.steel;
    for (const k of ['floor', 'back', 'left', 'right', 'roof'] as const) { st[k].visible = f.built; st[k].position.z = f[k]; }
    st.front.visible = f.frontShow; st.front.position.x = f.frontX;
    d.glassWall.visible = f.glassShow; d.glassWall.position.z = f.glassZ; d.doorLeaf.rotation.z = f.door;
    d.fz.visible = true;
    d.crane.visible = f.crane; d.crane.position.set(0, -0.82, FREEZER.h + f.glassZ + 0.1);
    d.filmMain.visible = d.filmDoor.visible = f.filmCover > 0.01; d.filmMain.scale.z = d.filmDoor.scale.z = Math.max(0.001, f.filmCover);
    d.filmMats.forEach((m, i) => { m.uniforms.uOpacity.value = i % 3 === 0 ? f.filmA : f.filmA * 0.9; });
    const gl = S.glintAt(t); this.filmBands.forEach((m, i) => { m.uniforms.uOpacity.value = Math.min(1, f.filmA * 0.9 + 0.5 * (i < 2 ? gl.mirror : gl.glass)); });
    const rf = S.roofAt(t);
    d.flatSet.visible = rf.flatShow && f.built; d.flatPanels.forEach((p, i) => { p.visible = rf.nFlat[i]; p.position.z = FREEZER.roofTop + 0.03 + rf.panelDrop[i]; });
    this.panelGlints.forEach((g) => g.scale.setScalar(1 + 1.6 * (rf.panelsGlint + gl.panels)));
    d.dome.visible = rf.domeShow;
    { const th = rf.lid, px0 = -1.62; d.dome.rotation.y = th; d.dome.position.set(px0 + 1.62 * Math.cos(th), 0, FREEZER.roofTop - 1.62 * Math.sin(th)); }
    d.setPlant(S.plantAt(t)); d.plant.visible = f.built && S.moundAt(t) < 0.5;
    // interior light (cyan lamp / amber sun / frost) shared by the lining, the thermometer and the snowman
    const cy = S.cyanAt(t), sun = S.sunInAt(t), fr = S.frostAt(t);
    const mulI = new THREE.Vector3(0.3, 0.34, 0.48).lerp(new THREE.Vector3(0.8, 1.0, 1.05), cy).lerp(new THREE.Vector3(1.0, 0.88, 0.62), sun);
    const addI = new THREE.Vector3(0, 0.045, 0.07).multiplyScalar(cy).add(new THREE.Vector3(0.07, 0.04, 0).multiplyScalar(sun)).add(new THREE.Vector3(0, 0.03, 0.05).multiplyScalar(fr));
    const Lin = B2T(0, -0.5, 0.85).normalize();
    d.inL.value.copy(Lin); d.inMul.value.copy(mulI); d.inAdd.value.copy(addI);
    const bt = S.battAt(t);
    d.batteries.forEach((b, i) => {
      b.g.visible = bt.show && f.built || (bt.show && i < 4); b.g.visible = bt.show;
      if (i === 4) b.g.position.x = S.BATT_FIFTH(t);
      const fill = i === 4 && t < 42.8 ? 0 : bt.fill; b.bars.forEach((m, k) => { m.visible = fill * 4 > k + 0.001 || (bt.flash > 0.4 && i === 4); });
    });
    const co = S.cordAt(t); d.cord.visible = co.show && co.draw > 0.01; d.cord.geometry.setDrawRange(0, Math.floor(co.draw * 180) * 42); d.cordTip.visible = co.show && co.draw > 0.985;
    const tk = S.truckAt(t); d.truck.visible = tk.show; d.truck.position.set(tk.x, tk.y, 0); d.bed.rotation.y = tk.bed;
    const load = d.bed.getObjectByName('load'); if (load) { load.visible = t < 11.0; load.scale.set(1.6, 0.8, 0.45 * (1 - 0.6 * smooth(10.5, 11.0, t))); }
    const pl = S.pileAt(t); d.pile.visible = pl.show; d.pile.scale.setScalar(Math.max(0.01, pl.s * 1.2));
    d.chunks.forEach((c, i) => { const p = S.chunkAt(t, i); c.visible = !!p; if (p) c.position.set(...p); });
    const bl = S.ballsAt(t); d.balls.forEach((b, i) => { b.visible = bl[i].show; b.position.set(...bl[i].p); b.scale.setScalar(bl[i].r); });
    const mo = S.moundAt(t); d.mound.visible = mo > 0.01; d.mound.scale.set(Math.max(0.01, mo), Math.max(0.01, mo), Math.max(0.01, mo)); d.moundPanel.visible = mo > 0.35;
    d.ladder.visible = f.ladderShow && mo < 0.01;
    const sv = S.shovelAt(t);
    d.shovel.visible = sv.mode === 'lean' || sv.mode === 'stuck';
    if (sv.mode === 'lean') { d.shovel.position.set(2.2, -0.75, 0.1); d.shovel.rotation.set(0, 0.45, 0.25); } else { d.shovel.position.set(2.2, -0.75, 0.12); d.shovel.rotation.set(0, 0, 0.06); }
    const tw = S.tumbleAt(t); d.tumble.visible = tw.show; d.tumble.position.set(tw.x, tw.y, 0.42 + 0.08 * Math.abs(Math.sin(tw.x * 2.5))); d.tumble.rotation.y = -tw.x * 2.4;
    d.chair.visible = S.chairShow(t);
    // sand over the dome (L14)
    const sl = S.slideAt(t);
    d.sandSlide.forEach((c, i) => {
      const p = clamp(sl * 1.5 - (i / d.sandSlide.length) * 0.5), on = sl > 0 && p > 0 && p < 1 && f.built; c.visible = on; if (!on) return;
      const y = -0.5 + ((i * 7) % 11) / 11 * 1.5, zr = FREEZER.roofTop, R = 2.6, half = Math.asin(1.62 / R);
      if (p < 0.72) { const q = p / 0.72, an = lerp(-half, half, q); c.position.set(R * Math.sin(an), y + 0.25, zr + R * Math.cos(an) - (R - 0.45) + 0.04); c.rotation.set(0, an, 0); }
      else { const q = (p - 0.72) / 0.28; c.position.set(1.62 + 0.7 * q, y + 0.25, zr * (1 - q * q) + 0.05); c.rotation.set(q * 3, 0, 0); }
    });

    // ---------------- cast
    this.actor(this.B, S.builderAt(t));
    const sn = S.snowmanAt(t);
    this.snow.root.visible = sn.show;
    if (sn.show) {
      this.snow.root.position.copy(B2T(SN[0], SN[1], sn.z)); this.snow.time = t; this.snow.set(sn.st);
      const inside = sn.z > 0 ? smooth(14.6, 15.0, t) : 0;
      const outMul = U.uMul.value.clone(), outAdd = U.uAdd.value.clone();
      this.snow.light(U.uL.value.clone().lerp(Lin, inside), outMul.lerp(mulI, inside), outAdd.lerp(addI, inside));
      this.snow.drawFace(sn.st.face, sn.st.stones, sn.st.sweat, 0.009);
    }
    const cm = S.camelAt(t); this.camel.root.visible = cm.show;
    if (cm.show) {
      this.camel.root.position.copy(B2T(cm.p[0], cm.p[1], 0)); this.camel.root.rotation.set(0, yawOf(cm.face), 0); this.camel.root.updateMatrixWorld(true);
      let neckTo: THREE.Vector3 | undefined;
      if (cm.reach > 0.01) { const rest = this.camel.body.localToWorld(new THREE.Vector3(0, 2.28, 1.42)); this.snow.head.updateWorldMatrix(true, false);
        const nose = this.snow.head.localToWorld(new THREE.Vector3(0, 0, 0.24 + (sn.st.nose === 'bitten' ? 0.13 : 0.2))); neckTo = rest.lerp(nose, cm.reach); }
      this.camel.set({walk: cm.walk, phase: cm.phase, neckTo, neckLift: 0, jaw: cm.jaw, lids: cm.lids, lip: cm.lip, chew: cm.chew, sniff: cm.sniff, headDip: 0});
    }

    // ---------------- cyan light: glow behind the glass and the pool on the sand
    const open = f.door > 0.3 ? 1 : 0;
    this.glow.set(B2T(0.3, 0.25, 1.75), cam, f.built && f.frontX > -1 && S.moundAt(t) < 0.05 ? cy * 0.9 : 0, 1.0);
    const poolA = f.built && f.frontShow || t > 17 ? cy * (S.moundAt(t) < 0.05 ? 1 : 0) : 0;
    this.poolOuter.setA(0.13 * poolA * (1 + 0.4 * open)); this.poolInner.setA(0.15 * poolA * (1 + 0.5 * open));
    d.seam.visible = f.frontShow; (d.seam.material as THREE.ShaderMaterial).uniforms.cLit.value.set(...hex(D.cyan)).multiplyScalar(0.25 + 0.75 * cy);

    // ---------------- beams
    const bm = this.beams, pz = (x: number, y: number, z: number) => B2T(x, y, z);
    for (let i = 0; i < 3; i++) { const s = 0.3 * Math.sin(t * 0.7 + i * 2); bm[i].set(pz(-3.8 + i * 0.9, -3.4, 4.2), pz(-0.6 + i * 0.7 + s, 0.2, 0.2), 0.3, 0.5, 0.3 * sun, cp); }
    const bb = smooth(25.5, 25.7, t) * (1 - smooth(27.0, 27.3, t));
    bm[3].set(pz(-4.6, -5.6, 5.4), pz(0.3, -0.95, 1.3), 0.25, 0.4, 0.55 * bb, cp);
    bm[4].set(pz(0.3, -0.95, 1.3), pz(6.6, -5.0, 5.9), 0.4, 0.25, 0.55 * bb + 0.55 * smooth(34.4, 34.8, t) * (1 - smooth(35.6, 35.9, t)) * 0, cp);
    { const k = smooth(34.5, 34.8, t) * (1 - smooth(36.0, 36.3, t)), dd = dirOf(sdisc.az, sdisc.el);
      const panel = pz(0.3, 0.25, FREEZER.roofTop + 0.06);
      if (k > 0.01) { bm[4].set(panel.clone().addScaledVector(dd, 12), panel, 0.7, 0.4, 0.5 * k, cp); bm[5].set(panel, pz(0.6, 0.0, 1.3), 0.4, 0.6, 0.55 * k, cp); } else bm[5].set(panel, panel, 0, 0, 0, cp); }

    // ---------------- specks and puffs
    this.dust.update(t, cp, px, 0.55 * (1 - L.night * 0.5) * (1 - L.storm));
    this.storm.update(t, cp, px, 0.7 * S.stormAt(t).k);
    this.confetti.update(t, cp, px, smooth(70.7, 70.95, t) * (1 - smooth(72.1, 72.5, t)), B2T(SN[0], -0.9, 1.4));
    this.frost.update(t, cp, px, 0.9 * S.frostAt(t) * (t < 41 ? 1 : 0), B2T(SN[0], SN[1], 1.1));
    this.digBurst.update(S.digAt(t) < 0 ? -1 : S.digAt(t) * 1.0, px);
    this.breath.hideAll(); this.drips.hideAll(); this.crumb.hideAll();
    if (sn.show && sn.z > 0) {
      const mouth = this.snow.mouthPos(); let n = 0;
      for (const b0 of S.BREATH) { const u = (t - b0) / 1.2; if (u < 0 || u > 1) continue;
        for (let k = 0; k < 3 && n < 18; k++) this.breath.put(n++, mouth.clone().add(new THREE.Vector3(0.05 * k - 0.04, 0.12 * u + 0.03 * k * u, 0.28 * u + 0.05 * k)), 0.035 + 0.1 * u, 0.8 * (1 - u), cam); }
    }
    if (sn.show) {
      let n = 0;
      for (const w of S.DRIPS) { if (t < w.a || t > w.b) continue;
        for (let k = 0; k < 3; k++) { const u = (((t - w.a) * 1.1 + k * 0.37) % 1), top = 0.9 + 0.5 * (k % 2), x = SN[0] + (k - 1) * 0.12;
          this.drips.put(n++, B2T(x, SN[1] - 0.3 - 0.1 * k, lerp(top, 0.1, u * u) + (sn.z || 0)), 0.03, 0.9 * (1 - 0.5 * u), cam); } }
    }
    if (sn.show && sn.st.melt > 0.1 && sn.st.melt < 0.95) { const mouth0 = B2T(SN[0], SN[1], 0.2); for (let k = 0; k < 4; k++) { const u = ((t * 0.5 + k * 0.27) % 1); this.breath.put(20 + k, mouth0.clone().add(new THREE.Vector3(Math.sin(k * 2.1) * 0.5, 0.15 + 0.7 * u, Math.cos(k * 2.1) * 0.5)), 0.05 + 0.08 * u, 0.22 * (1 - u), cam); } }   // faint steam off the wet sand
    if (cm.crumb >= 0) { const u = cm.crumb / 0.7; this.crumb.put(0, B2T(0.65 + 1.2 * u, -1.5 - 0.5 * u, 1.45 + 0.6 * u - 2.2 * u * u + 0.5 * u), 0.03, 1, cam); }
    // z bubbles over the sleeping Builder, arrows on the battery bank
    this.zs.forEach((m, i) => { const u = (t - 44.7 - i * 0.45) / 1.4, on = t > 44.7 && t < 46.15 && u > 0 && u < 1; m.visible = on; if (on) { m.position.copy(B2T(2.75 + 0.18 * i + 0.1 * u, -2.95, 2.1 + 0.8 * u)); m.quaternion.copy(cam.quaternion); m.scale.setScalar(0.3 + 0.1 * i); } });
    this.arrows.forEach((m, i) => { const on = i === 0 ? t > 43.6 && t < 44.5 : t > 44.95 && t < 45.9; m.visible = on; if (on) { m.position.copy(i === 0 ? B2T(-1.0, -1.85, 1.2 - 0.12 * Math.sin(t * 10)) : B2T(0.5 + 0.1 * Math.sin(t * 10), -1.85, 0.9)); m.quaternion.copy(cam.quaternion); m.rotateZ(i === 0 ? -Math.PI / 2 : 0); m.scale.setScalar(0.6); } });
    (this.refl.material as THREE.MeshBasicMaterial).opacity = 0.55 * S.thumbsRefl(t);
    // storm wall
    const sw = S.stormAt(t);
    this.stormWall.forEach((m, k) => { m.visible = sw.k > 0.02; m.position.set(0.4, 0, -(sw.wallY - k * 2.4)); });
    this.post.fade = sw.fade; this.post.fadeCol.set(...hex('#D9822B'));

    // ---------------- cast shadows: re-project every caster mesh onto the sand
    this.scene.updateMatrixWorld(true);
    const mt = new THREE.Matrix4();
    for (const {src, sh} of this.shadows) {
      let vis = true; for (let o: THREE.Object3D | null = src; o; o = o.parent) if (!o.visible) { vis = false; break; }
      sh.visible = vis && sd.el > 1.5; if (!vis) continue;
      mt.multiplyMatrices(proj, src.matrixWorld); sh.matrix.copy(mt); sh.matrixWorld.copy(mt);
    }
    this.post.paper.seed = Math.floor((t * 60) / 4);
    void BATT_X; void TH_OUT; void inv; void pose;
    return blur;
  }
}
