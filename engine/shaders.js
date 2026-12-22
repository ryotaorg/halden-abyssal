// GLSL for the watch viewer.
// FAST  - what you see while the watch is moving: analytic softboxes, baked occlusion.
// PATH  - progressive ray tracing while the watch is still.
// Both share the same lights and materials, so one develops into the other.

export const NL = 9;      // softboxes
export const TEXW = 2040; // width of the data textures (divisible by 3 and 4)

export const VERT = /* glsl */`
in vec3 _brush;
in vec3 _occ;
uniform float uLift;            // 1: show parts under the crystal at their apparent depth
uniform vec4 uGlass;            // crystal thickness, refractive index, offset along z, 1 when assembled
out vec3 vP, vN, vT, vB;
out vec2 vUv;
invariant gl_Position;
// Where a point under the crystal appears to be: the view ray is bent by the dome and the flat underside,
// and the aim is corrected until the bent ray meets the point.
vec3 apparent(vec3 w){
  vec3 a = w, c = cameraPosition;
  for (int i = 0; i < 3; i++){
    vec3 rd = normalize(a - c);
    vec3 p = c + rd * ((6.25 - c.z) / rd.z);
    p = c + rd * ((6.30 - dot(p.xy, p.xy) / 460.0 - c.z) / rd.z);
    vec3 r1 = refract(rd, normalize(vec3(p.xy / 230.0, 1.0)), 1.0 / uGlass.y);
    vec3 q = p + r1 * ((3.6 - p.z) / r1.z), r2 = refract(r1, vec3(0.0, 0.0, 1.0), uGlass.y);
    vec3 h = q + r2 * ((w.z - q.z) / min(r2.z, -0.05));
    a.xy += clamp(w.xy - h.xy, vec2(-3.0), vec2(3.0));
  }
  return a;
}
void main(){
  mat3 M = mat3(modelMatrix);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  float s = length(M[0]);
  vN = M * normal / s;
  vT = M * _brush / s;
  vB = M * _occ / s;
  vUv = uv * 0.005;
  if (uLift * uGlass.w > 0.5 && normalize(cameraPosition - w.xyz).z > 0.16) w.xyz = apparent(w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const COMMON = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
#define NL ${NL}
uniform vec3 uRight, uUp, uFwd;
uniform vec4 uLc[NL], uLu[NL], uLv[NL], uLn[NL];
uniform vec3 uSky;              // radiance of the room: above, level, below
uniform float uSH[9];
uniform float uAmb;             // mean brightness of nearby metal
uniform sampler2D uStreak;
uniform vec4 uMa[14];           // rgb: F0 of metals or diffuse colour, w: type 0 polished, 1 brushed, 2 dielectric
uniform vec4 uMb[14];           // alpha across, alpha along, dielectric F0, streak strength
uniform vec4 uGlass;

float p5(float x){ float y = x * x; return y * y * x; }

// product-shot room: a soft vertical gradient plus feathered softboxes at real distances
float room(vec3 rd){
  float h = dot(rd, uUp);
  return mix(uSky.y, uSky.x, smoothstep(-0.10, 1.0, h)) * mix(uSky.z / uSky.y, 1.0, smoothstep(-0.65, 0.10, h));
}
float lit(vec3 ro, vec3 rd, float blur){
  float s = room(rd);
  for (int i = 0; i < NL; i++){
    float dn = dot(rd, uLn[i].xyz);
    if (dn > -1e-3 || uLc[i].w == 0.0) continue;
    float t = dot(uLc[i].xyz - ro, uLn[i].xyz) / dn;
    if (t <= 0.0) continue;
    vec3 q = ro + rd * t - uLc[i].xyz;
    vec2 a = vec2(dot(q, uLu[i].xyz) / uLu[i].w, dot(q, uLv[i].xyz) / uLv[i].w);
    vec2 g = vec2(blur * t) / vec2(uLu[i].w, uLv[i].w);
    // softened box profile: (tanh(k(1-a)) + tanh(k(1+a))) / 2 written with two exponentials
    vec2 k = min(1.7 / sqrt(g * g + uLn[i].w * uLn[i].w), vec2(18.0)), e = k * abs(a);
    if (max(e.x - k.x, e.y - k.y) > 9.0) continue;
    vec2 A = exp(k), B = exp(e), I = 1.0 / A;
    vec2 b = (A - I) / (A + I + B + 1.0 / B);
    s += uLc[i].w * b.x * b.y;
  }
  return s;
}
// diffuse light arriving at a surface facing n
float irr(vec3 n){
  vec3 v = vec3(dot(n, uRight), dot(n, uUp), dot(n, uFwd));
  return max(0.0, uSH[0] + uSH[1] * v.y + uSH[2] * v.z + uSH[3] * v.x + uSH[4] * v.x * v.y + uSH[5] * v.y * v.z
    + uSH[6] * (3.0 * v.z * v.z - 1.0) + uSH[7] * v.x * v.z + uSH[8] * (v.x * v.x - v.y * v.y));
}
// share of the reflection cone that escapes past neighbouring parts
float open(vec3 B, vec3 R, float blur){
  float l = clamp(length(B), 1e-3, 1.0);
  float ca = sqrt(1.0 - l), d = dot(R, B / l), w = 0.10 + blur;
  float v = smoothstep(ca - w, ca + w * 0.6, d + 0.05);
  return mix(v, 1.0, smoothstep(0.93, 1.0, l));
}

vec3 metalFast(vec3 p, vec3 n, vec3 T, vec3 V, vec3 B, vec3 F0, vec4 m, vec2 st){
  if (m.x < 0.05){
    float vh = clamp(dot(V, n), 0.0, 1.0);
    vec3 R = 2.0 * dot(V, n) * n - V;
    float bl = 1.6 * m.x, o = open(B, R, bl);
    return (F0 + (1.0 - F0) * p5(1.0 - vh)) * mix(uAmb * F0, vec3(lit(p, R, bl)), o);
  }
  vec3 X = normalize(cross(T, n)), acc = vec3(0.0);
  T = cross(n, X);
  for (int j = 0; j < TAPS; j++){
    float u = clamp((float(j) + 0.5 + st.x * 0.48) * (2.0 / float(TAPS)) - 1.0, -0.95, 0.95);
    float k = m.x * u / sqrt(1.0 - u * u) + st.y * m.x * m.w;
    vec3 h = normalize(n + X * k);
    float vh = dot(V, h);
    vec3 R = 2.0 * vh * h - V;
    float bl = 1.6 * m.y + m.x * (0.30 + 1.1 * u * u * u * u) * (6.0 / float(TAPS));
    float o = open(B, R, bl) * smoothstep(-0.05, 0.12, dot(R, n));
    acc += (F0 + (1.0 - F0) * p5(1.0 - clamp(vh, 0.0, 1.0))) * mix(uAmb * F0, vec3(lit(p, R, bl)), o);
  }
  return acc / float(TAPS);
}

vec3 surfaceFast(int id, vec3 p, vec3 n, vec3 T, vec3 V, vec3 B, vec2 st){
  vec4 a = uMa[id], b = uMb[id];
  if (a.w < 1.5) return metalFast(p, n, T, V, B, a.rgb, b, st);
  float ao = clamp(dot(B, n), 0.0, 1.0);
  vec3 R = reflect(-V, n);
  float F = b.z + (1.0 - b.z) * p5(1.0 - clamp(dot(n, V), 0.0, 1.0)) * (1.0 - 0.6 * smoothstep(0.05, 0.3, b.x));
  return a.rgb * irr(n) * ao + F * mix(uAmb * 0.4, lit(p, R, 1.6 * b.x), open(B, R, 1.6 * b.x));
}
vec2 streaks(int id, vec2 uv){
  if (uMa[id].w < 0.5 || uMa[id].w > 1.5) return vec2(0.0);
  vec4 a = texture(uStreak, uv * vec2(0.012, 0.105)), b = texture(uStreak, uv * vec2(0.036, 0.37) + 0.37);
  return clamp((a.xy - 0.5) * 1.5 + (b.yx - 0.5) * 0.9, -1.0, 1.0);
}
// anti-reflective crystal: weak, slightly cool reflection
float glassF(float c){ return 0.011 + 0.72 * p5(1.0 - clamp(c, 0.0, 1.0)); }
const vec3 COAT = vec3(0.86, 0.94, 1.12);
float domeZ(vec2 q){ return 6.30 + uGlass.z - dot(q, q) / 460.0; }
`;

