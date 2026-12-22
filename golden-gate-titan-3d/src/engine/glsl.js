// Shader source. One lighting model for the whole bridge.
//
// Every output frame is the average of N sub-frames. Each has its own instant (shutter), lens point, pixel
// offset and two directions on the overcast sky. Single passes only need hard, cheap shadows: soft shadows,
// ambient occlusion, antialiasing, blur and smooth dust all come from the average.

export const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
`;

export const VERT_COMMON = /* glsl */ `
invariant gl_Position;
uniform mat4 uView; uniform mat4 uProj;
in vec3 position; in vec3 normal; in vec2 aUv; in vec2 aInfo;
out vec3 vP; out vec3 vN; out vec3 vR; out vec2 vUv; flat out vec2 vInfo; flat out vec4 vTint; flat out vec4 vParam;
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void put(vec3 w, vec3 n) { vP = w; vN = n; vR = position; vUv = aUv; vInfo = aInfo; gl_Position = uProj * uView * vec4(w, 1.0); }
`;
// Rigid things: transforms in a 4xN float texture (position + scale, quaternion, tint + brake lights, spare).
export const VERT_RIGID = /* glsl */ `
uniform sampler2D uXf;
#ifdef HANDS
in vec3 aP1, aN1, aP2, aN2, aP3, aN3;
#endif
void main() {
  #ifdef INSTANCED
    int id = gl_InstanceID;
  #elif defined(BODY_IN_INFO)
    int id = int(aInfo.y + 0.5);
  #else
    int id = 0;
  #endif
  vec4 a = texelFetch(uXf, ivec2(0, id), 0), q = texelFetch(uXf, ivec2(1, id), 0); vTint = texelFetch(uXf, ivec2(2, id), 0); vParam = texelFetch(uXf, ivec2(3, id), 0);
  vec3 p = position;
  #ifdef HANDS                                                             // blend the poses, then turn the forearm at the wrist
    vec3 nn = normal + (aN1 - normal) * vParam.y + (aN2 - normal) * vParam.z + (aN3 - normal) * vParam.w; p += aP1 * vParam.y + aP2 * vParam.z + aP3 * vParam.w; const vec3 J = vec3(-0.0138, -0.0926, -0.0200);
    vec4 fq = normalize(mix(vec4(0.0, 0.0, 0.0, 1.0), vTint, aInfo.x > 0.5 ? 1.0 : aInfo.y)); p = J + qrot(fq, p - J); nn = normalize(qrot(fq, nn)); vec3 m = vec3(vParam.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0); put(qrot(q, p * m) + a.xyz, qrot(q, nn * m)); return;
  #endif
  #ifdef CAR
    if (fract(aInfo.x) < 0.1) { p.y += vParam.y - vParam.z * p.z + vParam.w * p.x; p.x -= vParam.w * (p.y - 0.45); p.z += vParam.z * (p.y - 0.45); }   // the body rides on its springs, the wheels do not
  #endif
  put(qrot(q, p * a.w) + a.xyz, qrot(q, normal));
}`;
// Things that ride on a piece of deck: modelled in place, moved by what the piece has done since. uXf spare = the piece's rest centre
export const VERT_DECK = /* glsl */ `
uniform sampler2D uXf; in float aId;
#ifdef LAMP
uniform float uHit;
#endif
void main() { int id = int(aId + 0.5); vec4 a = texelFetch(uXf, ivec2(0, id), 0), q = texelFetch(uXf, ivec2(1, id), 0); vec3 c = texelFetch(uXf, ivec2(3, id), 0).xyz; vTint = vec4(1.0); vParam = vec4(0.0); vec3 l = vec3(0.0);
  #ifdef LAMP
    float s = uHit - max(length(c.xz - vec2(2.8, -47.0)) - 6.0, 0.0) / 110.0, b = max(position.y - 0.2, 0.0) / 8.0; if (s > 0.0) { float e = min(s * 9.0, 1.0) * exp(-s * 0.75) * b * b, k = c.z * 0.7; l = vec3(0.42 * sin(s * 7.6 + 0.3 * sin(k)) + 0.08 * sin(s * 21.0), 0.0, 0.50 * sin(s * 6.7)) * e; l.y = -dot(l, l) * 0.06; }   // posts whip and swing
  #endif
  put(qrot(q, position - c + l) + a.xyz, qrot(q, normal)); }`;
// Cables: rings on a smooth curve through simulated points. position = ring offset and place on the chain
export const VERT_ROPE = /* glsl */ `
uniform sampler2D uXf; uniform float uFray; uniform vec4 uThud; in vec2 aRope;
float hum(float z, float age, float w) { float s = age - abs(z + 120.0) / 420.0; return s > 0.0 ? w * min(s * 9.0, 1.0) * exp(-s * 1.5) * sin(s * 21.0 + z * 0.9) : 0.0; }   // a footstep runs along the bridge and sets the cables trembling
vec3 pt(float i) { return texelFetch(uXf, ivec2(0, int(aRope.x + clamp(i, 0.0, aRope.y - 1.0) + 0.5)), 0).xyz; }
void main() {
  vTint = vec4(1.0); vParam = vec4(0.0); float n = aRope.y - 1.0, u = position.z, e = clamp(u, 0.0, n), i = min(floor(e), n - 1.0), f = e - i; vec3 a = pt(i), b = pt(i + 1.0), p = i > 0.5 ? pt(i - 1.0) : 2.0 * a - b, q = i + 1.5 < n ? pt(i + 2.0) : 2.0 * b - a;
  vec3 m0 = (b - p) * 0.5, m1 = (q - a) * 0.5; float f2 = f * f, f3 = f2 * f; vec3 c = (2.0 * f3 - 3.0 * f2 + 1.0) * a + (f3 - 2.0 * f2 + f) * m0 + (3.0 * f2 - 2.0 * f3) * b + (f3 - f2) * m1, t = normalize((6.0 * f2 - 6.0 * f) * a + (3.0 * f2 - 4.0 * f + 1.0) * m0 + (6.0 * f - 6.0 * f2) * b + (3.0 * f2 - 2.0 * f) * m1);
  float out_ = u - e; c += t * out_ * length(b - a); vec3 x = normalize(vec3(1.0, 0.0, 0.0) - t * t.x), y = cross(t, x); vec2 o = position.xy; if (abs(out_) > 0.0 && uFray < 0.5) { o = vec2(0.0); c = a + (b - a) * f; }
  float tr = (hum(c.z, uThud.x, uThud.y) + hum(c.z, uThud.z, uThud.w)) * sin(3.14159 * e / n) * (n > 40.0 ? 0.45 * sin(c.z * 0.21) : 0.34); c += vec3(tr, 0.0, tr * 0.4);
  vec3 w = c + x * o.x + y * o.y; put(w, normalize(x * normal.x + y * normal.y)); vR = vec3(a.xy * 0.0 + position.xy, 0.0) + vec3(aRope.x, aUv.y * 1.0, u * 2.0);
}`;
export const VERT_WORLD = /* glsl */ `void main() { vTint = vec4(1.0); vParam = vec4(0.0); put(position, normal); }`;
// The titan's leg: four bones, each with its rest joint, position and turn.
export const VERT_LEG = /* glsl */ `
uniform vec3 uJ[5]; uniform vec3 uT[5]; uniform vec4 uQ[5]; uniform float uSide; uniform float uScale;
void main() {
  vec3 p = position; vTint = vec4(1.0); vParam = vec4(0.0);
  float a = smoothstep(0.415, 0.52, p.y + (p.z + 0.02) * 0.35), b = smoothstep(0.045, 0.24, p.y - (p.z + 0.05) * 0.30), c = smoothstep(0.050, 0.078, p.z - (p.x - 0.2) * 0.25);
  float up = smoothstep(0.64, 1.10, p.y), w[5]; w[4] = up; w[0] = a * (1.0 - up); w[1] = (1.0 - a) * b; w[2] = (1.0 - a) * (1.0 - b) * (1.0 - c); w[3] = (1.0 - a) * (1.0 - b) * c;
  vec3 P = vec3(0.0), N = vec3(0.0);
  for (int i = 0; i < 5; i++) { vec3 d = (p - uJ[i]) * uScale, n = normal; d.x *= uSide; n.x *= uSide; P += w[i] * (uT[i] + qrot(uQ[i], d)); N += w[i] * qrot(uQ[i], n); }
  put(P, normalize(N));
}`;

// the depth pass that comes before the shaded one; it must drop the same pixels
export const FRAG_PRE = /* glsl */ `in vec3 vP; uniform float uFlip; void main() { if (uFlip < 0.0 && vP.y < 0.0) discard; }`;
export const FRAG_PRE_TITAN = /* glsl */ `in vec3 vP; in vec3 vR; uniform float uFlip; void main() { 
#ifdef UPPER
  if (vR.y <= 0.50 || vR.y > 1.00) discard;
#else
  if (vR.y > 0.50) discard;
#endif
  if (uFlip < 0.0 && vP.y < 0.0) discard; }`;
export const FRAG_PRE_CAR = /* glsl */ `in vec3 vP; in vec2 vUv; flat in vec2 vInfo; uniform float uFlip; uniform sampler2DArray uCarA; void main() { if (uFlip < 0.0 && vP.y < 0.0) discard; if (int(vInfo.x + 0.5) == 3 && texture(uCarA, vec3(vUv, vInfo.y)).r < 0.35) discard; }`;
export const FRAG_DEPTH = /* glsl */ `void main() {}`;

export const LIGHTING = /* glsl */ `
in vec3 vP; in vec3 vN; in vec3 vR; in vec2 vUv; flat in vec2 vInfo; flat in vec4 vTint; flat in vec4 vParam;
out vec4 o;
uniform vec3 uEye; uniform float uFlip; uniform float uTime; uniform float uJit; uniform vec2 uRes;
uniform vec3 uDirA; uniform vec3 uDirB; uniform vec3 uEA; uniform vec3 uEB; uniform mat4 uMA; uniform mat4 uMB; uniform sampler2DShadow uMapA; uniform sampler2DShadow uMapB; uniform vec2 uTexel; uniform vec2 uBias;
uniform vec4 uFog; uniform vec4 uFog2; uniform vec3 uFogCol; uniform vec3 uSun; uniform float uSkyGain; uniform float uSpecGain; uniform vec3 uFill;
uniform vec4 uLp[12]; uniform vec4 uLc[12]; uniform int uLn;
uniform sampler3D uN3;
const float PI = 3.14159265;
float vnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return texture(uN3, (i + f + 0.5) / 64.0).r; }
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.27 * vnoise(p * 2.03 + 7.1) + 0.15 * vnoise(p * 4.1 + 3.7) + 0.08 * vnoise(p * 8.3 + 1.3); }
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// ---- sky: bright overcast, a little brighter where the sun hides, broken by slow cloud
vec3 sky(vec3 d, float blur) {
  float up = clamp(d.y, 0.0, 1.0), s = pow(max(dot(d, uSun), 0.0), 3.0);
  float c = blur > 0.6 ? 0.5 : fbm(vec3(d.xz / (0.32 + up) * 2.2 + uTime * 0.006, 2.0 + uTime * 0.01)) ;
  return uFogCol * (0.92 + 0.42 * up + 0.30 * s + (c - 0.5) * 0.42 * smoothstep(0.02, 0.4, up)) * uSkyGain;
}
// ---- fog: thicker near the water, with drifting banks. Returns what is left of the light, and adds what the fog itself shows
float fogDepth(vec3 a, vec3 b) {
  vec3 d = b - a; float L = length(d), y0 = max(a.y, -40.0), dy = abs(b.y) - y0, H = uFog.y, k = dy / H;
  float t = uFog.x * exp(-(y0) / H) * (abs(k) < 1e-3 ? 1.0 : (1.0 - exp(-k)) / k) + uFog.z;
  float n = 0.0; for (int i = 0; i < 3; i++) { vec3 q = a + d * (0.22 + 0.33 * float(i)); n += vnoise(vec3(q.x * 0.030 + uTime * 0.05, q.y * 0.045, q.z * 0.030 + uTime * 0.09)); }
  return L * (0.28 + 0.80 * smoothstep(5.0, 120.0, L)) * t * mix(1.0, 0.45 + 1.1 * n / 3.0, smoothstep(15.0, 60.0, L) * uFog.w) + uFog2.x * smoothstep(uFog2.y, uFog2.z, abs(b.y)) * smoothstep(20.0, 90.0, L);
}
// light scattered towards the eye along the view ray by each lamp: the glow of brake lights in fog
vec3 halo(vec3 a, vec3 b) {
  vec3 d = b - a, s = vec3(0.0); float L = length(d); d /= L;
  for (int i = 0; i < 12; i++) { if (i >= uLn) break; vec3 q = uLp[i].xyz - a; float m = dot(q, d), h = sqrt(max(dot(q, q) - m * m, 0.0) + 0.012); s += uLc[i].rgb * (atan((L - m) / h) + atan(m / h)) / (h * (1.0 + h * h * 3.0)); }
  return s * uFog2.w;
}
vec3 airK(vec3 c, vec3 p, float k) { float T = exp(-fogDepth(uEye, p) * k); vec3 d = normalize(p - uEye); d.y = abs(d.y); return c * T + sky(d, 1.0) * (1.0 - T) + halo(uEye, p); }
vec3 air(vec3 c, vec3 p) { return airK(c, p, 1.0); }

