// M2 client: bag, crafting, chests and furnaces, equipment panel, health/hunger/air, death and respawn, wallet,
// creatures (render + LMB attack), ground drops with rarity rings, light pillars and labels (Addendum 13),
// magnet pickup of coins (Addendum 14). The server is authoritative; this module only shows state and sends clicks.
import { lockPointer } from './pointer.js?v=20261223a';
import { hcHp, hcCombat } from './hud-compact.js?v=20261223a';
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { entLight, entLit } from './entlight.js?v=20261223a';
import { BLOCKS, ID, KIND } from '../shared/blocks.js?v=20261223a';
import { ITEMS, ITEM, SLOTS, SLOT_VI, TIERS, RECIPES, SMELT, FUEL, TAGS, digTime, dropsOf, itemName } from '../shared/data/items.js?v=20261223a';
import { PROCESS } from '../shared/data/machines.js?v=20261223a';
import { blueprintSummary } from '../shared/blueprint.js?v=20261223a';
import { buildBook, BOOK_NOTES } from '../shared/book.js?v=20261223a';
import { RARITY, STAT_VI } from '../shared/inventory.js?v=20261223a';
import { FAUNA, ELITE, MODS } from '../shared/data/fauna.js?v=20261223a';
import { BOSSES } from '../shared/data/bosses.js?v=20261223a';
import { blockIcon } from './hud.js?v=20261223a';
import { createCreature, SPECIES } from './creatures.js?v=20261223a';
import { NpcView } from './npcs-view.js?v=20261223a';
import { DamageNumbers } from './dmgnum.js?v=20261223a';   // R-16: floating damage numbers
import { drawM6Icon } from './m6-icons.js?v=20261223a';   // M6: Thước Ray, Xe Goòng, Bè Tre
import { M5Gear, drawM5Icon, tipExtra, m5Toast, anvilHtml, whoOf } from './m5-gear-ui.js?v=20261223a';
import { stackName } from '../shared/enhance.js?v=20261223a';
import { UI } from './ui-scale.js?v=20261223a';   // R-14: panels zoom by --ui
import { FaunaView } from './fauna-view.js?v=20261223a';
import { DropBatch } from './drop-batch.js?v=20261223a';   // M8 polish: dropped items instanced
import { drawM8Icon } from './gun-icons.js?v=20261223a';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const BOOK_GRP = { block: 'Khối', mat: 'Vật liệu', tool: 'Công cụ', gear: 'Trang bị', food: 'Thức ăn', mach: 'Máy' };
const BOOK_MACH = new Set(['washer', 'oil_well', 'refinery', 'cog_small', 'cog_large', 'windmill', 'sail', 'steam_engine', 'boiler', 'combustion_engine', 'belt', 'arm', 'crusher', 'press', 'mixer', 'smelter', 'funnel', 'splitter', 'depot', 'blueprint_table', 'shaft', 'waterwheel', 'gear_plate', 'gear_tooth', 'gear_face', 'spoke']);
const INTERACT = new Set([ID.crafting_table, ID.chest, ID.furnace, ID.bed, ID.da_dan_duong, ID.barometer]);

// ---- item icons: blocks use the block renderer; other items are drawn from their kind ---------------------------
// material tints for items drawn by the generic shapes below (ACCEPT/M8 sheet: 79 items all fell to one lavender square)
const MAT_COL = { gunpowder: '#3a3a40', sulfur_dust: '#e0c832', iron_dust: '#9aa0a8', copper_dust: '#c87437', tin_dust: '#c2ccd4', coal_dust: '#2b2826', iron_dust_w: '#b8bec6', copper_dust_w: '#e09a60', tin_dust_w: '#dde4ea',
  iron_plate: '#b8bec6', copper_plate: '#d07a44', brass_plate: '#d9b25a', steel_plate: '#8e98a4', steel_ingot: '#a7b0bb', bronze_ingot: '#b87a3a', silver_ingot: '#e6eaf0', fuel_oil: '#7a5a1a', crude_oil: '#1e1a16', lime: '#eeeadc',
  dye_red: '#c8382a', dye_yellow: '#e8c030', dye_blue: '#3a6ad0', dye_jade: '#3fae7a', dye_black: '#2a2a2e', horn: '#d8ccb0', goat_horn: '#c8b890', tusk: '#efe6d2', glow_spores: '#8ae0c0', ember_fur: '#d0602a', crab_shell: '#c8563a',
  venison: '#b8463a', cooked_venison: '#8a4a2a', blueprint: '#3a6ab0', ghost_wick: '#b8d8f0', travel_charm: '#d9b25a', living_sap_core: '#5ac06a', heartwood: '#8a5a32', live_steel_scale: '#7ab0c0', rough_drill_bit: '#8e939c',
  elite_essence: '#c070e0', coal_heart_core: '#e0602a', core_shard: '#8ab8ff', rust_gear: '#a0522d', ore_bait: '#c9a27c', xt_pigment: '#d0402a', xt_amphora: '#c0703a', loi_neo_hong: '#9a8a7a', loi_neo_bao: '#5aa8ff' };
