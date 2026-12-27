// Hành Trình, màn D, E và sạp: thắng thì bảng con mời chọn món ngay trong sân, rồi bày ba món trên đường làng; bàn lắp và thanh kèo là của ui/first.js.
import { T, ask, wide, fly, COIN, gold, nameIt, room, ready } from './road-kit.js';
import { ARENA } from '../run/league.js';
import { thumb } from './widgets.js';
import { PART } from '../data/parts.js';
import { whyWon, lesson, oddsWords, bossNear } from './road-why.js';
import { play } from '../audio.js';

/** Vừa thắng: xu tự bay lên thanh trên, một nút duy nhất là chọn món. Sân trận vẫn nằm phía sau. */
async function won(J) {
  const F = J.F, run = J.run, ph = run.s.phase, out = F.out || {}, l = ph.opts, id = ++J.id; J.onPeek = J.place = J.back = null; J.peekEl = null; await Promise.all(l.map((x) => F.snap?.(x.id, x.tier).then((u) => u && F.pics.set(x.id + '|' + x.tier, u)).catch(() => {}))); if (id !== J.id) return;
  const foe = run.here?.foe && run.foeOf(run.here), bit = foe?.ring?.[0] && PART[foe.ring[0].id] ? foe.ring[0] : null, s = await room(J, 'loot', 'won', { spec: J.topSpec(), foe, bit }); if (!s) return; const me = J.id, n = run.s.gold; gold(J, n - (out.gold || 0));
  J.sEl.innerHTML = `<div class="rd__sl rm__loot">${whyWon(J)}<button data-k="go"><span class="rm__fan">${l.map((x) => `<img src="${F.pics.get(x.id + '|' + x.tier) || thumb(x)}" alt="">`).join('')}</span><b>${T('loot_piece')}</b><small>${T('loot_piece_t', { n: l.length })}</small></button>${run.here?.kind === 'kinh' ? `<p>${T('loot_then')}</p>` : ''}</div>${ask(T(ph.boss ? 'loot_boss' : 'loot_q'))}`;
  await ready(J); if (me !== J.id) return; if (out.gold) { const at = { x: innerWidth * 0.3, y: innerHeight * 0.4 }; play('f_coins', { vol: 0.7 }); fly(J, COIN(), Math.min(8, out.gold), [at.x, at.y], J.barEl.querySelector('.rd__co'), () => me === J.id && gold(J, n)); }
  await new Promise((ok) => { J.onPick = (k) => { if (J.barKey(k)) return; if (k === 'go') { play('ui_click'); J.onPick = null; ok(); } }; });
}
/** Cho First mượn chỗ: đất của chương phía sau, bàn lắp phía trước, thanh trên ở trên cùng. */
async function borrow(J, what, kind, road, build) {
  const F = J.F, from = F.on ? F.from : null; await J.cover(); F.from = from; const id = J.open('room'); J.bar(); const v = await J.view(ARENA[J.run.s.ch]); if (id !== J.id) return; const { RoomShot } = await import('../view/roadrooms.js'); const s = await J.swap(async () => { const q = new RoomShot(v, kind); await q.build(build); return q; }); if (!s) return;
  Object.assign(road, road.at?.(s)); J.el.dataset.mode = 'away'; J.el.classList.add('is-bench'); J.fight.root.classList.add('is-off'); J.sEl.innerHTML = road.html(s); J.onPick = (k) => { J.barKey(k); }; F.road = road; const redo = () => { if (road.at) { Object.assign(road, road.at(s)); F.items?.forEach((p, i) => { if (!p.off && !F.placing && road.spots[i]) [p.u, p.v] = road.spots[i]; }); } road.place?.(s); }; addEventListener('resize', redo); road.place?.(s);
  const lent = J.lend(); let hot = null; const watch = setInterval(() => { if (id !== J.id) return void clearInterval(watch); const i = typeof F.focus === 'number' ? F.focus : null; if (i !== hot) { hot = i; s.hot(i); J.sEl.querySelectorAll('[data-t]').forEach((e) => e.classList.toggle('on', +e.dataset.t === i)); } }, 60); try { await F[what](); } finally { clearInterval(watch); removeEventListener('resize', redo); lent(); F.road = null; F.picking = 0; F.firm = 0; F.heads(); J.el.classList.remove('is-bench'); J.onPick = null; }
  J.save(); await J.cover(); F.close(); F.from = F.out = null; J.sEl.innerHTML = '';
}
/** Vòng đã đầy: câu hỏi ở góc đổi thành món nào nhường chỗ. */
const full = (J) => (on) => { const e = J.sEl.querySelector('.rd__ask'); if (!e) return; e.dataset.q ??= e.textContent; e.textContent = on ? T('pick_' + on) : e.dataset.q; };
const purse = (J) => (n) => gold(J, n);