float shadow(sampler2DShadow m, vec4 h, float texel, float bias) {
  vec3 c = h.xyz / h.w * 0.5 + 0.5; if (c.x < 0.01 || c.y < 0.01 || c.x > 0.99 || c.y > 0.99 || c.z > 1.0) return -1.0;
  c.z -= bias; float a = 6.2831853 * ign(gl_FragCoord.xy + 5.588238 * uJit), k = 0.35 + 0.65 * ign(gl_FragCoord.yx + 9.17 * uJit + 31.0); vec2 u = vec2(cos(a), sin(a)) * texel, v = vec2(-u.y, u.x);
  return 0.25 * (texture(m, c + vec3(u * k, 0.0)) + texture(m, c + vec3(-u * k, 0.0)) + texture(m, c + vec3(v * (1.25 - k), 0.0)) + texture(m, c + vec3(-v * (1.25 - k), 0.0)));
}
// skylight arriving at p: a near map for contact, a wide map for the whole street
vec3 skyLight(vec3 p, vec3 n, vec3 ng) {
  float cb = dot(n, uDirB), gb = dot(ng, uDirB), ca = dot(n, uDirA), ga = dot(ng, uDirA); vec3 E = vec3(0.0); float sb = 1.0;
  if (gb > 0.0) { sb = shadow(uMapB, uMB * vec4(p + ng * (0.05 + 0.10 * (1.0 - gb)), 1.0), uTexel.y, uBias.y); if (sb < 0.0) sb = 1.0; E += uEB * max(cb, 0.0) * sb * smoothstep(0.0, 0.1, gb); }
  if (ga > 0.0) { float s = shadow(uMapA, uMA * vec4(p + ng * (0.006 + 0.022 * (1.0 - ga)), 1.0), uTexel.x, uBias.x); if (s < 0.0) s = sb; E += uEA * max(ca, 0.0) * s * smoothstep(0.0, 0.1, ga); }
  return E;
}
vec3 lamps(vec3 p, vec3 n, vec3 V, float rough, vec3 f0, vec3 alb) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < 12; i++) { if (i >= uLn) break; vec3 L = uLp[i].xyz - p; float d2 = dot(L, L) + 0.03; if (d2 > 120.0) continue; L /= sqrt(d2); float c = max(dot(n, L), 0.0); vec3 h = normalize(L + V); float a = max(rough * rough, 0.02), q = max(dot(n, h), 0.0), D = a * a / (PI * pow(q * q * (a * a - 1.0) + 1.0, 2.0)); s += uLc[i].rgb / d2 * c * (alb / PI + f0 * min(D, 40.0) * 0.25 * (1.0 - uLp[i].w)) * 3.0; }
  return s;
}
// what a mirror at p would see: sky, the hazy line of cars and railings, dark road
vec3 env(vec3 p, vec3 d, float rough) {
  float az = atan(d.x, d.z) * 5.0, line = 0.06 + 0.07 * vnoise(vec3(az * 2.0, p.z * 0.2, 1.0)) + 0.05 * vnoise(vec3(az * 7.0, 3.0, p.x)), w = 0.02 + rough * 0.6;
  vec3 up = sky(normalize(vec3(d.x, max(d.y, 0.0) + 0.02, d.z)), rough), low = uFogCol * uSkyGain * mix(vec3(0.10), vec3(0.42), exp(8.0 * min(d.y, 0.0)));
  low = mix(low, uFogCol * uSkyGain * (0.30 + 0.25 * vnoise(vec3(az * 3.0, 9.0, 2.0))), smoothstep(-0.12, 0.0, d.y));
  return mix(low, up, smoothstep(line - w, line + w, d.y));
}
struct Surf { vec3 alb; float rough; vec3 n; float metal; vec3 f0; float ao; float coat; vec3 emit; };
Surf surf(vec3 alb, float rough, vec3 n) { return Surf(alb, rough, n, 0.0, vec3(0.04), 1.0, 0.0, vec3(0.0)); }
vec3 shade(vec3 p, vec3 ng, Surf s) {
  vec3 V = normalize(uEye - p), n = s.n; float nv = clamp(dot(n, V), 0.03, 1.0);
  vec3 E = skyLight(p, n, ng) + uFill * (0.5 + 0.5 * n.y) + uFogCol * uSkyGain * 0.22 * (0.5 - 0.5 * n.y) * uSpecGain;
  vec3 f0 = mix(s.f0, s.alb, s.metal), F = f0 + (max(vec3(1.0 - s.rough), f0) - f0) * pow(1.0 - nv, 5.0), R = reflect(-V, n); if (s.coat > 0.5) F = vec3(0.0);           // under lacquer only the lacquer mirrors the sky
  vec3 c = s.alb * (1.0 - s.metal) * E * s.ao / PI * (1.0 - F) + F * env(p, R, s.rough) * uSpecGain * s.ao + lamps(p, n, V, s.rough, f0, s.alb * (1.0 - s.metal));
  if (s.coat > 0.0) { float k = max(dot(ng, V), 0.03), Fc = (0.045 + 0.955 * pow(1.0 - k, 5.0)) * s.coat; c = c * (1.0 - Fc) + Fc * env(p, reflect(-V, ng), 0.03) * uSpecGain; }
  return c + s.emit;
}
// the shading normal, turned to the side of the surface we are looking at (works for mirrored views and any winding)
vec3 faceN() { vec3 n = normalize(vN), g = cross(dFdx(vP), dFdy(vP)); g *= dot(g, uEye - vP) < 0.0 ? -1.0 : 1.0; return dot(n, g) < 0.0 ? -n : n; }
// bump from a height in metres, by screen derivatives
vec3 bump(vec3 n, vec3 p, float h) { vec3 x = dFdx(p), y = dFdy(p), a = cross(y, n), b = cross(n, x); float d = dot(x, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(d) * n - g + 1e-12); }
vec3 texN(vec3 n, vec3 p, vec2 uv, vec2 m, float k) { m = (m * 2.0 - 1.0) * k; vec3 dx = dFdx(p), dy = dFdy(p); vec2 ux = dFdx(uv), uy = dFdy(uv); vec3 px = cross(dy, n), py = cross(n, dx), T = px * ux.x + py * uy.x, B = px * ux.y + py * uy.y; float q = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return normalize(T * q * m.x + B * q * m.y + n); }
uniform vec3 uWin, uWinL, uCab;
// daylight inside our car: the windscreen as three patches, the driver's window as one, and a little from everywhere
vec3 window(vec3 p, vec3 n) { vec3 E = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d = uWin + vec3(float(i - 1) * 0.42, 0.0, 0.0) - p; float d2 = dot(d, d); E += max(dot(n, d) / sqrt(d2) * 0.8 + 0.2, 0.0) * max(d.z * -1.0 / sqrt(d2) * 0.8 + 0.35, 0.0) * 0.21 / (0.16 + d2); }
  vec3 d = uWinL - p; float d2 = dot(d, d); E += max(dot(n, d) / sqrt(d2) * 0.85 + 0.15, 0.0) * max(-d.x / sqrt(d2) + 0.2, 0.0) * 0.30 / (0.14 + d2); d.x = 1.55 - d.x * 0.0 + (uWinL.x - p.x); d2 = dot(d, d); E += max(dot(n, d) / sqrt(d2), 0.0) * 0.20 / (0.2 + d2); return uFogCol * uSkyGain * E * 2.3 + uCab * 0.9; }