const matCol = it => { let h = 2166136261; for (const ch of String(it && it.key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return `hsl(${(h >>> 0) % 360},38%,${52 + ((h >>> 9) % 14)}%)`; };
const iconCache = new Map(), iconCv = new Map();
// the pixels of a non-block item's icon at 16 px (the held-item sprite extrudes these), or null for blocks
export function itemIconPixels(id) {
  if (id === 'xu') id = -1;
  if (id >= 0 && id < 1000) return null;
  itemIcon(id, 16); const cv = iconCv.get(id + ':16'); if (!cv) return null;
  return { w: 16, h: 16, data: cv.getContext('2d').getImageData(0, 0, 16, 16).data };
}
export function itemIcon(id, size = 48) {
  if (id === 'xu') id = -1;
  if (id >= 0 && id < 1000 && !(ITEMS[id] && (ITEMS[id].key === 'rail_sw' || ITEMS[id].key === 'ship_counter'))) return blockIcon(id, size);   // W-5.4: these two have pixel icons (m6-icons.js): a rail block draws as a flat slab
  const k = id + ':' + size; if (iconCache.has(k)) return iconCache.get(k);
  const c = document.createElement('canvas'); if (size === 16) iconCv.set(k, c); c.width = c.height = size; const g = c.getContext('2d'), s = size / 16, it = ITEMS[id];
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * s, y * s, w * s, h * s); };
  if (id === -1) { px(4, 4, 8, 8, '#d9b25a'); px(5, 5, 6, 6, '#f0d890'); px(7, 6, 2, 4, '#a8832e'); }
  else if (it && drawM8Icon(it, g, px, s)) { /* M8: guns, attachments, ammunition, explosives */ }
  else if (it && drawM6Icon(it, g, px, s)) { /* M6 */ }
  else if (it && drawM5Icon(it, g, px, s)) { /* M5: billets, powder, seal stone, crossbow, bolt, steam canister */ }
  else if (it && it.tool) {
    const head = ['#9b6a3c', '#8e939c', '#c87437', '#c9cfd6'][it.tool.tier], t = it.tool.type;
    for (let i = 0; i < 9; i++) px(3 + i, 12 - i, 2, 2, '#6b4423');
    if (t === 'pick') { for (let i = 0; i < 10; i++) px(3 + i, 2 + Math.abs(i - 5) * 0.5, 2, 2, head); }
    else if (t === 'axe') { px(9, 1, 5, 6, head); px(8, 2, 2, 4, head); }
    else if (t === 'shovel') { px(10, 1, 5, 5, head); }
    else if (t === 'hoe') { px(8, 2, 7, 2, head); px(13, 2, 2, 4, head); }
    else if (t === 'sword') { g.clearRect(0, 0, size, size); for (let i = 0; i < 10; i++) px(5 + i, 10 - i, 2, 2, head); px(3, 11, 4, 2, '#c9a24a'); px(2, 13, 2, 2, '#6b4423'); }
  } else if (it && it.gear) {
    const set = { leather: '#7a4a2a', copper: '#b8683a', iron: '#8a929c', steel: '#a7b0bb' }[it.gear.set] || (it.named ? '#' + it.named.colors[0].toString(16).padStart(6, '0') : '#7d6a9a'), gem = it.named ? it.named.aura.color : null, sl = it.gear.slot;
    if (sl === 'head') { px(3, 4, 10, 6, set); px(2, 9, 12, 2, set); }
    else if (sl === 'chest') { px(3, 3, 10, 11, set); px(1, 3, 3, 6, set); px(12, 3, 3, 6, set); px(6, 3, 4, 2, '#00000055'); }
    else if (sl === 'legs') { px(4, 2, 8, 4, set); px(4, 6, 3, 8, set); px(9, 6, 3, 8, set); }
    else if (sl === 'feet') { px(2, 8, 5, 6, set); px(9, 8, 5, 6, set); }
    else if (sl === 'hands') { px(3, 5, 4, 7, set); px(9, 5, 4, 7, set); }
    else if (sl === 'off') { px(3, 2, 10, 12, '#9b6a3c'); px(7, 4, 2, 8, '#c87437'); }
    else if (sl === 'back') { px(3, 2, 10, 12, '#5aa8ff'); px(5, 2, 6, 2, '#d8d2c4'); }
    else if (sl === 'main') { for (let i = 0; i < 10; i++) px(5 + i, 10 - i, 2, 2, set); px(3, 11, 4, 2, '#c9a24a'); px(2, 13, 2, 2, '#6b4423'); }
    else if (sl === 'belt') { px(1, 6, 14, 4, set); px(6, 5, 4, 6, '#d9b25a'); px(7, 6, 2, 4, '#2b2826'); }
    else if (sl === 'neck') { g.strokeStyle = set; g.lineWidth = 1.5 * s; g.beginPath(); g.arc(8 * s, 6 * s, 5 * s, 0.2, 2.9); g.stroke(); px(7, 10, 3, 4, '#d9b25a'); }
    else { g.strokeStyle = '#d9b25a'; g.lineWidth = 2 * s; g.beginPath(); g.arc(8 * s, 8 * s, 4.5 * s, 0, 7); g.stroke(); px(7, 2, 2, 2, '#3fae7a'); }
    if (gem) { px(6, 6, 4, 4, '#00000066'); px(7, 7, 2, 2, gem); }
  } else {
    const col = { coal: '#2b2826', raw_copper: '#c87437', raw_iron: '#c9a27c', raw_tin: '#b8c2cc', copper_ingot: '#e0884a', iron_ingot: '#d4dae0', tin_ingot: '#dfe6ec', brass_ingot: '#d9b25a', silver_dust: '#8ab8ff', sulfur: '#e0c832', jade_gem: '#3fae7a', stick: '#8a5a32', leather: '#8a5a32', feather: '#efe6d2', bone: '#e8e0cc', paper: '#f4efe0', raw_meat: '#c8564a', cooked_meat: '#8a4a2a', raw_fish: '#8ab0c8', cooked_fish: '#c89a5a', rice_grain: '#e8d890', rice_bowl: '#f4efe0', apple: '#c83a2a', egg: '#f0e8d8', mud_clump: '#6e5436', ...MAT_COL }[it && it.key] || matCol(it);
    if (it && /ingot/.test(it.key)) { px(2, 6, 12, 5, col); px(3, 5, 10, 1, '#ffffff66'); px(2, 10, 12, 1, '#00000040'); }
    else if (it && /_plate$/.test(it.key)) { px(2, 4, 12, 9, col); px(2, 4, 12, 1, '#ffffff55'); px(2, 12, 12, 1, '#00000055'); px(4, 6, 1, 1, '#00000066'); px(11, 6, 1, 1, '#00000066'); px(4, 10, 1, 1, '#00000066'); px(11, 10, 1, 1, '#00000066'); }
    else if (it && /^dye_|oil$|sap|essence|_amphora$|^binh_/.test(it.key)) { px(6, 2, 4, 2, '#8a5a32'); px(5, 4, 6, 1, '#d8d2c4'); px(4, 5, 8, 9, col); px(5, 13, 6, 1, col); px(5, 6, 2, 5, '#ffffff55'); px(4, 13, 8, 1, '#00000040'); }
    else if (it && /raw_|coal|gem|dust|sulfur|mud_|powder|lime|pigment|ore_bait/.test(it.key)) { px(3, 8, 10, 5, col); px(4, 6, 8, 2, col); px(6, 4, 4, 2, col); px(6, 5, 2, 2, '#ffffff55'); px(3, 12, 10, 1, '#00000040'); }
    else if (it && /horn|tusk/.test(it.key)) { for (let i = 0; i < 9; i++) px(3 + i, 12 - i - (i > 5 ? 1 : 0), 3 - (i >> 2) * 0.7, 2, col); px(3, 12, 2, 2, '#00000033'); }
    else if (it && /book|sach_|blueprint|ban_do|giay|thu_/.test(it.key)) { px(3, 2, 10, 12, col); px(4, 3, 8, 10, '#f4efe0'); px(5, 5, 6, 1, '#00000055'); px(5, 7, 6, 1, '#00000055'); px(5, 9, 4, 1, '#00000055'); }
    else if (it && /core|shard|heart|loi_|charm|scale|gear|bit$|wick/.test(it.key)) { px(6, 2, 4, 2, col); px(4, 4, 8, 8, col); px(6, 12, 4, 2, col); px(6, 5, 3, 3, '#ffffff66'); px(4, 11, 8, 1, '#00000040'); }
    else if (it && it.kind === 'food') { g.fillStyle = col; g.beginPath(); g.arc(8 * s, 9 * s, 5 * s, 0, 7); g.fill(); px(7, 3, 2, 2, '#3d5a2a'); }
    else if (it && it.key === 'stick') for (let i = 0; i < 10; i++) px(3 + i, 12 - i, 2, 2, col);
    else { px(3, 3, 10, 10, col); px(4, 4, 4, 3, '#ffffff44'); }
  }
  const url = c.toDataURL(); iconCache.set(k, url); return url;
}
export const heldOf = s => (s ? s.id : 0);

// ---- UI ----------------------------------------------------------------------------------------------------------
const CSS = `
#sv{position:fixed;inset:0;pointer-events:none;font:14px system-ui,sans-serif;color:#f3ead8}
#sv .bars{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);display:flex;gap:18px}
#sv .bar{width:180px;height:10px;border-radius:5px;background:#0008;overflow:hidden;box-shadow:0 0 0 1px #0009}
#sv .bar i{display:block;height:100%}
#sv .bar.fd.warn{animation:fdpulse .9s ease-in-out infinite} #sv .bar.fd.warn.crit{animation-duration:.45s} @keyframes fdpulse{0%,100%{box-shadow:0 0 0 1px #0009}50%{box-shadow:0 0 0 2px #ffb040,0 0 14px 3px #ff8a2a}}
#sv .hp i{background:linear-gradient(#e85a4a,#a8302a)} #sv .fd i{background:linear-gradient(#e0b050,#9b6a1c)} #sv .air i{background:#7ac8ff}
#sv .wallet,#sv .gain,#sv .debuff{zoom:var(--ui,1)}
#sv .wallet{position:absolute;right:16px;top:14px;background:#0007;padding:5px 10px;border-radius:12px;font-weight:600;color:#f0d890}
#sv .gain{position:absolute;right:20px;top:46px;color:#f0d890;font-weight:700;transition:opacity .6s}
#sv .flash{position:absolute;inset:0;box-shadow:inset 0 0 160px #c0201088;opacity:0;transition:opacity .25s}
#sv .debuff{position:absolute;left:16px;top:60px;background:#3a1a40c0;padding:4px 8px;border-radius:8px}
#svdead{position:fixed;inset:0;z-index:60;background:#3a0a08b0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;pointer-events:auto;color:#fff;font:16px system-ui}
#svdead h1{font:600 40px Georgia,serif;margin:0}
#svinv{position:fixed;inset:0;z-index:25;display:none;align-items:center;justify-content:center;background:#0006;pointer-events:auto;font:13px system-ui;color:#efe6d2}
#svinv .panel{zoom:var(--ui,1);width:auto;max-width:calc(98vw / var(--ui,1));max-height:calc(94vh / var(--ui,1));box-sizing:border-box;flex-wrap:wrap;justify-content:safe center;overflow:auto;background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:14px;display:flex;gap:16px;box-shadow:0 10px 40px #000a}
#svinv .grid{display:grid;gap:3px} #svinv h3{margin:2px 0 8px;font:600 15px Georgia,serif;color:#f0d890}
#svinv .sl{width:44px;height:44px;background:#0000004d;border:1px solid #ffffff22;border-radius:6px;position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center}
#svinv .sl:hover{border-color:#f0d890}
#svinv .bkb{background:#0004;border:1px solid #ffffff2a;color:#efe6d2;border-radius:5px;padding:2px 8px;cursor:pointer;font:12px system-ui} #svinv .bkb.on{border-color:#f0d890;background:#d9b25a33} #svinv .bkb:disabled{opacity:.35}
#svinv .bkr{display:flex;gap:8px;align-items:center;padding:2px 4px;border-bottom:1px solid #ffffff14;cursor:pointer} #svinv .bkr:hover,#svinv .bkr.on{background:#d9b25a22} #svinv .bkr img{width:28px;height:28px;image-rendering:pixelated}
#svinv .sl img{width:36px;height:36px;image-rendering:pixelated;pointer-events:none}
@media (max-width:480px){#svinv{--sl:37px} #svinv .panel{padding:8px;gap:10px} #svinv .sl{width:37px;height:37px} #svinv .sl img{width:30px;height:30px}}   /* phone portrait: the 9-wide bag fits 390 px */
#svinv .sl b{position:absolute;right:3px;bottom:1px;font-size:12px;text-shadow:0 1px 2px #000;pointer-events:none}
#svinv .sl .du{position:absolute;left:4px;right:4px;bottom:3px;height:3px;background:#4cd964;pointer-events:none}
#svinv .sl em{position:absolute;left:3px;top:1px;font-size:9px;color:#fff8;font-style:normal;pointer-events:none}
#svinv .arrow{align-self:center;font-size:22px;color:#d9b25a}
#svinv .stats{min-width:150px;line-height:1.6} #svinv .prog{height:6px;background:#0008;border-radius:3px;overflow:hidden;width:44px}#svinv .prog i{display:block;height:100%;background:#ffb040}
#svcur{position:fixed;zoom:var(--ui,1);pointer-events:none;width:40px;height:40px;z-index:30;display:none}
#svcur img{width:40px;height:40px;image-rendering:pixelated}#svcur b{position:absolute;right:0;bottom:0;font:700 12px system-ui;color:#fff;text-shadow:0 1px 2px #000}
#svtip{position:fixed;zoom:var(--ui,1);pointer-events:none;z-index:31;background:#120d0af2;border:2px solid #888;border-radius:8px;padding:8px 10px;max-width:260px;display:none;font:13px system-ui;color:#efe6d2;line-height:1.5}
`;

