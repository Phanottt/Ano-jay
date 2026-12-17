// Titles and word-synced captions drawn over the picture. Safe zones from the PDF: titles in the top 240 px band, captions in
// the bottom caption band (Andreas is kept out of both). Captions: 1-3 words, lowercase, hard swap, the spoken word lit.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {WORDS} from './vo';
import {P} from './palette';
import {clamp, smooth, stepResp} from './math';
import {dawnAt, LOOP} from './story';

const FONT = '"Space Grotesk", "Helvetica Neue", Arial, sans-serif';
const clean = (w: string) => w.toLowerCase().replace(/[“”"]/g, '');

// words shown as titles instead of captions: "None come out." (hook) and the end card of line 11 (up to "unsolved.")
const iNone = WORDS.findIndex((w) => w[0] === 'None');
const iOver = WORDS.findIndex((w) => w[0] === 'Over');
const iUnsolved = WORDS.findIndex((w) => w[0] === 'unsolved.');
const skip = (i: number) => (i >= iNone && i <= iNone + 2) || (i >= iOver && i <= iUnsolved);

type Group = {a: number; b: number; start: number; end: number};
const GROUPS: Group[] = (() => {
  const gs: Group[] = []; let cur: number[] = [];
  const flush = () => { if (cur.length) gs.push({a: cur[0], b: cur[cur.length - 1], start: WORDS[cur[0]][1], end: WORDS[cur[cur.length - 1]][2]}); cur = []; };
  WORDS.forEach((w, i) => {
    if (skip(i)) { flush(); return; }
    if (cur.length && WORDS[i][3] !== WORDS[cur[0]][3]) flush();
    cur.push(i);
    const punct = /[.,?!]$/.test(w[0]);
    if (punct || cur.length >= 3) flush();
  });
  flush();
  // each group holds until the next one starts (or 0.35 s after its last word if a pause follows)
  for (let k = 0; k < gs.length; k++) { const next = gs[k + 1]; gs[k].end = next ? Math.min(next.start, gs[k].end + 0.35) : gs[k].end + 0.4; }
  return gs;
})();

const Word: React.FC<{text: string; on: boolean}> = ({text, on}) => (
  <span style={{color: on ? P.snow : '#8296B0'}}>{text}</span>
);

export const Overlay: React.FC<{t: number; w: number; h: number}> = ({t, w, h}) => {
  const k = w / 1080;
  const dawn = dawnAt(t);
  // ---------- hook title: NONE / COME / OUT, word by word with the voice
  const tw = [WORDS[iNone][1], WORDS[iNone + 1][1], WORDS[iNone + 2][1]];
  const titleOut = 1 - smooth(4.9, 5.5, t);
  const title = t < 5.6 && t > tw[0] - 0.05 ? (
    <div style={{position: 'absolute', top: 118 * k, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 112 * k,
      letterSpacing: 6 * k, color: P.snow, opacity: titleOut, lineHeight: 1}}>
      {['NONE', 'COME', 'OUT'].map((s, i) => {
        const a = clamp((t - tw[i]) / 0.07); const sc = 0.82 + 0.18 * clamp(stepResp(t - tw[i], 3.2, 0.55), 0, 1.2);
        return <span key={i} style={{display: 'inline-block', opacity: a, transform: `scale(${sc})`, margin: `0 ${14 * k}px`}}>{s}</span>;
      })}
    </div>) : null;
  // ---------- end card: built line by line with the voice; ink on the grey dawn
  const lines: [string, number][] = [['100+ SUSPECTS.', WORDS[iOver][1]], ['NO CONVICTION.', WORDS[iOver + 4][1]], ['STILL UNSOLVED.', WORDS[iUnsolved - 1][1]]];
  const endOut = 1 - smooth(LOOP - 0.62, LOOP - 0.2, t);
  const mixC = (a: string, b: string, u: number) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * u)).join(',')})`;
  };
  const endCol = mixC(P.snow, P.ink, smooth(0.35, 0.8, dawn));
  const card = t > lines[0][1] - 0.05 ? (
    <div style={{position: 'absolute', top: 66 * k, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 58 * k,
      letterSpacing: 4 * k, color: endCol, opacity: endOut, lineHeight: 1.18}}>
      {lines.map(([s, ts], i) => {
        const a = clamp((t - ts) / 0.09); const dy = (1 - clamp(stepResp(t - ts, 2.6, 0.6), 0, 1.1)) * 16 * k;
        return <div key={i} style={{opacity: a, transform: `translateY(${dy}px)`}}>{s}</div>;
      })}
    </div>) : null;
  // ---------- running captions
  const g = GROUPS.find((x) => t >= x.start - 0.02 && t < x.end);
  const cap = g ? (
    <div style={{position: 'absolute', top: 1500 * (h / 1920), width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 700,
      fontSize: 74 * k, lineHeight: 1.1, WebkitTextStroke: `${10 * k}px ${P.ink}`, paintOrder: 'stroke fill', letterSpacing: 0.5 * k, padding: `0 ${60 * k}px`}}>
      {WORDS.slice(g.a, g.b + 1).map((wd, i) => {
        const idx = g.a + i; const on = t >= WORDS[idx][1] - 0.03;
        return <React.Fragment key={i}>{i ? ' ' : ''}<Word text={clean(wd[0])} on={on && (idx === g.b || t < WORDS[idx + 1][1] - 0.03)} /></React.Fragment>;
      })}
    </div>) : null;
  return <AbsoluteFill style={{pointerEvents: 'none'}}>{title}{card}{cap}</AbsoluteFill>;
};
