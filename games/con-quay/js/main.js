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
import { ICON, art, esc, card, detail, thumb, setThumbs, wheel, sellText, elName, mark, SLOT_NAME } from './ui/widgets.js';
import { unlock, play, playMusic, soundPref, setPref } from './audio.js';

setGhosts(GHOSTS);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), panel = $('#panel'), hud = $('#hud'), bench = $('#bench'), over3d = $('#over3d'), sheet = $('#sheet'), modal = $('#modal'), toastEl = $('#toast'), stats = $('#stats');
const KEY = 'conquay.run', META = 'conquay.meta';
const shop = new Workshop($('#shop')); setThumbs((id, t) => shop.thumb(id, t));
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
const go = (s) => { screen = s; app.dataset.screen = s; shop.visible = s === 'run'; closeSheet(); };

// ───────────── Màn chờ, chọn linh thú, bộ sưu tập
function showTitle() {
  go('title'); playMusic('music_shop'); const r = loadRun();
  $('#title .title__btns').innerHTML = `${r && r.s.phase.kind !== 'over' ? `<button class="btn btn--big" data-t="continue">Chơi tiếp<small>${BEASTS[r.s.beast].name}, ngày ${r.s.day}, ${r.s.wins} trận thắng</small></button>` : ''}
    <button class="btn ${r && r.s.phase.kind !== 'over' ? '' : 'btn--big'}" data-t="new">Lượt mới</button><button class="btn btn--pro" data-t="pro">Pro Build</button><button class="btn" data-t="codex">Bộ sưu tập</button><button class="btn" data-t="settings">Cài đặt</button>`;
}
function showBeasts(sel = 'chu-tuoc') {
  go('beasts'); const b = BEASTS[sel], el = $('#beasts'); el.style.setProperty('--el', ELEMENTS[b.el].color); el.style.setProperty('--hot', ELEMENTS[b.el].hot);
  el.innerHTML = `<img class="beasts__art" src="${art('beast-' + sel + '-rise')}" alt=""><div class="beasts__info"><h2>${b.name}</h2><p class="beasts__play">${b.play}</p>
    <dl><dt>${b.passiveName}</dt><dd>${mark(b.passiveText.replace(/[{}]/g, ''))}</dd><dt>${b.ultName}</dt><dd>${mark(ultText(sel, 1))}</dd><dt>Sạp riêng</dt><dd>${(() => { const n = PARTS.filter((p) => !p.starter && !p.src && inPool(sel, p)).length; return `${n} món riêng. Món của linh thú khác chỉ có ở Khách lạ, sự kiện và quái.`; })()}</dd></dl>
    <div class="beasts__start">${[...b.start, b.tip].map((id) => card({ id, tier: 0 }, { small: true, attrs: `data-info="${id}"` })).join('')}</div></div>
    <div class="beasts__pick">${BEAST_IDS.map((id) => `<button class="${id === sel ? 'on' : ''}" data-b="${id}" style="--el:${ELEMENTS[BEASTS[id].el].color}"><img src="${art('emblem-' + id)}" alt=""><span>${BEASTS[id].name}</span></button>`).join('')}</div>
    <div class="beasts__go"><button class="btn" data-t="title">Quay lại</button><button class="btn btn--big" data-start="${sel}">Chọn ${b.name}</button></div>`;
}
let bookFrom = 'title';
/** Sổ tay: lối chơi và tuyệt kỹ, để người mới biết mình có thể đi đâu. */
function showBook() {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const L = (l) => l.filter((i) => PART[i]).map((i) => `<button class="need" data-info="${i}" data-tier="${PART[i].tier}">${PART[i].name}</button>`).join(' ');
  $('#codex').innerHTML = `<header><h2>Sổ tay lối chơi</h2><button class="btn btn--sm" data-t="codex">Bộ sưu tập</button><button class="btn btn--sm" data-t="back">Đóng</button></header><div class="codex__grid codex__grid--book">${BUILDS.map((b) => `<div class="book el-${b.el}"><h3>${b.name}</h3><p>${b.text} <b>Kết liễu: ${b.win}.</b></p><p>${L(b.key)}</p><p class="muted">Kèm: ${L(b.plus)}</p></div>`).join('')}<h2 class="book__h">Tuyệt kỹ khi đặt kề nhau</h2>${COMBOS.map((c) => `<div class="book"><h3>${c.name}</h3><p>${L([c.need[0]].flat())} kề ${L([c.need[1]].flat())}</p><p>${mark(c.text)}</p></div>`).join('')}</div>`;
}
function showCodex(slot = 'ring', tier = 0) {
  if (screen !== 'codex') bookFrom = screen; go('codex'); const el = $('#codex');
  el.innerHTML = `<header><h2>Bộ sưu tập</h2><button class="btn btn--sm btn--pro" data-t="book">Sổ tay lối chơi</button><button class="btn btn--sm" data-t="back">Đóng</button></header><nav>${Object.entries(SLOT_NAME).map(([k, n]) => `<button class="chip ${k === slot ? 'on' : ''}" data-cs="${k}" data-ct="${tier}">${n}</button>`).join('')}<i></i>${TIERS.map((n, i) => `<button class="chip t${i} ${i === tier ? 'on' : ''}" data-cs="${slot}" data-ct="${i}">${n}</button>`).join('')}</nav>
    <div class="codex__grid">${PARTS.filter((p) => p.slot === slot).map((p) => `<div class="codex__cell" data-id="${p.id}" data-tier="${tier}"></div>`).join('')}</div>`;
  // Chỉ dựng ảnh cho ô sắp vào khung nhìn, mỗi khung hình tối đa chừng 9 ms.
  const cells = $$('.codex__cell', el), q = new Set(); let on = false;
  const step = () => { if (screen !== 'codex' || !cells[0]?.isConnected) return io.disconnect(); const t0 = performance.now(); for (const c of q) { q.delete(c); io.unobserve(c); c.innerHTML = card({ id: c.dataset.id, tier }, { attrs: `data-info="${c.dataset.id}" data-tier="${tier}"` }); if (performance.now() - t0 > 9) break; } if (q.size) requestAnimationFrame(step); else on = false; };
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) q.add(e.target); else q.delete(e.target); if (q.size && !on) { on = true; step(); } }, { root: $('.codex__grid', el), rootMargin: '300px 0px' }); for (const c of cells) io.observe(c);
}
function settings() {
  openModal(`<h2>Cài đặt</h2><div class="set"><span>Hiệu ứng tiếng</span><button class="btn btn--sm" data-set="sfx">${soundPref.sfx ? 'Đang bật' : 'Đang tắt'}</button></div><div class="set"><span>Nhạc nền</span><button class="btn btn--sm" data-set="music">${soundPref.music ? 'Đang bật' : 'Đang tắt'}</button></div>
    <div class="set"><span>Giảm chớp và rung</span><button class="btn btn--sm" data-set="reduce">${opts.reduce ? 'Đang bật' : 'Đang tắt'}</button></div>
    ${matchMedia('(pointer: coarse)').matches ? `<div class="set"><span>Hướng màn hình</span><button class="btn btn--sm" data-set="tall">${opts.tall ? 'Dọc' : 'Ngang'}</button></div>` : ''}
    <div class="set"><span>Chất lượng hình</span><button class="btn btn--sm" data-set="quality">${{ auto: 'Tự động', low: 'Thấp', mid: 'Vừa', high: 'Cao' }[opts.quality]}</button></div>
    ${run && screen === 'run' ? '<div class="set"><span>40 lối chơi, 36 tuyệt kỹ</span><button class="btn btn--sm btn--pro" data-t="book">Mở sổ tay</button></div><div class="set"><span>Lượt này</span><button class="btn btn--sm btn--bad" data-set="quit">Về màn chờ</button></div>' : ''}
    <p class="muted">Tranh minh hoạ vẽ bằng AI (Google Flow). Tiếng: ElevenLabs và Kenney (CC0). Chữ: Dela Gothic One, Be Vietnam Pro.</p><button class="btn btn--big" data-m="close">Xong</button>`);
}

