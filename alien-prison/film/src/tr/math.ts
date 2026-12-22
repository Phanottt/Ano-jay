// Small pure helpers. Everything is a function of time (Remotion renders frames in any order).
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const inv = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
export const smooth = (a: number, b: number, x: number) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const smoother = (a: number, b: number, x: number) => { const t = inv(a, b, x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 3);
export const easeInOut = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const TAU = Math.PI * 2;
export const deg = (d: number) => (d * Math.PI) / 180;
/** wrap an angle to (-PI, PI] */
export const wrapA = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

/** exponential rise x decay, peak 1 (an impulse, not a sine bump) */
export const impulse = (t: number, rise = 0.06, decay = 0.25) => {
  if (t <= 0) return 0;
  const k = (1 - Math.exp(-t / rise)) * Math.exp(-t / decay);
  const tp = rise * Math.log(1 + decay / rise);
  const kp = (1 - Math.exp(-tp / rise)) * Math.exp(-tp / decay);
  return k / kp;
};

/** damped spring step response from 0 to 1 (overshoots and settles) */
export const stepResp = (t: number, hz = 3, zeta = 0.45) => {
  if (t <= 0) return 0;
  const w = TAU * hz, wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
};

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
export const fbm = (x: number, y: number, oct = 3) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };

/** Monotone cubic (PCHIP) through (t_i, y_i): C1, no overshoot. `stop[i]` forces a zero slope at key i. */
export function pchip(ts: number[], ys: number[], stop?: boolean[]) {
  const n = ts.length, d: number[] = new Array(n).fill(0), h: number[] = [], del: number[] = [];
  for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; del[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 0; i < n; i++) {
    if (stop && stop[i]) { d[i] = 0; continue; }
    if (i === 0 || i === n - 1) { d[i] = 0; continue; }
    const a = del[i - 1], b = del[i];
    if (a * b <= 0) d[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; d[i] = (w1 + w2) / (w1 / a + w2 / b); }
  }
  return (t: number) => {
    if (t <= ts[0]) return ys[0];
    if (t >= ts[n - 1]) return ys[n - 1];
    let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
    const hh = ts[i + 1] - ts[i], s = (t - ts[i]) / hh;
    const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
    return h00 * ys[i] + h10 * hh * d[i] + h01 * ys[i + 1] + h11 * hh * d[i + 1];
  };
}

/** piecewise-linear lookup through sorted (t, v) pairs */
export function plin(keys: [number, number][], t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], inv(keys[i - 1][0], keys[i][0], t));
  return keys[keys.length - 1][1];
}
/** piecewise lookup with smoothstep between keys */
export function psmooth(keys: [number, number][], t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], smooth(keys[i - 1][0], keys[i][0], t));
  return keys[keys.length - 1][1];
}