export const TONE = /* glsl */`
uniform float uExpo;
vec3 tone(vec3 c){
  c *= uExpo;
  // filmic curve with a clean neutral toe and a long shoulder
  c = c * (c * 2.51 + 0.03) / (c * (c * 2.43 + 0.59) + 0.14);
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}`;

export const FRAG_FAST = /* glsl */`
#define TAPS 6
${COMMON}
${TONE}
uniform int uMat;
uniform float uLift, uDim;
in vec3 vP, vN, vT, vB;
in vec2 vUv;
out vec4 o;
void main(){
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, V) < 0.0) n = normalize(n - 1.02 * dot(n, V) * V);
  vec3 c = uDim * surfaceFast(uMat, vP, n, normalize(vT), V, vB, streaks(uMat, vUv));
  if (uLift * uGlass.w > 0.5 && V.z > 0.02){
    // reflection of the crystal above this point
    vec3 g = vP + V * ((6.2 - vP.z) / V.z);
    if (dot(g.xy, g.xy) < 217.0){
      vec3 gn = normalize(vec3(g.xy / 230.0, 1.0));
      float F = glassF(dot(gn, V));
      c = c * (1.0 - F) + F * COAT * lit(g, reflect(-V, gn), 0.01);
    }
  }
  o = vec4(tone(c), 1.0);
}`;

