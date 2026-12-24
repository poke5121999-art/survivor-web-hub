// Con Quay Thần Thú: nối vòng chơi (run/), xưởng 3D (view/workshop.js), màn đấu (ui/fight.js) và mọi màn hình.
import { Run, setGhosts, HOURS, WIN_GOAL, PRESTIGE, OPEN_AT, bagSize, XP_PER_LEVEL, SLOTS, sellOf, costOf, tierCap, inPool, homeOf } from './run/run.js';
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
import { ICON, art, esc, card, detail, thumb, setThumbs, wheel, sellText, elName, mark, SLOT_NAME, SLOT_SHORT, fact, terms } from './ui/widgets.js';
import { trBrief, partLine, explain, icon } from './ui/brief.js';
import { unlock, play, playMusic, soundPref, setPref } from './audio.js';

setGhosts(GHOSTS);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), panel = $('#panel'), hud = $('#hud'), bench = $('#bench'), over3d = $('#over3d'), sheet = $('#sheet'), modal = $('#modal'), toastEl = $('#toast'), stats = $('#stats');
const KEY = 'conquay.run', META = 'conquay.meta';
const shop = new Workshop($('#shop')); setThumbs((id, t) => shop.thumb(id, t));
for (const m of shop.scene.children) if (m.isMesh && m.material.isMeshBasicMaterial) m.visible = false; // vạch cỡ trên mặt bàn: chủ dự án không muốn vòng dưới con quay, cỡ đã có trong bảng dáng
// Con quay là nhân vật chính của xưởng: phóng lớn trong khung và lệch sang phải một chút, vì cột nhãn bên trái rộng hơn cột khe thân bên phải.
{ const fit = shop.fit.bind(shop); shop.fit = () => { fit(); const { w, h } = shop, land = w > h * 1.3, z = land ? 1.24 : 1, u = parseFloat(getComputedStyle(document.documentElement).fontSize); shop.cam.setViewOffset(w * z, h * z, (w * z - w) / 2 - (land ? 1.6 : 1) * u, (h * z - h) / 2, w, h); }; }
const meta = { best: 0, runs: 0, champ: 0, seen: [], ...JSON.parse(localStorage.getItem(META) || '{}') };
let run = null, busy = false, drag = null, peek = false, viewP = null, screen = 'title', charmPick = '', stance = 'thang', lastPhase = '';
const screen0 = window.screen, opts = { tall: localStorage.getItem('conquay.tall') === '1', quality: localStorage.getItem('conquay.quality') || 'auto', reduce: localStorage.getItem('conquay.reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches };
let lostGL = false;
const getView = () => (viewP ||= import('./view/battle.js').then(({ BattleView }) => { const c = $('#battle'); c.addEventListener('webglcontextlost', () => { if (c.isConnected) lostGL = true; }); return new BattleView(c, { quality: opts.quality === 'auto' ? guessQuality() : opts.quality, reduce: opts.reduce }); }).catch((e) => { viewP = null; throw e; })); // rớt mạng thì lần sau nạp lại
function guessQuality() { const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches; return touch ? (m >= 6 && c >= 8 ? 'mid' : 'low') : c >= 8 ? 'high' : 'mid'; }
const fight = new FightScreen($('#fight'), getView);
/** Đổi chất lượng hình, hoặc máy vừa thu hồi WebGL: bỏ hẳn màn đấu cũ, trận sau dựng lại trên canvas mới. */
function resetView() { const old = viewP; lostGL = false; if (!old) return; viewP = fight.view = null; const c = $('#battle'); c.replaceWith(c.cloneNode()); old.then((v) => { v.dispose(); v.r.forceContextLoss(); }).catch(() => {}); }

const save = () => { if (run) localStorage.setItem(KEY, JSON.stringify(run.s)); };
const saveMeta = () => localStorage.setItem(META, JSON.stringify(meta));
const loadRun = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v !== 1 || !s.phase) return null; const r = new Run(s); return r.all().every((x) => PART[x.it.id]) && s.training.every((t) => TRAINING[t]) ? r : null; } catch { return null; } };
let toastT; const toast = (t, bad) => { toastEl.textContent = t; toastEl.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => (toastEl.className = ''), 2200); };
const go = (s) => { screen = s; app.dataset.screen = s; shop.visible = s === 'run'; closeSheet(); requestAnimationFrame(camSpot); };
/** Nút chụp màn hình của hub nằm đè lên game: đặt nó vào chỗ mỗi màn đã chừa sẵn. Người chơi tự kéo đi rồi thì thôi. */
function camSpot() {
  const c = document.getElementById('hub-feedback-capture')?.shadowRoot?.querySelector('.cam'); if (!c) return; try { const q = JSON.parse(localStorage.getItem('hub.capture.pos') || '{}')['con-quay']; if (q && !q.auto) return; } catch { /* chưa có chỗ nhớ */ }
  const land = innerWidth > innerHeight, w = screen === 'run' && !land && $('#work').getBoundingClientRect(), fgt = screen === 'fight', y = w ? w.bottom - 24 : fgt ? (land ? innerHeight - 26 : innerHeight * 0.5) : (hud.offsetHeight || parseFloat(getComputedStyle(document.documentElement).fontSize) * 3) / 2, left = w || (fgt && !land);
  c.style.display = w && sheet.className && sheet.dataset.side === 'work' ? 'none' : ''; c.style.top = y - 17 + 'px'; c.style.left = left ? 'max(2px, env(safe-area-inset-left))' : 'auto'; c.style.right = left ? 'auto' : fgt ? '14.5rem' : 'max(6px, env(safe-area-inset-right))';
}
addEventListener('resize', camSpot);

// ───────────── Màn chờ, chọn linh thú, bộ sưu tập
function showTitle() {
  go('title'); playMusic('music_shop'); const r = loadRun();
  const on = r && r.s.phase.kind !== 'over';
  $('#title .title__btns').innerHTML = `${on ? `<button class="btn btn--big" data-t="continue">Chơi tiếp<small>${BEASTS[r.s.beast].name}, ngày ${r.s.day}, thắng ${r.s.wins}</small></button><button class="btn" data-t="new">Lượt mới</button>` : '<button class="btn btn--big" data-t="new">Chơi</button>'}
    <div class="row"><button class="btn" data-t="pro">Pro Build</button><button class="btn" data-t="codex">Bộ sưu tập</button><button class="btn" data-t="settings">Cài đặt</button></div>`;
}
function showBeasts(sel = 'chu-tuoc') {
  go('beasts'); const b = BEASTS[sel], el = $('#beasts'), n = PARTS.filter((p) => !p.starter && !p.src && inPool(sel, p)).length; el.style.setProperty('--el', ELEMENTS[b.el].color); el.style.setProperty('--hot', ELEMENTS[b.el].hot);
  el.innerHTML = `<header class="top"><button class="back" data-t="title" aria-label="Quay lại">${ICON.back}</button><h2>Chọn linh thú</h2></header><img class="beasts__art" src="${art('beast-' + sel + '-rise')}" alt="">
    <div class="beasts__info"><h2>${b.name}</h2><p class="beasts__play">${b.play}</p>
    <dl><div><dt>${b.passiveName}<small>nội tại</small></dt><dd>${mark(b.passiveText.replace(/[{}]/g, ''))}</dd></div><div><dt>${low(b.ultName)}<small>chiêu cuối</small></dt><dd>${mark(ultText(sel, 1))}</dd></div></dl>
    <div class="beasts__start"><span>Có sẵn</span>${[...b.start, b.tip].map((id) => card({ id, tier: 0 }, { small: true, attrs: `data-info="${id}"` })).join('')}<button class="chip" data-tip="pool">${n} món riêng</button></div></div>
    <div class="beasts__pick">${BEAST_IDS.map((id) => `<button class="${id === sel ? 'on' : ''}" data-b="${id}" style="--el:${ELEMENTS[BEASTS[id].el].color}"><img src="${art('emblem-' + id)}" alt="">${BEASTS[id].name}</button>`).join('')}</div>
    <div class="beasts__go"><button class="btn btn--big" data-start="${sel}">Chọn ${b.name}</button></div>`;
}
/** Tên chiêu viết hoa cả câu trong dữ liệu (để hô giữa trận); trong bảng đọc thì viết hoa chữ đầu. */
const low = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, c) => a + c.toUpperCase());
let bookFrom = 'title';
/** Sổ tay: lối chơi và tuyệt kỹ, để người mới biết mình có thể đi đâu. */
function showBook() {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const L = (l) => l.filter((i) => PART[i]).map((i) => `<button class="need" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join(' ');
  $('#codex').innerHTML = `<header class="top"><button class="back" data-t="back" aria-label="Quay lại">${ICON.back}</button><h2>Sổ tay lối chơi</h2><button class="btn" data-t="codex">Bộ sưu tập</button></header>
    <div class="codex__grid codex__grid--book">${BUILDS.map((b) => `<div class="book el-${b.el}"><h3>${b.name}</h3><p>${b.text} Kết liễu: ${b.win}.</p><h4>Chủ chốt</h4><div class="needs">${L(b.key)}</div><h4>Đi kèm</h4><div class="needs">${L(b.plus)}</div></div>`).join('')}<h2 class="book__h">Tuyệt kỹ: đặt hai món kề nhau</h2>${COMBOS.map((c) => `<div class="book"><h3>${c.name}</h3><p>${mark(c.text)}</p><div class="needs">${L([c.need[0]].flat())}</div><h4>kề</h4><div class="needs">${L([c.need[1]].flat())}</div></div>`).join('')}</div>`;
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
    ${matchMedia('(pointer: coarse)').matches ? R('Hướng màn hình', B('tall', opts.tall ? 'Dọc' : 'Ngang')) : ''}${run && screen === 'run' ? R('40 lối chơi, 36 tuyệt kỹ', '<button class="btn" data-t="book">Mở sổ tay</button>') + R('Lượt đang chơi được lưu lại', '<button class="btn btn--bad" data-set="quit">Về màn chờ</button>') : ''}</div>
    <button class="btn btn--big" data-m="close">Xong</button><p class="muted">Tranh vẽ bằng AI (Google Flow). Tiếng: ElevenLabs và Kenney (CC0). Chữ: Dela Gothic One, Be Vietnam Pro.</p>`, 'is-set');
}

