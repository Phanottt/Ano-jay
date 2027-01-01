// Props: stands, wheel, cars, people, lamps, palms...
import { at, box, tube, ball, poly, pic, blob, loft, rnd, pick, shade, cell, norm } from './kit.js';
const PI = Math.PI;
// ---- awning sloping out along +z, striped, scalloped valance
export function awning(x0, x1, yTop, yBot, z0, out, A, Bc, w = .34) {
  const n = Math.max(3, Math.round((x1 - x0) / w)), s = (x1 - x0) / n, z1 = z0 + out;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? Bc : A, a = x0 + i * s, b = a + s, d = shade(c, .8);
    poly('c2', [d, d, c, c].reverse(), [[a, yBot, z1], [b, yBot, z1], [b, yTop, z0], [a, yTop, z0]]);
    const r = s / 2, m = a + r, y = yBot - .1, p = [[b, yBot, z1], [a, yBot, z1], [a, y, z1]];
    for (let k = 1; k <= 5; k++) { const q = PI + k / 5 * PI; p.push([m + r * Math.cos(q), y + r * .8 * Math.sin(q), z1]); }
    poly('c2', shade(c, .93), p);
  }
  for (const x of [x0, x1]) poly('c2', shade(A, .8), [[x, yBot, z1], [x, yTop, z0], [x, yBot, z0]]);
}
const RED = '#c4503e', YEL = '#e6c45c', CRM = '#efe3c6', OR = '#cf7748';
function bottles(x, y, z) { [['#c0392f', 0], ['#e0b534', .17]].forEach(([c, d]) => { tube('c', c, [x + d, y, z], [x + d, y + .22, z], .06, .05, 6, true); tube('c', c, [x + d, y + .22, z], [x + d, y + .32, z], .02, .01, 5); }); }
// ---- the snack stand from the sheet, front +z
export function snack() {
  const W = 4.6, D = 3.4, wl = '#c9bd9f', gr = '#8d8f8c';
  blob(0, .02, .2, W + 2.4, D + 2.6);
  box('c', '#6d6a66', 0, 1.5, -D/2 + .06, W, 3, .12);
  poly('atlas', '#fff', [[-W/2+.1, .9, -D/2+.14], [W/2-.1, .9, -D/2+.14], [W/2-.1, 2.9, -D/2+.14], [-W/2+.1, 2.9, -D/2+.14]], cell('kitchen', 0, .05));
  for (const x of [-1, 1]) for (const z of [-1, 1]) box('c', '#a19a88', x * (W/2 - .09), 1.5, z * (D/2 - .09), .18, 3, .18);
  const wall = (w) => { poly('atlas', '#fff', [[-w/2, .02, 0], [w/2, .02, 0], [w/2, 1.12, 0], [-w/2, 1.12, 0]], cell('standP')); box('c', wl, 0, .56, -.06, w - .02, 1.1, .1); box('c', gr, 0, 1.16, .1, w + .1, .08, .5); };
  at(0, 0, D/2, 0, () => wall(W)); at(W/2, 0, 0, PI/2, () => wall(D)); at(-W/2, 0, 0, -PI/2, () => wall(D)); at(0, 0, -D/2, PI, () => wall(W));
  box('c', '#5b5752', 0, .04, 0, W, .08, D);
  box('c', '#d9b777', 0, 3.55, 0, W + .04, 1.1, D + .04);
  pic('standF', 0, 3.55, D/2 + .03, W + .04, 1.1); at(0, 0, 0, PI, () => pic('standF', 0, 3.55, D/2 + .03, W + .04, 1.1));
  at(0, 0, 0, PI/2, () => pic('standS', 0, 3.55, W/2 + .03, D + .04, 1.1)); at(0, 0, 0, -PI/2, () => pic('standS', 0, 3.55, W/2 + .03, D + .04, 1.1));
  awning(-W/2 - .5, W/2 + .5, 3.02, 2.45, D/2, 1, RED, YEL);
  at(0, 0, 0, PI/2, () => awning(-D/2 - .2, D/2 + .2, 3.02, 2.45, W/2, 1, RED, YEL));
  at(0, 0, 0, -PI/2, () => awning(-D/2 - .2, D/2 + .2, 3.02, 2.45, W/2, 1, RED, YEL));
  for (const x of [-1, 1]) tube('c', '#77736b', [x * (W/2 - .1), 2, D/2], [x * (W/2 + .3), 2.5, D/2 + .8], .03, .03, 4);
  bottles(-1.5, 1.2, D/2 + .1);
}
// ---- big timber corn dog house
export function house() {
  const W = 8.4, D = 5, H = 4.1, wd = '#efcfa6';
  blob(0, .02, .3, W + 2.5, D + 2.6);
  box('siding', wd, 0, .65, D/2 - .1, W, 1.3, .2); box('siding', wd, 0, (2.55 + H)/2, D/2 - .1, W, H - 2.55, .2);
  for (const x of [-W/2 + .35, -1.35, 1.35, W/2 - .35]) box('siding', wd, x, 1.9, D/2 - .1, .7 - (Math.abs(x) < 2 ? .35 : 0), 1.3, .2);
  poly('atlas', '#9a948c', [[-W/2, 1.2, D/2 - 1], [W/2, 1.2, D/2 - 1], [W/2, 2.7, D/2 - 1], [-W/2, 2.7, D/2 - 1]], cell('goods', 0, .4, 1, 1));
  for (const x of [-3.4, -2.4, 2.4, 3.4]) { box('c', '#5c4230', x, 1.95, D/2 - .04, .07, 1.3, .1); }
  for (const x of [-2.6, 2.6]) { box('c', '#5c4230', x, 1.75, D/2 - .04, 2.3, .06, .1); poly('c', ['#3d484c', '#3d484c', '#7e939a', '#5f7278'], [[x - 1.15, 1.3, D/2 - .12], [x + 1.15, 1.3, D/2 - .12], [x + 1.15, 1.75, D/2 - .12], [x - 1.15, 1.75, D/2 - .12]]); }
  box('wood', '#b98f66', 0, 1.3, D/2 + .22, W - .3, .09, .55);
  for (const s of [-1, 1]) { box('siding', wd, s * (W/2 - .1), H/2, -.1, .2, H, D - .2);
    at(s * (W/2 + .03), 0, 0, s * PI/2, () => pic('wall', -.2 * s, 2.2, 0, 2.9, 2.9)); }
  box('siding', wd, 0, H/2, -D/2 + .1, W, H, .2);
  box('c', '#8a7f72', 0, H - .5, 0, W - .4, .1, D - .4);
  for (const [x, z, w, d] of [[0, D/2, W + .2, .3], [0, -D/2, W + .2, .3], [-W/2, 0, .3, D], [W/2, 0, .3, D]]) box('wood', '#b08a64', x, H + .04, z, w, .12, d);
  for (const x of [-W/2, W/2]) for (const z of [-D/2, D/2]) box('wood', '#a8825e', x, H/2, z, .22, H, .22);
  awning(-W/2 - .3, W/2 + .3, 3.25, 2.6, D/2, 1.35, OR, CRM, .36);
  box('c', '#7a5334', 0, 4.1, D/2 + .09, 3.7, 1.1, .1); pic('plaque', 0, 4.25, D/2 + .16, 4, 1.8);
}
// ---- small kiosks, themed
export function kiosk({ W = 3.4, D = 2.6, H = 3, body, trim, A, Bc, sign, pill, goods = 'goods', wood, peak }) {
  const m = wood ? 'siding' : 'c'; blob(0, .02, .2, W + 2, D + 2);
  for (const s of [-1, 1]) { box(m, body, s * (W/2 - .06), H/2, 0, .12, H, D); box('c', trim, s * (W/2 - .07), H/2, D/2, .18, H, .18); }
  box(m, body, 0, H/2, -D/2 + .06, W, H, .12); box(m, body, 0, .5, D/2 - .08, W - .1, 1, .14);
  poly('atlas', '#cfc8bd', [[-W/2+.1, 1, -D/2+.15], [W/2-.1, 1, -D/2+.15], [W/2-.1, H-.1, -D/2+.15], [-W/2+.1, H-.1, -D/2+.15]], cell(goods, 0, 0, Math.min(1, W/5), 1));
  box('c', trim, 0, 1.03, D/2 + .08, W + .1, .09, .5); box('c', shade(trim, .8), 0, .08, D/2, W + .06, .16, .1);
  box('c', trim, 0, H + .04, 0, W + .2, .14, D + .2); box(m, shade(body, .92), 0, H - .15, D/2 - .02, W, .34, .12);
  box('c', trim, 0, H + .42, D/2 - .05, W + .1, .72, .12); pic(sign, 0, H + .42, D/2 + .03, W, .66);
  if (peak) poly('c', trim, [[-W/3, H + .78, D/2], [W/3, H + .78, D/2], [W/8, H + 1.15, D/2], [-W/8, H + 1.15, D/2]]), pic('dogs', 0, H + .93, D/2 + .02, .8, .26);
  awning(-W/2 - .15, W/2 + .15, H - .1, H - .6, D/2, .85, A, Bc, .28);
  if (pill) pic(pill, 0, .55, D/2 + .01, 1.5, .6);
  for (const x of [-.34, .34]) for (let i = 0; i < 2; i++) box('c', pick(['#e9dcb6', '#c9e0dc', '#e4b04a', '#d9695a']), x * W * (1 + i * .22), 1.45 + i * .45, D/2 + .02, .3, .38, .03);
}
export function shop() {        // souvenirs + arcade block
  const W = 9, D = 5, H = 3.9, c = '#c9c6bf'; blob(0, .02, .2, W + 2, D + 2);
  box('c', c, 0, H/2, -.8, W, H, D - 1.6); box('c', c, 0, H - .5, D/2 - .8, W, 1, 1.6); for (const x of [-W/2 + .2, .6, W/2 - .2]) box('c', c, x, H/2, D/2 - .8, .4, H, 1.6);
  for (const [a, b] of [[-W/2 + .4, .4], [.8, W/2 - .4]]) poly('atlas', '#ddd', [[a, .1, D/2 - 1.55], [b, .1, D/2 - 1.55], [b, 2.9, D/2 - 1.55], [a, 2.9, D/2 - 1.55]], cell('goods'));
  for (let i = 0; i < 7; i++) { const x = -3.9 + i * .62; box('c', pick(['#b5433a', '#d9b04c', '#4f7f9b', '#e3d8c0']), x, .5, D/2 + .25, .5, rnd(.7, 1.2), .45); }
  box('c', '#e8d9d0', 0, H + .05, 0, W + .2, .16, D + .2);
  box('c', '#d98f8c', -1.9, 3.35, D/2 + .06, 5.2, 1, .14); pic('souv', -1.9, 3.35, D/2 + .14, 5.1, .92);
  box('c', '#b4493b', 2.7, 4.2, D/2 + .1, 3.6, 1.15, .2); pic('arcade', 2.7, 4.2, D/2 + .21, 3.5, 1.05);
  awning(-W/2, .55, 2.85, 2.45, D/2, .9, '#b94a48', CRM, .3); awning(.65, W/2, 2.85, 2.45, D/2, .9, '#4f7f9b', CRM, .3);
  box('c', '#9a9c98', -W/2 - .1, 1.7, .6, .3, .7, .5);
}
const win = (x, y, z, w, h, fr = '#e4ddcb', g = ['#3f5660', '#3f5660', '#8aa6b2', '#6d8a96']) => { box('c', fr, x, y, z, w + .2, h + .2, .08, { skip: [1] }); poly('c', g, [[x - w/2, y - h/2, z + .05], [x + w/2, y - h/2, z + .05], [x + w/2, y + h/2, z + .05], [x - w/2, y + h/2, z + .05]]); box('c', fr, x, y, z + .05, .06, h, .04, { skip: [1] }); box('c', fr, x, y + h * .12, z + .05, w, .06, .04, { skip: [1] }); };
export function hip(mat, col, w, d, y, h, ov = .6, ridge = .5) {
  const X = w/2 + ov, Z = d/2 + ov, long = w > d, rx = long ? X - Z * (1 - ridge * 0) : 0, rz = long ? 0 : Z - X; const a = [-X, y, Z], b = [X, y, Z], c = [X, y, -Z], e = [-X, y, -Z], r = long ? [[-rx, y + h, 0], [rx, y + h, 0]] : [[0, y + h, rz], [0, y + h, -rz]];
  const U = p => [[0, 0], [p / 2.5, 0], [p / 2.5, 1], [0, 1]];
  if (long) { poly(mat, col, [a, b, r[1], r[0]], U(w)); poly(mat, shade(col, .92), [b, c, r[1]]); poly(mat, shade(col, .85), [c, e, r[0], r[1]], U(w)); poly(mat, shade(col, .92), [e, a, r[0]]); }
  else { poly(mat, col, [a, b, r[0]]); poly(mat, shade(col, .95), [b, c, r[1], r[0]], U(d)); poly(mat, shade(col, .85), [c, e, r[1]]); poly(mat, shade(col, .9), [e, a, r[0], r[1]], U(d)); }
  box('c', shade(col, .7), 0, y - .05, 0, X * 2, .14, Z * 2);
}
// ---- pavilion with the octagonal tower (front +z)
export function pavilion() {
  const W = 20, D = 8.5, H = 4, cr = '#cfc4a8', bl = '#4f6f84'; blob(0, .02, 0, W + 3, D + 3);
  box('c', cr, 0, H/2, 0, W, H, D); box('c', bl, 0, .45, 0, W + .12, .9, D + .12); box('c', '#e0d7bf', 0, 3.7, 0, W + .2, .3, D + .2);
  hip('c', '#8d8d90', W, D, H, 2.3, .9);
  for (let x = -W/2; x <= W/2 + .1; x += 2.5) box('c', '#ddd3bb', x, H/2, D/2 + .05, .4, H, .25);
  for (let x = -W/2 + 1.25; x < W/2; x += 2.5) win(x, 2.2, D/2 + .05, 1.5, 1.7, '#3f7772');
  for (const s of [-1, 1]) at(s * W/2, 0, 0, s * PI/2, () => [-2.5, 0, 2.5].forEach(x => win(x, 2.2, .05, 1.4, 1.7, '#3f7772')));
  at(-5, 0, D/2 - .6, 0, () => { const n = 8, R = 3, teal = '#4d8a80'; const ring = (r, y) => [...Array(n)].map((_, i) => { const a = (i + .5) / n * 2 * PI; return [r * Math.sin(a), y, r * Math.cos(a)]; });
    const band = (r0, y0, r1, y1, c) => { const a = ring(r0, y0), b = ring(r1, y1); a.forEach((p, i) => { const j = (i + 1) % n; poly('c', c, [p, a[j], b[j], b[i]]); }); };
    band(R, 0, R, 1, bl); band(R, 1, R, 3.9, cr); band(R + .15, 3.9, R + .35, 4.3, teal); band(R + .35, 4.3, R, 4.5, teal); band(R, 4.5, R, 7.3, cr); band(R + .1, 7.1, R + .8, 7.5, teal); band(R + .8, 7.5, .05, 10, '#7f7468'); tube('c', teal, [0, 9.8, 0], [0, 10.8, 0], .08, .02, 5);
    for (let i = 0; i < n; i++) at(0, 0, 0, i / n * 2 * PI, () => { const z = R * Math.cos(PI / n); win(0, 2.4, z + .03, 1.5, 2, teal); win(0, 5.9, z + .03, 1.4, 1.8, teal); });
    ring(R + .04, 0).forEach(p => box('c', teal, p[0], 5.9, p[2], .2, 2.8, .2)); });
}
export function blueShop() { const W = 8, D = 5.5, H = 3.5, c = '#5b93ad'; blob(0, .02, 0, W + 2, D + 2); box('c', c, 0, H/2, 0, W, H, D); box('c', '#dfe2da', 0, H + .1, 0, W + 1, .3, D + 1); box('c', '#416f87', 0, .35, 0, W + .1, .7, D + .1);
  for (const x of [-2.7, 0, 2.7]) win(x, 1.9, D/2 + .03, 1.9, 1.6, '#e6e4d8'); box('c', '#39576a', 0, H - .25, D/2 + .5, W, .1, 1.2); pic('snow', 0, H + .7, D/2 + .3, 3.8, .8); box('c', '#d8d3c0', 0, H + .7, D/2 + .22, 3.9, .9, .1); for (const s of [-1, 1]) at(s * W/2, 0, 0, s * PI/2, () => win(0, 1.9, .03, 1.8, 1.6, '#e6e4d8')); }
