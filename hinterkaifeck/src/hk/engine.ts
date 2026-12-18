// Builds the world once and renders any time t (frames can come in any order: everything is a function of t).
import * as THREE from 'three';
import {P, hex} from './palette';
import {U, Z, MAX_LAMPS, v3} from './materials';
import {Post, type BlurInfo} from './post';
import {makeDust, makeGlow, makeMoon, makeSnow, makeStars} from './fx';
import {buildGround, buildMountains, buildPrints, buildTrees, groundH, trailPrints} from './world/terrain';
import {buildFarm, type FarmHandles} from './world/farm';
import {Cutout} from './cast';
import {Intruder3D} from './chars/intruder3d';
import {Andreas3D, NeighbourMan3D, NeighbourWoman3D} from './chars/people3d';
import {drawAndreas, drawNeighbourMan, drawNeighbourWoman, type View} from './chars/draw';
import {applyCam, type CamState} from './camera';
import {DUST, andreasAt, camAt, dawnAt, gutterAt, kitchenLampAt, LOOP, nearAt, neighboursAt, printK, intruderAt, windowsAt, backDoorAt, MELTS, meltAt, CHAR_STYLE} from './story';
import {clamp, smooth} from './math';

const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const MOON_DIR = (() => { const az = (257 * Math.PI) / 180, el = (6.8 * Math.PI) / 180;
  return B2T(Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)).normalize(); })();

/** which drawn view to show, from the angle between where he faces and where the camera is (Blender degrees) */
export function viewFor(face: number, p: [number, number, number], cam: THREE.Vector3): {view: View; flip: boolean} {
  const c = (Math.atan2(cam.y - p[1], cam.x - p[0]) * 180) / Math.PI;
  let rel = face - c; rel = ((rel + 540) % 360) - 180;
  const a = Math.abs(rel);
  const view: View = a < 28 ? 'front' : a < 66 ? 'threeq' : a < 128 ? 'side' : 'back';
  return {view, flip: (view === 'threeq' || view === 'side') && rel < 0};
}