vec3 lin(vec3 c) { return c * c * (0.305306011 * c + 0.682171111) + 0.012522878 * c; }
vec3 tri(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture(t, p.zy).rgb * w.x + texture(t, p.xz).rgb * w.y + texture(t, p.xy).rgb * w.z; }
void clipMirror() { if (uFlip < 0.0 && vP.y < 0.0) discard; }
`;

// ---- cars. kinds: paint, glass, chrome, textured, lamp, plate, dark
export const FRAG_CAR = /* glsl */ `
uniform sampler2DArray uCarB, uCarN, uCarA;
#ifdef OURS
uniform sampler2D uLeaN;
#endif
void main() {
  clipMirror(); vec3 ng = faceN(), V = normalize(uEye - vP); int k = int(vInfo.x + 0.5); vec3 uvw = vec3(vUv, vInfo.y); Surf s; float D = length(uEye - vP);
  float wet = vnoise(vR * 170.0) * vnoise(vR * 95.0 + 5.0), near = smoothstep(14.0, 3.0, D), dirt = smoothstep(0.62, 0.12, vR.y) * (0.35 + 0.65 * fbm(vR * 6.0));
  if (k == 0) {
    float flake = vnoise(vR * 900.0); s = surf(vTint.rgb * (0.94 + 0.12 * flake * near), 0.34, ng); s.f0 = vec3(0.05); s.coat = 1.0; s.n = normalize(ng + (vec3(vnoise(vR * 1.7), vnoise(vR * 1.9 + 9.0), vnoise(vR * 1.5 + 4.0)) - 0.5) * 0.03);
    float drop = smoothstep(0.46, 0.54, wet) * near; ng = normalize(ng + drop * (vec3(vnoise(vR * 260.0), vnoise(vR * 260.0 + 40.0), vnoise(vR * 260.0 + 80.0)) - 0.5) * 0.9);   // beads of rain
    s.alb = mix(s.alb, vec3(0.055, 0.050, 0.044), dirt * 0.55); s.coat *= 1.0 - 0.6 * dirt; s.rough = mix(s.rough, 0.7, dirt);
  } else if (k == 1) {
    float nv = max(dot(ng, V), 0.0), F = 0.05 + 0.95 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, normalize(ng + (vec3(vnoise(vR * 150.0), vnoise(vR * 150.0 + 30.0), 0.5) - 0.5) * 0.12 * near));
    vec3 c = env(vP, R, 0.03) * F * uSpecGain + vec3(0.010, 0.013, 0.013); float a = clamp(0.38 + F, 0.0, 1.0); vec3 f = air(c / a, vP); o = vec4(f, a); return;
  } else if (k == 3 || k == 4) {
    vec4 b = vec4(lin(texture(uCarB, uvw).rgb), texture(uCarA, uvw).r); vec3 q = texture(uCarN, uvw).rgb; if (k == 3 && b.a < 0.35) discard;
    s = surf(b.rgb, clamp(q.b, 0.12, 1.0), texN(ng, vP, vUv, q.rg, 0.8)); s.metal = texture(uCarA, uvw).g * 0.8;
    if (k == 4) {
      s.rough = 0.12; s.coat = 0.9; s.metal *= 0.3; float red = clamp((b.r - max(b.g, b.b) * 1.6) * 3.0, 0.0, 1.0), pale = smoothstep(0.10, 0.45, min(b.r, min(b.g, b.b)));
      if (vR.z > 0.0) s.emit = vec3(1.0, 0.035, 0.012) * red * (0.25 + 3.2 * dot(b.rgb, vec3(1.2))) * vTint.a * 2.6; else s.emit = vec3(1.0, 0.93, 0.80) * pale * vParam.x;
      s.alb *= 0.8;
    }
    s.alb = mix(s.alb, vec3(0.055, 0.050, 0.044), dirt * 0.45); s.alb *= 0.85;
  } else if (k == 5) s = surf(vec3(0.42), 0.4, ng);
  else s = surf(vec3(0.012), 0.6, ng);
  vec3 c = shade(vP, ng, s);
  #ifdef OURS
    if ((k == 3 && int(vInfo.y + 0.5) == 6) || k == 6) { vec3 w = abs(normalize(vN)); vec2 uv = (w.y > max(w.x, w.z) ? vR.xz : w.z > w.x ? vR.xy : vR.zy) * 6.0, q = texture(uLeaN, uv).rg; s.alb = s.alb * 0.8 + vec3(0.012, 0.0115, 0.011); s.rough = 0.7; s.n = texN(ng, vP, uv, q, 0.7); s.metal = 0.0; s.f0 = vec3(0.03); c = shade(vP, ng, s) + s.alb * window(vP, s.n); }
  #endif
  o = vec4(air(c, vP), 1.0);
}`;

// the shade a car keeps under itself, stronger towards the middle and the wheels
export const FRAG_UNDER = /* glsl */ `
uniform float uPatch;
void main() { vec2 q = abs(vUv); float a = smoothstep(1.0, 0.70, q.x) * smoothstep(1.0, 0.82, q.y); if (uFlip < 0.0 || a * uPatch < 0.003) discard; a *= uPatch * vParam.x * exp(-fogDepth(uEye, vP)); o = vec4(vec3(0.004), a); }`;

// ---- painted steel: international orange, plate seams, rivets, rust. uv in metres, vInfo.x = half width of the plate, y = style
export const FRAG_STEEL = /* glsl */ `
uniform sampler2D uRust, uRustN;
void main() {
  clipMirror(); vec3 ng = faceN(), n = ng; float D = length(uEye - vP), hw = vInfo.x, st = vInfo.y; vec2 q = vUv; float h = 0.0, seam = 0.0;
  float det = smoothstep(90.0, 25.0, D);
  if (hw > 0.0) {                                                              // two rows of rivets along each edge, seams every 3.8 m
    float e = hw - abs(q.x), r = 0.0, sp = 0.16 * max(1.0, hw * 1.2), R = 0.021 * max(1.0, hw * 1.2);
    for (int i = 0; i < 2; i++) { vec2 g = vec2(e - R * (2.6 + 4.6 * float(i)), (fract(q.y / sp + 0.5 * float(i)) - 0.5) * sp); r = max(r, sqrt(max(1.0 - dot(g, g) / (R * R), 0.0)) * R * 0.6); }
    float m = abs(fract(q.y / 3.8) - 0.5) * 3.8; vec2 g = vec2(abs(m - 0.10) , (fract(q.x / sp) - 0.5) * sp); r = max(r, sqrt(max(1.0 - dot(g, g) / (R * R), 0.0)) * R * 0.6); seam = smoothstep(0.012, 0.004, m);
    h = r + smoothstep(0.17, 0.165, m) * 0.012;
  } else if (st > 1.5) { float ph = q.y / 0.30 + q.x * 6.0; h = 0.004 * sin(ph * 6.28318) * smoothstep(0.45, 0.12, fwidth(ph)); }   // wire rope
  float a = fbm(vR * 0.55), b = fbm(vec3(vR.xz * 3.1, vR.y * 0.35)), c = fbm(vR * 7.0);
  float rust = smoothstep(0.60, 0.72, a * 0.45 + b * 0.35 + c * 0.28 + seam * 0.10 + h * 2.0);
  vec3 paint = mix(vec3(0.80, 0.092, 0.020), vec3(0.62, 0.070, 0.018), a) * (0.86 + 0.30 * b) * mix(1.0, 0.75, smoothstep(0.45, 0.65, c));
  vec3 rt = lin(tri(uRust, vR * 0.6, ng)); vec3 alb = mix(paint, rt * vec3(0.75, 0.55, 0.45), rust * 0.85);
  n = bump(ng, vP, (h + (c - 0.5) * 0.004 + rust * 0.0015) * det);
  if (st > 3.5) alb = mix(vec3(0.085, 0.090, 0.098), vec3(0.16, 0.075, 0.035), rust); Surf s = surf(alb, mix(0.36, 0.75, rust) + 0.1 * c, n); s.coat = 0.12 * (1.0 - rust); s.f0 = vec3(st > 3.5 ? 0.20 : 0.030);
  o = vec4(airK(shade(vP, n, s) + alb * uFogCol * uSkyGain * 0.085, vP, mix(0.50, 1.0, smoothstep(70.0, 165.0, D))), 1.0);
}`;

// ---- roadway: asphalt with standing water, worn paint; kerbs and footways in concrete
export const FRAG_ROAD = /* glsl */ `
uniform sampler2D uAsph, uAsphN, uConc, uConcN, uMirror; uniform mat4 uVPm; uniform vec4 uThud;
float ringsAt(float ph, float age, float w) { return w * min(age * 8.0, 1.0) * exp(-age * 1.5) * cos(ph - age * 24.0); }
#ifdef DECK
uniform sampler2D uDeb, uDebN; uniform float uHit;
float footDist(vec2 p) { vec2 f = vec2(-0.03, -54.75), d = vec2(-0.17365, 0.98481), q = p - f; return length(q - d * clamp(dot(q, d), -2.1, 18.8)) - 6.6; }
#endif
float line(float x, float c, float w) { float f = fwidth(x); return smoothstep(w + f, w - f, abs(x - c)); }
void main() {
  vec3 ng = faceN(), V = normalize(uEye - vP); float x = vR.x, z = vR.z, D = length(uEye - vP);
  #ifdef DECK
    if (vInfo.x > 0.5) { clipMirror(); Surf s; if (vInfo.x > 1.5) s = surf(vec3(0.16, 0.075, 0.040) * (0.6 + 0.8 * vnoise(vR * 30.0)), 0.7, ng); else { vec3 nr = normalize(cross(dFdx(vR), dFdy(vR))), q = tri(uDebN, vR * 0.9, nr); float m = fbm(vR * 5.0); vec3 c = mix(lin(tri(uDeb, vR * 0.7, nr)), lin(tri(uConc, vR * 0.5, nr)), 0.4) * vec3(1.0, 0.96, 0.89) * 1.5 * (0.75 + 0.5 * m); s = surf(c, 0.85, bump(ng, vP, (m - 0.5) * 0.12 + (q.r - 0.5) * 0.02)); } o = vec4(air(shade(vP, ng, s), vP), 1.0); return; }
  #endif
  float flatness = smoothstep(0.30, 0.02, abs(vP.y - vR.y)) * smoothstep(0.975, 0.999, ng.y);
  
  #ifdef DECK
  if (abs(x) < 10.951) {
  #else
  if (ng.y > 0.7 && abs(x) < 10.95) {
  #endif

    vec2 uv = vR.xz / 3.2, uv2 = mat2(0.8, -0.6, 0.6, 0.8) * vR.xz / 7.3; vec3 a = lin(mix(texture(uAsph, uv).rgb, texture(uAsph, uv2).rgb, 0.45)), q = mix(texture(uAsphN, uv).rgb, texture(uAsphN, uv2).rgb, 0.45);
    float big = fbm(vec3(vR.xz * 0.22, 3.0)), mid = fbm(vec3(vR.xz * 1.3, 8.0)), lane = abs(fract((x + 21.6) / 3.6) - 0.5) * 3.6, rut = exp(-pow((lane - 0.85) / 0.30, 2.0));
    float hgt = dot(a, vec3(2.2)) + (mid - 0.5) * 0.5, pud = smoothstep(0.50, 0.66, big * 0.75 + rut * 0.16 + mid * 0.22), film = smoothstep(0.25, 0.75, big + 0.25 * mid + rut * 0.1);
    a *= mix(0.62, 0.36, film) * (0.85 + 0.3 * mid) * mix(1.0, 0.86, rut);
    float crack = abs(vnoise(vec3(vR.xz * 0.9, 20.0)) - 0.5) + 0.35 * abs(vnoise(vec3(vR.xz * 4.0, 30.0)) - 0.5); crack = smoothstep(0.022, 0.008, crack) * step(0.52, vnoise(vec3(vR.xz * 0.13, 40.0))) * smoothstep(30.0, 8.0, D); a *= 1.0 - 0.7 * crack;
    // paint: double yellow, dashed lanes, white edges
    float wear = smoothstep(0.24, 0.42, fbm(vec3(vR.xz * 5.0, 12.0)) + (0.2 - min(hgt, 0.4)) * 0.18), y2 = max(line(x, -0.17, 0.065), line(x, 0.17, 0.065)), dash = smoothstep(0.0, 0.04, abs(fract(z / 9.0) - 0.5) - 0.32 );
    float w = max(max(line(abs(x), 3.6, 0.055), line(abs(x), 7.2, 0.055)) * dash, line(abs(x), 10.6, 0.06)); a = mix(a, vec3(0.62, 0.30, 0.018) * (0.75 + 0.4 * mid), y2 * wear * 0.92); a = mix(a, vec3(0.50, 0.50, 0.47) * (0.75 + 0.4 * mid), w * wear * 0.9);
    float jt = abs(fract((z + 7.0) / 15.24) - 0.5) * 15.24; float joint = smoothstep(0.16, 0.14, jt); a = mix(a, vec3(0.040, 0.038, 0.036) * (0.8 + 0.4 * mid), joint * 0.8); a *= 1.0 - 0.75 * smoothstep(0.030, 0.015, jt);   // expansion joint: two plain steel edges and the gap
    vec3 n = texN(ng, vP, uv, q.rg, 1.1 * smoothstep(60.0, 6.0, D) * (1.0 - pud)); float rough = mix(mix(0.46, 0.24, film), 0.035, pud);
    float nv = max(dot(ng, V), 0.01), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F *= mix(mix(0.30, 0.62, film), 1.0, pud);
    vec3 E = skyLight(vP, n, ng) + uFill; vec3 c = a * E / PI * (1.0 - F);
    #ifdef DECK
      float cf = (uHit - 0.05) * 22.0 + 1.0 - footDist(vR.xz), cw = smoothstep(0.0, 5.0, cf) * step(vUv.y, 0.68 + 0.17 * smoothstep(15.0, 35.0, -z)), jag = vnoise(vec3(vR.xz * 3.0, 3.0)), fine = abs(vnoise(vec3(vR.xz * 0.8, 70.0)) - 0.5) + 0.3 * abs(vnoise(vec3(vR.xz * 3.5, 60.0)) - 0.5);
      float wd = cw * (0.035 + 0.10 * jag), cr = cw > 0.0 ? smoothstep(wd + fwidth(vUv.x), wd, vUv.x) : 0.0, br = smoothstep(0.030, 0.012, fine) * smoothstep(1.0, 9.0, cf) * smoothstep(1.7, 0.2, vUv.x) * 0.8, lip = cw * smoothstep(wd + 0.22, wd, vUv.x) * 0.5;
      cr = max(cr, br); c = mix(c, vec3(0.16, 0.145, 0.125) * E / PI, lip * (1.0 - cr)); c = mix(c, vec3(0.004), cr); F *= 1.0 - max(cr, lip * 0.8);
    #endif
    // the mirrored scene, smeared by roughness: a new direction in every sub-frame
    vec4 h = uVPm * vec4(vP, 1.0); vec2 m = h.xy / h.w * 0.5 + 0.5; float r1 = fract(rnd(gl_FragCoord.xy) + uJit * 0.7548777), r2 = fract(rnd(gl_FragCoord.yx + 57.0) + uJit * 0.5698403), g = sqrt(-2.0 * log(max(r1, 1e-3)));
    float rip = (vnoise(vec3(vR.xz * 9.0, uTime * 1.5)) - 0.5) * 0.010; m += vec2(cos(6.2831853 * r2) * 0.14, sin(6.2831853 * r2) * 0.55) * g * rough * mix(0.25, 1.0, nv * 4.0) * 0.5 + n.xz * vec2(0.06, -0.10) * (1.0 - pud) + rip;
    { float ph = (big * 0.75 + mid * 0.06) * 95.0; m += vec2(0.030, 0.085) * (ringsAt(ph, uThud.x, uThud.y) + ringsAt(ph, uThud.z, uThud.w)) * pud * smoothstep(1.6, 0.5, fwidth(ph)); }   // every footstep sends rings in from the edge of each puddle
    vec3 mir = env(vP, reflect(-V, n), rough); if (flatness > 0.0) mir = mix(mir, texture(uMirror, clamp(m, vec2(0.002), vec2(0.998))).rgb, flatness); c += mir * F + lamps(vP, ng, V, max(rough, 0.25), vec3(0.03), a) * (1.0 - F);
    o = vec4(air(c, vP), 1.0); return;
  }
  vec3 w = abs(ng); vec2 uv = (w.y > 0.6 ? vR.xz : w.x > 0.6 ? vR.zy : vR.xy) / 2.4; vec3 a = lin(texture(uConc, uv).rgb) * 0.62, q = texture(uConcN, uv).rgb; float st = fbm(vec3(vR.xz * 0.8, vR.y * 3.0)); a *= 0.55 + 0.7 * st;
  Surf s = surf(a, 0.45 + 0.3 * st, texN(ng, vP, uv, q.rg, 0.9)); o = vec4(air(shade(vP, ng, s), vP), 1.0);
}`;

// ---- broken deck and loose pieces. vInfo.x: 0 concrete slab with an asphalt top, 1 rebar, 2 orange steel
export const FRAG_RUBBLE = /* glsl */ `
uniform sampler2D uAsph, uConc, uConcN, uDeb, uDebN;
void main() {
  clipMirror(); vec3 ng = faceN(); Surf s; float k = vInfo.x;
  if (k < 0.5) { vec3 q = tri(uDebN, vR * 0.9, ng); float m = fbm(vR * 5.0); vec3 c = mix(lin(tri(uDeb, vR * 0.7, ng)), lin(tri(uConc, vR * 0.5, ng)), 0.4) * vec3(1.0, 0.96, 0.89) * 1.5; float top = smoothstep(-0.10, -0.09, vR.y - vUv.x); c = mix(c * (0.75 + 0.5 * m), lin(tri(uAsph, vR * 0.4, ng)) * 0.55, top); s = surf(c, 0.85, bump(ng, vP, (m - 0.5) * 0.12 + (q.r - 0.5) * 0.02)); }
  else if (k < 1.5) s = surf(vec3(0.16, 0.075, 0.040) * (0.6 + 0.8 * vnoise(vR * 30.0)), 0.7, ng);
  else { float r = smoothstep(0.45, 0.6, fbm(vR * 3.0)); s = surf(mix(vec3(0.40, 0.050, 0.022), vec3(0.14, 0.06, 0.03), r), 0.45 + 0.3 * r, ng); }
  o = vec4(air(shade(vP, ng, s), vP), 1.0);
}`;

// ---- the titan: wet, weathered hide over muscle. vR is the unscaled body, so detail stays put as the leg moves
export const FRAG_TITAN = /* glsl */ `
uniform float uVeil, uScale; uniform vec2 uCloud; uniform vec4 uBlast[4]; uniform float uThigh; float gPx;
float ridge(vec3 p) { return 1.0 - abs(vnoise(p) * 2.0 - 1.0); }
float keep(float freq) { return smoothstep(1.1, 0.35, freq * gPx); }          // drop detail finer than a pixel
struct Hide { float h, strand, fold, crack, vein, gap, nail; };
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
// toes on the scan: nail centre and half size, the root of the toe, the slit to the next toe
const vec4 NAIL[5] = vec4[5](vec4(0.2229, 0.1234, 0.0092, 0.0088), vec4(0.2450, 0.1159, 0.0043, 0.0042), vec4(0.2575, 0.1036, 0.0038, 0.0038), vec4(0.2646, 0.0886, 0.0029, 0.0028), vec4(0.2684, 0.0722, 0.0021, 0.0020));
const vec3 ROOT[5] = vec3[5](vec3(0.2075, 0.0963, 0.0155), vec3(0.2338, 0.0875, 0.0085), vec3(0.2488, 0.0788, 0.0075), vec3(0.2581, 0.0700, 0.0065), vec3(0.2656, 0.0620, 0.0050));
const vec4 SLIT[4] = vec4[4](vec4(0.2240, 0.0900, 0.2355, 0.1160), vec4(0.2425, 0.0860, 0.2475, 0.1010), vec4(0.2541, 0.0735, 0.2605, 0.0860), vec4(0.2625, 0.0620, 0.2660, 0.0740));
Hide hide(vec3 p) {
  Hide q; vec3 w = p + 0.012 * (vec3(vnoise(p * 28.0), vnoise(p * 28.0 + 19.0), vnoise(p * 28.0 + 41.0)) - 0.5);
  float knee = exp(-pow((p.y - 0.46) / 0.055, 2.0)), ank = exp(-pow((p.y - 0.095) / 0.030, 2.0)), foot = smoothstep(0.10, 0.05, p.y), toes = smoothstep(0.055, 0.075, p.z) * foot;
  q.strand = smoothstep(0.15, 0.85, vnoise(vec3(w.x * 40.0, w.y * 5.0, w.z * 40.0)) * 0.65 + vnoise(vec3(w.x * 95.0, w.y * 13.0, w.z * 95.0)) * 0.35);
  q.fold = pow(ridge(vec3(w.x * 30.0, w.y * 74.0 + 4.0 * vnoise(p * 24.0), w.z * 30.0)), 3.0) * (knee + ank) * 0.8 * keep(80.0); q.gap = 0.0; q.nail = 0.0;
  if (toes > 0.0) {
    for (int i = 0; i < 4; i++) q.gap = max(q.gap, smoothstep(0.0042, 0.0008, seg(p.xz, SLIT[i].xy, SLIT[i].zw)) * smoothstep(0.050, 0.036, p.y));
    for (int i = 0; i < 5; i++) { vec2 a = ROOT[i].xy, d = NAIL[i].xy - a, r = p.xz - a; float l = length(d), t = dot(r, d) / (l * l), s = (r.x * d.y - r.y * d.x) / l, W = ROOT[i].z;                    // knuckle creases bow across each toe
      float u = t + 0.9 * s * s / (W * l), c = 0.0; for (int k = 0; k < 4; k++) c = max(c, smoothstep(0.034, 0.008, abs(u - 0.30 - 0.075 * float(k) - 0.02 * (vnoise(p * 300.0) - 0.5)))); q.fold = max(q.fold, c * smoothstep(W, W * 0.7, abs(s)) * 0.75 * keep(110.0));
      vec2 e = (p.xz - NAIL[i].xy) / NAIL[i].zw; float n = pow(pow(abs(e.x), 3.0) + pow(abs(e.y), 3.0), 0.3333); q.nail = max(q.nail, smoothstep(1.02, 0.90, n)); q.gap = max(q.gap, smoothstep(0.86, 0.98, n) * smoothstep(1.22, 1.04, n) * 0.6); }
  }
  q.nail *= toes; q.gap *= toes; q.fold *= 1.0 - q.nail;
  q.crack = (pow(ridge(w * vec3(75.0, 55.0, 75.0)), 4.0) * 0.6 * keep(75.0) + pow(ridge(w * vec3(160.0, 120.0, 160.0)), 4.0) * 0.4 * keep(160.0)) * (1.0 - q.nail);
  q.vein = smoothstep(0.55, 1.0, ridge(vec3(w.x * 15.0, w.y * 7.0, w.z * 15.0) + 1.1 * vnoise(p * 22.0))) * smoothstep(0.02, 0.10, p.y);
  q.h = q.strand * 0.0032 * (1.0 - foot) - q.fold * 0.0016 - q.crack * 0.0011 + q.vein * 0.0016 + (vnoise(p * 380.0) * 0.0004 * keep(380.0) + vnoise(p * 30.0) * 0.002 * (1.0 - toes)) * (1.0 - q.nail); return q;
}
void main() {
  clipMirror();
  #ifdef UPPER
    if (vR.y <= 0.50 || vR.y > 1.00) discard;
  #else
    if (vR.y > 0.50) discard;
  #endif
  vec3 ng = faceN(), p = vR; float D = length(uEye - vP); gPx = length(fwidth(p)) * 0.7; Hide q = hide(p);
  // gradient in the body's own space, then carried to the world through the screen: smooth, no 2x2 blocks
  float e = max(gPx * 0.8, 0.0006); vec3 g = vec3(hide(p + vec3(e, 0.0, 0.0)).h, hide(p + vec3(0.0, e, 0.0)).h, hide(p + vec3(0.0, 0.0, e)).h) - q.h; g /= e;
  vec3 px = dFdx(p), py = dFdy(p), wx = dFdx(vP), wy = dFdy(vP), a = cross(wy, ng), b = cross(ng, wx); float det = dot(wx, a); vec3 n = normalize(ng - clamp(sign(det) * (dot(g, px) * a + dot(g, py) * b) / max(abs(det), 1e-9) * uScale, -0.75, 0.75));
  float m = fbm(p * 13.0), m2 = fbm(p * vec3(50.0, 12.0, 50.0));
  vec3 alb = mix(vec3(0.265, 0.182, 0.124), vec3(0.470, 0.338, 0.238), smoothstep(0.25, 0.75, m)); alb = mix(alb, vec3(0.205, 0.120, 0.080), smoothstep(0.48, 0.74, m2) * 0.45); alb = mix(alb, vec3(0.165, 0.132, 0.120), q.vein * 0.5);
  alb *= mix(1.0, 0.30, clamp(q.crack * 0.55 + q.fold * 0.75, 0.0, 1.0)) * (0.72 + 0.42 * q.strand); alb = mix(alb, vec3(0.50, 0.42, 0.30) * (0.8 + 0.4 * vnoise(vec3(p.x * 500.0, 1.0, p.z * 40.0))), q.nail * 0.85); alb *= 1.0 - 0.85 * q.gap;
  float wet = smoothstep(0.30, 0.62, fbm(vec3(p.x * 9.0, p.y * 3.0 + uTime * 0.01, p.z * 9.0)));                             // broad wet patches
  Surf s = surf(alb * mix(1.0, 0.80, wet), mix(0.72, 0.58, wet), n); s.f0 = vec3(0.028); s.ao = (1.0 - 0.45 * clamp(q.crack + q.fold * 0.6, 0.0, 1.0)) * (1.0 - 0.7 * q.gap) * mix(0.72, 1.0, smoothstep(-0.6, 0.6, ng.y)) * mix(1.0, 0.55, smoothstep(0.78, 1.0, p.y));   // the body above shades the hip
  { float soak = smoothstep(-6.0, -13.5, vP.y + 2.5 * vnoise(vec3(vP.xz * 0.5, 3.0))); s.alb *= 1.0 - 0.55 * soak; s.rough = mix(s.rough, 0.34, soak); }   // dark and shining where the bay washes it
  for (int i = 0; i < 4; i++) { if (uBlast[i].w <= 0.0) continue; vec3 L = uBlast[i].xyz - vP; float d2 = dot(L, L) + 6.0; s.emit += s.alb * vec3(1.0, 0.52, 0.20) * uBlast[i].w * max(dot(n, L) / sqrt(d2) * 0.8 + 0.2, 0.0) / d2; }
  // the film of water: one soft sheen that follows the big forms, not every wrinkle
  vec3 V = normalize(uEye - vP), nb = normalize(mix(ng, n, 0.22)); float nv = clamp(dot(nb, V), 0.0, 1.0), Fw = (0.030 + 0.30 * pow(1.0 - nv, 3.0)) * mix(0.35, 1.0, wet) * mix(1.0, 1.5, q.nail); vec3 sheen = env(vP, reflect(-V, nb), 0.75) * Fw * s.ao * smoothstep(-0.7, 0.5, nb.y);
  float cloud = smoothstep(uCloud.x, uCloud.y, vP.y + 3.0 * (fbm(vec3(vP.xz * 0.02, vP.y * 0.02 + uTime * 0.03)) - 0.5)), T = exp(-fogDepth(uEye, vP) * uVeil * mix(1.0, 0.62, smoothstep(6.0, -14.0, vP.y))) * smoothstep(12.9, 14.6, uTime), a4 = 1.0;
  #ifdef UPPER
    { float up = max(vR.y - 0.50, 0.0) / uThigh, k = smoothstep(0.50, 0.70, vR.y); a4 = exp(-pow(up, 1.4)) * smoothstep(1.0, 0.74, vR.y) * mix(1.0, smoothstep(0.05, 0.95, abs(dot(normalize(vN), normalize(uEye - vP)))), k) * exp(-3.0 * cloud * cloud); }   // the thigh thins out evenly with height; the hip is never seen, and its outline softens away, so it never ends in a shape. Blended, so the bridge behind it stays whole
  #else
    T *= exp(-3.0 * cloud * cloud);
  #endif
  vec3 d = normalize(vP - uEye); d.y = abs(d.y); o = vec4((shade(vP, n, s) * (1.0 - Fw) + s.alb * s.ao * uFogCol * uSkyGain * 0.055 + sheen) * T + sky(d, 0.0) * (1.0 - T) + halo(uEye, vP), a4);
}`;

// ---- the car's cabin
export const FRAG_CABIN = /* glsl */ `
uniform sampler2D uLeaN, uDen, uDenN, uDial, uScreen; uniform vec3 uGlow; uniform vec4 uNeedle, uRip; uniform float uWipe, uStatic;
float ringAt(float r, float age, float w) { return w * exp(-age * 2.2) * min(age * 14.0, 1.0) * sin(r * 620.0 - age * 34.0) * (0.4 + 0.6 * smoothstep(0.040, 0.0, abs(r - 0.02))); }
void main() {
  vec3 ng = faceN(), V = normalize(uEye - vP); int k = int(vInfo.x + 0.5); Surf s; float dust = fbm(vR * 9.0);
  if (k == 0) {   // padded vinyl: grain, a film of dust on top, hairline sun cracks, shine where hands have been
    vec3 w = abs(normalize(vN)); float id = vInfo.y; vec2 uv = (w.y > max(w.x, w.z) ? vR.xz : w.z > w.x ? vR.xy : vR.zy) * (id > 0.5 && id < 1.5 ? 9.0 : 6.5); vec3 q = texture(uLeaN, uv).rgb; float up = smoothstep(0.55, 0.95, normalize(vN).y), blot = fbm(vR * 17.0 + 3.0);
    s = surf(vec3(0.046, 0.043, 0.041) * (0.75 + 0.5 * dust), 0.50 + 0.25 * q.b, texN(ng, vP, uv, q.rg, 1.0));
    if (id > 0.5 && id < 1.5) { float rub = smoothstep(0.42, 0.62, fbm(vec3(normalize(vR.xy) * 3.0, 2.0))); s.alb = mix(vec3(0.030, 0.027, 0.025), vec3(0.060, 0.050, 0.042), rub * 0.8); s.rough = mix(0.52, 0.34, rub); }
    else { float cr = abs(vnoise(vec3(vR.xz * 34.0, 5.0)) - 0.5) + 0.4 * abs(vnoise(vec3(vR.xz * 90.0, 9.0)) - 0.5); cr = smoothstep(0.030, 0.010, cr) * smoothstep(0.50, 0.62, fbm(vR * 6.0 + 11.0)) * up; float dst = up * smoothstep(0.30, 0.75, blot) * 0.55; s.alb = mix(s.alb, vec3(0.150, 0.142, 0.128), dst * 0.55); s.alb = mix(s.alb, vec3(0.10, 0.085, 0.065), cr * 0.8); s.rough = mix(s.rough, 0.85, dst);
      float scuff = smoothstep(0.70, 0.80, vnoise(vec3(vR.x * 30.0, vR.y * 210.0, vR.z * 30.0))) * smoothstep(0.50, 0.65, fbm(vR * 5.0 + 20.0)); s.alb += vec3(0.055) * scuff; }
  }
  else if (k == 1) { s = surf(vec3(0.026, 0.025, 0.025) * (0.7 + 0.6 * dust), 0.40 + 0.2 * dust, ng); s.alb += vec3(0.05) * smoothstep(0.60, 0.78, vnoise(vR * 60.0)) * smoothstep(0.5, 0.65, fbm(vR * 14.0)); if (vInfo.y > 2.5) s.emit = vec3(0.45, 0.60, 0.42) * 0.12 * smoothstep(0.55, 0.62, vnoise(vR * 420.0)); }
  else if (k == 2) { float pit = smoothstep(0.62, 0.74, fbm(vR * 60.0)); s = surf(mix(vec3(0.60, 0.60, 0.61), vec3(0.16, 0.13, 0.10), pit * 0.7), 0.22 + 0.35 * pit, ng); s.metal = 1.0 - 0.6 * pit; }
  else if (k == 3) { float fl = uStatic * step(0.45, rnd(vec2(floor(uTime * 24.0), 3.0))); vec3 t = lin(texture(uScreen, vUv + vec2(fl * 0.02 * sin(vUv.y * 60.0 + uTime * 90.0), 0.0)).rgb); s = surf(vec3(0.01), 0.10, ng); s.emit = t * (1.1 - 0.7 * fl); }
  else if (k == 4) {
    vec2 uv = vUv; float id = vInfo.y; vec3 t = lin(texture(uDial, vec2((uv.x + id) / 3.0, uv.y)).rgb); s = surf(t * 0.55 + 0.006, 0.30, ng); s.emit = t * 0.55;
    if (id < 1.5) { vec2 q = uv * 2.0 - 1.0; float a = id < 0.5 ? uNeedle.x : uNeedle.y; vec2 d = vec2(cos(a), sin(a)); float al = dot(q, d), ac = abs(dot(q, vec2(-d.y, d.x))), nd = smoothstep(0.030, 0.012, ac + 0.012 * al) * step(-0.12, al) * step(al, 0.76); s.emit = mix(s.emit, vec3(1.0, 0.16, 0.03) * 1.6, nd); s.emit *= smoothstep(0.13, 0.15, length(q)); }
  }
  else if (k == 6) { vec2 q = vUv * 2.0 - 1.0; s = surf(vec3(0.0), 0.05, ng); float hz = q.y * 0.9 + 0.06, sk = smoothstep(-0.03, 0.03, hz); vec3 c = mix(vec3(0.13, 0.135, 0.145) * (0.7 + 0.3 * smoothstep(0.0, -0.8, hz)), uFogCol * uSkyGain * (0.92 + 0.2 * hz), sk);
    for (int i = 0; i < 3; i++) { float sc = i == 0 ? 0.24 : 0.13, cx = i == 0 ? 0.10 : i == 1 ? -0.36 : 0.52; vec2 p = (q - vec2(cx, i == 0 ? -0.16 : -0.08)) * vec2(2.86, 1.0) / sc / 2.0; float body = smoothstep(0.52, 0.46, max(abs(p.x) * 0.55, abs(p.y + 0.05) * 1.25)), cab = smoothstep(0.52, 0.46, max(abs(p.x) * 0.75 + (p.y - 0.4) * 0.2, abs(p.y - 0.55) * 1.4)); c = mix(c, vec3(0.045, 0.055, 0.065), cab); c = mix(c, i == 0 ? vec3(0.16, 0.17, 0.18) : vec3(0.10, 0.03, 0.03), body); c += vec3(1.0, 0.95, 0.85) * 0.8 * smoothstep(0.16, 0.06, length((abs(p) - vec2(0.66, 0.05)) * vec2(0.8, 1.0))); }
    float fr = 0.0; c = mix(c, vec3(0.012, 0.012, 0.013), smoothstep(0.93, 1.0, pow(pow(abs((q.x + 0.06) / 0.80), 5.0) + pow(abs((q.y - 0.02) / 0.80), 5.0), 0.2))); for (int i = 0; i < 2; i++) c = mix(c, vec3(0.016), smoothstep(1.05, 0.95, length((q - vec2(i == 0 ? -0.50 : 0.44, -0.72)) * vec2(5.2, 2.0))));
    s.emit = c * 0.62; o = vec4(mix(s.emit, vec3(0.03), fr), 1.0); return; }
  else if (k == 7) {
    // the windscreen: rain that builds up behind each wiper stroke, runs, and the dashboard's own faint reflection
    vec2 g = vec2(vR.x, (vR.y - 0.911) * 1.565); float since = 1.0, arc = 0.0, edge = 0.0;
    for (int i = 0; i < 2; i++) { vec2 e = g - vec2(i == 0 ? -0.42 : 0.13, -0.01); float r = length(e), a = (atan(e.y, e.x) - 0.06) / 1.72, in_ = smoothstep(0.05, 0.07, r) * smoothstep(0.500, 0.492, r) * step(-0.01, a) * step(a, 1.01); if (in_ > 0.0) { float p = acos(clamp(1.0 - 2.0 * a, -1.0, 1.0)) / 6.2831853, q = min(fract(uWipe - p), fract(uWipe + p)); since = min(since, q); arc = max(arc, in_); } edge = max(edge, smoothstep(0.012, 0.0, abs(r - 0.502)) * step(0.0, a) * step(a, 1.0)); }
    float grow = arc > 0.0 ? smoothstep(0.02, 0.95, since) * 0.55 : 1.0, bead = 0.0; vec2 sl = vec2(0.0);
    for (int i = 0; i < 3; i++) {
      float sc = i == 0 ? 46.0 : i == 1 ? 88.0 : 170.0; vec2 q = g * sc + float(i) * 7.3; if (i == 0 && arc < 0.5) q.y += uTime * (0.4 + 2.2 * step(0.8, fract(sin(floor(q.x) * 91.7) * 4375.5))); vec2 id = floor(q), f = fract(q) - 0.5; vec3 r = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5453);
      float th = i == 0 ? 0.93 : i == 1 ? 0.84 : 0.70, on = smoothstep(mix(1.0, th, grow), 1.0, r.z), R = (i == 0 ? 0.34 : 0.40) * sqrt(on); vec2 e = (f - (r.xy - 0.5) * 0.5) * vec2(1.0, 0.82); e += 0.05 * sin(e.yx * 14.0 + r.xy * 6.0); float b = R > 0.04 ? 1.0 - smoothstep(R * 0.80, R, length(e)) : 0.0; if (b > bead) { bead = b; sl = e / max(R, 0.05); }
    }
    float nv = max(abs(dot(ng, V)), 0.05), F = 0.03 + 0.9 * pow(1.0 - nv, 5.0), film = (0.020 + 0.05 * (1.0 - grow) * arc * smoothstep(0.25, 0.0, since)) * (0.5 + smoothstep(0.35, 0.8, fbm(vec3(g * vec2(5.0, 9.0), 2.0)))) + 0.10 * edge;
    // each drop is a tiny lens: sky below, road above
    float lens = smoothstep(-0.75, 0.55, sl.y); vec3 drop = mix(uFogCol * uSkyGain * 1.10, uFogCol * uSkyGain * 0.30, lens) + uFogCol * uSkyGain * 0.8 * smoothstep(0.30, 0.0, length(sl - vec2(-0.3, 0.45))); float rim = smoothstep(0.55, 1.0, length(sl));
    float dashy = smoothstep(0.42, 0.02, g.y), paper = smoothstep(0.012, 0.0, abs(g.x - 0.33) - 0.10) * smoothstep(0.010, 0.0, abs(g.y - 0.13) - 0.022); vec3 refl = uFogCol * uSkyGain * (0.030 * dashy * (0.7 + 0.6 * fbm(vec3(g * 12.0, 7.0))) + 0.055 * paper);
    float a = clamp(bead * (0.22 + 0.42 * rim) + film + F * 0.22 + 0.06 * dashy + 0.05 * paper, 0.0, 1.0); o = vec4(mix((refl + uFogCol * uSkyGain * film * 0.9 + uFogCol * 0.02) / max(film + F * 0.22 + 0.06 * dashy + 0.05 * paper, 0.02), drop, bead), a); return;
  }
  else if (k == 8) s = surf(vec3(0.010), 0.65, ng);
  else if (k == 9) s = surf(vec3(0.16, 0.15, 0.14), 0.7, ng);
  else if (k == 11) {   // paper: cup, map, receipt
    float id = vInfo.y; vec3 c = vec3(0.56, 0.54, 0.50); if (id < 0.5) { float y = vR.y + 0.035; c = mix(vec3(0.60, 0.585, 0.555), vec3(0.055, 0.115, 0.095), smoothstep(0.0855, 0.0862, y) * smoothstep(0.1005, 0.0998, y) + smoothstep(0.0185, 0.0178, y)); float drip = smoothstep(0.0016, 0.0006, abs(vR.x - 0.012 + 0.0010 * sin(vR.y * 300.0))) * step(0.02, vR.y + 0.0) * step(0.0, vR.z); c = mix(c, vec3(0.22, 0.12, 0.06), drip * 0.7); }
    else if (id < 1.5 && length(vR.xz) < 0.06) { c = vec3(0.40, 0.255, 0.135) * (0.8 + 0.4 * fbm(vR * 90.0)); }
    else if (id < 1.5) { vec2 m = vR.xz; float ln = smoothstep(0.0010, 0.0004, abs(fract(m.x * 26.0 + 0.6 * sin(m.y * 40.0)) - 0.5) / 26.0) + smoothstep(0.0010, 0.0004, abs(fract(m.y * 22.0 + 0.8 * sin(m.x * 31.0)) - 0.5) / 22.0); c = mix(vec3(0.52, 0.53, 0.46), vec3(0.30, 0.42, 0.50), smoothstep(0.52, 0.56, fbm(vec3(m * 14.0, 1.0)))); c = mix(c, vec3(0.55, 0.20, 0.08), clamp(ln, 0.0, 1.0) * 0.6); }
    else { float tx = step(0.45, vnoise(vec3(vUv.x * 40.0, floor(vUv.y * 22.0) * 7.0, 1.0))) * step(0.25, fract(vUv.y * 22.0)) * step(0.12, vUv.x) * step(vUv.x, 0.88); c = mix(vec3(0.62, 0.61, 0.58), vec3(0.16, 0.15, 0.18), tx * 0.75); }
    s = surf(c * (0.88 + 0.2 * dust), 0.62, ng); }
  else if (k == 12) { float r = length(vR.xz), h = ringAt(r, uRip.x, uRip.y) + ringAt(r, uRip.z, uRip.w), h2 = ringAt(r + 0.0006, uRip.x, uRip.y) + ringAt(r + 0.0006, uRip.z, uRip.w); vec3 rd = vec3(vR.x, 0.0, vR.z) / max(r, 1e-4); float ed = smoothstep(0.030, 0.0365, r), foam = smoothstep(0.60, 0.76, fbm(vec3(vR.xz * 130.0, 1.0)) + 0.35 * ed); s = surf(mix(vec3(0.050, 0.020, 0.008), vec3(0.32, 0.19, 0.095), foam * 0.75), mix(0.05, 0.45, foam), normalize(vec3(0.0, 1.0, 0.0) - rd * (h2 - h) * 5.0)); s.f0 = vec3(0.03); vec3 R = reflect(-V, s.n); s.emit = uFogCol * uSkyGain * (0.008 + 0.12 * smoothstep(0.25, 0.6, -R.z) * smoothstep(0.10, 0.45, R.y)) * (1.0 - 0.8 * foam); }
  else if (k == 13) { s = surf(vec3(0.62, 0.40, 0.13) * (0.6 + 0.5 * dust), 0.28, ng); s.metal = 0.9; }
  else if (k == 14) { float gr = vnoise(vec3(vR.x * 300.0, vR.y * 1400.0, vR.z * 300.0)); s = surf(mix(vec3(0.24, 0.105, 0.040), vec3(0.38, 0.19, 0.085), gr), 0.42, ng); if (vInfo.y > 0.5) s.alb = vec3(0.34, 0.030, 0.022); }
  else if (k == 15) { s = surf(vec3(0.34, 0.022, 0.020) * (0.7 + 0.6 * vnoise(vR * 900.0)), 0.8, ng); }
  else if (k == 16) { vec2 uv = vUv * vec2(3.0, 7.0); vec3 q = texture(uDenN, uv).rgb, c = lin(texture(uDen, uv).rgb); s = surf(mix(c, vec3(dot(c, vec3(0.33))), 0.45) * vec3(0.40, 0.42, 0.50) * (0.8 + 0.4 * dust), 0.95, texN(ng, vP, uv, q.rg, 0.8)); }
  else if (k == 17) { float w = vInfo.y > 0.5 ? 0.0 : 1.0; vec2 uv = (abs(vN.y) > 0.6 ? vR.xz : vR.zy) * 7.0; vec3 q = texture(uDenN, uv).rgb; float st = smoothstep(0.52, 0.70, fbm(vR * 4.0 + 9.0)); s = surf(mix(vec3(0.150, 0.142, 0.130), vec3(0.105, 0.092, 0.075), st) * (0.85 + 0.3 * dust), 0.92, texN(ng, vP, uv, q.rg, 0.35 + 0.25 * w)); s.f0 = vec3(0.02); }
  else { vec2 uv = (abs(vN.y) > 0.6 ? vR.xz : vR.zy) * 7.0; vec3 q = texture(uDenN, uv).rgb; s = surf(vec3(0.075, 0.076, 0.080) * (0.7 + 0.5 * dust), 0.95, texN(ng, vP, uv, q.rg, 0.5)); s.f0 = vec3(0.02); }
  vec3 c = shade(vP, ng, s) + s.alb * (1.0 - s.metal) * window(vP, s.n);
  // glow of the instruments on whatever is near them
  vec3 L = vec3(0.0); { vec3 d = uGlow - vP; float d2 = dot(d, d) + 0.012; L += vec3(0.20, 0.42, 0.55) * max(dot(s.n, d) / sqrt(d2), 0.0) / d2 * 0.0010; }
  o = vec4(air(c + s.alb * L * 6.0, vP), 1.0);
}`;
export const FRAG_HANDS = /* glsl */ `
uniform sampler2D uSkin, uSkinN, uDen, uDenN;
void main() {
  vec3 ng = faceN(); Surf s;
  if (vInfo.x > 0.5) {   // a worn canvas jacket: olive, paler on the folds and round the cuff
    vec2 uv = vUv * 9.0; vec3 q = texture(uDenN, uv).rgb, c = lin(texture(uDen, uv).rgb); float y = vUv.y - 0.022, hem = smoothstep(0.0011, 0.0004, abs(y - 0.0045)) + smoothstep(0.0011, 0.0004, abs(y - 0.0400)), st = step(0.35, fract(vUv.x * 380.0)), f = fbm(vec3(vR * 34.0)), wear = smoothstep(0.004, 0.0, y) + 0.5 * smoothstep(0.55, 0.75, fbm(vR * 60.0));
    vec3 a = vec3(dot(c, vec3(0.33))) * vec3(0.62, 0.60, 0.42) * (0.75 + 0.5 * f); a = mix(a, vec3(0.20, 0.19, 0.145), clamp(wear, 0.0, 1.0) * 0.45); a = mix(a, vec3(0.24, 0.215, 0.15), clamp(hem, 0.0, 1.0) * st * 0.8); a *= 1.0 - 0.35 * clamp(hem, 0.0, 1.0) * (1.0 - st); s = surf(a, 0.92, bump(texN(ng, vP, uv, q.rg, 0.9), vP, (f - 0.5) * 0.003)); s.f0 = vec3(0.025);
  } else {
    vec2 uv = vec2((vUv.x - 0.56) / 0.21, (vUv.y - 0.12) / 0.88);
    vec3 c = lin(texture(uSkin, uv).rgb), q = texture(uSkinN, uv).rgb; float mott = fbm(vR * 70.0), pore = vnoise(vR * 1500.0), cre = pow(1.0 - abs(vnoise(vec3(vR.x * 260.0, vR.y * 700.0, vR.z * 260.0)) * 2.0 - 1.0), 3.0), knuck = smoothstep(0.42, 0.66, fbm(vR * 38.0 + 4.0));
    c *= vec3(1.0, 0.94, 0.90) * (0.84 + 0.30 * mott); c = mix(c, c * vec3(1.10, 0.74, 0.68), 0.55 * knuck); s = surf(c, 0.44 + 0.14 * pore, bump(texN(ng, vP, uv, q.rg, 1.0), vP, pore * 0.00005 - cre * 0.00010)); s.f0 = vec3(0.028);
  }
  vec3 c = shade(vP, ng, s) + s.alb * window(vP, s.n) * (vInfo.x < 0.5 ? 0.62 : 0.80); if (vInfo.x < 0.5) c += s.alb * vec3(0.9, 0.25, 0.12) * window(vP, -ng) * 0.10;   // a little light through the skin
  o = vec4(air(c, vP), 1.0);
}`;

// ---- everything behind everything
export const VERT_SKY = /* glsl */ `out vec2 q; void main() { vP = vec3(0.0); vN = vec3(0.0); vR = position; vUv = position.xy; vInfo = vec2(0.0); vTint = vec4(0.0); vParam = vec4(0.0); q = position.xy; gl_Position = vec4(position.xy, 0.99999, 1.0); }`;
export const FRAG_SKY = /* glsl */ `
in vec2 q; uniform mat4 uInv;
void main() { vec4 a = uInv * vec4(q, 0.5, 1.0); vec3 d = normalize(a.xyz / a.w - uEye); vec3 c = sky(vec3(d.x, abs(d.y), d.z), 0.0); o = vec4(mix(c, sky(normalize(vec3(d.x, 0.0, d.z)), 1.0) , smoothstep(0.02, -0.02, d.y)) + halo(uEye, uEye + d * 300.0), 1.0); }`;

export const FULLSCREEN_VERT = /* glsl */ `
in vec3 position; out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// ---- dust: a short march through a noisy volume with a new offset every sub-frame, so 16 sub-frames act like 16 times the steps
export const FRAG_DUST = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uDepth; uniform sampler3D uN3; uniform mat4 uInv; uniform vec3 uEye; uniform vec3 uFogCol; uniform float uSkyGain, uJit, uAge, uSeed; uniform vec4 uAt; uniform vec4 uFogD;
float N(vec3 x) { return texture(uN3, x / 64.0).r; }
float dens(vec3 p) {
  vec3 q = p - uAt.xyz; float a = uAge, r = length(q.xz), g = 1.0 - exp(-a * 1.5 - 0.45 * (1.0 - exp(-a * 16.0)));
  vec3 w = q * 0.21 + vec3(0.0, -a * 0.9, 0.0) - normalize(vec3(q.x, 0.3, q.z)) * a * 0.35; float n = N(w) * 0.5 + N(w * 2.1 + 5.0) * 0.27 + N(w * 4.7 + 9.0) * 0.15 + N(w * 10.1 + 2.0) * 0.08;
  float R = 11.0 + 12.0 * g, ring = exp(-pow((r - R * 0.72) / (2.0 + 5.0 * g), 2.0)) * exp(-max(q.y, 0.0) / (1.0 + 5.5 * g)), col = exp(-pow(r / (4.5 + 5.0 * g), 2.0)) * smoothstep(4.0 + 26.0 * g, 0.0, q.y), wisp = exp(-pow(r / (R * 1.15), 2.0)) * exp(-abs(q.y - 7.0 * g) / (3.0 + 7.0 * g)) * 0.45;
  float fl = exp(-a * 7.0); ring *= 1.0 + 1.6 * fl; ring *= 1.0 - 0.90 * smoothstep(15.0, 8.0, abs(q.x + 1.0)) * smoothstep(-9.0, 2.0, q.z) * smoothstep(0.15, 0.7, a); float shin = smoothstep(8.0, 17.0, length(vec2(q.x - 5.0, (q.z + 6.0) * 0.7))); n = smoothstep(0.30, 0.68, n); float e = (ring * 1.1 + col * 0.20 * shin + wisp * (0.10 + 0.90 * shin)) * smoothstep(-6.0, 0.0, q.y); return max(e * 1.35 - (1.0 - n) * 0.95, 0.0) * 1.3 * smoothstep(-0.012, 0.010, a) * uAt.w;
}
// the pressure wave along the road: a low, fast ring that runs out past us and thins
float ringR(float a) { return 9.0 + 78.0 * (1.0 - exp(-a * 1.35)) / 1.35; }
float ringD(vec3 p) {
  vec3 q = p - uAt.xyz; float a = uAge, r = length(q.xz), W = 1.6 + 6.0 * a, H = 1.5 + 3.4 * a, u = (r - ringR(a)) / W; if (u > 1.6 || u < -4.0) return 0.0; vec3 w = vec3(q.x, q.y * 1.4 - a * 3.0, q.z) * 0.42 - vec3(q.x, 0.0, q.z) / max(r, 1.0) * a * 9.0;
  float n = N(w) * 0.5 + N(w * 2.3 + 5.0) * 0.3 + N(w * 5.1 + 9.0) * 0.2, lump = 0.55 + 0.9 * N(vec3(atan(q.x, q.z) * 9.0, a * 2.0, 4.0)); float e = exp(-u * u * (u > 0.0 ? 2.5 : 0.35)) * exp(-pow(max(q.y, 0.0) / (H * lump), 2.0)) * smoothstep(-2.0, 0.0, q.y) * smoothstep(17.5, 14.5, abs(p.x));
  return max(e * 1.25 - (1.0 - smoothstep(0.28, 0.66, n)) * 0.6, 0.0) * exp(-a * 1.9) * 1.5 * uAt.w;
}
void main() {
  vec4 a = uInv * vec4(vUv * 2.0 - 1.0, 0.5, 1.0); vec3 d = normalize(a.xyz / a.w - uEye); float z = texture(uDepth, vUv).r; vec4 h = uInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); float L = z >= 0.9999 ? 400.0 : length(h.xyz / h.w - uEye);
  vec3 c = uAt.xyz + vec3(0.0, 9.0, 0.0) - uEye; float R = 36.0, b = dot(c, d), e = b * b - dot(c, c) + R * R; o = vec4(0.0);
  // the flash: pale light off the first dust, gone in four frames
  vec3 fc = uAt.xyz + vec3(0.0, 2.5, 0.0) - uEye; float ft = dot(fc, d), fd = length((fc - d * ft) * vec3(0.62, 1.0, 0.62)), fl = exp(-uAge * 15.0) * smoothstep(-0.012, 0.004, uAge); vec3 flash = vec3(1.0, 0.95, 0.86) * uSkyGain * fl * (1.25 * exp(-fd * fd / 26.0) + 0.42 * exp(-fd / 11.0)) * mix(0.30, 1.0, smoothstep(ft - 26.0, ft - 14.0, L));
  float T = 1.0; vec3 C = vec3(0.0); float jr = fract(52.9829189 * fract(dot(gl_FragCoord.yx, vec2(0.06711056, 0.00583715))) + uJit * 0.61803399);
  if (uAge < 1.8) { vec2 h2 = uEye.xz - uAt.xz; float ro = ringR(uAge) + (1.6 + 6.0 * uAge) * 1.6, A2 = max(dot(d.xz, d.xz), 1e-5), B2 = dot(h2, d.xz), D2 = B2 * B2 - A2 * (dot(h2, h2) - ro * ro);
    if (D2 > 0.0) { float s0 = max((-B2 - sqrt(D2)) / A2, 0.6), s1 = min(min((-B2 + sqrt(D2)) / A2, s0 + 10.0 + 24.0 * uAge), L), ds = (s1 - s0) / 9.0; if (s1 > s0) for (int i = 0; i < 9; i++) { vec3 p = uEye + d * (s0 + (float(i) + jr) * ds); float s = ringD(p); if (s > 0.002) { float k = (1.0 - exp(-s * ds * 0.55)) * smoothstep(1.0, 9.0, length(p - uEye)); C += T * k * mix(vec3(0.42, 0.37, 0.31), vec3(0.98, 0.90, 0.79), smoothstep(-0.2, 2.6, p.y)) * uSkyGain * dot(uFogCol, vec3(0.333)) * 0.95; T *= 1.0 - k; } } } }
  o = vec4(C + flash, 1.0 - T); if (e < 0.0) return; e = sqrt(e); float t0 = max(b - e, 0.5), t1 = min(b + e, L); if (t1 <= t0) return;
  const int S = 14; float dt = (t1 - t0) / float(S); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJit * 0.61803399);
  for (int i = 0; i < S; i++) {
    vec3 p = uEye + d * (t0 + (float(i) + j) * dt); float s = dens(p); if (s > 0.002) { float up = dens(p + vec3(-0.8, 2.6, 0.6)) + dens(p + vec3(-1.6, 6.0, 1.0)); float k = 1.0 - exp(-s * dt * 0.36); vec3 l = mix(vec3(0.24, 0.195, 0.155), vec3(1.02, 0.92, 0.80), exp(-up * 1.5)) * uSkyGain * dot(uFogCol, vec3(0.333)) * 0.98; C += T * k * l; T *= 1.0 - k; if (T < 0.02) break; }
  }
  float f = 1.0 - exp(-uFogD.x * max(t0, 20.0)); float A = 1.0 - T; o = vec4(mix(C, uFogCol * uSkyGain * A, f) + flash, A);
}`;
// scene and dust together, clamped, added to the running average
export const FRAG_COPY = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uTex, uDust; uniform float uGain, uDustOn;
void main() { vec3 c = min(texture(uTex, vUv).rgb, vec3(24.0)); if (uDustOn > 0.5) { vec4 d = texture(uDust, vUv); c = c * (1.0 - d.a) + d.rgb; } o = vec4(c * uGain, uGain); }`;

