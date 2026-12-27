// Bản máy tính: tạm dừng giữa trận, một màn cài đặt (âm lượng, hình, phím), thoát game. Vẽ vào chính #modal nên mang dáng
// các bảng sẵn có, và mọi thứ đã coi #modal (bàn phím, tay cầm, giải nhỏ) tự đứng yên. Cài đặt lưu ở conquay.pc.
// Chỉ đổi phần nhìn và nghe: luật trận (sim) không đụng tới, dừng trận là dừng đồng hồ trình diễn (view.setPaused).
import { setVolume, setPref, soundPref, pauseSound, play } from '../audio.js';
import { ICON } from './widgets.js';
import { autoUlt, setAutoUlt } from './fight.js';
import { voice } from './voice.js';

const $ = (s, r = document) => r.querySelector(s), modal = $('#modal'), app = $('#app'), desk = window.desktop || null;
const KEY = 'conquay.pc', DEF = { ui: 100, res: 100, shake: 100, flash: 100, full: null };
const P = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
P.ui = Math.min(130, Math.max(80, P.ui)); // 150% làm vỡ màn xưởng (ô chọn mất hình): cần sửa css/game.css trước khi mở lại
const save = () => localStorage.setItem(KEY, JSON.stringify(P));
const G = () => window.CQ;
/** Chữ của màn này (chờ chuyển sang data/words.js, xem NEEDS). Bản tiếng khác nằm ở data/lang/<l>/ui.js. */
const LG = window.CQLANG || { lang: 'vi' };
const W = { ult: 'Tự tung chiêu', voice: 'Giọng nói', subs: 'Phụ đề', paused: 'Tạm dừng', resume: 'Đánh tiếp', settings: 'Cài đặt', home: 'Về màn chờ', quit: 'Thoát game', quitQ: 'Thoát game?', saved: 'Lượt đang chơi đã được lưu.', stay: 'Ở lại', done: 'Xong', back: 'Quay lại',
  video: 'Hình', sound: 'Tiếng', keys: 'Phím', master: 'Tổng', music: 'Nhạc', sfx: 'Hiệu ứng', quality: 'Chất lượng', auto: 'Tự động', low: 'Thấp', mid: 'Vừa', high: 'Cao', window: 'Màn hình', windowed: 'Cửa sổ', full: 'Toàn màn hình',
  res: 'Độ nét 3D', ui: 'Cỡ giao diện', shake: 'Rung màn hình', flash: 'Chớp sáng', off: 'Tắt', soft: 'Nhẹ', max: 'Đủ', motion: 'Giảm chuyển động', on: 'Bật', later: 'Đổi sau trận', book: 'Mở sổ tay', books: '40 lối chơi', all: 'Mở hết mọi thứ', allBtn: 'Mở hết',
  credits: 'Tranh vẽ bằng AI (Google Flow). Tiếng: ElevenLabs và Kenney (CC0). Giọng nói tạo bằng ElevenLabs. Chữ: Dela Gothic One, Be Vietnam Pro.' };
Object.assign(W, LG.pc);

