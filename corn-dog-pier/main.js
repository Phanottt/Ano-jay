import * as T from 'three';
import { B, at, box, tube, poly, blob, pic, rnd, pick, meshes, setRects, shade } from './kit.js';
import * as P from './props.js';
const PI = Math.PI, cap = window.__cap, SEA = -7, FOG = '#bcd9e4';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
// ---------- coast: beach by the pier, green bluff curling out left, lighthouse point right
const shore = x => x < 0 ? -32 - 190 * (1 - Math.exp(-x * x / 79000)) - 12 * sm(-170, -215, x) * ns(x * .03, 3) : -32 + 48 * sm(15, 130, x) - 100 * sm(178, 222, x) + 110 * sm(282, 330, x);
const LH = [246, -18];
function ground(x, z) {
  const d = (z - shore(x)) / Math.hypot(1, (shore(x + 2) - shore(x - 2)) / 4) + 4 * (ns(x * .06, z * .06) - .5);
  let y = d < 0 ? Math.max(-20, SEA + .1 * d) : SEA + 6.7 * sm(-8, 44, d) - .05;
  const n = ns(x * .05, z * .05), cl = Math.max(sm(-135, -165, x), sm(190, 205, x) * sm(305, 290, x));
  if (d > 0) y += cl * sm(x > 0 ? 3 : 16, x > 0 ? 14 : 30, d) * (x > 0 ? 9 : 13) * (.8 + .4 * n);
  y += sm(62, 92, x) * sm(190, 160, x) * sm(66, 84, z + 8 * n) * (17 + 7 * n);               // ochre bluff behind town
  const hill = sm(150, 300, z + Math.abs(x) * .25) * (20 + 26 * ns(x * .012 + 5, z * .012)); return y + hill * (Math.abs(x) < 12 ? sm(200, 300, z) : 1);
}
const canvasTex = (w, h, fn, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// soft brush grime, multiplies painted colours
const grime = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#f1efea'; g.fillRect(0, 0, w, h); const R = rnd; for (let i = 0; i < 1500; i++) { const x = R(w), y = R(h), l = R(10, 90), t = R(1, 7), a = R(.02, .085); g.fillStyle = (R() < .6 ? 'rgba(92,72,50,' : 'rgba(255,255,250,') + a + ')'; for (const dx of [0, -w]) for (const dy of [0, -h]) g.fillRect(x + dx, y + dy, t, l); } for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${R() < .5 ? '60,48,36' : '255,255,255'},${R(.05, .16)})`; g.fillRect(R(w), R(h), R(1, 3), R(1, 3)); } });
const sandT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#eeeae4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${rnd() < .55 ? '90,70,48' : '255,255,250'},${rnd(.04, .16)})`; const s = rnd(1, 4); g.fillRect(rnd(w), rnd(h), s * rnd(1, 2), s); } });
const blobT = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 63); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.36)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }, false);

