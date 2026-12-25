// Chuyển động của xưởng. Ba luật giữ cho máy yếu vẫn mượt:
//   1. Thẻ bắt đầu bay ngay trong lượt xử lý cú thả, chỉ bằng transform và opacity: trình duyệt tự chạy tiếp dù luồng chính đang bận.
//   2. Mọi việc vẽ lại chia thành chặng (Steps), mỗi chặng sau một khung đã lên màn; việc nặng (con quay 3D, ảnh nhỏ, khoá, lưu) chờ lúc rảnh (rest).
//   3. Thẻ nào không đổi thì phần tử của nó không bị đụng tới (morph so theo khoá).
// Hình và nhịp bê từ Chợ Phiên: chia bài rs-deal, mua bán anim.js (U.coins, U.float), nâng bậc bz-upg và rs-upg.
export const reduce = { on: false };
/** Cỡ màn, chỉ đọc lại khi đổi cỡ: đọc innerWidth giữa lúc đang đổi lớp là trình duyệt phải xếp lại cả màn. */
export const vp = { w: innerWidth, h: innerHeight }; addEventListener('resize', () => { vp.w = innerWidth; vp.h = innerHeight; }, true);
const after = (f) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = f; c.port2.postMessage(0); });

// ───────── Việc theo chặng
const Q = new Map(); let busyQ = false;
const pump = () => { if (busyQ) return; busyQ = true; after(() => { busyQ = false; const [k] = Q.keys(), f = Q.get(k); Q.delete(k); f?.(); if (Q.size) pump(); }); };
/** Thêm một chặng: chạy sau khi khung kế tiếp đã lên màn, mỗi khung một chặng. Trùng khoá thì bản sau thay bản trước. */
export const step = (key, f) => { Q.set(key, f); pump(); };
/** Người chơi chạm tiếp: làm nốt ngay cho màn khớp với lượt chơi. */
export const flushSteps = () => { for (let i = 0; Q.size && i < 40; i++) { const [k] = Q.keys(), f = Q.get(k); Q.delete(k); f(); } };
export const clearSteps = () => Q.clear();

