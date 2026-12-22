// Builds the set and moves it: update(t) puts everything where it is at second t.
import * as THREE from 'three';
import * as G from '../engine/glsl.js';
import { Transforms } from '../engine/stage.js';
import { model, pick, coarse, texture, textureArray, canvasTexture } from '../engine/assets.js';
import { towers, ropeMesh, rails, lampPosts, road, understeel, rubble, deckMesh } from './bridge.js';
import { RigidTrack, PointTrack, locate } from '../engine/tracks.js';
import { cellAt, Z0, Z1, SNAP, footMid, hop } from '../shared/deck.js';
import { traffic, CARS, HALFLEN, Q } from './traffic.js';
import { legUniforms, applyLeg, titanAt, roughen } from './titan.js';
import { camera, inCar, ease, drive, CONTACT } from '../film/timeline.js';
import { Builder } from '../engine/assets.js';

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

// axle positions and wheel radius, from where the tyres touch the road
function axles(g) { const v = g.raw, S = g.meta.stride, a = [0, 0], n = [0, 0]; for (let i = 0; i < g.meta.verts; i++) { const o = i * S; if (v[o + 1] < 0.02) { const k = v[o + 2] < 0 ? 0 : 1; a[k] += v[o + 2]; n[k]++; } } return new THREE.Vector3(a[0] / Math.max(1, n[0]), a[1] / Math.max(1, n[1]), g.meta.max[1] > 1.6 ? 0.42 : 0.35); }
export async function buildScene(stage, base) {
  const M = base + 'models/', T = base + 'tex/', tx = {}, geo = {}; const names = ['asphalt', 'asphalt-nr', 'concrete', 'concrete-nr', 'debris', 'debris-nr', 'leather-nr', 'rust', 'rust-nr', 'denim', 'denim-nr', 'skin', 'skin-n'];
  const [cb, cn, ca] = await Promise.all([textureArray(T, 'b'), textureArray(T, 'n'), textureArray(T, 'a'), ...names.map(async (n) => (tx[n] = await texture(`${T}${n}.jpg`, { repeat: !n.startsWith('skin') }))), ...[...CARS.map((c) => 'car-' + c), 'titan-leg', 'hand', 'in-cabin', 'in-glass', 'in-wheel', 'in-stalks', 'in-wiper'].map(async (n) => (geo[n] = await model(M, n)))]), u = (v) => ({ value: v });
  const steel = { uRust: u(tx.rust), uRustN: u(tx['rust-nr']) }, add = (o) => stage.add(o);
  // the baked blow, and the bridge it breaks
  const B = await (await fetch(base + 'sim/bridge.json')).json(), buf = async (m) => (await fetch(base + 'sim/' + m.file)).arrayBuffer(), [dT, cT, rT, bT] = await Promise.all([B.deck, B.cars, B.ropes, B.bits].map(async (m, i) => new (i === 2 ? PointTrack : RigidTrack)(m, await buf(m))));
  const n = B.cells.length, deck = new Transforms(n), rope = new Transforms(rT.n), tag = (x, z) => (z < Z0 && z > Z1 ? cellAt(B.cells, Math.max(-14.9, Math.min(14.9, x)), z) : -1); B.cells.forEach((c, i) => { deck.set(i, c.c, [0, 0, 0, 1]); deck.data.set([...c.c, 0], i * 16 + 12); });
  const roadU = { uAsph: u(tx.asphalt), uAsphN: u(tx['asphalt-nr']), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']) };
  add({ geometry: towers(), frag: G.FRAG_STEEL, uniforms: steel }); const flat = { frag: G.FRAG_ROAD, uniforms: roadU, shadow: false, mirror: false, order: 1 }; add({ geometry: road([[70, Z0], [Z1, -340]]), ...flat });
  const whole = add({ geometry: road([[Z0, Z1]]), ...flat }), cut = add({ geometry: deckMesh(B.cells), vert: G.VERT_DECK, xf: deck, frag: G.FRAG_ROAD, uniforms: { ...roadU, uDeb: u(tx.debris), uDebN: u(tx['debris-nr']) }, defines: { DECK: 1 }, order: 1, mirror: false });
  for (const [g, o] of [[rails(tag), {}], [lampPosts(tag), {}], [understeel(tag), { shadow: false, mirror: false }]]) { add({ geometry: g[0], frag: G.FRAG_STEEL, uniforms: steel, ...o }); add({ geometry: g[1], vert: G.VERT_DECK, xf: deck, frag: G.FRAG_STEEL, uniforms: steel, ...o }); }
  const fray = u(0); add({ geometry: ropeMesh(B.ropes.list), vert: G.VERT_ROPE, xf: rope, frag: G.FRAG_STEEL, uniforms: { ...steel, uFray: fray } });
  // traffic
  const cars = traffic(), moved = cars.filter((c) => !c.behind).map((c, i) => Object.assign(c, { hop: i })), carU = { uCarB: u(cb), uCarN: u(cn), uCarA: u(ca) };
  // beyond 30 m a car is under 40 pixels wide: a lighter copy draws the same picture
  for (const m of CARS) for (const far of [false, true]) { const L = cars.filter((c) => c.m === m && (c.behind || c.b < -30) === far); if (!L.length) continue; const xf = new Transforms(L.length); L.forEach((c, i) => { c.xf = xf; c.i = i; }); const g = far ? coarse(geo['car-' + m], 0.07) : geo['car-' + m], U = { ...carU, uAxle: u(axles(geo['car-' + m])) }, sq = { CAR_BODY: 1 }; add({ geometry: pick(g, (k) => k !== 1), frag: G.FRAG_CAR, depthFrag: G.FRAG_PRE_CAR, xf, instances: L.length, uniforms: U, defines: sq }); add({ geometry: pick(g, (k) => k === 1), frag: G.FRAG_CAR, xf, instances: L.length, uniforms: U, defines: sq, glass: true, shadow: false }); }
  // titan
  roughen(geo['titan-leg']);
  const legs = [-1, 1].map((s) => { const U = legUniforms(s); return { U, item: add({ geometry: geo['titan-leg'], frag: G.FRAG_TITAN, depthFrag: G.FRAG_PRE_TITAN, vert: G.VERT_LEG, uniforms: { ...U, uLeaN: u(tx['leather-nr']), uRust: u(tx.rust), uVeil: u(1), uCloud: u(new THREE.Vector2(92, 160)) } }) }; });
  // cabin
  const cab = new Transforms(1), wheel = new Transforms(1), stalk = new Transforms(1), wip = new Transforms(2), hand = [new Transforms(1), new Transforms(1)], cabU = { uLeaN: u(tx['leather-nr']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']), uDial: u(dials()), uScreen: u(screenMap()), uGlow: u(new THREE.Vector3()), uNeedle: u(new THREE.Vector4()) }, handU = { uSkin: u(tx.skin), uSkinN: u(tx['skin-n']), uDen: u(tx.denim), uDenN: u(tx['denim-nr']) };
  const inside = [[geo['in-cabin'], cab, 1], [geo['in-wheel'], wheel, 1], [geo['in-stalks'], stalk, 1], [geo['in-wiper'], wip, 2]].map(([g, xf, n]) => add({ geometry: g, frag: G.FRAG_CABIN, xf, instances: n, uniforms: cabU, mirror: false })); inside.push(add({ geometry: geo['in-glass'], frag: G.FRAG_CABIN, xf: cab, uniforms: cabU, mirror: false, shadow: false, glass: true, order: 2 }));
  { const F = new Builder(), O = [[-0.82, 0.20], [-0.25, 0.05], [0.25, 0.02], [0.80, 0.06], [0.80, 0.36], [-0.66, 0.36]], X = (z) => 0.86 + 0.16 * ease(-0.82, -0.3, z), P = (i, o) => [X(O[i][0]) + o, O[i][1], O[i][0]], uv = [[0, 0], [0, 0], [0, 0], [0, 0]];
    O.forEach((_, i) => { const j = (i + 1) % O.length, dz = O[j][0] - O[i][0], dy = O[j][1] - O[i][1], L = Math.hypot(dz, dy); F.quad([P(i, -0.03), P(j, -0.03), P(j, 0.03), P(i, 0.03)], [0, -dz / L, dy / L], uv, [1, 0]); });
    for (const [o, n] of [[-0.03, -1], [0.03, 1]]) for (const q of [[0, 1, 4, 5], [1, 2, 3, 4]]) F.quad(q.map((i) => P(i, o)), [n, 0, 0], uv, [1, 0]);   // the top of the door frame, under the roof
    inside.push(add({ geometry: F.build(), frag: G.FRAG_CABIN, xf: cab, uniforms: cabU, mirror: false, shadow: false })); }
  for (const xf of hand) inside.push(add({ geometry: geo.hand, frag: G.FRAG_HANDS, xf, uniforms: handU, mirror: false, defines: { HANDS: 1 } }));
  const bodies = B.bits.list, rx = new Transforms(bodies.length), rub = add({ geometry: rubble(bodies), frag: G.FRAG_RUBBLE, xf: rx, uniforms: { uAsph: u(tx.asphalt), uConc: u(tx.concrete), uConcN: u(tx['concrete-nr']), uDeb: u(tx.debris), uDebN: u(tx['debris-nr']) }, defines: { BODY_IN_INFO: 1 } }), o7 = new Float32Array(7);
  const play = (track, t, f) => { const [a, b, k] = locate(track.times, t); for (let i = 0; i < track.n; i++) { track.mix(a, b, k, i, o7); f(i, o7); } };

  const WC = new THREE.Vector3(-0.205, -0.345, -0.735), WQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.40, 0, 0)), qa = (q) => [q.x, q.y, q.z, q.w];
  function cabin(t, eye) {
    const d = drive(t), o = new THREE.Vector3(-1.6 + d.x, 1.25, 4.4 + d.z), on = t < 9.6; inside.forEach((i) => i.show(on)); if (!on) return; void eye;
    cab.set(0, o.toArray(), [0, 0, 0, 1]); const turn = 0.07 * d.yaw + (0.04 * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 2.9)) * (1 - ease(6.6, 7.2, t)), wq = WQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), turn)), wc = WC.clone().add(o); wheel.set(0, wc.toArray(), qa(wq)); stalk.set(0, wc.toArray(), qa(WQ));
    const ph = (t % 1.6) / 1.6, sw = 0.10 + 1.45 * (0.5 - 0.5 * Math.cos(ph * Math.PI * 2)), GQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.60, 0, 0)); [[-0.62, -0.315, -1.275], [0.06, -0.320, -1.325]].forEach((p, i) => wip.set(i, new THREE.Vector3(...p).add(o).toArray(), qa(GQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sw)))));
    stage.U.uWin.value.set(0, 0.02, -1.05).add(o); cabU.uGlow.value.set(-0.205, -0.225, -0.76).add(o); const speed = Math.max(0, (drive(t - 0.1).z - drive(t + 0.1).z) / 0.2); cabU.uNeedle.value.set(-Math.PI * 0.80 - 1.4 * Math.PI * (0.012 + speed * 0.022), -Math.PI * 0.80 - 1.4 * Math.PI * (0.11 + speed * 0.04), 0, 0);
    // hands close round the rim at ten and two
    [[-1, 140], [1, 40]].forEach(([s, deg], i) => { const a = (deg * Math.PI) / 180, rad = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), tan = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(s), N = new THREE.Vector3(0, 0, 1), roll = -0.75, inw = rad.clone().negate(), ax = tan, away = N.clone().negate(), y = away.clone().multiplyScalar(Math.cos(roll)).addScaledVector(inw, Math.sin(roll)), z = inw.clone().multiplyScalar(Math.cos(roll)).addScaledVector(away, -Math.sin(roll));
      const B = new THREE.Matrix4().makeBasis(ax, y, z); if (B.determinant() < 0) hand[i].flip = true; hand[i].m = B; const q = new THREE.Quaternion().setFromRotationMatrix(hand[i].flip ? new THREE.Matrix4().makeBasis(ax.clone().negate(), y, z) : B);
      const off = ease(7.3 + 0.08 * i, 7.95 + 0.08 * i, t), at = rad.clone().multiplyScalar(0.183 * (1 + 0.35 * ease(7.3, 7.5, t))).applyQuaternion(wq).add(wc).add(new THREE.Vector3(s * 0.05 * off, -0.30 * off, 0.16 * off));   // they let go of the rim and drop to the lap
      hand[i].set(0, at.toArray(), qa(wq.clone().multiply(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5 * off)))); hand[i].data[12] = hand[i].flip ? -1 : 1; hand[i].dirty = true; });
  }
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  return { look: (t) => { const k = ease(8.1, 9.3, t); return { near: mix([4.2, -1.6, 2.6 + drive(t).z], [11, 1.5, -6], ease(7.3, 7.6, t)), wide: inCar(t) ? [42, 0, -30] : [58, 0, -44], fill: mix([0.10, 0.108, 0.115], [0.02, 0.022, 0.024], k) }; }, camera, update(t) {
    const lamps = [], hit = t - CONTACT, cam = camera(t);
    const sim = t > B.from; if (sim) play(cT, t, (i, d) => { const c = moved[i]; c.xf.set(c.i, [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]]); c.at = [d[0], d[1], d[2]]; });
    const dr = drive(t), lead = dr.z - drive(9).z;
    cars.forEach((c, n) => { let z = c.a + (c.b - c.a) * ease(6.5, 10, t); if (!c.back) z += lead * (1 + 0.10 * Math.sin(n * 2.4)) + 0.5 * Math.sin(t * 1.4 + n) * (1 - ease(6, 7.2, t)) * (c.hero ? 1 : 0.4);   // the queue creeps with us
      const gone = Math.abs(c.x + 1.8) < 1 && z > 0 && z < 11 && t < 12, live = sim && !c.behind; if (!live) c.xf.set(c.i, gone ? [0, -500, 0] : [c.x, 0, z], Q((c.back ? Math.PI : 0) + (c.turn ?? 0))); c.xf.tint(c.i, c.c, c.brake, c.head ?? 0);
      c.xf.data[c.i * 16 + 13] = live && c.hop !== undefined ? hop(c.hop, c.x, c.b, t).squash : 0;
      const [px, py, pz] = live ? c.at : [c.x, 0, z]; z = pz; if (!gone && c.brake && z > -34 && z < cam.eye[2] && py > -2) { const hl = HALFLEN[c.m]; for (const s of [-1, 1]) lamps.push({ p: [px + s * 0.68, 0.72 + py, z + hl + 0.10], c: [1.25 * c.brake, 0.040, 0.014], d: Math.abs(z) }); }
    });
    lamps.sort((a, b) => a.d - b.d);
    const S = titanAt(t); applyLeg(legs[0].U, S.stomp); applyLeg(legs[1].U, S.stand); legs.forEach((l, i) => { l.item.uniforms.uVeil.value = S.veil[i]; l.item.show(t > 12.5); });
    const b = sim && t > CONTACT - 0.01; whole.show(!b); cut.show(b); rub.show(hit > 0); fray.value = 1 * (t > SNAP[-1]);
    if (sim) { play(dT, t, (i, d) => deck.set(i, [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]])); play(bT, t, (i, d) => rx.set(i, t < bodies[i].t + 0.02 ? [0, -500, 0] : [d[0], d[1], d[2]], [d[3], d[4], d[5], d[6]])); } else if (deck.moved) B.cells.forEach((c, i) => deck.set(i, c.c, [0, 0, 0, 1])); deck.moved = sim;
    const P = rT.at(t); for (let i = 0; i < rT.n; i++) rope.set(i, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [0, 0, 0, 1]);
    cabin(t, cam.eye); return { lamps, dust: hit > 0 ? { at: [footMid[0], 0, footMid[1]], amount: 1, age: hit } : null };
  } };
}
