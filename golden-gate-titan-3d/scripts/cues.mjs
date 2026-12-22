// Writes cues.json: every moment the sound has to hit, in seconds, read from the same clock and bake as the picture.
import fs from 'node:fs';
import { FPS, SECONDS, CONTACT, STEPS, camera, drive } from '../src/film/timeline.js';
import { SNAP, hop } from '../src/shared/deck.js';
import { traffic } from '../src/scene/traffic.js';
const ROOT = new URL('../', import.meta.url), J = JSON.parse(fs.readFileSync(new URL('public/sim/bridge.json', ROOT))), r = (v) => +v.toFixed(3), cues = [];
const add = (t, type, extra = {}) => cues.push({ t: r(t), type, ...extra });
add(0, 'fade-in', { until: 0.9 }); add(0, 'in-car', { until: 8.6, layers: ['muffled engines', 'wipers', 'distant horns'] });
for (let t = 0.8; t < 8.6; t += 1.6) add(t, 'wiper-turn');
let moving = false; for (let t = 0; t <= 7.3; t += 1 / FPS) { const m = (drive(t).z - drive(t + 1 / FPS).z) * FPS > 0.25; if (m !== moving) add(t, m ? 'car-pulls-away' : 'car-brakes'); moving = m; }
add(7.3, 'hands-leave-wheel'); add(8.4, 'door-frame', { note: 'muffled to open air' }); add(8.6, 'outside', { layers: ['wind', 'clearer traffic'] }); add(8.95, 'shoes-on-road'); add(9.4, 'shoes-on-road');
STEPS.filter(([t]) => t < CONTACT).forEach(([t, a]) => add(t, 'titan-footstep', { level: a }));
add(20, 'foot-lifts'); add(22, 'near-silence', { until: CONTACT }); add(22.0, 'foot-falls'); add(CONTACT, 'impact', { frame: Math.round(CONTACT * FPS) });
for (const s of [-1, 1]) add(SNAP[s], 'main-cable-snaps', { side: s < 0 ? 'left' : 'right' });
traffic().filter((c) => !c.behind).forEach((c, i) => { let up = 0; for (let t = CONTACT; t < CONTACT + 0.9; t += 0.004) { const y = hop(i, c.x, c.b, t).y; if (up && y < 1e-4) { const e = camera(t).eye, d = Math.hypot(c.x - e[0], c.b - e[2]); if (d < 30) add(t, 'car-lands', { x: c.x, z: c.b }); break; } if (y > 0.01) up = 1; } });
const hits = [...J.hits].filter((h) => Array.isArray(h) || h.t !== undefined);
add(24.2, 'far-cars-slide'); add(24.5, 'deck-ahead-drops'); add(25.2, 'yellow-car-tips'); add(25.9, 'yellow-car-falls'); add(26.0, 'our-deck-goes', { layers: ['rushing wind'] }); add(27.2, 'fade-out', { until: 27.6 }); add(27.6, 'cut-to-black');
cues.sort((a, b) => a.t - b.t);
fs.writeFileSync(new URL('cues.json', ROOT), JSON.stringify({ fps: FPS, seconds: SECONDS, cues, hits }, null, 0).replace(/\},\{/g, '},\n{'));
console.log(cues.length, 'cues,', hits.length, 'hits', JSON.stringify(hits.slice(0, 2)));
