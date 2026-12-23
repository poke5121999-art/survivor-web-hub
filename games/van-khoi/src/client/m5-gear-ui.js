// M5 class/gear pass, client side: icons of the new items (drawn by code, same 16-pixel style as the rest), tooltip lines
// for requirements, enhancement, set bonuses, crossbow and steam canister, the anvil panel, the crossbow's bolts and the
// x-ray labels of Kính Soi Máy. The server decides everything (src/server/m5-class.js).
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { ITEMS, ITEM, itemName } from '../shared/data/items.js?v=20261223a';
import { unmetReq, SET_BONUS } from '../shared/inventory.js?v=20261223a';
import { enhCost, enhLevel, ENH_MAX, stackName } from '../shared/enhance.js?v=20261223a';
import { CLASSES } from '../shared/data/classes.js?v=20261223a';
import { GUNS, ATTACH, SLOT_ORDER, SLOT_NAME } from '../shared/data/guns.js?v=20261223a';   // M8 tooltips
import { gunStats } from '../shared/guns.js?v=20261223a';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SET_VI = { leather: 'Da', copper: 'Đồng', iron: 'Sắt', steel: 'Thép' };

// ---- icons ---------------------------------------------------------------------------------------------------------------------
const BILLET = { phoi_dong: ['#c87437', '#e8a068', '#8a4a22'], phoi_sat: ['#8e939c', '#c0c6ce', '#5a5f66'], phoi_thep: ['#c9cfd6', '#f0f4f8', '#7a828c'] };
// draws the icon of a new item into g (16 px grid scaled by s); returns false when the item is not one of ours
export function drawM5Icon(it, g, px, s) {
  const k = it.key;
  if (BILLET[k]) { const [a, b, d] = BILLET[k]; px(2, 8, 12, 4, d); px(3, 6, 10, 5, a); px(4, 5, 8, 1, b); px(4, 6, 8, 1, b); px(3, 11, 10, 1, d); px(5, 8, 1, 2, d); px(9, 7, 1, 2, d); px(2, 7, 1, 1, b); return true; }
  if (k === 'bot_tinh_luyen') { px(3, 11, 10, 2, '#8a7a5a'); px(4, 9, 8, 3, '#d8c9a0'); px(5, 7, 6, 3, '#e8dcb8'); px(6, 5, 4, 3, '#f4ecd0'); px(7, 4, 2, 2, '#fffaf0'); px(10, 6, 1, 1, '#9fe8d0'); px(4, 8, 1, 1, '#9fe8d0'); px(11, 10, 1, 1, '#9fe8d0'); return true; }
  if (k === 'da_tay_an') {
    px(3, 5, 10, 8, '#56677a'); px(4, 4, 8, 1, '#7f93a8'); px(4, 5, 8, 7, '#8da0b4'); px(5, 6, 3, 2, '#b3c3d2'); px(4, 12, 8, 1, '#3d4a58');
    g.strokeStyle = '#d9b25a'; g.lineWidth = 1.2 * s; g.beginPath(); g.arc(8 * s, 9 * s, 3 * s, 0, 7); g.stroke(); px(7.4, 6.6, 1.2, 4.8, '#d94a3a'); px(5.6, 8.4, 4.8, 1.2, '#d94a3a'); return true;
  }
  if (k === 'no_tre') {
    g.lineCap = 'round'; g.strokeStyle = '#7a6a2a'; g.lineWidth = 2.4 * s; g.beginPath(); g.moveTo(1.5 * s, 6.5 * s); g.quadraticCurveTo(8 * s, 0.5 * s, 14.5 * s, 6.5 * s); g.stroke();
    g.strokeStyle = '#c9b85a'; g.lineWidth = 1.4 * s; g.beginPath(); g.moveTo(1.5 * s, 6.5 * s); g.quadraticCurveTo(8 * s, 0.5 * s, 14.5 * s, 6.5 * s); g.stroke();
    g.strokeStyle = '#efe6d2'; g.lineWidth = 0.7 * s; g.beginPath(); g.moveTo(1.5 * s, 6.5 * s); g.lineTo(8 * s, 9.5 * s); g.lineTo(14.5 * s, 6.5 * s); g.stroke();
    px(7, 6, 2, 8, '#6b4423'); px(7, 6, 1, 8, '#8a5a32'); px(6, 11, 4, 1, '#3a2a1e'); px(7.5, 2.5, 1, 7, '#e8e0cc'); px(7, 1.5, 2, 2, '#4a4f56'); px(7.5, 0.5, 1, 1, '#8a929c'); return true;
  }
  if (k === 'steam_ballista') {   // Nỏ Hơi: a steel prod, a brass boiler under the stock, a gauge
    g.lineCap = 'round'; g.strokeStyle = '#565d66'; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(1.5 * s, 6 * s); g.quadraticCurveTo(8 * s, 0.5 * s, 14.5 * s, 6 * s); g.stroke();
    g.strokeStyle = '#aab2bc'; g.lineWidth = 1.4 * s; g.beginPath(); g.moveTo(1.5 * s, 6 * s); g.quadraticCurveTo(8 * s, 0.5 * s, 14.5 * s, 6 * s); g.stroke();
    g.strokeStyle = '#efe6d2'; g.lineWidth = 0.7 * s; g.beginPath(); g.moveTo(1.5 * s, 6 * s); g.lineTo(8 * s, 9 * s); g.lineTo(14.5 * s, 6 * s); g.stroke();
    px(6.5, 3, 3, 9, '#8a929c'); px(5.5, 7, 5, 5, '#c99a3a'); px(5.5, 7, 5, 1, '#e8c060'); px(5.5, 11, 5, 1, '#8a6a24'); px(10.5, 8, 2, 2, '#d8f0f0'); px(11, 8.6, 1, 0.8, '#b8322a'); px(7, 12, 2, 3, '#4a2f1c'); px(7.5, 1.5, 1, 6, '#e8e0cc'); px(7, 0.5, 2, 2, '#c99a3a'); return true;
  }
  if (k === 'ten_tre') { for (let i = 0; i < 9; i++) px(3 + i, 12 - i, 1.6, 1.6, i < 2 ? '#7a6a2a' : '#d8c878'); px(11, 3, 3, 3, '#4a4f56'); px(12, 2, 2, 2, '#8a929c'); px(1, 12, 3, 2, '#efe6d2'); px(2, 10, 3, 2, '#efe6d2'); return true; }
  if (k === 'steam_canister') {
    px(5, 3, 6, 11, '#6a727c'); px(6, 3, 1, 11, '#c9cfd6'); px(10, 4, 1, 9, '#4a4f56'); px(5, 6, 6, 1, '#3d4248'); px(5, 11, 6, 1, '#3d4248'); px(6, 2, 4, 1, '#b8683a'); px(7, 0, 2, 2, '#d9b25a');
    g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(8 * s, 8.5 * s, 1.8 * s, 0, 7); g.fill(); g.strokeStyle = '#a8832e'; g.lineWidth = 0.8 * s; g.stroke(); px(8, 7.4, 0.8, 1.6, '#d94a3a');
    px(11.5, 0.5, 2, 1.6, '#ffffffcc'); px(12.5, 1.6, 2, 1.4, '#ffffff88'); return true;
  }
  return false;
}

