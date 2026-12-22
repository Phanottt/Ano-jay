// Titles (top band) and word-synced captions (caption band) over the picture.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {WORDS} from './vo';
import {clamp, smooth} from './math';
import {TITLES} from './story';

const FONT = '"Space Grotesk", "Helvetica Neue", Arial, sans-serif';
const INK = '#0B1320';
const clean = (w: string) => w.toLowerCase().replace(/[“”"]/g, '');

type Group = {a: number; b: number; start: number; end: number};
const GROUPS: Group[] = (() => {
  const gs: Group[] = []; let cur: number[] = [];
  const flush = () => { if (cur.length) gs.push({a: cur[0], b: cur[cur.length - 1], start: WORDS[cur[0]][1], end: WORDS[cur[cur.length - 1]][2]}); cur = []; };
  WORDS.forEach((w, i) => {
    if (cur.length && WORDS[i][3] !== WORDS[cur[0]][3]) flush();
    cur.push(i);
    const left = WORDS.filter((x, j) => j > i && x[3] === w[3]).length;
    if (/[.,?!:]$/.test(w[0]) || (cur.length >= 3 && left !== 1)) flush();
  });
  flush();
  for (let k = 0; k < gs.length; k++) { const next = gs[k + 1]; gs[k].end = next ? Math.min(next.start, gs[k].end + 0.35) : gs[k].end + 0.4; }
  return gs;
})();

export const Overlay: React.FC<{t: number; w: number; h: number}> = ({t, w, h}) => {
  const k = w / 1080, ky = h / 1920;
  const slam = (t0: number, amp: number) => ({a: clamp((t - t0) / 0.05), sc: 1.0 + amp * Math.exp(-Math.max(0, t - t0) / 0.06)});
  const big = (size: number, col = '#FFFFFF'): React.CSSProperties => ({fontFamily: FONT, fontWeight: 700, fontSize: size * k, lineHeight: 1.0, color: col, whiteSpace: 'nowrap',
    WebkitTextStroke: `${size * 0.13 * k}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: size * 0.02 * k, textAlign: 'center'});
  const out: React.ReactNode[] = [];
  TITLES.forEach(([a, b, ta, tb, tu], i) => {
    if (t < ta - 0.01 || t > tu) return;
    const fade = 1 - smooth(tu - 0.15, tu, t), s1 = slam(ta, 0.18), s2 = slam(tb, 0.4);
    const size = b.length > 9 ? 138 : b.length > 7 ? 160 : 184;
    out.push(<div key={i} style={{position: 'absolute', top: 110 * ky, width: '100%', opacity: fade}}>
      <div style={{...big(84), marginBottom: 10 * k, opacity: t >= ta ? s1.a : 0, transform: `scale(${t >= ta ? s1.sc : 1})`, height: a ? undefined : 84 * k}}>{a}</div>
      <div style={{...big(size, '#FFE9A8'), opacity: t >= tb ? s2.a : 0, transform: `scale(${t >= tb ? s2.sc : 1})`}}>{b}</div>
    </div>);
  });
  const g = GROUPS.find((x) => t >= x.start - 0.02 && t < x.end);
  if (g) out.push(
    <div key="cap" style={{position: 'absolute', top: 1490 * ky, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700,
      fontSize: 72 * k, lineHeight: 1.1, WebkitTextStroke: `${10 * k}px ${INK}`, paintOrder: 'stroke fill', letterSpacing: 0.5 * k, padding: `0 ${60 * k}px`, boxSizing: 'border-box'}}>
      {WORDS.slice(g.a, g.b + 1).map((wd, i) => {
        const idx = g.a + i, on = t >= WORDS[idx][1] - 0.03 && (idx === g.b || t < WORDS[idx + 1][1] - 0.03);
        return <React.Fragment key={i}>{i ? ' ' : ''}<span style={{color: on ? '#FFFFFF' : '#B9C6DA'}}>{clean(wd[0])}</span></React.Fragment>;
      })}
    </div>);
  return <AbsoluteFill style={{pointerEvents: 'none'}}>{out}</AbsoluteFill>;
};