// ───────── Việc lúc rảnh
const idle = new Map(); let idleT = 0, still = () => true, lastPtr = -1e9; const now = () => performance.now();
for (const k of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(k, () => { lastPtr = now(); }, true);
export const setStill = (f) => { still = f; };
/** Việc nặng, chạy khi tay đã rời màn và không còn gì đang bay. Cùng `key` thì bản sau thay bản trước. f trả true là còn việc, chạy tiếp nhịp sau. */
export function rest(key, f, wait = 160) { idle.delete(key); idle.set(key, { f, wait }); tick(); }
export const drop = (key) => idle.delete(key);
function tick(ms = 24) { if (!idleT) idleT = setTimeout(() => { idleT = 0; if (!idle.size) return; const t = now(); if (Q.size || live.size) return tick(); if (!still()) return tick(150); for (const [k, j] of idle) { if (t - lastPtr < j.wait) continue; idle.delete(k); after(() => { if (j.f() === true && !idle.has(k)) { const l = [...idle]; idle.clear(); idle.set(k, j); for (const [a, b] of l) idle.set(a, b); } tick(); }); return; } tick(); }, ms); }
/** Chạy hết phần `key` ngay (trước khi vào trận, trước khi rời trang). */
export const force = (key) => { const j = idle.get(key); if (!j) return; idle.delete(key); while (j.f() === true); };

// ───────── Thay ruột giữ nguyên phần tử
const SRC = Symbol('src'), KEY = Symbol('key'), KEEP = ['is-land', 'is-lifted', 'is-press', 'is-sel', 'is-mate'];
/** Ai tự sửa một mảnh đã vẽ bằng morph thì báo ở đây, lần vẽ sau mới biết mà so lại. */
export const touched = (el) => { for (let n = el; n && n.id !== 'app'; n = n.parentNode) n[SRC] = undefined; };
const nameKey = (n, cnt, key) => { const k = n.nodeType === 1 && key?.(n); if (k) return k; const b = n.nodeType === 1 ? n.tagName + '.' + (n.classList?.[0] || '') : '#' + n.nodeType; return b + '/' + (cnt[b] = (cnt[b] || 0) + 1); };
/** opt: key(el) khoá riêng của thẻ; skip(k, el) giữ nguyên chưa vá; gone(el) tự lo việc gỡ (trả true); trả về các phần tử mới có khoá. */
export function morph(box, html, opt = {}) {
  if (box[SRC] === html && !opt.force) return []; const t = document.createElement('template'); t.innerHTML = html; const out = { fresh: [], held: 0 }; kids(box, t.content, opt, out); box[SRC] = out.held ? undefined : html; return out.fresh;
}
function kids(a, b, opt, out) {
  const had = new Map(), c0 = {}, c1 = {}, want = [...b.childNodes].map((n) => [n, nameKey(n, c1, opt.key)]), names = new Set(want.map((w) => w[1]));
  for (const n of [...a.childNodes]) { const k = n[KEY] ?? nameKey(n, c0, opt.key); n[KEY] = k; if (names.has(k) && !had.has(k)) had.set(k, n); else if (!(n.nodeType === 1 && opt.gone?.(n))) n.remove(); }
  const free = a.classList?.contains('strip__in'); let cur = a.firstChild;
  for (const [n, k] of want) {
    let o = had.get(k); const el = n.nodeType === 1;
    if (o && el && o.tagName !== n.tagName) { o.remove(); o = null; }
    if (!o) { n[KEY] = k; if (el) n[SRC] = n.outerHTML; if (free) a.append(n); else a.insertBefore(n, cur); if (el && opt.key?.(n)) out.fresh.push(n); else if (el && opt.key) for (const x of n.querySelectorAll('.card,.tile,.slot,.ped')) if (!x.parentNode.closest('.card,.tile')) out.fresh.push(x); continue; }
    if (!free) { if (o === cur) cur = cur.nextSibling; else a.insertBefore(o, cur); }
    if (!el) { if (o.data !== n.data) o.data = n.data; continue; }
    if (opt.skip?.(k, o)) { out.held++; continue; }
    const s = n.outerHTML; if (o[SRC] === s) continue; const h = out.held;
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) { if (name !== 'class') o.removeAttribute(name); }
    for (const { name, value } of [...n.attributes]) { const v = name === 'class' ? [value, ...KEEP.filter((c) => o.classList.contains(c))].join(' ') : value; if (o.getAttribute(name) !== v) o.setAttribute(name, v); }
    kids(o, n, opt, out); o[SRC] = out.held > h ? undefined : s;
  }
}

// ───────── Lớp bay: mọi bản sao đang diễn nằm ở đây, tách khỏi màn thật nên thêm bớt không làm màn phải xếp lại
const sky = document.createElement('div'); sky.id = 'sky'; sky.setAttribute('aria-hidden', 'true'); (document.querySelector('#app') || document.body).append(sky);
const live = new Set();
export const flying = () => live.size > 0;
/** Diễn một hoạt ảnh rồi gọi `end` đúng một lần, kể cả khi bị cắt ngang. */
function run(el, kf, o, end, tag = '') { const h = { tag, done: false, finish() { if (h.done) return; h.done = true; live.delete(h); clearTimeout(h.t); end?.(); } }; if (reduce.on) { h.finish(); return h; } const a = (h.a = el.animate(kf, { fill: 'both', ...o })); a.onfinish = a.oncancel = h.finish; h.t = setTimeout(h.finish, (o.duration || 0) + (o.delay || 0) + 400); live.add(h); return h; }
/** Kết thúc sớm mọi thứ đang bay (trừ khoảnh khắc lớn, nó không cản tay). */
export const landAll = (all) => { for (const h of [...live]) if (all || h.tag !== 'mo') h.finish(); };
const px = (n) => n.toFixed(1) + 'px', mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const T = (r, w = r.width, h = r.height) => `translate(${px(r.left)},${px(r.top)}) scale(${(r.width / w).toFixed(3)},${(r.height / h).toFixed(3)})`;
const bare = (n) => { for (const e of [n, ...n.querySelectorAll('[data-uid],[data-stock],[data-loot],[data-hole],[id]')]) { for (const k of Object.keys(e.dataset)) delete e.dataset[k]; e.removeAttribute('id'); } return n; };
/** Cỡ dòng tên còn tuỳ các thẻ đứng cạnh (:has trong css): đóng cứng lại cho cả nhóm trước khi thẻ đầu tiên rời chỗ. */
const pin = (l) => { const N = l.flatMap((n) => [...n.querySelectorAll('.card__name')]), H = N.map((e) => getComputedStyle(e).height); N.forEach((e, i) => { e.style.height = H[i]; }); };
/** Đưa một phần tử sang lớp bay, nằm đúng chỗ cũ. Nó mang theo vỏ rỗng của các khung cha (#panel, .cards...) nên mọi luật css viết theo khung cha vẫn trúng: thứ rời đi giữ nguyên hình cho tới lúc tan. */
export function lift(n, r = n.getBoundingClientRect()) {
  let host = null, top = null; for (let p = n.parentNode; p && p.id !== 'app' && p.id !== 'sky' && p.nodeType === 1; p = p.parentNode) { const c = p.cloneNode(false); c.removeAttribute('aria-live'); c.style.setProperty('display', 'contents', 'important'); if (top) c.append(top); else host = c; top = c; }
  pin([n]); bare(n); n.classList.remove('is-lifted', 'is-sel', 'is-mate', 'is-land', 'is-press', 'nudged'); n.classList.add('mo-g'); n.style.cssText = `position:absolute;left:0;top:0;margin:0;width:${px(r.width)};height:${px(r.height)};transform:translate(${px(r.left)},${px(r.top)})`; n.style.setProperty('--x', px(r.left)); if (top) { host.append(n); sky.append(top); n.remove = () => top.remove(); } else sky.append(n); return r; }

