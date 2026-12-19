// Giao diện DOM của Hầm Rút Bài: HUD, màn sảnh, thẻ rút phòng, thẻ kỹ năng, mở rương, kết quả, Hầm Pass. Toàn bộ chữ tiếng Việt có dấu.
// Không có luật chơi ở đây: ui chỉ vẽ và báo lại qua callback.
import { SKILL_BY_ID, ENEMIES, RARITIES, GEAR_SLOTS, HEROES, PASS_TIERS, PASS_XP_PER_TIER, passReward, MAX_GEAR_LEVEL, CHAPTER_ROOMS, BOSS_DEPTH, DAILY_KEYS, CHAPTERS, STREAK_REWARDS, GEM_EXCHANGE, GEM_CHEST_COST, GEM_CHEST_ODDS, GEM_DIRECT, CHARM_KINDS } from './data.js';
import { RISK_NAMES } from './sim.js';
import { levelFromXp, upgradeCost, sellValue, itemStatText, itemPower, itemValue } from './meta.js';

export const $ = id => document.getElementById(id);
const ic = n => `icons/${n}.png`;
export const show = (...ids) => ids.forEach(i => $(i).classList.remove('hide'));
export const hide = (...ids) => ids.forEach(i => $(i).classList.add('hide'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = n => Math.round(n).toLocaleString('vi-VN');

export function toast(text, ms = 2200) {
  const d = document.createElement('div'); d.textContent = text; $('toast').appendChild(d); setTimeout(() => d.remove(), ms);
}

// ---------- số sát thương nổi ----------
const dmgPool = []; let dmgI = 0;
export function dmgNumber(px, py, text, cls = '') {
  let el = dmgPool[dmgI]; if (!el) { el = document.createElement('b'); $('dmg').appendChild(el); dmgPool[dmgI] = el; }
  dmgI = (dmgI + 1) % 36;
  el.className = cls; el.textContent = text; el.style.left = px + 'px'; el.style.top = py + 'px';
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}

// ---------- HUD ----------
let last = {};
export function hud(sim, meta) {
  const p = sim.p, hp = Math.max(0, Math.ceil(p.hp)), pct = Math.max(0, p.hp / p.maxHp * 100).toFixed(1);
  if (last.hp !== hp + '/' + p.maxHp) { last.hp = hp + '/' + p.maxHp; $('hpFill').style.width = pct + '%'; $('hpText').textContent = `${hp} / ${Math.round(p.maxHp)}`; $('hpFill').parentNode.classList.toggle('low', p.hp / p.maxHp < 0.3); }
  const gold = Math.floor(meta.d.gold + sim.run.gold - sim.run.banked);
  if (last.gold !== gold) { last.gold = gold; $('runGold').textContent = fmt(gold); }
  const lv = levelFromXp(meta.d.xp + Math.floor(sim.run.xp - sim.run.xpBanked));
  const xk = lv.level + ':' + lv.into;
  if (last.xp !== xk) { last.xp = xk; $('xpFill').style.width = (lv.into / lv.need * 100) + '%'; $('xpText').textContent = `Cấp ${lv.level}`; }
  const d = sim.room ? sim.room.card : null;
  const rk = (d ? d.kind : '') + (sim.run.depth);
  if (last.room !== rk) {
    last.room = rk; $('roomNo').textContent = sim.run.depth === 0 ? 'Chuẩn bị' : sim.mode === 'vault' ? 'Hầm kho báu' : d && d.kind === 'boss' ? 'TRÙM CUỐI' : `Phòng ${d ? d.depth : sim.run.depth}/${BOSS_DEPTH}`;
    $('roomName').textContent = d ? d.name : '';
  }
  bossBar(sim);
  const sk = Object.entries(sim.skills).map(([k, v]) => k + v).join();
  if (last.sk !== sk) { last.sk = sk; $('skillStrip').innerHTML = Object.entries(sim.skills).map(([id, v]) => `<div class="sk" title="${esc(SKILL_BY_ID[id].name)}"><img src="${ic(id)}" alt=""><b>${v}</b></div>`).join(''); }
}
export function resetHudCache() { last = {}; }
export function bossBar(sim) {
  const b = sim.enemies.find(e => e.boss), el = $('bossBar');
  if (!b) { el.classList.add('hide'); return; }
  el.classList.remove('hide'); if (last.bossName !== b.type) { last.bossName = b.type; $('bossName').textContent = ENEMIES[b.type].name; }
  $('bossFill').style.width = Math.max(0, b.hp / b.maxHp * 100) + '%';
}

// ---------- sảnh ----------
export function renderHome(meta, extra = {}) {
  const d = meta.d, lv = levelFromXp(d.xp);
  $('hLevel').textContent = lv.level; $('hXpFill').style.width = (lv.into / lv.need * 100) + '%'; $('hXpText').textContent = lv.level >= 30 ? 'Tối đa' : `${fmt(lv.into)} / ${fmt(lv.need)} XP`;
  $('hGold').textContent = fmt(d.gold); $('hGems').textContent = fmt(d.gems);
  const hero = HEROES.find(h => h.id === d.hero) || HEROES[0];
  $('heroName').textContent = hero.name; $('hHeroName').textContent = hero.name;
  $('heroState').textContent = d.heroes.length > 1 ? `${d.heroes.indexOf(d.hero) + 1} / ${d.heroes.length} trang phục` : 'Trang phục khác mở ở Hầm Pass';
  document.querySelectorAll('.heropick .arr').forEach(b => b.classList.toggle('hide', d.heroes.length < 2));
  $('gearRow').innerHTML = GEAR_SLOTS.map(s => {
    const it = d.gear[s.id], can = it && it.lvl < MAX_GEAR_LEVEL && d.gold >= upgradeCost(it);
    if (!it) return `<button class="gearslot empty" data-act="gear" data-slot="${s.id}" aria-label="${s.name}"><img src="${ic('g-' + s.id)}" alt=""><small>${s.name}</small></button>`;
    return `<button class="gearslot ${can ? 'can' : ''}" data-act="gear" data-slot="${s.id}" style="--rc:${RARITIES[it.rarity].color}" aria-label="${esc(it.name)}"><img src="${ic('g-' + s.id)}" alt=""><b>+${it.lvl}</b><small>${s.name}</small></button>`;
  }).join('');
  $('vaultTxt').textContent = `Hầm kho báu ${d.keys.n}/${DAILY_KEYS}`;
  $('vaultBtn').classList.toggle('off', d.keys.n <= 0);
  $('passTxt').textContent = `Hầm Pass ${meta.passTier}/${PASS_TIERS}`;
  $('adBtn').classList.toggle('hide', !extra.adOk);
  $('shopBtn').classList.toggle('dot', !!extra.dealBadge);
  // chương: mở chương 2 sau lần hạ trùm đầu tiên
  const open2 = meta.ch2Open, cur = open2 && d.flags.chapter === 2 ? 2 : 1;
  document.querySelectorAll('#chapRow .chap').forEach(b => { const n = +b.dataset.ch, lock = n === 2 && !open2; b.classList.toggle('lock', lock); b.classList.toggle('on', n === cur); b.querySelector('small').textContent = lock ? 'Hạ Vua Xương để mở' : CHAPTERS[n].name; b.setAttribute('aria-disabled', lock); });
  // rương chuỗi ngày
  const sk = meta.streakInfo(), nxt = STREAK_REWARDS[(sk.nextN - 1) % STREAK_REWARDS.length];
  $('streakTxt').textContent = sk.claimed ? `Chuỗi ${sk.n} ngày · mai: ${nxt.label}` : `Nhận rương chuỗi ngày ${sk.nextN}: ${nxt.label}`;
  $('streakBtn').classList.toggle('ready', !sk.claimed);
}

// ---------- rút phòng ----------
const rwLabel = r => r.kind === 'shop' ? ['Mua đồ bằng vàng', 'coin'] : r.kind === 'gold' ? [`+${fmt(r.amount)} vàng`, 'r-gold'] : r.kind === 'skill' ? [r.n > 1 ? `Chọn ${r.n} kỹ năng` : 'Chọn 1 kỹ năng', 'r-skill'] : r.kind === 'heal' ? [`Hồi ${Math.round(r.frac * 100)}% máu`, 'r-heal'] : [`Rương ${RARITIES[r.rarity].name.toLowerCase()}`, r.rarity >= 3 ? 'r-chest-gold' : 'r-chest'];
export function enemyLine(card) { if (card.kind === 'shop') return 'Không có quái. Dừng chân tiêu vàng trong túi: máu, kỹ năng, rương'; return card.enemies.map(e => `${e.elite ? 'Tinh anh ' : ''}${ENEMIES[e.type].plural} ×${e.n}`).join(' · '); }
export function cardHtml(c, i) {
  const [rt, ri] = rwLabel(c.reward), lead = c.kind === 'vault' ? 'r-chest-gold' : c.kind === 'shop' ? 'h-Rogue_Hooded' : 'e-' + (c.kind === 'boss' ? 'boss' : c.enemies[0].type);
  const pips = [1, 2, 3].map(k => `<i class="${k <= c.risk ? 'on' : ''}"></i>`).join('');
  return `<button class="card ${c.kind}" data-i="${i}" aria-label="${esc(c.name)}. ${esc(enemyLine(c))}. Thưởng: ${esc(rt)}. Rủi ro: ${RISK_NAMES[c.risk]}">
    ${c.kind === 'elite' ? '<span class="tag">TINH ANH</span>' : c.kind === 'boss' ? '<span class="tag">TRÙM</span>' : c.kind === 'shop' ? '<span class="tag shop">THƯƠNG NHÂN</span>' : ''}
    <div class="pic"><img src="${ic(lead)}" alt=""></div>
    <div class="info"><b>${esc(c.name)}</b><div class="en">${esc(enemyLine(c))}</div><span class="risk r${c.risk}">${pips}<span>Rủi ro ${RISK_NAMES[c.risk]}</span></span></div>
    <div class="rw"><img src="${ic(ri)}" alt=""><span>${esc(rt)}</span></div></button>`;
}
export function renderDraft(sim, onPick) {
  const d = sim.run.depth;
  $('draft').innerHTML = `<div class="in"><h2>${d >= BOSS_DEPTH ? 'Cửa phòng trùm' : 'Chọn phòng kế tiếp'}</h2><div class="sub">${d >= BOSS_DEPTH ? `${sim.ch.bossName} đang đợi bạn` : `Phòng ${d} / ${BOSS_DEPTH} · mỗi lá là một canh bạc: thưởng càng lớn, rủi ro càng cao`}</div>${sim.draft.map(cardHtml).join('')}</div>`;
  $('draft').querySelectorAll('.card').forEach(b => b.addEventListener('click', () => { b.classList.add('sel'); onPick(+b.dataset.i); }));
  show('draft');
}
/** Thương nhân giữa ván: tiêu vàng nhặt trong ván này (túi), không đụng vàng đã cất. */
export function renderShop(sim, { onBuy, onLeave }) {
  const purse = Math.floor(sim.purse());
  $('skills').innerHTML = `<div class="in shopbox"><h2>Thương Nhân</h2><div class="sub">Vàng trong túi: <b class="purse">${fmt(purse)}</b> <img class="coin" src="${ic('coin')}" alt=""> · máu ${Math.ceil(sim.p.hp)}/${Math.round(sim.p.maxHp)}</div>${sim.shop.stock.map((it, i) => {
    const ico = it.kind === 'heal' ? 'r-heal' : it.kind === 'skill' ? 'r-skill' : 'r-chest', ok = !it.sold && purse >= it.cost;
    return `<button class="card shopcard ${it.sold ? 'sold' : ok ? '' : 'poor'}" data-i="${i}" ${it.sold ? 'disabled' : ''}><div class="pic"><img src="${ic(ico)}" alt=""></div><div class="info"><b>${esc(it.label)}</b><div class="en">${esc(it.desc)}</div></div><div class="price">${it.sold ? 'Đã mua' : `${fmt(it.cost)} <img src="${ic('coin')}" alt="">`}</div></button>`;
  }).join('')}<div class="row"><button class="btn yellow" id="shopLeave">Rời đi</button></div></div>`;
  $('skills').querySelectorAll('.shopcard').forEach(b => b.addEventListener('click', () => onBuy(+b.dataset.i)));
  $('shopLeave').addEventListener('click', onLeave);
  show('skills');
}
export function renderSkills(sim, onPick) {
  const left = sim.pendingPicks;
  $('skills').innerHTML = `<div class="in"><h2>Chọn kỹ năng</h2><div class="sub">${sim.run.starter ? 'Quà khởi hành: ' : ''}${left > 1 ? `còn ${left} lần chọn` : 'các kỹ năng cộng dồn với nhau'}</div>${sim.offers.map(id => {
    const s = SKILL_BY_ID[id], lv = sim.lv(id);
    return `<button class="card skcard" data-id="${id}"><div class="pic"><img src="${ic(id)}" alt=""></div><div class="info"><b>${esc(s.name)}</b><span class="lv">${lv ? `Cấp ${lv} → ${lv + 1}` : 'Mới'} / ${s.max}</span><div class="en">${esc(s.desc(lv + 1))}</div></div></button>`;
  }).join('')}</div>`;
  $('skills').querySelectorAll('.card').forEach(b => b.addEventListener('click', () => onPick(b.dataset.id)));
  show('skills');
}

// ---------- rương ----------
export function itemCard(item, cur) {
  const r = RARITIES[item.rarity], slot = GEAR_SLOTS.find(s => s.id === item.slot);
  let cmp = '';
  if (cur) { const a = Math.round(itemValue(item) * 100), b = Math.round(itemValue(cur) * 100); cmp = `<small>Đang đeo: ${esc(cur.name)} (${itemStatText(cur)})</small><small class="cmp ${a < b ? 'down' : ''}">${a >= b ? '▲' : '▼'} ${a - b >= 0 ? '+' : ''}${a - b}%</small>`; }
  else cmp = `<small class="cmp">Ô ${slot.name.toLowerCase()} đang trống</small>`;
  return `<div class="item" style="--rc:${r.color}"><div class="rarityname">${r.name} · ${slot.name}</div><img src="${ic('g-' + item.slot)}" alt=""><b>${esc(item.name)}</b><div class="stat">${itemStatText(item)}</div>${cmp}</div>`;
}
export function renderChest(rarity, item, cur, { onOpen, onEquip, onSell, sellGold }) {
  const r = RARITIES[rarity];
  const box = $('chest');
  box.innerHTML = `<div class="in chestbox"><h2>Rương ${r.name.toLowerCase()}</h2><img class="big shake" src="${ic(rarity >= 3 ? 'r-chest-gold' : 'r-chest')}" alt=""><button class="btn yellow big" id="chestOpen">MỞ RƯƠNG</button></div>`;
  show('chest');
  $('chestOpen').addEventListener('click', () => {
    onOpen();
    box.innerHTML = `<div class="in chestbox"><h2>Nhận được</h2>${itemCard(item, cur)}<div class="row"><button class="btn green" id="chEq">Trang bị</button><button class="btn red" id="chSell">Bán +${fmt(sellGold)} vàng</button></div></div>`;
    $('chEq').addEventListener('click', onEquip); $('chSell').addEventListener('click', onSell);
  }, { once: true });
}

// ---------- kết quả ----------
export function renderResult(res, { onAgain, onHome, onAd, adOk }) {
  $('result').innerHTML = `<div class="in"><div class="bigtitle ${res.win ? '' : 'lose'}">${res.win ? (res.vault ? 'Mở được hầm!' : 'Chiến thắng!') : 'Hết máu rồi'}</div><div class="sub">${res.win ? (res.vault ? 'Kho báu là của bạn' : `Bạn đã hạ ${res.bossName || 'Vua Xương'}`) : 'Vàng và XP vẫn được giữ lại, đừng lo'}</div>
    <div class="stats"><div>Phòng đã qua <b>${res.cleared}</b></div><div>Quái đã hạ <b>${res.kills}</b></div><div>Vàng nhận <b>+${fmt(res.gold)}</b></div><div>XP nhận <b>+${fmt(res.xp)}</b></div>${res.gems ? `<div>Ngọc nhận <b>+${res.gems}</b></div>` : ''}<div>Điểm Pass <b>+${res.pass}</b></div></div>
    ${res.unlock ? `<div class="sub" style="color:#ff9a6a;font-weight:800;font-size:19px">Mở khoá ${res.unlock}!</div>` : ''}
    ${res.levelUp ? `<div class="sub" style="color:var(--gold);font-weight:800;font-size:18px">Lên cấp ${res.levelUp.to}! +5% máu, +4% sát thương</div>` : ''}
    ${res.tomorrow ? `<div class="tmr">Mai: 3 chìa mới + ${esc(res.tomorrow)}</div>` : ''}
    <div class="row">${adOk && res.gold > 0 ? `<button class="btn blue" id="rsAd">Xem QC: nhân đôi vàng</button>` : ''}</div>
    <div class="row"><button class="btn yellow" id="rsAgain">${res.vault ? 'Về sảnh' : 'Chơi lại'}</button>${res.vault ? '' : '<button class="btn" id="rsHome">Về sảnh</button>'}</div></div>`;
  show('result');
  $('rsAgain').addEventListener('click', res.vault ? onHome : onAgain);
  const h = $('rsHome'); if (h) h.addEventListener('click', onHome);
  const a = $('rsAd'); if (a) a.addEventListener('click', () => onAd(a));
}

// ---------- cửa sổ trang bị / cài đặt ----------
export function modal(html, bind) { $('modal').innerHTML = `<div class="box">${html}</div>`; show('modal'); bind && bind($('modal')); $('modal').addEventListener('click', e => { if (e.target === $('modal')) hide('modal'); }, { once: true }); }
// Chợ Ngọc: ngọc đổi ra vàng, Rương Ngọc (hiện bảng tỉ lệ trước khi mở) và đường mua thẳng không ngẫu nhiên.
export function gemModal(meta, { onExchange, onChest, onDirect, onShop, onClose }) {
  const g = meta.d.gems, can = n => g >= n;
  const odds = GEM_CHEST_ODDS.map((p, i) => `<li style="color:${RARITIES[i].color}"><span>${RARITIES[i].name}</span><b>${p}%</b></li>`).join('');
  modal(`<h3>Chợ Ngọc</h3><p class="gemhave"><img src="ui/gem.svg" alt=""> Bạn có <b>${fmt(g)}</b> ngọc</p>
    <div class="gsec"><h4>Đổi ngọc lấy vàng</h4><div class="gx">${GEM_EXCHANGE.map((t, i) => `<button class="btn small ${can(t.gems) ? 'green' : 'off'}" data-ex="${i}">${t.gems} ngọc → ${fmt(t.gold)} vàng</button>`).join('')}</div></div>
    <div class="gsec"><h4>Rương Ngọc · ${GEM_CHEST_COST} ngọc</h4><ul class="odds">${odds}</ul><p class="small">Món ngẫu nhiên: ô vũ khí, giáp hoặc bùa chia đều 1/3. Tỉ lệ hạng ở trên là cố định.</p><button class="btn small ${can(GEM_CHEST_COST) ? 'blue' : 'off'}" data-chest>Mở Rương Ngọc</button></div>
    <div class="gsec"><h4>Mua thẳng món ${RARITIES[GEM_DIRECT.rarity].name} · ${GEM_DIRECT.cost} ngọc</h4><p class="small">Không ngẫu nhiên: bạn chọn ô.</p><div class="gx">${GEAR_SLOTS.map(sl => `<button class="btn small ${can(GEM_DIRECT.cost) ? 'yellow' : 'off'}" data-dir="${sl.id}">${sl.name}</button>`).join('')}</div></div>
    <div class="row"><button class="btn small red" data-shop>Cần thêm ngọc? Cửa hàng</button><button class="btn small" data-x>Đóng</button></div>`, m => {
    m.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => onExchange(+b.dataset.ex));
    m.querySelector('[data-chest]').onclick = onChest;
    m.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => onDirect(b.dataset.dir));
    m.querySelector('[data-shop]').onclick = onShop; m.querySelector('[data-x]').onclick = onClose;
  });
}
export function gearModal(meta, slot, { onUp, onGems }) {
  const it = meta.d.gear[slot], s = GEAR_SLOTS.find(x => x.id === slot);
  if (!it) return modal(`<h3>${s.name}</h3><p>Chưa có món nào. Mở rương trong hầm (rương nằm ở các lá bài thưởng) để nhận ${s.name.toLowerCase()}.</p><button class="btn" data-x>Đóng</button>`, m => m.querySelector('[data-x]').onclick = () => hide('modal'));
  const cost = upgradeCost(it), max = it.lvl >= MAX_GEAR_LEVEL, ok = meta.d.gold >= cost;
  modal(`<h3>${s.name}</h3>${itemCard(it, null).replace(/<small class="cmp">.*?<\/small>/, '')}<p>Cấp nâng ${it.lvl} / ${MAX_GEAR_LEVEL} · Sức mạnh ${itemPower(it)}</p>${max ? '<p>Đã nâng tối đa</p>' : `<button class="btn ${ok ? 'green' : 'off'}" data-up>Nâng cấp ${fmt(cost)} vàng</button>`}${!max && !ok ? `<p class="short">Thiếu ${fmt(cost - meta.d.gold)} vàng</p><button class="btn small blue" data-gems>Đổi ngọc lấy vàng</button>` : ''}<div class="row"><button class="btn" data-x>Đóng</button></div>`,
    m => { m.querySelector('[data-x]').onclick = () => hide('modal'); const u = m.querySelector('[data-up]'); if (u) u.onclick = () => onUp(slot); const gm = m.querySelector('[data-gems]'); if (gm) gm.onclick = onGems; });
}
export function settingsModal(meta, { onChange, onStats }) {
  const f = meta.d.flags;
  modal(`<h3>Cài đặt</h3><label>Âm thanh<input type="checkbox" id="stSound" ${f.sound ? 'checked' : ''}></label><label>Rung màn hình khi đánh<input type="checkbox" id="stShake" ${f.shake ? 'checked' : ''}></label><div class="row"><button class="btn small" data-x>Đóng</button></div><p style="font-size:13px;opacity:.7;margin-top:10px">Mua thử trong game là giả lập, không trừ tiền.</p>`,
    m => { m.querySelector('[data-x]').onclick = () => hide('modal'); m.querySelector('#stSound').onchange = e => onChange('sound', e.target.checked); m.querySelector('#stShake').onchange = e => onChange('shake', e.target.checked); });
}

