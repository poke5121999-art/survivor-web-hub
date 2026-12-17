// Đò Đèn: điều phối màn hình (vào thẳng màn 1 → làng → chơi → thắng/thua), FTUE, trợ giúp, mua và quảng cáo mô phỏng.
import * as S from './sim.js';
import { LEVELS } from './levels.js';
import { Board, PALETTE } from './view3d.js';
import { Audio } from './audio.js';
import * as M from './meta.js';
import { Village } from './village3d.js';

const $ = id => document.getElementById(id);
const st = M.load();
const audio = new Audio('audio/');
audio.on = { music: st.settings.music, sfx: st.settings.sfx };
const errors = [];
addEventListener('error', e => errors.push(String(e.message)));

const BOOSTERS = [
  { key: 'magnet', ic: 'ic-firefly', name: 'Đom Đóm' },
  { key: 'addBench', ic: 'ic-seat', name: 'Thêm Ghế' },
  { key: 'shuffle', ic: 'ic-shirt', name: 'Đổi Áo' },
  { key: 'lift', ic: 'ic-lift', name: 'Đèn Bay' },
];

const game = {
  screen: 'boot', s: null, L: null, armed: null, continues: 0, adContinueUsed: false, startedAt: 0, ftue: null, busy: false,
};

function levelData(n) {
  if (n <= LEVELS.length) return LEVELS[n - 1];
  // Sau màn cuối: quay vòng các màn 11..cuối (đã kiểm giải được), đánh số tiếp.
  const pool = LEVELS.slice(10);
  return { ...pool[(n - LEVELS.length - 1) % pool.length], id: n };
}

const haptic = ms => { if (st.settings.haptics && navigator.vibrate) navigator.vibrate(ms); };
const persist = () => M.save(st);

// ——— Âm thanh, rung và chữ nổi theo mốc hình (view3d gọi đúng khung hình sự kiện xảy ra) ———
const board = new Board($('c'), {
  cue(name, e) {
    switch (name) {
      case 'exit': audio.play('tap'); haptic(6); break;
      case 'bench': audio.play('bench'); onBench(); break;
      case 'board': audio.play('board'); break;
      case 'combo': if (e.n >= 2) { audio.combo(e.n); showCombo(e.n); } else audio.combo(1); setMeter(); break;
      case 'charge': audio.play('charge'); haptic([10, 40, 10]); setMeter(true); floatText('Đom Đóm đầy!', innerWidth / 2, 120); break;
      case 'depart': audio.play('depart'); haptic(14); break;
      case 'arrive': audio.play('arrive'); break;
      case 'blocked': audio.play('blocked'); haptic(25); onBlocked(e); break;
      case 'reveal': audio.play('reveal'); break;
      case 'thaw': audio.play('thaw'); break;
      case 'wake': audio.play('wake'); break;
      case 'spawn': audio.play('spawn'); break;
      case 'gate': audio.play('gate'); haptic(12); break;
      case 'lift': audio.play(e.magnet ? 'magnet' : 'lift'); break;
      case 'shuffle': audio.play('shuffle'); break;
      case 'addBench': audio.play('addBench'); break;
      case 'win': onWin(e); break;
      case 'lose': onLose(e); break;
    }
  },
});

// Sa bàn làng 3D ở màn hình chính, dùng chung renderer với màn chơi.
const village = new Village(board.renderer);