// ---- tooltip lines -------------------------------------------------------------------------------------------------------------
export const whoOf = st => ({ id: (st && st.id) || null, level: (st && st.level) || 1 });
export function tipExtra(s, who, equip) {
  const it = ITEMS[s.id]; if (!it) return ''; let h = '';
  if (it.req) {
    const bad = unmetReq(s, who), lvBad = bad.find(b => b.k === 'lv'), jobBad = bad.find(b => b.k === 'job'), R = '#ff6a5a', G = '#9fe08a';
    if (it.req.lv) h += `<div style="color:${lvBad ? R : G}" data-req="${lvBad ? 'bad' : 'ok'}">Yêu cầu: cấp ${it.req.lv}${lvBad ? ` (bạn cấp ${lvBad.have})` : ''}</div>`;
    if (it.req.job) h += `<div style="color:${jobBad ? R : G}" data-req="${jobBad ? 'bad' : 'ok'}">Yêu cầu: lớp ${esc((CLASSES[it.req.job] || {}).vi || it.req.job)}</div>`;
  }
  if (it.gear) {
    const lv = enhLevel(s); h += `<div style="color:#f0d890">Cường hoá +${lv}/${ENH_MAX}${lv ? ` · chỉ số gốc ×${(1 + 0.05 * lv).toFixed(2)}` : ''}</div>`;
    if (it.gear.set) {
      let n = 0; for (const e of Object.values(equip || {})) if (e && ITEMS[e.id] && ITEMS[e.id].gear && ITEMS[e.id].gear.set === it.gear.set) n++;
      const nm = { hp: 'Máu', def: 'Thủ', atk: 'Công', crit: 'Chí mạng %' };
      h += `<div style="margin-top:4px;opacity:.9">Bộ ${SET_VI[it.gear.set] || it.gear.set} (${n}/6)</div>` + SET_BONUS.map(([need, b]) => `<div style="font-size:12px;color:${n >= need ? '#9fe08a' : '#8a8478'}">(${need}) ${Object.entries(b).map(([k, v]) => `+${v} ${nm[k] || k}`).join(', ')}</div>`).join('');
    }
  }
  if (it.gun) {   // M8: the gun's numbers with its attachments, what is loaded, how to fit / remove attachments
    const att = (s.d && s.d.att) || {}, S = gunStats(it.gun, att), G = GUNS[it.gun], f = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
    h += `<div style="color:#f0d890">${f(S.dmg)}${S.pellets > 1 ? ' × ' + S.pellets + ' viên' : ''} sát thương · ${f(G.rps)} phát/s${S.auto ? ' (liên thanh)' : ''} · tầm ${Math.round(S.range)} m</div>`;
    h += `<div>Băng ${(s.d && s.d.mag) | 0}/${S.mag} ${esc(itemName(ITEM[(s.d && s.d.ammo) || S.ammo]))} · nạp ${f(S.perShell ? S.reload : S.reload)} s${S.perShell ? '/viên' : ''}${S.pierce > 1 ? ' · xuyên ' + S.pierce : ''} · trúng đầu ×${f(S.head)}</div>`;
    const fitted = SLOT_ORDER.filter(k => att[k]).map(k => `${SLOT_NAME[k]}: ${esc(ATTACH[att[k]].vi)}`);
    h += `<div style="opacity:.85">${fitted.length ? fitted.join(' · ') : 'Chưa lắp phụ kiện'}</div>`;
    h += `<div style="opacity:.7;font-size:12px">Chuột trái bắn, chuột phải ngắm, R nạp. Cầm phụ kiện thả lên súng để lắp; chuột phải lên súng để tháo phụ kiện cuối.</div>`;
  }
  if (it.att) { const fits = Object.keys(GUNS).filter(g => GUNS[g].slots[ATTACH[it.att].slot] && GUNS[g].slots[ATTACH[it.att].slot].includes(it.att)).map(g => esc(GUNS[g].vi)); h += `<div style="color:#b8d8f0">Ô ${SLOT_NAME[ATTACH[it.att].slot]} · lắp được: ${fits.join(', ')}</div>`; }
  if (it.ranged) h += `<div>Bắn mũi tên theo tâm ngắm: ${it.ranged.dmg} sát thương · nạp ${it.ranged.reload} s · tốn ${esc(itemName(ITEM[it.ranged.ammo]))}</div><div style="opacity:.7;font-size:12px">Chuột trái để bắn. Không tự nhắm.</div>`;
  if (it.canister) h += `<div style="color:#b8d8f0">Hơi: ${(s.d && s.d.steam) || 0}/${it.canister.max}</div><div style="opacity:.8;font-size:12px">${esc(it.lore)}</div>`;
  else if (it.lore && !it.named) h += `<div style="opacity:.8;font-size:12px">${esc(it.lore)}</div>`;
  return h;
}
export function m5Toast(m) {
  const nm = m.item !== undefined && ITEMS[m.item] ? itemName(m.item) : '';
  switch (m.key) {
    case 'reqUnmet': return `Chưa đủ điều kiện mang ${nm}`;
    case 'noAmmo': return nm ? `Hết ${nm}` : 'Hết Tên Tre';
    case 'attNo': return `${nm} không lắp vừa khẩu này`;
    case 'attOn': return `Đã lắp ${nm}`;
    case 'attOff': return `Đã tháo ${nm}`;
    case 'bagFull': return 'Túi đầy';
    case 'ammoKind': return `Ống phóng nạp ${nm}`;
    case 'nightShift': return `Ca Đêm: máy đã chạy thêm ${m.n} giây khi bạn vắng`;
    case 'noSteam': return 'Hết hơi: cần một Bình Hơi đã nạp';
    case 'boilerCold': return 'Nồi Hơi chưa đun (cần lửa và nước)';
    case 'canisterFull': return 'Bình Hơi đã đầy';
    case 'canisterCharged': return `Đã nạp hơi: ${m.n}/100`;
    case 'canisterEmpty': return 'Bình Hơi hết hơi';
    case 'enhNotGear': return 'Chỉ cường hoá được trang bị';
    case 'enhMax': return `${nm} đã đạt +${ENH_MAX}`;
    case 'enhMissing': return 'Thiếu vật liệu cường hoá';
  }
  return null;
}

