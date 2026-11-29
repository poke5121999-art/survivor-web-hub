// Shared GLTFLoader with the meshopt decoder (art glbs are packed with EXT_meshopt_compression + KHR_mesh_quantization
// by tools/packglb.mjs). flattenNodes(): the scene-slice glbs are a geometry library whose node transforms are unused
// (scene.json carries the Unity matrices), but quantization puts a dequantize transform on each node: bake it back into
// float geometry so code that reads attribute arrays (world bake, lighting, colliders) sees metres again.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import MeshoptDecoder from '../../vendor/meshopt_decoder.js';

export function gltfLoader() { return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); }

function toFloat(a) {
  if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized) return a;
  const n = a.count, s = a.itemSize, out = new Float32Array(n * s);
  const get = [a.getX, a.getY, a.getZ, a.getW].map(f => f.bind(a));   // three r160: no getComponent; these denormalize
  for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[i * s + k] = get[k](i);
  return new THREE.BufferAttribute(out, s);
}

export function flattenNodes(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), I = new THREE.Matrix4(), list = [], uses = new Map();
  root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) { list.push([o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); uses.set(o.geometry, (uses.get(o.geometry) || 0) + 1); } });
  // all matrices are read before any node is reset (a multi-primitive mesh keeps its transform on the parent Group)
  for (const [o, m] of list) {
    const g = uses.get(o.geometry) > 1 ? o.geometry.clone() : o.geometry; o.geometry = g;
    for (const k of Object.keys(g.attributes)) g.setAttribute(k, toFloat(g.attributes[k]));
    if (!m.equals(I)) g.applyMatrix4(m);
  }
  root.traverse((o) => { if (o !== root && !o.isSkinnedMesh && !o.isBone) { o.matrix.identity(); o.matrix.decompose(o.position, o.quaternion, o.scale); } });
  root.updateMatrixWorld(true);
}

// Memoised fetches: boot calls prefetch() for every startup glb/json at once, the loaders later take the same promise,
// so the downloads run in parallel instead of one after another.
const bufs = new Map(), jsons = new Map();
const ok = (url) => (r) => { if (!r.ok) throw new Error(`art fetch failed: ${url} (${r.status})`); return r; };
export function fetchBuf(url) { if (!bufs.has(url)) bufs.set(url, fetch(url).then(ok(url)).then(r => r.arrayBuffer())); return bufs.get(url); }
export function fetchJSON(url) { if (!jsons.has(url)) jsons.set(url, fetch(url).then(ok(url)).then(r => r.json())); return jsons.get(url); }
export async function loadGLB(url) { const b = await fetchBuf(url); return gltfLoader().parseAsync(b, url.replace(/[^/]*$/, '')); }
