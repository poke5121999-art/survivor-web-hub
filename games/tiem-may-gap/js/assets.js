import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import MeshoptDecoder from '../vendor/meshopt_decoder.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';

const BASE = new URL('../models/', import.meta.url).href;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
const mats = new Map();     // pack -> vật liệu chung (một colormap cho cả pack)
const texWait = new Map();  // pack -> Promise ảnh đã tải (để không hiện model đen)
const tpl = new Map();      // 'pack/name' -> Promise<Object3D>
let clipsP = null;
export const clips = new Map();
export const loadedIds = new Set();

export function packMaterial(pack) {
  let m = mats.get(pack);
  if (!m) {
    let done; texWait.set(pack, new Promise(r => { done = r; }));
    const t = texLoader.load(BASE + pack + '/colormap.png', done, undefined, done);
    t.colorSpace = THREE.SRGBColorSpace;
    // colormap là bảng màu ô vuông: lọc Nearest để mép ô không lem sang màu bên cạnh.
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    t.flipY = false;
    m = new THREE.MeshLambertMaterial({ map: t });
    m.name = 'pack-' + pack;
    mats.set(pack, m);
  }
  return m;
}

export function loadModel(id) {
  let p = tpl.get(id);
  if (!p) {
    const [pack, name] = id.split('/');
    p = loader.loadAsync(BASE + pack + '/' + name + '.glb').then(g => {
      const mat = packMaterial(pack);
      g.scene.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = !o.isSkinnedMesh; } });
      g.scene.userData.id = id;
      g.scene.userData.skinned = name.startsWith('character-');
      loadedIds.add(id);
      return g.scene;
    });
    tpl.set(id, p);
  }
  return p;
}

export const isLoaded = id => loadedIds.has(id);
export const loadMany = ids => Promise.all([...new Set(ids)].map(loadModel));

export function loadAnims() {
  if (!clipsP) clipsP = loader.loadAsync(BASE + 'anims.glb').then(g => { for (const c of g.animations) clips.set(c.name, c); return clips; });
  return clipsP;
}

// Model phải nạp xong trước (loadModel/loadMany); gọi trên model chưa nạp là lỗi lập trình.
export function inst(id) { return cloneLoaded(id); }

const ready = new Map(); // id -> Object3D đã nạp, để clone đồng bộ trong create()
function cloneLoaded(id) {
  const s = ready.get(id);
  if (!s) throw new Error('model chưa nạp: ' + id);
  return s.userData.skinned ? skClone(s) : s.clone();
}
export async function preload(ids) {
  const list = [...new Set(ids)];
  const scenes = await Promise.all(list.map(loadModel));
  await Promise.all(list.map(id => texWait.get(id.split('/')[0])));
  list.forEach((id, i) => ready.set(id, scenes[i]));
}
export const isReady = ids => ids.every(id => ready.has(id));

// Sàn/hàng rào lặp: một InstancedMesh cho mỗi mesh của model (1 draw call thay vì N).
export function instanced(id, transforms) {
  const s = ready.get(id);
  if (!s) throw new Error('model chưa nạp: ' + id);
  const g = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  s.updateMatrixWorld(true);
  s.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, transforms.length);
    transforms.forEach((t, i) => {
      e.set(0, t.ry || 0, 0); q.setFromEuler(e);
      v.set(t.x || 0, t.y || 0, t.z || 0); sc.setScalar(t.s || 1);
      m4.compose(v, q, sc).multiply(o.matrixWorld);
      im.setMatrixAt(i, m4);
    });
    im.computeBoundingSphere();
    g.add(im);
  });
  return g;
}

// Nhân vật: clone có skeleton riêng + mixer dùng clip chung từ anims.glb.
export function character(id) {
  const obj = cloneLoaded(id);
  const mixer = new THREE.AnimationMixer(obj);
  let cur = null, curName = '';
  const c = {
    obj, mixer, id,
    play(name, { fade = 0.12, once = false, speed = 1, clamp = true } = {}) {
      if (name === curName && !once) return c;
      const clip = clips.get(name);
      if (!clip) return c;
      const a = mixer.clipAction(clip);
      a.reset(); a.timeScale = speed;
      a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = clamp;
      if (cur && cur !== a) { a.crossFadeFrom(cur, fade, false); }
      a.play();
      cur = a; curName = name;
      return c;
    },
    get anim() { return curName; },
  };
  return c;
}

export function manifest() { return fetch(BASE + 'manifest.json').then(r => r.json()); }

export function template(id) { return ready.get(id); }