// ——— Vòng lặp vẽ: màn chơi vẽ bến, màn hình chính vẽ sa bàn làng ———
let last = performance.now();
const frameMs = [];
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.screen === 'play' || game.screen === 'over') {
    board.update(dt);
    frameMs.push(dt * 1000); if (frameMs.length > 600) frameMs.shift();
    if (game.ftue) ftueTick();
  } else if (game.screen === 'home') village.update(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
addEventListener('resize', () => { if (game.screen === 'home') village.fit(); else if (game.s) board.fit(); });

// ——— Vào màn ———
function startLevel(n) {
  M.tickLives(st);
  if (st.lives <= 0 && !M.infinite(st)) { popLives(); return; }
  const L = levelData(n);
  game.L = L; game.s = S.load(L); game.armed = null; game.ftue = null; tip(''); $('hand').classList.add('hide'); game.continues = 0; game.adContinueUsed = false; game.startedAt = Date.now();
  st.stats.plays++;
  M.track(st, 'level_start', { n });
  board.build(game.s);
  // Quà chuỗi thắng: đặt sẵn trợ giúp đầu màn (giống Royal Match tặng tên lửa/bom theo chuỗi).
  const tier = M.unlocked(st, 'streak') ? M.streakTier(st) : 0;
  show('play');
  renderHud();
  if (tier >= 1) setTimeout(() => apply({ type: 'addBench' }, true), 500);
  if (tier >= 2) { game.s.charges += tier - 1; setMeter(); }
  // Royal Match nới màn sau một số lần thua (DynamicDifficultyEasy: màn 1-10 sau 5 lần). Ở đây nới công khai: +1 ghế.
  const tries = (st.tries || {})[L.id] || 0;
  if (tries >= (L.tag ? 5 : 3)) setTimeout(() => { apply({ type: 'addBench' }, true); toast('Bến thương bạn: thêm 1 ghế chờ'); }, 700);
  if (L.tag) hardBanner(L.tag);
  introFor(L);
}

function hardBanner(tag) {
  const sup = tag === 'siêu khó';
  const el = document.createElement('div');
  el.className = 'hard-banner' + (sup ? ' super' : '');
  el.innerHTML = `<b>${sup ? 'Màn Siêu Khó' : 'Màn Khó'}</b><span>${sup ? 'Thắng được thêm 3 đèn' : 'Thắng được thêm 1 đèn'}</span>`;
  document.body.appendChild(el);
  audio.play(sup ? 'superhard' : 'hard'); haptic(sup ? 40 : 20);
  setTimeout(() => el.remove(), 1900);
}

function show(screen) {
  game.screen = screen;
  $('home').classList.toggle('hide', screen !== 'home');
  $('hud').classList.toggle('hide', screen !== 'play' && screen !== 'over');
  if (screen === 'home') { game.ftue = null; tip(''); $('hand').classList.add('hide'); renderHome(); }
}

function renderHud() {
  const L = game.L;
  $('hudLevel').textContent = `Màn ${L.id}`;
  const tag = $('hudTag');
  tag.textContent = L.tag || ''; tag.className = L.tag === 'siêu khó' ? 'super' : '';
  $('hudCoins').textContent = st.coins;
  $('meter').classList.toggle('hide', st.level < 4);
  setMeter();
  $('boosters').innerHTML = BOOSTERS.map(b => {
    const open = M.unlocked(st, b.key);
    const n = st.boosters[b.key];
    const badge = !open ? '' : n > 0 ? `<b>${n}</b>` : `<b class="buy">+</b>`;
    return `<button class="bst ${open ? '' : 'locked'} ${game.armed === b.key ? 'armed' : ''}" data-bst="${b.key}" aria-label="${b.name}"><i class="ic ${b.ic}"></i>${badge}</button>`;
  }).join('');
  $('boosters').classList.toggle('hide', st.level < 4);
}

function setMeter(flash) {
  const s = game.s;
  if (!s) return;
  $('meterFill').style.width = `calc(${(s.meter / S.METER_MAX) * 100}% - 6px)`;
  $('meterCharges').textContent = s.charges || '';
  $('meterLamp').classList.toggle('ready', s.charges > 0);
  if (flash) $('meter').animate([{ transform: 'translateX(-50%) scale(1.15)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 300 });
}

function showCombo(n) {
  const el = $('combo');
  el.textContent = n >= 9 ? `Tuyệt đỉnh x${n}!` : n >= 6 ? `Tuyệt vời x${n}!` : n >= 3 ? `Hay lắm x${n}` : `x${n}`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

function floatText(txt, x, y, color) {
  const d = document.createElement('div');
  d.className = 'float-txt'; d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px';
  if (color) d.style.color = color;
  $('fx').appendChild(d);
  setTimeout(() => d.remove(), 950);
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hide');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hide'), 1600);
}

// ——— Chạm trên bến ———
let downAt = null;
$('c').addEventListener('pointerdown', e => { audio.unlock(); downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
$('c').addEventListener('pointerup', e => {
  if (!downAt || game.screen !== 'play') return;
  if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 24) return;
  const cell = board.pick(e.clientX, e.clientY);
  if (!cell) return;
  if (game.armed === 'lift') {
    const o = S.at(game.s, cell.x, cell.y);
    if (!o || o.kind !== 'p') return;
    game.armed = null;
    st.boosters.lift--; M.track(st, 'booster_use', { b: 'lift' }); persist();
    apply({ type: 'lift', x: cell.x, y: cell.y });
    renderHud();
    return;
  }
  apply({ type: 'tap', x: cell.x, y: cell.y });
});

function apply(act, silent) {
  if (game.screen !== 'play') return;
  const ev = S.step(game.s, act);
  board.play(ev, game.s);
  if (game.ftue) ftueAfter(act, ev);
  if (!silent) renderHudCounts();
}

function renderHudCounts() { $('hudCoins').textContent = st.coins; }

// ——— Trợ giúp ———
document.addEventListener('click', e => {
  const b = e.target.closest('[data-bst]');
  if (b && game.screen === 'play') { audio.unlock(); useBooster(b.dataset.bst); return; }
  const a = e.target.closest('[data-act]');
  if (a) { audio.unlock(); audio.play('ui'); act(a.dataset.act, a); }
});
$('meterLamp').addEventListener('click', () => {
  if (game.screen !== 'play' || !game.s.charges) return;
  game.s.charges--;
  M.track(st, 'booster_use', { b: 'magnet', free: true });
  apply({ type: 'magnet' });
  setMeter();
});

function useBooster(key) {
  if (!M.unlocked(st, key)) { toast(`Mở ở màn ${M.UNLOCKS[key].lv}`); return; }
  if (st.boosters[key] <= 0) { popBuyBooster(key); return; }
  if (key === 'lift') { game.armed = game.armed === 'lift' ? null : 'lift'; renderHud(); if (game.armed) toast('Chạm một người để nhấc lên'); return; }
  st.boosters[key]--;
  M.track(st, 'booster_use', { b: key });
  persist();
  if (key === 'shuffle') apply({ type: 'shuffle', seed: (Date.now() & 0xffff) + 7 });
  else apply({ type: key });
  renderHud();
}

// ——— Thắng / thua ———
function onBench() {
  if (game.L.id === 2 && !st.seen.benchTip) { st.seen.benchTip = 1; tip('Khác màu thì ngồi ghế chờ. Đò hợp màu tới là tự lên!', 3200); }
  const s = game.s;
  if (s.phase === 'play' && s.bench.length === s.benchCap - 1 && !st.seen.benchWarn) { st.seen.benchWarn = 1; tip('Cẩn thận! Ghế chờ sắp đầy.', 2200); }
}

function onBlocked(e) {
  const msg = { path: 'Bị chắn lối rồi!', hidden: 'Chưa thấy mặt — mở lối trước', ice: 'Còn đóng băng', sleep: 'Đang ngủ gật — mở ô bên cạnh', rope: 'Bạn đi cùng bị chắn', lift: '' }[e.why];
  if (msg) toast(msg);
}

function onWin() {
  game.screen = 'over';
  const n = game.L.id;
  const first = st.level === n;
  const coins = M.ECON.winCoins + (M.unlocked(st, 'streak') ? M.streakTier(st) * 5 : 0);
  st.coins += coins; game.winLamps = 1 + (game.L.tag === 'siêu khó' ? 3 : game.L.tag ? 1 : 0); st.lamps += game.winLamps; st.streak++; st.stats.wins++;
  if (st.tries) delete st.tries[game.L.id];
  if (st.level >= 8) st.piggy = Math.min(M.ECON.piggyCap, st.piggy + M.ECON.piggyPerWin);
  if (M.unlocked(st, 'pass')) st.passStars += 1 + game.s.stars;
  if (first) st.level = n + 1;
  if (M.unlocked(st, 'event')) { raceState(); st.race.mine++; }
  st.sinceAd++;
  M.track(st, 'level_win', { n, secs: Math.round((Date.now() - game.startedAt) / 1000), moves: game.s.moves, continues: game.continues });
  persist();
  board.burst('win');
  audio.play('win'); haptic([20, 60, 20, 60, 40]);
  setTimeout(() => popWin(coins), 900);
}

function onLose() {
  game.screen = 'over';
  audio.play('lose'); haptic(60);
  M.track(st, 'level_fail_offer', { n: game.L.id, left: game.s.boats.length - game.s.bi });
  setTimeout(popLose, 500);
}

function giveUp() {
  if (!M.infinite(st)) { st.lives = Math.max(0, st.lives - 1); if (!st.lifeAt) st.lifeAt = Date.now(); }
  st.streak = 0; st.stats.fails++;
  st.tries = st.tries || {}; st.tries[game.L.id] = (st.tries[game.L.id] || 0) + 1;
  M.track(st, 'level_fail', { n: game.L.id });
  persist();
  closePop();
  show('home');
}

// ——— Hộp thoại ———
function pop(html, cls = '') {
  $('popCard').className = 'pop-card ' + cls;
  $('popCard').innerHTML = html;
  $('pop').classList.remove('hide');
  audio.play('popup');
}
function closePop() { $('pop').classList.add('hide'); }

const ICON = k => `<i class="ic ${BOOSTERS.find(b => b.key === k)?.ic || 'ic-' + k}"></i>`;

function popWin(coins) {
  const piggyNote = st.level >= 9 ? `<p class="note">Ống heo +${M.ECON.piggyPerWin} xu (${st.piggy}/${M.ECON.piggyCap})</p>` : '';
  const dbl = !st.noAds && st.level > 6 ? `<button class="btn blue" data-act="adDouble">Xem QC: x2 xu</button>` : '';
  pop(`<div class="ribbon green">Tuyệt vời!</div>
    <p>Cả bến đã sang sông an toàn.</p>
    <div class="row"><span class="reward"><i class="ic ic-coin"></i>+${coins}</span><span class="reward"><i class="ic ic-lamp"></i>+${game.winLamps}</span></div>
    ${M.unlocked(st, 'streak') ? `<div class="streak">${[1, 2, 3].map(i => `<i class="${M.streakTier(st) >= i ? 'on' : ''}"></i>`).join('')}</div><p class="note">Chuỗi thắng ${st.streak}</p>` : ''}
    <div class="col"><button class="btn" data-act="winNext">Tiếp tục</button>${dbl}</div>${piggyNote}`);
  flyCoins(Math.min(12, 4 + Math.floor(coins / 8)));
  game.winCoins = coins;
}

function popLose() {
  const s = game.s;
  const left = s.boats.length - s.bi;
  const cost = Math.round(M.ECON.continueCost * (1 + game.continues * 0.5));
  const near = left <= 3 ? `<p><b>Chỉ còn ${left} chuyến đò nữa thôi!</b></p>` : `<p>Ghế chờ đã đầy. Còn ${left} chuyến đò.</p>`;
  const offer = st.level >= 8 ? `<div class="shop-item feat" style="margin-top:12px"><i class="ic ic-gift"></i><div>Gói Cứu Bến<small>${M.ECON.failOffer.coins} xu · 1 Đom Đóm · 1 Thêm Ghế</small></div><button class="btn gold" data-act="buyFail">${M.ECON.failOffer.price}</button></div>` : '';
  pop(`<div class="ribbon">Hết ghế chờ!</div>
    ${near}
    <div class="col">
      <button class="btn gold" data-act="continueCoins">+2 ghế &nbsp;<i class="ic ic-coin"></i>${cost}</button>
      ${!game.adContinueUsed && !st.noAds && st.level >= 4 ? '<button class="btn blue" data-act="continueAd">Xem QC: +1 ghế</button>' : ''}
    </div>${offer}
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-act="confirmGiveUp">Bỏ cuộc</button></div>`);
  game.continueCost = cost;
}

function popGiveUp() {
  const tier = M.streakTier(st);
  pop(`<div class="ribbon">Bỏ cuộc?</div><i class="ic ic-heart big-ic"></i>
    <p>Bạn sẽ mất 1 mạng${tier ? ' và chuỗi thắng' : ''}.</p>
    <div class="col"><button class="btn" data-act="backToLose">Thử tiếp</button><button class="btn rose" data-act="giveUp">Bỏ cuộc</button></div>`);
}

function revive(seats) {
  closePop();
  game.s.phase = 'play';
  game.continues++;
  st.stats.continues++;
  show('play');
  for (let i = 0; i < seats; i++) apply({ type: 'addBench' }, true);
  renderHud();
}

function flyCoins(n) {
  const target = $('hudCoins').getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'ic ic-coin fly';
    const x0 = innerWidth / 2 + (Math.random() - 0.5) * 120, y0 = innerHeight * 0.45 + (Math.random() - 0.5) * 60;
    c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
    $('fx').appendChild(c);
    const anim = c.animate([
      { transform: 'scale(0)', offset: 0 },
      { transform: 'scale(1.2)', offset: 0.15 },
      { transform: `translate(${target.left + 10 - x0}px, ${target.top + 10 - y0}px) scale(.7)` },
    ], { duration: 700 + i * 60, delay: 200 + i * 55, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'backwards' });
    anim.onfinish = () => { c.remove(); audio.play('coin', { semis: i % 5 }); };
  }
}

function popBuyBooster(key) {
  const b = BOOSTERS.find(x => x.key === key);
  const cost = M.ECON.boosterCost[key];
  pop(`<div class="ribbon plum">${b.name}</div><i class="ic ${b.ic} big-ic"></i><p>${M.UNLOCKS[key].text}</p>
    <div class="col"><button class="btn gold" data-act="buyBooster" data-key="${key}">Mua 3 &nbsp;<i class="ic ic-coin"></i>${cost * 3 - Math.round(cost * 0.4)}</button>
    ${!st.noAds ? `<button class="btn blue" data-act="adBooster" data-key="${key}">Xem QC: +1</button>` : ''}</div>`, 'small');
}

function popShop() {
  const starter = !st.starterBought ? `<div class="shop-item feat"><i class="ic ic-gift"></i><div>Gói Khởi Đầu <span class="tagline">x5 giá trị</span><small>${M.ECON.starter.coins} xu · 2 mỗi trợ giúp · mạng vô hạn 1 giờ</small></div><button class="btn gold" data-act="buyStarter">${M.ECON.starter.price}</button></div>` : '';
  const piggy = st.level >= 8 ? `<div class="shop-item"><i class="ic ic-pig"></i><div>Ống Heo<small>${st.piggy}/${M.ECON.piggyCap} xu — đập là nhận hết</small></div><button class="btn gold" data-act="buyPiggy" ${st.piggy < 600 ? 'disabled style="opacity:.5"' : ''}>${M.ECON.piggyPrice}</button></div>` : '';
  pop(`<div class="ribbon gold">Cửa Hàng</div><button class="x" data-act="close">×</button>
    <div class="col" style="gap:10px">${starter}${piggy}
    ${M.ECON.packs.map(p => `<div class="shop-item"><i class="ic ic-coin"></i><div>${p.coins.toLocaleString('vi')} xu${p.tag ? `<span class="tagline">${p.tag}</span>` : ''}</div><button class="btn gold" data-act="buyPack" data-key="${p.id}">${p.price}</button></div>`).join('')}
    ${!st.noAds ? `<div class="shop-item"><i class="ic ic-boat"></i><div>Bỏ quảng cáo<small>Không còn quảng cáo xen màn + ${M.ECON.noAds.coins} xu</small></div><button class="btn gold" data-act="buyNoAds">${M.ECON.noAds.price}</button></div>` : ''}
    <div class="shop-item"><i class="ic ic-coin"></i><div>Xu miễn phí<small>Xem một quảng cáo: +40 xu</small></div><button class="btn blue" data-act="adCoins">Xem</button></div>
    </div><p class="demo">Bản thử: mua là nhận ngay, không trừ tiền thật.</p>`);
}

function popLives() {
  const mins = st.lifeAt ? Math.max(0, Math.ceil((st.lifeAt + M.ECON.lifeRegenMin * 60000 - Date.now()) / 60000)) : 0;
  pop(`<div class="ribbon">Hết mạng</div><button class="x" data-act="close">×</button><i class="ic ic-heart big-ic"></i>
    <p>Mạng kế tiếp sau ${mins} phút.</p>
    <div class="col"><button class="btn gold" data-act="refill">Nạp đầy &nbsp;<i class="ic ic-coin"></i>600</button>${!st.noAds ? '<button class="btn blue" data-act="adLife">Xem QC: +1 mạng</button>' : ''}</div>`);
}

function popSettings(inGame) {
  const t = (k, label) => `<div class="toggle ${st.settings[k] ? 'on' : ''}" data-act="toggle" data-key="${k}">${label}<b></b></div>`;
  pop(`<div class="ribbon plum">${inGame ? 'Tạm dừng' : 'Cài đặt'}</div><button class="x" data-act="${inGame ? 'resume' : 'close'}">×</button>
    ${t('music', 'Nhạc')}${t('sfx', 'Âm thanh')}${t('haptics', 'Rung')}
    ${inGame ? `<div class="col"><button class="btn" data-act="resume">Chơi tiếp</button><button class="btn rose" data-act="quitLevel">Về làng (mất 1 mạng)</button></div>` : ''}`);
}

function popPass() {
  const P = M.ECON.pass;
  const tier = Math.floor(st.passStars / P.starsPerTier);
  const rows = [];
  for (let i = 1; i <= P.tiers; i++) {
    const free = i % 4 === 0 ? `${ICON('magnet')} 1` : `<i class="ic ic-coin"></i> ${40 + i * 5}`;
    const gold = i % 5 === 0 ? `<i class="ic ic-heart"></i> 30 phút` : i % 2 ? `${ICON(['addBench', 'shuffle', 'lift', 'magnet'][i % 4])} 1` : `<i class="ic ic-coin"></i> ${120 + i * 10}`;
    rows.push(`<div class="pass-row ${tier >= i ? 'reach' : ''}"><span class="lv">${i}</span><span class="free ${st.passClaimed['f' + i] ? 'got' : ''}">${free}</span><span class="gold ${st.passClaimed['g' + i] ? 'got' : ''}">${st.passGold ? '' : '🔒 '}${gold}</span></div>`);
  }
  pop(`<div class="ribbon plum">Vé Mùa Hoa Đăng</div><button class="x" data-act="close">×</button>
    <p>${st.passStars} sao · bậc ${tier}/${P.tiers}. Thắng màn được 1 sao, khách cầm đèn sao lên đò thêm 1 sao.</p>
    <div style="max-height:44vh;overflow:auto">${rows.join('')}</div>
    <div class="col">${tier > 0 ? '<button class="btn" data-act="claimPass">Nhận quà đã mở</button>' : ''}${!st.passGold ? `<button class="btn gold" data-act="buyPass">Vé vàng ${P.price}</button>` : ''}</div>
    <p class="demo">Bản thử: mua là nhận ngay, không trừ tiền thật.</p>`);
}

// Sự kiện tuần: đua đò với 4 thuyền máy (đối thủ giả lập tiến theo giờ thật), về nhất trong 10 màn thắng.
function raceState() {
  const week = Math.floor(Date.now() / (7 * 864e5));
  if (!st.race || st.race.week !== week) st.race = { week, mine: 0, startAt: Date.now() };
  const hours = (Date.now() - st.race.startAt) / 36e5;
  const rivals = [['Mai', 0.9], ['Tuấn', 1.25], ['Lan', 0.7], ['Bảo', 1.6]].map(([n, r], i) => ({ n, v: Math.min(10, Math.floor(hours * r * 0.6 + i * 0.3)) }));
  return { mine: Math.min(10, st.race.mine), rivals };
}

function popEvent() {
  const r = raceState();
  const lanes = [{ n: 'Bạn', v: r.mine, me: true }, ...r.rivals].sort((a, b) => b.v - a.v);
  pop(`<div class="ribbon" style="background:linear-gradient(#5fe0e6,#2aa9b0);box-shadow:0 5px 0 #187a80">Đua Đò Đêm Rằm</div><button class="x" data-act="close">×</button>
    <p>Thắng 10 màn trước 4 đò khác để nhận rương lớn. Thua màn không bị trừ.</p>
    ${lanes.map((l, i) => `<div class="pass-row ${l.me ? 'reach' : ''}"><span class="lv">${i + 1}</span><span class="free" style="flex:3"><b>${l.n}</b><span style="display:block;height:8px;border-radius:4px;background:#e2cfa8;margin-top:4px"><i style="display:block;height:100%;width:${l.v * 10}%;border-radius:4px;background:${l.me ? '#4fd06b' : '#9a5ce6'}"></i></span></span><span>${l.v}/10</span></div>`).join('')}
    <div class="row"><span class="reward"><i class="ic ic-gift"></i>Hạng 1: 1500 xu + 3 Đom Đóm</span></div>`);
}

function popDaily() {
  const day = Math.floor(Date.now() / 864e5);
  if (st.dailyDay === day) { toast('Mai quay lại nhận tiếp nhé'); return; }
  st.dailyStreak = st.dailyDay === day - 1 ? (st.dailyStreak || 0) + 1 : 1;
  st.dailyDay = day;
  const k = (st.dailyStreak - 1) % 7;
  const gift = [{ coins: 50 }, { coins: 80 }, { b: 'shuffle' }, { coins: 120 }, { b: 'addBench' }, { coins: 200 }, { b: 'magnet', coins: 300 }][k];
  if (gift.coins) st.coins += gift.coins;
  if (gift.b) st.boosters[gift.b]++;
  persist();
  pop(`<div class="ribbon gold">Quà Ngày ${k + 1}/7</div><i class="ic ic-gift big-ic"></i>
    <div class="row">${gift.coins ? `<span class="reward"><i class="ic ic-coin"></i>+${gift.coins}</span>` : ''}${gift.b ? `<span class="reward">${ICON(gift.b)}+1</span>` : ''}</div>
    <p>Vào game mỗi ngày, quà ngày 7 lớn nhất.</p><div class="col"><button class="btn" data-act="close">Nhận</button></div>`);
  audio.play('star');
}

// ——— Quảng cáo mô phỏng: 5 giây, có thể đóng sau 3 giây với quảng cáo xen màn ———
function playAd(kind, done) {
  st.stats[kind === 'inter' ? 'adsInter' : 'adsRewarded']++;
  M.track(st, kind === 'inter' ? 'ad_inter' : 'ad_rewarded');
  persist();
  const box = $('adsim');
  box.classList.remove('hide');
  let n = 5;
  $('adCount').textContent = n;
  const h = setInterval(() => {
    n--; $('adCount').textContent = n;
    if (n <= 0) { clearInterval(h); box.classList.add('hide'); done(); }
  }, 1000);
}

// ——— Màn hình chính ———
function renderHome() {
  M.tickLives(st);
  $('homeLives').textContent = M.infinite(st) ? '∞' : st.lives;
  const next = st.lives < M.ECON.livesMax && st.lifeAt ? Math.max(0, Math.ceil((st.lifeAt + M.ECON.lifeRegenMin * 60000 - Date.now()) / 60000)) : 0;
  $('homeLifeT').textContent = next ? `${next}p` : 'Đầy';
  $('homeCoins').textContent = st.coins;
  const L = levelData(st.level);
  $('playLabel').textContent = `Màn ${st.level}`;
  $('playTag').textContent = L.tag || '';
  $('playTag').className = L.tag === 'siêu khó' ? 'super' : '';
  document.querySelector('.play-btn').classList.toggle('hard', !!L.tag);
  const { area, done } = M.areaProgress(st);
  // Vừa dựng hạng mục cuối của một khu: vẫn hiện khu đó cho món cuối rơi xuống; đóng bảng quà mới sang khu sau.
  const jb = game.justBuilt ?? -1, ja = game.justBuiltArea ?? -1;
  if (jb >= 0 && ja >= 0) village.show(ja, st.village[M.AREAS[ja].id] || 0, jb);
  else if (area) village.show(M.AREAS.indexOf(area), done, -1);
  else village.show(M.AREAS.length - 1, M.AREAS[M.AREAS.length - 1].tasks.length);
  game.justBuilt = -1; game.justBuiltArea = -1;
  if (area && M.unlocked(st, 'village')) {
    const [name, cost] = area.tasks[done];
    const can = st.lamps >= cost;
    $('areaCard').innerHTML = `<h3><i class="ic ic-lamp"></i>${area.name}<span style="margin-left:auto;font-size:14px">${done}/5</span></h3>
      <div class="bar"><i style="width:${done * 20}%"></i></div>
      <div class="task"><span>${name}</span><button class="btn ${can ? 'gold' : 'ghost'}" data-act="build" style="${can ? '' : 'color:#7a5a35'}">${cost} <i class="ic ic-lamp"></i></button></div>
      <p class="note" style="text-align:left">Bạn có ${st.lamps} đèn. Mỗi màn thắng được 1 đèn, màn khó được thêm.</p>`;
    $('areaCard').classList.remove('hide');
  } else $('areaCard').classList.add('hide');
  const side = (act, ic, label, dot) => `<button class="side-btn" data-act="${act}"><i class="ic ${ic}"></i><small>${label}</small>${dot ? '<i class="dot"></i>' : ''}</button>`;
  const day = Math.floor(Date.now() / 864e5);
  $('sideL').innerHTML = [
    M.unlocked(st, 'event') ? side('event', 'ic-flag', 'Đua đò', raceState().mine < 10) : '',
    M.unlocked(st, 'pass') ? side('pass', 'ic-pass', 'Vé mùa', st.passStars >= M.ECON.pass.starsPerTier && !st.passClaimed['f' + Math.floor(st.passStars / M.ECON.pass.starsPerTier)]) : '',
  ].join('');
  $('sideR').innerHTML = [
    st.level >= 5 ? side('daily', 'ic-gift', 'Quà ngày', st.dailyDay !== day) : '',
    side('shop', 'ic-coin', 'Cửa hàng', !st.starterBought && st.level >= 6),
    st.level >= 8 ? side('shop', 'ic-pig', 'Ống heo', st.piggy >= M.ECON.piggyCap) : '',
  ].join('');
  // Khoá tính năng mới vừa mở ở màn hình chính: hiện thẻ "Mới!" một lần.
  for (const key of ['village', 'streak', 'event', 'pass']) {
    if (M.unlocked(st, key) && !st.seen['home_' + key]) {
      st.seen['home_' + key] = 1; persist();
      setTimeout(() => popNew(key), 350);
      break;
    }
  }
}

function popNew(key) {
  const u = M.UNLOCKS[key];
  const ic = u.booster ? BOOSTERS.find(b => b.key === u.booster).ic : { village: 'ic-lamp', streak: 'ic-flag', event: 'ic-flag', pass: 'ic-pass', hidden: 'ic-lamp', ice: 'ic-lamp' }[key] || 'ic-lamp';
  const gift = u.gift ? `<div class="row"><span class="reward"><i class="ic ${ic}"></i>Tặng ${u.gift}</span></div>` : '';
  pop(`<div class="ribbon gold">Mới!</div><span class="newbadge">${u.title}</span><i class="ic ${ic} big-ic"></i><p>${u.text}</p>${gift}
    <div class="col"><button class="btn" data-act="closeNew" data-key="${key}">${u.gift ? 'Nhận' : 'Hiểu rồi'}</button></div>`);
  audio.play('star');
}

// ——— FTUE: bàn tay chỉ người cần chạm, gợi ý ngắn; hết khi người chơi làm đúng 3 lần ———
function introFor(L) {
  const key = L.intro;
  if (key === 'tap' && !st.seen.ftueTap) { game.ftue = { kind: 'tap', left: 3 }; return; }
  if (key === 'path' && !st.seen.ftuePath) { tip('Chỉ người có lối đi thông ra bến mới đi được.', 3000); st.seen.ftuePath = 1; }
  if (!key || !M.UNLOCKS[key] || st.seen['intro_' + key] || ['tap', 'bench', 'path'].includes(key)) return;
  st.seen['intro_' + key] = 1;
  const u = M.UNLOCKS[key];
  if (u.gift) st.boosters[u.booster] += u.gift;
  persist();
  game.screen = 'over';
  setTimeout(() => popNew(key), 300);
  if (u.booster) game.ftue = { kind: 'booster', key: u.booster, left: 1, wait: true };
}

function ftueTarget() {
  const f = game.ftue;
  if (f.kind === 'tap') {
    const b = S.boat(game.s);
    const o = S.tappable(game.s).find(x => b && x.color === b.color);
    return o ? board.screenOf(board.cellPos(o.x, o.y).setY(0.4)) : null;
  }
  if (f.kind === 'booster') {
    const el = document.querySelector(`[data-bst="${f.key}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return null;
}

function ftueTick() {
  const f = game.ftue;
  const hand = $('hand');
  if (f.wait || game.screen !== 'play') { hand.classList.add('hide'); return; }
  const p = ftueTarget();
  if (!p) { hand.classList.add('hide'); return; }
  hand.classList.remove('hide');
  hand.style.left = p.x + 'px'; hand.style.top = p.y + 'px';
  if (f.kind === 'tap' && !f.tipShown) { f.tipShown = true; tip('Chạm một người để đưa lên đò cùng màu', 99999); }
}

function ftueAfter(act, ev) {
  const f = game.ftue;
  if (f.kind === 'tap' && ev.some(e => e.t === 'board')) {
    if (--f.left <= 0) { game.ftue = null; st.seen.ftueTap = 1; persist(); $('hand').classList.add('hide'); tip(''); }
  }
  if (f.kind === 'booster' && (act.type === f.key || act.type === 'lift')) { game.ftue = null; $('hand').classList.add('hide'); }
}

function tip(text, ms = 2500) {
  const t = $('tip');
  clearTimeout(tip.h);
  if (!text) { t.classList.add('hide'); return; }
  t.textContent = text; t.classList.remove('hide');
  tip.h = setTimeout(() => t.classList.add('hide'), ms);
}

// ——— Mua mô phỏng ———
function buy(what, grant) {
  st.stats.spendSim++;
  M.track(st, 'iap', { what });
  grant();
  persist();
  audio.play('star');
  toast('Đã nhận (mua mô phỏng)');
}

function act(name, el) {
  const key = el && el.dataset.key;
  switch (name) {
    case 'play': startLevel(st.level); break;
    case 'shop': popShop(); break;
    case 'settings': popSettings(false); break;
    case 'pause': game.screen = 'over'; popSettings(true); break;
    case 'resume': closePop(); game.screen = 'play'; break;
    case 'quitLevel': giveUp(); break;
    case 'close': closePop(); if (game.screen === 'home') renderHome(); break;
    case 'closeNew': {
      closePop();
      if (game.s && game.s.phase === 'play' && $('home').classList.contains('hide')) { game.screen = 'play'; renderHud(); if (game.ftue) game.ftue.wait = false; }
      else renderHome();
      break;
    }
    case 'toggle': {
      st.settings[key] = !st.settings[key];
      audio.on = { music: st.settings.music, sfx: st.settings.sfx }; audio.apply();
      el.classList.toggle('on', st.settings[key]); persist();
      break;
    }
    case 'winNext': {
      closePop();
      const inter = !st.noAds && st.level >= M.ECON.interstitialFrom && st.sinceAd >= M.ECON.interstitialEvery;
      const go = () => show('home');
      if (inter) { st.sinceAd = 0; playAd('inter', go); } else go();
      break;
    }
    case 'adDouble': playAd('rewarded', () => { st.coins += game.winCoins; persist(); flyCoins(8); el.remove(); }); break;
    case 'continueCoins': {
      const c = game.continueCost;
      if (st.coins < c) { popShop(); break; }
      st.coins -= c; M.track(st, 'continue', { via: 'coins', c }); persist(); revive(2);
      break;
    }
    case 'continueAd': game.adContinueUsed = true; playAd('rewarded', () => { M.track(st, 'continue', { via: 'ad' }); revive(1); }); break;
    case 'buyFail': buy('fail_offer', () => { st.coins += M.ECON.failOffer.coins; st.boosters.magnet++; st.boosters.addBench++; }); popLose(); break;
    case 'confirmGiveUp': popGiveUp(); break;
    case 'backToLose': popLose(); break;
    case 'giveUp': giveUp(); break;
    case 'buyBooster': {
      const cost = M.ECON.boosterCost[key] * 3 - Math.round(M.ECON.boosterCost[key] * 0.4);
      if (st.coins < cost) { popShop(); break; }
      st.coins -= cost; st.boosters[key] += 3; M.track(st, 'booster_buy', { b: key }); persist(); closePop(); renderHud();
      break;
    }
    case 'adBooster': closePop(); playAd('rewarded', () => { st.boosters[key]++; persist(); renderHud(); }); break;
    case 'buyStarter': buy('starter', () => { const s = M.ECON.starter; st.coins += s.coins; for (const b of ['magnet', 'addBench', 'shuffle']) st.boosters[b] += s[b]; st.infUntil = Date.now() + 36e5; st.starterBought = true; }); popShop(); break;
    case 'buyPack': buy(key, () => { st.coins += M.ECON.packs.find(p => p.id === key).coins; }); popShop(); break;
    case 'buyNoAds': buy('no_ads', () => { st.noAds = true; st.coins += M.ECON.noAds.coins; }); popShop(); break;
    case 'buyPiggy': buy('piggy', () => { st.coins += st.piggy; st.piggy = 0; }); popShop(); break;
    case 'adCoins': playAd('rewarded', () => { st.coins += 40; persist(); popShop(); }); break;
    case 'refill': if (st.coins >= 600) { st.coins -= 600; st.lives = M.ECON.livesMax; st.lifeAt = 0; persist(); closePop(); renderHome(); } else popShop(); break;
    case 'adLife': playAd('rewarded', () => { st.lives = Math.min(M.ECON.livesMax, st.lives + 1); persist(); closePop(); renderHome(); }); break;
    case 'build': {
      const { area, done } = M.areaProgress(st);
      const cost = area.tasks[done][1];
      if (st.lamps < cost) { toast(`Cần ${cost} đèn — thắng thêm màn nhé`); break; }
      st.lamps -= cost; st.village[area.id] = done + 1; game.justBuilt = done; game.justBuiltArea = M.AREAS.indexOf(area);
      M.track(st, 'village_build', { area: area.id, task: done });
      persist(); audio.play('build'); haptic([15, 30, 15]);
      renderHome();
      if (done + 1 === area.tasks.length) setTimeout(() => { pop(`<div class="ribbon gold">Xong ${area.name}!</div><i class="ic ic-gift big-ic"></i><div class="row"><span class="reward"><i class="ic ic-coin"></i>+500</span><span class="reward">${ICON('magnet')}+2</span></div><p>Một vùng mới đã mở bên kia sông.</p><div class="col"><button class="btn" data-act="close">Tuyệt!</button></div>`); st.coins += 500; st.boosters.magnet += 2; persist(); }, 900);
      break;
    }
    case 'pass': popPass(); break;
    case 'buyPass': buy('pass', () => { st.passGold = true; }); popPass(); break;
    case 'claimPass': {
      const tier = Math.floor(st.passStars / M.ECON.pass.starsPerTier);
      for (let i = 1; i <= Math.min(tier, M.ECON.pass.tiers); i++) {
        if (!st.passClaimed['f' + i]) { st.passClaimed['f' + i] = 1; if (i % 4 === 0) st.boosters.magnet++; else st.coins += 40 + i * 5; }
        if (st.passGold && !st.passClaimed['g' + i]) { st.passClaimed['g' + i] = 1; if (i % 5 === 0) st.infUntil = Math.max(st.infUntil, Date.now()) + 18e5; else if (i % 2) st.boosters[['addBench', 'shuffle', 'lift', 'magnet'][i % 4]]++; else st.coins += 120 + i * 10; }
      }
      persist(); popPass(); audio.play('star');
      break;
    }
    case 'event': popEvent(); break;
    case 'daily': popDaily(); break;
  }
}

// ——— Khởi động: người chơi mới vào thẳng màn 1, không menu ———
function boot() {
  if (st.level === 1 && !st.stats.plays) startLevel(1);
  else show('home');
  window.__dd = {
    st, game, S, LEVELS, errors, frameMs, board, village, audio,
    start: n => startLevel(n), act, apply, show,
    tapCell: (x, y) => apply({ type: 'tap', x, y }),
    finishAnims: () => { board.update(10); },
  };
}
document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
boot();