// ───── áp cài đặt
const OLD = !!window.CQ_LEAGUES || new URLSearchParams(location.search).has('classic'); // bản giải đấu cũ còn dùng bảng của tệp này; Hành Trình dùng bảng đá ở ui/road-end.js, nơi không có thanh âm lượng tổng
for (const k of ['master', 'music', 'sfx', 'voice']) setVolume(k, k === 'master' && !OLD ? 1 : soundPref.vol?.[k] ?? 1);
/** Cỡ giao diện: cỡ gốc theo màn (như game.css nhưng trần 64px cho 4K) nhân với tỉ lệ người chơi chọn. */
function scaleUI() {
  const base = innerHeight <= 330 && innerWidth > innerHeight ? 14 : Math.max(16, Math.min(innerHeight * 0.03, innerWidth * 0.017, 64));
  document.documentElement.style.fontSize = (base * P.ui / 100).toFixed(2) + 'px';
  // giải nhỏ tính theo --r chứ không theo rem; quá 115% thì chữ đè nhau
  $('#first')?.style.setProperty('--r', `calc(min(4.4445vh,2vw)*${Math.min(115, P.ui) / 100})`);
}
addEventListener('resize', scaleUI); scaleUI();
const relayout = () => dispatchEvent(new Event('resize'));
/** Rung, chớp, độ nét: vá lên lớp vẽ lúc nó đã nạp xong (không nạp sớm để khỏi chậm màn đầu). */
async function patchView() {
  const [{ Fx }, { BattleView }] = await Promise.all([import('../view/fx.js'), import('../view/battle.js')]);
  const F = Fx.prototype, V = BattleView.prototype, sh = F.shakeNow, fl = F.flash, ab = F.aberr, ra = F.radial, rs = V.resize;
  F.shakeNow = function () { return sh.call(this) * P.shake / 100; };
  F.flash = function (variant, color, o) { return P.flash ? fl.call(this, P.flash < 100 ? 'soft' : variant, color, o) : false; };
  F.aberr = function (...a) { if (P.flash === 100) return ab.apply(this, a); };
  F.radial = function (...a) { if (P.flash === 100) return ra.apply(this, a); };
  V.resize = function (w, h, m) { rs.call(this, w, h, m); if (P.res < 100) { const d = (this.dpr *= P.res / 100); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.post.resize(w, h, d); } };
  const shop = G().shop, sr = shop.resize.bind(shop); shop.resize = (w, h, d) => sr(w, h, d ?? Math.min(shop.lite ? 1.25 : 2, devicePixelRatio || 1) * P.res / 100);
  if (P.res < 100) relayout();
}
setTimeout(() => patchView().catch((e) => console.warn('chưa vá được lớp vẽ', e.message)), 1200);
const css = document.createElement('style');
css.textContent = `#modal .pc{gap:var(--g1);padding:.75rem 1.5rem}#modal .pc>*{flex:none}#modal .pc--still{animation:none}.pc .set{min-height:2.625rem}
.pc__head{display:flex;align-items:center;justify-content:space-between;gap:var(--g3);flex-wrap:wrap}.pc .seg .btn,.pc .tab,.pc .set>.btn{min-height:2.375rem;padding-block:.125rem .3125rem}.pc .set>span:first-child{font-weight:700;white-space:nowrap}
.pc .seg{display:flex;gap:var(--g1);flex-wrap:wrap;justify-content:flex-end}.pc .seg .btn{min-width:4.5rem}.pc .seg .btn.on{border-image:var(--f-go);color:var(--ink);text-shadow:none;background:var(--u-go)}
.pc .vol{display:flex;align-items:center;gap:var(--g3);flex:1;justify-content:flex-end}.pc input[type=range]{flex:1;max-width:20rem;height:var(--tap);accent-color:var(--gold)}.pc .vol b{min-width:3.25rem;text-align:right;font-variant-numeric:tabular-nums}
.pc .tabs{padding:0;justify-content:center}.pc .tab.on{color:var(--gold)}.pc .col{display:flex;flex-direction:column;gap:var(--g1);min-height:19rem}.pc .col>*{flex:none}.pc .row{display:flex;gap:var(--g2);justify-content:center;flex-wrap:wrap}.pc .row .btn{flex:1;min-width:9rem}.pc .row .pc__lang{flex-wrap:nowrap;align-items:stretch;padding:0;background:none;border:0;box-shadow:none}.pc .row .pc__lang .btn{min-width:6.5rem}
.pc table{border-collapse:collapse;width:100%;font-size:var(--fs2)}.pc td{padding:.2rem .5rem;border-bottom:1px solid var(--line)}.pc td+td{text-align:center;white-space:nowrap;color:var(--gold);font-weight:800}
.pc.pc--menu{width:min(22rem,100%)}.pc.pc--menu .btn{min-height:var(--tap2)}
#pcm{position:absolute;z-index:29;left:50%;top:calc(var(--sat,0px) + .5rem);translate:-50% 0;width:var(--tap);height:var(--tap);display:grid;place-items:center;border:0;background:#0a1020a0;border-radius:50%;color:#fff;opacity:.75}#pcm[hidden]{display:none}#pcm svg{width:1.375rem}
@media (hover:hover){#pcm:hover{opacity:1}}`;
document.head.append(css);

