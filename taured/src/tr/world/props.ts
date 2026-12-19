// The story props that move: the Taured passport (cover swinging, nationality typing in, visa pages fanning with stamps
// thudding in, the red-pencil circle round "11 SEP 88"), the folded map of Europe (slaps down, unfolds, Andorra), the
// police file (slams down, opens on the report and a drawn photo), the newspapers and the English page with "Taured"
// underlined, the homemade passport, the traveller's checks, the cell calendar and the crossed-out card on the corkboard.
// Each prop is a group in the world (Blender coordinates); its textures are canvases redrawn only when their state changes.
import * as THREE from 'three';
import {P} from '../palette';
import {Z, ink, newId, toon} from '../materials';
import {drawPassport, PASSPORT_H, PASSPORT_W} from '../passport';
import {drawTraveller, setLine, T0} from '../chars/draw2d';
import {rng} from '../math';

const FONT = '"Space Grotesk", "DejaVu Sans", sans-serif', MONO = '"Liberation Mono", "DejaVu Sans Mono", monospace';
const JP = '"Noto Sans JP", sans-serif';

/** a canvas-backed texture that redraws when its key changes */
class Sheet {
  c = document.createElement('canvas'); g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; key = '';
  constructor(w: number, h: number) {
    this.c.width = w; this.c.height = h; this.g = this.c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 8;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.generateMipmaps = true;
  }
  draw(key: string, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (key === this.key) return; this.key = key;
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.c.width, this.c.height); fn(this.g, this.c.width, this.c.height); this.tex.needsUpdate = true;
  }
}
/** a flat card (lying in XY, facing +Z) with a texture */
function card(w: number, h: number, tex: THREE.Texture | null, col = '#FFFFFF', zone: number = Z.hall, role: 'line' | 'crease' | 'none' = 'line', thick = 0) {
  const g = thick > 0 ? new THREE.BoxGeometry(w, h, thick) : new THREE.PlaneGeometry(w, h);
  if (thick > 0) g.translate(0, 0, thick / 2);
  const m = toon({lit: col, shade: col, map: tex ?? undefined, zone, interior: true, side: THREE.DoubleSide, t1: -2});
  const mesh = new THREE.Mesh(g, m); ink(mesh, role, newId()); return mesh;
}
/** a two-sided leaf: top face (+Z) and bottom face (-Z, u mirrored so it reads right once the leaf is flipped over) */
function leafPair(w: number, h: number, top: THREE.Texture | null, topCol: string, bot: THREE.Texture | null, botCol: string, zone: number) {
  const g = new THREE.Group();
  const a = card(w, h, top, topCol, zone, 'line'); a.position.z = 0.0008; g.add(a);
  const bg = new THREE.PlaneGeometry(w, h); bg.rotateY(Math.PI);
  const bm = toon({lit: botCol, shade: botCol, map: bot ?? undefined, zone, interior: true, t1: -2});
  const b = new THREE.Mesh(bg, bm); ink(b, 'line', newId()); b.position.z = -0.0008; g.add(b);
  return g;
}
const setZone = (o: THREE.Object3D, zone: number) => o.traverse((m: any) => { if (m.material?.uniforms?.uZone) { m.material.uniforms.uZone.value = zone; m.material.uniforms.uUseIn.value = zone === Z.out ? 0 : 1; } });

