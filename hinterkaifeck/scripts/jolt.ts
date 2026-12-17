// Frame-to-frame camera check: prints the frames whose yaw/pitch/position step is far above its neighbours' (a one-frame jolt).
//   npx tsx scripts/jolt.ts [from_s] [to_s]
import {camAt} from '../src/hk/story';
const [a0, a1] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 52)], F = 60;
const st: number[][] = [];
for (let n = Math.round(a0 * F); n <= Math.round(a1 * F); n++) { const c = camAt(n / F); st.push([n, c.yaw, c.pitch, c.p.x, c.p.y, c.p.z]); }
const d = st.slice(1).map((s, i) => [s[0], Math.abs(s[1] - st[i][1]), Math.abs(s[2] - st[i][2]), Math.hypot(s[3] - st[i][3], s[4] - st[i][4], s[5] - st[i][5])]);
let worst = 0;
for (let i = 2; i < d.length - 2; i++) {
  const r = [1, 2, 3].map((k) => { const nb = [d[i - 2][k], d[i - 1][k], d[i + 1][k], d[i + 2][k]].sort((x, y) => x - y); const m = (nb[1] + nb[2]) / 2; return d[i][k] / (m + (k === 3 ? 0.02 : 0.15)); });
  const m = Math.max(...r); worst = Math.max(worst, m);
  if (m > 2.5) console.log(`frame ${d[i][0]} (${(d[i][0] / F).toFixed(3)} s): yaw step ${d[i][1].toFixed(2)} pitch ${d[i][2].toFixed(2)} move ${d[i][3].toFixed(3)} m  ratio ${m.toFixed(1)}`);
}
console.log('worst ratio', worst.toFixed(2));
