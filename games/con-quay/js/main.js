// Con Quay Thần Thú: nối vòng chơi (run/), xưởng 3D (view/workshop.js), màn đấu (ui/fight.js) và mọi màn hình.
import { Run, setGhosts, HOURS, WIN_GOAL, PRESTIGE, OPEN_AT, bagSize, XP_PER_LEVEL, SLOTS, sellOf, costOf, tierCap, inPool, homeOf, giftsOf, goalDef } from './run/run.js';
import { GHOSTS } from './data/ghosts.js';
import { PARTS, PART, TIERS, ELEMENTS, nameOf, sockets } from './data/parts.js';
import { BEASTS, BEAST_IDS, RIVAL, ultText } from './data/beasts.js';
import { TRAINING, trName, trText } from './data/training.js';
import { ENC } from './data/encounters.js';
import { Match, STANCES, RESO, resonance, imbalance, lockAt, scaleAt } from './sim/match.js';
import { Workshop } from './view/workshop.js';
import { shapeOf, CLASS } from './sim/shape.js';
import { TIPS } from './sim/physics.js';
import { FightScreen, report, howText } from './ui/fight.js';
import { CHARMS, BUILD, BUILDS, COMBOS, activeCombos, charmText } from './data/combos.js';
import { showPro, proClick } from './ui/pro.js';
import { ICON, art, esc, card, detail, thumb, setThumbs, wheel, elName, mark, SLOT_NAME, SLOT_SHORT, fact, terms, strip, tile, rtile, medal, medalOf, MEDAL, giftBits, mon } from './ui/widgets.js';
import { trBrief, partLine, partChips, explain, icon, TOKENS } from './ui/brief.js';
import { makeHands } from './ui/hands.js';
import { bit, fightLine, giveOf, optLine, goodsLine, charmLine } from './ui/say.js';
import { unlock, play, playMusic, soundPref, setPref } from './audio.js';

setGhosts(GHOSTS);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), panel = $('#panel'), hud = $('#hud'), band = $('#band'), stripEl = $('#strip'), bar = $('#bar'), actEl = $('#act'), purse = $('#purse'), undoEl = $('#undo'), over3d = $('#over3d'), sheet = $('#sheet'), modal = $('#modal'), toastEl = $('#toast');
const KEY = 'conquay.run', META = 'conquay.meta';
const shop = new Workshop($('#shop')); setThumbs((id, t) => shop.thumb(id, t, 320)); // 320: món 2, 3 cung phóng hết bề ngang thẻ trên màn nét
for (const m of shop.scene.children) if (m.isMesh && m.material.isMeshBasicMaterial) m.visible = false; // vạch cỡ trên mặt bàn: chủ dự án không muốn vòng dưới con quay, cỡ đã có trong bảng dáng
// Con quay phóng lớn trong cột của nó: cột hẹp nên cắt bớt khoảng trống quanh mô hình.
{ const fit = shop.fit.bind(shop); shop.fit = () => { fit(); const { w, h } = shop, z = w < h * 1.25 ? 1.12 : 1.3; shop.cam.setViewOffset(w * z, h * z, (w * z - w) / 2, (h * z - h) / 2, w, h); }; }
const meta = { best: 0, runs: 0, champ: 0, seen: [], top: {}, /* top: số trận thắng nhiều nhất của từng linh thú */ ...JSON.parse(localStorage.getItem(META) || '{}') };
let run = null, busy = false, drag = null, peek = false, viewP = null, screen = 'title', charmPick = '', stashOn = false, hold = null, sel = null, undo = null, stance = 'thang', lastPhase = '';
const screen0 = window.screen, opts = { quality: localStorage.getItem('conquay.quality') || 'auto', reduce: localStorage.getItem('conquay.reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches };
let lostGL = false;
const getView = () => (viewP ||= import('./view/battle.js').then(({ BattleView }) => { const c = $('#battle'); c.addEventListener('webglcontextlost', () => { if (c.isConnected) lostGL = true; }); return new BattleView(c, { quality: opts.quality === 'auto' ? guessQuality() : opts.quality, reduce: opts.reduce }); }).catch((e) => { viewP = null; throw e; })); // rớt mạng thì lần sau nạp lại
function guessQuality() { const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches; return touch ? (m >= 6 && c >= 8 ? 'mid' : 'low') : c >= 8 ? 'high' : 'mid'; }
const fight = new FightScreen($('#fight'), getView);
/** Đổi chất lượng hình, hoặc máy vừa thu hồi WebGL: bỏ hẳn màn đấu cũ, trận sau dựng lại trên canvas mới. */
function resetView() { const old = viewP; lostGL = false; if (!old) return; viewP = fight.view = null; const c = $('#battle'); c.replaceWith(c.cloneNode()); old.then((v) => { v.dispose(); v.r.forceContextLoss(); }).catch(() => {}); }

const save = () => { if (run) localStorage.setItem(KEY, JSON.stringify(run.s)); };
const saveMeta = () => localStorage.setItem(META, JSON.stringify(meta));
const loadRun = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v !== 1 || !s.phase) return null; const r = new Run(s); return r.all().every((x) => PART[x.it.id]) && s.training.every((t) => TRAINING[t]) ? r : null; } catch { return null; } };
let toastT; const toast = (t, bad) => { toastEl.textContent = mon(t); toastEl.className = 'on' + (bad ? ' bad' : ''); placeToast(); clearTimeout(toastT); toastT = setTimeout(() => (toastEl.className = ''), 2200); };
/** Hộp xem đang mở thì lời báo né sang phần trống bên cạnh, không đè lên hộp. */
function placeToast() { const S = toastEl.style; S.left = S.maxWidth = ''; if (!toastEl.className || !sheet.classList.contains('on')) return; const b = sheet.getBoundingClientRect(), L = b.left, R = innerWidth - b.right, room = Math.max(L, R) - 16; if (room < 120 || b.top > toastEl.offsetTop + toastEl.offsetHeight) return; const w = Math.min(toastEl.offsetWidth, room), l = innerWidth / 2 - w / 2; if (l + w < L - 8 || l > b.right + 8) return; S.maxWidth = room + 'px'; S.left = (L >= R ? L - 8 - w / 2 : b.right + 8 + w / 2) + 'px'; }
const go = (s) => { $('#sthint')?.remove(); screen = s; hands?.cancel(); dropUndo(); endHold(); stashOn = false; app.dataset.screen = s; shop.visible = s === 'run'; closeSheet(); requestAnimationFrame(camSpot); };
/** Nút chụp màn hình của hub nằm đè lên game: đặt nó vào chỗ mỗi màn đã chừa sẵn. Người chơi tự kéo đi rồi thì thôi. */
function camSpot() {
  const c = document.getElementById('hub-feedback-capture')?.shadowRoot?.querySelector('.cam'); if (!c) return; try { const q = JSON.parse(localStorage.getItem('hub.capture.pos') || '{}')['con-quay']; if (q && !q.auto) return; } catch { /* chưa có chỗ nhớ */ }
  const fgt = screen === 'fight', y = fgt ? innerHeight - 26 : (hud.offsetHeight || parseFloat(getComputedStyle(document.documentElement).fontSize) * 3) / 2;
  c.style.top = y - 17 + 'px'; c.style.left = 'auto'; c.style.right = fgt ? '14.5rem' : 'max(6px, env(safe-area-inset-right))';
}
addEventListener('resize', camSpot);

