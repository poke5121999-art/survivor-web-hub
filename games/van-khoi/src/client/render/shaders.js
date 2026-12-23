// GLSL for the world. Shared atmosphere chunk (sky colour by direction, aerial-perspective fog) is used by the sky
// dome, the blocks and the water so distant land melts into the sky colour behind it, never into white.
export const ATMOS = /* glsl */`
uniform vec3 uZenith, uHorizon, uSunDir, uSunCol, uMoonDir, uMoonCol, uAmbSky, uAmbGround, uKeyDir, uKeyCol, uBounce;   // uBounce: key light thrown back up by the lit ground (renderer.updateAtmos)
uniform float uNight, uTime, uFogDist, uCave, uUnder, uUnderK, uSurfY; uniform vec3 uWaterCol;   // uUnder 0..1: camera eye inside water; uUnderK: fog density there (1/m)
const vec3 CAVE_FOG = vec3(0.004, 0.005, 0.007), TORCH_COL = vec3(1.0, 0.56, 0.24), SEA_LAMP_COL = vec3(0.62, 1.05, 1.0);
vec3 skyColor(vec3 d){
  float h = clamp(d.y, -1.0, 1.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-4.0 * max(h, 0.0)));
  c = mix(c, uHorizon * 0.55, smoothstep(0.0, -0.25, h));
  float sd = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (pow(sd, 6.0) * 0.06 + pow(sd, 32.0) * 0.12) * (1.0 - 0.6 * max(h, 0.0));
  return c;
}
// Sky + ground hemisphere. The ground half carries the sunlight the lit ground throws back (render audit #14: shadow-side
// faces only had the blue sky half and read blue-black at noon; a step's riser read as a black line).
vec3 ambientAt(vec3 n){ return mix(uAmbGround + uBounce, uAmbSky, n.y * 0.5 + 0.5); }
vec3 applyFog(vec3 col, vec3 wp, vec3 cam){
  vec3 v = wp - cam; float d = length(v); vec3 dir = v / max(d, 1e-3);
  float hf = exp(-max(wp.y - 48.0, 0.0) * 0.012);          // thicker in valleys, thinner on peaks
  float f = 1.0 - exp(-pow(d / uFogDist, 1.6) * (0.55 + 0.6 * hf));
  vec3 fc = mix(skyColor(vec3(dir.x, max(dir.y, 0.0) * 0.4, dir.z)), CAVE_FOG, uCave);   // underground the distance goes dark, not sky blue
  f = mix(f, 1.0 - exp(-d / 46.0), uCave * 0.85);   // underground the 'fog' is darkness: torch-lit walls across a cave stay readable (audit #13)
#ifndef NO_UNDER_FOG
  if (uUnder > 0.001) {   // underwater: fog lighter toward the surface and looking up, darker in the depths (coordinator: it was one flat teal)
    float dg = clamp((uSurfY - wp.y) / 16.0, 0.0, 1.0), up = clamp(dir.y * 0.8 + 0.3, 0.0, 1.0);
    f = mix(f, 1.0 - exp(-d * uUnderK), uUnder); fc = mix(fc, uWaterCol * mix(1.4, 0.35, dg) * (0.75 + 0.6 * up), uUnder); }   // underwater: blue-green fog, visibility 12-20 m by depth
#endif
  return mix(col, fc, clamp(f, 0.0, 1.0));
}
`;
export const TONE = /* glsl */`
const vec3 UNDER_TINT = vec3(0.62, 0.98, 0.92);
uniform float uDirect, uExposure, uSrgbOut; uniform vec3 uLift, uGain;   // uSrgbOut: drawing into the sRGB target of the FXAA pass (low preset)
vec3 rrtOdt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){ c = mat3(0.59719,0.076,0.0284, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * c; c = rrtOdt(c); c = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * c; return clamp(c, 0.0, 1.0); }
vec3 finish(vec3 c){        // low preset draws straight to the screen: tonemap and grade here, no post pass
  if (uDirect < 0.5) return c;
  c *= mix(vec3(1.0), UNDER_TINT, uUnder);
  c = aces(c * uExposure * 1.35); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.0 - uNight * 0.45); c = pow(c, vec3(1.0 / 2.2)); c = c * uGain + uLift * (1.0 - c);
  // the FXAA target stores sRGB and encodes on write (so three's own materials, which write linear into a target, keep their
  // look): hand it the linear value of this exact sRGB colour
  if (uSrgbOut > 0.5) c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  return c;
}
`;
export const RINGS = /* glsl */`
// Rain rings: one expanding ring per 1 m cell (two staggered layers by the caller), returns (slope x, slope z, height).
// rate 0..1 = share of cells that have a drop at all. amp = ring height in metres.
vec3 rh3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec3 rainRing(vec2 p, float t, float rate, float amp){
  vec2 id = floor(p), f = fract(p);
  vec3 r = rh3(id);
  vec2 d = f - (0.35 + 0.3 * r.xy);
  float ph = fract(t * 0.85 + r.z), dist = length(d);
  float x = (dist - ph * 0.33) / 0.05;
  float e = exp(-x * x) * (1.0 - ph) * (1.0 - ph) * step(fract(r.x * 7.31 + r.y * 3.7), rate) * amp;
  return vec3(d / max(dist, 1e-3) * (-2.0 * x / 0.05) * e, e);
}
`;
export const BLOCK_VS = /* glsl */`
precision highp float; precision highp sampler2D;
#ifdef LOW
#define NO_UNDER_FOG
` + ATMOS + /* glsl */`
uniform vec3 cameraPosition; out vec4 vFog;
#endif
in vec4 a; in vec4 b;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
#ifdef LOW
uniform float uWind;          // uTime comes with ATMOS
#else
uniform float uTime, uWind;
#endif
out vec3 vWorld; flat out int vFace; flat out float vLayer; flat out int vFlags; out float vAO; out float vSky; out float vBlk;
void main(){
  vec3 p = a.xyz / 16.0;
  int fl = int(a.w + 0.5);
  vFace = fl & 7; vFlags = fl >> 3;
  vec4 w = modelMatrix * vec4(p, 1.0);
  if ((vFlags & 3) != 0) {          // leaves and the tops of plants move in the wind
    // M7: a slow gust travels across the land, and the phase drifts from place to place so a whole forest does not sway in lock-step
    float gust = 0.7 + 0.3 * sin(uTime * 0.5 + w.x * 0.045 + w.z * 0.035);
    float ph = w.x * 0.37 + w.z * 0.29 + uTime * 1.7 + sin(w.x * 0.11 + w.z * 0.13) * 2.0;
    float amp = (vFlags & 1) != 0 ? 0.045 : 0.11;
    w.x += sin(ph) * amp * uWind * gust; w.z += cos(ph * 1.3) * amp * 0.7 * uWind * gust;
    if ((vFlags & 1) != 0) w.y += sin(ph * 0.8 + 1.7) * amp * 0.35 * uWind * gust;   // the crown breathes
  }
  vWorld = w.xyz; vLayer = b.x; vAO = b.y; vSky = b.z / 60.0; vBlk = b.w / 60.0;
#ifdef LOW
  // low preset: fog colour and amount per vertex (the per-pixel sky colour was a large share of the frame on weak GPUs)
  vec3 fc = applyFog(vec3(0.0), w.xyz, cameraPosition), one = applyFog(vec3(1.0), w.xyz, cameraPosition);
  vFog = vec4(fc, one.r - fc.r);   // applyFog(c) = c * (1 - f) + fogColour * f
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const BLOCK_FS = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
` + ATMOS + TONE + RINGS + /* glsl */`
uniform sampler2D uNoise; uniform float uRain, uWet;   // uRain: rain falling now, uWet: how wet the world is (dries slowly)
uniform sampler2DArray uAtlas; uniform sampler2DShadow uShadow; uniform mat4 uShadowMat;
uniform float uUseShadow, uShadowTexel, uBump, uCutout, uBevel, uPixel; uniform vec4 uPixFm[2]; uniform vec4 uBevelK[64];   // 256 texture layers, packed four to a slot (a float[N] takes a whole slot each)
uniform vec3 cameraPosition; uniform float uHeld; uniform vec4 uFlashP; uniform vec3 uFlashC;
in vec3 vWorld; flat in int vFace; flat in float vLayer; flat in int vFlags; in float vAO; in float vSky; in float vBlk;
#ifdef LOW
in vec4 vFog;
#endif
layout(location = 0) out vec4 outColor;
#define PIX_SUN 0.5
#define PIX_AMB 0.75
const vec3 N[7] = vec3[7](vec3(-1,0,0), vec3(1,0,0), vec3(0,-1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1), vec3(0,1,0));
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float shadowAt(vec3 wp, vec3 n){
  if (uUseShadow < 0.5) return 1.0;
  vec4 sc = uShadowMat * vec4(wp + n * 0.06, 1.0);
  vec3 s = sc.xyz * 0.5 + 0.5;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float a = hash21(gl_FragCoord.xy) * 6.2831853;
  vec2 r = vec2(cos(a), sin(a)) * uShadowTexel * 1.5, r2 = vec2(-r.y, r.x);
  float z = s.z - 0.0012;
  float sh = texture(uShadow, vec3(s.xy + r, z)) + texture(uShadow, vec3(s.xy - r, z)) + texture(uShadow, vec3(s.xy + r2, z)) + texture(uShadow, vec3(s.xy - r2, z));
  float edge = smoothstep(0.0, 0.08, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y)));
  return mix(1.0, sh * 0.25, edge);
}
void main(){
  vec2 uv; vec3 n = N[vFace]; vec3 ta, tb;
  if (vFace == 6) { uv = vec2(0.0); }
  int ax = vFace / 2;
  if (ax == 0) { uv = vec2(vWorld.z, -vWorld.y); ta = vec3(0,0,1); tb = vec3(0,-1,0); if (vFace == 0) { uv.x = -uv.x; ta = -ta; } }
  else if (ax == 1) { uv = vec2(vWorld.x, vWorld.z); ta = vec3(1,0,0); tb = vec3(0,0,1); }
  else { uv = vec2(vWorld.x, -vWorld.y); ta = vec3(1,0,0); tb = vec3(0,-1,0); if (vFace == 5) { uv.x = -uv.x; ta = -ta; } }
  vec4 tex;
  if (vFace == 6) {   // cross plants: texture by the quad's own height and horizontal position
    vec2 cu = vec2(fract(vWorld.x + vWorld.z), 1.0 - fract(vWorld.y));
    tex = texture(uAtlas, vec3(cu, vLayer));
    n = normalize(cameraPosition - vWorld); n.y = max(n.y, 0.4); n = normalize(n);
  } else {
    vec2 f = fract(uv);
    tex = textureGrad(uAtlas, vec3(f, vLayer), dFdx(uv), dFdy(uv));
    if (uBump > 0.5) {   // detail relief from the albedo's luminance
      float e = 1.0 / 64.0;
      float h0 = dot(tex.rgb, vec3(0.3, 0.59, 0.11));
      float hx = dot(textureGrad(uAtlas, vec3(fract(uv + vec2(e, 0.0)), vLayer), dFdx(uv), dFdy(uv)).rgb, vec3(0.3, 0.59, 0.11));
      float hy = dot(textureGrad(uAtlas, vec3(fract(uv + vec2(0.0, e)), vLayer), dFdx(uv), dFdy(uv)).rgb, vec3(0.3, 0.59, 0.11));
      n = normalize(n - (ta * (hx - h0) + tb * (hy - h0)) * 2.2);
    }
    // glazed bevel on every block edge: the normal leans outward over the last 6 % of the face
    float bx = min(f.x, 1.0 - f.x), by = min(f.y, 1.0 - f.y);
    float bw = 0.06;
    vec3 bn = vec3(0.0);
    if (bx < bw) bn += ta * (f.x < 0.5 ? -1.0 : 1.0) * (1.0 - bx / bw);
    if (by < bw) bn += tb * (f.y < 0.5 ? -1.0 : 1.0) * (1.0 - by / bw);
    n = normalize(n + bn * 0.55 * uBevel * uBevelK[int(vLayer) >> 2][int(vLayer) & 3]);
  }
  if (tex.a < 0.5) discard;
  vec3 leafTint = vec3(1.0);
  if ((vFlags & 1) != 0 && vFace != 6) {   // M7: leaves. Rounded corners on about half the blocks so a crown is not a pile of cubes; colour by tree and by region
    vec3 cb = floor(vWorld - N[vFace] * 0.5);
    float hb = hash21(cb.xz * 1.7 + cb.y * 5.3), hr = fract(hb * 7.31);
    vec2 fe = min(fract(uv), 1.0 - fract(uv));
    if (uPixel < 0.5 && hb > 0.42 && length(fe) < (0.12 + 0.2 * hr) * (vFace == 3 ? 0.55 : 1.0)) discard;
    float nt = texture(uNoise, vWorld.xz * 0.05 + vec2(0.0, vWorld.y * 0.012)).r, nm = texture(uNoise, vWorld.xz * 0.0045).b;   // nt: a patch about one tree wide, nm: the region
    float t = clamp((nt - 0.5) * 2.4, -1.0, 1.0);
    leafTint = t > 0.0 ? mix(vec3(1.0), vec3(1.2, 1.05, 0.6), t) : mix(vec3(1.0), vec3(0.8, 1.0, 1.12), -t);
    leafTint *= mix(vec3(0.92, 1.0, 1.08), vec3(1.1, 1.03, 0.86), smoothstep(0.3, 0.7, nm)) * (0.9 + 0.2 * hr);
  }
#ifdef LOW
  vec3 albedo = tex.rgb * tex.rgb * leafTint;
#else
  vec3 albedo = pow(tex.rgb, vec3(2.2)) * leafTint;
#endif
  // wet ground (rain): darker albedo, sheen and puddles on up-facing surfaces; vSky gates it so roofs and covered places stay dry
  float wetTop = 0.0, pud = 0.0, wetSky = 0.0; vec3 wn = vec3(0.0, 1.0, 0.0);
  if (uWet > 0.003) {   // uniform branch: dry weather pays nothing
    float pn = texture(uNoise, vWorld.xz * 0.05).r * 0.6 + texture(uNoise, vWorld.xz * 0.13).g * 0.4;
    wetSky = uWet * smoothstep(0.86, 0.97, vSky) * (vFace == 6 ? 0.0 : 1.0);
    float top = vFace == 3 ? 1.0 : 0.0;
    wetTop = wetSky * top;
    pud = wetTop * smoothstep(0.67 - 0.12 * uWet, 0.72 - 0.12 * uWet, pn) * ((vFlags & 1) != 0 ? 0.0 : 1.0);
    albedo *= 1.0 - wetSky * mix(0.14, 0.42, top) * (1.0 - 0.35 * pud) - pud * 0.25;
    n = normalize(mix(n, wn, pud));
  }
  float ao = vAO == 0.0 ? 0.38 : vAO == 1.0 ? 0.58 : vAO == 2.0 ? 0.8 : 1.0;
  float sky = vSky * vSky;
  vec3 gn = N[vFace == 6 ? 3 : vFace];
  float ndl = max(dot(n, uKeyDir), 0.0);
  float sh = dot(gn, uKeyDir) > 0.0 || vFace == 6 ? shadowAt(vWorld, gn) : 0.0;
  if (uPixel > 0.5 && !(dot(gn, uKeyDir) > 0.0 || vFace == 6)) sh = 1.0;   // pixel mode: a face turned from the sun is shaded by its face factor below, not by a shadow lookup
  sh *= smoothstep(0.25, 0.75, vSky);                         // no sun deep in caves even outside the shadow map
  vec3 amb = ambientAt(n) * sky * ao;
  // M8: under water the light scattered in the water lifts what the sky light no longer reaches (Thành Chìm read black)
  float uwIn = uUnder > 0.001 && vWorld.y < uSurfY ? uUnder : 0.0;
  amb += uWaterCol * (0.9 + 0.5 * max(n.y, 0.0)) * ao * uwIn;
  // block light (audit #13): nearly linear in the light level (was L^2.2 x 2.4, which blew the floor at a torch's foot out
  // to white and left the walls 8 blocks away black), a deeper amber, so a torch-lit cave reads warm all the way across.
  // max: under MSAA a varying is extrapolated past a triangle edge and can dip below 0.
  float bl = max(vBlk, 0.0);
  vec3 torch = mix(TORCH_COL, SEA_LAMP_COL, uwIn) * (bl * 1.4 * smoothstep(0.0, 0.2, bl)) * mix(1.0, ao, 0.6);   // under water the lamps (Đèn Đáy Biển) light cyan-white
  torch += TORCH_COL * uHeld * pow(max(1.0 - length(vWorld - cameraPosition) / 8.0, 0.0), 2.0) * 1.5;   // a torch in the hand lights the blocks around the player
  torch += uFlashC * pow(max(1.0 - length(vWorld - uFlashP.xyz) / uFlashP.w, 0.0), 2.0);   // M8: a muzzle flash or a blast lights the blocks around it for a few frames
  vec3 lightSum = uKeyCol * ndl * sh * mix(0.6, 1.0, ao) + amb;
  if (uPixel > 0.5) {   // pixel mode: flat per-face brightness (top ~ front, the x-facing sides ~0.6, bottom darker) instead of a sun angle
    float fm = vFace == 0 ? uPixFm[0].x : vFace == 1 ? uPixFm[0].y : vFace == 2 ? uPixFm[0].z : vFace == 3 ? uPixFm[0].w : vFace == 4 ? uPixFm[1].x : uPixFm[1].y;
    lightSum = (uKeyCol * sh * PIX_SUN * mix(0.6, 1.0, ao) + ambientAt(vec3(0.0, 0.6, 0.0)) * sky * ao * PIX_AMB) * fm;
  }
  vec3 col = albedo * (lightSum + torch + vec3(0.03, 0.034, 0.046) * ao * (1.0 + 2.2 * uCave));   // visibility floor; underground it is lifted so the walls near you still read (coordinator: the cave was pure black)
  if (wetTop > 0.003) {   // sheen: sky reflection by Fresnel, a tight sun glint, rings in the puddles
    vec3 V = normalize(cameraPosition - vWorld), rn = n; float rg = 0.0;
    if (pud > 0.01 && uRain > 0.02) { vec3 a1 = rainRing(vWorld.xz * 1.3, uTime, uRain, 0.014), a2 = rainRing(vWorld.xz * 1.3 + 0.5, uTime + 0.43, uRain, 0.014); rn = normalize(rn + vec3(-(a1.x + a2.x), 0.0, -(a1.y + a2.y)) * pud); rg = (a1.z + a2.z) * pud; }
    float fr = 0.03 + 0.97 * pow(1.0 - max(dot(V, rn), 0.0), 5.0);
    vec3 rd = reflect(-V, rn);
#ifdef LOW
    vec3 refl = mix(uHorizon, uZenith, clamp(rd.y, 0.0, 1.0));
#else
    vec3 refl = skyColor(rd);
#endif
    refl *= 0.7;
    col = mix(col, refl, clamp(fr * (wetTop * 0.5 + pud * 0.9) + pud * 0.14 + wetTop * 0.03, 0.0, 0.9));
    vec3 H = normalize(V + uKeyDir);
    col += uKeyCol * pow(max(dot(rn, H), 0.0), 110.0) * (wetTop * 0.6 + pud * 1.5) * sh + vec3(rg) * (uAmbSky + 0.2) * 2.0;
  }
  if (uUnder > 0.001 && vWorld.y < uSurfY && n.y > 0.5) {   // caustics: two drifting noise layers, bright where they cross, fading with depth
    vec2 q = vWorld.xz * 0.11; float c1 = texture(uNoise, q + vec2(uTime * 0.013, uTime * 0.009)).r, c2 = texture(uNoise, q * 1.23 - vec2(uTime * 0.011, -uTime * 0.014)).r;
    float ca = pow(max(1.0 - abs(c1 - c2) * 3.2, 0.0), 6.0);
    col += albedo * ca * (uKeyCol * sh * 2.2 + uAmbSky * 0.4) * exp(-(uSurfY - vWorld.y) * 0.1) * uUnder;
  }
  if ((vFlags & 4) != 0) col = albedo * (vFace == 6 ? 2.2 : 4.0);      // emissive: torch flame, lava, glow caps
  vec3 colEm = col; float emUw = (vFlags & 4) != 0 ? uwIn * 0.7 * exp(-length(vWorld - cameraPosition) * uUnderK * 0.3) : 0.0;   // a lamp under water still shines through the murk
#ifdef LOW
  vec3 col0 = col;
  col = col * vFog.a + vFog.rgb;
  if (uUnder > 0.001) col = mix(col, mix(col0, uWaterCol, 1.0 - exp(-length(vWorld - cameraPosition) * uUnderK)), uUnder);   // underwater fog per pixel (per vertex it fans across big faces)
  col = mix(col, colEm, emUw);
#else
  if (vFace == 6 || (vFlags & 1) != 0) col += albedo * uKeyCol * sh * 0.25 * pow(max(dot(normalize(vWorld - cameraPosition), uKeyDir), 0.0), 4.0);  // leaves glow when backlit
  col = applyFog(col, vWorld, cameraPosition);
  col = mix(col, colEm, emUw);
#endif
  outColor = vec4(finish(col), 1.0);
}`;
export const DEPTH_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec4 a; in vec4 b;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW; flat out float vLayer; flat out int vFace;
void main(){ vec4 w = modelMatrix * vec4(a.xyz / 16.0, 1.0); vW = w.xyz; vLayer = b.x; vFace = int(a.w + 0.5) & 7; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const DEPTH_FS = /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
uniform sampler2DArray uAtlas; uniform float uCutout;
in vec3 vW; flat in float vLayer; flat in int vFace;
out vec4 o;
void main(){
  if (uCutout > 0.5) {
    vec2 uv = vFace == 6 ? vec2(fract(vW.x + vW.z), 1.0 - fract(vW.y)) : (vFace / 2 == 1 ? fract(vW.xz) : vFace / 2 == 0 ? fract(vec2(vW.z, -vW.y)) : fract(vec2(vW.x, -vW.y)));
    if (texture(uAtlas, vec3(uv, vLayer)).a < 0.5) discard;
  }
  o = vec4(1.0);
}`;
export const SKY_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;
out vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 500.0 + cameraPosition, 1.0); gl_Position = p.xyww; }`;
export const SKY_FS = /* glsl */`
precision highp float; precision highp sampler2D;
` + ATMOS + TONE + /* glsl */`
uniform sampler2D uNoise;
in vec3 vDir;
layout(location = 0) out vec4 o;
float hash31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
void main(){
  vec3 d = normalize(vDir);
  vec3 c = skyColor(d);
  float sd = dot(d, uSunDir);
  c += uSunCol * smoothstep(0.9993, 0.9996, sd) * 6.0;                       // sun disc
  float md = dot(d, uMoonDir);
  if (md > 0.9990) {                                                         // moon with soft maria
    vec3 mc = vec3(0.85, 0.88, 0.95) * (0.75 + 0.25 * texture(uNoise, d.xz * 40.0).r);
    c = mix(c, mc * 1.4 * uNight + c, smoothstep(0.9990, 0.9993, md));
  }
  c += vec3(0.7, 0.75, 0.9) * pow(max(md, 0.0), 300.0) * 0.4 * uNight;
  vec3 sp = d * 170.0; float spx = max(length(fwidth(sp)), 1e-4);            // one screen pixel in star-cell units (outside the branch: derivatives)
  if (d.y > 0.0) {
    // stars: one per lit cell, a round soft point (gaussian, 1-2.5 px across whatever the resolution) at a jittered spot well
    // inside a cell ~5 px wide, brighter ones a little larger, twinkling (render audit #25: the whole 2 px cell was filled, so
    // stars were squares). Cells are 2.2x larger than before and lit 5x as often: about the same number of stars.
    vec3 cell = floor(sp);
    float st = hash31(cell);
    if (st > 0.982 && uNight > 0.0) {
      float b = (st - 0.982) / 0.018;
      vec3 ctr = cell + 0.5 + (vec3(hash31(cell + 7.13), hash31(cell + 3.31), hash31(cell + 5.97)) - 0.5) * 0.3;
      float r = length(sp - ctr) / (spx * (0.5 + 0.6 * b));
      c += vec3(0.9, 0.95, 1.0) * (0.35 + 1.6 * b * b) * exp(-r * r) * uNight * (0.6 + 0.4 * sin(uTime * 3.0 + st * 100.0)) * smoothstep(0.0, 0.25, d.y);
    }
    // two cloud layers drifting; lit from the sun side, dark undersides
    vec2 p = d.xz / (d.y + 0.08);
    float n1 = texture(uNoise, p * 0.05 + uTime * 0.0015).r, n2 = texture(uNoise, p * 0.13 - uTime * 0.002).g;
    float cov = smoothstep(0.48, 0.78, n1 * 0.7 + n2 * 0.4) * smoothstep(0.0, 0.18, d.y);
    vec3 lit = mix(uAmbSky * 2.2, uSunCol * 0.55 + uAmbSky, 0.5 + 0.5 * max(dot(normalize(vec3(uSunDir.x, 0.0, uSunDir.z)), normalize(vec3(d.x, 0.0, d.z))), 0.0));
    vec3 cloud = mix(lit, uHorizon * 0.7, smoothstep(0.6, 1.0, n2)) + uSunCol * pow(max(sd, 0.0), 12.0) * 0.6;
    cloud = mix(cloud, vec3(0.08, 0.1, 0.16), uNight * 0.8);
    c = mix(c, cloud, cov * 0.85);
  }
  c = mix(c, CAVE_FOG, uCave);
  c = mix(c, uWaterCol, uUnder);
  o = vec4(finish(c), 1.0);
}`;
export const WATER_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec4 a; in vec4 b;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime;
out vec3 vWorld; out float vSky; out float vBlk; flat out int vFace; flat out int vLava; out vec4 vClip;
void main(){
  vec4 w = modelMatrix * vec4(a.xyz / 16.0, 1.0);
  int fl = int(a.w + 0.5); vFace = fl & 7; vLava = (fl >> 3) & 4;
  if (vFace == 3 && vLava == 0) w.y += 0.04 * sin(w.x * 0.8 + uTime * 1.2) * cos(w.z * 0.7 + uTime * 0.9) + 0.025 * sin((w.x + w.z) * 1.9 + uTime * 2.1);
  vWorld = w.xyz; vSky = b.z / 60.0; vBlk = b.w / 60.0;
  gl_Position = projectionMatrix * viewMatrix * w; vClip = gl_Position;
}`;
export const WATER_FS = /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
` + ATMOS + TONE + RINGS + /* glsl */`
uniform sampler2D uSceneColor, uSceneDepth, uNoise; uniform sampler2DArray uAtlas;
uniform float uRefract, uNear, uFar, uLavaLayer, uRain; uniform vec3 cameraPosition;
uniform vec4 uRip[3];   // splash ripples: x, z, age (s), amplitude (m); amplitude 0 = free
in vec3 vWorld; in float vSky; in float vBlk; flat in int vFace; flat in int vLava; in vec4 vClip;
layout(location = 0) out vec4 o;
float linDepth(float z){ float n = z * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - n * (uFar - uNear)); }
void main(){
  // post presets draw liquids without the depth test and test here against the scene's own depth (testing against the
  // depth copied into the water target failed in bands across rivers)
  if (uRefract > 0.5 && texelFetch(uSceneDepth, ivec2(gl_FragCoord.xy), 0).r < gl_FragCoord.z - 1e-7) discard;
  if (vLava != 0) {
    vec2 uv = vFace / 2 == 1 ? vWorld.xz : vec2(vWorld.x + vWorld.z, -vWorld.y);
    vec3 t1 = texture(uAtlas, vec3(fract(uv * 0.5 + uTime * 0.02), uLavaLayer)).rgb, t2 = texture(uAtlas, vec3(fract(uv * 0.27 - uTime * 0.013), uLavaLayer)).rgb;
    vec3 c = pow(t1 * 0.6 + t2 * 0.6, vec3(2.2)) * 5.0;
    o = vec4(finish(applyFog(c, vWorld, cameraPosition)), 1.0); return;
  }
  if (uUnder > 0.5 && vFace != 3) discard;   // inside the water the water's own side faces are just more water
  vec3 V = normalize(cameraPosition - vWorld);
  if (uUnder > 0.001 && cameraPosition.y < vWorld.y && vFace == 3) {   // the surface seen from below: a bright window onto the sky, mirror of the depths outside it
    vec3 dn = -V; float win = smoothstep(0.62, 0.7, dn.y);
    vec3 sd = normalize(vec3(dn.x * 0.78, max(dn.y, 0.05), dn.z * 0.78));
    vec3 cu = mix(uWaterCol * 1.6, skyColor(sd) * 0.85, win);
    o = vec4(finish(applyFog(cu, vWorld, cameraPosition)), 1.0); return;
  }
  vec2 q = vWorld.xz;
  float e = 0.2;
  float h0 = texture(uNoise, q * 0.06 + uTime * 0.012).r + texture(uNoise, q * 0.17 - uTime * 0.02).g * 0.5;
  float hx = texture(uNoise, (q + vec2(e, 0.0)) * 0.06 + uTime * 0.012).r + texture(uNoise, (q + vec2(e, 0.0)) * 0.17 - uTime * 0.02).g * 0.5;
  float hz = texture(uNoise, (q + vec2(0.0, e)) * 0.06 + uTime * 0.012).r + texture(uNoise, (q + vec2(0.0, e)) * 0.17 - uTime * 0.02).g * 0.5;
  vec3 n = vFace == 3 ? normalize(vec3(-(hx - h0) * 3.0, 1.0, -(hz - h0) * 3.0)) : vec3(0.0, 0.0, 1.0);
  float ringH = 0.0;
  if (vFace == 3) {
    float rainK = uRain * smoothstep(0.7, 0.95, vSky) * (1.0 - smoothstep(30.0, 70.0, length(vWorld - cameraPosition)));   // open sky only, fading with distance
    vec2 sl = vec2(0.0);
    if (rainK > 0.01) {   // rain rings: two staggered layers of drops
      vec3 a1 = rainRing(q * 0.8, uTime, uRain, 0.02), a2 = rainRing(q * 0.8 + 0.5, uTime + 0.41, uRain, 0.02);
      sl += (a1.xy + a2.xy) * rainK; ringH += (a1.z + a2.z) * rainK;
    }
    for (int i = 0; i < 3; i++) {   // splash ripples
      vec4 r = uRip[i];
      if (r.w > 0.0) {
        vec2 d = q - r.xy; float dist = length(d), w = 0.16 + r.z * 0.1, amp = r.w * exp(-r.z * 1.2);
        for (int k = 0; k < 2; k++) { float x = (dist - r.z * 2.4 + float(k) * 0.5) / w, e = exp(-x * x) * amp * (k == 0 ? 1.0 : 0.6); sl += d / max(dist, 1e-3) * (-2.0 * x / w) * e; ringH += e * 2.0; }
      }
    }
    n = normalize(n + vec3(-sl.x, 0.0, -sl.y));
  }
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(V, n), 0.0), 5.0);
  vec3 refl = skyColor(reflect(-V, n)) * mix(0.25, 1.0, vSky);
  vec2 suv = vClip.xy / vClip.w * 0.5 + 0.5;
  vec3 deep = vec3(0.02, 0.09, 0.13), shallow = vec3(0.09, 0.32, 0.36);
  vec3 body; float foam = 0.0, alpha = 1.0;
  if (uRefract > 0.5) {
    float rawScene = texture(uSceneDepth, suv).r;
    float sceneZ = linDepth(rawScene), myZ = linDepth(gl_FragCoord.z);
    float thick = max(sceneZ - myZ, 0.0);
    vec2 ruv = suv + n.xz * 0.025 * clamp(thick, 0.0, 1.0);
    if (linDepth(texture(uSceneDepth, ruv).r) < myZ) ruv = suv;
    vec3 under = texture(uSceneColor, ruv).rgb;
    float k = 1.0 - exp(-thick * 0.6);   // river beds fade by ~2 m so the voxel steps of the bed do not read through
    vec3 tint = mix(shallow, deep, k) * (uAmbSky + uKeyCol * 0.3) * 1.2;
    body = mix(under * mix(vec3(0.75, 0.92, 0.9), vec3(0.3, 0.55, 0.6), k), tint, k * 0.85);
    foam = (1.0 - smoothstep(0.0, 0.9, thick)) * smoothstep(0.45, 0.75, texture(uNoise, q * 0.4 + uTime * 0.05).b + 0.3 * sin(uTime * 2.0 + thick * 6.0));
  } else {
    body = shallow * (uAmbSky + uKeyCol * 0.3) * 0.9; alpha = mix(0.78, 1.0, fres);
  }
  vec3 c = mix(body, refl, fres);
  vec3 H = normalize(V + uKeyDir);
  c += uKeyCol * pow(max(dot(n, H), 0.0), 220.0) * 3.0 * smoothstep(0.3, 0.8, vSky);
  c += TORCH_COL * max(vBlk, 0.0) * smoothstep(0.0, 0.2, vBlk) * 0.3;
  c += vec3(ringH * 4.0) * (uAmbSky + uKeyCol * 0.2) * smoothstep(0.3, 0.8, vSky);
  c = mix(c, vec3(0.9, 0.95, 1.0) * (uAmbSky * 1.5 + uKeyCol * 0.6), foam * 0.8);
  o = vec4(finish(applyFog(c, vWorld, cameraPosition)), alpha);
}`;
export const FS_VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position; in vec2 uv; out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const COPY_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tColor, tDepth; in vec2 vUv; layout(location = 0) out vec4 o;
void main(){ o = texture(tColor, vUv); gl_FragDepth = texture(tDepth, vUv).r; }`;
export const SSAO_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tDepth; uniform mat4 uProjInv, uProj; in vec2 vUv; layout(location = 0) out vec4 o;
vec3 viewPos(vec2 uv){ float z = textureLod(tDepth, uv, 0.0).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  float z = texture(tDepth, vUv).x;
  if (z >= 0.99999) { o = vec4(1.0); return; }
  vec3 p = viewPos(vUv); float fade = 1.0 - smoothstep(30.0, 60.0, -p.z);
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  float rad = 0.7; vec4 pr = uProj * vec4(rad, 0.0, p.z, 1.0); float rUv = abs(pr.x / pr.w) * 0.5;
  float a0 = hash21(gl_FragCoord.xy) * 6.2831853, occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float fi = float(i) + 0.5, rr = sqrt(fi / 10.0) * rUv, ang = a0 + fi * 2.3999632;
    vec3 v = viewPos(vUv + vec2(cos(ang), sin(ang)) * rr) - p; float vv = dot(v, v);
    occ += max(dot(v, n) - 0.03, 0.0) / (vv + 0.02) * step(vv, rad * rad * 1.5);
  }
  float ao = clamp(1.0 - occ * 0.09 * fade, 0.0, 1.0);
  o = vec4(ao, ao, ao, 1.0);
}`;
export const BLOOM_DOWN_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; in vec2 vUv; layout(location = 0) out vec4 o;
void main(){
  vec3 c = texture(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  if (uFirst > 0.5) { c = max(c - vec3(0.9), vec3(0.0)); c = min(c, vec3(30.0)); }
  o = vec4(c, 1.0);
}`;
export const BLOOM_UP_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tSrc, tAdd; uniform vec2 uTexel; in vec2 vUv; layout(location = 0) out vec4 o;
void main(){
  vec3 c = texture(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb + texture(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  o = vec4(c * 0.25 + texture(tAdd, vUv).rgb, 1.0);
}`;
// Final: AO, god rays (radial blur of bright sky pixels toward the sun), bloom, exposure, ACES, grade, vignette, dither.
export const COMPOSITE_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tScene, tDepth, tAO, tBloom; uniform float uUseAO, uUseBloom, uUseRays, uExposure, uBloomMix, uSat;
uniform vec2 uSunUV; uniform float uSunVis, uUnder, uTime; uniform vec3 uRayCol, uLift, uGain;
in vec2 vUv; layout(location = 0) out vec4 o;
vec3 rrtOdt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){ c = mat3(0.59719,0.076,0.0284, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777) * c; c = rrtOdt(c); c = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602) * c; return clamp(c, 0.0, 1.0); }
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 uv = vUv;
  if (uUnder > 0.001) uv += vec2(sin(vUv.y * 22.0 + uTime * 1.7), cos(vUv.x * 17.0 + uTime * 1.3)) * 0.0028 * uUnder;   // underwater wobble: one shared offset, no extra taps
  vec3 c = texture(tScene, uv).rgb;
  if (uUseAO > 0.5 && texture(tDepth, uv).r < 0.99999) c *= mix(1.0, texture(tAO, uv).r, 0.8);
  if (uUseRays > 0.5 && uSunVis > 0.0) {
    vec2 dir = (uSunUV - uv) / 28.0; vec2 p = uv; float acc = 0.0, w = 1.0, j = hash21(gl_FragCoord.xy);
    p += dir * j;
    for (int i = 0; i < 28; i++) { acc += step(0.99999, texture(tDepth, p).r) * w; w *= 0.96; p += dir; }
    float fall = 1.0 - smoothstep(0.0, 0.75, distance(uv, uSunUV));
    c += uRayCol * acc / 28.0 * 0.55 * uSunVis * fall;
  }
  if (uUseBloom > 0.5) c += texture(tBloom, uv).rgb * uBloomMix;
  c *= uExposure * mix(vec3(1.0), vec3(0.62, 0.98, 0.92), uUnder);
  c = aces(c * 1.35);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  c = pow(c, vec3(1.0 / 2.2));
  c = c * uGain + uLift * (1.0 - c);
  c *= 1.0 + (l * (3.0 - 2.0 * l) - l) * 0.25;
  vec2 q = uv - 0.5; c *= 1.0 - 0.28 * smoothstep(0.2, 0.9, dot(q, q) * 2.0);
  c += (hash21(gl_FragCoord.xy) + hash21(gl_FragCoord.xy + 17.0) - 1.0) / 255.0;
  o = vec4(c, 1.0);
}`;

// FXAA (medium and low presets, render audit #19): the classic 5-tap edge test with an early exit for flat pixels, then two or
// four taps along the edge. Reads the finished picture. SRGB_IN: the source is an sRGB texture (low preset), sampled as linear,
// so luma is taken on its square root and the result is encoded back for the screen.
export const FXAA_FS = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D tSrc; uniform vec2 uTexel; in vec2 vUv; layout(location = 0) out vec4 o;
#ifdef SRGB_IN
float lu(vec3 c){ return dot(sqrt(c), vec3(0.299, 0.587, 0.114)); }
vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
#else
float lu(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 enc(vec3 c){ return c; }
#endif
vec3 tap(vec2 d){ return textureLod(tSrc, vUv + d, 0.0).rgb; }
void main(){
  vec3 cM = tap(vec2(0.0)), cNW = tap(vec2(-1.0, -1.0) * uTexel), cNE = tap(vec2(1.0, -1.0) * uTexel), cSW = tap(vec2(-1.0, 1.0) * uTexel), cSE = tap(vec2(1.0, 1.0) * uTexel);
  float lM = lu(cM), lNW = lu(cNW), lNE = lu(cNE), lSW = lu(cSW), lSE = lu(cSE);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.0312, lMax * 0.125)) { o = vec4(enc(cM), 1.0); return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125));
  dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 a = 0.5 * (tap(dir * (1.0 / 3.0 - 0.5)) + tap(dir * (2.0 / 3.0 - 0.5)));
  vec3 b = a * 0.5 + 0.25 * (tap(dir * -0.5) + tap(dir * 0.5));
  float lb = lu(b);
  o = vec4(enc(lb < lMin || lb > lMax ? a : b), 1.0);
}`;
