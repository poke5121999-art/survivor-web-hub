// Tay cầm và bàn phím cho mọi màn: khung chọn nhảy theo hướng giữa những thứ bấm được, bấm bằng đúng đường của ngón tay
// (pointerdown, pointerup, click bắn vào phần tử hoặc vào chỗ trên màn). Không import gì của game: đọc màn qua DOM và window.CQ.
// Tay: A bấm (giữ = giữ: căng dây QUAY!; trong trận = THẢ!), B lùi, X bán nhanh, Y xem, LB/RB đổi vùng, Start mở bảng cài đặt.
// Phím: mũi tên, Enter/Space = A, Esc/Backspace = B, X/Delete = X, C/Y = Y, Q/E = LB/RB, M = Start.

const PID = 777, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SEL = 'input[type=range],button,a[href],[data-cell],.hole.free,.card,.tile,.bodychip,#chest,.need,[data-info],[data-tip],[data-i],[data-b],[data-t],[data-a],[data-m]';
const PICK_PHASES = ['upgrade', 'transmute', 'charm'];
let on = false, how = 'pad', cur = null, carry = null, raf = 0, checked = 0, layerWas = '', downEl = null;

// Giữ con trỏ của một con trỏ giả thì trình duyệt ném lỗi: bỏ qua riêng mã này.
for (const k of ['setPointerCapture', 'releasePointerCapture']) { const f = Element.prototype[k]; Element.prototype[k] = function (id) { if (id !== PID) return f.call(this, id); }; }

const G = () => window.CQ, first = () => (G()?.first?.on ? G().first : null), phase = () => G()?.run?.s.phase.kind;
const shown = (e) => !!e && !e.hidden && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden';
// đang đánh thật: màn sân mà lớp giải nhỏ không bày gì để chọn (giải 1, 2 dùng chính màn sân cho bàn lắp, sạp, món rớt)
/** Màn giữa hai hiệp hay bàn lắp hai con (ui/form.js) đang mở. */
const form = () => { const e = $('#form'); return e && !e.hidden && !e.classList.contains('is-say') ? e : null; };
/** Màn của Hành Trình (ui/road.js) đang giữ khung hình. */
const road = () => { const e = $('#road'); return e && !e.hidden && e.dataset.mode !== 'away' ? e : null; };
const fighting = () => G()?.screen === 'fight' && !first()?.vis?.length && !form() && !road();

