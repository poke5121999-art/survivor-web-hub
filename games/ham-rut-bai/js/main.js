// Hầm Rút Bài: dây nối giữa sim (luật), view (3D), ui (DOM), meta (lưu), shop-adapter (gói nạp giả) và âm thanh.
import { World } from './view.js';
import { Sim, DT } from './sim.js';
import { SKILL_BY_ID } from './data.js';
import { Meta, levelFromXp, itemPower, sellValue } from './meta.js';
import { STREAK_REWARDS, HEROES, REVIVE_FROM_DEPTH, REVIVE_COST, BOSS_DEPTH, RARITIES, GEM_EXCHANGE, GEM_DIRECT } from './data.js';
import { Rng } from './rng.js';
import { Input } from './input.js';
import { sfx } from './audio.js';
import { botInput } from './bot.js';
import { Shop } from './shop-adapter.js';
import * as UI from './ui.js';
const { $, show, hide, toast, fmt } = UI;

const meta = new Meta();
let world, input, sim = null, mode = 'home';
let tutRun = false, tutOn = false;
let paused = false, hitstop = 0, acc = 0, lastT = 0, deadHandled = false, phaseKey = '', totals = null, ema = 0.016, dpr = 1;
const HRB = { t: {}, ready: false, meta, fast: false, auto: false, headless: false, shopLog: [], speed: 1, draftLog: [], gemLog: [], shopBuys: [], streakLog: [] };
window.HRB = HRB;

const rand = a => a[(Math.random() * a.length) | 0];
const player = () => (sim ? sim.p : { x: 0, z: 0 });
const touchy = () => matchMedia('(pointer: coarse)').matches;

async function boot() {
  const canvas = $('c');
  world = new World(canvas);
  const resize = () => { dpr = Math.min(devicePixelRatio || 1, dpr || 2); world.resize(innerWidth, innerHeight, dpr); };
  dpr = Math.min(devicePixelRatio || 1, 2);
  addEventListener('resize', resize); resize();
  await world.load(p => { $('loadMsg').textContent = p < 1 ? 'Đang dựng hầm…' : 'Sẵn sàng!'; });
  world.fx.shakeOn = meta.d.flags.shake; sfx.setMuted(!meta.d.flags.sound);
  input = new Input(canvas, world, player);
  addEventListener('pointerdown', () => sfx.unlock(), { once: false });
  addEventListener('keydown', () => sfx.unlock());
  bindUi();
  meta.on(() => { if (mode === 'home') refreshHome(); });
  await Shop.init(meta, { onGrant: onShopGrant, reviveInfo, toast });
  goHome(true);
  // Người mới tinh: vào thẳng trận (không qua sảnh, không menu), dạy bằng hình. Ván này tự chọn kỹ năng khởi hành và tự vào phòng 1.
  if (!meta.d.flags.tutorial && meta.d.stats.runs === 0) startRun({ tutorial: true });
  $('loading').classList.add('gone');
  HRB.ready = true; HRB.t.ready = performance.now();
  requestAnimationFrame(t => { lastT = t; loop(t); });
}

