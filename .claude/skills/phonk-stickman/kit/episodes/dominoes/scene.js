// "Small steps": a complete example of the style. Copy the patterns, not the idea.
const shotById = id => T.shots.find(s => s.id === id), chain = shotById('chain'), brk = shotById('break');
const HT = 420, WALL = 4200, N = chain.beats, H0 = 95, GROW = (3300 / H0) ** (1 / (N - 1));
const b0 = T.beats.findIndex(b => Math.abs(b - chain.start) < .02), tk = k => T.beats[b0 + k] ?? chain.end;  // domino k is struck on beat k
const D = []; { let x = 190; for (let k = 0; k < N; k++) { const h = H0 * GROW ** k, w = h * .17; D.push({ x, w, h }); x += w + h * .5 } } const WX = D.at(-1).x + D.at(-1).w + D.at(-1).h * .5;
const DAYS = k => Math.round(365 ** (k / (N - 1)));
function angles(t) {                       // back to front: each domino falls freely until it leans on the next one
  const a = []; for (let k = N - 1; k >= 0; k--) { const d = D[k], gap = (k < N - 1 ? D[k + 1].x : WX) - d.x - d.w, u = (t - tk(k)) / (tk(k + 1) - tk(k)); let th = u <= 0 ? 0 : Math.asin(gap / d.h) * u * u, max = Math.asin(gap / d.h);
    if (k < N - 1) { const n = D[k + 1], f = a[k + 1], L = [n.x + n.w - n.w * Math.cos(f), n.w * Math.sin(f)]; let lo = 0, hi = 1.5; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, p = [d.x + d.w + d.h * Math.sin(m), d.h * Math.cos(m)]; (p[0] - L[0]) * Math.cos(f) - (p[1] - L[1]) * Math.sin(f) > 0 ? hi = m : lo = m } max = lo }
    a[k] = Math.min(th, max) } return a }