// ───── lớp trên cùng và những thứ bấm được trong đó
function layer() {
  const modal = $('#modal'), sheet = $('#sheet');
  if (modal && !modal.hidden) return ['modal', [modal]];
  if (sheet?.classList.contains('on')) return ['sheet', [sheet]];
  if (form()) return ['form', [form()]];
  if (road()) return ['road:' + road().dataset.mode, [road()]];
  const f = first();
  if (f && !f.el.hidden) return ['first:' + (f.vis || []).join('.') + (f.el.classList.contains('is-clear') ? ':clear' : ''), [f.el, $('#fight')]];
  const s = G()?.screen || $('#app')?.dataset.screen;
  return [s + (s === 'run' ? ':' + phase() : ''), [$('#' + s)].concat(s === 'run' ? [] : [])];
}
const box = (e) => e.getBoundingClientRect();
const keyOfEl = (e) => e.closest('.is-table') && (e.dataset.h || e.dataset.i || e.dataset.a) ? 'tb:' + (e.dataset.h != null ? 'h' + e.dataset.h : e.dataset.i != null ? 'i' + e.dataset.i : e.dataset.a) /* bàn lắp: nút đổi lớp theo từng bước, tên thì không */ : e.tagName + '.' + [...e.classList].filter((c) => !/^(is-|on$|armed|ok|no$|lit|nudged)/.test(c)).join('.') + '|' + Object.entries(e.dataset).filter(([k]) => !/^(x|w)$/.test(k)).map(([k, v]) => k + '=' + v).join('&') + (e.id ? '#' + e.id : '');
const scroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if ((p.scrollHeight > p.clientHeight + 4 || p.scrollWidth > p.clientWidth + 4) && /(auto|scroll)/.test(getComputedStyle(p).overflow + getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) return p; return null; };
/** Bấm được thật: có cỡ, hiện, và không bị thứ khác đè (trừ khi nằm trong khung cuộn, ngoài tầm nhìn). */
function live(e) {
  if (!e || e.disabled || !shown(e)) return false; const r = box(e); if (r.width < 8 || r.height < 8) return false; if (e.matches('.tb__h')) return true; /* lỗ của bàn lắp: thẻ tên của mối có thể nằm đè lên, vẫn bấm được */
  const x = r.left + r.width / 2, y = r.top + r.height / 2, sc = scroller(e);
  if (sc) { const q = box(sc); if (x < q.left || x > q.right || y < q.top || y > q.bottom) return true; }
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  return [[0.5, 0.5], [0.5, 0.2], [0.2, 0.5], [0.8, 0.8]].some(([u, v]) => { const h = document.elementFromPoint(r.left + r.width * u, r.top + r.height * v); return h && (e === h || e.contains(h)); });
}
const T = (el, x = {}) => ({ el, key: keyOfEl(el), rect: () => box(el), ...x });
function domTargets(roots) {
  let l = roots.filter(Boolean).flatMap((r) => $$(SEL, r)).filter(live);
  const set = new Set(l);
  // Lồng nhau: nút giữ lấy cả ruột của nó; thứ không phải nút mà chứa một đích khác thì nhường cho ruột.
  l = l.filter((e) => !e.parentElement?.closest('button')?.matches('button') || !set.has(e.parentElement.closest('button')))
    .filter((e) => e.tagName === 'BUTTON' || ![...set].some((o) => o !== e && e.contains(o)));
  return l.map((e) => T(e));
}
/** Chỗ trên màn (lỗ, món trên con quay 3D): đích ảo, bấm thì bắn vào lớp đầu tiên. */
function spot(key, where, el, x = {}) { const r = (u = where()) => ({ left: u.x - 28, top: u.y - 28, right: u.x + 28, bottom: u.y + 28, width: 56, height: 56 }); return { key, el, rect: () => r(), at: true, ...x }; }
function firstTargets(f) {
  const out = [], b = f.bolt, run = f.run; if (!b?.on || !run) return out;
  const hole = (a, x) => spot('hole:' + a, () => b.holePx(a), f.el, x);
  if (f.vis.includes('slots')) for (const a of f.holes || []) out.push(hole(a, { hole: a }));
  else if (f.shopOn) for (const m of run.s.ring) out.push(hole(m.at, { worn: m.uid }));
  return out;
}
function targets() {
  if (carry) return carry.list().filter(Boolean);
  const [name, roots] = layer(); let l = domTargets(roots);
  const f = first(); if (name.startsWith('first') && f) l = l.concat(firstTargets(f));
  return l;
}