// ---------- sảnh ----------
function refreshHome() { $('shopBtn').classList.toggle('hide', !Shop.shopOpen()); UI.renderHome(meta, { adOk: Shop.adsAllowed(), dealBadge: Shop.enabled && Shop.sessions() >= 2 && meta.dealUnseen() }); }
function goHome(first) {
  mode = 'home'; sim = null; paused = false;
  world.hideGame(); world.setMode('home'); world.setHero(meta.d.hero);
  hide('hud', 'draft', 'skills', 'chest', 'result', 'pass', 'modal', 'tut'); tutOn = false; input.enabled = false; input.reset();
  show('home'); meta.rollDay(); refreshHome();
}
function bindUi() {
  $('home').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; sfx.play('click');
    const a = b.dataset.act, d = meta.d;
    if (a === 'play') startRun();
    else if (a === 'vault') { if (d.keys.n <= 0) { sfx.play('no'); toast('Hết chìa hôm nay, mai quay lại nhé'); return; } meta.useKey(); startRun({ vault: true }); }
    else if (a === 'pass') openPass();
    else if (a === 'gems') openGems();
    else if (a === 'chapter') { const n = +b.dataset.ch; if (n === 2 && !meta.ch2Open) { sfx.play('no'); toast('Hạ Vua Xương ở Chương 1 để mở Chương 2'); return; } meta.d.flags.chapter = n; meta.save(); refreshHome(); }
    else if (a === 'streak') claimStreak();
    else if (a === 'shop') { if (Shop.enabled) Shop.open('featured'); else toast('Cửa hàng chưa sẵn sàng'); }
    else if (a === 'ad') Shop.ad('gems', () => { meta.addGems(20); toast('+20 ngọc'); sfx.play('ok'); });
    else if (a === 'hero-prev' || a === 'hero-next') cycleHero(a === 'hero-next' ? 1 : -1);
    else if (a === 'gear') openGear(b.dataset.slot);
    else if (a === 'settings') UI.settingsModal(meta, { onChange: (k, v) => { meta.d.flags[k] = v; meta.save(); if (k === 'sound') sfx.setMuted(!v); if (k === 'shake') world.fx.shakeOn = v; } });
  });
  $('hGemBtn').addEventListener('click', () => { sfx.play('click'); if (Shop.enabled) Shop.open('gems'); });
  $('pauseBtn').addEventListener('click', () => openPause());
  addEventListener('keydown', e => { if (e.code === 'Escape' && mode === 'game') openPause(); });
}
function claimStreak() {
  const r = meta.claimStreak(); if (!r) { sfx.play('no'); toast('Hôm nay bạn đã nhận rồi, mai quay lại nhé'); return; }
  sfx.play('levelup'); toast('Rương chuỗi ngày ' + r.n + ': ' + r.label, 2800); HRB.streakLog.push(r.n);
  refreshHome(); if (r.item) setTimeout(() => showItem(r.item, null, r.item.rarity), 400);
}
function openGear(slot) {
  // Hết vàng: không bật popup bán gói ngọc. Ngọc đổi được ra vàng ngay trong cửa sổ này (nút "Đổi ngọc lấy vàng").
  UI.gearModal(meta, slot, { onUp: sl => { if (meta.upgrade(sl)) { sfx.play('levelup'); toast('Nâng cấp thành công'); openGear(sl); } else { sfx.play('no'); toast('Chưa đủ vàng'); } }, onGems: () => openGems(slot) });
}
/** Chợ Ngọc: nơi tiêu ngọc. Đổi ra vàng, Rương Ngọc (có bảng tỉ lệ), mua thẳng món Hiếm (không ngẫu nhiên). */
function openGems(backSlot) {
  const again = () => openGems(backSlot);
  UI.gemModal(meta, {
    onExchange: i => { const t = meta.exchangeGems(i); if (!t) { sfx.play('no'); toast('Chưa đủ ngọc'); return; } sfx.play('coins'); toast(`+${fmt(t.gold)} vàng`); HRB.gemLog.push({ k: 'exchange', ...t }); backSlot ? openGear(backSlot) : again(); if (mode === 'home') refreshHome(); },
    onChest: () => { const it = meta.openGemChest(new Rng((Date.now() ^ (meta.d.flags.itemSeq * 7919)) >>> 0)); if (!it) { sfx.play('no'); toast('Chưa đủ ngọc'); return; } HRB.gemLog.push({ k: 'chest', rarity: it.rarity }); hide('modal'); showItem(it, again, it.rarity); },
    onDirect: (slot, kind) => { const it = meta.buyDirect(new Rng((Date.now() ^ 0x5bd1) >>> 0), slot, kind); if (!it) { sfx.play('no'); toast('Chưa đủ ngọc'); return; } HRB.gemLog.push({ k: 'direct', rarity: it.rarity, slot }); hide('modal'); showItem(it, again, it.rarity); },
    onShop: () => { hide('modal'); Shop.open('gems'); },
    onClose: () => { hide('modal'); if (backSlot) openGear(backSlot); },
  });
}
function cycleHero(dir) {
  const d = meta.d, i = d.heroes.indexOf(d.hero), n = d.heroes.length;
  meta.selectHero(d.heroes[(i + dir + n) % n]); world.setHero(meta.d.hero); refreshHome();
}
function openPause() {
  if (mode !== 'game' || !sim || paused) return; paused = true; input.reset();
  UI.modal(`<h3>Tạm dừng</h3><div class="row"><button class="btn yellow" data-r>Tiếp tục</button></div><div class="row"><button class="btn red small" data-q>Bỏ ván, về sảnh</button></div><p style="font-size:13px;opacity:.7">Vàng và XP kiếm được vẫn được giữ.</p>`,
    m => { m.querySelector('[data-r]').onclick = () => { paused = false; hide('modal'); }; m.querySelector('[data-q]').onclick = () => { bank(); paused = false; goHome(); }; });
}
function openPass() {
  UI.renderPass(meta, {
    onClose: () => { hide('pass'); refreshHome(); },
    onBuy: () => { if (Shop.enabled) Shop.open('pass'); },
    onClaim: (t, prem) => { const r = meta.claimPass(t, prem); if (!r) return; sfx.play('ok'); toast('Nhận: ' + r.label); if (r.kind === 'hero') world.setHero(meta.d.hero); if (r.item) showItem(r.item, null); openPass(); },
  });
}
function onShopGrant(p, gained) {
  sfx.play('levelup');
  const chests = gained.filter(g => g.kind === 'chest');
  const next = () => { const c = chests.shift(); if (c) showItem(c.item, next); };
  setTimeout(next, 500);
  if (mode === 'home') refreshHome();
  HRB.shopLog.push({ id: p.id, gained });
}

