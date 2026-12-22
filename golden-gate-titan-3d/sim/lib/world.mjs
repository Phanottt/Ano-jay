// Thin layer over the official ammo.js build: worlds, hollow vase shapes, state recording, contact log.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { massProperties } from '../../src/shared/profile.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.resolve(here, '../../public/sim'); fs.mkdirSync(OUT, { recursive: true });
export const G = 98.1;            // 1 unit = 10 cm, so g = 98.1 units / s^2
export const DENSITY = 2.4;       // kg per unit^3 (porcelain, 2.4 g/cm^3)

export async function loadAmmo() {
  const file = path.resolve(here, '../../vendor/ammo/ammo.wasm.js');
  const factory = createRequire(import.meta.url)(file);
  return factory({ locateFile: (f) => path.join(path.dirname(file), f), print() {}, printErr() {} });
}

export class World {
  constructor(A, { soft = false, iterations = 20, gravity = [0, -G, 0], split = true } = {}) {
    this.A = A; this.soft = soft;
    this.v1 = new A.btVector3(); this.v2 = new A.btVector3(); this.tr = new A.btTransform(); this.q1 = new A.btQuaternion(0, 0, 0, 1);
    this.config = soft ? new A.btSoftBodyRigidBodyCollisionConfiguration() : new A.btDefaultCollisionConfiguration();
    this.dispatcher = new A.btCollisionDispatcher(this.config); this.broadphase = new A.btDbvtBroadphase(); this.solver = new A.btSequentialImpulseConstraintSolver();
    if (soft) { this.softSolver = new A.btDefaultSoftBodySolver(); this.world = new A.btSoftRigidDynamicsWorld(this.dispatcher, this.broadphase, this.solver, this.config, this.softSolver); } else this.world = new A.btDiscreteDynamicsWorld(this.dispatcher, this.broadphase, this.solver, this.config);
    this.gravity = new A.btVector3(...gravity); this.world.setGravity(this.gravity);
    if (soft) this.world.getWorldInfo().set_m_gravity(this.gravity);
    const info = this.world.getSolverInfo(); info.set_m_numIterations(iterations); info.set_m_splitImpulse(split);
    this.bodies = []; this.index = new Map(); this.t = 0;
  }
  vec(x, y, z) { this.v1.setValue(x, y, z); return this.v1; }
  hull(points, margin = 0.02) {
    const A = this.A, s = new A.btConvexHullShape(); points.forEach((p, i) => s.addPoint(this.vec(...p), i === points.length - 1)); s.setMargin(margin); return s;
  }
  // body: {shape, mass, inertia:[x,y,z], pos, quat, friction, rolling, restitution, damping:[lin,ang], group, mask, kinematic}
  add(o) {
    const A = this.A, q = o.quat ?? [0, 0, 0, 1];
    this.tr.setIdentity(); this.tr.setOrigin(this.vec(...o.pos)); this.q1.setValue(...q); this.tr.setRotation(this.q1);
    const ms = new A.btDefaultMotionState(this.tr), I = new A.btVector3(0, 0, 0), m = o.mass ?? 0;
    if (m > 0) { if (o.inertia) I.setValue(...o.inertia); else o.shape.calculateLocalInertia(m, I); }
    const ci = new A.btRigidBodyConstructionInfo(m, ms, o.shape, I), b = new A.btRigidBody(ci); A.destroy(ci); A.destroy(I);
    b.setFriction(o.friction ?? 0.5); b.setRestitution(o.restitution ?? 0.3); b.setRollingFriction(o.rolling ?? 0);
    if (o.damping) b.setDamping(...o.damping); if (o.vel) b.setLinearVelocity(this.vec(...o.vel)); if (o.ang) b.setAngularVelocity(this.vec(...o.ang));
    if (o.kinematic) { b.setCollisionFlags(b.getCollisionFlags() | 2); b.setActivationState(4); }
    if (o.nosleep) b.setActivationState(4); if (o.ccd) { b.setCcdMotionThreshold(o.ccd); b.setCcdSweptSphereRadius(o.ccd * 0.5); }
    if (o.sleep) b.setSleepingThresholds(...o.sleep);
    if (o.group !== undefined) this.world.addRigidBody(b, o.group, o.mask); else this.world.addRigidBody(b);
    this.index.set(A.getPointer(b), this.bodies.length); this.bodies.push(b); return b;
  }
  ground(o = {}) {
    const A = this.A, s = new A.btStaticPlaneShape(new A.btVector3(0, 1, 0), 0);
    return this.add({ shape: s, mass: 0, pos: [0, 0, 0], friction: 0.6, restitution: 0.4, ...o });
  }
  step(dt) { this.world.stepSimulation(dt, 0); this.t += dt; }
  pose(b, out, o) {
    const t = b.getWorldTransform(), p = t.getOrigin(), q = t.getRotation();
    out[o] = p.x(); out[o + 1] = p.y(); out[o + 2] = p.z(); out[o + 3] = q.x(); out[o + 4] = q.y(); out[o + 5] = q.z(); out[o + 6] = q.w();
  }
  // calls f(i, j, impulse, point, normal, count) for every touching pair after a step
  contacts(f) {
    const D = this.dispatcher, n = D.getNumManifolds(); let total = 0;
    for (let k = 0; k < n; k++) {
      const m = D.getManifoldByIndexInternal(k), c = m.getNumContacts(); if (!c) continue;
      let sum = 0, bx = 0, by = 0, bz = 0, nx = 0, ny = 0, nz = 0, best = -1, live = 0;
      for (let i = 0; i < c; i++) {
        const p = m.getContactPoint(i); if (p.getDistance() > 0.02) continue; live++;
        const j = p.getAppliedImpulse(); sum += j;
        if (j > best) { best = j; const w = p.get_m_positionWorldOnB(); bx = w.x(); by = w.y(); bz = w.z(); const u = p.get_m_normalWorldOnB(); nx = u.x(); ny = u.y(); nz = u.z(); }
      }
      if (!live) continue; total += live;
      f(this.index.get(this.A.getPointer(m.getBody0())) ?? -1, this.index.get(this.A.getPointer(m.getBody1())) ?? -1, sum, [bx, by, bz], [nx, ny, nz], live);
    }
    return total;
  }
}

