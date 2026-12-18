// npx tsx scripts/physics_test.ts : sanity checks for core/physics.ts (energy never grows, endpoints land, limits settle)
import {rollingDisk, G, arc, bounceH, reboundH, stepResponse, pendulum, beamTilt, launchVy, ballisticY, physIntensity, firstCrossing, impulse, impulsePeak, lockPace, STRIDE} from '../src/hk/physics';
let bad = 0; const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('FAIL', m); } };
const p = arc([0, 1.12, 0], [1, 0.95, -1], 11 / 30, 11 / 30); ok(Math.abs(p[0] - 1) < 1e-9 && Math.abs(p[1] - 0.95) < 1e-9 && Math.abs(p[2] + 1) < 1e-9, 'arc lands on target');
ok(Math.abs(bounceH(1, Math.sqrt(2 / G)) ) < 1e-6, 'bounce: first impact at sqrt(2h/g)');
let prev = 1, peaks = 0; for (let t = 0.45; t < 3; t += 0.005) { const h = bounceH(1, t, 0.4); ok(h >= -1e-9, 'never below ground'); }
ok(bounceH(1, 10, 0.4) === 0, 'bounce settles'); ok(reboundH(3, 0.2, 0.3) > 0 && reboundH(3, 5, 0.3) === 0, 'rebound hops then rests');
ok(Math.abs(stepResponse(10) - 1) < 1e-3 && stepResponse(0) === 0 && stepResponse(0.01, 1.6, 0.2) < 0.01, 'step response: 0 -> 1, no velocity jump');
ok(Math.abs(Math.abs(pendulum(0.5, 1, 0)) - 0.5) < 1e-9 && Math.abs(pendulum(0.5, 1, 60)) < 1e-3, 'pendulum decays');
ok(beamTilt(1, 3) > 0 && beamTilt(3, 1) < 0 && beamTilt(2, 2) === 0, 'beam tips to the heavy side');
ok(Math.abs(physIntensity(10, 1.5, 1.6) * Math.pow(1.6, -2) - 10 * Math.pow(1.6, -1.5)) < 1e-9, 'inverse-square keeps brightness at dRef');
{ const o = {D: 0.1, T: 1.27, R: 0.02}, a = rollingDisk(0, o), b = rollingDisk(o.T, o), m = rollingDisk(0.6, o);
  ok(Math.abs(b.s - o.D) < 1e-9 && b.v === 0 && a.s === 0, 'rolling disc covers D and stops');
  ok(Math.abs(m.spin - m.s / o.R) < 1e-12, 'rolls without slipping: spin = s / R');
  let vmax = 0, prevS = -1; for (let t = 0; t <= o.T; t += 0.01) { const r = rollingDisk(t, o); vmax = Math.max(vmax, r.v); ok(r.s >= prevS - 1e-12, 'never rolls backwards'); prevS = r.s; }
  ok(Math.abs(vmax - (2 * o.D) / o.T) < 1e-3, 'peak speed = 2D/T');
  ok(Math.abs(rollingDisk(o.T + 3, o).lean) < 1e-3, 'wobble rings down after the stop'); }
// v8.5 motion helpers
{ const t1 = firstCrossing(2.6, 0.32); ok(Math.abs(stepResponse(t1, 2.6, 0.32) - 1) < 1e-9 && stepResponse(t1 * 0.98, 2.6, 0.32) < 1, 'firstCrossing = the first time the step response reaches 1');
  const tp = impulsePeak(); ok(Math.abs(impulse(tp) - 1) < 1e-9 && impulse(tp * 0.9) < 1 && impulse(tp * 1.1) < 1 && impulse(0) === 0 && impulse(2) < 1e-6, 'impulse: 0 at t=0, peak 1 at impulsePeak, decays');
  // a walk whose speed changes: with lockPace the drawn phase (pace * t) equals the cycles walked at every frame (no strobe)
  let worst = 0; for (let f = 1; f < 240; f++) { const t = f / 60, s = 0.5 * 1.1 * t * t / 4, cyc = s / STRIDE; worst = Math.max(worst, Math.abs(lockPace(cyc, t) * t - cyc)); }
  ok(worst < 1e-9, 'lockPace: phase = cycles walked, at any speed profile'); }
console.log(bad ? `PHYSICS: ${bad} FAIL` : 'PHYSICS: PASS'); process.exit(bad ? 1 : 0);
