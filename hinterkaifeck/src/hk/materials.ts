// Flat two-tone toon materials (lit side / shadow side, no textures), banded lamplight, zone darkness, fog and the
// dawn shift, plus the ID material used by the 4 px ink outline pass. All colours stay in display (sRGB) values:
// no colour management anywhere, so a flat surface renders exactly its palette hex.
import * as THREE from 'three';
import {hex, P} from './palette';

THREE.ColorManagement.enabled = false;

export const v3 = (c: string) => new THREE.Vector3(...hex(c));

/** zones: lamps only light their own zone; each zone has its own ambient level */
export const Z = {out: 0, kitchen: 1, attic: 2, barn: 3, neigh: 4, glass: 5} as const;

export const MAX_LAMPS = 6;
/** shared uniforms: one object, referenced by every toon material */
export const U = {
  uL: {value: new THREE.Vector3(-0.72, 0.58, -0.38).normalize()},     // key light (three.js world, toward the light): lit facades face the forest
  uLIn: {value: new THREE.Vector3(0.35, 0.8, -0.48).normalize()},      // soft key for interiors
  uFogCol: {value: v3(P.navy)},
  uFog: {value: new THREE.Vector3(260, 1500, 0.72)},                   // near, far, max
  uDawn: {value: 0},
  uInk: {value: v3(P.ink)},
  uLampP: {value: Array.from({length: MAX_LAMPS}, () => new THREE.Vector4(0, -100, 0, 1))},
  uLampC: {value: Array.from({length: MAX_LAMPS}, () => new THREE.Vector4(0, 0, 0, -1))},
  uLampK: {value: new Array(MAX_LAMPS).fill(0)},
  uZoneAmb: {value: [1, 0.62, 0.0, 0.55, 1, 1]},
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
void main() {
  vUv = uv;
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
uniform float uZone; uniform float uEmissive; uniform float uUseIn; uniform float uOpacity; uniform float uFogOn; uniform float uLampOn;
uniform vec3 uL; uniform vec3 uLIn;
uniform vec3 uFogCol; uniform vec3 uFog; uniform float uDawn; uniform vec3 uInk;
uniform vec4 uLampP[MAX_LAMPS]; uniform vec4 uLampC[MAX_LAMPS]; uniform float uLampK[MAX_LAMPS];
uniform float uZoneAmb[6]; uniform float uFlicker; uniform sampler2D map; uniform float uUseMap;
varying vec3 vW; varying vec3 vV; varying vec2 vUv;
${MELT_GLSL}
#ifdef SNOWCAP
varying float vSnow; uniform vec3 cSnowL; uniform vec3 cSnowS;
#endif
#ifdef SMOOTHN
varying vec3 vN;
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
  lit: string; shade?: string; mid?: string; bands?: 2 | 3; t1?: number; t2?: number; zone?: number; emissive?: boolean;
  interior?: boolean; opacity?: number; side?: THREE.Side; fog?: boolean; lamps?: boolean; depthWrite?: boolean; offset?: number;
  map?: THREE.Texture;
  /** per-vertex snow caps (attribute aSnow): lit and shade colours of the snow */
  snowCap?: [string, string];
  /** the snowfield's surface detail (ripples, packed patches, glints) */
  snowField?: string;
  /** melt regions (0..3) this surface dissolves in (story.ts meltAt) */
  melt?: number[];
  /** shade from the vertex normals (round 3D characters: one clean terminator, like a ball) instead of flat facets */
  smooth?: boolean;
  /** discard where the map's alpha < 0.5 (face decals) */
  cutout?: boolean;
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
  if (o.snowCap) { m.defines.SNOWCAP = ''; m.uniforms.cSnowL = {value: v3(o.snowCap[0])}; m.uniforms.cSnowS = {value: v3(o.snowCap[1])}; }
  if (o.smooth) m.defines.SMOOTHN = '';
  if (o.cutout) m.defines.CUTOUT = '';
  if (o.charLit) { m.defines.CHARLIT = ''; m.uniforms.uCharLit = {value: 1}; m.uniforms.uCharWarm = {value: new THREE.Vector3()}; m.uniforms.uCharWarmK = {value: 0}; }
  if (o.snowField) { m.defines.SNOWFIELD = ''; m.uniforms.cRipple = {value: v3(o.snowField)}; }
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
