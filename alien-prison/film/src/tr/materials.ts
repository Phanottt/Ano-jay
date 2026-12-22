// Flat two-tone toon materials (lit side / shadow side, no textures), banded lamplight, zone darkness, fog and the
// dawn shift, plus the ID material used by the 4 px ink outline pass. All colours stay in display (sRGB) values:
// no colour management anywhere, so a flat surface renders exactly its palette hex.
import * as THREE from 'three';
import {hex, P} from './palette';

THREE.ColorManagement.enabled = false;

export const v3 = (c: string) => new THREE.Vector3(...hex(c));

/** zones: lamps only light their own zone; each zone has its own ambient level */
export const Z = {out: 0, hall: 1, room: 2, corr: 3, office: 4, bank: 5, cell: 6, glass: 7} as const;
export const NZ = 8;

export const MAX_LAMPS = 12;
/** shared uniforms: one object, referenced by every toon material */
export const U = {
  uL: {value: new THREE.Vector3(-0.72, 0.58, -0.38).normalize()},     // key light (three.js world, toward the light): lit facades face the forest
  uLIn: {value: new THREE.Vector3(0.35, 0.8, -0.48).normalize()},      // soft key for interiors
  uFogCol: {value: v3(P.navy)},
  uFog: {value: new THREE.Vector3(260, 1500, 0.72)},                   // near, far, max
  uDawn: {value: 0},
  uTime: {value: 0},
  uMul: {value: new THREE.Vector3(1, 1, 1)},    // day / dusk / night grade of every lit surface (emissive stays untouched)
  uAdd: {value: new THREE.Vector3(0, 0, 0)},
  uInk: {value: v3(P.ink)},
  uLampP: {value: Array.from({length: MAX_LAMPS}, () => new THREE.Vector4(0, -100, 0, 1))},
  uLampC: {value: Array.from({length: MAX_LAMPS}, () => new THREE.Vector4(0, 0, 0, -1))},
  uLampK: {value: new Array(MAX_LAMPS).fill(0)},
  uZoneAmb: {value: [1, 0.62, 0.5, 0.5, 0.55, 0.62, 0.45, 1]},
  uFlicker: {value: 1},
  // MELT (the airplane story's radial dissolve): up to 4 regions, xyz = centre (three.js world), w = radius (<= 0 off).
  // A material melts only in the regions its uMeltM mask names; the ID pass uses the same test, so the hole edge is inked.
  uMeltC: {value: Array.from({length: 4}, () => new THREE.Vector4(0, 0, 0, -1))},
  uMeltW: {value: 0.35},
};
/** GLSL: the melt test (needs uMeltC, uMeltW, uMeltM). World-space cells of 1/16 m give the crumbly edge. */
const MELT_GLSL = /* glsl */ `
uniform vec4 uMeltC[4]; uniform float uMeltW; uniform vec4 uMeltM;
bool melted(vec3 w) {
  float n = fract(sin(dot(floor(w * 16.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  for (int i = 0; i < 4; i++) {
    if (uMeltM[i] > 0.5 && uMeltC[i].w > 0.0 && length(w - uMeltC[i].xyz) + n * uMeltW < uMeltC[i].w) return true;
  }
  return false;
}`;
/** melt mask from region indices */
export const meltMask = (r?: number[]) => new THREE.Vector4(...[0, 1, 2, 3].map((i) => (r?.includes(i) ? 1 : 0)));

const VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vV;
varying vec2 vUv;
#ifdef SNOWCAP
attribute float aSnow; varying float vSnow;
#endif
#ifdef SMOOTHN
varying vec3 vN;
#endif
#ifdef SNOWSURF
varying vec3 vLoc;
#endif
void main() {
  vUv = uv;
  #ifdef SNOWSURF
    vLoc = position;
  #endif
  #ifdef SMOOTHN
    vN = mat3(modelMatrix) * normal;
  #endif
  #ifdef SNOWCAP
    vSnow = aSnow;
  #endif
  vec4 w = modelMatrix * vec4(position, 1.0);
  #ifdef USE_INSTANCING
    w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  #endif
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vV = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
#define MAX_LAMPS ${MAX_LAMPS}
uniform vec3 cLit; uniform vec3 cShade; uniform vec3 cMid;
uniform float uBands; uniform float uT1; uniform float uT2;
uniform float uTime; uniform float uSurfK;
uniform float uZone; uniform float uEmissive; uniform float uUseIn; uniform float uOpacity; uniform float uFogOn; uniform float uLampOn;
uniform vec3 uL; uniform vec3 uLIn;
uniform vec3 uFogCol; uniform vec3 uFog; uniform float uDawn; uniform vec3 uInk; uniform vec3 uMul; uniform vec3 uAdd;
uniform vec4 uLampP[MAX_LAMPS]; uniform vec4 uLampC[MAX_LAMPS]; uniform float uLampK[MAX_LAMPS];
uniform float uZoneAmb[8]; uniform float uFlicker; uniform sampler2D map; uniform float uUseMap;
varying vec3 vW; varying vec3 vV; varying vec2 vUv;
${MELT_GLSL}
#ifdef SNOWCAP
varying float vSnow; uniform vec3 cSnowL; uniform vec3 cSnowS;
#endif
#ifdef SMOOTHN
varying vec3 vN;
#endif
#ifdef SNOWSURF
varying vec3 vLoc;
#endif
#ifdef RIM
uniform vec3 cRim;
#endif
#ifdef CHARLIT
uniform float uCharLit; uniform vec3 uCharWarm; uniform float uCharWarmK;
#endif
#ifdef SNOWFIELD
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y); }
uniform vec3 cRipple;
/** surface detail of the snowfield: wind-packed patches, broken wind ripples and a few glints, all fading with distance */
vec3 snowDetail(vec3 col, vec3 lit, vec3 mid) {
  vec2 q = vec2(vW.x, -vW.z);
  float dist = length(vV);
  // wind-packed patches: flat tone, large and soft-edged
  float n = vn(q * 0.16) * 0.6 + vn(q * 0.7 + 7.1) * 0.4;
  float pk = smoothstep(0.6, 0.63, n) * (1.0 - smoothstep(70.0, 220.0, dist));
  col = mix(col, mid, 0.6 * pk);
  // wind ripples: long thin broken lines across the wind
  vec2 wd = normalize(vec2(0.86, 0.5));
  float w = dot(q, wd) * 1.9 + vn(q * 0.3) * 2.6 + vn(q * 1.3) * 0.35;
  float fw = fwidth(w);
  float e = 0.5 - abs(fract(w) - 0.5);
  float ln = 1.0 - smoothstep(0.05, 0.05 + fw * 1.3, e);
  float brk = smoothstep(0.42, 0.58, vn(vec2(dot(q, vec2(-wd.y, wd.x)) * 0.55, floor(w) * 3.7)));
  ln *= brk * (1.0 - smoothstep(0.18, 0.45, fw)) * (1.0 - smoothstep(10.0, 45.0, dist));
  col = mix(col, cRipple, 0.42 * ln);
  // glints: sparse, a pixel or two, near the camera only
  vec2 cell = floor(q / 0.42); float r = h21(cell + 0.37);
  if (r > 0.9) {
    vec2 pt = (cell + 0.2 + 0.6 * vec2(h21(cell + 3.1), h21(cell + 5.7))) * 0.42;
    float px = length(fwidth(q)) * 0.7, rad = max(0.008, px * 1.3);
    float g = 1.0 - smoothstep(rad * 0.5, rad, length(q - pt));
    col = mix(col, vec3(1.0), g * (1.0 - smoothstep(4.0, 22.0, dist)) * 0.9);
  }
  return col;
}
#endif


