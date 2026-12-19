// The Taured passport, redrawn in the Tiny Plots style from the image that circulates online
// (stories/man_from_taured/reference/online_taured_passport_fanmade.png). Same fields and the same giveaway details
// (born 11 SEP 1988, a modern machine-readable zone), so the film can zoom in on them in the reveal.
// Drawn in pixels, top-down, origin top-left of the open booklet. The photo is the drawn traveller, never a real face.
import {drawTraveller, setLine, T0} from './chars/draw2d';
import {P} from './palette';

export type PassportOpts = {
  typed?: number;       // 0..1: how much of "TAURED CITIZEN" has typed in (hook 0.5–1.1 s)
  circleDob?: number;   // 0..1: red-pencil circle drawn round the birth date (reveal beat)
  underline?: number;   // 0..1: red-pencil line drawn under TAURED in the header (the check)
};
export const PASSPORT_W = 1000, PASSPORT_H = 740;
const MONO = '"Liberation Mono", "Courier New", monospace', SANS = '"Space Grotesk", "DejaVu Sans", sans-serif';

export function drawPassport(ctx: CanvasRenderingContext2D, o: PassportOpts = {}) {
  const W = PASSPORT_W, H = PASSPORT_H, ink = P.ink;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // booklet cover peeking round the page
  ctx.fillStyle = P.passport; ctx.strokeStyle = ink; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-14, -12, W + 28, H + 26, 22); ctx.fill(); ctx.stroke();
  // data page
  ctx.fillStyle = P.passportPage; ctx.beginPath(); ctx.roundRect(0, 0, W, H, 12); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
  // guilloche: soft slate wave lines, then a pale blue-grey band behind the fields
  ctx.save(); ctx.beginPath(); ctx.roundRect(0, 0, W, H, 12); ctx.clip();
  ctx.globalAlpha = 0.16; ctx.strokeStyle = P.slate; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) { ctx.beginPath(); for (let x = 0; x <= W; x += 20) { const y = 70 + i * 22 + Math.sin(x / 70 + i * 0.6) * 9; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  ctx.globalAlpha = 0.18; ctx.strokeStyle = P.slate; ctx.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(150, 160, 30 + i * 9, 0, Math.PI * 2); ctx.stroke(); }   // the seal top-left
  ctx.globalAlpha = 1; ctx.restore();
  // header
  ctx.fillStyle = '#2B3F62'; ctx.font = `700 40px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('UNITED KINGDOM OF TAURED', W / 2 + 30, 62);
  ctx.textAlign = 'left'; ctx.font = `700 22px ${SANS}`; ctx.fillText('PASSPORT', 110, 112); ctx.fillText('PASSEPORT', 110, 138);
  // flag chip top-right
  ctx.fillStyle = '#2B3F62'; ctx.fillRect(W - 90, 36, 50, 30); ctx.fillStyle = P.passportPage; ctx.fillRect(W - 90, 48, 50, 6);
  ctx.beginPath(); ctx.arc(W - 65, 51, 7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(W - 90, 36, 50, 30);
  // photo: the drawn traveller on a cold blue-grey ground
  const px = 70, py = 165, pw = 220, ph = 270;
  ctx.fillStyle = '#C3CCD8'; ctx.fillRect(px, py, pw, ph);
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
  const s = 330; ctx.translate(px + pw / 2, py + ph + s * 0.98); ctx.scale(s, -s); setLine(4 / s);
  drawTraveller(ctx, {...T0, expr: 'calm'}); ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.strokeRect(px, py, pw, ph);
  // fields
  const lab = (t: string, x: number, y: number) => { ctx.fillStyle = '#5A6B7F'; ctx.font = `600 17px ${SANS}`; ctx.fillText(t, x, y); };
  const val = (t: string, x: number, y: number, sz = 30) => { ctx.fillStyle = ink; ctx.font = `700 ${sz}px ${MONO}`; ctx.fillText(t, x, y); };
  const fx = 330;
  lab('Type/Type', fx, 120); val('P', fx, 152); lab('Code/Code', 530, 120); val('TRD', 530, 152); lab('Passport No./Passeport No', 680, 120); val('925076473', 680, 152);
  lab('Surname/Nom', fx, 188); val('JENANSFER', fx, 220);
  lab('Given names/Prénoms', fx, 252); val('BERHODRICK', fx, 284);
  lab('Nationality/Nationalité', fx, 316);
  const nat = 'TAURED CITIZEN', n = Math.round(nat.length * (o.typed ?? 1));
  val(nat.slice(0, n), fx, 350, 34);
  if (n < nat.length) { ctx.fillStyle = ink; ctx.fillRect(fx + n * 20.5 + 2, 322, 4, 32); }            // typing caret
  lab('Date of birth/Date de naissance', fx, 384); val('11 SEP /SEPT 88', fx, 416);
  lab('Sex/Sexe', fx, 448); val('M', fx, 480); lab('Place of birth/Lieu de naissance', 420, 448); val('INFOPOLIS, TAURED', 420, 480, 26);
  lab('Date of issue/Date de délivrance', fx, 512); val('16 JUL /JUIL 1950', fx, 544, 26);
  lab('Date of expiry/Date d\'expiration', fx, 576); val('16 JUL /JUIL 1960', fx, 608, 26);
  // signature scribble
  ctx.strokeStyle = '#2B3F62'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(700, 600);
  for (let i = 0; i < 9; i++) ctx.bezierCurveTo(712 + i * 26, 540 + (i % 2) * 70, 722 + i * 26, 620, 734 + i * 26, 585 + (i % 3) * 10);
  ctx.stroke();
  // machine-readable zone (the second giveaway: 1954 passports had none)
  ctx.fillStyle = 'rgba(195,204,216,0.55)'; ctx.fillRect(0, H - 92, W, 92);
  ctx.fillStyle = ink; ctx.font = `700 25px ${MONO}`;
  ctx.fillText('P<TAURED<<<<JENANSFER<<<BERHODRICK<<<<<<<<<<<<<', 26, H - 54);
  ctx.fillText('9250764733GBR8809117M2007162<<<<<<<<<<<<<<<<08', 26, H - 18);
  // red-pencil underline under the country, TAURED (the officer's check): two quick strokes
  const ul = o.underline ?? 0;
  if (ul > 0) {
    ctx.font = `700 40px ${SANS}`;
    const full = ctx.measureText('UNITED KINGDOM OF TAURED').width, pre = ctx.measureText('UNITED KINGDOM OF ').width, wd = ctx.measureText('TAURED').width;
    const x0 = W / 2 + 30 - full / 2 + pre - 6, x1 = x0 + wd + 14;
    ctx.strokeStyle = '#B8343A'; ctx.lineWidth = 6;
    for (const [k, dy, a0, a1] of [[0, 74, 0, 0.62], [1, 82, 0.55, 1]] as const) {
      const u = Math.min(1, Math.max(0, (ul - a0) / (a1 - a0))); if (u <= 0) continue;
      ctx.beginPath();
      for (let i = 0; i <= 30 * u; i++) { const x = k ? x1 - 6 - (i / 30) * (x1 - x0 - 10) : x0 + (i / 30) * (x1 - x0), y = dy + Math.sin(i * 0.5 + k) * 1.2 + (k ? 0 : i * 0.06);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }
  // red-pencil circle round the birth date (the reveal)
  const c = o.circleDob ?? 0;
  if (c > 0) {
    ctx.strokeStyle = '#B8343A'; ctx.lineWidth = 7; ctx.beginPath();
    const cx = fx + 150, cy = 410, steps = Math.round(60 * c);
    for (let i = 0; i <= steps; i++) { const a = -2.6 + (i / 60) * Math.PI * 2.15, rr = 1 + Math.sin(i * 0.7) * 0.03;
      const x = cx + Math.cos(a) * 178 * rr, y = cy + Math.sin(a) * 34 * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
}