// ---------- ván chơi ----------
function startRun(opts = {}) {
  const seed = opts.seed ?? (((Date.now() & 0xffffff) ^ Math.imul(meta.d.stats.runs + 1, 2654435761)) >>> 0);
  const vault = !!opts.vault;
  meta.d.stats.runs++; meta.save();
  tutRun = !vault && !meta.d.flags.tutorial && meta.d.stats.runs === 1;
  const chapter = !vault && meta.ch2Open && meta.d.flags.chapter === 2 ? 2 : 1;
  sim = new Sim({ seed, base: meta.stats(), mode: vault ? 'vault' : 'run', vaultDepth: Math.max(6, meta.d.stats.bestDepth), tutorial: tutRun, chapter });
  HRB.t.start = performance.now(); HRB.t.kill = null;
  mode = 'game'; paused = false; deadHandled = false; phaseKey = ''; acc = 0; hitstop = 0;
  totals = { gold: 0, xp: 0, gems: 0, pass: 0, levelUp: null, cleared0: 0 };
  world.hideGame(); world.setMode('game'); world.setHero(meta.d.hero);
  UI.resetHudCache(); hide('home', 'draft', 'skills', 'chest', 'result', 'pass', 'modal'); show('hud');
  input.reset(); input.enabled = false;
  sfx.play('open');
  HRB.sim = sim;
}
function bank() {
  if (!sim) return { gold: 0, xp: 0 };
  const b = sim.takeBank();
  meta.addGold(b.gold); totals.gold += b.gold; totals.xp += b.xp;
  const lu = meta.addXp(b.xp);
  if (lu) {
    totals.levelUp = totals.levelUp ? { from: totals.levelUp.from, to: lu.to } : lu;
    sim.setBase(meta.stats()); sfx.play('levelup'); toast(`Lên cấp ${lu.to}!`);
  }
  meta.d.stats.kills += sim.run.kills - (sim.run.killsBanked || 0); sim.run.killsBanked = sim.run.kills; meta.save();
  return b;
}