export function whiteHall() { const W = 13, D = 6, H = 3.6; blob(0, .02, 0, W + 2, D + 2); box('c', '#d5d3ca', 0, H/2, 0, W, H, D); box('c', '#a7aaa8', 0, .3, 0, W + .1, .6, D + .1); hip('c', '#9aa0a5', W, D, H, 1.5, .5); for (let x = -5; x < 6; x += 2.5) win(x, 2, D/2 + .03, 1.3, 1.5, '#8f979a'); for (let x = -5; x < 6; x += 2.5) at(0, 0, 0, PI, () => win(x, 2, D/2 + .03, 1.3, 1.5, '#8f979a')); for (const s of [-1, 1]) at(s * W/2, 0, 0, s * PI/2, () => win(0, 2, .03, 1.5, 1.5, '#8f979a')); }
export function redCafe() { const W = 8, D = 6, H = 3.2; blob(0, .02, 0, W + 2, D + 2); box('c', '#d8c49c', 0, H/2, 0, W, H, D); hip('c', '#a8423b', W, D, H, 1.3, 1); for (const a of [0, PI]) at(0, 0, 0, a, () => { for (const x of [-2.6, 0, 2.6]) win(x, 1.8, D/2 + .03, 1.7, 1.5, '#8c3c34'); awning(-W/2, W/2, 3, 2.6, D/2, 1.1, '#b8463c', CRM); }); pic('corn2', 0, H + .55, D/2 + 1.05, 3.6, .75); box('c', '#8c5a34', 0, H + .55, D/2 + .98, 3.7, .85, .1); }
export function gazebo(s = 5) { for (const x of [-1, 1]) for (const z of [-1, 1]) box('c', '#8d9a97', x * s/2, 1.5, z * s/2, .2, 3, .2); box('c', '#5f8f98', 0, 3.1, 0, s + 1.2, .25, s + 1.2); box('c', '#d9d4c4', 0, 3.3, 0, s + .8, .2, s + .8); box('c', '#b9a47e', 0, .6, 0, s * .6, 1.1, s * .5); blob(0, .02, 0, s + 2, s + 2); }
export function endHall() { const c = '#d3cbb4'; blob(0, .02, 0, 14, 12); box('c', c, 0, 1.9, 0, 11, 3.8, 8); for (const a of [0, PI]) at(0, 0, 0, a, () => { for (const x of [-4, -2, 2, 4]) win(x, 1.9, 4.03, 1.3, 1.9, '#4d8a80'); box('c', '#39474d', 0, 1.3, 4.02, 1.6, 2.6, .1); }); hip('c', '#7f8f8c', 11, 8, 3.8, 1.5, .9); box('c', c, 0, 5.8, 0, 4, 1.8, 4); for (let i = 0; i < 4; i++) at(0, 0, 0, i * PI/2, () => [-1, 0, 1].forEach(x => win(x, 5.9, 2.03, .7, 1, '#4d8a80'))); hip('c', '#8a7f72', 4, 4, 6.7, 2, .5); tube('c', '#e5e1d4', [0, 8.6, 0], [0, 11, 0], .05, .03, 5); for (const x of [-4.4, 4.4]) { tube('c', c, [x, 3.8, 3], [x, 5.6, 3], .9, .9, 8); tube('c', '#7f8f8c', [x, 5.6, 3], [x, 7, 3], 1.15, .05, 8, false, false); } }
// ---- ferris wheel, axle along x
export function wheel(R = 16.5, hub = 20) {
  const N = 16, st = '#c9ccc9', dk = '#a9afaf', pt = (x, r, i) => { const a = i / N * 2 * PI; return [x, hub + r * Math.cos(a), r * Math.sin(a)]; };
  for (const x of [-1.5, 1.5]) for (let i = 0; i < N; i++) {
    for (const [r, t] of [[R, .17], [R - 1.3, .11], [R * .66, .07], [R * .36, .06]]) tube('c', st, pt(x, r, i), pt(x, r, i + 1), t, t, 4);
    tube('c', st, pt(x * .8, 1, i), pt(x, R, i), .1, .1, 4);
    tube('c', dk, pt(x * .8, 1, i), pt(x, R - 1.3, i + .5), .05, .05, 4);
    tube('c', dk, pt(x, R * .66, i), pt(x, R - 1.3, i + .5), .045, .045, 4); tube('c', dk, pt(x, R * .66, i + 1), pt(x, R - 1.3, i + .5), .045, .045, 4);
    tube('c', dk, pt(x, R - 1.3, i), pt(x, R, i + .5).map((q, k) => k ? (q - (k == 1 ? hub : 0)) * .981 + (k == 1 ? hub : 0) : q), .05, .05, 4);
  }
  for (let i = 0; i < N; i++) { tube('c', st, pt(-1.5, R, i), pt(1.5, R, i), .09, .09, 5); tube('c', dk, pt(-1.5, R - 1.3, i), pt(1.5, R - 1.3, i), .06, .06, 4); tube('c', dk, pt(-1.5, R * .66, i), pt(1.5, R * .66, i), .05, .05, 4);
    const p = pt(0, R, i), c = ['#c0403a', '#3f74a8', '#dcb642'][[0, 1, 2, 1, 0, 2, 1, 2][i % 8]];
    at(0, p[1], p[2], 0, () => { const o = (y, X, Z) => [[-X, y, -Z * .5], [-X * .6, y, -Z], [X * .6, y, -Z], [X, y, -Z * .5], [X, y, Z * .5], [X * .6, y, Z], [-X * .6, y, Z], [-X, y, Z * .5]];
      const ringUp = (a, b, k) => a.forEach((q, j) => { const m = (j + 1) % 8; poly('c2', k, [q, b[j], b[m], a[m]]); });
      const t = o(-1.55, 1.1, 1.15), b = o(-2.45, .75, .8), e = o(-1.65, 1, 1.05); ringUp(b, t, c); ringUp(b.map(q => [q[0], q[1] + .2, q[2]]), t, shade(c, .6)); t.forEach((q, j) => { const m = t[(j + 1) % 8], k = [0, 1, 2]; tube('c2', shade(c, 1.15), q, m, .05, .05, 4); }); poly('c2', shade(c, .6), b); poly('c2', shade(c, .5), b.map(q => [q[0], q[1] + .25, q[2]]).reverse()); void e;
      box('c', '#a89a80', 0, -1.95, -.7, 1.3, .1, .45); box('c', '#a89a80', 0, -1.95, .7, 1.3, .1, .45);
      tube('c', '#b9b9b2', [0, 0, 0], [0, -2.3, 0], .045, .045, 5); for (const x of [-.95, .95]) tube('c', '#b9b9b2', [x, -.35, 0], [x, -1.55, 0], .03, .03, 4);
      const cn = o(-.42, 1.15, 1.25), cm = o(-.2, .75, .8); ringUp(cn, cm, shade(c, 1.05)); poly('c2', c, [...cm].reverse()); poly('c2', shade(c, .6), cn); }); }
  tube('c', '#9aa3a5', [-3.1, hub, 0], [3.1, hub, 0], .55, .55, 12, true); for (const x of [-1, 1]) { tube('c', '#b4bab9', [x * 1.1, hub, 0], [x * 1.7, hub, 0], 1.5, 1.5, 16, true); tube('c', '#8b9496', [x * 2.4, hub, 0], [x * 3.3, hub, 0], 1.05, .95, 14, true); }
  const lg = '#8fa3aa';
  for (const x of [-1, 1]) { for (const z of [-1, 1]) { const a = [x * 2.8, hub, z * .5], b = [x * 5, .5, z * 9];
      for (const o of [-.42, .42]) tube('c', lg, [a[0], a[1], a[2] + o * .6], [b[0], b[1], b[2] + o], .3, .36, 4);
      for (let k = 1; k < 9; k++) { const t = k / 9, q = a.map((u, j) => u + (b[j] - u) * t); tube('c', shade(lg, .85), [q[0], q[1], q[2] - .4], [q[0], q[1] - 1, q[2] + .4], .09, .09, 4); }
      box('c', '#a3a09a', b[0], .3, b[2], 2.4, .6, 2.8, { taper: .88 }); blob(b[0], .03, b[2], 4.4, 4.8); }
    const q = t => [x * (2.8 + 2.2 * t), hub + (.5 - hub) * t, .5 + 8.5 * t]; for (const t of [.62]) { const u = q(t); tube('c', lg, [u[0], u[1], -u[2]], u, .18, .18, 4); } }
}
// ---- cars, front +z
export function car(kind, col) {
  const taxi = kind === 'taxi', L = taxi ? 2.5 : 2.48, W = .9, roof = taxi ? 1.62 : 1.4, belt = taxi ? 1.02 : .93, chrome = '#b9bab6', blk = '#23241f';
  blob(0, .03, 0, 2.9, 6);
  const S = taxi ? [[-2.45, .7, .8, .45], [-2.3, .82, .95, .36], [-1.9, .88, 1.02, .3], [-1.3, .9, 1.04, .28], [.8, .9, 1.02, .28], [1.5, .88, 1.05, .28], [2.05, .84, 1, .32], [2.35, .74, .86, .4]] : [[-2.48, .8, .84, .42], [-2.38, .87, .92, .34], [-1.3, .9, .95, .27], [.9, .9, .94, .27], [2.25, .87, .84, .32], [2.46, .8, .78, .42]];
  const sec = ([z, w, t, b]) => [[-w * .88, b, z], [w * .88, b, z], [w, b + .16, z], [w * 1.01, (t + b)/2 + .06, z], [w * .97, t - .09, z], [w * .86, t, z], [-w * .86, t, z], [-w * .97, t - .09, z], [-w * 1.01, (t + b)/2 + .06, z], [-w, b + .16, z]].map(p => p);
  loft('car', col, S.map(sec));
  // crowned hood line + cabin
  const z = taxi ? [-1.75, -1.25, .3, .85] : [-1.45, -.85, .22, .88], wb = .79, wr = taxi ? .66 : .62, g = ['#2e3a40', '#2e3a40', '#7d949c', '#64797f'], yb = belt - .03;
  const q = (a, b, c, d, k = g) => poly('car', k, [a, b, c, d]);
  q([-wb, yb, z[3]], [wb, yb, z[3]], [wr, roof - .05, z[2]], [-wr, roof - .05, z[2]]); q([wb, yb, z[0]], [-wb, yb, z[0]], [-wr, roof - .05, z[1]], [wr, roof - .05, z[1]]);
  for (const s of [1, -1]) { const p = [[s * wb, yb, z[3]], [s * wb, yb, z[0]], [s * wr, roof - .05, z[1]], [s * wr, roof - .05, z[2]]]; poly('car', s > 0 ? g : [g[3], g[2], g[1], g[0]], s > 0 ? p : [...p].reverse());
    tube('car', col, p[0], p[3], .045, .045, 4); tube('car', col, p[1], p[2], taxi ? .12 : .09, .07, 4); tube('car', col, p[2], p[3], .05, .05, 4);
    for (const m of taxi ? [-.25, -1.1] : [-.22]) tube('car', col, [s * (wb + .005), yb, m], [s * (wr + .005), roof - .05, m * .9], .045, .045, 4);
    box('car', col, s * (wb - .03), yb + .01, (z[0] + z[3])/2, .14, .06, z[3] - z[0]);
    for (const zz of [1.5, -1.45]) { tube('car', '#15140f', [s * (W - .25), .36, zz], [s * (W + .012), .36, zz], .42, .42, 14, true); tube('car', '#2a2926', [s * (W - .2), .33, zz], [s * (W + .03), .33, zz], .33, .33, 14, true); tube('car', '#a4a5a1', [s * (W), .33, zz], [s * (W + .045), .33, zz], .2, .17, 10, true); tube('car', '#6d6e6a', [s * W, .33, zz], [s * (W + .06), .33, zz], .07, .05, 8, true); }
    const sx = s * (W + .012); for (const d of [.82, -.22, -1.2]) box('car', shade(col, .45), sx, .68, d, .012, .46, .018);
    for (const d of [-.1, -1.05]) box('car', chrome, sx, .8, d, .03, .035, .16);
    if (!taxi) { box('car', blk, sx, .56, 0, .025, .05, 4.1); box('car', chrome, sx, .59, 0, .02, .012, 4.1); } 
    box('car', taxi ? chrome : col, s * (W + .1), belt + .06, .72, .18, .12, .08); tube('car', chrome, [s * .85, belt - .02, .74], [s * (W + .06), belt + .04, .74], .02, .02, 4);
    if (taxi) { const a = s > 0 ? [1.9, -2.2] : [-2.2, 1.9], X = s * (W + .022); poly('atlas', '#fff', [[X, .8, a[0]], [X, .8, a[1]], [X, .91, a[1]], [X, .91, a[0]]], cell('check')); const d = s > 0 ? [.45, .03] : [.03, .45]; poly('atlas', '#fff', [[X, .44, d[0]], [X, .44, d[1]], [X, .76, d[1]], [X, .76, d[0]]], cell('door')); const e = s > 0 ? [.25, -1.4] : [-1.4, .25], rx = s * (wr + .035); poly('atlas', '#fff', [[rx + s*.03, roof - .09, e[0]], [rx + s*.03, roof - .09, e[1]], [rx, roof - .02, e[1]], [rx, roof - .02, e[0]]], cell('check', 0, 0, .5, 1)); } }
  loft('car', col, [[z[1] - .06, wr, roof - .05], [z[1] + .15, wr - .03, roof + .03], [z[2] - .18, wr - .03, roof + .03], [z[2] + .05, wr, roof - .05]].map(([zz, w, y]) => [[-w, roof - .08, zz], [w, roof - .08, zz], [w, roof - .03, zz], [w * .8, y, zz], [-w * .8, y, zz], [-w, roof - .03, zz]]));
  const F = taxi ? 2.36 : 2.47;
  // bumpers
  if (taxi) { for (const s of [1, -1]) { box('car', chrome, 0, .42, s * 2.52, 1.75, .2, .16); tube('car', chrome, [-.9, .42, s * 2.5], [-.9, .42, s * 2.1], .1, .08, 6, true); tube('car', chrome, [.9, .42, s * 2.5], [.9, .42, s * 2.1], .1, .08, 6, true); for (const x of [-.5, .5]) box('car', '#cfd0cb', x, .46, s * 2.6, .12, .32, .1); } }
  else for (const s of [1, -1]) { box('car', blk, 0, .46, s * 2.53, 1.78, .2, .18); box('car', chrome, 0, .55, s * 2.55, 1.8, .05, .18); }
  // faces
  box('car', '#3a3b38', 0, .66, F, taxi ? 1 : .72, taxi ? .26 : .2, .04); const nb = taxi ? 5 : 12;
  for (let i = 0; i < nb; i++) taxi ? box('car', chrome, 0, .55 + i * .055, F + .03, 1 - i * .04, .02, .03) : box('car', chrome, -.33 + i * .06, .66, F + .025, .018, .19, .02);
  box('car', chrome, 0, taxi ? .82 : .775, F + .01, taxi ? .9 : .76, .03, .07);
  for (const s of [1, -1]) { if (taxi) { tube('car', chrome, [s * .63, .76, F - .1], [s * .63, .76, F + .06], .14, .15, 12, true); tube('car', '#e9ecdf', [s * .63, .76, F], [s * .63, .76, F + .08], .115, .1, 12, true); box('car', '#d9822e', s * .64, .57, F + .03, .2, .07, .04); }
    else { box('car', chrome, s * .59, .67, F, .42, .2, .04); for (const x of [.5, .69]) box('car', '#e6eadf', s * x, .67, F + .02, .16, .14, .03); box('car', '#cf7a2c', s * .83, .67, F - .05, .06, .15, .1); }
    box('car', '#9c2420', s * .6, .7, -F - .02 - (taxi ? .07 : 0), .36, .15, .05); box('car', '#d9c9a8', s * .36, .7, -F - .02 - (taxi ? .07 : 0), .1, .13, .05); }
  for (const s of [0, PI]) at(0, 0, 0, s, () => pic('plate', 0, .46, 2.64 + (taxi ? .03 : 0), .32, .15));
  box('car', blk, 0, belt + .01, z[3] + .04, 1.4, .02, .1);
  if (taxi) { box('car', '#e2b32a', 0, roof + .11, -.1, .62, .18, .24); pic('fam', 0, roof + .11, .025, .58, .17); at(0, 0, 0, PI, () => pic('fam', 0, roof + .11, .225, .58, .17)); tube('car', chrome, [0, 1.04, 2], [0, 1.08, 1.7], .03, .02, 4); }
}
// ---- people frozen mid-stride
export function person(stand = false, s = 1) {
  const sk = pick(['#c79a78', '#a87652', '#dcb592', '#7d553b']), sh = pick(['#7a4a2c', '#b5b9ae', '#9c3f3a', '#4a6074', '#5d6b4a', '#d8ceb4', '#3f4a4e']), pn = pick(['#3c4148', '#4f5a66', '#6b5b48', '#2f3236', '#8a7d66']), hr = pick(['#2a201a', '#4b3424', '#1e1a18', '#7a5a38']), st = stand ? .04 : rnd(.2, .34), skirt = rnd() < .2;
  blob(0, .025, 0, 1.1, 1.3); at(0, 0, 0, 0, () => {
    for (const k of [1, -1]) { const hip = [k * .1, .88, 0], kn = [k * .1, .48, k * st * .55 + .05], an = [k * .1, .08, k * st - (stand ? 0 : .03)]; tube('c2', skirt ? sk : pn, hip, kn, .095, .075, 7); tube('c2', skirt ? sk : pn, kn, an, .078, .06, 7); box('c2', '#2b2622', k * .1, .045, an[2] + .05, .1, .09, .27);
      const sd = [k * .23, 1.4, 0], el = [k * .28, 1.14, -k * st * .35 - .02], ha = [k * .26, .9, -k * st * .8 + .08]; tube('c2', sh, sd, el, .06, .05, 6); tube('c2', rnd() < .5 ? sk : sh, el, ha, .045, .037, 6); ball('c2', sk, ...ha, .048, 1.2, 6); }
    if (skirt) tube('c2', pn, [0, .93, 0], [0, .56, 0], .185, .25, 9);
    loft('c2', sh, [[.84, .17, .11], [1.05, .165, .11], [1.32, .22, .13], [1.45, .17, .1], [1.49, .07, .06]].map(([y, w, d]) => [...Array(8)].map((_, i) => { const a = -(i + .5) / 8 * 2 * PI; return [w * Math.cos(a), y, d * Math.sin(a)]; })));
    tube('c2', sk, [0, 1.46, 0], [0, 1.57, .01], .05, .05, 6); ball('c2', sk, 0, 1.66, .02, .105, 1.2, 8); ball('c2', hr, 0, 1.7, -.02, .115, 1.05, 8); }, s);
}
export function bench() { const wd = '#a39267', mt = '#6f726c'; blob(0, .02, 0, 2.9, 1.3);
  for (const x of [-1, 1]) { box('c', mt, x, .22, .25, .1, .44, .1); box('c', mt, x, .48, -.26, .1, .96, .1, { rx: -.12 }); box('c', mt, x, .42, 0, .09, .08, .6); box('c', mt, x, .66, .05, .08, .06, .55); box('c', mt, x, .54, .27, .07, .26, .07); }
  for (let i = 0; i < 4; i++) box('wood', wd, 0, .48, .27 - i * .145, 2.3, .045, .125); for (let i = 0; i < 4; i++) box('wood', wd, 0, .6 + i * .125, -.22 - i * .022, 2.3, .105, .045, { rx: -.15 }); }
