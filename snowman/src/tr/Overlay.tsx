// Titles (top band) and word-synced captions (caption band) over the picture.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {WORDS} from './vo';
import {clamp, smooth} from './math';
import {CUES, LOOP, W} from './story';

const FONT = '"Space Grotesk", "Helvetica Neue", Arial, sans-serif';
const INK = '#2A1A14';
const clean = (w: string) => w.toLowerCase().replace(/[“”"]/g, '');

type Group = {a: number; b: number; start: number; end: number};
const GROUPS: Group[] = (() => {
  const gs: Group[] = []; let cur: number[] = [];
  const flush = () => { if (cur.length) gs.push({a: cur[0], b: cur[cur.length - 1], start: WORDS[cur[0]][1], end: WORDS[cur[cur.length - 1]][2]}); cur = []; };
  WORDS.forEach((w, i) => {
    if (cur.length && WORDS[i][3] !== WORDS[cur[0]][3]) flush();
    cur.push(i);
    if (/[.,?!:]$/.test(w[0]) || cur.length >= 3) flush();
  });
  flush();
  for (let k = 0; k < gs.length; k++) { const next = gs[k + 1]; gs[k].end = next ? Math.min(next.start, gs[k].end + 0.35) : gs[k].end + 0.4; }
  return gs;
})();

// [set-up, payoff, set-up size, payoff size, set-up time, payoff time, until]
const TITLES: [string, string, number, number, number, number, number][] = [
  ['A SNOWMAN IN THE DESERT', '45°', 84, 200, 0.05, CUES.hook[1], 2.6],
  ['BUT…', 'PUDDLE.', 96, 190, CUES.x[0], CUES.x[1], 13.7],
  ['BUT…', 'INVISIBLE.', 96, 150, CUES.invisible[0], CUES.invisible[1], 17.4],
  ['BUT…', 'GREENHOUSE.', 96, 150, CUES.greenhouse[0], CUES.greenhouse[1], 23.3],
  ['BUT…', 'NO POWER.', 96, 170, CUES.power[0], CUES.power[1], 29.4],
  ['BUT…', 'NIGHT.', 96, 190, CUES.night[0], CUES.night[1], 39.6],
  ['BUT…', 'SANDSTORM.', 96, 140, CUES.sandstorm[0], CUES.sandstorm[1], 48.3],
  ['BUT…', 'NO FACE.', 96, 170, CUES.face[0], CUES.face[1], 54.0],
  ['BUT…', 'CAMEL.', 96, 190, CUES.camel[0], CUES.camel[1], 60.1],
  ['CONGRATULATIONS', 'COOL.', 96, 190, CUES.cool[0], CUES.cool[1], 72.3],
];
const NOUNS = ['frozen', 'visible', 'shaded', 'powered', 'sandproof', 'a face'];

export const Overlay: React.FC<{t: number; w: number; h: number}> = ({t, w, h}) => {
  const k = w / 1080, ky = h / 1920;
  const slam = (t0: number, amp = 0.5) => ({a: clamp((t - t0) / 0.05), sc: 1.0 + amp * Math.exp(-Math.max(0, t - t0) / 0.06)});
  const big = (size: number, col = '#FFFFFF'): React.CSSProperties => ({fontFamily: FONT, fontWeight: 700, fontSize: size * k, lineHeight: 1.0, color: col,
    WebkitTextStroke: `${size * 0.13 * k}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: size * 0.03 * k, textAlign: 'center'});
  const out: React.ReactNode[] = [];
  TITLES.forEach(([a, b, sa, sb, ta, tb, tu], i) => {
    if (t < ta - 0.01 || t > tu) return;
    const fade = 1 - smooth(tu - 0.2, tu, t), s1 = slam(ta, 0.18), s2 = slam(tb, 0.5);
    out.push(<div key={i} style={{position: 'absolute', top: 120 * ky, width: '100%', opacity: fade}}>
      <div style={{...big(sa), marginBottom: 14 * k, opacity: t >= ta ? s1.a : 0, transform: `scale(${t >= ta ? s1.sc : 1})`}}>{a}</div>
      <div style={{...big(sb, '#FFE9A8'), opacity: t >= tb ? s2.a : 0, transform: `scale(${t >= tb ? s2.sc : 1})`}}>{b}</div>
    </div>);
  });
  // the checklist: a tick badge pops with each noun of "frozen, visible, shaded, powered, sandproof, and he has a face"
  if (t > CUES.ticks[0] - 0.05 && t < 68.6) {
    const fade = 1 - smooth(68.2, 68.6, t);
    out.push(<div key="ticks" style={{position: 'absolute', top: 1350 * ky, width: '100%', display: 'flex', justifyContent: 'center', gap: 22 * k, opacity: fade}}>
      {CUES.ticks.map((t0, i) => { const a = clamp((t - t0) / 0.06), sc = 1 + 0.6 * Math.exp(-Math.max(0, t - t0) / 0.08);
        return <svg key={i} width={96 * k} height={96 * k} viewBox="0 0 96 96" style={{opacity: t >= t0 ? a : 0, transform: `scale(${t >= t0 ? sc : 1})`}}>
          <circle cx="48" cy="48" r="38" fill="#F7E3B5" stroke={INK} strokeWidth="7" />
          <path d="M26 50 L42 66 L72 30" fill="none" stroke="#1FB6C9" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" /></svg>; })}
    </div>);
  }
  const g = GROUPS.find((x) => t >= x.start - 0.02 && t < x.end);
  if (g) out.push(
    <div key="cap" style={{position: 'absolute', top: 1490 * ky, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700,
      fontSize: 72 * k, lineHeight: 1.1, WebkitTextStroke: `${10 * k}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: 0.5 * k, padding: `0 ${60 * k}px`, boxSizing: 'border-box'}}>
      {WORDS.slice(g.a, g.b + 1).map((wd, i) => {
        const idx = g.a + i, on = t >= WORDS[idx][1] - 0.03 && (idx === g.b || t < WORDS[idx + 1][1] - 0.03);
        return <React.Fragment key={i}>{i ? ' ' : ''}<span style={{color: on ? '#FFFFFF' : '#E3CD98'}}>{clean(wd[0])}</span></React.Fragment>;
      })}
    </div>);
  void LOOP; void W; void NOUNS;
  return <AbsoluteFill style={{pointerEvents: 'none'}}>{out}</AbsoluteFill>;
};