export const FRAG_BRIGHT = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uExposure;
void main() {
  vec3 c = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) c += texture(uTex, vUv + (vec2(x, y) - 1.5) * uPx).rgb;
  c *= uExposure / 16.0; float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(0.85, 2.2, l), 1.0);
}`;

export const FRAG_BLUR = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.1633; float w[6] = float[6](0.1531, 0.1262, 0.0915, 0.0583, 0.0327, 0.0161) ;
  for (int i = 0; i < 6; i++) { vec2 d = uDir * float(i + 1); c += (texture(uTex, vUv + d).rgb + texture(uTex, vUv - d).rgb) * w[i] * 0.876; }
  o = vec4(c, 1.0);
}`;

// Khronos PBR Neutral keeps the glaze its own colour; only highlights are compressed.
export const FRAG_FINAL = /* glsl */ `
in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uGlow, uGlow2; uniform float uExposure, uVignette, uGrain, uSeed, uFade, uLid, uContrast, uToe; uniform vec2 uRes; uniform vec3 uTint;
float h2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 neutral(vec3 c) {
  const float s = 0.8 - 0.04, ds = 0.15;
  float x = min(c.r, min(c.g, c.b)), off = uToe * (x < 0.08 ? x - 6.25 * x * x : 0.04); c -= off;   // uToe < 1 keeps some of the grey sheen that lies on glaze
  float p = max(c.r, max(c.g, c.b)); if (p < s) return c;
  float d = 1.0 - s, np = 1.0 - d * d / (p + d - s); c *= np / p;
  float g = 1.0 - 1.0 / (ds * (p - np) + 1.0); return mix(c, vec3(np), g);
}
void main() {
  vec3 c = texture(uTex, vUv).rgb * uExposure;
  c += texture(uGlow, vUv).rgb * 0.10 + texture(uGlow2, vUv).rgb * 0.07;
  vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  c *= mix(1.0, smoothstep(1.25, 0.25, length(q)), uVignette);
  if (uLid < 0.999) { float w = 1.0 - q.x * q.x / 2.1, s = 0.05 + 0.10 * uLid, hi = -0.10 + (1.05 * uLid) * w, lo = -0.10 - (0.80 * uLid) * w; c *= smoothstep(hi + 0.02, hi - s, q.y) * smoothstep(lo - 0.02, lo + s, q.y) * vec3(1.0, 0.97, 0.94); }      // looking out between our own eyelids
  c *= uTint;
  c = neutral(max(c, 0.0));
  c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float n = h2(gl_FragCoord.xy + uSeed * vec2(37.0, 17.0)) + h2(gl_FragCoord.yx + uSeed * vec2(11.0, 71.0) + 19.0) - 1.0;
  c += n * uGrain * (1.0 - 0.5 * dot(c, vec3(0.333)));
  o = vec4(clamp(c * uFade, 0.0, 1.0), 1.0);
}`;


