// Rain (Addendum 12): one LineSegments draw of streaks that live in a box around the camera. The vertex shader moves
// and wraps every streak from uTime, so the CPU touches nothing per frame. Count by preset; hidden when dry, and
// faded out when the camera is under a roof or underground (uCave from sky light).
import * as THREE from '../../../vendor/three.module.min.js?v=20261212e';

export function makeRain(count) {
  const pos = new Float32Array(count * 2 * 3), seed = new Float32Array(count * 2), end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = Math.random() * 40 - 20, y = Math.random() * 30, z = Math.random() * 40 - 20, s = Math.random();
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], (i * 2 + k) * 3); seed[i * 2 + k] = s; end[i * 2 + k] = k; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmount: { value: 0 }, uWind: { value: new THREE.Vector2() }, uLight: { value: 1 } },
    vertexShader: `attribute float aSeed; attribute float aEnd; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind; uniform float uAmount; varying float vA;
      void main() {
        float speed = 16.0 + aSeed * 6.0;
        vec3 p = position; p.y = mod(p.y - uTime * speed, 30.0) - 12.0;
        p.xz += uWind * (p.y * 0.04);
        vec3 w = vec3(0.0, uCam.y + p.y, 0.0);
        w.x = uCam.x + mod(position.x - uCam.x + 20.0, 40.0) - 20.0 + uWind.x * (p.y * 0.04);
        w.z = uCam.z + mod(position.z - uCam.z + 20.0, 40.0) - 20.0 + uWind.y * (p.y * 0.04);
        w.y -= aEnd * 0.9; w.xz -= aEnd * uWind * 0.03;
        vA = step(aSeed, uAmount) * (0.35 + 0.4 * aSeed);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `uniform float uLight; varying float vA; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * uLight, vA); }`,
    transparent: true, depthWrite: false,
  });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.visible = false;
  return lines;
}