/** Một mục tiêu kế tiếp: con quay huy chương gần nhất của linh thú vừa chơi; linh thú đó đủ vàng rồi thì tới linh thú khác. */
function nextGoal(b = meta.last) { const id = [b, ...BEAST_IDS].find((x) => BEAST_IDS.includes(x) && (meta.top[x] || 0) < 10); if (!id) return `<button class="next" data-ladder="${BEAST_IDS.includes(b) ? b : BEAST_IDS[0]}">${medal(3)}<span>Đủ năm con quay vàng</span>${ICON.next}</button>`; const n = medalOf(meta.top[id] || 0) + 1; return `<button class="next" data-ladder="${id}">${medal(n)}<span>${BEASTS[id].name}: còn thiếu ${MEDAL[n].toLowerCase()}, <b>${[0, 4, 7, 10][n]} trận</b></span>${ICON.next}</button>`; }
const TOPS = [4, 7, 10];
/** Thang ba con quay của một linh thú: cái nào có rồi, cái kế cần gì. */
function showLadder(id) {
  const w = meta.top[id] || 0, k = medalOf(w); openModal(`<h2>${BEASTS[id].name}</h2><div class="ladder">${TOPS.map((n, i) => `<div class="rung ${i < k ? 'on' : i === k ? 'next1' : ''}">${medal(i < k || i === k ? i + 1 : 0)}<b>${MEDAL[i + 1]}</b><span>${n} trận thắng</span><em>${i < k ? 'Đã có' : i === k ? 'Kế tiếp' : ''}</em></div>`).join('')}</div>
    <p>${k > 2 ? 'Đã có đủ ba con quay.' : `Thắng ${TOPS[k]} trận bóng trong một lượt. Kỷ lục của bạn: ${w}.`}</p><div class="row"><button class="btn" data-m="close">Đóng</button><button class="btn btn--go" data-b="${id}">Chọn ${BEASTS[id].name}</button></div>`, 'is-ladder');
}
// ───────────── Màn chờ, chọn linh thú, bộ sưu tập
function showTitle() {
  go('title'); playMusic('music_shop'); const r = loadRun();
  const on = r && r.s.phase.kind !== 'over';
  $('#title .title__btns').innerHTML = `${on ? `<button class="btn btn--big" data-t="continue">Chơi tiếp<small>${BEASTS[r.s.beast].name}, ngày ${r.s.day}, thắng ${r.s.wins}</small></button><button class="btn" data-t="new">Lượt mới</button>` : '<button class="btn btn--big" data-t="new">Chơi</button>'}
    <div class="row"><button class="btn" data-t="pro">Pro Build</button><button class="btn" data-t="codex">Bộ sưu tập</button><button class="btn" data-t="settings">Cài đặt</button></div>${nextGoal()}`;
}
function showBeasts(sel = 'chu-tuoc') {
  go('beasts'); const b = BEASTS[sel], el = $('#beasts'), n = PARTS.filter((p) => !p.starter && !p.src && inPool(sel, p)).length; el.style.setProperty('--el', ELEMENTS[b.el].color); el.style.setProperty('--hot', ELEMENTS[b.el].hot);
  el.innerHTML = `<header class="top"><button class="back" data-t="title" aria-label="Quay lại">${ICON.back}</button><h2>Chọn linh thú</h2></header><img class="beasts__art" src="${art('beast-' + sel + '-rise')}" alt="">
    <div class="beasts__info"><h2>${b.name}<button class="back" data-tip="beast" data-v="${sel}" aria-label="Đọc kỹ ${b.name}">${ICON.info}</button></h2>
    <dl><div><dt>${b.passiveName}</dt><dd>${fightLine(b.passiveText, 5, true)}</dd></div><div><dt>${low(b.ultName)}</dt><dd>${fightLine(ultText(sel, 1), 5, true)}</dd></div></dl>
    <div class="beasts__start"><span>Có sẵn</span>${[...b.start, b.tip].map((id) => card({ id, tier: 0 }, { small: true, attrs: `data-info="${id}"` })).join('')}<button class="chip" data-tip="pool">${n} món riêng</button></div></div>
    <div class="beasts__pick">${BEAST_IDS.map((id) => `<button class="${id === sel ? 'on' : ''}" data-b="${id}" style="--el:${ELEMENTS[BEASTS[id].el].color}"><span class="mdl"><img src="${art('emblem-' + id)}" alt="">${medalOf(meta.top[id] || 0) ? medal(medalOf(meta.top[id])) : ''}</span>${BEASTS[id].name}</button>`).join('')}</div>
    <div class="beasts__go"><button class="btn btn--big" data-start="${sel}">Chọn ${b.name}</button></div>`;
}
/** Tên chiêu viết hoa cả câu trong dữ liệu (để hô giữa trận); trong bảng đọc thì viết hoa chữ đầu. */
const low = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, c) => a + c.toUpperCase());
let bookFrom = 'title';
/** Sổ tay: lối chơi và tuyệt kỹ, để người mới biết mình có thể đi đâu. */
function showBook() {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const L = (l) => l.filter((i) => PART[i]).map((i) => `<button class="need" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join(' ');
  $('#codex').innerHTML = `<header class="top"><button class="back" data-t="back" aria-label="Quay lại">${ICON.back}</button><h2>Sổ tay lối chơi</h2><button class="btn" data-t="codex">Bộ sưu tập</button></header>
    <div class="codex__grid codex__grid--book">${BUILDS.map((b) => `<div class="book el-${b.el}"><h3>${b.name}</h3><p>${mon(b.text)} Kết liễu: ${b.win}.</p><h4>Chủ chốt</h4><div class="needs">${L(b.key)}</div><h4>Đi kèm</h4><div class="needs">${L(b.plus)}</div></div>`).join('')}<h2 class="book__h">Tuyệt kỹ: đặt hai món kề nhau</h2>${COMBOS.map((c) => `<div class="book"><h3>${c.name}</h3><p>${mark(mon(c.text))}</p><div class="needs">${L([c.need[0]].flat())}</div><h4>kề</h4><div class="needs">${L([c.need[1]].flat())}</div></div>`).join('')}</div>`;
}
function showCodex(slot = 'ring', tier = 0) {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const el = $('#codex');
  el.innerHTML = `<header class="top"><button class="back" data-t="back" aria-label="Quay lại">${ICON.back}</button><h2>Bộ sưu tập</h2><button class="btn" data-t="book">Sổ tay lối chơi</button></header>
    <nav class="tabs">${Object.entries(SLOT_NAME).map(([k, n]) => `<button class="tab ${k === slot ? 'on' : ''}" data-cs="${k}" data-ct="${tier}">${n}</button>`).join('')}</nav><nav class="tabs">${TIERS.map((n, i) => `<button class="tab tt t${i} ${i === tier ? 'on' : ''}" data-cs="${slot}" data-ct="${i}">${n}</button>`).join('')}</nav>
    <div class="codex__grid">${PARTS.filter((p) => p.slot === slot).map((p) => `<div class="codex__cell" data-id="${p.id}" data-tier="${tier}"></div>`).join('')}</div>`;
  // Chỉ dựng ảnh cho ô sắp vào khung nhìn, mỗi khung hình tối đa chừng 9 ms.
  const cells = $$('.codex__cell', el), q = new Set(); let on = false;
  const step = () => { if (screen !== 'codex' || !cells[0]?.isConnected) return io.disconnect(); const t0 = performance.now(); for (const c of q) { q.delete(c); io.unobserve(c); c.innerHTML = card({ id: c.dataset.id, tier }, { attrs: `data-info="${c.dataset.id}" data-tier="${tier}"` }); if (performance.now() - t0 > 9) break; } if (q.size) requestAnimationFrame(step); else on = false; };
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) q.add(e.target); else q.delete(e.target); if (q.size && !on) { on = true; step(); } }, { root: $('.codex__grid', el), rootMargin: '300px 0px' }); for (const c of cells) io.observe(c);
}
function settings() {
  const R = (t, b) => `<div class="set"><span>${t}</span>${b}</div>`, B = (k, t) => `<button class="btn" data-set="${k}">${t}</button>`, on = (v) => (v ? 'Bật' : 'Tắt');
  openModal(`<h2>Cài đặt</h2><div class="sets">${R('Hiệu ứng tiếng', B('sfx', on(soundPref.sfx)))}${R('Nhạc nền', B('music', on(soundPref.music)))}${R('Giảm chớp và rung', B('reduce', on(opts.reduce)))}${R('Chất lượng hình', B('quality', { auto: 'Tự động', low: 'Thấp', mid: 'Vừa', high: 'Cao' }[opts.quality]))}
    ${run && screen === 'run' ? R('40 lối chơi, 36 tuyệt kỹ', '<button class="btn" data-t="book">Mở sổ tay</button>') + R('Lượt đang chơi được lưu lại', '<button class="btn btn--bad" data-set="quit">Về màn chờ</button>') : ''}</div>
    <button class="btn btn--big" data-m="close">Xong</button><p class="muted">Tranh vẽ bằng AI (Google Flow). Tiếng: ElevenLabs và Kenney (CC0). Chữ: Dela Gothic One, Be Vietnam Pro.</p>`, 'is-set');
}

// ───────────── Màn xưởng
let hands = null; // tạo ở cuối tệp, khi mọi thứ nó cần đã có
function openModal(html, cls = '') { modal.innerHTML = `<div class="modal__box ${cls}">${mon(html)}</div>`; modal.hidden = false; requestAnimationFrame(camClear); setTimeout(camClear, 300); /* bảng đang phóng ra, đủ cỡ rồi mới biết có chạm không */ }
/** Bảng kết quả dài chạm nút chụp màn hình của hub thì tạm giấu nút đó. */
function camClear() { const c = document.getElementById('hub-feedback-capture')?.shadowRoot?.querySelector('.cam')?.getBoundingClientRect(), b = $('.modal__box', modal)?.getBoundingClientRect(); document.documentElement.classList.toggle('box-up', !!(c && b && !modal.hidden && c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top)); }
const closeModal = () => { modal.hidden = true; modal.innerHTML = ''; document.documentElement.classList.remove('box-up'); };
let sheetT; function closeSheet() { unselect(); if (!sheet.className) return; sheet.className = ''; document.documentElement.classList.remove('box-up'); camSpot(); clearTimeout(sheetT); sheetT = setTimeout(() => { sheet.innerHTML = ''; }, 230); }
const owned = (uid) => run.find(uid);
const hasTwin = (it) => { const h = run.heir(it); return h ? (h.it.tier < it.tier ? 'up' : 'twin') : false; };
const topSpec = () => ({ core: run.s.beast, ring: run.s.ring.map(({ id, tier, at, mod, in: q }) => ({ id, tier, at, ...(mod && { mod }), ...(q?.length && { in: q.map((x) => ({ id: x.id, mod: x.mod })) }) })), disk: run.s.disk, joint: run.s.joint, tip: run.s.tip });

function renderHud() {
  const s = run.s, H = { ghe: ICON.stall, pve: ICON.swords, pvp: ICON.crown };
  hud.innerHTML = `<button class="hud__all" data-tip="day" aria-label="Ngày ${s.day}, thắng ${s.wins} trên ${WIN_GOAL}, uy tín ${s.prestige}"><span class="hud__day"><b>Ngày ${s.day}</b><span>${HOURS.map((k, i) => `<i class="${i < s.hour ? 'past' : i === s.hour ? 'now' : ''} ${k}">${H[k]}</i>`).join('')}</span></span>
    <span class="hud__n">${ICON.win}<b>${s.wins}</b><small>/${WIN_GOAL}</small></span><span class="hud__n ${s.prestige <= s.day ? 'warn' : ''}">${ICON.prestige}<b>${s.prestige}</b></span></button><button class="hud__menu" data-t="settings" aria-label="Cài đặt">${ICON.menu}</button>`;
}
/** Khoá tối đa đúng như lúc vào sân: dựng thử trận với chính bàn này, nên mũi, cộng hưởng, bí kíp đều đã tính. */
const lockMemo = new Map();
function realLock(spec) { const k = JSON.stringify([spec.core, spec.level, spec.lock, spec.ring, spec.disk, spec.joint, spec.tip, spec.launcher, spec.training, spec.rival]); let v = lockMemo.get(k); if (v == null) { try { v = Math.round(new Match(structuredClone(spec), { name: '', core: 'thep', level: 1, ring: [], training: [], disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } }, 1).t[0].lockMax); } catch { v = Math.round(spec.lock || lockAt(spec.level)); } if (lockMemo.size > 60) lockMemo.clear(); lockMemo.set(k, v); } return v; }
const lockLv = (lv) => realLock(run.spec({ level: lv, lock: lockAt(lv) + run.s.lockBonus }));
/** Thanh dưới, đứng yên ở mọi màn: rương bên trái, linh thú (cấp, khoá) ở giữa, túi vàng ở góc phải. Trước trận thì chỗ các nhãn là ba thế phóng. */
function renderBar() {
  const s = run.s, im = imbalance(s.ring), k = Math.round((1 - im.k) * 100), n = s.bench.length, f = s.phase.kind === 'fight';
  bar.innerHTML = `<button id="chest" data-a="stash" class="${stashOn ? 'on' : ''}" aria-label="Kho, ${n} trên ${run.bag} ô">${ICON.chest}<b>${n}<small>/${run.bag}</small></b></button>
    <button class="hero" data-tip="more" style="--x:${s.xp / XP_PER_LEVEL}" aria-label="${BEASTS[s.beast].name}, cấp ${s.level}. Xem chỉ số"><i><img src="${art('emblem-' + s.beast)}" alt=""></i><b>${s.level}</b></button><button class="lockn" data-tip="lock" aria-label="Khoá ${realLock(run.spec())}">${ICON.lock}<b>${realLock(run.spec())}</b></button>
`;
  bar.insertAdjacentHTML('beforeend', f ? stanceBar() : `<div class="chips"><button class="chip stat stat--bal ${k < 55 ? 'warn' : ''}" data-tip="bal" aria-label="Cân bằng ${k}%">${icon('scale')}<b>${k}%</b></button>${buildChip()}</div>`);
}
/** Ba thế phóng. Mũi tên xanh: thế khắc thế nó hay dùng. Chấm đỏ: thế nó hay dùng. */
function stanceBar() {
  const h = run.habit; return `<div class="stances" role="radiogroup" aria-label="Thế phóng">${Object.entries(STANCES).map(([k, v]) => `<button class="stance ${k === stance ? 'on' : ''}" role="radio" aria-checked="${k === stance}" aria-label="${v.name}${v.beats === h ? ', khắc thế nó hay dùng' : k === h ? ', nó hay dùng thế này' : ''}" data-st="${k}">${ICON[k]}<span>${v.name}</span>${v.beats === h ? `<i class="adv">${ICON.up}</i>` : k === h ? '<i class="hab"></i>' : ''}</button>`).join('')}</div>`;
}
/** Nói mũi tên xanh và chấm đỏ nghĩa là gì: hiện trên nút khi chạm, và tự hiện trong hai lần đầu ra trận. */
let stT; const stSay = (k) => (STANCES[k].beats === run.habit ? 'Khắc thế địch hay dùng' : k === run.habit ? 'Địch hay dùng thế này' : '');
function stHint(k) { const t = stSay(k), b = $(`.stance[data-st="${k}"]`); $('#sthint')?.remove(); clearTimeout(stT); if (!t || !b) return; const e = document.createElement('div'), r = b.getBoundingClientRect(); e.id = 'sthint'; e.className = k === run.habit ? 'bad' : ''; e.textContent = t; app.append(e); e.style.left = Math.max(8, Math.min(innerWidth - e.offsetWidth - 8, r.left + r.width / 2 - e.offsetWidth / 2)) + 'px'; e.style.top = r.top - e.offsetHeight - 10 + 'px'; stT = setTimeout(() => e.remove(), 2600); }
/** Túi vàng: một chỗ duy nhất, số to nhất màn. `to` là số sẽ còn nếu làm việc đang ngắm. */
let gShown = null, gT;
function purseSay(to) { const e = $('small', purse); if (!e || !run) return; const g = run.s.gold, d = to == null ? 0 : to - g; purse.classList.toggle('is-pre', to != null); purse.classList.toggle('is-bad', to != null && to < 0); e.innerHTML = to == null ? `+${run.s.income}/ngày` : to < 0 ? `thiếu ${-to}` : `→ <b>${to}</b>`; return d; }
function renderPurse() {
  const g = run.s.gold; if (!purse.firstChild) purse.innerHTML = `${ICON.gold}<b></b><small></small>`; const b = $('b', purse); purse.setAttribute('aria-label', `${g} vàng`); purseSay(); clearTimeout(gT);
  if (gShown == null || gShown === g || opts.reduce) { gShown = g; b.textContent = g; return; }
  const from = gShown, t0 = performance.now(), step = () => { const k = Math.min(1, (performance.now() - t0) / 380); gShown = Math.round(from + (g - from) * k); b.textContent = gShown; if (k < 1) gT = setTimeout(step, 32); }; gShown = g; step(); purse.classList.remove('tick'); void purse.offsetWidth; purse.classList.add('tick');
}
/** Đồng xu bay giữa túi và nơi vừa mua, bán. Chỉ để nhìn, không chặn tay. */
function coins(a, b, n) {
  if (opts.reduce || !a || !b) return; for (let i = 0; i < Math.min(6, n); i++) { const c = document.createElement('i'); c.className = 'coin'; c.innerHTML = ICON.gold; app.append(c); const X = (r) => r.left + r.width / 2 + (Math.random() - 0.5) * 24, Y = (r) => r.top + r.height / 2 + (Math.random() - 0.5) * 18, x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b); const m = c.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 26}px) scale(1.1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x1}px,${y1}px) scale(.7)`, opacity: 0.9 }], { duration: 340, delay: i * 24, easing: 'ease-in-out', fill: 'both' }); m.onfinish = m.oncancel = () => c.remove(); }
}
/** Bốn chỉ số dáng, thang 0..100, tính từ đúng các số mà trận đấu dùng. */
function figures(x, rm = 0) {
  const h = shapeOf(x, rm), tip = TIPS[PART[x.tip?.id]?.tipKind || 'semi'], c = (v) => Math.round(Math.max(4, Math.min(100, v)));
  return { h, v: [['Tốc độ', c((h.agil - 0.72) / 0.64 * 72 + tip.move * 9.5)], ['Trâu', c((h.lock - 0.9) / 0.26 * 100)], ['Lực va', c((h.total - 6) / 15 * 88 + 8)], ['Bền', c((h.rim * 1.5 + h.ring / 14) * 52 + (1 - tip.tipR / 0.012) * 42)]] };
}
const FIG = { 'Tốc độ': 'Nhanh hơn đối thủ thì có lúc đánh kép.', 'Trâu': 'Khoá dày hơn, khó bị hất.', 'Lực va': 'Nặng thì mỗi cú va đau hơn.', 'Bền': 'Quay được lâu hơn trước khi cạn sức.' };
const FIG_IC = { 'Tốc độ': 'haste', 'Trâu': 'lock', 'Lực va': 'heavy', 'Bền': 'spin' };
let figOld = null, figT;
const figRows = (v, from) => v.map(([n, x], i) => { const d = from ? x - from[i][1] : 0; return `<span>${n}<u class="meter"><i style="width:${x}%"></i></u><em class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d ? (d > 0 ? '+' : '') + d : x}</em></span>`; }).join('');
/** Bảng dáng: hiện lúc đang kéo (thử trước), và nán lại hai giây khi dáng vừa đổi. */
function renderShape(ghost) {
  if (run.s.day === 1) { app.dataset.shape = ''; return; }
  const el = $('#shape'), a = figures(run.s), show = (f, from) => { el.innerHTML = `<b>Dáng ${f.h.name}</b>${figRows(f.v, from)}`; app.dataset.shape = 'on'; clearTimeout(figT); };
  if (ghost) return show(figures(ghost), a.v); if (drag?.on) return show(a);
  const old = figOld?.run === run ? figOld : null; figOld = { ...a, run };
  if (!old || !old.v.some((x, i) => x[1] !== a.v[i][1])) { if (old && app.dataset.shape === 'on') figT = setTimeout(() => { app.dataset.shape = ''; }, 200); return; }
  show(a, old.v); figT = setTimeout(() => { app.dataset.shape = ''; }, 2200);
  if (old.h.cls !== a.h.cls) play('ui_snap', { rate: a.h.cls > old.h.cls ? 0.7 : 1.4 });
}
/** Nếu lắp món này thì dáng đổi ra sao: thử đặt vào chỗ trống rồi so. */
function shapeDelta(it) {
  const s = run.s, p = PART[it.id]; if (!['ring', 'disk', 'joint', 'tip'].includes(p.slot) || run.find(it.uid)?.loc.zone === 'ring') return ''; let nx;
  if (p.slot === 'ring') { const at = run.freeAt(it), keep = at >= 0 ? s.ring : s.ring.slice(p.size); nx = { ...s, ring: [...keep, { ...it, at: Math.max(0, at) }] }; } else nx = { ...s, [p.slot]: it };
  const a = figures(s), b = figures(nx), l = b.v.map(([n, v], i) => [n, v - a.v[i][1]]).filter((x) => x[1]); if (!l.length) return '';
  return l.map(([n, d]) => fact(`${icon(FIG_IC[n])}${d > 0 ? '+' : '−'}${Math.abs(d)}`, `Lắp vào thì ${n} ${d > 0 ? 'tăng' : 'giảm'} ${Math.abs(d)}. ${FIG[n]}`, d > 0 ? 'up' : 'dn')).join('') + (a.h.cls !== b.h.cls ? fact(`Dáng ${b.h.name}`, `Lắp vào thì con quay đổi từ dáng ${a.h.name} sang ${b.h.name}. ${CLASS[b.h.cls].text}`) : '');
}
/** Tuyệt kỹ của món này mà bạn đang có, hoặc chỉ còn thiếu việc đặt kề: hình món bạn diễn và tên. */
function comboFacts(it) {
  const s = run.s, live = new Set(activeCombos(s.ring, (id) => PART[id].size).map((k) => k.id)), have = new Map(run.all().filter((x) => x.it.uid !== it.uid).map((x) => [x.it.id, x.it])), mineNow = run.find(it.uid)?.loc.zone === 'ring';
  return COMBOS.map((k) => { const [a, b] = k.need.map((x) => [x].flat()), ot = a.includes(it.id) ? b : b.includes(it.id) ? a : null, q = ot?.map((i) => have.get(i)).find(Boolean); return q && { k, q, on: mineNow && live.has(k.id) }; }).filter(Boolean).sort((x, y) => y.on - x.on).slice(0, 2)
    .map(({ k, q, on }) => fact(`<img src="${thumb(q)}" alt="">${k.name}`, `Tuyệt kỹ ${k.name}${on ? ' đang sáng' : `: đặt kề ${nameOf(q.id, q.tier)} là có`}. ${k.text}`, 'fact--kb' + (on ? ' on' : ''))).join('');
}
/** Bạn có món này rồi nhưng bậc cao hơn: không ghép được, nói rõ cần gì. */
const lowTwin = (it) => { const q = run.all().find((x) => x.it.uid !== it.uid && x.it.id === it.id && x.it.tier > it.tier)?.it; return q ? fact(`Cần bậc ${TIERS[q.tier]}`, `Món bạn đang có đã ở bậc ${TIERS[q.tier]}, món này bậc ${TIERS[it.tier]}. Hai món phải cùng bậc mới ghép.`) : ''; };
const newFacts = (it) => (hasTwin(it) ? '' : lowTwin(it) + shapeDelta(it)) + comboFacts(it);
/** Đang thành lối nào, và tuyệt kỹ nào đang sáng. */
function buildChip() {
  const b = run.build, k = activeCombos(run.s.ring, (id) => PART[id].size), goal = b && Math.min(6, b.max), done = b && b.score >= goal, all = done && b.full && b.have >= Math.min(5, b.all), tag = b && b.id + run.s.seed + (all ? '*' : '');
  if (done && meta.lastBuild !== tag && !(meta.lastBuild === tag + '*')) { meta.lastBuild = tag; saveMeta(); setTimeout(() => { forge('build', { b, all }); shop.whirl(all ? 60 : 40); }, 350); }
  return (b && run.s.day > 1 ? `<button class="chip stat stat--build el-${b.el} ${done ? 'on' : ''}" data-tip="build" aria-label="Lối ${b.name}, ${b.score} trên ${goal}"><img src="${thumb({ id: b.key.find((i) => PART[i]), tier: all ? 3 : 0 })}" alt=""><span class="six">${Array.from({ length: goal }, (_, i) => `<i class="${i < b.score ? 'on' : ''}"></i>`).join('')}</span></button>` : '') + (k.length ? `<button class="chip stat stat--combo" data-tip="combo" aria-label="${k.length} tuyệt kỹ đang sáng">${ICON.link}<b>${k.length}</b></button>` : '');
}
/** Hàng của bạn: sáu cung trải phẳng, nơi đọc bàn, cầm, đổi chỗ. */
/** Dấu búa chỉ gợi một món: món to nhất, ít nấc nhất, khi túi tiền đã dư gấp đôi giá. */
function renderStrip() { const top = PICKS.includes(run.s.phase.kind) ? null : run.s.ring.filter((it) => run.canTemper(it) && run.s.gold >= run.temperCost(it) * 2).sort((x, y) => PART[y.id].size - PART[x.id].size || y.tier - x.tier || (x.plus || 0) - (y.plus || 0))[0]; stripEl.innerHTML = strip(run.s.ring, { open: run.open, mine: true, at0: OPEN_AT, hot: (it) => it === top }); }
/** Kho mở ra thay cho hàng trên. */
const stashRow = () => { const s = run.s, cap = Math.max(run.bag, s.bench.length); return `<div class="stash" data-zone="bench" style="--n:${cap};--h:${cap > 8 ? Math.ceil(cap / 2) : cap}">${Array.from({ length: cap }, (_, i) => (s.bench[i] ? card(s.bench[i], { own: true, attrs: `data-uid="${s.bench[i].uid}"`, twin: !!hasTwin(s.bench[i]) }) : '<div class="slot"></div>')).join('')}</div>`; };
/** Trên con quay 3D chỉ còn số cung, khớp với số trên hàng của bạn, và bốn khe thân ở hai bên. */
function renderOver() {
  const s = run.s, foe = peek && s.phase.foe, src = foe || s; let h = '';
  for (let i = 0; i < (foe ? 6 : run.open); i++) { const r = src.ring.find((x) => x.at === i); h += `<i class="dot ${r ? 'on el-' + PART[r.id].el : ''}" data-dot="${i}">${i + 1}</i>`; }
  for (const z of SLOTS) { const it = src[z]; if (it) h += `<button class="bodychip bodychip--${z} t${it.tier} el-${PART[it.id].el}" data-body="${z}" ${foe ? `data-info="${it.id}" data-tier="${it.tier}"` : `data-uid="${it.uid}"`} aria-label="${SLOT_NAME[z]}: ${esc(nameOf(it.id, it.tier))}"><span class="bodychip__p"><img src="${thumb(it)}" alt="" draggable="false"></span><i>${icon(z)}</i></button>`; }
  over3d.innerHTML = h; placeOver();
}
function placeOver() { if (!run) return; for (const e of $$('.dot', over3d)) { const i = +e.dataset.dot, r = (peek && run.s.phase.foe || run.s).ring.find((x) => x.at === i), p = shop.anchor('ring', i, r ? PART[r.id].size : 1); e.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-50%)`; } }

/** Khung không đổi ở mọi màn: dải đầu nói đang gặp ai, hàng trên là đồ của họ (hàng bán, lựa chọn, vòng của đối thủ, kho đang mở), hàng dưới là vòng của bạn.
    Mỗi màn trả { t: tên, s: một dòng, img, side: nút phụ ở đầu dải, row: hàng trên, act: việc chính, luôn nằm ở góc phải dưới }. */
const cost = (n) => (n ? `<span class="cost">${ICON.gold}${n}</span>` : ''), skip = (t) => `<button class="btn" data-a="skip">${t}</button>`, tag = (n) => (n ? `<span class="tile__c ${n > run.s.gold ? 'is-poor' : ''}">${n}</span>` : '');
const noPick = (k) => (run.canPick(k) ? {} : { act: '<button class="btn btn--big" data-a="skip">Đi tiếp</button>' }), ped = () => `<div class="ped" aria-label="Kéo một món đang sáng lên đây"><i>${ICON.up}</i></div>`;
const kindOf = (e) => (e.any && e.kind === 'shop' ? 'Khách lạ' : e.kind === 'shop' ? 'Sạp' : e.teacher ? 'Thầy' : e.altar ? 'Trạm bùa' : e.rare ? 'Sự kiện hiếm' : 'Sự kiện');
const goods = (e) => (e.any === 2 ? 'Chỉ bán món của linh thú khác. ' : e.any && e.kind === 'shop' ? 'Có món của mọi linh thú. ' : '') + e.text, optsOf = (e) => { try { return e.options?.(run) || []; } catch { return []; } }, sells = (e) => (e.any && e.kind === 'shop' ? '<span class="hi">Khách lạ</span>' : '') + goodsLine(e, optsOf(e));
const haveNow = () => run.all().map(({ it }) => ({ it, name: nameOf(it.id, it.tier) })), plus = (k, n) => `<span class="bl">${bit(k, n)}</span>`;
const D3 = ['Dễ', 'Vừa', 'Khó'], info = `<button class="btn btn--ic" data-tip="place" aria-label="Đọc kỹ">${ICON.info}</button>`;
/** Lựa chọn cho nâng bậc một món: danh sách món nâng được lúc này. Không phải loại đó thì trả null. */
function upsOf(x, i) { if (!/[Cc]họn (?:một )?(?:part|món)[^.]*(?:nâng|lên)[^.]*bậc/.test(x.text)) return null; const q = run.dry((r) => { r.s.gold += 999; return r.pickEvent(i); }); return q.s.phase.kind !== 'upgrade' ? [] : q.s && new Run(q.s).all().filter((y) => y.it.tier < tierCap(q.s.day)).sort((a, b) => (b.loc.zone === 'ring') - (a.loc.zone === 'ring')).map((y) => y.it); }
const PANEL = {
  gift(ph) { return { t: 'Quà lên đường', row: ph.opts.map((g, i) => { const at = `data-gift="${i}"`; return g.k === 'part' ? tile(at, { el: CHARMS[g.it.charm].el, img: thumb(g.it), n: esc(nameOf(g.it.id, 0)), x: `${charmLine(g.it.charm)}${plus('gold', '+' + g.gold)}` }) : g.k === 'gold' ? tile(at, { el: 'dat', n: 'Túi vàng', x: plus('gold', '+' + g.gold) + plus('income', '+' + g.income) }) : tile(at, { el: 'am', n: 'Bí kíp', x: plus('skill', '1/3') + plus('gold', '+' + g.gold) }); }).join('') }; },
  charm(ph) { if (!ph.opts.includes(charmPick)) charmPick = ph.opts[0]; return { t: 'Yểm bùa', s: ph.up ? plus('up', '+' + ph.up) : '', side: skip('Bỏ qua'), row: ph.opts.map((k) => tile(`data-charm="${k}"`, { el: CHARMS[k].el, n: CHARMS[k].name, x: charmLine(k), cls: k === charmPick ? 'on' : '' })).join('') }; },
  choose(ph) { return { t: 'Ghé đâu?', row: ph.opts.map((id, i) => { const e = ENC[id]; return tile(`data-choose="${i}"`, { img: art(e.art), n: e.name, x: sells(e), cls: 'tile--pic' }); }).join('') }; },
  shop(ph) { const e = ENC[ph.id], s = run.s, rc = run.rerollCost(), can = ph.stock.some((x) => !x.sold && x.cost <= s.gold); return { t: e.name, s: sells(e), img: art(e.art), side: `${info}<button class="btn" data-a="leave">Rời sạp</button>`, row: `<div class="cards">${ph.stock.map((x, i) => card(x.it, { cost: x.cost, sale: x.sale, old: x.sale ? run.price(x.it) : 0, sold: x.sold, poor: x.cost > s.gold, twin: !!hasTwin(x.it), guest: !inPool(run.s.beast, PART[x.it.id]) && !PART[x.it.id].src ? homeOf(PART[x.it.id]) || 'neutral' : '', attrs: `data-stock="${i}"` })).join('')}</div>`, act: can || s.gold >= rc ? `<button class="btn btn--act ${s.gold < rc ? 'is-off' : ''}" data-a="reroll">Đổi hàng <span class="tile__c ${s.gold < rc ? 'is-poor' : ''}">${rc}</span></button>` : '<button class="btn btn--big" data-a="leave">Đi tiếp</button>' }; },
  event(ph) { const e = ENC[ph.id], o = optsOf(e), h = haveNow(); return { t: e.name, img: art(e.art), side: info, row: o.map((x, i) => { const u = upsOf(x, i); if (u && !u.length) return tile(`data-ev="${i}" aria-label="${esc(x.name)}"`, { el: e.el, n: x.name, x: 'Không món nào nâng được', c: tag(x.cost), cls: 'is-off' }); const g = giveOf(x, h), l = optLine(x, h, g ? null : thumb, o.length > 3); return tile(`data-ev="${i}" aria-label="${esc(x.name)}"`, { el: e.el, img: g ? thumb(g.it) : '', n: g ? `${g.verb} <span class="tile__of">${esc(g.name)}</span>` : x.name, x: l || esc(x.text), c: tag(x.cost), cls: (x.cost > run.s.gold ? 'is-off ' : '') + (o.length > 3 ? 'tile--col' : l ? 'tile--ic' : '') }); /* tên luôn hiện; món phải đưa thì hiện hình món đó */ }).join(''), act: o.every((x) => x.cost > run.s.gold) ? '<button class="btn btn--big" data-a="leave">Đi tiếp</button>' : '' }; },
  parts(ph) { return { t: ph.legend ? 'Chọn huyền thoại' : ph.loot ? 'Chiến lợi phẩm' : ph.opts.length > 1 ? 'Chọn một món' : 'Bạn nhận được', side: `<button class="btn" data-a="skip">Bỏ qua ${cost('+2')}</button>`, row: `<div class="cards">${ph.opts.map((it, i) => card(it, { attrs: `data-loot="${i}"`, twin: !!hasTwin(it) })).join('')}</div>` }; },
  training(ph) { return { t: ph.from ? `${esc(ph.from)} dạy` : 'Chọn bí kíp', row: ph.opts.map((id, i) => tile(`data-tr="${i}"`, { el: TRAINING[id].el, n: `${TRAINING[id].src ? '<i class="star">★</i> ' : ''}${trName(id)}`, x: trBrief(id, mark) })).join('') }; },
  upgrade(ph) { const cap = tierCap(run.s.day); return { t: ph.then?.kind === 'upgrade' ? 'Nâng hai lần' : 'Nâng một bậc', s: `<span class="t${cap}"><span class="pips" aria-label="Hôm nay nâng tới bậc ${TIERS[cap]}">${'<i></i>'.repeat(cap + 1)}</span></span>`, row: ped(), ...noPick('upgrade') }; },
  transmute() { return { t: 'Đổi món', s: plus('up', '+1'), row: ped(), ...noPick('transmute') }; },
  /** Lên cấp: dải đầu nói được gì sẵn, hàng trên là ba ô thưởng khác loại. */
  level(ph) { const o = OPEN_AT.filter((x) => x < ph.level).length, w = OPEN_AT.filter((x) => x <= ph.level).length, b0 = bagSize(ph.level - 1), b1 = bagSize(ph.level), L = (ic, a, b) => `<span class="gn">${ic}${a}→<b>${b}</b></span>`; return { t: `Lên cấp ${ph.level}`, s: L(ICON.lock, lockLv(ph.level - 1), lockLv(ph.level)) + (w > o ? L(icon('all'), o, w) : '') + (b1 > b0 ? L(ICON.chest, b0, b1) : '') + `<span class="gn">${ICON.gold}<b>+2</b></span>`, row: rewardRow(ph, 'lv') }; },
  mile(ph) { return { t: `Mốc ${ph.wins} trận thắng`, ic: medal(medalOf(ph.wins)), row: rewardRow(ph, 'goal') }; },
  fate(ph) { return { t: 'Còn một mạng cuối', ic: `<i class="last">${ICON.prestige}<b>1</b></i>`, row: rewardRow(ph, 'goal') }; },
  rivals(ph) { return { t: 'Chọn đối thủ', row: ph.opts.map((o, i) => { const r = RIVAL[o.id], n = o.boss ? 4 : o.hard + 1; return tile(`data-rival="${i}"`, { img: art(r.art), k: `<span class="skulls" aria-label="${o.boss ? 'Trùm' : D3[o.hard]}">${icon('skull').repeat(n)}</span>${o.edge ? `<span class="up" aria-label="Hợp bài của bạn">${ICON.up}</span>` : ''}`, n: r.name, x: `${fightLine(r.trickText, 2) || r.trickName}<span class="rw">${plus('gold', '+' + o.gold)}<span class="bl">${bit('xp', '+' + o.xp, '')}</span></span>`, cls: 'tile--pic tile--foe' }); }).join('') }; },
  fight(ph) {
    const f = ph.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core];
    return { t: esc(f.name), foe: 1, s: r ? fightLine(r.trickText, 4) || r.trickName : plus('life', '−' + run.s.day), img: r ? art(r.art) : art('emblem-' + (b && f.core !== 'thep' ? f.core : 'neutral')), side: `<span class="foelock" aria-label="Khoá của đối thủ ${realLock(f)}">${ICON.lock}<b>${realLock(f)}</b></span><button class="btn" data-a="peek" aria-label="${peek ? 'Xem quay của mình' : 'Xem quay đối thủ'}">${peek ? 'Xem mình' : 'Xem địch'}</button><button class="btn btn--ic" data-tip="foe" aria-label="Xem kỹ ${esc(f.name)}">${ICON.info}</button>`, row: `<div class="foestrip">${strip(f.ring)}</div>`, act: '<button class="btn btn--big" data-a="fight">Vào sân</button>' };
  },
};
/** Ba ô thưởng khác loại (lên cấp, mốc thắng, mạng cuối): hình là đúng thứ sẽ nhận. */
const big = (k, c) => `<i class="rwp__i" style="color:${c || ''}">${icon(k)}</i>`, giftDef = (id) => giftsOf(run.s.beast).find((g) => g.id === id) || giftsOf(run.s.beast)[0], pics = (l) => l.map((it) => `<img src="${thumb(it)}" alt="">`).join('');
const bestUp = () => run.all().filter((x) => x.loc.zone !== 'bench' && x.it.tier < tierCap(run.s.day)).sort((a, b) => (b.loc.zone === 'ring') - (a.loc.zone === 'ring') || PART[b.it.id].size - PART[a.it.id].size)[0]?.it;
function rewardOf(o, ph) {
  if (o.k === 'part') return { pic: `<span class="fan">${pics(o.its)}</span>`, n: 'Chọn món', x: '<span class="bl__t">1 trong 3</span>', t: Math.max(...o.its.map((i) => i.tier)) };
  if (o.k === 'legend') return { pic: pics([o.it]), n: `<span class="tile__of">${esc(nameOf(o.it.id, o.it.tier))}</span>`, x: '<span class="hi">★ Huyền thoại</span>', t: o.it.tier, el: PART[o.it.id].el };
  if (o.k === 'gold') return { pic: o.it ? pics([o.it]) : big('gold'), n: o.it ? `<span class="tile__of">${esc(nameOf(o.it.id, o.it.tier))}</span>` : 'Túi vàng', x: plus('gold', '+' + o.gold) + (o.xp ? plus('xp', '+' + o.xp) : ''), t: o.it?.tier ?? 2 };
  if (o.k === 'gift') { const l = o.ids.map(giftDef), g = l[0], el = BEASTS[run.s.beast].el; return { pic: `<img class="rwp__b" src="${art('emblem-' + run.s.beast)}" alt=""><span class="gis">${l.map((x) => big(x.icon in TOKENS ? x.icon : 'grow', TOKENS[x.icon]?.[1])).join('')}</span>`, n: l.length > 1 ? 'Quà linh thú' : esc(g.name), x: l.length > 1 ? `<span class="bl"><b class="xn">×${l.length}</b></span>` : esc(giftSay(g)), el, cls: 'is-gift' }; }
  if (o.k === 'up') { const it = bestUp(); return { pic: (it ? pics([it]) : '') + `<i class="rwp__up">${ICON.up}</i>`, n: 'Nâng bậc', x: o.n > 1 ? `<span class="bl"><b class="xn">×${o.n}</b></span>` : '', t: Math.min(3, (it?.tier ?? 0) + 1) }; }
  if (o.k === 'charm') { const it = run.all().filter((x) => x.loc.zone === 'ring').sort((a, b) => !!a.it.charm - !!b.it.charm || PART[b.it.id].size - PART[a.it.id].size)[0]?.it; return { pic: (it ? pics([it]) : '') + '<i class="gems"><u class="el-lua"></u><u class="el-set"></u><u class="el-doc"></u></i>' + (o.up ? `<i class="rwp__up">${ICON.up}</i>` : ''), n: 'Yểm bùa', x: o.up ? plus('up', '+' + o.up) : '', el: 'am' }; }
  if (o.k === 'do') { const d = goalDef(ph, o); return { pic: big(d.icon in TOKENS ? d.icon : 'up'), n: esc(d.name), x: esc(d.text), el: BEASTS[run.s.beast].el }; }
  return { pic: big('skill'), n: 'Học bí kíp', el: 'am' };
}
const rewardRow = (ph, key) => ph.opts.map((o, i) => rtile(`data-${key}="${i}"`, rewardOf(o, ph))).join('');
/** Quà linh thú làm gì. Quà mở ra màn chọn bí kíp thì chạy thử để biết được chọn mấy, chỉ có một thì nói tên. */
function giftSay(g) { let ph; try { ph = run.dry((r) => g.do(r)).r?.phase; } catch { /* đọc câu có sẵn */ } return ph?.kind !== 'training' ? g.text : ph.opts.length > 1 ? `Chọn 1 trong ${ph.opts.length} bí kíp` : `Học ${trName(ph.opts[0])}`; }
/** Hộp xem của một ô thưởng. */
function rewardSheet(o, ph, B) {
  const T = (x) => terms(x, 6), v = rewardOf(o, ph);
  if (o.it) return detail(o.it, { facts: (o.gold ? fact(`${ICON.gold}+${o.gold}`, `Kèm ${o.gold} vàng.`) : '') + newFacts(o.it), actions: B('Nhận') });
  if (o.k === 'part') return peekBox('Chọn món', `<div class="inls">${o.its.map((x) => card(x, { small: true, attrs: `data-info="${x.id}" data-tier="${x.tier}"` })).join('')}</div>`, '<p>Lấy một trong ba món này.</p>', B('Chọn'));
  if (o.k === 'gift') { const l = o.ids.map(giftDef), g0 = l[0]; return peekBox(v.n, l.length > 1 ? l.map((g) => `<p class="gl">${big(g.icon in TOKENS ? g.icon : 'grow', TOKENS[g.icon]?.[1])}<span><b class="tile__of">${esc(g.name)}</b><small>${esc(giftSay(g))}</small></span></p>`).join('') : `<p>${mark(giftSay(g0))}</p>`, l.map((g) => `<p><b>${esc(g.name)}.</b> ${mark(g.more || g.text)}</p>${T(g.more || g.text)}`).join(''), B('Nhận'), art('emblem-' + run.s.beast)); }
  const S = { up: `Chọn một món rồi nâng lên một bậc${o.n > 1 ? `, làm ${o.n} lần` : ''}.`, skill: 'Chọn một trong ba bí kíp. Bí kíp có tác dụng tới hết lượt.', charm: `Chọn một trong ba lá bùa rồi dán lên một part vòng${o.up ? ', part đó lên thêm một bậc' : ''}.`, gold: `Nhận ${o.gold} vàng.` }[o.k] || esc(v.x);
  return peekBox(v.n, v.x || { skill: plus('skill', '1/3'), charm: plus('charm', '1/3'), up: plus('up', '+1') }[o.k] || '', `<p>${S}</p>`, B(o.k === 'gold' ? 'Nhận' : 'Chọn'));
}
/** Một món trong danh sách: hình, tên, dòng ngắn. */
const itemRow = (x) => `<button class="irow t${x.tier}" data-info="${x.id}" data-tier="${x.tier}"><img src="${thumb(x)}" alt=""><span><b>${esc(nameOf(x.id, x.tier))}</b>${partLine(x)}</span></button>`;
/** Hộp xem: mặc định chỉ có hình và số, câu đầy đủ nằm sau nút i. */
const peekBox = (name, brief, full, btn, pic = '', cls = '') => `<div class="detail ${cls}"><header class="dh">${pic ? `<img class="dh__pic" src="${pic}" alt="" style="object-fit:cover">` : ''}<div><h3>${name}</h3></div><button class="dh__i" data-more="1" aria-label="Đọc kỹ">${ICON.info}</button></header><div class="db"><div class="brief">${brief}</div><div class="full">${full}</div></div>${btn ? `<footer class="detail__act">${btn}</footer>` : ''}</div>`;
/** Xem kỹ một quay dị trước khi nhận trận: tuyệt chiêu, khoá hai bên, món nó đeo; đồ riêng của nó và câu tả nằm sau nút i. */
function foeSheet(i) {
  const o = run.s.phase.opts[i], r = RIVAL[o.id], f = run.rivalSpec(o), sp = run.spoils(o), mine = realLock(run.spec()), its = realLock(f), ring = f.ring.slice().sort((a, b) => a.at - b.at), row = [...sp.parts.map((id) => itemRow({ id, tier: PART[id].tier })), ...sp.teach.map((t) => `<button class="irow" data-trinfo="${t}"><span><b>Bí kíp ${esc(TRAINING[t].name)}</b>${trBrief(t, mark)}</span></button>`)].join('');
  return peekBox(r.name, `${fightLine(r.trickText) || `<p>${r.trickName}</p>`}<div class="lk"><span class="a"><b>${mine}</b></span>${ICON.lock}<span class="b"><b>${its}</b></span><u><i class="mi" style="flex:${mine}"></i><i class="fi" style="flex:${its}"></i></u></div><div class="inls">${ring.map((x) => card(x, { small: true, attrs: `data-info="${x.id}" data-tier="${x.tier}"` })).join('')}</div>`,
    `<p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>${BUILD[r.build] ? `<p><b>Lối ${BUILD[r.build].name}.</b> ${BUILD[r.build].text}</p>` : ''}${row ? `<h4>Chỉ nó mới có</h4><div class="rows">${row}</div>` : ''}<h4>Món nó đang lắp</h4><div class="rows">${ring.map(itemRow).join('')}</div>`, `<span class="rw">${plus('gold', '+' + o.gold)}${plus('xp', '+' + o.xp)}</span><button class="btn btn--go" data-duel="${i}">Đánh</button>`, art(r.art), 'foe');
}
const PICKS = ['upgrade', 'transmute', 'charm'], fits1 = (it) => { const k = run.s.phase.kind; return k === 'upgrade' ? it.tier < tierCap(run.s.day) : PART[it.id].slot === 'ring'; };
/** Hàng trên và dải đầu. Kho đang mở thì kho nằm ở hàng trên, thay cho đồ của họ. */
function renderPanel() {
  const ph = run.s.phase, k = PANEL[ph.kind](ph), v = stashOn ? { t: 'Kho', side: '<button class="btn" data-a="stash">Đóng</button>', row: stashRow(), act: k.act } : k;
  band.className = v.foe ? 'is-foe' : ''; band.innerHTML = `${v.img ? `<img src="${v.img}" alt="">` : ''}${v.ic || ''}<div class="band__t"><h2>${mon(v.t)}</h2>${v.s ? `<div class="band__s">${mon(v.s)}</div>` : ''}</div>${v.side || ''}`;
  panel.innerHTML = mon(v.row); panel.dataset.kind = stashOn ? 'stash' : ph.kind; panel.style.setProperty('--n', panel.childElementCount); actEl.innerHTML = v.act || '';
}
function render() {
  if (!run) return; const ph = run.s.phase; if (ph.kind === 'over') return showEnd();
  const key = ph.kind + run.s.day + run.s.hour + (ph.id || '') + (ph.level || '') + (ph.then ? 1 : 0); const key0 = lastPhase; if (key !== lastPhase) { lastPhase = key; phaseAt = downAt; stashOn = false; peek = ph.kind === 'fight'; /* trước trận thì con quay của đối thủ là thứ đáng nhìn nhất */ panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in'); }
  if (ph.kind !== 'fight') $('#sthint')?.remove(); else if (key0 !== key && (meta.sth || 0) < 2) { meta.sth = (meta.sth || 0) + 1; saveMeta(); setTimeout(() => { if (screen === 'run' && run.s.phase.kind === 'fight') stHint(Object.keys(STANCES).find((k) => STANCES[k].beats === run.habit)); }, 500); }
  app.dataset.pick = PICKS.includes(ph.kind) ? ph.kind : ''; app.dataset.day = run.s.day; renderPanel();
  const f = topView(); renderHud(); renderStrip(); renderBar(); renderPurse(); if (!f) renderShape(); renderOver(); if (app.dataset.pick) for (const e of $$('#strip [data-uid],#panel [data-uid],.bodychip[data-uid]')) e.classList.add(fits1(owned(+e.dataset.uid).it) ? 'can' : 'cant'); save();
}
/** Cột phải đang bày con quay của ai. */
function topView() {
  const f = peek && run.s.phase.foe; app.classList.toggle('is-peek', !!f); shop.core = f ? f.core : run.s.beast; shop.setTop(f ? { core: f.core, ring: f.ring, disk: f.disk, joint: f.joint, tip: f.tip, ...(f.rival && { rival: f.rival, mass: RIVAL[f.rival].mass || 0 }) } : topSpec()); return f;
}
/** Khoảnh khắc biến hình: đời cũ loé lên thành đời mới, dán bùa, tôi luyện, thành lối. Không chặn tay, tự tan. */
let forgeT, forgeEnd = 0, forgeKind = ''; const forgeEl = $('#forge');
function forge(kind, x) {
  const { it, c, b, all, e } = x, now = performance.now(); if (now < forgeEnd && (/quest|build/.test(kind) || /quest|medal/.test(forgeKind))) return void setTimeout(() => { if (run && screen === 'run') forge(kind, x); }, forgeEnd - now + 80); // hai khoảnh khắc lớn thì nối nhau, không đè nhau
  const pic = (x, t, cls = '') => `<img class="${cls}" src="${thumb({ id: x, tier: t })}" alt="">`; let h = '', el = b ? b.el : it ? PART[it.id].el : 'dat', ms = 1150;
  if (kind === 'up') h = `<div class="forge__pics">${pic(it.id, Math.max(0, it.tier - 1), 'old')}${pic(it.id, it.tier, 'new')}</div><b>${esc(nameOf(it.id, it.tier))}</b><span>Lên đời ${TIERS[it.tier]}</span>`;
  else if (kind === 'charm') { el = CHARMS[c].el; h = `<div class="forge__pics">${pic(it.id, it.tier, 'new')}<i>✦</i></div><b>${CHARMS[c].name}</b><span>dán lên ${esc(nameOf(it.id, it.tier))}</span>`; }
  else if (kind === 'medal') { // con quay đồng, bạc, vàng: khoảnh khắc lớn nhất của lượt, chạm để qua
    ms = 3000; play('victory', { vary: 0 }); later2(() => play('crowd_cheer', { vol: 0.9 }), 250); h = `<em>${x.n} trận thắng</em><div class="forge__medal"><i></i>${medal(medalOf(x.n))}</div><strong>${MEDAL[medalOf(x.n)]}</strong>`; }
  else if (kind === 'temper') h = `<div class="forge__pics">${pic(it.id, it.tier, 'new')}</div><b>+${it.plus}</b><span>${esc(nameOf(it.id, it.tier))} ra đòn mạnh hơn ${it.plus * 12}%</span>`;
  else if (kind === 'quest') { // món cũ loé lên thành món mới, hoặc món đứng yên và phần thưởng bay ra
    ms = 2200; play('ui_build', { vary: 0, rate: 1.2 }); later2(() => play('crowd_cheer', { vol: 0.5 }), 300); const g = e.gift || {}, got = `${e.tier ? bit('up', '+1') : ''}${e.plus ? bit('atk', '+12%', '') : ''}${giftBits({ ...g, tier: 0 })}`;
    h = `<em>Xong nhiệm vụ</em><div class="forge__pics">${e.to || e.tier ? pic(e.from, Math.max(0, it.tier - e.tier), 'old') : ''}${pic(it.id, it.tier, 'new')}</div><b>${esc(nameOf(it.id, it.tier))}</b>${got ? `<div class="forge__got">${got}</div>` : ''}`; land(e, null, 1500); }
  else { ms = all ? 3200 : 2600; play('ui_build', { vary: 0, rate: all ? 1 : 1.12 }); if (all) later2(() => play('crowd_cheer', { vol: 0.8 }), 350); const own = run.all().map((x) => x.it); h = `<em>${all ? '★ TRỌN BỘ ★' : 'THÀNH LỐI'}</em><strong>${b.name}</strong><div class="forge__row">${[...b.key, ...b.plus].filter((i) => own.some((o) => o.id === i)).slice(0, 6).map((i, k) => { const o = own.find((x) => x.id === i); return `<img style="--k:${k}" src="${thumb(o)}" alt="">`; }).join('')}</div><span>${b.text}</span>`; }
  forgeEl.style.setProperty('--el', ELEMENTS[el].color); forgeEl.style.setProperty('--hot', ELEMENTS[el].hot); if (kind === 'medal') { const c = ['#d58a52', '#c9d5e4', '#ffc640'][medalOf(x.n) - 1]; forgeEl.style.setProperty('--el', c); forgeEl.style.setProperty('--hot', c); } forgeEl.className = ''; forgeEl.innerHTML = mon(h); void forgeEl.offsetWidth; forgeEl.className = 'on f-' + kind + (all ? ' f-all' : ''); forgeKind = kind; forgeEnd = performance.now() + ms; clearTimeout(forgeT); forgeT = setTimeout(() => { forgeEl.className = ''; }, ms);
}
forgeEl.addEventListener('click', () => { clearTimeout(forgeT); forgeEl.className = ''; forgeEnd = 0; }); // chỉ màn trao con quay mới nhận chạm (css)
const later2 = (f, ms) => setTimeout(f, ms);
/** Vòng quay may mắn: kết quả đã định bằng cách chạy thử, vòng quay hơn một giây rồi dừng đúng ô đó. Chạm là bỏ qua. */
const WHEEL = [['gold', '+8', '#8f5c06'], ['xp', '+4', '#2f6fb3'], ['item', '', '#2c8a5d'], ['skill', '', '#7a48b8'], ['gold', '+4', '#b8503a']];
function spinWheel(done) {
  const q = run.dry((r) => r.pickEvent(0)), g = q.log.find((e) => e.k === 'gain') || {}, k = q.s.phase.kind === 'parts' ? 2 : q.s.phase.kind === 'training' ? 3 : g.gold === 8 ? 0 : g.gold === 4 && g.xp ? 4 : g.xp === 4 ? 1 : -1; if (k < 0 || opts.reduce) return done();
  const P = (r, d) => `${(100 + r * Math.sin(d * Math.PI / 180)).toFixed(1)} ${(100 - r * Math.cos(d * Math.PI / 180)).toFixed(1)}`, w = document.createElement('div'); w.id = 'wheel'; busy = true;
  w.innerHTML = `<div class="wh"><div class="wh__d"><svg viewBox="0 0 200 200">${WHEEL.map((x, i) => `<path d="M100 100L${P(94, i * 72)}A94 94 0 0 1 ${P(94, i * 72 + 72)}Z" fill="${x[2]}" stroke="#0a0e16" stroke-width="3"/>`).join('')}<circle cx="100" cy="100" r="95" fill="none" stroke="#ffc640" stroke-width="6"/></svg>${WHEEL.map((x, i) => `<span style="--a:${i * 72 + 36}deg">${icon(x[0])}${x[1] ? `<b>${x[1]}</b>` : ''}</span>`).join('')}</div><i class="wh__p"></i><i class="wh__c"></i></div>`; app.append(w);
  const d = $('.wh__d', w), end = 360 * 4 - (k * 72 + 36), T = 1150, ticks = [0, 60, 125, 195, 275, 365, 470, 595, 750, 940].map((t, i) => setTimeout(() => play('ui_snap', { vol: 0.4, rate: 1.7 - i * 0.08 }), t)); let over = false;
  const a = d.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${end}deg)` }], { duration: T, easing: 'cubic-bezier(.15,.65,.2,1)', fill: 'forwards' });
  const fin = () => { if (over) return; over = true; ticks.forEach(clearTimeout); a.finish(); play('ui_merge', { rate: 1.2 }); w.classList.add('hit'); setTimeout(() => { w.remove(); busy = false; done(); }, 420); }; a.onfinish = fin; w.addEventListener('pointerdown', fin); setTimeout(fin, T + 400);
}
/** Sau màn biến hình, món rơi về đúng cung, bắn tia theo hệ và cả con quay giật một vòng. */
const land = (e, el, ms = 880) => later2(() => { if (screen !== 'run') return; const f = run.find(e.it.uid), z = f?.loc; if (!z) return; const at = z.zone === 'inlay' ? null : z; if (at && at.zone !== 'bench') { shop.pop(shop.key(at.zone === 'ring' ? { zone: 'ring', at: f.it.at } : at)); shop.burst(at.zone, f.it.at || 0, PART[e.it.id].size || 1, ELEMENTS[el || PART[e.it.id].el].color); } play('ui_snap', { rate: 0.8 }); shop.whirl(12); if (e.k === 'quest') $$(`#strip .card[data-uid="${e.it.uid}"],.bodychip[data-uid="${e.it.uid}"]`).concat(at?.zone === 'bench' ? [$('#chest')] : []).forEach((n) => { n.classList.add('lv'); later2(() => n.classList.remove('lv'), 1200); }); }, ms);
/** Dạy bằng tay chỉ trên thẻ thật, ba bước: kéo một món xuống để mua, xem cung chạm thì ra đòn ở trận đầu, kéo một món lên để bán. Không chặn tay người chơi. */
let handT; const handEl = $('#hand');
function hideHand() { clearInterval(handT); handEl.className = ''; }
function coach() {
  hideHand(); if (!run || screen !== 'run' || meta.coached || stashOn) return; const k = meta.hand || 0, ph = run.s.phase; let a, b, t;
  if (k === 0 && ph.kind === 'shop') { const i = ph.stock.findIndex((x) => !x.sold && x.cost <= run.s.gold && PART[x.it.id].slot === 'ring' && run.freeAt(x.it) >= 0); if (i < 0) return; a = $(`[data-stock="${i}"]`); b = $(`[data-cell="${run.freeAt(ph.stock[i].it)}"]`); t = 'Kéo xuống để mua'; }
  else if (k === 2 && ph.kind === 'shop' && run.s.ring.length > 1) { a = $('#strip .card[data-uid]'); b = panel; t = 'Kéo lên để bán'; } else return;
  if (!a || !b) return; const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(), x0 = A.left + A.width / 2, y0 = A.top + A.height * 0.6, x1 = B.left + B.width / 2, y1 = B.top + B.height * 0.6; handEl.innerHTML = `${ICON.hand}<span>${t}</span>`; handEl.className = 'on'; const sp = $('span', handEl), w = sp.offsetWidth; sp.style.left = Math.max(8, Math.min(innerWidth - w - 8, (x0 + x1) / 2 - w / 2)) + 'px'; { const W = $('#work').getBoundingClientRect(); sp.style.left = W.left + (W.width - w) / 2 + 'px'; sp.style.top = W.bottom - sp.offsetHeight - 76 + 'px'; }
  const go1 = () => $('svg', handEl)?.animate([{ transform: `translate(${x0}px,${y0}px) scale(1.15)`, opacity: 0 }, { transform: `translate(${x0}px,${y0}px)`, opacity: 1, offset: 0.2 }, { transform: `translate(${x1}px,${y1}px)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x1}px,${y1}px) scale(1.15)`, opacity: 0 }], { duration: 1500, easing: 'ease-in-out' }); go1(); handT = setInterval(go1, 1900);
}
const learned = (k) => { if (!meta.coached && (meta.hand || 0) === k) { meta.hand = k + 1; if (k === 2) meta.coached = 1; saveMeta(); } };
/** Phát lại nhật ký của run thành tiếng và chuyển động. */
function flush() {
  for (const e of run.log.splice(0)) {
    if (e.k === 'buy') { play('ui_buy'); learned(0); } else if (e.k === 'sell') { play('ui_sell'); learned(2); }
    else if (e.k === 'reroll') play('ui_reroll'); else if (e.k === 'level') { play('ui_levelup'); shop.whirl(30); }
    else if (e.k === 'place') { play('ui_snap'); later(() => shop.pop(shop.key(e.loc.zone === 'ring' ? { zone: 'ring', at: e.it.at } : e.loc))); }
    else if (e.k === 'merge') { play('ui_merge', { rate: 1 + e.it.tier * 0.06 }); later(() => levelUp(e)); if (e.it.tier === 3) { later2(() => forge('up', { it: e.it }), 700); land(e); } }
    else if (e.k === 'gain') { play('ui_buy'); toast((e.src ? nameOf(e.src.id, e.src.tier) + ': n' : 'N') + gainText(e).slice(1)); } else if (e.k === 'learn') { play('ui_levelup'); toast(`Học được ${trName(e.id)}.`); }
    else if (e.k === 'spawn') { play('ui_snap'); toast(e.g ? `Rương đầy, ${nameOf(e.it.id, e.it.tier)} đổi thành ${e.g} vàng.` : `Trong rương có thêm ${nameOf(e.it.id, e.it.tier)}.`); }
    else if (e.k === 'charm') { play('ui_merge', { rate: 1.2 }); forge('charm', { it: e.it, c: e.id }); land(e, CHARMS[e.id].el); }
    else if (e.k === 'tune') { play(e.m ? 'grind' : 'ui_snap', { rate: e.m > 0 ? 0.8 : 1.3 }); toast(e.m ? `${nameOf(e.it.id, e.it.tier)}: ${e.m > 0 ? 'đắp chì, nặng thêm 60%' : 'khoan lỗ, nhẹ đi 40%'}` : `${nameOf(e.it.id, e.it.tier)}: trả lại nguyên bản`); later(() => { if (e.loc.zone === 'ring') { shop.focus(e.it.at, PART[e.it.id].size); setTimeout(() => shop.burst('ring', e.it.at, PART[e.it.id].size, e.m > 0 ? '#c3ccd8' : '#ffd98a'), 180); } }); }
    else if (e.k === 'temper') { play('ui_merge', { rate: 0.8 }); forge('temper', { it: e.it }); land(e); }
    else if (e.k === 'inlay') { play('ui_snap', { rate: 1.3 }); toast(`Khảm ${nameOf(e.it.id, e.it.tier)} vào ${nameOf(e.host.id, e.host.tier)}.`); }
    else if (e.k === 'quest') { const go = () => forge('quest', { it: e.it, e }); later(() => go()); }
    else if (e.k === 'fate') { play('ui_levelup'); toast('Còn một mạng cuối!'); }
    else if (e.k === 'day') toast(`Ngày ${e.day}. Thu nhập ${e.income} vàng.`);
  }
}
const pend = []; const later = (f) => pend.push(f);
const gainText = (g) => 'Nhận ' + [g.gold && `${g.gold} vàng`, g.xp && `${g.xp} kinh nghiệm`, g.lock && `${g.lock} khoá tối đa`, g.prestige && `${g.prestige} uy tín`, g.income && `${g.income} thu nhập mỗi ngày`, g.rage && `${g.rage} Nộ đầu trận`].filter(Boolean).join(', ') + '.';
/** Mọi lệnh đi qua đây: báo hỏng, vẽ lại, cho thẻ trượt từ chỗ cũ sang chỗ mới. `from`: chỗ món đang được cầm hoặc vừa chạm; `uid`: món đó; `back`: bản sao để hoàn tác. */
function act(r, { from, uid, back } = {}) {
  if (r && !r.ok) { refuse(r.why); run.log.length = 0; return false; }
  const old = new Map($$('#strip .card[data-uid]:not(.stub),#panel .stash .card[data-uid]').map((e) => [+e.dataset.uid, e.getBoundingClientRect()])), g0 = gShown; dropUndo(); endHold(); if (from) old.set(uid, from); flyFrom = from || null; closeSheet(); flush(); render(); if (screen !== 'run') { pend.length = 0; return true; }
  for (const e of $$('#strip .card[data-uid]:not(.stub),#panel .stash .card[data-uid]')) { const a = old.get(+e.dataset.uid), b = a && e.getBoundingClientRect(); if (!a || opts.reduce || Math.abs(a.left - b.left) + Math.abs(a.top - b.top) < 2) continue; e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], { duration: from && +e.dataset.uid === uid ? 190 : 150, easing: 'cubic-bezier(.2,1.35,.4,1)' }); }
  const d = run.s.gold - (g0 ?? run.s.gold), P = purse.getBoundingClientRect(); if (from && d) d > 0 ? coins(from, P, d) : coins(P, from, -d);
  if (back) { undo = back; undoEl.hidden = false; undoEl.innerHTML = `${ICON.back}Hoàn tác`; undoEl.classList.remove('run'); void undoEl.offsetWidth; undoEl.classList.add('run'); clearTimeout(undoT); undoT = setTimeout(dropUndo, 5000); }
  pend.splice(0).forEach((f) => f()); coach(); return true;
}
let undoT, flyFrom = null; function dropUndo() { undo = null; if (undoEl) undoEl.hidden = true; clearTimeout(undoT); }
/** Lệnh không làm được: nói lý do, thiếu vàng thì rung túi. */
function refuse(why) { play('ui_error'); toast(why, true); if (/vàng/.test(why)) { purse.classList.remove('deny'); void purse.offsetWidth; purse.classList.add('deny'); } }
const sellIt = (uid, from) => { const back = run.snap(); return act(run.sell(uid), { from: from || $(`[data-uid="${uid}"]`)?.getBoundingClientRect(), uid, back }); };
/** Lên bậc phải thấy tận mắt: món vừa lấy bay nhập vào món đang có, thẻ loé lên, số cũ sang số mới trong một giây. */
function levelUp(e) {
  const el = $(`#strip .card[data-uid="${e.it.uid}"]:not(.stub),#panel .stash .card[data-uid="${e.it.uid}"],.bodychip[data-uid="${e.it.uid}"]`) || (run.s.bench.some((x) => x.uid === e.it.uid) ? $('#chest') : null); if (!el) return; const b = el.getBoundingClientRect(), a = flyFrom;
  const show = () => { if (!el.isConnected) return; el.classList.add('lv'); const x = document.createElement('span'); x.className = 'lvup'; x.innerHTML = `<b>Lên bậc</b>${partChips(e.it, e.it.tier - 1).replace('card__bf', 'lvup__n')}`; x.style.left = Math.max(70, Math.min(innerWidth - 70, b.left + b.width / 2)) + 'px'; x.style.top = Math.max(60, b.top - 6) + 'px'; app.append(x); setTimeout(() => { x.remove(); el.classList.remove('lv'); }, 1250); };
  if (!a || opts.reduce) return show(); const g = held(e.it); g.classList.add('is-held', 'is-fly'); g.style.width = a.width + 'px'; g.style.height = a.height + 'px'; app.append(g); const m = g.animate([{ transform: `translate(${a.left}px,${a.top}px)` }, { transform: `translate(${b.left}px,${b.top}px) scale(${b.width / a.width},${b.height / a.height})`, opacity: 0.85 }], { duration: 240, easing: 'cubic-bezier(.5,0,.6,1)' }); m.onfinish = m.oncancel = () => { g.remove(); show(); };
}
const held = (it) => { const t = document.createElement('template'); t.innerHTML = card(it, {}); return t.content.firstElementChild; };

