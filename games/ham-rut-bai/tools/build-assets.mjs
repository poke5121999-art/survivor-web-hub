// Dựng model cho Hầm Rút Bài từ KayKit (CC0): Character Pack Adventures, Skeletons, Dungeon Remastered.
// Chạy: cd games/ham-rut-bai/tools && npm install && node build-assets.mjs [thư-mục-kaykit]
// Ra: ../models/{hero,enemy,dungeon,weapon}/*.glb (nén meshopt, không nhúng ảnh), ../models/tex/*.png,
//     ../models/anims.glb (clip dùng chung, cùng bộ xương 41 xương ở cả hai pack nhân vật), ../models/manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, meshopt, flatten, join, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2] || 'D:/kaykit-ref';
const OUT = path.join(HERE, '..', 'models');
const first = (dir) => fs.readdirSync(dir).map(n => path.join(dir, n))[0];
const ADV = path.join(first(path.join(SRC, 'adv')), 'addons/kaykit_character_pack_adventures');
const SKL = path.join(first(path.join(SRC, 'skel')), 'addons/kaykit_character_pack_skeletons');
const DUN = path.join(first(path.join(SRC, 'dungeon')), 'addons/kaykit_dungeon_remastered/Assets/gltf');

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// Bbảng màu của từng pack là một ảnh nhỏ. Tách ra file riêng, đặt tên theo băm nội dung để dùng chung.
const texOut = path.join(OUT, 'tex'); fs.mkdirSync(texOut, { recursive: true });
function extractTexture(doc, label) {
  const t = doc.getRoot().listTextures()[0];
  if (!t) return null;
  const img = Buffer.from(t.getImage());
  const h = crypto.createHash('sha1').update(img).digest('hex').slice(0, 8);
  const name = `${label}-${h}.png`;
  fs.writeFileSync(path.join(texOut, name), img);
  return name;
}
function stripTextures(doc) {
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
  for (const t of doc.getRoot().listTextures()) t.dispose();
}
function stripAnimations(doc) {
  for (const a of doc.getRoot().listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
}
async function finish(doc, merge = false) {
  if (merge) await doc.transform(flatten(), join({ keepNamed: false }));
  await doc.transform(dedup(), resample(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return io.writeBinary(doc);
}
const manifest = { generated: new Date().toISOString(), source: 'KayKit Character Pack Adventures 1.0, Skeletons 1.0, Dungeon Remastered 1.0 (CC0)', models: [], textures: {} };
let before = 0, after = 0;
function put(sub, name, buf, doc, srcFile, extra = {}) {
  fs.mkdirSync(path.join(OUT, sub), { recursive: true });
  fs.writeFileSync(path.join(OUT, sub, name + '.glb'), buf);
  after += buf.byteLength;
  const bb = doc ? getBounds(doc.getRoot().listScenes()[0]) : null;
  manifest.models.push({ id: sub + '/' + name, bytes: buf.byteLength, src: srcFile ? fs.statSync(srcFile).size : 0, min: bb ? bb.min.map(v => +v.toFixed(3)) : null, max: bb ? bb.max.map(v => +v.toFixed(3)) : null, ...extra });
}
const sz = (f) => { before += fs.statSync(f).size; return f; };

// gltf-transform join() không gộp mesh có skin. Gộp tay: nối attribute + index của mọi mảnh da cùng skin/vật liệu vào một primitive.
function mergeSkinned(doc) {
  // Mắt phát sáng (vật liệu Glow, không ảnh) bỏ đi: giữ lại là thêm 1 draw call cho mỗi con quái.
  for (const n of doc.getRoot().listNodes()) if (n.getMesh() && n.getSkin() && /Eyes$/.test(n.getName())) { n.setMesh(null); n.setSkin(null); n.dispose(); }
  const nodes = doc.getRoot().listNodes().filter(n => n.getMesh() && n.getSkin());
  if (nodes.length < 2) return;
  const skin = nodes[0].getSkin();
  const prims = nodes.map(n => { if (n.getSkin() !== skin) throw new Error('khác skin'); const ps = n.getMesh().listPrimitives(); if (ps.length !== 1) throw new Error('nhiều primitive'); return ps[0]; });
  const mat = prims[0].getMaterial();
  if (prims.some(p => p.getMaterial() !== mat)) throw new Error('khác vật liệu');
  const sems = prims[0].listSemantics().filter(s => prims.every(p => p.getAttribute(s)));
  const merged = doc.createPrimitive().setMaterial(mat);
  let vtx = 0; const idx = [];
  const cols = {}; sems.forEach(s => { cols[s] = []; });
  for (const p of prims) {
    const n = p.getAttribute('POSITION').getCount();
    for (const s of sems) { const a = p.getAttribute(s); cols[s].push(a.getArray()); }
    const ia = p.getIndices().getArray(); for (let i = 0; i < ia.length; i++) idx.push(ia[i] + vtx);
    vtx += n;
  }
  const buffer = doc.getRoot().listBuffers()[0];
  for (const s of sems) {
    const src = prims[0].getAttribute(s); const T = src.getArray().constructor;
    const total = cols[s].reduce((a, c) => a + c.length, 0); const arr = new T(total); let o = 0;
    for (const c of cols[s]) { arr.set(c, o); o += c.length; }
    merged.setAttribute(s, doc.createAccessor().setType(src.getType()).setArray(arr).setNormalized(src.getNormalized()).setBuffer(buffer));
  }
  merged.setIndices(doc.createAccessor().setType('SCALAR').setArray(vtx > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)).setBuffer(buffer));
  const mesh = doc.createMesh('merged').addPrimitive(merged);
  nodes[0].setMesh(mesh);
  for (const n of nodes.slice(1)) { n.setMesh(null); n.setSkin(null); n.dispose(); }
}

// Nhân vật: giữ phần da (skin) + các món gắn tay/đầu được liệt kê, bỏ mọi thứ khác (khiên/vũ khí thừa là draw call phí).
async function character(sub, file, keep) {
  const doc = await io.read(sz(file));
  for (const n of doc.getRoot().listNodes()) {
    if (n.getMesh() && !n.getSkin() && !keep.includes(n.getName())) { n.setMesh(null); }
  }
  for (const m of doc.getRoot().listMeshes()) if (!m.listParents().some(p => p.propertyType === 'Node')) m.dispose();
  const tex = extractTexture(doc, sub);
  stripAnimations(doc); stripTextures(doc);
  // join gộp các mảnh da cùng một skin thành một mesh: nhân vật còn ~1 draw call da thay vì 6–9.
  mergeSkinned(doc);
  const buf = await finish(doc);
  const name = path.basename(file, '.glb');
  const tris = doc.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0), 0);
  put(sub, name, buf, doc, file, { tex, tris, meshNodes: doc.getRoot().listNodes().filter(n => n.getMesh()).length });
  manifest.textures[sub + '/' + name] = tex;
}

