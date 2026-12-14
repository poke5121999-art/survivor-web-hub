// Addendum 20: what the new-character screen says about each class. The lore and the home tag are written here; the
// four rating bars (Tấn công, Phòng thủ, Cơ động, Độ khó) are NOT typed by hand: ratingsOf() derives them from the skills
// in classes.js (damage percentages and cooldowns, damage reduction and healing, dashes and vehicle passives, how many
// systems a class juggles), normalised against the strongest class on each axis. Change a skill, the bar moves.
import { CLASSES, CLASS_IDS, LEVEL_CAP, TIER_LEVEL, jobName } from './classes.js?v=20261214c';

export const INTRO = {
  tho_may: {
    home: 'Xích Thạch', faction: 'Phường Thợ', scene: 'forge',
    lore: [
      'Ở Xích Thạch, đứa trẻ nào cũng lớn lên trong tiếng búa. Thợ Máy là những người không chịu ngồi chờ: thấy suối thì dựng guồng nước, thấy gió thì lắp cối xay, thấy quái thì dựng ụ nỏ chắn trước cổng làng.',
      'Họ đánh bằng chiếc búa lắp ráp nặng trịch, nhưng sức mạnh thật nằm ở những cỗ máy vẫn chạy khi chủ đã ngủ. Lên tới bậc cao, một Thiên Công dựng cả dây chuyền chỉ từ một tấm bản vẽ.',
      'Hợp với người thích xây, thích nhìn bánh răng ăn khớp và thấy cả một xưởng lớn lên từ vài khối đá.',
    ],
  },
  hoa_tieu: {
    home: 'Đại Phong', faction: 'Trạm Gió', scene: 'sky',
    lore: [
      'Gió ở Đại Phong không bao giờ đứng yên, Hoa Tiêu cũng vậy. Họ học lái bè tre trước khi đi vững, rồi lần lượt làm chủ xe goòng, tàu hơi và những đôi cánh bay đầu tiên của thế giới.',
      'Với Hoa Tiêu, phương tiện chính là vũ khí: húc thẳng vào bầy quái, nhảy dù khỏi khoang khi máy bốc khói, sửa máy ngay giữa trận bằng chiếc cờ lê đường dài.',
      'Hợp với người mê tốc độ, thích đi xa trước mọi người và ngắm thế giới từ trên cao.',
    ],
  },
  xa_thu: {
    home: 'Bắc Tuyết', faction: 'Đội Săn', scene: 'snow',
    lore: [
      'Những đêm dài ở Bắc Tuyết dạy người ta kiên nhẫn. Xạ Thủ có thể nằm im trên tuyết cả canh giờ, chờ đúng khoảnh khắc con mồi để lộ chỗ yếu.',
      'Khởi đầu bằng chiếc nỏ tre, họ tự chế tên và bình hơi nổ, về sau cầm súng và bắn xuyên cả hàng quái từ ngoài tầm mắt. Lăn né là bản năng, đứng yên là thua.',
      'Hợp với người có tay ngắm chắc, thích giữ khoảng cách và chờ một phát chí mạng đúng lúc.',
    ],
  },
  kiem_khach: {
    home: 'Đại Phong', faction: 'Kiếm Đường', scene: 'bamboo',
    lore: [
      'Trong rừng tre sương sớm, tiếng lá xào xạc lẫn với tiếng kiếm chém gió. Kiếm Khách giữ lối đánh cổ của Đại Phong: ba nhát nối nhau, lướt vào giữa vòng vây rồi đứng vững như cột đình.',
      'Họ đi theo hai đường. Đao Phong nhanh như gió, dồn Khí để tung sóng kiếm xuyên cả cánh đồng. Thiết Vệ cầm khiên, chịu đòn thay cả đội và không lùi nửa bước.',
      'Hợp với người mới cầm game, và với ai thích lao thẳng vào trận để cảm nhận từng nhát chém.',
    ],
  },
  co_su: {
    home: 'Thuỷ Liên', faction: 'Hội Cơ Khí', scene: 'lantern',
    lore: [
      'Dưới những mái cầu của Thuỷ Liên, các Cơ Sư mày mò bên đèn dầu, lên dây cót cho thân gỗ tới khi cỗ máy nhỏ đầu tiên tự đứng dậy và lẽo đẽo theo sau.',
      'Cơ Sư không đánh một mình: bầy drone vo ve lao vào mục tiêu, robot nhỏ bắn yểm trợ, về sau là cả bộ giáp máy cao bằng mái nhà, với nỏ trên vai và pháo trước ngực.',
      'Hợp với người thích chỉ huy, tính trước nhiều nước và nhìn đội quân của mình lớn dần.',
    ],
  },
};