// ---------- Hầm Pass ----------
export function renderPass(meta, { onClaim, onClose, onBuy }) {
  const d = meta.d, tier = meta.passTier;
  const cell = (t, prem) => {
    const r = passReward(t, prem), done = (prem ? d.pass.prem : d.pass.free).includes(t), ready = t <= tier && !done && (!prem || d.pass.premium);
    const lock = prem && !d.pass.premium;
    const img = r.kind === 'gems' ? 'ui/gem.svg' : r.kind === 'gold' ? ic('coin') : r.kind === 'hero' ? ic('h-' + r.id) : ic(r.rarity >= 3 ? 'r-chest-gold' : 'r-chest');
    return `<button class="${prem ? 'p ' : ''}${done ? 'done' : ready ? 'ready' : lock || t > tier ? 'lock' : ''}" data-t="${t}" data-p="${prem ? 1 : 0}" ${ready ? '' : 'disabled'}><img src="${img}" alt=""><span>${esc(r.label)}${done ? ' ✓' : lock ? ' 🔒' : ''}</span></button>`;
  };
  let rows = ''; for (let t = 1; t <= PASS_TIERS; t++) rows += `<div class="tier"><div class="n">${t}</div>${cell(t, false)}${cell(t, true)}</div>`;
  $('pass').innerHTML = `<div class="head"><button class="round" id="passX" aria-label="Đóng"><img src="ui/g-home.png" alt=""></button><h2>Hầm Pass</h2>${d.pass.premium ? '<span class="chip">Cao cấp</span>' : '<button class="btn small yellow" id="passBuy">Mở cao cấp</button>'}</div>
    <div class="passbar"><div class="bar xp"><i style="width:${Math.min(100, (d.pass.xp % PASS_XP_PER_TIER) / PASS_XP_PER_TIER * 100)}%"></i><span>Bậc ${tier} / ${PASS_TIERS} · ${d.pass.xp % PASS_XP_PER_TIER} / ${PASS_XP_PER_TIER} điểm</span></div></div>
    <div class="sub" style="text-align:center;opacity:.8;font-size:14px">Mỗi phòng vượt qua +10 điểm, hạ trùm +60. Cột trái miễn phí, cột phải cao cấp (mua thử).</div>
    <div class="tiers">${rows}</div>`;
  show('pass');
  $('passX').onclick = onClose; const b = $('passBuy'); if (b) b.onclick = onBuy;
  $('pass').querySelectorAll('.tier button.ready').forEach(x => x.onclick = () => onClaim(+x.dataset.t, x.dataset.p === '1'));
  const first = $('pass').querySelector('.ready'); if (first) first.scrollIntoView({ block: 'center' });
}
