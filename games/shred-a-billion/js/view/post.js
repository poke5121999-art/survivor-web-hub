// Final pass approximating the game's URP GlobalVolumeProfile (sharedassets0):
// ColorAdjustments postExposure +0.35 EV, saturation +10; Tonemapping mode 1 = Unity "Neutral";
// WhiteBalance temperature +9; SplitToning shadows (0.49,0.49,0.53) highlights (0.51,0.5,0.49) balance 0;
// Vignette intensity 0.18 smoothness 0.45 color (0.07,0.06,0.07) (0.34 / 0.5 / (0.06,0.04,0.08) is MainMenu/Look, weight 0 in play); Bloom threshold 0.95 intensity 0.8 scatter 0.65 (cheap version).
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene; uniform sampler2D tBloom;
uniform float uExposure, uSat, uVig, uVigSmooth, uBloom; uniform vec3 uVigColor; uniform vec2 uAspect;
uniform mat3 uWB; uniform vec3 uSplitS, uSplitH; uniform float uSplitBal;
vec3 softLight(vec3 b, vec3 l){ vec3 r1 = 2.0*b*l + b*b*(1.0-2.0*l); vec3 r2 = sqrt(b)*(2.0*l-1.0) + 2.0*b*(1.0-l); vec3 t = step(0.5, l); return r2*t + (1.0-t)*r1; }
vec3 nc(vec3 x){ const float a=0.2,b=0.29,c=0.24,d=0.272,e=0.02,f=0.3; return ((x*(a*x+c*b)+d*e)/(x*(a*x+b)+d*f))-e/f; }
vec3 neutral(vec3 x){ vec3 ws = vec3(1.0)/nc(vec3(5.3)); return nc(x*ws)*ws; }
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(vec3(0.0031308), c)); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb * uExposure;
  c += texture2D(tBloom, vUv).rgb * uBloom;
