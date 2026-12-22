// "Printed storybook" texture pass for the Taured short: turns the smooth flat fills into ink on paper.
// Run it on any finished 2D canvas (a cut-out's canvas, a top-down prop card, a whole frame). Four layers, all seeded
// so a still frame never "crawls" unless you ask it to (pass the frame number as `boil` to re-seed every Nth frame).
//   1. wobble  · ink lines and edges are pushed 0–2 px by low-frequency noise: hand-cut, not vector-perfect
//   2. blotch  · large soft patches darken/lighten fills (uneven ink, like gouache or risograph)
//   3. grain   · per-pixel paper tooth
//   4. fibres  · a few faint paper fibres and specks
// The amber stays amber: the pass multiplies brightness only and never shifts hue.
export type TextureOpts = {seed?: number; wobble?: number; blotch?: number; grain?: number; fibres?: number; boil?: number; boilEvery?: number};

function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** smooth value noise on a coarse lattice, sampled bilinearly (cheap, no deps) */
function lattice(w: number, h: number, cell: number, r: () => number) {
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
  return (x: number, y: number) => {
    const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

export function texturize(ctx: CanvasRenderingContext2D, w: number, h: number, o: TextureOpts = {}) {
  const k = Math.max(w, h) / 1920;                                    // scale everything with the frame size
  const wob = (o.wobble ?? 2.2) * k, blo = o.blotch ?? 0.11, gr = o.grain ?? 0.1, fib = o.fibres ?? 1;
  const step = o.boilEvery ?? 4;                                      // "boil" the texture on 2s/4s, like stop-motion paper
  const seed = (o.seed ?? 7) + (o.boil !== undefined ? Math.floor(o.boil / step) * 101 : 0);
  const r = rng(seed);
  const src = ctx.getImageData(0, 0, w, h), out = ctx.createImageData(w, h);
  const S = src.data, D = out.data;
  const nx = lattice(w, h, 46 * k, r), ny = lattice(w, h, 46 * k, r);
  const bl = lattice(w, h, 140 * k, r), bl2 = lattice(w, h, 38 * k, r);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // 1 wobble: sample from a slightly displaced position
    const sx = Math.min(w - 1, Math.max(0, Math.round(x + nx(x, y) * wob))), sy = Math.min(h - 1, Math.max(0, Math.round(y + ny(x, y) * wob)));
    const si = (sy * w + sx) * 4, di = (y * w + x) * 4;
    // 2 blotch + 3 grain, as one brightness multiplier
    const m = 1 + blo * (bl(x, y) * 0.7 + bl2(x, y) * 0.3) + gr * (r() * 2 - 1);
    D[di] = Math.min(255, S[si] * m); D[di + 1] = Math.min(255, S[si + 1] * m); D[di + 2] = Math.min(255, S[si + 2] * m); D[di + 3] = S[si + 3];
  }
  ctx.putImageData(out, 0, 0);
  // 4 fibres and specks (drawn on top, very faint)
  ctx.save(); ctx.lineCap = 'round';
  const n = Math.round(420 * fib * (w * h) / (1080 * 1920));
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = r() * Math.PI, L = (6 + r() * 22) * k, light = r() < 0.5;
    ctx.globalAlpha = 0.05 + r() * 0.06; ctx.strokeStyle = light ? '#EEF3F7' : '#0B1320'; ctx.lineWidth = (0.8 + r()) * k;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + (r() - 0.5) * 6 * k, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke();
  }
  ctx.restore();
}
