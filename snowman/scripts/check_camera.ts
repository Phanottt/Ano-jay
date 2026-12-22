// Camera rules check:  npx tsx scripts/check_camera.ts
import {MOVES, camAt} from '../src/tr/story';
import {TOTAL} from '../src/tr/vo';
let bad = 0; const fail = (m: string) => { bad++; console.log('FAIL', m); };
let end = 0;
for (const m of MOVES) {
  if (m.t1 > m.t0 && m.t1 - m.t0 < 0.8 - 1e-9) fail(`move at ${m.t0} is ${(m.t1 - m.t0).toFixed(2)} s`);
  if (m.t0 < end) fail(`move at ${m.t0} overlaps the one before`);
  end = m.t1;
}
const N = Math.round(TOTAL * 60), dir = (t: number) => { const s = camAt(t), y = s.yaw * Math.PI / 180, p = s.pitch * Math.PI / 180; return [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)]; };
// a move's speed changes smoothly frame to frame; a jump is a step much bigger than the steps either side of it
const step = (f: number) => { const a = camAt((f - 1) / 60), b = camAt(f / 60), u = dir((f - 1) / 60), v = dir(f / 60);
  return [a.p.distanceTo(b.p), Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * 180 / Math.PI, Math.abs(Math.log(b.mm / a.mm)) * 100]; };
const covered = (f: number) => MOVES.some((m) => m.t0 === m.t1 && (f - 1) / 60 < m.t0 && f / 60 >= m.t0);   // under the storm fade
const max = [0, 0, 0], when = [0, 0, 0];
for (let f = 2; f < N - 1; f++) {
  if (covered(f)) continue;
  const s = step(f), before = step(f - 1), after = step(f + 1);
  s.forEach((x, i) => {
    if (x > max[i]) { max[i] = x; when[i] = f / 60; }
    if (!covered(f - 1) && !covered(f + 1) && x > 2 * Math.max(before[i], after[i]) + [0.02, 0.2, 0.3][i]) fail(`jump at ${(f / 60).toFixed(2)} s (channel ${i})`);
  });
}
const z = camAt(0), l = camAt((N - 1) / 60);
if (z.p.distanceTo(l.p) > 1e-6 || Math.abs(z.yaw - l.yaw) > 1e-6 || Math.abs(z.pitch - l.pitch) > 1e-6 || Math.abs(z.mm - l.mm) > 1e-6) fail('last frame camera differs from frame 0');
console.log(`${MOVES.length} moves; fastest: ${max[0].toFixed(3)} m/frame at ${when[0].toFixed(1)} s, ${max[1].toFixed(2)} deg/frame at ${when[1].toFixed(1)} s, ${max[2].toFixed(1)}% zoom/frame at ${when[2].toFixed(1)} s; ${bad ? bad + ' failures' : 'all pass'}`);
