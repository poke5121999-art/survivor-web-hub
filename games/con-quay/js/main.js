// Con Quay Thần Thú: nối vòng chơi (run/), xưởng 3D (view/workshop.js), màn đấu (ui/fight.js) và mọi màn hình.
import { Run, setGhosts, HOURS, WIN_GOAL, PRESTIGE, OPEN_AT, bagSize, XP_PER_LEVEL, SLOTS, sellOf, costOf, tierCap, inPool, homeOf, giftsOf, goalDef } from './run/run.js';
import { GHOSTS } from './data/ghosts.js';
import { PARTS, PART, TIERS, ELEMENTS, nameOf, sockets } from './data/parts.js';
import { BEASTS, BEAST_IDS, RIVAL } from './data/beasts.js';
import { TRAINING, trName, trText } from './data/training.js';
import { ENC } from './data/encounters.js';
import { Match, STANCES, RESO, resonance, imbalance, lockAt, scaleAt } from './sim/match.js';
import { Workshop } from './view/workshop.js';
import { shapeOf, CLASS } from './sim/shape.js';
import { TIPS } from './sim/physics.js';
import { FightScreen, autoUlt, setAutoUlt } from './ui/fight.js';
import { Versus } from './ui/versus.js';
import { quiet } from './view/gently.js';
import { Form } from './ui/form.js';
import { resultBox, howLine, tie, why, tally, warm } from './ui/result.js';
import { CHARMS, BUILD, BUILDS, COMBOS, activeCombos, charmText } from './data/combos.js';
import { showPro, proClick } from './ui/pro.js';
import { ICON, art, esc, card, detail, thumb, setThumbs, wheel, elName, mark, SLOT_NAME, SLOT_SHORT, fact, setPlain, terms, strip, tile, rtile, medal, medalOf, MEDAL, giftBits, mon, em } from './ui/widgets.js';
import { trBrief, trShort, trSay, partLine, partChips, explain, icon, TOKENS } from './ui/brief.js';
import { gloss } from './ui/gloss.js';
import { makeHands } from './ui/hands.js';
import { reduce, step, flushSteps, clearSteps, rest, force, setStill, morph, touched, lift, leave, deal, fly, slide, toChest, bump, thud, comet, sparks, float, melt, moment, flying, landAll, vp } from './ui/motion.js';
import { bit, fightLine, giveOf, optLine, lostOf, goodsLine, charmLine, charmShort, optBits, picOf, raises } from './ui/say.js';
import { unlock, prime, play, playMusic, soundPref, setPref } from './audio.js';

import { early, guessQuality } from './early.js';
import './run/lrun.js';
import { formOf } from './run/forms.js';
import { duo, isDuo } from './run/duo.js';
import { LEAGUES, leagueOf, openAll, LAST, ARENA, carryOf } from './run/league.js';
import { First } from './ui/first.js';
import { Journey, tr as jtr } from './ui/road.js';
import { Cord } from './ui/cord.js';
import { sucTop } from './run/suc.js';
import { Keo, Tug } from './ui/keo.js';
import { tyIcon } from './ui/types.js';
import { typeOfTop, LOSES } from './data/types.js';
import { w as W, has } from './data/words.js';

setGhosts(GHOSTS);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), panel = $('#panel'), hud = $('#hud'), band = $('#band'), stripEl = $('#strip'), bar = $('#bar'), actEl = $('#act'), purse = $('#purse'), undoEl = $('#undo'), over3d = $('#over3d'), sheet = $('#sheet'), modal = $('#modal'), toastEl = $('#toast');
const KEY = 'conquay.run', META = 'conquay.meta';
const shop = new Workshop($('#shop')); document.getElementById('app').classList.toggle('is-weak', !!shop.lite); setThumbs((id, t) => pic(id, t)); // 320: món 2, 3 cung phóng hết bề ngang thẻ trên màn nét
for (const m of shop.scene.children) if (m.isMesh && m.material.isMeshBasicMaterial) m.visible = false; // vạch cỡ trên mặt bàn: chủ dự án không muốn vòng dưới con quay, cỡ đã có trong bảng dáng
// Con quay phóng lớn trong cột của nó: cột hẹp nên cắt bớt khoảng trống quanh mô hình.
{ const fit = shop.fit.bind(shop); shop.fit = () => { fit(); const { w, h } = shop, z = w < h * 1.25 ? 1.12 : 1.3; shop.cam.setViewOffset(w * z, h * z, (w * z - w) / 2, (h * z - h) / 2, w, h); }; }
const meta = { best: 0, runs: 0, champ: 0, seen: [], top: {}, /* top: số trận thắng nhiều nhất của từng linh thú */ ...JSON.parse(localStorage.getItem(META) || '{}') };
let run = null, busy = false, drag = null, peek = false, viewP = null, screen = 'title', charmPick = '', stashOn = false, hold = null, sel = null, undo = null, stance = 'thang', lastPhase = '';
const screen0 = window.screen, opts = { quality: localStorage.getItem('conquay.quality') || 'auto', reduce: localStorage.getItem('conquay.reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches };
let lostGL = false, shortN = 0;
const getView = () => (viewP ||= (() => { const c = $('#battle'), e = early.view; early.view = null; /* máy vẽ dựng sớm chỉ dùng được một lần */ const own = () => import('./view/battle.js').then(async ({ BattleView, prepare }) => { await prepare(); return new BattleView(c, { quality: shortN > 1 ? 'low' : opts.quality === 'auto' ? guessQuality() : opts.quality, reduce: opts.reduce }); }); return (e ? e.catch(own) : own()).then((v) => { v.onIdle = () => { prime(); if (!document.hidden) shop.touch(); }; /* xin máy tiếng đứng máy 0,1 giây: làm lúc màn che còn đó và đang đợi shader */ c.addEventListener('webglcontextlost', () => { if (c.isConnected) lostGL = true; }); return v; }); })().catch((e) => { viewP = null; throw e; })); // rớt mạng thì lần sau nạp lại
const fight = new FightScreen($('#fight'), getView), versus = new Versus(app, shop);
/** Đổi chất lượng hình, hoặc máy vừa thu hồi WebGL: bỏ hẳn màn đấu cũ, trận sau dựng lại trên canvas mới. */
function resetView() { const old = viewP; lostGL = false; if (!old) return; if (journey) journey.stale = 1; viewP = fight.view = null; const c = $('#battle'); c.replaceWith(c.cloneNode()); old.then((v) => { v.dispose(); v.r.forceContextLoss(); }).catch(() => {}); }

const save = () => { if (run) localStorage.setItem(KEY, JSON.stringify(run.s)); };
const saveMeta = () => localStorage.setItem(META, JSON.stringify(meta));
const loadRun = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v !== 1 || !s.phase) return null; const r = Run.wrap(s); if (s.phase.kind === 'mod') r.mod(-1); /* tắt máy lúc đang đứng trước bảng đen: vào hiệp sau, món để dành vẫn lắp được ở xưởng */ return r.all().every((x) => PART[x.it.id]) && s.training.every((t) => TRAINING[t]) ? r : null; } catch { return null; } };
let toastT; const toast = (t, bad) => { toastEl.textContent = mon(t); toastEl.className = 'on' + (bad ? ' bad' : ''); placeToast(); clearTimeout(toastT); toastT = setTimeout(() => (toastEl.className = ''), 2200); };
/** Hộp xem đang mở trên con quay thì lời báo sang giữa hai hàng thẻ (css/motion.css). */
function placeToast() { toastEl.classList.toggle('aside', screen === 'run' && sheet.classList.contains('on') && sheet.classList.contains('is-dock')); }
const go = (s) => { screen = s; hands?.cancel(); dropUndo(); endHold(); stashOn = false; app.dataset.screen = s; entering = shop.visible = s === 'run'; geoC = null; boxes.clear(); closeSheet(); requestAnimationFrame(camSpot); };
/** Nút chụp màn hình của hub nằm đè lên game: đặt nó vào chỗ mỗi màn đã chừa sẵn. Người chơi tự kéo đi rồi thì thôi. */
function camSpot() {
  const c = document.getElementById('hub-feedback-capture')?.shadowRoot?.querySelector('.cam'); if (!c) return; try { const q = JSON.parse(localStorage.getItem('hub.capture.pos') || '{}')['con-quay']; if (q && !q.auto) return; } catch { /* chưa có chỗ nhớ */ }
  const fgt = screen === 'fight', y = fgt ? innerHeight - 28 : (hud.offsetHeight || parseFloat(getComputedStyle(document.documentElement).fontSize) * 3) / 2;
  c.style.top = y - 17 + 'px'; c.style.left = 'auto'; c.style.right = fgt ? `calc(${innerWidth - (fight.edge?.[1] || innerWidth - 80)}px + 5.5rem)` : 'max(6px, env(safe-area-inset-right))';
}
addEventListener('resize', camSpot);

/** Một mục tiêu kế tiếp: con quay huy chương gần nhất của linh thú vừa chơi; linh thú đó đủ vàng rồi thì tới linh thú khác. */
function nextGoal(b = meta.last) { const id = [b, ...BEAST_IDS].find((x) => BEAST_IDS.includes(x) && (meta.top[x] || 0) < 10); if (!id) return `<button class="next" data-ladder="${BEAST_IDS.includes(b) ? b : BEAST_IDS[0]}">${medal(3)}<span>Đủ năm con quay vàng</span>${ICON.next}</button>`; const n = medalOf(meta.top[id] || 0) + 1; return `<button class="next" data-ladder="${id}">${medal(n)}<span>${BEASTS[id].name}: thắng <b>${[0, 4, 7, 10][n]}</b> trận trong một lượt để có ${MEDAL[n].toLowerCase()}</span>${ICON.next}</button>`; }
const TOPS = [4, 7, 10];
/** Thang ba con quay của một linh thú: cái nào có rồi, cái kế cần gì. */
function showLadder(id) {
  const w = meta.top[id] || 0, k = medalOf(w); openModal(`<h2>${BEASTS[id].name}</h2><div class="ladder">${TOPS.map((n, i) => `<div class="rung ${i < k ? 'on' : i === k ? 'next1' : ''}">${medal(i < k || i === k ? i + 1 : 0)}<b>${MEDAL[i + 1]}</b><span>${n} trận thắng</span><em>${i < k ? 'Đã có' : i === k ? 'Kế tiếp' : ''}</em></div>`).join('')}</div>
    <p>${k > 2 ? 'Đã có đủ ba con quay.' : `Thắng ${TOPS[k]} trận với người chơi khác trong một lượt. Kỷ lục của bạn: ${w} trận.`}</p><div class="row"><button class="btn" data-m="close">Đóng</button><button class="btn btn--go" data-b="${id}">Chọn ${BEASTS[id].name}</button></div>`, 'is-ladder');
}
// ───────────── Màn chờ, chọn linh thú, bộ sưu tập
function showTitle() {
  if (journey) return void journey.title();
  go('title'); playMusic('music_shop'); delete app.dataset.lim; const r = loadRun(); if (leagueOf(meta) < LAST && !(r && !r.s.lg)) { $('#title .title__btns').innerHTML = `<button class="btn btn--big" data-t="league">${W(r && r.s.phase.kind !== 'over' ? 'more' : 'play')}</button><button class="btn" data-t="settings">${W('menu')}</button>`; return; }
  const on = r && r.s.phase.kind !== 'over'; if (on) prelude(r); else prelude(fresh ||= Run.create('chu-tuoc'));
  $('#title .title__btns').innerHTML = `${on ? `<button class="btn btn--big" data-t="continue">Chơi tiếp<small>${BEASTS[r.s.beast].name}, ngày ${r.s.day}, thắng ${r.s.wins}</small></button><button class="btn" data-t="new">Lượt mới</button>` : '<button class="btn btn--big" data-t="new">Chơi</button>'}
    <div class="row"><button class="btn" data-t="pro">Pro Build</button><button class="btn" data-t="codex">Bộ sưu tập</button><button class="btn" data-t="settings">Cài đặt</button></div>${nextGoal()}`;
}
function showBeasts(sel = 'chu-tuoc') { lazily($('#beasts'), () => beasts1(sel)); }
function beasts1(sel) {
  go('beasts'); if (fresh?.s.beast !== sel) fresh = Run.create(sel); prelude(fresh); const b = BEASTS[sel], el = $('#beasts'), n = PARTS.filter((p) => !p.starter && !p.src && inPool(sel, p)).length; el.style.setProperty('--el', ELEMENTS[b.el].color); el.style.setProperty('--hot', ELEMENTS[b.el].hot);
  el.innerHTML = `<header class="top"><button class="back" data-t="title" aria-label="Quay lại">${ICON.back}</button><h2>Chọn linh thú</h2></header><img class="beasts__art" src="${art('beast-' + sel + '-rise')}" alt="">
    <div class="beasts__info"><h2>${b.name}<button class="back" data-tip="beast" data-v="${sel}" aria-label="Đọc kỹ ${b.name}">${ICON.info}</button></h2>
    <dl><div><dt>${b.passiveName}</dt><dd>${fightLine('p', sel, true)}</dd></div><div><dt>${low(b.ultName)}</dt><dd>${fightLine('u', sel, true)}</dd></div></dl>
    <div class="beasts__start"><span>Có sẵn</span>${[...b.start, b.tip].map((id) => card({ id, tier: 0 }, { small: true, attrs: `data-info="${id}"` })).join('')}<button class="chip" data-tip="pool">${n} món riêng</button></div></div>
    <div class="beasts__pick">${BEAST_IDS.map((id) => `<button class="${id === sel ? 'on' : ''}" data-b="${id}" style="--el:${ELEMENTS[BEASTS[id].el].color}"><span class="mdl"><img src="${art('emblem-' + id)}" alt="">${medalOf(meta.top[id] || 0) ? medal(medalOf(meta.top[id])) : ''}</span>${BEASTS[id].name}</button>`).join('')}</div>
    <div class="beasts__go"><button class="btn btn--big" data-start="${sel}">Chọn ${b.name}</button></div>`;
}
/** Tên chiêu viết hoa cả câu trong dữ liệu (để hô giữa trận); trong bảng đọc thì viết hoa chữ đầu. */
const low = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, c) => a + c.toUpperCase());
let bookFrom = 'title';
/** Sổ tay: lối chơi và tuyệt kỹ, để người mới biết mình có thể đi đâu. */
function showBook() {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const L = (l) => l.filter((i) => PART[i]).map((i) => `<button class="need need--pic" data-info="${i}" data-tier="${PART[i].tier}"><img data-th="${i}" alt="">${PART[i].name}</button>`).join(' ');
  $('#codex').innerHTML = `<header class="top"><button class="back" data-t="back" aria-label="Quay lại">${ICON.back}</button><h2>Sổ tay lối chơi</h2><button class="btn" data-t="codex">Bộ sưu tập</button></header>
    <div class="codex__grid codex__grid--book">${BUILDS.map((b) => `<div class="book el-${b.el}"><h3>${b.name}</h3><p>${mon(b.text)} Thắng khi địch ${{ Bung: 'bung', Văng: 'văng khỏi sân', Cạn: 'cạn sức quay' }[b.win] || b.win}.</p><h4>Chủ chốt</h4><div class="needs">${L(b.key)}</div><h4>Đi kèm</h4><div class="needs">${L(b.plus)}</div></div>`).join('')}<h2 class="book__h">Tuyệt kỹ: đặt hai món kề nhau</h2>${COMBOS.map((c) => `<div class="book"><h3>${c.name}</h3><p>${mark(mon(c.text))}</p><div class="needs">${L([c.need[0]].flat())}</div><h4>kề</h4><div class="needs">${L([c.need[1]].flat())}</div></div>`).join('')}</div>`;
  const G = $('.codex__grid'), q = new Set(); let on = false; // hình chỉ dựng cho trang sách sắp vào khung nhìn, mỗi khung hình tối đa chừng 9 ms
  const step = () => { if (screen !== 'codex' || !G.isConnected) return io.disconnect(); const t0 = performance.now(); for (const e of q) { q.delete(e); e.src = thumb({ id: e.dataset.th, tier: PART[e.dataset.th].tier }); if (performance.now() - t0 > 9) break; } if (q.size) requestAnimationFrame(step); else on = false; };
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { io.unobserve(e.target); for (const x of $$('img[data-th]', e.target)) q.add(x); } if (q.size && !on) { on = true; requestAnimationFrame(step); } }, { root: G, rootMargin: '200px 0px' }); for (const b of $$('.book', G)) io.observe(b);
}
function showCodex(slot = 'ring', tier = 0) {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const el = $('#codex');
  el.innerHTML = `<header class="top"><button class="back" data-t="back" aria-label="Quay lại">${ICON.back}</button><h2>Bộ sưu tập</h2><button class="btn" data-t="book">Sổ tay lối chơi</button></header>
    <nav class="tabs tabs--2">${Object.entries(SLOT_NAME).map(([k, n]) => `<button class="tab ${k === slot ? 'on' : ''}" data-cs="${k}" data-ct="${tier}">${n}</button>`).join('')}<i class="tabs__s"></i>${TIERS.map((n, i) => `<button class="tab tt t${i} ${i === tier ? 'on' : ''}" data-cs="${slot}" data-ct="${i}">${n}</button>`).join('')}</nav>
    <div class="codex__grid">${PARTS.filter((p) => p.slot === slot).map((p) => `<div class="codex__cell" data-id="${p.id}" data-tier="${tier}"></div>`).join('')}</div>`;
  // Chỉ dựng ảnh cho ô sắp vào khung nhìn, mỗi khung hình tối đa chừng 9 ms.
  const cells = $$('.codex__cell', el), q = new Set(); let on = false;
  const step = () => { if (screen !== 'codex' || !cells[0]?.isConnected) return io.disconnect(); const t0 = performance.now(); for (const c of q) { q.delete(c); io.unobserve(c); c.innerHTML = card({ id: c.dataset.id, tier }, { attrs: `data-info="${c.dataset.id}" data-tier="${tier}"` }); if (performance.now() - t0 > 9) break; } if (q.size) requestAnimationFrame(step); else on = false; };
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) q.add(e.target); else q.delete(e.target); if (q.size && !on) { on = true; step(); } }, { root: $('.codex__grid', el), rootMargin: '300px 0px' }); for (const c of cells) io.observe(c);
}
let paused = null; // trận đang dừng vì bảng Cài đặt mở lên, đóng bảng là đánh tiếp
function settings() {
  const v = fight.view; if (screen === 'fight' && fight.m && v?.phase === 'fight' && !v.paused) { v.setPaused(true); paused = v; }
  const R = (t, b) => `<div class="set"><span>${t}</span>${b}</div>`, B = (k, t) => `<button class="btn" data-set="${k}">${t}</button>`, on = (v) => (v ? 'Bật' : 'Tắt');
  openModal(`<h2>Cài đặt</h2><div class="sets">${R('Hiệu ứng tiếng', B('sfx', on(soundPref.sfx)))}${R('Nhạc nền', B('music', on(soundPref.music)))}${R('Giảm chớp và rung', B('reduce', on(opts.reduce)))}${R(W('ultSet'), B('ult', W(autoUlt() ? 'on' : 'off')))}${journey ? R(LANGQ(), langRow()) : ''}${R('Chất lượng hình', B('quality', { auto: 'Tự động', low: 'Thấp', mid: 'Vừa', high: 'Cao' }[opts.quality]))}
    ${first?.recap?.() || ''}${journey?.run ? R(jtr('saved'), `<button class="btn btn--bad" data-set="quit">${jtr('to_title')}</button>`) : ''}${!journey && leagueOf(meta) < LAST ? R(W('all'), B('all', W('allBtn'))) : ''}
    ${run && screen === 'run' && !run.s.lg ? R('40 lối chơi, 36 tuyệt kỹ', '<button class="btn" data-t="book">Mở sổ tay</button>') + R('Lượt đang chơi được lưu lại', '<button class="btn btn--bad" data-set="quit">Về màn chờ</button>') : ''}${lim() && screen === 'run' ? R(W('saved'), `<button class="btn btn--bad" data-set="quit">${W('toTitle')}</button>`) : ''}</div>
    <button class="btn btn--big" data-m="close">Xong</button><p class="muted">Tranh vẽ bằng AI (Google Flow). Tiếng: ElevenLabs và Kenney (CC0). Giọng nói tạo bằng ElevenLabs. Chữ: Dela Gothic One, Be Vietnam Pro.</p>`, 'is-set');
}