/** Đồ cũ rời đi trước: nhấc lên, thu lại, tan. */
export function leave(list, k = 1) {
  if (!list.length) return; pin(list); const R = list.map((n) => n.getBoundingClientRect());
  list.forEach((n, i) => { if (reduce.on || !R[i].width) return n.remove(); const r = lift(n, R[i]), at = `translate(${px(r.left)},${px(r.top)})`; run(n, [{ transform: at, opacity: k }, { transform: `translate(${px(r.left + r.width * 0.05)},${px(r.top - 22)}) scale(.9)`, opacity: 0 }], { duration: 120, delay: i * 16, easing: 'cubic-bezier(.4,0,1,.6)' }, () => n.remove()); });
}
/** Chia bài: từng thẻ rơi từ trên xuống, nảy nhẹ. `tick(i, ms)` để kêu đúng lúc thẻ thứ i hiện. */
export function deal(list, { gap = 48, dy = -38, wait = 0, tick } = {}) {
  if (reduce.on) return; list.forEach((n, i) => { run(n, [{ opacity: 0, transform: `translateY(${dy}px) rotate(${i % 2 ? 2 : -2}deg) scale(.8)` }, { opacity: 1, offset: 0.35 }, { transform: 'translateY(3px) scale(1.025)', offset: 0.74 }, { opacity: 1, transform: 'none' }], { duration: 270, delay: wait + i * gap, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'backwards' }); tick?.(i, wait + i * gap); });
}
/** Thẻ đang cầm (hoặc bản sao của thẻ vừa chạm) bay tới `to`. `a`: khung nó đang nằm. */
export function fly(g, a, to, { ms, arc = 0, fade = 1, end } = {}) {
  const w = a.width, h = a.height, d = Math.hypot(to.left - a.left, to.top - a.top); ms ??= Math.round(Math.min(250, 130 + d * 0.22)); g.style.transform = T(a); g.classList.add('is-fly');
  const kf = [{ transform: T(a), opacity: 1 }]; if (arc) kf.push({ transform: `translate(${px((a.left * 0.45 + to.left * 0.55))},${px(Math.min(a.top, to.top) * 0.5 + (a.top + to.top) * 0.25 - arc)}) scale(1.05)`, opacity: 1, offset: 0.55 }); kf.push({ transform: T(to, w, h), opacity: fade });
  return run(g, kf, { duration: ms, easing: arc ? 'ease-in-out' : 'cubic-bezier(.3,.7,.3,1)' }, end);
}
/** Trượt từ chỗ cũ sang chỗ mới. */
export const slide = (el, dx, dy = 0, ms = 160) => run(el, [{ transform: `translate(${px(dx)},${px(dy)})` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
/** Chui vào kho: thu nhỏ lại rồi rơi vào nắp, kho nảy lên nhận. */
export function toChest(g, a, chest, end) { const [x, y] = mid(chest); return fly(g, a, { left: x - a.width * 0.09, top: y - a.height * 0.09, width: a.width * 0.18, height: a.height * 0.18 }, { ms: 260, arc: 18, fade: 0.35, end() { g.remove(); end?.(); } }); }
/** Nảy một nhịp để nói "tôi vừa nhận". */
export const bump = (el, k = 1.12, ms = 260) => el && !reduce.on && el.animate([{ scale: 1 }, { scale: k, offset: 0.35 }, { scale: 1 }], { duration: ms, easing: 'ease-out' });
/** Đặt xuống: thẻ lún rồi nảy, bụi sáng toé hai bên. */
export function thud(el, r, color) { if (!el || reduce.on) return; el.animate([{ scale: 1.07 }, { scale: 0.97, offset: 0.5 }, { scale: 1 }], { duration: 190, easing: 'ease-out' }); if (r) sparks([r.left + r.width / 2, r.top + r.height - 4], color, 6, r.width * 0.55, 0.35); }
export function sparks([x, y], color = '#ffe9a8', n = 10, far = 70, flat = 1) {
  if (reduce.on) return; for (let i = 0; i < n; i++) { const s = document.createElement('i'), a = i / n * 6.283 + Math.random() * 0.4, d = far * (0.6 + Math.random() * 0.5); s.className = 'mo-spark'; s.style.background = color; sky.append(s); run(s, [{ transform: `translate(${px(x)},${px(y)}) rotate(${a}rad) scale(1.6,1)`, opacity: 1 }, { transform: `translate(${px(x + Math.cos(a) * d)},${px(y + Math.sin(a) * d * flat)}) rotate(${a}rad) scale(.3)`, opacity: 0 }], { duration: 300 + Math.random() * 200, easing: 'cubic-bezier(.1,.7,.4,1)' }, () => s.remove(), 'mo'); }
}
/** Vệt vàng bay từ `a` tới `b` (hai điểm), đuôi là đồng xu. `hit` gọi đúng lúc đầu vệt chạm đích. */
export function comet(a, b, n, coin, hit) {
  if (reduce.on || !a || !b) return void hit?.(); const [x0, y0] = a, [x1, y1] = b, bow = Math.min(70, Math.hypot(x1 - x0, y1 - y0) * 0.22), k = Math.max(3, Math.min(7, n + 2)); let first = 1;
  for (let i = 0; i < k; i++) { const c = document.createElement('i'), j = i ? (Math.random() - 0.5) * 26 : 0, u = i ? (Math.random() - 0.5) * 20 : 0, s = i ? 0.95 - i * 0.05 : 1; c.className = i ? 'mo-coin' : 'mo-coin mo-comet'; c.innerHTML = coin; sky.append(c); const P = (t) => { const q = 1 - t; return `translate(${px(q * q * (x0 + j) + 2 * q * t * ((x0 + x1) / 2 + j) + t * t * x1)},${px(q * q * (y0 + u) + 2 * q * t * (Math.min(y0, y1) - bow + u) + t * t * y1)}) scale(${(s * (0.7 + 0.5 * Math.sin(Math.min(1, t * 1.2) * 3.1))).toFixed(2)})`; }; run(c, [0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: P(t), opacity: t ? 1 : 0.4 })), { duration: 420, delay: i * 28, easing: 'cubic-bezier(.45,.1,.7,.9)' }, () => { c.remove(); if (first) { first = 0; hit?.(); } }, 'mo'); }
}
/** Số nổi lên rồi tan: "+4" ở túi, "−4" khi trả. */
export function float(text, [x, y], cls = '') { if (reduce.on) return; const e = document.createElement('b'); e.className = 'mo-num ' + cls; e.textContent = text; sky.append(e); const P = (dy, s) => `translate(${px(x)},${px(y + dy)}) translate(-50%,-50%) scale(${s})`; run(e, [{ transform: P(10, 0.6), opacity: 0 }, { transform: P(-4, 1.2), opacity: 1, offset: 0.16 }, { transform: P(-10, 1), opacity: 1, offset: 0.6 }, { transform: P(-26, 0.95), opacity: 0 }], { duration: 950, easing: 'ease-out' }, () => e.remove(), 'mo'); }
/** Thẻ vừa bán: loé vàng, tan thành xu ngay tại chỗ thả. */
export function melt(g, a) { const w = a.width, h = a.height, f = document.createElement('i'); f.className = 'mo-gold'; g.append(f); g.style.transform = T(a); if (!reduce.on) f.animate([{ opacity: 0.35 }, { opacity: 1, offset: 0.35 }, { opacity: 1 }], { duration: 230, fill: 'both' }); run(g, [{ transform: T(a), opacity: 1 }, { transform: T({ left: a.left - w * 0.04, top: a.top - h * 0.04, width: w * 1.08, height: h * 1.08 }, w, h), opacity: 1, offset: 0.3 }, { transform: T({ left: a.left + w * 0.38, top: a.top + h * 0.38, width: w * 0.24, height: h * 0.24 }, w, h), opacity: 0 }], { duration: 250, easing: 'ease-in' }, () => g.remove()); sparks(mid(a), '#ffd564', 10, w * 0.7); }

/** Lên bậc: thẻ cũ loé trắng, nhấc lên xoay một vòng rưỡi, lật ra mặt mới, tia vàng nở sau lưng, rồi hạ xuống đúng chỗ. Bê từ bz-upg, rs-upg của Chợ Phiên.
    Dựng sẵn trong lúc thẻ còn bay (mờ hẳn), gọi go() mới diễn. r: khung của thẻ; old, neu: hai mặt; begin(): đúng lúc loé; tag: bảng "số cũ, số mới" đặt cạnh thẻ; turn(): lúc mặt mới hiện; end(): lúc xong. Không chặn tay. */
export function moment({ r, old, neu, tag, color = '#ffe08a', big = 0, begin, turn, end }) {
  if (reduce.on) return { go() { begin?.(); turn?.(); end?.(); } };
  const w = document.createElement('div'), S = Math.max(r.width, r.height) * (big ? 2.7 : 2.2), ms = big ? 1500 : 1150; w.className = 'mo-up' + (big ? ' is-big' : ''); w.style.cssText = `left:${px(r.left)};top:${px(r.top)};width:${px(r.width)};height:${px(r.height)};--mc:${color};--ms:${ms}ms;--rs:${px(S)}`; w.innerHTML = '<i class="mo-rays"></i><i class="mo-ring"></i><div class="mo-flip"><div class="mo-a"></div><div class="mo-b"></div></div>';
  for (const [n, q] of [[old, '.mo-a'], [neu, '.mo-b']]) { bare(n); n.classList.remove('is-land', 'is-sel', 'is-mate', 'is-up', 'is-lifted', 'nudged', 'is-held'); n.style.cssText = 'width:100%;height:100%'; const f = w.querySelector(q); f.append(n); f.insertAdjacentHTML('beforeend', '<i class="mo-w"></i>'); }
  sky.append(w); let t = tag; if (t) { t.classList.add('mo-tag'); sky.append(t); const tw = t.offsetWidth, th = t.offsetHeight, up = r.top - th - 12, side = up < 4; const x = Math.max(8, Math.min(vp.w - tw - 8, side ? (r.left + r.width + tw + 14 < vp.w ? r.left + r.width + 10 : r.left - tw - 10) : r.left + r.width / 2 - tw / 2)), y = side ? Math.max(6, r.top + r.height / 2 - th / 2) : up; const K = r.top > vp.h * 0.4 && document.querySelector('#work')?.getBoundingClientRect(); /* thẻ ở vòng: bảng số đứng trên con quay 3D, không che số của hàng đang bán ngay phía trên */ t.style.left = px(K?.width ? K.left + (K.width - tw) / 2 : x); t.style.top = px(K?.width ? K.top + 8 : y); }
  const h = { tag: 'mo', done: false, finish() { if (h.done) return; h.done = true; live.delete(h); clearTimeout(h.t1); clearTimeout(h.t2); turn1(); w.remove(); end?.(); if (t) { t.classList.add('bye'); setTimeout(() => t.remove(), 260); } } }; let tt = 0; const turn1 = () => { if (!tt) { tt = 1; turn?.(); } };
  h.go = () => { if (h.on || h.done) return; h.on = 1; begin?.(); w.classList.add('go'); t?.classList.add('go'); live.add(h); h.t1 = setTimeout(() => { turn1(); sparks(mid(r), color, big ? 18 : 12, S * 0.55); }, 210); h.t2 = setTimeout(h.finish, ms); }; return h;
}