// ---- the anvil panel (left column of the inventory screen) -----------------------------------------------------------------------
export function anvilHtml(surv) {
  const have = k => { let n = 0; for (const s of surv.inv || []) if (s && s.id === ITEM[k]) n += s.n; return n; };
  const rows = [];
  const add = (area, ref, s, where) => {
    const it = s && ITEMS[s.id]; if (!it || !it.gear) return; const c = enhCost(s), lv = enhLevel(s);
    const chips = c ? c.map(([k, n]) => `<span class="enc${have(k) >= n ? '' : ' no'}" data-k="${k}">${esc(itemName(ITEM[k]))} ${have(k)}/${n}</span>`).join('') : '<span class="enc">Đã tối đa</span>';
    const ok = c && c.every(([k, n]) => have(k) >= n);
    rows.push(`<div class="enr"><div class="sl en-ic" data-ea="${area}" data-ei="${ref}"><img src="${surv.iconOf(s.id)}"></div><div class="enn"><b>${esc(stackName(s, itemName(s.id)))}</b><small>${where} · +${lv}${c ? ` → +${lv + 1}` : ''}</small><div class="enm">${chips}</div></div><button class="enb" data-area="${area}" data-ref="${ref}" ${ok ? '' : 'disabled'}>${c ? 'Cường hoá' : '—'}</button></div>`);
  };
  for (const [sl, s] of Object.entries(surv.equip || {})) add('equip', sl, s, 'Đang mặc');
  (surv.inv || []).forEach((s, i) => add('inv', i, s, 'Trong túi'));
  return `<div class="anv"><h3>Đe sắt · Cường hoá +1…+${ENH_MAX}</h3><div class="ent">Phôi theo kỷ của món đồ (đồng, sắt, thép), Bột Tinh Luyện; từ +4 cần thêm Đá Tẩy Ấn. Mỗi cấp +5 % chỉ số gốc.</div><div class="enl">${rows.join('') || '<i style="opacity:.7">Không có trang bị nào để cường hoá.</i>'}</div></div>`;
}
export const ANVIL_CSS = `
#svinv .anv{min-width:430px;max-width:470px} #svinv .anv .ent{opacity:.75;font-size:12px;margin:-2px 0 8px} #svinv .enl{display:flex;flex-direction:column;gap:5px;max-height:300px;overflow:auto;padding-right:4px}
#svinv .enr{display:flex;gap:9px;align-items:center;padding:4px 6px;background:#0003;border:1px solid #ffffff14;border-radius:7px} #svinv .en-ic{flex:none;cursor:default}
#svinv .enn{flex:1;min-width:0} #svinv .enn b{display:block;font-size:13px} #svinv .enn small{opacity:.65;font-size:11px} #svinv .enm{display:flex;gap:5px;flex-wrap:wrap;margin-top:2px}
#svinv .enc{font-size:11px;padding:1px 6px;border-radius:9px;background:#d9b25a22;border:1px solid #d9b25a55} #svinv .enc.no{background:#ff6a5a22;border-color:#ff6a5a88;color:#ffb0a4}
#svinv .enb{padding:6px 10px;font-size:12px} #svinv .enb:disabled{opacity:.35;cursor:default}
#xray{position:fixed;inset:0;pointer-events:none;z-index:19;overflow:hidden} #xray div{position:absolute;transform:translate(-50%,-120%);padding:2px 7px;border-radius:8px;background:#0c1620d8;border:1px solid #6fd0ff;color:#cfeeff;font:600 11px system-ui;white-space:nowrap;text-shadow:0 1px 1px #000}
#xray div.bad{border-color:#ff6a5a;color:#ffd0c8}
`;

