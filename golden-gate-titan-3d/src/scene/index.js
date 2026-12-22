// Builds the set and moves it: update(t) puts everything where it is at second t.
import * as THREE from 'three';
import * as G from '../engine/glsl.js';
import { Transforms } from '../engine/stage.js';
import { model, pick, coarse, texture, textureArray, canvasTexture, Builder } from '../engine/assets.js';
import { towers, ropeMesh, rails, lampPosts, road, understeel, rubble, deckMesh } from './bridge.js';
import { RigidTrack, PointTrack, locate } from '../engine/tracks.js';
import { cellAt, Z0, Z1, SNAP, footMid } from '../shared/deck.js';
import { traffic, CARS, HALFLEN, Q, markWheels } from './traffic.js';
import { legUniforms, applyLeg, titanAt, roughen } from './titan.js';
import { camera, ease, CONTACT, STEPS } from '../film/timeline.js';
import * as K from '../film/car.js';
import { strike } from './strike.js';
import { people } from './people.js';

const FELT = [...K.THUDS, ...STEPS.filter(([t]) => t < CONTACT)];   // every footstep before the blow, for puddles and cables
function dials() { return canvasTexture(1536, 512, (x) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, 1536, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
  const dial = (cx, n, lab, unit, red) => { const c = [cx, 256], a0 = Math.PI * 0.80, a1 = Math.PI * 2.20; const g = x.createRadialGradient(...c, 150, ...c, 250); g.addColorStop(0, '#070908'); g.addColorStop(0.93, '#0d1311'); g.addColorStop(1, '#000'); x.fillStyle = g; x.beginPath(); x.arc(...c, 248, 0, 7); x.fill();
    x.strokeStyle = '#cfe0c8'; x.lineWidth = 5; x.beginPath(); x.arc(...c, 236, a0, a1); x.stroke(); if (red) { x.strokeStyle = '#ff4a22'; x.lineWidth = 9; x.beginPath(); x.arc(...c, 232, a0 + (a1 - a0) * red, a1); x.stroke(); }
    for (let i = 0; i <= n * 5; i++) { const a = a0 + ((a1 - a0) * i) / (n * 5), M = i % 5 === 0; x.strokeStyle = M ? '#f0f6e6' : '#9fb09a'; x.lineWidth = M ? 6 : 2.5; x.beginPath(); x.moveTo(c[0] + Math.cos(a) * 230, c[1] + Math.sin(a) * 230); x.lineTo(c[0] + Math.cos(a) * (M ? 200 : 214), c[1] + Math.sin(a) * (M ? 200 : 214)); x.stroke(); }
    x.fillStyle = '#eaf2de'; x.font = '600 38px Inter, sans-serif'; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; x.fillText(lab(i), c[0] + Math.cos(a) * 168, c[1] + Math.sin(a) * 168); } x.fillStyle = '#a9baa0'; x.font = '500 24px Inter, sans-serif'; x.fillText(unit, c[0], c[1] + 78); };
  dial(256, 8, (i) => i * 10, 'mph'); dial(768, 6, (i) => i, 'rpm ×1000', 0.85); { const c = [1280, 256]; x.fillStyle = '#0b1210'; x.beginPath(); x.arc(...c, 248, 0, 7); x.fill(); x.strokeStyle = '#cfe0c8'; x.lineWidth = 9; x.beginPath(); x.arc(...c, 205, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); x.strokeStyle = '#ff4a22'; x.beginPath(); x.arc(...c, 205, Math.PI * 1.15, Math.PI * 1.25); x.stroke(); x.fillStyle = '#e6efdc'; x.font = '600 74px Inter, sans-serif'; x.fillText('E', c[0] - 130, c[1] + 10); x.fillText('F', c[0] + 130, c[1] + 10); x.font = '500 46px Inter, sans-serif'; x.fillText('FUEL', c[0], c[1] + 110); x.strokeStyle = '#ff6a2a'; x.lineWidth = 14; x.beginPath(); x.moveTo(...c); x.lineTo(c[0] - 70, c[1] - 165); x.stroke(); }
}); }
function radio() { return canvasTexture(512, 128, (x, w, h) => { x.fillStyle = '#04110c'; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.fillStyle = '#0a2a1e'; x.font = '700 104px monospace'; x.fillText('888.8', 60, 70); x.fillStyle = '#6dffc0'; x.fillText(' 98.5', 60, 70); x.font = '600 30px monospace'; x.fillText('FM', 400, 40); x.fillText('ST', 400, 92); x.font = '600 24px monospace'; x.fillText('4', 20, 40); }); }