const HEROES = path.join(ADV, 'Characters/gltf');
await character('hero', path.join(HEROES, 'Rogue.glb'), ['1H_Crossbow']);
await character('hero', path.join(HEROES, 'Rogue_Hooded.glb'), ['2H_Crossbow']);
await character('hero', path.join(HEROES, 'Mage.glb'), ['2H_Staff', 'Mage_Hat']);
await character('hero', path.join(HEROES, 'Knight.glb'), ['1H_Sword', 'Round_Shield', 'Knight_Helmet']);
await character('hero', path.join(HEROES, 'Barbarian.glb'), ['1H_Axe', 'Barbarian_Round_Shield', 'Barbarian_Hat']);
const EN = path.join(SKL, 'Characters/gltf');
await character('enemy', path.join(EN, 'Skeleton_Minion.glb'), []);
await character('enemy', path.join(EN, 'Skeleton_Warrior.glb'), ['Skeleton_Warrior_Helmet']);
await character('enemy', path.join(EN, 'Skeleton_Rogue.glb'), ['Skeleton_Rogue_Hood']);
await character('enemy', path.join(EN, 'Skeleton_Mage.glb'), ['Skeleton_Mage_Hat']);

// Clip dùng chung: lấy từ Skeleton_Warrior (95 clip, bao trùm 76 clip của pack Adventures; cùng 41 xương).
const KEEP_CLIPS = ['Idle', 'Idle_Combat', 'Running_A', 'Running_B', 'Running_C', 'Walking_A', 'Walking_D_Skeletons', '1H_Melee_Attack_Chop',
  '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Stab', '2H_Melee_Attack_Spin', '1H_Ranged_Shoot', '1H_Ranged_Shooting', '2H_Ranged_Shoot', '2H_Ranged_Shooting',
  'Spellcast_Shoot', 'Spellcast_Summon', 'Spellcast_Raise', 'Hit_A', 'Hit_B', 'Death_A', 'Death_B', 'Death_C_Skeletons', 'Spawn_Ground', 'Spawn_Ground_Skeletons',
  'Skeletons_Awaken_Standing', 'Taunt', 'Cheer', 'Dodge_Forward', 'Interact', 'PickUp', 'Throw', 'Block', 'Jump_Full_Short'];
{
  const f = path.join(EN, 'Skeleton_Warrior.glb');
  const doc = await io.read(f);
  const r = doc.getRoot();
  const have = new Set(r.listAnimations().map(a => a.getName()));
  const miss = KEEP_CLIPS.filter(c => !have.has(c));
  if (miss.length) throw new Error('thiếu clip: ' + miss.join(', '));
  for (const a of r.listAnimations()) if (!KEEP_CLIPS.includes(a.getName())) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  for (const n of r.listNodes()) { n.setMesh(null); n.setSkin(null); }
  for (const m of r.listMeshes()) m.dispose();
  for (const s of r.listSkins()) s.dispose();
  stripTextures(doc);
  for (const m of r.listMaterials()) m.dispose();
  const buf = await finish(doc);
  fs.writeFileSync(path.join(OUT, 'anims.glb'), buf); after += buf.byteLength;
  manifest.anims = { file: 'anims.glb', bytes: buf.byteLength, clips: r.listAnimations().map(a => a.getName()) };
}