// ───────────── Màn xưởng
function openModal(html, cls = '') { modal.innerHTML = `<div class="modal__box ${cls}">${html}</div>`; modal.hidden = false; }
const closeModal = () => { modal.hidden = true; modal.innerHTML = ''; };
let sheetT; function closeSheet() { if (!sheet.className) return; sheet.className = ''; camSpot(); clearTimeout(sheetT); sheetT = setTimeout(() => { sheet.innerHTML = ''; }, 230); }
const owned = (uid) => run.find(uid);
const hasTwin = (it) => { const h = run.heir(it); return h ? (h.it.tier < it.tier ? 'up' : 'twin') : false; };
const topSpec = () => ({ core: run.s.beast, ring: run.s.ring.map(({ id, tier, at, mod, in: q }) => ({ id, tier, at, ...(mod && { mod }), ...(q?.length && { in: q.map((x) => ({ id: x.id, mod: x.mod })) }) })), disk: run.s.disk, joint: run.s.joint, tip: run.s.tip });

function renderHud() {
  const s = run.s, H = { ghe: ICON.stall, pve: ICON.swords, pvp: ICON.crown };
  hud.innerHTML = `<button class="hud__lv" data-tip="lv" style="--x:${s.xp / XP_PER_LEVEL}" aria-label="Cấp ${s.level}"><i><img src="${art('emblem-' + s.beast)}" alt=""></i><b>${s.level}</b></button>
    <button class="hud__day" data-tip="day"><b>Ngày ${s.day}</b><span>${HOURS.map((k, i) => `<i class="${i < s.hour ? 'past' : i === s.hour ? 'now' : ''} ${k}">${H[k]}</i>`).join('')}</span></button><span class="hud__sp"></span>
    <button class="hud__n" data-tip="win" aria-label="Thắng ${s.wins} trên ${WIN_GOAL} trận bóng">${ICON.win}<b>${s.wins}</b><small>/${WIN_GOAL}</small></button><button class="hud__n ${s.prestige <= s.day ? 'warn' : ''}" data-tip="life" aria-label="Uy tín ${s.prestige}">${ICON.prestige}<b>${s.prestige}</b></button>
    <button class="hud__n hud__gold" data-tip="gold" aria-label="${s.gold} vàng">${ICON.gold}<b>${s.gold}</b></button><button class="hud__menu" data-t="settings" aria-label="Cài đặt">${ICON.menu}</button>`;
}
/** Khoá tối đa đúng như lúc vào sân: dựng thử trận với chính bàn này, nên mũi, cộng hưởng, bí kíp đều đã tính. */
const lockMemo = new Map();
function realLock(spec) { const k = JSON.stringify([spec.core, spec.level, spec.lock, spec.ring, spec.disk, spec.joint, spec.tip, spec.launcher, spec.training, spec.rival]); let v = lockMemo.get(k); if (v == null) { try { v = Math.round(new Match(structuredClone(spec), { name: '', core: 'thep', level: 1, ring: [], training: [], disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } }, 1).t[0].lockMax); } catch { v = Math.round(spec.lock || lockAt(spec.level)); } if (lockMemo.size > 60) lockMemo.clear(); lockMemo.set(k, v); } return v; }
/** Trên bàn chỉ còn ba số người chơi dùng để quyết định: khoá, cân bằng, lối đang ráp. Dáng, hệ, bí kíp nằm sau nút Chỉ số. */
function renderStats() {
  const s = run.s, foe = peek && s.phase.foe, im = imbalance(foe ? foe.ring : s.ring), k = Math.round((1 - im.k) * 100);
  stats.innerHTML = `<button class="chip stat stat--lock" data-tip="lock">${ICON.lock}<b>${realLock(foe || run.spec())}</b><small>khoá</small></button><button class="chip stat stat--bal ${k < 55 ? 'warn' : ''}" data-tip="bal"><svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.500" fill="none" stroke="currentColor" stroke-width="2" stroke-opacity=".5"/><circle r="3" cx="${Math.cos(im.a) * im.k * 7}" cy="${Math.sin(im.a) * im.k * 7}" fill="currentColor"/></svg>Cân <b>${k}%</b></button>
    ${buildChip()}<button class="chip stat stat--more" data-tip="more">${ICON.gauge}Chỉ số</button>`; $('#work').classList.toggle('is-foe', !!foe);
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
const TWIN = { up: () => fact('Lên đời', 'Đời cao hơn của món bạn đang có. Mua là thay vào chỗ cũ, giữ bùa và món khảm; giá đã trừ món cũ.', 'fact--go'), twin: () => fact('Ghép lên đời', 'Bạn đang có một món y hệt. Lấy thêm là hai món ghép thành một món bậc cao hơn.', 'fact--go') };
const newFacts = (it) => (TWIN[hasTwin(it)]?.() || shapeDelta(it)) + comboFacts(it);
/** Đang thành lối nào, và tuyệt kỹ nào đang sáng. */
function buildChip() {
  if (peek && run.s.phase.foe) return '';
  const b = run.build, k = activeCombos(run.s.ring, (id) => PART[id].size), goal = b && Math.min(6, b.max), done = b && b.score >= goal, all = done && b.full && b.have >= Math.min(5, b.all), tag = b && b.id + run.s.seed + (all ? '*' : '');
  if (done && meta.lastBuild !== tag && !(meta.lastBuild === tag + '*')) { meta.lastBuild = tag; saveMeta(); setTimeout(() => { forge('build', { b, all }); shop.whirl(all ? 60 : 40); }, 350); }
  return (b && run.s.day > 1 ? `<button class="chip stat stat--build el-${b.el} ${done ? 'on' : ''}" data-tip="build">${b.name} <b>${all ? 'trọn bộ' : done ? 'đã thành' : `${b.score}/${goal}`}</b></button>` : '') + (k.length ? `<button class="chip stat stat--combo" data-tip="combo">${ICON.link}${k.length > 1 ? k.length + ' tuyệt kỹ' : k[0].name}</button>` : '');
}
function renderBench() {
  const s = run.s, cap = Math.max(run.bag, s.bench.length), n = s.bench.filter(Boolean).length; app.dataset.rows = cap > 6 ? 2 : 1;
  bench.innerHTML = `<div class="bench__slots" data-zone="bench" style="--n:${cap};--c:${cap > 6 ? Math.ceil(cap / 2) : cap}">${Array.from({ length: cap }, (_, i) => (s.bench[i] ? card(s.bench[i], { small: true, attrs: `data-uid="${s.bench[i].uid}"`, twin: hasTwin(s.bench[i]) }) : '<div class="slot"></div>')).join('')}</div>${n ? '' : '<p class="bench__empty"><span>Kho để dành món</span></p>'}`;
}
/** Nút bấm bám theo mô hình 3D: cung trống, part trên vòng, bốn khe thân. */
function renderOver() {
  const s = run.s, foe = peek && s.phase.foe, src = foe || s, o = Array(6).fill(null); for (const r of src.ring) for (let i = 0; i < PART[r.id].size; i++) o[(r.at + i) % 6] = r;
  let h = foe ? '<div class="foehead" data-fix>Quay của đối thủ</div>' : ''; if (!foe) for (let i = 0; i < 6; i++) if (!o[i]) h += i < run.open ? `<div class="sock" data-sock="${i}" aria-label="Cung ${i + 1} còn trống">${i + 1}</div>` : `<div class="sock sock--lock" data-sock="${i}" aria-label="Cung ${i + 1} mở ở cấp ${OPEN_AT[i]}">${ICON.lock}${i === run.open ? `cấp ${OPEN_AT[i]}` : ''}</div>`;
  for (const r of src.ring) { const so = sockets(r.id), ex = `${r.plus ? `+${r.plus}` : ''}${r.charm ? `<i class="cr el-${CHARMS[r.charm].el}">◆</i>` : ''}${so ? `<i>${'●'.repeat(r.in?.length || 0)}${'○'.repeat(so - (r.in?.length || 0))}</i>` : ''}`; h += `<button class="pin t${r.tier} el-${PART[r.id].el}" data-ring="${r.at}" ${foe ? `data-info="${r.id}" data-tier="${r.tier}"` : `data-uid="${r.uid}"`} aria-label="Cung ${r.at + 1}: ${esc(nameOf(r.id, r.tier))}"><span><i class="no">${r.at + 1}</i><span><span class="nm">${esc(nameOf(r.id, r.tier))}</span>${ex ? ` <span class="ex">${ex}</span>` : ''}</span></span></button>`; }
  for (const z of SLOTS) { const it = src[z]; if (it) h += `<button class="bodychip t${it.tier} el-${PART[it.id].el}" data-body="${z}" ${foe ? `data-info="${it.id}" data-tier="${it.tier}"` : `data-uid="${it.uid}"`} aria-label="${SLOT_NAME[z]}: ${esc(nameOf(it.id, it.tier))}"><span class="bodychip__p"><img src="${thumb(it)}" alt="" draggable="false"></span>${SLOT_SHORT[z]}</button>`; }
  over3d.innerHTML = h; { const u = parseFloat(getComputedStyle(document.documentElement).fontSize); over3d.toggleAttribute('data-dense', (src.ring.length > 3 && over3d.clientWidth < 44 * u) || over3d.clientHeight < 15 * u); } geo = null; placeOver(); // nhiều món trên màn hẹp: nhãn chỉ còn số cung, tên xem khi chạm
}
/** Đặt nhãn: bốn khe thân xếp cột bên phải, nhãn cung bám mô hình, rồi đẩy nhau ra cho khỏi đè lên nhau và khỏi đè hai cột bên. */
let geo = null; // cỡ các nhãn, đo một lần sau mỗi lần vẽ lại; lúc con quay đang bung ra thì mỗi khung chỉ còn tính, không đo
function measure() {
  const o = over3d.getBoundingClientRect(), size = (e) => ({ e, w: e.offsetWidth, h: e.offsetHeight });
  return { W: o.width, H: o.height, u: parseFloat(getComputedStyle(document.documentElement).fontSize), B: SLOTS.map((z) => $(`[data-body="${z}"]`, over3d)).filter(Boolean).map(size), pins: $$('[data-ring]', over3d).map(size), socks: $$('[data-sock]', over3d).map(size),
    box: [...$$('.chip', stats), ...$$('[data-fix]', over3d)].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x - o.x + r.width / 2, y: r.y - o.y + r.height / 2, w: r.width, h: r.height, fix: 1 }; }) };
}
function placeOver() {
  const foe = peek && run?.s.phase.foe, src = foe || run?.s; if (!src || !over3d.firstChild) return; const { W, H, u, B, pins, socks, box } = (geo ||= measure()); if (!W) { geo = null; return; }
  const put = (e, x, y) => { e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };
  const bh = B[0]?.h || 0, c = bh * B.length > H ? 2 : 1, n = Math.ceil(B.length / c), bw = (B[0]?.w || 0) * c + (c - 1) * u * 0.25, gap = Math.min(u * 0.5, (H - bh * n) / (n + 1)), by = Math.max(0, (H - (bh + gap) * n + gap) / 2); // xưởng thấp thì bốn khe xếp hai cột
  B.forEach(({ e, w }, i) => put(e, W - bw - u * 0.25 + Math.floor(i / n) * (w + u * 0.25), by + (i % n) * (bh + gap)));
  const L = [];
  for (const { e, w, h } of pins) { const r = src.ring.find((x) => x.at === +e.dataset.ring); if (!r) continue; const n = PART[r.id].size, p = shop.anchor('ring', r.at, n), back = Math.sin((r.at + n / 2) * Math.PI / 3) < -0.55; L.push({ e, x: p.x, y: p.y - (back ? 2.4 * u * shop.k : -0.9 * u), w, h: h - 0.5 * u, full: h }); }
  for (const { e, w, h } of socks) { const p = shop.anchor('ring', +e.dataset.sock); L.push({ e, x: p.x, y: p.y, w, h, full: h }); }
  const x1 = W - bw - u * 0.5, clamp = (a) => { a.x = Math.max(a.w / 2 + 2, Math.min(x1 - a.w / 2, a.x)); a.y = Math.max(a.h / 2 + 2, Math.min(H - a.h / 2 - 2, a.y)); };
  for (let k = 0; k < 24; k++) { let hit = 0; // đẩy theo chiều đỡ tốn chỗ nhất, nhãn trên bàn đứng yên thì nhãn kia nhường cả phần
    for (const a of L) { clamp(a); for (const b of [...box, ...L]) { if (a === b) continue; const ox = (a.w + b.w) / 2 + 3 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + 3 - Math.abs(a.y - b.y); if (ox <= 0 || oy <= 0) continue; hit = 1; const q = b.fix ? 1 : 0.5; if (oy <= ox * (b.fix ? 0.6 : 1.4)) { const d = (a.y < b.y ? -1 : 1) * oy * q; a.y += d; if (!b.fix) b.y -= d; } else { const d = (a.x < b.x ? -1 : 1) * ox * q; a.x += d; if (!b.fix) b.x -= d; } clamp(a); } }
    if (!hit) break; }
  for (const a of L) put(a.e, a.x - a.w / 2, a.y - a.full / 2);
}