const TRACE = /* glsl */`
#define W ${TEXW}
uniform sampler2D uNodes, uTris, uVerts;
ivec2 at(int i){ return ivec2(i % W, i / W); }
struct Hit { float t; int tri; vec2 uv; };

void leaf(int first, int count, vec3 ro, vec3 rd, inout Hit h){
  for (int k = 0; k < count; k++){
    ivec2 c = at((first + k) * 3);
    vec3 v0 = texelFetch(uTris, c, 0).xyz, e1 = texelFetch(uTris, c + ivec2(1, 0), 0).xyz, e2 = texelFetch(uTris, c + ivec2(2, 0), 0).xyz;
    vec3 q = cross(rd, e2);
    float d = dot(e1, q);
    if (abs(d) < 1e-12) continue;
    d = 1.0 / d;
    vec3 s = ro - v0;
    float u = dot(s, q) * d;
    if (u < 0.0 || u > 1.0) continue;
    vec3 r = cross(s, e1);
    float v = dot(rd, r) * d;
    if (v < 0.0 || u + v > 1.0) continue;
    float t = dot(e2, r) * d;
    if (t > 1e-4 && t < h.t) h = Hit(t, first + k, vec2(u, v));
  }
}
bool trace(vec3 ro, vec3 rd, out Hit h){
  h = Hit(1e5, -1, vec2(0.0));
  rd += vec3(lessThan(abs(rd), vec3(1e-7))) * 1e-6;
  vec3 inv = 1.0 / rd;
  int stack[34];
  int sp = 0, node = 0;
  for (int it = 0; it < 600; it++){
    ivec2 c = at(node * 4);
    vec4 a0 = texelFetch(uNodes, c, 0), a1 = texelFetch(uNodes, c + ivec2(1, 0), 0),
         b0 = texelFetch(uNodes, c + ivec2(2, 0), 0), b1 = texelFetch(uNodes, c + ivec2(3, 0), 0);
    vec3 t0 = (a0.xyz - ro) * inv, t1 = (a1.xyz - ro) * inv, lo = min(t0, t1), hi = max(t0, t1);
    float an = max(max(lo.x, lo.y), max(lo.z, 0.0)), af = min(min(hi.x, hi.y), min(hi.z, h.t));
    t0 = (b0.xyz - ro) * inv; t1 = (b1.xyz - ro) * inv; lo = min(t0, t1); hi = max(t0, t1);
    float bn = max(max(lo.x, lo.y), max(lo.z, 0.0)), bf = min(min(hi.x, hi.y), min(hi.z, h.t));
    bool ha = an <= af, hb = bn <= bf;
    int ra = int(a0.w), ca = int(a1.w), rb = int(b0.w), cb = int(b1.w);
    if (ha && ca > 0){ leaf(ra, ca, ro, rd, h); ha = false; }
    if (hb && cb > 0){ leaf(rb, cb, ro, rd, h); hb = false; }
    if (ha && hb){
      bool f = an < bn;
      stack[sp++] = f ? rb : ra;
      node = f ? ra : rb;
    } else if (ha) node = ra;
    else if (hb) node = rb;
    else { if (sp == 0) break; node = stack[--sp]; }
  }
  return h.tri >= 0;
}
struct Surf { vec3 p, n, ng, T; float ao; int id; };
Surf fetch(Hit h, vec3 ro, vec3 rd){
  ivec2 c = at(h.tri * 3);
  vec4 a = texelFetch(uTris, c, 0), b = texelFetch(uTris, c + ivec2(1, 0), 0), d = texelFetch(uTris, c + ivec2(2, 0), 0);
  vec3 w = vec3(1.0 - h.uv.x - h.uv.y, h.uv);
  int i0 = int(a.w) * 2, i1 = int(b.w) * 2, i2 = int(d.w) * 2;
  vec4 n = texelFetch(uVerts, at(i0), 0) * w.x + texelFetch(uVerts, at(i1), 0) * w.y + texelFetch(uVerts, at(i2), 0) * w.z;
  vec4 T = texelFetch(uVerts, at(i0 + 1), 0);
  Surf s;
  s.p = ro + rd * h.t;
  s.ng = normalize(cross(b.xyz, d.xyz));
  if (dot(s.ng, rd) > 0.0) s.ng = -s.ng;
  s.n = normalize(n.xyz);
  if (dot(s.n, s.ng) < 0.0) s.n = -s.n;
  if (dot(s.n, rd) > -0.01) s.n = normalize(s.n - rd * (dot(s.n, rd) + 0.02));
  s.ao = n.w;
  s.T = normalize(T.xyz + 1e-5);
  s.id = int(T.w + 0.5);
  return s;
}
// Light path inside the crystal: enters at p, leaves through the flat underside.
// Returns false when the ray escapes upwards; then rd is the direction it leaves in.
bool through(inout vec3 p, vec3 n, inout vec3 rd){
  rd = refract(rd, n, 1.0 / uGlass.y);
  for (int k = 0; k < 4; k++){
    float A = dot(rd.xy, rd.xy), Bq = dot(p.xy, rd.xy), C = dot(p.xy, p.xy) - 228.6;
    float ts = A > 1e-9 ? (-Bq + sqrt(max(Bq * Bq - A * C, 0.0))) / A : 1e5;
    if (rd.z >= 0.0){
      float tz = (domeZ(p.xy) - p.z) / max(rd.z, 1e-4);
      if (tz <= ts || p.z > 5.5 + uGlass.z){ rd = normalize(vec3(rd.xy * uGlass.y, max(rd.z, 0.2))); return false; }
    }
    float tb = rd.z < 0.0 ? (3.6 + uGlass.z - p.z) / rd.z : 1e5;
    if (tb < ts){
      p += rd * tb;
      vec3 e = refract(rd, vec3(0.0, 0.0, 1.0), uGlass.y);
      if (dot(e, e) > 0.0){ rd = e; p.z -= 1e-3; return true; }
      rd.z = -rd.z;
    } else {
      p += rd * ts * 0.9995;
      rd = reflect(rd, normalize(vec3(-p.xy, 0.0)));
    }
  }
  return false;
}
`;

