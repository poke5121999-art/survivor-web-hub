// Đôi tay của xưởng, bê từ Chợ Phiên (games/bazaar/js/ui/drag.js): cầm, rê, nhắm ô, chạy thử, thả. Chỗ nào khác bản đó thì ghi ở docs hoặc DIFF-BAZAAR.
// Nhấc khi rê quá 7 px. Thẻ bám con trỏ thẳng đứng, không nghiêng. Cảm ứng: đáy thẻ nằm trên đầu ngón 12 px, nhắm bằng tâm thẻ; chuột nhắm bằng con trỏ.
// Mỗi ô đích được chạy thử trên bản sao của lượt chơi bằng đúng lệnh sẽ dùng lúc thả (G.commit), nên lời báo trước không thể lệch kết quả.
// Thẻ sắp bị đẩy thì nhích 0,25 ô trong 50 ms, rời đi thì về trong 35 ms. Thả hỏng thì thẻ bay về chỗ cũ kèm lý do. Ngón thứ hai bị bỏ qua.
import { PART, sockets } from '../data/parts.js';
import { SLOTS } from '../run/run.js';

const THRESH = 7, LIFT = 12, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const has = (r, p, m = 0) => r && p.x >= r.left - m && p.x <= r.right + m && p.y >= r.top - m && p.y <= r.bottom + m;

