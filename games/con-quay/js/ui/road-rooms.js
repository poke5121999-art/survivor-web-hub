// Hành Trình, màn F, H, I và lúc thua: quán nước, chuyện lạ, rương bùa, đứng dậy đánh lại. Cảnh ở view/roadrooms.js.
import { T, room, ready, ask, nameIt, pic, pin, choose, fly, gold, COIN, nap } from './road-kit.js';
import { talismanUrl } from '../view/roadrooms.js';
import { charmPower } from '../data/combos.js';
import { PART } from '../data/parts.js';
import { RIVAL } from '../data/beasts.js';
import { Tug } from './keo.js';
import { foeName } from './road-end.js';
import { whyLost, newbie } from './road-why.js';
import { art, esc } from './widgets.js';
import { play } from '../audio.js';

const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21S2.500 14.800 2.500 8.400A5.200 5.200 0 0 1 12 5.600 5.200 5.200 0 0 1 21.500 8.400C21.500 14.800 12 21 12 21z" fill="#ff5147" stroke="#5c0f12" stroke-width="1.500"/></svg>';
const byUid = (run, u) => run.owned?.find((x) => x.uid === u) || run.s.ring.find((x) => x.uid === u), hold = (J, on) => { J.busy = on ? 1 : 0; J.el.classList.toggle('is-roll', !!on); };

// ───── quán nước
export async function quan(J) {
  const run = J.run, ph = run.s.phase, ups = ph.up.map((u) => byUid(run, u)).filter(Boolean), top = [...ups].sort((a, b) => b.tier - a.tier)[0], s = await room(J, 'rest', 'quan', { spec: J.topSpec(), up: top }); if (!s) return; const none = !ph.heal && !ups.length;
  const big = (p, h, sub, off) => `<button class="rm__big" data-p="${p}" ${off ? 'disabled' : ''}><b>${T(h)}</b><small>${p === 'tea' && !off ? HEART : ''}${T(sub)}</small></button>`; J.sEl.innerHTML = big('tea', 'rest_tea', ph.heal ? 'rest_tea_t' : 'rest_full', !ph.heal) + big('up', 'rest_up', ups.length ? 'rest_up_t' : 'rest_max', !ups.length) + ask(T('rest_q')) + (none ? `<button class="rm__skip" data-k="leave">${T('skip')}</button>` : '');
  const [a, b] = J.sEl.querySelectorAll('.rm__big'); J.place = () => { s.aim(); [[a, s.A], [b, s.B]].forEach(([e, p]) => { const u = s.unit(p), [x, y] = s.px(p); e.style.width = u * 4.9 + 'px'; e.style.height = u * 6 + 'px'; pin(e, x, y - u * 3.5); }); }; J.onPeek = (p) => { s.hot(p === 'tea' ? 0 : p === 'up' ? 1 : null); if (p) play('ui_click', { vol: 0.25, rate: 1.3 }); };
  await ready(J);
  for (;;) {
    const k = await choose(J); if (k === 'leave') return void run.leave();
    if (k === 'tea') { hold(J, 1); play('ui_click'); await s.sip(() => { play('heal'); const hs = J.barEl.querySelectorAll('.rd__hp svg'), [x, y] = s.px(s.me.group.position); fly(J, HEART, 1, [x, y - 60], hs[run.s.hearts], () => {}); }); run.heal(); await nap(J.still ? 60 : 380); J.bar(); hold(J, 0); return; }
    if (await raise(J, s, ups)) return; s.weigh2(null); s.far2(); s.rings.forEach((r) => { r[3] = 0; }); s.paint(); return void (await quan(J));
  }
}
/** Chọn món lên đe: hàng món ở dưới, trước và sau đứng cạnh nhau trên đe. Trả 1 khi đã nâng, 0 khi lùi lại. */
async function raise(J, s, list, act = (it) => J.run.upgrade(it.uid)) {
  J.peekEl = null; J.onPeek = null; s.hot(null); J.sEl.innerHTML = `<div class="rm__row">${list.map((x) => `<button data-p="${x.uid}">${pic(x)}<b>${nameIt(x)}</b></button>`).join('')}</div><div class="rm__ba"><span></span><i></i><span></span></div>${ask(T('rest_which'))}<button class="rm__skip is-back" data-k="back">${T('back')}</button>`;
  const ba = J.sEl.querySelector('.rm__ba'); let cur = null; J.place = () => { s.aim(); if (!s.b0) return; const [x0, y0] = s.px(s.b0.g.position), [x1] = s.px(s.b1.g.position), u = s.unit(s.B); ba.style.left = x0 + 'px'; ba.style.width = x1 - x0 + 'px'; ba.style.top = y0 + u * 1.25 + 'px'; }; s.place = J.place;
  const look = (it) => { if (!it || cur === it) return; cur = it; s.weigh2(it); const [q, r] = ba.querySelectorAll('span'); q.textContent = T('tier_' + it.tier); r.textContent = T('tier_' + Math.min(3, it.tier + 1)); ba.classList.add('on'); J.place(); }; J.onPeek = (u) => { if (u) { look(list.find((x) => String(x.uid) === u)); play('ui_click', { vol: 0.25, rate: 1.3 }); } };
  play('ui_click'); s.close2(); look(list[0]); const k = await choose(J); if (k === 'back') return 0; const it = list.find((x) => String(x.uid) === k); look(it); hold(J, 1); ba.classList.remove('on'); await s.strike((i) => { play('st_break', { vol: 0.5, rate: 1.2 + i * 0.1 }); play('ui_snap', { rate: 0.8 + i * 0.12 }); }); play('ui_merge', { vary: 0 }); act(it); await nap(J.still ? 80 : 420); hold(J, 0); return 1;
}
/** Nâng một món (từ chuyện lạ hay thầy). */
export async function upgrade(J) { const run = J.run, l = (run.owned || run.s.ring).filter((x) => x.tier < 3), s = await room(J, 'rest', 'quan', { spec: J.topSpec() }); if (!s) return; if (!l.length) { J.sEl.innerHTML = `${ask(T('rest_max'))}<button class="rd__go" data-k="on">${T('rest_go')}</button>`; await ready(J); await choose(J); if (!run.pick(-1)?.ok) run.toMap(); return; } await ready(J); while (run.s.phase.kind === 'upgrade') if (!(await raise(J, s, l, (it) => { if (!run.pick(it.uid)?.ok) run.toMap(); })) && run.pick(-1)?.ok) return; }