/** Mọi màn chọn cùng một khung: đầu (việc cần làm), thân (các lựa chọn), hàng nút dưới đáy. Một màn chỉ một nút vàng. */
const head = (t, s, img) => `<div class="ph">${img ? `<img src="${art(img)}" alt="">` : ''}<div><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div></div>`;
const body = (h) => `<div class="pb">${h}</div>`, foot = (h) => (h ? `<div class="row">${h}</div>` : ''), skip = (t) => `<button class="btn" data-a="skip">${t}</button>`;
const opt = (attr, el, name, text, more = '', img = '') => `<button class="opt ${el ? 'el-' + el : ''}" ${attr}>${img ? `<img src="${img}" alt="">` : ''}<span class="opt__b"><b>${name}</b><small>${text}</small></span>${more}</button>`;
const cost = (n) => (n ? `<span class="cost">${ICON.gold}${n}</span>` : '');
/** Các món đang có mà màn này cho chọn, bày luôn trong bảng để khỏi phải dò trên con quay. */
const mine = (ok, cls = '') => `<div class="own ${cls}">${run.all().filter(ok).map(({ it }) => card(it, { small: true, attrs: `data-uid="${it.uid}"` })).join('')}</div>`;
const noPick = (k) => (run.canPick(k) ? '' : foot(skip('Không còn món nào, đi tiếp')));
const kindOf = (e) => [e.kind === 'shop' ? 'Sạp' : e.teacher ? 'Thầy' : e.altar ? 'Trạm bùa' : 'Sự kiện', e.any && e.kind === 'shop' && '<span class="hi">Khách lạ</span>', e.rare && '<span class="hi">Hiếm gặp</span>'].filter(Boolean).join('');
const PANEL = {
  gift(ph) { return head('Quà lên đường', 'Chọn một, sư phụ chỉ cho một lần.') + body(ph.opts.map((g, i) => { const at = `data-gift="${i}"`; return g.k === 'part' ? opt(at, CHARMS[g.it.charm].el, `${esc(nameOf(g.it.id, 0))}, ${CHARMS[g.it.charm].name}`, `${mark(charmText(g.it.charm, 1, 0))} Thêm ${g.gold} vàng.`, '', thumb(g.it)) : g.k === 'gold' ? opt(at, 'dat', 'Túi vàng', `${g.gold} vàng ngay, mỗi ngày thêm ${g.income} vàng.`) : opt(at, 'am', 'Một bí kíp', `Chọn 1 trong 3, thêm ${g.gold} vàng.`); }).join('')); },
  charm(ph) {
    if (!ph.opts.includes(charmPick)) charmPick = ph.opts[0]; const c = CHARMS[charmPick];
    return head('Yểm bùa', 'Chọn lá bùa, rồi chạm món muốn dán. Lá mới thay lá cũ.') + body(`<div class="stances">${ph.opts.map((k) => `<button class="stance el-${CHARMS[k].el} ${k === charmPick ? 'on' : ''}" data-charm="${k}">${CHARMS[k].name}</button>`).join('')}</div><p class="detail__note el-${c.el}">${mark(charmText(charmPick, 1, 0))}</p>${mine(({ it, loc }) => loc.zone === 'ring' || loc.zone === 'bench' && PART[it.id].slot === 'ring', 'own--row')}`) + foot(skip('Bỏ qua'));
  },
  choose(ph) { return head('Ghé đâu?', hint()) + body(ph.opts.map((id, i) => { const e = ENC[id]; return `<button class="pick" data-choose="${i}"><img class="pick__pic" src="${art(e.art)}" alt=""><span class="pick__b"><span class="pick__k">${kindOf(e)}</span><b>${e.name}</b><small>${e.any === 2 ? 'Chỉ bán món của linh thú khác. ' : e.any && e.kind === 'shop' ? 'Có món của mọi linh thú. ' : ''}${e.text}</small></span></button>`; }).join('')); },
  shop(ph) {
    const e = ENC[ph.id], s = run.s, rc = run.rerollCost(), can = ph.stock.some((x) => !x.sold && x.cost <= s.gold);
    return head(e.name, e.text, e.art) + body(`<div class="cards">${ph.stock.map((x, i) => card(x.it, { cost: x.cost, sold: x.sold, poor: x.cost > s.gold, twin: hasTwin(x.it), guest: !inPool(run.s.beast, PART[x.it.id]) && !PART[x.it.id].src ? `Hàng ${BEASTS[homeOf(PART[x.it.id])]?.name || 'lạ'}` : '', attrs: `data-stock="${i}"` })).join('')}</div>`) + foot(`<button class="btn" data-a="reroll" ${s.gold < rc ? 'disabled' : ''}>${ICON.dice}Đổi hàng ${cost(rc)}</button><button class="btn ${can ? '' : 'btn--go'}" data-a="leave">Rời sạp</button>`);
  },
  event(ph) { const e = ENC[ph.id], o = e.options(run); return head(e.name, e.text, e.art) + body(o.map((x, i) => opt(`data-ev="${i}" ${x.cost > run.s.gold ? 'disabled' : ''}`, e.el, x.name, x.text, cost(x.cost))).join('')) + (o.every((x) => x.cost > run.s.gold) ? foot('<button class="btn btn--go" data-a="leave">Đi tiếp</button>') : ''); },
  parts(ph) { return head(ph.legend ? 'Chọn một huyền thoại' : ph.loot ? 'Chọn một chiến lợi phẩm' : ph.opts.length > 1 ? 'Chọn một món' : 'Bạn nhận được', 'Chạm để xem, kéo lên con quay để lắp.') + body(`<div class="cards">${ph.opts.map((it, i) => card(it, { attrs: `data-loot="${i}"`, twin: hasTwin(it) })).join('')}</div>`) + foot(skip(`Bỏ qua, lấy ${cost(2)}`)); },
  training(ph) { return head(ph.from ? `${esc(ph.from)} dạy một bí kíp` : 'Chọn một bí kíp', 'Có tác dụng tới hết lượt. Học lại bí kíp cũ thì lên bậc.') + body(ph.opts.map((id, i) => `<div class="optw">${opt(`data-tr="${i}"`, TRAINING[id].el, `${trName(id)}${TRAINING[id].src ? ` <span class="tagl hi">${ph.from ? 'chỉ nó dạy' : 'hiếm'}</span>` : ''}`, trBrief(id, mark))}<button class="back" data-trinfo="${id}" aria-label="Đọc kỹ ${esc(trName(id))}">${ICON.info}</button></div>`).join('')); },
  upgrade() { const cap = tierCap(run.s.day); return head('Nâng một món lên một bậc', cap < 3 ? `Hôm nay nâng cao nhất tới ${TIERS[cap]}.` : 'Chạm món muốn nâng.') + body(mine(({ it }) => it.tier < cap)) + noPick('upgrade'); },
  transmute() { return head('Đổi một món lấy món khác', 'Cùng số cung, cao hơn một bậc.') + body(mine(({ it }) => PART[it.id].slot === 'ring')) + noPick('transmute'); },
  level(ph) { const l = [[`Khoá gốc`, lockAt(ph.level) + run.s.lockBonus], OPEN_AT.includes(ph.level) && ph.level > 1 && ['Vòng mở thêm', `cung ${['bốn', 'năm', 'sáu'][OPEN_AT.indexOf(ph.level) - 3]}`], bagSize(ph.level) > bagSize(ph.level - 1) && ['Kho rộng thêm', '1 ô'], ['Thưởng', '2 vàng'], ['Quà', 'tự chọn']].filter(Boolean); return head(`Lên cấp ${ph.level}`) + body(`<ul class="gain">${l.map(([a, b]) => `<li>${a}<b>${b}</b></li>`).join('')}</ul>`) + foot('<button class="btn btn--big" data-a="level">Nhận quà</button>'); },
  rivals(ph) { const D = ['Dễ', 'Vừa', 'Khó']; return head('Quay dị chặn đường', 'Thắng thì chọn một món của nó. Chạm để xem kỹ.') + body(ph.opts.map((o, i) => { const r = RIVAL[o.id]; return `<button class="pick pick--foe" data-rival="${i}"><img class="pick__pic" src="${art(r.art)}" alt=""><span class="pick__b"><span class="pick__k"><span class="d${o.boss ? 3 : o.hard}">${o.boss ? 'Trùm' : D[o.hard]}</span>${cost(o.gold)}<span>${o.xp} XP</span>${o.edge ? '<span class="hi">Hợp bài của bạn</span>' : ''}</span><b>${r.name}</b><small>${r.trickName}${BUILD[r.build] ? `, lối ${BUILD[r.build].name}` : ''}</small></span></button>`; }).join('')); },
  fight(ph) {
    const f = ph.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core], a = realLock(run.spec()), z = realLock(f), st = STANCES[stance], h = run.habit;
    return `<button class="vs" data-tip="foe" aria-label="Xem kỹ ${esc(f.name)}"><span class="vs__wheel">${wheel(f)}</span><span class="vs__info"><h2>${esc(f.name)}</h2><p class="vs__t">${r ? `<b>${r.trickName}.</b> ${r.trickText}` : `Trận bóng với <b>${b.name}</b>, cấp ${f.level}. Thua mất ${run.s.day} uy tín.`}</p></span>${ICON.info}</button>` + body(`
      <div class="lk"><span class="a"><b>${a}</b> khoá của bạn</span>${ICON.lock}<span class="b">của nó <b>${z}</b></span><u><i class="mi" style="flex:${a}"></i><i class="fi" style="flex:${z}"></i></u></div>
      <button class="btn" data-a="peek">${ICON.eye}${peek ? 'Xem quay của mình' : 'Xem quay đối thủ'}</button>
      <div class="stances" role="radiogroup" aria-label="Thế phóng">${Object.entries(STANCES).map(([k, v]) => `<button class="stance ${k === stance ? 'on' : ''}" role="radio" aria-checked="${k === stance}" data-st="${k}">${ICON[k]}${v.name}</button>`).join('')}</div>
      <p class="habit">${run.s.day === 1 ? '<b>Luật chính:</b> khi va chạm, món nằm ở cung chạm đối thủ sẽ ra đòn.' : `${st.text.replace(/\.$/, '')}. Nó hay phóng <b>${STANCES[h].name}</b>${st.beats === h ? ', bạn được lợi một chút' : STANCES[h].beats === stance ? ', bạn hơi thiệt' : ''}.`}</p>`) + foot('<button class="btn btn--big" data-a="fight">Vào sân</button>');
  },
};
/** Một món trong danh sách: hình, tên, dòng ngắn. */
const itemRow = (x) => `<button class="irow t${x.tier}" data-info="${x.id}" data-tier="${x.tier}"><img src="${thumb(x)}" alt=""><span><b>${esc(nameOf(x.id, x.tier))}</b>${partLine(x)}</span></button>`;
/** Xem kỹ một quay dị trước khi nhận trận: bàn của nó, khoá, món và bí kíp có thể nhận. */
function foeSheet(i) {
  const o = run.s.phase.opts[i], r = RIVAL[o.id], f = run.rivalSpec(o), sp = run.spoils(o), mine = realLock(run.spec()), its = realLock(f);
  const names = f.ring.slice().sort((a, b) => a.at - b.at).map(itemRow).join('');
  return `<div class="detail foe"><header class="dh"><img class="dh__pic" src="${art(r.art)}" alt="" style="object-fit:cover"><div><h3>${r.name}</h3><p class="dh__meta">${cost(o.gold)} và ${o.xp} XP nếu thắng${BUILD[r.build] ? `. Lối ${BUILD[r.build].name}` : ''}</p></div></header><div class="db">
    <p><b>${r.trickName}.</b> ${mark(r.trickText)}</p><div class="lk"><span class="a"><b>${mine}</b> khoá của bạn</span>${ICON.lock}<span class="b">của nó <b>${its}</b></span><u><i class="mi" style="flex:${mine}"></i><i class="fi" style="flex:${its}"></i></u></div>
    <h4>Món nó đang lắp</h4><div class="rows">${names}</div>
    ${sp.parts.length || sp.teach.length ? `<h4>Chỉ nó mới có</h4><div class="rows">${[...sp.parts.map((id) => itemRow({ id, tier: PART[id].tier })), ...sp.teach.map((t) => `<button class="irow" data-trinfo="${t}"><span><b>Bí kíp ${esc(TRAINING[t].name)}</b>${trBrief(t, mark)}</span></button>`)].join('')}</div>` : ''}</div>
    <footer class="detail__act"><button class="btn" data-m="sheet">Xem con khác</button><button class="btn btn--go" data-duel="${i}">Đánh con này</button></footer></div>`;
}
function hint() { const s = run.s; if (s.day > 1) return ''; return ['Mua món rồi kéo lên cung trống.', 'Món nặng đặt đối diện nhau cho cân.', '', 'Hai món giống nhau tự ghép lên bậc.'][s.hour] || ''; }

