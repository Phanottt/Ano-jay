// Framing and camera checks without a browser: npx tsx scripts/probe.ts
// Projects the alien (body + antennae) through the film camera every frame and reports camera jolts and move lengths.
import * as THREE from 'three';
import * as S from '../src/tr/story';

const N = Math.round(S.LOOP * 60), W = 1080, H = 1920;
const cam = new THREE.PerspectiveCamera(50, W / H, 0.01, 50);
const project = (t: number, p: [number, number, number]) => {
  const c = S.camAt(t), y = (c.yaw * Math.PI) / 180, q = (c.pitch * Math.PI) / 180;
  cam.fov = c.fov; cam.up.set(0, 0, 1); cam.position.copy(c.p);
  cam.lookAt(c.p.x + Math.cos(y) * Math.cos(q), c.p.y + Math.sin(y) * Math.cos(q), c.p.z + Math.sin(q));
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H, v.z] as const;
};
type Span = [number, number];
const spans: Record<string, Span[]> = {};
const mark = (k: string, t: number) => { const s = (spans[k] ??= []), l = s[s.length - 1]; if (l && t - l[1] < 0.05) l[1] = t; else s.push([t, t]); };
let prev: number[] | null = null, prevD = 0, worst: [number, number] = [0, 0];
for (let f = 0; f < N; f++) {
  const t = f / 60, a = S.alienAt(t);
  if (a.show !== false) {
    const [x, y] = project(t, [a.p[0], a.p[1], a.p[2] + 0.17]);
    if (x < 0 || x > W || y < 0 || y > H) mark('alien centre out of frame', t);
    else if (y < 240) mark('alien centre in top 240 px', t);
    else if (y > 1440 && y < 1680) mark('alien centre in caption band', t);
  }
  const c = S.camPose(t), v = [...c.p, ...c.at, c.mm / 20];
  if (prev) { const d = Math.hypot(...v.map((x, i) => x - prev![i])); if (Math.abs(d - prevD) > worst[0]) worst = [Math.abs(d - prevD), t]; prevD = d; }
  prev = v;
}
for (const [k, s] of Object.entries(spans)) console.log(k + ':', s.map(([a, b]) => `${a.toFixed(2)}-${b.toFixed(2)}`).join(', '));
console.log('camera moves (s):', S.MOVES.map((m) => `${m.name} ${(m.t1 - m.t0).toFixed(2)}`).join(', '));
console.log('largest frame-to-frame change of camera speed:', worst[0].toFixed(4), 'at', worst[1].toFixed(2), 's');