// ───── chuyện lạ
const says = (o) => { const w = (x) => { const id = x?.id || x; return id && PART[id] ? nameIt({ id, tier: x.tier }) : id; }; return { n: o.n, m: o.m, it: w(o.it), it2: w(o.it2) }; };
export async function event(J) {
  const run = J.run, e = run.event, s = await room(J, 'tale', 'tale', { spec: J.topSpec(), box: e.id === 'hop-qua', art: art(/^enc-/.test(e.art) ? e.art : 'enc-' + e.art) }); if (!s) return; const st = run.s, was = { gold: st.gold, hearts: st.hearts, ring: st.ring.map((x) => ({ ...x })), bench: (st.bench || []).length };
  J.sEl.innerHTML = `<div class="rd__sl rm__tale"><h3>${T(e.key)}</h3><p>${T(e.key + '_t')}</p>${e.opts.map((o, i) => `<button data-p="${i}" ${o.ok ? '' : 'disabled'}><b>${T(o.key, says(o))}</b><small>${T(o.key + '_t', says(o))}</small>${o.cost ? `<i class="${o.cost > st.gold ? 'no' : ''}">${COIN()}${o.cost}</i>` : ''}</button>`).join('')}${e.opts.some((o) => o.ok) ? '' : `<button data-k="leave"><b>${T('leave')}</b></button>`}</div>${ask(T('tale_q'))}`; J.onPeek = (p) => { if (p) play('ui_click', { vol: 0.25, rate: 1.3 }); }; await ready(J);
  const k = await choose(J); play('ui_click'); if (k === 'leave') return void run.leave(); hold(J, 1); const r = run.pickEvent(+k); if (!r?.ok && st.phase.kind === 'event') run.leave(); J.save(); if (e.id === 'hop-qua' && k === '0') { play('st_break', { vol: 0.5 }); await s.pop(); }
  // cái vừa nhận được: nói ngay tại chỗ, rồi mới về bản đồ
  const got = [], fresh = st.ring.filter((x) => !was.ring.some((y) => y.uid === x.uid)), up = st.ring.filter((x) => was.ring.some((y) => y.uid === x.uid && y.tier < x.tier)); if (st.bench?.length > was.bench) fresh.push(st.bench.at(-1)); for (const x of fresh) got.push(pic(x) + `<b>${T('tale_got', { it: nameIt(x) })}</b>`); for (const x of up) got.push(pic(x) + `<b>${T('tale_up', { it: nameIt(x) })}</b>`); const dg = st.gold - was.gold; if (dg) got.push(COIN() + `<b>${T('tale_coin', { n: (dg > 0 ? '+' : '−') + Math.abs(dg) })}</b>`); if (st.hearts > was.hearts) got.push(HEART + `<b>${T('rest_tea_t')}</b>`);
  if (got.length) { const d = document.createElement('div'); d.className = 'rm__got'; d.innerHTML = got.slice(0, 3).map((x) => `<span>${x}</span>`).join(''); J.sEl.append(d); if (dg > 0) { play('f_coins', { vol: 0.7 }); fly(J, COIN(), Math.min(8, dg), [innerWidth * 0.3, innerHeight * 0.5], J.barEl.querySelector('.rd__co'), () => gold(J, st.gold)); } else gold(J, st.gold); if (fresh.length || up.length) play('ui_merge', { vary: 0 }); if (st.hearts !== was.hearts) J.bar(); await Promise.race([nap(J.still ? 900 : 1500), new Promise((ok) => J.el.addEventListener('pointerdown', ok, { once: true }))]); } hold(J, 0);
}