export function lamp() { const c = '#4a4b4a'; blob(0, .02, 0, 1.2, 1.2); tube('c', c, [0, 0, 0], [0, .25, 0], .26, .22, 8, true); tube('c', c, [0, .25, 0], [0, 1, 0], .17, .12, 8); tube('c', c, [0, 1, 0], [0, 1.08, 0], .17, .17, 8, true); tube('c', c, [0, 1.08, 0], [0, 4.4, 0], .09, .065, 8); tube('c', c, [0, 4.4, 0], [0, 4.55, 0], .09, .2, 8, true); ball('glow', '#f6f1e2', 0, 4.84, 0, .34, 1, 14); }
export function pole() { const w = '#8a7360'; tube('wood', w, [0, -1, 0], [0, 8.6, 0], .19, .14, 8, true); box('wood', w, 0, 7.9, 0, 2, .16, .14); for (const x of [-.85, .85]) { tube('c', '#5d4a40', [x, 7.98, 0], [x, 8.25, 0], .06, .05, 6, true); tube('c', '#77736c', [x * .8, 7.85, .08], [0, 7.3, .1], .025, .025, 4); } let p = [.1, 6.3, 0]; for (let i = 1; i <= 6; i++) { const t = i / 6, q = [.1 + 2.3 * t, 6.3 + 1.35 * Math.sin(t * PI / 2), 0]; tube('c', '#8d9294', p, q, .05, .045, 6); p = q; } box('c', '#9aa0a2', 2.75, 7.62, 0, .9, .16, .3, { taper: .7 }); box('glow', '#e9e6d4', 2.8, 7.53, 0, .6, .05, .22); }
export function palm(h) { const lean = rnd(-.06, .06) * h, n = 7; const P = t => [lean * t * t, h * t, 0]; for (let i = 0; i < n; i++) tube('c', i % 2 ? '#8b7a64' : '#7d6c57', P(i / n), P((i + 1) / n), .3 - .15 * i / n + .03, .27 - .15 * i / n, 7); const [cx, cy] = P(1); ball('c2', '#7a6a3f', cx, cy - .25, 0, .36, 1.3, 7);
  const nf = 17; for (let f = 0; f < nf; f++) { const a = f * 2.4, up = f < 6 ? 1.1 : f < 12 ? .35 : -.5, len = rnd(2.5, 3.2), c = Math.cos(a), s = Math.sin(a), K = 7, Q = t => { const r = len * t * (up > 1 ? .75 : 1) * (1 - .15 * t), y = up * 1.25 * t - 2.1 * t * t * (up < 0 ? .75 : 1); return [cx + c * r, cy + y, s * r]; }, col = f < 12 ? pick(['#5f7f45', '#54743f', '#6c8a4b']) : pick(['#7d7a48', '#6a7040']);
    for (let k = 0; k < K; k++) { const A = Q(k / K), B = Q((k + 1) / K), w = .62 * Math.sin((k + .9) / (K + .6) * PI) + .1; for (const e of [1, -1]) { const t = [B[0] - s * w * e + c * .15, B[1] - w * .45, B[2] + c * w * e + s * .15], up3 = norm([s * e * -.3, 1, c * e * .3]); poly('leaf', [shade(col, .85), col, shade(col, 1.15)], [A, B, t], null, [up3, up3, up3]); } } } }