// ---- the bay: steep grey-green chop under fog, foam where the legs stand and rings running out from them
export const FRAG_WATER = /* glsl */ `
uniform vec4 uLegA, uLegB; uniform vec4 uRing[6];
float chop(vec2 p) { float t = uTime; return vnoise(vec3(p * 0.09 + vec2(t * 0.16, t * 0.07), t * 0.12)) * 1.5 + vnoise(vec3(p.yx * 0.23 - vec2(t * 0.22, t * 0.31), t * 0.3 + 9.0)) * 0.65 + (1.0 - abs(vnoise(vec3(p * 0.62 + vec2(t * 0.6, -t * 0.4), t * 0.5 + 20.0)) * 2.0 - 1.0)) * 0.20; }
float rings(vec2 p) { float h = 0.0; for (int i = 0; i < 6; i++) { float a = uTime - uRing[i].z; if (a < 0.0 || a > 9.0) continue; float r = length(p - uRing[i].xy), f = 8.0 + 13.0 * a, w = (r - f + 6.0) / (6.0 + 2.6 * a); h += uRing[i].w * exp(-a * 0.35) * sin((r - f) * 0.62) * exp(-w * w); } return h; }
vec2 collar(vec2 p, vec4 L) { if (L.z < 0.05) return vec2(0.0); vec2 q = p - L.xy; float r = length(q), a = atan(q.y, q.x), n = vnoise(vec3(q * 0.42, uTime * 0.9)) * 0.65 + vnoise(vec3(q * 1.3 + 4.0, uTime * 1.6)) * 0.35, w = L.z + 1.5 + 2.6 * vnoise(vec3(cos(a) * 2.0, sin(a) * 2.0, uTime * 0.5)); float s = smoothstep(w + 7.0 + 7.0 * L.w, w - 1.0, r);
  return vec2(smoothstep(0.42 - 0.40 * s, 0.70 - 0.36 * s, n) * s, exp(-max(r - L.z, 0.0) / 9.0)); }
void main() {
  if (uFlip < 0.0) discard; vec2 p = vP.xz; float D = length(uEye - vP), e = max(0.25, D * 0.006), near = smoothstep(420.0, 60.0, D); vec3 V = normalize(uEye - vP);
  float h = chop(p) + rings(p); vec2 g = vec2(chop(p + vec2(e, 0.0)) + rings(p + vec2(e, 0.0)) - h, chop(p + vec2(0.0, e)) + rings(p + vec2(0.0, e)) - h) / e; vec3 n = normalize(vec3(-g.x * near, 1.0, -g.y * near));
  float nv = max(dot(n, V), 0.02), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, n); R.y = abs(R.y) + 0.02;
  vec3 E = skyLight(vP, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0)) + uFill, c = vec3(0.020, 0.036, 0.040) * E / PI * 1.6 + vec3(0.010, 0.022, 0.022) * smoothstep(1.2, 2.2, h);
  vec3 mir = sky(normalize(R), 0.8) * 0.80;
  for (int i = 0; i < 2; i++) { vec4 L = i == 0 ? uLegA : uLegB; if (L.z < 0.05) continue; vec2 q = L.xy - p, d = normalize(R.xz + 1e-5); float m = dot(q, d), off = abs(q.x * d.y - q.y * d.x); mir *= 1.0 - 0.78 * step(0.0, m) * smoothstep(L.z + 3.0, L.z - 2.0, off) * smoothstep(120.0, 10.0, m * R.y / max(length(R.xz), 0.05)); }   // the legs, dark in the water
  c = mix(c, mir, F * 0.92); vec2 A = collar(p, uLegA), B = collar(p, uLegB); float cap = smoothstep(1.62, 2.05, h) * smoothstep(0.45, 0.75, vnoise(vec3(p * 1.1, uTime * 0.7))) * near * 0.55;
  float foam = clamp(max(max(A.x, B.x), cap), 0.0, 1.0); c *= 1.0 - 0.62 * max(A.y, B.y); c = mix(c, vec3(0.62, 0.66, 0.67) * (E + uFogCol * uSkyGain * 0.5) / PI * (0.7 + 0.3 * vnoise(vec3(p * 2.6, uTime))) * (1.0 + 1.6 * max(A.y, B.y)), foam * 0.88);
  float by = max(uLegA.z > 0.05 ? exp(-max(length(p - uLegA.xy) - 8.0, 0.0) / 22.0) : 0.0, uLegB.z > 0.05 ? exp(-max(length(p - uLegB.xy) - 8.0, 0.0) / 22.0) : 0.0);
  o = vec4(airK(c, vec3(vP.x, -1.0, vP.z), mix(0.72, 0.40, by)), 1.0);   // as clear as the leg that stands in it
}`;
// foam left on the water by things that fall in: aInfo unused; vTint.x age, y life, z seed, w strength
export const FRAG_FOAM = /* glsl */ `
void main() { if (uFlip < 0.0) discard; float a = vTint.x, r = length(vUv), n = fbm(vec3(vUv * 3.4 + vTint.z, a * 0.35)), k = clamp(a / vTint.y, 0.0, 1.0); float rw = (r - 0.25 - 0.55 * sqrt(k)) / 0.12, ring = exp(-rw * rw), in_ = smoothstep(0.75, 0.10, r) * (1.0 - k);
  float f = smoothstep(0.42, 0.62, n * (0.45 + 0.75 * max(ring, in_))) * smoothstep(1.0, 0.8, r) * vTint.w * (1.0 - k * k); if (f < 0.004) discard; vec3 c = vec3(0.60, 0.64, 0.65) * uFogCol * uSkyGain * 0.62; o = vec4(air(c, vec3(vP.x, -1.0, vP.z)), f); }`;