// ───── đi theo hướng
const mid = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
function next(from, l, dir) {
  const a = from.rect(), [ax, ay] = mid(a), h = dir === 'left' || dir === 'right', s = dir === 'right' || dir === 'down' ? 1 : -1;
  let best = null, score = Infinity;
  for (const t of l) {
    if (t.key === from.key) continue; const b = t.rect(), [bx, by] = mid(b), along = ((h ? bx - ax : by - ay)) * s; if (along < 4) continue;
    const gap = Math.max(0, h ? (s > 0 ? b.left - a.right : a.left - b.right) : (s > 0 ? b.top - a.bottom : a.top - b.bottom));
    const off = Math.max(0, h ? Math.max(b.top - a.bottom, a.top - b.bottom) : Math.max(b.left - a.right, a.left - b.right));
    const k = gap + off * 3 + Math.abs(h ? by - ay : bx - ax) * 0.3 + along * 0.05 + (off > 0 && Math.abs(h ? by - ay : bx - ax) > along * 2.5 ? 2000 : 0);
    if (k < score) { score = k; best = t; }
  }
  return best;
}
/** Đích hiện ra đầu tiên: nút vàng của màn, không thì thứ đầu tiên. */
function home(l) {
  for (const s of ['[data-m=after]', '.fm__go', '.ft__go', '.btn--go', '#road .rd__n', '#road .rd__gf button', '#road .rd__go', '#road .rd__menu button', '#road .rd__op button', '[data-t=league]', '[data-t=continue]', '.btn--big', '#panel .tile', '#panel .card', '[data-a=fight]']) { const t = l.find((t) => !t.at && t.el.matches(s)); if (t) return t; }
  return l.find((t) => !t.at) || l[0] || null;
}
function find(l) { if (!cur) return null; let t = l.find((t) => t.key === cur.key); if (t) return t; return null; }
function refresh() {
  const l = targets(), [name] = layer(); const same = name === layerWas; layerWas = name;
  let t = find(l);
  if (!t && cur && same && cur.last) { const [x, y] = cur.last; t = l.map((t) => [Math.hypot(mid(t.rect())[0] - x, mid(t.rect())[1] - y), t]).sort((a, b) => a[0] - b[0])[0]?.[1]; }
  // trận đang chạy: không tự đặt khung lên "Bỏ qua", kẻo bấm THẢ! trượt nhịp thành bỏ trận
  if (!t && !fighting()) t = home(l);
  focus(t || null); return l;
}
function focus(t) {
  const moved = t?.key !== cur?.key; cur = t; if (!t) return draw();
  if (moved && t.el && !t.at) t.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  const f = first(); if (f?.table?.on && !t.at) { const [cx, cy] = mid(t.rect()); f.table.hover(f.table.hit({ target: t.el, clientX: cx, clientY: cy })); } if (f?.focusOn && !carry) { const i = t.at ? null : t.el.dataset?.i, v = i != null ? +i : t.el === f.goEl ? 'go' : null; if (f.focus !== v) f.focusOn(v, false); if (f.answer) f.touchT = f.t; }
  if (road()) G().road?.focusOn(t.el); if (carry) carry.over(t);
  draw();
}

