// Baked simulation tracks: any instant, interpolated between recorded steps.
export function locate(times, t) {
  const n = times.length; if (t <= times[0]) return [0, 0, 0]; if (t >= times[n - 1]) return [n - 1, n - 1, 0];
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
  return [lo, hi, (t - times[lo]) / (times[hi] - times[lo])];
}

export class RigidTrack {
  constructor(meta, buf) { this.n = meta.n; this.times = meta.times; this.d = new Float32Array(buf); }
  // body k at time t -> [px,py,pz, qx,qy,qz,qw]
  body(t, k, out = new Float32Array(7)) { const [a, b, f] = locate(this.times, t); return this.mix(a, b, f, k, out); }
  mix(a, b, f, k, out) {
    const d = this.d, i = (a * this.n + k) * 7, j = (b * this.n + k) * 7;
    const s = d[i + 3] * d[j + 3] + d[i + 4] * d[j + 4] + d[i + 5] * d[j + 5] + d[i + 6] * d[j + 6] < 0 ? -f : f, g = 1 - f;
    out[0] = d[i] * g + d[j] * f; out[1] = d[i + 1] * g + d[j + 1] * f; out[2] = d[i + 2] * g + d[j + 2] * f;
    let x = d[i + 3] * g + d[j + 3] * s, y = d[i + 4] * g + d[j + 4] * s, z = d[i + 5] * g + d[j + 5] * s, w = d[i + 6] * g + d[j + 6] * s;
    const L = 1 / (Math.hypot(x, y, z, w) || 1); out[3] = x * L; out[4] = y * L; out[5] = z * L; out[6] = w * L; return out;
  }
  apply(t, xf, scale = null) {
    const [a, b, f] = locate(this.times, t), o = (this.tmp ??= new Float32Array(7)), D = xf.data;
    for (let k = 0; k < this.n; k++) { this.mix(a, b, f, k, o); const e = k * 8; D[e] = o[0]; D[e + 1] = o[1]; D[e + 2] = o[2]; D[e + 3] = scale ? scale(k, t) : 1; D[e + 4] = o[3]; D[e + 5] = o[4]; D[e + 6] = o[5]; D[e + 7] = o[6]; }
    xf.dirty = true;
  }
}

export class PointTrack {
  constructor(meta, buf) { this.n = meta.n; this.times = meta.times; this.d = new Float32Array(buf); this.out = new Float32Array(meta.n * 3); }
  at(t, out = this.out) {
    const [a, b, f] = locate(this.times, t), d = this.d, m = this.n * 3, i = a * m, j = b * m, g = 1 - f;
    for (let k = 0; k < m; k++) out[k] = d[i + k] * g + d[j + k] * f; return out;
  }
}