// ============================================================ the Taured passport
export const PP = {w: 0.27, h: 0.2};        // data page size in metres (a storybook passport, a little larger than life)
export type PassState = {cover: number; typed: number; circle: number; visa: number; stampsN: number; flip: number; underline?: number; zone?: number};
export class TauredPassport {
  g = new THREE.Group(); page: THREE.Mesh; leaf = new THREE.Group(); leafMesh: THREE.Mesh; flips: THREE.Group[] = [];
  sPage = new Sheet(2048, 1536); sVisa = new Sheet(2048, 1536); sCover = new Sheet(1024, 768);
  constructor(W: THREE.Group) {
    W.add(this.g);
    const S = PP;
    // the open booklet: back cover (maroon) under the data page
    const back = card(S.w + 0.012, S.h + 0.012, null, P.passport, Z.hall, 'line', 0.003); this.g.add(back);
    this.page = card(S.w, S.h, this.sPage.tex, '#FFFFFF', Z.hall, 'none'); this.page.position.z = 0.0034; this.g.add(this.page);
    // the front cover leaf, hinged along the page's left edge (x = -w/2); 0 = lying open to the left, PI = closed on the page
    this.leaf.position.set(-S.w / 2, 0, 0.0035); this.g.add(this.leaf);
    const inner = new Sheet(512, 384); inner.draw('i', (g, w, h) => { g.fillStyle = P.passportPage; g.fillRect(0, 0, w, h); g.globalAlpha = 0.16; g.strokeStyle = P.slate; g.lineWidth = 2;
      for (let i = 0; i < 16; i++) { g.beginPath(); for (let x = 0; x <= w; x += 10) { const y = 20 + i * 23 + Math.sin(x / 40 + i * 0.6) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = P.passport; g.lineWidth = 16; g.strokeRect(0, 0, w, h); });
    const lp = leafPair(S.w + 0.012, S.h + 0.012, inner.tex, '#FFFFFF', this.sCover.tex, '#FFFFFF', Z.hall); lp.position.x = -(S.w + 0.012) / 2; this.leaf.add(lp);
    this.leafMesh = lp.children[0] as THREE.Mesh;
    // three loose visa pages that fan over (beat 6)
    for (let i = 0; i < 3; i++) { const fg = new THREE.Group(); fg.position.set(-S.w / 2, 0, 0.0036 + i * 0.0002); const pm = card(S.w * 0.98, S.h * 0.97, null, '#E3DCCB', Z.hall, 'line');
      pm.position.x = S.w * 0.49; fg.add(pm); this.g.add(fg); this.flips.push(fg); }
    this.sCover.draw('c', (g, w, h) => {
      g.fillStyle = P.passport; g.fillRect(0, 0, w, h);
      g.save(); g.translate(w, 0); g.scale(-1, 1); // drawn mirrored: we see it from the inside when open
      g.restore();
      g.fillStyle = '#C9B98F'; g.textAlign = 'center'; g.font = `700 70px ${FONT}`; g.fillText('PASSPORT', w / 2, 170); g.font = `700 54px ${FONT}`; g.fillText('TAURED', w / 2, 640);
      g.strokeStyle = '#C9B98F'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 400, 120, 0, Math.PI * 2); g.stroke();
      g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; const x = w / 2 + Math.cos(a) * 80, y = 400 + Math.sin(a) * 80; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
      g.strokeStyle = P.ink; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    });
  }
  set(pos: [number, number, number], yaw: number, s: PassState) {
    this.g.position.set(...pos); this.g.rotation.set(0, 0, yaw);
    // the data page / visa spread
    if (s.visa < 0.5) {
      this.sPage.draw(`p${Math.round(s.typed * 14)}|${Math.round(s.circle * 60)}|${Math.round((s.underline ?? 0) * 40)}`, (g, w, h) => {
        const k = w / (PASSPORT_W + 28); g.setTransform(k, 0, 0, k, 14 * k, 12 * k + (h - (PASSPORT_H + 26) * k) / 2);
        drawPassport(g, {typed: s.typed, circleDob: s.circle, underline: s.underline ?? 0});
      });
      (this.page.material as THREE.ShaderMaterial).uniforms.map.value = this.sPage.tex;
    } else {
      const n = Math.round(s.stampsN);
      this.sVisa.draw(`v${n}`, (g, w, h) => drawVisa(g, w, h, n));
      (this.page.material as THREE.ShaderMaterial).uniforms.map.value = this.sVisa.tex;
    }
    this.leaf.rotation.set(0, s.cover, 0);
    this.flips.forEach((f, i) => { const u = THREE.MathUtils.clamp(s.flip * 3 - i, 0, 1); f.visible = u > 0.001 && u < 0.999; f.rotation.set(0, -u * Math.PI * 0.985, 0); });
    if (s.zone !== undefined) setZone(this.g, s.zone);
  }
}
/** visa pages: a spread of entry stamps (rectangles, circles, triangles), the last ones TOKYO */
function drawVisa(g: CanvasRenderingContext2D, w: number, h: number, n: number) {
  g.fillStyle = P.passportPage; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.16; g.strokeStyle = P.slate; g.lineWidth = 3;
  for (let i = 0; i < 30; i++) { g.beginPath(); for (let x = 0; x <= w; x += 30) { const y = 60 + i * 50 + Math.sin(x / 120 + i) * 14; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
  g.fillStyle = '#5A6B7F'; g.font = `700 34px ${FONT}`; g.textAlign = 'left'; g.fillText('VISAS', 60, 70);
  const R = rng(7);
  const list = [['PARIS', 'r'], ['MADRID', 'c'], ['LISBON', 't'], ['ROMA', 'r'], ['CAIRO', 'c'], ['BOMBAY', 'r'], ['ATHENS', 't'], ['TOKYO', 'c'], ['TOKYO', 'r'], ['TOKYO', 'c']];
  const cols = ['#2B3F62', '#7A3B3B', '#3E6A7A', '#4A3D33', '#2B3F62', '#7A3B3B', '#3E6A7A', '#B8343A', '#B8343A', '#B8343A'];
  for (let i = 0; i < Math.min(n, list.length); i++) {
    const cx = 260 + (i % 4) * 470 + R() * 60, cy = 300 + Math.floor(i / 4) * 450 + R() * 50, a = (R() - 0.5) * 0.5;
    g.save(); g.translate(cx, cy); g.rotate(a); g.strokeStyle = cols[i]; g.fillStyle = cols[i]; g.lineWidth = 10; g.globalAlpha = 0.85;
    const [name, kind] = list[i];
    if (kind === 'r') { g.strokeRect(-190, -110, 380, 220); g.strokeRect(-170, -90, 340, 180); }
    else if (kind === 'c') { g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke(); }
    else { g.beginPath(); g.moveTo(0, -150); g.lineTo(170, 110); g.lineTo(-170, 110); g.closePath(); g.stroke(); }
    g.textAlign = 'center'; g.font = `700 ${name === 'TOKYO' ? 64 : 56}px ${MONO}`; g.fillText(name, 0, 18);
    g.font = `700 30px ${MONO}`; g.fillText(['12 MAR 51', '03 JUN 51', '19 SEP 52', '07 JAN 53', '22 APR 53', '30 AUG 53', '14 NOV 53', '02 FEB 52', '09 OCT 52', '25 MAY 53'][i], 0, 66);
    g.restore();
  }
  g.globalAlpha = 1; g.strokeStyle = P.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
}

// ============================================================ the folded map (Europe; France, Spain, the tiny dot between)
export class FoldMap {
  g = new THREE.Group(); quads: THREE.Mesh[] = []; hingeR = new THREE.Group(); hingeT = new THREE.Group(); sheet = new Sheet(2048, 1536);
  W = 0.62; H = 0.46;
  constructor(W: THREE.Group) {
    W.add(this.g);
    this.sheet.draw('m', drawMap);
    const qw = this.W / 2, qh = this.H / 2;
    const mk = (u0: number, v0: number) => { const geo = new THREE.PlaneGeometry(qw, qh); const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
      const m = toon({lit: '#FFFFFF', shade: '#D8D2C4', map: this.sheet.tex, zone: Z.hall, interior: true, side: THREE.DoubleSide, t1: -2});
      const mesh = new THREE.Mesh(geo, m); ink(mesh, 'line', newId()); return mesh; };
    // bottom-left quarter fixed; bottom-right on hingeR (x = 0); top half on hingeT (y = 0) with its own right hinge
    const bl = mk(0, 0); bl.position.set(-qw / 2, -qh / 2, 0); this.g.add(bl);
    this.hingeR.position.set(0, 0, 0.0005); this.g.add(this.hingeR); const br = mk(0.5, 0); br.position.set(qw / 2, -qh / 2, 0); this.hingeR.add(br);
    this.hingeT.position.set(0, 0, 0.001); this.g.add(this.hingeT);
    const tl = mk(0, 0.5); tl.position.set(-qw / 2, qh / 2, 0); this.hingeT.add(tl);
    const hr2 = new THREE.Group(); hr2.position.set(0, 0, 0.0005); this.hingeT.add(hr2); const tr = mk(0.5, 0.5); tr.position.set(qw / 2, qh / 2, 0); hr2.add(tr);
    this.quads = [bl, br, tl, tr]; (this as any).hr2 = hr2;
  }
  /** unfold 0 (a folded quarter) .. 1 (flat); vis hides it */
  set(pos: [number, number, number], yaw: number, unfold: number, vis: boolean) {
    this.g.visible = vis; if (!vis) return;
    this.g.position.set(...pos); this.g.rotation.set(0, 0, yaw);
    const a = THREE.MathUtils.clamp(unfold * 2, 0, 1), b2 = THREE.MathUtils.clamp(unfold * 2 - 1, 0, 1);
    // first the top half swings down from folded-under (PI) to flat, then the right half swings out
    this.hingeT.rotation.set((1 - a) * Math.PI * 0.995, 0, 0);
    this.hingeR.rotation.set(0, -(1 - b2) * Math.PI * 0.995, 0);
    ((this as any).hr2 as THREE.Group).rotation.set(0, (1 - b2) * Math.PI * 0.995, 0);
  }
}
function drawMap(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#5E7E8E'; g.fillRect(0, 0, w, h);                // sea
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const land = (pts: number[][], col: string) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 6; g.strokeStyle = P.ink; g.stroke(); };
  // a simplified Western Europe: France, Spain + Portugal, Italy, Britain, the rest
  land([[0.44, 0.0], [1.0, 0.0], [1.0, 0.62], [0.86, 0.58], [0.78, 0.66], [0.7, 0.6], [0.62, 0.5], [0.56, 0.34], [0.5, 0.22]], '#B9AE8E');   // the continent (east)
  land([[0.3, 0.2], [0.5, 0.16], [0.6, 0.3], [0.64, 0.46], [0.6, 0.58], [0.5, 0.62], [0.4, 0.6], [0.34, 0.52], [0.35, 0.38], [0.24, 0.32], [0.26, 0.24]], '#D5C9A4'); // France
  land([[0.06, 0.6], [0.36, 0.6], [0.44, 0.63], [0.5, 0.66], [0.46, 0.76], [0.4, 0.88], [0.26, 0.96], [0.1, 0.94], [0.06, 0.84], [0.02, 0.7]], '#C9B98F');            // Iberia
  land([[0.7, 0.62], [0.78, 0.66], [0.86, 0.8], [0.92, 0.94], [0.86, 0.96], [0.78, 0.82], [0.72, 0.72]], '#C2B48C');                                                  // Italy
  land([[0.18, 0.0], [0.3, 0.0], [0.32, 0.12], [0.26, 0.16], [0.2, 0.14], [0.16, 0.06]], '#C2B48C');                                                                   // Britain
  // labels
  g.fillStyle = '#2B3F62'; g.textAlign = 'center'; g.font = `700 92px ${FONT}`; g.fillText('FRANCE', 0.46 * w, 0.42 * h);
  g.fillText('SPAIN', 0.24 * w, 0.8 * h); g.font = `700 60px ${FONT}`; g.fillText('ITALY', 0.82 * w, 0.78 * h);
  // the tiny dot between France and Spain (Andorra) and its label
  const ax = 0.415 * w, ay = 0.615 * h;
  g.fillStyle = '#7A3B3B'; g.beginPath(); g.arc(ax, ay, 14, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.strokeStyle = P.ink; g.stroke();
  g.fillStyle = P.ink; g.font = `700 40px ${FONT}`; g.fillText('ANDORRA', ax + 40, ay + 70);
  g.strokeStyle = P.ink; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
}
export const MAP_ANDORRA = {u: 0.415, v: 0.615};

// ============================================================ the police file folder
export class PoliceFile {
  g = new THREE.Group(); cover = new THREE.Group(); inside: THREE.Mesh; sIn = new Sheet(2048, 1400); sCov = new Sheet(1024, 700); W = 0.34; H = 0.24;
  constructor(W: THREE.Group) {
    W.add(this.g);
    const back = card(this.W + 0.01, this.H + 0.01, null, P.folder, Z.office, 'line', 0.004); this.g.add(back);
    this.inside = card(this.W * 0.98, this.H * 0.97, this.sIn.tex, '#FFFFFF', Z.office, 'none'); this.inside.position.z = 0.0045; this.g.add(this.inside);
    this.cover.position.set(-this.W / 2, 0, 0.005); this.g.add(this.cover);
    const cm = leafPair(this.W + 0.01, this.H + 0.01, this.sCov.tex, '#FFFFFF', null, P.folderShade, Z.office); cm.position.x = (this.W + 0.01) / 2; this.cover.add(cm);
    this.sCov.draw('c', (g, w, h) => {
      g.fillStyle = P.folder; g.fillRect(0, 0, w, h); g.fillStyle = '#A8986E'; g.fillRect(0, 0, w, 60);
      g.fillStyle = '#2A2F3A'; g.font = `700 64px ${FONT}`; g.textAlign = 'left'; g.fillText('POLICE RECORD', 70, 200); g.font = `700 44px ${FONT}`; g.fillText('TOKYO · 1959', 70, 270);
      g.font = `700 60px ${JP}`; g.fillText('警察', 70, 370);
      g.save(); g.translate(720, 460); g.rotate(-0.18); g.strokeStyle = '#B8343A'; g.fillStyle = '#B8343A'; g.lineWidth = 9; g.strokeRect(-170, -60, 340, 120); g.font = `700 54px ${FONT}`; g.textAlign = 'center'; g.fillText('CLOSED', 0, 20); g.restore();
      g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    });
    this.sIn.draw('i', (g, w, h) => {
      g.fillStyle = P.paper; g.fillRect(0, 0, w, h);
      // the drawn photo, paper-clipped (no real face)
      g.save(); g.translate(120, 140); g.rotate(-0.04); g.fillStyle = '#C3CCD8'; g.fillRect(0, 0, 420, 520);
      g.save(); g.beginPath(); g.rect(0, 0, 420, 520); g.clip(); const s = 640; g.translate(210, 520 + s * 0.98); g.scale(s, -s); setLine(5 / s); drawTraveller(g, {...T0, expr: 'calm'}); g.restore();
      g.strokeStyle = P.ink; g.lineWidth = 8; g.strokeRect(0, 0, 420, 520);
      g.strokeStyle = '#8C96A4'; g.lineWidth = 10; g.beginPath(); g.moveTo(170, -30); g.lineTo(170, 60); g.arc(200, 60, 30, Math.PI, 0, true); g.lineTo(230, -10); g.stroke(); g.restore();
      // typed report lines (generic), one heading
      g.fillStyle = '#2A2F3A'; g.font = `700 54px ${MONO}`; g.textAlign = 'left'; g.fillText('REPORT  No. 1959-10', 640, 190);
      g.font = `700 40px ${MONO}`; g.fillText('NAME:  "JOHN ZEGRUS"', 640, 290); g.fillText('CHARGE: ATTEMPTED FRAUD', 640, 360); g.fillText('PASSPORT: HOMEMADE', 640, 430);
      for (let i = 0; i < 12; i++) { g.fillStyle = '#8D8B86'; g.fillRect(640, 500 + i * 56, 900 + ((i * 137) % 280), 16); }
      for (let i = 0; i < 6; i++) { g.fillStyle = '#8D8B86'; g.fillRect(120, 760 + i * 56, 420 - ((i * 71) % 120), 16); }
      g.strokeStyle = P.ink; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
    });
  }
  set(pos: [number, number, number], yaw: number, open: number, vis: boolean) {
    this.g.visible = vis; if (!vis) return;
    this.g.position.set(...pos); this.g.rotation.set(0, 0, yaw);
    this.cover.rotation.set(0, -Math.PI * open * 0.995, 0);
  }
}

// ============================================================ newspapers + the English page
export class Papers {
  g = new THREE.Group(); jp: THREE.Mesh[] = []; en: THREE.Mesh; sEn = new Sheet(1400, 1900); sJp = new Sheet(1400, 1900);
  constructor(W: THREE.Group) {
    W.add(this.g);
    this.sJp.draw('j', (g, w, h) => {
      g.fillStyle = '#E7E2D6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2A2F3A'; g.fillRect(40, 40, w - 80, 10); g.fillRect(40, 190, w - 80, 6);
      g.font = `700 110px ${JP}`; g.textAlign = 'right'; g.fillText('新聞', w - 70, 160);
      g.font = `700 34px ${FONT}`; g.textAlign = 'left'; g.fillText('1959 · 10', 60, 150);
      // vertical columns of generic text marks (no readable copy)
      const R = rng(3);
      for (let c = 0; c < 15; c++) { const x = w - 90 - c * 84;
        for (let k = 0; k < 40; k++) { if (R() < 0.08) continue; g.fillStyle = k < 3 && c % 5 === 0 ? '#2A2F3A' : '#7D7B76'; g.fillRect(x, 240 + k * 40, 44, 26); }
        g.fillStyle = '#B9B3A6'; g.fillRect(x - 22, 230, 3, 1620); }
      g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    });
    for (let i = 0; i < 2; i++) { const m = card(0.42, 0.57, this.sJp.tex, '#FFFFFF', Z.office, 'line'); m.position.set(i * 0.05 - 0.1, i * -0.04, 0.0006 * i); m.rotation.z = (i - 0.5) * 0.12; this.g.add(m); this.jp.push(m); }
    this.en = card(0.36, 0.49, this.sEn.tex, '#FFFFFF', Z.office, 'line'); this.en.position.z = 0.003; this.g.add(this.en);
  }
  /** jpY: scroll of the Japanese pages (m); enIn 0..1 slides the English page over; underline 0..1 */
  set(pos: [number, number, number], yaw: number, jpY: number, enIn: number, underline: number, vis: boolean) {
    this.g.visible = vis; if (!vis) return;
    this.g.position.set(...pos); this.g.rotation.set(0, 0, yaw);
    this.jp.forEach((m, i) => { m.position.y = jpY + i * -0.04; });
    this.en.visible = enIn > 0.001; this.en.position.set(0.55 * (1 - enIn) + 0.02, -0.02, 0.003); this.en.rotation.z = -0.06 + 0.1 * (1 - enIn);
    this.sEn.draw(`e${Math.round(underline * 40)}`, (g, w, h) => {
      g.fillStyle = '#EEEAE0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2A2F3A'; g.textAlign = 'center'; g.font = `700 52px ${FONT}`; g.fillText('HOUSE OF COMMONS', w / 2, 130); g.font = `700 40px ${FONT}`; g.fillText('29 JULY 1960', w / 2, 200);
      g.fillRect(80, 240, w - 160, 5);
      const R = rng(9);
      for (let i = 0; i < 26; i++) { const y = 320 + i * 58; if (i === 11) continue; g.fillStyle = '#8D8B86'; g.fillRect(90, y, w - 180 - R() * 260, 18); }
      // the one readable word, underlined in red pencil
      const y = 320 + 11 * 58 + 18; g.fillStyle = '#8D8B86'; g.fillRect(90, y - 18, 300, 18); g.fillRect(820, y - 18, 400, 18);
      g.fillStyle = '#2A2F3A'; g.font = `700 64px ${MONO}`; g.textAlign = 'left'; g.fillText('Taured', 430, y + 4);
      if (underline > 0) { g.strokeStyle = '#B8343A'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(420, y + 26); for (let k = 0; k <= 20; k++) { const u = (k / 20) * underline; g.lineTo(420 + u * 340, y + 26 + Math.sin(k * 1.3) * 4); } g.stroke(); }
      g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    });
  }
}

// ============================================================ the homemade passport (bank counter) + traveller's checks
export class Homemade {
  g = new THREE.Group(); s = new Sheet(1600, 1100); checks: THREE.Group = new THREE.Group();
  constructor(W: THREE.Group) {
    W.add(this.g);
    const m = card(0.25, 0.17, this.s.tex, '#FFFFFF', Z.bank, 'line', 0.004); this.g.add(m);
    this.s.draw('h', (g, w, h) => {
      g.fillStyle = '#B8A888'; g.fillRect(0, 0, w, h);                       // cardboard
      g.globalAlpha = 0.25; g.fillStyle = '#E8E0C8'; for (const [x, y, r] of [[300, 250, 120], [1200, 800, 160], [900, 200, 90]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0.4, 0, Math.PI * 2); g.fill(); } // glue smears
      g.globalAlpha = 1;
      g.strokeStyle = '#2A2F3A'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      // a hand-drawn crest (wobbly shield and lion-ish squiggle)
      g.save(); g.translate(800, 420); g.rotate(0.05); g.beginPath(); g.moveTo(-170, -190); g.lineTo(165, -200); g.lineTo(175, 30); g.quadraticCurveTo(20, 220, -5, 230); g.quadraticCurveTo(-160, 120, -180, 20); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(-90, 60); g.bezierCurveTo(-60, -110, 40, -40, 70, -120); g.bezierCurveTo(110, -20, 30, 40, 90, 110); g.stroke();
      g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-120 + i * 110, -260); g.lineTo(-95 + i * 110, -320); g.lineTo(-70 + i * 110, -260); } g.stroke(); g.restore();
      g.fillStyle = '#2A2F3A'; g.font = `700 110px ${FONT}`; g.save(); g.translate(800, 860); g.rotate(-0.04); g.textAlign = 'center'; g.fillText('P A S S P O R T', 0, 0); g.restore();
      // a crooked, smudged stamp
      g.save(); g.translate(1260, 200); g.rotate(0.42); g.globalAlpha = 0.6; g.strokeStyle = '#7A3B3B'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 1.7); g.stroke(); g.fillStyle = '#7A3B3B'; g.font = `700 46px ${MONO}`; g.textAlign = 'center'; g.fillText('OFFICIAL', 0, 16); g.restore();
      g.globalAlpha = 1; g.strokeStyle = '#4A3D33'; g.lineWidth = 6; g.setLineDash([22, 14]); g.strokeRect(40, 40, w - 80, h - 80); g.setLineDash([]); // hand-stitched edge
      g.strokeStyle = P.ink; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    });
    // a small stack of traveller's checks
    W.add(this.checks);
    const cs = new Sheet(800, 360);
    cs.draw('c', (g, w, h) => { g.fillStyle = '#C3D0C8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3E6A5A'; g.lineWidth = 6; g.strokeRect(20, 20, w - 40, h - 40);
      g.globalAlpha = 0.3; for (let i = 0; i < 18; i++) { g.beginPath(); for (let x = 0; x <= w; x += 20) { const y = 40 + i * 16 + Math.sin(x / 40 + i) * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#2A3F38'; g.font = `700 44px ${FONT}`; g.fillText("TRAVELLER'S CHEQUE", 50, 90); g.font = `700 96px ${MONO}`; g.fillText('100', 560, 290);
      g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h); });
    for (let i = 0; i < 3; i++) { const c = card(0.17, 0.077, cs.tex, '#FFFFFF', Z.bank, 'line'); c.position.set(i * 0.004, i * 0.003, i * 0.0012); c.rotation.z = (i - 1) * 0.05; this.checks.add(c); }
  }
  set(pos: [number, number, number], yaw: number, vis: boolean) { this.g.visible = vis; if (!vis) return; this.g.position.set(...pos); this.g.rotation.set(0, 0, yaw); }
  setChecks(pos: [number, number, number], yaw: number, vis: boolean) { this.checks.visible = vis; if (!vis) return; this.checks.position.set(...pos); this.checks.rotation.set(0, 0, yaw); }
}

// ============================================================ the cell calendar (12 pages flip up) and the corkboard card
export class Calendar {
  g = new THREE.Group(); pages: THREE.Group[] = [];
  constructor(W: THREE.Group, pos: [number, number, number]) {
    W.add(this.g); this.g.position.set(...pos);
    // hangs on the east wall of the cell (faces -x = west, into the cell)
    const months = ['OCT 1959', 'NOV 1959', 'DEC 1959', 'JAN 1960', 'FEB 1960', 'MAR 1960', 'APR 1960', 'MAY 1960', 'JUN 1960', 'JUL 1960', 'AUG 1960', 'SEP 1960', 'OCT 1960'];
    months.forEach((m, i) => {
      const s = new Sheet(400, 520);
      s.draw('p', (g, w, h) => { g.fillStyle = '#E3DCCB'; g.fillRect(0, 0, w, h); g.fillStyle = '#7A3B3B'; g.fillRect(0, 0, w, 120); g.fillStyle = '#E3DCCB'; g.font = `700 56px ${FONT}`; g.textAlign = 'center'; g.fillText(m, w / 2, 82);
        g.fillStyle = '#5A6B7F'; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillRect(28 + c * 50, 160 + r * 68, 36, 40);
        g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h); });
      const pg = new THREE.Group(); pg.position.set(-0.004 - (12 - i) * 0.0008, 0, 0); this.g.add(pg);
      const geo = new THREE.PlaneGeometry(0.32, 0.42); geo.translate(0, -0.21, 0);
      // geo X -> Blender -Y (reads left to right from the cell), geo Y -> +Z, normal -> -X (faces into the cell)
      geo.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
      const mat = toon({lit: '#FFFFFF', shade: '#D0CABC', map: s.tex, zone: Z.cell, interior: true, side: THREE.DoubleSide, t1: -2});
      const mesh = new THREE.Mesh(geo, mat); ink(mesh, 'line', newId());
      const holder = mesh;
      pg.add(holder); this.pages.push(pg);
    });
    this.pages.reverse(); // pages[0] = OCT 1959 on top (closest to the viewer)
  }
  /** flipped: 0..12 pages torn up so far */
  set(flipped: number) {
    this.pages.forEach((pg, i) => { const u = THREE.MathUtils.clamp(flipped - i, 0, 1); pg.rotation.set(0, u * Math.PI * 0.94, 0); pg.visible = u < 0.985; });
  }
}
export class WallCard {
  g = new THREE.Group(); s = new Sheet(700, 900);
  constructor(W: THREE.Group, pos: [number, number, number]) {
    W.add(this.g); this.g.position.set(...pos);
    const geo = new THREE.PlaneGeometry(0.48, 0.62); geo.rotateX(Math.PI / 2); // faces -y (south), upright
    const m = new THREE.Mesh(geo, toon({lit: '#FFFFFF', shade: '#D0CABC', map: this.s.tex, zone: Z.office, interior: true, side: THREE.DoubleSide, t1: -2})); ink(m, 'line', newId()); this.g.add(m);
  }
  set(crossed: number) {
    this.s.draw(`w${Math.round(crossed * 50)}`, (g, w, h) => {
      g.fillStyle = '#E3DCCB'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#C3CCD8'; g.fillRect(170, 50, 360, 430);
      g.save(); g.beginPath(); g.rect(170, 50, 360, 430); g.clip(); const s = 520; g.translate(350, 480 + s * 0.98); g.scale(s, -s); setLine(5 / s); drawTraveller(g, {...T0, expr: 'calm'}); g.restore();
      g.strokeStyle = P.ink; g.lineWidth = 7; g.strokeRect(170, 50, 360, 430);
      const labels = ['NAME', 'BORN', 'COUNTRY', 'PROFESSION', 'ADDRESS'];
      g.font = `700 34px ${MONO}`; g.textAlign = 'left';
      labels.forEach((l, i) => { const y = 560 + i * 66; g.fillStyle = '#2A2F3A'; g.fillText(l + ':', 60, y); g.fillStyle = '#8D8B86'; g.fillRect(330, y - 24, 300, 18);
        const u = THREE.MathUtils.clamp(crossed * labels.length - i, 0, 1);
        if (u > 0) { g.strokeStyle = '#B8343A'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(320, y - 14); g.lineTo(320 + 330 * u, y - 18 + Math.sin(u * 5) * 4); g.stroke(); } });
      g.fillStyle = '#B8343A'; g.font = `700 56px ${FONT}`; g.textAlign = 'center';
      if (crossed > 0.99) { g.save(); g.translate(350, 270); g.rotate(-0.25); g.strokeStyle = '#B8343A'; g.lineWidth = 10; g.strokeRect(-200, -60, 400, 110); g.fillText('UNVERIFIED', 0, 18); g.restore(); }
      g.strokeStyle = P.ink; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    });
  }
}