// ───────────── Tờ chi tiết
let sheetAt = 0, sheetBack = '';
/** Hộp xem mở ngay cạnh thứ vừa chạm, không đè lên nó và không nằm dưới ngón tay. */
let anchor0 = null;
function openSheet(html, at, from) {
  clearTimeout(sheetT); sheetBack = from && sheet.className ? sheet.firstElementChild.outerHTML : ''; if (at && !at.closest('#sheet')) anchor0 = at; hideHand();
  html = mon(html); sheet.innerHTML = html + (sheetBack ? `<button class="sheet__x sheet__b" data-m="prev" aria-label="Quay lại">${ICON.back}</button>` : '') + (/class="dh__i"/.test(html) ? '' : `<button class="sheet__x" data-m="sheet" aria-label="Đóng">${ICON.x}</button>`); sheet.className = 'on'; if (toastEl.classList.contains('bad')) toastEl.className = ''; slim(); putSheet(); placeToast(); camSpot(); sheetAt = performance.now(); play('ui_click');
}
/** Giữ hộp xem dưới trần chữ: món nhiều chữ thì bỏ tên dưới hình trước, rồi gấp bớt dòng của các bậc thấp (chạm dấu ba chấm hoặc nút i để đọc đủ). */
const wordsIn = (e, terse) => { let n = 0; const w = document.createTreeWalker(e, 4); while (w.nextNode()) { const t = w.currentNode; if (terse && t.parentNode.tagName === 'SMALL') continue; n += (t.textContent.match(/[\p{L}\p{N}%,×+−-]+/gu) || []).filter((x) => /\p{L}/u.test(x) && !/\p{N}/u.test(x)).length; } return n; }; // đếm trên nút chữ: hộp đang hiện dần nên innerText còn rỗng
function foldTier(b) { // gấp dòng của bậc thấp nhất còn hiện, để lại chấm bậc và dấu ba chấm
  const x = $('.tl li:not(.tl__m)', b); if (!x) return false; const ul = x.parentNode; let m = $('.tl__m button', ul); if (!m) { ul.insertAdjacentHTML('beforeend', '<li class="tl__m"><button data-more="1" aria-label="Đọc đủ các bậc">…</button></li>'); m = $('.tl__m button', ul); } m.insertBefore(Object.assign(document.createElement('span'), { className: 'pip ' + x.className }), m.lastChild); x.remove(); return true;
}
function slim() {
  const b = $('.brief', sheet), d = sheet.firstElementChild; if (!b || d.classList.contains('is-full')) return; const terse = wordsIn(b) > 8; const q = !app.dataset.pick && $('.quests', sheet), max = Math.max(4, (/level|mile|fate/.test(run?.s.phase.kind) ? 8 : 10) - (q ? wordsIn(q) : 0)); if (terse) d.classList.add('terse'); while (wordsIn(b, terse) > max && foldTier(b));
}
function putSheet() {
  const a = anchor0?.isConnected ? anchor0.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0, height: 0 }, W = innerWidth, H = innerHeight, m = 8, S = sheet.style, first = sheet.firstElementChild; first.classList.remove('tight', 'lean'); S.width = '';
  const dock = anchor0?.isConnected && anchor0.closest('#panel,#strip'), H1 = anchor0?.isConnected && anchor0.closest('#work') ? $('#strip').getBoundingClientRect().top : H; // chạm thẻ: hộp nằm trên cột con quay, hai hàng vẫn thấy hết để còn thả; chạm khe thân: hộp chỉ đè hàng trên
  const land = W > H, low = a.top > H * 0.78, wide = () => sheet.offsetWidth, fitDb = () => { const d = $('.db', sheet), b = d && $('.brief', d); if (!b || first.classList.contains('is-full') || d.scrollHeight <= d.clientHeight + 2) return; first.classList.add('tight'); while (d.scrollHeight > d.clientHeight + 2 && foldTier(b)); if (d.scrollHeight > d.clientHeight + 2) first.classList.add('lean'); }; // vẫn chật thì cất cả mẩu tin phụ, nút i mở ra đủ
  const room = Math.floor(Math.max(W - a.right, a.left)) - m * 2, U = parseFloat(getComputedStyle(document.documentElement).fontSize); if (land && !low && room < wide() && room >= 16 * U) S.width = room + 'px'; // màn hẹp: hộp tự thu bề ngang để vẫn nằm cạnh thẻ
  document.documentElement.classList.remove('box-up'); sheet.classList.toggle('is-dock', !!dock);
  if (dock) { const R = $('#work').getBoundingClientRect(); S.width = Math.floor(R.width) - 4 + 'px'; S.maxHeight = R.bottom - m + 'px'; fitDb(); const h = sheet.offsetHeight; S.left = Math.ceil(R.left) + 2 + 'px'; S.top = Math.max(m, h <= R.height ? R.top + (R.height - h) / 2 : R.bottom - h) + 'px'; if (parseFloat(S.top) < 44) document.documentElement.classList.add('box-up'); /* hộp cao chạm nút báo lỗi của hub thì tạm giấu nút đó */ }
  else if (land && !low && room >= wide()) { S.maxHeight = H1 - m * 2 + 'px'; fitDb(); const w = wide(), h = sheet.offsetHeight, right = W - a.right >= w + m * 2 && (a.left + a.width / 2 < W * 0.5 || a.left < w + m * 2); S.left = (right ? a.right + m : a.left - m - w) + 'px'; S.top = Math.max(m, Math.min(H1 - h - m, a.top + a.height / 2 - h / 2)) + 'px'; }
  else { const up = a.top - m * 2, dn = H - a.bottom - m * 2, above = up >= dn || up > H * 0.4; S.maxHeight = Math.max(above ? up : dn, 120) + 'px'; fitDb(); const w = wide(), h = sheet.offsetHeight; S.left = Math.max(m, Math.min(W - w - m, a.left + a.width / 2 - w / 2)) + 'px'; S.top = (above ? Math.max(m, a.top - m - h) : a.bottom + m) + 'px'; }
}
/** Đang chọn món nào: đánh dấu nó, món kề, cung đối diện, món sẽ ghép, và số vàng sẽ còn. */
function unselect() { if (!sel) return; sel = null; markSel(); purseSay(); }
function markSel() {
  for (const e of $$('.is-sel,.is-adj,.is-opp,.is-mate')) e.classList.remove('is-sel', 'is-adj', 'is-opp', 'is-mate'); if (!sel || !run) return; sel.el?.classList.add('is-sel'); if (sel.uid && sel.from === 'own') for (const e of $$(`[data-uid="${sel.uid}"]`)) e.classList.add('is-sel');
  const h = run.heir(sel.it) || run.all().find((x) => x.it.uid !== sel.it.uid && x.it.id === sel.it.id && x.it.tier === sel.it.tier && x.it.tier < 3); if (h) for (const e of $$(`[data-uid="${h.it.uid}"]`)) e.classList.add('is-mate');
  const r = run.s.ring.find((x) => x.uid === sel.it.uid); if (!r) return; const n = PART[r.id].size, C = (i, c) => $(`#strip [data-cell="${(i + 6) % 6}"]`)?.classList.add(c); C(r.at - 1, 'is-adj'); C(r.at + n, 'is-adj'); for (let i = 0; i < n; i++) C(r.at + i + 3, 'is-opp');
}
function sheetOwned(uid, at) {
  const f = owned(uid); if (!f) return; const ph = run.s.phase.kind, { it, loc } = f, p = PART[it.id], picking = ['upgrade', 'transmute', 'charm'].includes(ph); let a = '';
  const sell = sellOf(it) ? `<button class="btn btn--sell" data-do="sell" data-v="${uid}">Bán +${sellOf(it)}</button>` : '', mv = p.slot === 'ring' ? `<button class="btn" data-do="hold" data-v="${uid}">Dời</button>` : '', can = picking && fits1(it); let up = null;
  if (ph === 'upgrade' && can) up = it.tier + 1;
  if (ph === 'upgrade') a = it.tier < tierCap(run.s.day) ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Nâng lên ${TIERS[it.tier + 1]}</button>` : `<span class="muted">${it.tier > 2 ? 'Bậc cao nhất' : `Từ ngày ${it.tier < 2 ? 4 : 8}`}</span>`;
  else if (ph === 'transmute') a = p.slot === 'ring' ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Đổi</button>` : '<span class="muted">Chỉ đổi món vòng</span>';
  else if (ph === 'charm' && p.slot === 'ring') a = `<button class="btn btn--go" data-do="stick" data-v="${uid}">Dán</button>`;
  else if (p.slot === 'bag') a = sell;
  else a = `${sell}${mv}${loc.zone === 'bench' ? `<button class="btn btn--go" data-do="equip" data-v="${uid}">Lắp vào</button>` : p.starter && !it.tier ? '' : `<button class="btn" data-do="store" data-v="${uid}">Cất</button>`}`;
  // Đủ vàng thì tôi luyện là việc chính, nằm ngay dưới hộp; thiếu vàng thì vẫn ở sau nút i.
  const hot = !picking && run.canTemper(it) && run.s.gold >= run.temperCost(it); if (hot) a = `<button class="btn btn--temper" data-do="temper" data-v="${uid}">${ICON.hammer}Tôi luyện<span>${icon('atk')}+12%</span>${cost(run.temperCost(it))}</button>` + a;
  let tw = ''; if (!picking && p.slot === 'ring') tw = `<button class="btn ${it.mod === -1 ? 'on' : ''}" data-do="drill" data-v="${uid}">Khoan lỗ<small>${it.mod === -1 ? 'gỡ ra' : 'nhẹ 40% ' + cost(2)}</small></button><button class="btn ${it.mod === 1 ? 'on' : ''}" data-do="lead" data-v="${uid}">Đắp chì<small>${it.mod === 1 ? 'gỡ ra' : 'nặng 60% ' + cost(2)}</small></button>${run.canTemper(it) && !hot ? `<button class="btn" data-do="temper" data-v="${uid}" ${run.s.gold < run.temperCost(it) ? 'disabled' : ''}>Tôi luyện<small>mạnh 12% ${cost(run.temperCost(it))}</small></button>` : ''}`;
  openSheet(detail(it, { actions: a, own: true, tweak: tw, up, facts: (ph === 'charm' && can ? fact(charmLine(charmPick), charmText(charmPick, p.size, it.tier), 'fact--go') : '') + (p.slot === 'bag' ? fact('Chạy trong kho', 'Món này không lắp lên con quay. Để trong kho là có tác dụng.') + (run.bagLock > 1 ? fact(`${icon('lock')}×${String(run.bagLock).replace('.', ',')}`, `Bạn đang cấp ${run.s.level}: khoá món này cho được nhân ${String(run.bagLock).replace('.', ',')}.`) : '') : loc.zone === 'bench' ? newFacts(it) : comboFacts(it)) }), at);
}
const spot = (uid) => $(`#strip [data-uid="${uid}"]:not(.stub),#panel [data-uid="${uid}"]`)?.getBoundingClientRect();
const DO = {
  temper: (v) => act(run.temper(v)), drill: (v) => act(run.tune(v, -1)), lead: (v) => act(run.tune(v, 1)),
  stick: (v) => act(run.pick({ uid: v, charm: charmPick })),
  pick: (v) => act(run.pick(v)), sell: (v) => sellIt(v), store: (v) => act(run.move(v, { zone: 'bench' }), { from: spot(v), uid: v }),
  equip: (v) => { const { it } = owned(v), z = PART[it.id].slot, x = { from: spot(v), uid: v }; if (z !== 'ring') return act(run.move(v, { zone: z }), x); const a = run.freeAt(it); if (a >= 0) return act(run.move(v, { zone: 'ring', at: a }), x); holdIt({ from: 'own', uid: v, it }); },
  buy: (v) => { const x = run.s.phase.stock[v]; return act(run.buy(v), { from: $(`[data-stock="${v}"]`)?.getBoundingClientRect(), uid: x.it.uid }); }, take: (v) => { const it = run.s.phase.opts[v]; return act(run.pick(v), { from: $(`[data-loot="${v}"]`)?.getBoundingClientRect(), uid: it.uid }); },
  hold: (v) => holdIt({ from: 'own', uid: v, it: owned(v).it }), holdstock: (v) => holdIt({ from: 'stock', i: v, it: run.s.phase.stock[v].it }), holdloot: (v) => holdIt({ from: 'loot', i: v, it: run.s.phase.opts[v] }),
};

