import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import MeshoptDecoder from '../vendor/meshopt_decoder.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';

const BASE = new URL('../models/', import.meta.url).href;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
const texs = new Map(), mats = new Map();
const tpl = new Map(), ready = new Map();
let manifestP = null, texOf = {};
export const clips = new Map();

function texture(name) {
  let t = texs.get(name);
  if (!t) {
    let done; const wait = new Promise(r => { done = r; });
    t = texLoader.load(BASE + 'tex/' + name, done, undefined, done); t.wait = wait;
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false;
    texs.set(name, t);
  }
  return t;
}
function material(name) {
  let m = mats.get(name);
  if (!m) { m = new THREE.MeshLambertMaterial({ map: texture(name) }); m.name = name; mats.set(name, m); }
  return m;
}
export const loadManifest = () => manifestP || (manifestP = fetch(BASE + 'manifest.json').then(r => r.json()).then(m => { texOf = m.textures; return m; }));

export async function loadModel(id) {
  let p = tpl.get(id);
  if (!p) {
    p = (async () => {
      await loadManifest();
      const g = await loader.loadAsync(BASE + id + '.glb');
      const tn = texOf[id], mat = tn ? material(tn) : new THREE.MeshLambertMaterial({ color: 0xcccccc });
      g.scene.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = !o.isSkinnedMesh; } });
      g.scene.userData.skinned = id.startsWith('hero/') || id.startsWith('enemy/');
      if (tn) await texture(tn).wait;
      return g.scene;
    })();
    tpl.set(id, p);
  }
  return p;
}
export async function preload(ids) {
  const list = [...new Set(ids)];
  const scenes = await Promise.all(list.map(loadModel));
  list.forEach((id, i) => ready.set(id, scenes[i]));
}
export function loadAnims() {
  return loader.loadAsync(BASE + 'anims.glb').then(g => { for (const c of g.animations) clips.set(c.name, c); return clips; });
}
export function inst(id) {
  const s = ready.get(id); if (!s) throw new Error('model chưa nạp: ' + id);
  return s.userData.skinned ? skClone(s) : s.clone();
}
export const template = id => ready.get(id);

/** Một InstancedMesh cho mỗi mesh của model (sàn, tường, đồ vật, đồng xu...). */
export function instanced(id, transforms, { colors, dynamic = false } = {}) {
  const s = ready.get(id); if (!s) throw new Error('model chưa nạp: ' + id);
  const g = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  s.updateMatrixWorld(true);
  s.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, Math.max(1, transforms.length));
    if (dynamic) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    transforms.forEach((t, i) => {
      e.set(0, t.ry || 0, 0); q.setFromEuler(e);
      v.set(t.x || 0, t.y || 0, t.z || 0); sc.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
      m4.compose(v, q, sc).multiply(o.matrixWorld); im.setMatrixAt(i, m4);
      if (colors) im.setColorAt(i, col.set(t.color ?? 0xffffff));
    });
    im.count = transforms.length;
    im.frustumCulled = false;
    g.add(im);
  });
  return g;
}

/** Nhân vật có xương: clone riêng + vật liệu riêng (để nháy trắng khi trúng) + mixer dùng clip chung. */
export function character(id, { tint, weapon, offhand } = {}) {
  const obj = inst(id);
  const mats2 = [];
  obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (tint != null) o.material.color.set(tint); mats2.push(o.material); } });
  const mixer = new THREE.AnimationMixer(obj);
  let cur = null, curName = '';
  const c = {
    obj, mixer, id, mats: mats2,
    flash(v) { for (const m of mats2) m.emissive.setRGB(v, v, v); },
    play(name, { fade = 0.12, once = false, speed = 1, clamp = true } = {}) {
      if (name === curName && !once) { if (cur) cur.timeScale = speed; return c; }
      const clip = clips.get(name); if (!clip) return c;
      const a = mixer.clipAction(clip);
      a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = clamp;
      if (cur && cur !== a) a.crossFadeFrom(cur, fade, false);
      a.play(); cur = a; curName = name; return c;
    },
    get anim() { return curName; },
  };
  const hand = (side, wid) => { const bone = obj.getObjectByName('handslot.' + side); if (bone && wid) { const w = inst('weapon/' + wid); w.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); bone.add(w); } };
  hand('r', weapon); hand('l', offhand);
  return c;
}