// Onsets for the soundtrack: a pair counts as a hit when its impulse jumps well above what it carried just before.
export class HitLog {
  constructor({ min, ratio = 3, hold = 0.02, max = 6000 }) { Object.assign(this, { min, ratio, hold, max }); this.last = new Map(); this.hits = []; this.peakContacts = 0; }
  step(w) {
    const now = new Map();
    const total = w.contacts((i, j, imp, p) => {
      const k = i < j ? i * 65536 + j : j * 65536 + i, prev = this.last.get(k), e = { imp: Math.max(imp, (prev?.imp ?? 0) * 0.9), t: prev?.t ?? -9 };
      if (imp > this.min && imp > (prev?.imp ?? 0) * this.ratio && w.t - e.t > this.hold) { this.hits.push([+w.t.toFixed(5), i, j, +imp.toPrecision(4), +p[0].toFixed(3), +p[1].toFixed(3), +p[2].toFixed(3)]); e.t = w.t; }
      now.set(k, e);
    });
    this.last = now; this.peakContacts = Math.max(this.peakContacts, total); return total;
  }
  top() { return this.hits.sort((a, b) => b[3] - a[3]).slice(0, this.max).sort((a, b) => a[0] - b[0]); }
}

export class Recorder {
  constructor(n, stride) { this.n = n; this.stride = stride; this.times = []; this.chunks = []; }
  push(t, fill) { const a = new Float32Array(this.n * this.stride); fill(a); this.times.push(t); this.chunks.push(a); return a; }
  save(name) {
    const f = path.join(OUT, name + '.f32'), fd = fs.openSync(f, 'w'); for (const c of this.chunks) fs.writeSync(fd, new Uint8Array(c.buffer)); fs.closeSync(fd);
    return { file: name + '.f32', n: this.n, stride: this.stride, frames: this.times.length, times: this.times.map((t) => +t.toFixed(6)) };
  }
}
export const writeJson = (name, o) => fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(o));

export const MASS = massProperties(DENSITY);

export { vaseHulls, solidHulls } from '../../src/shared/hulls.js';
export function compound(w, hulls, margin = 0.02) {
  const c = new w.A.btCompoundShape(true), t = new w.A.btTransform(); t.setIdentity(); for (const h of hulls) c.addChildShape(t, w.hull(h, margin)); return c;
}
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const quat = (axis, a) => { const L = Math.hypot(...axis), s = Math.sin(a / 2) / L; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