/** Giải 3 và 4 chơi ở chính màn xưởng này nhưng chỉ vẽ thứ đã mở (js/run/league.js). Trò chơi đầy đủ thì trả null. */
const lim = () => (run?.s.lg > 2 ? run.L : null), plain1 = (it) => { const d = document.createElement('div'); d.innerHTML = partChips(it); const x = d.querySelector('.bi'), k = x?.dataset.ic; if (!x) return ''; const b = x.querySelector('b'); if (b && has('v_' + k)) b.insertAdjacentHTML('beforebegin', `<small>${W('v_' + k)}</small>`); return `<span class="card__bf">${x.outerHTML}</span>`; }, sucEl = (n, cls = '') => `<span class="sucn ${cls}"><small>${W('power')}</small><b>${n}</b></span>`;
// ───────────── Màn xưởng
let hands = null; // tạo ở cuối tệp, khi mọi thứ nó cần đã có
function openModal(html, cls = '') { modal.innerHTML = `<div class="modal__box ${cls}">${mon(html)}</div>`; modal.hidden = false; requestAnimationFrame(camClear); setTimeout(camClear, 300); /* bảng đang phóng ra, đủ cỡ rồi mới biết có chạm không */ }
/** Bảng kết quả dài chạm nút chụp màn hình của hub thì tạm giấu nút đó. */
function camClear() { const c = document.getElementById('hub-feedback-capture')?.shadowRoot?.querySelector('.cam')?.getBoundingClientRect(), b = $('.modal__box', modal)?.getBoundingClientRect(); document.documentElement.classList.toggle('box-up', !!(c && b && !modal.hidden && c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top)); }
const closeModal = () => { if (paused) { paused.setPaused(false); paused = null; } modal.hidden = true; modal.innerHTML = ''; document.documentElement.classList.remove('box-up'); };
let sheetT; const sheetOn = () => sheet.classList.contains('on'); function closeSheet() { unselect(); if (!sheetOn()) return; sheet.classList.remove('on'); /* giữ is-dock tới lúc mờ hẳn, bỏ sớm là hộp đổi bố cục ngay khi đang đóng */ document.documentElement.classList.remove('box-up'); rest('cam', camSpot, 0); clearTimeout(sheetT); sheetT = setTimeout(() => { sheet.className = ''; sheet.innerHTML = ''; }, 230); }
const owned = (uid) => run.find(uid);
const hasTwin = (it) => { const h = run.heir(it); return h ? (h.it.tier < it.tier ? 'up' : 'twin') : false; };
const topSpec = () => ({ core: run.s.beast, ring: run.s.ring.map(({ id, tier, at, mod, in: q }) => ({ id, tier, at, ...(mod && { mod }), ...(q?.length && { in: q.map((x) => ({ id: x.id, mod: x.mod })) }) })), disk: run.s.disk, joint: run.s.joint, tip: run.s.tip });

