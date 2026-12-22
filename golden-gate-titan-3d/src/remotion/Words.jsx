import { AbsoluteFill } from 'remotion';
import { CONTACT, ease } from '../film/timeline.js';
// The only words in the film: the caption from the moment our eyes are open, then a clock that runs out as the sole touches the road.
export const CLOCK = CONTACT - 16, CAP = [-1.1, 3.9];
const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';
export const Words = ({ t, w }) => {
  const u = w / 1920, cap = ease(CAP[0], CAP[0] + 0.45, t) * (1 - ease(CAP[1] - 0.45, CAP[1], t)), left = Math.max(0, CONTACT - t), on = ease(CLOCK - 0.35, CLOCK + 0.05, t) * (1 - ease(CONTACT + 0.10, CONTACT + 0.32, t));
  // each second lands with a small beat; the last five turn red and beat harder
  const held = Math.min(16, left), beat = 1 - ((held + 1e-6) % 1), hot = held <= 5 ? 1 : 0, size = 1 + (hot ? 0.13 : 0.035) * Math.exp(-(t < CLOCK ? 9 : beat) * 7) + (left <= 0 ? 0.25 * ease(0, 0.3, t - CONTACT) : 0);
  const tenths = Math.ceil(held * 10 - 1e-6), text = `${String(Math.floor(tenths / 10)).padStart(2, '0')}.${tenths % 10}`, shade = `0 ${2 * u}px ${5 * u}px rgba(0,0,0,.55), 0 0 ${34 * u}px rgba(0,0,0,.45)`;
  return <AbsoluteFill style={{ fontFamily: FONT, color: '#fff', textAlign: 'center' }}>
    {cap > 0 && <div style={{ position: 'absolute', left: 0, right: 0, top: 118 * u, opacity: cap, transform: `translateY(${(1 - ease(CAP[0], CAP[0] + 0.45, t)) * 14 * u}px)`, fontWeight: 700, fontSize: 62 * u, lineHeight: 1.2, letterSpacing: '-0.015em', textShadow: shade }}>POV: Titan destroys bridge<br />on your way home</div>}
    {on > 0 && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 54 * u, opacity: on, display: 'flex', justifyContent: 'center' }}><div style={{ background: 'rgba(8,10,12,.62)', borderRadius: 22 * u, padding: `${14 * u}px ${20 * u}px ${8 * u}px`, width: 330 * u }}>
      <div style={{ fontWeight: 600, fontSize: 25 * u, textShadow: shade, opacity: 0.92 }}>Bridge destroyed in</div>
      <div style={{ fontWeight: 800, fontSize: 100 * u, lineHeight: 1.08, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', color: hot ? '#ff4a35' : '#fff', transform: `scale(${size})`, transformOrigin: '50% 60%', textShadow: shade }}>{text}</div>
    </div></div>}
  </AbsoluteFill>;
};