const TL = new T.TextureLoader(), load = async (f, mir) => { const t = await TL.loadAsync('tex/' + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.wrapT = mir ? T.MirroredRepeatWrapping : T.RepeatWrapping; return t; };

function build() {
  const Z0 = 8, Z1 = -196;
  // ---------- decks: [x0,x1,zSea,zShore]
  const D = [[-15.5, -4.5, -145, Z0], [-27, -4.5, Z1, -145], [4.5, 10.5, -95, Z0], [4.5, 15, -145, -95], [4.5, 24, Z1, -145], [-4.5, 4.5, Z1, -176]];
  for (const [a, b, c, d] of D) for (let z = c; z < d; z += 17) { const e = Math.min(d, z + 17), k = pick(['#fff', '#fbf4ea', '#f4f0ea']); poly('deck', k, [[a, 0, e], [b, 0, e], [b, 0, z], [a, 0, z]], [[a/6.4, -e/6.4], [b/6.4, -e/6.4], [b/6.4, -z/6.4], [a/6.4, -z/6.4]]); poly('c', '#6a5038', [[a, -.3, z], [b, -.3, z], [b, -.3, e], [a, -.3, e]]); }
  // uneven plank ends at the kerb and outer edge
  const ends = (x, s, a, b) => { for (let z = a; z < b; z += .457) { const o = rnd(.02, .16); box('wood', pick(['#fff3e2', '#f0dcc4', '#ffffff', '#e2c8aa']), x + s * o / 2, -.14, z + .23, o + .1, .27, .44); } };
  ends(-4.5, 1, -176, Z0); ends(4.5, -1, -176, Z0); ends(10.5, 1, -95, Z0); ends(15, 1, -145, -95); ends(24, 1, Z1, -145); ends(-15.5, -1, -145, Z0); ends(-27, -1, Z1, -145);
  for (let z = Z1; z < 150; z += 9) { const e = Math.min(z + 9, 150); poly('road', '#fff', [[-4.6, -.22, e], [4.6, -.22, e], [4.6, -.22, z], [-4.6, -.22, z]], [[.0, -e/9], [1, -e/9], [1, -z/9], [0, -z/9]]); }
  box('c', '#5d4a38', 0, -.5, (Z0 + Z1)/2, 9, .5, Z0 - Z1, { skip: [4] });
  // ---------- railing in the peeling white timber
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.6), a = Math.atan2(x1 - x0, z1 - z0); at(x0, 0, z0, a, () => { for (let i = 0; i <= n; i++) { const z = i * L/n; box('rail', '#fff', 0, .55, z, .13, 1.2, .13); box('rail', '#f4f4f0', 0, 1.18, z, .19, .07, .19); } for (let i = 0; i < n; i++) { const z = (i + .5) * L/n; box('rail', '#fff', 0, 1.06, z, .07, .13, L/n); box('rail', '#fff', 0, .7, z, .06, .11, L/n); box('rail', '#fff', 0, .34, z, .06, .11, L/n); } }); };
  rail(10.3, Z0, 10.3, -95); rail(10.3, -94.8, 14.8, -94.8); rail(14.8, -95, 14.8, -145); rail(14.8, -144.8, 23.8, -144.8); rail(23.8, -145, 23.8, Z1 + .2); rail(23.8, Z1 + .2, -26.8, Z1 + .2); rail(-26.8, Z1 + .2, -26.8, -145); rail(-26.8, -145.2, -15.3, -145.2); rail(-15.3, -145, -15.3, Z0);
  // ---------- piles
  for (let z = -2; z > Z1; z -= 7) { const xs = z < -145 ? [-26, -19, -12, -4.5, 4.5, 11, 17, 23] : z < -95 ? [-14.6, -8, -2, 4.5, 9, 14] : [-14.6, -8, -2, 4, 9.6]; box('wood', '#7a604a', (xs[0] + xs.at(-1))/2, -.95, z, xs.at(-1) - xs[0] + 1, .5, .4); xs.forEach((x, i) => { const g = Math.max(-16, ground(x, z)) - 1; tube('wood', '#8a6e56', [x, -.5, z], [x, SEA + .9, z], .27, .29, 8); tube('wood', '#4c4238', [x, SEA + .9, z], [x, g, z], .29, .31, 8); if (i % 2 && ground(x, z) < -4) tube('wood', '#6f5743', [x, -1.2, z], [xs[i - 1], -5.4, z], .1, .1, 4); }); }
  for (const x of [-15.2, 10.2]) box('wood', '#8a6a50', x, -.5, (x < 0 ? -145 + Z0 : -95 + Z0)/2, .2, .5, x < 0 ? 153 : 103);
  box('wood', '#8a6a50', 14.7, -.5, -120, .2, .5, 50); box('wood', '#8a6a50', 23.7, -.5, -170.5, .2, .5, 51); box('wood', '#8a6a50', -26.7, -.5, -170.5, .2, .5, 51); box('wood', '#8a6a50', -1.5, -.5, Z1 + .2, 51, .5, .2);
  // ---------- left side, all facing the road
  const L = (x, z, f) => at(x, 0, z, PI/2, f), RT = (x, z, f) => at(x, 0, z, -PI/2, f);
  L(-10.9, -7, P.pavilion); L(-11.6, -26, P.blueShop); L(-11.6, -38.5, P.house);
  L(-12, -47.5, () => P.kiosk({ W: 3.2, D: 2.5, body: '#9cc4c4', trim: '#dfe3d6', A: '#c24a44', Bc: '#f0e8d6', sign: 'candy', pill: 'dogs', goods: 'kitchen', peak: 1 }));
  L(-12, -54.5, () => P.kiosk({ W: 3.8, D: 2.8, body: '#e0bb78', trim: '#b9843f', A: OR, Bc: '#f0e0b8', sign: 'corn2', pill: 'dogs', wood: 1 }));
  L(-12, -64, P.shop); L(-12, -75, P.snack);
  L(-12, -83.5, () => P.kiosk({ W: 3.8, D: 2.8, body: '#dba7a0', trim: '#ece3d2', A: '#c24a44', Bc: '#f0e8d6', sign: 'souv' }));
  L(-12, -91, () => P.kiosk({ W: 3.4, body: '#7ea0b4', trim: '#e4dfcd', A: '#3f6f94', Bc: '#f0e8d6', sign: 'snow', goods: 'kitchen' }));
  L(-12, -99.5, () => P.kiosk({ W: 4.4, D: 3, body: '#d9b27a', trim: '#8f6238', A: RED, Bc: YEL, sign: 'corn2', wood: 1, goods: 'kitchen' }));
  L(-12, -108.5, () => P.kiosk({ W: 3.6, body: '#a8c2a4', trim: '#ece3d2', A: '#5d8a63', Bc: '#f0e8d6', sign: 'candy', peak: 1 }));
  L(-12, -117, P.snack); L(-12, -126, () => P.kiosk({ W: 4, body: '#cfc5ae', trim: '#4f7f9b', A: '#3f6f94', Bc: YEL, sign: 'arcade' }));
  L(-12, -135, () => P.kiosk({ W: 3.8, body: '#dba7a0', trim: '#ece3d2', A: '#c24a44', Bc: '#f0e8d6', sign: 'snow', pill: 'dogs' }));
  RT(11, -106, P.whiteHall); RT(10.8, -123, P.redCafe); at(0, 0, -187, 0, P.endHall); at(17, 0, -188, 0, () => P.gazebo(5)); at(18, 0, -154, 0, () => P.gazebo(4.5));
  RT(14, -168, P.snack);
  // ---------- wheel, fence, bumper cars, ticket bin
  at(-14, 0, -164, -.26, () => P.wheel());
  const picket = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); at(x0, 0, z0, a, () => { for (let z = .1; z < l; z += .24) box('wood', pick(['#d8bd8c', '#c9ab7a', '#e2c998']), 0, .55, z, .05, 1.05 + rnd(.1), .15); for (const y of [.3, .85]) box('wood', '#b99a6c', .05, y, l/2, .05, .1, l); }); };
  picket(-5.8, -175.5, -5.8, -166); picket(-5.8, -162, -5.8, -152.5); picket(-5.8, -152.5, -25.8, -152.5); picket(-5.8, -175.5, -25.8, -175.5); picket(-25.8, -175.5, -25.8, -152.5);
  box('c', '#8d8b86', -18, .05, -185, 14, .1, 14); picket(-11, -178, -11, -192); picket(-11, -192, -25, -192); picket(-25, -192, -25, -178); picket(-25, -178, -14, -178); [[-22, -181, .4], [-19, -184, 2], [-14, -182, 1.2], [-22.8, -188, 3], [-15.6, -189, 5]].forEach(([x, z, a], i) => at(x, .1, z, a, () => P.bumperCar(['#c8beaa', '#b5564a', '#d8b65a', '#5d86a3', '#cfc8b8'][i])));
  box('c', '#3f6a58', -7, .7, -150.5, 1.4, 1.4, 1); box('c', '#2f5244', -7, 1.45, -150.5, 1.5, .12, 1.1); box('c', '#d9cfb4', -8.5, 1.3, -177.8, 1.6, 2.6, 1.6); box('c', '#b8463c', -8.5, 2.7, -177.8, 2, .25, 2);
  // ---------- bunting strings
  const FL = [[[37,35],[123,62],[66,198]],[[128,65],[220,83],[163,222]],[[224,84],[314,96],[262,240]],[[320,97],[405,100],[362,247]]].map(t => { const c = [0, 1].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3); return t.map(p => [(c[0] + (p[0] - c[0]) * .9) / 440, 1 - (c[1] + (p[1] - c[1]) * .9) / 258.5]); });
  [-20, -45, -70, -95, -120, -142].forEach((z, q) => { const X = 6.6, H = 7; for (const s of [-1, 1]) { tube('c', '#a39a8c', [s * X, 0, z], [s * X, H + .25, z], .06, .045, 7); box('c', '#7d766a', s * X, .06, z, .3, .12, .3); }
    const n = 30, y = t => H - 1.15 * 4 * t * (1 - t), w = 2 * X / n; for (let i = 0; i < n; i++) { const a = i/n, b = (i + 1)/n, x = -X + 2 * X * a, k = [0, 1, 2, 3, 0, 1, 2, 3][(i + q) % 8], sw = rnd(-.1, .1); tube('c', '#d8d2c4', [x, y(a), z], [x + w, y(b), z], .014, .014, 4); const A = [x + .02, y(a), z], C = [x + w - .02, y(b), z], E = [x + w/2 + rnd(-.03, .03), (y(a) + y(b))/2 - .78, z + sw]; poly('flag', '#fff', [A, E, C], [FL[k][0], FL[k][2], FL[k][1]]); } });
  // ---------- lamps, benches, people, cars
  for (let z = -12; z > -176; z -= 25) { at(5.5, 0, z, 0, P.lamp); at(-5.5, 0, z - 20, 0, P.lamp); } at(22, 0, -194, 0, P.lamp); at(-25, 0, -194, 0, P.lamp); at(22, 0, -148, 0, P.lamp);
  for (let z = -17; z > -92; z -= 12.5) at(9.3, 0, z, -PI/2, P.bench); for (const z of [-42.5, -47, -67, -101]) at(5.7, 0, z, -PI/2, P.bench); for (const z of [-152, -160, -176]) at(22.6, 0, z, PI/2, P.bench); at(8, 0, -194.5, PI, P.bench); at(-8, 0, -194.5, PI, P.bench);
  const ppl = [[7.9, -24, 3.1], [7, -36, .1], [8.2, -58, 3.3], [7.4, -73, 0], [8, -86, 2.9], [-7.2, -32, 3.2], [-6.9, -42.6, .2], [-7.4, -46, .1], [-6.9, -50.2, 3], [-8.9, -54, -PI/2, 1], [-8.8, -55, -PI/2, 1], [-7.2, -61, 3.2], [-7.6, -71, .1], [-8.3, -75.5, -PI/2, 1], [-7.1, -84, 3.1], [-7.6, -88, 0], [-7.3, -96, .2], [-7.8, -104, 3], [-8.4, -117, -1.5, 1], [-7.2, -129, .1], [-7, -139, 3.1], [-7.7, -139.3, 3.1], [-4.9, -164, -1.5, 1], [3, -180, 2.2], [9, -170, 1.5, 1], [12, -150, .6], [13.9, -115, 3], [7, -135, .1], [19, -180, 2], [-3, -179.5, 4]];
  ppl.forEach(([x, z, a, s]) => at(x, 0, z, a, () => P.person(s, rnd(.95, 1.06))));
  const G = '#7f8777', cars = [['s', G, -2.3, -19, 0], ['s', '#5f6a62', -2.3, -33, 0], ['taxi', '#e8b423', -2.3, -54.5, 0], ['s', '#3d4647', -2.3, -81, 0], ['s', '#8e928c', -2.3, -109, 0], ['s', '#a8403a', 2.3, -37, 1], ['s', '#d2a355', 2.3, -72, 1], ['s', '#454d4e', 2.3, -98, 1], ['s', G, 2.3, -126, 1], ['s', '#39403f', -2.3, -138, 0], ['s', '#8f4038', -2.3, 22, 0], ['s', '#5f6a62', 2.3, 40, 1], ['s', '#a7a499', -2.3, 66, 0]];
  cars.forEach(([k, c, x, z, b]) => at(x, -.22, z, b ? PI : 0, () => P.car(k, c)));
  // ---------- arch
  at(0, -.25, 11, 0, () => { const t = '#5f9a99', y = '#dcb25a'; for (const s of [-1, 1]) { box('c', t, s * 6, 2.6, 0, 1.1, 5.2, 1.1); box('c', y, s * 6, .5, 0, 1.4, 1, 1.4); box('c', y, s * 6, 5.3, 0, 1.5, .35, 1.5); tube('c', t, [s * 6, 5.4, 0], [s * 6, 6.4, 0], .35, .02, 6); } const N = 16, q = (r, i, z) => { const a = PI * i/N; return [-r * 1 * Math.cos(a), 5 + r * .42 * Math.sin(a), z]; }; for (let i = 0; i < N; i++) { const a = [5.6, 7.2]; for (const z of [.35, -.35]) { const Q = [q(5.6, i, z), q(5.6, i + 1, z), q(7.2, i + 1, z), q(7.2, i, z)]; poly('c', y, z > 0 ? Q : Q.reverse()); } poly('c', t, [q(7.2, i, .4), q(7.2, i + 1, .4), q(7.2, i + 1, -.4), q(7.2, i, -.4)]); poly('c', shade(t, .7), [q(5.6, i, -.4), q(5.6, i + 1, -.4), q(5.6, i + 1, .4), q(5.6, i, .4)]); } box('c', t, 0, 7.85, 0, 7, 1.35, .8); pic('arch', 0, 7.85, .42, 6.8, 1.15); at(0, 0, 0, PI, () => pic('arch', 0, 7.85, .42, 6.8, 1.15)); });
  // ---------- town
  const C = ['#dccfae', '#e4d8c0', '#cfae84', '#d9c9b4', '#c9b79a', '#e0bf8c', '#d4b2a0', '#bfc4b8'], S = ['#4f8a88', '#b4493b', '#3f6f94', '#c08a3c', '#5d8a63'];
  const b = (x, z, a, w, d, h, o = {}) => { const g = ground(x, z); at(x, Math.min(-.35, g), z, a, () => P.building(w, d, h, o.c || pick(C), o)); };
  for (const s of [-1, 1]) { let x = s * 17; for (const [w, h] of s < 0 ? [[14, 7], [12, 10], [18, 6.6], [11, 7], [15, 10], [13, 6.6]] : [[15, 10], [14, 6.6], [12, 7], [13, 10]]) { x += s * w/2; b(x, 31 + rnd(3), PI, w, 11, h, { shop: pick(S), roof: rnd() < .35 ? pick(['#a8604a', '#8a7f72']) : 0 }); x += s * (w/2 + rnd(.5, 2.5)); }
    for (let z = 46; z < 145; z += 15) b(s * 14, z, -s * PI/2, 13.5, 11, pick([6.6, 7, 10, 10]), { shop: pick(S) }); for (let i = 0; i < 6; i++) b(s * (30 + i * 15 * (s < 0 ? 1 : .55)), 62 + rnd(20), PI, 12, 10, pick([7, 10, 13])); }
  b(-52, 92, PI, 26, 14, 24, { strip: 1, c: '#c3c6c4' }); b(-82, 104, PI, 18, 14, 17, { strip: 1, c: '#cbbfa8' }); b(36, 112, PI, 22, 14, 19, { strip: 1, c: '#c9ccc9' });
  poly('c', '#8f8b84', [[-120, -.3, 23.5], [-6, -.3, 23.5], [-6, -.3, 18], [-120, -.3, 18]]); poly('c', '#8f8b84', [[6, -.3, 23.5], [88, -.3, 23.5], [88, -.3, 18], [6, -.3, 18]]); for (const s of [-1, 1]) poly('c', '#bdb4a4', s < 0 ? [[-120, -.26, 26], [-4.6, -.26, 26], [-4.6, -.26, 23.5], [-120, -.26, 23.5]] : [[4.6, -.26, 26], [88, -.26, 26], [88, -.26, 23.5], [4.6, -.26, 23.5]]);
  for (const s of [-1, 1]) for (const z of [15, 42, 70, 98]) at(s * 5.9, -.3, z, s > 0 ? PI : 0, P.pole);
  const tree = (x, z, h) => at(x, ground(x, z) - .2, z, rnd(6.3), () => P.palm(h));
  for (let x = -112; x < 90; x += 8.5) if (Math.abs(x) > 11) tree(x + rnd(-2, 2), 16 + rnd(-1, 1), rnd(7.5, 12)); for (const s of [-1, 1]) for (let z = 20; z < 140; z += 14) if (s < 0 || z < 30 || z > 50) tree(s * 7.3, z, rnd(9, 13));
  for (let i = 0; i < 22; i++) { const x = rnd(-232, -172); tree(x, shore(x) + rnd(34, 62), rnd(7, 11)); } for (let i = 0; i < 9; i++) tree(rnd(262, 284), rnd(-22, 10), rnd(6, 9)); for (let i = 0; i < 12; i++) tree(rnd(95, 160), rnd(95, 130), rnd(7, 10));
  at(LH[0], ground(...LH), LH[1], .4, P.lighthouse);
}
const OR = '#cf7748', RED = '#c4503e', YEL = '#e6c45c';

