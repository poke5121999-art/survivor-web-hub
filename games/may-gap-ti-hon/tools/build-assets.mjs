// Dựng model cho Máy Gắp Tí Hon từ 7 pack Kenney Mini (CC0) ở D:\kenney-ref.
// Chạy: cd games/may-gap-ti-hon/tools && npm install && node build-assets.mjs [thư-mục-kenney]
// Ra: ../models/<pack>/<tên>.glb (nén meshopt, không nhúng ảnh), ../models/<pack>/colormap.png,
//     ../models/anims.glb (36 clip dùng chung), ../models/manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, meshopt, getBounds, flatten, join } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2] || 'D:/kenney-ref';
const OUT = path.join(HERE, '..', 'models');
const PACKS = ['arcade', 'arena', 'characters', 'dungeon', 'forest', 'shop', 'skate'];
const ANIM_SRC = ['skate', 'character-skate-boy']; // bản duy nhất có đủ 36 clip (thêm 4 clip skate)

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR))
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// Bỏ animation phải dispose cả channel lẫn sampler rồi prune: chỉ dispose Animation thì
// accessor keyframe vẫn còn được sampler giữ, file gần như không nhỏ đi.
function stripAnimations(doc) {
  for (const a of doc.getRoot().listAnimations()) {
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
}

// Ảnh colormap tách ra file riêng theo pack; runtime gắn một vật liệu chung cho cả pack.
// Giữ TEXCOORD_0 (keepAttributes) vì prune sẽ xoá UV khi vật liệu không còn texture.
function stripTextures(doc) {
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
  for (const t of doc.getRoot().listTextures()) t.dispose();
}

// Model tĩnh: gộp mọi mesh con cùng vật liệu thành một (display-cans có 15 mesh = 15 draw call).
async function finish(doc, merge = false) {
  if (merge) await doc.transform(flatten(), join({ keepNamed: false }));
  await doc.transform(
    dedup(),
    resample(),
    prune({ keepAttributes: true, keepLeaves: true }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return io.writeBinary(doc);
}

const manifest = { generated: new Date().toISOString(), source: 'Kenney Mini packs (CC0)', models: [] };
let before = 0, after = 0;
fs.mkdirSync(OUT, { recursive: true });

for (const pack of PACKS) {
  const dir = path.join(SRC, `mini-${pack}`, 'Models', 'GLB format');
  const outDir = path.join(OUT, pack);
  fs.mkdirSync(outDir, { recursive: true });
  const cm = path.join(dir, 'Textures', 'colormap.png');
  fs.copyFileSync(cm, path.join(outDir, 'colormap.png'));
  before += fs.statSync(cm).size; after += fs.statSync(cm).size;
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.glb')).sort()) {
    const name = f.replace(/\.glb$/, '');
    const src = path.join(dir, f);
    before += fs.statSync(src).size;
    const doc = await io.read(src);
    const anims = doc.getRoot().listAnimations().map(a => a.getName());
    const bb = getBounds(doc.getRoot().listScenes()[0]);
    const r3 = a => a.map(v => +v.toFixed(3));
    const isChar = name.startsWith('character-');
    if (isChar && pack === ANIM_SRC[0] && name === ANIM_SRC[1]) {
      // anims.glb: chỉ giữ cây xương + clip, bỏ mesh/skin/vật liệu.
      const adoc = await io.read(src);
      const r = adoc.getRoot();
      for (const n of r.listNodes()) { n.setMesh(null); n.setSkin(null); }
      for (const m of r.listMeshes()) m.dispose();
      for (const s of r.listSkins()) s.dispose();
      stripTextures(adoc);
      for (const m of r.listMaterials()) m.dispose();
      const buf = await finish(adoc);
      fs.writeFileSync(path.join(OUT, 'anims.glb'), buf);
      after += buf.byteLength;
      manifest.anims = { file: 'anims.glb', bytes: buf.byteLength, clips: anims };
    }
    if (isChar) stripAnimations(doc);
    stripTextures(doc);
    const buf = await finish(doc, !isChar);
    fs.writeFileSync(path.join(outDir, f), buf);
    after += buf.byteLength;
    manifest.models.push({ pack, name, bytes: buf.byteLength, srcBytes: fs.statSync(src).size, min: r3(bb.min), max: r3(bb.max), anims: isChar ? 'shared' : anims.length ? anims : [] });
  }
}

manifest.total = { models: manifest.models.length, before, after };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`model: ${manifest.models.length}, clip dùng chung: ${manifest.anims ? manifest.anims.clips.length : 0}`);
console.log(`trước: ${kb(before)}  sau: ${kb(after)}  (${(100 * after / before).toFixed(1)}%)`);
