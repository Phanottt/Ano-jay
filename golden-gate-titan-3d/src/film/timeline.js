// The one clock: everything is keyed in seconds, so fps is a single setting.
export const FPS = 24, SECONDS = 28, WIDTH = 1280, HEIGHT = 720, SHUTTER = 0.5, CONTACT = 22.4;
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
import { keyed } from '../scene/titan.js';
import { ripple } from '../shared/deck.js';
// eye x y z, yaw (right +), pitch (up +), roll: read off the reference
const CAM = [
  [0, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [7.3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [9.4, [0, 1.7, 0, 14, -6, 0]], [11, [0, 1.7, 0, -6, 0, 0]], [13.5, [0, 1.7, 0, -4, 0, 0]], [15.5, [0, 1.7, 0, 0, 0, 0]],
  [18, [0, 1.7, 0, 22, 12, -1]], [19, [0, 1.7, 0, 20.5, 12.5, -1]], [20, [0, 1.7, 0, 17, 14.5, -0.8]], [20.8, [0, 1.7, 0, 13, 20, -0.4]], [21.5, [0, 1.7, 0, 9.5, 24, 0]], [21.75, [0, 1.7, 0, 8.2, 24, 0]], [22.4, [0, 1.7, 0, 0.6, 8, 0]], [22.8, [0, 1.7, 0, 0, 6, 0]], [23.5, [0, 1.7, 0, 0, 6, 0]], [28, [0, 1.7, 0, 0, 6, 0]],
];
export const FOV = 58;
export const inCar = (t) => t < 8.8;
// breathing, footsteps and the blow: all low, damped swings, so nothing jitters from frame to frame
const STEPS = [[19.62, 0.35], [CONTACT + 0.02, 0.35]], HIT = CONTACT + 0.373;   // HIT: the ripple reaches our feet;
function body(t) {
  const n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.73 + p * 2.1) * 0.4, k = ease(9.4, 10.4, t); let y = 0.012 * n(1.9, 0) * k, p = 0.20 * n(1.3, 1) * k, w = 0.24 * n(1.05, 2) * k, r = 0.16 * n(0.9, 4) * k;
  for (const [t0, a] of STEPS) { const s = t - t0; if (s <= 0) continue; const e = a * Math.min(1, s * 14); y -= e * 0.055 * Math.exp(-s * 3.4) * Math.sin(s * 13); p += e * 0.85 * Math.exp(-s * 3.0) * Math.sin(s * 17); w += e * 0.35 * Math.exp(-s * 2.6) * Math.sin(s * 11 + 0.4); r += e * 0.45 * Math.exp(-s * 2.4) * Math.sin(s * 9); }
  // the jolt: thrown up, knees give way, then a slow unsteady climb back
  const s = t - HIT; if (s > 0) { const on = Math.min(1, s * 22), hard = on * Math.exp(-s * 6), slow = ease(0, 0.5, s) * Math.exp(-Math.max(0, s - 0.5) * 0.95);
    y += ripple(0, 0, t) * 0.7 + 0.10 * hard * Math.sin(s * 30) - 0.46 * ease(0.05, 0.36, s) * (1 - 0.92 * ease(0.55, 2.1, s)) + 0.05 * slow * Math.sin(s * 5.2);
    p += 2.9 * hard * Math.sin(s * 34) - 3.4 * ease(0.04, 0.30, s) * (1 - ease(0.4, 1.7, s)) + 1.0 * slow * Math.sin(s * 4.6 + 0.6); w += 2.0 * hard * Math.sin(s * 27 + 0.5) + 1.7 * slow * Math.sin(s * 3.4); r += 2.6 * hard * Math.sin(s * 23) + 2.9 * slow * Math.sin(s * 2.9 + 0.3); }
  return [y, p, w, r];
}
export function camera(t) { let [x, y, z, yaw, pitch, roll] = keyed(CAM, t); const b = body(t); y += b[0]; pitch += b[1]; yaw += b[2]; roll += b[3]; return { eye: [x, y, z], yaw, pitch, roll, fov: FOV, near: inCar(t) ? 0.08 : 0.2, focus: 9, aperture: inCar(t) ? 0.003 : 0.010 }; }