export async function parts(J) {
  const F = J.F, run = J.run, ph = run.s.phase, n = ph.opts.length; if (((F.on && F.from?.win) || J.test === 'won') && ph.loot && !ph.mercy) await won(J); if (J.run !== run) return;
  const four = wide() ? [[0.64, 0.23], [0.87, 0.23], [0.61, 0.47], [0.86, 0.45]] : [[0.5, 0.22], [0.64, 0.42], [0.78, 0.22], [0.915, 0.42]], U = wide() ? (n > 2 ? [0.565, 0.735, 0.9] : [0.62, 0.84]) : n > 2 ? [0.565, 0.735, 0.905] : [0.62, 0.85], y = wide() ? 0.385 : 0.325;
  let hush = () => {}; const t0 = setInterval(() => { if (J.run !== run || run.s.phase !== ph) return clearInterval(t0); if (F.road && F.answer && F.vis?.includes('items')) { clearInterval(t0); hush = lesson(J.meta, () => J.saveMeta(), 'pick', F.el); } }, 120);
  await borrow(J, 'loot', 'pick', { spots: n > 3 ? four : U.map((u) => [u, y]), z: n > 3 ? 0.58 : wide() ? (n > 2 ? 0.74 : 0.86) : 0.86, G: wide() ? { u: 0.275, v: 0.47, d: 4.9, pitch: 0.62 } : { u: 0.255, v: 0.5, d: 5.5, pitch: 0.6 }, skip: T('skip'), full: full(J), purse: purse(J), attach: T('attach'), say: () => oddsWords(F), html: () => ask(T(ph.mercy ? 'pick_mercy' : 'pick_q')) + bossNear(J),
    // ráp trọn vẹn: lần đầu trong đời thì không bỏ qua được, từ lần hai chạm là lướt
    spin: () => { J.sEl.innerHTML = ''; hush(); const m = (J.meta.road ||= {}); F.firm = m.asm ? 0 : 1; m.asm = (m.asm || 0) + 1; J.saveMeta(); } }, { spots: n > 3 ? four.map(([u, v]) => [u, v + 0.14]) : U.map((u) => [u, wide() ? 0.545 : 0.57]) });
}
export async function shop(J) {
  await borrow(J, 'stall', 'shop', { at: (s) => ({ spots: [0, 1, 2].map((i) => s.shelf(i)) }), z: wide() ? 0.76 : 0.76, G: wide() ? { u: 0.195, v: 0.55, d: 5.9, pitch: 0.55 } : { u: 0.2, v: 0.56, d: 6.3, pitch: 0.55 }, leave: T('leave'), skip: '', full: full(J), purse: purse(J), say: () => oddsWords(J.F), attach: T('attach'), html: () => `<div class="rm__tags"></div>${ask(T('shop_q'))}${bossNear(J)}`,
    // tên và giá viết trên tấm vải trước bàn; đang ngắm món nào thì tên nó sáng
    goods(l, s) { const run = J.run; J.sEl.querySelector('.rm__tags').innerHTML = l.map((x, i) => { const [a, b] = s.front(i), w = run.heir(x.it)?.it; return x.sold ? '' : `<p data-t="${i}" class="${x.cost > run.s.gold ? 'no' : ''}" style="left:${a}px;top:${b}px"><b>${nameIt(x.it)}${w ? '<u></u>' : ''}</b><i>${COIN()}${x.cost}</i></p>`; }).join(''); }, place(s) { this.scene = s; const l = J.run.s.phase.stock; if (l) this.goods(l, s); } }, {});
}
