// M2 client: bag, crafting, chests and furnaces, equipment panel, health/hunger/air, death and respawn, wallet,
// creatures (render + LMB attack), ground drops with rarity rings, light pillars and labels (Addendum 13),
// magnet pickup of coins (Addendum 14). The server is authoritative; this module only shows state and sends clicks.
import * as THREE from '../../vendor/three.module.min.js?v=20261212f';
import { BLOCKS, ID, KIND } from '../shared/blocks.js?v=20261212f';
import { ITEMS, ITEM, SLOTS, SLOT_VI, TIERS, RECIPES, SMELT, TAGS, digTime, dropsOf, itemName } from '../shared/data/items.js?v=20261212f';
import { RARITY, STAT_VI } from '../shared/inventory.js?v=20261212f';
import { FAUNA, ELITE, MODS } from '../shared/data/fauna.js?v=20261212f';
import { blockIcon } from './hud.js?v=20261212f';
import { createCreature, SPECIES } from './creatures.js?v=20261212f';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const INTERACT = new Set([ID.crafting_table, ID.chest, ID.furnace, ID.bed, ID.waystone, ID.barometer]);

// ---- item icons: blocks use the block renderer; other items are drawn from their kind ---------------------------
const iconCache = new Map();
export function itemIcon(id, size = 48) {
  if (id === 'xu') id = -1;
  if (id >= 0 && id < 1000) return blockIcon(id, size);
  const k = id + ':' + size; if (iconCache.has(k)) return iconCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), s = size / 16, it = ITEMS[id];
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * s, y * s, w * s, h * s); };
  if (id === -1) { px(4, 4, 8, 8, '#d9b25a'); px(5, 5, 6, 6, '#f0d890'); px(7, 6, 2, 4, '#a8832e'); }
  else if (it && it.tool) {
    const head = ['#9b6a3c', '#8e939c', '#c87437', '#c9cfd6'][it.tool.tier], t = it.tool.type;
    for (let i = 0; i < 9; i++) px(3 + i, 12 - i, 2, 2, '#6b4423');
    if (t === 'pick') { for (let i = 0; i < 10; i++) px(3 + i, 2 + Math.abs(i - 5) * 0.5, 2, 2, head); }
    else if (t === 'axe') { px(9, 1, 5, 6, head); px(8, 2, 2, 4, head); }
    else if (t === 'shovel') { px(10, 1, 5, 5, head); }
    else if (t === 'hoe') { px(8, 2, 7, 2, head); px(13, 2, 2, 4, head); }
    else if (t === 'sword') { g.clearRect(0, 0, size, size); for (let i = 0; i < 10; i++) px(5 + i, 10 - i, 2, 2, head); px(3, 11, 4, 2, '#c9a24a'); px(2, 13, 2, 2, '#6b4423'); }
  } else if (it && it.gear) {
    const set = { leather: '#7a4a2a', copper: '#b8683a', iron: '#8a929c' }[it.gear.set] || '#7d6a9a', sl = it.gear.slot;
    if (sl === 'head') { px(3, 4, 10, 6, set); px(2, 9, 12, 2, set); }
    else if (sl === 'chest') { px(3, 3, 10, 11, set); px(1, 3, 3, 6, set); px(12, 3, 3, 6, set); px(6, 3, 4, 2, '#00000055'); }
    else if (sl === 'legs') { px(4, 2, 8, 4, set); px(4, 6, 3, 8, set); px(9, 6, 3, 8, set); }
    else if (sl === 'feet') { px(2, 8, 5, 6, set); px(9, 8, 5, 6, set); }
    else if (sl === 'hands') { px(3, 5, 4, 7, set); px(9, 5, 4, 7, set); }
    else if (sl === 'off') { px(3, 2, 10, 12, '#9b6a3c'); px(7, 4, 2, 8, '#c87437'); }
    else if (sl === 'back') { px(3, 2, 10, 12, '#5aa8ff'); px(5, 2, 6, 2, '#d8d2c4'); }
    else { g.strokeStyle = '#d9b25a'; g.lineWidth = 2 * s; g.beginPath(); g.arc(8 * s, 8 * s, 4.5 * s, 0, 7); g.stroke(); px(7, 2, 2, 2, '#3fae7a'); }
  } else {
    const col = { coal: '#2b2826', raw_copper: '#c87437', raw_iron: '#c9a27c', raw_tin: '#b8c2cc', copper_ingot: '#e0884a', iron_ingot: '#d4dae0', tin_ingot: '#dfe6ec', brass_ingot: '#d9b25a', silver_dust: '#8ab8ff', sulfur: '#e0c832', jade_gem: '#3fae7a', stick: '#8a5a32', leather: '#8a5a32', feather: '#efe6d2', bone: '#e8e0cc', paper: '#f4efe0', raw_meat: '#c8564a', cooked_meat: '#8a4a2a', raw_fish: '#8ab0c8', cooked_fish: '#c89a5a', rice_grain: '#e8d890', rice_bowl: '#f4efe0', apple: '#c83a2a', egg: '#f0e8d8' }[it && it.key] || '#b89ad0';
    if (it && /ingot/.test(it.key)) { px(2, 6, 12, 5, col); px(3, 5, 10, 1, '#ffffff66'); }
    else if (it && /raw_|coal|gem|dust|sulfur/.test(it.key)) { px(4, 5, 8, 7, col); px(5, 4, 5, 2, col); px(6, 6, 2, 2, '#ffffff55'); }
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
#sv .hp i{background:linear-gradient(#e85a4a,#a8302a)} #sv .fd i{background:linear-gradient(#e0b050,#9b6a1c)} #sv .air i{background:#7ac8ff}
#sv .wallet{position:absolute;right:16px;top:14px;background:#0007;padding:5px 10px;border-radius:12px;font-weight:600;color:#f0d890}
#sv .gain{position:absolute;right:20px;top:46px;color:#f0d890;font-weight:700;transition:opacity .6s}
#sv .flash{position:absolute;inset:0;box-shadow:inset 0 0 160px #c0201088;opacity:0;transition:opacity .25s}
#sv .debuff{position:absolute;left:16px;top:60px;background:#3a1a40c0;padding:4px 8px;border-radius:8px}
#svdead{position:fixed;inset:0;background:#3a0a08b0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;pointer-events:auto;color:#fff;font:16px system-ui}
#svdead h1{font:600 40px Georgia,serif;margin:0}
#svinv{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#0006;pointer-events:auto;font:13px system-ui;color:#efe6d2}
#svinv .panel{background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:14px;display:flex;gap:16px;box-shadow:0 10px 40px #000a}
#svinv .grid{display:grid;gap:3px} #svinv h3{margin:2px 0 8px;font:600 15px Georgia,serif;color:#f0d890}
#svinv .sl{width:44px;height:44px;background:#0000004d;border:1px solid #ffffff22;border-radius:6px;position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center}
#svinv .sl:hover{border-color:#f0d890}
#svinv .sl img{width:36px;height:36px;image-rendering:pixelated;pointer-events:none}
#svinv .sl b{position:absolute;right:3px;bottom:1px;font-size:12px;text-shadow:0 1px 2px #000;pointer-events:none}
#svinv .sl .du{position:absolute;left:4px;right:4px;bottom:3px;height:3px;background:#4cd964;pointer-events:none}
#svinv .sl em{position:absolute;left:3px;top:1px;font-size:9px;color:#fff8;font-style:normal;pointer-events:none}
#svinv .arrow{align-self:center;font-size:22px;color:#d9b25a}
#svinv .stats{min-width:150px;line-height:1.6} #svinv .prog{height:6px;background:#0008;border-radius:3px;overflow:hidden;width:44px}#svinv .prog i{display:block;height:100%;background:#ffb040}
#svcur{position:fixed;pointer-events:none;width:40px;height:40px;z-index:30;display:none}
#svcur img{width:40px;height:40px;image-rendering:pixelated}#svcur b{position:absolute;right:0;bottom:0;font:700 12px system-ui;color:#fff;text-shadow:0 1px 2px #000}
#svtip{position:fixed;pointer-events:none;z-index:31;background:#120d0af2;border:2px solid #888;border-radius:8px;padding:8px 10px;max-width:260px;display:none;font:13px system-ui;color:#efe6d2;line-height:1.5}
`;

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
    addEventListener('mousemove', e => { const c = $('#svcur'); c.style.left = e.clientX - 20 + 'px'; c.style.top = e.clientY - 20 + 'px'; const tp = $('#svtip'); tp.style.left = e.clientX + 16 + 'px'; tp.style.top = e.clientY + 12 + 'px'; });
    // 3D: drops and creatures live in the world scene
    this.scene = game.W.scene; this.tmp = new THREE.Vector3();
    this.ringGeo = new THREE.RingGeometry(0.28, 0.42, 24); this.ringGeo.rotateX(-Math.PI / 2);
    this.pillarGeo = new THREE.CylinderGeometry(0.06, 0.14, 1, 8, 1, true); this.pillarGeo.translate(0, 0.5, 0);
    this.ringMats = RARITY.map(r => new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.pillarMats = RARITY.map(r => new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.cubeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26); this.itemMats = new Map();
    this.maxPillars = game.W.presetName === 'low' ? 6 : 16;
  }

  // ---- messages ----
  onServer(m) {
    switch (m.t) {
      case 'inv': this.inv = m.slots; this.equip = m.equip; this.cursor = m.cursor; this.craft = m.craft || []; this.result = m.result; this.stats = m.stats || {}; if (this.on) this.g.syncHotbar(); this.render(); return true;
      case 'stat': this.stat = m; this.dead = m.dead; this.hud(); return true;
      case 'box': this.box = m; this.render(); return true;
      case 'open': this.openUi(m.kind); return true;
      case 'wallet': this.wallet = m.wallet; this.hud(); if (m.gain) this.gain('+' + m.gain); return true;
      case 'hurt': { const f = this.root.querySelector('.flash'); f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 180); this.g.shake = Math.min(1, (this.g.shake || 0) + 0.3); return true; }
      case 'died': this.dead = true; $('#svdead').style.display = 'flex'; $('#svdead .why').textContent = { fall: 'Ngã từ trên cao.', drown: 'Chết đuối.', starve: 'Chết đói.', mob: 'Bị quái hạ gục.' }[m.cause] || ''; document.exitPointerLock && document.exitPointerLock(); return true;
      case 'respawned': this.dead = false; $('#svdead').style.display = 'none'; this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; $('#c').requestPointerLock && $('#c').requestPointerLock(); return true;
      case 'mobs': this.onMobs(m.list); return true;
      case 'hit': return true;
      case 'killed': return true;
      case 'drop': this.addDrop(m.drop); return true;
      case 'undrop': this.removeDrop(m.id, m.picked); return true;
      case 'got': return true;
      case 'toast': this.g.toast({ bedSet: 'Đã đặt điểm hồi sinh ở giường.', toolBroke: 'Dụng cụ đã gãy.', craftedRare: 'Chế được đồ hiếm!', bpCorner: 'Bản Vẽ: đã đánh dấu góc thứ nhất, bấm góc đối diện.', bpTooBig: 'Vùng quá lớn (tối đa 16 × 16 × 16).', bpSaved: 'Đã vẽ xong bản vẽ.', bpPasted: 'Đã dựng theo bản vẽ.', bpMissing: 'Thiếu vật liệu để dựng theo bản vẽ.', notFood: 'Con này không ăn thứ đó.', notHungry: 'Nó no rồi, để lát nữa.', bred: 'Một con non ra đời!' }[m.key] || m.key); return true;
      case 'ate': return true;
      case 'stones': this.stones = m; if (m.at || this.ui === 'stones') this.openStones(); return true;
      case 'tp': this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; this.close(); this.g.toast('Đã tới ' + m.name); return true;
      case 'forecast': this.openForecast(m.list); return true;
    }
    return false;
  }
  gain(txt) { const e = this.root.querySelector('.gain'); if (!e) return; e.textContent = txt; e.style.opacity = 1; clearTimeout(this.gT); this.gT = setTimeout(() => e.style.opacity = 0, 1400); }
  hud() {
    if (!this.on) return;
    const s = this.stat, q = sel => this.root.querySelector(sel);
    q('.hp i').style.width = Math.max(0, 100 * s.hp / (s.maxHp || 100)) + '%';
    q('.fd i').style.width = s.hunger + '%';
    q('.air').style.display = s.air < 15 ? '' : 'none'; q('.air i').style.width = 100 * s.air / 15 + '%';
    q('.wallet').textContent = '◈ ' + (this.wallet.xu || 0).toLocaleString('vi-VN');
    const db = (s.debuffs || []).find(d => d.key === 'choang_hon'); q('.debuff').style.display = db ? '' : 'none'; if (db) q('.debuff').textContent = 'Choáng Hồn: −15 % công, −10 % tốc';
  }

  // ---- inventory UI ----
  toggle() { if (this.ui) this.close(); else this.openUi('bag'); }
  toggleBook() { if (this.ui) this.close(); else this.openBook(); }
  openUi(kind) { this.ui = kind; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex'; this.render(); }
  close() { if (!this.ui) return; this.ui = null; this.box = null; this.g.overlay = null; $('#svinv').style.display = 'none'; $('#svcur').style.display = 'none'; $('#svtip').style.display = 'none'; this.g.send({ t: 'close' }); $('#c').requestPointerLock && $('#c').requestPointerLock(); }
  slot(area, i, s, extra = '') {
    const r = s && s.d && s.d.r ? RARITY[s.d.r] : null, it = s && ITEMS[s.id];
    const du = s && s.d && s.d.dur !== undefined && it && (it.tool || it.gear) ? `<span class="du" style="width:${Math.round(36 * s.d.dur / ((it.tool && it.tool.dur) || 200))}px"></span>` : '';
    return `<div class="sl" data-a="${area}" data-i="${i}" ${extra} style="${r ? `border-color:${r.color};box-shadow:inset 0 0 10px ${r.color}55` : ''}">${s ? `<img src="${itemIcon(s.id)}">${s.n > 1 ? `<b>${s.n}</b>` : ''}${du}` : ''}</div>`;
  }
  render() {
    if (!this.ui || !this.inv) return;
    const S = this.inv, bag = `<div><h3>Túi đồ</h3><div class="grid" style="grid-template-columns:repeat(9,44px)">${S.slice(9).map((s, k) => this.slot('inv', k + 9, s)).join('')}</div><div class="grid" style="grid-template-columns:repeat(9,44px);margin-top:8px">${S.slice(0, 9).map((s, k) => this.slot('inv', k, s)).join('')}</div></div>`;
    const w = this.ui === 'table' ? 3 : 2, cr = `<div><h3>${w === 3 ? 'Bàn Thợ' : 'Chế tạo'}</h3><div style="display:flex;gap:10px"><div class="grid" style="grid-template-columns:repeat(${w},44px)">${(this.craft.length ? this.craft : new Array(w * w).fill(null)).slice(0, w * w).map((s, k) => this.slot('craft', k, s)).join('')}</div><div class="arrow">➜</div>${this.slot('result', 0, this.result, 'style="align-self:center"')}</div></div>`;
    const eq = `<div><h3>Trang bị</h3><div class="grid" style="grid-template-columns:repeat(3,44px)">${SLOTS.map(sl => this.slot('equip', sl, this.equip[sl], `data-slot="${sl}" title="${SLOT_VI[sl]}"`).replace('</div>', `<em>${{ head: 'Đầu', chest: 'Áo', legs: 'Quần', feet: 'Giày', hands: 'Găng', main: 'Vũ khí', off: 'Khiên', back: 'Lưng', neck: 'Cổ', ring1: 'Nhẫn', ring2: 'Nhẫn', belt: 'Đai' }[sl]}</em></div>`)).join('')}</div></div>`;
    const st = `<div class="stats"><h3>Chỉ số</h3>${Object.entries(this.stats).filter(([, v]) => v).map(([k, v]) => `${STAT_VI[k] || k}: <b>${v}</b>`).join('<br>') || '—'}<br>◈ ${(this.wallet.xu || 0).toLocaleString('vi-VN')}</div>`;
    let left = '';
    if (this.ui === 'depot' && this.box) left = `<div><h3>Kho Tổng</h3><div class="grid" style="grid-template-columns:repeat(9,36px);max-height:340px;overflow:auto">${this.box.slots.map((s, k) => this.slot('box', k, s)).join('')}</div></div>`;
    else if (this.ui === 'chest' && this.box) left = `<div><h3>Rương</h3><div class="grid" style="grid-template-columns:repeat(6,44px)">${this.box.slots.map((s, k) => this.slot('box', k, s)).join('')}</div></div>`;
    else if (this.ui === 'furnace' && this.box) left = `<div><h3>Lò Luyện</h3><div style="display:flex;gap:10px;align-items:center"><div class="grid">${this.slot('box', 0, this.box.slots[0])}<div class="prog"><i style="width:${Math.round(100 * (this.box.burn || 0))}%;background:#e85a2a"></i></div>${this.slot('box', 1, this.box.slots[1])}</div><div class="prog"><i style="width:${Math.round(100 * (this.box.prog || 0))}%"></i></div>${this.slot('box', 2, this.box.slots[2])}</div></div>`;
    else left = cr;
    $('#svinv .panel').innerHTML = `${this.ui === 'bag' ? eq : ''}<div style="display:flex;flex-direction:column;gap:12px">${left}${bag}</div>${this.ui === 'bag' ? st : ''}`;
    $('#svinv .panel').querySelectorAll('.sl').forEach(el => {
      el.onmousedown = e => { e.preventDefault(); const a = el.dataset.a; this.g.send({ t: 'click', area: a, i: +el.dataset.i, slot: el.dataset.slot, button: e.button === 2 ? 1 : 0, shift: e.shiftKey }); };
      el.oncontextmenu = e => e.preventDefault();
      el.onmouseenter = () => this.tip(this.stackAt(el)); el.onmouseleave = () => this.tip(null);
    });
    $('#svinv').onmousedown = e => { if (e.target.id === 'svinv' && this.cursor) this.g.send({ t: 'click', area: 'drop' }); };
    const c = $('#svcur'); c.style.display = this.cursor ? 'block' : 'none'; if (this.cursor) c.innerHTML = `<img src="${itemIcon(this.cursor.id)}">${this.cursor.n > 1 ? `<b>${this.cursor.n}</b>` : ''}`;
  }
  stackAt(el) { const a = el.dataset.a, i = +el.dataset.i; return a === 'inv' ? this.inv[i] : a === 'equip' ? this.equip[el.dataset.slot] : a === 'craft' ? this.craft[i] : a === 'result' ? this.result : a === 'box' && this.box ? this.box.slots[i] : null; }
  tip(s) {
    const tp = $('#svtip'); if (!s) { tp.style.display = 'none'; return; }
    const it = ITEMS[s.id], r = s.d && s.d.r !== undefined ? RARITY[s.d.r] : RARITY[0];
    let h = `<div style="color:${r.color};font-weight:700">${esc(itemName(s.id))}</div>`;
    if (it && it.gear) { h += `<div style="color:${r.color}">${r.vi} · ${SLOT_VI[it.gear.slot] || 'Nhẫn'}</div>`; for (const [k, v] of Object.entries(it.gear.base)) h += `${STAT_VI[k] || k} +${v}<br>`; for (const [k, v] of (s.d && s.d.rolls) || []) h += `<span style="color:#7fd06a">${STAT_VI[k] || k} +${v}</span><br>`;
      const cur = this.equip[it.gear.slot === 'ring' ? 'ring1' : it.gear.slot]; if (cur && cur !== s) h += `<div style="opacity:.7;margin-top:4px">Đang mặc: ${esc(itemName(cur.id))}</div>`; }
    if (it && it.tool) h += `${{ pick: 'Đào đá, quặng', axe: 'Chặt gỗ', shovel: 'Xúc đất, cát', sword: 'Vũ khí', hoe: 'Cuốc đất trồng' }[it.tool.type]} · bậc ${TIERS[it.tool.tier].vi}<br>Sát thương ${it.tool.dmg}${s.d && s.d.dur !== undefined ? ` · độ bền ${s.d.dur}/${it.tool.dur}` : ''}`;
    if (it && it.food) h += `Ăn: +${it.food} no`;
    tp.style.borderColor = r.color; tp.innerHTML = h; tp.style.display = 'block';
  }

  // ---- waystones and the barometer ----
  openStones() {
    const S = this.stones; if (!S) return; this.ui = 'stones'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    const here = S.list.find(q => q.id === S.at);
    $('#svinv .panel').innerHTML = `<div style="min-width:340px"><h3>Cột Ấn Khắc${here ? ' · ' + esc(here.name) : ''}</h3>${here && here.mine ? `<div style="display:flex;gap:6px;margin-bottom:10px"><input id="svname" value="${esc(here.name)}" maxlength="24" style="flex:1"><button id="svren">Đặt tên</button></div>` : ''}
      <div style="display:flex;flex-direction:column;gap:6px">${S.list.filter(q => q.id !== S.at).map(q => `<button data-go="${q.id}" style="text-align:left">➜ ${esc(q.name)} <span style="opacity:.6">(${Math.round(q.pos[0])}, ${Math.round(q.pos[2])})</span></button>`).join('') || '<i>Chưa khắc ấn cột nào khác. Chạm tay vào một Cột Ấn Khắc để ghi nhớ nó.</i>'}</div>
      <p style="opacity:.7;font-size:12px">Đi từ cột này: miễn phí. Đi từ bản đồ: tốn 1 Bùa Ấn (còn ${S.charms}).</p></div>`;
    $('#svinv .panel').querySelectorAll('[data-go]').forEach(b => b.onclick = () => this.g.send({ t: 'travel', to: b.dataset.go }));
    if ($('#svren')) $('#svren').onclick = () => this.g.send({ t: 'nameStone', id: here.id, name: $('#svname').value });
  }
  openForecast(list) {
    this.ui = 'forecast'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    const name = { clear: 'Trời quang', rain: 'Mưa', storm: 'Giông bão', fog: 'Sương mù' }, icon = { clear: '☀', rain: '☂', storm: '⚡', fog: '≋' };
    $('#svinv .panel').innerHTML = `<div style="min-width:320px"><h3>Phong Vũ Biểu</h3>${list.map((f, i) => `<div style="display:flex;gap:12px;align-items:center;margin:4px 0"><span style="width:90px;opacity:.7">${i ? '+' + i * 6 + ' giờ' : 'Bây giờ'}</span><span style="font-size:20px">${icon[f.kind]}</span><span>${name[f.kind]}</span><span style="opacity:.6">mưa ${Math.round(f.rain * 100)} %</span></div>`).join('')}</div>`;
  }

  // ---- Sổ Vạn Vật (B): every item with how to get it, generated from the same data the server uses ----
  openBook(q = '') {
    this.ui = 'book'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    if (!this.bookSrc) {
      const src = this.bookSrc = new Map(), add = (id, h) => { if (!src.has(id)) src.set(id, []); src.get(id).push(h); };
      for (const r of RECIPES) add(r.out, { kind: 'r', r });
      for (const sm of SMELT) add(sm.out, { kind: 's', from: sm.in });
      for (const sp in FAUNA) for (const [k] of FAUNA[sp].drops) add(ITEM[k], { kind: 'm', sp });
      for (let b = 1; b < BLOCKS.length; b++) for (let k = 0; k < 8; k++) for (const [id] of dropsOf(b, () => k / 8)) if (id !== b) add(id, { kind: 'd', b });
    }
    const name = k => (k.startsWith('#') ? { log: 'gỗ (bất kỳ)', stone: 'đá (bất kỳ)', leaves: 'lá', flower: 'hoa' }[k.slice(1)] : itemName(ITEM[k]));
    const how = h => h.kind === 'r' ? `<div style="display:flex;gap:8px;align-items:center"><div class="grid" style="grid-template-columns:repeat(${Math.max(...h.r.grid.map(l => l.length))},22px)">${h.r.grid.map(l => l.padEnd(Math.max(...h.r.grid.map(x => x.length)))).join('').split('').map(ch => `<div title="${ch === ' ' ? '' : esc(name(h.r.keys[ch]))}" style="width:22px;height:22px;background:#0004;border-radius:3px">${ch === ' ' ? '' : `<img src="${itemIcon(h.r.keys[ch].startsWith('#') ? ITEM[TAGS[h.r.keys[ch].slice(1)][0]] : ITEM[h.r.keys[ch]], 24)}" style="width:22px;height:22px;image-rendering:pixelated">`}</div>`).join('')}</div><span>→ ${h.r.n} · ${h.r.station === 'hand' ? 'tay' : 'Bàn Thợ'}</span></div>`
      : h.kind === 's' ? `Lò Luyện: nung ${esc(itemName(h.from))}` : h.kind === 'm' ? `Rơi từ ${esc((SPECIES[h.sp] || {}).name || h.sp)}` : `Đào ${esc(itemName(h.b))}`;
    const list = ITEMS.filter(it => it && !it.hidden && (!q || it.vi.toLowerCase().includes(q.toLowerCase()) || it.key.includes(q)));
    $('#svinv .panel').innerHTML = `<div style="width:620px;max-height:70vh;display:flex;flex-direction:column"><h3>Sổ Vạn Vật <span style="opacity:.6;font-size:12px">${list.length} món</span></h3><input id="svq" placeholder="Tìm..." value="${esc(q)}" style="margin-bottom:8px">
      <div style="overflow:auto;display:flex;flex-direction:column;gap:6px">${list.slice(0, 120).map(it => `<div style="display:flex;gap:10px;align-items:flex-start;border-bottom:1px solid #ffffff14;padding:4px 0"><img src="${itemIcon(it.id)}" style="width:32px;height:32px;image-rendering:pixelated"><div style="flex:1"><b>${esc(it.vi)}</b><div style="display:flex;flex-direction:column;gap:4px;opacity:.9">${[...new Map((this.bookSrc.get(it.id) || []).map(h => [JSON.stringify([h.kind, h.sp, h.b, h.from, h.r && h.r.grid]), h])).values()].slice(0, 3).map(how).join('') || '<i style="opacity:.6">Có sẵn trong thế giới</i>'}</div></div></div>`).join('')}</div></div>`;
    const inp = $('#svq'); inp.oninput = () => { clearTimeout(this.bq); this.bq = setTimeout(() => { this.openBook(inp.value); const n = $('#svq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 200); };
  }

  // ---- digging and attacking ----
  digNeed(b, held) { if (!this.on) return null; const d = digTime(b, held); return d.time; }
  // LMB toward the aim: the nearest creature whose box the ray crosses before any block
  aimMob(eye, dir, maxD) {
    let best = null, bd = maxD;
    for (const v of this.mobs.values()) {
      if (v.dead) continue; const [w, h] = v.size, cx = v.pos[0], cy = v.pos[1] + h / 2, cz = v.pos[2], r = Math.max(w, v.size[2]) / 2 * v.scale;
      // ray vs axis-aligned box (slab method)
      let t0 = 0, t1 = bd;
      for (let a = 0; a < 3; a++) { const lo = (a === 1 ? cy - h / 2 * v.scale : (a ? cz : cx) - r), hi = (a === 1 ? cy + h / 2 * v.scale : (a ? cz : cx) + r), o = eye[a], d = dir[a];
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = 1e9; break; } continue; }
        let ta = (lo - o) / d, tb = (hi - o) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break; }
      if (t0 <= t1 && t0 < bd) { bd = t0; best = v; }
    }
    return best ? { mob: best, d: bd } : null;
  }
  attack(eye, dir, blockD) {
    const hit = this.aimMob(eye, dir, Math.min(4, blockD ?? 4)); if (!hit) return false;
    if (performance.now() < this.atkCd) return true; this.atkCd = performance.now() + 380;
    this.g.send({ t: 'attack', id: hit.mob.id }); this.g.vm.swing = 1; return true;
  }

  // RMB on an animal: feed it the held item (server decides whether it eats and whether two in love breed)
  feed(eye, dir, blockD) {
    const hit = this.aimMob(eye, dir, Math.min(4, blockD ?? 4)); if (!hit) return false;
    this.g.send({ t: 'feed', id: hit.mob.id }); this.g.vm.swing = 1; return true;
  }

  // ---- creatures ----
  onMobs(list) {
    const seen = new Set();
    for (const [id, sp, variant, x, y, z, yaw, st, hp, elite, age, mods] of list) {
      seen.add(id); let v = this.mobs.get(id);
      if (!v) {
        const c = createCreature(sp, variant), F = FAUNA[sp], S = SPECIES[sp] || { size: [0.6, 0.8, 0.8] }, E = elite ? ELITE[elite] : null;
        v = { id, sp, c, pos: [x, y, z], to: [x, y, z], yaw, toYaw: yaw, st, size: S.size, scale: (F.scale || 1) * (E ? E.scale : 1), life: F.life, dead: false, t: 0, elite, mods };
        c.root.scale.setScalar(v.scale); c.root.position.set(x, y, z); this.scene.add(c.root);
        if (E) { const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: E.color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.scale.setScalar(2.4 * S.size[0] + 1); ring.position.y = 0.05; c.root.add(ring); v.ring = ring;
          v.label = this.label(`${E.vi} ${S.name}`, E.color, (mods || []).map(k => MODS[k].vi).join(' · ')); v.label.position.y = S.size[1] + 0.6; c.root.add(v.label); }
        this.mobs.set(id, v);
      }
      v.to = [x, y, z]; v.toYaw = yaw; v.st = st; v.hp = hp; v.age = age; v.dead = st === 6;
    }
    for (const [id, v] of this.mobs) if (!seen.has(id)) { this.scene.remove(v.c.root); v.c.dispose(); if (v.label) v.label.material.map.dispose(); this.mobs.delete(id); }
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
    let mat = this.itemMats.get(id);
    if (!mat) { const tex = new THREE.TextureLoader().load(itemIcon(id, 32)); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }); this.itemMats.set(id, mat); }
    const item = (typeof id === 'number' && id < 1000 && KIND[id] !== 1) ? new THREE.Mesh(this.cubeGeo, mat) : new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), mat);
    item.position.y = 0.35; grp.add(item);
    if (r >= 1 || id === 'xu') { const ring = new THREE.Mesh(this.ringGeo, this.ringMats[r]); ring.scale.setScalar(0.8 + r * 0.25); ring.position.y = 0.04; grp.add(ring); }
    let pillar = null; if (r >= 2) { pillar = new THREE.Mesh(this.pillarGeo, this.pillarMats[r]); pillar.scale.set(1 + r * 0.3, [0, 0, 2, 4, 8, 12][r], 1 + r * 0.3); grp.add(pillar); }
    let label = null; if (r >= 1) { label = this.label(itemName(id), RARITY[r].color); label.scale.set(1.6, 0.4, 1); label.position.y = 0.95; grp.add(label); }
    grp.position.set(d.pos[0], d.pos[1] - 0.6, d.pos[2]); this.scene.add(grp);
    this.drops.set(d.id, { d, grp, item, pillar, label, t: Math.random() * 6, born: performance.now() });
    if (r >= 2) this.g.audio && this.g.audio.ui && this.g.audio.ui();
  }
  removeDrop(id, picked) { const v = this.drops.get(id); if (!v) return; this.scene.remove(v.grp); if (v.label) v.label.material.map.dispose(); if (v.item.geometry !== this.cubeGeo) v.item.geometry.dispose(); this.drops.delete(id); }

  update(dt, P) {
    // creatures: interpolate to the last snapshot, animate
    const ACT = ['idle', 'walk', 'eat', 'run', 'run', 'sleep', 'die', 'attack'];
    for (const v of this.mobs.values()) {
      const k = Math.min(1, dt * 8), dx = v.to[0] - v.pos[0], dz = v.to[2] - v.pos[2];
      v.pos[0] += dx * k; v.pos[1] += (v.to[1] - v.pos[1]) * k; v.pos[2] += dz * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      const speed = Math.hypot(dx, dz) * 8; v.t += dt;
      const a = !v.life ? 1 : v.age < v.life.adult ? v.age / v.life.adult : v.age > v.life.span * 0.8 ? 1.4 : 1;
      v.c.root.position.set(v.pos[0], v.pos[1], v.pos[2]);
      v.c.update(dt, { speed, yaw: v.yaw, headPitch: 0, action: v.st === 1 && speed < 0.2 ? 'idle' : ACT[v.st] || 'idle', age: a, t: v.t });
    }
    // drops: float, spin, labels within 8 m, magnet pickup, pillar cap
    const now = performance.now(); let pillars = 0;
    for (const [id, v] of this.drops) {
      v.t += dt; v.item.position.y = 0.35 + Math.sin(v.t * 2) * 0.06; v.item.rotation.y = v.t * 1.4;
      const d = Math.hypot(v.grp.position.x - P.pos[0], v.grp.position.y + 0.6 - (P.pos[1] + 0.9), v.grp.position.z - P.pos[2]);
      if (v.label) v.label.visible = d < 8 || (v.d.r || 0) >= 4;
      if (v.pillar) { v.pillar.visible = pillars < this.maxPillars; if (v.pillar.visible) pillars++; }
      const reach = v.d.stack.id === 'xu' ? 3.4 : 2.2;
      if (d < reach && now - (v.tried || 0) > 400 && !this.dead) { v.tried = now; this.g.send({ t: 'pickup', id }); }
      if (v.d.stack.id === 'xu' && d < 3.4) { v.grp.position.x += (P.pos[0] - v.grp.position.x) * Math.min(1, dt * 6); v.grp.position.z += (P.pos[2] - v.grp.position.z) * Math.min(1, dt * 6); }
    }
  }
}