#if __VERSION__ >= 300
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
#endif
  vec2 vd = abs(vUv - 0.5) * uVig * 3.0;                           // URP Vignette (UberPost, not rounded): before grading, multiplies
  c *= mix(uVigColor, vec3(1.0), pow(clamp(1.0 - dot(vd, vd), 0.0, 1.0), uVigSmooth * 5.0));
  c = max(vec3(0.0), uWB * c);                                     // WhiteBalance (LMS), URP LutBuilderHdr order
  vec3 g = pow(c, vec3(1.0/2.2));                                   // SplitToning, in gamma space as URP does
  float sl = clamp(dot(clamp(g, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722)) + uSplitBal, 0.0, 1.0);
  g = softLight(g, mix(vec3(0.5), uSplitS, 1.0 - sl)); g = softLight(g, mix(vec3(0.5), uSplitH, sl));
  c = pow(max(g, vec3(0.0)), vec3(2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(vec3(0.0), mix(vec3(l), c, uSat));
  c = neutral(c);
  gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
}`;
const BRIGHT = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform float uTh, uExposure;
void main(){ vec3 c = texture2D(t, vUv).rgb * uExposure;
#if __VERSION__ >= 300
 if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);   // one bad scene pixel must not become a bloom-sized black block
#endif
 float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * max(0.0, l - uTh) / max(l, 1e-4), 1.0); }`;
const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 uDir;
void main(){ vec3 s = texture2D(t, vUv).rgb * 0.227027;
 s += (texture2D(t, vUv + uDir*1.3846).rgb + texture2D(t, vUv - uDir*1.3846).rgb) * 0.3162162;
 s += (texture2D(t, vUv + uDir*3.2308).rgb + texture2D(t, vUv - uDir*3.2308).rgb) * 0.0702703; gl_FragColor = vec4(s, 1.0); }`;

// WhiteBalance (URP ColorUtils.ColorBalanceToLMSCoeffs + Color.hlsl LIN_2_LMS / LMS_2_LIN) as one linear-RGB matrix
export function whiteBalance(temperature, tint) {
  const t1 = temperature / 65, t2 = tint / 65, x = 0.31271 - t1 * (t1 < 0 ? 0.1 : 0.05), y = 2.87 * x - 3 * x * x - 0.27509507 + t2 * 0.05;
  const X = x / y, Y = 1, Z = (1 - x - y) / y;
  const lms = [0.7328 * X + 0.4296 * Y - 0.1624 * Z, -0.7036 * X + 1.6975 * Y + 0.0061 * Z, 0.0030 * X + 0.0136 * Y + 0.9834 * Z];
  const w = [0.949237 / lms[0], 1.03542 / lms[1], 1.08728 / lms[2]];
  const A = new THREE.Matrix3().set(3.90405e-1, 5.49941e-1, 8.92632e-3, 7.08416e-2, 9.63172e-1, 1.35775e-3, 2.31082e-2, 1.28021e-1, 9.36245e-1);
  const B = new THREE.Matrix3().set(2.85847, -1.62879, -2.48910e-2, -2.10182e-1, 1.15820, 3.24281e-4, -4.18120e-2, -1.18169e-1, 1.06867);
  return B.multiply(new THREE.Matrix3().set(w[0], 0, 0, 0, w[1], 0, 0, 0, w[2])).multiply(A);
}

export class Post {
  constructor(renderer, { bloom = true } = {}) {
    this.r = renderer;
    this.bloomOn = bloom;
    const type = renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
    this.b1 = new THREE.WebGLRenderTarget(4, 4, { type });
    this.b2 = new THREE.WebGLRenderTarget(4, 4, { type });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = (fs, uniforms) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
      const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return { s, m }; };
    this.final = quad(FS, { tScene: { value: this.rt.texture }, tBloom: { value: this.b1.texture }, uExposure: { value: Math.pow(2, 0.35) },
      uSat: { value: 1.1 }, uVig: { value: 0.18 }, uVigSmooth: { value: 0.45 }, uVigColor: { value: new THREE.Vector3(0.07, 0.06, 0.07) },
      uBloom: { value: bloom ? 0.8 * 0.35 : 0 }, uAspect: { value: new THREE.Vector2(1, 1) },
      uWB: { value: whiteBalance(9, 0) }, uSplitS: { value: new THREE.Vector3(0.49, 0.49, 0.53) }, uSplitH: { value: new THREE.Vector3(0.51, 0.5, 0.49) }, uSplitBal: { value: 0 } });
    this.bright = quad(BRIGHT, { t: { value: this.rt.texture }, uTh: { value: 0.95 }, uExposure: { value: Math.pow(2, 0.35) } });
    this.blur = quad(BLUR, { t: { value: null }, uDir: { value: new THREE.Vector2() } });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // we encode in the final shader
    renderer.toneMapping = THREE.NoToneMapping;
  }
  setSize(w, h) {
    this.rt.setSize(w, h);
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh);
    this.bw = bw; this.bh = bh;
    const a = w / h; this.final.m.uniforms.uAspect.value.set(a > 1 ? 1 : a, a > 1 ? 1 / a : 1);
  }
  // Bug 13 (drop 10): a still (the mugshot) through the same grade as the live frame (exposure, saturation, white
  // balance, split toning, vignette, sRGB encode in the final shader; no bloom). Returns w x h RGBA rows bottom-up.
  capture(scene, camera, w, h) {
    const r = this.r, type = this.rt.texture.type;
    const src = new THREE.WebGLRenderTarget(w, h, { type, samples: r.capabilities.isWebGL2 ? 4 : 0 }), dst = new THREE.WebGLRenderTarget(w, h);
    const u = this.final.m.uniforms, keep = [u.tScene.value, u.uBloom.value, u.uAspect.value.clone()], prev = r.getRenderTarget();
    r.setRenderTarget(src); r.render(scene, camera);
    u.tScene.value = src.texture; u.uBloom.value = 0; const a = w / h; u.uAspect.value.set(a > 1 ? 1 : a, a > 1 ? 1 / a : 1);
    r.setRenderTarget(dst); r.render(this.final.s, this.cam);
    const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(dst, 0, 0, w, h, px);
    u.tScene.value = keep[0]; u.uBloom.value = keep[1]; u.uAspect.value.copy(keep[2]); r.setRenderTarget(prev);
    src.dispose(); dst.dispose();
    return px;
  }
  // overlay: {scene, camera} drawn after a depth clear (first-person viewmodel never clips into walls)
  render(scene, camera, overlay) {
    const r = this.r;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    if (overlay) { const ac = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(overlay.scene, overlay.camera); r.autoClear = ac; }
    if (this.bloomOn) {
      r.setRenderTarget(this.b1); r.render(this.bright.s, this.cam);
      for (let i = 0; i < 2; i++) {
        this.blur.m.uniforms.t.value = this.b1.texture; this.blur.m.uniforms.uDir.value.set(1.5 / this.bw, 0);
        r.setRenderTarget(this.b2); r.render(this.blur.s, this.cam);
        this.blur.m.uniforms.t.value = this.b2.texture; this.blur.m.uniforms.uDir.value.set(0, 1.5 / this.bh);
        r.setRenderTarget(this.b1); r.render(this.blur.s, this.cam);
      }
    }
    r.setRenderTarget(null); r.render(this.final.s, this.cam);
  }
}
