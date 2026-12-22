// The blow: deck pieces held by breakable bonds, cars, cables, hangers and rubble, hit by the titan's moving foot.
//   node sim/bridge-break.mjs [T=28] [str=...] [dry=1]
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { loadAmmo, World, HitLog, Recorder, writeJson, qmul, qrot, quat, rng } from './lib/world.mjs';
import { makeDeck, makeRopes, footDist, footMid, cellAt, Z0, Z1, SNAP, HOLD, FOOT, deckPose, arrive, sag, swing, WAVE_V, hop, releaseAt, deckY, flung, SMASH } from '../src/shared/deck.js';
import { cableY, CABLE_X, TOWER_Z, PANEL } from '../src/scene/bridge.js';
import { traffic, HALFLEN } from '../src/scene/traffic.js';
import { titanAt, roughen, SCALE, REST } from '../src/scene/titan.js';
import { CONTACT, camera } from '../src/film/timeline.js';
import { WATER } from '../src/shared/water.js';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), num = (k, d) => (arg[k] !== undefined ? +arg[k] : d), ROOT = path.resolve(import.meta.dirname, '..');
const A = await loadAmmo(), w = new World(A, { iterations: num('it', 30) }), R = rng(num('seed', 3)), T = num('T', 28);
const STATIC = 1, DECK = 2, CAR = 4, LEG = 8, ROPE = 16, BIT = 32, CONC = 2400, conj = (q) => [-q[0], -q[1], -q[2], q[3]];
const box = (x, y, z) => { const s = new A.btBoxShape(w.vec(x, y, z)); s.setMargin(0.02); return s; };

// what stays standing: the road before and behind the part that falls
for (const [a, b] of [[70, Z0], [Z1, -340]]) w.add({ shape: box(15, 0.4, (a - b) / 2), pos: [0, -0.4, (a + b) / 2], friction: 0.8, restitution: 0.05, group: STATIC, mask: CAR | ROPE | BIT });