// ───── khung chọn và gợi ý nút
const css = document.createElement('style');
css.textContent = `#padf{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;border:3px solid #fff;border-radius:12px;box-shadow:0 0 0 3px #ffb300,0 0 18px 4px #ffb300aa;box-sizing:border-box}
#padf[hidden]{display:none}#padf.carry{border-style:dashed;box-shadow:0 0 0 3px #3ddc97,0 0 18px 4px #3ddc97aa}
#padf>span{position:absolute;right:-6px;top:-13px;display:flex;gap:3px;white-space:nowrap}#padf.low>span{top:auto;bottom:-13px}
#padf b{min-width:22px;height:22px;padding:0 5px;box-sizing:border-box;border-radius:11px;background:#0a1020;border:2px solid #fff;color:#fff;font:800 12px/18px system-ui,sans-serif;text-align:center}
#padf b[data-k=a]{background:#1f8f4e}#padf b[data-k=b]{background:#b3362b}#padf b[data-k=x]{background:#2467b3}#padf b[data-k=y]{background:#a9781a}`;
const fr = document.createElement('div'); fr.id = 'padf'; fr.hidden = true; fr.setAttribute('aria-hidden', 'true'); fr.innerHTML = '<span></span>';
document.head.append(css); document.body.append(fr);
const GLYPH = { pad: { a: 'A', b: 'B', x: 'X', y: 'Y' }, key: { a: '⏎', b: 'Esc', x: 'X', y: 'C' } };
let hintWas = '';
const ownCard = (t) => t && !t.at && t.el.dataset?.uid && t.el.matches('#strip .card,#panel .stash .card,.bodychip') && G()?.screen === 'run';
const movable = (t) => ownCard(t) && t.el.matches('.card') && !PICK_PHASES.includes(phase());
function hints(t) {
  const k = ['a']; if (carry) return ['a', 'b'];
  if (backAct(true)) k.push('b');
  if (t.worn || (ownCard(t) && !PICK_PHASES.includes(phase()))) k.push('x');
  if (!t.at && (t.el.dataset?.uid || t.el.dataset?.stock || t.el.dataset?.loot || t.el.dataset?.info)) k.push('y');
  return k;
}
function draw() {
  if (!on || !cur) { fr.hidden = true; return; }
  const r = cur.rect(); if (!r.width) { fr.hidden = true; return; }
  fr.hidden = false; fr.classList.toggle('carry', !!carry); fr.classList.toggle('low', r.top < 16);
  fr.style.transform = `translate(${(r.left - 4).toFixed(1)}px,${(r.top - 4).toFixed(1)}px)`; fr.style.width = r.width + 8 + 'px'; fr.style.height = r.height + 8 + 'px';
  const h = hints(cur).map((k) => `<b data-k="${k}">${GLYPH[how][k]}</b>`).join(''); if (h !== hintWas) fr.firstChild.innerHTML = hintWas = h;
  cur.last = mid(r);
}
function loop(t) {
  if (!on) return void (raf = 0); raf = requestAnimationFrame(loop);
  if (downEl) return void draw(); // đang giữ: khung đứng yên trên nút
  if (t - checked > 200) { checked = t; if (carry) { if (!carry.alive()) endCarry(); } else { const [name] = layer(); if (name !== layerWas || !cur || (cur.at ? !targets().some((t) => t.key === cur.key) : !live(cur.el))) refresh(); } }
  draw();
}
/** Chiêu đang chờ bấm: ưu tiên hơn mọi thứ, kể cả khi lớp giải nhỏ còn bày nhãn. */
const armed = () => G()?.screen === 'fight' && !!G().fight.live && $('#modal').hidden;
function show(src) { how = src; if (on) return false; on = true; cur = null; layerWas = ''; refresh(); raf ||= requestAnimationFrame(loop); return true; }
function hide() { if (!on) return; on = false; cur = null; fr.hidden = true; const f = first(); f?.el.classList.remove('is-pad'); }

// ───── bấm: đúng đường của ngón tay
const ev = (el, type, x, y, more = {}) => el.dispatchEvent(new (type === 'click' ? MouseEvent : PointerEvent)(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: PID, pointerType: 'mouse', isPrimary: true, button: 0, buttons: /up|click/.test(type) ? 0 : 1, ...more }));
const at = (t) => mid(t.rect());
function down(t) { if (!t) return; downEl = t; const [x, y] = at(t); ev(t.el, 'pointerdown', x, y); }
function up(cancel) {
  const t = downEl; if (!t) return; downEl = null; const [x, y] = t.el.isConnected && !t.at ? at(t) : t.last || at(t);
  if (cancel) return void ev(t.el, 'pointercancel', x, y);
  ev(t.el, 'pointerup', x, y); if (!t.at && t.el.isConnected) ev(t.el, 'click', x, y); checked = 0;
}
const tap = (t) => { down(t); up(); };
const tapEl = (e) => e && tap(T(e));