/** G: { app, run(), can(), what(el, e), held(it), commit(run, d, loc), tap(d, touch), drop(d, loc, rect), lane(), stash(on), stashOn(), hint(d, t), clear(), start(d), hit3d(e) } */
export function makeHands(G) {
  let d = null;
  const rects = () => {
    const s = $('#strip .strip__in').getBoundingClientRect(), a = $('#strip [data-cell="0"]').getBoundingClientRect(), b = $('#strip [data-cell="1"]').getBoundingClientRect();
    return { strip: s, x0: a.left, pitch: b.left - a.left, row: $('#panel').getBoundingClientRect(), band: $('#band').getBoundingClientRect(), dead: ['#act', '#purse', '#hud'].map((q) => $(q).getBoundingClientRect()), chest: $('#chest').getBoundingClientRect(), work: $('#work').getBoundingClientRect(), bar: $('#bar').getBoundingClientRect(),
      holes: [], cards: $$('#strip .card[data-uid]').map((e) => ({ uid: +e.dataset.uid, r: e.getBoundingClientRect() })) };
  };
  function down(e) {
    if (d) return; // ngón thứ hai trong lúc đang cầm
    if (e.button || !G.can()) return; const w = G.what(e); if (!w) return;
    d = { ...w, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch', t0: performance.now(), on: false, memo: {} };
  }
  function begin() {
    const it = d.it, p = PART[it.id], r = d.el.getBoundingClientRect(); d.on = true; d.origin = r; d.R = rects(); /* đọc hết khung trước khi đổi lớp */ G.start(d); try { G.app.setPointerCapture(d.id); } catch { /* con trỏ vừa nhả */ }
    G.app.classList.add('is-drag'); if (p.slot === 'ring' && p.size === 1) { G.app.classList.add('is-inlay'); if ($('#strip .hole.free')) d.R.holes = $$('#strip .hole.free').map((e) => { const r = e.getBoundingClientRect(); return { uid: +e.dataset.hole, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); /* lỗ khảm chỉ hiện sau khi cầm món khảm được */ } G.app.dataset.drag = d.from; G.app.dataset.lane = d.from === 'own' ? G.lane() : '';
    const h = d.R.strip.height, w = p.slot === 'ring' ? d.R.pitch * p.size - 4 : Math.min(d.R.pitch - 4, h * 0.8), g = (d.g = G.held(it)); g.classList.add('is-held'); g.style.width = w + 'px'; g.style.height = h + 'px'; G.app.append(g);
    d.w = w; d.h = h; d.ox = Math.min(0.85, Math.max(0.15, (d.x0 - r.left) / r.width)) * w; d.oy = d.touch ? h + LIFT : Math.min(0.85, Math.max(0.15, (d.y0 - r.top) / r.height)) * h; d.el.classList.add('is-lifted'); $$(`#strip [data-uid="${d.uid}"]`).forEach((e) => e.classList.add('is-lifted'));
  }
  function move(e) {
    if (!d || e.pointerId !== d.id) return;
    if (!d.on) { if (Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) < THRESH) return; if (d.noDrag) return; begin(); }
    const x = e.clientX - d.ox, y = Math.max(4, e.clientY - d.oy); /* thẻ không bao giờ chui lên khỏi mép trên */ d.x = x; d.y = y; d.g.style.transform = `translate(${x}px,${y}px)`;
    show(target({ x: e.clientX, y: e.clientY }, { x: x + d.w / 2, y: y + d.h / 2 }));
  }
  /** Chạy thử lệnh thả vào `loc`; nhớ kết quả theo ô để rê qua lại không tính lại. */
  function plan(loc) {
    const k = JSON.stringify(loc); if (d.memo[k]) return d.memo[k]; const run = G.run(), q = run.dry((r) => G.commit(r, d, loc)), moves = [];
    if (q.r.ok && loc.zone !== 'sell' && loc.zone !== 'pick') for (const a of run.s.ring) { if (a.uid === d.uid) continue; const b = q.s.ring.find((x) => x.uid === a.uid); if (!b) moves.push({ uid: a.uid, it: a, out: 1 }); else if (b.at !== a.at) moves.push({ uid: a.uid, it: a, dx: Math.sign(b.at - a.at) }); }
    return (d.memo[k] = { ok: q.r.ok, why: q.r.why, poor: q.r.poor, full: q.r.full, merged: q.log.find((x) => x.k === 'merge')?.it, inlay: q.log.some((x) => x.k === 'inlay') || !!loc.hole, moves, s: q.s });
  }
  const T = (loc, x = {}) => { const p = plan(loc); return { loc, ...x, ...p }; };
  function target(p0, c) {
    const run = G.run(), it = d.it, p = PART[it.id], R = d.R, own = d.from === 'own', inBench = own && run.s.bench.some((x) => x.uid === d.uid);
    // Thẻ nằm trên ngón nên tâm thẻ leo sang hàng trên dù ngón chưa rời hàng mình: muốn bán hay nâng thì chính ngón phải ra khỏi hàng dưới.
    const stay = d.touch && own && !inBench && p0.y > R.strip.top - 4 && p0.y < R.strip.bottom, over = d.touch && (!own || inBench) && has(R.strip, p0), a = !d.touch ? p0 : stay || over ? { x: c.x, y: R.strip.top + R.strip.height / 2 } : has(R.work, p0) && !has(R.work, c) ? p0 : c;
    // Món từ sạp hay kho: ngón đã vào hàng ô là tính vào ô đó, khỏi chờ tâm thẻ (thẻ nằm cao hơn ngón cả một thân).
    // rương: rê qua thì kho mở ra ở hàng trên, thả ngay trên rương là cất vào chỗ trống đầu tiên
    if (has(R.chest, a, 6) || (has(R.chest, p0, 6) && a.y > R.strip.top + R.strip.height * 0.6)) { if (!G.stashOn()) { G.stash(true); d.opened = 1; } return inBench ? null : T({ zone: 'bench' }, { chest: 1 }); }
    // Ngón nằm trên nút, túi vàng hay dải đầu trang: chỗ trống, thả ra là thẻ về nhà. Bán thì chỉ cần thẻ hoặc ngón vào vùng bán.
    const stash = G.stashOn(), sellTop = own && stash && p0.y < R.row.top + 6 && p0.x < R.row.right; if (sellTop) return T({ zone: G.lane() }, { lane: 1 });
    if (R.dead.some((r) => has(r, p0))) return null; if (own && !stash && !stay && (has(R.row, p0) || has(R.band, p0))) return T({ zone: G.lane() }, { lane: 1 }); if (!own && has(R.band, p0)) return null;
    if (d.opened && G.stashOn() && a.y > R.strip.top + 20 && p0.y < R.bar.top) { G.stash(false); d.opened = 0; }
    if (has(R.row, a, 4)) {
      if (G.stashOn()) { const twin = $$('#panel .stash .card[data-uid]').find((e) => +e.dataset.uid !== d.uid && has(e.getBoundingClientRect(), a)), i = twin ? run.s.bench.findIndex((x) => x.uid === +twin.dataset.uid) : 0; return inBench && !twin ? null : T({ zone: 'bench', i }); }
      if (own) return T({ zone: G.lane() }, { lane: 1 }); return null;
    }
    const strip = { left: R.strip.left - 12, right: R.strip.right + 12, top: R.strip.top - (d.touch ? 28 : 8), bottom: R.strip.bottom + 6 };
    if (SLOTS.includes(p.slot)) return has(strip, a) || has(R.work, a) ? T({ zone: p.slot }) : null;
    if (!has(strip, a)) {
      if (p.slot !== 'ring' || !has(R.work, a)) return null; let best = null; for (let i = 0; i < run.open; i++) { const q = G.anchor(i), k = Math.hypot(q.x + R.work.left - a.x, q.y + R.work.top - a.y); if (!best || k < best.k) best = { k, i }; } return best && best.k < R.work.width * 0.32 ? ring(best.i - Math.floor((p.size - 1) / 2)) : null;
    }
    if (p.slot === 'bag') return inBench ? null : T({ zone: 'bench' });
    if (p.size === 1) { let h = null; for (const q of R.holes) { const k = Math.min(Math.hypot(q.x - a.x, q.y - a.y), over ? Math.hypot(q.x - c.x, q.y - c.y) : 99); if (k < 24 && q.uid !== d.uid && (!h || k < h.k)) h = { ...q, k }; } if (h) return T({ zone: 'ring', at: run.find(h.uid).it.at, hole: h.uid }); }
    const same = R.cards.find((q) => q.uid !== d.uid && has(q.r, a)), si = same && run.find(same.uid)?.it; if (si && si.id === it.id && si.tier === it.tier && it.tier < 3) return T({ zone: 'ring', at: si.at });
    return ring(Math.round((c.x - R.x0 + 2) / R.pitch - p.size / 2));
  }
  /** Ô đích trên vòng. Đè lên món khác mà món đó rơi về kho thì dò thêm các ô sát bên: có cách nào đổi chỗ gọn cả hai thì lấy cách đó. */
  function ring(at) {
    const run = G.run(), n = PART[d.it.id].size, o = run.open, fix = (a) => (o < 6 ? Math.max(0, Math.min(o - n, a)) : (a + 12) % 6); if (n > o) return { loc: null, ok: false, why: `Món này cần ${n} cung, bạn mới mở ${o}.`, moves: [] };
    const first = T({ zone: 'ring', at: fix(at), body: 1 }); if (first.ok && !first.moves.some((m) => m.out)) return first;
    if (d.from === 'own') for (const k of [1, -1, 2, -2]) { const t = T({ zone: 'ring', at: fix(at + k), body: 1 }), hit = Math.abs(k) < Math.max(2, n); if (hit && t.ok && !t.moves.some((m) => m.out)) return t; }
    return first;
  }
  const key = (t) => (t ? JSON.stringify(t.loc) + t.ok : '');
  let nudged = [];
  function show(t) {
    if (d.t !== undefined && key(t) === key(d.t)) return; if (t?.ok && d.t !== undefined) G.slide(); d.t = t; d.k = 1;
    const n = PART[d.it.id].size, on = t?.loc?.zone === 'ring' && !t.loc.hole && !t.merged ? Array.from({ length: n }, (_, i) => (t.loc.at + i) % 6) : [];
    for (const e of $$('#strip [data-cell]')) { const h = on.includes(+e.dataset.cell); e.classList.toggle('ok', h && t.ok); e.classList.toggle('no', h && !t.ok); }
    for (const e of $$('#strip .hole')) e.classList.toggle('ok', !!t?.loc?.hole && +e.dataset.hole === t.loc.hole && e.classList.contains('free'));
    for (const e of $$('.card[data-uid],.bodychip')) e.classList.toggle('is-up', !!t?.merged && +e.dataset.uid === t.merged.uid);
    for (const e of $$('#work [data-body]')) e.classList.toggle('ok', t?.loc?.zone === e.dataset.body && t.ok);
    G.app.classList.toggle('lane-hot', !!t?.lane && t.ok); $('#chest').classList.toggle('ok', !!t?.chest && t.ok);
    const want = new Map((t?.ok ? t.moves : []).map((m) => [m.uid, m])); for (const e of nudged) if (!want.has(+e.dataset.uid)) { e.classList.remove('nudged'); e.style.translate = ''; }
    nudged = $$('#strip .card[data-uid]').filter((e) => want.has(+e.dataset.uid)); for (const e of nudged) { const m = want.get(+e.dataset.uid); e.classList.add('nudged'); e.style.translate = m.out ? '0 -14px' : `${m.dx * d.R.pitch * 0.25}px 0`; }
    G.hint(d, t);
  }
  function end(e, cancel) {
    if (!d || (e && e.pointerId !== d.id)) return; const s = d;
    // Chạm mà trượt tay một chút vẫn là chạm.
    if (s.on && !cancel && s.touch && performance.now() - s.t0 < 280 && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 18) { end(e, true); if (s.g?.isConnected) s.g.remove(); G.tap(s, e); return; }
    if (!s.on) { d = null; if (!cancel) G.tap(s, e); return; }
    if (!cancel) show(target({ x: e.clientX, y: e.clientY }, { x: s.x + s.w / 2, y: s.y + s.h / 2 })); const t = cancel ? null : s.t; hands.last = t && { loc: t.loc, ok: t.ok, ring: t.s?.ring.map((x) => [x.uid, x.at, x.tier]), bench: t.s?.bench.map((x) => x.uid), gold: t.s?.gold };
    show(null); d = null; G.app.classList.remove('is-drag', 'is-inlay', 'lane-hot'); G.app.dataset.lane = ''; for (const n of $$('.is-lifted')) n.classList.remove('is-lifted'); G.clear();
    const r = { left: s.x, top: s.y, width: s.w, height: s.h };
    if (t?.ok) { if (s.opened) G.stash(false); /* kho do kéo mở ra thì thả xong đóng lại */ $('.held__t', s.g)?.remove(); if (G.drop(s, t.loc, r, s.g) !== false) return; home(s); }
    else { if (s.opened) G.stash(false); if (t) G.refuse(s, t.why, t.poor); home(s); }
  }
  /** Bay về chỗ cũ. */
  function home(s) { const o = s.origin; if (!s.g.isConnected) return; s.el?.classList.add('is-lifted'); $('.held__t', s.g)?.remove(); const back = () => { s.g.remove(); s.el?.classList.remove('is-lifted'); G.homed(); }; const a = s.g.animate([{ transform: `translate(${s.x}px,${s.y}px)` }, { transform: `translate(${o.left}px,${o.top}px) scale(${o.width / s.w},${o.height / s.h})` }], { duration: 170, easing: 'cubic-bezier(.3,.7,.3,1)' }); a.onfinish = a.oncancel = back; }
  addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', (e) => end(e)); addEventListener('pointercancel', (e) => end(e, true));
  const hands = { get on() { return !!d?.on; }, cancel() { if (d) { const s = d; end({ pointerId: s.id }, true); d = null; } }, last: null, free: (it) => sockets(it.id) - (it.in?.length || 0) };
  return hands;
}