// ───────────── Đôi tay: kéo thả (js/ui/hands.js), chạm, chạm hai lần
/** Lệnh thật của một lần thả. Màn kéo chạy thử đúng hàm này trên bản sao để báo trước. */
function commit(r, d, l) {
  if (l.zone === 'sell') return r.sell(d.uid); if (l.zone === 'pick') return r.pick(r.s.phase.kind === 'charm' ? { uid: d.uid, charm: charmPick } : d.uid);
  if (d.from === 'own') return l.hole ? r.inlay(d.uid, l.hole) : r.move(d.uid, l); if (d.from === 'stock') return r.buy(d.i, l);
  const q = r.pick(d.i); if (q.ok && q.it && !q.merged) r.move(q.it.uid, l); return q; // chiến lợi phẩm: nhận rồi đặt đúng chỗ đã thả
}
const lane = () => (PICKS.includes(run.s.phase.kind) ? 'pick' : 'sell');
function toStash(on) { stashOn = on; renderPanel(); $('#chest').classList.toggle('on', on); }
/** Đang chọn chỗ bằng cách chạm: mọi việc kéo làm được thì chạm cũng làm được. */
function holdIt(d) { closeSheet(); hold = d; app.classList.add('is-hold'); app.classList.toggle('is-inlay', PART[d.it.id].size === 1); toast('Chạm cung muốn đặt'); }
function endHold() { hold = null; app.classList.remove('is-hold', 'is-inlay'); }
function place(d, loc) { endHold(); const from = d.el?.getBoundingClientRect(); return act(commit(run, d, loc), { from, uid: d.it.uid }); }
/** Chạm một món: lần đầu thì xem, lần hai thì làm việc hiển nhiên (mua, lấy, nâng). Món của mình thì chạm nhanh hai lần để cất hoặc lắp. Bán không bao giờ là chạm hai lần. */
let lastTap = { t: 0, k: '' }, downAt = 0, phaseAt = -1;
const keyOf = (d) => d.from + (d.uid ?? d.i);
function quick(d) {
  if (d.from === 'stock') return DO.buy(d.i); if (d.from === 'loot') return DO.take(d.i); const f = owned(d.uid); if (!f) return; const p = PART[f.it.id];
  if (PICKS.includes(run.s.phase.kind)) return fits1(f.it) ? act(commit(run, d, { zone: 'pick' })) : refuse('Món này không chọn được ở đây.');
  if (f.loc.zone === 'bench') return p.slot === 'bag' ? null : DO.equip(d.uid); if (!(p.starter && !f.it.tier)) DO.store(d.uid);
}
function tapCard(d, e) {
  const now = e?.timeStamp || performance.now(), k = keyOf(d), fast = now - lastTap.t < 350 && lastTap.k === k, same = sel && keyOf(sel) === k; lastTap = { t: now, k };
  if (hold) { const c = e && document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.dataset?.cell).find((x) => x != null), hd = hold, f = owned(d.uid); if (keyOf(hd) !== k && f && d.from === 'own') { if (c != null || f.loc.zone === 'ring') { const so = e?.target.closest?.('.hole.free'); return place(hd, so && PART[hd.it.id].size === 1 ? { zone: 'ring', at: f.it.at, hole: f.it.uid } : { zone: 'ring', at: f.it.at, body: 1 }); } if (f.loc.zone === 'bench') return place(hd, { zone: 'bench', i: f.loc.i }); } endHold(); }
  if (d.from === 'own' && PICKS.includes(run.s.phase.kind) && !fits1(d.it)) { closeSheet(); return refuse(notPick(d.it)); }
  if (fast || (same && (d.from !== 'own' || PICKS.includes(run.s.phase.kind)))) return quick(d);
  select(d);
}
const notPick = (it) => (run.s.phase.kind !== 'upgrade' ? 'Chỉ chọn được món vòng.' : it.tier > 2 ? 'Món này đã ở bậc cao nhất.' : `Từ ngày ${it.tier < 2 ? 4 : 8} mới nâng được món này.`);
/** Mua hay lấy xong thì món nằm đâu: chạy thử trên bản sao, coi như đủ tiền. */
function landing(d) {
  const q = run.dry((r) => { r.s.gold += 999; return d.from === 'stock' ? r.buy(d.i) : r.pick(d.i); }), p = PART[d.it.id]; if (!q.r.ok) return { full: 1 }; if (q.r.merged || p.slot === 'bag') return {};
  const old = SLOTS.includes(p.slot) && q.s[p.slot]?.uid === d.it.uid && run.s[p.slot]; if (old && q.s.bench.some((x) => x.uid === old.uid)) return { fact: fact(`<img src="${thumb(old)}" alt="">→${ICON.chest}`, `Lắp món mới, ${nameOf(old.id, old.tier)} về kho.`, 'fact--kb') };
  return q.s.bench.some((x) => x.uid === d.it.uid) ? { chest: 1, fact: fact(`→${ICON.chest}`, p.slot === 'ring' ? 'Vòng không đủ cung trống liền nhau nên món này vào kho.' : 'Món đang lắp có bậc cao hơn hoặc bằng, nên món này vào kho.', 'dn') } : {};
}
function select(d) {
  const go = d.from === 'own' ? {} : landing(d), buyT = (x) => { const poor = x.cost > run.s.gold; return go.full && !poor ? `<button class="btn" data-do="buy" data-v="${d.i}">Kho đầy</button>` : poor ? `<button class="btn" data-do="buy" data-v="${d.i}">Thiếu ${x.cost - run.s.gold} vàng</button>` : `<button class="btn btn--go" data-do="buy" data-v="${d.i}">Mua ${x.cost}${go.chest ? '<small>vào kho</small>' : ''}</button>`; }, h = run.heir(d.it), up = d.from !== 'own' && h && h.it.tier < d.it.tier + 1 ? h.it : null, HB = (k) => (PART[d.it.id].slot === 'ring' && !h ? `<button class="btn" data-do="${k}" data-v="${d.i}">Chọn chỗ</button>` : '');
  if (d.from === 'stock') { const x = run.s.phase.stock[d.i]; openSheet(detail(up || d.it, { up: up ? (up.tier === d.it.tier ? up.tier + 1 : d.it.tier) : null, facts: (go.fact || '') + newFacts(d.it), actions: HB('holdstock') + buyT(x) }), d.el); }
  else if (d.from === 'loot') openSheet(detail(up || d.it, { up: up ? (up.tier === d.it.tier ? up.tier + 1 : d.it.tier) : null, facts: (go.fact || '') + newFacts(d.it), actions: HB('holdloot') + (go.full ? `<button class="btn" data-do="take" data-v="${d.i}">Kho đầy</button>` : `<button class="btn btn--go" data-do="take" data-v="${d.i}">Lấy${go.chest ? '<small>vào kho</small>' : ''}</button>`) }), d.el);
  else sheetOwned(d.uid, d.el);
  sel = d; markSel(); if (d.from === 'stock') purseSay(run.s.gold - run.s.phase.stock[d.i].cost);
}
hands = makeHands({
  app, run: () => run, can: () => screen === 'run' && run && !busy && modal.hidden && !upright(), lane, commit, held, stash: toStash, stashOn: () => stashOn, anchor: (i) => shop.anchor('ring', i),
  what(e) {
    unlock(); const quickNew = e.timeStamp - downAt < 350; downAt = e.timeStamp; /* giờ của ngón tay, không phải giờ máy chạy tới đây: khung chậm cũng không làm hụt nhịp chạm hai lần */ if (quickNew && phaseAt >= 0 && downAt - phaseAt < 700) return null; // chạm nhanh lần hai rơi sang màn vừa mở: bỏ qua
    let t = e.target.closest('[data-stock],[data-loot],[data-uid]'); if (!t && !peek && e.target.closest('#work') && !(sheet.className && PICKS.includes(run.s.phase.kind))) { const R = over3d.getBoundingClientRect(); let b = null; for (const r of run.s.ring) { const p = shop.anchor('ring', r.at, PART[r.id].size), k = Math.hypot(p.x + R.left - e.clientX, p.y + R.top - e.clientY); if (k < 56 && (!b || k < b.k)) b = { k, uid: r.uid }; } t = b && $(`#strip .card[data-uid="${b.uid}"]:not(.stub)`); }
    if (!t) return null; if (t.dataset.stock != null) { const i = +t.dataset.stock, x = run.s.phase.stock?.[i]; return x && !x.sold ? { from: 'stock', i, it: x.it, uid: x.it.uid, el: t } : null; } if (t.dataset.loot != null) { const i = +t.dataset.loot, it = run.s.phase.opts[i]; return { from: 'loot', i, it, uid: it.uid, el: t }; }
    const f = owned(+t.dataset.uid); return f ? { from: 'own', uid: f.it.uid, it: f.it, el: $(`#strip [data-uid="${f.it.uid}"]:not(.stub)`) || t } : null;
  },
  start(d) { closeSheet(); if (peek) { peek = false; topView(); renderOver(); const b = $('[data-a=peek]'); if (b) b.textContent = 'Xem địch'; } /* cầm món lên thì phải thấy con quay của mình để thả */ hideHand(); endHold(); undoEl.hidden = true; sel = { ...d }; markSel(); sel = null; $('.lane--sell span').textContent = d.from === 'own' ? (sellOf(d.it) ? `+${sellOf(d.it)}` : 'Món gốc không bán được') : ''; $('.lane--pick b').textContent = { upgrade: 'Thả vào đây để nâng bậc', transmute: 'Thả vào đây để đổi món', charm: `Thả vào đây để dán ${CHARMS[charmPick]?.name || 'bùa'}` }[run.s.phase.kind] || ''; play('ui_click'); },
  /** Lời báo đi theo thẻ, nằm trên đầu thẻ để ngón tay không che. */
  hint(d, t) {
    let e = $('.held__t', d.g); if (!e) { e = document.createElement('span'); e.className = 'held__t'; d.g.append(e); } const nm = (x) => nameOf(x.id, x.tier), out = t?.ok ? t.moves.filter((m) => m.out).map((m) => nm(m.it)) : [], size = (id) => PART[id].size; let x = '';
    if (t && !t.ok) x = /vàng/.test(t.why) ? t.why : t.lane ? t.why : 'Không đặt được'; else if (t?.loc.zone === 'sell') x = `Bán +${sellOf(d.it)}`; else if (t?.loc.zone === 'pick') x = { upgrade: 'Nâng bậc', transmute: 'Đổi món', charm: 'Dán bùa' }[run.s.phase.kind]; else if (t?.merged) x = `Lên bậc ${TIERS[t.merged.tier]}`; else if (t?.inlay) x = 'Khảm vào'; else if (t?.chest || t?.loc.zone === 'bench') x = 'Cất vào kho';
    else if (t) { const a = activeCombos(run.s.ring, size).map((k) => k.name), b = activeCombos(t.s.ring, size).map((k) => k.name), won = b.filter((n) => !a.includes(n)), lost = a.filter((n) => !b.includes(n)); x = [out.length && `${out.join(', ')} về kho`, won.length && `Sáng ${won.join(', ')}`, lost.length && `Mất ${lost.join(', ')}`].filter(Boolean).join('. '); }
    e.textContent = x; e.className = 'held__t' + (x ? ' on' : '') + (t && !t.ok ? ' bad' : t?.loc?.zone === 'sell' ? ' gold' : out.length ? ' warn' : ''); if (d.from === 'stock') purseSay(run.s.gold - run.s.phase.stock[d.i].cost); else if (t?.loc?.zone === 'sell' && t.ok) purseSay(t.s.gold); else purseSay();
    if (t?.ok && ['ring', 'disk', 'joint', 'tip'].includes(t.loc.zone)) renderShape(t.s); else app.dataset.shape = ''; bubble();
  },
  clear() { markSel(); purseSay(); app.dataset.shape = ''; }, refuse: (d, why) => refuse(why),
  tap(d, e) { tapCard(d, e); },
  drop(d, loc, from) { const back = loc.zone === 'sell' ? run.snap() : null; return act(commit(run, d, loc), { from, uid: d.uid, back }); },
});
/** Lời báo trên thẻ đang cầm luôn nằm trọn trong màn: ô đích không đổi thì hands không gọi hint lại, nên phải canh theo từng nhịp rê. */
function bubble() { const e = $('.held__t.on'), n = e?.parentNode; if (!e) return; const [x, y] = (n.style.transform.match(/-?[\d.]+(?=px)/g) || [0, 0]).map(Number), /* đọc chỗ đích, vì thẻ còn đang trượt tới đó */ w = e.offsetWidth, h = e.offsetHeight, cx = x + n.offsetWidth / 2; e.style.marginLeft = Math.round(Math.max(8 + w / 2 - cx, Math.min(0, innerWidth - 8 - w / 2 - cx))) + 'px'; const low = y - h - 6 < 6; e.style.bottom = low ? 'auto' : ''; e.style.top = low ? Math.round(6 - y) + 'px' : ''; }
addEventListener('pointermove', () => { if (hands.on) bubble(); });
// Chuột: rê vào thì xem, bấm phải thì bán (có hoàn tác).
let hovT, moved = 0; addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) moved = e.timeStamp; }, true);
app.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || e.timeStamp - moved > 80 || screen !== 'run' || sel || hands.on || hold || busy) return; clearTimeout(hovT); const t = e.target.closest('#panel .card,#strip .card,.bodychip'); if (!t) { if (sheet.className && sheet.dataset.hover) closeSheet(); return; } hovT = setTimeout(() => { if (sel || hands.on || !t.isConnected || !sheet.dataset.hover && sheet.className) return; const d = t.dataset; if (d.info) openSheet(detail({ id: d.info, tier: +d.tier }), t); else if (d.stock != null || d.loot != null || d.uid) { const it = d.stock != null ? run.s.phase.stock[d.stock]?.it : d.loot != null ? run.s.phase.opts[d.loot] : owned(+d.uid)?.it; if (!it || (d.uid && PICKS.includes(run.s.phase.kind) && !fits1(it))) return; openSheet(detail(it, { facts: d.uid ? comboFacts(it) : newFacts(it), own: !!d.uid }), t); } sheet.dataset.hover = 1; }, 260); });
addEventListener('contextmenu', (e) => { const t = e.target.closest('#run .card,#run .bodychip'); if (!t) return; e.preventDefault(); if (e.pointerType !== 'mouse' || !t.dataset.uid || screen !== 'run' || busy || PICKS.includes(run.s.phase.kind)) return; sellIt(+t.dataset.uid); });