export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; post: Post;
  W = new THREE.Group(); farm: FarmHandles; prints: ReturnType<typeof buildPrints>; nPrints: number;
  snow = makeSnow(7000); dust = makeDust(DUST); stars = makeStars(170); moon = makeMoon(MOON_DIR, 0.06);
  andreas = new Cutout({x0: -0.95, x1: 0.95, y0: -0.12, y1: 2.05}, 'andreas');
  man = new Cutout({x0: -0.85, x1: 0.85, y0: -0.12, y1: 1.9}, 'man', [0.36, 0.14]);
  woman = new Cutout({x0: -0.6, x1: 0.6, y0: -0.12, y1: 1.75}, 'woman', [0.32, 0.13]);
  sil = new Intruder3D();
  andreas3 = new Andreas3D(); man3 = new NeighbourMan3D(); woman3 = new NeighbourWoman3D();
  glowL = makeGlow(P.amber, 0.5, 0.34, 0.15); glowK = makeGlow(P.amber, 0.34, 0.32, 0.14);
  glowS = makeGlow(P.amber, 0.62, 0.22, 0.1); glowN = makeGlow(P.amber, 0.55, 0.34, 0.15);
  bgNight = new THREE.Color(P.navy); bgDawn = new THREE.Color(P.dawnSky);
  constructor(public canvas: HTMLCanvasElement, public w: number, public h: number) {
    this.r = new THREE.WebGLRenderer({canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping;
    this.cam = new THREE.PerspectiveCamera(65, w / h, 0.3, 7000);
    this.scene.background = this.bgNight.clone();
    this.post = new Post(this.r, w, h, U);
    // world (Blender coordinates inside W)
    this.W.rotation.x = -Math.PI / 2; this.scene.add(this.W);
    this.W.add(buildGround());
    buildTrees(this.W);
    this.W.add(buildMountains());
    this.farm = buildFarm(this.W);
    const list = trailPrints(); this.nPrints = list.length;
    this.prints = buildPrints(list); this.W.add(this.prints.obj);
    this.W.updateMatrixWorld(true);
    // sky and weather
    this.scene.add(this.stars.obj, this.moon.obj, this.snow.obj, this.dust.obj);
    for (const c of [this.andreas, this.man, this.woman, this.sil, this.andreas3, this.man3, this.woman3]) c.addTo(this.scene);
    for (const g of [this.glowL, this.glowK, this.glowS, this.glowN]) this.scene.add(g.obj);
  }

  private camFor(t: number, cs?: CamState) {
    const s = cs ?? camAt(t); const c = this.cam;
    c.near = nearAt(t); c.aspect = this.w / this.h; applyCam(c, s);
    return s;
  }

  render(t: number) {
    t = ((t % LOOP) + LOOP) % LOOP;
    const cs = this.camFor(t);
    const cam = this.cam, camB = cs.p;
    // ---- motion blur: the camera half a shutter (180 deg at 60 fps) either side
    const vp = (tt: number) => { const c2 = cam.clone(); c2.near = nearAt(t); applyCam(c2, camAt(tt)); return new THREE.Matrix4().multiplyMatrices(c2.projectionMatrix, c2.matrixWorldInverse); };
    const prevVP = vp(t - 1 / 240), nextVP = vp(t + 1 / 240);
    let maxPx = 0;
    {
      const pts = [new THREE.Vector3(0, 0, -3), new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, -400),
        new THREE.Vector3(1.2, 2, -6), new THREE.Vector3(-1.2, -2, -6), new THREE.Vector3(3, 0, -10), new THREE.Vector3(-3, 0, -10)];
      for (const pv of pts) {
        const w = pv.clone().applyMatrix4(cam.matrixWorld);
        const a = w.clone().applyMatrix4(prevVP), b = w.clone().applyMatrix4(nextVP);
        const d = Math.hypot((b.x - a.x) * this.w / 2, (b.y - a.y) * this.h / 2) / 2;
        maxPx = Math.max(maxPx, d);
      }
    }
    const blur: BlurInfo = maxPx > 2.2 ? {prevVP, nextVP, maxPx: Math.min(maxPx, 240)} : null;

    // ---- dawn and the loop
    const dawn = dawnAt(t);
    U.uDawn.value = dawn;
    // ---- melts (walls dissolving open round the lens)
    meltAt(t).forEach((r, i) => { const c = MELTS[i].c; U.uMeltC.value[i].set(c[0], c[2], -c[1], r); });
    (this.scene.background as THREE.Color).copy(this.bgNight).lerp(this.bgDawn, dawn);
    U.uFogCol.value.set(...hex(P.navy)).lerp(new THREE.Vector3(...hex(P.dawnSky)), dawn);
    U.uInk.value.set(...hex(P.ink)).lerp(new THREE.Vector3(...hex(P.dawnInk)), dawn * 0.7);
    this.stars.update(cam.position, this.h / 1920, 1 - dawn);
    this.moon.update(cam, 1 - dawn * 0.75);
    this.snow.update(t, cam.position, this.h / 1920, 1 - dawn * 0.15);
    this.dust.update(t, this.h / 1920);

    // ---- windows, prints
    const wl = windowsAt(t);
    wl.forEach((v, i) => this.farm.setWindow(i, v));
    this.prints.set((i) => printK(i, this.nPrints, t));
    this.farm.setBackDoor(backDoorAt(t));

    // ---- lamps
    const lamps: {p: THREE.Vector3; r: number; zone: number; k: number}[] = [];
    const kLamp = kitchenLampAt(t) * gutterAt(t);
    lamps.push({p: this.farm.kitchenLamp, r: 5.4, zone: Z.kitchen, k: kLamp});
    lamps.push({p: this.farm.stove, r: 2.3, zone: Z.kitchen, k: 0.9});
    lamps.push({p: this.farm.hatchSpill, r: 2.6, zone: Z.attic, k: kitchenLampAt(t)});

    // ---- Andreas
    const a = andreasAt(t);
    if (a.show) {
      const gz = a.zone === 'out' ? groundH(a.p[0], a.p[1]) : a.p[2] + (a.zone === 'kitchen' ? 0.02 : 0);
      const pos = B2T(a.p[0], a.p[1], a.zone === 'out' ? gz : a.p[2] + (a.zone === 'kitchen' ? 0.02 : 0));
      const vf = viewFor(a.face, a.p, camB);
      const pose = {...a.pose, view: a.view ?? vf.view, flip: a.flip ?? vf.flip};
      const tint = a.zone === 'out' ? [1, 1, 1] : a.zone === 'kitchen' ? [0.94, 0.93, 0.92] : [0.97, 0.95, 0.92];
      const onFloor = a.pose.climb < 0.05;
      if (CHAR_STYLE === 'vol') {
        const fr = (a.face * Math.PI) / 180;
        this.andreas3.update(pos, Math.atan2(Math.cos(fr), -Math.sin(fr)), a.pose, a.zone, cam, this.h, onFloor ? 1 : 0);
        const lp = this.andreas3.lantern!;
        const back = lp.clone().sub(cam.position).normalize().multiplyScalar(0.1);
        this.glowL.set(lp.clone().add(back), cam, a.glow, a.zone === 'attic' ? 1.15 : 1);
        if (a.lamp > 0) lamps.push({p: lp, r: a.zone === 'attic' ? 3.0 : 3.2, zone: a.zone === 'attic' ? Z.attic : a.zone === 'kitchen' ? Z.kitchen : Z.out, k: a.lamp});
      } else {
      const ok = this.andreas.update(pos, cam, this.h, (c) => drawAndreas(c, pose),
        {tint, warm: a.zone === 'out' ? 0.0 : a.zone === 'kitchen' ? 0.22 : 0.3, shadow: onFloor ? 1 : 0, groundY: pos.y, lineK: this.h / 1920});
      if (ok && this.andreas.lantern) {
        const lp = this.andreas.lantern;
        const back = lp.clone().sub(cam.position).normalize().multiplyScalar(0.1);
        this.glowL.set(lp.clone().add(back), cam, a.glow, a.zone === 'attic' ? 1.15 : 1);
        if (a.lamp > 0) lamps.push({p: lp, r: a.zone === 'attic' ? 3.0 : 3.2, zone: a.zone === 'attic' ? Z.attic : a.zone === 'kitchen' ? Z.kitchen : Z.out, k: a.lamp});
      } else this.glowL.set(new THREE.Vector3(), cam, 0);
      }
    } else { this.andreas.hide(); this.andreas3.hide(); this.glowL.set(new THREE.Vector3(), cam, 0); }

    // ---- the neighbours
    const nb = neighboursAt(t);
    this.farm.setNeighDoor(nb.door); this.farm.setNeighLit(nb.lit);
    if (nb.show) {
      const warm = nb.lit ? 0.32 : 0;
      if (CHAR_STYLE === 'vol') {
        // they face out of their door (east), turned a little toward each other
        const yawOf = (deg: number) => { const r = (deg * Math.PI) / 180; return Math.atan2(Math.cos(r), -Math.sin(r)); };
        this.man3.update(B2T(-32.42, 4.22, 0.02), yawOf(-12), nb.man, nb.lit ? 'neigh' : 'out', cam, this.h);
        this.woman3.update(B2T(-32.62, 3.74, 0.02), yawOf(10), nb.woman, nb.lit ? 'neigh' : 'out', cam, this.h);
      } else {
        this.man.update(B2T(-32.42, 4.22, 0.02), cam, this.h, (c) => drawNeighbourMan(c, nb.man), {warm, shadow: 0.7, lineK: this.h / 1920});
        this.woman.update(B2T(-32.62, 3.74, 0.02), cam, this.h, (c) => drawNeighbourWoman(c, nb.woman), {warm, shadow: 0.7, lineK: this.h / 1920});
      }
    } else { this.man.hide(); this.woman.hide(); this.man3.hide(); this.woman3.hide(); }
    if (nb.lit) lamps.push({p: this.farm.neighLamp, r: 3.6, zone: Z.neigh, k: 1});
    this.glowN.set(this.farm.neighLamp, cam, nb.lit ? 1 : 0);

    // ---- the intruder at the kitchen window
    const ip = intruderAt(t);
    if (ip.show) {
      const gz = groundH(ip.x, ip.y);
      // look: body and head turn from the walking heading toward the passing camera
      const cx = cam.position.x, cy = -cam.position.z;
      const toCam = (Math.atan2(cy - ip.y, cx - ip.x) * 180) / Math.PI;
      let dl = toCam - ip.face; dl = ((dl + 540) % 360) - 180;
      const bodyDeg = ip.face + dl * 0.45 * ip.look, headDeg = dl * 0.55 * ip.look;
      const a = (bodyDeg * Math.PI) / 180;
      this.sil.update(B2T(ip.x, ip.y, gz), Math.atan2(Math.cos(a), -Math.sin(a)),
        {walk: ip.walk, phase: ip.phase, tilt: ip.tilt, lean: ip.lean, look: (headDeg * Math.PI) / 180, watch: ip.watch, breath: ip.breath});
    } else this.sil.hide();

    // ---- small glows: the table lamp and the stove mouth (hidden by walls when we are outside)
    this.glowK.set(B2T(6.0, 3.28, 0.98), cam, kLamp);
    this.glowS.set(B2T(1.02, 6.05, 0.42), cam, 0.9 * kitchenLampAt(t) + 0.1);

    // ---- the 3D cast takes one light level each from the same lamps
    for (const f of [this.andreas3, this.man3, this.woman3]) f.light(lamps);
    // ---- push lamps to the shader
    for (let i = 0; i < MAX_LAMPS; i++) {
      const L = lamps[i];
      if (!L) { U.uLampK.value[i] = 0; continue; }
      U.uLampP.value[i].set(L.p.x, L.p.y, L.p.z, L.r);
      const c = hex(P.amber); U.uLampC.value[i].set(c[0], c[1], c[2], L.zone); U.uLampK.value[i] = L.k;
    }
    U.uFlicker.value = 1;

    this.post.fade = 0;
    this.post.render(this.scene, cam, blur);
  }
}
