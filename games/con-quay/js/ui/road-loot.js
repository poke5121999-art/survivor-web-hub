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
const purse = (J) => (n) => gold(J, n);

export async function parts(J) {
  const F = J.F, run = J.run, ph = run.s.phase; if (((F.on && F.from?.win) || J.test === 'won') && ph.loot && !ph.mercy) await won(J); if (J.run !== run) return;
  await borrow(J, 'loot', 'pick', { purse: purse(J), kept: (s) => { J.undo = s; }, say: () => oddsWords(F), html: () => bossNear(J) }, { spots: [] });
}
export async function shop(J) {
  await borrow(J, 'stall', 'shop', { at: (s) => ({ spots: [0, 1, 2].map((i) => s.shelf(i)) }), purse: purse(J), kept: (s) => { J.undo = s; }, say: () => oddsWords(J.F), html: () => bossNear(J) }, {});
}