// ───────────── Màn ngang: điện thoại bấm vào chơi là xin toàn màn hình và khoá ngang, kể cả khi đang cầm ngang sẵn: thanh địa chỉ của Chrome ăn mất gần 90 px, OPPO A15s chỉ còn cao 272.
// Game chỉ có màn ngang: máy đang dọc thì chỉ hiện màn nhắc xoay (css), xoay lại là tự tắt.
const rot = $('#rotate'), upright = () => innerHeight > innerWidth;
async function sideways() {
  if (!matchMedia('(pointer: coarse)').matches) return; let top = window; try { if (window.parent !== window && window.parent.document) top = window.parent; } catch { /* trang nhúng khác nguồn */ }
  try { const d = document.documentElement; if (!document.fullscreenElement && !top.document.fullscreenElement) await d.requestFullscreen?.({ navigationUI: 'hide' }); await screen0.orientation.lock('landscape'); } catch { /* máy không cho khoá */ }
}
rot.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-r]')) { play('ui_click'); sideways(); } });

// ───────────── Bấm
document.addEventListener('click', async (e) => {
  const q = (n) => e.target.closest(`[data-${n}]`)?.dataset[n], tEl = e.target.closest('button'); if (tEl?.disabled) return; let v;
  if (e.isTrusted && e.timeStamp < sheetAt && e.target.closest('#sheet')) return; // cú chạm này xảy ra trước khi hộp mở ra ngay dưới ngón tay: không phải bấm vào hộp
  if ((v = q('t'))) { play('ui_click'); if (/^(continue|new|pro)$/.test(v)) sideways(); if (v === 'continue') { run = loadRun(); lastPhase = ''; go('run'); layout(); render(); } else if (v === 'new') { const r = loadRun(); if (r && r.s.phase.kind !== 'over' && r.s.day > 1) openModal(`<h2>Bỏ lượt đang chơi?</h2><p>${BEASTS[r.s.beast].name} đang ở ngày ${r.s.day}, thắng ${r.s.wins} trận. Chơi lượt mới là mất lượt này.</p><div class="row"><button class="btn" data-m="close">Giữ lại</button><button class="btn btn--bad" data-m="fresh">Chơi lượt mới</button></div>`); else showBeasts(); } else if (v === 'codex') showCodex(); else if (v === 'book') { closeModal(); showBook(); } else if (v === 'pro') { go('pro'); showPro($('#pro')); } else if (v === 'settings') settings(); else if (v === 'back') { if (bookFrom === 'run' && run) { go('run'); layout(); render(); } else showTitle(); } else if (v === 'title') showTitle(); return; }
  if ((v = q('rv'))) { play('ui_click'); e.target.closest('.recap').dataset.v = v; return; }
  if (q('rep')) { play('ui_click'); const b0 = e.target.closest('.modal__box'); tEl.textContent = b0.classList.toggle('is-full') ? 'Thu gọn' : 'Chi tiết'; camClear(); return; }
  if ((v = q('m'))) { play('ui_click'); if (v === 'sheet') closeSheet(); else if (v === 'prev') openSheet(sheetBack, sheet.dataset.side); else { closeModal(); if (v === 'fresh') showBeasts(); } return; }
  if (screen === 'pro' && modal.hidden && proClick(e, $('#pro'), watchPro)) return play('ui_click');
  if ((v = q('ladder'))) { play('ui_click'); return showLadder(v); }
  if ((v = q('b'))) { play('ui_click'); closeModal(); return showBeasts(v); }
  if ((v = q('start'))) { play('ui_levelup'); run = Run.create(v); lastPhase = ''; meta.runs++; meta.last = v; saveMeta(); go('run'); layout(); render(); shop.k = 0; shop.whirl(34); return; }
  if ((v = q('cs'))) { play('ui_click'); return showCodex(v, +q('ct')); }
  if ((v = q('set'))) { if (v === 'sfx' || v === 'music') setPref(v, !soundPref[v]); else if (v === 'reduce') { opts.reduce = !opts.reduce; localStorage.setItem('conquay.reduce', opts.reduce ? 1 : 0); viewP?.then((x) => { x.reduce = x.post.reduce = opts.reduce; if (x.fx) x.fx.reduce = opts.reduce; }); } else if (v === 'quality') { const l = ['auto', 'low', 'mid', 'high']; opts.quality = l[(l.indexOf(opts.quality) + 1) % 4]; localStorage.setItem('conquay.quality', opts.quality); resetView(); } else if (v === 'quit') { closeModal(); return showTitle(); } play('ui_click'); return settings(); }
  if ((v = q('do'))) return DO[v](+q('v'));
  const sd = tEl || e.target, card0 = e.target.closest('.detail'); if (e.target.closest('.is-held')) return;
  if (q('more')) { play('ui_click'); tEl.classList.toggle('on', card0.classList.toggle('is-full')); putSheet(); $('.db', card0).scrollTop = 0; return; }
  if ((v = q('trinfo'))) return openSheet(note(trName(v), `<p class="el-${TRAINING[v.split('@')[0]].el}">${mark(trText(v))}</p>${terms(trText(v), 9)}`, 'Bí kíp, có tác dụng tới hết lượt'), sd, e.target.closest('#sheet'));
  if (card0 && !e.target.closest('button')) { const x = e.target.closest('[data-exp]')?.dataset.exp, one = q('ic'), row = e.target.closest('.bl'), say = x ? esc(x) : one ? explain(one) : row ? [...new Set($$('[data-ic]', row).map((n) => n.dataset.ic))].slice(0, 3).map(explain).join('<br>') : ''; const o = $('.say', card0); if (o) { o.innerHTML = say; o.classList.toggle('on', !!say); clearTimeout(o.t); if (say) { play('ui_click'); o.t = setTimeout(() => o.classList.remove('on'), 4500); } } if (say) return; }
  if ((v = q('info'))) { const tier = +(q('tier') || 0); return openSheet(detail({ id: v, tier }), sd, e.target.closest('#sheet')); }
  if ((v = q('tip'))) return openSheet(tipSheet(v, tEl.dataset.v), sd);
  if (screen !== 'run' || !run || busy) return;
  if (hold) { const c = q('cell'), hd = hold; if (c != null) return place(hd, { zone: 'ring', at: Math.min(+c, run.open < 6 ? Math.max(0, run.open - PART[hd.it.id].size) : 5) }); if (e.target.closest('#chest')) return place(hd, { zone: 'bench' }); if (performance.now() - lastTap.t > 60) endHold(); }
  if (sel && !PICKS.includes(run.s.phase.kind) && (v = q('cell')) != null && !e.target.closest('.card') && PART[sel.it.id].slot === 'ring' && +v < run.open) { const d = sel; return place(d, { zone: 'ring', at: Math.min(+v, run.open < 6 ? Math.max(0, run.open - PART[d.it.id].size) : 5) }); }
  if (downAt - phaseAt > 0 && downAt - phaseAt < 350 && phaseAt > 0 && e.isTrusted && e.target.closest('.tile')) return; // chạm nhanh lần hai rơi trúng ô của màn mới
  if ((v = q('charm'))) { charmPick = v; closeSheet(); render(); return openSheet(peekBox(CHARMS[v].name, charmLine(v), `<p>${mark(charmText(v, 1, 0))}</p><p>Dán lá mới thì thay lá cũ.</p>`, ''), $(`[data-charm="${v}"]`)); }
  for (const k of ['choose', 'gift', 'ev', 'tr', 'rival', 'lv', 'goal']) if ((v = q(k)) != null) { const go2 = e.target.closest('[data-go]') || tEl.classList.contains('armed'); if (go2 && k === 'ev') { const x = ENC[run.s.phase.id].options(run)[+v], u = upsOf(x, +v); if (u && !u.length) return refuse('Không món nào nâng được.'); if (run.s.phase.id === 'vong-quay') { closeSheet(); return spinWheel(() => act(run.pickEvent(+v))); } } if (go2) { if (/gift|lv|goal/.test(k)) play('ui_buy'); else play('ui_click'); return act({ choose: () => run.choose(+v), gift: () => run.takeGift(+v), ev: () => run.pickEvent(+v), tr: () => run.pick(+v), rival: () => run.chooseRival(+v), lv: () => run.claimLevel(+v), goal: () => run.pickGoal(+v) }[k]()); } openSheet(k === 'rival' ? foeSheet(+v) : tileSheet(k, +v), tEl); for (const x of $$('.tile.armed')) x.classList.remove('armed'); tEl.classList.add('armed'); const o = k === 'ev' && ENC[run.s.phase.id].options(run)[+v]; purseSay(o?.cost ? run.s.gold - o.cost : null); return; }
  if ((v = q('duel'))) { play('ui_click'); return act(run.chooseRival(+v)); }
  if ((v = q('st'))) { stance = v; play('ui_click'); render(); return stHint(v); }
  if ((v = q('a'))) { if (v === 'stash') { if (hands.on) return; closeSheet(); play('ui_click'); toStash(!stashOn); if (app.dataset.pick) render(); } else if (v === 'reroll') act(run.reroll()); else if (v === 'leave') { play('ui_click'); act(run.leave()); } else if (v === 'skip') act(run.pick(-1)); else if (v === 'peek') { peek = !peek; play('ui_click'); render(); } else if (v === 'fight') startFight(); return; }
  if (sheet.classList.contains('on') && performance.now() - sheetAt > 80 && !e.target.closest('#sheet')) closeSheet();
});
undoEl.addEventListener('click', (e) => { e.stopPropagation(); if (!undo || busy) return; run.s = undo; run.log.length = 0; dropUndo(); play('ui_reroll'); closeSheet(); render(); toast('Đã lấy lại món vừa bán.'); });
/** Hộp xem của một lựa chọn: hình và số, nút làm; câu đầy đủ sau nút i. */
function tileSheet(k, i) {
  const ph = run.s.phase, B = (t) => `<button class="btn btn--go" data-go="1" data-${k}="${i}">${t}</button>`, T = (x) => terms(x.replace(/<[^>]+>/g, ''), 6);
  if (k === 'lv' || k === 'goal') return rewardSheet(ph.opts[i], ph, B);
  if (k === 'choose') { const e = ENC[ph.opts[i]], o = optsOf(e); return peekBox(e.name, sells(e), `<p>${goods(e)}</p>${o.map((x) => `<p><b>${x.name}.</b> ${x.text}${x.cost ? ` Giá ${x.cost} vàng.` : ''}</p>`).join('')}`, B('Ghé'), art(e.art)); }
  if (k === 'tr') { const x = ph.opts[i]; return peekBox(trName(x), trBrief(x, mark, true), `<p class="el-${trOfEl(x)}">${mark(trText(x))}</p>${T(trText(x))}<p>Có tác dụng tới hết lượt. Học lại bí kíp cũ thì lên bậc.</p>`, B('Học')); }
  if (k === 'ev') { const e = ENC[ph.id], o = optsOf(e)[i], poor = o.cost > run.s.gold, u = upsOf(o, i); if (u && !u.length) return peekBox(o.name, '<p>Không món nào nâng được</p>', `<p>${mark(o.text)}</p><p>Mọi món đã chạm bậc cao nhất của ngày hôm nay.</p>`, ''); return peekBox(o.name, (optLine(o, haveNow(), thumb) || `<p>${mark(o.text)}</p>`) + (u ? `<div class="ups">${u.slice(0, 6).map((y) => `<img class="t${y.tier}" src="${thumb(y)}" alt="${esc(nameOf(y.id, y.tier))}">`).join('')}</div>` : ''), `<p>${mark(o.text)}</p>${T(o.text)}`, B(poor ? `Thiếu ${o.cost - run.s.gold}` : o.cost ? `Trả ${o.cost}` : 'Chọn')); }
  const g = ph.opts[i]; if (g.k === 'part') return detail(g.it, { facts: fact(`${ICON.gold}+${g.gold}`, `Kèm ${g.gold} vàng.`), actions: B('Nhận') });
  return g.k === 'gold' ? peekBox('Túi vàng', plus('gold', '+' + g.gold) + plus('income', '+' + g.income), `<p>${g.gold} vàng ngay, và mỗi ngày thêm ${g.income} vàng tới hết lượt.</p>`, B('Nhận')) : peekBox('Bí kíp', plus('skill', '1/3') + plus('gold', '+' + g.gold), `<p>Chọn 1 trong 3 bí kíp, thêm ${g.gold} vàng. Bí kíp có tác dụng tới hết lượt.</p>`, B('Nhận'));
}
const trOfEl = (x) => TRAINING[x.split('@')[0]].el;
/** Tờ giải thích mở từ nhãn số: một tiêu đề, một câu trả lời, rồi mới tới chi tiết. */
const note = (t, h, meta = '') => `<div class="detail is-note"><header class="dh"><div><h3>${t}</h3>${meta ? `<p class="dh__meta">${meta}</p>` : ''}</div></header><div class="db">${h}</div></div>`;
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (hands.on) return hands.cancel(); if (hold) return endHold(); if (!modal.hidden) $('[data-m=close]', modal)?.click(); else if (sheet.className) closeSheet(); });
function tipSheet(k, x) {
  const s = run?.s, P = (...l) => l.map((x) => `<p>${x}</p>`).join('');
  if (k === 'beast') { const b = BEASTS[x]; return note(b.name, P(b.play, `<b>${b.passiveName}.</b> ${mark(b.passiveText.replace(/[{}]/g, ''))}`, `<b>${low(b.ultName)}.</b> ${mark(ultText(x, 1))}`)); }
  if (k === 'place') { const e = ENC[s.phase.id], o = optsOf(e); return note(e.name, `<p>${goods(e)}</p>${e.kind === 'shop' ? '' : o.map((q) => `<p><b>${q.name}.</b> ${q.text}</p>`).join('')}`, kindOf(e)); }
  if (k === 'pool') return note('Sạp riêng', P('Mỗi linh thú có kho hàng riêng, sạp thường chỉ bán món trong kho đó.', 'Món của linh thú khác chỉ có ở Khách lạ, sự kiện và quái.'));
  if (k === 'lock') return note(`Khoá ${realLock(run.spec())}`, P('Khoá là máu của con quay. Về 0 thì con quay bung ra và bạn thua.', 'Tăng bằng cách lên cấp, lắp món Giáp, Vá, món hệ Đất hoặc Thép, và lắp món nặng.'));
  if (k === 'day') return note(`Ngày ${s.day}`, `<ul class="gain">${[['Ghé một chỗ', 'stall'], ['Ghé một chỗ', 'stall'], ['Đánh quay dị', 'swords'], ['Ghé một chỗ', 'stall'], ['Trận bóng', 'crown']].map(([t, i], n) => `<li>${t}<b>${n === s.hour ? 'bây giờ' : n < s.hour ? 'xong' : ''}</b></li>`).join('')}</ul><p><b>${ICON.win} Thắng ${s.wins} trên ${WIN_GOAL}.</b> Trận bóng cuối ngày đấu với con quay của người khác. Thắng đủ 10 trận bóng là vô địch.</p><p><b>${ICON.prestige} Uy tín ${s.prestige}.</b> Thua trận bóng thì mất uy tín bằng số ngày, hôm nay là ${s.day}. Hết uy tín là dừng lượt, lần đầu hết sẽ được cứu một lần.</p>`, 'Mỗi ngày năm việc');
  if (k === 'foe') {
    const f = s.phase.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core], h = STANCES[run.habit], best = Object.values(STANCES).find((v) => v.beats === run.habit), rs = resonance(f).filter((x) => x.lv);
    return note(esc(f.name), `${r ? `<p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>` : `<p><b>${b.passiveName}.</b> ${mark(b.passiveText.replace(/[{}]/g, ''))}</p><p><b>${low(b.ultName)}.</b> ${mark(ultText(f.core, 1))}</p>`}${rs.map((x) => `<p class="el-${x.el}"><b style="color:var(--el)">Cộng hưởng ${elName(x.el)}.</b> ${RESO[x.el][x.lv > 1 ? 1 : 0]}.</p>`).join('')}
      <h4>Thế phóng</h4><p>Nó phóng <b>${h.name}</b> 7 trên 10 lần, chọn <b>${best.name}</b> thì khắc. Khắc đúng chỉ được lợi một chút, món trên vòng mới quyết định trận.</p><ul class="perks t2">${Object.values(STANCES).map((v) => `<li><b>${v.name}.</b> ${v.text}</li>`).join('')}</ul>
      <h4>Món nó đang lắp</h4><div class="rows">${f.ring.slice().sort((x, y) => x.at - y.at).map(itemRow).join('')}</div>`, s.phase.pvp ? `${b.name}, cấp ${f.level}. Thua mất ${s.day} uy tín` : 'Thua không mất uy tín');
  }
  if (k === 'gold') return note(`${s.gold} vàng`, P(`Đầu mỗi ngày nhận ${s.income} vàng. Vàng để dành được, không mất.`));
  if (k === 'build') { const b = run.build, own = new Set(run.all().map((x) => x.it.id)), L = (l) => `<div class="needs">${l.filter((i) => PART[i]).map((i) => `<button class="need ${own.has(i) ? 'ok' : ''}" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join('')}</div>`; return note(b.name, `<p>${b.text}</p><h4>Món chủ chốt</h4>${L(b.key)}<h4>Món đi kèm</h4>${L(b.plus)}`, `Lối chơi, thường thắng bằng cách làm đối thủ ${{ Bung: 'bung', Văng: 'văng sân', Cạn: 'cạn sức' }[b.win] || b.win}. Món xanh là đã có.`); }
  if (k === 'combo') return note('Tuyệt kỹ đang sáng', activeCombos(s.ring, (id) => PART[id].size).map((c) => `<p><b>${c.name}.</b> ${mark(c.text)}</p>`).join(''), 'Có được nhờ đặt đúng hai món kề nhau');
  if (k === 'bal') return note(`Cân bằng ${Math.round((1 - imbalance(s.ring).k) * 100)}%`, P('Món nặng dồn một bên thì con quay lắc, hao sức quay nhanh hơn tới 30%. Bù lại có cú đánh rất nặng.', 'Muốn cân thì đặt món nặng đối diện nhau.'));
  const foe = peek && s.phase.foe, src = foe || s, f = figures(src, foe?.rival ? RIVAL[foe.rival].mass || 0 : 0), rs = resonance(foe || run.spec()).filter((r) => r.n >= 2);
  return note(`${BEASTS[src.core || s.beast]?.name || src.name}, dáng ${f.h.name}`, `${foe ? '' : `<p><b>Cấp ${s.level}.</b> Kinh nghiệm ${s.xp} trên ${XP_PER_LEVEL}. Mỗi giờ được 1, thắng trận được thêm. Lên cấp thì khoá dày hơn và có quà, cấp 3, 5, 7 mở thêm cung.</p>`}<div class="figs">${f.v.map(([n, v]) => `<div class="fig">${n}<span class="meter"><i style="width:${v}%"></i></span><b>${v}</b><small>${FIG[n]}</small></div>`).join('')}</div>
    <p class="muted">Muốn nhỏ và nhanh: ít món, món nhẹ, khoan lỗ. Muốn to và trâu: món nặng, đĩa nặng, đắp chì. Khoá tối đa đang nhân ${String(Math.round(f.h.lock * 100) / 100).replace('.', ',')}.</p>
    ${rs.length ? `<h4>Cộng hưởng, đếm món cùng hệ</h4>${rs.map((r) => `<p class="el-${r.el}"><b style="color:var(--el)">${elName(r.el)} ${r.n}.</b> <span class="${r.n >= 3 ? '' : 'muted'}">Đủ 3: ${low1(RESO[r.el][0])}.</span> <span class="${r.n >= 5 ? '' : 'muted'}">Đủ 5: ${low1(RESO[r.el][1])}.</span></p>`).join('')}` : ''}
    ${s.training.length && !foe ? `<h4>Bí kíp đã học</h4>${s.training.map((t) => `<div class="trl"><b>${trName(t)}</b><div>${trBrief(t, mark)}</div><button class="back" data-trinfo="${t}" aria-label="Đọc kỹ ${esc(trName(t))}">${ICON.info}</button></div>`).join('')}` : ''}`, CLASS[f.h.cls].text);
}
const low1 = (t) => t[0].toLowerCase() + t.slice(1);

// ───────────── Trận đấu
/** Xem hai build tối đa đấu nhau, không ảnh hưởng lượt đang chơi. */
async function watchPro(a, b) {
  if (busy) return; busy = true; let again = false; if (lostGL) resetView();
  try {
    go('fight'); const res = await fight.run({ me: a, foe: b, seed: (Math.random() * 1e9) | 0, arena: ['temple', 'market', 'toyshop'][(Math.random() * 3) | 0], watch: 1 }), w = res.win ? b : a, l = res.win ? a : b;
    play('victory', { vary: 0 });
    openModal(verdict('win', `${esc(w.name)} thắng`, `${esc(l.name)} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây.`, '', '<button class="btn" data-rep="1">Chi tiết</button><button class="btn" data-m="again">Đấu lại</button><button class="btn btn--go" data-m="after">Cặp khác</button>', report(res, a, b)), 'is-end');
    again = (await new Promise((ok) => { const h = (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m) { modal.removeEventListener('click', h); ok(m); } }; modal.addEventListener('click', h); })) === 'again';
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử lại.', true); }
  fight.close(); busy = false; if (again) return watchPro(a, b);
  playMusic('music_shop'); go('pro'); showPro($('#pro'));
}
async function startFight() {
  let top = 0, quests = []; // nhiệm vụ xong nhờ trận này: đợi đóng bảng kết quả rồi mới diễn
  peek = false; // đang xem quay đối thủ mà vào trận: sau trận phase.foe không còn là một con quay, để nguyên là màn trận đứng lại
  if (busy) return; busy = true; closeSheet(); if (lostGL) resetView(); const ph = run.s.phase, me = run.spec({ stance, ...(ph.edge && { edge: 1 }) }), foe = ph.foe, day = run.s.day; save();
  try {
    go('fight'); if (!meta.coached && meta.hand === 1) { handEl.innerHTML = '<span class="hand__f">Cung nào chạm, món đó đánh</span>'; handEl.className = 'on'; setTimeout(hideHand, 6000); learned(1); } const res = await fight.run({ me, foe, seed: run.fightSeed(), arena: ph.pvp ? (day >= 7 ? 'temple' : 'market') : 'toyshop' });
    const out = run.finish(res); quests = run.log.filter((e) => e.k === 'quest'); run.log.length = 0; if (out.pvp && out.won && TOPS.includes(run.s.wins)) top = run.s.wins; save(); meta.best = Math.max(meta.best, run.s.wins); meta.top[run.s.beast] = Math.max(meta.top[run.s.beast] || 0, run.s.wins); saveMeta();
    play(out.won ? 'victory' : 'defeat', { vary: 0 });
    const got = [out.gold && `${ICON.gold}+${out.gold}`, out.bonusGold && `${ICON.gold}+${out.bonusGold}`, out.xp && `${icon('xp')}+${out.xp}`, out.pvp && out.won && `${ICON.win}${run.s.wins}/${WIN_GOAL}`, out.lost && `<span class="bad">${ICON.prestige}-${out.lost}</span>`, out.edge && `${ICON.up}+2`, res.chain >= 6 && `${icon('fire')}×${res.chain}`, out.fate && '<span class="bad">Còn một mạng cuối</span>'].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
    openModal(verdict(out.won ? 'win' : 'lose', out.won ? 'Thắng' : 'Thua', `${esc(out.won ? foe.name : 'Bạn')} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây.`, `<p class="reward">${got}</p>${res.both ? tie(res.both) : out.won ? '' : why(res, me, foe)}`, '<button class="btn" data-rep="1">Chi tiết</button><button class="btn btn--big" data-m="after">Tiếp tục</button>', report(res, me, foe)), 'is-end');
    await new Promise((ok) => { const h = (e) => { if (e.target.closest('[data-m="after"]')) { modal.removeEventListener('click', h); ok(); } }; modal.addEventListener('click', h); });
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử vào sân lại.', true); }
  fight.close(); playMusic('music_shop'); busy = false; go('run'); layout(); render(); shop.whirl(18); if (top) forge('medal', { n: top }); if (screen === 'run') quests.forEach((e) => forge('quest', { it: e.it, e }));
}
/** Bảng kết quả: bên trái là phán quyết và nút, bên phải là món nào làm được gì. */
const verdict = (cls, t, line, more, btns, rep) => `<div class="vd"><h2 class="${cls}">${t}</h2><p class="vd__l">${line}</p>${more}<div class="row">${btns}</div></div>${rep}`;
/** Hai con quay cùng ngã một lúc: nói thẳng vì sao bên này được tính thắng. Luật so khoá cộng sức quay còn lại (match.js check). */
const tie = ([a, b]) => `<p class="detail__note">${a.st === b.st ? { burst: 'Cùng bung', out: 'Cùng văng', stop: 'Cùng cạn sức' }[a.st] : 'Cùng ngã'}. So sức còn lại: bạn ${a.k}%, địch ${b.k}%.</p>`;
/** Thua vì đâu và nên đổi gì: so số thật của trận vừa rồi, mỗi lần một lời khuyên. */
function why(res, me, foe) {
  const a = realLock(me), b = realLock(foe), my = res.total?.[0] ?? 0, his = res.total?.[1] ?? 0;
  const tip = res.how === 'out' ? 'Bị hất văng. Thêm món nặng.' : res.how === 'spin' ? 'Cạn sức quay. Xếp món cho cân.' : a < b * 0.8 ? 'Khoá thấp. Thêm Giáp, Vá, Đất.' : my < his * 0.8 ? 'Đòn yếu. Ghép món lên bậc.' : 'Sát nút. Xếp lại món kề nhau.';
  return `<p class="detail__note">${tip}</p><p class="vd__l">Khoá ${a} đấu ${b}.</p>`;
}
function showEnd() {
  const s = run.s, won = s.phase.won; if (!s.counted) { s.counted = 1; if (won) meta.champ++; meta.best = Math.max(meta.best, s.wins); meta.top[s.beast] = Math.max(meta.top[s.beast] || 0, s.wins); saveMeta(); save(); }
  go('end'); shop.visible = false; $('#end').innerHTML = `<img class="end__art" src="${art('beast-' + s.beast + '-strike')}" alt=""><div class="end__box"><div class="end__top">${medal(medalOf(s.wins), 'medal--big')}<div><h1 class="${won ? 'win' : ''}">${won ? 'Vô địch' : 'Hết uy tín'}</h1><div class="goals">${[4, 7, 10].map((n, i) => `<span class="${s.wins >= n ? 'on' : ''}">${medal(s.wins >= n ? i + 1 : 0)}<b>${n}</b></span>`).join('')}</div></div></div><p>Dừng ở ngày ${s.day}. Kỷ lục ${meta.top[s.beast]} trận thắng với ${BEASTS[s.beast].name}.</p>
    <div class="end__row"><div class="end__wheel">${wheel(run.spec())}</div><div class="nums"><div><b>${s.wins}</b>thắng</div><div><b>${s.losses}</b>thua</div><div><b>${s.level}</b>cấp</div></div></div>${nextGoal(s.beast)}<div class="row"><button class="btn" data-t="title">Màn chờ</button><button class="btn btn--go" data-t="new">Chơi lượt mới</button></div></div>`;
  play(won ? 'victory' : 'defeat', { vary: 0 });
}

// ───────────── Vòng khung hình
function layout() { const r = over3d.getBoundingClientRect(); if (r.width > 0) { shop.resize(r.width, r.height); if (run) placeOver(); } if (sheet.className) putSheet() }
new ResizeObserver(layout).observe(over3d);
const vv = () => viewP?.then((v) => v.resize(innerWidth, innerHeight, { top: Math.min(44, innerHeight * 0.1), right: 0, bottom: 0, left: 0 })); addEventListener('resize', vv);
let lt = performance.now(), sized = false, wasWh = false;
function loop(t) {
  const dt = Math.min(0.1, (t - lt) / 1000); lt = t; requestAnimationFrame(loop);
  if (screen === 'run') { shop.frame(dt); const wh = shop.whirling; if (wh !== wasWh) over3d.classList.toggle('whirl', (wasWh = wh)); if (Math.abs(shop.k - shop.kGoal) > 0.002 || !sized) { placeOver(); sized = true; } }
  else if (screen === 'fight' && fight.view) { if (!fight.view.__sized) { fight.view.__sized = 1; vv(); } fight.view.frame(dt); fight.sync(); }
}
requestAnimationFrame(loop);
window.CQ = { forge, slot: (id) => PART[id].slot, get run() { return run; }, set run(r) { run = r; }, render, go, layout, shop, fight, getView, showEnd, Run, startFight, hands, commit, meta, coach, opts, costOf, scaleAt, get screen() { return screen; } };
showTitle(); $('#boot').remove(); window.READY = true;
setTimeout(() => getView().then(() => vv()).catch((e) => console.warn('chưa nạp được màn đấu', e.message)), 900);
