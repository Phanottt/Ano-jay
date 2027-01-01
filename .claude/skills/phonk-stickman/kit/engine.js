// Stickman engine: everything is a pure function of time, so any frame can be drawn alone.
// World units: y grows down, ground is y=0. Screen is 1080x1920.
const W = 1080, H = 1920, TAU = Math.PI * 2, R = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const ease = { lin: u => u, in: u => u * u * u, out: u => 1 - (1 - u) ** 3, io: u => u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2,
  back: u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 };
const ramp = (t, a, b, e = 'io') => ease[e](clamp((t - a) / (b - a || 1e-6)));
const rnd = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 1.3) * 43758.5453; return x - Math.floor(x) };
const noise = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(rnd(i, s), rnd(i + 1, s), u) * 2 - 1 };

/* ---------- beats ---------- */
const beats = () => window.T.beats;
function beatPos(t) { const b = beats(); let i = 0; while (i < b.length - 1 && b[i + 1] <= t) i++; const n = b[i + 1] ?? b[i] + 60 / window.T.bpm; return i + clamp((t - b[i]) / (n - b[i])) }
const pulse = (t, k = 7) => { const p = beatPos(t); return Math.exp(-(p - Math.floor(p)) * k) };   // 1 on the beat, decays

/* ---------- camera ---------- */
let cam = { x: 0, y: 0, z: 1, r: 0 };
const toScreen = (x, y) => { const a = cam.r, X = (x - cam.x) * cam.z, Y = (y - cam.y) * cam.z; return [W / 2 + X * Math.cos(a) - Y * Math.sin(a), H / 2 + X * Math.sin(a) + Y * Math.cos(a)] };
// hits: [{t, power}]. Each gives a shake and a short zoom punch that start ON the beat.
function camera(c, t, k, hits = []) {
  cam = { x: k.x, y: k.y, z: k.z, r: k.r || 0 };
  cam.x += noise(t * .5, 1) * 7 / k.z; cam.y += noise(t * .5, 2) * 7 / k.z;                 // slow handheld drift
  for (const h of hits) { const a = t - h.t, p = h.power ?? 1; if (a < 0 || a > .6) continue; const d = Math.exp(-a * 9) * p;
    cam.x += noise(a * 38, 3) * 30 * d / k.z; cam.y += noise(a * 38, 4) * 34 * d / k.z; cam.r += noise(a * 30, 5) * .012 * d; cam.z *= 1 + .06 * d }
  c.translate(W / 2, H / 2); c.rotate(cam.r); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
}

/* ---------- rig ----------
 Degrees. Limbs: 0 = straight down, + = forward (the way the figure faces). Knees bend with negative values, elbows with positive.
 {lean, head, aF:[shoulder,elbow], aB, lF:[hip,knee], lB, lift}   F = near side, B = far side */