export async function buildScene(stage, base, { people: withPeople = false } = {}) {
  const M = base + 'models/', T = base + 'tex/', tx = {}, geo = {}; const names = ['asphalt', 'asphalt-nr', 'concrete', 'concrete-nr', 'debris', 'debris-nr', 'leather-nr', 'rust', 'rust-nr', 'denim', 'denim-nr', 'skin', 'skin-n'];
  const [cb, cn, ca] = await Promise.all([textureArray(T, 'b'), textureArray(T, 'n'), textureArray(T, 'a'), ...names.map(async (n) => (tx[n] = await texture(`${T}${n}.jpg`, { repeat: !n.startsWith('skin') }))), ...[...CARS.map((c) => 'car-' + c), 'titan-leg', 'hand', 'in-cabin', 'in-glass', 'in-wheel', 'in-stalks', 'in-wiper', 'in-cup', 'in-mirror', 'in-charm', 'in-legs', 'in-door', 'in-latch', 'our-body', 'our-door'].map(async (n) => (geo[n] = await model(M, n)))]), u = (v) => ({ value: v });
  const steel = { uRust: u(tx.rust), uRustN: u(tx['rust-nr']) }, add = (o) => stage.add(o);
  // the baked blow, and the bridge it breaks
  const B = await (await fetch(base + 'sim/bridge.json')).json(), buf = async (m) => (await fetch(base + 'sim/' + m.file)).arrayBuffer(), [dT, cT, rT, bT, sT] = await Promise.all([B.deck, B.cars, B.ropes, B.bits, B.sus].map(async (m, i) => new (i === 2 || i === 4 ? PointTrack : RigidTrack)(m, await buf(m))));
  const n = B.cells.length, deck = new Transforms(n), rope = new Transforms(rT.n), tag = (x, z) => (z < Z0 && z > Z1 ? cellAt(B.cells, Math.max(-14.9, Math.min(14.9, x)), z) : -1); B.cells.forEach((c, i) => { deck.set(i, c.c, [0, 0, 0, 1]); deck.data.set([...c.c, 0], i * 16 + 12); });
  const uHit = u(-1), uThud = u(new THREE.Vector4(-99, 0, -99, 0)), roadU = { uHit, uThud, uAsph: u(tx.asphalt), uAsphN: u(tx['asphalt-nr']), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']) };
  add({ geometry: towers(), frag: G.FRAG_STEEL, uniforms: steel }); const flat = { frag: G.FRAG_ROAD, uniforms: roadU, shadow: false, mirror: false, order: 1 }; add({ geometry: road([[70, Z0], [Z1, -340]]), ...flat });
  const whole = add({ geometry: road([[Z0, Z1]]), ...flat }), cut = add({ geometry: deckMesh(B.cells), vert: G.VERT_DECK, xf: deck, frag: G.FRAG_ROAD, uniforms: { ...roadU, uDeb: u(tx.debris), uDebN: u(tx['debris-nr']) }, defines: { DECK: 1 }, order: 1, mirror: false });
  for (const [g, o] of [[rails(tag), {}], [lampPosts(tag), { defines: { LAMP: 1 } }], [understeel(tag), { shadow: false, mirror: false }]]) { add({ geometry: g[0], frag: G.FRAG_STEEL, uniforms: steel, ...o }); add({ geometry: g[1], vert: G.VERT_DECK, xf: deck, frag: G.FRAG_STEEL, uniforms: { ...steel, uHit }, ...o }); }
  const fray = u(0); add({ geometry: ropeMesh(B.ropes.list), vert: G.VERT_ROPE, xf: rope, frag: G.FRAG_STEEL, uniforms: { ...steel, uFray: fray, uThud } });
  // traffic
  const cars = traffic(), moved = cars.filter((c) => !c.behind).map((c, k) => Object.assign(c, { k })), carU = { uCarB: u(cb), uCarN: u(cn), uCarA: u(ca) };
  // beyond 30 m a car is under 40 pixels wide: a lighter copy draws the same picture
  CARS.forEach((m) => markWheels(geo['car-' + m]));
  for (const m of CARS) for (const far of [false, true]) { const L = cars.filter((c) => c.m === m && (c.behind || c.b < -30) === far); if (!L.length) continue; const xf = new Transforms(L.length); L.forEach((c, i) => { c.xf = xf; c.i = i; }); const g = far ? coarse(geo['car-' + m], 0.07) : geo['car-' + m]; add({ geometry: pick(g, (k) => k !== 1), frag: G.FRAG_CAR, depthFrag: G.FRAG_PRE_CAR, defines: { CAR: 1 }, xf, instances: L.length, uniforms: carU }); add({ geometry: pick(g, (k) => k === 1), frag: G.FRAG_CAR, defines: { CAR: 1 }, xf, instances: L.length, uniforms: carU, glass: true, shadow: false }); }
  // a soft dark patch under every car, so that they stand on the road. It lies on the deck under the car, and goes as soon as the car lifts, tips or slides off it
  const under = () => { const q = new Builder(); q.quad([[-1.5, 0.015, -2.85], [1.5, 0.015, -2.85], [1.5, 0.015, 2.85], [-1.5, 0.015, 2.85]], [0, 1, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]], [0, 0]); return q.build(); }, soft = (xf, k) => { const i = add({ geometry: under(), frag: G.FRAG_UNDER, xf, instances: xf.n, uniforms: { uPatch: u(k) }, glass: true, shadow: false, mirror: false, order: -1 }); Object.assign(i.mesh.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); return i; };
  [...new Set(cars.map((c) => c.xf))].forEach((xf) => { const px = new Transforms(xf.n); cars.forEach((c) => { if (c.xf === xf) c.px = px; }); soft(px, 0.86); });
  const pq = new THREE.Quaternion(), pv = new THREE.Vector3(), pu = new THREE.Vector3(), lie = (c, on) => { const o = c.i * 16, d = c.xf.data, p = [d[o], d[o + 1], d[o + 2]], q = [d[o + 4], d[o + 5], d[o + 6], d[o + 7]]; let y = 0, ny = null, a = p[1] < -100 ? 0 : 1;
    if (on && a) { const i = tag(p[0], p[2]), e = deck.data; pu.set(0, 1, 0).applyQuaternion(pq.set(...q)); if (i >= 0) { const s = i * 16; pq.set(e[s + 4], e[s + 5], e[s + 6], e[s + 7]); y = pv.set(p[0] - e[s + 12], -e[s + 13], p[2] - e[s + 14]).applyQuaternion(pq).y + e[s + 1]; ny = pv.set(0, 1, 0).applyQuaternion(pq); a = 1 - ease(0.05, 0.15, pu.angleTo(ny)); } a *= 1 - ease(0.06, 0.30, Math.abs(p[1] - y)); }
    c.px.set(c.i, p, q); c.px.tint(c.i, [0, 0, 0], 0, a); };
  // the air strike, the bay and all spray and smoke
  const areaOf = (P) => Math.abs(P.reduce((a, p, k) => a + p[0] * P[(k + 1) % P.length][1] - P[(k + 1) % P.length][0] * p[1], 0)) / 2, war = strike(stage, B, [[dT, (i) => Math.sqrt(areaOf(B.cells[i].poly))], [cT, () => 4], [bT, (i) => Math.max(...B.bits.list[i].size)]]);
  const run = withPeople ? await people(stage, base) : null;
  // titan
  roughen(geo['titan-leg']);
  const legs = [-1, 1].map((s) => { const U = legUniforms(s), uniforms = { ...U, uLeaN: u(tx['leather-nr']), uRust: u(tx.rust), uVeil: u(1), uBlast: u(war.uBlast), uThigh: u(0.19), uCloud: u(new THREE.Vector2(92, 160)) }, o = { geometry: geo['titan-leg'], frag: G.FRAG_TITAN, depthFrag: G.FRAG_PRE_TITAN, vert: G.VERT_LEG, uniforms }; return { U, uniforms, items: [add(o), add({ ...o, defines: { UPPER: 1 }, fade: true, shadow: false })] }; });
  // our car: the outside (with its door cut free) and everything the driver sees up close
  const one = () => new Transforms(1), X = Object.fromEntries(['car', 'door', 'cabin', 'glass', 'wheel', 'stalks', 'cup', 'mirror', 'charm', 'legs', 'card', 'latch'].map((n) => [n, one()])), wip = new Transforms(2), hand = [one(), one()];
  const cabU = { uLeaN: u(tx['leather-nr']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']), uDial: u(dials()), uScreen: u(radio()), uGlow: u(new THREE.Vector3()), uNeedle: u(new THREE.Vector4()), uRip: u(new THREE.Vector4()), uWipe: u(0), uStatic: u(0) }, handU = { uSkin: u(tx.skin), uSkinN: u(tx['skin-n']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']) }, ours = [], inside = [], cab = (g, xf, n = 1, o = {}) => { const i = add({ geometry: geo['in-' + g], frag: G.FRAG_CABIN, xf, instances: n, uniforms: cabU, mirror: false, ...o }); inside.push(i); return i; };
  for (const [g, xf] of [['our-body', X.car], ['our-door', X.door]]) { const oU = { ...carU, uLeaN: u(tx['leather-nr']) }; ours.push(add({ geometry: pick(geo[g], (k) => k !== 1), frag: G.FRAG_CAR, depthFrag: G.FRAG_PRE_CAR, defines: { CAR: 1, OURS: 1 }, xf, instances: 1, uniforms: oU }), add({ geometry: pick(geo[g], (k) => k === 1), frag: G.FRAG_CAR, defines: { CAR: 1, OURS: 1 }, xf, instances: 1, uniforms: oU, glass: true, shadow: false })); }
  cab('cabin', X.cabin); cab('wheel', X.wheel); cab('stalks', X.stalks); cab('cup', X.cup); cab('mirror', X.mirror); cab('charm', X.charm); cab('door', X.card); cab('latch', X.latch); cab('wiper', wip, 2); const legs2 = cab('legs', X.legs); cab('glass', X.glass, 1, { shadow: false, glass: true, order: 2 }); void legs2;
  X.under = one(); ours.push(soft(X.under, 0.75));
  for (const xf of hand) inside.push(add({ geometry: geo.hand, frag: G.FRAG_HANDS, xf, uniforms: handU, mirror: false, defines: { HANDS: 1 } }));
  const bodies = B.bits.list, rx = new Transforms(bodies.length), rub = add({ geometry: rubble(bodies), frag: G.FRAG_RUBBLE, xf: rx, uniforms: { uAsph: u(tx.asphalt), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']), uDeb: u(tx.debris), uDebN: u(tx['debris-nr']) }, defines: { BODY_IN_INFO: 1 } }), o7 = new Float32Array(7);
  const play = (track, t, f) => { const [a, b, k] = locate(track.times, t); for (let i = 0; i < track.n; i++) { track.mix(a, b, k, i, o7); f(i, o7); } };

  const qa = (q) => [q.x, q.y, q.z, q.w], eul = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), NOQ = new THREE.Quaternion(), GLASS = eul(0.877, 0, 0);
  function cabin(t, eye) {
    const on = t < 12, car = K.ourCar(t); ours.forEach((i) => i.show(t < CONTACT)); inside.forEach((i) => i.show(on)); if (t >= CONTACT) return;   // our car waits behind us, out of view
    const at = (xf, p, q = NOQ, i = 0) => xf.set(i, K.place(car, p).toArray(), qa(car.quat.clone().multiply(q))), dq = K.doorQuat(t), P = K.PARK, loc = [eye[0] - P[0], eye[1], eye[2] - P[2]]; if (t < K.OUT) { const v = new THREE.Vector3(...eye).sub(new THREE.Vector3(...car.pos)).applyQuaternion(car.quat.clone().invert()); loc.splice(0, 3, ...v.toArray()); }
    for (const n of ['car', 'cabin', 'glass']) at(X[n], [0, 0, 0]); for (const n of ['door', 'card']) at(X[n], K.HINGE, dq); at(X.under, [0, 0, 0]); X.under.tint(0, [0, 0, 0], 0, 1); for (const x of [X.car, X.door]) x.tint(0, [0.016, 0.060, 0.044], t < 7.2 ? 0.35 + 0.65 * ease(1.7, 1.9, t) : 1, 0.55);
    const pullL = 0.42 * ease(5.56, 5.74, t) * (1 - ease(5.82, 5.90, t)), LP = [0.217, 0.806, 0.395]; at(X.latch, K.onDoor(t, [K.HINGE[0] + LP[0], LP[1], K.HINGE[2] + LP[2]]).add(new THREE.Vector3(-LP[0], -LP[1], -LP[2]).applyQuaternion(dq.clone().multiply(eul(0, pullL, 0)))), dq.clone().multiply(eul(0, pullL, 0)));
    at(X.wheel, K.WHEEL, K.WQ.clone().multiply(eul(0, 0, K.wheelTurn(t)))); at(X.stalks, K.WHEEL, K.WQ); at(X.cup, [0.172, 0.800, -0.548], eul(0.01 * Math.sin(t * 5), 0, 0)); const ms = K.mirrorShake(t), ch = K.charm(t); at(X.mirror, [0, 1.236, -0.352], eul(-0.10 + ms[0], -0.42 + ms[1], ms[2])); at(X.charm, [0.004, 1.206, -0.350], eul(ch[0], 0.5 + 0.8 * Math.sin(t * 0.9), ch[1]));
    at(X.legs, t < 6.1 ? [0, 0, 0] : [0, -50, 0]); [-0.42, 0.13].forEach((x, i) => at(wip, [x, 0.904, -0.868], GLASS.clone().multiply(eul(0, 0, K.wiper(t))), i)); cabU.uWipe.value = (((t % K.WIPE) + K.WIPE) % K.WIPE) / K.WIPE; cabU.uRip.value.set(...K.ripples(t)); cabU.uStatic.value = t > 3.95 ? 1 : 0;
    const wq = car.quat; stage.U.uWin.value.copy(K.place(car, [0, 1.16, -0.66])); stage.U.uWinL.value.copy(K.place(car, [-0.80, 1.10, -0.20])); stage.U.uCab.value.set(0.10, 0.108, 0.115); void wq;
    cabU.uGlow.value.copy(K.place(car, [-0.35, 0.84, -0.64])); const v = K.speed(t) * 2.237; cabU.uNeedle.value.set(-Math.PI * 0.80 - 1.4 * Math.PI * Math.min(1, 0.004 + v / 80), -Math.PI * 0.80 - 1.4 * Math.PI * (0.13 + 0.02 * v / 3 + 0.004 * Math.sin(t * 7)), 0, 0);
    K.hands(t, loc).forEach((h, i) => { const f = K.forearm(h), away = i === 0 ? t > 6.7 : t > 6.5; hand[i].set(0, away ? [0, -50, 0] : K.place(car, h.p).toArray(), qa(car.quat.clone().multiply(h.q))); hand[i].data.set([f.x, f.y, f.z, f.w, h.flip, ...h.lift], 8); hand[i].dirty = true; });
  }
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // the near shadow map stays on our car until we have walked past it, then goes back to the approved framing by 11 s
  const nearOld = (t) => mix([4.2, -1.6, 2.6], [11, 1.5, -6 + 4 * (1 - ease(9.4, 11, t))], 1);
  const eyeV = new THREE.Vector3();
  return { look: (t) => ({ near: t >= 10.6 ? nearOld(t) : mix([3.4, -1.9, K.ourCar(t).pos[2] - 0.5], nearOld(t), ease(8.7, 10.6, t)), wide: mix([42, 0, -30], [58, 0, -44], t >= 8.8 ? 1 : ease(7.6, 8.8, t)), fill: [0.02, 0.022, 0.024] }), camera, update(t) {
    const lamps = [], hit = (uHit.value = t - CONTACT), cam = camera(t);
    const sim = t > B.from; if (sim) play(cT, t, (i, d) => { const c = moved[i]; c.xf.set(c.i, [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]]); c.at = [d[0], d[1], d[2]]; });
    const SU = sim ? sT.at(t) : null;
    cars.forEach((c, n) => { let z = c.a + (c.b - c.a) * ease(6.5, 10, t); if (!c.back) z += K.togo(t + 0.28 + 0.10 * Math.sin(n * 2.4));   // the queue creeps, and stops just before we do
      // brake lights: ours ahead as it stops, every other one when the second thud lands; alarms: hazard flashes from then on
      const lit = c.back ? 1 : t > 9 ? 1 : c.x === -1.8 && c.hero ? 1 : 0.22 + 0.78 * ease(4.07 + 0.35 * Math.abs(Math.sin(n * 7.7)), 4.17 + 0.35 * Math.abs(Math.sin(n * 7.7)), t), fl = c.alarm && t > c.alarm ? ease(0, 0.10, ((t - c.alarm) * 1.45) % 1) * (1 - ease(0.45, 0.60, ((t - c.alarm) * 1.45) % 1)) : 0;
      const gone = Math.abs(c.x + 1.8) < 1 && z > 0 && z < 11 && t < 12, live = sim && !c.behind; if (!live) c.xf.set(c.i, gone ? [0, -500, 0] : [c.x, 0, z], Q((c.back ? Math.PI : 0) + (c.turn ?? 0))); c.xf.tint(c.i, c.c, c.brake * lit + 0.9 * fl, (c.head ?? 0) + 2.2 * fl); if (live) c.xf.data.set(SU.subarray(c.k * 3, c.k * 3 + 3), c.i * 16 + 13);
      const [px, py, pz] = live ? c.at : [c.x, 0, z]; z = pz; if (!gone && c.brake && z > -34 && z < cam.eye[2] && py > -2) { const hl = HALFLEN[c.m]; for (const s of [-1, 1]) lamps.push({ p: [px + s * 0.68, 0.72 + py, z + hl + 0.10], c: [1.25 * c.brake * lit, 0.040, 0.014], d: Math.abs(z) }); }
      if (!gone && c.alarm && t > c.alarm && z > -34 && z < cam.eye[2] && py > -2) { const hl = HALFLEN[c.m] * (c.back ? 1 : 1); for (const s of [-1, 1]) lamps.push({ p: [px + s * 0.62, 0.70 + py, z + hl + 0.10], c: [1.5 * fl, 0.62 * fl, 0.12 * fl], d: Math.abs(z) }); }
    });
    // our own headlights, on the wet road ahead: once we are out of the car, until we have walked past them
    const beam = 0.55 * ease(5.6, 6.4, t) * (1 - ease(9.6, 10.9, t)); if (beam > 0) for (const s of [-1, 1]) lamps.push({ p: K.place(K.ourCar(t), [s * 0.64, 0.50, -3.05]).toArray(), c: [1.5 * beam, 1.34 * beam, 1.02 * beam], d: 0, soft: 1 });
    lamps.sort((a, b) => a.d - b.d);
    const S = titanAt(t), up = ease(20.0, 20.7, t) * (1 - ease(22.05, 22.5, t)); applyLeg(legs[0].U, S.stomp); applyLeg(legs[1].U, S.stand); const far = S.stomp.pos[1].distanceTo(eyeV.set(...cam.eye)) > S.stand.pos[1].distanceTo(eyeV) ? 0 : 1; legs.forEach((l, i) => { const m = l.items[1], o = 4.5 + (i === far ? 0 : 0.04); m.pre.renderOrder = o; m.mesh.renderOrder = o + 0.02; l.uniforms.uVeil.value = S.veil[i]; l.uniforms.uThigh.value = 0.19 + (i ? 0 : 0.10 * ease(20.0, 20.8, t)) + 0.10 * ease(22.4, 23.4, t) + 0.55 * ease(25.9, 26.6, t); l.uniforms.uCloud.value.set(92 + 24 * up, 160 + 8 * up); l.items.forEach((q) => q.show(t > 12.5)); });
    const b = sim && t > CONTACT - 0.01; whole.show(!b); cut.show(b); rub.show(hit > 0); fray.value = 1 * (t > SNAP[-1]);
    if (sim) { play(dT, t, (i, d) => deck.set(i, [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]])); play(bT, t, (i, d) => rx.set(i, t < bodies[i].t ? [0, -500, 0] : [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]])); } else if (deck.moved) B.cells.forEach((c, i) => deck.set(i, c.c, [0, 0, 0, 1])); deck.moved = sim;
    const P = rT.at(t); for (let i = 0; i < rT.n; i++) rope.set(i, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [0, 0, 0, 1]);
    cars.forEach((c) => lie(c, b)); uThud.value.set(...K.ripples(t, FELT)); cabin(t, cam.eye); war.update(t, cam.eye); run?.(t); return { lamps, dust: hit > 0 ? { at: [footMid[0], 0, footMid[1]], amount: 1, age: hit } : null };
  } };
}
