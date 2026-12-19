import * as THREE from 'three';
import { preload, loadAnims } from './assets.js';
import { createSim, DT as DT30 } from './sim.js';
import { World } from './world.js';
import { UI, fmt, padName } from './ui.js';
import { sfx } from './fx.js';
import { Shop } from './shop-adapter.js';
import * as Save from './save.js';
import { MACHINES, DECOS, PRIZES, TIERS, WORKER_ROLES, AREAS, PADS, SLOTS, COUNTER, WAREHOUSE, TRAY, CRATE, CUSTOMERS, SNACK_SLOT, UPGRADES } from './data.js';

const DT = 1 / 60;
const qs = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const modelIds = () => {
  const ids = new Set(['arcade/floor', 'shop/floor-wood', 'shop/floor', 'arena/floor', 'arena/floor-detail', 'arcade/wall', 'arcade/wall-window', 'arcade/column', 'shop/fence', 'dungeon/chest',
    'arcade/cash-register', 'arcade/prizes', 'shop/display-bread', 'arcade/character-gamer', 'arcade/character-employee']);
  Object.values(MACHINES).forEach(m => ids.add(m.model)); Object.values(DECOS).forEach(d => ids.add(d.model));
  Object.values(PRIZES).forEach(p => ids.add(p.model)); Object.values(WORKER_ROLES).forEach(r => ids.add(r.model));
  Object.values(CUSTOMERS).flat().forEach(n => ids.add('characters/character-' + n));
  return [...ids];
};

const game = { qs };
window.TMG = game;

