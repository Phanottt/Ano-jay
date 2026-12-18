// Titles and word-synced captions over the picture. Titles live in the top band (0-240 px, the hook is allowed lower),
// captions in the caption band (1440-1680 px). Captions: 1-3 words, lowercase, hard swap, the spoken word lit.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {WORDS} from './vo';
import {P} from './palette';
import {clamp, smooth, stepResp} from './math';
import {CUES, LOOP} from './story';

const FONT = '"Space Grotesk", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Liberation Mono", "Courier New", monospace';
const RED = '#B8343A';
const clean = (w: string) => w.toLowerCase().replace(/[“”"]/g, '');
const wt = (w: string, from = 0) => { const i = WORDS.findIndex((x, k) => k >= from && x[0].replace(/[.,?!]/g, '') === w); return i; };

// line 0 (the hook) and line 15 (the end card) are titles, not captions
const skip = (i: number) => WORDS[i][3] === 0 || WORDS[i][3] === 15;

type Group = {a: number; b: number; start: number; end: number};
const GROUPS: Group[] = (() => {
  const gs: Group[] = []; let cur: number[] = [];
  const flush = () => { if (cur.length) gs.push({a: cur[0], b: cur[cur.length - 1], start: WORDS[cur[0]][1], end: WORDS[cur[cur.length - 1]][2]}); cur = []; };
  WORDS.forEach((w, i) => {
    if (skip(i)) { flush(); return; }
    if (cur.length && WORDS[i][3] !== WORDS[cur[0]][3]) flush();
    cur.push(i);
    if (/[.,?!:]$/.test(w[0]) || cur.length >= 3) flush();
  });
  flush();
  for (let k = 0; k < gs.length; k++) { const next = gs[k + 1]; gs[k].end = next ? Math.min(next.start, gs[k].end + 0.35) : gs[k].end + 0.4; }
  return gs;
})();

const Word: React.FC<{text: string; on: boolean}> = ({text, on}) => <span style={{color: on ? P.snow : '#8296B0'}}>{text}</span>;

export const Overlay: React.FC<{t: number; w: number; h: number}> = ({t, w, h}) => {
  const k = w / 1080, ky = h / 1920;
  const slam = (t0: number, amp = 0.5) => ({a: clamp((t - t0) / 0.05), sc: 1.0 + amp * Math.exp(-Math.max(0, t - t0) / 0.06)});
  const big = (size: number, col: string = P.snow): React.CSSProperties => ({fontFamily: FONT, fontWeight: 700, fontSize: size * k, lineHeight: 1.0, color: col,
    WebkitTextStroke: `${size * 0.13 * k}px ${P.ink}`, paintOrder: 'stroke fill', letterSpacing: size * 0.03 * k, textAlign: 'center'});
  const out: React.ReactNode[] = [];

  // ---------- 1. the hook: THIS PASSPORT / IS FROM / A COUNTRY THAT / DOESN'T EXIST.
  if (t < 3.85) {
    const fade = 1 - smooth(3.62, 3.82, t);
    const lines: [string, number, number][] = [['THIS PASSPORT', -0.1, 92], ['IS FROM', WORDS[wt('is')][1], 92], ['A COUNTRY THAT', WORDS[wt('a')][1], 92], ["DOESN'T", WORDS[wt("doesn't")][1], 176], ['EXIST.', WORDS[wt('exist')][1], 176]];
    out.push(<div key="hook" style={{position: 'absolute', top: 150 * ky, width: '100%', opacity: fade}}>
      {lines.map(([s, t0, sz], i) => { const sl = slam(t0, sz > 100 ? 0.5 : 0.18);
        return <div key={i} style={{...big(sz), marginBottom: (sz > 100 ? 6 : 14) * k, opacity: t >= t0 - 0.005 ? sl.a : 0, transform: `scale(${t >= t0 ? sl.sc : 1})`}}>{s}</div>; })}
    </div>);
  }
  // ---------- 2. JULY 1954 stamped on, rippled on "story goes"
  const stamp = (key: string, text: string, t0: number, t1: number, col: string, top: number, size = 96, extra?: React.ReactNode, ripple = 0) => {
    if (t < t0 - 0.01 || t > t1) return null;
    const sl = slam(t0, 0.55); const a = sl.a * (1 - smooth(t1 - 0.25, t1, t));
    const chars = text.split('').map((c, i) => {
      const dy = ripple * Math.sin(i * 0.9 - t * 18) * 14 * k, sk = ripple * Math.sin(i * 0.9 - t * 18 + 1) * 8;
      return <span key={i} style={{display: 'inline-block', transform: `translateY(${dy}px) skewX(${sk}deg)`, whiteSpace: 'pre'}}>{c}</span>;
    });
    return <div key={key} style={{position: 'absolute', top: top * ky, width: '100%', textAlign: 'center', opacity: a}}>
      <div style={{display: 'inline-block', transform: `scale(${sl.sc}) rotate(-3deg)`, padding: `${10 * k}px ${30 * k}px`, border: `${8 * k}px solid ${col}`, borderRadius: 10 * k,
        boxShadow: `0 0 0 ${5 * k}px ${P.ink}, inset 0 0 0 ${5 * k}px ${P.ink}`}}>
        <div style={{...big(size, col), WebkitTextStroke: `${size * 0.12 * k}px ${P.ink}`}}>{chars}</div>
      </div>{extra}
    </div>;
  };
  const rip = smooth(CUES.ripple[0], CUES.ripple[0] + 0.15, t) * (1 - smooth(CUES.ripple[1] - 0.2, CUES.ripple[1], t));
  out.push(stamp('july', 'JULY 1954', CUES.july, 10.15, P.snow, 70, 96, undefined, rip));
  // ---------- 9b. born 1988 (red pencil)
  if (t > CUES.born - 0.01 && t < 50.6) {
    const sl = slam(CUES.born, 0.45), a = sl.a * (1 - smooth(50.35, 50.6, t));
    out.push(<div key="born" style={{position: 'absolute', top: 70 * ky, width: '100%', opacity: a, transform: `scale(${sl.sc}) rotate(-2deg)`}}>
      <div style={{...big(118, RED), WebkitTextStroke: `${15 * k}px ${P.snow}`}}>born 1988</div>
      <svg width={520 * k} height={30 * k} style={{display: 'block', margin: `${6 * k}px auto 0`}}><path d={`M ${8 * k} ${18 * k} Q ${260 * k} ${4 * k} ${510 * k} ${16 * k}`} stroke={RED} strokeWidth={9 * k} fill="none" strokeLinecap="round"
        strokeDasharray={600 * k} strokeDashoffset={600 * k * (1 - clamp((t - CUES.born - 0.1) / 0.35))} /></svg>
    </div>);
  }
  // ---------- 11. OCTOBER 1959 stamped over the crossed-out JULY 1954
  if (t > CUES.oct - 0.45 && t < 56.4) {
    const a = smooth(CUES.oct - 0.45, CUES.oct - 0.3, t) * (1 - smooth(56.1, 56.4, t));
    const strike = clamp((t - (CUES.oct - 0.3)) / 0.25);
    out.push(<div key="old" style={{position: 'absolute', top: 40 * ky, width: '100%', textAlign: 'center', opacity: a * 0.85}}>
      <div style={{display: 'inline-block', position: 'relative', transform: 'rotate(-3deg)'}}>
        <div style={{...big(66, '#8296B0')}}>JULY 1954</div>
        <div style={{position: 'absolute', left: -10 * k, top: 30 * k, height: 12 * k, width: `${strike * 110}%`, background: RED, borderRadius: 6 * k, border: `${3 * k}px solid ${P.ink}`, transform: 'rotate(-4deg)'}} />
      </div>
    </div>);
    out.push(stamp('oct', 'OCTOBER 1959', CUES.oct, 56.4, P.snow, 128, 92));
  }
  // ---------- 15. end card, built line by line with the voice
  const iSo = WORDS.findIndex((x) => x[3] === 15), iAnd = WORDS.findIndex((x, i) => i > iSo && x[0] === 'And');
  if (t > WORDS[iSo][1] - 0.05) {
    const endOut = 1 - smooth(LOOP - 0.7, LOOP - 0.25, t);
    const lines: [string, number, number][] = [['So who was he?', WORDS[iSo][1], 84], ['And where did he', WORDS[iAnd][1], 64], ['really come from?', WORDS[iAnd + 4][1], 64]];
    out.push(<div key="end" style={{position: 'absolute', top: 70 * ky, width: '100%', opacity: endOut}}>
      {lines.map(([s, ts, sz], i) => { const a = clamp((t - ts) / 0.09), dy = (1 - clamp(stepResp(t - ts, 2.6, 0.6), 0, 1.1)) * 16 * k;
        return <div key={i} style={{...big(sz), marginBottom: 10 * k, opacity: a, transform: `translateY(${dy}px)`}}>{s}</div>; })}
    </div>);
  }
  // ---------- running captions
  const g = GROUPS.find((x) => t >= x.start - 0.02 && t < x.end);
  if (g) out.push(
    <div key="cap" style={{position: 'absolute', top: 1490 * ky, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700,
      fontSize: 72 * k, lineHeight: 1.1, WebkitTextStroke: `${10 * k}px ${P.ink}`, paintOrder: 'stroke fill', letterSpacing: 0.5 * k, padding: `0 ${60 * k}px`, boxSizing: 'border-box'}}>
      {WORDS.slice(g.a, g.b + 1).map((wd, i) => {
        const idx = g.a + i; const on = t >= WORDS[idx][1] - 0.03;
        return <React.Fragment key={i}>{i ? ' ' : ''}<Word text={clean(wd[0])} on={on && (idx === g.b || t < WORDS[idx + 1][1] - 0.03)} /></React.Fragment>;
      })}
    </div>);
  void MONO;
  return <AbsoluteFill style={{pointerEvents: 'none'}}>{out}</AbsoluteFill>;
};
