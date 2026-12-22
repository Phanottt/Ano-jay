// Builds the set and moves it: update(t) puts everything where it is at second t.
import * as THREE from 'three';
import * as G from '../engine/glsl.js';
import { Transforms } from '../engine/stage.js';
import { model, pick, texture, textureArray, canvasTexture } from '../engine/assets.js';
import { towers, cables, rails, lampPosts, road, understeel, rubble, rng } from './bridge.js';
import { legUniforms, applyLeg, titanAt } from './titan.js';
import { camera, inCar, ease, CONTACT } from '../film/timeline.js';

const CARS = ['sedan', 'sport', 'limo', 'wagon', 'suv', 'pickup', 'saloon'], HALFLEN = { sedan: 2.49, sport: 2.16, limo: 2.45, wagon: 2.51, suv: 2.3, pickup: 2.64, saloon: 2.47 };
const C = { blue: [0.002, 0.046, 0.18], red: [0.36, 0.010, 0.010], yellow: [0.80, 0.41, 0.012], white: [0.70, 0.71, 0.70], grey: [0.20, 0.215, 0.23], silver: [0.42, 0.44, 0.46], dark: [0.012, 0.014, 0.017], green: [0.03, 0.09, 0.07] };
const Q = (y, p = 0, r = 0) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, r, 'YXZ')); return [q.x, q.y, q.z, q.w]; };
// hero cars: lane x, z while we sit in the car, z once we stand on the road, heading, brake lights
const HERO = [
  ['sedan', 'blue', -1.8, -8.6, -8.7, 0, 1], ['sport', 'red', -5.45, -4.9, -10.4, 0, 1], ['limo', 'yellow', 2.0, -6.2, -6.9, 1, 0], ['suv', 'dark', 5.5, -3.6, 9.5, 1, 0], ['wagon', 'yellow', 5.5, -11.0, -4.9, 1, 0], ['wagon', 'yellow', -9.0, -4.0, -13.0, 0, 1],
  ['saloon', 'white', 1.8, -13.4, -13.6, 1, 0], ['pickup', 'grey', 5.4, -18.0, -12.2, 1, 0], ['sedan', 'silver', 9.0, -8.0, -9.4, 1, 0], ['sedan', 'yellow', 9.0, -15.0, -17.5, 1, 0], ['suv', 'red', -5.4, -11.8, -17.4, 0, 1], ['saloon', 'dark', -1.8, -15.6, -15.8, 0, 1],
];
function traffic() {
  const R = rng(41), list = HERO.map(([m, c, x, a, b, back, brake]) => ({ m, c: C[c], x, a, b, back, brake, hero: true })), far = { '-9': -20, '-5.4': -24, '-1.8': -22.6, 1.8: -20.6, 5.4: -20, 9: -25 }, pal = ['white', 'silver', 'grey', 'dark', 'red', 'white', 'silver', 'blue', 'grey', 'yellow', 'green'];
  for (const k in far) { const x = +k; for (let z = far[k]; z > -165; z -= 6.4 + R() * 3.2) { const m = CARS[Math.floor(R() * 7)], c = pal[Math.floor(R() * pal.length)]; list.push({ m, c: C[c].map((v) => v * (0.85 + 0.3 * R())), x: x + (R() - 0.5) * 0.4, a: z - 2, b: z, back: x > 0 ? 1 : 0, brake: x < 0 ? 0.55 + 0.45 * R() : 0, head: x > 0 && R() < 0.35 ? 0.5 + R() : 0, turn: (R() - 0.5) * 0.05 }); } for (let z = 12; z < 40; z += 7 + R() * 3) list.push({ m: CARS[Math.floor(R() * 7)], c: C[pal[Math.floor(R() * 11)]], x, a: z + 3, b: z, back: x > 0 ? 1 : 0, brake: 0, behind: true }); }
  return list;
}
function dials() { return canvasTexture(1536, 512, (x) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, 1536, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
  const dial = (cx, n, lab, unit, red) => { const c = [cx, 256], a0 = Math.PI * 0.80, a1 = Math.PI * 2.20; const g = x.createRadialGradient(...c, 150, ...c, 250); g.addColorStop(0, '#04090c'); g.addColorStop(0.93, '#0a1b24'); g.addColorStop(1, '#000'); x.fillStyle = g; x.beginPath(); x.arc(...c, 248, 0, 7); x.fill();
    x.strokeStyle = '#8fd6f2'; x.lineWidth = 5; x.beginPath(); x.arc(...c, 236, a0, a1); x.stroke(); if (red) { x.strokeStyle = '#ff4a22'; x.lineWidth = 9; x.beginPath(); x.arc(...c, 232, a0 + (a1 - a0) * red, a1); x.stroke(); }
    for (let i = 0; i <= n * 5; i++) { const a = a0 + ((a1 - a0) * i) / (n * 5), M = i % 5 === 0; x.strokeStyle = M ? '#f2fbff' : '#7fb7cc'; x.lineWidth = M ? 6 : 2.5; x.beginPath(); x.moveTo(c[0] + Math.cos(a) * 230, c[1] + Math.sin(a) * 230); x.lineTo(c[0] + Math.cos(a) * (M ? 200 : 214), c[1] + Math.sin(a) * (M ? 200 : 214)); x.stroke(); }
    x.fillStyle = '#eaf8ff'; x.font = '600 34px Inter, sans-serif'; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; x.fillText(lab(i), c[0] + Math.cos(a) * 168, c[1] + Math.sin(a) * 168); } x.fillStyle = '#8fc4d8'; x.font = '500 22px Inter, sans-serif'; x.fillText(unit, c[0], c[1] + 78); };
  dial(256, 8, (i) => i * 20, 'mph'); dial(768, 8, (i) => i, 'rpm ×1000', 0.8); x.fillStyle = '#061016'; x.fillRect(1024, 0, 512, 512); x.fillStyle = '#d8f2ff'; x.font = '600 190px Inter, sans-serif'; x.save(); x.translate(1280, 256); x.scale(1, 0.62); x.fillText('D', 0, -90); x.font = '500 88px Inter, sans-serif'; x.fillStyle = '#86c5dd'; x.fillText('54°F', 0, 120); x.restore();
}); }
function screenMap() { return canvasTexture(1024, 568, (x, w, h) => {
  x.fillStyle = '#0d2230'; x.fillRect(0, 0, w, h); x.fillStyle = '#16405a'; x.fillRect(0, 0, w, 330); x.fillStyle = '#1c3a33'; x.beginPath(); x.moveTo(0, 420); x.bezierCurveTo(200, 340, 330, 470, 520, 430); x.bezierCurveTo(760, 390, 860, 480, w, 430); x.lineTo(w, h); x.lineTo(0, h); x.fill();
  x.lineCap = 'round'; const L = (c, l, p) => { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(...p[0]); p.slice(1).forEach((q) => x.lineTo(...q)); x.stroke(); }; for (let i = 0; i < 9; i++) L('#2c5a55', 5, [[40 + i * 120, h], [90 + i * 112, 450 + (i % 3) * 8]]); L('#2c5a55', 6, [[0, 505], [w, 520]]);
  const P = [[560, h], [548, 430], [520, 300], [505, 160], [498, 0]]; L('#7a3b1c', 26, P); L('#ff6a2c', 14, P); x.fillStyle = '#eafcff'; x.beginPath(); x.moveTo(533, 318); x.lineTo(556, 372); x.lineTo(533, 358); x.lineTo(510, 372); x.fill();
  x.fillStyle = 'rgba(5,14,20,.86)'; x.fillRect(0, 0, 330, h); x.fillStyle = '#eef9ff'; x.textBaseline = 'alphabetic'; x.font = '600 74px Inter, sans-serif'; x.fillText('8:47', 34, 104); x.font = '500 30px Inter, sans-serif'; x.fillStyle = '#9cc3d3'; x.fillText('Bridge, northbound', 34, 158, 270); x.fillStyle = '#ff8a4c'; x.font = '600 40px Inter, sans-serif'; x.fillText('+26 min', 34, 250); x.fillStyle = '#9cc3d3'; x.font = '500 28px Inter, sans-serif'; x.fillText('Slow traffic', 34, 290); x.fillText('Radio off', 34, 500); x.fillStyle = '#24495a'; x.fillRect(34, 410, 262, 8); x.fillStyle = '#7fd4f2'; x.fillRect(34, 410, 90, 8);
}); }