export const RATING_KEYS = ['atk', 'def', 'mob', 'dif'];
export const RATING_VI = { atk: 'Tấn công', def: 'Phòng thủ', mob: 'Cơ động', dif: 'Độ khó' };
export const RATING_ENDS = { atk: ['Thấp', 'Cao'], def: ['Thấp', 'Cao'], mob: ['Chậm', 'Nhanh'], dif: ['Dễ', 'Khó'] };

const n = v => (Number.isFinite(v) ? v : 0);
const cdOf = s => Math.max(1, n(s.cd));
// weapon-damage multiples per second a skill adds while it is in use: a cast's hit divided by its cooldown (at least
// 1 s), a summon's shots per second while it lives times the share of the cooldown it lives, a zone's damage over its
// cooldown
export function dps(sp, cd) {
  if (!sp) return 0;
  const up = sp.dur ? Math.min(1, n(sp.dur) / cd) : 1;
  if (sp.p === 'summon' && (sp.kind === 'turret' || sp.kind === 'minion' || sp.kind === 'orbit')) {
    const count = Math.max(1, Math.min(n(sp.max) || 1, n(sp.n) || n(sp.max) || 1));
    return n(sp.pct) / Math.max(0.2, n(sp.rate) || 1) * count * up;
  }
  let p = sp.combo ? sp.combo.reduce((a, b) => a + b, 0) / sp.combo.length : n(sp.pct);
  p *= Math.max(1, n(sp.hits)) * Math.max(1, n(sp.n)) * (sp.perMinion ? 3 : 1) * (n(sp.pierce) > 1 ? 1.3 : 1);
  let v = p / cd;
  if (sp.zone) v += n(sp.zone.pctPerSec) * Math.min(1, n(sp.zone.dur) / cd);
  return v;
}
// the biggest single hit on one target (a sniper's shot, a falling hammer): what a class can do in one moment
export const burst = sp => (sp && sp.p !== 'summon' ? n(sp.pct) * Math.max(1, n(sp.hits)) : 0);
const SYSTEM = /^(machine|vehicle|mech|cmd|drone|turret|armStack|offline|blueprint|recipe|ammo|joint|resRegen|khi$|holdFire|mountRate|freeAmmo)/;
// one skill's contribution to each axis
export function skillScore(s) {
  const o = { atk: 0, def: 0, mob: 0, dif: 0 };
  if (s.type === 'C') {
    const sp = s.spec || {}, cd = cdOf(s), m = sp.mods || {}, up = sp.dur ? Math.min(1, n(sp.dur) / cd) : 0;
    o.atk += dps(sp, cd) + burst(sp) * 0.25;
    if (m.dmg) o.atk += m.dmg * up * 3;
    if (m.reduce) o.def += m.reduce * up * 4;
    if (m.invuln) o.def += up * 4;
    if (sp.p === 'heal') o.def += Math.min(1, n(sp.pct) / cd * 10);
    if (sp.p === 'shield') o.def += n(sp.pct) * up * 4;
    if (sp.p === 'wall') o.def += 0.5;
    if (sp.taunt) o.def += 0.4;
    if (sp.stun || sp.stunChance) o.def += 0.2;
    if (sp.kind === 'turret') o.def += 0.2;
    if (sp.p === 'dash') { o.mob += Math.min(3, (n(sp.dist) + n(sp.up)) / cd) + n(sp.iframes) * 2; o.def += n(sp.iframes); }
    if (m.noFall) o.mob += 0.6;
    if (m.speed) o.mob += m.speed * up * 5;
    if (m.vehicleSpeed) o.mob += m.vehicleSpeed * up * 5;
    if (m.invuln) o.mob += 0.3;
    // difficulty: every active skill is one more thing to time; aiming, summons, combos, marks and stacks add more
    o.dif += 1 + (sp.at === 'aim' ? 0.6 : 0) + (sp.p === 'summon' ? 0.8 + (n(sp.max) > 1 ? 0.5 : 0) : 0) + (sp.perMinion || sp.consume ? 0.8 : 0) + (sp.combo ? 0.3 : 0) + (sp.mark || m.nextDmg ? 0.6 : 0) + (sp.zone ? 0.3 : 0);
  } else {
    const m = s.mods || {};
    o.atk += n(m.dmg) * 3 + n(m.crit) / 10 + n(m.critDmg) * 1.5 + n(m.doubleHit) * 3 + n(m.dmgBoss) * 0.8 + n(m.pierce) * 0.3 + n(m.markBonus) + n(m.dmgPerKhi) * 5 + n(m.dmgPerMinion) * 8 + n(m.turretDmg) * 0.8 + n(m.burn) + n(m.splinter);
    o.def += n(m.reduce) * 6 + n(m.hpPct) * 4 + n(m.teamReduce) * 2 + n(m.reflect) * 2 + (m.noKnock ? 0.5 : 0) + (m.lastStand ? 0.8 : 0) + n(m.regen) * 50 + n(m.vehicleHp) + n(m.vehicleShield) * 0.6 + n(m.mechHp) * 1.5 + n(m.blastResist) * 0.3;
    o.mob += n(m.vehicleThrust) * 3 + n(m.vehicleStable) - n(m.vehicleMass) * 2 + n(m.lift) * 2 + n(m.ceiling) / 30 + n(m.climb) / 60 + n(m.teamSpeed) * 2 + n(m.mechSpeed) * 2 + n(m.jointSpeed) + n(m.reach) * 0.3;
    for (const k in m) if (SYSTEM.test(k)) o.dif += 0.5;
  }
  return o;
}
// raw totals of a class: tier 1 and 5 count whole, tiers 2-4 the mean of the two branches; plus the auto-spread stats
export function rawRatings(K) {
  const sum = arr => { const o = { atk: 0, def: 0, mob: 0, dif: 0 }; for (const s of arr || []) { const x = skillScore(s); for (const k of RATING_KEYS) o[k] += x[k]; } return o; };
  const T = { atk: 0, def: 0, mob: 0, dif: 0 }, add = (o, w = 1) => { for (const k of RATING_KEYS) T[k] += o[k] * w; };
  add(sum(K.skills[1])); add(sum(K.skills[5]));
  for (const t of [2, 3, 4]) { add(sum(K.skills[t + 'a']), 0.5); add(sum(K.skills[t + 'b']), 0.5); }
  const a = K.auto || {};
  T.atk += (n(a.luc) + n(a.khe)) * 0.3; T.def += n(a.ben) * 0.4 + n(a.luc) * 0.15; T.mob += n(a.khe) * 0.25; T.dif += n(a.tri) * 0.3;
  return T;
}
// 1..10 per axis, and the bar fill 0..1 (raw / the best class's raw)
export function ratingsFrom(classes) {
  const raw = {}, best = { atk: 0, def: 0, mob: 0, dif: 0 };
  for (const id in classes) { raw[id] = rawRatings(classes[id]); for (const k of RATING_KEYS) best[k] = Math.max(best[k], raw[id][k]); }
  const out = {};
  for (const id in classes) {
    out[id] = {};
    for (const k of RATING_KEYS) { const f = best[k] > 0 ? raw[id][k] / best[k] : 0; out[id][k] = { v: Math.max(1, Math.min(10, Math.round(f * 10))), f: +f.toFixed(3), raw: +raw[id][k].toFixed(2) }; }
  }
  return out;
}
let CACHE = null;
export const ratingsOf = id => (CACHE ||= ratingsFrom(CLASSES))[id] || null;

// everything the info panel shows for a class, in one object (the screen renders only this)
export function classCard(id) {
  const K = CLASSES[id], I = INTRO[id]; if (!K || !I) return null;
  return { id, vi: K.vi, color: K.color, icon: K.icon, pillar: K.pillar, home: I.home, faction: I.faction, scene: I.scene, lore: I.lore, ratings: ratingsOf(id),
    startLevel: TIER_LEVEL[1], maxLevel: LEVEL_CAP, job5: jobName(id, 5, null, 'vi'), branches: K.branches };
}
export const PICKABLE = CLASS_IDS.filter(id => INTRO[id]);