const PILLAR_VS = /* glsl */`
varying vec2 vUv;
void main(){   // cylindrical billboard: the quad turns about the vertical axis to face the camera
  vUv = uv;
  vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, tc = cameraPosition - c; tc.y = 0.0;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), tc + vec3(1e-4, 0.0, 0.0)));
  vec3 w = c + right * position.x * length(modelMatrix[0].xyz) + vec3(0.0, position.y * length(modelMatrix[1].xyz), 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const PILLAR_FS = /* glsl */`
uniform vec3 uColor; uniform float uGlow, uTime; varying vec2 vUv;
void main(){
  float x = abs(vUv.x - 0.5) * 2.0, v = vUv.y, x2 = x * x;
  float beam = exp(-x2 * 4.5) * (1.0 - x2), core = exp(-x2 * 70.0);
  float fade = pow(1.0 - v, 1.7) * smoothstep(0.0, 0.025, v);          // soft foot, gone at the top: no caps, no hard end
  float foot = exp(-v * 16.0) * exp(-x2 * 2.5);                        // glow pooled where it meets the ground
  float shim = 0.85 + 0.15 * sin(v * 17.0 - uTime * 2.4);
  gl_FragColor = vec4(uColor * ((beam * 0.5 + core * 0.95) * fade * shim + foot * 0.45) * uGlow, 1.0);
  #include <colorspace_fragment>
}`;
const MOB_ACT = ['idle', 'walk', 'eat', 'run', 'run', 'sleep', 'die', 'attack', 'sit'];   // server mob state -> creature action

export class Survival {
  constructor(game, mode) {
    this.g = game; this.mode = mode; this.on = mode === 'survival';
    this.inv = null; this.equip = {}; this.cursor = null; this.craft = []; this.result = null; this.stats = {}; this.box = null; this.open = null;
    this.stat = { hp: 100, maxHp: 100, hunger: 100, air: 15 }; this.wallet = { xu: 0 }; this.dead = false;
    this.mobs = new Map(); this.drops = new Map(); this.atkCd = 0; this.pickT = 0;
    if (!document.getElementById('svcss')) { const st = document.createElement('style'); st.id = 'svcss'; st.textContent = CSS; document.head.appendChild(st); }
    const root = document.createElement('div'); root.id = 'sv'; root.innerHTML = this.on ? `<div class="bars"><div class="bar hp"><i></i></div><div class="bar fd"><i></i></div><div class="bar air" style="display:none"><i></i></div></div><div class="wallet">◈ 0</div><div class="gain" style="opacity:0"></div><div class="debuff" style="display:none"></div>` : '';
    root.insertAdjacentHTML('beforeend', '<div class="flash"></div>'); document.body.appendChild(root); this.root = root;
    document.body.insertAdjacentHTML('beforeend', '<div id="svdead"><h1>Bạn đã ngã xuống</h1><div class="why"></div><div>Đồ đạc và tiền vẫn còn nguyên.</div><button id="svresp">Hồi sinh</button></div><div id="svinv"><div class="panel"></div></div><div id="svcur"></div><div id="svtip"></div>');
    $('#svresp').onclick = () => { this.g.send({ t: 'respawn' }); };
    addEventListener('mousemove', e => { if (document.pointerLockElement) return; const c = $('#svcur');   // locked: no cursor to follow (a locked mouse sends hundreds of moves a second)
    const k = UI.s; c.style.left = (e.clientX / k - 20) + 'px'; c.style.top = (e.clientY / k - 20) + 'px'; const tp = $('#svtip'); if (tp.style.display !== 'block') return; const w = tp.offsetWidth * k, h = tp.offsetHeight * k, x = e.clientX + 16 + w > innerWidth ? e.clientX - 16 - w : e.clientX + 16, y = Math.min(e.clientY + 12, innerHeight - h - 4); tp.style.left = Math.max(4, x) / k + 'px'; tp.style.top = Math.max(4, y) / k + 'px'; });   // the tooltip flips left / up to stay on screen
    // 3D: drops and creatures live in the world scene
    this.scene = game.W.scene; this.tmp = new THREE.Vector3();
    this.ringGeo = new THREE.RingGeometry(0.28, 0.42, 24); this.ringGeo.rotateX(-Math.PI / 2);
    // light pillars (render audit #17: they were hard-edged open cylinders with visible caps): one camera-facing quad per
    // drop, an additive beam with a soft gaussian cross-section, a thin hot core, a glow pooled at the foot, fading to
    // nothing toward the top and a slow rising shimmer. Bright enough in the HDR scene that the bloom catches it. Shared
    // geometry, one material per rarity, meshes pooled (taken when a drop appears, returned when it goes).
    this.pillarGeo = new THREE.PlaneGeometry(1, 1); this.pillarGeo.translate(0, 0.5, 0); this.pillarPool = []; this.pillarTime = { value: 0 };
    this.ringMats = RARITY.map(r => new THREE.MeshBasicMaterial({ color: r.color, transparent: true, forceSinglePass: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.pillarMats = RARITY.map((r, i) => new THREE.ShaderMaterial({ vertexShader: PILLAR_VS, fragmentShader: PILLAR_FS, transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(r.color) }, uGlow: { value: [0, 0, 1.3, 1.3, 1.45, 1.9][i] }, uTime: this.pillarTime } }));
    this.cubeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26); this.itemMats = new Map();
    this.batch = new DropBatch(this.scene, itemIcon, this.ringGeo, RARITY.map(r => r.color));   // M8 polish: every dropped item and ring in 3 draw calls
    this.maxPillars = game.W.presetName === 'low' ? 6 : 16;
    this.npcs = new NpcView(this, this.scene);   // M5-B villagers
    this.m5 = new M5Gear(this);                  // M5 class/gear pass: crossbow bolts, x-ray labels, anvil
    this.dmg = new DamageNumbers({ doc: document, cam: game.W.camera, V: THREE.Vector3, reduce: () => !!(game.settings && game.settings.reduceMotion) });
    this.fauna = new FaunaView(this);   // M5 fauna: Sổ Sinh Vật, riding, taming feedback
  }

  // ---- messages ----
  onServer(m) {
    switch (m.t) {
      case 'inv': this.inv = m.slots; this.equip = m.equip; this.cursor = m.cursor; this.craft = m.craft || []; this.result = m.result; this.stats = m.stats || {}; if (this.on) this.g.syncHotbar(); this.render(); return true;
      case 'stat': this.stat = m; if (m.dead && !this.dead) this.showDead(m.cause); this.dead = m.dead; this.hud(); return true;   // a dead player who comes back still gets the death screen (acceptance M3, blocker 1)
      case 'bolt': case 'boltEnd': case 'shot': case 'xray': case 'enhanced': return this.m5.onServer(m);
      case 'box': this.box = m; this.render(); return true;
      case 'open': this.g.feel && this.g.feel.event('ui.open'); this.openUi(m.kind); return true;
      case 'wallet': this.wallet = m.wallet; this.hud(); if (m.gain) this.gain('+' + m.gain); return true;
      case 'hurt': { this.g.combatAt = performance.now(); if (m.dmg > 0) this.dmg.spawn(null, m.dmg, 'hurt'); this.g.feel && this.g.feel.event('player.hurt'); const f = this.root.querySelector('.flash'), calm = this.g.settings && this.g.settings.reduceFlash; f.style.opacity = calm ? 0.35 : 1; setTimeout(() => f.style.opacity = 0, 180); if (!(this.g.settings && this.g.settings.reduceMotion)) this.g.shake = Math.min(1, (this.g.shake || 0) + 0.3); return true; }
      case 'died': this.g.feel && this.g.feel.event('player.death'); this.showDead(m.cause); return true;
      case 'respawned': this.g.feel && this.g.feel.event('player.respawn'); this.dead = false; if (this.g.overlay === 'dead') this.g.overlay = null; $('#svdead').style.display = 'none'; this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; lockPointer(); return true;
      case 'mobs': this.onMobs(m.list); return true;
      case 'journal': case 'journalPage': case 'feedcd': case 'tamed': case 'mount': case 'dismount': return this.fauna.onServer(m);
      case 'npcs': this.npcs.onList(m); return true;
      case 'say': this.npcs.say(m); return true;
      case 'hit': { this.g.combatAt = performance.now(); if (m.pos) this.dmg.spawn(m.pos, m.dmg, m.crit ? 'crit' : 'hit'); const a = this.g.feel && this.g.feel.event(this.g.boss && this.g.boss.bosses && this.g.boss.bosses.has(m.id) ? 'boss.hit' : m.crit ? 'mob.hit.crit' : 'mob.hit', m.pos); if (a && a.camera && !(this.g.settings && this.g.settings.reduceMotion)) this.g.shake = Math.min(1, (this.g.shake || 0) + a.camera.shake); return true; }
      case 'killed': { const mb = this.mobs.get(m.id); this.g.feel && this.g.feel.event('mob.kill', mb && mb.pos ? mb.pos : null); return true; }
      case 'drop': this.addDrop(m.drop); return true;
      case 'undrop': { if (m.picked && this.g.feel) { const dd = this.drops.get(m.id), r = (dd && dd.d && dd.d.r) || 0; this.g.feel.event(r >= 3 ? 'item.pickup.rare' : 'item.pickup', null, { pitch: 1 + (r || 0) * 0.05 }); } this.removeDrop(m.id, m.picked); return true; }
      case 'got': this.g.feel && this.g.feel.event('craft.done'); return true;
      case 'toast': { const t5 = m5Toast(m); if (t5) { this.g.toast(t5); return true; } } this.g.toast({ bedSet: 'Đã đặt điểm hồi sinh ở giường.', toolBroke: 'Dụng cụ đã gãy.', craftedRare: 'Chế được đồ hiếm!', bpCorner: 'Bản Vẽ: đã đánh dấu góc thứ nhất, bấm góc đối diện.', bpTooBig: 'Vùng quá lớn (tối đa 16 × 16 × 16).', bpSaved: 'Đã vẽ xong bản vẽ.', bpPasted: 'Đã dựng theo bản vẽ.', bpMissing: 'Thiếu vật liệu để dựng theo bản vẽ.', noOffhand: 'Món này không cầm tay trái được.', duskWarn: 'Trời sắp tối. Quái ra nhiều ngoài làng: về làng, hoặc dựng chỗ trú có đuốc.', notFood: 'Con này không ăn thứ đó.', notHungry: 'Nó no rồi, để lát nữa.', bred: 'Một con non ra đời!' }[m.key] || m.key); return true;
      case 'ate': this.g.feel && this.g.feel.event('item.eat'); return true;
      case 'stones': this.stones = m; if ((m.at || this.ui === 'stones') && this.g.overlay !== 'map') this.openStones(); return true;
      case 'tp': this.g.feel && this.g.feel.event('player.teleport'); this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; this.close(); this.g.toast('Đã tới ' + m.name); return true;
      case 'forecast': this.openForecast(m.list); return true;
    }
    return false;
  }
  gain(txt) { const e = this.root.querySelector('.gain'); if (!e) return; e.textContent = txt; e.style.opacity = 1; clearTimeout(this.gT); this.gT = setTimeout(() => e.style.opacity = 0, 1400); }
  hud() {
    if (!this.on) return;
    const s = this.stat, q = sel => this.root.querySelector(sel); hcHp(s, q('.hp'));
    q('.hp i').style.width = Math.max(0, 100 * s.hp / (s.maxHp || 100)) + '%';
    q('.fd i').style.width = s.hunger + '%'; this.hungerWarn(s.hunger, q('.fd'));
    q('.air').style.display = s.air < 15 ? '' : 'none'; q('.air i').style.width = 100 * s.air / 15 + '%';
    q('.wallet').textContent = '◈ ' + (this.wallet.xu || 0).toLocaleString('vi-VN');
    const db = (s.debuffs || []).find(d => d.key === 'choang_hon'); q('.debuff').style.display = db ? '' : 'none'; if (db) q('.debuff').textContent = 'Choáng Hồn: −15 % công, −10 % tốc';
  }

  // hunger warning (acceptance M5 #6): a pulsing bar while at or under 30 %, and once on the way down at 30 % and at 10 %: a toast and a sound
  hungerWarn(h, bar) {
    const lvl = h <= 10 ? 2 : h <= 30 ? 1 : 0; bar.classList.toggle('warn', lvl > 0); bar.classList.toggle('crit', lvl > 1);
    if (h > 35) this.hLvl = 0;   // fed again: the next fall warns again
    if (lvl > (this.hLvl || 0)) {
      this.hLvl = lvl; this.g.toast(lvl > 1 ? 'Sắp chết đói!' : 'Bạn đang đói', lvl > 1 ? 'Ăn ngay: thịt nướng, bánh hoặc quả. Chỉ còn ' + Math.round(h) + ' % no' : 'Còn ' + Math.round(h) + ' % no. Săn thú lấy thịt rồi nướng trong lò');
      this.g.feel && this.g.feel.event('hunger.warn', null, { prio: 3 });
    }
  }

  // ---- inventory UI ----
  toggle() { if (this.ui) this.close(); else this.openUi('bag'); }
  toggleBook() { if (this.ui) this.close(); else this.openBook(); }
  showDead(cause) {
    this.dead = true; this.g.overlay = 'dead';   // pause() and the pointer-lock handler stay away while this is up
    const d = $('#svdead'); d.style.display = 'flex'; $('#svdead .why').textContent = { fall: 'Ngã từ trên cao.', drown: 'Chết đuối.', starve: 'Chết đói.', mob: 'Bị quái hạ gục.' }[cause] || '';
    document.getElementById('pause') && document.getElementById('pause').classList.add('hidden');
    document.exitPointerLock && document.exitPointerLock();
    $('#svresp').onclick = () => { $('#svresp').disabled = true; this.g.send({ t: 'respawn' }); setTimeout(() => { $('#svresp').disabled = false; }, 1500); };
  }
  iconOf(id) { return itemIcon(id); }
  openUi(kind) { this.ui = kind; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex'; this.render(); }
  close() { if (!this.ui) return; this.ui = null; this.box = null; this.g.overlay = null; this.freeUi(); $('#svinv').style.display = 'none'; $('#svcur').style.display = 'none'; $('#svtip').style.display = 'none'; this.g.send({ t: 'close' }); lockPointer(); }
  // drop the panel's nodes and handlers on close: a hidden panel full of slots kept ~21 listeners until another one opened (acceptance M5 #13)
  freeUi() { const P = $('#svinv .panel'); if (P) P.replaceChildren(); $('#svinv').onmousedown = null; this.tip(null); }
  slot(area, i, s, extra = '') {
    const r = s && s.d && s.d.r ? RARITY[s.d.r] : null, it = s && ITEMS[s.id];
    const du = s && s.d && s.d.dur !== undefined && it && (it.tool || it.gear) ? `<span class="du" style="width:${Math.round(36 * s.d.dur / ((it.tool && it.tool.dur) || 200))}px"></span>` : '';
    return `<div class="sl" data-a="${area}" data-i="${i}" ${extra} style="${r ? `border-color:${r.color};box-shadow:inset 0 0 10px ${r.color}55` : ''}">${s ? `<img src="${itemIcon(s.id)}">${s.n > 1 ? `<b>${s.n}</b>` : ''}${du}` : ''}</div>`;
  }
  render() {
    if (!this.ui || !this.inv) return;
    const S = this.inv, bag = `<div><h3>Túi đồ</h3><div class="grid" style="grid-template-columns:repeat(9,var(--sl,44px))">${S.slice(9).map((s, k) => this.slot('inv', k + 9, s)).join('')}</div><div class="grid" style="grid-template-columns:repeat(9,var(--sl,44px));margin-top:8px">${S.slice(0, 9).map((s, k) => this.slot('inv', k, s)).join('')}</div></div>`;
    const w = this.ui === 'table' ? 3 : 2, cr = `<div><h3>${w === 3 ? 'Bàn Thợ' : 'Chế tạo'}</h3><div style="display:flex;gap:10px"><div class="grid" style="grid-template-columns:repeat(${w},var(--sl,44px))">${(this.craft.length ? this.craft : new Array(w * w).fill(null)).slice(0, w * w).map((s, k) => this.slot('craft', k, s)).join('')}</div><div class="arrow">➜</div>${this.slot('result', 0, this.result, 'style="align-self:center"')}</div></div>`;
    const eq = `<div><h3>Trang bị</h3><div class="grid" style="grid-template-columns:repeat(3,var(--sl,44px))">${SLOTS.map(sl => this.slot('equip', sl, this.equip[sl], `data-slot="${sl}" title="${SLOT_VI[sl]}"`).replace('</div>', `<em>${{ head: 'Đầu', chest: 'Áo', legs: 'Quần', feet: 'Giày', hands: 'Găng', main: 'Vũ khí', off: 'Khiên', back: 'Lưng', neck: 'Cổ', ring1: 'Nhẫn', ring2: 'Nhẫn', belt: 'Đai' }[sl]}</em></div>`)).join('')}</div></div>`;
    const st = `<div class="stats"><h3>Chỉ số</h3>${Object.entries(this.stats).filter(([, v]) => v).map(([k, v]) => `${STAT_VI[k] || k}: <b>${v}</b>`).join('<br>') || '—'}<br>◈ ${(this.wallet.xu || 0).toLocaleString('vi-VN')}</div>`;
    let left = '';
    if (this.ui === 'depot' && this.box) left = `<div><h3>Kho Tổng</h3><div class="grid" style="grid-template-columns:repeat(9,36px);max-height:340px;overflow:auto">${this.box.slots.map((s, k) => this.slot('box', k, s)).join('')}</div></div>`;
    else if (this.ui === 'chest' && this.box) left = `<div><h3>Rương</h3><div class="grid" style="grid-template-columns:repeat(6,var(--sl,44px))">${this.box.slots.map((s, k) => this.slot('box', k, s)).join('')}</div></div>`;
    else if (this.ui === 'furnace' && this.box) left = `<div><h3>Lò Luyện</h3><div style="display:flex;gap:10px;align-items:center"><div class="grid">${this.slot('box', 0, this.box.slots[0])}<div class="prog"><i style="width:${Math.round(100 * (this.box.burn || 0))}%;background:#e85a2a"></i></div>${this.slot('box', 1, this.box.slots[1])}</div><div class="prog"><i style="width:${Math.round(100 * (this.box.prog || 0))}%"></i></div>${this.slot('box', 2, this.box.slots[2])}</div></div>`;
    else if (this.ui === 'anvil') left = anvilHtml(this);
    else left = cr;
    $('#svinv .panel').innerHTML = `${this.ui === 'bag' ? eq : ''}<div style="display:flex;flex-direction:column;gap:12px">${left}${bag}</div>${this.ui === 'bag' ? st : ''}`;
    $('#svinv .panel').querySelectorAll('.sl').forEach(el => {
      el.onmousedown = e => { e.preventDefault(); const a = el.dataset.a; this.g.send({ t: 'click', area: a, i: +el.dataset.i, slot: el.dataset.slot, button: e.button === 2 ? 1 : 0, shift: e.shiftKey }); };
      el.oncontextmenu = e => e.preventDefault();
      el.onmouseenter = () => this.tip(this.stackAt(el)); el.onmouseleave = () => this.tip(null);
    });
    $('#svinv .panel').querySelectorAll('.enb').forEach(b => { b.onclick = () => this.g.send({ t: 'enhance', area: b.dataset.area, i: +b.dataset.ref, slot: b.dataset.ref }); });
    $('#svinv').onmousedown = e => { if (e.target.id === 'svinv' && this.cursor) this.g.send({ t: 'click', area: 'drop' }); };
    const c = $('#svcur'); c.style.display = this.cursor ? 'block' : 'none'; if (this.cursor) c.innerHTML = `<img src="${itemIcon(this.cursor.id)}">${this.cursor.n > 1 ? `<b>${this.cursor.n}</b>` : ''}`;
  }
  stackAt(el) { const a = el.dataset.a, i = +el.dataset.i; return a === 'inv' ? this.inv[i] : a === 'equip' ? this.equip[el.dataset.slot] : a === 'craft' ? this.craft[i] : a === 'result' ? this.result : a === 'box' && this.box ? this.box.slots[i] : null; }
  tip(s) {
    const tp = $('#svtip'); if (!s) { tp.style.display = 'none'; return; }
    const it = ITEMS[s.id], r = s.d && s.d.r !== undefined ? RARITY[s.d.r] : RARITY[0];
    let h = `<div style="color:${r.color};font-weight:700">${esc(stackName(s, itemName(s.id)))}</div>${it && it.named ? `<div style="color:${r.color};font-size:11px;letter-spacing:.6px;text-transform:uppercase;opacity:.9">Đồ có tên${it.named.by === 'elite' ? ' · Tinh Anh' : it.named.by ? ' · ' + esc((BOSSES[it.named.by] || {}).vi || '') : ''}</div>` : ''}`;
    if (it && it.gear) {
      const tot = x => { const o = {}, g = ITEMS[x.id].gear, k = 1 + 0.05 * ((x.d && x.d.enh) || 0); for (const [st, v] of Object.entries(g.base)) o[st] = (o[st] || 0) + v * k; for (const [st, v] of (x.d && x.d.rolls) || []) o[st] = (o[st] || 0) + v; return o; };
      const cur = this.equip[it.gear.slot === 'ring' ? 'ring1' : it.gear.slot], mine = tot(s), old = cur && cur !== s ? tot(cur) : null, f = v => Math.round(v * 10) / 10;
      h += `<div style="color:${r.color}">${r.vi} · ${SLOT_VI[it.gear.slot] || 'Nhẫn'}</div>`;
      for (const st of new Set([...Object.keys(mine), ...(old ? Object.keys(old) : [])])) {
        const v = mine[st] || 0, d = old ? f(v - (old[st] || 0)) : 0;
        h += `<div style="display:flex;gap:10px;justify-content:space-between"><span>${STAT_VI[st] || st} ${v >= 0 ? '+' : ''}${f(v)}</span>${old && d ? `<b style="color:${d > 0 ? '#6fe05a' : '#ff6a5a'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</b>` : ''}</div>`;
      }
      if (old) h += `<div style="opacity:.7;margin-top:4px">So với đang mặc: ${esc(itemName(cur.id))}</div>`;
      if (it.named) h += `<div style="font-style:italic;opacity:.85;margin-top:6px;border-top:1px solid ${r.color}55;padding-top:5px">“${esc(it.named.lore)}”</div><div style="margin-top:3px;font-size:11px;opacity:.7">Hào quang khi mặc</div>`;
    }
    if (it && it.tool) h += `${{ pick: 'Đào đá, quặng', axe: 'Chặt gỗ', shovel: 'Xúc đất, cát', sword: 'Vũ khí', hoe: 'Cuốc đất trồng' }[it.tool.type]} · bậc ${TIERS[it.tool.tier].vi}<br>Sát thương ${it.tool.dmg}${s.d && s.d.dur !== undefined ? ` · độ bền ${s.d.dur}/${it.tool.dur}` : ''}`;
    if (it && it.food) h += `Ăn: +${it.food} no`;
    h += tipExtra(s, whoOf(this.g.skills && this.g.skills.st), this.equip);   // M5: requirements in red when unmet, +N, set bonus, crossbow, canister
    const bp = s.id === ITEM.blueprint ? blueprintSummary(s.d) : null;   // what was recorded and what pasting it needs (acceptance M4 #13)
    if (s.id === ITEM.blueprint) h += bp ? `<div>Đã ghi: ${bp.size ? bp.size.join(' × ') + ' ô · ' : ''}${bp.count} khối</div><div style="opacity:.85">Vật liệu: ${bp.list.map(([b, n]) => `${esc(itemName(b))} ×${n}`).join(', ')}</div><div style="opacity:.6;font-size:11px">Chỉ trừ vật liệu cho ô thật sự được dựng</div>` : `<div style="opacity:.8">Trống. Bấm phải hai góc đối diện (tối đa 16 × 16 × 16) để ghi.</div>`;
    tp.style.borderColor = r.color; tp.innerHTML = h; tp.style.display = 'block';
  }

  // ---- Đá Dẫn Đường and the barometer ----
  openStones() {
    const S = this.stones; if (!S) return; this.ui = 'stones'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    const here = S.list.find(q => q.id === S.at);
    $('#svinv .panel').innerHTML = `<div style="min-width:340px"><h3>Đá Dẫn Đường${here ? ' · ' + esc(here.name) : ''}</h3>${here && here.mine ? `<div style="display:flex;gap:6px;margin-bottom:10px"><input id="svname" value="${esc(here.name)}" maxlength="24" style="flex:1"><button id="svren">Đặt tên</button></div>` : ''}
      <div style="display:flex;flex-direction:column;gap:6px">${S.list.filter(q => q.id !== S.at).map(q => `<button data-go="${q.id}" style="text-align:left">➜ ${esc(q.name)} <span style="opacity:.6">(${Math.round(q.pos[0])}, ${Math.round(q.pos[2])})</span></button>`).join('') || '<i>Chưa khắc ấn cột nào khác. Chạm tay vào một Đá Dẫn Đường để ghi nhớ nó.</i>'}</div>
      <p style="opacity:.7;font-size:12px">Đi từ cột này: miễn phí. Đi từ bản đồ: tốn 1 Bùa Ấn (còn ${S.charms}).</p></div>`;
    $('#svinv .panel').querySelectorAll('[data-go]').forEach(b => b.onclick = () => this.g.send({ t: 'travel', to: b.dataset.go }));
    if ($('#svren')) $('#svren').onclick = () => this.g.send({ t: 'nameStone', id: here.id, name: $('#svname').value });
  }
  openForecast(list) {
    this.ui = 'forecast'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    const name = { clear: 'Trời quang', rain: 'Mưa', storm: 'Giông bão', fog: 'Sương mù' }, icon = { clear: '☀', rain: '☂', storm: '⚡', fog: '≋' };
    $('#svinv .panel').innerHTML = `<div style="min-width:320px"><h3>Phong Vũ Biểu</h3>${list.map((f, i) => `<div style="display:flex;gap:12px;align-items:center;margin:4px 0"><span style="width:90px;opacity:.7">${i ? '+' + i * 6 + ' giờ' : 'Bây giờ'}</span><span style="font-size:20px">${icon[f.kind]}</span><span>${name[f.kind]}</span><span style="opacity:.6">mưa ${Math.round(f.rain * 100)} %</span></div>`).join('')}</div>`;
  }

  // ---- Sổ Vạn Vật (B): every item, how to get it and what it is used for, generated from the same data the server uses.
  // Built only when opened; the list is paged (40 rows) so the DOM stays small; nothing runs per frame. ----
  bookData() { if (this.bookSrc) return; const bk = buildBook(); this.bookSrc = bk.src; this.bookUse = bk.use; }
  bookGroup(it) { return it.kind === 'tool' ? 'tool' : it.kind === 'gear' ? 'gear' : it.kind === 'food' ? 'food' : it.kind === 'material' ? 'mat' : BOOK_MACH.has(it.key.replace(/_[xyz]$/, '')) ? 'mach' : 'block'; }
  bookFav(id) { let f = []; try { f = JSON.parse(localStorage.getItem('vankhoi.fav') || '[]'); } catch {} return { has: f.includes(id), toggle: () => { const s = new Set(f); if (!s.delete(id)) s.add(id); try { localStorage.setItem('vankhoi.fav', JSON.stringify([...s])); } catch {} } }; }
  openBook(q = '', sel = null) {
    this.ui = 'book'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    this.bookData();
    const bk = this.bk = { q, grp: '', era: 0, fav: false, sel, pg: 0 };
    const P = $('#svinv .panel');
    P.innerHTML = `<div style="width:min(900px,calc(94vw / var(--ui,1)));height:min(calc(74vh / var(--ui,1)),600px);display:flex;flex-direction:column"><h3>Sổ Vạn Vật <span id="bkn" style="opacity:.6;font-size:12px"></span> <a id="bkj" style="cursor:pointer;color:#f0d890;font-size:12px;margin-left:10px">Sổ Sinh Vật</a></h3>
      <input id="svq" placeholder="Tìm theo tên (gõ có dấu hoặc không dấu)..." value="${esc(q)}"><div id="bkf" style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0"></div>
      <div style="flex:1;min-height:0;display:flex;gap:12px"><div style="width:310px;display:flex;flex-direction:column"><div id="bkl" style="overflow:auto;flex:1"></div><div id="bkp" style="display:flex;gap:6px;align-items:center;justify-content:center;padding-top:4px"></div></div>
      <div id="bkd" style="flex:1;overflow:auto;padding-left:12px;border-left:1px solid #ffffff22"></div></div></div>`;
    $('#bkj').onclick = () => this.fauna.open();
    const inp = $('#svq'); inp.oninput = () => { clearTimeout(this.bq); this.bq = setTimeout(() => { bk.q = inp.value; bk.pg = 0; this.bookList(); }, 150); };
    $('#bkf').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('g' in b.dataset) bk.grp = b.dataset.g; else if ('e' in b.dataset) bk.era = +b.dataset.e; else bk.fav = !bk.fav; bk.pg = 0; this.bookList(); };
    $('#bkp').onclick = e => { const b = e.target.closest('button'); if (b) { bk.pg += +b.dataset.p; this.bookList(); } };
    $('#bkl').onclick = e => { const f = e.target.closest('[data-fav]'); if (f) { this.bookFav(+f.dataset.fav).toggle(); this.bookList(); if (bk.sel === +f.dataset.fav) this.bookDetail(); return; } const r = e.target.closest('[data-sel]'); if (r) { bk.sel = +r.dataset.sel; this.bookList(); this.bookDetail(); } };
    $('#bkd').onclick = e => { const f = e.target.closest('[data-fav]'); if (f) { this.bookFav(+f.dataset.fav).toggle(); this.bookDetail(); this.bookList(); return; } const c = e.target.closest('[data-go]'); if (c) { bk.sel = +c.dataset.go; this.bookList(); this.bookDetail(); $('#bkd').scrollTop = 0; } };
    this.bookList(); this.bookDetail();
  }
  bookList() {
    const bk = this.bk, nq = norm(bk.q).trim(); let fav = []; try { fav = JSON.parse(localStorage.getItem('vankhoi.fav') || '[]'); } catch {}
    const list = ITEMS.filter(it => it && !it.hidden && (!nq || norm(it.vi).includes(nq) || it.key.includes(nq) || norm(it.en).includes(nq)) && (!bk.grp || this.bookGroup(it) === bk.grp) && (!bk.era || it.era === bk.era) && (!bk.fav || fav.includes(it.id)));
    const per = 40, pages = Math.max(1, Math.ceil(list.length / per)); bk.pg = Math.min(Math.max(0, bk.pg), pages - 1);
    $('#bkn').textContent = `${list.length} món`;
    $('#bkf').innerHTML = [['', 'Tất cả'], ...Object.entries(BOOK_GRP)].map(([g, v]) => `<button class="bkb${bk.grp === g ? ' on' : ''}" data-g="${g}">${v}</button>`).join('') + '<span style="width:8px"></span>' + [[0, 'Mọi kỷ'], [1, 'Kỷ 1'], [2, 'Kỷ 2'], [3, 'Kỷ 3'], [4, 'Kỷ 4']].map(([e, v]) => `<button class="bkb${bk.era === e ? ' on' : ''}" data-e="${e}">${v}</button>`).join('') + `<span style="width:8px"></span><button class="bkb${bk.fav ? ' on' : ''}" data-f="1">★ Yêu thích</button>`;
    $('#bkl').innerHTML = list.slice(bk.pg * per, bk.pg * per + per).map(it => `<div data-sel="${it.id}" class="bkr${bk.sel === it.id ? ' on' : ''}"><img src="${itemIcon(it.id, 32)}"><span style="flex:1">${esc(it.vi)}</span><b data-fav="${it.id}" style="cursor:pointer;color:${fav.includes(it.id) ? '#f0d34a' : '#ffffff55'}">★</b></div>`).join('') || '<i style="opacity:.6;padding:8px;display:block">Không có món nào khớp.</i>';
    $('#bkp').innerHTML = pages > 1 ? `<button class="bkb" data-p="-1" ${bk.pg ? '' : 'disabled'}>◀</button><span>Trang ${bk.pg + 1}/${pages}</span><button class="bkb" data-p="1" ${bk.pg < pages - 1 ? '' : 'disabled'}>▶</button>` : '';
  }
  bookDetail() {
    const bk = this.bk, D = $('#bkd'), it = ITEMS[bk.sel]; if (!it) { D.innerHTML = '<i style="opacity:.6">Chọn một món bên trái để xem cách làm và công dụng.</i>'; return; }
    const nm = k => (k.startsWith('#') ? { log: 'gỗ (bất kỳ)', stone: 'đá (bất kỳ)', leaves: 'lá', flower: 'hoa' }[k.slice(1)] || k : itemName(ITEM[k]));
    const chip = (id, n) => `<a data-go="${id}" style="cursor:pointer;color:#f0d890;white-space:nowrap"><img src="${itemIcon(id, 20)}" style="width:18px;height:18px;vertical-align:-4px;image-rendering:pixelated"> ${esc(itemName(id))}${n > 1 ? ' ×' + n : ''}</a>`;
    const stk = a => a.map(([id, n]) => chip(id, n)).join(' + ');
    const grid = r => { const w = Math.max(...r.grid.map(l => l.length)); return `<div style="display:flex;gap:8px;align-items:center"><div class="grid" style="grid-template-columns:repeat(${w},24px)">${r.grid.map(l => l.padEnd(w)).join('').split('').map(ch => `<div title="${ch === ' ' ? '' : esc(nm(r.keys[ch]))}" style="width:24px;height:24px;background:#0004;border-radius:3px">${ch === ' ' ? '' : `<img src="${itemIcon(r.keys[ch].startsWith('#') ? ITEM[TAGS[r.keys[ch].slice(1)][0]] : ITEM[r.keys[ch]], 24)}" style="width:24px;height:24px;image-rendering:pixelated">`}</div>`).join('')}</div><span>→ ${r.n} · ${r.station === 'hand' ? 'ghép tay (2×2)' : 'Bàn Thợ (3×3)'}</span></div>`; };
    const mname = p => itemName(ITEM[p.machine] ?? ITEM[p.machine + '_s'] ?? ITEM[p.machine + '_x']);
    const sec = (t, a) => `<div style="margin:10px 0 4px;font:600 13px Georgia,serif;color:#f0d890">${t}</div><div style="display:flex;flex-direction:column;gap:5px">${a.join('') || '<i style="opacity:.6">Không có</i>'}</div>`;
    const S = this.bookSrc.get(it.id) || [], U = this.bookUse.get(it.id) || [], digs = S.filter(h => h.kind === 'd');
    const how = [];
    for (const h of S) if (h.kind === 'r') how.push(grid(h.r));
    for (const h of S) if (h.kind === 's') how.push(`<div>Lò Luyện: nung ${chip(h.from)} (6 giây, cần nhiên liệu)</div>`);
    for (const h of S) if (h.kind === 'p') how.push(`<div>${esc(mname(h.p))}: ${stk(h.p.in)} → ${stk(h.p.out)} · ${h.p.time} giây${h.p.heat ? ' · cần nhiệt' : ''}</div>`);
    for (const h of S) if (h.kind === 'w') how.push(`<div>${esc(h.t)}</div>`);
    for (const h of S) if (h.kind === 'm') how.push(`<div>Rơi từ ${esc((SPECIES[h.sp] || {}).name || h.sp)}</div>`);
    if (S.some(h => h.kind === 'l')) how.push('<div>Tìm thấy trong rương ở công trình cổ</div>');
    if (digs.length) how.push(`<div>Đào: ${digs.map(h => esc(itemName(h.b))).join(', ')}</div>`);
    if (BOOK_NOTES[it.key]) how.push(`<div style="opacity:.8;font-size:12px">${esc(BOOK_NOTES[it.key])}</div>`);
    if (!how.length) how.push('<i style="opacity:.7">Có sẵn trong thế giới</i>');
    const rec = [...new Set(U.filter(h => h.kind === 'r').map(h => h.out))], uses = [];
    if (it.food) uses.push(`<div>Ăn: hồi ${it.food} no</div>`);
    if (it.tool) uses.push(`<div>Công cụ ${{ pick: 'đào đá, quặng', axe: 'chặt gỗ', shovel: 'xúc đất, cát', sword: 'đánh quái', hoe: 'cuốc đất trồng' }[it.tool.type] || ''} · bậc ${TIERS[it.tool.tier].vi} · sát thương ${it.tool.dmg}</div>`);
    if (it.gear) uses.push(`<div>Trang bị ở ô ${SLOT_VI[it.gear.slot] || 'Nhẫn'}</div>`);
    if (it.summon) uses.push(`<div>Vật gọi boss: ${esc(it.lore || 'cầm trên tay rồi bấm phải tại chỗ gọi')}</div>`);
    for (const h of U) if (h.kind === 'e') uses.push(`<div>${esc(h.t)}</div>`);
    for (const h of U) if (h.kind === 'f') uses.push(`<div>Nhiên liệu cho Lò Luyện: nung được ${h.v} món</div>`);
    for (const h of U) if (h.kind === 'b') uses.push(`<div>Cho ${esc((SPECIES[h.sp] || {}).name || h.sp)} ăn để nhân giống</div>`);
    for (const h of U) if (h.kind === 's') uses.push(`<div>Lò Luyện: nung thành ${chip(h.out)}</div>`);
    for (const h of U) if (h.kind === 'p') uses.push(`<div>${esc(mname(h.p))}: ${stk(h.p.in)} → ${stk(h.p.out)}</div>`);
    if (rec.length) uses.push(`<div>Nguyên liệu chế tạo (${rec.length}): ${rec.map(o => chip(o)).join(' · ')}</div>`);
    if (!uses.length) uses.push('<i style="opacity:.7">Chưa dùng vào việc gì: để trang trí hoặc xây dựng</i>');
    const fv = this.bookFav(it.id).has;
    D.innerHTML = `<div style="display:flex;gap:10px;align-items:center"><img src="${itemIcon(it.id)}" style="width:48px;height:48px;image-rendering:pixelated"><div style="flex:1"><div style="font:700 17px Georgia,serif">${esc(it.vi)}</div><div style="opacity:.6;font-size:12px">${BOOK_GRP[this.bookGroup(it)]} · Kỷ ${it.era}</div></div><b data-fav="${it.id}" style="cursor:pointer;font-size:22px;color:${fv ? '#f0d34a' : '#ffffff55'}">★</b></div>${sec('Cách làm', how)}${sec('Dùng để làm gì', uses)}`;
  }

  // ---- digging and attacking ----
  digNeed(b, held) { if (!this.on) return null; const d = digTime(b, held, this.g.skills && this.g.skills.mods); return d.time; }   // Lực Phá, Cờ Lê Nhanh
  // LMB toward the aim: the nearest creature whose box the ray crosses before any block
  aimMob(eye, dir, maxD, bosses = true) {
    let best = null, bd = maxD;
    const test = v => {
      if (v.dead) return; const [w, h] = v.size, cx = v.pos[0], cy = v.pos[1] + h / 2, cz = v.pos[2], r = Math.max(w, v.size[2]) / 2 * v.scale;
      // ray vs axis-aligned box (slab method)
      let t0 = 0, t1 = bd;
      for (let a = 0; a < 3; a++) { const lo = (a === 1 ? cy - h / 2 * v.scale : (a ? cz : cx) - r), hi = (a === 1 ? cy + h / 2 * v.scale : (a ? cz : cx) + r), o = eye[a], d = dir[a];
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = 1e9; break; } continue; }
        let ta = (lo - o) / d, tb = (hi - o) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break; }
      if (t0 <= t1 && t0 < bd) { bd = t0; best = v; }
    };
    for (const v of this.mobs.values()) test(v);
    if (this.g.boss && bosses) for (const v of this.g.boss.targets) test(v);   // M5-D: bosses and their adds are not in the mobs list
    return best ? { mob: best, d: bd } : null;
  }
  attack(eye, dir, blockD) {
    const hit = this.aimMob(eye, dir, Math.min(4 + (this.g.boss && this.g.boss.targets.length ? 1.5 : 0), blockD ?? 4)); if (!hit) return false;
    if (performance.now() < this.atkCd) return true; this.atkCd = performance.now() + 380; hcCombat();
    this.g.send({ t: 'attack', id: hit.mob.id, sel: this.g.sel }); this.g.vm.swing = 1; return true;
  }

  // RMB on an animal: feed it the held item (server decides whether it eats and whether two in love breed)
  feed(eye, dir, blockD) {
    if (this.npcs.talk(eye, dir, blockD)) return true;   // RMB on a villager: talk
    // ACCEPT-M6 #4: bosses and their adds are never fed: a right click at a Ghi Bẫy with the ghost train behind it throws the lever
    const hit = this.aimMob(eye, dir, Math.min(4, blockD ?? 4), false); if (!hit) return false;
    this.g.send({ t: 'feed', id: hit.mob.id, sel: this.g.sel, sneak: this.g.keys.has('sneak') }); this.g.vm.swing = 1; return true;
  }

  // ---- creatures ----
  onMobs(list) {
    const seen = new Set();
    for (const [id, sp, variant, x, y, z, yaw, st, hp, elite, age, mods, tame] of list) {
      seen.add(id); let v = this.mobs.get(id);
      if (!v) {
        const c = createCreature(sp, variant), F = FAUNA[sp], S = SPECIES[sp] || { size: [0.6, 0.8, 0.8] }, E = elite ? ELITE[elite] : null;
        v = { id, sp, c, pos: [x, y, z], to: [x, y, z], yaw, toYaw: yaw, st, size: S.size, scale: (F.scale || 1) * (E ? E.scale : 1), life: F.life, dead: false, t: 0, elite, mods };
        c.root.scale.setScalar(v.scale); c.root.position.set(x, y, z); this.scene.add(c.root); v.ent = entLight.add(c.root, Math.max(S.size[0], S.size[2]) * 0.6 * v.scale);
        if (E) { const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: E.color, transparent: true, forceSinglePass: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.scale.setScalar(2.4 * S.size[0] + 1); ring.position.y = 0.05; c.root.add(ring); v.ring = ring;
          v.label = this.label(`${E.vi} ${S.name}`, E.color, (mods || []).map(k => MODS[k].vi).join(' · ')); v.label.position.y = S.size[1] + 0.6; c.root.add(v.label); }
        this.mobs.set(id, v);
      }
      v.to = [x, y, z]; v.toYaw = yaw; v.st = st; v.hp = hp; v.age = age; v.dead = st === 6;
      if (tame !== v.tame) this.petLabel(v, tame | 0);
    }
    for (const [id, v] of this.mobs) if (!seen.has(id)) { entLight.remove(v.ent); this.scene.remove(v.c.root); v.c.dispose(); if (v.label) v.label.material.map.dispose(); this.mobs.delete(id); }
  }
  // a tamed animal wears a small name tag: whose it is, and whether it follows or waits (or is being ridden)
  petLabel(v, tame) {
    v.tame = tame; if (v.petTag) { v.c.root.remove(v.petTag); v.petTag.material.map.dispose(); v.petTag.material.dispose(); v.petTag = null; }
    if (!tame) return;
    const nm = (SPECIES[v.sp] || {}).name || v.sp, sub = { 1: 'Của bạn · đi theo', 2: 'Của bạn · đang chờ', 3: 'Đã có chủ', 4: 'Của bạn · đang cưỡi' }[tame];
    v.petTag = this.label(nm, tame === 3 ? '#c8c8c8' : '#9fe0a0', sub); v.petTag.scale.set(1.25, 0.31, 1); v.petTag.position.y = ((SPECIES[v.sp] || { size: [0, 1] }).size[1]) + 0.55; v.c.root.add(v.petTag);
  }
  label(txt, color, sub) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    g.font = '600 24px system-ui'; g.textAlign = 'center'; g.fillStyle = '#000a'; g.fillRect(0, 0, 256, sub ? 64 : 36);
    g.fillStyle = color; g.fillText(txt, 128, 26); if (sub) { g.font = '18px system-ui'; g.fillStyle = '#efe6d2'; g.fillText(sub, 128, 54); }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(2, 0.5, 1); sp.renderOrder = 10; return sp;
  }
  // ---- drops ----
  addDrop(d) {
    if (this.drops.has(d.id)) return;
    const grp = new THREE.Group(), r = d.r || 0, id = d.stack.id;
    // the item and its ring are instances in this.batch (drawn in update); the group keeps the position, the light record, the label
    const item = { cube: typeof id === 'number' && id < 1000 && KIND[id] !== 1, uv: this.batch.slot(id), y: 0.35, yaw: 0, ring: r >= 1 || id === 'xu' ? 0.8 + r * 0.25 : 0, r };
    let pillar = null; if (r >= 2) { pillar = this.pillarPool.pop() || new THREE.Mesh(this.pillarGeo, this.pillarMats[r]); pillar.material = this.pillarMats[r]; pillar.scale.set(0.95 + r * 0.16, [0, 0, 2.4, 4.5, 8, 12][r], 1); pillar.renderOrder = 4; grp.add(pillar); }
    let label = null; if (r >= 1) { label = this.label(itemName(id), RARITY[r].color); label.scale.set(1.6, 0.4, 1); label.position.y = 0.95; grp.add(label); }
    grp.position.set(d.pos[0], d.pos[1] - 0.6, d.pos[2]); this.scene.add(grp); const ent = entLight.add(grp, 0.3);
    this.drops.set(d.id, { d, grp, ent, item, pillar, label, t: Math.random() * 6, born: performance.now() }); this.dropL = null;
    if (r >= 2) this.g.audio && this.g.audio.ui && this.g.audio.ui();
  }
  removeDrop(id, picked) { const v = this.drops.get(id); if (!v) return; entLight.remove(v.ent); if (v.pillar) { v.grp.remove(v.pillar); this.pillarPool.push(v.pillar); } this.scene.remove(v.grp); if (v.label) { v.label.material.map.dispose(); v.label.material.dispose(); } this.drops.delete(id); this.dropL = null; }

  update(dt, P) {
    this.npcs.update(dt, P); this.fauna.update(dt, P); this.dmg.update(dt);
    // creatures: interpolate to the last snapshot, animate
    const ACT = MOB_ACT, cs = this.cs ||= { speed: 0, yaw: 0, headPitch: 0, action: 'idle', age: 1, t: 0 };   // one pose record reused for every mob, every frame
    if (this.mobs.size) for (const v of this.mobs.values()) {   // (an empty Map still made an iterator every frame)
      const k = Math.min(1, dt * 8), dx = v.to[0] - v.pos[0], dz = v.to[2] - v.pos[2];
      v.pos[0] += dx * k; v.pos[1] += (v.to[1] - v.pos[1]) * k; v.pos[2] += dz * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      const speed = Math.hypot(dx, dz) * 8; v.t += dt;
      const a = !v.life ? 1 : v.age < v.life.adult ? v.age / v.life.adult : v.age > v.life.span * 0.8 ? 1.4 : 1;
      { const rp = v.c.root.position; rp.x = v.pos[0]; rp.y = v.pos[1]; rp.z = v.pos[2]; }   // fields, not set(): a double passed to a call that is not inlined is boxed
      const atk = v.st === 7;
      if (v.sp === 'mob_rustbot' && this.g.feel) {   // Rối Gỉ: its own clank on every throw, and a servo step now and then while it walks close by
        const near = Math.hypot(v.pos[0] - P.pos[0], v.pos[2] - P.pos[2]) < 22;
        if (atk && !v.wasAtk) this.g.feel.event('mob.rustbot.attack', [v.pos[0], v.pos[1] + 1.2, v.pos[2]]);
        else if (near && speed > 0.6 && (v.stepT = (v.stepT || 0) + dt) > 0.55) { v.stepT = 0; this.g.feel.event('mob.rustbot.step', [v.pos[0], v.pos[1], v.pos[2]]); }
      }
      if (atk) v.atkUntil = performance.now() + 450;   // the server flags an attack for one 10 Hz snapshot: Rối Gỉ's throw needs the pose held for its 0.9 s cycle to start
      v.wasAtk = atk;
      cs.speed = speed; cs.yaw = v.yaw; cs.age = a; cs.t = v.t;
      cs.action = v.sp === 'mob_rustbot' && v.st !== 6 && performance.now() < (v.atkUntil || 0) ? 'attack' : v.st === 1 && speed < 0.2 ? 'idle' : v.st === 8 && v.sp === 'buffalo_wind' ? 'idle' : ACT[v.st] || 'idle';
      v.c.update(dt, cs);
    }
    // drops: float, spin, labels within 8 m, magnet pickup, pillar cap
    const now = performance.now(); let pillars = 0; this.pillarTime.value += dt;
    // a list kept between frames (rebuilt when a drop comes or goes): an entries loop made an [id, v] array per drop per
    // frame, and a keys() loop an iterator result per drop here (idle allocation at night, acceptance M6 #1)
    const DL = this.drops.size ? (this.dropL ||= [...this.drops.values()]) : null, B = this.batch; B.begin();
    if (DL) for (let i = 0; i < DL.length; i++) {
      const v = DL[i], id = v.d.id, gp = v.grp.position, it = v.item;
      v.t += dt; it.y = 0.35 + Math.sin(v.t * 2) * 0.06; it.yaw = v.t * 1.4;
      B.item(it.cube, gp.x, gp.y + it.y, gp.z, it.yaw, it.uv, v.ent.v); if (it.ring) B.ringAt(it.r, it.ring, gp.x, gp.y + 0.04, gp.z);
      const d = Math.hypot(v.grp.position.x - P.pos[0], v.grp.position.y + 0.6 - (P.pos[1] + 0.9), v.grp.position.z - P.pos[2]);
      if (v.label) v.label.visible = d < 8 || (v.d.r || 0) >= 4;
      if (v.pillar) { v.pillar.visible = pillars < this.maxPillars; if (v.pillar.visible) pillars++; }
      const reach = v.d.stack.id === 'xu' ? 3.4 : 2.2;
      if (d < reach && now - (v.tried || 0) > 400 && !this.dead) { v.tried = now; this.g.send({ t: 'pickup', id }); }
      if (v.d.stack.id === 'xu' && d < 3.4) { v.grp.position.x += (P.pos[0] - v.grp.position.x) * Math.min(1, dt * 6); v.grp.position.z += (P.pos[2] - v.grp.position.z) * Math.min(1, dt * 6); }
    }
    B.end();
  }
}
