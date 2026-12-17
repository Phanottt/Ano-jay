// Framing gate (no rendering): projects Andreas's head and feet through the real camera for every frame and reports
// where the PDF's safe zones are broken (head inside the top 240 px or the bottom 420 px of the 1080x1920 frame),
// where his feet land in the bottom band in a full-body shot, and where he is shown but out of frame.
//   npx tsx scripts/gate.ts [from_s] [to_s]
import * as THREE from 'three';
import {applyCam} from '../src/hk/camera';
import {andreasAt, camAt, nearAt} from '../src/hk/story';
import {groundH} from '../src/hk/world/terrain';

const W = 1080, H = 1920, FPS = 60, TOP = 240, BOT = H - 420;
const from = Number(process.argv[2] ?? 0), to = Number(process.argv[3] ?? 52);
const cam = new THREE.PerspectiveCamera(50, W / H, 0.3, 7000);
const B2T = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);
const proj = (v: THREE.Vector3) => { const q = v.clone().project(cam); return {x: (q.x + 1) * W / 2, y: (1 - q.y) * H / 2, z: q.z}; };

type Run = {kind: string; t0: number; t1: number; worst: number};
const runs: Run[] = [];
let cur: Run | null = null;
function flag(kind: string | null, t: number, v = 0) {
  if (cur && cur.kind === kind) { cur.t1 = t; cur.worst = Math.max(cur.worst, v); return; }
  if (cur) runs.push(cur);
  cur = kind ? {kind, t0: t, t1: t, worst: v} : null;
}
for (let f = Math.round(from * FPS); f < Math.round(to * FPS); f++) {
  const t = f / FPS, a = andreasAt(t);
  if (!a.show) { flag(null, t); continue; }
  const s = camAt(t); cam.near = nearAt(t); applyCam(cam, s);
  const z0 = a.zone === 'out' ? groundH(a.p[0], a.p[1]) : a.p[2] + (a.zone === 'kitchen' ? 0.02 : 0);
  const feet = proj(B2T(a.p[0], a.p[1], z0)), top = proj(B2T(a.p[0], a.p[1], z0 + 1.72)), chin = proj(B2T(a.p[0], a.p[1], z0 + 1.27));
  const behind = new THREE.Vector3(...[a.p[0], z0 + 1.4, -a.p[1]] as [number, number, number]).applyMatrix4(cam.matrixWorldInverse).z > 0;
  let kind: string | null = null, v = 0;
  if (behind || top.x < -60 || top.x > W + 60 || chin.y < 0 || top.y > H) { kind = 'OUT OF FRAME'; v = 0; }
  else if (top.y < TOP) { kind = 'head in top band'; v = TOP - top.y; }
  else if (chin.y > BOT) { kind = 'head in bottom band'; v = chin.y - BOT; }
  else if (feet.y > BOT && feet.y < H + 40 && feet.y - top.y < 900) { kind = 'feet in bottom band (full-body shot)'; v = feet.y - BOT; }
  flag(kind, t, v);
}
flag(null, to);
for (const r of runs) console.log(`${r.t0.toFixed(2)}-${r.t1.toFixed(2)} s  ${r.kind}${r.worst ? `  worst ${r.worst.toFixed(0)} px` : ''}`);
if (!runs.length) console.log('framing gate: clean');