function handleEvents(evs) {
  const fx = world.fx, pr = { x: 0, y: 0 };
  for (const e of evs) {
    switch (e.t) {
      case 'shoot': sfx.play('shoot'); fx.muzzle(e.x, e.z, e.a); break;
      case 'hit': {
        if (!HRB.headless) { world.project(e.x, 1.9, e.z, pr); UI.dmgNumber(pr.x, pr.y, fmt(e.dmg), e.dot ? 'dot' : e.crit ? 'crit' : ''); }
        fx.hit(e.x, e.z, e.crit); sfx.play(e.boss ? 'boss-hit' : e.crit ? 'hit3' : rand(['hit1', 'hit2']));
        if (e.crit) hitstop = Math.max(hitstop, 0.04);
        break;
      }
      case 'kill': if (HRB.t.kill == null) { HRB.t.kill = performance.now(); endTutorial(); } fx.kill(e.x, e.z, e.elite || e.boss); sfx.play('kill'); if (e.elite || e.boss) { hitstop = Math.max(hitstop, 0.09); fx.shake(e.boss ? 0.8 : 0.35); } else fx.shake(0.06); break;
      case 'hurt': { if (!HRB.headless) { world.project(e.x, 2.2, e.z, pr); UI.dmgNumber(pr.x, pr.y, '-' + e.dmg, 'hurt'); } sfx.play('hurt'); fx.shake(0.45); hitstop = Math.max(hitstop, 0.06); if (navigator.vibrate) navigator.vibrate(25); break; }
      case 'coin': sfx.play('coin'); fx.coin(e.x, e.z); break;
      case 'heart': fx.heal(e.x, e.z); sfx.play('ok'); if (!HRB.headless) { world.project(e.x, 2, e.z, pr); UI.dmgNumber(pr.x, pr.y, '+máu', 'heal'); } break;
      case 'spawn': fx.spawn(e.x, e.z); break;
      case 'boom': fx.boom(e.x, e.z, e.r); sfx.play('boom'); fx.shake(0.25 + e.r * 0.06); break;
      case 'bounce': sfx.play('bounce'); fx.burst('spark', e.x, 1.1, e.z, 3, { color: 0xbfe9ff, speed: 3, life: 0.25, size: 0.5, gravity: 4 }); break;
      case 'chain': { sfx.play('bounce', { rate: 1.6 }); for (let i = 0; i <= 5; i++) { const k = i / 5; fx.burst('star', e.x1 + (e.x2 - e.x1) * k, 1.2, e.z1 + (e.z2 - e.z1) * k, 1, { color: 0x9be7ff, speed: 0.5, life: 0.3, size: 0.8, gravity: 0 }); } break; }
      case 'blade': sfx.play('blade'); break;
      case 'clear': onClear(e); break;
      case 'door': sfx.play('door'); break;
      case 'goldBurst': sfx.play('coins'); fx.burst('star', sim.p.x, 1.2, sim.p.z, 16, { color: 0xffd23f, speed: 5, life: 0.9, size: 0.9, gravity: 6 }); if (!HRB.headless) { world.project(sim.p.x, 2.6, sim.p.z, pr); UI.dmgNumber(pr.x, pr.y, '+' + fmt(e.n) + ' vàng', 'gold'); } break;
      case 'heal': sfx.play('ok'); fx.heal(sim.p.x, sim.p.z); toast(`Hồi ${e.n} máu`); break;
      case 'skill': sfx.play('ok'); break;
      case 'room': toast(e.card.name); break;
      case 'bossIntro': sfx.play('boss'); fx.shake(0.9); toast(sim.ch.bossName + ' xuất hiện!'); break;
      case 'shake': fx.shake(e.n * 0.5); break;
      case 'dying': sfx.play('defeat'); fx.shake(0.6); break;
      case 'victory': sfx.play('victory'); break;
      case 'revive': sfx.play('levelup'); fx.heal(sim.p.x, sim.p.z); break;
      case 'chest': sfx.play('chest'); if (e.gold) toast(`+${fmt(e.gold)} vàng trong rương`); break;
    }
  }
}
function onClear(e) {
  sfx.play('clear'); world.fx.burst('star', sim.p.x, 1.4, sim.p.z, 18, { color: 0xffe066, speed: 4.5, life: 0.9, size: 1, gravity: 4 });
  toast(e.vault ? 'Dọn sạch hầm!' : e.boss ? `Hạ được ${sim.ch.bossName}!` : 'Qua phòng!', 1400);
  bank();
  const add = e.boss ? 60 : 10;
  meta.addPassXp(add); totals.pass += add;
  meta.d.stats.rooms++; meta.d.stats.bestDepth = Math.max(meta.d.stats.bestDepth, e.depth); meta.d.stats.clears++; meta.save();
  HRB.lastClear = e.depth;
}

