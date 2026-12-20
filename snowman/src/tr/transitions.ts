// Transitions between places in a one-take film. Four kinds, all driven from story.ts as functions of time:
//  1. WHIP CUT  (story.ts whip()): spin away, cut between two frames, land spinning: the default for jumps between rooms.
//  2. PHASE     the lens passes straight through a wall/ceiling/floor: the near clip is set just inside it (PHASES below),
//               so the surface slices past in a frame or two. Nothing on the set changes. (Viewers can read it as a glitch:
//               keep it fast, straight and through flat surfaces, never through people or furniture.)
//  3. MELT      the airplane story's dissolve: the wall melts open around the lens from a point, with a crumbly inked edge,
//               then heals behind it. Surfaces join a melt region with `melt: [i]` in their toon options (world/*.ts);
//               region i's centre and timing are in MELTS. melt = phase + dissolve (the lens still passes the same way).
//  4. FADE      the whole frame fades to a colour and back (FADES): a time jump, a dream, the end card.
// PASS_STYLE switches every melt crossing at once: 'phase' (no dissolve), 'melt', or 'each' (each region's own style).
type V = [number, number, number];
export type PassStyle = 'phase' | 'melt';
export type Melt = {c: V; open: [number, number, number]; close: [number, number]; style?: PassStyle};
export type Phase = {t0: number; t1: number; near?: number};
export type Fade = {t0: number; t1: number; t2: number; t3: number; col: string};

const inv = (a: number, b: number, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (a: number, b: number, t: number) => { const u = inv(a, b, t); return u * u * (3 - 2 * u); };
/** slow-then-fast: the edge visibly eats into the wall first, then the rest goes in a few frames */
const meltShape = (p: number) => 0.55 * Math.pow(p, 1.6) + 0.45 * Math.pow(p, 6);

/** radius of each melt region at t (-1 = off); at most 4 regions (materials.ts uMeltC) */
export function meltRadii(melts: Melt[], pass: PassStyle | 'each', t: number) {
  return melts.slice(0, 4).map((m) => {
    const style = pass === 'each' ? m.style ?? 'melt' : pass, [a, b, rMax] = m.open, [c, d] = m.close;
    if (style === 'phase' || t <= a || t >= d) return -1;
    const r = rMax * meltShape(inv(a, b, t)) * (1 - smooth(c, d, t));
    return r > 0.002 ? r : -1;
  });
}
/** near clip for a phase crossing (undefined = not phasing now) */
export const phaseNear = (phases: Phase[], t: number) => { for (const p of phases) if (t >= p.t0 && t <= p.t1) return p.near ?? 0.035; return undefined; };
/** fade amount (0..1) and colour at t */
export function fadeAt(fades: Fade[], t: number) {
  for (const f of fades) if (t >= f.t0 && t <= f.t3) return {k: smooth(f.t0, f.t1, t) * (1 - smooth(f.t2, f.t3, t)), col: f.col};
  return {k: 0, col: '#000000'};
}