// crystal edge and date lens while moving: one refracted ray per pixel
export const FRAG_LENS = /* glsl */`
#define TAPS 4
${COMMON}
${TONE}
${TRACE}
uniform int uLens;
uniform float uTraceOk;           // 0 while the ray data does not match the pose
in vec3 vP, vN, vT, vB;
in vec2 vUv;
out vec4 o;
void main(){
  if (uLens == 0 && uGlass.w > 0.5 && dot(vP.xy, vP.xy) < 217.0) discard;
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, V) < 0.0) discard;
  float F = glassF(dot(n, V));
  vec3 rd = -V, p = vP, c, glare = F * COAT * lit(vP, reflect(-V, n), 0.01);
  if (uTraceOk < 0.5 || uGlass.w < 0.5){
    // on its own the crystal is clear: only reflections and the ground edge are visible
    float edge = uLens == 0 ? smoothstep(14.55, 15.0, length(vP.xy)) : 0.0;
    vec3 g = tone(glare + edge * 0.35 * lit(vP, rd, 0.25));
    o = vec4(g, clamp(max(g.r, max(g.g, g.b)) + 0.04 + 0.35 * edge, 0.0, 1.0));
    return;
  }
  if (through(p, n, rd)){
    Hit h;
    if (trace(p, rd, h)){
      Surf s = fetch(h, p, rd);
      c = surfaceFast(s.id, s.p, s.n, s.T, -rd, s.n * s.ao, vec2(0.0));
    } else c = vec3(lit(p, rd, 0.0));
  } else c = vec3(0.35 * lit(p, rd, 0.02));
  o = vec4(tone(c * (1.0 - F) + glare), 1.0);
}`;

