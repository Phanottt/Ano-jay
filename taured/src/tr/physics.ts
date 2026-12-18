// Physics helpers from the main kit (Standard 5: core/physics.ts), unchanged: pure functions of time, real units (m, s).
// Used here for walks locked to the ground (lockPace / STRIDE), door slams and bounces (stepResponse, impulse, reboundH),
// a swinging lantern (pendulum), thrown or falling things (arc, bounceH) and lights (physIntensity). Test: npx tsx scripts/physics_test.ts
// ENGINE v8 PHYSICS (Standard 5). Pure functions of time: safe for Remotion (no state, same answer every render).
// Units: metres, seconds (a 30 fps story frame f is t = f / 30). Real gravity unless a story has a reason.
export const G = 9.81;

/** Launch speed so a thrown object leaves y0 and lands at y1 after T seconds under gravity. */
export const launchVy = (y0: number, y1: number, T: number, g = G) => (y1 - y0 + 0.5 * g * T * T) / T;

/** Ballistic height at time t after launch (vy0 up). */
export const ballisticY = (y0: number, vy0: number, t: number, g = G) => y0 + vy0 * t - 0.5 * g * t * t;

/** Thrown from p0 to p1 in T s: x/z move at constant speed, y follows gravity. u = t / T (0..1 while airborne). */
export function arc(p0: number[], p1: number[], t: number, T: number, g = G): [number, number, number] {
  const u = Math.min(1, Math.max(0, t / T)), vy = launchVy(p0[1], p1[1], T, g);
  return [p0[0] + (p1[0] - p0[0]) * u, ballisticY(p0[1], vy, Math.min(t, T), g), p0[2] + (p1[2] - p0[2]) * u];
}

/** Dropped from rest at height h above the ground, bouncing with restitution e. Returns height above ground at time t (analytic, no state). */
export function bounceH(h: number, t: number, e = 0.35, g = G): number {
  if (t <= 0) return h;
  let t0 = Math.sqrt(2 * h / g);
  if (t < t0) return h - 0.5 * g * t * t;
  let v = e * g * t0, tt = t - t0;
  for (let i = 0; i < 12; i++) {
    const air = 2 * v / g;
    if (tt < air) return v * tt - 0.5 * g * tt * tt;
    tt -= air; v *= e;
  }
  return 0;
}

/** Height above the landing point at time t after an object hits the ground with downward speed vIn and rebounds with restitution e. */
export function reboundH(vIn: number, t: number, e = 0.35, g = G): number {
  let v = e * Math.abs(vIn), tt = Math.max(0, t);
  for (let i = 0; i < 12; i++) { const air = 2 * v / g; if (tt < air) return v * tt - 0.5 * g * tt * tt; tt -= air; v *= e; }
  return 0;
}

/** Underdamped step response of a 2nd-order system (a balance beam, a spring, a hanging weight): 0 -> 1, zero velocity at t=0. */
export function stepResponse(t: number, hz = 1.6, zeta = 0.18): number {
  if (t <= 0) return 0;
  const wn = 2 * Math.PI * hz, wd = wn * Math.sqrt(1 - zeta * zeta), a = zeta * wn;
  return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t));
}

/** v8.5: the time stepResponse(t, hz, zeta) first reaches 1 (the end of the first swing). Switch discrete things on THIS time, never on
 *  `value >= 1`: a ringing spring crosses 1 again on the way back, and a split-flap compared with 1 brought the old digit back (flicker). */
export function firstCrossing(hz = 1.6, zeta = 0.18): number {
  const wn = 2 * Math.PI * hz, wd = wn * Math.sqrt(1 - zeta * zeta);
  return (Math.PI - Math.atan(wd / (zeta * wn))) / wd;
}

/** v8.5 IMPULSE for hits, tugs, landings, snaps, recoils: exponential rise x exponential decay, 0 before t = 0, peak exactly 1 at
 *  impulsePeak(rise, decay). Use it (or stepResponse for a push that settles) instead of a sin bump: a sin bump starts and stops with
 *  the same speed, so it reads as a wobble, not as a force. Seconds; scale the result by the size of the move. */
export function impulse(t: number, rise = 0.035, decay = 0.12): number {
  if (t <= 0) return 0;
  const pk = (decay / (rise + decay)) * Math.pow(rise / (rise + decay), rise / decay);
  return ((1 - Math.exp(-t / rise)) * Math.exp(-t / decay)) / pk;
}
export const impulsePeak = (rise = 0.035, decay = 0.12) => rise * Math.log((rise + decay) / rise);

/** v8.5 WALK-CYCLE LOCK. The rig draws the stride phase as TAU * pace * t, so a pace that changes with t makes the legs strobe
 *  (the phase speed becomes pace + t * dpace/dt: at 60 fps the feet jump). Give the number of stride CYCLES the walker should have
 *  done by time t (cycles walked before + distance / STRIDE) and use the result as PersonP.pace: then phase = TAU * cycles exactly,
 *  the feet plant once per STRIDE of ground and never skate. */