// ───── bùa: rương, kình địch, thầy vẽ bùa
/** Chữ dưới lá bùa dài mấy dòng cũng dừng trên câu hỏi ở góc. */
const above = (J, e, y) => Math.min(y, (J.sEl.querySelector('.rd__ask')?.getBoundingClientRect().top ?? innerHeight) - e.offsetHeight - 6);
/** Nút tròn đặt trên từng món của con quay mình. */
const onTop = (J, l) => l.map((x) => `<button class="rm__pt" data-p="${x.uid}" aria-label="${nameIt(x)}"><b>${nameIt(x)}</b></button>`).join(''), seat = (J, s, l) => { const es = J.sEl.querySelectorAll('.rm__pt'), g = s.me && s.unit(s.me.group.position); l.forEach((x, i) => { const [a, b] = s.hole(x.at + ((PART[x.id].size || 1) - 1) / 2), w = Math.max(44, g * 1.55); es[i].style.width = es[i].style.height = w + 'px'; pin(es[i], a, b); }); };
export async function charm(J) {
  const run = J.run, ph = run.s.phase, L = ph.opts, ring = run.s.ring, s = await room(J, 'charm', 'charm', { spec: J.topSpec(), chest: !!ph.chest, n: L.length }); if (!s) return; const text = (c) => T(`charm_${c}_t`, { n: charmPower(c, 1, 0) }), skip = `<button class="rm__skip" data-k="skip">${T('skip')}</button>`; let c = 0; J.cards = null;
  if (L.length > 1) { J.sEl.innerHTML = L.map((x, i) => `<button class="rm__card" data-p="${i}" aria-label="${esc(T('charm_' + x))}"></button>`).join('') + '<div class="rm__what"></div>' + ask(T('charm_q')) + skip; const es = J.sEl.querySelectorAll('.rm__card'); J.place = () => { s.aim(); es.forEach((e, i) => { const q = s.card(i); e.style.width = q.w + 'px'; e.style.height = q.h + 'px'; pin(e, q.x, q.y); }); const m = s.card(L.length >> 1), w = J.sEl.querySelector('.rm__what'); pin(w, Math.max(w.offsetWidth / 2 + 12, m.x), above(J, w, m.y + m.h * 0.66)); }; J.onPeek = (p) => { s.cards.forEach((m, i) => m.scale.setScalar(p != null && +p === i ? 1.2 : 1)); if (p != null) { J.sEl.querySelector('.rm__what').innerHTML = `<b>${esc(T('charm_' + L[+p]))}</b><small>${esc(text(L[+p]))}</small>`; J.place?.(); } if (p != null) play('ui_click', { vol: 0.25, rate: 1.3 }); }; await ready(J); const k = await choose(J); if (k === 'skip') return void run.pick(-1); c = +k; play('ui_click'); s.cards.forEach((m, i) => { m.scale.setScalar(1); if (i !== c) { m.visible = false; m.userData.gone = 1; } }); }
  J.peekEl = null; J.sEl.innerHTML = onTop(J, ring) + `<div class="rm__what"><b>${esc(T('charm_' + L[c]))}</b><small>${esc(text(L[c]))}</small></div>` + ask(T('charm_who')) + skip; const what = J.sEl.querySelector('.rm__what'); J.place = () => { s.aim(); seat(J, s, ring); const [x] = s.px(s.cards[c].position), [, y] = s.px(s.gnd(0.26, 0.67)); s.aim(); pin(what, Math.max(what.offsetWidth / 2 + 12, x), above(J, what, Math.min(innerHeight * 0.76, y + innerHeight * 0.1))); }; J.onPeek = (p) => { if (p != null) play('ui_click', { vol: 0.25, rate: 1.3 }); }; await ready(J);
  const k = await choose(J); if (k === 'skip') return void run.pick(-1); const it = ring.find((x) => String(x.uid) === k); hold(J, 1); play('f_whip', { vol: 0.5 }); await s.stick(c, it.at); play('ui_merge', { vary: 0 }); if (!run.pick({ uid: it.uid, charm: L[c] })?.ok) run.pick(-1); J.save(); J.bar(); await nap(J.still ? 60 : 450); hold(J, 0);
}
/** Đổi một món thành món khác (bão từ). */
export async function transmute(J) { const run = J.run, l = run.s.ring, s = await room(J, 'charm', 'charm', { spec: J.topSpec(), n: 0 }); if (!s) return; if (!l.length) return void run.toMap(); J.sEl.innerHTML = onTop(J, l) + ask(T('rest_which')); J.place = () => { s.aim(); seat(J, s, l); }; J.onPeek = null; await ready(J); const k = await choose(J); hold(J, 1); play('ui_merge', { vary: 0 }); if (!run.pick(+k)?.ok) run.toMap(); hold(J, 0); }

