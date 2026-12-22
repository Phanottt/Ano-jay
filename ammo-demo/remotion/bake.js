// Runs ammo.js in Node and bakes every body position per video frame (30 fps).
// Remotion renders frames independently, so the physics must be pre-computed.
const fs = require('fs');
const Ammo = require('ammo.js'); // synchronous module in 0.0.10
const S = 10;
const cfg = new Ammo.btDefaultCollisionConfiguration();
const world = new Ammo.btDiscreteDynamicsWorld(new Ammo.btCollisionDispatcher(cfg), new Ammo.btDbvtBroadphase(), new Ammo.btSequentialImpulseConstraintSolver(), cfg);
world.setGravity(new Ammo.btVector3(0, -20, 0));
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function add(shape, mass, x, y, z) {
  const t = new Ammo.btTransform(); t.setIdentity(); t.setOrigin(new Ammo.btVector3(x, y, z));
  const li = new Ammo.btVector3(0, 0, 0); if (mass > 0) shape.calculateLocalInertia(mass, li);
  const b = new Ammo.btRigidBody(new Ammo.btRigidBodyConstructionInfo(mass, new Ammo.btDefaultMotionState(t), shape, li));
  b.setFriction(0.4); b.setRestitution(0.2); world.addRigidBody(b); return b;
}
add(new Ammo.btBoxShape(new Ammo.btVector3(S, 1, S)), 0, 0, -1, 0);
[[S + 1, 0], [-S - 1, 0]].forEach(p => add(new Ammo.btBoxShape(new Ammo.btVector3(1, 200, S)), 0, p[0], 100, p[1]));
[[0, S + 1], [0, -S - 1]].forEach(p => add(new Ammo.btBoxShape(new Ammo.btVector3(S, 200, 1)), 0, p[0], 100, p[1]));
const sphere = new Ammo.btSphereShape(0.5);
const bodies = [], tr = new Ammo.btTransform();
const counts = [], stepMs = [], chunks = [];
let per = 2, ms60 = null, ms30 = null, hist = [], stopFrame = -1;
for (let f = 0; ; f++) {
  if (stopFrame < 0) {
    for (let i = 0; i < per; i++) bodies.push(add(sphere, 1, (rnd() * 2 - 1) * (S - 1), 20 + rnd() * 30, (rnd() * 2 - 1) * (S - 1)));
    if (f % 15 == 0 && f > 0) per = Math.min(60, Math.ceil(per * 1.25));
  }
  const t0 = performance.now(); world.stepSimulation(1 / 30, 2, 1 / 60); const dt = performance.now() - t0;
  hist.push(dt); if (hist.length > 10) hist.shift();
  const avg = hist.reduce((a, b) => a + b, 0) / hist.length;
  // physics runs 2 substeps per video frame, so per-60fps-step cost ~ dt/2 when bodies are resting
  const perStep = avg / 2;
  if (!ms60 && hist.length == 10 && perStep > 16.7) ms60 = bodies.length;
  if (!ms30 && hist.length == 10 && perStep > 33.3) { ms30 = bodies.length; stopFrame = f; }
  const buf = new Float32Array(bodies.length * 3);
  bodies.forEach((b, i) => { b.getMotionState().getWorldTransform(tr); const o = tr.getOrigin(); buf[i * 3] = o.x(); buf[i * 3 + 1] = o.y(); buf[i * 3 + 2] = o.z(); });
  chunks.push(Buffer.from(buf.buffer)); counts.push(bodies.length); stepMs.push(+perStep.toFixed(2));
  if (stopFrame >= 0 && f - stopFrame > 105) break;
  if (f % 30 == 0) console.log('frame', f, 'bodies', bodies.length, 'step/60Hz-tick', perStep.toFixed(1), 'ms');
}
fs.writeFileSync('public/positions.bin', Buffer.concat(chunks));
fs.writeFileSync('public/meta.json', JSON.stringify({ fps: 30, counts, stepMs, ms60, ms30, stopFrame, arena: S }));
console.log('frames', counts.length, 'ms60', ms60, 'ms30', ms30, 'MB', (Buffer.concat(chunks).length / 1e6).toFixed(1));