export function building(w, d, h, col, o = {}) { const fl = Math.max(1, Math.round(h / 3.3)), fh = h / fl, tr = '#e2d9c2'; box('c', col, 0, h/2, 0, w, h, d); box('c', o.cap || tr, 0, h + .15, 0, w + .5, .3, d + .5); box('c', shade(col, .95), 0, h + .55, 0, w, .6, d); box('c', '#8f877a', 0, h + .87, 0, w - .5, .05, d - .5);
  if (o.roof) hip('c', o.roof, w, d, h + .3, 2, .6);
  for (const [a, len, dep] of [[0, w, d], [PI/2, d, w], [-PI/2, d, w]]) at(0, 0, 0, a, () => { const n = Math.max(1, Math.floor(len / 2.6)), g = len / n; for (let f = o.shop && !a ? 1 : 0; f < fl; f++) { if (o.strip) { const y = (f + .5) * fh; poly('c', ['#50646e', '#50646e', '#8fa5ae', '#8fa5ae'], [[-len/2 + .5, y - .7, dep/2 + .03], [len/2 - .5, y - .7, dep/2 + .03], [len/2 - .5, y + .7, dep/2 + .03], [-len/2 + .5, y + .7, dep/2 + .03]]); for (let i = 1; i < n; i++) box('c', col, -len/2 + i * g, y, dep/2 + .04, .3, 1.4, .08); } else for (let i = 0; i < n; i++) win(-len/2 + (i + .5) * g, (f + .52) * fh, dep/2 + .03, 1.15, 1.45, tr); if (f) box('c', tr, 0, f * fh, dep/2 + .05, len, .14, .16); }
    if (o.shop && !a) { for (let i = 0; i < n; i++) win(-len/2 + (i + .5) * g, 1.4, dep/2 + .03, g - .6, 2.1, o.shop, ['#39494f', '#4c4a40', '#8b9a97', '#6f8488']); awning(-len/2 + .2, len/2 - .2, 3.2, 2.7, dep/2, 1.2, o.shop, CRM, .5); } }); }