// ---- the crossbow's bolts, the x-ray labels, shooting --------------------------------------------------------------------------------------
export class M5Gear {
  constructor(surv) {
    this.s = surv; this.g = surv.g; this.cd = 0; this.reload = null; this.bolts = new Map(); this.free = []; this.xr = []; this.labels = [];
    if (!document.getElementById('m5css')) { const st = document.createElement('style'); st.id = 'm5css'; st.textContent = ANVIL_CSS; document.head.appendChild(st); }
    document.body.insertAdjacentHTML('beforeend', '<div id="xray"></div>'); this.xel = document.getElementById('xray');
    const sc = this.g.W.scene;
    this.geo = new THREE.BoxGeometry(0.035, 0.035, 0.5); this.tipGeo = new THREE.BoxGeometry(0.06, 0.06, 0.1); this.trGeo = new THREE.BoxGeometry(0.02, 0.02, 2.6);
    this.mats = { shaft: new THREE.MeshBasicMaterial({ color: 0xd8c878 }), tip: new THREE.MeshBasicMaterial({ color: 0x4a4f56 }), trail: new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }) };
    this.scene = sc;
  }
  mesh() {
    let m = this.free.pop(); if (m) return m;
    m = new THREE.Group(); const a = new THREE.Mesh(this.geo, this.mats.shaft), t = new THREE.Mesh(this.tipGeo, this.mats.tip), r = new THREE.Mesh(this.trGeo, this.mats.trail); t.position.z = 0.3; r.position.z = -1.5; m.add(a, t, r); this.scene.add(m); return m;
  }
  // LMB with a crossbow in hand: the server shoots along the crosshair (the camera's own direction). Returns true when the click is ours.
  shoot() {
    const g = this.g, s = this.s; if (!s.on || s.dead || g.overlay) return false;
    const held = g.hotbar[g.sel], it = held >= 1000 ? ITEMS[held] : null; if (!it || !it.ranged) return false;
    const now = performance.now(); if (now < this.cd) return true;
    this.cd = now + (this.reload ?? it.ranged.reload) * 1000 * 0.92;
    g.send({ t: 'shoot', dir: g.player.dir(), sel: g.sel }); g.vm.swing = 1; return true;
  }
  onServer(m) {
    const g = this.g;
    switch (m.t) {
      case 'bolt': {
        const b = { id: m.id, o: m.o, d: m.d, v: m.v, t: 0, mine: m.who === g.myId, mesh: this.mesh() }; this.bolts.set(m.id, b);
        const heavy = m.w === 'steam_ballista'; b.mesh.scale.setScalar(heavy ? 1.9 : 1);   // Nỏ Hơi: a thicker bolt and a puff of steam from the muzzle
        if (heavy) { const P = g.skills && g.skills.pool; if (P) { const c = g.skills.colour('steam'), n = (g.fx ? g.fx.quality : 1) * 14; for (let i = 0; i < n; i++) P.spark(m.o[0] + m.d[0] * 0.9, m.o[1] - 0.2 + m.d[1] * 0.9, m.o[2] + m.d[2] * 0.9, m.d[0] * 3 + (Math.random() - 0.5) * 1.6, m.d[1] * 3 + Math.random() * 0.8, m.d[2] * 3 + (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.4, 0.16, c); } }
        if (b.mine) { const p = g.player, d = m.d, r = [-d[2], 0, d[0]], rl = Math.hypot(r[0], r[2]) || 1; b.off = [r[0] / rl * 0.22, -0.16, r[2] / rl * 0.22]; }
        return true;
      }
      case 'boltEnd': { const b = this.bolts.get(m.id); if (b) { this.bolts.delete(m.id); b.mesh.visible = false; this.free.push(b.mesh); } this.impact(m.at, m.hit); return true; }
      case 'shot': { this.reload = m.reload; const p = g.player; p.pitch = Math.min(1.5, p.pitch + (m.recoil || 0) * Math.PI / 180 * 0.5); if (g.audio && g.audio.ui) g.audio.ui(); return true; }
      case 'xray': this.xr = m.list || []; return true;
      case 'enhanced': g.toast(`Cường hoá thành công: +${m.lv}`, itemName(m.item)); return true;
    }
    return false;
  }
  impact(at, hit) {
    const P = this.g.skills && this.g.skills.pool; if (!P) return; const c = this.g.skills.colour(hit ? '#ff9a6a' : '#d8c878'), n = hit ? 10 : 5;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), v = hit ? 3 : 2; P.spark(at[0], at[1], at[2], Math.cos(a) * r * v, e * v + 1, Math.sin(a) * r * v, 0.35, 0.07, c, 0, 6); }
  }
  update(dt) {
    if (this.bolts.size) for (const [id, b] of this.bolts) {   // (an empty Map still made an iterator every frame)
      b.t += dt; const dist = b.v * b.t, m = b.mesh, k = b.mine ? Math.max(0, 1 - dist / 10) : 0, off = b.off || [0, 0, 0];
      m.position.set(b.o[0] + b.d[0] * (dist + 0.5) + off[0] * k, b.o[1] + b.d[1] * (dist + 0.5) + off[1] * k, b.o[2] + b.d[2] * (dist + 0.5) + off[2] * k);
      m.lookAt(m.position.x + b.d[0], m.position.y + b.d[1], m.position.z + b.d[2]); m.visible = true;
      if (b.t > 2) { this.bolts.delete(id); m.visible = false; this.free.push(m); }   // the server's boltEnd never came: do not leave it flying
    }
    this.drawXray();
  }
  drawXray() {
    const L = this.xr, el = this.xel; if (!L.length) { if (this.labels.length) { el.innerHTML = ''; this.labels = []; } return; }
    while (this.labels.length < L.length) { const d = document.createElement('div'); el.appendChild(d); this.labels.push(d); }
    while (this.labels.length > L.length) this.labels.pop().remove();
    const cam = this.g.W.camera, v = new THREE.Vector3();
    L.forEach(([x, y, z, used, cap, rpm, why], i) => {
      const d = this.labels[i]; v.set(x + 0.5, y + 1.2, z + 0.5).project(cam);
      if (v.z > 1 || v.z < -1) { d.style.display = 'none'; return; }
      d.style.display = ''; d.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; d.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
      d.className = why ? 'bad' : ''; d.textContent = `⚙ ${used}/${cap} L · ${rpm} rpm${why ? ' · ' + why : ''}`;
    });
  }
}