// ---- soft round puffs that always face the eye: smoke, fire, spray, glows and sparks, blended back to front
// column 1: seed, kind, stretch along the turn, turn. tint: colour, opacity. spare: heat, raggedness, fog share, unused
export const VERT_PUFF = /* glsl */ `
uniform sampler2D uXf; uniform vec3 uEye;
void main() {
  int id = gl_InstanceID; vec4 a = texelFetch(uXf, ivec2(0, id), 0), q = texelFetch(uXf, ivec2(1, id), 0); vTint = texelFetch(uXf, ivec2(2, id), 0); vParam = texelFetch(uXf, ivec2(3, id), 0);
  vec3 r = vec3(uView[0][0], uView[1][0], uView[2][0]), u = vec3(uView[0][1], uView[1][1], uView[2][1]); float c = cos(q.w), s = sin(q.w); vec2 p = position.xy * vec2(1.0, q.z); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); if (q.y > 0.5 && q.y < 1.5) a.xyz += normalize(uEye - a.xyz) * a.w * 0.5;   // a glow lies in front of what it lights
  put(a.xyz + (r * p.x + u * p.y) * a.w, vec3(0.0, 0.0, 1.0)); vR = vec3(p, q.x); vInfo = vec2(q.y, q.x); }`;
export const FRAG_PUFF = /* glsl */ `
void main() {
  if (uFlip < 0.0 && vP.y < 0.0) discard; int k = int(vInfo.x + 0.5); float r = length(vUv), sd = vInfo.y; vec3 sk = uFogCol * uSkyGain; if (r > 1.0) discard; float T = exp(-fogDepth(uEye, vP) * vParam.z), A = vTint.a;
  if (k == 1) { float g = exp(-r * r * 5.0) - 0.0067; o = vec4(vTint.rgb, g * A * T); return; }                                              // glow
  if (k == 2) { float g = smoothstep(1.0, 0.2, r); o = vec4(vTint.rgb, g * A * sqrt(T)); return; }                                               // spark, burning motor
  float n = fbm(vec3(vR.xy * (k == 3 ? 2.6 : 1.7) + sd * 17.0, sd * 5.0 + vParam.y * 0.8)), fine = k == 3 ? vnoise(vec3(vR.xy * 7.0 + sd * 31.0, sd)) : 0.5, d = smoothstep(0.0, k == 3 ? 0.85 : 0.55, 1.0 - r - (0.62 - n) * (0.5 + vParam.y) * 1.5 - (0.5 - fine) * 0.28 * vParam.y); if (d * A < 0.003) discard;
  float up = clamp(0.5 + 0.42 * vR.y + (n - 0.5) * 1.5, 0.0, 1.0); vec3 c = vTint.rgb * sk * mix(0.34, 0.92, up); float heat = vParam.x * smoothstep(0.30, 0.72, n + 0.25 * (1.0 - r));
  c += (vec3(3.6, 0.95, 0.16) * smoothstep(0.02, 0.6, heat) + vec3(5.0, 3.4, 1.5) * smoothstep(0.55, 1.2, heat)) * min(vParam.x * 2.2, 3.4);
  vec3 dir = normalize(vP - uEye); dir.y = abs(dir.y); o = vec4(c * T + sky(dir, 1.0) * (1.0 - T), d * A * mix(0.35, 1.0, T)); }`;