// Màn hồi sinh cho xem thứ sắp mất (A3): máu trùm còn lại, phòng đang đứng, vàng nhặt trong ván.
function reviveInfo() {
  if (!sim) return '';
  const boss = sim.enemies.find(e => e.boss), parts = [];
  if (boss) parts.push(`<b>Trùm còn ${Math.max(1, Math.ceil(boss.hp / boss.maxHp * 100))}% máu</b>`);
  parts.push(`Phòng ${sim.run.depth}/${BOSS_DEPTH}`, `${fmt(sim.run.gold)} vàng trong túi`);
  return parts.join(' · ');
}
// ---------- chuyển pha ----------
function syncPhase() {
  const key = sim.phase + ':' + sim.offers.join() + ':' + sim.draft.length + ':' + sim.run.depth + ':' + sim.pendingPicks + ':' + (sim.shop ? sim.shop.stock.map(x => +x.sold).join('') : '');
  if (key === phaseKey) return; phaseKey = key;
  const ph = sim.phase;
  if (tutRun && sim.run.depth <= 1) {   // ván đầu đời: không bắt đọc menu
    if (ph === 'skillpick' && sim.run.starter) {
      const pri = ['multishot', 'power', 'rapid', 'pierce'], id = sim.offers.slice().sort((a, b) => (pri.indexOf(a) + 99) % 99 - (pri.indexOf(b) + 99) % 99)[0] || sim.offers[0];
      sim.chooseSkill(id); toast('Kỹ năng khởi hành: ' + SKILL_BY_ID[id].name, 2600); phaseKey = ''; return syncPhase();
    }
    if (ph === 'draft') { const i = sim.draft.reduce((b, c, k) => c.risk < sim.draft[b].risk ? k : b, 0); sim.pickCard(i); phaseKey = ''; return syncPhase(); }
  }
  hide('draft', 'skills', 'chest');
  input.enabled = ph === 'combat' || ph === 'clear';
  if (!input.enabled) input.reset();
  if (ph === 'combat') maybeHint();
  else if (ph === 'draft') UI.renderDraft(sim, i => { sfx.play('pick'); setTimeout(() => { if (sim.phase === 'draft') { sim.pickCard(i); hide('draft'); } }, 120); });
  else if (ph === 'shop') { bank(); UI.renderShop(sim, { onBuy: buyShop, onLeave: () => { sfx.play('door'); hide('skills'); sim.leaveShop(); } }); }
  else if (ph === 'skillpick') UI.renderSkills(sim, id => { sfx.play('pick'); sim.chooseSkill(id); hide('skills'); });
  else if (ph === 'chest') { const ch = sim.chest; showItem(ch.item, () => sim.closeChest(), ch.rarity); }
  else if (ph === 'dead') onDead();
  else if (ph === 'victory') onVictory();
}
function buyShop(i) {
  bank();   // vàng đã kiếm phải nằm trong kho trước khi tiêu
  const it = sim.shop.stock[i];
  if (!it || !sim.buyShop(i)) { sfx.play('no'); toast('Chưa đủ vàng'); return; }
  meta.spendGold(it.cost); sfx.play('coins'); HRB.shopBuys.push(it.kind);
}
/** Dạy bằng hình (Kenney Input Prompts, CC0), không chữ: cần trái = đi, ngón phải/chuột trái = bắn. Tắt khi hạ con quái đầu tiên. */
function maybeHint() {
  if (meta.d.flags.tutorial || sim.mode === 'vault' || tutOn) return;
  tutOn = true; const t = $('tut');
  t.innerHTML = touchy()
    ? `<div class="tl"><div class="pad"><img class="stk" src="icons/ip-stick.png" alt=""></div><img class="fg fgL" src="icons/ip-finger.png" alt=""></div><div class="tr"><div class="ring"></div><img class="fg fgR" src="icons/ip-finger-press.png" alt=""></div>`
    : `<div class="tl keys"><img src="icons/ip-key-w.png" alt=""><img src="icons/ip-key-a.png" alt=""><img src="icons/ip-key-s.png" alt=""><img src="icons/ip-key-d.png" alt=""></div><div class="tr"><img class="mouse" src="icons/ip-mouse-left.png" alt=""></div>`;
  show('tut'); setTimeout(endTutorial, 30000);
}
function endTutorial() { if (!tutOn) return; tutOn = false; hide('tut'); meta.d.flags.tutorial = true; meta.save(); }
/** Màn mở rương / nhận món: dùng cho rương trong ván, rương Hầm Pass và gói nạp. */
function showItem(item, then, rarity = item.rarity) {
  const info = meta.consider(item);
  UI.renderChest(rarity, item, info.cur, {
    sellGold: sellValue(item),
    onOpen: () => sfx.play('chest'),
    onEquip: () => { meta.equip(item); if (sim) sim.setBase(meta.stats()); sfx.play('levelup'); toast('Đã trang bị ' + item.name); hide('chest'); then && then(); if (mode === 'home') refreshHome(); },
    onSell: () => { const v = meta.sell(item); sfx.play('coins'); toast(`Bán được ${fmt(v)} vàng`); hide('chest'); then && then(); if (mode === 'home') refreshHome(); },
  });
  if (!info.better) sfx.play('latch');
}
function onDead() {
  if (deadHandled) return; deadHandled = true;
  bank(); meta.d.stats.deaths++; meta.save();
  const cost = REVIVE_COST + 25 * sim.run.revives;
  let can = sim.run.depth >= REVIVE_FROM_DEPTH && sim.run.revives < 2 && Shop.enabled && sim.mode === 'run';
  const free = Shop.freeReviveFor(sim.run.depth, sim.run.revives);   // lần thua trùm đầu: hồi sinh miễn phí trước, gói tiền thật chỉ từ lần thua trùm thứ hai
  if (can && !free && Shop.sessions() < 2 && meta.d.gems < cost) can = false;   // phiên 1: không bày gói, chỉ hồi sinh nếu đủ ngọc sẵn
  if (!can) return finishRun(false);
  Shop.revive(cost, () => { deadHandled = false; sim.revive(); phaseKey = ''; world.hero.play('Idle'); world.hero.state = ''; }, () => finishRun(false), free);
}
function onVictory() {
  bank();
  if (sim.mode === 'vault') {
    const v = sim.vaultReward; meta.addGems(v.gems); totals.gems += v.gems;
    return showItem(v.item, () => finishRun(true), v.rarity);
  }
  const first = !meta.ch2Open && sim.chapter === 1; if (first) totals.unlock = 'Chương 2: Hầm Tro Tàn';
  meta.d.stats.chapterClears = (meta.d.stats.chapterClears || 0) + 1; const g = sim.chapter === 2 ? 35 : 20; meta.addGems(g); totals.gems += g; meta.save();
  finishRun(true);
}
function finishRun(win) {
  input.enabled = false; input.reset();
  const res = { win, vault: sim.mode === 'vault', cleared: sim.run.cleared, kills: sim.run.kills, gold: totals.gold, xp: totals.xp, gems: totals.gems, pass: totals.pass, levelUp: totals.levelUp, bossName: sim.ch.bossName, unlock: totals.unlock, chapter: sim.chapter };
  { const sk = meta.streakInfo(), n = sk.claimed ? sk.nextN : sk.nextN + 1; res.tomorrow = `Rương chuỗi ngày ${n}: ${STREAK_REWARDS[(n - 1) % STREAK_REWARDS.length].label}`; }
  HRB.lastResult = res;
  UI.renderResult(res, {
    adOk: Shop.adsAllowed(),
    onAgain: () => { hide('result'); startRun(); },
    onHome: () => { hide('result'); goHome(); },
    onAd: btn => { Shop.ad('double_gold', () => { meta.addGold(res.gold); btn.remove(); toast(`+${fmt(res.gold)} vàng (gấp đôi)`); sfx.play('coins'); }); },
  });
  // Mọi offer chỉ bật ở đây (màn kết quả), không bao giờ giữa ván.
  const info = { depth: sim.run.depth, bossKilled: win && !res.vault, vault: res.vault };
  setTimeout(() => { HRB.lastOffer = Shop.runEnd(info); refreshHome(); }, 700);
}

