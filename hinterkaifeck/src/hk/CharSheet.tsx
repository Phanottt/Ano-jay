// Model-sheet check: the cast as drawn by the film's code, laid out like the PDF sheets (compare side by side).
import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill} from 'remotion';
import {A0, drawAndreas, drawNeighbourMan, drawNeighbourWoman, drawWindowSilhouette, N0, setLine, type APose, type NPose} from './chars/draw';
import {P} from './palette';

type Cell = {x: number; y: number; s: number; label: string; fn: (c: CanvasRenderingContext2D) => void; crop?: number};
export const CharSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!;
    ctx.fillStyle = P.ink; ctx.fillRect(0, 0, cv.width, cv.height);
    const cells: Cell[] = [];
    const A = (o: Partial<APose>) => (c: CanvasRenderingContext2D) => drawAndreas(c, {...A0, ...o});
    const views: [string, Partial<APose>][] = [['front', {view: 'front'}], ['three-quarter', {view: 'threeq'}], ['side', {view: 'side'}], ['back', {view: 'back'}],
      ['walk', {view: 'side', walk: 1, phase: 0.25}], ['lantern up', {view: 'threeq', lantern: 1, expr: 'uneasy'}], ['reach', {view: 'side', reach: 1, expr: 'uneasy'}], ['climb', {view: 'side', climb: 1}]];
    views.forEach(([l, o], i) => cells.push({x: 140 + i * 230, y: 520, s: 240, label: l, fn: A(o)}));
    const ex: [string, Partial<APose>][] = [['calm', {expr: 'calm'}], ['uneasy', {expr: 'uneasy'}], ['listening', {expr: 'listening', headTilt: -0.2, look: [0.3, 1], sound: 1}], ['frightened', {expr: 'frightened'}],
      ['3q uneasy', {view: 'threeq', expr: 'uneasy'}], ['3q listening', {view: 'threeq', expr: 'listening', headTilt: -0.15, look: [0.3, 1]}], ['3q frightened', {view: 'threeq', expr: 'frightened'}], ['side frightened', {view: 'side', expr: 'frightened'}]];
    ex.forEach(([l, o], i) => cells.push({x: 140 + i * 230, y: 1180, s: 620, label: l, fn: A(o), crop: 1.2}));
    const N = (o: Partial<NPose>, w: 'm' | 'f') => (c: CanvasRenderingContext2D) => (w === 'm' ? drawNeighbourMan : drawNeighbourWoman)(c, {...N0, ...o});
    const ne: [string, Partial<NPose>][] = [['calm', {expr: 'calm'}], ['uneasy', {expr: 'uneasy'}], ['listening', {expr: 'listening', glance: 1}], ['shrug', {expr: 'uneasy', shrug: 1, headTilt: 0.12}]];
    ne.forEach(([l, o], i) => { cells.push({x: 110 + i * 460, y: 1820, s: 230, label: 'man ' + l, fn: N(o, 'm')}); cells.push({x: 290 + i * 460, y: 1820, s: 230, label: 'woman', fn: N(o, 'f')}); });
    cells.push({x: 1900, y: 1820, s: 300, label: 'intruder', fn: (c) => drawWindowSilhouette(c)});
    for (const c of cells) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, -c.s);
      if (c.crop) ctx.translate(0, -c.crop);
      setLine(4.5 / c.s);
      c.fn(ctx); ctx.restore();
      ctx.fillStyle = P.snow; ctx.font = '600 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(c.label, c.x, c.y + 40);
    }
  }, []);
  return <AbsoluteFill style={{background: '#E9EEF4'}}><canvas ref={ref} width={2100} height={1900} style={{width: '100%', height: '100%'}} /></AbsoluteFill>;
};
