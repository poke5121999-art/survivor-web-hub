// Đo cân bằng Hầm Rút Bài trong sim thuần (không trình duyệt): nhiều chính sách rút lá x hai loại bot điều khiển.
//   node games/ham-rut-bai/tools/policies.mjs [số ván=40] [cấp anh hùng=3] [bot=human|god] [chính sách,...]
// human = makeHuman (phản xạ 0,16 s, ngắm lệch ±11 độ, né đạn 60% số lần quyết định); god = botInput (không lỗi).
import { Sim } from '../js/sim.js';
import { Meta } from '../js/meta.js';
import { botInput, makeHuman } from '../js/bot.js';
const N = +process.argv[2] || 40, LVL = +process.argv[3] || 3, WHO = process.argv[4] || 'human';
const only = (process.argv[5] || '').split(',').filter(Boolean);
const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const ORDER = ['multishot', 'power', 'rapid', 'pierce', 'vitality', 'crit', 'ricochet', 'orbit', 'explosive', 'burn', 'chain', 'frost', 'boots', 'vampire', 'backshot'];
const idx = (d, f) => d.findIndex(f);
const first = (d, ...fs) => { for (const f of fs) { const i = idx(d, f); if (i >= 0) return i; } return 0; };
const kind = k => c => c.reward.kind === k;
const lowest = d => d.reduce((b, c, i) => c.risk < d[b].risk ? i : b, 0);
const highest = d => d.reduce((b, c, i) => c.risk > d[b].risk ? i : b, 0);
// Mỗi chính sách là một "tính cách" thuần, không biết trước gì ngoài thẻ và máu hiện tại.
// Mọi chính sách đều biết "máu dưới 45% thì lấy lá hồi máu" (người chơi nào cũng làm vậy); phần còn lại là tính cách.
const lowHp = (d, s) => (s.p.hp / s.p.maxHp < 0.45 ? idx(d, kind('heal')) : -1);
const withHeal = f => (d, s, r) => { const h = lowHp(d, s); return h >= 0 ? h : f(d, s, r); };
export const POLICIES = {
  skill: withHeal((d, s) => first(d, kind('skill'), c => c.risk === 1)),
  safe: withHeal((d, s) => lowest(d)),
  greedy: withHeal((d, s) => first(d, kind('shop'), kind('chest'), kind('gold'), kind('skill'))),
  careful: withHeal((d, s) => (s.p.hp / s.p.maxHp >= 0.7 ? first(d, kind('skill'), kind('shop'), kind('chest'), c => c.risk === 1) : first(d, kind('shop'), kind('chest'), c => c.risk === 1))),
  gold: withHeal((d, s) => first(d, kind('gold'), kind('shop'), kind('chest'))),
  smart: (d, s) => {   // người chơi biết luật: hồi máu khi thấp, lấy kỹ năng khi máu ổn, ghé thương nhân khi có vàng
    const hp = s.p.hp / s.p.maxHp, purse = s.run.gold - (s.run.spent || 0);
    if (hp < 0.5) { const h = idx(d, kind('heal')); if (h >= 0) return h; const sh = idx(d, kind('shop')); if (sh >= 0 && purse > 120) return sh; return lowest(d); }
    if (purse > 220) { const sh = idx(d, kind('shop')); if (sh >= 0) return sh; }
    return first(d, c => c.reward.kind === 'skill' && c.risk <= 2, kind('skill'), kind('chest'), kind('gold'), c => c.risk === 1);
  },
  random: (d, s, r) => Math.floor(r() * d.length),
};
let sr = 99; const rnd = () => ((sr = (sr * 1103515245 + 12345) >>> 0) / 4294967296);
function shopBuy(sim, pol) {
  // Chính sách mua ở thương nhân: máu thấp mua máu; còn lại mua kỹ năng trước nếu đủ tiền.
  const purse = () => sim.run.gold - (sim.run.spent || 0);
  for (let guard = 0; guard < 6; guard++) {
    const st = sim.shop.stock, hp = sim.p.hp / sim.p.maxHp;
    const order = hp < 0.55 ? ['heal', 'skill', 'chest'] : ['skill', 'heal', 'chest'];
    let bought = false;
    for (const k of order) { const i = st.findIndex(x => x.kind === k && !x.sold && x.cost <= purse()); if (i >= 0 && !(k === 'heal' && hp > 0.85)) { sim.buyShop(i); bought = true; break; } }
    if (!bought) break;
    if (sim.phase === 'skillpick') return;
  }
}
export function playOne(pol, seed, lvl = LVL, who = WHO) {
  const meta = new Meta(mem); meta.d.xp = 0; for (let i = 1; i < lvl; i++) meta.d.xp += Math.round(30 * Math.pow(i, 1.45));
  const sim = new Sim({ seed, base: meta.stats(), chapter: +process.env.CH || 1 }); const drive = who === 'god' ? botInput : makeHuman({ seed: seed ^ 0x9e37 });
  let t = 0, bossHp = null;
  while (t < 2400) {
    if (sim.phase === 'skillpick') { sim.chooseSkill(sim.offers.slice().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0]); continue; }
    if (sim.phase === 'chest') { const it = sim.chest.item, c = meta.consider(it); if (c.better) { meta.equip(it); sim.setBase(meta.stats()); } sim.closeChest(); continue; }
    if (sim.phase === 'shop') { shopBuy(sim, pol); if (sim.phase === 'shop') sim.leaveShop(); continue; }
    if (sim.phase === 'draft') { sim.pickCard(Math.max(0, POLICIES[pol](sim.draft, sim, rnd))); continue; }
    if (sim.phase === 'victory' || sim.phase === 'dead') break;
    const inp = ['combat', 'clear', 'dying'].includes(sim.phase) ? drive(sim) : { mx: 0, mz: 0, fire: false, ax: 0, az: 0 };
    sim.step(1 / 60, inp); t += 1 / 60; sim.drain();
    if (sim.phase === 'dying') { const b = sim.enemies.find(e => e.boss); if (b) bossHp = b.hp / b.maxHp; }
  }
  return { win: sim.phase === 'victory', depth: sim.run.depth, boss: sim.run.depth >= 16, bossHp, sec: t, hits: sim.run.hitsTaken, skills: Object.values(sim.skills).reduce((a, b) => a + b, 0), gold: Math.round(sim.run.gold), spent: Math.round(sim.run.spent || 0) };
}
if (process.argv[1] && process.argv[1].endsWith('policies.mjs')) {
  const names = only.length ? only : Object.keys(POLICIES);
  console.log(`bot=${WHO} cấp ${LVL} ${N} ván/chính sách`);
  console.log('policy'.padEnd(8), 'thắng'.padStart(7), 'tới trùm'.padStart(9), 'phòng TB'.padStart(9), 'kỹ năng'.padStart(8), 'vàng chi'.padStart(9), 'giây'.padStart(6), ' máu trùm còn khi thua');
  for (const pol of names) {
    const rs = []; for (let s = 1; s <= N; s++) rs.push(playOne(pol, s * 7919 + 3));
    const av = k => (rs.reduce((a, r) => a + r[k], 0) / rs.length).toFixed(1), w = rs.filter(r => r.win).length, b = rs.filter(r => r.boss).length;
    const lost = rs.filter(r => r.boss && !r.win && r.bossHp != null).map(r => r.bossHp);
    console.log(pol.padEnd(8), `${w}/${N} ${(100 * w / N).toFixed(0)}%`.padStart(11), String(b).padStart(5), av('depth').padStart(9), av('skills').padStart(8), av('spent').padStart(9), av('sec').padStart(6), lost.length ? '  ' + (100 * lost.reduce((a, x) => a + x, 0) / lost.length).toFixed(0) + '%' : '');
  }
}