async function boot() {
  const canvas = $('c');
  $('loadMsg').textContent = 'Đang nạp mô hình…';
  await Promise.all([preload(modelIds()), loadAnims()]);
  const saved = Save.load();
  const sim = createSim({ seed: +qs.get('seed') || 1, saved: saved ? Save.hydrate(saved) : null });
  sim.setDay(dayKey());
  game.sim = sim; game.S = sim.S; game.DT = DT;
  if (qs.get('cash')) sim.S.cash = +qs.get('cash');
  const world = new World(canvas); game.world = world;
  await world.build(sim);
  const ui = new UI(game); game.ui = ui;
  game.openShop = () => { sfx.play('pop'); Shop.openShop('featured'); };

  // ----- Shop adapter -----
  const S = sim.S;
  const grant = (p, items, r) => {
    for (const it of items) {
      if (it.id === 'gem') { S.gems += it.qty; }
      else if (it.id === 'vipworker') { if (!S.vipOwned) { S.vipOwned = true; sim.addWorker('vip', true); world.syncStatic(); } }
      else if (it.id === 'goldskin') { S.golden = true; for (const m of S.machines) if (m.type === 'claw') m.skin = 'gold'; world.applyGoldSkin(); }
      else if (it.id === 'skip') S.tickets += it.qty;
      else if (it.id === 'boost4h') sim.startBoost(4 * 3600 * it.qty);
      else if (it.id === 'areacash') { const g = PADS.find(x => x.kind === 'gate' && !S.padsDone[x.id]); const v = g ? Math.max(g.cost, 2000) : 5000; S.cash += v; ui.toast(`Nhận $${fmt(v)} vốn mở khu`); }
      else if (it.id === 'pass') S.passUntil = Math.max(S.passUntil, Date.now()) + 30 * 86400000;
    }
    if (p.id === 'ad_reward') { const v = Math.round(sim.incomePerMin() * 5) + 50; S.cash += v; ui.toast(`Xem quảng cáo: +$${fmt(v)}`); }
    sfx.play('unlock'); persist();
  };
  await Shop.init({ gems: () => S.gems, spendGems: n => { if (S.gems < n) return false; S.gems -= n; return true; }, onGrant: grant });
  game.shop = Shop;
  const s1 = Shop.has() ? (Shop.fs.state().sessions < 2 && !qs.get('shop')) : true;
  document.body.classList.toggle('s1', s1 && !qs.get('shop'));
  if (!Shop.has()) document.body.classList.add('noshop');
  if (qs.get('stats') === '1') { const h = document.createElement('div'); h.style.cssText = 'position:fixed;inset:0;overflow:auto;z-index:50;background:#1a1330;padding:12px'; document.body.appendChild(h); Shop.renderStats(h); }
  S.sessions = Shop.has() ? Shop.fs.state().sessions : S.sessions;
  Shop.event('session_start', { session: S.sessions });

  // ----- sự kiện sim -----
  const T = e => TIERS[e.tier];
  sim.listeners.push(e => {
    world.onEvent(e);
    switch (e.t) {
      case 'sfx': sfx.play(e.n); break;
      case 'collect': {
        const sp = world.pileSpot(e.kind === 'gem' ? 'counter' : e.kind);
        if (e.amount >= 1) ui.flyToHud(e.worker ? sp.x : S.p.x, 1.0, e.worker ? sp.z : S.p.z, '+$' + fmt(e.amount));
        sfx.play('cash'); break;
      }
      case 'pad_done': {
        const p = PADS.find(x => x.id === e.id);
        ui.toast('Đã mở: ' + padName(p));
        Shop.event('win', { pad: e.id });
        persist();
        break;
      }
      case 'feature_unlock':
        ui.banner(`<small>KHU MỚI</small>${AREAS[e.area - 1].name}<small>${AREAS[e.area - 1].sub}</small>`, 3600);
        world.fx.shake(0.18, 0.5);
        Shop.event('feature_unlock', { area: e.area, name: AREAS[e.area - 1].name });
        persist();
        break;
      case 'out_of_currency': Shop.event('out_of_currency', { pad: e.pad, need: Math.round(e.need), have: Math.round(e.have) }); break;
      case 'caught': if (e.tier >= 2) { ui.float(e.x, 1.1, e.z, TIERS[e.tier].name + '!', 't' + e.tier); } break;
      case 'crate': ui.banner(`<small>RƯƠNG VÀNG MỖI NGÀY</small>${PRIZES[e.prize].name}<small>+$${fmt(e.bonus)} · quà ${TIERS[e.tier].name.toLowerCase()} vào túi</small>`, 3200); break;
      case 'first_machine': ui.toast('Máy đầu tiên! Khách sẽ đông hơn.'); break;
      case 'claw_miss': break;
    }
  });

  // ----- nhập liệu -----
  const stationPts = () => {
    const pts = [{ x: WAREHOUSE.ux, z: WAREHOUSE.uz }, { x: TRAY.ux, z: TRAY.uz }, { x: COUNTER.ux, z: COUNTER.uz }];
    if (sim.crateReady()) pts.push({ x: CRATE.x, z: CRATE.z });
    for (const m of S.machines) { const sl = SLOTS[m.slot]; pts.push({ x: sl.ux, z: sl.uz }); }
    if (S.padsDone.p5) { const sl = SLOTS[SNACK_SLOT]; pts.push({ x: sl.ux, z: sl.uz }); }
    for (const p of sim.visiblePads()) pts.push(sim.padPos(p));
    return pts;
  };
  game.tapGround = (px, py) => {
    const g = world.groundAt(px, py); if (!g) return;
    let best = null, bd = 1.0;
    for (const q of stationPts()) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < bd) { bd = d; best = q; } }
    const x = best ? best.x : g.x, z = best ? best.z : g.z;
    sim.moveTo(x, z); world.fx.burst('dot', { x, y: 0.1, z }, 6, { color: 0xffffff, speed: 1.2, life: 0.4, size: 0.5, gravity: 0 });
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; sfx.unlock();
    if (sim.claw.phase !== 'off') { sim.clawTap(); return; }
    game.tapGround(e.clientX, e.clientY);
  });
  addEventListener('pointerdown', () => sfx.unlock(), { once: true });
  const keys = new Set();
  const dirKeys = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const setDir = () => { let dx = 0, dz = 0; for (const k of keys) { dx += dirKeys[k][0]; dz += dirKeys[k][1]; } sim.setDir(dx, dz); };
  addEventListener('keydown', e => {
    sfx.unlock();
    if (e.code === 'Space') { if (sim.claw.phase !== 'off') { sim.clawTap(); e.preventDefault(); } return; }
    if (e.code === 'Escape') { ui.closeSheet(); return; }
    if (dirKeys[e.code]) { keys.add(e.code); setDir(); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (dirKeys[e.code]) { keys.delete(e.code); setDir(); } });
  $('clawBtn').addEventListener('pointerdown', e => { e.stopPropagation(); sfx.unlock(); sim.clawTap(); });
  $('clawExit').addEventListener('click', () => { sim.leaveClaw(); });
  $('mute').addEventListener('click', () => { sfx.muted = !sfx.muted; $('mute').querySelector('img').src = sfx.muted ? 'ui/ic-audio-off.png' : 'ui/ic-audio-on.png'; });
  $('shopBtn').addEventListener('click', game.openShop); $('gemPlus').addEventListener('click', game.openShop);
  $('crateBtn').addEventListener('click', () => { sfx.play('pop'); if (sim.crateReady()) sim.moveTo(CRATE.x, CRATE.z); else ui.toast('Rương vàng mở mỗi ngày một lần. Mai quay lại nhé!'); });
  $('adBtn').addEventListener('click', () => { sfx.play('pop'); Shop.rewardedAd({ reason: 'boost3m', onReward: () => { sim.startBoost(180); ui.toast('×2 thu nhập trong 3 phút!'); sfx.play('unlock'); } }); });
  addEventListener('resize', () => world.resize());

  // ----- lưu và ngoại tuyến -----
  const persist = () => { S.lastSeen = Date.now(); Save.store(S); };
  game.persist = persist;
  const away = (sec, label) => {
    if (!S.flags.firstMachine || sec < 60) return false;
    const eff = Math.min(sec, 7200), amount = sim.offlineEarnings(sec);
    if (amount < 1) return false;
    S.boostLeft = Math.max(0, S.boostLeft - eff);
    game.lastOffline = { sec, eff, amount };
    const tk = S.tickets;
    ui.modal(`<h2>Chào mừng trở lại!</h2><p>Bạn vắng <b>${fmtDur(sec)}</b>${sec > 7200 ? ' (tính tối đa 2 giờ)' : ''}.</p><p class="big">Tiệm kiếm được <b>$${fmt(amount)}</b></p><p class="small">Thợ gắp, giao hàng và thu ngân càng nhiều thì tiền khi vắng càng cao.</p>`, [
      { text: `📺 Xem quảng cáo nhận ×2 ($${fmt(amount * 2)})`, cls: 'yellow', fn: () => { const claim = () => { S.cash += amount * 2; S.earned += amount * 2; sfx.play('prize'); ui.toast('+$' + fmt(amount * 2)); persist(); }; if (S.tickets > 0 && Shop.has()) { /* FakeShop tự dùng vé bỏ qua */ } Shop.rewardedAd({ reason: 'offline_x2', onReward: claim }); } },
      { text: `Nhận $${fmt(amount)}`, fn: () => { S.cash += amount; S.earned += amount; sfx.play('coin'); persist(); } },
    ]);
    return true;
  };
  const fmtDur = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} giờ ${m} phút` : `${m} phút`; };
  game.away = away;
  if (saved && saved.lastSeen) away((Date.now() - saved.lastSeen) / 1000);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); persist(); }
    else if (hiddenAt) { const sec = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; sim.setDay(dayKey()); away(sec); }
  });
  addEventListener('pagehide', persist);
  setInterval(persist, 5000);

  // ----- vòng lặp -----
  let acc = 0, last = performance.now(), simSteps = 0;
  game.fixed = qs.has('fixed');
  game.pause = false;
  game.stepSim = n => { for (let i = 0; i < n; i++) { sim.step(DT); simSteps++; } sim.events.length = 0; };
  game.resetFrames = () => { world.frames.length = 0; };
  game.frameStats = () => world.frameStats();
  function tick(now) {
    requestAnimationFrame(tick);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (game.fixed) dt = DT;
    if (game.pause) { world.frame(0.0001); return; }
    acc += dt; let n = 0;
    while (acc >= DT && n < 6) { sim.step(DT); acc -= DT; n++; simSteps++; }
    if (acc > DT * 6) acc = 0;
    sim.events.length = 0;
    world.frame(dt); ui.frame(dt);
  }
  ui.show();
  $('loading').classList.add('out');
  if (!S.flags.firstMachine && S.t < 5) ui.banner('<small>CÁCH CHƠI</small>Gắp quà → giao vào máy → nhặt tiền', 4200);
  game.ready = true;
  requestAnimationFrame(t => { last = t; tick(t); });
}
boot().catch(e => { console.error(e); document.getElementById('loadMsg').textContent = 'Lỗi: ' + e.message; });
