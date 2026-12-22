// The one clock: everything is keyed in seconds, so fps is a single setting.
export const FPS = 24, SECONDS = 28, WIDTH = 1280, HEIGHT = 720, SHUTTER = 0.5, CONTACT = 22.4;
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
import { keyed } from '../scene/titan.js';
// eye x y z, yaw (right +), pitch (up +), roll: read off the reference
const CAM = [
  [0, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [7.3, [-1.6, 1.25, 4.4, 0, 2.2, 0]], [9.4, [0, 1.7, 0, 14, -6, 0]], [11, [0, 1.7, 0, -6, 0, 0]], [13.5, [0, 1.7, 0, -4, 0, 0]], [15.5, [0, 1.7, 0, 0, 0, 0]],
  [18, [0, 1.7, 0, 22, 12, -1]], [19, [0, 1.7, 0, 20.5, 12.5, -1]], [20, [0, 1.7, 0, 17, 14.5, -0.8]], [20.8, [0, 1.7, 0, 13, 20, -0.4]], [21.5, [0, 1.7, 0, 9.5, 24, 0]], [21.75, [0, 1.7, 0, 8.2, 24, 0]], [22.4, [0, 1.7, 0, 0.6, 8, 0]], [22.8, [0, 1.7, 0, 0, 6, 0]], [23.5, [0, 1.7, 0, 0, 6, 0]], [28, [0, 1.7, 0, 0, 6, 0]],
];
export const FOV = 58;
export const inCar = (t) => t < 8.8;
// breathing, footsteps and the blow: all low, damped swings, so nothing jitters from frame to frame
const STEPS = [[19.62, 0.35], [CONTACT + 0.10, 1.6]];
function body(t) {
  const n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.73 + p * 2.1) * 0.4, k = ease(9.4, 10.4, t); let y = 0.012 * n(1.9, 0) * k, p = 0.20 * n(1.3, 1) * k, w = 0.24 * n(1.05, 2) * k, r = 0.16 * n(0.9, 4) * k;
  for (const [t0, a] of STEPS) { const s = t - t0; if (s <= 0) continue; const e = a * Math.min(1, s * 14); y -= e * 0.055 * Math.exp(-s * 3.4) * Math.sin(s * 13); p += e * 0.85 * Math.exp(-s * 3.0) * Math.sin(s * 17); w += e * 0.35 * Math.exp(-s * 2.6) * Math.sin(s * 11 + 0.4); r += e * 0.45 * Math.exp(-s * 2.4) * Math.sin(s * 9); }
  return [y, p, w, r];
}
export function camera(t) { let [x, y, z, yaw, pitch, roll] = keyed(CAM, t); const b = body(t); y += b[0]; pitch += b[1]; yaw += b[2]; roll += b[3]; return { eye: [x, y, z], yaw, pitch, roll, fov: FOV, near: inCar(t) ? 0.08 : 0.2, focus: 9, aperture: inCar(t) ? 0.003 : 0.010 }; }