#ifdef PATTERN
uniform float uPat; uniform float uPatAxis; uniform float uPatS; uniform vec3 cP2; uniform vec3 cP3; uniform float uPatRot;
float ph21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ph21(i), ph21(i + vec2(1.0, 0.0)), f.x), mix(ph21(i + vec2(0.0, 1.0)), ph21(i + 1.0), f.x), f.y); }
/** anti-aliased line mask: 1 on a line of width w (in pattern units) at integer positions of x */
float pline(float x, float w) { float fw = max(fwidth(x), 1e-4); float e = abs(fract(x + 0.5) - 0.5); return 1.0 - smoothstep(w * 0.5, w * 0.5 + fw * 1.2, e); }
/** returns (weight of colour 2, weight of colour 3) for this pixel, faded out with distance (no shimmer) */
vec2 patternW() {
  vec3 b = vec3(vW.x, -vW.z, vW.y);
  vec2 q = uPatAxis < 0.5 ? b.xy : (uPatAxis < 1.5 ? b.xz : b.yz);
  if (uPatRot > 0.5) q = q.yx;
  q /= uPatS;
  float fade = 1.0 - smoothstep(0.18, 0.55, length(fwidth(q)));
  vec2 w = vec2(0.0);
  if (uPat < 1.5) {            // 1 checker tiles with grout (terrazzo speckle on top)
    vec2 c = floor(q); float ch = mod(c.x + c.y, 2.0);
    float gr = max(pline(q.x, 0.06), pline(q.y, 0.06));
    float sp = step(0.93, ph21(floor(q * 14.0) + c * 3.1)) * 0.5;
    w = vec2(ch * (1.0 - gr) * (0.92 + 0.08 * pvn(q * 3.0)) + sp * (1.0 - ch) * 0.4, gr);
  } else if (uPat < 2.5) {     // 2 wood planks (along x), staggered seams, grain
    float row = floor(q.y); float off = ph21(vec2(row, 1.3)) * 4.0;
    float seam = pline(q.y, 0.05); float end = pline((q.x + off) / 2.6, 0.02) ;
    float tone = ph21(vec2(row, floor((q.x + off) / 2.6))) ;
    float grain = smoothstep(0.62, 0.7, pvn(vec2(q.x * 0.9, q.y * 9.0 + tone * 7.0))) * 0.6;
    w = vec2(clamp(tone * 0.55 + grain, 0.0, 1.0) * (1.0 - seam), max(seam, end));
  } else if (uPat < 3.5) {     // 3 wallpaper: pin stripes and a small diamond print
    float st = pline(q.x * 2.0, 0.08);
    vec2 g = fract(q * vec2(2.0, 2.0)) - 0.5; float dia = step(abs(g.x) + abs(g.y), 0.1);
    w = vec2(st, dia);
  } else if (uPat < 4.5) {     // 4 carpet: diamond lattice and dots
    vec2 r = vec2(q.x + q.y, q.x - q.y) * 0.7071;
    float lat = max(pline(r.x * 1.5, 0.12), pline(r.y * 1.5, 0.12));
    vec2 g = fract(r * 1.5) - 0.5; float dt = step(length(g), 0.14);
    w = vec2(lat, dt);
  } else if (uPat < 5.5) {     // 5 marble: soft veins and speckle
    float n = pvn(q * 1.3) * 0.6 + pvn(q * 4.1) * 0.3 + pvn(q * 11.0) * 0.1;
    float vein = 1.0 - smoothstep(0.0, 0.035, abs(n - 0.5));
    float sl = max(pline(q.x / 1.2, 0.02), pline(q.y / 1.2, 0.02));
    w = vec2(smoothstep(0.45, 0.8, n) * 0.6, max(vein * 0.8, sl));
  } else if (uPat < 6.5) {     // 6 asphalt: speckle and patches
    float sp = step(0.86, ph21(floor(q * 18.0)));
    float pt = smoothstep(0.55, 0.6, pvn(q * 0.25));
    w = vec2(pt * 0.6, sp * 0.5);
  } else if (uPat < 7.5) {     // 7 stone blocks / paving slabs (offset rows)
    float row = floor(q.y * 2.0); float x = q.x + mod(row, 2.0) * 0.5;
    float j = max(pline(q.y * 2.0, 0.07), pline(x, 0.035));
    float tone = ph21(vec2(floor(x), row));
    w = vec2(tone * 0.6, j);
  } else {                     // 8 wainscot panels: vertical boards with a groove
    float j = pline(q.x * 3.0, 0.08);
    float tone = ph21(vec2(floor(q.x * 3.0), 2.0));
    w = vec2(tone * 0.35, j);
  }
  return w * fade;
}
#endif

