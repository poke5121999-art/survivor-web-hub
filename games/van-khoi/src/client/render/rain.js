// Rain (Addendum 12): one LineSegments draw of streaks in three depth layers around the camera: near (short box, long
// bright streaks), middle, far (wide box, short faint streaks). The vertex shader moves and wraps every streak from
// uTime, so the CPU touches nothing per frame. Edges of each box fade so streaks never pop at the wrap. Count by preset;
// hidden when dry, and faded out when the camera is under a roof or underground (uCave from sky light).
import * as THREE from '../../../vendor/three.module.min.js?v=20261223a';

export const RAIN_LAYERS = [0.2, 0.35, 0.45];   // share of the streaks in each layer
export function makeRain(count) {
  const pos = new Float32Array(count * 2 * 3), seed = new Float32Array(count * 2), end = new Float32Array(count * 2), lay = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random(), s = Math.random(), f = i / count, l = f < RAIN_LAYERS[0] ? 0 : f < RAIN_LAYERS[0] + RAIN_LAYERS[1] ? 1 : 2;
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); seed[i * 2 + k] = s; end[i * 2 + k] = k; lay[i * 2 + k] = l; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1)); g.setAttribute('aLay', new THREE.BufferAttribute(lay, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmount: { value: 0 }, uWind: { value: new THREE.Vector2() }, uLight: { value: 1 } },
    vertexShader: `attribute float aSeed; attribute float aEnd; attribute float aLay; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind; uniform float uAmount; varying float vA;
      void main() {
        float B = 14.0 * exp2(aLay), H = B * 0.75;                 // box 14 / 28 / 56 m
        float speed = 16.0 + aSeed * 6.0 + aLay * 2.0;
        float y = mod(position.y * H - uTime * speed, H);
        float sw = y * 0.04;
        vec3 w;
        w.x = uCam.x + mod(position.x * B - uCam.x + B * 0.5, B) - B * 0.5 + uWind.x * sw;
        w.z = uCam.z + mod(position.z * B - uCam.z + B * 0.5, B) - B * 0.5 + uWind.y * sw;
        w.y = uCam.y + y - H * 0.4;
        float len = 1.6 - 0.35 * aLay;
        w.y -= aEnd * len; w.xz -= aEnd * uWind * 0.03 * len;
        vec3 o = w - uCam;
        float edge = max(max(abs(o.x), abs(o.z)) / (B * 0.5), abs(o.y + H * 0.1) / (H * 0.5));
        vA = step(aSeed, uAmount) * (0.62 - 0.14 * aLay) * (0.45 + 0.55 * aSeed) * (1.0 - smoothstep(0.7, 1.0, edge));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `uniform float uLight; varying float vA; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * uLight, vA); }`,
    transparent: true, depthWrite: false,
  });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.visible = false;
  return lines;
}