function render() {
  if (!run) return; const ph = run.s.phase; if (ph.kind === 'over') return showEnd();
  const key = ph.kind + run.s.day + run.s.hour + (ph.id || ''); if (key !== lastPhase) { lastPhase = key; peek = false; panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in'); }
  panel.innerHTML = PANEL[ph.kind](ph); panel.dataset.kind = ph.kind; app.dataset.pick = ph.kind === 'upgrade' || ph.kind === 'transmute' ? ph.kind : ''; app.dataset.cap = tierCap(run.s.day); app.dataset.day = run.s.day;
  const f = peek && ph.foe; shop.core = f ? f.core : run.s.beast; shop.setTop(f ? { core: f.core, ring: f.ring, disk: f.disk, joint: f.joint, tip: f.tip, ...(f.rival && { rival: f.rival, mass: RIVAL[f.rival].mass || 0 }) } : topSpec());
  renderHud(); renderStats(); if (!f) renderShape(); renderBench(); renderOver(); save();
}
/** Khoảnh khắc biến hình: đời cũ loé lên thành đời mới, dán bùa, tôi luyện, thành lối. Không chặn tay, tự tan. */
let forgeT; const forgeEl = $('#forge');
function forge(kind, { it, c, b, all }) {
  const pic = (x, t, cls = '') => `<img class="${cls}" src="${thumb({ id: x, tier: t })}" alt="">`; let h = '', el = b ? b.el : PART[it.id].el, ms = 1150;
  if (kind === 'up') h = `<div class="forge__pics">${pic(it.id, Math.max(0, it.tier - 1), 'old')}${pic(it.id, it.tier, 'new')}</div><b>${esc(nameOf(it.id, it.tier))}</b><span>Lên đời ${TIERS[it.tier]}</span>`;
  else if (kind === 'charm') { el = CHARMS[c].el; h = `<div class="forge__pics">${pic(it.id, it.tier, 'new')}<i>✦</i></div><b>${CHARMS[c].name}</b><span>dán lên ${esc(nameOf(it.id, it.tier))}</span>`; }
  else if (kind === 'temper') h = `<div class="forge__pics">${pic(it.id, it.tier, 'new')}</div><b>+${it.plus}</b><span>${esc(nameOf(it.id, it.tier))} ra đòn mạnh hơn ${it.plus * 12}%</span>`;
  else { ms = all ? 3200 : 2600; play('ui_build', { vary: 0, rate: all ? 1 : 1.12 }); if (all) later2(() => play('crowd_cheer', { vol: 0.8 }), 350); const own = run.all().map((x) => x.it); h = `<em>${all ? '★ TRỌN BỘ ★' : 'THÀNH LỐI'}</em><strong>${b.name}</strong><div class="forge__row">${[...b.key, ...b.plus].filter((i) => own.some((o) => o.id === i)).slice(0, 6).map((i, k) => { const o = own.find((x) => x.id === i); return `<img style="--k:${k}" src="${thumb(o)}" alt="">`; }).join('')}</div><span>${b.text}</span>`; }
  forgeEl.style.setProperty('--el', ELEMENTS[el].color); forgeEl.style.setProperty('--hot', ELEMENTS[el].hot); forgeEl.className = ''; forgeEl.innerHTML = h; void forgeEl.offsetWidth; forgeEl.className = 'on f-' + kind + (all ? ' f-all' : ''); clearTimeout(forgeT); forgeT = setTimeout(() => { forgeEl.className = ''; }, ms);
}
const later2 = (f, ms) => setTimeout(f, ms);
/** Sau màn biến hình, món rơi về đúng cung, bắn tia theo hệ và cả con quay giật một vòng. */
const land = (e, el) => later2(() => { if (screen !== 'run') return; const f = run.find(e.it.uid), z = f?.loc; if (!z) return; const at = z.zone === 'inlay' ? null : z; if (at && at.zone !== 'bench') { shop.pop(shop.key(at.zone === 'ring' ? { zone: 'ring', at: f.it.at } : at)); shop.burst(at.zone, f.it.at || 0, PART[e.it.id].size || 1, ELEMENTS[el || PART[e.it.id].el].color); } play('ui_snap', { rate: 0.8 }); shop.whirl(12); }, 880);
/** Chỉ tay ba bước cho lượt đầu tiên: khoá, cân bằng, lối chơi. Chạm đâu cũng qua bước. */
const COACH = [['#over3d', 'Con quay xoay và va vào đối thủ. Cung nào chạm thì món ở cung đó ra đòn.'], ['.stat--lock', 'Khoá là máu. Về 0 thì con quay bung ra và bạn thua.'], ['.stat--bal', 'Món nặng dồn một bên thì quay lắc, mau hết sức.'], ['.hud__day', 'Một ngày: ghé 2 chỗ, đánh quay dị, ghé 1 chỗ, rồi đấu trận bóng. Thắng 10 trận bóng là vô địch.']];
function coach() {
  if (meta.coached || !run || run.s.phase.kind !== 'choose' || $('#coach')) return; let i = 0; const el = document.createElement('div'); el.id = 'coach'; app.append(el);
  const step = () => {
    const c = COACH[i++], t = c && $(c[0]); if (!t) { el.remove(); meta.coached = 1; saveMeta(); return; }
    const r = t.getBoundingClientRect(), g = 4; el.innerHTML = `<i style="left:${r.left - g}px;top:${r.top - g}px;width:${r.width + g * 2}px;height:${r.height + g * 2}px"></i><div><small>${i}/${COACH.length}</small><p>${c[1]}</p><button class="btn btn--go">${i < COACH.length ? 'Tiếp' : 'Bắt đầu'}</button></div>`;
    const b = $('div', el), w = b.offsetWidth, h = b.offsetHeight, big = r.width > innerWidth * 0.45, x = big ? (r.left > w + 24 ? r.left - w - 14 : r.left + (r.width - w) / 2) : r.left, y = big ? (r.left > w + 24 ? r.top + (r.height - h) / 2 : r.top - h - 14) : r.bottom + 14 + h > innerHeight ? r.top - h - 14 : r.bottom + 14;
    b.style.left = Math.max(12, Math.min(innerWidth - w - 12, x)) + 'px'; b.style.top = Math.max(12, Math.min(innerHeight - h - 12, y)) + 'px';
  };
  el.addEventListener('click', (e) => { e.stopPropagation(); play('ui_click'); step(); }); step();
}
/** Phát lại nhật ký của run thành tiếng và chuyển động. */
function flush() {
  for (const e of run.log.splice(0)) {
    if (e.k === 'buy') play('ui_buy'); else if (e.k === 'sell') { play('ui_sell'); toast(`Bán ${nameOf(e.it.id, e.it.tier)}, được ${e.g} vàng.`); }
    else if (e.k === 'reroll') play('ui_reroll'); else if (e.k === 'level') { play('ui_levelup'); shop.whirl(30); }
    else if (e.k === 'place') { play('ui_snap'); later(() => shop.pop(shop.key(e.loc.zone === 'ring' ? { zone: 'ring', at: e.it.at } : e.loc))); }
    else if (e.k === 'merge') { play('ui_merge', { rate: 1 + e.it.tier * 0.06 }); forge('up', { it: e.it }); land(e); }
    else if (e.k === 'gain') { play('ui_buy'); toast((e.src ? nameOf(e.src.id, e.src.tier) + ': n' : 'N') + gainText(e).slice(1)); } else if (e.k === 'learn') { play('ui_levelup'); toast(`Học được ${trName(e.id)}.`); }
    else if (e.k === 'spawn') { play('ui_snap'); toast(e.g ? `Rương đầy, ${nameOf(e.it.id, e.it.tier)} đổi thành ${e.g} vàng.` : `Trong rương có thêm ${nameOf(e.it.id, e.it.tier)}.`); }
    else if (e.k === 'charm') { play('ui_merge', { rate: 1.2 }); forge('charm', { it: e.it, c: e.id }); land(e, CHARMS[e.id].el); }
    else if (e.k === 'tune') { play(e.m ? 'grind' : 'ui_snap', { rate: e.m > 0 ? 0.8 : 1.3 }); toast(e.m ? `${nameOf(e.it.id, e.it.tier)}: ${e.m > 0 ? 'đắp chì, nặng thêm 60%' : 'khoan lỗ, nhẹ đi 40%'}` : `${nameOf(e.it.id, e.it.tier)}: trả lại nguyên bản`); later(() => { if (e.loc.zone === 'ring') { shop.focus(e.it.at, PART[e.it.id].size); setTimeout(() => shop.burst('ring', e.it.at, PART[e.it.id].size, e.m > 0 ? '#c3ccd8' : '#ffd98a'), 180); } }); }
    else if (e.k === 'temper') { play('ui_merge', { rate: 0.8 }); forge('temper', { it: e.it }); land(e); }
    else if (e.k === 'inlay') { play('ui_snap', { rate: 1.3 }); toast(`Khảm ${nameOf(e.it.id, e.it.tier)} vào ${nameOf(e.host.id, e.host.tier)}.`); }
    else if (e.k === 'fate') { play('ui_levelup'); toast('Còn một mạng cuối! Được 15 vàng và nâng một part.'); }
    else if (e.k === 'day') toast(`Ngày ${e.day}. Thu nhập ${e.income} vàng.`);
  }
}
const pend = []; const later = (f) => pend.push(f);
const gainText = (g) => 'Nhận ' + [g.gold && `${g.gold} vàng`, g.xp && `${g.xp} kinh nghiệm`, g.lock && `${g.lock} khoá tối đa`, g.prestige && `${g.prestige} uy tín`, g.income && `${g.income} thu nhập mỗi ngày`, g.rage && `${g.rage} Nộ đầu trận`].filter(Boolean).join(', ') + '.';
function act(r) { if (r && !r.ok) { play('ui_error'); toast(r.why, true); run.log.length = 0; return false; } closeSheet(); flush(); render(); pend.splice(0).forEach((f) => f()); coach(); return true; }

// ───────────── Tờ chi tiết
let sheetAt = 0, sheetBack = '';
/** Tờ chi tiết mở ở phía đối diện chỗ vừa chạm: chạm hàng trong bảng thì tờ nằm trên xưởng, chạm món trên con quay thì tờ nằm trên bảng. */
const sideOf = (el) => (el?.closest?.('#sheet') ? sheet.dataset.side : el?.closest?.('#panel') ? 'work' : 'panel');
function openSheet(html, side = 'panel', from) {
  clearTimeout(sheetT); sheetBack = from && sheet.className ? sheet.firstElementChild.outerHTML : ''; // mở từ trong tờ khác thì có nút quay lại tờ cũ
  sheet.innerHTML = html + (sheetBack ? `<button class="sheet__x sheet__b" data-m="prev" aria-label="Quay lại">${ICON.back}</button>` : '') + `<button class="sheet__x" data-m="sheet" aria-label="Đóng">${ICON.x}</button>`; if (sheet.dataset.side !== side) { sheet.style.transition = 'none'; sheet.dataset.side = side; void sheet.offsetWidth; sheet.style.transition = ''; } { const d = $('.db', sheet); if (d && $('.brief', d) && d.scrollHeight > d.clientHeight + 2) sheet.firstElementChild.classList.add('tight'); } sheet.className = 'on'; camSpot(); sheetAt = performance.now(); play('ui_click'); }
function sheetOwned(uid, side) {
  const f = owned(uid); if (!f) return; const ph = run.s.phase.kind, { it, loc } = f, p = PART[it.id], picking = ['upgrade', 'transmute', 'charm'].includes(ph); let a = '';
  const sell = sellOf(it) ? `<button class="btn" data-do="sell" data-v="${uid}">${sellText(it)}</button>` : '';
  if (ph === 'upgrade') a = it.tier < tierCap(run.s.day) ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Nâng lên ${TIERS[it.tier + 1]}</button>` : `<span class="muted">${it.tier > 2 ? 'Đã ở bậc cao nhất.' : `Từ ngày ${it.tier < 2 ? 4 : 8} mới nâng tiếp được.`}</span>`;
  else if (ph === 'transmute') a = p.slot === 'ring' ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Đổi món này</button>` : '<span class="muted">Chỉ đổi được part vòng.</span>';
  else if (ph === 'charm' && p.slot === 'ring') a = `<button class="btn btn--go" data-do="stick" data-v="${uid}">Dán ${CHARMS[charmPick]?.name || 'bùa'}</button>`;
  else if (p.slot === 'bag') a = sell;
  else a = `${loc.zone === 'bench' ? `<button class="btn btn--go" data-do="equip" data-v="${uid}">Lắp vào</button>` : p.starter && !it.tier ? '' : `<button class="btn" data-do="store" data-v="${uid}">Cất kho</button>`}${sell}`;
  let tw = ''; if (!picking && p.slot === 'ring') tw = `<button class="btn ${it.mod === -1 ? 'on' : ''}" data-do="drill" data-v="${uid}">Khoan lỗ<small>${it.mod === -1 ? 'gỡ ra' : 'nhẹ 40% ' + cost(2)}</small></button><button class="btn ${it.mod === 1 ? 'on' : ''}" data-do="lead" data-v="${uid}">Đắp chì<small>${it.mod === 1 ? 'gỡ ra' : 'nặng 60% ' + cost(2)}</small></button>${run.canTemper(it) ? `<button class="btn" data-do="temper" data-v="${uid}" ${run.s.gold < run.temperCost(it) ? 'disabled' : ''}>Tôi luyện<small>mạnh 12% ${cost(run.temperCost(it))}</small></button>` : ''}`;
  openSheet(detail(it, { actions: a, own: true, tweak: tw, facts: p.slot === 'bag' ? fact('Để trong kho là chạy', 'Món này không lắp lên con quay. Để trong kho là có tác dụng.') + (run.bagLock > 1 ? fact(`${icon('lock')}×${String(run.bagLock).replace('.', ',')}`, `Bạn đang cấp ${run.s.level}: khoá món này cho được nhân ${String(run.bagLock).replace('.', ',')}.`) : '') : loc.zone === 'bench' ? newFacts(it) : comboFacts(it) }), side);
}
const DO = {
  temper: (v) => act(run.temper(v)), drill: (v) => act(run.tune(v, -1)), lead: (v) => act(run.tune(v, 1)),
  stick: (v) => act(run.pick({ uid: v, charm: charmPick })),
  pick: (v) => act(run.pick(v)), sell: (v) => act(run.sell(v)), store: (v) => act(run.move(v, { zone: 'bench' })),
  equip: (v) => { const { it } = owned(v), z = PART[it.id].slot; if (z !== 'ring') return act(run.move(v, { zone: z })); const a = run.freeAt(it); act(run.move(v, { zone: 'ring', at: a >= 0 ? a : 0 })); },
  buy: (v) => act(run.buy(v)), take: (v) => act(run.pick(v)),
};

// ───────────── Kéo thả
function dropAt(x, y, it) {
  const p = PART[it.id], R = over3d.getBoundingClientRect(), b = $('.bench__slots').getBoundingClientRect(), s = panel.getBoundingClientRect();
  if (y > b.top - 8 && x > b.left - 20 && x < b.right + 20 && y < b.bottom + 24) { const l = $$('.bench__slots > *'), i = l.findIndex((e) => { const q = e.getBoundingClientRect(); return x >= q.left && x <= q.right && y >= q.top && y <= q.bottom; }); return { zone: 'bench', i: i < 0 ? 0 : i }; }
  if (x > R.left && x < R.right && y > R.top - 20 && y < R.bottom) {
    if (p.slot === 'bag') return { zone: 'bench', i: 0 };
    if (p.slot !== 'ring') return { zone: p.slot };
    let best = null; for (let i = 0; i < run.open; i++) { const a = shop.anchor('ring', i), d = Math.hypot(a.x - (x - R.left), a.y - (y - R.top)); if (!best || d < best.d) best = { d, i }; }
    if (best.d > Math.max(150, R.width * 0.3)) return null; let at = best.i - Math.floor((p.size - 1) / 2); if (run.open < 6) at = Math.max(0, Math.min(run.open - p.size, at)); else at = (at + 6) % 6; return at < 0 || p.size > run.open ? null : { zone: 'ring', at };
  }
  if (x > s.left && x < s.right && y > s.top && y < s.bottom) return { zone: 'panel' };
  return null;
}
function beginDrag(e, d) {
  if (drag) endDrag({ pointerId: drag.id }, true); // ngón thứ hai chạm vào thì bỏ lần kéo trước, không để ảnh kéo kẹt lại
  drag = { ...d, side: sideOf(e.target), x0: e.clientX, y0: e.clientY, id: e.pointerId, on: false, el: e.target.closest('.card,.pin,.bodychip') };
}
addEventListener('pointerdown', (e) => {
  unlock(); if (screen !== 'run' || e.button || busy || peek) return; const t = e.target.closest('[data-stock],[data-loot],[data-uid]'); if (!t || !modal.hidden) return;
  if (t.dataset.stock != null) { const x = run.s.phase.stock?.[+t.dataset.stock]; if (x && !x.sold) beginDrag(e, { from: 'stock', i: +t.dataset.stock, it: x.it }); }
  else if (t.dataset.loot != null) beginDrag(e, { from: 'loot', i: +t.dataset.loot, it: run.s.phase.opts[+t.dataset.loot] });
  else { const f = owned(+t.dataset.uid); if (f) beginDrag(e, { from: 'own', uid: +t.dataset.uid, it: f.it }); }
});
/** Thử đặt món vào bản sao của bàn rồi báo hậu quả ngay khi còn đang kéo. */
function preview(loc) {
  const tip = $('#dragtip'); tip.className = ''; if (!loc || !drag || !['ring', 'disk', 'joint', 'tip'].includes(loc.zone)) return renderShape();
  const c = new Run(structuredClone(run.s)), it = drag.from === 'own' ? c.find(drag.uid)?.it : structuredClone(drag.it); if (!it) return; const was = new Set(run.s.ring.map((r) => r.uid)), size = (id) => PART[id].size, before = activeCombos(run.s.ring, size).map((k) => k.name);
  const host = loc.zone === 'ring' && c.occupied(it)[loc.at], inl = host && c.canInlay(it, host), ok = drag.from === 'own' ? c.move(drag.uid, loc).ok : c.receive(it, loc).ok; if (!ok) { tip.textContent = 'Không đủ chỗ ở đây'; tip.className = 'on bad'; return renderShape(); }
  const now = new Set(c.s.ring.map((r) => r.uid)), gone = [...was].filter((u) => !now.has(u) && u !== it.uid), after = new Set(activeCombos(c.s.ring, size).map((k) => k.name)), lost = before.filter((n) => !after.has(n)), won = [...after].filter((n) => !before.includes(n)), nm = (u) => { const x = run.find(u); return nameOf(x.it.id, x.it.tier); };
  for (const u of gone) $(`.pin[data-uid="${u}"]`, over3d)?.classList.add('bump');
  const t = [inl && `Khảm vào ${nameOf(host.id, host.tier)}`, gone.length && `${gone.map(nm).join(', ')} về rương`, lost.length && `mất ${lost.join(', ')}`, won.length && `sáng ${won.join(', ')}`].filter(Boolean).join(' · ');
  if (t) { tip.textContent = t; tip.className = 'on' + (lost.length || gone.length ? ' bad' : ''); } renderShape(c.s);
}
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.on) { if (Math.hypot(dx, dy) < 9) return; drag.on = true; closeSheet(); drag.g = document.createElement('img'); drag.g.src = thumb(drag.it); drag.g.className = 'ghost-img'; document.body.append(drag.g); drag.el?.classList.add('is-lifted'); app.classList.add('is-drag'); app.dataset.drag = drag.from; play('ui_click'); }
  const touch = e.pointerType === 'touch' ? 34 : 0; drag.g.style.transform = `translate(${e.clientX}px,${e.clientY - touch}px) translate(-50%,-50%) rotate(${Math.max(-14, Math.min(14, dx * 0.05))}deg)`;
  const loc = dropAt(e.clientX, e.clientY - touch, drag.it), k = JSON.stringify(loc); if (k === drag.k) return; drag.k = k; drag.loc = loc;
  for (const s of $$('.sock,.pin,.bodychip', over3d)) s.classList.remove('hot', 'bump'); app.dataset.over = loc?.zone || ''; preview(loc);
  if (loc?.zone === 'ring') { const n = PART[drag.it.id].size; for (let i = 0; i < n; i++) { const c = (loc.at + i) % 6; $(`[data-sock="${c}"]`, over3d)?.classList.add('hot'); for (const r of run.s.ring) if (r !== drag.it) for (let j = 0; j < PART[r.id].size; j++) if ((r.at + j) % 6 === c) $(`[data-ring="${r.at}"]`, over3d)?.classList.add('hot'); } } else if (loc && SLOTS.includes(loc.zone)) $(`[data-body="${loc.zone}"]`, over3d)?.classList.add('hot');
});
const endDrag = (e, cancel) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; d.g?.remove(); d.el?.classList.remove('is-lifted'); app.classList.remove('is-drag'); app.dataset.over = ''; if (d.on) { $('#dragtip').className = ''; if (run && screen === 'run') renderShape(); }
  if (cancel) return;
  if (!d.on) { // chạm: mở chi tiết
    if (d.from === 'stock') { const x = run.s.phase.stock[d.i], poor = x.cost > run.s.gold; openSheet(detail(d.it, { facts: newFacts(d.it), actions: `<button class="btn btn--go" data-do="buy" data-v="${d.i}" ${poor ? 'disabled' : ''}>${poor ? `Còn thiếu ${x.cost - run.s.gold} vàng` : `Mua ${cost(x.cost)}`}</button>` }), 'work'); }
    else if (d.from === 'loot') openSheet(detail(d.it, { facts: newFacts(d.it), actions: `<button class="btn btn--go" data-do="take" data-v="${d.i}">Lấy món này</button>` }), 'work');
    else sheetOwned(d.uid, d.side);
    return;
  }
  const l = d.loc; if (!l) return; if (l.zone === 'panel') { if (d.from === 'own') act(run.sell(d.uid)); return; }
  if (d.from === 'own') act(run.move(d.uid, l));
  else if (d.from === 'stock') act(run.buy(d.i, l));
  else { // chiến lợi phẩm: nhận rồi đặt đúng chỗ đã thả
    const r = run.pick(d.i); if (r.ok && r.it && !r.merged) run.move(r.it.uid, l); act(r);
  }
};
addEventListener('pointerup', (e) => endDrag(e)); addEventListener('pointercancel', (e) => endDrag(e, true));