// ---------- vòng lặp ----------
function autoChoose() {
  // Bot trong trình duyệt chọn qua đúng các hàm giao diện (đường nhấp thẻ) để test bao trùm cả dây nối.
  const ph = sim.phase;
  if (!$('chest').classList.contains('hide')) { const o = $('chestOpen'); if (o) o.click(); else { const q = $('chEq') || $('chSell'); if (q) q.click(); } return; }
  if (ph === 'draft') {
    if ($('draft').classList.contains('hide')) return;
    HRB.draftLog.push({ depth: sim.run.depth, cards: $('draft').querySelectorAll('.card').length, simCards: sim.draft.length, kinds: sim.draft.map(c => c.kind) });
    const hp = sim.p.hp / sim.p.maxHp; let best = 0, bs = -1e9;
    sim.draft.forEach((c, i) => { let s = c.reward.kind === 'skill' ? 6 : c.reward.kind === 'heal' ? (hp < 0.6 ? 9 : 0) : c.reward.kind === 'shop' ? (sim.purse() > 160 ? 7 : 0) : 2.5; s -= c.risk * (hp < 0.55 ? 3.5 : 1.2); if (s > bs) { bs = s; best = i; } });
    const card = $('draft').querySelectorAll('.card')[best]; if (card) card.click();
  } else if (ph === 'shop') {
    if ($('skills').classList.contains('hide')) return;
    const st = sim.shop.stock, hp = sim.p.hp / sim.p.maxHp, want = hp < 0.55 ? ['heal', 'skill', 'chest'] : ['skill', 'heal', 'chest'];
    for (const k of want) { const i = st.findIndex(x => x.kind === k && !x.sold && sim.purse() >= x.cost && !(k === 'heal' && hp > 0.85)); if (i >= 0) { const b = $('skills').querySelectorAll('.shopcard')[i]; if (b) b.click(); return; } }
    const lv = $('shopLeave'); if (lv) lv.click();
  } else if (ph === 'skillpick') {
    const order = ['multishot', 'power', 'rapid', 'pierce', 'vitality', 'crit', 'ricochet', 'orbit', 'explosive', 'burn', 'chain', 'frost', 'boots', 'vampire', 'backshot'];
    const id = sim.offers.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
    const c = $('skills').querySelector(`.card[data-id="${id}"]`); if (c) c.click();
  } else if (ph === 'dead' && !$('result').classList.contains('hide')) { /* chờ test quyết định */ }
}
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  ema = ema * 0.96 + dt * 0.04;
  if (mode === 'game' && sim) {
    const modalOpen = paused || !!document.querySelector('.fs-ov') || !$('modal').classList.contains('hide');
    if (!modalOpen) {
      if (HRB.auto) { autoChoose(); input.bot = () => (sim.phase === 'combat' || sim.phase === 'clear' || sim.phase === 'dying') ? (HRB.driver ? HRB.driver(sim) : botInput(sim)) : null; } else if (input.bot) input.bot = null;
      acc += dt * HRB.speed;
      let n = 0; const max = HRB.fast ? 900 : 8;
      if (HRB.fast) acc = Math.max(acc, DT * 600);
      while (acc >= DT && n < max) {
        if (hitstop > 0 && !HRB.fast) { hitstop -= DT; acc -= DT; n++; continue; }
        sim.step(DT, input.poll()); handleEvents(sim.drain()); acc -= DT; n++;
        if (sim.phase !== 'combat' && sim.phase !== 'clear' && sim.phase !== 'dying') break;
      }
      if (acc > DT * 8) acc = 0;
      syncPhase();
    }
    if (!HRB.headless) UI.hud(sim, meta);
  }
  if (!HRB.headless) {
    world.frame(sim, hitstop > 0 ? 0 : dt);
    // máy yếu: hạ độ phân giải dần, không bao giờ tăng lại giữa chừng
    if (ema > 0.03 && dpr > 1 && now > 4000) { dpr = Math.max(1, dpr - 0.25); ema = 0.016; world.resize(innerWidth, innerHeight, dpr); }
  }
}
// Dựng nhanh một tình huống cho test / ảnh chụp: nhảy tới phòng `depth` với kỹ năng cho trước.
HRB.jump = (depth, skills = {}, o = {}) => {
  startRun({ seed: o.seed || 5 }); sim.run.starter = false; sim.skills = { ...skills }; sim.recalc(); sim.p.hp = sim.p.maxHp; sim.run.depth = depth - 1; sim.openDraft(); sim.offers = []; sim.pendingPicks = 0; phaseKey = '';
  if (o.pick != null) { const i = sim.draft[o.pick] && sim.draft[o.pick].kind === 'shop' ? sim.draft.findIndex(c => c.kind !== 'shop') : o.pick; sim.pickCard(i); }   // test/ảnh chụp muốn phòng đánh nhau, không phải thương nhân
  syncPhase();
};
HRB.startRun = startRun; HRB.goHome = goHome; HRB.world = () => world; HRB.input = () => input; HRB.get = () => sim; HRB.syncPhase = syncPhase;
HRB.pickCard = i => { const c = $('draft').querySelectorAll('.card')[i]; if (c) c.click(); };
HRB.stats = () => ({ calls: world.stats.calls, tris: world.stats.tris, ema });
HRB.openPass = openPass;
boot().catch(e => { console.error(e); $('loadMsg').textContent = 'Lỗi tải game: ' + e.message; });