// ---- jets and missiles: grey paint, dark canopy, burning nozzles. vInfo.x: 0 paint, 1 canopy, 2 fire, 3 dark metal
export const FRAG_JET = /* glsl */ `
void main() { clipMirror(); vec3 ng = faceN(); float k = vInfo.x; Surf s = surf(k > 2.5 ? vec3(0.03) : k > 0.5 ? vec3(0.012) : vec3(0.105, 0.115, 0.125) * (0.85 + 0.3 * vnoise(vR * vec3(1.5, 1.5, 4.0))), k > 0.5 && k < 1.5 ? 0.08 : 0.42, ng);
  if (k > 1.5 && k < 2.5) s.emit = vec3(6.0, 2.6, 0.9); vec3 c = shade(vP, ng, s); float T = exp(-fogDepth(uEye, vP) * 0.42); vec3 d = normalize(vP - uEye); d.y = abs(d.y); o = vec4(c * T + sky(d, 0.0) * (1.0 - T), 1.0); }`;

// Runners: a stored run cycle, blended between two of its frames. uXf: place + size, turn, coat colour, [place in the cycle, skin, trousers]
export const VERT_PEOPLE = /* glsl */ `
uniform sampler2D uXf, uRun; uniform vec2 uRunSize;
vec4 at(int v, int f, int n) { int rows = int(uRunSize.x); return texelFetch(uRun, ivec2(v % 2048, (f * 2 + n) * rows + v / 2048), 0); }
void main() { int id = gl_InstanceID, v = int(aInfo.x + 0.5), F = int(uRunSize.y); vec4 a = texelFetch(uXf, ivec2(0, id), 0), q = texelFetch(uXf, ivec2(1, id), 0); vTint = texelFetch(uXf, ivec2(2, id), 0); vParam = texelFetch(uXf, ivec2(3, id), 0);
  float f = fract(vParam.x) * float(F); int i = int(f) % F, j = (i + 1) % F; f = fract(f); vec4 p0 = at(v, i, 0); vec3 p = mix(p0.xyz, at(v, j, 0).xyz, f), n = mix(at(v, i, 1).xyz, at(v, j, 1).xyz, f);
  put(qrot(q, p * a.w) + a.xyz, qrot(q, n)); vR = at(v, 0, 0).xyz; vInfo = vec2(p0.w, float(id)); }`;
export const FRAG_PEOPLE = /* glsl */ `
void main() { clipMirror(); vec3 ng = faceN(); int k = int(vInfo.x + 0.5); float f = fbm(vR * 14.0); vec3 a;
  if (k == 1) a = vTint.rgb * (0.7 + 0.6 * f); else if (k == 2) a = mix(vec3(0.020, 0.028, 0.050), vec3(0.070, 0.060, 0.048), step(0.55, vParam.z)) * (0.7 + 0.6 * f); else if (k == 3) a = vec3(0.018); else if (k == 4) a = mix(vec3(0.012, 0.009, 0.007), vec3(0.10, 0.060, 0.030), vParam.y * vParam.y) * (0.6 + 0.8 * f); else a = mix(vec3(0.42, 0.25, 0.18), vec3(0.12, 0.062, 0.038), vParam.y);
  Surf s = surf(a, k == 0 ? 0.50 : k == 3 ? 0.35 : 0.82, bump(ng, vP, (f - 0.5) * (k == 1 || k == 2 ? 0.02 : 0.0))); if (k == 1 || k == 2) s.f0 = vec3(0.028); o = vec4(air(shade(vP, ng, s), vP), 1.0); }`;