// ───────────── Màn ngang: điện thoại đang dọc thì xin toàn màn hình và khoá ngang ngay trong lần bấm vào chơi.
// Máy không cho khoá (iPhone) thì nhắc xoay máy; ai thích dọc vẫn chơi dọc được.
const rot = $('#rotate'), upright = () => innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches;
async function sideways() {
  if (!upright() || opts.tall) return; let top = window; try { if (window.parent !== window && window.parent.document) top = window.parent; } catch { /* trang nhúng khác nguồn */ }
  try { const d = document.documentElement; if (!document.fullscreenElement && !top.document.fullscreenElement) await d.requestFullscreen?.({ navigationUI: 'hide' }); await screen0.orientation.lock('landscape'); } catch { /* máy không cho khoá */ }
  setTimeout(askTurn, 700);
}
function askTurn() { rot.hidden = !(upright() && !opts.tall && screen !== 'title'); }
addEventListener('resize', () => { if (!rot.hidden || upright()) askTurn(); });
rot.addEventListener('click', (e) => { const v = e.target.closest('[data-r]')?.dataset.r; if (!v) return; e.stopPropagation(); play('ui_click'); if (v === 'tall') { opts.tall = true; localStorage.setItem('conquay.tall', 1); rot.hidden = true; } else sideways(); });