export const STRIDE = 0.77;   // metres of ground per TP Guy walk cycle (side view, default scale)
export const lockPace = (cycles: number, t: number) => cycles / Math.max(t, 1e-3);

/** Pendulum released from angle a0 (rad) with string length L (m) and damping ratio zeta: swing angle at time t. Period comes from L. */
export function pendulum(a0: number, L: number, t: number, zeta = 0.05): number {
  const wn = Math.sqrt(G / L), wd = wn * Math.sqrt(1 - zeta * zeta);
  return a0 * Math.exp(-zeta * wn * t) * Math.cos(wd * t);
}

/** Balance beam equilibrium tilt (rad) for pan masses mL, mR: torque-balance, saturating at maxTilt. */
export const beamTilt = (mL: number, mR: number, maxTilt = 0.35) => Math.atan2(mR - mL, mR + mL) * (maxTilt / (Math.PI / 2)) * 2;

/** Light: inverse-square falloff. A point/spot light with decay 2 and distance 0 is physically correct; this returns the intensity that
 *  keeps the SAME brightness at the reference distance dRef when an old light used `decay` (1.0-1.6) so retuned scenes do not jump. */
export const physIntensity = (I: number, decay: number, dRef: number) => I * Math.pow(dRef, 2 - decay);

/** Light direction shared with the characters' contact shadows (Video.tsx writes it every frame, before the characters render). */
export const LIGHT = {dir: [0.4, 0.8, 0.45] as [number, number, number], pos: null as null | [number, number, number], k: 1};

/** Contact-shadow placement for something standing at world position p: offset and stretch AWAY from the light, opacity from its strength.
 *  Returns local-ellipse angle (about Y, world), offset (x,z) in metres, stretch and opacity. */
export function contactShadow(p: number[], size = 1) {
  let dx = LIGHT.dir[0], dy = LIGHT.dir[1], dz = LIGHT.dir[2];
  if (LIGHT.pos) { dx = LIGHT.pos[0] - p[0]; dy = LIGHT.pos[1] - p[1]; dz = LIGHT.pos[2] - p[2]; }
  const h = Math.hypot(dx, dz) || 1e-4, cot = Math.min(2.5, h / Math.max(0.15, dy));   // 1 / tan(elevation)
  const len = Math.min(0.45, 0.1 * cot) * size;
  return {ang: Math.atan2(dz / h, -dx / h) /* away from light */ , ox: (-dx / h) * len, oz: (-dz / h) * len, stretch: 1 + Math.min(0.9, 0.35 * cot), opacity: 0.12 + 0.2 * Math.min(1, Math.max(0.2, LIGHT.k))};
}

/** ROLLING COIN / WHEEL (Standard 5). A disc of radius R launched upright over distance D that coasts to rest after T seconds
 *  (constant rolling resistance: speed ramps up over `rampIn`, then falls linearly to 0).
 *  - rolls WITHOUT slipping: spin angle = distance / R (never an independent animation curve)
 *  - below its gyroscopic speed it leans: the lean grows as it slows and the wobble speeds up toward the stop (Euler's disk, f ~ 1/sqrt(time left))
 *  - a leaning disc touches down off-centre: the centre sits R*sin(lean) to the leaning side, and the heading yaws with the lean
 *  - after the stop the wobble rings down quickly (exp decay at the final frequency)
 *  Returns {s: distance rolled (m), v: speed (m/s), spin: rotation about the axle (rad), lean: tilt about the travel axis (rad; + leans toward -x when travelling +z), dx: sideways centre shift (m), yaw: heading (rad)}. */
export function rollingDisk(t: number, o: {D: number; T: number; R: number; rampIn?: number; lean0?: number; leanMax?: number; f0?: number; ring?: number}) {
  const {D, T, R} = o, t1 = o.rampIn ?? 0.13, lean0 = o.lean0 ?? 0.012, leanMax = o.leanMax ?? 0.045, f0 = o.f0 ?? 1.4, ring = o.ring ?? 0.2;
  const v0 = (2 * D) / T, tau = Math.min(Math.max(t, 0), T);
  let s: number, v: number;
  if (tau < t1) { v = v0 * (tau / t1); s = 0.5 * v * tau; }
  else { const tt = tau - t1, d = T - t1; v = v0 * (1 - tt / d); s = 0.5 * v0 * t1 + v0 * tt - (0.5 * v0 * tt * tt) / d; }
  const u = 1 - v / v0, eps = 0.05, left = Math.max(0, T - tau);
  const amp = lean0 + (leanMax - lean0) * (u * u);
  const ph = t <= 0 ? 0 : 4 * Math.PI * f0 * (Math.sqrt(T + eps) - Math.sqrt(left + eps));   // d(phase)/dt = 2 pi f0 / sqrt(left + eps)
  let lean = amp * Math.cos(ph);
  if (t > T) { const wEnd = (2 * Math.PI * f0) / Math.sqrt(eps); lean = leanMax * Math.exp(-(t - T) / ring) * Math.cos(ph + wEnd * (t - T)); }
  if (t <= 0) lean = lean0;
  return {s, v, spin: s / R, lean, dx: -R * Math.sin(lean), yaw: -2.2 * lean};
}