// ───── cầm món lên mà dời: kéo thật bằng ui/hands.js, khung chọn là chỗ sẽ thả
function startCarry(t) {
  const el = t.el, [x, y] = at(t), uid = el.dataset.uid;
  ev(el, 'pointerdown', x, y); ev(window.document.body, 'pointermove', x, y - 12);
  if (!G().hands.on) { ev(el, 'pointerup', x, y); return false; }
  const zone = (key, el, rect, x = {}) => ({ key, el, rect, at: true, ...x });
  const list = () => {
    const run = G().run, cells = $$('#strip [data-cell]').filter((c) => +c.dataset.cell < run.open).map((c) => zone('cell:' + c.dataset.cell, c, () => box(c)));
    const holes = $$('#strip .hole.free').filter(shown).map((h, i) => zone('hole:' + i, h, () => box(h)));
    const stash = $$('#panel .stash .card[data-uid]').filter((c) => c.dataset.uid !== uid).map((c) => zone('stash:' + c.dataset.uid, c, () => box(c)));
    const chest = $('#chest'), lane = $('.lane--sell'), L = lane && box(lane);
    return [...cells, ...holes, ...stash, chest && zone('chest', chest, () => box(chest)), L?.width && zone('sell', lane, () => box(lane))];
  };
  const home0 = cur?.last || [x, y];
  carry = {
    uid, last: [x, y], list, alive: () => G().hands.on,
    over(t) {
      let [px, py] = mid(t.rect());
      if (t.key.startsWith('cell:')) { const own = G().run.find(+uid), r = t.rect(); const w = el.getBoundingClientRect().width; px = r.left + Math.max(r.width, w) / 2; py = r.top + r.height / 2; }
      this.last = [px, py]; ev(document.body, 'pointermove', px, py);
    },
    drop(cancel) { ev(document.body, cancel ? 'pointercancel' : 'pointerup', ...this.last); },
  };
  const l = list().filter(Boolean), start = l.map((t) => [Math.hypot(mid(t.rect())[0] - home0[0], mid(t.rect())[1] - home0[1]), t]).sort((a, b) => a[0] - b[0])[0]?.[1];
  cur = null; focus(start); return true;
}
function endCarry(cancel) { const c = carry; if (!c) return; if (G().hands.on) c.drop(cancel); carry = null; cur = { key: 'x', last: c.last, rect: () => ({ width: 0 }) }; checked = 0; setTimeout(refresh, 250); }