function renderHud() {
  if (lim()) { hud.innerHTML = `<span class="hud__lim"><b>${W('fightN', { n: Math.min(run.s.n + 1, run.L.fights) })}<small>/${run.L.fights}</small></b><i>${ICON.prestige}<b>${run.s.hearts}</b></i></span><button class="hud__menu" data-t="settings" aria-label="${W('menu')}">${ICON.menu}</button>`; return; }
  const s = run.s, H = { ghe: ICON.stall, pve: ICON.swords, pvp: ICON.crown };
  hud.innerHTML = `<button class="hud__all" data-tip="day" aria-label="Ngày ${s.day}, thắng ${s.wins} trên ${WIN_GOAL}, uy tín ${s.prestige}"><span class="hud__day"><b>Ngày ${s.day}</b><span>${HOURS.map((k, i) => `<i class="${i < s.hour ? 'past' : i === s.hour ? 'now' : ''} ${k}">${H[k]}</i>`).join('')}</span></span>
    <span class="hud__n">${ICON.win}<b>${s.wins}</b><small>/${WIN_GOAL}</small></span><span class="hud__n ${s.prestige <= s.day ? 'warn' : ''}">${ICON.prestige}<b>${s.prestige}</b></span></button><button class="hud__menu" data-t="settings" aria-label="Cài đặt">${ICON.menu}</button>`;
}
/** Khoá tối đa đúng như lúc vào sân: dựng thử trận với chính bàn này, nên mũi, cộng hưởng, bí kíp đều đã tính. */
const lockMemo = new Map(), lockKey = (spec) => JSON.stringify([spec.core, spec.level, spec.lock, spec.ring, spec.disk, spec.joint, spec.tip, spec.launcher, spec.training, spec.rival]); let lockSeen = 0; // `sure`: đang vẽ vội thì số cũ đứng tạm, lúc rảnh mới dựng trận thử (js/ui/motion.js rest)
function realLock(spec) { if (sure != null && !lockMemo.has(lockKey(spec))) { sure = 1; return lockSeen; } const k = lockKey(spec); let v = lockMemo.get(k); if (v == null) { try { v = Math.round(new Match(structuredClone(spec), { name: '', core: 'thep', level: 1, ring: [], training: [], disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } }, 1).t[0].lockMax); } catch { v = Math.round(spec.lock || lockAt(spec.level)); } if (lockMemo.size > 60) lockMemo.clear(); lockMemo.set(k, v); } if (run && spec.core === run.s.beast) lockSeen = v; return v; }
const lockLv = (lv) => realLock(run.spec({ level: lv, lock: lockAt(lv) + run.s.lockBonus }));
/** Thanh dưới, đứng yên ở mọi màn: rương bên trái, linh thú (cấp, khoá) ở giữa, túi vàng ở góc phải. Trước trận thì chỗ các nhãn là ba thế phóng. */
function renderBar() {
  if (lim()) { const n = run.s.bench.length, fgt = run.s.phase.kind === 'fight'; bar.innerHTML = `<button id="chest" data-a="stash" class="${stashOn ? 'on' : ''}" aria-label="${W('chest', { n, max: run.bag })}">${ICON.chest}${n ? `<b>${n}</b>` : ''}</button>${sucEl(sucTop(run.spec()))}${fgt && run.L.stance ? stanceBar() : ''}`; return; }
  const s = run.s, im = imbalance(s.ring), k = Math.round((1 - im.k) * 100), n = s.bench.length, f = s.phase.kind === 'fight';
  bar.innerHTML = `<button id="chest" data-a="stash" class="${stashOn ? 'on' : ''}" aria-label="Rương, ${n} trên ${run.bag} ô">${ICON.chest}<b>${n}<small>/${run.bag}</small></b></button>
    <button class="hero" data-tip="more" style="--x:${s.xp / XP_PER_LEVEL}" aria-label="${BEASTS[s.beast].name}, cấp ${s.level}. Xem chỉ số"><i><img src="${art('emblem-' + s.beast)}" alt=""></i><b>${s.level}</b></button><button class="lockn" data-tip="lock" aria-label="Khoá ${realLock(run.spec())}">${ICON.lock}<b>${realLock(run.spec())}</b></button>
`;
  bar.insertAdjacentHTML('beforeend', f ? stanceBar() : `<div class="chips"><button class="chip stat stat--bal ${k < 55 ? 'warn' : ''}" data-tip="bal" aria-label="Cân bằng ${k}%"><b>Cân ${k}%</b></button>${buildChip()}</div>`);
}
/** Ba thế phóng. Thế khắc địch và thế địch hay dùng ghi ngay dưới tên. */
function stanceBar() {
  const h = run.habit; return `<div class="stances" role="radiogroup" aria-label="Thế phóng">${Object.entries(STANCES).map(([k, v]) => `<button class="stance ${k === stance ? 'on' : ''} ${k === h ? 'is-hab' : ''}" role="radio" aria-checked="${k === stance}" aria-label="${v.name}${v.beats === h ? ', khắc thế địch hay dùng' : k === h ? ', địch hay dùng thế này' : ''}" data-st="${k}">${ICON[k]}<span class="stance__w">${v.name}${v.beats === h ? '<em>khắc địch</em>' : k === h ? '<em>địch hay dùng</em>' : ''}</span></button>`).join('')}</div>`;
}
/** Túi vàng: một chỗ duy nhất, số to nhất màn. `to` là số sẽ còn nếu làm việc đang ngắm. */
let gShown = null, gT;
function purseSay(to) { const e = $('small', purse); if (!e || !run) return; const g = run.s.gold, d = to == null ? 0 : to - g; purse.classList.toggle('is-pre', to != null); purse.classList.toggle('is-bad', to != null && to < 0); e.innerHTML = to == null ? `+${run.s.income}/ngày` : to < 0 ? `thiếu ${-to}` : `→ <b>${to}</b>`; return d; }
function renderPurse() {
  const g = run.s.gold; if (!purse.firstChild) purse.innerHTML = `${ICON.gold}<b></b><small></small>`; const b = $('b', purse); purse.setAttribute('aria-label', `${g} vàng`); purseSay(); clearTimeout(gT);
  if (gShown == null || gShown === g || opts.reduce) { gShown = g; b.textContent = g; return; }
  const from = gShown, t0 = performance.now(), step = () => { const k = Math.min(1, (performance.now() - t0) / 150); gShown = Math.round(from + (g - from) * k); b.textContent = gShown; if (k < 1) gT = setTimeout(step, 32); }; gShown = g; step(); bump(purse, 1.08);
}
/** Bốn chỉ số dáng, thang 0..100, tính từ đúng các số mà trận đấu dùng. */
function figures(x, rm = 0) {
  const h = shapeOf(x, rm), tip = TIPS[PART[x.tip?.id]?.tipKind || 'semi'], c = (v) => Math.round(Math.max(4, Math.min(100, v)));
  return { h, v: [['Tốc độ', c((h.agil - 0.72) / 0.64 * 72 + tip.move * 9.5)], ['Trâu', c((h.lock - 0.9) / 0.26 * 100)], ['Lực va', c((h.total - 6) / 15 * 88 + 8)], ['Bền', c((h.rim * 1.5 + h.ring / 14) * 52 + (1 - tip.tipR / 0.012) * 42)]] };
}
const FIG = { 'Tốc độ': 'Nhanh hơn địch thì có lúc đánh hai lần liền.', 'Trâu': 'Khoá dày hơn, khó bị hất.', 'Lực va': 'Nặng thì mỗi cú va đau hơn.', 'Bền': 'Quay được lâu hơn trước khi cạn sức.' };
let figOld = null, figT;
const figRows = (v, from) => v.map(([n, x], i) => { const d = from ? x - from[i][1] : 0; return `<span>${n}<u class="meter"><i style="width:${x}%"></i></u><em class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d ? (d > 0 ? '+' : '') + d : x}</em></span>`; }).join('');
/** Bảng dáng: hiện lúc đang kéo (thử trước), và nán lại hai giây khi dáng vừa đổi. */
function renderShape(ghost) {
  if (run.s.day === 1 || lim()) { app.dataset.shape = ''; return; }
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
  const a = figures(s), b = figures(nx), l = b.v.map(([n, v], i) => [n, v - a.v[i][1]]).filter((x) => x[1]); if (!l.length || s.day === 1 || lim()) return ''; l.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])); l.length = Math.min(l.length, 2); // ngày đầu chưa cần biết dáng; về sau chỉ nói hai số đổi nhiều nhất
  return l.map(([n, d]) => fact(`${n} ${d > 0 ? '+' : '−'}${Math.abs(d)}`, `Lắp vào thì ${n} ${d > 0 ? 'tăng' : 'giảm'} ${Math.abs(d)}. ${FIG[n]}`, d > 0 ? 'up' : 'dn')).join('');
}
/** Tuyệt kỹ của món này mà bạn đang có, hoặc chỉ còn thiếu việc đặt kề: hình món bạn diễn và tên. */
function comboFacts(it) {
  const s = run.s, live = new Set(activeCombos(s.ring, (id) => PART[id].size).map((k) => k.id)), have = new Map(run.all().filter((x) => x.it.uid !== it.uid).map((x) => [x.it.id, x.it])), mineNow = run.find(it.uid)?.loc.zone === 'ring';
  return COMBOS.map((k) => { const [a, b] = k.need.map((x) => [x].flat()), ot = a.includes(it.id) ? b : b.includes(it.id) ? a : null, q = ot?.map((i) => have.get(i)).find(Boolean); return q && { k, q, on: mineNow && live.has(k.id) }; }).filter(Boolean).sort((x, y) => y.on - x.on).slice(0, 1)
    .map(({ k, q, on }) => fact(`<img src="${thumb(q)}" alt="">${on ? 'Đang có' : `Đặt kề ${nameOf(q.id, q.tier)}`}: <i class="nm">${k.name}</i>`, `Tuyệt kỹ ${k.name}${on ? ' đang sáng' : `: đặt kề ${nameOf(q.id, q.tier)} là có`}. ${k.text}`, 'fact--kb' + (on ? ' on' : ''))).join('');
}
/** Bạn có món này rồi nhưng bậc cao hơn: không ghép được, nói rõ cần gì. */
const lowTwin = (it) => { const q = run.all().find((x) => x.it.uid !== it.uid && x.it.id === it.id && x.it.tier > it.tier)?.it; return q ? fact(`Bậc ${TIERS[q.tier]} mới ghép được`, `Món bạn đang có đã ở bậc ${TIERS[q.tier]}, món này bậc ${TIERS[it.tier]}. Hai món phải cùng bậc mới ghép.`) : ''; };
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
const noPick = (k) => (run.canPick(k) ? {} : { act: '<button class="btn btn--big" data-a="skip">Đi tiếp</button>' });
/** Bệ nâng, đổi: món đang chọn bên trái, nó sau khi xong bên phải. Chưa chọn thì nói phải làm gì. */
function ped() {
  const up = run.s.phase.kind === 'upgrade', it = sel?.from === 'own' && owned(sel.uid) && fits1(owned(sel.uid).it) ? owned(sel.uid).it : null, show = (x) => card({ ...x, charm: x.charm, in: x.in }, { attrs: 'tabindex="-1"' });
  return `<div class="ped" data-k="${it ? it.uid + '.' + it.tier : ''}">${it ? show(it) : `<div class="ped__s">${ICON.hand}<span>${up ? 'Chọn món để nâng' : 'Chọn món để đổi'}</span></div>`}<img class="ped__a" src="${em(up ? 'up' : 'swap')}" alt="">${it && up ? show({ ...it, tier: it.tier + 1 }) : `<div class="ped__s"><b>${up ? '+1' : '?'}</b><span>${up ? 'bậc' : 'Món khác, cao hơn 1 bậc'}</span></div>`}</div>`;
}
const pedShow = () => { if (!run || stashOn || !/^(upgrade|transmute)$/.test(run.s.phase.kind) || panel.dataset.kind !== run.s.phase.kind) return; const d = document.createElement('template'); d.innerHTML = mon(ped()); const n = d.content.firstChild, o = $('.ped', panel); if (o && n.dataset.k !== o.dataset.k) o.replaceWith(n); };
const kindOf = (e) => (e.any && e.kind === 'shop' ? 'Hàng lạ' : e.kind === 'shop' ? 'Sạp' : e.teacher ? 'Thầy' : e.altar ? 'Trạm bùa' : e.rare ? 'Sự kiện hiếm' : 'Sự kiện');
const goods = (e) => (e.any === 2 ? 'Chỉ bán món của linh thú khác. ' : e.any && e.kind === 'shop' ? 'Có món của mọi linh thú. ' : '') + e.text, optsOf = (e) => { try { return e.options?.(run) || []; } catch { return []; } }, sells = (e) => (e.any && e.kind === 'shop' ? '<span class="hi">Hàng lạ</span>' : '') + goodsLine(e, optsOf(e));
const haveNow = () => run.all().map(({ it }) => ({ it, name: nameOf(it.id, it.tier) })), plus = (k, n) => `<span class="bl">${bit(k, n)}</span>`;
const D3 = ['Dễ', 'Vừa', 'Khó'], info = `<button class="btn btn--ic" data-tip="place" aria-label="Đọc kỹ">${ICON.info}</button>`;
/** Lựa chọn cho nâng bậc một món: danh sách món nâng được lúc này. Không phải loại đó thì trả null. */
function upsOf(x, i) { if (!raises(x)) return null; const q = run.dry((r) => { r.s.gold += 999; return r.pickEvent(i); }); return q.s.phase.kind !== 'upgrade' ? [] : q.s && new Run(q.s).all().filter((y) => y.it.tier < tierCap(q.s.day)).sort((a, b) => (b.loc.zone === 'ring') - (a.loc.zone === 'ring')).map((y) => y.it); }
/** Hình của một lựa chọn: thứ đáng giá nhất nó cho. Bùa có tên thì lấy tranh trạm bùa. */
const optPic = (x) => { return x.charm ? { img: art('enc-altar-' + x.charm), cls: 'tile--pic' } : { img: em(picOf(x)), cls: 'tile--em' }; };
/** Huy hiệu của các bí kíp đang bày: hiệu ứng đầu tiên nó cho, không có thì lấy hệ; ba ô cạnh nhau không dùng trùng một hình. */
const trPics = (ids) => { const used = new Set(); return ids.map((id) => { const l = [...trBrief(id, mark).matchAll(/data-ic="(\w+)"/g)].map((m) => m[1]).filter((k) => TOKENS[k]); const w = [...l.filter((k) => TOKENS[k][1] !== '#cfd8e8' && !ELEMENTS[k]), ...l.filter((k) => !ELEMENTS[k]), TRAINING[id.split('@')[0]].el, ...l], k = w.find((x) => !used.has(x)) || w[0]; used.add(k); return em(k); }); };
const PANEL = {
  gift(ph) { return { t: 'Quà lên đường', win: 1, row: ph.opts.map((g, i) => { const at = `data-gift="${i}"`; return g.k === 'part' ? tile(at, { el: CHARMS[g.it.charm].el, img: thumb(g.it), n: esc(nameOf(g.it.id, 0)), x: `<span class="bl"><u class="nm">${CHARMS[g.it.charm].name}</u></span><span class="bl">${bit('gold', '+' + g.gold, '')}</span>` }) : g.k === 'gold' ? tile(at, { el: 'dat', img: em('gold'), cls: 'tile--em', n: 'Túi vàng', x: plus('gold', '+' + g.gold) + `<span class="bl">${bit('income', '+' + g.income, 'mỗi ngày')}</span>` }) : tile(at, { el: 'am', img: em('skill'), cls: 'tile--em', n: 'Bí kíp', x: `<span class="bl"><u>1 trong 3</u></span><span class="bl">${bit('gold', '+' + g.gold, '')}</span>` }); }).join('') }; },
  charm(ph) { if (!ph.opts.includes(charmPick)) charmPick = ph.opts[0]; return { t: 'Dán bùa', s: ph.up ? plus('up', '+' + ph.up) : '', act: skip('Bỏ qua'), row: ph.opts.map((k) => tile(`data-charm="${k}"`, { el: CHARMS[k].el, img: art('enc-altar-' + k), n: CHARMS[k].name.replace(/^Bùa /, ''), x: charmShort(k), cls: 'tile--pic' + (k === charmPick ? ' on' : '') })).join('') }; },
  choose(ph) { return { t: 'Ghé đâu?', row: ph.opts.map((id, i) => { const e = ENC[id]; return tile(`data-choose="${i}"`, { img: art(e.art), n: e.name, x: sells(e), cls: 'tile--pic' }); }).join('') }; },
  shop(ph) { const e = ENC[ph.id], s = run.s, rc = run.rerollCost(), can = ph.stock.some((x) => !x.sold && x.cost <= s.gold); return { t: e.name, img: art(e.art), side: info, row: `<div class="cards">${ph.stock.map((x, i) => card(x.it, { cost: x.cost, sale: x.sale, old: x.sale ? run.price(x.it) : 0, sold: x.sold, poor: x.cost > s.gold, twin: !!hasTwin(x.it), guest: !inPool(run.s.beast, PART[x.it.id]) && !PART[x.it.id].src ? homeOf(PART[x.it.id]) || 'neutral' : '', attrs: `data-stock="${i}"` })).join('')}</div>`, act: can || s.gold >= rc ? `<button class="btn btn--act ${s.gold < rc ? 'is-off' : ''}" data-a="reroll" aria-label="Đổi hàng, ${rc} vàng">Đổi hàng<span>${ICON.gold}${rc}</span></button><button class="btn btn--act btn--out" data-a="leave">Rời sạp</button>` : '<button class="btn btn--big" data-a="leave">Đi tiếp</button>' }; },
  event(ph) { const e = ENC[ph.id], o = optsOf(e), h = haveNow(); const vb = o.map((x) => giveOf(x, h)?.verb).find(Boolean); return { t: e.name, s: vb ? `${vb} món nào?` : '', img: art(e.art), side: info, row: o.map((x, i) => { const u = upsOf(x, i); if (u && !u.length) return tile(`data-ev="${i}" aria-label="${esc(x.name)}"`, { el: e.el, img: em('up'), n: x.name, x: 'Không món nào nâng được', c: tag(x.cost), cls: 'tile--em is-off' }); const g = giveOf(x, h), lo = g || lostOf(x, h), pic = lo ? { img: thumb(lo.it), cls: '' } : optPic(x), l = e.altar && !i ? charmShort(e.altar) : optBits(x, o.length > 4); return tile(`data-ev="${i}" aria-label="${esc(x.name)}"`, { el: e.el, img: pic.img, n: g ? `<span class="tile__of">${esc(g.name)}</span>` : x.name, x: l || esc(x.text), c: tag(x.cost), cls: pic.cls + (x.cost > run.s.gold ? ' is-off' : '') + (o.length > 3 ? ' tile--col' : '') }); /* tên luôn hiện; món phải đưa thì hiện hình món đó */ }).join(''), act: o.every((x) => x.cost > run.s.gold) ? '<button class="btn btn--big" data-a="leave">Đi tiếp</button>' : '' }; },
  parts(ph) { return { t: ph.legend ? 'Chọn huyền thoại' : ph.loot ? 'Chiến lợi phẩm' : ph.opts.length > 1 ? 'Chọn một món' : 'Bạn nhận được', act: `<button class="btn" data-a="skip">Bỏ qua ${cost('+2')}</button>`, row: `<div class="cards">${ph.opts.map((it, i) => card(it, { attrs: `data-loot="${i}"`, twin: !!hasTwin(it) })).join('')}</div>` }; },
  training(ph) { const pics3 = trPics(ph.opts); return { t: ph.from ? `${esc(ph.from)} dạy` : 'Chọn bí kíp', row: ph.opts.map((id, i) => tile(`data-tr="${i}"`, { el: TRAINING[id].el, img: pics3[i], cls: 'tile--em', n: `${TRAINING[id].src ? '<i class="star">★</i> ' : ''}${trName(id)}`, x: trShort(id) })).join('') }; },
  upgrade(ph) { const cap = tierCap(run.s.day); return { t: ph.then?.kind === 'upgrade' ? 'Nâng hai lần' : 'Nâng một bậc', s: `Hôm nay tới bậc <b class="t${cap} tn">${TIERS[cap]}</b>`, row: ped(), ...noPick('upgrade') }; },
  transmute() { return { t: 'Đổi món', s: plus('up', '+1'), row: ped(), ...noPick('transmute') }; },
  /** Lên cấp: dải đầu nói được gì sẵn, hàng trên là ba ô thưởng khác loại. */
  level(ph) { const o = OPEN_AT.filter((x) => x < ph.level).length, w = OPEN_AT.filter((x) => x <= ph.level).length, b0 = bagSize(ph.level - 1), b1 = bagSize(ph.level), L = (ic, a, b, w) => `<span class="gn">${ic}${w} ${a}→<b>${b}</b></span>`; return { t: `Lên cấp ${ph.level}`, win: 1, img: art('emblem-' + run.s.beast), s: L(ICON.lock, lockLv(ph.level - 1), lockLv(ph.level), 'Khoá') + (w > o ? L(icon('all'), o, w, 'Cung') : '') + (b1 > b0 ? L(ICON.chest, b0, b1, 'Rương') : '') + `<span class="gn">${ICON.gold}<b>+2</b> vàng</span>`, row: rewardRow(ph, 'lv') }; },
  mile(ph) { return { t: `Mốc ${ph.wins} trận thắng`, win: 1, ic: medal(medalOf(ph.wins)), row: rewardRow(ph, 'goal') }; },
  fate(ph) { return { t: 'Còn một mạng cuối', win: 1, ic: `<i class="last">${ICON.prestige}<b>1</b></i>`, row: rewardRow(ph, 'goal') }; },
  rivals(ph) { return { t: 'Chọn địch để đấu', row: ph.opts.map((o, i) => { const r = RIVAL[o.id], n = o.boss ? 4 : o.hard + 1; return tile(`data-rival="${i}"`, { img: art(r.art), k: `<span class="skulls" aria-label="${o.boss ? 'Trùm' : D3[o.hard]}">${icon('skull').repeat(n)}</span>${o.edge ? `<span class="up" aria-label="Hợp bài của bạn">${ICON.up}</span>` : ''}`, n: r.name, x: `<span class="rw">${plus('gold', '+' + o.gold)}</span>`, cls: 'tile--pic tile--foe' }); }).join('') }; },
  fight(ph) {
    if (lim()) { const f = ph.foe, r = f.rival && RIVAL[f.rival]; const ty = typeOfTop(f), fr = LOSES[ty]; return { t: esc(f.name), foe: 1, img: r ? art(r.art) : art('emblem-' + (BEASTS[f.core] && f.core !== 'thep' ? f.core : 'neutral')), side: `<span class="tys">${tyIcon(ty)}${fr ? `<small>${W('fear')}</small>${tyIcon(fr)}` : ''}</span><span class="keo keo--s" data-keo></span><button class="btn" data-a="peek">${W(peek ? 'peekMe' : 'peekFoe')}</button>`, row: `<div class="foestrip">${strip(f.ring)}</div>`, act: `<button class="btn btn--big" data-a="fight">${W(isDuo(run) && !ph.set ? 'pair' : 'go')}</button>` }; }
    const f = ph.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core];
    return { t: esc(f.name), foe: 1, s: r ? fightLine('trick', r.id) || r.trickName : plus('life', '−' + run.s.day), img: r ? art(r.art) : art('emblem-' + (b && f.core !== 'thep' ? f.core : 'neutral')), side: `<span class="keo keo--s" data-keo></span><span class="foelock" aria-label="Khoá của địch ${realLock(f)}">${ICON.lock}<b>${realLock(f)}</b></span><button class="btn" data-a="peek" aria-label="${peek ? 'Xem quay của mình' : 'Xem quay của địch'}">${peek ? 'Xem mình' : 'Xem địch'}</button><button class="btn btn--ic" data-tip="foe" aria-label="Xem kỹ ${esc(f.name)}">${ICON.info}</button>`, row: `<div class="foestrip">${strip(f.ring)}</div>`, act: '<button class="btn btn--big" data-a="fight">Vào sân</button>' };
  },
};
/** Ba ô thưởng khác loại (lên cấp, mốc thắng, mạng cuối): hình là đúng thứ sẽ nhận. */
const big = (k) => `<img class="em" src="${em(k)}" alt="">`, giftDef = (id) => giftsOf(run.s.beast).find((g) => g.id === id) || giftsOf(run.s.beast)[0], pics = (l) => l.map((it) => `<img src="${thumb(it)}" alt="">`).join('');
const bestUp = () => run.all().filter((x) => x.loc.zone !== 'bench' && x.it.tier < tierCap(run.s.day)).sort((a, b) => (b.loc.zone === 'ring') - (a.loc.zone === 'ring') || PART[b.it.id].size - PART[a.it.id].size)[0]?.it;
function rewardOf(o, ph) {
  if (o.k === 'part') return { pic: `<span class="fan">${pics(o.its)}</span>`, n: 'Chọn món', x: '<span class="bl__t">1 trong 3</span>', t: Math.max(...o.its.map((i) => i.tier)) };
  if (o.k === 'legend') return { pic: pics([o.it]), n: `<span class="tile__of">${esc(nameOf(o.it.id, o.it.tier))}</span>`, x: '<span class="hi">★ Huyền thoại</span>', t: o.it.tier, el: PART[o.it.id].el };
  if (o.k === 'gold') return { pic: o.it ? pics([o.it]) : big('gold'), n: o.it ? `<span class="tile__of">${esc(nameOf(o.it.id, o.it.tier))}</span>` : 'Túi vàng', x: plus('gold', '+' + o.gold) + (o.xp ? plus('xp', '+' + o.xp) : ''), t: o.it?.tier ?? 2 };
  if (o.k === 'gift') { const l = o.ids.map(giftDef), g = l[0], el = BEASTS[run.s.beast].el; return { pic: `<span class="fan">${l.map((x) => big(x.icon in TOKENS ? x.icon : 'grow')).join('')}</span>`, n: l.length > 1 ? 'Quà linh thú' : esc(g.name), x: l.length > 1 ? `<span class="bl"><b class="xn">×${l.length}</b></span>` : esc(giftSay(g).replace(/^Chọn (?=1 trong)/, '')), el, cls: 'is-gift' }; }
  if (o.k === 'up') { const it = bestUp(); return { pic: (it ? pics([it]) : '') + `<img class="rwp__up" src="${em('up')}" alt="">`, n: 'Nâng bậc', x: o.n > 1 ? `<span class="bl"><b class="xn">×${o.n}</b></span>` : '', t: Math.min(3, (it?.tier ?? 0) + 1) }; }
  if (o.k === 'charm') { const it = run.all().filter((x) => x.loc.zone === 'ring').sort((a, b) => !!a.it.charm - !!b.it.charm || PART[b.it.id].size - PART[a.it.id].size)[0]?.it; return { pic: big('charm') + (o.up ? `<img class="rwp__up" src="${em('up')}" alt="">` : ''), n: 'Dán bùa', x: o.up ? plus('up', '+' + o.up) : '', el: 'am' }; }
  if (o.k === 'do') { const d = goalDef(ph, o); return { pic: big(d.icon in TOKENS ? d.icon : 'up'), n: esc(d.name), x: esc(d.text), el: BEASTS[run.s.beast].el }; }
  return { pic: big('skill'), n: 'Học bí kíp', el: 'am' };
}
const rewardRow = (ph, key) => ph.opts.map((o, i) => rtile(`data-${key}="${i}"`, rewardOf(o, ph))).join('');
/** Quà linh thú làm gì. Quà mở ra màn chọn bí kíp thì chạy thử để biết được chọn mấy, chỉ có một thì nói tên. */
function giftSay(g) { let ph; try { ph = run.dry((r) => g.do(r)).r?.phase; } catch { /* đọc câu có sẵn */ } return ph?.kind !== 'training' ? g.text : ph.opts.length > 1 ? `Chọn 1 trong ${ph.opts.length} bí kíp` : `Học ${trName(ph.opts[0])}`; }
/** Hộp xem của một ô thưởng. */
function rewardSheet(o, ph, B) {
  const T = (x) => terms(x, 6), v = rewardOf(o, ph);
  if (o.it) return detail(o.it, { facts: (o.gold ? fact(`Kèm ${o.gold} vàng`, `Kèm ${o.gold} vàng.`) : '') + newFacts(o.it), actions: B('Nhận') });
  if (o.k === 'part') return peekBox('Chọn món', `<p>Lấy một trong ba món này.</p><div class="inls">${o.its.map((x) => card(x, { small: true, attrs: `data-info="${x.id}" data-tier="${x.tier}"` })).join('')}</div>`, '', B('Chọn'));
  if (o.k === 'gift') { const l = o.ids.map(giftDef), g0 = l[0]; return peekBox(v.n, l.length > 1 ? l.map((g) => `<p class="gl">${big(g.icon in TOKENS ? g.icon : 'grow', TOKENS[g.icon]?.[1])}<span><b class="tile__of">${esc(g.name)}</b><small>${esc(giftSay(g))}</small></span></p>`).join('') : `<p>${mark(giftSay(g0))}</p>`, l.map((g) => `<p><b>${esc(g.name)}.</b> ${mark(g.more || g.text)}</p>${T(g.more || g.text)}`).join(''), B('Nhận'), art('emblem-' + run.s.beast)); }
  const S = { up: `Chọn một món rồi nâng lên một bậc${o.n > 1 ? `, làm ${o.n} lần` : ''}.`, skill: 'Chọn một trong ba bí kíp. Bí kíp có tác dụng tới hết lượt.', charm: `Chọn một trong ba lá bùa rồi dán lên một món${o.up ? ', món đó lên thêm một bậc' : ''}.`, gold: `Nhận ${o.gold} vàng.` }[o.k] || esc(v.x);
  return peekBox(v.n, `<p>${S}</p>`, '', B(o.k === 'gold' ? 'Nhận' : 'Chọn'));
}
/** Một món trong danh sách: hình, tên, dòng ngắn. */
const itemRow = (x) => `<button class="irow t${x.tier}" data-info="${x.id}" data-tier="${x.tier}"><img src="${thumb(x)}" alt=""><span><b>${esc(nameOf(x.id, x.tier))}</b>${partLine(x)}</span></button>`;
/** Hộp xem: mặc định chỉ có hình và số, câu đầy đủ nằm sau nút i. */
const peekBox = (name, brief, full, btn, pic = '', cls = '') => `<div class="detail ${cls}"><header class="dh">${pic ? `<img class="dh__pic" src="${pic}" alt="" style="object-fit:cover">` : ''}<div><h3>${name}</h3></div>${full ? `<button class="dh__i" data-more="1" aria-label="Đọc kỹ">${ICON.info}</button>` : ''}</header><div class="db"><div class="brief">${brief}</div><div class="full">${full}</div></div>${btn ? `<footer class="detail__act">${btn}</footer>` : ''}</div>`;
/** Xem kỹ một quay dị trước khi nhận trận: tuyệt chiêu, khoá hai bên, món nó đeo; đồ riêng của nó và câu tả nằm sau nút i. */
function foeSheet(i) {
  const o = run.s.phase.opts[i], r = RIVAL[o.id], f = run.rivalSpec(o), sp = run.spoils(o), mine = realLock(run.spec()), its = realLock(f), ring = f.ring.slice().sort((a, b) => a.at - b.at), row = [...sp.parts.map((id) => itemRow({ id, tier: PART[id].tier })), ...sp.teach.map((t) => `<button class="irow" data-trinfo="${t}"><span><b>Bí kíp ${esc(TRAINING[t].name)}</b>${trBrief(t, mark)}</span></button>`)].join('');
  return peekBox(r.name, `${fightLine('trick', r.id) || `<p>${r.trickName}</p>`}<div class="lk"><span class="a"><b>${mine}</b></span>${ICON.lock}<span class="b"><b>${its}</b></span><u><i class="mi" style="flex:${mine}"></i><i class="fi" style="flex:${its}"></i></u></div><div class="inls">${ring.map((x) => card(x, { small: true, attrs: `data-info="${x.id}" data-tier="${x.tier}"` })).join('')}</div><span class="rw">${plus('gold', '+' + o.gold)}${plus('xp', '+' + o.xp)}</span>`,
    `<p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>${BUILD[r.build] ? `<p><b>Lối ${BUILD[r.build].name}.</b> ${BUILD[r.build].text}</p>` : ''}${row ? `<h4>Chỉ nó mới có</h4><div class="rows">${row}</div>` : ''}<h4>Món nó đang lắp</h4><div class="rows">${ring.map(itemRow).join('')}</div>`, `<button class="btn btn--go" data-duel="${i}">Đánh</button>`, art(r.art), 'foe');
}
const PICKS = ['upgrade', 'transmute', 'charm'], fits1 = (it) => { const k = run.s.phase.kind; return k === 'upgrade' ? it.tier < tierCap(run.s.day) : PART[it.id].slot === 'ring'; };
/** Áo của hàng trên (màu thảm, màu dải đầu, đang chọn món hay không): chỉ thay đúng lúc thẻ mới được đặt vào, không thay lúc vẽ thử. */
let look = ['', '']; const wear = () => { band.className = look[0]; panel.dataset.kind = look[1]; const k = run.s.phase.kind; app.dataset.pick = PICKS.includes(k) ? k : ''; };
/** Hàng trên và dải đầu. Kho đang mở thì kho nằm ở hàng trên, thay cho đồ của họ. */
function renderPanel() {
  const ph = run.s.phase, k = PANEL[ph.kind](ph), v = stashOn ? { t: 'Rương', side: '<button class="btn" data-a="stash">Đóng</button>', row: stashRow(), act: k.act } : k;
  look = [v.foe ? 'is-foe' : v.win ? 'is-win' : '', stashOn ? 'stash' : ph.kind]; band.innerHTML = `${v.img ? `<img src="${v.img}" alt="">` : ''}${v.ic || ''}<div class="band__t"><h2>${mon(v.t)}</h2>${v.s ? `<div class="band__s">${mon(v.s)}</div>` : ''}</div>${v.side || ''}`;
  panel.innerHTML = mon(v.row); actEl.innerHTML = v.act || '';
}
// ───────────── Vẽ lại theo chặng (js/ui/motion.js): hàm render* chỉ viết chữ, ở đây mới đem so với màn đang có và thay đúng chỗ đổi
/** Chạy `fn`, hứng chữ nó gán vào các mảnh `els` mà chưa đụng tới màn. */
function capture(els, fn) { const b = els.map(() => null); els.forEach((e, i) => { Object.defineProperty(e, 'innerHTML', { configurable: true, get: () => b[i] ?? '', set: (h) => { b[i] = h; } }); e.insertAdjacentHTML = (_, h) => { b[i] = (b[i] || '') + h; }; }); try { fn(); } finally { for (const e of els) { delete e.innerHTML; delete e.insertAdjacentHTML; } } return b; }
/** Ảnh nhỏ của món: chụp một lần, giữ bằng địa chỉ blob cho chữ trong thẻ ngắn lại, giải nén sẵn để thẻ hiện ra là có hình. Đang `want` thì chỉ ghi món nào còn thiếu ảnh. */
const LATE = 'about:blank#', shots = new Map(), arts = new Map(); let want = null;
function pic(id, t = 0) { const k = id + '|' + t, u = shots.get(k); if (u) return u.src; if (want) { want.set(k, [id, t]); return LATE + k; } return makePic(id, t); }
function makePic(id, t) { const k = id + '|' + t; if (shots.has(k)) return shots.get(k).src; const d = shop.thumb(id, t, 320), b = atob(d.slice(d.indexOf(',') + 1)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); const im = new Image(); im.src = URL.createObjectURL(new Blob([a], { type: 'image/png' })); im.decode?.().catch(() => {}); shop.thumbs.delete(id + t); shots.set(k, im); return im.src; }
/** Như makePic nhưng làm lén ở nền, từng nhịp một, không chặn tay. Trả lời hứa. */
let snapping = 0; const making = new Map();
function snap(id, t = 0) { const k = id + '|' + t; if (shots.has(k)) return Promise.resolve(); if (making.has(k)) return making.get(k); snapping++; const p = shop.thumbSoon(id, t, 320).then((b) => { if (shots.has(k)) return; const im = new Image(); im.src = URL.createObjectURL(b); shots.set(k, im); return im.decode?.().catch(() => {}); }, () => { if (!shots.has(k)) makePic(id, t); }).finally(() => { snapping--; making.delete(k); }); making.set(k, p); return p; }
/** Chụp ngay một món trong đường vẽ, tách hai khung: khối trước, ảnh sau. */
const half = (id, t = 0) => { if (!shop.ready1(id, t)) makePic(id, t); };
const srcs = (h) => [...h.matchAll(/<img[^>]*? src="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')).filter((u) => u && !/^(blob|about):/.test(u));
/** Tranh tĩnh: nạp và giải nén trước. Trả về lời hứa nếu còn phải đợi. */
function ready(l, soonest) { const w = []; for (const u of l) { let a = arts.get(u); if (a && soonest) a.im.fetchPriority = 'high'; if (!a) { const im = new Image(); im.fetchPriority = soonest ? 'high' : 'auto'; im.src = u; a = { im, p: im.decode().catch(() => {}).then(() => { a.ok = 1; }) }; arts.set(u, a); if (arts.size > 72) arts.delete(arts.keys().next().value); } if (!a.ok) w.push(a.p); } return w.length ? Promise.all(w) : null; }
let turnNo = 0, dueTurn = null, skipTap = -1, panelDue = false, airborne = new Set(), sure = null, holdUid = 0; // holdUid: món đang chờ diễn lên bậc, chưa được đổi mặt trên màn
/** Khoá của một thẻ: cùng khoá là cùng một món, phần tử được giữ nguyên. */
const cardKey = (n) => { if (!n.classList || !/(^| )(card|tile|bodychip)( |$)/.test(n.className)) return ''; const d = n.dataset, ph = run.s.phase; return d.uid ? 'u' + d.uid + (n.classList.contains('stub') ? 's' : '') : d.stock != null ? 'k' + d.stock + ':' + ph.stock?.[d.stock]?.it.uid : d.loot != null ? 'l' + ph.opts?.[d.loot]?.uid : Object.keys(d).length ? Object.keys(d)[0] + Object.values(d)[0] + (n.style.gridColumn || '') + '@' + turnNo : ''; };
/** Khung của những thứ đứng yên ở mọi màn (túi, kho, hàng trên, khe thân): đọc một lần rồi nhớ, kẻo đọc giữa lúc đang đổi lớp là máy phải xếp lại cả màn. */
const boxes = new Map(), box = (q) => { let r = boxes.get(q); if (!r) { r = $(q)?.getBoundingClientRect(); if (r?.width) boxes.set(q, r); } return r; };
/** Khung của hàng sáu cung, đọc một lần cho tới khi màn đổi cỡ. */
let geoC = null; function geo() { if (geoC) return geoC; const a = $('#strip [data-cell="0"]')?.getBoundingClientRect(), b = $('#strip [data-cell="1"]')?.getBoundingClientRect(); return a?.width ? (geoC = { x0: a.left, pitch: b.left - a.left, w: a.width, top: a.top, h: a.height }) : null; }
/** Chỗ của một món trên hàng (món vắt qua cung 6 thì lấy nửa lớn hơn), đúng cách strip() bày. */
function slotRect(at, n) { const g = geo(); if (!g) return null; const over = Math.max(0, at + n - 6), head = n - over, [c, k] = over > head ? [0, over] : [at, head]; return { left: g.x0 + c * g.pitch, top: g.top, width: (k - 1) * g.pitch + g.w, height: g.h }; }
const cardEl = (uid) => $(`#strip .card[data-uid="${uid}"]:not(.stub),#panel .stash .card[data-uid="${uid}"],.bodychip[data-uid="${uid}"]`), midOf = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const clampR = (r) => ({ ...r, left: Math.max(8, Math.min(vp.w - r.width - 8, r.left)), top: Math.max(8, Math.min(vp.h - r.height - 8, r.top)) });
/** Thẻ đủ cỡ đặt quanh một ô nhỏ (kho, khe thân) để diễn lên bậc cho thấy rõ. */
const showAt = (r) => { const g = geo(), w = g.w, h = g.h, [x, y] = midOf(r); return clampR({ left: x - w / 2, top: y > vp.h * 0.8 ? r.top - h - 10 : y - h / 2, width: w, height: h }); };
const phaseKey = () => { const ph = run.s.phase; return ph.kind + run.s.day + run.s.hour + (ph.id || '') + (ph.level || '') + (ph.then ? 1 : 0); };
/** Sang màn khác: đặt lại những thứ chỉ thuộc màn cũ. */
function head() {
  const ph = run.s.phase, key = phaseKey(), key0 = lastPhase; if (key !== lastPhase) { lastPhase = key; phaseAt = downAt; turnNo++; stashOn = false; peek = ph.kind === 'fight'; /* trước trận thì con quay của đối thủ là thứ đáng nhìn nhất */ }
  app.dataset.day = run.s.day;
}
const marks = () => { const on = !!app.dataset.pick && app.dataset.pick === run.s.phase.kind; for (const e of $$('#strip [data-uid],#panel [data-uid],.bodychip[data-uid]')) { const f = on && owned(+e.dataset.uid), ok = f && fits1(f.it); e.classList.toggle('can', !!ok); e.classList.toggle('cant', !!f && !ok); } };
const uidOf = (n) => +n.dataset?.uid || 0, hush0 = (l) => { for (const n of l) if (airborne.has(uidOf(n))) n.classList.add('is-land'); return l.filter((n) => !airborne.has(uidOf(n)) && !n.classList.contains('stub') && !n.classList.contains('slot')); };
const tick1 = (i, ms) => i < 5 && play('f_paper', { vol: 0.3, rate: 1.25 + i * 0.05, delay: ms / 1000 });
/** Hàng trên và dải đầu. Thẻ nào mới thì chia bài, thẻ nào còn thì đứng yên. */
function patchPanel(h) {
  panelDue = false; const g0 = $('.stash', panel) ? 20 : 48, [a, b, c] = h || capture([band, panel, actEl], renderPanel); const gone = leaving; if (leaving) { leaving = false; leaveNow(); } panel.classList.remove('is-due'); wear(); morph(band, a); const fresh = hush0(morph(panel, b, { key: cardKey, skip: heldK })); morph(actEl, c || ''); panel.style.setProperty('--n', panel.childElementCount); if (sel) markSel(); marks(); late(panel); late(band);
  if (fresh.length && !unseen) deal(fresh, { wait: gone ? 90 : 0, gap: stashOn ? 18 : g0, tick: stashOn ? null : tick1 });
}
/** Màn nào bày nhiều món một lúc: chữ hiện ngay, ảnh món còn thiếu thì chụp dần mỗi khung một ảnh. */
function lazily(el, fn) {
  const w = want; want = new Map(); try { fn(); } finally { want = w; } for (const i of $$(`img[src^="${LATE}"]`, el)) i.classList.add('is-late');
  const go1 = async () => { const i = $(`img[src^="${LATE}"]`, el); if (!i) return; const k = i.getAttribute('src').slice(LATE.length), [id, t] = k.split('|'); await snap(id, +t); const u = shots.get(k).src; for (const x of $$(`img[src="${LATE + k}"]`, el)) { x.src = u; x.classList.remove('is-late'); } requestAnimationFrame(() => setTimeout(go1)); }; requestAnimationFrame(() => setTimeout(go1));
}
/** Hình nào chưa về thì ô của nó mang màu của hệ, không để lỗ đen; về tới nơi thì hiện dần. */
function late(el) { for (const i of $$('img', el)) if (i.src && !i.complete) { i.classList.add('is-late'); const f = () => i.classList.remove('is-late'); i.decode().then(f, f); } }
/** Chạy `fn` mà không chụp ảnh nào: trả về [chữ của từng mảnh, danh sách món còn thiếu ảnh, có số khoá nào còn là số tạm không]. */
function scout(els, fn) { const s0 = sure; want = new Map(); sure ??= 0; try { const h = capture(els, fn); return [h, [...want.values()], sure === 1]; } finally { want = null; sure = s0; } }
/** Một chặng vẽ có ảnh món: thiếu ảnh thì mỗi khung chụp một ảnh, đủ rồi mới vẽ. */
const soon = (key, el, fn, patch) => step(key, () => { const [, m] = scout([el], fn); if (!m.length) return patch(); if (flying()) return rest(key, () => soon(key, el, fn, patch), 0); /* đừng chụp ảnh giữa lúc thẻ đang bay */ half(...m[0]); soon(key, el, fn, patch); });
const stripSoon = () => soon('strip', stripEl, renderStrip, patchStrip), barSoon = () => soon('bar', bar, renderBar, patchBar), overSoon = () => soon('over', over3d, renderOver, patchOver);
/** Vẽ hàng trên khi mọi hình đã sẵn: thiếu ảnh món thì mỗi khung chụp một ảnh, tranh chưa tới thì đợi, quá 0,9 giây mới hiện thẻ với ô màu giữ chỗ. */
function panelSoon() {
  panelDue = true; step('panel', () => {
    if (!panelDue) return; const [h, m, rough] = scout([band, panel, actEl], renderPanel); if (m.length) { half(...m[0]); return panelSoon(); }
    const w = ready(srcs(h.join('')), 1); if (!w) return patchPanel(rough ? null : h); const n = turnNo; Promise.race([w, new Promise((ok) => setTimeout(ok, 900))]).then(() => { if (panelDue && n === turnNo) step('panel', () => panelDue && patchPanel()); });
  });
}
const shownAt = new Map();
const heldK = (k) => holdUid && k === 'u' + holdUid;
/** Hàng của bạn. Món bị đẩy thì trượt, món về rương thì chui vào rương. */
function patchStrip() {
  const was = new Map(shownAt), [h] = capture([stripEl], renderStrip); shownAt.clear(); for (const r of run.s.ring) shownAt.set(r.uid, [r.at, PART[r.id].size]);
  const fresh = hush0(morph(stripEl, h, { key: cardKey, skip: heldK, gone(n) { const u = uidOf(n), w = was.get(u); if (!w || n.classList.contains('stub') || n.classList.contains('is-gone') || stashOn || !run.s.bench.some((x) => x.uid === u)) return false; toChest(n, lift(n, slotRect(...w)), box('#chest'), gotChest); return true; } }));
  for (const [u, w] of was) { const n = shownAt.get(u); if (!n || n[0] === w[0] || airborne.has(u)) continue; const a = slotRect(...w), b = slotRect(...n), e = cardEl(u); if (e && a) slide(e, a.left - b.left); }
  if (sel) markSel(); marks(); if (fresh.length && !unseen) deal(fresh, { dy: -22 });
}
const gotChest = () => { const c = $('#chest'); bump(c); play('ui_snap', { vol: 0.5, rate: 0.75 }); };
const patchBar = () => { sure = 0; const [h] = capture([bar], renderBar); morph(bar, h); late(bar); if (sure) rest('lock', () => { sure = null; morph(bar, capture([bar], renderBar)[0]); }); sure = null; };
const patchHud = () => morph(hud, capture([hud], renderHud)[0]);
const patchOver = () => { hush0(morph(over3d, capture([over3d], renderOver)[0], { key: cardKey, skip: heldK })); placeOver(); marks(); };
/** Con quay 3D dựng lại lúc rảnh, mỗi nhịp một món, rồi mới thay cả con. */
function topSoon() {
  app.classList.toggle('is-peek', !!(peek && run.s.phase.foe)); rest('top', () => { if (screen !== 'run') return false; const f = peek && run.s.phase.foe; if (!f && shop.warm?.(topSpec())) return true; topView(); if (!f) renderShape(); placeOver(); pend.splice(0).forEach((x) => x()); return false; }, 90);
}
/** Phần chờ được, sau mỗi thay đổi. */
function calm() { topSoon(); rest('save', save, 60); rest('coach', coach, 260); todo = null; rest('ahead', ahead, 320); if (run.s.phase.kind === 'fight') rest('vs', () => { const f = run?.s.phase.foe; if (f) versus.prep(run.spec(), f); /* việc nền chạy trễ: có khi đã rời màn trước trận */ }, 500); /* tranh và ảnh hai con quay cho màn ra mắt */ }
addEventListener('pagehide', () => force('save')); document.addEventListener('visibilitychange', () => document.hidden && force('save'));
/** Vẽ hết trong một lượt: khi vừa vào màn xưởng, hoặc đổi một lựa chọn nhỏ. */
let entering = false; // go('run') vừa đổi màn: khung màn hiện ngay, thẻ chia bài sau, không dựng hết trong một khung
function render() {
  if (!run) return; if (run.s.phase.kind === 'over') return showEnd(); dueTurn = null; holdUid = 0; landAll(true); landAll(true); clearSteps(); head();
  if (entering) { entering = false; shownAt.clear(); for (const e of [panel, stripEl]) { e.replaceChildren(); touched(e); } const [h] = scout([band, panel, actEl], renderPanel); panel.classList.remove('is-due'); leaving = false; wear(); morph(band, h[0]); morph(actEl, h[2] || ''); renderPurse(); patchHud(); panelSoon(); stripSoon(); barSoon(); overSoon(); return calm(); }
  patchPanel(); patchStrip(); patchBar(); renderPurse(); patchHud(); patchOver(); calm();
}
/** Cột phải đang bày con quay của ai. */
function topView() {
  const f = peek && run.s.phase.foe; app.classList.toggle('is-peek', !!f); shop.core = f ? f.core : run.s.beast; shop.setTop(f ? { core: f.core, ring: f.ring, disk: f.disk, joint: f.joint, tip: f.tip, ...(f.rival && { rival: f.rival, mass: RIVAL[f.rival].mass || 0 }) } : topSpec()); return f;
}
/** Nhìn trước một nước: những màn có thể tới ngay sau đây thì chụp sẵn ảnh món, nạp sẵn tranh. Mỗi nhịp một việc. */
let todo = null;
/** Ở màn chờ và màn chọn linh thú: lượt sắp chơi đã có sẵn trong tay thì nạp trước mọi hình của hai màn đầu. */
let preT = 0, preN = 0, fresh = null;
function prelude(r) {
  clearTimeout(preT); const me = ++preN; if (!r) return; todo = null; const go1 = () => { if (screen !== 'title' && screen !== 'beasts') return; if (!quiet()) { preT = setTimeout(go1, 120); return; } let job = null; const keep = run; run = r; let more = false; try { if (!todo) { todo = nexts(); { const b = BEASTS[run.s.beast]; todo.unshift(...[...b.start, b.tip].reverse().map((id) => () => snap(id, 0))); } todo.unshift(() => { const ph = run.s.phase, c = charmPick; want = new Map(); let h; try { const v = PANEL[ph.kind](ph); h = `${v.img ? `<img src="${v.img}">` : ''}${v.row}`; capture([stripEl], renderStrip); capture([over3d], renderOver); } finally { charmPick = c; const m = want; want = null; for (const [k, a] of m) if (!shots.has(k)) todo.push(() => snap(...a)); } ready([art('emblem-' + run.s.beast), ...srcs(h)], 1); }); } const f = todo.shift(); if (f) job = f(); more = todo.length > 0; } catch (e) { more = todo?.length > 0; } finally { run = keep; } if (more) Promise.resolve(job).then(() => { if (me === preN) preT = setTimeout(go1, 40); }); }; preT = setTimeout(go1, 220);
}
function ahead() {
  if (!run || screen !== 'run') return false; if (snapping) return true; todo ||= nexts(); const f = todo.shift(); if (f) try { f(); } catch { /* nước đi thử không chạy được thì thôi */ } return todo.length > 0;
}
function nexts() {
  const ph = run.s.phase, n = (l) => l.map((_, i) => i), M = { choose: () => n(ph.opts).map((i) => (r) => r.choose(i)), shop: () => [(r) => { r.s.gold += 99; r.reroll(); }, (r) => r.leave()], event: () => [(r) => r.leave()], parts: () => [(r) => r.pick(-1)], rivals: () => n(ph.opts).map((i) => (r) => r.chooseRival(i)), level: () => n(ph.opts).map((i) => (r) => r.claimLevel(i)), gift: () => n(ph.opts).map((i) => (r) => r.takeGift(i)), mile: () => n(ph.opts).map((i) => (r) => r.pickGoal(i)), fate: () => n(ph.opts).map((i) => (r) => r.pickGoal(i)), training: () => [(r) => r.pick(0)] }[ph.kind]?.() || [];
  const shot = (m) => { for (const [k, a] of m) if (!shots.has(k)) todo.push(() => snap(...a)); }, up = new Map(), add = (it) => it.tier < 3 && up.set(it.id + '|' + (it.tier + 1), [it.id, it.tier + 1]);
  if (PICKS.includes(ph.kind)) run.all().forEach((x) => add(x.it)); for (const it of [...(ph.stock || []).filter((x) => !x.sold).map((x) => x.it), ...(ph.kind === 'parts' ? ph.opts : []), ...run.all().map((x) => x.it)]) { const h = run.heir(it); if (h && h.it.tier === it.tier) add(it); }
  const boxed = () => { want = new Map(); try { for (const it of [...(ph.stock || []).filter((x) => !x.sold).map((x) => x.it), ...(ph.kind === 'parts' ? ph.opts : []), ...run.s.ring]) detail(it, { own: true }); } finally { shot(want); want = null; } }; // hộp xem của từng món có thể vẽ món khác: món nó sẽ hoá thành
  return [() => shot(up), boxed, ...M.map((f) => () => { const q = run.dry(f), keep = run, c = charmPick; let h = ''; want = new Map(); try { run = new Run(q.s); if (run.s.phase.kind !== 'over') { const v = PANEL[run.s.phase.kind](run.s.phase); h = `${v.img ? `<img src="${v.img}">` : ''}${v.row}`; } } finally { run = keep; charmPick = c; shot(want); want = null; } ready(srcs(h)); })];
}
/** Khoảnh khắc biến hình: đời cũ loé lên thành đời mới, dán bùa, tôi luyện, thành lối. Không chặn tay, tự tan. */
let forgeT, forgeEnd = 0, forgeKind = ''; const forgeEl = $('#forge');
function forge(kind, x) {
  const { it, c, b, all, e } = x, now = performance.now(); if (/quest|build/.test(kind) && (flying() || dueTurn)) return void setTimeout(() => { if (run && screen === 'run') forge(kind, x); }, 160); if (now < forgeEnd && (/quest|build/.test(kind) || /quest|medal/.test(forgeKind))) return void setTimeout(() => { if (run && screen === 'run') forge(kind, x); }, forgeEnd - now + 80); // hai khoảnh khắc lớn thì nối nhau, không đè nhau
  const pic = (x, t, cls = '') => `<img class="${cls}" src="${thumb({ id: x, tier: t })}" alt="">`; let h = '', el = b ? b.el : it ? PART[it.id].el : 'dat', ms = 1150;
  if (kind === 'up') h = `<div class="forge__pics">${pic(it.id, Math.max(0, it.tier - 1), 'old')}${pic(it.id, it.tier, 'new')}</div><b>${esc(nameOf(it.id, it.tier))}</b><span>Lên bậc ${TIERS[it.tier]}</span>`;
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
const WHEEL = [['gold', '+8'], ['xp', '+4'], ['item', ''], ['skill', ''], ['gold', '+4']]; // thứ tự ô khớp màu trong art/ui-wheel.webp
function spinWheel(done) {
  const q = run.dry((r) => r.pickEvent(0)), g = q.log.find((e) => e.k === 'gain') || {}, k = q.s.phase.kind === 'parts' ? 2 : q.s.phase.kind === 'training' ? 3 : g.gold === 8 ? 0 : g.gold === 4 && g.xp ? 4 : g.xp === 4 ? 1 : -1; if (k < 0 || opts.reduce) return done();
  const w = document.createElement('div'); w.id = 'wheel'; busy = true;
  w.innerHTML = `<div class="wh"><div class="wh__d"><img src="${art('ui-wheel')}" alt="">${WHEEL.map((x, i) => `<span style="--a:${i * 72 + 36}deg"><img src="${em(x[0])}" alt="">${x[1] ? `<b>${x[1]}</b>` : ''}</span>`).join('')}</div><i class="wh__p"></i></div>`; app.append(w);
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
/** Phát lại nhật ký của run thành tiếng và chữ. Mua, bán, đặt, ghép thì act() lo vì phải khớp với thẻ đang bay. */
function flush(log) {
  for (const e of log) {
    if (e.k === 'buy') learned(0); else if (e.k === 'sell') learned(2);
    else if (e.k === 'level') { play('ui_levelup'); later(() => shop.whirl(30)); }
    else if (e.k === 'place') later(() => shop.pop(shop.key(e.loc.zone === 'ring' ? { zone: 'ring', at: e.it.at } : e.loc)));
    else if (e.k === 'merge') { if (e.it.tier === 3) later(() => { shop.whirl(24); if (e.loc?.zone === 'ring') shop.burst('ring', e.it.at, PART[e.it.id].size, ELEMENTS[PART[e.it.id].el].color); }); }
    else if (e.k === 'gain') { play('ui_buy'); toast((e.src ? nameOf(e.src.id, e.src.tier) + ': n' : 'N') + gainText(e).slice(1)); } else if (e.k === 'learn') { play('ui_levelup'); toast(`Học được ${trName(e.id)}.`); }
    else if (e.k === 'spawn') { play('ui_snap'); toast(e.g ? `Rương đầy, ${nameOf(e.it.id, e.it.tier)} đổi thành ${e.g} vàng.` : `Trong rương có thêm ${nameOf(e.it.id, e.it.tier)}.`); }
    else if (e.k === 'charm') { play('ui_merge', { rate: 1.2 }); forge('charm', { it: e.it, c: e.id }); land(e, CHARMS[e.id].el); }
    else if (e.k === 'tune') { play(e.m ? 'grind' : 'ui_snap', { rate: e.m > 0 ? 0.8 : 1.3 }); toast(e.m ? `${nameOf(e.it.id, e.it.tier)}: ${e.m > 0 ? 'đắp chì, nặng thêm 60%' : 'khoan lỗ, nhẹ đi 40%'}` : `${nameOf(e.it.id, e.it.tier)}: trả lại nguyên bản`); later(() => { if (e.loc.zone === 'ring') { shop.focus(e.it.at, PART[e.it.id].size); setTimeout(() => shop.burst('ring', e.it.at, PART[e.it.id].size, e.m > 0 ? '#c3ccd8' : '#ffd98a'), 180); } }); }
    else if (e.k === 'temper') { play('ui_merge', { rate: 0.8 }); forge('temper', { it: e.it }); land(e); }
    else if (e.k === 'inlay') { play('ui_snap', { rate: 1.3 }); toast(`Khảm ${nameOf(e.it.id, e.it.tier)} vào ${nameOf(e.host.id, e.host.tier)}.`); }
    else if (e.k === 'quest') forge('quest', { it: e.it, e });
    else if (e.k === 'fate') { play('ui_levelup'); toast('Còn một mạng cuối!'); }
    else if (e.k === 'day') toast(`Ngày ${e.day}. Thu nhập ${e.income} vàng.`);
  }
}
const pend = []; const later = (f) => pend.push(f); // việc của con quay 3D: chờ nó dựng xong
const gainText = (g) => 'Nhận ' + [g.gold && `${g.gold} vàng`, g.xp && `${g.xp} kinh nghiệm`, g.lock && `${g.lock} khoá tối đa`, g.prestige && `${g.prestige} uy tín`, g.income && `${g.income} thu nhập mỗi ngày`, g.rage && `${g.rage} Nộ đầu trận`].filter(Boolean).join(', ') + '.';
/** Mọi lệnh đi qua đây, sau khi lượt chơi đã đổi. Trong chính lượt xử lý cú chạm chỉ làm phần thấy ngay: thẻ bay, tiếng kêu, hàng cũ rời đi. Phần vẽ lại chia chặng, phần nặng đợi lúc rảnh.
    `from`: khung món đang được cầm hoặc vừa chạm; `g`: thẻ đang cầm; `uid`, `it`: món đó; `back`: bản sao để hoàn tác. */
function act(r, { from, g, uid, it, el, back } = {}) {
  if (r && !r.ok) { refuse(r.why, r.poor); run.log.length = 0; return false; }
  clearSteps(); const log = run.log.splice(0), g0 = gShown ?? run.s.gold, gold = run.s.gold, over = run.s.phase.kind === 'over', turn = phaseKey() !== lastPhase, has = (k) => log.find((e) => e.k === k), sold = has('sell'), bought = has('buy'), up = log.filter((e) => e.k === 'merge').pop();
  if (up) landAll(true); // khoảnh khắc trước còn dở thì khép lại, hai cái không chồng nhau
  // đọc khung trước, rồi mới đổi màn
  const src = uid && (el?.isConnected ? el : cardEl(uid)), P = box('#purse'), S = $('#band>img') ? box('#band>img') : box('#band'), C = box('#chest'); from ||= src?.getBoundingClientRect(); geo();
  const f = uid && !sold && run.find(uid), hotEl = up && cardEl(up.it.uid), hotB = up && (rectOf(up.it, hotEl) || C), hotR = up && (hotEl?.matches('.card') ? hotB : showAt(hotB)), lone = up && !hotEl?.matches('.card'); let to = null, chest = false;
  if (up && up.it.uid !== uid) to = hotB; else if (f && !up) { const z = f.loc.zone, n = PART[f.it.id].size; if (z === 'ring') to = slotRect(f.it.at, n); else if (z === 'bench') { const c = stashOn && $('#panel .stash')?.children[f.loc.i]?.getBoundingClientRect(); if (c) to = c; else chest = true; } else to = box(`.bodychip--${z}`) || cardEl(f.loc.host)?.getBoundingClientRect(); }
  if (over) { run.log.length = 0; g?.remove(); dropUndo(); endHold(); closeSheet(); return render(), true; }
  const old = up && (hotEl?.matches('.card') ? hotEl.cloneNode(true) : held({ ...up.it, tier: Math.max(0, up.it.tier - 1) })), fly1 = from && uid && !opts.reduce && (sold || up || to || chest);
  dropUndo(); endHold(); hideHand(); closeSheet(); if (fly1 && !g) { g = held(it || f?.it || up?.it); g.classList.add('is-held', 'is-fly'); g.style.width = from.width + 'px'; g.style.height = from.height + 'px'; app.append(g); } if (!fly1) { g?.remove(); g = null; }
  if (src && fly1 && !(up && up.it.uid === uid && !lone && !g)) src.classList.add('is-gone'); if (turn || has('reroll')) { if (!up && !has('charm')) leaveDue(); if (has('reroll')) play('ui_reroll'); }
  // Tiếng kêu cùng khung với thẻ bắt đầu bay; xu, số, lời báo, nút hoàn tác thêm vào ở khung kế. Trả thì vàng rời túi ngay, bán thì số trong túi chờ vàng bay tới nơi.
  const play2 = () => { if (sold) { play('ui_sell'); if (g) melt(g, from); } else if (bought) play('ui_buy'); }, fx = () => {
    flush(log); if (!sold && !bought && gold === g0) renderPurse();
    if (sold) { const a = from || midRect(); comet(midOf(a), midOf(P), gold - g0, ICON.gold, () => { play('f_coins', { vol: 0.6, rate: 1.15 }); purseIn(gold - g0); }); }
    else if (bought) { renderPurse(); float('−' + (g0 - gold), [P.left + P.width / 2, P.top - 4], 'neg'); comet(midOf(P), midOf(S), Math.min(3, g0 - gold), ICON.gold, () => { glow(S); bump($('#band>img'), 1.16); }); }
    else if (gold !== g0) { if (gold > g0) { const a = midOf(from || box('#panel')); comet(a, midOf(P), gold - g0, ICON.gold, () => purseIn(gold - g0)); } else { renderPurse(); float('−' + (g0 - gold), [P.left + P.width / 2, P.top - 4], 'neg'); } }
    if (back) { undo = back; const x = sold; undoEl.hidden = false; undoEl.innerHTML = `<img src="${thumb(x.it)}" alt=""><span>Hoàn tác${cost(x.g).replace('</svg>', '</svg>−')}</span>`; undoEl.setAttribute('aria-label', `Lấy lại ${nameOf(x.it.id, x.it.tier)}, trả ${x.g} vàng`); undoEl.classList.remove('run'); requestAnimationFrame(() => requestAnimationFrame(() => undoEl.classList.add('run'))); clearTimeout(undoT); undoT = setTimeout(dropUndo, 5000); }
  };
  play2(); step('fx', fx);
  const seen = () => { airborne.delete(uid); for (const e of [src, ...$$(`[data-uid="${uid}"]`)]) e?.classList.remove('is-land', 'is-gone'); }, done = () => { if (turn) turnTo(); calm(); }, forged = has('charm') || has('temper'), next = () => { if (turn) forged ? setTimeout(() => dueTurn && turnTo(), 850) : turnTo(); }; holdUid = up && !lone ? up.it.uid : 0;
  let mo = null; const prep = () => { if (mo) return; const R = up.it.uid === uid && from && g ? clampR({ ...from, left: panelMid().x - from.width / 2, top: panelMid().y - from.height / 2 }) : hotR, neu = held(up.it), tier = up.it.tier, tag1 = document.createElement('div'), show = $$(`[data-uid="${up.it.uid}"]`); tag1.className = 't' + tier; tag1.innerHTML = mon(`<b>${TIERS[tier]}</b>${partChips(up.it, tier - 1).replace('card__bf', 'lvup__n')}`);
    mo = moment({ begin() { g?.remove(); g = null; if (!lone) show.forEach((e) => e.classList.add('is-land')); play('ui_merge', { rate: 1 + tier * 0.06 }); }, r: R, old, neu, tag: tag1, color: ['#e8a868', '#e4ecf6', '#ffd564', '#9ff5ff'][tier], big: tier === 3, turn() { holdUid = 0; patchStrip(); patchOver(); if (stashOn && !turn) patchPanel(); $$(`[data-uid="${up.it.uid}"]`).forEach((e) => !lone && e.classList.add('is-land')); }, end() { const e = cardEl(up.it.uid), set = () => { $$(`[data-uid="${up.it.uid}"]`).forEach((x) => x.classList.remove('is-land', 'is-gone')); play('ui_snap', { rate: 0.9 }); if (e?.matches('.card')) thud(e, slotOf(up.it), ELEMENTS[PART[up.it.id].el].color); else bump(e || $('#chest')); done(); }, home = R !== hotR && (rectOf(up.it, e) || C); if (!home) return set(); const q = held(up.it); q.classList.add('is-held', 'is-fly'); q.style.width = R.width + 'px'; q.style.height = R.height + 'px'; app.append(q); fly(q, R, home, { ms: 210, end() { q.remove(); set(); } }); } }); };
  const rise = () => { prep(); mo.go(); }; if (up) step('prep', prep);
  if (turn) dueTurn = 1;
  if (uid && !sold && (to || chest) && !up) airborne.add(uid);
  if (sold || !fly1) { if (up) step('rise', rise); else if (turn) next(); else if (has('place') && !sold) play('ui_snap'); if (!up && !sold) seen(); }
  else if (chest) { toChest(g, from, C, () => { gotChest(); seen(); done(); }); }
  else if (up && up.it.uid === uid) { const m = panelMid(); fly(g, from, clampR({ ...from, left: m.x - from.width / 2, top: m.y - from.height / 2 }), { ms: 170, end: rise }); }
  else fly(g, from, to, { end() { if (up) { seen(); return rise(); } g.remove(); seen(); play('ui_snap'); const e = cardEl(uid); if (e?.matches('.card')) thud(e, to, ELEMENTS[PART[f.it.id].el].color); else bump(e); next(); } });
  stripSoon(); if (!turn) { panelSoon(); step('hud', patchHud); } barSoon(); overSoon(); 
  if (!turn && !up) calm(); return true;
}
const midRect = () => { const r = box('#panel'); return { left: r.left + r.width / 2 - 40, top: r.top + r.height / 2 - 50, width: 80, height: 100 }; }, panelMid = () => { const r = box('#panel'); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, slotOf = (it) => (run.s.ring.includes(it) ? slotRect(it.at, PART[it.id].size) : null), rectOf = (it, el) => slotOf(it) || (el?.matches('.bodychip') ? box('.' + [...el.classList].find((c) => c.startsWith('bodychip--'))) : el?.getBoundingClientRect());
/** Hàng trên của màn cũ mờ xuống ngay khi chạm, đứng lại cho tới lúc màn mới đủ hình rồi mới rời đi: chữ đầu, màu thảm và thẻ đổi cùng một khung. */
let leaving = false; const leaveDue = () => { leaving = true; panel.classList.add('is-due'); };
function leaveNow() { const w = $('.cards,.stash,.strip__in', panel), l = [...(w || panel).children]; if (l.length) { leave(l, panel.classList.contains('is-due') ? 0.6 : 1); touched(w || panel); } }
function turnTo() { if (!dueTurn || !run) return; dueTurn = null; if (screen !== 'run') return; leaveDue(); head(); panelSoon(); step('hud', patchHud); stripSoon(); barSoon(); overSoon(); if (gShown === run.s.gold) renderPurse(); calm(); }
/** Vàng tới túi: số nhảy, túi nảy, số cộng nổi lên. */
function purseIn(n) { renderPurse(); const P = box('#purse'); float('+' + n, [P.left + P.width / 2, P.top - 4]); glow(P); }
function glow(r) { if (opts.reduce || !r.width) return; const e = document.createElement('i'), m = Math.max(18, r.width * 0.3); e.className = 'mo-glow'; e.style.cssText = `left:${r.left - m}px;top:${r.top - m}px;width:${r.width + m * 2}px;height:${r.height + m * 2}px`; $('#sky').append(e); e.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none', offset: 0.25 }, { opacity: 0, transform: 'scale(1.1)' }], { duration: 420 }).onfinish = () => e.remove(); }
let undoT; function dropUndo() { undo = null; if (undoEl) undoEl.hidden = true; clearTimeout(undoT); }
/** Chạm tiếp khi màn còn đang diễn: làm nốt ngay. Màn kế đang chờ thì cú chạm đó chỉ để qua màn, không bấm nhầm thứ vừa hiện ra. */
addEventListener('pointerdown', (e) => { const t = e.target.closest?.('button,.card,.tile'); t?.classList.add('is-press'); unlock(); if (screen !== 'run' || !run) return; if (dueTurn) { skipTap = e.timeStamp; landAll(true); landAll(true); turnTo(); } else landAll(false); flushSteps(); if (panelDue) patchPanel(); }, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { unlock(); /* cảm ứng: trình duyệt chỉ cho kêu từ lúc nhấc ngón */ for (const e of $$('.is-press')) e.classList.remove('is-press'); }, true);
/** Lệnh không làm được: nói lý do, thiếu vàng thì rung túi. */
function refuse(why, poor) { play('ui_error'); toast(why, true); if (poor) purse.animate([{ translate: 0 }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '-4px 0' }, { translate: 0 }], { duration: 300 }); }
const sellIt = (uid, from, g) => { const back = run.snap(), it = owned(uid)?.it; return act(run.sell(uid), { from: from || cardEl(uid)?.getBoundingClientRect(), g, uid, it, back }); };
const held = (it) => { const t = document.createElement('template'); t.innerHTML = card(it, {}); return t.content.firstElementChild; };

// ───────────── Tờ chi tiết
let sheetAt = 0, sheetBack = '';
/** Hộp xem mở ngay cạnh thứ vừa chạm, không đè lên nó và không nằm dưới ngón tay. */
let anchor0 = null;
function openSheet(html, at, from) {
  clearTimeout(sheetT); sheetBack = from && sheetOn() ? sheet.firstElementChild.outerHTML : ''; if (at && !at.closest('#sheet')) anchor0 = at; hideHand();
  html = mon(html); sheet.innerHTML = html + (sheetBack ? `<button class="sheet__x sheet__b" data-m="prev" aria-label="Quay lại">${ICON.back}</button>` : '') + (/class="dh__i"/.test(html) ? '' : `<button class="sheet__x" data-m="sheet" aria-label="Đóng">${ICON.x}</button>`); sheet.className = 'on'; if (toastEl.classList.contains('bad')) toastEl.className = ''; slim(); putSheet(); placeToast(); rest('cam', camSpot, 0); sheetAt = performance.now(); play('ui_click');
}
/** Giữ hộp xem dưới trần chữ: món nhiều chữ thì bỏ tên dưới hình trước, rồi gấp bớt dòng của các bậc thấp (chạm dấu ba chấm hoặc nút i để đọc đủ). */
const wordsIn = (e, terse) => { let n = 0; const w = document.createTreeWalker(e, 4); while (w.nextNode()) { const t = w.currentNode; if (terse && t.parentNode.tagName === 'SMALL') continue; n += (t.textContent.match(/[\p{L}\p{N}%,×+−-]+/gu) || []).filter((x) => /\p{L}/u.test(x) && !/\p{N}/u.test(x)).length; } return n; }; // đếm trên nút chữ: hộp đang hiện dần nên innerText còn rỗng
function foldTier(b) { // gấp dòng của bậc thấp nhất còn hiện vào nút "Thêm N khả năng"
  const x = $('.tl li:not(.tl__m)', b); if (!x) return false; const ul = x.parentNode; let m = $('.tl__m button', ul); if (!m) { ul.insertAdjacentHTML('beforeend', '<li class="tl__m"><button data-more="1"></button></li>'); m = $('.tl__m button', ul); } m.dataset.n = +(m.dataset.n || 0) + 1; m.textContent = `Thêm ${m.dataset.n} khả năng`; x.remove(); return true;
}
/** Tối đa ba câu một hộp, và cả hộp không quá 26 chữ: dư thì gấp khả năng của bậc thấp lại, vì bậc cao mới là thứ vừa có thêm. */
function slim() {
  const b = $('.brief', sheet), d = sheet.firstElementChild; if (!b || d.classList.contains('is-full')) return; const q = !app.dataset.pick && $('.quest', sheet), max = 18 - (q ? wordsIn(q) : 0), li = () => $$('.tl li:not(.tl__m)', b).length; while ((li() > 2 || (li() > 0 && wordsIn(b) > max)) && foldTier(b));
}
function putSheet() {
  const a = anchor0?.isConnected ? anchor0.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0, height: 0 }, W = innerWidth, H = innerHeight, m = 8, S = sheet.style, first = sheet.firstElementChild; first.classList.remove('tight', 'lean', 'bare'); S.width = S.minHeight = '';
  const dock = anchor0?.isConnected && anchor0.closest('#panel,#strip'), H1 = anchor0?.isConnected && anchor0.closest('#work') ? $('#strip').getBoundingClientRect().top : H; // chạm thẻ: hộp nằm trên cột con quay, hai hàng vẫn thấy hết để còn thả; chạm khe thân: hộp chỉ đè hàng trên
  const land = W > H, low = a.top > H * 0.78, wide = () => sheet.offsetWidth, fitDb = () => { const d = $('.db', sheet), b = d && $('.brief', d); if (!b || first.classList.contains('is-full') || d.scrollHeight <= d.clientHeight + 2) return; first.classList.add('tight'); if (d.scrollHeight > d.clientHeight + 2) $('.gloss', b)?.remove(); /* chật thì bỏ lời giải nghĩa trước, chạm vào từ có màu vẫn đọc được */ while (d.scrollHeight > d.clientHeight + 2 && foldTier(b)); if (d.scrollHeight > d.clientHeight + 2) first.classList.add('lean'); if (d.scrollHeight > d.clientHeight + 2) first.classList.add('bare'); }; // vẫn chật thì cất cả mẩu tin phụ, nút i mở ra đủ
  const room = Math.floor(Math.max(W - a.right, a.left)) - m * 2, U = parseFloat(getComputedStyle(document.documentElement).fontSize); if (land && !low && room < wide() && room >= 16 * U) S.width = room + 'px'; // màn hẹp: hộp tự thu bề ngang để vẫn nằm cạnh thẻ
  document.documentElement.classList.remove('box-up'); sheet.classList.toggle('is-dock', !!dock);
  if (dock) { const R = $('#work').getBoundingClientRect(); S.width = Math.floor(R.width) - 4 + 'px'; S.maxHeight = R.bottom - m + 'px'; fitDb(); S.minHeight = ''; const h = sheet.offsetHeight, over = h > R.height; S.left = Math.ceil(R.left) + 2 + 'px'; if (over) S.minHeight = R.bottom - 4 + 'px'; /* hộp cao thì phủ trọn cả bảng ngày, không cắt ngang nó */ S.top = over ? '4px' : R.top + (R.height - h) / 2 + 'px'; if (parseFloat(S.top) < 44) document.documentElement.classList.add('box-up'); /* hộp cao chạm nút báo lỗi của hub thì tạm giấu nút đó */ }
  else if (land && !low && room >= wide()) { S.maxHeight = H1 - m * 2 + 'px'; fitDb(); const w = wide(), h = sheet.offsetHeight, right = W - a.right >= w + m * 2 && (a.left + a.width / 2 < W * 0.5 || a.left < w + m * 2); S.left = (right ? a.right + m : a.left - m - w) + 'px'; S.top = Math.max(m, Math.min(H1 - h - m, a.top + a.height / 2 - h / 2)) + 'px'; }
  else { const up = a.top - m * 2, dn = H - a.bottom - m * 2, above = up >= dn || up > H * 0.4; S.maxHeight = Math.max(above ? up : dn, 120) + 'px'; fitDb(); const w = wide(), h = sheet.offsetHeight; S.left = Math.max(m, Math.min(W - w - m, a.left + a.width / 2 - w / 2)) + 'px'; S.top = (above ? Math.max(m, a.top - m - h) : a.bottom + m) + 'px'; }
}
/** Đang chọn món nào: đánh dấu nó, món kề, cung đối diện, món sẽ ghép, và số vàng sẽ còn. */
function unselect() { if (!sel) return; sel = null; markSel(); purseSay(); }
function markSel() {
  requestAnimationFrame(pedShow); // dựng hình bậc kế tốn hơn 80 ms trên máy yếu: để sau, kẻo cú click tới trễ đóng luôn hộp vừa mở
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
  const hot = !picking && run.canTemper(it) && run.s.gold >= run.temperCost(it); if (hot) a = `<button class="btn btn--temper" data-do="temper" data-v="${uid}">Tôi luyện<span>${icon('atk')}+12%</span>${cost(run.temperCost(it))}</button>` + a;
  let tw = ''; if (!picking && p.slot === 'ring') tw = `<button class="btn ${it.mod === -1 ? 'on' : ''}" data-do="drill" data-v="${uid}">Khoan lỗ<small>${it.mod === -1 ? 'gỡ ra' : 'nhẹ 40% ' + cost(2)}</small></button><button class="btn ${it.mod === 1 ? 'on' : ''}" data-do="lead" data-v="${uid}">Đắp chì<small>${it.mod === 1 ? 'gỡ ra' : 'nặng 60% ' + cost(2)}</small></button>${run.canTemper(it) && !hot ? `<button class="btn" data-do="temper" data-v="${uid}" ${run.s.gold < run.temperCost(it) ? 'disabled' : ''}>Tôi luyện<small>mạnh 12% ${cost(run.temperCost(it))}</small></button>` : ''}`;
  openSheet(detail(it, { actions: a, own: true, tweak: tw, up, lead: ph === 'charm' && can ? `<p class="stick">${mark(charmText(charmPick, p.size, it.tier).split('. ')[0].replace(/\.$/, ''))}.</p>` : '', facts: (p.slot === 'bag' ? fact('Để trong rương là chạy', 'Món này không lắp lên con quay. Để trong rương là có tác dụng.') + (run.bagLock > 1 ? fact(`Khoá ×${String(run.bagLock).replace('.', ',')}`, `Bạn đang cấp ${run.s.level}: khoá món này cho được nhân ${String(run.bagLock).replace('.', ',')}.`) : '') : loc.zone === 'bench' ? newFacts(it) : comboFacts(it)) }), at);
}
const DO = {
  temper: (v) => act(run.temper(v)), drill: (v) => act(run.tune(v, -1)), lead: (v) => act(run.tune(v, 1)),
  stick: (v) => act(run.pick({ uid: v, charm: charmPick })),
  pick: (v) => act(run.pick(v)), sell: (v) => sellIt(v), store: (v) => { const it = owned(v)?.it; return act(run.move(v, { zone: 'bench' }), { uid: v, it }); },
  equip: (v) => { const { it } = owned(v), z = PART[it.id].slot, x = { uid: v, it }; if (z !== 'ring') return act(run.move(v, { zone: z }), x); const a = run.freeAt(it); if (a >= 0) return act(run.move(v, { zone: 'ring', at: a }), x); holdIt({ from: 'own', uid: v, it }); },
  buy: (v) => { const x = run.s.phase.stock[v], el = $(`#panel [data-stock="${v}"]`); return act(run.buy(v), { el, uid: x.it.uid, it: x.it }); }, take: (v) => { const it = run.s.phase.opts[v], el = $(`#panel [data-loot="${v}"]`); return act(run.pick(v), { el, uid: it.uid, it }); },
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
function toStash(on) { stashOn = on; patchPanel(); $('#chest').classList.toggle('on', on); touched($('#chest')); }
/** Đang chọn chỗ bằng cách chạm: mọi việc kéo làm được thì chạm cũng làm được. */
function holdIt(d) { closeSheet(); hold = d; app.classList.add('is-hold'); app.classList.toggle('is-inlay', PART[d.it.id].size === 1); toast('Chọn cung muốn đặt'); }
function endHold() { hold = null; app.classList.remove('is-hold', 'is-inlay'); }
function place(d, loc) { endHold(); const from = d.el?.getBoundingClientRect(); return act(commit(run, d, loc), { from, uid: d.it.uid, it: d.it, el: d.el }); }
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
  const old = SLOTS.includes(p.slot) && q.s[p.slot]?.uid === d.it.uid && run.s[p.slot]; if (old && q.s.bench.some((x) => x.uid === old.uid)) return { fact: fact(`<img src="${thumb(old)}" alt="">về rương`, `Lắp món mới, ${nameOf(old.id, old.tier)} về rương.`, 'fact--kb') };
  return q.s.bench.some((x) => x.uid === d.it.uid) ? { chest: 1, fact: fact(p.slot === 'ring' ? 'Vòng hết chỗ' : 'Chỗ lắp đã đầy', p.slot === 'ring' ? 'Vòng không đủ cung trống liền nhau nên món này vào rương.' : 'Món đang lắp có bậc cao hơn hoặc bằng, nên món này vào rương.', 'dn') } : {};
}
/** Hộp xem hiện ngay ở khung sau cú chạm; ảnh món nào chưa có (món nó sẽ hoá thành, quà của nhiệm vụ) thì tới sau. */
function select(d) { lazily(sheet, () => select1(d)); }
function select1(d) {
  const go = d.from === 'own' ? {} : landing(d), buyT = (x) => { const poor = x.cost > run.s.gold; return go.full && !poor ? `<button class="btn is-off" data-do="buy" data-v="${d.i}">Rương đầy</button>` : poor ? `<button class="btn is-off" data-do="buy" data-v="${d.i}">Thiếu ${x.cost - run.s.gold} vàng</button>` : `<button class="btn btn--go" data-do="buy" data-v="${d.i}">Mua ${ICON.gold}${x.cost}${go.chest ? '<small>vào rương</small>' : ''}</button>`; }, h = run.heir(d.it), up = d.from !== 'own' && h && h.it.tier < d.it.tier + 1 ? h.it : null, HB = (k) => (PART[d.it.id].slot === 'ring' && !h ? `<button class="btn" data-do="${k}" data-v="${d.i}">Chọn chỗ</button>` : '');
  if (d.from === 'stock') { const x = run.s.phase.stock[d.i]; openSheet(detail(up || d.it, { up: up ? (up.tier === d.it.tier ? up.tier + 1 : d.it.tier) : null, facts: (go.fact || '') + newFacts(d.it), actions: HB('holdstock') + buyT(x) }), d.el); }
  else if (d.from === 'loot') openSheet(detail(up || d.it, { up: up ? (up.tier === d.it.tier ? up.tier + 1 : d.it.tier) : null, facts: (go.fact || '') + newFacts(d.it), actions: HB('holdloot') + (go.full ? `<button class="btn is-off" data-do="take" data-v="${d.i}">Rương đầy</button>` : `<button class="btn btn--go" data-do="take" data-v="${d.i}">Lấy${go.chest ? '<small>vào rương</small>' : ''}</button>`) }), d.el);
  else sheetOwned(d.uid, d.el);
  sel = d; markSel(); if (d.from === 'stock') purseSay(run.s.gold - run.s.phase.stock[d.i].cost);
}
hands = makeHands({
  app, run: () => run, can: () => screen === 'run' && run && !busy && modal.hidden && !upright(), lane, commit, held, stash: toStash, stashOn: () => stashOn, anchor: (i) => shop.anchor('ring', i),
  what(e) {
    unlock(); if (e.timeStamp === skipTap) return null; const quickNew = e.timeStamp - downAt < 350; downAt = e.timeStamp; /* giờ của ngón tay, không phải giờ máy chạy tới đây: khung chậm cũng không làm hụt nhịp chạm hai lần */ if (quickNew && phaseAt >= 0 && downAt - phaseAt < 700) return null; // chạm nhanh lần hai rơi sang màn vừa mở: bỏ qua
    let t = e.target.closest('[data-stock],[data-loot],[data-uid]'); if (!t && !peek && e.target.closest('#work') && !(sheetOn() && PICKS.includes(run.s.phase.kind))) { const R = over3d.getBoundingClientRect(); let b = null; for (const r of run.s.ring) { const p = shop.anchor('ring', r.at, PART[r.id].size), k = Math.hypot(p.x + R.left - e.clientX, p.y + R.top - e.clientY); if (k < 56 && (!b || k < b.k)) b = { k, uid: r.uid }; } t = b && $(`#strip .card[data-uid="${b.uid}"]:not(.stub)`); }
    if (!t) return null; if (t.dataset.stock != null) { const i = +t.dataset.stock, x = run.s.phase.stock?.[i]; return x && !x.sold ? { from: 'stock', i, it: x.it, uid: x.it.uid, el: t } : null; } if (t.dataset.loot != null) { const i = +t.dataset.loot, it = run.s.phase.opts[i]; return { from: 'loot', i, it, uid: it.uid, el: t }; }
    const f = owned(+t.dataset.uid); return f ? { from: 'own', uid: f.it.uid, it: f.it, el: $(`#strip [data-uid="${f.it.uid}"]:not(.stub)`) || t } : null;
  },
  start(d) { closeSheet(); if (peek) { peek = false; topSoon(); step('over', patchOver); const b = $('[data-a=peek]'); if (b) { b.textContent = 'Xem địch'; touched(b); } } /* cầm món lên thì phải thấy con quay của mình để thả */ hideHand(); endHold(); undoEl.hidden = true; sel = { ...d }; markSel(); sel = null; $('.lane--sell span').textContent = d.from === 'own' ? (sellOf(d.it) ? `+${sellOf(d.it)}` : 'Món gốc không bán được') : ''; $('.lane--pick b').textContent = { upgrade: 'Thả vào đây để nâng bậc', transmute: 'Thả vào đây để đổi món', charm: `Thả vào đây để dán ${CHARMS[charmPick]?.name || 'bùa'}` }[run.s.phase.kind] || ''; play('ui_click'); },
  /** Lời báo đi theo thẻ, nằm trên đầu thẻ để ngón tay không che. */
  hint(d, t) {
    let e = $('.held__t', d.g); if (!e) { e = document.createElement('span'); e.className = 'held__t'; d.g.append(e); } const nm = (x) => nameOf(x.id, x.tier), out = t?.ok ? t.moves.filter((m) => m.out).map((m) => nm(m.it)) : [], size = (id) => PART[id].size; let x = '';
    if (t && !t.ok) x = t.poor ? t.why : t.why?.length < 34 ? t.why.replace(/\.$/, '') : t.full ? 'Rương đầy' : 'Không đặt được'; else if (t?.loc.zone === 'sell') x = `Bán +${sellOf(d.it)}`; else if (t?.loc.zone === 'pick') x = { upgrade: 'Nâng bậc', transmute: 'Đổi món', charm: 'Dán bùa' }[run.s.phase.kind]; else if (t?.merged) x = `Lên bậc ${TIERS[t.merged.tier]}`; else if (t?.inlay) x = 'Khảm vào'; else if (t?.chest || t?.loc.zone === 'bench') x = 'Cất vào rương';
    else if (t) { const a = activeCombos(run.s.ring, size).map((k) => k.name), b = activeCombos(t.s.ring, size).map((k) => k.name), won = b.filter((n) => !a.includes(n)), lost = a.filter((n) => !b.includes(n)); x = [out.length && `${out.join(', ')} về rương`, won.length && `Sáng ${won.join(', ')}`, lost.length && `Mất ${lost.join(', ')}`].filter(Boolean).join('. '); }
    e.textContent = x; e.className = 'held__t' + (x ? ' on' : '') + (t && !t.ok ? ' bad' : t?.loc?.zone === 'sell' ? ' gold' : out.length ? ' warn' : ''); if (d.from === 'stock') purseSay(t && !t.ok && !t.poor ? null : run.s.gold - run.s.phase.stock[d.i].cost); else if (t?.loc?.zone === 'sell' && t.ok) purseSay(t.s.gold); else purseSay();
    if (t?.ok && ['ring', 'disk', 'joint', 'tip'].includes(t.loc.zone)) renderShape(t.s); else app.dataset.shape = ''; bubble(1);
  },
  clear() { markSel(); purseSay(); app.dataset.shape = ''; }, refuse: (d, why, poor) => refuse(why, poor),
  tap(d, e) { tapCard(d, e); },
  drop(d, loc, from, g) { const back = loc.zone === 'sell' ? run.snap() : null; return act(commit(run, d, loc), { from, g, uid: d.uid, it: d.it, el: d.el, back }); }, slide: () => play('f_paper', { vol: 0.28, rate: 1.45 }), homed: () => play('ui_snap', { vol: 0.45, rate: 0.85 }),
});
/** Lời báo trên thẻ đang cầm luôn nằm trọn trong màn: ô đích không đổi thì hands không gọi hint lại, nên phải canh theo từng nhịp rê. */
let bub = null; function bubble(fresh) {
  const e = $('.held__t.on'), n = e?.parentNode; if (!e) return void (bub = null); if (fresh || bub?.e !== e) bub = { e, w: e.offsetWidth, h: e.offsetHeight, nw: n.offsetWidth, ml: '', low: null }; // cỡ chỉ đọc khi chữ đổi, rê thì chỉ tính
  const [x, y] = (n.style.transform.match(/-?[\d.]+(?=px)/g) || [0, 0]).map(Number), { w, h, nw } = bub, cx = x + nw / 2, ml = Math.round(Math.max(8 + w / 2 - cx, Math.min(0, vp.w - 8 - w / 2 - cx))) + 'px', low = y - h - 6 < 6 ? Math.round(6 - y) + 'px' : ''; if (ml !== bub.ml) e.style.marginLeft = bub.ml = ml; if (low !== bub.low) { bub.low = low; e.style.bottom = low ? 'auto' : ''; e.style.top = low; }
}
addEventListener('pointermove', () => { if (hands.on) bubble(); });
// Chuột: rê vào thì xem, bấm phải thì bán (có hoàn tác).
let hovT, moved = 0; addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) moved = e.timeStamp; }, true);
app.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || e.timeStamp - moved > 80 || screen !== 'run' || sel || hands.on || hold || busy) return; clearTimeout(hovT); const t = e.target.closest('#panel .card,#strip .card,.bodychip'); if (!t) { if (sheet.className && sheet.dataset.hover) closeSheet(); return; } hovT = setTimeout(() => { if (sel || hands.on || !t.isConnected || !sheet.dataset.hover && sheetOn()) return; const d = t.dataset; if (d.info) openSheet(detail({ id: d.info, tier: +d.tier }), t); else if (d.stock != null || d.loot != null || d.uid) { const it = d.stock != null ? run.s.phase.stock[d.stock]?.it : d.loot != null ? run.s.phase.opts[d.loot] : owned(+d.uid)?.it; if (!it || (d.uid && PICKS.includes(run.s.phase.kind) && !fits1(it))) return; openSheet(detail(it, { facts: d.uid ? comboFacts(it) : newFacts(it), own: !!d.uid }), t); } sheet.dataset.hover = 1; }, 260); });
addEventListener('contextmenu', (e) => { const t = e.target.closest('#run .card,#run .bodychip'); if (!t) return; e.preventDefault(); if (e.pointerType !== 'mouse' || !t.dataset.uid || screen !== 'run' || busy || PICKS.includes(run.s.phase.kind)) return; sellIt(+t.dataset.uid); });