const P = {
  stand: { lean: 0, head: 0, aF: [6, 8], aB: [-8, 8], lF: [5, -3], lB: [-7, -3] },
  slump: { lean: 16, head: 26, aF: [-4, 6], aB: [2, 8], lF: [6, -12], lB: [-4, -8] },
  crouch: { lean: 38, head: -18, aF: [-35, 30], aB: [-60, 25], lF: [62, -98], lB: [30, -88] },
  push: { lean: 34, head: -8, aF: [80, 12], aB: [68, 18], lF: [38, -48], lB: [-42, -6] },
  wind: { lean: -14, head: 8, aF: [-70, 95], aB: [45, 80], lF: [18, -18], lB: [-22, -14] },
  punch: { lean: 20, head: -6, aF: [88, 0], aB: [-45, 85], lF: [34, -30], lB: [-34, -4] },
  kickUp: { lean: -12, head: 6, aF: [-40, 60], aB: [50, 60], lF: [70, -105], lB: [-4, -8] },
  kick: { lean: -22, head: 10, aF: [-55, 40], aB: [60, 50], lF: [92, -4], lB: [-10, -10] },
  toePoke: { lean: -12, head: 16, aF: [-40, 30], aB: [42, 40], lF: [33, -5], lB: [-12, -10] },
  cheer: { lean: -5, head: -12, aF: [165, 12], aB: [-172, -10], lF: [12, -2], lB: [-12, -2] },
  hang: { lean: 0, head: -10, aF: [176, 4], aB: [184, 4], lF: [8, -20], lB: [-4, -28] },
  kneel: { lean: 24, head: 34, aF: [20, 20], aB: [14, 24], lF: [80, -92], lB: [-6, -96] },
  fall: { lean: -50, head: -20, aF: [120, 30], aB: [-120, -20], lF: [50, -40], lB: [10, -60] },
  reach: { lean: 24, head: 10, aF: [58, 10], aB: [-16, 24], lF: [48, -72], lB: [-16, -52] },
};
const mix = (a, b, u) => { const o = {}; for (const k of ['lean', 'head', 'lift']) o[k] = lerp(a[k] || 0, b[k] || 0, u); for (const k of ['aF', 'aB', 'lF', 'lB']) o[k] = [lerp(a[k][0], b[k][0], u), lerp(a[k][1], b[k][1], u)]; return o };
// keys: [[time, pose, ease into it], ...]
function pose(t, keys) { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[i + 1]; return !b || t <= a[0] ? a[1] : mix(a[1], b[1], ease[b[2] || 'io']((t - a[0]) / (b[0] - a[0]))) }
// Wind up slowly, strike fast, arrive exactly at `hit`, hold, recover. This is what makes a hit feel on the beat.
const strike = (t, hit, wind = P.wind, blow = P.punch, rest = P.stand) => pose(t, [[hit - .42, rest], [hit - .1, wind, 'out'], [hit, blow, 'in'], [hit + .13, blow], [hit + .5, rest]]);
// ph in steps: a foot lands on every whole number. Feed it beatPos(t) and he walks to the music.
function walk(ph, amt = 1, run = 0) {
  const leg = p => { const u = ((p % 2) + 2) % 2, sw = u < 1 ? lerp(1, -1, u) : lerp(-1, 1, ease.io(u - 1)), up = u < 1 ? 0 : Math.sin((u - 1) * Math.PI);
    return [sw * (26 + 16 * run) * amt + up * (16 + 26 * run), -(5 + up * (44 + 50 * run) + (u < 1 ? 6 : 0) + run * 10)] };
  const s = Math.cos(ph * Math.PI) * amt;
  return { lean: 5 + 15 * run, head: -3 - 6 * run, aF: [-s * (26 + 24 * run), 14 + 66 * run], aB: [s * (26 + 24 * run), 14 + 66 * run], lF: leg(ph), lB: leg(ph + 1), lift: run * Math.abs(Math.sin(ph * Math.PI)) * .05 };
}
function bones(p, h) {        // hip at 0,0, facing right
  const d = (o, a, l) => [o[0] + Math.sin(a * R) * l, o[1] + Math.cos(a * R) * l], hip = [0, 0];
  const neck = d(hip, 180 - p.lean, .31 * h), head = d(neck, 180 - p.lean - p.head, .125 * h), sh = [lerp(neck[0], hip[0], .1), lerp(neck[1], hip[1], .1)];
  const arm = a => { const e = d(sh, a[0] + p.lean * .5, .17 * h); return [sh, e, d(e, a[0] + a[1] + p.lean * .5, .165 * h)] };
  const leg = a => { const k = d(hip, a[0], .235 * h), f = d(k, a[0] + a[1], .225 * h); return [hip, k, f, d(f, clamp(a[0] + a[1], -60, 60) * .6 + 88, .06 * h)] };
  return { hip, neck, head, aF: arm(p.aF), aB: arm(p.aB), lF: leg(p.lF), lB: leg(p.lB) };
}
const SKIN = { hero: ['#ffffff', '#b4bacb'], crowd: ['#6d6f8f', '#4b4d68'], shade: ['#5d5278', '#463e5e'], dim: ['#a9a9b2', '#77777f'] };
// x,y = where the lowest foot stands (or the hip when o.free). Returns world positions of hands, feet and head.
function figure(c, p, x, y, h = 420, o = {}) {
  const b = bones(p, h), [near, far] = SKIN[o.skin] || o.skin || SKIN.hero, dir = o.flip ? -1 : 1, w = .062 * h;
  const low = Math.max(...[...b.lF, ...b.lB].map(q => q[1])), oy = (o.free ? y : y - low - w * .5) - (p.lift || 0) * h;
  const at = q => [x + dir * q[0], oy + q[1]], hd = at(b.head);
  if (o.glow) { const m = at([0, -.1 * h]), g = c.createRadialGradient(m[0], m[1], 0, m[0], m[1], h * .8); g.addColorStop(0, `rgba(${o.glowRGB || '255,255,255'},${o.glow})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(m[0] - h, m[1] - h, 2 * h, 2 * h) }
  c.save(); c.translate(x, oy); c.scale(dir, 1); if (o.rot) c.rotate(o.rot * dir); c.globalAlpha *= o.alpha ?? 1; c.lineCap = c.lineJoin = 'round';
  const limb = (pts, col, k = 1) => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.strokeStyle = '#05060a'; c.lineWidth = w * k + h * .018; c.stroke(); c.strokeStyle = col; c.lineWidth = w * k; c.stroke() };
  const seg = (q, col) => { limb([q[1], q[2], ...(q[3] ? [q[3]] : [])], col, .92); limb([q[0], q[1]], col) };      // separate segments leave the thin joint lines
  seg(b.aB, far); seg(b.lB, far); limb([b.hip, b.neck], near, 1.25); seg(b.lF, near);
  const r = .083 * h, g = c.createRadialGradient(b.head[0] - r * .3, b.head[1] - r * .4, r * .2, b.head[0], b.head[1], r * 1.1); g.addColorStop(0, near); g.addColorStop(.7, near); g.addColorStop(1, far);
  c.beginPath(); c.arc(...b.head, r, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = h * .009; c.strokeStyle = '#05060a'; c.stroke();
  if (o.wear) o.wear(c, b, r);                                                            // hats, hoods, blindfolds: drawn in rig space
  seg(b.aF, near); c.restore();
  return { head: hd, top: [hd[0], hd[1] - r], handF: at(b.aF[2]), handB: at(b.aB[2]), footF: at(b.lF[3]), footB: at(b.lB[3]), hip: at(b.hip) };
}

/* ---------- world ---------- */
let bdFrame = -1, bdCall = 0; const bdCache = [];
function backdrop(c, t, o = {}) {          // drawn once per frame and reused by the motion-blur passes: it is the slowest layer and barely moves
  const i = bdCall++, e = bdCache[i] ||= { cv: new OffscreenCanvas(W, H), f: -1 };
  if (e.f !== bdFrame || bdFrame < 0) { paintBackdrop(e.cv.getContext('2d'), t, o); e.f = bdFrame } c.drawImage(e.cv, 0, 0);
}
function paintBackdrop(c, t, o) {          // screen space: dark gradient, soft pillars that slide slower than the world
  const g = c.createLinearGradient(0, 0, 0, H); (o.sky || ['#04060c', '#0b0e18', '#14161f']).forEach((s, i, a) => g.addColorStop(i / (a.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (o.pillars === 0) return;
  for (let L = 0; L < 2; L++) { const par = [.05, .12][L], sp = [210, 330][L], off = (o.x ?? cam.x * cam.z) * par, n0 = Math.floor(off / sp) - 1;
    for (let i = n0; i < n0 + W / sp + 3; i++) { const w = sp * (.35 + .4 * rnd(i, L)), x = i * sp - off + rnd(i, 9) * 60, k = c.createLinearGradient(x, 0, x + w, 0), a = (.10 + .09 * L) * (o.pillars ?? 1);
      k.addColorStop(0, 'rgba(120,115,150,0)'); k.addColorStop(.25, `rgba(120,115,150,${a})`); k.addColorStop(.8, `rgba(40,42,62,${a})`); k.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = k; c.fillRect(x, 0, w, H) } }
}
function slab(c, x, y, w, h, o = {}) {     // block with a lit top plane, brick hints and one bright edge
  const d = o.depth ?? 70, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, o.front || '#23252f'); g.addColorStop(1, '#090a10'); c.fillStyle = g; c.fillRect(x, y, w, h);
  const k = c.createLinearGradient(0, y - d * .5, 0, y + d * .5); k.addColorStop(0, '#34364a'); k.addColorStop(1, o.top || '#5a5b72'); c.fillStyle = k; c.fillRect(x, y - d * .5, w, d);
  c.fillStyle = o.edge || '#a7a8c4'; c.fillRect(x, y + d * .5, w, Math.max(2, 2 / cam.z));
}
function stairs(c, x, y, n, run = 92, rise = 62, o = {}) {   // climbs to the right; tread i has its top at [x+i*run, y-(i+1)*rise]
  for (let i = n - 1; i >= 0; i--) { const X = x + i * run, Y = y - (i + 1) * rise, g = c.createLinearGradient(X, Y, X, Y + 420); g.addColorStop(0, '#4a4757'); g.addColorStop(1, '#0c0d14'); c.fillStyle = g; c.fillRect(X, Y, run + 1, o.drop || 1600);
    c.fillStyle = o.tread || '#78738a'; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + run, Y); c.lineTo(X + run + 30, Y - 34); c.lineTo(X + 30, Y - 34); c.fill(); c.fillStyle = o.rim || '#d8c49a'; c.fillRect(X, Y - 2, run, 4) }
}
function rays(c, x, y, a, o = {}) {        // light from a point, additive
  if (a <= 0) return; c.save(); c.globalCompositeOperation = 'lighter'; const L = o.len || 1500, rgb = o.rgb || '255,232,190';
  const g = c.createRadialGradient(x, y, 0, x, y, L); g.addColorStop(0, `rgba(${rgb},${.85 * a})`); g.addColorStop(.25, `rgba(${rgb},${.28 * a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - L, y - L, 2 * L, 2 * L);
  for (let i = 0; i < 14; i++) { const q = i / 14 * TAU + (o.spin || 0) + rnd(i) * .3, w = .03 + .05 * rnd(i, 2); c.fillStyle = `rgba(${rgb},${.07 * a})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(q - w) * L, y + Math.sin(q - w) * L); c.lineTo(x + Math.cos(q + w) * L, y + Math.sin(q + w) * L); c.fill() } c.restore();
}

/* ---------- impacts: pass age = t - hitTime ---------- */
function burst(c, x, y, age, s = 1, rgb = '255,250,235', seed = 1) {
  if (age < 0 || age > .8) return; c.save(); c.translate(x, y); c.scale(s, s); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  const f = clamp(1 - age / .2), g = c.createRadialGradient(0, 0, 0, 0, 0, 190); g.addColorStop(0, `rgba(${rgb},${f})`); g.addColorStop(.2, `rgba(${rgb},${.5 * f})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-190, -190, 380, 380);
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + rnd(i, seed) * .4, L = 90 + 170 * rnd(i, seed + 1), u = ramp(age, 0, .24, 'out'), v = ramp(age, .05, .3, 'out'); if (v >= 1) break; c.strokeStyle = `rgba(${rgb},${1 - v * .6})`; c.lineWidth = 9 * (1 - v); c.beginPath(); c.moveTo(Math.cos(a) * L * v, Math.sin(a) * L * v); c.lineTo(Math.cos(a) * L * u, Math.sin(a) * L * u); c.stroke() }
  const r = ramp(age, 0, .5, 'out'); c.strokeStyle = `rgba(${rgb},${.55 * (1 - r)})`; c.lineWidth = 10 * (1 - r) + 1; c.beginPath(); c.arc(0, 0, 300 * r, 0, TAU); c.stroke(); c.restore();
}
function debris(c, x, y, age, o = {}) {    // chips with gravity
  const life = o.life || 1.3; if (age < 0 || age > life) return; const s = o.s || 1; c.save();
  for (let i = 0; i < (o.n || 22); i++) { const a = lerp(o.a0 ?? -170, o.a1 ?? -10, rnd(i, o.seed || 5)) * R, v = (300 + 700 * rnd(i, 6)) * s, z = (5 + 15 * rnd(i, 7)) * s, px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 900 * s * age * age;
    c.save(); c.globalAlpha = 1 - (age / life) ** 2; c.translate(px, py); c.rotate(age * (rnd(i, 8) - .5) * 22); c.fillStyle = o.color || (rnd(i, 3) > .5 ? '#c9c8d8' : '#6e6d84'); c.fillRect(-z / 2, -z / 3, z, z * .66); c.restore() } c.restore();
}
function dust(c, x, y, age, s = 1, rgb = '150,150,175') {
  if (age < 0 || age > 1.2) return; for (let i = 0; i < 9; i++) { const u = ramp(age, 0, 1.2, 'out'), d = (rnd(i) - .5) * 2, X = x + d * 190 * s * u, Y = y - 50 * s * u * rnd(i, 2), r = (25 + 75 * u) * s * (.6 + rnd(i, 3)), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${rgb},${.28 * (1 - u)})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r) }
}