function dominoes(c, t) { const a = angles(t); D.forEach((d, k) => { c.save(); c.translate(d.x + d.w, 0); c.rotate(a[k]); const lit = clamp(1 - (t - tk(k)) / .5) * (t >= tk(k)), dp = d.w * .55;
    c.fillStyle = '#8d8fab'; c.beginPath(); c.moveTo(-d.w, -d.h); c.lineTo(-d.w + dp, -d.h - dp * .6); c.lineTo(dp, -d.h - dp * .6); c.lineTo(0, -d.h); c.fill(); c.fillStyle = '#3c3d52'; c.beginPath(); c.moveTo(0, -d.h); c.lineTo(dp, -d.h - dp * .6); c.lineTo(dp, -dp * .6); c.lineTo(0, 0); c.fill();
    const g = c.createLinearGradient(-d.w, -d.h, 0, 0); g.addColorStop(0, '#e9eaf4'); g.addColorStop(1, '#83859e'); c.fillStyle = g; c.fillRect(-d.w, -d.h, d.w, d.h); c.strokeStyle = '#05060a'; c.lineWidth = d.h * .012; c.strokeRect(-d.w, -d.h, d.w, d.h); c.fillStyle = '#1a1b26'; for (const y of [.2, .35, .7]) { c.beginPath(); c.arc(-d.w / 2, -d.h * y, d.w * .13, 0, TAU); c.fill() } c.fillRect(-d.w * .85, -d.h * .505, d.w * .7, d.h * .01);
    if (lit) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,214,140,${.5 * lit})`; c.fillRect(-d.w, -d.h, d.w, d.h) } c.restore() }) }
function ground(c) { slab(c, cam.x - 1400 / cam.z, 0, 2800 / cam.z, 2600 / cam.z, { depth: 60 / cam.z ** .7 }) }
function wall(c, crack = 0) { const g = c.createLinearGradient(WX, 0, WX + 900, 0); g.addColorStop(0, '#3a3c50'); g.addColorStop(1, '#12131c'); c.fillStyle = g; c.fillRect(WX, -WALL, 2200, WALL); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 7;
  for (let y = 0; y < WALL; y += 150) { c.beginPath(); c.moveTo(WX, -y); c.lineTo(WX + 2200, -y); c.stroke(); for (let x = (y / 150 % 2) * 160; x < 2200; x += 320) { c.beginPath(); c.moveTo(WX + x, -y); c.lineTo(WX + x, -y - 150); c.stroke() } } c.fillStyle = '#b9bad2'; c.fillRect(WX - 4, -WALL, 10, WALL);
  if (crack > 0) for (let i = 0; i < 11; i++) { let x = WX, y = -2700, a = (i / 10 - .5) * 2.9; const pts = [[x, y]]; for (let j = 0; j < 16 * crack; j++) { a += (rnd(j, i) - .5) * .9; x = Math.max(WX, x + Math.cos(a) * 130); y += Math.sin(a) * 130; pts.push([x, y]) } for (const [w, s] of [[46, 'rgba(255,205,130,.18)'], [13, '#fff0cf']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(...p) : c.moveTo(...p)); c.stroke() } } }
window.SHOTS = {
  wall(c, t, s) {
    const [h1, h2] = s.hits.map(h => h.t), x = WX - 172;
    const back = ramp(t, h2, h2 + .5, 'out') * 130, k = { x: WX - 110, y: -470, z: lerp(.92, 1.06, ramp(t, 0, s.end, 'lin')) }, hits = [{ t: h1, power: .7 }, { t: h2, power: 1.1 }];
    backdrop(c, t); world(c, () => { camera(c, t, k, hits); ground(c); wall(c);
      const p = t < (h1 + h2) / 2 ? strike(t, h1) : t < h2 + .1 ? strike(t, h2) : pose(t, [[h2 + .1, P.punch], [h2 + .3, P.fall, 'out'], [h2 + .9, P.slump]]);
      const j = figure(c, p, x - back, 0, HT, { glow: .16 }); for (const h of [h1, h2]) { burst(c, WX, -305, t - h, .9); debris(c, WX, -305, t - h, { a0: 110, a1: 250, n: 9, s: .6 }) } dust(c, x - back, 0, t - h2 - .25, .8);
      label(c, 'YOU', j.top) });
    label(c, 'IMPOSSIBLE', [800, 420], { screen: 1, size: 46, up: 0 }); embers(c, t);
  },
  tiny(c, t, s) {
    const a = s.start, k0 = chain.start, stop = D[0].x - 168, arr = lerp(a, k0, .52), d = beats()[1] - beats()[0], z = lerp(.95, 1.5, ramp(t, a + .3, k0)), x = lerp(stop - 560, stop, ramp(t, a, arr, 'lin'));
    backdrop(c, t, { x: 200 * t }); world(c, () => { camera(c, t, { x: lerp(-180, 90, ramp(t, a, k0)), y: lerp(-330, -215, ramp(t, a, k0)), z }); ground(c); dominoes(c, t);
      const p = t < arr ? walk(beatPos(t)) : pose(t, [[arr, walk(Math.round(beatPos(arr)))], [arr + .35, P.slump], [k0 - .45, P.slump], [k0 - .1, { ...P.kickUp, lF: [-28, -62] }, 'out'], [k0, P.toePoke, 'in']]);
      const j = figure(c, p, x, 0, HT, { glow: .14 }); label(c, 'YOU', j.top); label(c, 'DAY 1', [D[0].x + 8, -H0], { alpha: ramp(t, arr, arr + .3), color: '#ffd68c' }) }); embers(c, t);
  },
  chain(c, t, s) {
    const u = clamp(beatPos(t) - b0, 0, N), lead = Math.min(N - 1, u + .25), h = H0 * GROW ** lead, i = Math.min(N - 2, Math.floor(lead)), x = lerp(D[i].x, D[i + 1].x, lead - i), z = Math.min(1.5, 620 / h), hits = D.map((_, k) => ({ t: tk(k), power: k ? .35 + .5 * k / N : 1.2 }));
    backdrop(c, t, { x: u * 420 }); world(c, () => { camera(c, t, { x: lerp(90, x + h * .3, ramp(u, 0, 2.5)), y: lerp(-215, -h * .62, ramp(u, 0, 2.5)), z }, hits); ground(c); if (u > N - 6) wall(c); dominoes(c, t);
      figure(c, pose(t, [[s.start, P.toePoke], [s.start + .14, P.toePoke], [s.start + .6, P.stand]]), D[0].x - 168, 0, HT, { glow: .14 });
      D.forEach((d, k) => { const p = k ? [d.x, -D[k - 1].h * .8] : [d.x, -45]; burst(c, ...p, t - tk(k), (k ? d.h / 480 : .7), '255,225,165', k); debris(c, ...p, t - tk(k), { s: d.h / 480, n: 10, seed: k }); if (k > 2) dust(c, d.x + d.h * .5, 0, t - tk(k + 1), d.h / 420) });
      const k = Math.min(N - 1, Math.floor(u)), d = D[k]; label(c, 'DAY ' + DAYS(k), [d.x + d.w / 2, -d.h], { size: 40 + 14 * pulse(t), color: '#ffd68c', up: 60 }) }); embers(c, t);
  },
  break(c, t, s) {
    const [a, b, e] = s.hits.map(h => h.t), sh = t - e, hits = [{ t: a, power: 1.6 }, { t: b, power: 1 }, { t: e, power: 2.4 }], cr = .4 * ramp(t, a, a + .15, 'out') + .6 * ramp(t, b, b + .2, 'out'), cx = WX + 620;
    backdrop(c, t, { x: 6700, sky: sh > 0 ? ['#3b2c22', '#4a3a2e', '#1d1a1c'] : undefined });
    world(c, () => { camera(c, t, { x: WX - 60 + 260 * ramp(t, e, s.end), y: -1750, z: .2 * lerp(1, 1.12, ramp(t, a, e, 'lin')) }, hits); if (sh > 0) rays(c, cx, -1500, ramp(sh, 0, .4, 'out') * .8, { len: 5200, spin: t * .05 }); ground(c);
      if (sh < 0) wall(c, cr); dominoes(c, t); burst(c, WX, -2700, t - a, 6.5); burst(c, WX, -2400, t - b, 4);
      if (sh > 0) { for (let i = 0; i < 90; i++) { const gx = i % 9, gy = Math.floor(i / 9), x0 = WX + gx * 240, y0 = -gy * 420 - 210, v = 500 + 1500 * rnd(i, 1), dl = .05 * gx * rnd(i, 4), q = Math.max(0, sh - dl), y = Math.min(-60 * rnd(i, 6), y0 - 500 * rnd(i, 2) * q + 2600 * q * q), land = y > -61; const x = x0 + v * (land ? Math.sqrt(-y0 / 2600) + .2 : q) * .7; c.save(); c.translate(x, y); c.rotate((rnd(i, 3) - .5) * 5 * Math.min(q, 1)); c.fillStyle = ['#34364a', '#272938', '#45475e'][i % 3]; c.fillRect(-120, -190, 240 * (.5 + .5 * rnd(i, 7)), 380 * (.4 + .6 * rnd(i, 8))); c.restore() } burst(c, WX + 300, -1900, sh, 12, '255,235,200'); dust(c, WX + 500, 0, sh - .3, 8, '190,170,150') } });
    label(c, 'IMPOSSIBLE', [800, 420], { screen: 1, size: 46, up: 0, alpha: 1 - ramp(sh, 0, .15) }); embers(c, t, 70, '255,220,170');
  },
  through(c, t, s) {
    const ph = beatPos(t), x = (ph - beatPos(s.start)) * 105, u = ramp(t, s.start, s.end, 'lin');
    backdrop(c, t, { x: 300 * u, sky: ['#2a2130', '#5b4338', '#2a2224'] }); world(c, () => { camera(c, t, { x: 330 + x * .45, y: -400, z: lerp(1.15, .8, ease.io(u)) }); rays(c, 1150, -420, .9 + .1 * pulse(t), { len: 1900, spin: t * .04 }); ground(c);
      for (let i = 0; i < 16; i++) { const X = -500 + i * 120 + 60 * rnd(i), S = 30 + 70 * rnd(i, 2); c.save(); c.translate(X, 8); c.rotate((rnd(i, 3) - .5)); c.fillStyle = '#20212c'; c.fillRect(-S / 2, -S * .7, S, S); c.fillStyle = 'rgba(255,222,170,.5)'; c.fillRect(S / 2 - 4, -S * .7, 4, S); c.restore() }
      const j = figure(c, walk(ph), x, 0, HT, { glow: .25, glowRGB: '255,230,190' }); label(c, 'YOU', j.top) }); embers(c, t, 70, '255,220,170');
  },
};