// ───────────── Màn ngang: chạm bất kỳ đâu là ẩn thanh trình duyệt và khoá ngang; lỡ thoát ra thì cú chạm sau ẩn lại. Thanh địa chỉ của Chrome ăn mất gần 90 px, OPPO A15s chỉ còn cao 272.
// Game chỉ có màn ngang: máy đang dọc thì chỉ hiện màn nhắc xoay (css), xoay lại là tự tắt.
const rot = $('#rotate'), upright = () => vp.h > vp.w;
async function sideways() {
  if (!matchMedia('(pointer: coarse)').matches) return; let top = window; try { if (window.parent !== window && window.parent.document) top = window.parent; } catch { /* trang nhúng khác nguồn */ }
  try { const d = document.documentElement; if (!document.fullscreenElement && !top.document.fullscreenElement) await d.requestFullscreen?.({ navigationUI: 'hide' }); await screen0.orientation.lock('landscape'); } catch { if (!document.fullscreenElement) barTries++; /* máy không cho: thử ba lần rồi thôi */ }
}
let barTries = 0; addEventListener('pointerup', (e) => { if (e.isTrusted && e.pointerType !== 'mouse' && !document.fullscreenElement && barTries < 3) sideways(); }, true);
rot.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-r]')) play('ui_click'); });