// ───── vừa thua một trận mà còn tim
/** Ngõ gỡ: địch cũng sứt mẻ (thanh máu ngắn lại), kèo bây giờ cạnh kèo lúc nãy, dời món ngay tại đây rồi đánh lại hoặc đi tiếp. */
export async function lost(J) {
  const run = J.run, ph = run.s.phase, node = run.here, foe = run.foeOf(node), s = await room(J, 'lost', 'lost', { spec: J.topSpec(), foe }); if (!s) return; const st = run.s, holes = run.C.holes, cut = Math.max(0.2, Math.min(1, foe.lock / node.foe.lock)), who = foe.rival ? art(RIVAL[foe.rival].art) : art('emblem-neutral');
  const why = whyLost(J, foe); Tug.plain = newbie(J.meta) ? T : null; J.sEl.innerHTML = `${why ? `<div class="rm__say is-why">${why}</div>` : ''}<div class="rm__foe"><b>${foe.rival ? esc(foeName(foe)) : ''}</b><i><s style="width:${(cut * 100).toFixed(0)}%"></s></i><small>${T('lost_hurt')}</small></div>${holes.map((h) => `<button class="rm__pt" data-k="h${h}" data-h="${h}"><b></b></button>`).join('')}<div class="rm__odds"><img src="${art('emblem-' + st.beast)}" alt=""><img src="${who}" alt=""><div></div><span>${T('lost_was')}</span></div><div class="rm__two">${ph.on ? `<button class="rm__calm" data-k="on"><b>${T('lost_on')}</b><small>${T('lost_on_t')}</small></button>` : ''}<button class="rd__go" data-k="again">${T('lost_again')}</button></div>${ask(T('lost_q'))}<p class="rm__hint">${st.ring.length ? T('lost_move') : ''}</p>`;
  const q = (c) => J.sEl.querySelector(c), odds = q('.rm__odds'), tug = new Tug(odds.querySelector('div')), was = odds.lastElementChild, id = J.id, base = (st.seed ^ (st.n * 977 + st.lost * 31)) >>> 0, at = (h) => st.ring.find((x) => x.at === h), pts = [...J.sEl.querySelectorAll('.rm__pt')]; let from = null, one = 1, p0 = null;
  const now = (m) => { const old = tug.p; let fst = 1; J.F.keo.ask(run.specFor(node), run.foeOf(node), { base, cb: (p, n) => { if (id !== J.id) return; tug.set(p, n, !!one); one = 0; if (m && fst && old != null) tug.moved(old); fst = 0; } }); };
  const before = () => { const f = run.foeOf(node), t = st.map.tries?.[node.id] || 0; if (!t) return now(); st.map.tries[node.id] = t - 1; const f0 = run.foeOf(node); st.map.tries[node.id] = t; void f; J.F.keo.ask(run.specFor(node), f0, { base, full: 48, cb: (p, n) => { if (id !== J.id || p0 != null) return; if (n && n < 24) return; p0 = p; was.style.left = tug.at(p); was.classList.add('on'); tug.i.style.setProperty('--at', tug.at(p)); /* chưa tính xong kèo mới thì nút đứng ở kèo cũ, không đứng giữa thanh */ setTimeout(() => id === J.id && now(), 350); } }); };
  const show = () => pts.forEach((e) => { const x = at(+e.dataset.h); e.classList.toggle('is-from', from === +e.dataset.h); e.classList.toggle('is-free', !x); e.setAttribute('aria-label', x ? nameIt(x) : ''); e.firstChild.innerHTML = x ? nameIt(x) : ''; });
  J.place = () => { s.aim(); const g = s.me ? Math.max(44, s.unit(s.me.group.position) * 1.35) : 44; pts.forEach((e) => { const x = at(+e.dataset.h), [a, b] = s.hole(+e.dataset.h + (x ? ((PART[x.id].size || 1) - 1) / 2 : 0)); e.style.width = e.style.height = g + 'px'; pin(e, a, b); }); const [a, b] = s.brow(); const f = q('.rm__foe'); pin(f, a, Math.max(b, J.barEl.getBoundingClientRect().bottom + f.offsetHeight + 4)); }; J.onPeek = () => {};
  show(); await ready(J); before();
  for (;;) {
    const k = await choose(J); if (k === 'again' || k === 'on') { hold(J, 1); play(k === 'again' ? 'launch_rip' : 'ui_click', { vol: 0.6 }); if (k === 'again') await s.up(); if (k === 'on') run.onward(); else run.again(); return void hold(J, 0); }
    const h = +k.slice(1); if (from == null) { if (at(h)) { from = h; play('ui_snap', { vol: 0.5 }); } else play('ui_error', { vol: 0.3 }); show(); continue; }
    if (h !== from && run.shift(from, h)) { from = null; play('ui_place', { vary: 0 }); J.save(); await s.redo(J.topSpec()); if (id !== J.id) return; J.place(); now(1); } else { if (h !== from) play('ui_error', { vol: 0.4 }); from = null; } show();
  }
}