export const FRAG_PATH = /* glsl */`
#define TAPS 4
#define DEPTH 3
${COMMON}
${TRACE}
uniform int uMat;
uniform float uFrame;
in vec3 vP, vN, vT, vB;
in vec2 vUv;
out vec4 o;

// interleaved gradient noise spreads the error evenly over neighbouring pixels,
// an additive sequence makes it cancel out over time
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float dimn = 0.0;
vec2 rnd(){
  vec2 p = gl_FragCoord.xy + 5.588238 * dimn;
  dimn += 1.0;
  return fract(vec2(ign(p), ign(p.yx + vec2(47.0, 17.0))) + mod(uFrame, 4096.0) * vec2(0.7548776662, 0.5698402910));
}// visible-normal sampling of an anisotropic GGX surface
vec3 ggx(vec3 Ve, float ax, float ay, vec2 u){
  vec3 Vh = normalize(vec3(ax * Ve.x, ay * Ve.y, Ve.z));
  float l2 = dot(Vh.xy, Vh.xy);
  vec3 T1 = l2 > 1e-9 ? vec3(-Vh.y, Vh.x, 0.0) / sqrt(l2) : vec3(1.0, 0.0, 0.0), T2 = cross(Vh, T1);
  float r = sqrt(u.x), ph = 6.2831853 * u.y, t1 = r * cos(ph), t2 = r * sin(ph), s = 0.5 * (1.0 + Vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;
  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * Vh;
  return normalize(vec3(ax * Nh.x, ay * Nh.y, max(1e-6, Nh.z)));
}
float lam(vec3 v, float ax, float ay){
  float a2 = (ax * ax * v.x * v.x + ay * ay * v.y * v.y) / max(v.z * v.z, 1e-9);
  return 0.5 * (sqrt(1.0 + a2) - 1.0);
}
vec3 path(Surf s, vec3 rd, vec2 st){
  vec3 L = vec3(0.0), thr = vec3(1.0);
  for (int b = 0; b < DEPTH; b++){
    vec4 A = uMa[s.id], M = uMb[s.id];
    vec3 X = cross(s.T, s.n);
    X = dot(X, X) > 1e-6 ? normalize(X) : normalize(cross(vec3(0.3, 0.9, 0.31), s.n));
    vec3 Y = cross(s.n, X), wi;
    float soft = 0.0;
    if (A.w < 1.5 || A.r < 0.05){
      vec3 n = s.n;
      if (A.w > 0.5 && A.w < 1.5){ n = normalize(n + X * (st.x * 0.45 + st.y * M.w) * M.x); X = normalize(X - n * dot(X, n)); Y = cross(n, X); }
      vec3 v = normalize(vec3(-dot(rd, X), -dot(rd, Y), max(-dot(rd, n), 0.004)));
      float ax = max(M.x, 0.0015), ay = max(M.y, 0.0015);
      vec3 h = vec3(0.0, 0.0, 1.0);
      soft = 1.6 * ay;
      if (M.x > 0.03){ ax *= 0.86; h = ggx(v, ax, ay, rnd()); soft = 0.8 * ay + 0.32 * ax; }
      vec3 lo = reflect(-v, h);
      if (lo.z <= 0.0) lo.z = 0.02 - lo.z;
      lo = normalize(lo);
      float vh = clamp(dot(v, h), 0.0, 1.0);
      vec3 F0 = A.w < 1.5 ? A.rgb : vec3(M.z);
      vec3 F = F0 + (1.0 - F0) * p5(1.0 - vh);
      float lv = lam(v, ax, ay), ll = lam(lo, ax, ay);
      if (A.w > 1.5) L += thr * A.rgb * irr(s.n) * s.ao;
      thr *= F * (1.0 + lv) / (1.0 + lv + ll);
      wi = normalize(X * lo.x + Y * lo.y + n * lo.z);
    } else {
      // matt surfaces: diffuse bounce, the faint sheen is added directly
      float c = clamp(-dot(rd, s.n), 0.0, 1.0);
      float F = M.z + (1.0 - M.z) * p5(1.0 - c) * 0.4;
      L += thr * F * lit(s.p, reflect(rd, s.n), 1.6 * M.x) * s.ao;
      vec2 u = rnd();
      float r = sqrt(u.x), ph = 6.2831853 * u.y;
      wi = normalize(X * r * cos(ph) + Y * r * sin(ph) + s.n * sqrt(max(0.0, 1.0 - u.x)));
      thr *= A.rgb * (1.0 - F);
      soft = 0.22;
    }
    float g = dot(wi, s.ng);
    if (g < 0.01) wi = normalize(wi + s.ng * (0.012 - g));
    vec3 ro = s.p + s.ng * 0.012;
    Hit h;
    if (!trace(ro, wi, h)){ L += thr * lit(ro, wi, soft); return L; }
    s = fetch(h, ro, wi);
    rd = wi;
    st = vec2(0.0);
    if (max(thr.r, max(thr.g, thr.b)) < 0.01) return L;
  }
  return L + thr * surfaceFast(s.id, s.p, s.n, s.T, -rd, s.n * s.ao, vec2(0.0));
}
void main(){
  vec3 V = normalize(cameraPosition - vP), n = normalize(vN);
  vec3 ng = normalize(cross(dFdx(vP), dFdy(vP)));
  if (dot(ng, V) < 0.0) ng = -ng;
  vec3 c;
  if (uMat == 12){
    if (dot(n, V) < 0.0) n = ng;
    float F = glassF(dot(n, V));
    vec3 rd = -V, p = vP, glare = F * COAT * lit(vP, reflect(-V, n), 0.004);
    bool down = through(p, n, rd);
    Hit h;
    if (uGlass.w < 0.5 && !(down && trace(p, rd, h))){
      // nothing behind a separate crystal: let the page show through
      vec3 g = glare + (down ? 0.0 : 0.10 * lit(p, rd, 0.1));
      o = vec4(g, clamp(max(g.r, max(g.g, g.b)), 0.05, 1.0));
      return;
    }
    if (down) c = trace(p, rd, h) ? path(fetch(h, p, rd), rd, vec2(0.0)) : vec3(lit(p, rd, 0.0));
    else c = vec3(0.35 * lit(p, rd, 0.0));
    c = c * (1.0 - F) + glare;
  } else {
    if (dot(n, V) < 0.01) n = normalize(n + V * (0.02 - dot(n, V)));
    Surf s = Surf(vP, n, ng, normalize(vT), clamp(dot(vB, n), 0.0, 1.0), uMat);
    c = path(s, -V, streaks(uMat, vUv));
  }
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  o = vec4(min(c, vec3(7.0)), 1.0);
}`;

export const FRAG_DEPTH = /* glsl */`
precision highp float;
out vec4 o;
void main(){ o = vec4(0.0); }`;

const QUAD = `out vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const VERT_QUAD = QUAD;

export const FRAG_MIX = /* glsl */`
precision highp float;
uniform sampler2D uOld, uNew;
uniform float uK;
in vec2 q;
out vec4 o;
void main(){ vec4 a = texture(uOld, q), b = texture(uNew, q); o = mix(a, b, uK); }`;

export const FRAG_OUT = /* glsl */`
precision highp float;
${TONE}
uniform sampler2D uA, uB, uO;   // fast frame, traced frame, seconds hand on its own
uniform float uFade, uLive;
in vec2 q;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec4 c = texture(uA, q);
  if (uFade > 0.0){
    vec4 b = texture(uB, q);
    c = mix(c, vec4(tone(b.rgb / max(b.a, 1e-4)) * b.a, b.a), uFade);
  }
  if (uLive > 0.5){ vec4 s = texture(uO, q); c = s + c * (1.0 - s.a); }
  o = vec4(c.rgb + (h(gl_FragCoord.xy) - 0.5) / 255.0 * c.a, c.a);
}`;