#if defined(SANDFIELD) || defined(SNOWSURF)
float uh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float uh3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float un(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(uh(i), uh(i + vec2(1.0, 0.0)), f.x), mix(uh(i + vec2(0.0, 1.0)), uh(i + vec2(1.0, 1.0)), f.x), f.y); }
float un3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(uh3(i), uh3(i + vec3(1.,0.,0.)), f.x), mix(uh3(i + vec3(0.,1.,0.)), uh3(i + vec3(1.,1.,0.)), f.x), f.y),
             mix(mix(uh3(i + vec3(0.,0.,1.)), uh3(i + vec3(1.,0.,1.)), f.x), mix(uh3(i + vec3(0.,1.,1.)), uh3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
#endif
#ifdef SANDFIELD
/** the sand's surface: colour drift, three octaves of grain and wind ripples, all in world space (they stay on the ground when the camera moves) */
vec3 sandDetail(vec3 col) {
  vec2 q = vec2(vW.x, -vW.z); float dist = length(vV); float fw = max(length(fwidth(q)), 1e-4);
  float dr = un(q * 0.045) * 0.6 + un(q * 0.16 + 4.3) * 0.4;
  col = mix(col * vec3(0.965, 0.97, 1.03), col * vec3(1.05, 1.012, 0.93), dr);
  float g = (un(q * 6.0) - 0.5) * 0.05 * (1.0 - smoothstep(0.3, 0.8, fw * 6.0))
          + (un(q * 22.0 + 7.0) - 0.5) * 0.07 * (1.0 - smoothstep(0.3, 0.8, fw * 22.0))
          + (un(q * 70.0 + 13.0) - 0.5) * 0.09 * (1.0 - smoothstep(0.3, 0.8, fw * 70.0));
  col *= 1.0 + g * uSurfK;
  float wv = q.y * 1.5 + un(vec2(q.x * 0.22, q.y * 0.5)) * 3.2 + un(q * 0.9) * 0.5;
  float fwv = max(fwidth(wv), 1e-4), fr = fract(wv), e = 0.5 - abs(fr - 0.5);
  float ln = 1.0 - smoothstep(0.07, 0.07 + fwv * 1.4, e);
  float brk = smoothstep(0.35, 0.6, un(vec2(q.x * 0.5, floor(wv) * 3.7)));
  float vis = (1.0 - smoothstep(0.25, 0.7, fwv)) * (1.0 - smoothstep(14.0, 70.0, dist));
  col *= 1.0 - 0.11 * ln * brk * vis * uSurfK;
  float crest = smoothstep(0.55, 0.85, fr) * (1.0 - smoothstep(0.88, 1.0, fr));
  col = mix(col, col * 1.07, crest * brk * vis * 0.7 * uSurfK);
  return col;
}
#endif
vec3 dawnify(vec3 c) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 g = mix(vec3(l), c, 0.4) * vec3(0.94, 0.97, 1.03);
  return g * 0.86 + vec3(0.10, 0.11, 0.13);
}
void main() {
  if (melted(vW)) discard;
  #ifdef SMOOTHN
    vec3 N = normalize(vN);
  #else
    vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  #endif
  #ifdef SNOWSURF
  { vec3 p = vLoc; vec3 e = vec3(0.12, 0.0, 0.0);
    vec3 g1 = vec3(un3(p * 9.0 + e.xyz) - un3(p * 9.0 - e.xyz), un3(p * 9.0 + e.zxy) - un3(p * 9.0 - e.zxy), un3(p * 9.0 + e.zzx) - un3(p * 9.0 - e.zzx));
    vec3 g2 = vec3(un3(p * 24.0 + e.xyz) - un3(p * 24.0 - e.xyz), un3(p * 24.0 + e.zxy) - un3(p * 24.0 - e.zxy), un3(p * 24.0 + e.zzx) - un3(p * 24.0 - e.zzx));
    N = normalize(N + (g1 * 0.9 + g2 * 0.45) * uSurfK); }
  #endif
  vec3 col;
  vec3 tex = vec3(1.0);
  if (uUseMap > 0.5) {
    vec4 tx = texture2D(map, vUv);
    #ifdef CUTOUT
      if (tx.a < 0.5) discard;
    #endif
    tex = tx.rgb;
  }
  if (uEmissive > 0.5) {
    col = cLit * tex;
  } else {
    vec3 L = uUseIn > 0.5 ? uLIn : uL;
    float ndl = dot(N, L);
    if (uBands > 2.5) col = ndl > uT2 ? cLit : (ndl > uT1 ? cMid : cShade);
    else col = ndl > uT1 ? cLit : cShade;
    #ifdef SNOWCAP
      if (vSnow > 0.5) col = ndl > uT1 - 0.3 ? cSnowL : cSnowS;
    #endif
    #ifdef SNOWFIELD
      col = snowDetail(col, cLit, cMid);
    #endif
    #ifdef SANDFIELD
      col = sandDetail(col);
    #endif
    #ifdef SNOWSURF
    { vec3 p = vLoc; col *= 1.0 + (un3(p * 70.0) - 0.5) * 0.05 * uSurfK;
      float rim = pow(1.0 - abs(dot(N, normalize(cameraPosition - vW))), 2.2);
      col = mix(col, cShade * 0.97, rim * 0.5 * uSurfK);
      float h = uh3(floor(p * 85.0)); float tw = 0.6 + 0.4 * sin(uTime * 1.6 + h * 40.0);
      if (h > 0.9965 && ndl > 0.15) col = mix(col, vec3(1.0), 0.95 * tw * min(uSurfK, 1.0)); }
    #endif
    #ifdef PATTERN
      { vec2 pw = patternW(); vec3 k = col / max(cLit, vec3(0.02)); col = mix(col, cP2 * k, pw.x); col = mix(col, cP3 * k, pw.y); }
    #endif
    col *= tex;
    // lamplight: two flat bands per lamp, only inside the lamp's own zone, only on faces turned to it
    float lit = uZoneAmb[int(uZone + 0.5)];
    vec3 warm = vec3(0.0); float wk = 0.0;
    #ifdef CHARLIT
      lit = uCharLit; warm = uCharWarm; wk = uCharWarmK;
    #else
    if (uLampOn > 0.5) {
      for (int i = 0; i < MAX_LAMPS; i++) {
        if (abs(uLampC[i].a - uZone) > 0.5 || uLampK[i] <= 0.001) continue;
        vec3 d = uLampP[i].xyz - vW; float dist = length(d); float r = uLampP[i].w;
        float facing = dot(N, d / max(dist, 1e-3));
        float band = dist < r * 0.45 ? 1.0 : (dist < r ? 0.62 : (dist < r * 1.55 ? 0.3 : 0.0));
        if (facing < -0.02) band *= 0.35;
        band *= uLampK[i];
        lit = max(lit, band);
        if (band > wk) { wk = band; warm = uLampC[i].rgb; }
      }
    }
    #endif
    lit = clamp(lit * uFlicker + (1.0 - uFlicker) * 0.0, 0.0, 1.0);
    vec3 dark = uInk * 0.62;
    // darkness falls off in flat steps, not a gradient
    float step3 = lit > 0.85 ? 1.0 : (lit > 0.5 ? 0.62 : (lit > 0.2 ? 0.34 : (lit > 0.05 ? 0.16 : 0.0)));
    col = mix(dark, col, step3);
    if (wk > 0.05) col = mix(col, col * vec3(1.16, 1.0, 0.74) + warm * 0.2, (wk > 0.85 ? 0.85 : (wk > 0.5 ? 0.5 : 0.25)) * uFlicker);
    #ifdef RIM
    { vec3 V = normalize(cameraPosition - vW); if (1.0 - abs(dot(N, V)) > 0.66 && dot(N, normalize(vec3(0.8, 0.35, -0.5))) > 0.3) col = cRim; }
    #endif
    col = col * uMul + uAdd;
  }
  if (uFogOn > 0.5) {
    float dist = length(vV);
    float f = clamp((dist - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0) * uFog.z;
    col = mix(col, uFogCol, f);
  }
  if (uDawn > 0.001) col = mix(col, dawnify(col), uDawn);
  gl_FragColor = vec4(col, uOpacity);
}`;

export type ToonOpts = {
  /** thin rim light from back-right */
  rim?: string;
  lit: string; shade?: string; mid?: string; bands?: 2 | 3; t1?: number; t2?: number; zone?: number; emissive?: boolean;
  interior?: boolean; opacity?: number; side?: THREE.Side; fog?: boolean; lamps?: boolean; depthWrite?: boolean; offset?: number;
  map?: THREE.Texture;
  /** per-vertex snow caps (attribute aSnow): lit and shade colours of the snow */
  snowCap?: [string, string];
  /** the snowfield's surface detail (ripples, packed patches, glints) */
  snowField?: string;
  /** world-space sand detail (grain, ripples, colour drift), strength 0..1 */
  sandField?: number;
  /** snowball surface (lumps, grain, glints, rim), strength 0..1.5 */
  snowSurf?: number;
  /** melt regions (0..3) this surface dissolves in (story.ts meltAt) */
  melt?: number[];
  /** shade from the vertex normals (round 3D characters: one clean terminator, like a ball) instead of flat facets */
  smooth?: boolean;
  /** discard where the map's alpha < 0.5 (face decals) */
  cutout?: boolean;
  /** procedural surface detail: kind 1 tiles, 2 planks, 3 wallpaper, 4 carpet, 5 marble, 6 asphalt, 7 stone, 8 panels;
   *  axis 0 = floor (x,y), 1 = wall along x (x,z), 2 = wall along y (y,z); s = pattern unit in metres */
  pattern?: {kind: number; axis?: 0 | 1 | 2; s: number; c2: string; c3?: string; rot?: boolean};
  /** one light level for the whole figure (set per frame from the lamps, see people3d.ts), no lamp rings across it */
  charLit?: boolean;
};

export function toon(o: ToonOpts) {
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      ...U,
      cLit: {value: v3(o.lit)}, cShade: {value: v3(o.shade ?? o.lit)}, cMid: {value: v3(o.mid ?? o.shade ?? o.lit)},
      uBands: {value: o.bands ?? 2}, uT1: {value: o.t1 ?? 0.08}, uT2: {value: o.t2 ?? 0.6},
      uZone: {value: o.zone ?? Z.out}, uEmissive: {value: o.emissive ? 1 : 0}, uUseIn: {value: o.interior ? 1 : 0},
      uOpacity: {value: o.opacity ?? 1}, uFogOn: {value: o.fog === false ? 0 : (o.zone ?? 0) === Z.out ? 1 : 0},
      uLampOn: {value: o.lamps === false ? 0 : 1},
      map: {value: o.map ?? null}, uUseMap: {value: o.map ? 1 : 0},
      uMeltM: {value: meltMask(o.melt)},
    },
    side: o.side ?? THREE.FrontSide,
    transparent: (o.opacity ?? 1) < 1,
    depthWrite: o.depthWrite ?? true,
  });
  if (o.rim) { m.defines.RIM = ''; m.uniforms.cRim = {value: v3(o.rim)}; }
  if (o.snowCap) { m.defines.SNOWCAP = ''; m.uniforms.cSnowL = {value: v3(o.snowCap[0])}; m.uniforms.cSnowS = {value: v3(o.snowCap[1])}; }
  if (o.smooth) m.defines.SMOOTHN = '';
  if (o.cutout) m.defines.CUTOUT = '';
  if (o.charLit) { m.defines.CHARLIT = ''; m.uniforms.uCharLit = {value: 1}; m.uniforms.uCharWarm = {value: new THREE.Vector3()}; m.uniforms.uCharWarmK = {value: 0}; }
  m.uniforms.uSurfK = {value: o.sandField ?? o.snowSurf ?? 0};
  if (o.sandField !== undefined) m.defines.SANDFIELD = '';
  if (o.snowSurf !== undefined) m.defines.SNOWSURF = '';
  if (o.snowField) { m.defines.SNOWFIELD = ''; m.uniforms.cRipple = {value: v3(o.snowField)}; }
  if (o.pattern) { m.defines.PATTERN = ''; const q = o.pattern;
    Object.assign(m.uniforms, {uPat: {value: q.kind}, uPatAxis: {value: q.axis ?? 0}, uPatS: {value: q.s}, cP2: {value: v3(q.c2)}, cP3: {value: v3(q.c3 ?? q.c2)}, uPatRot: {value: q.rot ? 1 : 0}}); }
  if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -o.offset; m.polygonOffsetUnits = -o.offset * 2; }
  return m;
}
export const setToon = (m: THREE.ShaderMaterial, lit: string, shade?: string) => {
  (m.uniforms.cLit.value as THREE.Vector3).set(...hex(lit));
  (m.uniforms.cShade.value as THREE.Vector3).set(...hex(shade ?? lit));
};

// ---- ID pass: (code, view depth, view normal xy) per pixel. code = id*4 + 2*outlined + crease ----
const ID_VERT = /* glsl */ `
varying vec3 vV;
varying vec2 vUv;
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  #ifdef USE_INSTANCING
    w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  #endif
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vV = mv.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const ID_FRAG = /* glsl */ `
uniform float uCode; uniform sampler2D map; uniform float uUseMap; uniform mat3 uvT; uniform float uDyn;
varying vec3 vV; varying vec2 vUv; varying vec3 vW;
${MELT_GLSL}
void main() {
  if (melted(vW)) discard;
  if (uUseMap > 0.5) { vec2 uv = (uvT * vec3(vUv, 1.0)).xy; if (texture2D(map, uv).a < 0.5) discard; }
  vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
  gl_FragColor = vec4(uCode, uDyn > 0.5 ? vV.z : -vV.z, n.x, n.y);
}`;
let nextId = 1;
export const newId = () => nextId++;
export function idMat(id: number, outlined: boolean, crease: boolean, map?: THREE.Texture, melt?: THREE.Vector4) {
  return new THREE.ShaderMaterial({
    vertexShader: ID_VERT, fragmentShader: ID_FRAG,
    uniforms: {uCode: {value: id * 4 + (outlined ? 2 : 0) + (crease ? 1 : 0)}, map: {value: map ?? null}, uUseMap: {value: map ? 1 : 0},
      uvT: {value: new THREE.Matrix3()}, uDyn: {value: 0}, uMeltC: U.uMeltC, uMeltW: U.uMeltW, uMeltM: {value: melt ?? new THREE.Vector4()}},
    side: THREE.FrontSide,
  });
}

/** what a mesh does in the outline pass */
export type Ink = 'line' | 'crease' | 'occlude' | 'none';
/** tag a mesh: 'line' = silhouette ink, 'crease' = silhouette + hard edges, 'occlude' = hides lines behind it, 'none' = skipped */
export function ink<T extends THREE.Mesh | THREE.InstancedMesh>(m: T, kind: Ink, id?: number): T {
  m.userData.ink = kind;
  const mm = (m.material as THREE.ShaderMaterial).uniforms?.uMeltM?.value as THREE.Vector4 | undefined;
  if (kind !== 'none') m.userData.idMat = idMat(id ?? newId(), kind === 'line' || kind === 'crease', kind === 'crease', undefined, mm);
  return m;
}