/* ---------- screen-space finish ---------- */
function label(c, text, pt, o = {}) {      // small, bold, tracked capitals floating over the head; stays readable at any zoom
  const [x, y] = o.screen ? pt : toScreen(...pt), s = o.size || 34; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = o.alpha ?? 1; c.font = `600 ${s}px Inter, Montserrat, Arial, sans-serif`; c.letterSpacing = s * .07 + 'px'; c.textAlign = 'center';
  const w = c.measureText(text).width / 2 + 24, X = o.free ? x : clamp(x, w + 20, W - w - 20), Y = y - (o.up ?? 34); c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = s * .2; c.strokeText(text, X, Y); c.fillStyle = o.color || '#fff'; if (o.glow) { c.shadowColor = o.color || '#fff'; c.shadowBlur = o.glow } c.fillText(text, X, Y); c.restore();
}
function embers(c, t, n = 40, rgb = '190,190,220') { for (let i = 0; i < n; i++) { const v = 12 + 30 * rnd(i, 1), x = ((rnd(i) * W + noise(t * .2 + i, 2) * 50 - cam.x * cam.z * .2 * rnd(i, 4)) % W + W) % W, y = ((rnd(i, 3) * H - t * v) % H + H) % H; c.fillStyle = `rgba(${rgb},${.12 + .35 * rnd(i, 5) * (.5 + .5 * Math.sin(t * 2 + i))})`; c.beginPath(); c.arc(x, y, 1 + 2 * rnd(i, 6), 0, TAU); c.fill() } }
function rain(c, t, n = 130, a = .3) { c.strokeStyle = `rgba(190,195,215,${a})`; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < n; i++) { const L = 30 + 60 * rnd(i, 1), y = ((rnd(i, 2) * H + t * (1500 + 900 * rnd(i, 3))) % (H + 200)) - 100, x = ((rnd(i) * W * 1.3 - y * .22) % (W * 1.2) + W * 1.2) % (W * 1.2); c.moveTo(x, y); c.lineTo(x - L * .22, y + L) } c.stroke() }
function vignette(c, a = .75) { const g = c.createRadialGradient(W / 2, H * .47, H * .22, W / 2, H * .47, H * .66); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H) }
let grainTile; function grain(c, f) { if (!grainTile) { grainTile = new OffscreenCanvas(256, 256); const g = grainTile.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = rnd(i, 3) * 255; d.data.set([v, v, v, 13], i * 4) } g.putImageData(d, 0, 0) } const ox = rnd(f, 1) * 256 | 0, oy = rnd(f, 2) * 256 | 0; for (let x = -ox; x < W; x += 256) for (let y = -oy; y < H; y += 256) c.drawImage(grainTile, x, y) }
const world = (c, fn) => { c.save(); fn(); c.restore() };

