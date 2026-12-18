// npx tsx scripts/moves_test.ts : every camera preset returns keys in time order, finite, and the camera runs them without NaN
import {makeCam} from '../src/hk/camera';
import {MV} from '../src/hk/moves';
let bad = 0; const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('FAIL', m); } };
const e = {p: [0, -6, 1.6] as [number, number, number], at: [0, 0, 1.2] as [number, number, number]};
const sets: [string, ReturnType<typeof MV.creep>][] = [
  ['creep', MV.creep(0, e)], ['snapPush', MV.snapPush(0, e)], ['orbitPush', MV.orbitPush(0, [0, 0, 1], {az0: -90, az1: -40, d0: 6, d1: 3})],
  ['revealPullback', MV.revealPullback(0, e, {p: [10, -20, 8], at: [0, 0, 1]})], ['craneReveal', MV.craneReveal(0, e, {p: [20, -20, 14], at: [0, 0, 2]})],
  ['lowAngle', MV.lowAngle(0, [0, 0, 0], {az: -90, d: 3})], ['tiltPunch', MV.tiltPunch(0, e, [0, -2, 0])],
  ['groundRise', MV.groundRise(0, e, {p: [0, -20, 10], at: [0, 0, 1]})], ['dronePush', MV.dronePush(0, {p: [0, -40, 20], at: [0, 0, 0]}, {p: [0, -20, 15], at: [0, 0, 0]}, {dive: e})],
  ['craneDolly', MV.craneDolly(0, e, {p: [12, -12, 9], at: [0, 0, 1]})], ['skyMatch', MV.skyMatch(0, e)],
  ['fpvGlide', MV.fpvGlide(0, [[0, 0, 0], [3, 1, 0], [6, 3, 0], [9, 6, 0]])], ['pushThrough', MV.pushThrough(0, e, [0, -3, 1.5], {p: [0, 1, 1.5], at: [0, 6, 1.2]}).keys], ['phaseThrough', MV.phaseThrough(0, e, [0, -3, 1.5], {p: [0, 1, 1.5], at: [0, 6, 1.2]})],
];
for (const [n, k] of sets) {
  ok(k.every((x, i) => i === 0 || x.t > k[i - 1].t), n + ': keys in time order');
  const keys = n === 'whipTo' ? k : k;
  if (keys.length > 1) { const cam = makeCam(keys); for (let t = keys[0].t; t <= keys[keys.length - 1].t; t += 1 / 60) { const c = cam(t); ok(Number.isFinite(c.p.x + c.p.y + c.p.z + c.yaw + c.pitch + c.mm), n + ' finite at ' + t.toFixed(2)); } }
}
const pt = MV.pushThrough(1, e, [0, -3, 1.5], {p: [0, 1, 1.5], at: [0, 6, 1.2]});
ok(pt.melt.open[1] < 1 + 0.75 * 1 && pt.melt.open[0] < pt.melt.open[1] && pt.melt.close[0] > pt.melt.open[1], 'pushThrough: the melt opens before the lens reaches the wall and closes after');
console.log(bad ? `MOVES: ${bad} FAIL` : `MOVES: PASS (${sets.length} presets)`); process.exit(bad ? 1 : 0);