// ───────────── Màn xưởng
function openModal(html, cls = '') { modal.innerHTML = `<div class="modal__box ${cls}">${html}</div>`; modal.hidden = false; }
const closeModal = () => { modal.hidden = true; modal.innerHTML = ''; };
function closeSheet() { sheet.className = ''; sheet.innerHTML = ''; }
const owned = (uid) => run.find(uid);
const hasTwin = (it) => { const h = run.heir(it); return h ? (h.it.tier < it.tier ? 'up' : 'twin') : false; };
const topSpec = () => ({ core: run.s.beast, ring: run.s.ring.map(({ id, tier, at, mod, in: q }) => ({ id, tier, at, ...(mod && { mod }), ...(q?.length && { in: q.map((x) => ({ id: x.id, mod: x.mod })) }) })), disk: run.s.disk, joint: run.s.joint, tip: run.s.tip });

function renderHud() {
  const s = run.s, H = { ghe: ICON.stall, pve: ICON.swords, pvp: ICON.crown };
  hud.innerHTML = `<div class="hud__lv" style="--x:${s.xp / XP_PER_LEVEL}"><img src="${art('emblem-' + s.beast)}" alt=""><b>${s.level}</b></div>
    <div class="hud__day"><b>Ngày ${s.day}</b><span>${HOURS.map((k, i) => `<i class="${i < s.hour ? 'past' : i === s.hour ? 'now' : ''} ${k}">${H[k]}</i>`).join('')}</span></div>
    <div class="hud__n" title="Trận bóng đã thắng">${ICON.win}<b>${s.wins}</b><small>/${WIN_GOAL}</small></div><div class="hud__n ${s.prestige <= s.day ? 'warn' : ''}" title="Uy tín">${ICON.prestige}<b>${s.prestige}</b></div>
    <div class="hud__n hud__gold" title="Vàng">${ICON.gold}<b>${s.gold}</b></div><button class="hud__menu" data-t="settings" aria-label="Cài đặt">${ICON.menu}</button>`;
}
/** Khoá tối đa đúng như lúc vào sân: dựng thử trận với chính bàn này, nên mũi, cộng hưởng, bí kíp đều đã tính. */
const lockMemo = new Map();
function realLock(spec) { const k = JSON.stringify([spec.core, spec.level, spec.lock, spec.ring, spec.disk, spec.joint, spec.tip, spec.launcher, spec.training, spec.rival]); let v = lockMemo.get(k); if (v == null) { try { v = Math.round(new Match(structuredClone(spec), { name: '', core: 'thep', level: 1, ring: [], training: [], disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } }, 1).t[0].lockMax); } catch { v = Math.round(spec.lock || lockAt(spec.level)); } if (lockMemo.size > 60) lockMemo.clear(); lockMemo.set(k, v); } return v; }
function renderStats() {
  const s = run.s, foe = peek && s.phase.foe, im = imbalance(foe ? foe.ring : s.ring), k = Math.round((1 - im.k) * 100), rs = resonance(foe || run.spec()).filter((r) => r.n >= 2).slice(0, 3);
  stats.innerHTML = `${foe ? '<span class="stat stat--foe">Quay đối thủ</span>' : ''}<span class="stat stat--lock">${ICON.lock}<b>${realLock(foe || run.spec())}</b></span><button class="stat stat--bal ${k < 55 ? 'warn' : ''}" data-tip="bal"><svg viewBox="-12 -12 24 24"><circle r="10.500" fill="none" stroke="currentColor" stroke-opacity=".45"/><circle r="2.600" cx="${Math.cos(im.a) * im.k * 8}" cy="${Math.sin(im.a) * im.k * 8}" fill="currentColor"/></svg><b>${k}%</b></button>
    ${rs.map((r) => `<button class="stat stat--el el-${r.el} ${r.lv ? 'on' : ''}" data-tip="${r.el}">${elName(r.el)} <b>${r.n}/${r.n >= 3 ? 5 : 3}</b></button>`).join('')}${s.training.length && !foe ? `<button class="stat" data-tip="tr">Bí kíp <b>${s.training.length}</b></button>` : ''}${buildChip()}`;
}
/** Bốn chỉ số dáng, thang 0..100, tính từ đúng các số mà trận đấu dùng. */
function figures(x, rm = 0) {
  const h = shapeOf(x, rm), tip = TIPS[PART[x.tip?.id]?.tipKind || 'semi'], c = (v) => Math.round(Math.max(4, Math.min(100, v)));
  return { h, v: [['Tốc độ', c((h.agil - 0.72) / 0.64 * 72 + tip.move * 9.5)], ['Trâu', c((h.lock - 0.9) / 0.26 * 100)], ['Lực va', c((h.total - 6) / 15 * 88 + 8)], ['Bền', c((h.rim * 1.5 + h.ring / 14) * 52 + (1 - tip.tipR / 0.012) * 42)]] };
}
let figOld = null, figT = 0;
function renderShape(ghost) {
  if (ghost) { const a = figures(run.s), g = figures(ghost); $('#shape').innerHTML = `<button class="pre"><b class="sz sz${g.h.cls}"><i style="--s:${g.h.scale}"></i>${g.h.name}</b>${g.v.map(([n, v], i) => { const d = v - a.v[i][1]; return `<span>${n}<u><i style="width:${v}%"></i></u>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</em>` : '<em></em>'}</span>`; }).join('')}</button>`; return; }
  const s = run.s, foe = peek && s.phase.foe, f = figures(foe || s, foe?.rival ? RIVAL[foe.rival].mass || 0 : 0), old = !foe && figOld?.run === run && !figOld.foe ? figOld : null, ch = old && old.v.some((x, i) => x[1] !== f.v[i][1]);
  if (ch) figT = performance.now(); const show = old && (ch || performance.now() - figT < 2200);
  const base = ch ? old.v : figOld?.base; const el = $('#shape'); el.innerHTML = `<button data-tip="shape"><b class="sz sz${f.h.cls}"><i style="--s:${f.h.scale}"></i>${f.h.name}</b>${f.v.map(([n, v], i) => { const d = show && base ? v - base[i][1] : 0; return `<span>${n}<u><i style="width:${v}%"></i></u>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</em>` : '<em></em>'}</span>`; }).join('')}</button>`;
  if (old && old.h.cls !== f.h.cls) { play('ui_snap', { rate: f.h.cls > old.h.cls ? 0.7 : 1.4 }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  figOld = { ...f, run, foe: !!foe, base };
}
/** Nếu lắp món này thì dáng đổi ra sao: thử đặt vào chỗ trống rồi so. */
function shapeDelta(it) {
  const s = run.s, p = PART[it.id]; if (!['ring', 'disk', 'joint', 'tip'].includes(p.slot) || run.find(it.uid)?.loc.zone === 'ring') return ''; let nx;
  if (p.slot === 'ring') { const at = run.freeAt(it), keep = at >= 0 ? s.ring : s.ring.slice(p.size); nx = { ...s, ring: [...keep, { ...it, at: Math.max(0, at) }] }; } else nx = { ...s, [p.slot]: it };
  const a = figures(s), b = figures(nx), l = b.v.map(([n, v], i) => [n, v - a.v[i][1]]).filter((x) => x[1]); if (!l.length) return '';
  return `Lắp vào: ${l.map(([n, d]) => `<i class="${d > 0 ? 'up' : 'dn'}">${n} ${d > 0 ? '+' : ''}${d}</i>`).join(', ')}${a.h.cls !== b.h.cls ? `, thành dáng <b>${b.h.name}</b>` : ''}.`;
}
/** Đang thành lối nào, và tuyệt kỹ nào đang sáng. */
function buildChip() {
  if (peek && run.s.phase.foe) return '';
  const b = run.build, k = activeCombos(run.s.ring, (id) => PART[id].size), goal = b && Math.min(6, b.max), done = b && b.score >= goal, all = done && b.full && b.have >= Math.min(5, b.all), tag = b && b.id + run.s.seed + (all ? '*' : '');
  if (done && meta.lastBuild !== tag && !(meta.lastBuild === tag + '*')) { meta.lastBuild = tag; saveMeta(); setTimeout(() => { forge('build', { b, all }); shop.whirl(all ? 60 : 40); }, 350); }
  return (b ? `<button class="stat stat--build el-${b.el} ${done ? 'on' : ''}" data-tip="build">${b.name} <b>${all ? 'Trọn bộ ★' : done ? 'Thành lối' : `${b.score}/${goal}`}</b></button>` : '') + (k.length ? `<button class="stat stat--combo" data-tip="combo">${k.length > 1 ? k.length + ' tuyệt kỹ' : k[0].name}</button>` : '');
}
function renderBench() {
  const s = run.s, cap = Math.max(run.bag, s.bench.length); app.dataset.rows = cap > 5 ? 2 : 1;
  bench.innerHTML = `<div class="bench__slots" data-zone="bench" style="--n:${cap}">${Array.from({ length: cap }, (_, i) => (s.bench[i] ? card(s.bench[i], { small: true, attrs: `data-uid="${s.bench[i].uid}"`, twin: hasTwin(s.bench[i]) }) : '<div class="slot"></div>')).join('')}</div>`;
}
const inlays = (r, foe) => Array.from({ length: sockets(r.id) }, (_, k) => { const q = r.in?.[k]; return q ? `<u class="inl t${q.tier}" ${foe ? `data-info="${q.id}" data-tier="${q.tier}"` : `data-uid="${q.uid}"`}><img src="${thumb(q)}" alt="${esc(nameOf(q.id, q.tier))}" draggable="false"></u>` : '<u class="inl inl--0"></u>'; }).join('');
/** Nút bấm bám theo mô hình 3D: cung trống, part trên vòng, bốn khe thân. */
function renderOver() {
  const s = run.s, foe = peek && s.phase.foe, src = foe || s, o = Array(6).fill(null); for (const r of src.ring) for (let i = 0; i < PART[r.id].size; i++) o[(r.at + i) % 6] = r;
  let h = ''; if (!foe) for (let i = 0; i < 6; i++) if (!o[i]) h += i < run.open ? `<div class="sock" data-sock="${i}">+<small>cung ${i + 1}</small></div>` : `<div class="sock sock--lock" data-sock="${i}" title="Mở ở cấp ${OPEN_AT[i]}">${ICON.lock}<small>cấp ${OPEN_AT[i]}</small></div>`;
  for (const r of src.ring) h += `<button class="pin t${r.tier} el-${PART[r.id].el}" data-ring="${r.at}" ${foe ? `data-info="${r.id}" data-tier="${r.tier}"` : `data-uid="${r.uid}"`} aria-label="${esc(nameOf(r.id, r.tier))}"><em>${inlays(r, foe)}</em><i></i><span><small class="no">${r.at + 1}</small>${r.plus ? `<b class="plus">+${r.plus}</b>` : ''}${r.charm ? `<b class="el-${CHARMS[r.charm].el}">✦</b>` : ''}${esc(nameOf(r.id, r.tier))}</span></button>`;
  for (const z of SLOTS) { const it = src[z]; if (it) h += `<button class="bodychip t${it.tier} el-${PART[it.id].el}" data-body="${z}" ${foe ? `data-info="${it.id}" data-tier="${it.tier}"` : `data-uid="${it.uid}"`}><img src="${thumb(it)}" alt="" draggable="false"><span>${esc(nameOf(it.id, it.tier))}</span></button>`; }
  over3d.innerHTML = h; placeOver();
}
function placeOver() {
  const W = over3d.clientWidth;
  for (const e of $$('[data-sock]', over3d)) { const p = shop.anchor('ring', +e.dataset.sock); e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }
  const foe = peek && run?.s.phase.foe; const src = foe || run?.s; if (!src) return;
  for (const e of $$('[data-ring]', over3d)) { const r = src.ring.find((x) => x.at === +e.dataset.ring); if (!r) continue; const n = PART[r.id].size, p = shop.anchor('ring', r.at, n), back = Math.sin((r.at + n / 2) * Math.PI / 3) < -0.55; e.classList.toggle('is-back', back); e.style.transform = `translate(${p.x}px,${Math.max(30, p.y - (back ? 62 * shop.k : 0))}px) translate(-50%,-50%)`; }
  { // nhãn món đè nhau thì cái dưới nhường xuống
    const L = $$('[data-ring]', over3d).map((e) => { const m = /translate\(([-\d.]+)px, ?([-\d.]+)px\)/.exec(e.style.transform); return m && { e, x: +m[1], y: +m[2], w: e.offsetWidth, h: e.offsetHeight }; }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[j], b = L[i], ov = (a.h + b.h) / 2 + 2 - (b.y - a.y); if (ov > 0 && Math.abs(a.x - b.x) < (a.w + b.w) / 2) { b.y += ov; b.e.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-50%)`; } }
  }
  const z = ['disk', 'joint', 'tip'].map((n) => ({ n, y: shop.anchor(n).y })); let last = -99;
  for (const { n, y } of z) { const e = $(`[data-body="${n}"]`, over3d); if (!e) continue; const yy = Math.max(last + 50, y); last = yy; e.style.transform = `translate(${W - 8}px,${Math.min(yy, over3d.clientHeight - 26 - (n === 'disk' ? 100 : n === 'joint' ? 50 : 0))}px) translate(-100%,-50%)`; }
  const l = $('[data-body="launcher"]', over3d); if (l) l.style.transform = `translate(8px,${over3d.clientHeight - 30}px) translate(0,-50%)`;
}

const PANEL = {
  gift(ph) { return head('Quà lên đường', 'Chọn một. Sư phụ chỉ cho một lần thôi.') + `<div class="opts">${ph.opts.map((g, i) => (g.k === 'part' ? `<button class="opt opt--gift el-${CHARMS[g.it.charm].el}" data-gift="${i}"><img src="${thumb(g.it)}" alt=""><b>${esc(nameOf(g.it.id, 0))}, ${CHARMS[g.it.charm].name}</b><small>${mark(charmText(g.it.charm, 1, 0))} Kèm ${g.gold} vàng.</small></button>` : g.k === 'gold' ? `<button class="opt" data-gift="${i}"><b>Túi vàng</b><small>Thêm ${g.gold} vàng ngay, thu nhập mỗi ngày +${g.income}.</small></button>` : `<button class="opt" data-gift="${i}"><b>Một bí kíp</b><small>Chọn 1 trong 3 bí kíp, kèm ${g.gold} vàng.</small></button>`)).join('')}</div>`; },
  charm(ph) { if (!ph.opts.includes(charmPick)) charmPick = ph.opts[0]; return head('Yểm bùa', 'Chọn lá bùa, rồi chạm part vòng muốn dán. Dán lá mới thì mất lá cũ.') + `<div class="opts">${ph.opts.map((c) => `<button class="opt el-${CHARMS[c].el} ${c === charmPick ? 'on' : ''}" data-charm="${c}"><b>${CHARMS[c].name}</b><small>${mark(charmText(c, 1, 0))}</small></button>`).join('')}</div><div class="row"><button class="btn" data-a="skip">Bỏ qua</button></div>`; },
  choose(ph) { return head('Ghé đâu bây giờ?', hint()) + `<div class="picks">${ph.opts.map((id, i) => { const e = ENC[id]; return `<button class="pick" data-choose="${i}"><img src="${art(e.art)}" alt=""><span class="pick__k">${e.any && e.kind === 'shop' ? 'Khách lạ' : e.kind === 'shop' ? 'Sạp' : e.teacher ? 'Thầy' : e.altar ? 'Trạm bùa' : e.rare ? 'Hiếm' : 'Sự kiện'}</span><b>${e.name}</b><small>${e.any === 2 ? 'Chỉ bán món của linh thú khác. ' : e.any && e.kind === 'shop' ? 'Có món của mọi linh thú. ' : ''}${e.text}</small></button>`; }).join('')}</div>`; },
  shop(ph) { const e = ENC[ph.id], s = run.s, rc = run.rerollCost(); return banner(e) + `<div class="cards">${ph.stock.map((x, i) => card(x.it, { cost: x.cost, sold: x.sold, poor: x.cost > s.gold, twin: hasTwin(x.it), guest: !inPool(run.s.beast, PART[x.it.id]) && !PART[x.it.id].src ? BEASTS[homeOf(PART[x.it.id])]?.name || 'Hàng lạ' : '', attrs: `data-stock="${i}"` })).join('')}</div><div class="row"><button class="btn" data-a="reroll" ${s.gold < rc ? 'disabled' : ''}>${ICON.dice}Đổi hàng <span class="cost">${ICON.gold}${rc}</span></button><button class="btn btn--go" data-a="leave">Rời sạp</button></div>`; },
  event(ph) { const e = ENC[ph.id]; return banner(e) + `<div class="opts">${e.options(run).map((o, i) => `<button class="opt" data-ev="${i}" ${o.cost > run.s.gold ? 'disabled' : ''}><b>${o.name}</b><small>${o.text}</small>${o.cost ? `<span class="cost">${ICON.gold}${o.cost}</span>` : ''}</button>`).join('')}</div>${e.options(run).every((o) => o.cost > run.s.gold) ? '<div class="row"><button class="btn btn--go" data-a="leave">Đi tiếp</button></div>' : ''}`; },
  parts(ph) { return head(ph.legend ? 'Huyền thoại: chọn một' : ph.loot ? 'Chiến lợi phẩm: chọn một' : ph.opts.length > 1 ? 'Chọn một part' : 'Bạn nhận được', 'Chạm để xem, kéo thẳng lên con quay để lắp.') + `<div class="cards">${ph.opts.map((it, i) => card(it, { attrs: `data-loot="${i}"`, twin: hasTwin(it) })).join('')}</div><div class="row"><button class="btn" data-a="skip">Bỏ qua, lấy 2 vàng</button></div>`; },
  training(ph) { return head(ph.from ? `${esc(ph.from)} để lại một bí kíp` : 'Chọn một bí kíp', 'Có tác dụng tới hết lượt chơi. Học lại bí kíp cũ thì lên bậc.') + `<div class="opts">${ph.opts.map((id, i) => `<button class="opt el-${TRAINING[id].el}" data-tr="${i}"><b>${trName(id)}</b><small>${mark(trText(id))}</small>${TRAINING[id].src ? `<span class="card__src">${ph.from ? 'Chỉ quái này dạy' : 'Hiếm'}</span>` : ''}</button>`).join('')}</div>`; },
  upgrade() { return head('Nâng một part lên một bậc', 'Chạm vào món muốn nâng, trên con quay hoặc trong kho.') + noPick('upgrade'); },
  transmute() { return head('Đổi một part vòng lấy part khác', 'Cùng số cung, cao hơn một bậc. Chạm vào món muốn đổi.') + noPick('transmute'); },
  level(ph) { const w = OPEN_AT.includes(ph.level) && ph.level > 1 ? `mở cung thứ ${['tư', 'năm', 'sáu'][OPEN_AT.indexOf(ph.level) - 3]}` : bagSize(ph.level) > bagSize(ph.level - 1) ? 'rương rộng thêm một ô' : ''; return head(`Lên cấp ${ph.level}!`, `Khoá gốc ${lockAt(ph.level) + run.s.lockBonus}${w ? ', ' + w : ''}, thưởng 2 vàng và một phần quà.`) + '<div class="row"><button class="btn btn--big" data-a="level">Nhận quà</button></div>'; },
  rivals(ph) { const D = ['Dễ', 'Vừa', 'Khó']; return head('Quay dị chặn đường', 'Mỗi con mang một lối chơi. Thắng thì chọn được món của nó, có món chỉ nó mới rớt.') + `<div class="picks">${ph.opts.map((o, i) => { const r = RIVAL[o.id]; return `<button class="pick pick--foe" data-rival="${i}"><img src="${art(r.art)}" alt=""><span class="pick__k d${o.boss ? 3 : o.hard}">${o.boss ? 'TRÙM' : D[o.hard]}</span>${o.edge ? '<span class="pick__edge">Hợp bài</span>' : ''}<b>${r.name}</b><small>${r.trickText}</small>${BUILD[r.build] ? `<small class="pick__build">Lối: ${BUILD[r.build].name}</small>` : ''}<span class="pick__r">${ICON.gold}${o.gold} · ${o.xp} XP</span></button>`; }).join('')}</div>`; },
  fight(ph) {
    const f = ph.foe, r = f.rival && RIVAL[f.rival], b = BEASTS[f.core];
    return `<div class="vs el-${r ? 'thep' : b.el}"><div class="vs__wheel">${wheel(f)}</div><div class="vs__info"><h2>${ph.pvp ? 'Trận bóng: ' : ''}${esc(f.name)}</h2><p class="vs__t">${r ? `<b>${r.trickName}.</b> ${r.trickText}` : `<b>${b.name}</b>, cấp ${f.level}. ${b.passiveText.replace(/[{}]/g, '')}`}</p><button class="btn btn--sm" data-a="peek">${peek ? 'Xem quay của mình' : 'Xem quay đối thủ'}</button></div></div>
      <p class="habit">Đối thủ hay phóng thế <b>${STANCES[run.habit].name}</b> (7 trên 10 lần)${ph.pvp ? `. Thua mất ${run.s.day} uy tín` : ''}</p>
      <div class="stances" role="radiogroup" aria-label="Thế phóng">${Object.entries(STANCES).map(([k, v]) => `<button class="stance ${k === stance ? 'on' : ''}" role="radio" aria-checked="${k === stance}" data-st="${k}"><i class="st-${k}"></i><b>${v.name}</b><small class="long">${v.text}</small><small class="short">Khắc ${STANCES[v.beats].name}</small>${v.beats === run.habit ? '<em>Khắc thế này</em>' : ''}</button>`).join('')}</div><div class="row"><button class="btn btn--big btn--fight" data-a="fight">Vào sân!</button></div>`;
  },
};
/** Xem kỹ một quay dị trước khi nhận trận: bàn của nó, khoá, món và bí kíp có thể nhận. */
function foeSheet(i) {
  const o = run.s.phase.opts[i], r = RIVAL[o.id], f = run.rivalSpec(o), sp = run.spoils(o), mine = realLock(run.spec()), its = realLock(f);
  const names = f.ring.slice().sort((a, b) => a.at - b.at).map((x) => `<button class="need" data-info="${x.id}" data-tier="${x.tier}">${esc(nameOf(x.id, x.tier))}</button>`).join(' ');
  return `<div class="foe"><div class="foe__wheel">${wheel(f)}</div><div class="foe__info"><h3>${r.name}</h3><p><b>${r.trickName}.</b> ${mark(r.trickText)}</p>
    <p class="foe__lock">Khoá <b class="${its > mine * 1.25 ? 'bad' : 'good'}">${its}</b>, của bạn ${mine}</p><p>${names}</p>
    ${sp.parts.length || sp.teach.length ? `<p class="foe__only">Chỉ nó mới có: ${[...sp.parts.map((id) => `<button class="need" data-info="${id}" data-tier="${PART[id].tier}">${esc(PART[id].name)}</button>`), ...sp.teach.map((t) => `<b>bí kíp ${esc(TRAINING[t].name)}</b>`)].join(', ')}</p>` : ''}
    <div class="row"><button class="btn" data-m="sheet">Xem con khác</button><button class="btn btn--go" data-duel="${i}">Đánh con này</button></div></div></div>`;
}
const noPick = (k) => (run.canPick(k) ? '' : '<div class="row"><button class="btn" data-a="skip">Không còn món nào, đi tiếp</button></div>');
const head = (t, s) => `<div class="ph"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div>`;
const banner = (e) => `<div class="enc"><img src="${art(e.art)}" alt=""><div><h2>${e.name}</h2><p>${e.text}</p></div></div>`;
function hint() { const s = run.s; if (s.day > 1) return ''; return ['Mua part rồi kéo lên cung trống. Cung nào chạm đối thủ thì part cung đó ra đòn.', 'Đặt món nặng đối xứng nhau cho con quay cân bằng.', '', 'Hai món giống nhau cùng bậc tự ghép thành một món bậc cao hơn.'][s.hour] || ''; }

function render() {
  if (!run) return; const ph = run.s.phase; if (ph.kind === 'over') return showEnd();
  const key = ph.kind + run.s.day + run.s.hour + (ph.id || ''); if (key !== lastPhase) { lastPhase = key; peek = false; panel.classList.remove('in'); void panel.offsetWidth; panel.classList.add('in'); }
  panel.innerHTML = PANEL[ph.kind](ph); panel.dataset.kind = ph.kind; app.dataset.pick = ph.kind === 'upgrade' || ph.kind === 'transmute' ? ph.kind : ''; app.dataset.cap = tierCap(run.s.day); app.dataset.day = run.s.day;
  const f = peek && ph.foe; shop.core = f ? f.core : run.s.beast; shop.setTop(f ? { core: f.core, ring: f.ring, disk: f.disk, joint: f.joint, tip: f.tip, ...(f.rival && { rival: f.rival, mass: RIVAL[f.rival].mass || 0 }) } : topSpec());
  renderHud(); renderStats(); renderShape(); renderBench(); renderOver(); save();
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
const COACH = [['[data-ring]', 'Luật chính: con quay xoay, cung nào chạm đối thủ thì món nằm ở cung đó ra đòn. Kéo món từ sạp thả lên cung để lắp.'], ['.stat--lock', 'Khoá là máu của con quay. Về 0 thì con quay bung ra từng mảnh và bạn thua.'], ['.stat--bal', 'Độ cân bằng. Dồn part nặng một bên thì quay lắc, mau hết sức quay.'], ['.hud__day', 'Mỗi ngày: ghé 2 chỗ mua đồ, đánh một quay dị, ghé thêm 1 chỗ, rồi đấu trận bóng. Thắng 10 trận bóng là vô địch.']];
function coach() {
  if (meta.coached || !run || run.s.phase.kind !== 'choose' || $('#coach')) return; let i = 0; const el = document.createElement('div'); el.id = 'coach'; app.append(el);
  const step = () => { const c = COACH[i++], t = c && $(c[0]); if (!t) { el.remove(); meta.coached = 1; saveMeta(); return; } const r = t.getBoundingClientRect(), up = r.top > innerHeight * 0.55; el.innerHTML = `<i style="left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px"></i><div style="left:${Math.max(10, Math.min(innerWidth - 270, r.left))}px;${up ? `bottom:${innerHeight - r.top + 14}px` : `top:${r.bottom + 14}px`}"><p>${c[1]}</p><button class="btn btn--sm btn--go">${i < COACH.length ? 'Hiểu rồi' : 'Bắt đầu'}</button></div>`; };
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
let sheetAt = 0;
function openSheet(html) { sheet.innerHTML = html + `<button class="sheet__x" data-m="sheet" aria-label="Đóng">${ICON.x}</button>`; sheet.className = 'on'; sheetAt = performance.now(); play('ui_click'); }
function sheetOwned(uid) {
  const f = owned(uid); if (!f) return; const ph = run.s.phase.kind, { it, loc } = f, p = PART[it.id]; let a = '';
  if (ph === 'upgrade') a = it.tier < tierCap(run.s.day) ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Nâng lên ${TIERS[it.tier + 1]}</button>` : `<span class="muted">${it.tier > 2 ? 'Đã ở bậc cao nhất.' : `Từ ngày ${it.tier < 2 ? 4 : 8} mới nâng tiếp được.`}</span>`;
  else if (ph === 'transmute') a = p.slot === 'ring' ? `<button class="btn btn--go" data-do="pick" data-v="${uid}">Đổi món này</button>` : '<span class="muted">Chỉ đổi được part vòng.</span>';
  else if (ph === 'charm' && p.slot === 'ring') a = `<button class="btn btn--go" data-do="stick" data-v="${uid}">Dán ${CHARMS[charmPick]?.name || 'bùa'}</button>`;
  else if (p.slot === 'bag') a = `<span class="muted">Để trong rương là có tác dụng.</span>${sellOf(it) ? `<button class="btn" data-do="sell" data-v="${uid}">${sellText(it)}${ICON.gold}</button>` : ''}`;
  else a = `${loc.zone === 'bench' ? `<button class="btn btn--go" data-do="equip" data-v="${uid}">Lắp vào</button>` : p.starter && !it.tier ? '' : `<button class="btn" data-do="store" data-v="${uid}">Cất vào kho</button>`}${sellOf(it) ? `<button class="btn" data-do="sell" data-v="${uid}">${sellText(it)}${ICON.gold}</button>` : ''}`;
  if (run.canTemper(it) && !['upgrade', 'transmute', 'charm'].includes(ph)) a += `<button class="btn btn--temper" data-do="temper" data-v="${uid}" ${run.s.gold < run.temperCost(it) ? 'disabled' : ''}>Tôi luyện +1 <span class="cost">${ICON.gold}${run.temperCost(it)}</span></button>`;
  if (p.slot === 'ring' && !['upgrade', 'transmute', 'charm'].includes(ph)) a += `<span class="tune"><button class="btn btn--sm ${it.mod === -1 ? 'on' : ''}" data-do="drill" data-v="${uid}">Khoan lỗ<small>${it.mod === -1 ? 'gỡ' : 'nhẹ 40%, 2 vàng'}</small></button><button class="btn btn--sm ${it.mod === 1 ? 'on' : ''}" data-do="lead" data-v="${uid}">Đắp chì<small>${it.mod === 1 ? 'gỡ' : 'nặng 60%, 2 vàng'}</small></button></span>`;
  openSheet(detail(it, { actions: a, note: p.slot !== 'bag' ? (loc.zone === 'bench' ? shapeDelta(it) : '') : p.slot === 'bag' && run.bagLock > 1 ? `Bạn đang cấp ${run.s.level}: khoá món này cho được nhân ${String(run.bagLock).replace('.', ',')}.` : '' }));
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
  drag = { ...d, x0: e.clientX, y0: e.clientY, id: e.pointerId, on: false, el: e.target.closest('.card,.pin,.bodychip') };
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
    if (d.from === 'stock') { const x = run.s.phase.stock[d.i], poor = x.cost > run.s.gold; openSheet(detail(d.it, { note: { up: 'Đời cao hơn của món bạn đang có. Mua là thay vào chỗ cũ, giữ bùa và món khảm; giá đã trừ món cũ.', twin: 'Bạn đang có một món y hệt: mua là ghép lên đời.' }[hasTwin(d.it)] || shapeDelta(d.it), actions: `<button class="btn btn--go" data-do="buy" data-v="${d.i}" ${poor ? 'disabled' : ''}>Mua ${ICON.gold}${x.cost}</button>` })); }
    else if (d.from === 'loot') openSheet(detail(d.it, { note: hasTwin(d.it) ? 'Bạn đang có món này: lấy là lên đời luôn.' : shapeDelta(d.it), actions: `<button class="btn btn--go" data-do="take" data-v="${d.i}">Lấy món này</button>` }));
    else sheetOwned(d.uid);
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
  if ((v = q('t'))) { play('ui_click'); if (/^(continue|new|pro)$/.test(v)) sideways(); if (v === 'continue') { run = loadRun(); lastPhase = ''; go('run'); layout(); render(); } else if (v === 'new') { const r = loadRun(); if (r && r.s.phase.kind !== 'over' && r.s.day > 1) openModal(`<h2>Bỏ lượt đang chơi?</h2><p>${BEASTS[r.s.beast].name} đang ở ngày ${r.s.day} với ${r.s.wins} trận thắng. Bắt đầu lượt mới là mất lượt này.</p><div class="row"><button class="btn" data-m="close">Giữ lại</button><button class="btn btn--bad" data-m="fresh">Bắt đầu lượt mới</button></div>`); else showBeasts(); } else if (v === 'codex') showCodex(); else if (v === 'book') { closeModal(); showBook(); } else if (v === 'pro') { go('pro'); showPro($('#pro')); } else if (v === 'settings') settings(); else if (v === 'back') { if (bookFrom === 'run' && run) { go('run'); layout(); render(); } else showTitle(); } else if (v === 'title') showTitle(); return; }
  if ((v = q('m'))) { play('ui_click'); if (v === 'sheet') closeSheet(); else { closeModal(); if (v === 'fresh') showBeasts(); } return; }
  if (screen === 'pro' && modal.hidden && proClick(e, $('#pro'), watchPro)) return play('ui_click');
  if ((v = q('b'))) { play('ui_click'); return showBeasts(v); }
  if ((v = q('start'))) { play('ui_levelup'); run = Run.create(v); lastPhase = ''; meta.runs++; saveMeta(); go('run'); layout(); render(); shop.k = 0; shop.whirl(34); return; }
  if ((v = q('cs'))) { play('ui_click'); return showCodex(v, +q('ct')); }
  if ((v = q('set'))) { if (v === 'sfx' || v === 'music') setPref(v, !soundPref[v]); else if (v === 'reduce') { opts.reduce = !opts.reduce; localStorage.setItem('conquay.reduce', opts.reduce ? 1 : 0); viewP?.then((x) => { x.reduce = x.post.reduce = opts.reduce; if (x.fx) x.fx.reduce = opts.reduce; }); } else if (v === 'quality') { const l = ['auto', 'low', 'mid', 'high']; opts.quality = l[(l.indexOf(opts.quality) + 1) % 4]; localStorage.setItem('conquay.quality', opts.quality); resetView(); } else if (v === 'tall') { opts.tall = !opts.tall; localStorage.setItem('conquay.tall', opts.tall ? 1 : 0); closeModal(); if (!opts.tall) sideways(); else { try { screen0.orientation.unlock(); } catch { /* chưa khoá */ } } return; } else if (v === 'quit') { closeModal(); return showTitle(); } play('ui_click'); return settings(); }
  if ((v = q('do'))) return DO[v](+q('v'));
  if ((v = q('info'))) { const tier = +(q('tier') || 0); return openSheet(detail({ id: v, tier })); }
  if ((v = q('tip'))) return openSheet(tipSheet(v));
  if (screen !== 'run' || !run || busy) return;
  if ((v = q('choose'))) { play('ui_click'); return act(run.choose(+v)); }
  if ((v = q('gift'))) { play('ui_buy'); return act(run.takeGift(+v)); }
  if ((v = q('charm'))) { charmPick = v; play('ui_click'); return render(); }
  if ((v = q('ev'))) return act(run.pickEvent(+v));
  if ((v = q('tr'))) return act(run.pick(+v));
  if ((v = q('rival'))) return openSheet(foeSheet(+v));
  if ((v = q('duel'))) { play('ui_click'); return act(run.chooseRival(+v)); }
  if ((v = q('st'))) { stance = v; play('ui_click'); return render(); }
  if ((v = q('a'))) { if (v === 'reroll') act(run.reroll()); else if (v === 'leave') { play('ui_click'); act(run.leave()); } else if (v === 'skip') act(run.pick(-1)); else if (v === 'level') act(run.claimLevel()); else if (v === 'peek') { peek = !peek; play('ui_click'); render(); } else if (v === 'fight') startFight(); return; }
  if (sheet.className === 'on' && performance.now() - sheetAt > 80 && !e.target.closest('#sheet')) closeSheet();
});
function tipSheet(k) {
  if (k === 'build') { const b = run.build, own = new Set(run.all().map((x) => x.it.id)), L = (l) => l.filter((i) => PART[i]).map((i) => `<span class="need ${own.has(i) ? 'ok' : ''}">${PART[i].name}</span>`).join(' '); return `<div class="detail el-${b.el}"><div class="detail__body"><h3>Lối chơi: ${b.name}</h3><p class="detail__text">${b.text} Kiểu kết liễu hợp nhất: ${b.win}.</p><p class="detail__text"><b>Chủ chốt:</b> ${L(b.key)}</p><p class="detail__text"><b>Đi kèm:</b> ${L(b.plus)}</p></div></div>`; }
  if (k === 'combo') return `<div class="detail"><div class="detail__body"><h3>Tuyệt kỹ đang sáng</h3>${activeCombos(run.s.ring, (id) => PART[id].size).map((c) => `<p class="detail__text"><b>${c.name}.</b> ${mark(c.text)}</p>`).join('')}</div></div>`;
  if (k === 'shape') { const f = figures(peek && run.s.phase.foe ? run.s.phase.foe : run.s); return `<div class="detail"><div class="detail__body"><h3>Dáng ${f.h.name}</h3><p class="detail__text">${CLASS[f.h.cls].text}</p><p class="detail__text"><b>Nhỏ mà nhanh:</b> ít món, món nhẹ, hoặc khoan lỗ. Nhanh hơn đối thủ thì có lúc đánh kép.</p><p class="detail__text"><b>To mà trâu:</b> món nặng, đĩa nặng, hoặc đắp chì. Khoá dày thêm tới 16% và khó bị hất.</p><p class="detail__text"><b>Bền:</b> nặng dồn ra vành và mũi nhọn thì quay lâu hơn.</p><p class="muted">Khoá tối đa đang nhân ${String(Math.round(f.h.lock * 100) / 100).replace('.', ',')}.</p></div></div>`; }
  if (k === 'bal') return `<div class="detail"><div class="detail__body"><h3>Cân bằng ${Math.round((1 - imbalance(run.s.ring).k) * 100)}%</h3><p class="detail__text">Mỗi part có khối lượng. Dồn nặng một bên thì con quay lắc, hao sức quay nhanh hơn tới 30%, bù lại có cú đánh rất nặng. Đặt món nặng đối diện nhau để cân.</p></div></div>`;
  if (k === 'tr') return `<div class="detail"><div class="detail__body"><h3>Bí kíp đã học</h3>${run.s.training.map((t) => `<p class="detail__text"><b>${trName(t)}.</b> ${mark(trText(t))}</p>`).join('')}</div></div>`;
  return `<div class="detail el-${k}"><div class="detail__body"><h3>Cộng hưởng ${elName(k)}</h3><p class="detail__text"><b>3 part:</b> ${RESO[k][0]}.</p><p class="detail__text"><b>5 part:</b> ${RESO[k][1]}.</p><p class="muted">Tính cả part vòng, đĩa, khớp, mũi và bệ phóng.</p></div></div>`;
}

// ───────────── Trận đấu
/** Xem hai build tối đa đấu nhau, không ảnh hưởng lượt đang chơi. */
async function watchPro(a, b) {
  if (busy) return; busy = true; let again = false; if (lostGL) resetView();
  try {
    go('fight'); const res = await fight.run({ me: a, foe: b, seed: (Math.random() * 1e9) | 0, arena: ['temple', 'market', 'toyshop'][(Math.random() * 3) | 0], watch: 1 }), w = res.win ? b : a, l = res.win ? a : b;
    play('victory', { vary: 0 });
    openModal(`<h2 class="win">${esc(w.name)} THẮNG!</h2><p>${esc(l.name)} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây và ${res.hits} cú va.</p>${report(res, a, b)}<div class="row"><button class="btn" data-m="again">Đấu lại</button><button class="btn btn--big" data-m="after">Chọn cặp khác</button></div>`, 'is-win');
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
    openModal(`<h2 class="${out.won ? 'win' : 'lose'}">${out.won ? 'THẮNG!' : 'THUA'}</h2><p>${esc(out.won ? foe.name : 'Bạn')} ${howText(res.how)} sau ${res.time.toFixed(1).replace('.', ',')} giây và ${res.hits} cú va.</p>
      <p class="reward">${[out.gold && `<span>${ICON.gold}+${out.gold}</span>`, out.bonusGold && `<span>${ICON.gold}+${out.bonusGold} đồng xu cổ</span>`, out.xp && `<span>+${out.xp} XP</span>`, out.pvp && out.won && `<span>${ICON.win}${run.s.wins}/${WIN_GOAL}</span>`, out.lost && `<span class="bad">${ICON.prestige}-${out.lost}</span>`, out.edge && '<span>Đúng bài +2</span>', res.chain >= 6 && `<span>Liên hoàn x${res.chain}</span>`, out.fate && '<span class="bad">Còn một mạng cuối</span>'].filter(Boolean).join('')}</p>${out.won ? '' : why(res, me, foe)}${report(res, me, foe)}<button class="btn btn--big" data-m="after">Tiếp tục</button>`, out.won ? 'is-win' : 'is-lose');
    await new Promise((ok) => { const h = (e) => { if (e.target.closest('[data-m="after"]')) { modal.removeEventListener('click', h); ok(); } }; modal.addEventListener('click', h); });
  } catch (err) { console.error(err); toast('Trận đấu gặp lỗi, thử vào sân lại.', true); }
  fight.close(); playMusic('music_shop'); busy = false; go('run'); layout(); render(); shop.whirl(18);
}
/** Thua vì đâu và nên đổi gì: so số thật của trận vừa rồi, mỗi lần một lời khuyên. */
function why(res, me, foe) {
  const a = realLock(me), b = realLock(foe), my = res.total?.[0] ?? 0, his = res.total?.[1] ?? 0;
  const tip = res.how === 'out' ? 'Bạn bị hất khỏi sân. Thêm món nặng, đắp chì, hoặc đổi mũi bám sàn.' : res.how === 'spin' ? 'Bạn cạn sức quay. Đặt món nặng đối xứng cho cân, thêm món cho sức quay.' : a < b * 0.8 ? `Khoá của bạn thấp hơn ${b - a}. Thêm món Giáp, Vá, món hệ Đất hoặc Thép.` : my < his * 0.8 ? 'Đòn của bạn yếu hơn. Ghép hai món giống nhau để lên bậc, khảm món nhỏ vào món to.' : 'Sát nút. Đổi thế phóng để khắc đối thủ, hoặc xếp lại món cho kề nhau thành tuyệt kỹ.';
  return `<p class="why"><b>Khoá ${a} đấu ${b}.</b> ${tip}</p>`;
}
function showEnd() {
  const s = run.s, won = s.phase.won; if (!s.counted) { s.counted = 1; if (won) meta.champ++; meta.best = Math.max(meta.best, s.wins); saveMeta(); save(); }
  go('end'); shop.visible = false; $('#end').innerHTML = `<img class="end__art" src="${art('beast-' + s.beast + '-strike')}" alt=""><div class="end__box"><h1>${won ? 'VÔ ĐỊCH!' : 'HẾT UY TÍN'}</h1><p>${BEASTS[s.beast].name} trụ ${s.day} ngày, thắng ${s.wins} trận bóng, thua ${s.losses}.</p><div class="end__wheel">${wheel(run.spec())}</div><p class="muted">Kỷ lục của bạn: ${meta.best} trận thắng, ${meta.champ} lần vô địch.</p><div class="row"><button class="btn" data-t="title">Màn chờ</button><button class="btn btn--big" data-t="new">Chơi lượt mới</button></div></div>`;
  play(won ? 'victory' : 'defeat', { vary: 0 });
}

// ───────────── Vòng khung hình
function layout() { const r = over3d.getBoundingClientRect(); if (r.width > 0) { shop.resize(r.width, r.height); if (run) placeOver(); } }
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