// ───────────── Bấm
document.addEventListener('click', async (e) => {
  const q = (n) => e.target.closest(`[data-${n}]`)?.dataset[n], tEl = e.target.closest('button'); if (tEl?.disabled) return; let v;
  if ((v = q('t'))) { play('ui_click'); if (/^(continue|new|pro)$/.test(v)) sideways(); if (v === 'continue') { run = loadRun(); lastPhase = ''; go('run'); layout(); render(); } else if (v === 'new') { const r = loadRun(); if (r && r.s.phase.kind !== 'over' && r.s.day > 1) openModal(`<h2>Bỏ lượt đang chơi?</h2><p>${BEASTS[r.s.beast].name} đang ở ngày ${r.s.day}, thắng ${r.s.wins} trận. Chơi lượt mới là mất lượt này.</p><div class="row"><button class="btn" data-m="close">Giữ lại</button><button class="btn btn--bad" data-m="fresh">Chơi lượt mới</button></div>`); else showBeasts(); } else if (v === 'codex') showCodex(); else if (v === 'book') { closeModal(); showBook(); } else if (v === 'pro') { go('pro'); showPro($('#pro')); } else if (v === 'settings') settings(); else if (v === 'back') { if (bookFrom === 'run' && run) { go('run'); layout(); render(); } else showTitle(); } else if (v === 'title') showTitle(); return; }
  if ((v = q('m'))) { play('ui_click'); if (v === 'sheet') closeSheet(); else if (v === 'prev') openSheet(sheetBack, sheet.dataset.side); else { closeModal(); if (v === 'fresh') showBeasts(); } return; }
  if (screen === 'pro' && modal.hidden && proClick(e, $('#pro'), watchPro)) return play('ui_click');
  if ((v = q('b'))) { play('ui_click'); return showBeasts(v); }
  if ((v = q('start'))) { play('ui_levelup'); run = Run.create(v); lastPhase = ''; meta.runs++; saveMeta(); go('run'); layout(); render(); shop.k = 0; shop.whirl(34); return; }
  if ((v = q('cs'))) { play('ui_click'); return showCodex(v, +q('ct')); }
  if ((v = q('set'))) { if (v === 'sfx' || v === 'music') setPref(v, !soundPref[v]); else if (v === 'reduce') { opts.reduce = !opts.reduce; localStorage.setItem('conquay.reduce', opts.reduce ? 1 : 0); viewP?.then((x) => { x.reduce = x.post.reduce = opts.reduce; if (x.fx) x.fx.reduce = opts.reduce; }); } else if (v === 'quality') { const l = ['auto', 'low', 'mid', 'high']; opts.quality = l[(l.indexOf(opts.quality) + 1) % 4]; localStorage.setItem('conquay.quality', opts.quality); resetView(); } else if (v === 'tall') { opts.tall = !opts.tall; localStorage.setItem('conquay.tall', opts.tall ? 1 : 0); closeModal(); if (!opts.tall) sideways(); else { try { screen0.orientation.unlock(); } catch { /* chưa khoá */ } } return; } else if (v === 'quit') { closeModal(); return showTitle(); } play('ui_click'); return settings(); }
  if ((v = q('do'))) return DO[v](+q('v'));
  const sd = sideOf(e.target), card0 = e.target.closest('.detail');
  if (q('more')) { play('ui_click'); tEl.textContent = card0.classList.toggle('is-full') ? 'Thu gọn' : 'Chi tiết'; $('.db', card0).scrollTop = 0; return; }
  if (q('tweak')) { play('ui_click'); tEl.classList.toggle('on', card0.classList.toggle('is-tweak')); return; }
  if ((v = q('trinfo'))) return openSheet(note(trName(v), `<p class="el-${TRAINING[v.split('@')[0]].el}">${mark(trText(v))}</p>${terms(trText(v), 9)}`, 'Bí kíp, có tác dụng tới hết lượt'), sd, e.target.closest('#sheet'));
  if (card0 && !e.target.closest('button')) { const x = e.target.closest('[data-exp]')?.dataset.exp, one = q('ic'), row = e.target.closest('.bl'), say = x ? esc(x) : one ? explain(one) : row ? [...new Set($$('[data-ic]', row).map((n) => n.dataset.ic))].slice(0, 3).map(explain).join('<br>') : ''; const o = $('.say', card0); if (o) { o.innerHTML = say; o.classList.toggle('on', !!say); clearTimeout(o.t); if (say) { play('ui_click'); o.t = setTimeout(() => o.classList.remove('on'), 4500); } } if (say) return; }
  if ((v = q('info'))) { const tier = +(q('tier') || 0); return openSheet(detail({ id: v, tier }), sd, e.target.closest('#sheet')); }
  if ((v = q('tip'))) return openSheet(tipSheet(v), sd);
  if (screen !== 'run' || !run || busy) return;
  if ((v = q('choose'))) { play('ui_click'); return act(run.choose(+v)); }
  if ((v = q('gift'))) { play('ui_buy'); return act(run.takeGift(+v)); }
  if ((v = q('charm'))) { charmPick = v; play('ui_click'); return render(); }
  if ((v = q('ev'))) return act(run.pickEvent(+v));
  if ((v = q('tr'))) return act(run.pick(+v));
  if ((v = q('rival'))) return openSheet(foeSheet(+v), 'work');
  if ((v = q('duel'))) { play('ui_click'); return act(run.chooseRival(+v)); }
  if ((v = q('st'))) { stance = v; play('ui_click'); return render(); }
  if ((v = q('a'))) { if (v === 'reroll') act(run.reroll()); else if (v === 'leave') { play('ui_click'); act(run.leave()); } else if (v === 'skip') act(run.pick(-1)); else if (v === 'level') act(run.claimLevel()); else if (v === 'peek') { peek = !peek; play('ui_click'); render(); } else if (v === 'fight') startFight(); return; }
  if (sheet.className === 'on' && performance.now() - sheetAt > 80 && !e.target.closest('#sheet')) closeSheet();
});
/** Tờ giải thích mở từ nhãn số: một tiêu đề, một câu trả lời, rồi mới tới chi tiết. */
const note = (t, h, meta = '') => `<div class="detail"><header class="dh"><div><h3>${t}</h3>${meta ? `<p class="dh__meta">${meta}</p>` : ''}</div></header><div class="db">${h}</div></div>`;
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!modal.hidden) $('[data-m=close]', modal)?.click(); else if (sheet.className) closeSheet(); });
function tipSheet(k) {
  const s = run?.s, P = (...l) => l.map((x) => `<p>${x}</p>`).join('');
  if (k === 'pool') return note('Sạp riêng', P('Mỗi linh thú có kho hàng riêng, sạp thường chỉ bán món trong kho đó.', 'Món của linh thú khác chỉ có ở Khách lạ, sự kiện và quái.'));
  if (k === 'lock') return note(`Khoá ${realLock(run.spec())}`, P('Khoá là máu của con quay. Về 0 thì con quay bung ra và bạn thua.', 'Tăng bằng cách lên cấp, lắp món Giáp, Vá, món hệ Đất hoặc Thép, và lắp món nặng.'));
  if (k === 'day') return note(`Ngày ${s.day}`, `<ul class="gain">${[['Ghé một chỗ', 'stall'], ['Ghé một chỗ', 'stall'], ['Đánh quay dị', 'swords'], ['Ghé một chỗ', 'stall'], ['Trận bóng', 'crown']].map(([t, i], n) => `<li>${t}<b>${n === s.hour ? 'bây giờ' : n < s.hour ? 'xong' : ''}</b></li>`).join('')}</ul>`, 'Mỗi ngày năm việc');
  if (k === 'foe') {
    const f = s.phase.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core], h = STANCES[run.habit], best = Object.values(STANCES).find((v) => v.beats === run.habit), rs = resonance(f).filter((x) => x.lv);
    return note(esc(f.name), `${r ? `<p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>` : `<p><b>${b.passiveName}.</b> ${mark(b.passiveText.replace(/[{}]/g, ''))}</p><p><b>${low(b.ultName)}.</b> ${mark(ultText(f.core, 1))}</p>`}${rs.map((x) => `<p class="el-${x.el}"><b style="color:var(--el)">Cộng hưởng ${elName(x.el)}.</b> ${RESO[x.el][x.lv > 1 ? 1 : 0]}.</p>`).join('')}
      <h4>Thế phóng</h4><p>Nó phóng <b>${h.name}</b> 7 trên 10 lần, chọn <b>${best.name}</b> thì khắc. Khắc đúng chỉ được lợi một chút, món trên vòng mới quyết định trận.</p><ul class="perks t2">${Object.values(STANCES).map((v) => `<li><b>${v.name}.</b> ${v.text}</li>`).join('')}</ul>
      <h4>Món nó đang lắp</h4><div class="rows">${f.ring.slice().sort((x, y) => x.at - y.at).map(itemRow).join('')}</div>`, s.phase.pvp ? `${b.name}, cấp ${f.level}. Thua mất ${s.day} uy tín` : 'Thua không mất uy tín');
  }
  if (k === 'win') return note(`Thắng ${s.wins} trên ${WIN_GOAL}`, P('Trận bóng cuối mỗi ngày đấu với con quay của người khác. Thắng đủ 10 trận bóng là vô địch.'));
  if (k === 'life') return note(`Uy tín ${s.prestige}`, P(`Thua trận bóng thì mất uy tín bằng số ngày. Hôm nay thua là mất ${s.day}.`, 'Hết uy tín là dừng lượt. Lần đầu hết sẽ được cứu một lần.'));
  if (k === 'gold') return note(`${s.gold} vàng`, P(`Đầu mỗi ngày nhận ${s.income} vàng. Vàng để dành được, không mất.`));
  if (k === 'lv') return note(`Cấp ${s.level}`, P(`Kinh nghiệm ${s.xp} trên ${XP_PER_LEVEL}. Mỗi giờ được 1, thắng trận được thêm.`, 'Lên cấp thì khoá dày hơn và có quà. Cấp 3, 5, 7 mở thêm cung trên vòng.'));
  if (k === 'build') { const b = run.build, own = new Set(run.all().map((x) => x.it.id)), L = (l) => `<div class="needs">${l.filter((i) => PART[i]).map((i) => `<button class="need ${own.has(i) ? 'ok' : ''}" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join('')}</div>`; return note(b.name, `<p>${b.text}</p><h4>Món chủ chốt</h4>${L(b.key)}<h4>Món đi kèm</h4>${L(b.plus)}`, `Lối chơi, thường thắng bằng cách làm đối thủ ${{ Bung: 'bung', Văng: 'văng sân', Cạn: 'cạn sức' }[b.win] || b.win}. Món xanh là đã có.`); }
  if (k === 'combo') return note('Tuyệt kỹ đang sáng', activeCombos(s.ring, (id) => PART[id].size).map((c) => `<p><b>${c.name}.</b> ${mark(c.text)}</p>`).join(''), 'Có được nhờ đặt đúng hai món kề nhau');
  if (k === 'bal') return note(`Cân bằng ${Math.round((1 - imbalance(s.ring).k) * 100)}%`, P('Món nặng dồn một bên thì con quay lắc, hao sức quay nhanh hơn tới 30%. Bù lại có cú đánh rất nặng.', 'Muốn cân thì đặt món nặng đối diện nhau.'));
  const foe = peek && s.phase.foe, src = foe || s, f = figures(src, foe?.rival ? RIVAL[foe.rival].mass || 0 : 0), rs = resonance(foe || run.spec()).filter((r) => r.n >= 2);
  return note(`Dáng ${f.h.name}`, `<div class="figs">${f.v.map(([n, v]) => `<div class="fig">${n}<span class="meter"><i style="width:${v}%"></i></span><b>${v}</b><small>${FIG[n]}</small></div>`).join('')}</div>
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
    openModal(verdict('win', `${esc(w.name)} thắng`, `${esc(l.name)} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây.`, '', '<button class="btn" data-m="again">Đấu lại</button><button class="btn btn--go" data-m="after">Cặp khác</button>', report(res, a, b)), 'is-end');
    again = (await new Promise((ok) => { const h = (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m) { modal.removeEventListener('click', h); ok(m); } }; modal.addEventListener('click', h); })) === 'again';
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử lại.', true); }
  fight.close(); busy = false; if (again) return watchPro(a, b);
  playMusic('music_shop'); go('pro'); showPro($('#pro'));
}
async function startFight() {
  peek = false; // đang xem quay đối thủ mà vào trận: sau trận phase.foe không còn là một con quay, để nguyên là màn trận đứng lại
  if (busy) return; busy = true; closeSheet(); if (lostGL) resetView(); const ph = run.s.phase, me = run.spec({ stance, ...(ph.edge && { edge: 1 }) }), foe = ph.foe, day = run.s.day; save();
  try {
    go('fight'); const res = await fight.run({ me, foe, seed: run.fightSeed(), arena: ph.pvp ? (day >= 7 ? 'temple' : 'market') : 'toyshop' });
    const out = run.finish(res); run.log.length = 0; save(); meta.best = Math.max(meta.best, run.s.wins); saveMeta();
    play(out.won ? 'victory' : 'defeat', { vary: 0 });
    const got = [out.gold && `${ICON.gold}+${out.gold}`, out.bonusGold && `${ICON.gold}+${out.bonusGold} đồng xu cổ`, out.xp && `+${out.xp} XP`, out.pvp && out.won && `${ICON.win}${run.s.wins}/${WIN_GOAL}`, out.lost && `<span class="bad">${ICON.prestige}-${out.lost}</span>`, out.edge && 'Đúng bài +2', res.chain >= 6 && `Liên hoàn x${res.chain}`, out.fate && '<span class="bad">Còn một mạng cuối</span>'].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
    openModal(verdict(out.won ? 'win' : 'lose', out.won ? 'Thắng' : 'Thua', `${esc(out.won ? foe.name : 'Bạn')} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây.`, `<p class="reward">${got}</p>${out.won ? '' : why(res, me, foe)}`, '<button class="btn btn--big" data-m="after">Tiếp tục</button>', report(res, me, foe)), 'is-end');
    await new Promise((ok) => { const h = (e) => { if (e.target.closest('[data-m="after"]')) { modal.removeEventListener('click', h); ok(); } }; modal.addEventListener('click', h); });
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử vào sân lại.', true); }
  fight.close(); playMusic('music_shop'); busy = false; go('run'); layout(); render(); shop.whirl(18);
}
/** Bảng kết quả: bên trái là phán quyết và nút, bên phải là món nào làm được gì. */
const verdict = (cls, t, line, more, btns, rep) => `<div class="vd"><h2 class="${cls}">${t}</h2><p>${line}</p>${more}<div class="row">${btns}</div></div>${rep}`;
/** Thua vì đâu và nên đổi gì: so số thật của trận vừa rồi, mỗi lần một lời khuyên. */
function why(res, me, foe) {
  const a = realLock(me), b = realLock(foe), my = res.total?.[0] ?? 0, his = res.total?.[1] ?? 0;
  const tip = res.how === 'out' ? 'Bạn bị hất khỏi sân. Thêm món nặng, đắp chì, hoặc đổi mũi bám sàn.' : res.how === 'spin' ? 'Bạn cạn sức quay. Đặt món nặng đối xứng cho cân, thêm món cho sức quay.' : a < b * 0.8 ? `Khoá của bạn thấp hơn ${b - a}. Thêm món Giáp, Vá, món hệ Đất hoặc Thép.` : my < his * 0.8 ? 'Đòn của bạn yếu hơn. Ghép hai món giống nhau để lên bậc, khảm món nhỏ vào món to.' : 'Sát nút. Đổi thế phóng để khắc đối thủ, hoặc xếp lại món cho kề nhau thành tuyệt kỹ.';
  return `<p class="detail__note"><b>Khoá ${a} đấu ${b}.</b> ${tip}</p>`;
}
function showEnd() {
  const s = run.s, won = s.phase.won; if (!s.counted) { s.counted = 1; if (won) meta.champ++; meta.best = Math.max(meta.best, s.wins); saveMeta(); save(); }
  go('end'); shop.visible = false; $('#end').innerHTML = `<img class="end__art" src="${art('beast-' + s.beast + '-strike')}" alt=""><div class="end__box"><h1 class="${won ? 'win' : ''}">${won ? 'Vô địch' : 'Hết uy tín'}</h1><p>${BEASTS[s.beast].name} dừng ở ngày ${s.day}. Kỷ lục của bạn: ${meta.best} trận thắng, ${meta.champ} lần vô địch.</p>
    <div class="end__row"><div class="end__wheel">${wheel(run.spec())}</div><div class="nums"><div><b>${s.wins}</b>thắng</div><div><b>${s.losses}</b>thua</div><div><b>${s.level}</b>cấp</div></div></div><div class="row"><button class="btn" data-t="title">Màn chờ</button><button class="btn btn--go" data-t="new">Chơi lượt mới</button></div></div>`;
  play(won ? 'victory' : 'defeat', { vary: 0 });
}

// ───────────── Vòng khung hình
function layout() { const r = over3d.getBoundingClientRect(); if (r.width > 0) { shop.resize(r.width, r.height); geo = null; if (run) placeOver(); } }
new ResizeObserver(layout).observe(over3d);
const vv = () => viewP?.then((v) => { const land = innerWidth > innerHeight; v.resize(innerWidth, innerHeight, land ? { top: Math.min(44, innerHeight * 0.1), right: 0, bottom: 0, left: 0 } : { top: 150, right: 0, bottom: 168, left: 0 }); }); addEventListener('resize', vv);
let lt = performance.now(), sized = false, wasWh = false;
function loop(t) {
  const dt = Math.min(0.1, (t - lt) / 1000); lt = t; requestAnimationFrame(loop);
  if (screen === 'run') { shop.frame(dt); const wh = shop.whirling; if (wh !== wasWh) over3d.classList.toggle('whirl', (wasWh = wh)); if (Math.abs(shop.k - shop.kGoal) > 0.002 || !sized) { placeOver(); sized = true; } }
  else if (screen === 'fight' && fight.view) { if (!fight.view.__sized) { fight.view.__sized = 1; vv(); } fight.view.frame(dt); fight.sync(); }
}
requestAnimationFrame(loop);
window.CQ = { get run() { return run; }, set run(r) { run = r; }, render, go, layout, shop, fight, getView, showEnd, Run, startFight, opts, costOf, scaleAt, get screen() { return screen; } };
showTitle(); $('#boot').remove(); window.READY = true;
setTimeout(() => getView().then(() => vv()).catch((e) => console.warn('chưa nạp được màn đấu', e.message)), 900);
