import React from 'react';
import {AbsoluteFill} from 'remotion';
import TL from './timeline.json';
import {ramp, lin, sstep, clamp} from './lib';

type W = {w: string; s: number; e: number; l: number};
const words = TL as W[];
const FONT = "'Archivo Black', Impact, sans-serif";
const stroke = (px: number, c = '#1E1A33') => ({WebkitTextStroke: `${px}px ${c}`, paintOrder: 'stroke fill' as const});

type Title = {a: number; b: number; set: string; pay: string; slam: number; size: number; setSize?: number; payColor?: string};
const TITLES: Title[] = [
  {a: 0.4, b: 2.3, set: 'HOW TO WAKE UP', pay: '5 AM.', slam: 1.0, size: 230, setSize: 84},
  {a: 3.38, b: 7.6, set: 'BUT…', pay: 'SNOOZE.', slam: 4.32, size: 200, setSize: 96},
  {a: 9.18, b: 13.04, set: 'BUT…', pay: 'IN YOUR SLEEP.', slam: 12.5, size: 130, setSize: 96},
  {a: 16.16, b: 20.0, set: 'BUT…', pay: 'BACK TO BED.', slam: 19.7, size: 130, setSize: 96},
  {a: 23.3, b: 25.72, set: 'BUT…', pay: 'PILLOW.', slam: 25.45, size: 190, setSize: 96},
  {a: 27.38, b: 29.08, set: 'BUT…', pay: 'EARMUFFS.', slam: 28.5, size: 150, setSize: 96},
  {a: 31.04, b: 33.98, set: 'BUT…', pay: 'TUBA.', slam: 33.5, size: 200, setSize: 96},
  {a: 36.9, b: 40.5, set: 'BUT…', pay: 'LAUNDRY.', slam: 38.65, size: 150, setSize: 96},
  {a: 48.9, b: 54.1, set: 'CONGRATULATIONS', pay: 'AWAKE.', slam: 51.6, size: 200, setSize: 80},
];
const CHECK = [['UPRIGHT', 45.88], ['DRESSED', 46.36], ['FED', 46.8], ['SOAKED', 47.48], ['AWAKE', 48.52]] as [string, number][];

export const Overlay: React.FC<{t: number; blur: number}> = ({t}) => {
  const ti = TITLES.find((x) => t >= x.a && t < x.b);
  // captions: groups of up to 3 words within a line
  const cur = words.findIndex((w) => t >= w.s && t < w.e);
  let group: W[] = [], active = -1;
  if (cur >= 0) {
    // chunks: up to 3 words and 15 characters inside one line
    const ln = words[cur].l, first = words.findIndex((x) => x.l === ln);
    const chunks: W[][] = []; let c: W[] = [];
    for (let i = first; i < words.length && words[i].l === ln; i++) {
      const chars = c.reduce((n, w) => n + w.w.length + 1, 0) + words[i].w.length;
      if (c.length && (c.length >= 3 || chars > 15)) { chunks.push(c); c = []; }
      c.push(words[i]);
    }
    if (c.length) chunks.push(c);
    group = chunks.find((ch) => ch.includes(words[cur])) || [];
    active = group.indexOf(words[cur]);
  }
  const capChars = group.reduce((n, w) => n + w.w.length + 1, 0);
  const capSize = Math.min(96, 960 / Math.max(capChars * 0.74, 1));
  const slam = ti ? sstep(lin(t, ti.slam, ti.slam + 0.14)) : 0;
  const since = ti ? t - ti.slam : 0;
  const pop = ti && since >= 0 ? (since < 0.25 ? 1 + 0.18 * Math.sin((since / 0.25) * Math.PI) : 1) : 0;
  const shk = ti && since >= 0 && since < 0.25 ? Math.sin(since * 120) * 6 * (1 - since / 0.25) : 0;
  const fadeOut = ti ? 1 - ramp(t, ti.b - 0.12, ti.b) : 1;
  const fadeIn = ti ? ramp(t, ti.a, ti.a + 0.12) : 0;
  return (
    <AbsoluteFill style={{fontFamily: FONT, pointerEvents: 'none'}}>
      {ti && (
        <div style={{position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center', opacity: fadeIn * fadeOut}}>
          <div style={{fontSize: ti.setSize || 90, color: '#fff', letterSpacing: 4, ...stroke(10), lineHeight: 1, transform: `translateY(${(1 - fadeIn) * -20}px)`}}>{ti.set}</div>
          <div style={{marginTop: 10, fontSize: ti.size, color: '#FFFFFF', lineHeight: 1, transform: `translateX(${shk}px) scale(${pop || 0})`, opacity: slam > 0 ? 1 : 0, ...stroke(ti.size * 0.07), textShadow: '0 10px 0 rgba(30,26,51,0.9)', whiteSpace: 'nowrap'}}>{ti.pay}</div>
        </div>
      )}
      {/* checklist (L17) */}
      {t > 45.8 && t < 49.9 && (
        <div style={{position: 'absolute', right: 28, top: 700, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-end', opacity: 1 - ramp(t, 49.4, 49.9)}}>
          {CHECK.map(([w, ts]) => {
            const k = sstep(lin(t, ts - 0.05, ts + 0.15)); if (t < ts - 0.05) return null;
            const bump = t >= ts && t < ts + 0.2 ? 1 + 0.2 * Math.sin(((t - ts) / 0.2) * Math.PI) : 1;
            return (
              <div key={w} style={{display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(30,26,51,0.88)', borderRadius: 30, padding: '8px 22px 8px 12px', transform: `scale(${k * bump})`, transformOrigin: 'right center', border: '4px solid #1E1A33'}}>
                <div style={{width: 46, height: 46, borderRadius: 23, background: '#2FA59A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 30, border: '3px solid #1E1A33'}}>✓</div>
                <div style={{fontSize: 44, color: '#fff', letterSpacing: 1}}>{w}</div>
              </div>
            );
          })}
        </div>
      )}
      {/* captions */}
      {group.length > 0 && (
        <div style={{position: 'absolute', left: 40, right: 40, top: 1470, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22, flexWrap: 'nowrap'}}>
          {group.map((g, i) => (
            <span key={g.s} style={{fontSize: capSize, color: i === active ? '#FFC933' : '#FFFFFF', ...stroke(14), transform: i === active ? 'scale(1.08)' : 'none', whiteSpace: 'nowrap', textShadow: '0 6px 0 rgba(30,26,51,0.85)'}}>{g.w}</span>
          ))}
        </div>
      )}
    </AbsoluteFill>
  );
};