// Vật tĩnh. Mỗi pack một vật liệu chung ở runtime.
async function statics(sub, dir, list, suffix = '.gltf.glb') {
  for (const n of list) {
    let f = path.join(dir, n + suffix); if (!fs.existsSync(f)) f = path.join(dir, n + '.glb');
    if (!fs.existsSync(f)) f = path.join(dir, n + '.gltf');
    if (!fs.existsSync(f)) throw new Error('không thấy ' + n);
    const doc = await io.read(sz(f));
    const tex = extractTexture(doc, sub);
    stripAnimations(doc); stripTextures(doc);
    const buf = await finish(doc, true);
    put(sub, n, buf, doc, f, { tex, tris: doc.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + p.getIndices().getCount() / 3, 0), 0) });
    manifest.textures[sub + '/' + n] = tex;
  }
}
await statics('dungeon', DUN, ['floor_tile_large', 'floor_tile_large_rocks', 'wall', 'wall_corner', 'wall_doorway', 'wall_archedwindow_gated', 'wall_gated', 'wall_cracked', 'pillar', 'pillar_decorated', 'column', 'torch_lit', 'torch_mounted',
  'barrel_small', 'barrel_large', 'crates_stacked', 'box_large', 'box_small', 'keg', 'chest', 'chest_gold', 'coin', 'coin_stack_small', 'coin_stack_medium', 'coin_stack_large', 'banner_red', 'banner_shield_red', 'banner_thin_blue', 'key', 'bottle_A_green', 'bottle_A_brown', 'bottle_B_green', 'rubble_large',
  'floor_tile_big_spikes', 'barrier', 'barrier_corner', 'candle_triple', 'sword_shield_gold', 'table_long', 'stairs']);
const AD = path.join(ADV, 'Assets/gltf');
await statics('weapon', AD, ['arrow', 'arrow_bundle', 'dagger', 'sword_2handed_color', 'axe_2handed', 'quiver', 'crossbow_1handed', 'wand', 'staff', 'spellbook_open', 'mug_full', 'smokebomb', 'shield_spikes_color', 'sword_1handed', 'shield_badge_color', 'spellbook_closed', 'bottle_A_labeled_green' ].filter(n => fs.existsSync(path.join(AD, n + '.gltf'))), '.gltf');
const SA = path.join(SKL, 'Assets/gltf');
await statics('weapon', SA, ['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Staff', 'Skeleton_Shield_Small_A', 'Skeleton_Shield_Large_A', 'Skeleton_Arrow'], '.gltf');
const missing = ['bottle_A_labeled_green'].filter(n => !fs.existsSync(path.join(AD, n + '.gltf')));

manifest.total = { models: manifest.models.length, before, after };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`model: ${manifest.models.length}, clip: ${manifest.anims.clips.length}, ảnh: ${new Set(Object.values(manifest.textures)).size}`);
console.log(`trước: ${kb(before)}  sau: ${kb(after)}  (${(100 * after / before).toFixed(1)}%)`);
for (const m of manifest.models.filter(m => m.meshNodes !== undefined)) console.log(' ', m.id, 'meshNode', m.meshNodes, 'tris', m.tris, kb(m.bytes));