export async function buildScene(stage, base) {
  const M = base + 'models/', T = base + 'tex/', tx = {}, geo = {}; const names = ['asphalt', 'asphalt-nr', 'concrete', 'concrete-nr', 'debris', 'debris-nr', 'leather-nr', 'rust', 'rust-nr', 'denim', 'denim-nr', 'skin', 'skin-n'];
  const [cb, cn, ca] = await Promise.all([textureArray(T, 'b'), textureArray(T, 'n'), textureArray(T, 'a'), ...names.map(async (n) => (tx[n] = await texture(`${T}${n}.jpg`, { repeat: !n.startsWith('skin') }))), ...[...CARS.map((c) => 'car-' + c), 'titan-leg', 'hand', 'in-cabin', 'in-glass', 'in-wheel', 'in-stalks', 'in-wiper'].map(async (n) => (geo[n] = await model(M, n)))]), u = (v) => ({ value: v });
  const steel = { uRust: u(tx.rust), uRustN: u(tx['rust-nr']) }, add = (o) => stage.add(o);
  // bridge, whole and broken
  const hole = { uHole: u(new THREE.Vector4(0, -46, -1, 0)) }, roadU = { uAsph: u(tx.asphalt), uAsphN: u(tx['asphalt-nr']), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']), ...hole };
  add({ geometry: towers(), frag: G.FRAG_STEEL, uniforms: steel }); const R = add({ geometry: road(), frag: G.FRAG_ROAD, uniforms: roadU, shadow: false, mirror: false, order: 1 }); void R;
  const whole = [cables(), rails(), lampPosts().posts].map((g) => add({ geometry: g, frag: G.FRAG_STEEL, uniforms: steel })), broke = [cables(0.75), rails([-30, -64]), lampPosts([-30, -64]).posts].map((g) => add({ geometry: g, frag: G.FRAG_STEEL, uniforms: steel }));
  add({ geometry: understeel(), frag: G.FRAG_STEEL, uniforms: steel, shadow: false, mirror: false });
  // traffic
  const cars = traffic(), carU = { uCarB: u(cb), uCarN: u(cn), uCarA: u(ca) }, fleet = {};
  for (const m of CARS) { const L = cars.filter((c) => c.m === m), xf = new Transforms(L.length); L.forEach((c, i) => { c.xf = xf; c.i = i; }); fleet[m] = xf; const g = geo['car-' + m]; add({ geometry: pick(g, (k) => k !== 1), frag: G.FRAG_CAR, xf, instances: L.length, uniforms: carU }); add({ geometry: pick(g, (k) => k === 1), frag: G.FRAG_CAR, xf, instances: L.length, uniforms: carU, glass: true, shadow: false }); }
  // titan
  const legs = [-1, 1].map((s) => { const U = legUniforms(s); return { U, item: add({ geometry: geo['titan-leg'], frag: G.FRAG_TITAN, vert: G.VERT_LEG, uniforms: { ...U, uLeaN: u(tx['leather-nr']), uRust: u(tx.rust), uVeil: u(1) } }) }; });
  // cabin
  const cab = new Transforms(1), wheel = new Transforms(1), stalk = new Transforms(1), wip = new Transforms(2), hand = [new Transforms(1), new Transforms(1)], cabU = { uLeaN: u(tx['leather-nr']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']), uDial: u(dials()), uScreen: u(screenMap()), uGlow: u(new THREE.Vector3()), uNeedle: u(new THREE.Vector4()) }, handU = { uSkin: u(tx.skin), uSkinN: u(tx['skin-n']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']) };
  const inside = [[geo['in-cabin'], cab, 1], [geo['in-wheel'], wheel, 1], [geo['in-stalks'], stalk, 1], [geo['in-wiper'], wip, 2]].map(([g, xf, n]) => add({ geometry: g, frag: G.FRAG_CABIN, xf, instances: n, uniforms: cabU, mirror: false })); inside.push(add({ geometry: geo['in-glass'], frag: G.FRAG_CABIN, xf: cab, uniforms: cabU, mirror: false, shadow: false, glass: true, order: 2 }));
  for (const xf of hand) inside.push(add({ geometry: geo.hand, frag: G.FRAG_HANDS, xf, uniforms: handU, mirror: false, defines: { HANDS: 1 } }));
  // rubble: thrown by hand until the simulation of stage 2 replaces it
  const rr = rng(9), bodies = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + rr() * 0.2; bodies.push({ kind: 0, size: [3.4 + rr() * 3.6, 0.55, 3 + rr() * 2.6], slab: a, r: 9.2 + rr() * 4.2, lift: 0.35 + rr() * 0.75 }); } for (let i = 0; i < 210; i++) { const a = rr() * Math.PI * 2, st = rr() < 0.13, s = 0.18 + 1.5 * rr() ** 3; bodies.push({ kind: st ? 2 : 0, size: st ? [0.7 + rr() * rr() * 5.5, 0.30, 0.24] : [s * (1 + rr()), s * (0.35 + 0.4 * rr()), s * (0.8 + rr() * 0.5)], from: [Math.cos(a) * (6 + rr() * 5), 0, -44 + Math.sin(a) * (7 + rr() * 6)], v: [Math.cos(a) * (3 + rr() * 9), 9 + rr() * 17, Math.sin(a) * (2 + rr() * 7) + 1.5], w: [rr() * 6 - 3, rr() * 6 - 3, rr() * 6 - 3] }); }
  const rx = new Transforms(bodies.length), rub = add({ geometry: rubble(bodies), frag: G.FRAG_RUBBLE, xf: rx, uniforms: { uAsph: u(tx.asphalt), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']), uDeb: u(tx.debris), uDebN: u(tx['debris-nr']) }, defines: { BODY_IN_INFO: 1 } });

  const WC = new THREE.Vector3(-0.205, -0.345, -0.735), WQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.40, 0, 0)), qa = (q) => [q.x, q.y, q.z, q.w];
  function cabin(t, eye) {
    const o = new THREE.Vector3(-1.6, 1.25, 4.4), on = inCar(t); inside.forEach((i) => i.show(on)); if (!on) return; void eye;
    cab.set(0, o.toArray(), [0, 0, 0, 1]); const turn = 0.05 * Math.sin(t * 0.7) + 0.02 * Math.sin(t * 1.9), wq = WQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), turn)), wc = WC.clone().add(o); wheel.set(0, wc.toArray(), qa(wq)); stalk.set(0, wc.toArray(), qa(WQ));
    const ph = (t % 1.6) / 1.6, sw = 0.10 + 1.45 * (0.5 - 0.5 * Math.cos(ph * Math.PI * 2)), GQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.60, 0, 0)); [[-0.62, -0.315, -1.275], [0.06, -0.320, -1.325]].forEach((p, i) => wip.set(i, new THREE.Vector3(...p).add(o).toArray(), qa(GQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sw)))));
    stage.U.uWin.value.set(0, 0.02, -1.05).add(o); cabU.uGlow.value.set(-0.205, -0.225, -0.76).add(o); cabU.uNeedle.value.set(-Math.PI * 0.80 - 1.4 * Math.PI * 0.05, -Math.PI * 0.80 - 1.4 * Math.PI * 0.12, 0, 0);
    // hands close round the rim at ten and two
    [[-1, 140], [1, 40]].forEach(([s, deg], i) => { const a = (deg * Math.PI) / 180, rad = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), tan = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(s), N = new THREE.Vector3(0, 0, 1), roll = -0.75, inw = rad.clone().negate(), ax = tan, away = N.clone().negate(), y = away.clone().multiplyScalar(Math.cos(roll)).addScaledVector(inw, Math.sin(roll)), z = inw.clone().multiplyScalar(Math.cos(roll)).addScaledVector(away, -Math.sin(roll));
      const B = new THREE.Matrix4().makeBasis(ax, y, z); if (B.determinant() < 0) hand[i].flip = true; hand[i].m = B; const q = new THREE.Quaternion().setFromRotationMatrix(hand[i].flip ? new THREE.Matrix4().makeBasis(ax.clone().negate(), y, z) : B); hand[i].set(0, rad.clone().multiplyScalar(0.183).applyQuaternion(wq).add(wc).toArray(), qa(wq.clone().multiply(q))); hand[i].data[12] = hand[i].flip ? -1 : 1; hand[i].dirty = true; });
  }
  return { look: (t) => (inCar(t) ? { spec: 1, near: [4.2, -1.6, 2.6], wide: [42, 0, -30], exposure: 0.42, fill: [0.10, 0.108, 0.115] } : { near: [11, 1.5, -6] }), camera, update(t) {
    const lamps = [], hit = t - CONTACT, cam = camera(t);
    for (const c of cars) { const z = c.a + (c.b - c.a) * ease(6.5, 10, t), gone = (hit > 0 && z < -30 && z > -66) || (c.behind && inCar(t) && Math.abs(c.x + 1.8) < 1 && z < 12) || (inCar(t) && z > 1 && z < 8 && Math.abs(c.x + 1.8) < 1); c.xf.set(c.i, gone ? [0, -500, 0] : [c.x, 0, z], Q((c.back ? Math.PI : 0) + (c.turn ?? 0))); c.xf.tint(c.i, c.c, c.brake, c.head ?? 0);
      if (!gone && c.brake && z > -34 && z < cam.eye[2]) { const hl = HALFLEN[c.m]; for (const s of [-1, 1]) lamps.push({ p: [c.x + s * 0.68, 0.72, z + hl + 0.10], c: [1.25 * c.brake, 0.040, 0.014], d: Math.abs(z) }); } }
    lamps.sort((a, b) => a.d - b.d);
    const S = titanAt(t); applyLeg(legs[0].U, S.stomp); applyLeg(legs[1].U, S.stand); legs.forEach((l) => { l.item.uniforms.uVeil.value = S.veil; l.item.show(t > 12.5); });
    const b = hit > 0.05; whole.forEach((i) => i.show(!b)); broke.forEach((i) => i.show(b)); rub.show(hit > 0); hole.uHole.value.z = hit > 0 ? 8.5 * Math.min(1, hit * 6) : -1;
    if (hit > 0) bodies.forEach((o, i) => { if (o.slab !== undefined) { const k = Math.min(1, hit * 2.2), a = o.slab, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), o.lift * k); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a)); rx.set(i, [Math.cos(a) * o.r, -0.3 + Math.sin(o.lift) * 2.0 * k, -46 + Math.sin(a) * o.r * 1.3], [q.x, q.y, q.z, q.w]); } else { const y = o.v[1] * hit - 4.905 * hit * hit; rx.set(i, [o.from[0] + o.v[0] * hit, y, o.from[2] + o.v[2] * hit], Q(o.w[0] * hit, o.w[1] * hit, o.w[2] * hit)); } });
    cabin(t, cam.eye); return { lamps, dust: hit > 0 ? { at: [0, 0, -45], amount: 1, age: hit } : null };
  } };
}