// ───────────── Bấm
document.addEventListener('click', async (e) => {
  const q = (n) => e.target.closest(`[data-${n}]`)?.dataset[n], tEl = e.target.closest('button'); if (tEl?.disabled) return; let v; if (screen === 'run' && skipTap >= 0 && downAt === skipTap) return;
  if (e.isTrusted && e.timeStamp < sheetAt && e.target.closest('#sheet')) return; // cú chạm này xảy ra trước khi hộp mở ra ngay dưới ngón tay: không phải bấm vào hộp
  if ((v = q('t'))) { play('ui_click'); if (v === 'league') begin(); else if (v === 'continue') { run = loadRun(); lastPhase = ''; go('run'); layout(); render(); } else if (v === 'new') { const r = loadRun(); if (r && r.s.phase.kind !== 'over' && r.s.day > 1) openModal(`<h2>Bỏ lượt đang chơi?</h2><p>${BEASTS[r.s.beast].name} đang ở ngày ${r.s.day}, thắng ${r.s.wins} trận. Chơi lượt mới là mất lượt này.</p><div class="row"><button class="btn" data-m="close">Giữ lại</button><button class="btn btn--bad" data-m="fresh">Chơi lượt mới</button></div>`); else showBeasts(); } else if (v === 'codex') showCodex(); else if (v === 'book') { closeModal(); showBook(); } else if (v === 'pro') { go('pro'); lazily($('#pro'), () => showPro($('#pro'))); } else if (v === 'settings') settings(); else if (v === 'back') { if (bookFrom === 'run' && run) { go('run'); layout(); render(); } else showTitle(); } else if (v === 'title') showTitle(); return; }
  if ((v = q('rv'))) { play('ui_click'); e.target.closest('.recap').dataset.v = v; return; }
  if (q('rep')) { play('ui_click'); const b0 = e.target.closest('.modal__box'); tEl.textContent = b0.classList.toggle('is-full') ? 'Thu gọn' : 'Chi tiết'; camClear(); return; }
  if ((v = q('m'))) { play('ui_click'); if (v === 'sheet') closeSheet(); else if (v === 'prev') openSheet(sheetBack, sheet.dataset.side); else if (v !== 'after') { closeModal(); if (v === 'fresh') showBeasts(); } return; } // 'after': bảng kết quả tự tan ra khi xưởng đã dựng xong phía sau, xem curtain()
  if (screen === 'pro' && modal.hidden && proClick(e, $('#pro'), watchPro)) return play('ui_click');
  if ((v = q('ladder'))) { play('ui_click'); return showLadder(v); }
  if ((v = q('b'))) { play('ui_click'); closeModal(); return showBeasts(v); }
  if ((v = q('start'))) { play('ui_levelup'); run = fresh?.s.beast === v ? fresh : Run.create(v); fresh = null; clearTimeout(preT); lastPhase = ''; meta.runs++; meta.last = v; saveMeta(); go('run'); layout(); render(); shop.k = 0; shop.whirl(34); return; }
  if ((v = q('cs'))) { play('ui_click'); return showCodex(v, +q('ct')); }
  if ((v = q('set'))) { if (v === 'sfx' || v === 'music') setPref(v, !soundPref[v]); else if (v === 'reduce') { opts.reduce = !opts.reduce; localStorage.setItem('conquay.reduce', opts.reduce ? 1 : 0); reduce.on = opts.reduce; viewP?.then((x) => { x.reduce = x.post.reduce = opts.reduce; if (x.fx) x.fx.reduce = opts.reduce; }); } else if (v === 'quality') { const l = ['auto', 'low', 'mid', 'high']; opts.quality = l[(l.indexOf(opts.quality) + 1) % 4]; localStorage.setItem('conquay.quality', opts.quality); resetView(); } else if (v === 'ult') setAutoUlt(!autoUlt()); else if (v === 'all') { openAll(meta); saveMeta(); if (run?.s.lg) { localStorage.removeItem(KEY); run = null; } closeModal(); first.quit(); return showTitle(); } else if (v === 'quit') { closeModal(); if (journey) return void journey.quit(); first.quit(); return showTitle(); } else if (v.startsWith('lang:')) { window.CQLANG?.set(v.slice(5)); return; } play('ui_click'); return settings(); }
  if ((v = q('do'))) return DO[v](+q('v'));
  const sd = tEl || e.target, card0 = e.target.closest('.detail'); if (e.target.closest('.is-held')) return;
  if (q('more')) { play('ui_click'); tEl.classList.toggle('on', card0.classList.toggle('is-full')); putSheet(); $('.db', card0).scrollTop = 0; return; }
  if ((v = q('trinfo'))) return openSheet(note(trName(v), `<p class="el-${TRAINING[v.split('@')[0]].el}">${mark(trText(v))}</p>${terms(trText(v), 9)}`, 'Bí kíp, có tác dụng tới hết lượt'), sd, e.target.closest('#sheet'));
  if (card0 && !e.target.closest('button')) { const x = e.target.closest('[data-exp]')?.dataset.exp, one = q('ic'), row = e.target.closest('.bl'), say = x ? esc(x) : one ? explain(one) : row ? [...new Set($$('[data-ic]', row).map((n) => n.dataset.ic))].slice(0, 3).map(explain).join('<br>') : ''; const o = $('.say', card0); if (o) { o.innerHTML = say; o.classList.toggle('on', !!say); clearTimeout(o.t); if (say) { play('ui_click'); o.t = setTimeout(() => o.classList.remove('on'), 4500); } } if (say) return; }
  if ((v = q('info'))) { const tier = +(q('tier') || 0); return openSheet(detail({ id: v, tier }), sd, e.target.closest('#sheet')); }
  if ((v = q('tip'))) return openSheet(tipSheet(v, tEl.dataset.v), sd);
  if (screen !== 'run' || !run || busy) return;
  if (hold) { const c = q('cell'), hd = hold; if (c != null) return place(hd, { zone: 'ring', at: Math.min(+c, run.open < 6 ? Math.max(0, run.open - PART[hd.it.id].size) : 5) }); if (e.target.closest('#chest')) return place(hd, { zone: 'bench' }); if (performance.now() - lastTap.t > 60) endHold(); }
  if (!hold && (v = q('cell')) != null && +v >= run.open && !e.target.closest('.card')) { if (lim()) return; play('ui_error'); closeSheet(); return toast(`Cung này mở ở cấp ${OPEN_AT[v]}. Bạn đang cấp ${run.s.level}.`); }
  if (sel && !PICKS.includes(run.s.phase.kind) && (v = q('cell')) != null && !e.target.closest('.card') && PART[sel.it.id].slot === 'ring' && +v < run.open) { const d = sel; return place(d, { zone: 'ring', at: Math.min(+v, run.open < 6 ? Math.max(0, run.open - PART[d.it.id].size) : 5) }); }
  if (downAt - phaseAt > 0 && downAt - phaseAt < 350 && phaseAt > 0 && e.isTrusted && e.target.closest('.tile')) return; // chạm nhanh lần hai rơi trúng ô của màn mới
  if ((v = q('charm'))) { charmPick = v; closeSheet(); render(); return openSheet(peekBox(CHARMS[v].name, `<p>${mark(charmText(v, 1, 0))}</p>`, `<p>Số ghi trên là khi dán lên món 1 cung bậc Đồng. ${mark(charmText(v, 1, 0))}</p><p>Món càng to, bậc càng cao thì bùa càng mạnh. Dán lá mới thì thay lá cũ.</p>`, ''), $(`[data-charm="${v}"]`)); }
  for (const k of ['choose', 'gift', 'ev', 'tr', 'rival', 'lv', 'goal']) if ((v = q(k)) != null) { const go2 = e.target.closest('[data-go]') || tEl.classList.contains('armed'); if (go2 && k === 'ev') { const x = ENC[run.s.phase.id].options(run)[+v], u = upsOf(x, +v); if (u && !u.length) return refuse('Không món nào nâng được.'); if (run.s.phase.id === 'vong-quay') { closeSheet(); return spinWheel(() => act(run.pickEvent(+v))); } } if (go2) { if (/gift|lv|goal/.test(k)) play('ui_buy'); else play('ui_click'); return act({ choose: () => run.choose(+v), gift: () => run.takeGift(+v), ev: () => run.pickEvent(+v), tr: () => run.pick(+v), rival: () => run.chooseRival(+v), lv: () => run.claimLevel(+v), goal: () => run.pickGoal(+v) }[k]()); } openSheet(k === 'rival' ? foeSheet(+v) : tileSheet(k, +v), tEl); for (const x of $$('.tile.armed')) x.classList.remove('armed'); tEl.classList.add('armed'); const o = k === 'ev' && ENC[run.s.phase.id].options(run)[+v]; purseSay(o?.cost ? run.s.gold - o.cost : null); return; }
  if ((v = q('duel'))) { play('ui_click'); return act(run.chooseRival(+v)); }
  if ((v = q('st'))) { stance = v; play('ui_click'); return render(); }
  if ((v = q('a'))) { if (v === 'stash') { if (hands.on) return; closeSheet(); play('ui_click'); toStash(!stashOn); if (app.dataset.pick) render(); } else if (v === 'reroll') act(run.reroll()); else if (v === 'leave') { play('ui_click'); act(run.leave()); } else if (v === 'skip') act(run.pick(-1)); else if (v === 'peek') { peek = !peek; play('ui_click'); render(); } else if (v === 'fight') startFight(); return; }
  if (sheet.classList.contains('on') && e.timeStamp - sheetAt > 80 && !e.target.closest('#sheet')) closeSheet(); // giờ của ngón tay: máy yếu mở hộp mất hơn 80 ms thì chính cú chạm mở hộp không được đóng nó
});
undoEl.addEventListener('click', (e) => { e.stopPropagation(); if (!undo || busy) return; run.s = undo; run.log.length = 0; act({ ok: true }); play('ui_reroll'); });
/** Hộp xem của một lựa chọn: hình và số, nút làm; câu đầy đủ sau nút i. */
function stopMore(id, i) { // hộp của nơi ghé: phải thêm được điều thẻ chưa nói. Sạp thì bày mấy món, giá bao nhiêu (đúng hàng sẽ thấy); sự kiện thì từng lựa chọn được gì
  const e = ENC[id]; if (e.kind === 'shop') { const st = run.dry((r) => r.choose(i)).s.phase.stock || [], c = st.map((x) => x.cost), a = Math.min(...c), b = Math.max(...c), n = c.filter((x) => x <= run.s.gold).length; return `<p>Bày ${st.length} món, ${a === b ? `giá ${a}` : `giá từ ${a} đến ${b}`} vàng. ${n ? `Bạn mua nổi ${n} món.` : 'Bạn chưa đủ vàng.'}</p>`; }
  return `<ul class="opts">${optsOf(e).slice(0, 4).map((x, j) => `<li>${e.altar && !j ? charmShort(e.altar) : optBits(x)}${x.cost ? `<span class="cost">${ICON.gold}${x.cost}</span>` : ''}</li>`).join('')}</ul>`;
}
function tileSheet(k, i) {
  const ph = run.s.phase, B = (t, off) => `<button class="btn ${off ? 'is-off' : 'btn--go'}" data-go="1" data-${k}="${i}">${t}</button>`, T = (x) => terms(x.replace(/<[^>]+>/g, ''), 2);
  if (k === 'lv' || k === 'goal') return rewardSheet(ph.opts[i], ph, B);
  if (k === 'choose') { const e = ENC[ph.opts[i]], o = optsOf(e); return peekBox(e.name, stopMore(ph.opts[i], +i), `<p>${goods(e)}</p>${o.map((x) => `<p><b>${x.name}.</b> ${mark(x.text)}${x.cost ? ` Giá ${x.cost} vàng.` : ''}</p>`).join('')}`, B('Ghé'), art(e.art)); }
  if (k === 'tr') { const x = ph.opts[i]; return peekBox(trName(x), trBrief(x, mark, true) + gloss(trSay(x)), `<p class="el-${trOfEl(x)}">${mark(trText(x))}</p>${T(trText(x))}<p>Có tác dụng tới hết lượt. Học lại bí kíp cũ thì lên bậc.</p>`, B('Học')); }
  if (k === 'ev') { const e = ENC[ph.id], o = optsOf(e)[i], poor = o.cost > run.s.gold, u = upsOf(o, i); if (u && !u.length) return peekBox(o.name, '<p>Không món nào nâng được</p>', `<p>${mark(o.text)}</p><p>Mọi món đã chạm bậc cao nhất của ngày hôm nay.</p>`, ''); return peekBox(o.name, optLine(o, haveNow(), thumb) + (u ? `<div class="ups">${u.slice(0, 6).map((y) => `<img class="t${y.tier}" src="${thumb(y)}" alt="${esc(nameOf(y.id, y.tier))}">`).join('')}</div>` : ''), `<p>${mark(o.text)}</p>${T(o.text)}`, B(poor ? `Thiếu ${o.cost - run.s.gold} vàng` : o.cost ? `Trả ${o.cost} vàng` : 'Chọn', poor)); }
  const g = ph.opts[i]; if (g.k === 'part') return detail(g.it, { facts: fact(`Kèm ${g.gold} vàng`, `Kèm ${g.gold} vàng.`), actions: B('Nhận') });
  return g.k === 'gold' ? peekBox('Túi vàng', `<p>Nhận ngay ${g.gold} vàng, và mỗi ngày thêm ${g.income} vàng tới hết lượt.</p>`, '', B('Nhận')) : peekBox('Bí kíp', `<p>Chọn 1 trong 3 bí kíp, nhận thêm ${g.gold} vàng. Bí kíp có tác dụng tới hết lượt.</p>`, '', B('Nhận'));
}
const trOfEl = (x) => TRAINING[x.split('@')[0]].el;
/** Tờ giải thích mở từ nhãn số: một tiêu đề, một câu trả lời, rồi mới tới chi tiết. */
const note = (t, h, meta = '') => `<div class="detail is-note"><header class="dh"><div><h3>${t}</h3>${meta ? `<p class="dh__meta">${meta}</p>` : ''}</div></header><div class="db">${h}</div><p class="say" role="status"></p></div>`;
addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.defaultPrevented) return; if (modal.hidden && screen === 'fight' && fight.m && fight.view?.phase === 'fight') { e.preventDefault(); return settings(); } if (hands.on) return hands.cancel(); if (hold) return endHold(); if (!modal.hidden) { e.preventDefault(); $('[data-m=close]', modal)?.click(); } else if (sheetOn()) closeSheet(); });
function tipSheet(k, x) {
  const s = run?.s, P = (...l) => l.map((x) => `<p>${x}</p>`).join('');
  if (k === 'beast') { const b = BEASTS[x]; return note(b.name, P(b.play)); }
  if (k === 'place') { const e = ENC[s.phase.id], o = optsOf(e); return note(e.name, `<p>${goods(e)}</p>${e.kind === 'shop' ? '' : o.map((q) => `<p><b>${q.name}.</b> ${q.text}</p>`).join('')}`, kindOf(e)); }
  if (k === 'pool') return note('Sạp riêng', P('Sạp thường chỉ bán món riêng của linh thú bạn chọn.', 'Món của linh thú khác chỉ có ở sạp Hàng lạ, sự kiện và quay dị.'));
  if (k === 'lock') return note(`Khoá ${realLock(run.spec())}`, P('Khoá là máu của con quay. Về 0 thì con quay bung ra và bạn thua.', 'Lên cấp, lắp món nặng hoặc món hệ Đất, Thép thì khoá dày hơn.'));
  if (k === 'day') return note(`Ngày ${s.day}`, `<ul class="days">${[['Ghé', 'stall'], ['Ghé', 'stall'], ['Quay dị', 'swords'], ['Ghé', 'stall'], ['Đấu', 'crown']].map(([t, i], n) => `<li class="${n === s.hour ? 'now' : n < s.hour ? 'past' : ''}">${ICON[i]}${t}</li>`).join('')}</ul><p><b>${ICON.win} Thắng ${s.wins} trên ${WIN_GOAL}.</b> Đủ ${WIN_GOAL} là vô địch.</p><p><b>${ICON.prestige} Uy tín ${s.prestige}.</b> Hôm nay thua thì mất ${s.day}. Hết uy tín là hết lượt.</p>`);
  if (k === 'foe') {
    const f = s.phase.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core], h = STANCES[run.habit], best = Object.values(STANCES).find((v) => v.beats === run.habit), rs = resonance(f).filter((x) => x.lv);
    return note(esc(f.name), `${r ? `<p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>` : `<p><b>${b.passiveName}.</b> ${fightLine('p', f.core)}</p><p><b>${low(b.ultName)}.</b> ${fightLine('u', f.core)}</p>`}${rs.map((x) => `<p class="el-${x.el}"><b style="color:var(--el)">Cộng hưởng ${elName(x.el)}.</b> ${RESO[x.el][x.lv > 1 ? 1 : 0]}.</p>`).join('')}
      <h4>Thế phóng</h4><p>Địch hay phóng <b>${h.name}</b>. Chọn <b>${best.name}</b> để được lợi một chút.</p><ul class="perks t2">${Object.values(STANCES).map((v) => `<li><b>${v.name}.</b> ${v.text}</li>`).join('')}</ul>
      <h4>Món địch đang lắp</h4><div class="rows">${f.ring.slice().sort((x, y) => x.at - y.at).map(itemRow).join('')}</div>`, s.phase.pvp ? `${b.name}, cấp ${f.level}. Thua mất ${s.day} uy tín` : 'Thua không mất uy tín');
  }
  if (k === 'gold') return note(`${s.gold} vàng`, P(`${s.income ? `Mỗi sáng nhận ${s.income} vàng. ` : ''}Vàng không tiêu thì để dành, không mất.`));
  if (k === 'build') { const b = run.build, own = new Set(run.all().map((x) => x.it.id)), L = (l) => `<div class="needs">${l.filter((i) => PART[i]).map((i) => `<button class="need ${own.has(i) ? 'ok' : ''}" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join('')}</div>`; return note(b.name, `<p>${b.text}</p><h4>Món chủ chốt</h4>${L(b.key)}<h4>Món đi kèm</h4>${L(b.plus)}`, `Thắng khi địch ${{ Bung: 'bung', Văng: 'văng khỏi sân', Cạn: 'cạn sức quay' }[b.win] || b.win}. Món viền xanh là bạn đã có.`); }
  if (k === 'combo') return note('Tuyệt kỹ đang sáng', activeCombos(s.ring, (id) => PART[id].size).map((c) => `<p><b>${c.name}.</b> ${mark(c.text)}</p>`).join(''), 'Có được nhờ đặt đúng hai món kề nhau');
  if (k === 'bal') return note(`Cân bằng ${Math.round((1 - imbalance(s.ring).k) * 100)}%`, P('Món nặng dồn một bên thì con quay lắc, mau cạn sức quay.', 'Muốn cân thì đặt món nặng đối diện nhau.'));
  const foe = peek && s.phase.foe, src = foe || s, f = figures(src, foe?.rival ? RIVAL[foe.rival].mass || 0 : 0), rs = resonance(foe || run.spec()).filter((r) => r.n >= 2);
  return note(`${BEASTS[src.core || s.beast]?.name || src.name}, dáng ${f.h.name}`, `${foe ? '' : `<p><b>Cấp ${s.level}.</b> Còn ${XP_PER_LEVEL - s.xp} kinh nghiệm nữa thì lên cấp.</p>`}<div class="figs">${f.v.map(([n, v]) => `<div class="fig" data-exp="${FIG[n]}">${n}<span class="meter"><i style="width:${v}%"></i></span><b>${v}</b></div>`).join('')}</div>
    ${rs.length ? `<h4>Cộng hưởng: nhiều món cùng hệ</h4>${rs.map((r) => { const at = r.n >= 5 ? 1 : 0, need = r.n >= 5 ? 0 : r.n >= 3 ? 5 : 3; return `<p class="el-${r.el}"><b style="color:var(--el)">${r.n} món ${elName(r.el)}.</b> ${r.n >= 3 ? RESO[r.el][at] + '. ' : ''}${need ? `<span class="muted">Đủ ${need} món: ${low1(RESO[r.el][need === 5 ? 1 : 0])}.</span>` : ''}</p>`; }).join('')}` : ''}
    ${s.training.length && !foe ? `<h4>Bí kíp đã học</h4>${s.training.map((t) => `<div class="trl"><b>${trName(t)}</b><div>${trBrief(t, mark)}</div><button class="back" data-trinfo="${t}" aria-label="Đọc kỹ ${esc(trName(t))}">${ICON.info}</button></div>`).join('')}` : ''}`, CLASS[f.h.cls].text);
}
const low1 = (t) => t[0].toLowerCase() + t.slice(1);

// ───────────── Trận đấu
/** Xem hai build tối đa đấu nhau, không ảnh hưởng lượt đang chơi. */
async function watchPro(a, b) {
  if (busy) return; busy = true; let pick = ''; if (lostGL) resetView();
  try {
    const scene = versus.show(a, b, [realLock(a), realLock(b)]); await scene.cover; go('fight'); const res = await fight.run({ me: a, foe: b, seed: (Math.random() * 1e9) | 0, arena: ['temple', 'market', 'toyshop'][(Math.random() * 3) | 0], watch: 1, scene, onStart: camSpot }), w = res.win ? b : a, l = res.win ? a : b;
    play('victory', { vary: 0 });
    openModal(resultBox({ cls: 'win', title: `${esc(w.name)} thắng`, line: howLine(res, l.name), btns: '<button class="btn" data-m="again">Đấu lại</button><button class="btn btn--big btn--go" data-m="after">Cặp khác</button>', res, me: a, foe: b }), 'is-end'); tally(modal, opts.reduce);
    pick = await answer('[data-m]');
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử lại.', true); }
  versus.hide(); if (pick === 'again') { fight.close(); busy = false; return watchPro(a, b); }
  await curtain(() => { fight.close(); busy = false; playMusic('music_shop'); go('pro'); lazily($('#pro'), () => showPro($('#pro'))); });
}
/** Đợi người chơi bấm một nút của bảng kết quả. */
const answer = (q) => new Promise((ok) => { const h = (e) => { const b = e.target.closest(q); if (b) { modal.removeEventListener('click', h); b.classList.add('is-press'); ok(b.dataset.m); } }; modal.addEventListener('click', h); });
/** Rời sân: nút vừa chạm lún xuống, bảng kết quả đứng yên che màn trong lúc xưởng dựng xong hết phía sau, rồi mới tan ra. Không có khung nào trống. */
const painted = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
async function curtain(back) {
  const box1 = modal.hidden ? null : $('.modal__box', modal); if (box1) { modal.classList.add('is-off'); await painted(); } back(); await painted(); if (!box1) return;
  if (screen === 'run') deal($$('#panel .card,#panel .tile'), { tick: tick1 }); app.classList.add('is-back'); setTimeout(() => app.classList.remove('is-back'), 700); const o = { duration: opts.reduce ? 1 : 190, easing: 'ease-in', fill: 'forwards' }; box1.animate([{ transform: 'none' }, { transform: 'translateY(-1.25rem) scale(.96)' }], o); const a = modal.animate([{ opacity: 1 }, { opacity: 0 }], o);
  await Promise.race([a.finished.catch(() => {}), new Promise((ok) => setTimeout(ok, 500))]); if (box1.isConnected) closeModal(); modal.classList.remove('is-off'); a.cancel();
}
/** Trong lúc người chơi đọc bảng kết quả: chụp sẵn ảnh món và nạp tranh của màn kế, dựng sẵn con quay của họ trong xưởng, mỗi nhịp một việc. */
function backstage() {
  let off = false, k = 0; const jobs = [topView, () => { head(); shownAt.clear(); for (const e of [panel, stripEl]) { e.replaceChildren(); touched(e); } unseen = true; try { patchPanel(); } finally { unseen = false; } }, () => { unseen = true; try { patchStrip(); } finally { unseen = false; } }, patchBar, patchOver, () => { patchHud(); renderPurse(); renderShape(); }];
  const turn = () => {
    if (off || !run || run.s.phase.kind === 'over') return; const c = charmPick; let more = false;
    try { const [h, m] = scout([band, panel, actEl], renderPanel); if (m.length) { makePic(...m[0]); more = true; } else { ready(srcs(h.join('')), 1); if (shop.warm?.(topSpec())) more = true; else if (k < jobs.length) { jobs[k++](); more = k < jobs.length; } } } catch (e) { console.warn('dựng trước xưởng', e.message); } finally { charmPick = c; }
    if (more) setTimeout(turn, 40);
  }; setTimeout(turn, 900); return () => { off = true; };
}
/** Xưởng hiện đủ trong một lượt, có con quay của bạn ngay từ khung đầu. */
let unseen = false; // dựng sau màn: không chia bài, không kêu
function toWorkshop() { if (run.s.phase.kind === 'mod') run.mod(-1); /* trận lỗi giữa hai hiệp */ go('run'); if (run.s.phase.kind !== 'over') entering = false; layout(); unseen = true; try { render(); } finally { unseen = false; } if (screen !== 'run') return; topView(); renderShape(); placeOver(); pend.splice(0).forEach((x) => x()); shop.frame(0); }
/** Nút vào trận ở màn xưởng cũng là sợi dây (ui/cord.js): giữ rồi thả đúng vạch thì trận đó phóng căng dây. Giữ lâu thì trình duyệt không bắn click nữa, nên tự bấm hộ. */
let taut = false; const cord = new Cord((k) => { if (cord.btn && !cord.btn.isConnected && fgtBtn()) cord.swap(fgtBtn()); shop.canvas.style.translate = k ? `${(Math.sin(performance.now() / 12) * 3 * k).toFixed(1)}px 0` : ''; }), fgtBtn = () => screen === 'run' && !busy && modal.hidden && $('#run [data-a=fight]');
let cordR = null; // chỗ của nút lúc đặt tay: trong lúc giữ, thanh trên có thể được vẽ lại và nút cũ rời khỏi trang, nên ngón tay phải do #app giữ
addEventListener('pointerdown', (e) => { const b = e.target.closest?.('#run [data-a=fight]'); if (b && !(e.button > 0) && !busy) { taut = false; cordR = b.getBoundingClientRect(); app.setPointerCapture?.(e.pointerId); cord.start(b); } }, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (!cord.btn || !cordR) return; const ok = cord.end(), r = cordR, on = k === 'pointercancel' ? cord.held : e.clientX > r.left - 40 && e.clientX < r.right + 40 && e.clientY > r.top - 40; cordR = null; if (!on) return; taut = ok; if (ok) { meta.cord = (meta.cord || 0) + 1; saveMeta(); } setTimeout(() => { if (fgtBtn()) startFight(); }, 0); }, true);
addEventListener('contextmenu', (e) => { if (cord.btn) e.preventDefault(); }, true); // Android giữ nút lâu thì coi là nhấn giữ và cướp mất cú chạm
addEventListener('keydown', (e) => { if (e.key !== ' ' || first.on) return; const b = fgtBtn(); if (!b) return; e.preventDefault(); if (!e.repeat) { taut = false; cord.start(b); } }); addEventListener('keyup', (e) => { if (e.key !== ' ' || !cord.btn || first.on) return; e.preventDefault(); taut = cord.end(); if (taut) { meta.cord = (meta.cord || 0) + 1; saveMeta(); } startFight(); });
/** Giải 4: bàn lắp hai con quay (ui/form4.js) mở trước mỗi trận; QUAY! ở đó mới vào sân, nút lùi thì về lại xưởng. */
let paired = null;
async function lineUp() {
  busy = true; closeSheet(); const F = await form.impl(4); let r = 'back'; try { r = await F.pair(run, { getView, save, extra: { stance }, go: () => { go('fight'); shop.visible = false; } }); } catch (e) { console.error(e); toast('Bàn lắp gặp lỗi, vào thẳng trận.', true); r = 'go'; }
  busy = false; if (r === 'go') { paired = F.leavePair(1); try { await startFight(); } finally { paired = null; } } else { F.leavePair(); fight.root.hidden = true; toWorkshop(); }
}
async function startFight() {
  let top = 0, quests = [], shut = null; // nhiệm vụ xong nhờ trận này: đợi đóng bảng kết quả rồi mới diễn
  peek = false; // đang xem quay đối thủ mà vào trận: sau trận phase.foe không còn là một con quay, để nguyên là màn trận đứng lại
  if (busy) return; if (isDuo(run) && !run.s.phase.set && !paired) return void lineUp(); busy = true; const ph = run.s.phase; let me = run.spec({ stance, ...(ph.edge && { edge: 1 }) }), foe = lim() ? { ...ph.foe } : ph.foe; const day = run.s.day, L = lim(), locks = L ? [sucTop(run.spec()), sucTop(foe)] : [realLock(run.spec()), realLock(foe)], sets = L && formOf(run.s.lg), scene = sets ? await form.prepare(run, paired || first.armor(run, foe), foe) : L ? first.armor(run, foe) : versus.show(me, foe, locks); closeSheet();
  try {
    await scene.shown; if (!L) shop.visible = false; await scene.cover; go('fight'); if (L) shop.visible = true; if (lostGL) resetView(); save(); let res = await fight.run({ me, foe, seed: run.fightSeed(), arena: ARENA[run.s.lg] || (ph.pvp ? (day >= 7 ? 'temple' : 'market') : 'toyshop'), scene, cord: taut, onStart: () => { taut = false; camSpot(); if (!meta.coached && meta.hand === 1) { fight.say('Cung nào chạm, món đó đánh', 'cue--top', 7, 4200); learned(1); } } });
    let out = run.finish(res); while (out.more) { save(); const next = await form.between({ run, res, out, ph, me, foe, save }); me = run.spec({ stance }); foe = { ...run.s.phase.foe }; res = await fight.run({ me, foe, seed: run.fightSeed(), arena: ARENA[run.s.lg], scene: next }); out = run.finish(res); } if (out.set) await form.last({ run, res, out, ph, me, foe }); // giải 3, 4: nhiều hiệp với cùng một địch (ui/form.js)
    quests = run.log.filter((e) => e.k === 'quest'); run.log.length = 0; if (out.pvp && out.won && !L && TOPS.includes(run.s.wins)) top = run.s.wins; save(); meta.best = Math.max(meta.best, run.s.wins); if (!L) meta.top[run.s.beast] = Math.max(meta.top[run.s.beast] || 0, run.s.wins); saveMeta();
    hideHand(); play(out.won ? 'victory' : 'defeat', { vary: 0 }); const gold = (out.gold || 0) + (out.bonusGold || 0);
    const gains = [out.pvp && out.won && { ic: ICON.win, from: run.s.wins - 1, to: run.s.wins, pre: '', post: '/' + WIN_GOAL, big: 1, snd: 'ui_levelup' }, gold && { ic: ICON.gold, to: gold, snd: 'f_coins' }, out.xp && { ic: icon('xp'), to: out.xp, snd: 'ui_snap' }, out.edge && { ic: ICON.up, to: 2 }, out.lost && { ic: ICON.prestige, to: out.lost, pre: '−', bad: 1 }, out.fate && { ic: ICON.prestige, text: 'Còn mạng cuối', bad: 1 }].filter(Boolean);
    openModal(resultBox({ cls: out.won ? 'win' : 'lose', title: out.won ? 'Thắng' : 'Thua', line: res.both ? tie(res.both) : howLine(res, foe.name, !out.won), tip: out.won || L ? '' : why(res, ...locks), gains, btns: '<button class="btn btn--big btn--go" data-m="after">Tiếp tục</button>', res, me, foe }), 'is-end'); tally(modal, opts.reduce);
    const nx = run.s.phase; warm([...(nx.parts || []), ...(nx.stock || []), ...(nx.opts || [])].map((x) => (typeof x === 'string' ? ENC[x] && art(ENC[x].art) : x?.it || x)).filter(Boolean)).catch(() => {}); const stop = backstage(); await answer('[data-m="after"]'); stop();
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử vào sân lại.', true); }
  versus.hide(); await curtain(() => { form.close(); fight.close(); playMusic('music_shop'); busy = false; toWorkshop(); });
  document.dispatchEvent(new CustomEvent('cq:back')); // lane F: chia chiến lợi phẩm từ đây
  shop.whirl(18); if (top) forge('medal', { n: top }); if (screen === 'run') quests.forEach((e) => forge('quest', { it: e.it, e }));
}
function showEnd() {
  if (run.s.lg) return void first.finale(run); const s = run.s, won = s.phase.won; if (!s.counted) { s.counted = 1; if (won) meta.champ++; meta.best = Math.max(meta.best, s.wins); meta.top[s.beast] = Math.max(meta.top[s.beast] || 0, s.wins); saveMeta(); save(); }
  go('end'); shop.visible = false; $('#end').className = $('#end').className.replace(/ ?is-(champ|lost)/g, '') + (won ? ' is-champ' : ' is-lost'); $('#end').innerHTML = `${won ? '<i class="end__rays"></i>' : ''}<img class="end__art" src="${art(`beast-${s.beast}-${won ? 'rise' : 'strike'}`)}" alt=""><div class="end__box"><div class="end__top">${medal(medalOf(s.wins), 'medal--big')}<div><h1 class="${won ? 'win' : ''}">${won ? 'Vô địch' : 'Hết uy tín'}</h1><div class="goals">${[4, 7, 10].map((n, i) => `<span class="${s.wins >= n ? 'on' : ''}">${medal(s.wins >= n ? i + 1 : 0)}<b>${n}</b></span>`).join('')}</div></div></div><p>Dừng ở ngày ${s.day}. Kỷ lục ${meta.top[s.beast]} trận thắng với ${BEASTS[s.beast].name}.</p>
    <div class="end__row"><div class="end__wheel">${wheel(run.spec())}</div><div class="nums"><div><b>${s.wins}</b>thắng</div><div><b>${s.losses}</b>thua</div><div><b>${s.level}</b>cấp</div></div></div>${nextGoal(s.beast)}<div class="row"><button class="btn" data-t="title">Màn chờ</button><button class="btn btn--go" data-t="new">Chơi lượt mới</button></div></div>`;
  play(won ? 'victory' : 'defeat', { vary: 0 }); if (won && !opts.reduce) champion($('#end'));
}
/** Vô địch: ba huy chương gắn vào từng chiếc, cúp nảy theo, số trận đếm lên. */
function champion(el) {
  const K = [{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], big = $('.medal--big', el); setTimeout(() => play('crowd_cheer', { vol: 0.9 }), 300);
  $$('.goals span', el).forEach((x, i) => { const at = 700 + i * 380; x.animate(K, { duration: 320, delay: at, fill: 'backwards', easing: 'ease-out' }); setTimeout(() => { if (!x.isConnected) return; play('ui_merge', { rate: 1 + i * 0.12 }); big?.animate([{ scale: 1 }, { scale: 1.16, offset: 0.35 }, { scale: 1 }], 300); sparks(midOf(x.getBoundingClientRect()), '#ffd564', 12, 60); if (i === 2 && big) sparks(midOf(big.getBoundingClientRect()), '#ffe9a8', 20, 130); }, at + 190); });
  const b = $('.nums b', el), n = +b.textContent; for (let i = 0; i <= n; i++) setTimeout(() => { if (b.isConnected) b.textContent = i; }, 500 + i * 130);
}

// ───────────── Vòng khung hình
function layout() { geoC = null; boxes.clear(); const r = over3d.getBoundingClientRect(); if (r.width > 0) { shop.resize(r.width, r.height); if (run) placeOver(); } if (sheetOn()) putSheet() }
new ResizeObserver(layout).observe(over3d);
const vv = () => viewP?.then((v) => v.resize(innerWidth, innerHeight, { top: Math.min(44, innerHeight * 0.1), right: 0, bottom: 0, left: 0 })); addEventListener('resize', vv);
let lt = performance.now(), sized = false, wasWh = false;
/** Máy vẽ con quay xưởng không kịp 40 khung một giây: để nó đứng yên, chỉ vẽ khi có gì đổi, và nhường hẳn lúc đang rê hay thẻ đang bay. */
let lt0 = lt, beat = 16, beats = 0, slow = false, wake = 6, sigWas = ''; const stirring = () => { const s = shop, k = s.sig + s.w; if (k !== sigWas) { sigWas = k; return true; } return !!(s.pops.length || s.off.length || s.sparks?.length || s.fo || s.spinV > 0 || Math.abs(s.k - s.kGoal) > 0.002 || Math.abs(s.scGoal - s.sc) > 0.0006 || Math.abs(s.scV) > 0.004 || Math.abs(s.spin - Math.round(s.spin / (Math.PI * 2)) * Math.PI * 2) > 0.01); };
setStill(() => !hands?.on && screen === 'run' && !panelDue && !dueTurn); reduce.on = opts.reduce;
function loop(t) {
  const dt = Math.min(0.1, (t - lt) / 1000); lt = t; requestAnimationFrame(loop); first.tick(dt); if (!(++keoN % 12)) keoBand();
  const raw = t - lt0; lt0 = t; if (screen === 'run' && shop.top && !slow) { if (raw < 200 && !hands.on && !flying()) { beat += (raw - beat) * 0.05; if (++beats > 60 && beat > 25) slow = true; } }
  if (screen === 'run') { if (!slow) shop.frame(dt); else if (!hands.on && !flying()) { if (stirring()) wake = 4; if (wake > 0) { wake--; shop.frame(dt); } } const wh = shop.whirling; if (wh !== wasWh) over3d.classList.toggle('whirl', (wasWh = wh)); if (Math.abs(shop.k - shop.kGoal) > 0.002 || !sized) { placeOver(); sized = true; } }
  else if (screen === 'fight' && fight.view) { if (!fight.view.__sized) { fight.view.__sized = 1; vv(); } fight.view.frame(dt); fight.sync(); }
}
// ───────────── Giải nhỏ: mấy phút đầu của người mới (js/ui/first.js). Chưa mở hết thì không có màn chờ, vào là quay.
fight.menu = settings;
/** Kèo của trận sắp đánh ở màn xưởng: hỏi lại mỗi khi bàn hay thế phóng đổi. */
let keoN = 0, keoSig = ''; const keo = new Keo();
let warmed = 0;
function keoBand() { if (screen === 'run' && run && lim() && warmed !== run.s.lg) { warmed = run.s.lg; getView().then((v) => v.warm(ARENA[run.s.lg])).catch(() => {}); }  if (screen !== 'run' || run?.s.phase.kind !== 'fight' || busy) return; const el = $('#band [data-keo]'); if (!el) return; const s = run.s, sig = JSON.stringify([s.seed, s.day, s.n, s.lost, stance, s.disk?.id, s.disk?.tier, s.joint?.id, s.joint?.tier, s.tip?.id, s.tip?.tier, s.ring.map((x) => [x.id, x.at, x.tier, x.mod, x.charm, (x.in || []).map((y) => y.id)]), isDuo(run) && [s.sub, s.bench.map((x) => [x.id, x.tier])]]); if (el.tug && sig === keoSig) return; const was = el.tug?.p; el.tug ||= new Tug(el); keoSig = sig; let one = 1; const T = el.tug; keo.ask(...duo(run, run.spec({ stance, ...(s.phase.edge && { edge: 1 }) }), s.phase.foe, { stance }), { base: (s.seed ^ (s.day * 977 + (s.n || 0) * 31)) >>> 0, not: run.fightSeed?.() ?? -1, full: 96, cb: (p, n) => { T.set(p, n, !!one); if (one && was != null) T.moved(was); one = 0; } }); }
const form = new Form({ app, fight, opts, meta, saveMeta });
const first = new First({ snap: (id, t2 = 0) => snap(id, t2).then(() => shots.get(id + '|' + t2)?.src || ''), settings, app, shop, fight, getView, go, layout, save, saveMeta, meta, opts, over: () => { run = null; localStorage.removeItem(KEY); begin(); } });
/** Vào game: đang ở giải nhỏ thì chơi luôn (tiếp lượt dở hoặc lượt mới), còn lại là màn chờ. */
/** Hành Trình là chế độ chính. ?classic=1: vào thẳng các giải cũ (công cụ soát của giải 1 tới 5). */
const journey = window.CQ_LEAGUES || new URLSearchParams(location.search).has('classic') ? null : new Journey({ app, F: first, fight, getView, go, meta, saveMeta, opts, settings, collection: () => showCodex(), shop, lost: () => { if (!lostGL) return 0; resetView(); return 1; }, short: () => {
  /* thẻ hình hết bộ nhớ: tấm ảnh nào nạp hụt thì mất hẳn khỏi màn (mất phấn trên bản đồ, mất thanh). Dựng lại một lần; còn thiếu nữa thì xuống bậc nhẹ cho tới khi đóng game */
  const g = fight.view?.r.getContext(); if (!g || g.isContextLost() || shortN > 1) return 0; let oom = 0; for (let e, n = 0; n < 9 && (e = g.getError()); n++) if (e === g.OUT_OF_MEMORY) oom = 1; if (!oom) return 0; console.warn('thẻ hình hết bộ nhớ, dựng lại lần', ++shortN); resetView(); return 1; } });
const LANGQ = () => jtr('lang'), langRow = () => (window.CQLANG?.list || []).map(([k, n]) => `<button class="btn ${window.CQLANG.lang === k ? 'btn--go' : ''}" data-set="lang:${k}">${n}</button>`).join('');
function begin() {
  if (journey) return void journey.title();
  const r = loadRun(); if (r?.s.lg && r.s.phase.kind === 'over' && !r.s.done) { run = r; return void first.finale(r); } // tắt máy đúng lúc hết giải: vào lại vẫn được mở thùng
  const live = r && r.s.phase.kind !== 'over' ? r : null, lg = leagueOf(meta, !!live && !live.s.lg); saveMeta(); delete app.dataset.lim; setPlain(null); if (lg >= LAST || (live && !live.s.lg)) return showTitle();
  const cr = lg === 2 && carryOf(meta); run = live || (cr ? Run.create(cr.beast, undefined, 2, cr.ring) : Run.create(LEAGUES[lg].beasts.at(-1), undefined, lg)); save(); if (lg < 3) return void first.play(run).catch(() => { toast(W('broke'), true); showTitle(); });
  setPlain(lg === 3 ? plain1 : null); app.dataset.lim = lg; lastPhase = ''; const open = () => { go('run'); layout(); render(); }; if (run.s.met) open(); else first.reveal(run).then(open);
}
requestAnimationFrame(loop);
window.CQ = { first, road: journey, begin, forge, act, showTitle, showBeasts, showCodex, showBook, settings, slot: (id) => PART[id].slot, get run() { return journey?.run || run; }, set run(r) { run = r; }, render: () => { entering = false; render(); }, go, layout, shop, fight, getView, showEnd, Run, startFight, hands, commit, meta, coach, opts, costOf, scaleAt, get screen() { return screen; } };
begin(); if (!first.on && !journey) $('#boot').remove(); /* người mới: màn lên dây cót ở lại tới khi sân dựng xong (first.js) */ window.READY = true; { const f = () => (document.getElementById('boot') ? setTimeout(f, 150) : prime()); setTimeout(f, 400); } // xin máy tiếng đứng máy 0,1 giây: để sau khi sân đã lên hình
setTimeout(() => getView().then(() => vv()).catch((e) => console.warn('chưa nạp được màn đấu', e.message)), 900);