// ───── dừng trận
let page = null, tab = 'video', held = null, anims = [], timer = 0;
/** Đang đánh thật: sân đang chạy trận, không phải lúc giải nhỏ chờ bấm QUAY!. */
export const fighting = () => { const c = G(), v = c?.fight?.view; return !!(c && c.screen === 'fight' && c.fight.m && !c.fight.root.hidden && v && v.match === c.fight.m && v.phase !== 'idle' && v.phase !== 'done' && !(c.first?.on && c.first.stand)); };
function freeze() {
  if (held) return; held = G().fight.view; held.setPaused(true); pauseSound(true);
  anims = [...G().fight.root.getAnimations({ subtree: true })].filter((a) => a.playState === 'running'); for (const a of anims) a.pause();
  timer = setInterval(() => { const v = G().fight.view; if (v && !v.paused) v.setPaused(true); }, 50); // trận vừa vào sân thì v.start() tự bỏ cờ dừng
}
function thaw() { if (!held) return; clearInterval(timer); G().fight.view?.setPaused(false); held = null; pauseSound(false); for (const a of anims) a.play(); anims = []; }
// Đóng bảng bằng đường nào (nút, Esc, tay cầm, game tự đóng) thì trận cũng chạy tiếp.
new MutationObserver(() => { if (modal.hidden) { page = null; thaw(); } }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });

// ───── vẽ
const row = (t, b) => `<div class="set"><span>${t}</span>${b}</div>`;
const seg = (k, l, cur, off) => `<div class="seg">${l.map(([v, n]) => `<button class="btn ${String(v) === String(cur) ? 'on' : ''}" data-pc="${k}" data-pv="${v}" ${off ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
const vol = (k) => { const v = Math.round((soundPref[k] === false ? 0 : soundPref.vol?.[k] ?? 1) * 100); return row(W[k], `<div class="vol"><input type="range" min="0" max="100" step="10" value="${v}" data-vol="${k}" aria-label="${W[k]}"><b>${v}</b></div>`); };
const isFull = () => (desk ? P.full ?? desk.startedFull : !!document.fullscreenElement);
const inRun = () => { const r = G()?.run; return !!r && r.s.phase.kind !== 'over' && G().screen !== 'title'; };
const KEYS = LG.keys || [['Di chuyển khung chọn', '← ↑ → ↓', 'D-pad, cần trái'], ['Chọn (giữ: căng dây)', 'Enter, Space', 'A'], ['THẢ!', 'Space, Enter', 'A'], ['Lùi, đóng, tạm dừng', 'Esc', 'B'], ['Bán nhanh', 'X, Delete', 'X'], ['Xem món', 'C, Y', 'Y'], ['Đổi vùng', 'Q, E', 'LB, RB'], ['Mở cài đặt', 'M', 'Start'], ['Toàn màn hình', 'F11', '']];
function video() {
  const q = G().opts.quality, busy = fighting() || !!held;
  return row(W.window, seg('full', [[0, W.windowed], [1, W.full]], isFull() ? 1 : 0))
    + row(W.quality + (busy ? ` <small class="muted">${W.later}</small>` : ''), seg('quality', ['auto', 'low', 'mid', 'high'].map((k) => [k, W[k]]), q, busy))
    + row(W.res, seg('res', [[50, '50%'], [75, '75%'], [100, '100%']], P.res))
    + row(W.ui, seg('ui', [80, 90, 100, 115, 130].map((v) => [v, v + '%']), P.ui))
    + row(W.shake, seg('shake', [[0, W.off], [50, W.soft], [100, W.max]], P.shake))
    + row(W.flash, seg('flash', [[0, W.off], [50, W.soft], [100, W.max]], P.flash))
    + row(W.ult, seg('ult', [[1, W.on], [0, W.off]], autoUlt() ? 1 : 0))
    + row(W.motion, seg('motion', [[0, W.off], [1, W.on]], G().opts.reduce ? 1 : 0));
}
const sound = () => vol('master') + vol('music') + vol('sfx') + (voice.on ? vol('voice') : '') + (voice.tells ? row(W.subs, seg('subs', [[1, W.on], [0, W.off]], soundPref.subs ? 1 : 0)) : '');
const keys = () => `<table>${KEYS.filter((x, i) => i !== 2 || !autoUlt()).map(([a, k, p]) => `<tr><td>${a}</td><td>${k}</td><td>${p}</td></tr>`).join('')}</table>`;
/** Đổi ngôn ngữ là nạp lại trang, nên giữa trận không bày. */
const langB = () => `<div class="seg pc__lang">${(LG.list || [['en', 'English']]).map(([k, n]) => `<button class="btn ${LG.lang === k ? 'on' : ''}" data-pc="lang" data-pv="${k}">${n}</button>`).join('')}</div>`;
function html() {
  const quitB = desk ? `<button class="btn btn--bad" data-pc="quit">${W.quit}</button>` : '';
  if (page === 'pause') return ['pc--menu', `<h2>${W.paused}</h2><button class="btn btn--big btn--go" data-m="close">${W.resume}</button><button class="btn" data-pc="settings">${W.settings}</button><button class="btn" data-pc="home">${W.home}</button>${quitB}`];
  if (page === 'ask') return ['pc--menu', `<h2>${W.quitQ}</h2><p>${W.saved}</p><button class="btn btn--big" data-pc="back">${W.stay}</button><button class="btn btn--bad" data-pc="quit!">${W.quit}</button>`];
  const c = G(), r = c.run, lg = r?.s.lg, extra = [];
  if (!held && r && c.screen === 'run' && !lg) extra.push(row(W.books, `<button class="btn" data-t="book">${W.book}</button>`));
  if (!held && (c.meta.league ?? 5) < 5) extra.push(row(W.all, `<button class="btn" data-set="all">${W.allBtn}</button>`));
  const tabs = `<nav class="tabs">${[['video', W.video], ['sound', W.sound], ['keys', W.keys]].map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-pc="tab" data-pv="${k}">${n}</button>`).join('')}</nav>`;
  const home = !held && inRun() && (r.s.lg || c.screen === 'run') ? `<button class="btn" data-pc="home">${W.home}</button>` : '';
  return ['', `<header class="pc__head"><h2>${W.settings}</h2>${tabs}</header><div class="col">${{ video, sound, keys }[tab]()}${tab === 'video' ? extra.join('') : ''}</div>
    <div class="row">${held ? '' : langB()}${home}${held ? '' : quitB}<button class="btn btn--big btn--go" ${held ? 'data-pc="back"' : 'data-m="close"'}>${held ? W.back : W.done}</button></div>${tab === 'sound' ? `<p class="muted">${W.credits}</p>` : ''}`];
}
function render() {
  const [cls, body] = html(), still = !modal.hidden && $('.pc', modal) ? 'pc--still' : ''; // vẽ lại tại chỗ thì đừng bật bảng ra lần nữa
  modal.innerHTML = `<div class="modal__box is-set pc ${cls} ${still}">${body}</div>`; modal.hidden = false;
}
/** Mở cài đặt; giữa trận thì dừng trận và mở bảng tạm dừng. */
export function open() {
  if (stone()) return; const J = G()?.road, mid = fighting() || !!held; if (mid) freeze(); page = mid ? 'pause' : 'settings';
  if (J?.on) return void J.prefs(() => { page = null; thaw(); }, mid ? 1 : 0); render();
}
const stone = () => $('#road .rm__set [data-k=back]');
export function close() { const s = stone(); if (s) return s.click(); modal.hidden = true; modal.innerHTML = ''; document.documentElement.classList.remove('box-up'); page = null; thaw(); }
/** Esc, B: lùi một nấc. */
export function back() { if (page === 'ask' || (page === 'settings' && held)) { page = held ? 'pause' : 'settings'; return render(); } close(); }
const toggle = () => (page || stone() ? back() : open());
const setQ = (v) => { for (let i = 0; i < 3 && G().opts.quality !== v; i++) viaMain('quality'); }, calm = (v) => { if (!!v !== G().opts.reduce) viaMain('reduce'); P.flash = P.shake = v ? 50 : 100; save(); };
/** Đổi một thứ của main.js qua đúng nút của nó (main chưa đưa hàm ra ngoài), rồi vẽ lại màn của mình. */
function viaMain(set) { const b = document.createElement('button'); b.dataset.set = set; b.hidden = true; document.body.append(b); b.click(); b.remove(); }
function setFull(v) {
  if (desk) { P.full = !!v; save(); desk.setFull(!!v); } else if (v && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else if (!v && document.fullscreenElement) document.exitFullscreen();
}
function home() {
  const c = G(), mid = held; close();
  // Đang giữa trận thì nạp lại trang: trận chưa xong, bản lưu còn đứng trước trận, vào lại đánh đúng trận đó.
  if (mid) { sessionStorage.setItem('conquay.toTitle', '1'); return location.reload(); }
  c.first.quit(); c.showTitle();
}
const act = {
  settings: () => { page = 'settings'; render(); }, back, home,
  tab: (v) => { tab = v; render(); },
  ult: (v) => setAutoUlt(+v), subs: (v) => { setPref('subs', !!+v); render(); },
  lang: (v) => { if (v !== LG.lang) LG.set?.(v); },
  quit: () => { if (inRun() || held) { page = 'ask'; render(); } else desk.quit(); }, 'quit!': () => desk.quit(),
  full: (v) => { setFull(+v); setTimeout(() => page === 'settings' && render(), 250); render(); },
  quality: (v) => { setQ(v); render(); },
  motion: (v) => { if (!!+v !== G().opts.reduce) viaMain('reduce'); render(); },
  res: (v) => { P.res = +v; save(); relayout(); render(); },
  ui: (v) => { P.ui = +v; save(); scaleUI(); relayout(); render(); },
  shake: (v) => { P.shake = +v; save(); render(); }, flash: (v) => { P.flash = +v; save(); render(); },
};
modal.addEventListener('input', (e) => { const k = e.target.dataset?.vol; if (!k) return; setVolume(k, e.target.value / 100, 1); e.target.nextElementSibling.textContent = e.target.value; });
modal.addEventListener('change', (e) => { if (e.target.dataset?.vol) play('ui_click'); });

// ───── bắt mọi đường vào cài đặt, trước main.js
addEventListener('click', (e) => {
  const t = e.target.closest?.('button'); if (!t) return;
  if (page && t.dataset.t === 'book') return void setTimeout(close); // main mở sổ tay, bảng này nhường chỗ
  if (t.dataset.pc) { e.stopPropagation(); play('ui_click'); const f = act[t.dataset.pc]; const id = `[data-pc="${t.dataset.pc}"][data-pv="${t.dataset.pv}"]`; f?.(t.dataset.pv); if (t.dataset.pv) $(id, modal)?.focus?.({ preventScroll: true }); return; }
  if (t.matches('[data-t=settings],.hud__menu,.ft__m,#pcm')) { e.stopPropagation(); play('ui_click'); open(); }
}, true);
addEventListener('keydown', (e) => {
  if (!e.isTrusted || e.repeat) return;
  if (e.key === 'Escape') {
    /* Hành Trình: bảng nhỏ hay màn cài đặt đang mở thì Esc đóng nó trước, đừng chồng thêm bảng khác lên */ const over = $('#road:not([hidden]) .rd__pop') || $('#road:not([hidden]) .rm__set [data-k=back]');
    if (page) back(); else if (over && !window.CQPAD?.on) over.click(); else if (fighting()) open();
    else if (modal.hidden && !$('#sheet.on') && !G()?.hands?.on && !G()?.first?.on && !window.CQPAD?.on && G()?.screen !== 'codex' && !$('#app.is-hold,#panel .stash')) open(); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  } else if (e.key === ' ' && page && !window.CQPAD?.on) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
// Mất tiêu điểm hay chuyển cửa sổ giữa trận thì tự dừng.
addEventListener('blur', () => { if (!page && fighting()) open(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !page && fighting()) open(); });

// ───── nối vào game khi nó dựng xong
const pcm = document.createElement('button'); pcm.id = 'pcm'; pcm.hidden = true; pcm.innerHTML = ICON.menu; pcm.setAttribute('aria-label', W.paused); app.append(pcm);
(function wire() {
  const c = window.CQ; if (!c || !window.READY) return void setTimeout(wire, 100);
  c.settings = open; c.first.settings = open; if ('menu' in c.fight) c.fight.menu = open;
  // Đang dừng thì không ra chiêu được: cú bấm lúc này không được tính vào trận.
  const un = c.fight.unleash.bind(c.fight); c.fight.unleash = () => (held ? false : un());
  if (desk && P.full != null) desk.setFull(P.full);
  if (sessionStorage.getItem('conquay.toTitle')) { sessionStorage.removeItem('conquay.toTitle'); c.first.quit(); c.showTitle(); }
  setInterval(() => { pcm.hidden = !(fighting() && !page && !$('#fight [data-a=menu]')); }, 250);
  if (desk) { const add = () => { const r = $('#title .title__btns .row') || $('#title .title__btns'); if (r && !$('[data-pc=quit]', r)) r.insertAdjacentHTML('beforeend', `<button class="btn" data-pc="quit">${W.quit}</button>`); }; new MutationObserver(add).observe($('#title .title__btns'), { childList: true }); add(); }
})();
window.CQPC = { home, isFull, setFull, quality: setQ, calm, open, close, back, toggle, fighting, get page() { return page; }, get paused() { return !!held; }, prefs: P };