/* ---------- frame ----------
 A scene file sets window.SHOTS = { shotId(c, t, shot) {...} }. Shots cut hard on the beat; the last one fades out. */
const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const C = cv.getContext('2d');
const acc = document.createElement('canvas'); acc.width = W; acc.height = H; const A = acc.getContext('2d');
function drawAt(t, shot) { bdCall = 0; C.setTransform(1, 0, 0, 1, 0, 0); C.globalAlpha = 1; C.globalCompositeOperation = 'source-over'; C.fillStyle = '#000'; C.fillRect(0, 0, W, H); C.save(); window.SHOTS[shot.id](C, t, shot); C.restore(); C.setTransform(1, 0, 0, 1, 0, 0) }
window.frame = (f, sub = 8) => {
  const T = window.T, fps = T.fps, shot = T.shots.find(s => f < s.f1) || T.shots.at(-1);
  bdFrame = f; bdCache.forEach(e => e.f = -1);
  for (let k = 0; k < sub; k++) {          // averaged sub-frames = real motion blur, the smear on every fast move. Never reaches past the cut.
    drawAt(Math.min((f + k / sub * .6) / fps, shot.end - 1e-4), shot); A.globalAlpha = 1 / (k + 1); A.drawImage(cv, 0, 0) }
  A.globalAlpha = 1; vignette(A, window.VIGNETTE ?? .7); grain(A, f);
  if (T.handle) { A.globalAlpha = .28; A.font = '24px "JetBrains Mono", Menlo, "DejaVu Sans Mono", monospace'; A.textAlign = 'center'; A.fillStyle = '#fff'; A.fillText(T.handle, W / 2, 1540); A.globalAlpha = 1 }
  const out = ramp(f / fps, T.duration - 1, T.duration - .1, 'lin'); if (out > 0) { A.fillStyle = `rgba(0,0,0,${out})`; A.fillRect(0, 0, W, H) }
  return acc.toDataURL('image/jpeg', .93).split(',')[1];
};
