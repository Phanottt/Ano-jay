// Writes cues.json: every moment the sound has to hit, in seconds, read from the same clock and bake as the picture.
import fs from 'node:fs';
import { FPS, SECONDS, CONTACT, STEPS, camera } from '../src/film/timeline.js';
import { THUDS, WIPE, footfalls } from '../src/film/car.js';
import { SNAP, hop } from '../src/shared/deck.js';
import { traffic } from '../src/scene/traffic.js';
import { JETS, MISSILES, CRIES, SPLASHES, jetAt } from '../src/film/strike.js';
const ROOT = new URL('../', import.meta.url), J = JSON.parse(fs.readFileSync(new URL('public/sim/bridge.json', ROOT))), r = (v) => +v.toFixed(3), cues = [];
const add = (t, type, extra = {}) => cues.push({ t: r(t), type, ...extra });
add(0, 'fade-in', { until: 0.9 }); add(0, 'in-car', { until: 5.7, layers: ['muffled engine', 'rain on the roof', 'wipers', 'distant horns'] }); add(0, 'radio', { until: 3.95, note: 'quiet' });
for (let t = 0; t < 6.4; t += WIPE / 2) add(t, 'wiper-turn', { side: Math.round(t / (WIPE / 2)) % 2 ? 'up' : 'down' });
add(1.75, 'car-brakes'); add(3.0, 'car-stops'); THUDS.forEach(([t, a], i) => add(t, 'distant-thud', { level: a, rattle: t < 5.7, note: i < 2 ? 'felt through the car' : 'outside, small' }));
add(3.95, 'radio-static', { until: 6.4 }); add(5.05, 'hand-leaves-wheel'); add(5.48, 'hand-on-latch'); add(5.62, 'latch-pulled'); add(5.70, 'door-opens', { until: 6.55, note: 'outside sound gets loud and wide' }); add(5.92, 'hand-pushes-door'); add(6.1, 'outside', { layers: ['wind', 'rain on asphalt', 'clearer traffic'] }); add(6.74, 'door-swings-back', { until: 7.55 });
footfalls().forEach((t) => add(t, 'shoes-on-road'));
traffic().filter((c) => c.alarm).forEach((c) => add(c.alarm, 'car-alarm', { x: c.x, z: c.b, flashes: 1.45 }));
[[10.0, 0.2], [11.6, 0.3], ...STEPS.filter(([t]) => t < CONTACT)].forEach(([t, a]) => add(t + 0.3, 'steel-creaks', { level: a }));
STEPS.filter(([t]) => t < CONTACT).forEach(([t, a]) => add(t, 'titan-footstep', { level: a }));
add(20, 'foot-lifts'); add(22, 'near-silence', { until: CONTACT }); add(22.0, 'foot-falls'); add(CONTACT, 'impact', { frame: Math.round(CONTACT * FPS) });
for (const s of [-1, 1]) add(SNAP[s], 'main-cable-snaps', { side: s < 0 ? 'left' : 'right' });
traffic().filter((c) => !c.behind).forEach((c, i) => { let up = 0; for (let t = CONTACT; t < CONTACT + 0.9; t += 0.004) { const y = hop(i, c.x, c.b, t).y; if (up && y < 1e-4) { const e = camera(t).eye, d = Math.hypot(c.x - e[0], c.b - e[2]); if (d < 30) add(t, 'car-lands', { x: c.x, z: c.b }); break; } if (y > 0.01) up = 1; } });
const hits = [...J.hits].filter((h) => Array.isArray(h) || h.t !== undefined);
add(24.2, 'far-cars-slide'); add(24.5, 'deck-ahead-drops'); add(25.2, 'yellow-car-tips'); add(25.9, 'yellow-car-falls'); add(26.0, 'our-deck-goes', { layers: ['rushing wind'] }); add(27.2, 'fade-out', { until: 27.6 }); add(27.6, 'cut-to-black');
for (const i of [0, 2, 4]) { let best = 1e9, bt = 0; for (let t = JETS[i].from; t < JETS[i].to; t += 0.02) { const p = jetAt(i, t).p, e = camera(t).eye, d = Math.hypot(...p.map((v, k) => v - e[k])); if (d < best) { best = d; bt = t; } } add(bt, 'jets-pass', { from: JETS[i].from, until: JETS[i + 1].to, distance: Math.round(best) }); }
MISSILES.forEach((m) => { add(m.t0, 'missile-launch', { until: m.t1 }); add(m.t1, 'missile-hit'); }); CRIES.forEach(([t, d, a]) => add(t, 'titan-cry', { until: t + d, level: a })); SPLASHES.forEach((e) => add(e.t, 'splash', { level: e.big ? 1 : +(e.H / 44).toFixed(2) }));
for (let i = 16; i > 0; i--) add(CONTACT - i, 'clock-tick', { left: i });
cues.sort((a, b) => a.t - b.t);
fs.writeFileSync(new URL('cues.json', ROOT), JSON.stringify({ fps: FPS, seconds: SECONDS, cues, hits }, null, 0).replace(/\},\{/g, '},\n{'));
console.log(cues.length, 'cues,', hits.length, 'hits', JSON.stringify(hits.slice(0, 2)));