// ───── nút
function primary(isDown) {
  if (!isDown) return up();
  const f = first();
  if (armed()) return void tapEl($('#fight .tha'));
  if (form() && !form().classList.contains('is-go')) return void tapEl(form()); // đang diễn: bấm là cho chạy nhanh
  if (f?.bolt?.busy) return void f.press();
  if (carry) return endCarry(false);
  // đổi chỗ trước trận ở giải nhỏ: A cầm món ở lỗ này, A ở lỗ kia là thả (cùng đường chạm, rồi chạm)
  if (!cur || (!cur.at && !live(cur.el))) { refresh(); return; }
  if (movable(cur) && cur.el.closest('#strip,.stash')) { if (startCarry(cur)) return; }
  down(cur);
}
const BACK = () => {
  if (carry) return () => endCarry(true);
  const f = first(), [name] = layer();
  if (name === 'modal') { const c = $('#modal [data-pc=back]') || $('#modal [data-m=close]'); return c && (() => tapEl(c)); }
  if (road()) { const p = $('#road .rd__pop'); if (p) return () => p.click(); const b = $('#road [data-k=back]') || $('#road [data-k=undo]'); return b ? () => tapEl(b) : null; }
  if (name === 'form') { const c = $('.fm4__back'); return c && (() => tapEl(c)); }
  if (name === 'sheet') return () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  if (f) {
    if (f.table?.on) return () => f.table.stepBack();
    if (f.sorting) return f.held != null ? () => f.answer?.({ from: f.held, to: f.held }) : () => tapEl(f.goEl);
    if (f.placing) return () => tapEl($('#first .ft__it:not(.is-off)'));
    if (f.vis?.includes('sell')) return () => { f.sellUid = 0; f.ui(); };
    return null;
  }
  if (G()?.screen === 'run') { const u = $('#panel .stash') && $('#run [data-a=stash]'); if (u) return () => tapEl(u); if ($('#run .is-hold,#app.is-hold')) return () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return null; }
  const b = $('#' + G()?.screen + ' .back[data-t]'); return b && shown(b) ? () => tapEl(b) : null;
};
function backAct(peek) { const a = BACK(); if (peek) return !!a; a?.(); checked = 0; return !!a; }
function menu() { if (carry) return; if (road() && G().road.run) { G().road.prefs(); checked = 0; return; } if (window.CQPC) { window.CQPC.toggle(); checked = 0; return; } const b = $$('.ft__m,.hud__menu,#title [data-t=settings]').find((e) => shown(e) && live(e)); if (layer()[0] === 'modal') return void backAct(); if (b) tapEl(b); else G()?.settings?.(); checked = 0; }
function escMenu() { const s = G()?.screen; if (first() || (s === 'fight' && !road()) || G()?.hands?.on || BACK() || layer()[0] === 'modal') return false; menu(); return true; }
function sell() {
  if (!cur || carry) return; const f = first();
  if (cur.worn && f) { const [x, y] = at(cur); ev(f.el, 'contextmenu', x, y, { button: 2 }); checked = 0; return; }
  if (ownCard(cur)) { const [x, y] = at(cur); ev(cur.el, 'contextmenu', x, y, { button: 2 }); checked = 0; } else look();
}
/** Y: mở tờ của món đang chọn (chạm một cái). Đang ở giải nhỏ thì chạm món trên con quay là hiện nút bán. */
function look() { if (!cur || carry) return; if (cur.at) return tap(cur); tap(cur); checked = 0; }
/** LB/RB: nhảy giữa các vùng (sạp, con quay của mình, thanh dưới). */
const ZONES = ['#panel,#act,.ft__items,#first .ft__go', '#strip,.bodychip,.hole', '#bar,#hud,#purse,.ft__m,.ft__mv'];
function zone(d) {
  if (carry) return; const l = refresh(), inZ = (t, z) => (t.at ? z === 1 : !!t.el.closest(ZONES[z]));
  const now = ZONES.findIndex((_, z) => cur && inZ(cur, z));
  for (let k = 1; k <= 3; k++) { const z = ((now < 0 ? (d > 0 ? -1 : 0) : now) + d * k + 6) % 3, t = l.find((t) => inZ(t, z)); if (t) return focus(t); }
}
function move(dir) {
  // thanh trượt: trái phải là vặn, không phải đi sang chỗ khác
  if (cur?.el?.type === 'range' && (dir === 'left' || dir === 'right')) { if (dir === 'left') cur.el.stepDown(); else cur.el.stepUp(); cur.el.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const l = carry ? targets() : refresh(); if (!l.length) return;
  if (!cur || !l.some((t) => t.key === cur.key)) return focus(home(l));
  const t = next(cur, l, dir); if (t) focus(t);
}
/** Một nút vừa xuống (isDown) hay vừa nhả. src: 'pad' | 'key'. */
function act(name, isDown, src) {
  if (!isDown) { if (name === 'a') primary(false); return; }
  const fresh = show(src); how = src;
  if (name === 'a') { if (fresh && !armed()) return; return primary(true); }
  if (['up', 'down', 'left', 'right'].includes(name)) return fresh ? undefined : move(name);
  if (name === 'b') { if (!backAct()) menu(); return; }
  if (fresh) return;
  ({ x: sell, y: look, lb: () => zone(-1), rb: () => zone(1), start: menu })[name]?.();
  checked = 0;
}

// ───── bàn phím (bắt trước mọi trình nghe khác; chỉ phím thật)
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b', x: 'x', Delete: 'x', c: 'y', y: 'y', q: 'lb', e: 'rb', m: 'start' };
let held = null;
for (const type of ['keydown', 'keyup']) addEventListener(type, (e) => {
  if (!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input:not([type=range]),textarea,[contenteditable]')) return;
  const n = KEYS[e.key.length > 1 ? e.key : e.key.toLowerCase()]; if (!n) return;
  // khung chưa hiện: Enter, Space, Esc giữ nguyên việc cũ của chúng (dây cót, THẢ!, đóng bảng)
  if (!on && !['up', 'down', 'left', 'right'].includes(n)) {
    // Người dùng chuột: Esc không còn gì để đóng thì mở bảng cài đặt, không vẽ khung chọn
    if (type === 'keydown' && e.key === 'Escape' && !e.repeat && road() && !first() && layer()[0] !== 'modal' && road().dataset.mode !== 'end' && BACK()) { BACK()(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (type === 'keydown' && e.key === 'Escape' && !e.repeat && escMenu()) { e.preventDefault(); e.stopImmediatePropagation(); }
    return;
  }
  e.preventDefault(); e.stopImmediatePropagation();
  if (type === 'keyup') { if (n === 'a' && held === e.key) { held = null; act('a', false, 'key'); } return; }
  if (e.repeat && !['up', 'down', 'left', 'right'].includes(n)) return;
  if (n === 'a') held = e.key;
  act(n, true, 'key');
}, true);

// ───── tay cầm
const BTN = { 0: 'a', 1: 'b', 2: 'x', 3: 'y', 4: 'lb', 5: 'rb', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const was = {}, since = {}; let polling = 0;
function poll(t) {
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean); if (!pads.length) return void (polling = 0); polling = requestAnimationFrame(poll);
  const now = {};
  for (const p of pads) {
    p.buttons.forEach((b, i) => { if (BTN[i] && b.pressed) now[BTN[i]] = 1; });
    const [x = 0, y = 0] = p.axes; if (Math.abs(x) > 0.55 || Math.abs(y) > 0.55) now[Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up')] = 1;
  }
  for (const n of Object.values(BTN)) {
    if (now[n] && !was[n]) { was[n] = 1; since[n] = t + 380; act(n, true, 'pad'); }
    else if (!now[n] && was[n]) { was[n] = 0; act(n, false, 'pad'); }
    else if (now[n] && /up|down|left|right/.test(n) && t > since[n]) { since[n] = t + 140; act(n, true, 'pad'); }
  }
}
const wake = () => { polling ||= requestAnimationFrame(poll); };
addEventListener('gamepadconnected', wake); wake();

// Chuột nhúc nhích hay ngón tay chạm thật: cất khung.
for (const type of ['pointerdown', 'pointermove']) addEventListener(type, (e) => { if (e.isTrusted && (type === 'pointerdown' || e.movementX || e.movementY)) hide(); }, true);

/** Cho kịch bản kiểm và cho người soi: đích đang có, khung đang ở đâu, đi đường nào tới một đích (chỉ đọc). */
window.CQPAD = {
  get on() { return on; }, get carry() { return !!carry; }, get key() { return cur?.key || null; },
  list() { return targets().map((t) => { const r = t.rect(); return { key: t.key, at: !!t.at, cls: t.at ? '' : t.el.className, data: t.at ? { hole: t.hole, worn: t.worn } : { ...t.el.dataset }, id: t.at ? '' : t.el.id, text: t.at ? '' : t.el.textContent.trim().slice(0, 40), x: mid(r)[0], y: mid(r)[1], inStrip: !t.at && !!t.el.closest('#strip'), inPanel: !t.at && !!t.el.closest('#panel') }; }); },
  /** Chuỗi hướng ngắn nhất từ khung hiện tại tới đích `key`, hoặc null nếu không tới được. */
  route(key) { const l = targets(), s = cur && l.find((t) => t.key === cur.key); if (!s) return null; const seen = new Map([[s.key, []]]), q = [s]; while (q.length) { const a = q.shift(); if (a.key === key) return seen.get(key); for (const d of a.el?.type === 'range' ? ['up', 'down'] : ['up', 'down', 'left', 'right']) { const b = next(a, l, d); if (b && !seen.has(b.key)) { seen.set(b.key, [...seen.get(a.key), d]); q.push(b); } } } return null; },
  /** Đích nào không đi tới được từ khung hiện tại. */
  orphans() { return targets().filter((t) => !this.route(t.key)).map((t) => t.key); },
};