function grid(x0, x1, nx, z0, z1, nz, fn) { const p = [], c = [], u = [], ix = [], k = new T.Color(); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i/nx, z = z0 + (z1 - z0) * j/nz, [y, col] = fn(x, z); p.push(x, y, z); u.push(x/7, z/7); k.set(col); c.push(k.r, k.g, k.b); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; ix.push(a, d, b, b, d, e); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }

const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*97.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}`;

async function main() {
  const [deck, road, railT, siding, wood, flags, atlas, rects] = await Promise.all([load('deck.jpg'), load('road.jpg', 1), load('rail.jpg'), load('siding.jpg'), load('wood.jpg'), load('flags.jpg'), load('atlas.webp'), fetch('tex/atlas.json').then(r => r.json())]);
  setRects(rects); build();
  const small = Math.min(innerWidth, innerHeight) < 600 && !cap;
  const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!cap, powerPreference: 'high-performance' }); R.setPixelRatio(cap ? 1 : Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; document.body.prepend(R.domElement);
  R.domElement.setAttribute('aria-label', 'Fly-through of a 3D seaside pier'); 
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .3, 3000); sc.fog = new T.Fog(FOG, 60, 900);
  sc.add(new T.HemisphereLight('#dcebf5', '#b09a7e', 1.65)); const sun = new T.DirectionalLight('#fff0d4', 2.55), SD = new T.Vector3(.62, 1, .42).normalize(); sun.position.copy(SD).multiplyScalar(220).add(new T.Vector3(-2, 0, -85)); sun.target.position.set(-2, 0, -85); sun.castShadow = true; const s = sun.shadow; s.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096); Object.assign(s.camera, { left: -75, right: 75, top: 118, bottom: -118, near: 20, far: 420 }); sun.shadow.camera.up.set(0, 0, -1); s.bias = -.0006; s.normalBias = .06; s.radius = 2.5; sc.add(sun, sun.target);
  const mk = (o) => new T.MeshLambertMaterial({ vertexColors: true, ...o }), DS = T.DoubleSide;
  const mats = { c: mk({ map: grime }), c2: mk({ map: grime, side: DS }), car: new T.MeshPhongMaterial({ vertexColors: true, map: grime, specular: '#4a4d50', shininess: 38 }), deck: mk({ map: deck }), road: mk({ map: road }), rail: mk({ map: railT }), siding: mk({ map: siding }), wood: mk({ map: wood }), flag: mk({ map: flags, side: DS }), leaf: mk({ side: DS }), atlas: mk({ map: atlas, alphaTest: .5, side: DS }), glow: new T.MeshBasicMaterial({ vertexColors: true }), blob: new T.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }) };
  sc.add(...meshes(mats)); window.__tris = Object.values(B).reduce((a, b) => a + b.p.length / 9, 0); for (const k in B) delete B[k];
  // land
  const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const land = new T.Mesh(grid(-460, 460, 230, -260, 440, 175, (x, z) => { const y = ground(x, z), e = 2, sl = Math.hypot(ground(x + e, z) - y, ground(x, z + e) - y) / e, n = ns(x * .09, z * .09); let c = mix('#d8bf92', '#c9ab7c', n); c = mix(c, '#9d8868', sm(SEA + .9, SEA - .1, y)); if (y > .6) c = mix(c, mix('#84995a', '#a3aa68', n), sm(.6, 2.2, y)); if (sl > .32 && y > -6) c = mix(c, x > 0 && z > 40 ? mix('#c9a878', '#a98a62', n) : mix('#a09584', '#7d7468', n), sm(.32, .6, sl)); return [y, c]; }), mk({ map: sandT })); land.receiveShadow = true; sc.add(land);
  // hazy far headlands
  const far = (pts, x, z, ry, c) => { const sh = new T.Shape(pts.map(p => new T.Vector2(...p))), m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: c, fog: false, side: DS })); m.position.set(x, SEA, z); m.rotation.y = ry; sc.add(m); };
  far([[0, 0], [20, 38], [70, 52], [95, 50], [110, 84], [230, 92], [300, 88], [330, 58], [420, 44], [520, 16], [600, 0]], 330, -930, -.35, '#a9cbd9'); far([[0, 0], [120, 24], [330, 40], [520, 34], [640, 10], [700, 0]], -1020, -640, .6, '#a3c6d3'); far([[0, 0], [60, 18], [190, 30], [330, 22], [400, 0]], 900, -250, -1.35, '#a6c9d6');
  // sky
  const sky = new T.Mesh(new T.SphereGeometry(2000, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + `varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.737,.851,.894),vec3(.655,.831,.925),smoothstep(0.,.22,h));c=mix(c,vec3(.46,.70,.88),smoothstep(.15,.85,h));c+=(h2(gl_FragCoord.xy)-.5)*.008;gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -1; sc.add(sky);
  // still water: one frozen moment of ripples and surf
  const sg = grid(-460, 460, 184, -460, 60, 104, (x, z) => [SEA, '#000']); { const p = sg.attributes.position, d = new Float32Array(p.count); for (let i = 0; i < p.count; i++) d[i] = SEA - ground(p.getX(i), p.getZ(i)); sg.setAttribute('dep', new T.BufferAttribute(d, 1)); }
  const seaM = new T.ShaderMaterial({ transparent: true, uniforms: { sun: { value: SD }, near: { value: 1 } }, vertexShader: 'attribute float dep;varying float D;varying vec3 w;void main(){D=dep;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: NOISE + `uniform vec3 sun;uniform float near;varying float D;varying vec3 w;
  float H(vec2 p){return fb(p*vec2(.16,.3))*1.5+fb(p*vec2(.5,.85)+9.)*.5+fb(p*1.9)*.13;}
  void main(){vec3 V=cameraPosition-w;float L=length(V);V/=L;vec2 p=w.xz;float e=.12+L*.004,a=1./(1.+L*.012);float h=H(p);vec3 n=normalize(vec3(-(H(p+vec2(e,0.))-h)/e*.55*a,1.,-(H(p+vec2(0.,e))-h)/e*.55*a));
  float dep=near>.5?D:20.;vec3 deep=vec3(.115,.290,.345),mid=vec3(.20,.415,.445),sh=vec3(.47,.58,.50);vec3 c=mix(mid,deep,smoothstep(1.,6.,dep));c=mix(sh,c,smoothstep(0.,1.9,dep));c*=.86+.34*smoothstep(.45,1.5,h);
  float fr=.03+.75*pow(1.-max(dot(n,V),0.),4.);c=mix(c,vec3(.66,.80,.87),clamp(fr,0.,.62));vec3 hv=normalize(V+sun);c+=vec3(1.,.95,.82)*pow(max(dot(n,hv),0.),160.)*.35*a;
  vec2 q=p-vec2(-6.5,-5.);float un=smoothstep(9.,0.,q.x-(p.y<-95.?14.:9.))*smoothstep(-20.,-13.,q.x+(p.y<-145.?12.:0.))*smoothstep(-206.,-196.,p.y);c*=1.-.38*un*near*step(-215.,p.y);
  float fo=0.,f=fb(p*1.1),g=fb(p*.35+4.);if(near>.5){float k=dep+(g-.5)*.9;fo=smoothstep(.34,.0,k)*smoothstep(.3,.5,f+.12);for(int i=0;i<3;i++){float s=.55+float(i)*.62;fo+=smoothstep(.15,.0,abs(k-s))*smoothstep(.42,.6,f)*(.85-float(i)*.25);}fo+=smoothstep(.52,.7,fb(p*.9+2.))*smoothstep(1.6,.2,k)*.5;}
  c=mix(c,vec3(.90,.93,.91),clamp(fo,0.,.92));float al=near>.5?smoothstep(-.06,.5,dep+fo*.3)*.3+.7*smoothstep(.0,.9,dep)+fo:1.;
  c=mix(c,vec3(.737,.851,.894),smoothstep(120.,1500.,L)*.92);gl_FragColor=vec4(c,clamp(al,0.,1.));}` });
  const sea = new T.Mesh(sg, seaM); sc.add(sea);
  const fm = seaM.clone(); fm.uniforms.near.value = 0; fm.uniforms.sun.value = SD; fm.transparent = false; const fg = new T.PlaneGeometry(4200, 4200); fg.rotateX(-PI/2); { const p = fg.attributes.position; void p; } const hole = []; for (const [a, b, c, d] of [[-2100, 2100, -2100, -460], [-2100, -460, -460, 60], [460, 2100, -460, 60], [-2100, -460, 60, 2100], [460, 2100, 60, 2100]]) hole.push(a, SEA, d, b, SEA, d, b, SEA, c, a, SEA, d, b, SEA, c, a, SEA, c); const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hole, 3)); hg.setAttribute('dep', new T.Float32BufferAttribute(new Float32Array(hole.length/3).fill(20), 1)); sc.add(new T.Mesh(hg, fm));

  // ---------- flight path: seconds, position, look-at
  const K = [[0, 36, 25, 4, -11, 1, -72], [3.6, 20, 18, 34, -2, 2, -60], [6, 7.3, 11.5, 42, -1, 3, -40], [8.4, .8, 5.2, 37, 0, 4, -40], [11, .4, 3.3, 14, -.5, 4, -60], [14.5, .8, 2.9, -12, -2, 4.6, -90], [18, 1, 2.7, -32, -10, 2.6, -50], [22, .4, 2.5, -56, -12, 2.5, -68], [25.5, 1, 3.5, -84, -9, 4, -120], [29, 1.4, 4.6, -116, -11, 11, -160], [32.5, 6.5, 9, -140, -13, 17, -164], [36.5, 16, 17, -168, -13, 19, -165], [40.5, 4, 19, -208, -12, 15, -160], [45, -31, 16, -200, -7, 5, -115], [49.5, -44, 10, -138, -9, 4, -85], [53.5, -34, 9, -84, 4, 3, -48], [57.5, -5, 15, -52, 90, 3, -32], [63.5, 25, 21, -30, -2, 2, -130]], END = 70;
  const curve = o => { const n = K.length, P0 = i => new T.Vector3(...K[(i + n) % n].slice(o, o + 3)), tt = i => i < 0 ? K[i + n][0] - END : i >= n ? K[i - n][0] + END : K[i][0], m = i => P0(i + 1).sub(P0(i - 1)).divideScalar(tt(i + 1) - tt(i - 1)); return t => { let i = n - 1; while (K[i][0] > t) i--; const a = tt(i), d = tt(i + 1) - a, u = (t - a)/d, u2 = u * u, u3 = u2 * u; return P0(i).multiplyScalar(2*u3 - 3*u2 + 1).addScaledVector(m(i), (u3 - 2*u2 + u) * d).addScaledVector(P0(i + 1), 3*u2 - 2*u3).addScaledVector(m(i + 1), (u3 - u2) * d); }; };
  const pos = curve(1), tgt = curve(4);
  const V = [['Forward', 1.2, 3, 3, -1.5, 3.9, -70], ['Mainland', 2.5, 8, -69, .5, 1.5, 0], ['Food stalls', 10.2, 2.5, -49, -12, 2, -49.5], ['Ocean', -4, 3.2, -80, 30, 2.4, -79.5], ['Behind the wheel', -32, 15, -197, -10, 5, -118], ['Bird\'s eye', 33, 22, -26, -10, 4.5, -90]];
  let t = 0, play = !matchMedia('(prefers-reduced-motion:reduce)').matches, view = -1, yaw = 0, pit = 0, from = null, f = 1, dirty = true; const cp = new T.Vector3(), ct = new T.Vector3();
  const size = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w/h; cam.fov = w < h ? 68 : 50; cam.updateProjectionMatrix(); dirty = true; }; addEventListener('resize', size); size();
  const draw = () => { const e = new T.Vector3(), g = new T.Vector3(); if (view < 0) { e.copy(pos(t)); g.copy(tgt(t)); } else { e.set(...V[view].slice(1, 4)); g.set(...V[view].slice(4)); } if (f < 1) { const k = sm(0, 1, f); e.lerpVectors(from[0], e, k); g.lerpVectors(from[1], g, k); } cp.copy(e); ct.copy(g); const d = g.sub(e), r = new T.Spherical().setFromVector3(d); r.theta += yaw; r.phi = Math.min(3, Math.max(.15, r.phi + pit)); cam.position.copy(e); sky.position.copy(e); cam.lookAt(d.setFromSpherical(r).add(e)); R.render(sc, cam); };
  // the scene never moves, so shadows are drawn once
  draw(); R.shadowMap.autoUpdate = false; document.getElementById('load').remove();
  if (cap) { window.__seek = x => { view = -1; t = x % END; draw(); }; window.__view = i => { view = i; draw(); }; window.__at = (...a) => { V[9] = ['', ...a]; view = 9; draw(); }; window.__ready = END; return; }
  // ---------- controls
  const ui = document.getElementById('ui'), bt = [...[['', () => { if (view >= 0) go(-1); else play = !play; }]], ...V.map((v, i) => [v[0], () => go(i)])].map(([n, fn]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { fn(); yaw = pit = 0; sync(); }; ui.append(b); return b; });
  const go = i => { from = [cp.clone(), ct.clone()]; f = 0; view = i; if (i < 0) play = true; }, sync = () => { bt.forEach((b, i) => i && b.setAttribute('aria-pressed', view === i - 1)); bt[0].textContent = view >= 0 ? 'Resume flight' : play ? 'Pause' : 'Fly'; dirty = true; }; sync();
  let down = null, idle; const wake = () => { ui.classList.remove('off'); clearTimeout(idle); idle = setTimeout(() => ui.classList.add('off'), 3500); }; for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake); wake();
  const cv = R.domElement; cv.onpointerdown = e => { down = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (!down) return; yaw += (e.clientX - down[0]) * .0035; pit -= (e.clientY - down[1]) * .0035; down = [e.clientX, e.clientY]; dirty = true; }; cv.onpointerup = cv.onpointercancel = () => down = null;
  addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && e.key === ' ') return; if (e.key === ' ') bt[0].click(); else if (+e.key >= 1 && +e.key <= 6) bt[+e.key].click(); });
  let last = performance.now(); R.setAnimationLoop(n => { const d = Math.min(.05, Math.max(0, (n - last)/1000)); last = n; if (f < 1) { f = Math.min(1, f + d/2.2); dirty = true; } else if (view < 0 && play) { t = (t + d) % END; dirty = true; } if (!down && view < 0 && play && (yaw || pit)) { const k = Math.exp(-d * .9); yaw *= k; pit *= k; if (Math.abs(yaw) + Math.abs(pit) < .0005) yaw = pit = 0; } if (dirty) { dirty = false; draw(); } });
}
main().catch(e => { const l = document.getElementById('load'); if (l) l.textContent = 'The pier could not load. Reload the page to try again.'; console.error(e); });