export function lighthouse() { const b = ['#b8473f', '#e8e2d4'], H = 22, r = t => 3 - 1.1 * t; tube('c', '#9a9488', [0, -2, 0], [0, .8, 0], 3.6, 3.5, 14, true); for (let i = 0; i < 5; i++) tube('c2', b[i % 2], [0, .8 + i * H/5, 0], [0, .8 + (i + 1) * H/5, 0], r(i/5), r((i + 1)/5), 16); tube('c', '#5b5552', [0, 22.8, 0], [0, 23.3, 0], 2.7, 2.7, 16, true); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, e = (i + 1) / 14 * 2 * PI, p = q => [2.6 * Math.cos(q), 0, 2.6 * Math.sin(q)]; const A = p(a), E = p(e); tube('c', '#d8d3c6', [A[0], 23.3, A[2]], [A[0], 24.3, A[2]], .05, .05, 4); tube('c', '#d8d3c6', [A[0], 24.3, A[2]], [E[0], 24.3, E[2]], .05, .05, 4); } tube('c', '#8fa3a8', [0, 23.3, 0], [0, 26, 0], 1.45, 1.45, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; tube('c', '#a2423b', [1.5 * Math.cos(a), 23.3, 1.5 * Math.sin(a)], [1.5 * Math.cos(a), 26, 1.5 * Math.sin(a)], .07, .07, 4); } tube('c2', '#a2423b', [0, 26, 0], [0, 28, 0], 1.9, .2, 12); tube('c', '#4b4643', [0, 28, 0], [0, 29.4, 0], .06, .03, 4);
  at(8, 0, -3, .3, () => { box('c', '#e3dccb', 0, 1.8, 0, 9, 3.6, 5.5); hip('c', '#b0523f', 9, 5.5, 3.6, 2.2); for (const a of [0, PI]) at(0, 0, 0, a, () => [-3, 0, 3].forEach(x => win(x, 2, 2.78, 1.1, 1.3))); }); }
export function bumperCar(c) { loft('c2', c, [[-1, .5, .5], [-.85, .68, .62], [.6, .68, .55], [1, .45, .42]].map(([z, w, h]) => [[-w, .15, z], [w, .15, z], [w, h, z], [-w, h, z]])); loft('c2', '#2b2a28', [[-1.1, .6], [-.9, .8], [.7, .8], [1.12, .5]].map(([z, w]) => [[-w, .14, z], [w, .14, z], [w, .3, z], [-w, .3, z]])); box('c2', '#4b3b32', 0, .72, -.45, .9, .5, .14); tube('c2', '#3a3a38', [0, .55, .35], [0, .85, .1], .03, .03, 5); tube('c', '#8d9294', [0, .5, -.9], [0, 2.4, -.95], .025, .02, 5); }
