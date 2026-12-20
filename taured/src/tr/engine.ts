// Builds the world once and renders any time t (frames can come in any order: everything is a function of t).
import * as THREE from 'three';
import {P, hex} from './palette';
import {U, Z, MAX_LAMPS, toon, ink, newId} from './materials';
import {Post, type BlurInfo} from './post';
import {makeGlow, makeMoon, makeStars} from './fx';
import {applyCam} from './camera';
import {buildHall, DESK_Z, type HallHandles} from './world/hall';
import {buildCity, type CityHandles} from './world/city';
import {buildPolice, type PoliceHandles} from './world/police';
import {Calendar, FoldMap, Homemade, Papers, PoliceFile, TauredPassport, WallCard} from './world/props';
import {type Arm, makeDetective, makeGuardStout, makeGuardTall, makeOfficer, makeTeller, makeTraveller, type Person3D, pose, type Pose3} from './chars/cast3d';
import {
  ANDORRA, MOOD, MELTS, meltAt, fadeNow, bankPropsAt, CAL_P, calendarAt, camAt, CARD_P, cellDoorAt, CHECKS_HAND, cuffsAt, dawnAt, detectiveAt, fileAt, guardsAt, LOOP, mapAt,
  nearAt, officerAt, parkedAt, tellerAt, papersAt, passportAt, pencilAt, planeAt, REACH, roomDoorAt, roomLit, roomStateAt, T_BANK, T_DESK, travellerAt, wallCardAt, type Actor,
} from './story';
import {clamp} from './math';
import {MOODS} from './mood';

const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const yawOf = (deg: number) => { const r = (deg * Math.PI) / 180; return Math.atan2(Math.cos(r), -Math.sin(r)); };
const MOON_DIR = (() => { const az = (205 * Math.PI) / 180, el = (24 * Math.PI) / 180;
  return B2T(Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)).normalize(); })();

type Lamp = {p: THREE.Vector3; r: number; zone: number; k: number};

/** the officer's cuffs and hands with the rubber stamp (hook) and the red pencil (reveal): small rigs in Blender space */
class HandRigs {
  left = new THREE.Group(); right = new THREE.Group(); stamp = new THREE.Group(); pencil = new THREE.Group();
  constructor(W: THREE.Group) {
    const m = (lit: string, shade?: string) => toon({lit, shade: shade ?? lit, zone: Z.hall, interior: true, smooth: true, t1: 0.1});
    const mesh = (g: THREE.BufferGeometry, mat: THREE.ShaderMaterial, parent: THREE.Object3D) => { const o = ink(new THREE.Mesh(g, mat), 'line', newId()); o.frustumCulled = false; parent.add(o); return o; };
    const sleeve = m(P.oJacket, P.oJacketShade), cuff = m(P.oJacketShade, '#141B2A'), skin = m(P.oSkin, '#B98E72');
    // an arm: the sleeve runs from the wrist (origin) along +Y of the group, the hand sits at the origin
    const armRig = (g: THREE.Group) => {
      const s = new THREE.CylinderGeometry(0.052, 0.06, 0.9, 14); s.translate(0, 0.5, 0); mesh(s, sleeve, g);
      const c = new THREE.CylinderGeometry(0.055, 0.055, 0.035, 14); c.translate(0, 0.06, 0); mesh(c, cuff, g);
      const h = new THREE.SphereGeometry(0.048, 16, 12); h.scale(1, 1.1, 0.75); mesh(h, skin, g);
    };
    armRig(this.left); armRig(this.right);
    this.left.scale.setScalar(0.62); this.right.scale.setScalar(0.62); this.stamp.scale.setScalar(0.7); this.pencil.scale.setScalar(0.8);
    // the stamp: knob, stem, block, rubber (knob at the group origin)
    const wood = m(P.stampWood, '#4A443E');
    mesh(new THREE.SphereGeometry(0.035, 14, 10), wood, this.stamp);
    const st = new THREE.CylinderGeometry(0.014, 0.018, 0.08, 10); st.rotateX(Math.PI / 2); st.translate(0, 0, -0.06); mesh(st, wood, this.stamp);
    const bl = new THREE.BoxGeometry(0.11, 0.07, 0.035); bl.translate(0, 0, -0.11); mesh(bl, wood, this.stamp);
    const rb = new THREE.BoxGeometry(0.1, 0.06, 0.012); rb.translate(0, 0, -0.133); mesh(rb, m(P.stampRubber ?? '#2A2A30'), this.stamp);
    // the red pencil (tip at the origin, leaning back toward the viewer's right)
    const pen = new THREE.Group(); pen.rotation.set(0.75, -0.45, 0); this.pencil.add(pen);
    const body = new THREE.CylinderGeometry(0.0055, 0.0055, 0.16, 6); body.rotateX(Math.PI / 2); body.translate(0, 0, 0.1); mesh(body, m('#B8343A', '#8A2228'), pen);
    const cone = new THREE.ConeGeometry(0.0055, 0.022, 6); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 0.011); mesh(cone, m('#D9C4A0', '#B8A27E'), pen);
    const h2 = new THREE.SphereGeometry(0.045, 16, 12); h2.scale(1, 0.8, 0.75); const hm = mesh(h2, skin, pen); hm.position.set(0, -0.02, 0.07);
    const s2 = new THREE.CylinderGeometry(0.05, 0.055, 0.7, 14); s2.rotateX(Math.PI / 2); s2.translate(0, -0.04, 0.45); mesh(s2, m(P.trench, P.trenchShade), pen);
    W.add(this.left, this.right, this.stamp, this.pencil);
  }
  /** point the arm group's +Y from the wrist toward the elbow */
  static aim(g: THREE.Group, wrist: THREE.Vector3, elbow: THREE.Vector3) {
    g.position.copy(wrist);
    const d = elbow.clone().sub(wrist).normalize();
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  }
}