// ---- deck
const { cells, bonds } = makeDeck(), n = cells.length, dBase = w.bodies.length;
const wave = (c, t) => (deckPose(c, t)?.[0][1] ?? c.c[1]) - c.c[1], REST_Q = [0, 0, 0, 1]; void WAVE_V;
cells.forEach((c) => {
  const k = (p) => { const dx = p[0] - c.c[0], dz = p[1] - c.c[2], L = Math.hypot(dx, dz), q = Math.max(0.3, 1 - 0.065 / L); return [dx * q, dz * q]; }, h = (c.top - c.bot) / 2 - 0.02, P = c.poly.flatMap((p) => { const [x, z] = k(p); return [[x, h, z], [x, -h, z]]; });
  c.mass = c.area * (c.top - c.bot) * CONC; c.shape = w.hull(P, 0.02); c.body = w.add({ shape: c.shape, pos: c.c, kinematic: true, friction: 0.8, restitution: 0.05, group: DECK, mask: CAR | BIT | ROPE }); c.free = false; c.motion = c.body.getMotionState();
});
bonds.forEach((b) => { b.s = 0.65 + 0.7 * R(); b.live = false; });
const local = (i, p) => { const c = cells[i].c; return [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; }, STR = num('str', 1.0e6);   // newtons a metre of slab can carry across a crack
let dt = 1 / 480; const byCell = cells.map(() => []); bonds.forEach((b) => { byCell[b.a].push(b); byCell[b.b].push(b); });
function tie(b) { const f = (i) => { const t = new A.btTransform(); t.setIdentity(); t.setOrigin(w.vec(...local(i, b.p))); return t; }; const ta = f(b.a), tb = f(b.b); b.c = new A.btFixedConstraint(cells[b.a].body, cells[b.b].body, ta, tb); A.destroy(ta); A.destroy(tb); b.c.setBreakingImpulseThreshold(STR * b.len * b.s * dt); w.world.addConstraint(b.c, true); b.live = true; }
function free(i, t) {
  const c = cells[i], b = c.body, I = new A.btVector3(0, 0, 0); w.world.removeRigidBody(b); c.shape.calculateLocalInertia(c.mass, I); b.setCollisionFlags(b.getCollisionFlags() & ~2); b.setMassProps(c.mass, I); b.updateInertiaTensor(); A.destroy(I); const g = w.gravity; b.setGravity?.(g);
  const v = (wave(c, t) - wave(c, t - 0.002)) / 0.002, d = footDist(c.c[0], c.c[2]), kick = t < 22.7 && d > -1 && d < 7 ? (1 - d / 7) * (1.2 + 3.2 * R()) : 0; const ox = c.c[0] - footMid[0], oz = c.c[2] - footMid[1], L = Math.hypot(ox, oz) || 1;
  b.setLinearVelocity(w.vec((ox / L) * kick * 0.35, v + kick, (oz / L) * kick * 0.35)); b.setAngularVelocity(w.vec((oz / L) * kick * 0.16, 0, (-ox / L) * kick * 0.16)); b.setDamping(0.01, 0.08); b.setActivationState(4);
  const late = c.t > 23.9;                                      // the collapse: pieces come away clean and drop
  if (late) { b.setLinearVelocity(w.vec((R() - 0.5) * 0.6, -1.6 - 1.2 * R(), (R() - 0.5) * 0.6)); b.setAngularVelocity(w.vec((R() - 0.5) * 1.1, (R() - 0.5) * 0.3, (R() - 0.5) * 1.1)); }
  w.world.addRigidBody(b, DECK, STATIC | DECK | CAR | LEG | ROPE | BIT); c.free = true; for (const q of byCell[i]) { if (late) { if (q.live) { w.world.removeConstraint(q.c); q.live = false; } q.done = true; } else if (!q.live && !q.done) tie(q); }
}

// ---- cars: a body and a cabin, 1.0 to 2.2 t
const list = traffic().filter((c) => !c.behind), CB = w.bodies.length, COM = 0.55, H = { sedan: [0.92, 1.35], sport: [0.88, 1.32], limo: [0.95, 1.33], wagon: [0.93, 1.40], suv: [1.10, 1.95], pickup: [1.05, 1.95], saloon: [0.97, 1.38] };
for (const c of list) {
  const [hw, hh] = H[c.m], hl = HALFLEN[c.m], belt = hh * 0.60, s = new A.btCompoundShape(true), t = new A.btTransform(); t.setIdentity(); const lo = [], hi = [], m = 0.03;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { lo.push([a * (hw * 0.86 - m), m, b * hl * 0.52], [a * (hw * 0.86 - m), m, b * hl * 0.72], [a * (hw - m), 0.36, b * (hl - m)], [a * (hw * 0.96 - m), belt - m, b * (hl * 0.97 - m)]); hi.push([a * hw * 0.92, belt - m, b * hl * 0.60 + 0.15], [a * hw * 0.70, hh - m, b * hl * 0.34 + 0.2]); }
  c.sus = [0, 0, 0]; c.sv = [0, 0, 0]; c.pv = [0, 0, 0]; c.hitT = arrive(c.x, c.b); c.jolt = [R() - 0.5, R(), R() - 0.5];
  for (const P of [lo, hi]) s.addChildShape(t, w.hull(P.map((p) => [p[0], p[1] - COM, p[2]]), m)); c.q0 = quat([0, 1, 0], (c.back ? Math.PI : 0) + (c.turn ?? 0)); const M = 620 * hw * hl * (hh > 1.6 ? 1.35 : 1);
  c.body = w.add({ shape: s, mass: M, pos: [c.x, COM, c.b], quat: c.q0, friction: 0.72, restitution: 0.08, damping: [0.01, 0.12], group: CAR, mask: STATIC | DECK | CAR | LEG | BIT | ROPE, nosleep: true, ccd: 1 }); c.M = M; c.s = s; c.hl = hl; c.hero2 = c.hero && c.x === 2.0;
  c.under = Math.min(...[-0.8, -0.4, 0, 0.4, 0.8].map((k) => footDist(c.x, c.b + k * hl))) < 0.9; if (c.under) c.body.getBroadphaseProxy().set_m_collisionFilterMask(STATIC | DECK | CAR);   // flattened under the sole, never squeezed out from it
}

// until the road under it lets go, a car stays on it and only hops: driven by hand, then handed to the simulation
const mul = (a, b) => qmul(a, b);
list.forEach((c, i) => {
  if (c.flung) { c.kin = true; c.under = false; c.free = 99; c.body.setCollisionFlags(c.body.getCollisionFlags() | 2); c.body.getBroadphaseProxy().set_m_collisionFilterMask(0); c.motion = c.body.getMotionState(); return; }
  if (c.under) return; c.i = i; c.free = Math.min(...[-0.75, 0, 0.75].map((k) => releaseAt(c.x, c.b + k * c.hl, 0.5))); if (c.free < CONTACT + 0.3) return;
  c.far = c.b < footMid[1] - 6; if (c.hero2) c.free = 99;
  c.kin = true; c.body.setCollisionFlags(c.body.getCollisionFlags() | 2); c.motion = c.body.getMotionState();
});
const AIM = (() => { const e = camera(SMASH).eye; return [e[0] - 0.1, e[1] + 1.15, e[2] - 0.5]; })();      // where the middle of the thrown car is as it reaches our eyes
function carPose(c, t) {
  if (c.flung) { const f = flung([c.x, COM, c.b], t, AIM); return { p: f.p, q: mul(f.q, c.q0), squash: 0 }; }
  const h = hop(c.i, c.x, c.b, t), e = 0.8 * c.hl, H = (dx, dz) => deckY(c.x + dx, c.b + dz, t), f = c.back ? 1 : -1; let z = c.b + h.dz, y = (H(0, e) + H(0, -e)) / 2 + h.y, x = c.x + h.dx;
  const pitch = h.pitch + Math.atan((H(0, f * e) - H(0, -f * e)) / (2 * e)), lean = Math.atan((H(-0.8 * f, 0) - H(0.8 * f, 0)) / 1.6);   // all four wheels on the road, however it lies
  if (c.far && t > 23.85) z += 2.4 * (t - 23.85) ** 2;                               // the far cars slide in
  let q = mul(quat([0, 1, 0], h.yaw), mul(c.q0, mul(quat([1, 0, 0], pitch), quat([0, 0, 1], h.roll + lean)))), p = [x, y + COM, z];
  if (c.hero2 && t > 25.2) {                                                        // the yellow car: nose down about its rear axle, then gone
    const s = t - 25.2, a = 0.60 * Math.min(1, s / 0.7) ** 1.35 + Math.max(0, s - 0.7) * 1.1, tip = quat([1, 0, 0], a), pivot = [x, y + 0.34, z - 1.45], o = qrot(tip, [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]]), fall = 4.9 * Math.max(0, s - 0.55) ** 2;
    p = [pivot[0] + o[0], pivot[1] + o[1] - fall, pivot[2] + o[2] + 1.2 * Math.max(0, s - 0.6)]; q = mul(tip, q);
  }
  return { p, q, squash: c.hero2 && t > 25.2 ? 0 : h.squash };
}
function release(c, t) {
  const b = c.body, I = new A.btVector3(0, 0, 0), a = carPose(c, t - 0.01), n = carPose(c, t); w.world.removeRigidBody(b); c.s.calculateLocalInertia(c.M, I); b.setCollisionFlags(b.getCollisionFlags() & ~2); b.setMassProps(c.M, I); b.updateInertiaTensor(); A.destroy(I);
  b.setLinearVelocity(w.vec((n.p[0] - a.p[0]) / 0.01, (n.p[1] - a.p[1]) / 0.01 - (c.far ? 0.5 : 1.2), (n.p[2] - a.p[2]) / 0.01 + (c.far ? 3 : 0))); b.setAngularVelocity(w.vec(c.far ? 0.5 : (R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.4)); b.setActivationState(4);
  w.world.addRigidBody(b, CAR, STATIC | DECK | CAR | LEG | BIT | ROPE); c.kin = false;
}

// ---- the foot and shin, cut out of the drawn leg so that contact is where the picture shows it
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/models/titan-leg.json'))), bin = fs.readFileSync(path.join(ROOT, 'public/models/titan-leg.bin')), raw = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + meta.verts * meta.stride * 4));
roughen({ meta, raw, attributes: { position: { data: {} } } });
const extreme = (P) => { const o = new Set(), k = 60; for (let i = 0; i < k; i++) { const y = 1 - (2 * i + 1) / k, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [r * Math.cos(a), y, r * Math.sin(a)]; let b = -1e9, m; for (const p of P) { const v = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (v > b) { b = v; m = p; } } o.add(m); } return [...o]; };
const verts = []; for (let i = 0; i < meta.verts; i++) verts.push([raw[i * 10], raw[i * 10 + 1], raw[i * 10 + 2]]); let sole = 9; for (const v of verts) if (v[1] < 0.06) sole = Math.min(sole, v[1]);
const part = (test, J) => extreme(verts.filter(test).map((v) => [-(v[0] - J[0]) * SCALE, (v[1] - J[1]) * SCALE, (v[2] - J[2]) * SCALE])), foot = new A.btCompoundShape(true), shin = new A.btCompoundShape(true); { const t = new A.btTransform(); t.setIdentity(); for (let k = 0; k < 7; k++) { const a = -0.115 + k * 0.036; foot.addChildShape(t, w.hull(part((v) => v[1] < 0.085 && v[2] >= a - 0.003 && v[2] <= a + 0.039, REST[2]), 0.04)); } for (let k = 0; k < 7; k++) { const a = 0.075 + k * 0.06; shin.addChildShape(t, w.hull(part((v) => v[1] >= a - 0.003 && v[1] <= a + 0.063, REST[1]), 0.04)); } }
const S0 = titanAt(CONTACT - 0.05).stomp, limb = [[foot, 2], [shin, 1]].map(([shape, bone]) => { const p = S0.pos[bone], q = S0.quat[bone], b = w.add({ shape, pos: [p.x, p.y, p.z], quat: [q.x, q.y, q.z, q.w], kinematic: true, friction: 0.6, restitution: 0, group: LEG, mask: DECK | CAR | BIT | ROPE }); return { b, bone, ms: b.getMotionState() }; });
const soleAt = (t) => titanAt(t).stomp.pos[2].y + (sole - REST[2][1]) * SCALE; console.log('sole', ((REST[2][1] - sole)).toFixed(5), 'height at contact', soleAt(CONTACT).toFixed(4), 'speed', ((soleAt(CONTACT - 0.004) - soleAt(CONTACT)) / 0.004).toFixed(1), 'm/s');
const moveTo = (o, p, q) => { w.tr.setIdentity(); w.tr.setOrigin(w.vec(p[0], p[1], p[2])); w.q1.setValue(q[0], q[1], q[2], q[3]); w.tr.setRotation(w.q1); o.setWorldTransform(w.tr); };

// ---- cables and hangers: chains that go free when the main cables snap
const ropes = makeRopes(cableY, CABLE_X, TOWER_Z, PANEL), pts = ropes.reduce((s, r) => ((r.at = s), s + r.pts.length), 0);
const fz = (d) => { const L = Math.hypot(...d), u = d.map((x) => x / L), c = [-u[1], u[0], 0]; const q = [c[0], c[1], c[2], 1 + u[2]], m = Math.hypot(...q); return m < 1e-6 ? [1, 0, 0, 0] : q.map((x) => x / m); };   // turns +z onto d
const frameT = (z) => { const t = new A.btTransform(); t.setIdentity(); t.setOrigin(w.vec(0, 0, z)); return t; };
function chain(r, from, mass, rad, cone) {
  r.segs = []; for (let i = from; i + 1 < r.pts.length; i++) { const a = r.pts[i], b = r.pts[i + 1], d = [0, 1, 2].map((k) => b[k] - a[k]), L = Math.hypot(...d), s = new A.btCapsuleShapeZ(rad, Math.max(0.1, L - 2 * rad)), body = w.add({ shape: s, mass: mass * L, pos: [0, 1, 2].map((k) => (a[k] + b[k]) / 2), quat: fz(d), friction: 0.5, restitution: 0.05, damping: cone ? [0.03, 0.55] : [0.06, 0.35], group: ROPE, mask: r.kind === 'hanger' ? DECK | STATIC | LEG : DECK | STATIC | CAR | LEG, nosleep: true }); r.segs.push({ body, L }); }
  r.from = from; for (let i = 0; i + 1 < r.segs.length; i++) { const a = r.segs[i], b = r.segs[i + 1], ta = frameT(a.L / 2), tb = frameT(-b.L / 2); let c; if (cone) { c = new A.btConeTwistConstraint(a.body, b.body, turn(ta), turn(tb)); c.setLimit(3, 0.02); c.setLimit(4, cone); c.setLimit(5, cone); c.setDamping(0.3); } else c = new A.btPoint2PointConstraint(a.body, b.body, pv(0, 0, a.L / 2), pv2(0, 0, -b.L / 2)); w.world.addConstraint(c, true); }
}
const pA = new A.btVector3(), pB = new A.btVector3(), pv = (x, y, z) => (pA.setValue(x, y, z), pA), pv2 = (x, y, z) => (pB.setValue(x, y, z), pB), turn = (t) => { const q = new A.btQuaternion(0, -Math.SQRT1_2, 0, Math.SQRT1_2); t.setRotation(q); A.destroy(q); return t; };   // cone axis x along the segment
const FIX = w.add({ shape: box(0.1, 0.1, 0.1), pos: [0, -400, 0], group: STATIC, mask: 0 }), hold = {}, anchor = (s, p) => (hold[s] ??= { p, b: w.add({ shape: box(0.1, 0.1, 0.1), pos: p, kinematic: true, group: STATIC, mask: 0 }) }), pinTo = (seg, end, p, h) => w.world.addConstraint(new A.btPoint2PointConstraint(seg.body, h.b, pv(0, 0, (end * seg.L) / 2), pv2(p[0] - h.p[0], p[1] - h.p[1], p[2] - h.p[2])), true), pin = (seg, end, p, soft) => { const c = new A.btPoint2PointConstraint(seg.body, FIX, pv(0, 0, (end * seg.L) / 2), pv2(p[0], p[1] + 400, p[2])); if (soft) c.setBreakingImpulseThreshold(soft); w.world.addConstraint(c, true); return c; };
const links = [], tr = (q, d) => qrot(q, d);
function snap(s) {
  const near = ropes.find((r) => r.kind === 'near' && r.s === s), far = ropes.find((r) => r.kind === 'far' && r.s === s), dirOut = s;
  chain(near, near.held, 2600, 0.44, 0.115); chain(far, 0, 2600, 0.44, 0.13);
  { const g = near.segs[0], ta = frameT(-g.L / 2), q = fz([0, 1, 2].map((k) => near.pts[near.held + 1][k] - near.pts[near.held][k])), tb = new A.btTransform(); tb.setIdentity(); const p = near.pts[near.held]; const an = anchor(s, p); tb.setIdentity(); const qq = qmul(q, [0, -Math.SQRT1_2, 0, Math.SQRT1_2]), Q = new A.btQuaternion(...qq); tb.setRotation(Q); const c = new A.btConeTwistConstraint(g.body, an.b, turn(ta), tb); c.setLimit(3, 0.02); c.setLimit(4, 0.10); c.setLimit(5, 0.10); c.setDamping(0.4); w.world.addConstraint(c, true); }
  pin(far.segs.at(-1), 1, far.pts.at(-1));
  // the pull of 27 000 tonnes lets go: the ends jump back along the cable, up and outwards
  near.segs.forEach((g, i) => { const u = (i / near.segs.length) ** 2; g.body.setLinearVelocity(w.vec(dirOut * 1.2 * u, 0.6 * u, 1.5 * u)); }); far.segs.forEach((g, i) => { const u = Math.exp(-i / 7); g.body.setLinearVelocity(w.vec(dirOut * 1.5 * u, 0.4 * u, -2.5 * u)); });
  for (const h of ropes.filter((r) => r.kind === 'hanger' && r.s === s && r.z < 0 && r.z > Z1 - 45)) {
    const main = h.z > near.pts.at(-1)[2] ? near : far; let k = 0, best = 1e9; main.pts.forEach((p, i) => { const d = Math.abs(p[2] - h.z); if (d < best) { best = d; k = i; } }); chain(h, 0, 230, 0.10, 0.30); h.on = { rope: ropes.indexOf(main), k };
    if (main === near && k <= near.held) pinTo(h.segs[0], -1, h.pts[0], hold[s]); else { const g = main.segs[Math.min(main.segs.length - 1, Math.max(0, k - main.from))], o = main.pts[k], e = [0, 1, 2].map((q) => h.pts[0][q] - (main.pts[Math.min(main.pts.length - 2, k)][q] + main.pts[Math.min(main.pts.length - 2, k) + 1][q]) / 2); void o; const l = qrot(conj(fz([0, 1, 2].map((q) => main.pts[Math.min(main.pts.length - 2, k) + 1][q] - main.pts[Math.min(main.pts.length - 2, k)][q]))), e); w.world.addConstraint(new A.btPoint2PointConstraint(h.segs[0].body, g.body, pv(0, 0, -h.segs[0].L / 2), pv2(...l)), true); }
    const id = cellAt(cells, s * CABLE_X, h.z); if (footDist(s * CABLE_X, h.z) < 9) { h.segs.forEach((g, i) => g.body.setLinearVelocity(w.vec(s * num('fling', 7) * ((i + 1) / h.segs.length), 0, 0))); /* its anchor shattered and flew outwards with the deck: it swings free */ } else if (id >= 0) { const c = cells[id], g = h.segs.at(-1), p = [s * CABLE_X, 0.4, h.z], b = c.body, q = pose(b), l = qrot(conj(q.q), [0, 1, 2].map((m) => p[m] - q.p[m])), C = new A.btPoint2PointConstraint(g.body, b, pv(0, 0, g.L / 2), pv2(...l)); C.setBreakingImpulseThreshold(num('hang', 2.5e5) * dt); w.world.addConstraint(C, true); } else pin(h.segs.at(-1), 1, h.pts.at(-1));
  }
}
const tmp = new Float32Array(7), pose = (b) => { w.pose(b, tmp, 0); return { p: [tmp[0], tmp[1], tmp[2]], q: [tmp[3], tmp[4], tmp[5], tmp[6]] }; };
function ropePoints(f) { for (const r of ropes) { r.pts.forEach((p, i) => { const e = r.kind === 'near' && i <= r.held ? swing(r.s, p[2], w.t) : r.kind === 'hanger' && r.z > 0 ? swing(r.s, r.z, w.t).map((v) => v * (1 - i / (r.pts.length - 1))) : [0, 0]; f.set([p[0] + e[0], p[1] + e[1], p[2]], (r.at + i) * 3); }); if (!r.segs) continue; const ends = r.segs.map((g) => { const { p, q } = pose(g.body), d = qrot(q, [0, 0, g.L / 2]); return [[p[0] - d[0], p[1] - d[1], p[2] - d[2]], [p[0] + d[0], p[1] + d[1], p[2] + d[2]]]; }); for (let i = 0; i <= ends.length; i++) { const a = ends[i - 1]?.[1], b = ends[i]?.[0], p = a && b ? a.map((v, k) => (v + b[k]) / 2) : a ?? b; f.set(p, (r.at + r.from + i) * 3); } } }

// ---- rubble thrown out round the foot in the first moments
// three kinds: grit that bursts out on the contact frame, big slabs that turn over slowly, and the rest, some of it when the foot goes through
const NB = num('bits', 560), GRIT = 130, SLABS = 28, bits = Array.from({ length: NB }, (_, i) => {
  const grit = i < GRIT, slab = !grit && i < GRIT + SLABS, st = !grit && !slab && R() < 0.15, late = !grit && !slab && R() < 0.4, s = grit ? 0.10 + 0.32 * R() ** 2 : slab ? 1.2 + 1.3 * R() : 0.22 + 1.15 * R() ** 2;
  const b = { grit, slab, kind: st ? 2 : 0, size: (st ? [0.8 + R() * R() * 4.0, 0.30, 0.24] : [s * (1 + R() * 0.8), s * (0.40 + 0.35 * R()), s * (0.8 + R() * 0.5)]).map((x) => +x.toFixed(3)), t: +(CONTACT + (grit ? 0.0005 : slab ? 0.01 + 0.10 * R() : late ? 0.16 + 0.55 * R() : 0.002 + 0.14 * R() ** 1.6)).toFixed(4) };
  let x, z, d; do { const a = R() * Math.PI * 2, r = 5 + 15 * R(); x = footMid[0] + Math.cos(a) * r; z = footMid[1] + Math.sin(a) * r; d = footDist(x, z); if (Math.abs(x) < 13.5 && d > 0.3 && d < (grit ? 3 : 4.5)) break; } while (true);
  const e = 0.01, gx = footDist(x + e, z) - footDist(x - e, z), gz = footDist(x, z + e) - footDist(x, z - e), L = Math.hypot(gx, gz) || 1, up = grit ? 6 + 11 * R() : slab ? 5.5 + 4 * R() : (late ? 4 : 5) + 7 * R() ** 1.4, out = grit ? 7 + 12 * R() : slab ? 2 + 4 * R() : 2.5 + 7.5 * R(), spin = slab ? 1.6 : grit ? 16 : 9 / (1 + 2 * Math.max(...b.size)), lift = grit ? 0.3 + 2.6 * R() ** 1.5 : 0;
  b.vel = [(gx / L) * out + R() * 2 - 1, up, (gz / L) * out + R() * 2 - 1]; b.ang = [0, 0, 0].map(() => (R() - 0.5) * spin); b.quat = quat([R() - 0.5, R() - 0.5, R() - 0.5], st ? R() * 6 : R() * 0.5); b.pos = [x + (gx / L) * lift * 0.8, grit ? lift : slab ? -0.1 : 0.1, z + (gz / L) * lift * 0.8]; return b;
});
function launch(b) {
  const k = b.kind === 2 ? [0.5, 0.5, 0.5] : [0.44, 0.48, 0.44];
  b.body = w.add({ shape: box(...b.size.map((s, i) => Math.max(0.03, s * k[i]))), mass: b.size[0] * b.size[1] * b.size[2] * (b.kind === 2 ? 1500 : 1700) + 0.5, pos: b.pos, quat: b.quat, vel: b.vel, ang: b.ang, friction: 0.7, restitution: 0.12, damping: [b.grit ? 0.35 : 0.01, b.slab ? 0.02 : 0.05], group: BIT, mask: 0, nosleep: true, ccd: 0.5 }); b.up = true;
}
// each car's body on its springs: heave, pitch, roll against the wheels, driven by how hard the wheels are thrown about
function suspend(c) {
  const v = c.body.getLinearVelocity(), a = [v.x(), v.y(), v.z()].map((x, i) => (x - c.pv[i]) / dt), q = pose(c.body).q, l = qrot(conj(q), [a[0], a[1], a[2]].map((x) => Math.max(-55, Math.min(55, x)))); c.pv = [v.x(), v.y(), v.z()];
  const F = [-l[1], l[2] * 0.42 - l[1] * c.jolt[0] * 0.55, -l[0] * 0.55 + l[1] * c.jolt[2] * 0.6], W = [9.5, 8.2, 7.4], Z = [0.14, 0.13, 0.12], M = [0.085, 0.055, 0.075]; if (w.t < CONTACT) return;
  for (let i = 0; i < 3; i++) { const x = c.sus[i], over = Math.abs(x) > M[i] * 0.75 ? 5 : 1; c.sv[i] += (F[i] - W[i] ** 2 * over * x - 2 * Z[i] * W[i] * over * c.sv[i]) * dt; c.sus[i] += c.sv[i] * dt; if (Math.abs(c.sus[i]) > M[i]) { c.sus[i] = Math.sign(c.sus[i]) * M[i]; if (c.sv[i] * c.sus[i] > 0) c.sv[i] *= -0.2; } }
}

// ---- run
const START = CONTACT - 0.05, recC = new Recorder(n, 7), recK = new Recorder(list.length, 7), recR = new Recorder(pts, 3), recB = new Recorder(NB, 7), recS = new Recorder(list.length, 3), breaks = [], log = new HitLog({ min: 900, ratio: 3, hold: 0.05, max: 3000 }), snapped = {}, stats = [];
const snapPose = (f, i, b) => w.pose(b, f, i * 7); w.t = START; let last = -9, first = null; const t0 = Date.now(), gone = new Set();
const save = () => { recC.push(w.t, (f) => cells.forEach((c, i) => snapPose(f, i, c.body))); recK.push(w.t, (f) => list.forEach((c, i) => { const { p, q } = pose(c.body), o = qrot(q, [0, -COM, 0]); f.set([p[0] + o[0], p[1] + o[1], p[2] + o[2], ...q], i * 7); })); recR.push(w.t, ropePoints); recB.push(w.t, (f) => bits.forEach((b, i) => { if (b.body) snapPose(f, i, b.body); else f.set([...b.pos, ...b.quat], i * 7); })); recS.push(w.t, (f) => list.forEach((c, i) => f.set(c.sus, i * 3))); last = w.t; };
while (w.t < T - 1e-6) {
  const h = w.t - CONTACT, want = h < 0.5 ? 1 / 960 : h < 2 ? 1 / 480 : 1 / 360; if (Math.abs(want - dt) > 1e-9) { dt = want; bonds.forEach((b) => b.live && b.c.setBreakingImpulseThreshold(STR * b.len * b.s * dt)); }
  const every = h < 0.6 ? 1 / 120 : 1 / 48; if (w.t - last > every - 1e-5) save();
  const t = w.t + dt; for (const s of [-1, 1]) if (!snapped[s] && t >= SNAP[s]) { snapped[s] = true; snap(s); }
  cells.forEach((c, i) => { if (c.free) return; if (t >= c.t) { free(i, w.t); return; } const P = deckPose(c, t); if (P || c.moved) { moveTo(c.motion, ...(P ?? [c.c, REST_Q])); c.moved = true; } });
  for (const s in hold) { const h = hold[s], [x, y] = swing(+s, h.p[2], t); moveTo(h.b.getMotionState(), [h.p[0] + x, h.p[1] + y, h.p[2]], REST_Q); }
  for (const c of list) if (c.kin) { if (t >= c.free) release(c, w.t); else { const { p, q, squash } = carPose(c, t); moveTo(c.motion, p, q); c.sus = [-squash, 0, 0]; } }
  for (const c of list) if (!c.kin) { // the ripple shoves each car a little; on the sagging, wet deck the tyres let go
    const [px, , pz] = pose(c.body).p; if (!c.hit && t >= c.hitT) { c.hit = true; const far = Math.exp(-Math.max(0, footDist(c.x, c.b)) / 40), v = c.body.getLinearVelocity(); c.body.setLinearVelocity(w.vec(v.x() + c.jolt[0] * 1.6 * far, v.y(), v.z() + (0.9 + 1.1 * c.jolt[1]) * far)); c.body.setAngularVelocity(w.vec(0, c.jolt[2] * 0.7 * far, 0)); }
    if (t > 23.6) c.body.setFriction(Math.abs(sag(px, pz + 1, t) - sag(px, pz - 1, t)) / 2 > 0.10 ? 0.12 : 0.72);
  }
  const S = titanAt(t).stomp; limb.forEach((l) => moveTo(l.ms, S.pos[l.bone].toArray(), S.quat[l.bone].toArray()));
  for (const b of bits) { if (!b.body && t >= b.t) launch(b); if (b.up && b.body.getLinearVelocity().y() < 1 && b.body.getWorldTransform().getOrigin().y() > 0.4 + b.size[1] && Math.hypot(b.body.getWorldTransform().getOrigin().x() - 4, b.body.getWorldTransform().getOrigin().z() + 58) > 13) { b.up = false; b.body.getBroadphaseProxy().set_m_collisionFilterMask(LEG | DECK | CAR | STATIC); } }
  w.step(dt); for (const c of list) if (!c.kin) { const v = c.body.getLinearVelocity(), L = Math.hypot(v.x(), v.y(), v.z()), cap = 14; const up = footDist(c.x, c.b) > 6 && t < 23.6 ? 1.5 : 7; if (v.y() > up) c.body.setLinearVelocity(w.vec(v.x(), up, v.z())); else if (L > cap && v.y() > -cap * 0.8) c.body.setLinearVelocity(w.vec((v.x() * cap) / L, (v.y() * cap) / L, (v.z() * cap) / L)); }
  for (const c of list) if (!c.kin) suspend(c);
  for (const b of bits) if (b.body) { const v = b.body.getLinearVelocity(), L = Math.hypot(v.x(), v.y(), v.z()); if (L > 24 && v.y() > -18) b.body.setLinearVelocity(w.vec((v.x() * 24) / L, (v.y() * 24) / L, (v.z() * 24) / L)); }
  for (const c of cells) if (c.free) { const v = c.body.getLinearVelocity(), L = Math.hypot(v.x(), v.y(), v.z()); if (v.y() > 5) c.body.setLinearVelocity(w.vec(v.x(), 5, v.z())); else if (L > 16 && v.y() > -10) c.body.setLinearVelocity(w.vec((v.x() * 16) / L, (v.y() * 16) / L, (v.z() * 16) / L)); }
  // under the surface everything is braked hard: slabs and rubble sink at 5 m/s, cars wallow and go down slowly
  const wet = (b, sink) => { if (b.getWorldTransform().getOrigin().y() > WATER) return; const v = b.getLinearVelocity(), a = b.getAngularVelocity(), k = Math.exp(-dt * 7), y = v.y(); b.setLinearVelocity(w.vec(v.x() * k, y < -sink ? -sink + (y + sink) * k : y, v.z() * k)); b.setAngularVelocity(w.vec(a.x() * k, a.y() * k, a.z() * k)); };
  for (const c of cells) if (c.free) wet(c.body, 5); for (const c of list) if (!c.kin) wet(c.body, 1.6); for (const b of bits) if (b.body) wet(b.body, 5);
  if (first === null) w.contacts((i, j) => { const f = w.bodies.indexOf(limb[0].b); if (i === f || j === f) first ??= w.t; });
  for (const b of bonds) if (b.live) { const a = cells[b.a], c = cells[b.b], u = pose(a.body), pa = qrot(u.q, local(b.a, b.p)), A0 = [0, 1, 2].map((k) => u.p[k] + pa[k]), v = pose(c.body), pb = qrot(v.q, local(b.b, b.p)), g = Math.hypot(...[0, 1, 2].map((k) => A0[k] - v.p[k] - pb[k])); if (g > 0.12) { w.world.removeConstraint(b.c); b.live = false; b.done = true; breaks.push([+w.t.toFixed(4), b.a, b.b, +b.len.toFixed(2), ...A0.map((x) => +x.toFixed(2))]); } }
  if (Math.round(w.t / dt) % 2 === 0) log.step(w);
  for (const [i, b] of w.bodies.entries()) { if (gone.has(i) || i < dBase) continue; const y = b.getWorldTransform().getOrigin().y(); if (y < -62 && y > -300) { gone.add(i); b.setLinearVelocity(w.vec(0, 0, 0)); b.setActivationState(5); } }
  const k = Math.round((w.t - CONTACT) * 4); if (k !== stats.at(-1)?.[0]) { let mx = 0; list.forEach((c) => { const v = c.body.getLinearVelocity(); mx = Math.max(mx, Math.hypot(v.x(), v.y(), v.z())); }); const low = cells.filter((c) => pose(c.body).p[1] < -3).length; stats.push([k, w.t.toFixed(2), breaks.length, low, +mx.toFixed(1), ((Date.now() - t0) / 1000).toFixed(0)]); }
}
save();
console.log(`pieces ${n}, bonds ${bonds.length}, broken ${breaks.length}, cars ${list.length}, rope points ${pts}, rubble ${NB}, first touch ${first?.toFixed(4)}, hits ${log.hits.length}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); console.log('time/broken/fallen/fastest car/clock', stats.map((s) => s.slice(1).join('/')).join('  '));
const bad = (rec) => rec.chunks.reduce((s, c) => s + c.reduce((q, x) => q + !Number.isFinite(x), 0), 0); console.log('not finite', bad(recC), bad(recK), bad(recR), bad(recB));
if (!arg.dry) writeJson('bridge', { from: START, deck: recC.save('deck'), sus: recS.save('sus'), cars: recK.save('cars'), ropes: { ...recR.save('ropes'), list: ropes.map(({ segs, ...r }) => r) }, bits: { ...recB.save('bits'), list: bits.map(({ kind, size, t }) => ({ kind, size, t })) }, cells: cells.map(({ side, top, bot, c, poly, t }) => ({ side, top, bot, c, poly: poly.map((p) => p.slice(0, 2)), t })), breaks, hits: log.top(), first, base: { deck: dBase, cars: CB } });