export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; post: Post;
  W = new THREE.Group(); hall: HallHandles; city: CityHandles; police: PoliceHandles;
  pass: TauredPassport; map: FoldMap; file: PoliceFile; papers: Papers; home: Homemade; cal: Calendar; card: WallCard; rigs: HandRigs;
  T = makeTraveller(); O = makeOfficer(); G1 = makeGuardTall(); G2 = makeGuardStout(); D = makeDetective(); TL = makeTeller();
  stars = makeStars(220); moon = makeMoon(MOON_DIR, 0.05);
  glows = Array.from({length: 6}, () => makeGlow(P.amber, 0.3, 0.32, 0.13));
  bgNight = new THREE.Color(P.navy); bgDawn = new THREE.Color(P.dawnSky);
  dawnWinMat: THREE.ShaderMaterial;
  glowRel = 0;   // QA: the largest glow on screen this frame (radius / half frame height)
  constructor(public canvas: HTMLCanvasElement, public w: number, public h: number) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(50, w / h, 0.2, 7000);
    this.scene.background = this.bgNight.clone();
    this.post = new Post(this.r, w, h, U);
    Object.assign(this.post.paper, MOODS[MOOD]);   // grain only for mystery films
    this.W.rotation.x = -Math.PI / 2; this.scene.add(this.W);
    this.hall = buildHall(this.W);
    this.city = buildCity(this.W);
    this.police = buildPolice(this.W);
    this.pass = new TauredPassport(this.W); this.map = new FoldMap(this.W); this.file = new PoliceFile(this.W);
    this.papers = new Papers(this.W); this.home = new Homemade(this.W);
    this.cal = new Calendar(this.W, CAL_P); this.card = new WallCard(this.W, CARD_P);
    this.rigs = new HandRigs(this.W);
    this.dawnWinMat = this.city.dawnWin.material as THREE.ShaderMaterial;
    this.W.updateMatrixWorld(true);
    this.scene.add(this.stars.obj, this.moon.obj);
    for (const g of this.glows) this.scene.add(g.obj);
    for (const c of [this.T, this.O, this.G1, this.G2, this.D, this.TL]) c.addTo(this.scene);
    this.solveReaches();
    // names for the QA probe
    for (const [k, c] of [['T', this.T], ['O', this.O], ['G1', this.G1], ['G2', this.G2], ['D', this.D], ['TL', this.TL]] as const) {
      c.root.name = k; c.head.name = 'head'; c.torso.name = 'torso'; c.pelvis.name = 'legs';
      c.sh.forEach((a, i) => { a.name = i ? 'armR' : 'armL'; }); c.hand.forEach((a, i) => { a.name = i ? 'handR' : 'handL'; });
    }
    this.pass.g.name = 'passport'; this.map.g.name = 'map'; this.file.g.name = 'file'; this.papers.g.name = 'papers'; this.home.g.name = 'homemade';
    this.cal.g.name = 'calendar'; this.card.g.name = 'card';
    this.rigs.left.name = 'rigL'; this.rigs.right.name = 'rigR'; this.rigs.stamp.name = 'stamp'; this.rigs.pencil.name = 'pencil';
  }

  /** arm angles that put a hand on a target (Blender coords): coarse grid, then refine */
  private solve(person: Person3D, at: [number, number, number], face: number, base: Pose3, target: [number, number, number], i: 0 | 1, tipY = 0): Arm {
    person.update(B2T(...at), yawOf(face), base, Z.hall, this.cam, this.h, 0);
    const tgt = B2T(...target), hp = new THREE.Vector3();
    const k = i === 0 ? 1 : -1;
    const err = (a: Arm) => {
      person.sh[i].rotation.set(a[0], 0, k * (0.08 + a[1])); person.el[i].rotation.set(-Math.abs(a[2]), 0, 0);
      person.hand[i].updateWorldMatrix(true, false); hp.set(0, tipY, tipY ? 0.01 : 0).applyMatrix4(person.hand[i].matrixWorld);
      return hp.distanceTo(tgt) + 0.02 * Math.abs(a[1]) + 3 * person.armPen();   // never through his own body
    };
    let best: Arm = [-1, 0, 0.3], be = Infinity;
    for (let p = -2.2; p <= 0.2; p += 0.08) for (let o = -0.5; o <= 0.6; o += 0.08) for (let e = 0; e <= 1.6; e += 0.08) {
      const a: Arm = [p, o, e]; const v = err(a); if (v < be) { be = v; best = a; }
    }
    for (let step = 0.04; step > 0.004; step /= 2) {
      let improved = true;
      while (improved) { improved = false;
        for (let d = 0; d < 3; d++) for (const s of [-1, 1]) { const a = [...best] as Arm; a[d] += s * step; const v = err(a); if (v < be) { be = v; best = a; improved = true; } } }
    }
    person.hide();
    return best;
  }
  private solveReaches() {
    const pt = pose({lean: 0.12, head: [0, 0.25, 0], propL: 'briefcase'});
    REACH.point = this.solve(this.T, [T_DESK[0], T_DESK[1], 0], -90, pt, [ANDORRA[0], ANDORRA[1], DESK_Z + 0.02], 1, -0.137);
    REACH.take = this.solve(this.T, [T_DESK[0], T_DESK[1], 0], -90, pose({lean: 0.12}), [T_DESK[0] - 0.1, 0.36, DESK_Z + 0.16], 1);
    REACH.checks = this.solve(this.T, [T_BANK[0], T_BANK[1], 0], 90, pose({lean: 0.12}), [CHECKS_HAND[0], CHECKS_HAND[1], CHECKS_HAND[2] + 0.02], 1);
  }

  private actor(f: Person3D, a: Actor, lamps: Lamp[]) {
    if (!a.show) { f.hide(); return; }
    f.update(B2T(a.p[0], a.p[1], a.p[2]), yawOf(a.face), a.pose, a.zone, this.cam, this.h, 1);
    f.light(lamps);
  }

  render(t: number) {
    const blur = this.stage(t);
    this.post.render(this.scene, this.cam, blur);
  }

  /** QA: arms inside bodies at time t (each figure on screen; metres of penetration) */
  limbs(t: number) {
    this.stage(t);
    const out: Record<string, number> = {};
    for (const [k, c] of [['T', this.T], ['O', this.O], ['G1', this.G1], ['G2', this.G2], ['D', this.D], ['TL', this.TL]] as const)
      if (c.root.visible) { const p = c.armPen(); if (p > 0.004) out[k] = +p.toFixed(3); }
    return {t: +t.toFixed(3), ...out};
  }
  /** QA: a tiny depth + object-id image of time t; reports how much of the frame is very close to the lens or cut by the near plane */
  private qa?: {rt: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; buf: Uint8Array};
  probe(t: number, W = 54, H = 96) {
    this.stage(t);
    if (!this.qa) {
      const mat = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {uId: {value: 0}},
        vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying float vD;
void main() {
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
  vD = -mvPosition.z; }`,
        fragmentShader: `uniform float uId; varying float vD;
void main() { float d = floor(clamp(vD / 4.0, 0.0, 1.0) * 65535.0);
  gl_FragColor = vec4(floor(d / 256.0) / 255.0, mod(d, 256.0) / 255.0, floor(uId / 256.0) / 255.0, mod(uId, 256.0) / 255.0); }`});
      this.qa = {rt: new THREE.WebGLRenderTarget(W, H, {depthBuffer: true}), mat, buf: new Uint8Array(W * H * 4)};
    }
    const {rt, mat, buf} = this.qa, cam = this.cam, near = cam.near;
    const hidden = [this.stars.obj, this.moon.obj, ...this.glows.map((g) => g.obj)].filter((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; });
    const names: string[] = [], saved: [THREE.Object3D, THREE.Object3D['onBeforeRender']][] = [];
    const nameOf = (o: THREE.Object3D) => { const n: string[] = []; let q: THREE.Object3D | null = o; while (q) { if (q.name) n.unshift(q.name); q = q.parent; } return n.join('.'); };
    const v = new THREE.Vector3();
    this.scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const id = names.length; let nm = nameOf(o);
      if (!nm) { o.getWorldPosition(v); nm = `world@${v.x.toFixed(1)},${(-v.z).toFixed(1)},${v.y.toFixed(1)}`; }
      names.push(nm); saved.push([o, o.onBeforeRender]);
      const side = ((o as THREE.Mesh).material as THREE.Material)?.side ?? THREE.FrontSide;
      o.onBeforeRender = (_r, _s, _c, _g, m) => { const sm = m as THREE.ShaderMaterial; if (sm.uniforms?.uId) { sm.uniforms.uId.value = id; sm.uniformsNeedUpdate = true; sm.side = side; } };
    });
        const bg = this.scene.background; this.scene.background = null; this.scene.overrideMaterial = mat;
    const r = this.r; r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(this.scene, cam);
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf); r.setRenderTarget(null);
    this.scene.overrideMaterial = null; this.scene.background = bg;
    for (const [o, f] of saved) o.onBeforeRender = f;
    hidden.forEach((o) => { o.visible = true; });
    let minD = Infinity, minWho = '', cut = 0, c30 = 0, c50 = 0; const by = new Map<string, number>();
    const N = W * H;
    for (let i = 0; i < N; i++) {
      const id = buf[i * 4 + 2] * 256 + buf[i * 4 + 3]; if (id === 65535) continue;
      const d = ((buf[i * 4] * 256 + buf[i * 4 + 1]) / 65535) * 4;
      const who = names[id] ?? '?';
      if (d < minD) { minD = d; minWho = who; }
      if (d < near * 1.5) cut++;
      if (d < 0.3) c30++;
      if (d < 0.5) { c50++; const k = who.replace(/@.*/, ''); by.set(k, (by.get(k) ?? 0) + 1); }
    }
    const f = (x: number) => +(x / N).toFixed(3);
    return {t: +t.toFixed(3), glow: +this.glowRel.toFixed(3), near: +near.toFixed(3), minD: +minD.toFixed(3), minWho, cut: f(cut), c30: f(c30), c50: f(c50),
      top: [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => k + ':' + f(n)).join(' ')};
  }

  /** puts the world, cast, lamps and camera in their state at time t; returns the motion-blur info */
  stage(t: number): BlurInfo {
    t = ((t % LOOP) + LOOP) % LOOP;
    const cam = this.cam;
    const cs = camAt(t);
    const nearFor = (tt: number) => nearAt(tt, camAt(tt).p);
    cam.near = nearFor(t); cam.far = 7000; cam.aspect = this.w / this.h; applyCam(cam, cs);
    // ---- motion blur: the camera half a shutter either side
    const vp = (tt: number) => { const c2 = cam.clone(); c2.near = cam.near; applyCam(c2, camAt(tt)); return new THREE.Matrix4().multiplyMatrices(c2.projectionMatrix, c2.matrixWorldInverse); };
    const prevVP = vp(t - 1 / 240), nextVP = vp(t + 1 / 240);
    let maxPx = 0;
    {
      const pts = [new THREE.Vector3(0, 0, -0.5), new THREE.Vector3(0, 0, -3), new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, -400),
        new THREE.Vector3(1.2, 2, -6), new THREE.Vector3(-1.2, -2, -6), new THREE.Vector3(3, 0, -10), new THREE.Vector3(-3, 0, -10)];
      for (const pv of pts) {
        if (-pv.z < cam.near * 1.5) continue;
        const w = pv.clone().applyMatrix4(cam.matrixWorld);
        const a = w.clone().applyMatrix4(prevVP), b = w.clone().applyMatrix4(nextVP);
        const d = Math.hypot((b.x - a.x) * this.w / 2, (b.y - a.y) * this.h / 2) / 2;
        maxPx = Math.max(maxPx, d);
      }
    }
    const blur: BlurInfo = maxPx > 2.2 * (this.h / 1920) ? {prevVP, nextVP, maxPx: Math.min(maxPx, 240 * (this.h / 1920))} : null;

    // ---- dawn
    const dawn = dawnAt(t);
    U.uDawn.value = dawn;
    (this.scene.background as THREE.Color).copy(this.bgNight).lerp(this.bgDawn, dawn);
    U.uFogCol.value.set(...hex(P.navy)).lerp(new THREE.Vector3(...hex(P.dawnSky)), dawn);
    U.uInk.value.set(...hex(P.ink)).lerp(new THREE.Vector3(...hex(P.dawnInk)), dawn * 0.7);
    this.stars.update(cam.position, this.h / 1920, 1 - dawn);
    this.moon.update(cam, 1 - dawn * 0.8);
    (this.dawnWinMat.uniforms.cLit.value as THREE.Vector3).set(...hex(P.glassNight)).lerp(new THREE.Vector3(...hex(P.dawnSky)), dawn);
    (this.dawnWinMat.uniforms.cShade.value as THREE.Vector3).copy(this.dawnWinMat.uniforms.cLit.value);

    // ---- moving parts of the world
    for (const [i, f] of this.hall.fans.entries()) f.rotation.z = t * 2.4 + i * 0.7;
    const pl = planeAt(t);
    this.hall.takeoff.g.visible = pl.vis;
    this.hall.takeoff.set(pl.x, 90, pl.z, 0, pl.pitch, t * 40);
    const pk = parkedAt(t); this.hall.parked.set(pk.x, 36, pk.z, Math.PI, pk.pitch, t * 6 + (t > 68.4 ? (t - 68.4) * 40 * pk.roll : 0));
    const lit = roomLit(t);
    this.city.setRoomWindow(lit);
    this.city.door.rotation.z = roomDoorAt(t);
    const rs = roomStateAt(t);
    this.city.briefcase.visible = rs.briefcase; this.city.bedCover.visible = rs.rumpled; this.city.bedMade.visible = !rs.rumpled;
    this.police.cellDoor.rotation.z = cellDoorAt(t);

    // ---- props
    const ps = passportAt(t);
    this.pass.g.visible = ps.show;
    if (ps.show) this.pass.set(ps.p, ps.yaw, {cover: ps.cover, typed: ps.typed, circle: ps.circle, visa: ps.visa, stampsN: ps.stampsN, flip: ps.flip, underline: ps.underline});
    const mp = mapAt(t); this.map.set(mp.p, 0, mp.unfold, mp.show);
    const fl = fileAt(t); this.file.set(fl.p, 0, fl.open, fl.show);
    const pp = papersAt(t); this.papers.set(pp.p, 0, pp.jpY, pp.enIn, pp.underline, pp.show);
    const bp = bankPropsAt(t); this.home.set([bp.home[0], bp.home[1], bp.home[2]], 0.08, bp.show); this.home.setChecks(bp.checks, 0.05, bp.checksShow);
    this.cal.set(calendarAt(t)); this.card.set(wallCardAt(t));
    // hand rigs
    const cf = cuffsAt(t);
    this.rigs.left.visible = cf.show;
    if (cf.show) {
      const dy = -(1 - cf.leftIn) * 0.45;
      HandRigs.aim(this.rigs.left, new THREE.Vector3(0.03, -0.15 + dy, DESK_Z + 0.035), new THREE.Vector3(0.22, -0.95 + dy, DESK_Z + 0.3));
    }
    this.rigs.stamp.visible = this.rigs.right.visible = cf.stamp;
    if (cf.stamp) {
      const sp = cf.stampP; this.rigs.stamp.position.set(sp[0], sp[1], sp[2] - 0.139 * 0.3); this.rigs.stamp.rotation.set(-0.18, 0.1, 0.12);
      HandRigs.aim(this.rigs.right, new THREE.Vector3(sp[0] + 0.005, sp[1] - 0.035, sp[2] - 0.01), new THREE.Vector3(sp[0] + 0.2, sp[1] - 0.6, sp[2] + 0.25));
    }
    const pc = pencilAt(t); this.rigs.pencil.visible = pc.show; if (pc.show) this.rigs.pencil.position.set(...pc.tip);

    // ---- lamps: every lamp in the world, the nearest MAX_LAMPS to the lens go to the shader
    const all: Lamp[] = [];
    for (const L of this.hall.lamps) all.push({p: L.p, r: L.r, zone: Z.hall, k: 1});
    for (const L of this.hall.apronLamps) all.push({p: L.p, r: L.r, zone: Z.out, k: 1 - dawn * 0.6});
    for (const L of this.city.streetLamps) all.push({p: L.p, r: L.r, zone: Z.out, k: 1 - dawn * 0.7});
    all.push({p: this.city.roomLamp, r: 3.4, zone: Z.room, k: lit});
    for (const p of this.city.corrLamps) all.push({p, r: 3.2, zone: Z.corr, k: 1});
    for (const L of this.police.officeLamps) all.push({p: L.p, r: L.r, zone: Z.office, k: 1});
    for (const L of this.police.bankLamps) all.push({p: L.p, r: L.r, zone: Z.bank, k: 1});
    all.push({p: this.police.cellLamp, r: 4.2, zone: Z.cell, k: 1});
    const cp = cam.position;
    all.sort((a, b) => a.p.distanceTo(cp) - a.r * 0.5 - (b.p.distanceTo(cp) - b.r * 0.5));
    const lamps = all.slice(0, MAX_LAMPS);

    // ---- the cast
    this.actor(this.T, travellerAt(t), lamps);
    this.actor(this.O, officerAt(t), lamps);
    const [g1, g2] = guardsAt(t); this.actor(this.G1, g1, lamps); this.actor(this.G2, g2, lamps);
    this.actor(this.D, detectiveAt(t), lamps);
    this.actor(this.TL, tellerAt(t), lamps);

    // ---- glows on the nearest bulbs (hidden by walls through the depth test)
    this.glowRel = 0;
    const bulbs = lamps.filter((L) => L.k > 0.05 && L.zone !== Z.out).slice(0, this.glows.length);
    this.glows.forEach((g, i) => { const L = bulbs[i]; if (!L) { g.set(new THREE.Vector3(), cam, 0); return; }
      const back = L.p.clone().sub(cp).normalize().multiplyScalar(0.12);
      const d = L.p.distanceTo(cp), scl = L.r > 2.5 ? 1.25 : 0.7;
      // the glow is a flat disc: near the lens it would fill the frame as a grey circle, so fade it by its size on screen
      const rel = (0.3 * scl) / (d * Math.tan((cam.fov * Math.PI) / 360)), u = clamp((rel - 0.22) / 0.18);
      const a = L.k * clamp((d - 0.6) / 1.5);
      const v = L.p.clone().project(cam);
      if (a > 0.01 && v.z < 1 && Math.abs(v.x) < 1 + rel * 1.8 && Math.abs(v.y) < 1 + rel) this.glowRel = Math.max(this.glowRel, rel);
      g.set(L.p.clone().add(back), cam, a * (1 - u * u * (3 - 2 * u)), scl); });

    // ---- push lamps to the shader
    for (let i = 0; i < MAX_LAMPS; i++) {
      const L = lamps[i];
      if (!L) { U.uLampK.value[i] = 0; continue; }
      U.uLampP.value[i].set(L.p.x, L.p.y, L.p.z, L.r);
      const c = hex(P.amber); U.uLampC.value[i].set(c[0], c[1], c[2], L.zone); U.uLampK.value[i] = L.k;
    }
    U.uFlicker.value = 1;

    this.post.paper.seed = Math.floor((t * 60) / 4);
    // ---- transitions: melt regions (walls dissolving open round the lens) and fades to a colour
    const mr = meltAt(t);
    for (let i = 0; i < 4; i++) { const r = mr[i] ?? -1, c = MELTS[i]?.c ?? [0, 0, 0]; U.uMeltC.value[i].set(c[0], c[2], -c[1], r); }
    const fd = fadeNow(t); this.post.fade = fd.k; this.post.fadeCol.set(...hex(fd.col));
    return blur;
  }
}
