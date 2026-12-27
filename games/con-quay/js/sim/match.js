// Một trận đấu: vật lý (physics.js) + luật part, khoá, Giáp, Nộ, chiêu cuối. Tất định theo seed, không đụng DOM.
// Ba cách thắng, ứng với ba lối dựng: BUNG (khoá về 0), VĂNG (đẩy khỏi sân), CẠN (đối thủ hết sức quay).
// Dùng: const m = new Match(specA, specB, seed); while (!m.over) m.step(); m.result
//   spec = { name, core, level, ring:[{id,tier,at}], disk:{id,tier}, joint, tip, launcher, training:[id], rival, stance, power }
//   m.events: hàng đợi sự kiện cho phần hình và tiếng; người xem đọc rồi xoá.
import { shapeOf, massOf, doubleChance } from './shape.js';
import { DT, W100, TOP_A, C, POCKETS, TIPS, rng, stepBody, collide, clamp } from './physics.js';
import { PART, val, hooks } from '../data/parts.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { LINK_K, kOf, SMALL, SMALL_T, BOND, OWN_K, CALL, LONE, chainsOf, verbOf } from '../data/verbs.js';
import { TRI, typeOf, typeOfTop } from '../data/types.js';
import { trOf } from '../data/training.js';
import { CHARMS, charmPower, activeCombos } from '../data/combos.js';

export const LOCK_BY_LEVEL = [210, 290, 405, 560, 745, 975, 1245, 1570, 1945, 2355, 2815, 3300];
export const lockAt = (lv) => LOCK_BY_LEVEL[Math.min(lv, LOCK_BY_LEVEL.length) - 1] + Math.max(0, lv - LOCK_BY_LEVEL.length) * 350;
export const scaleAt = (lv) => 1 + 0.24 * (lv - 1);
const NOTCH = 3, SA_REF = 1.35;
/** Tay người chơi trong trận (spec.hand). Nộ đầy thì vòng ngắm khép vào địch, chạm khít sau `aim` giây. Ba đường, một nút:
    bấm SỚM: chiêu nhẹ nhưng CHẶN được địch (mất Nộ, khựng lại); bấm KHÍT (lệch dưới `best` giây, hẹp dần theo spec.hw): CHUẨN;
    để qua vòng thì chiêu NÉN dần tới +`over` trong `hold` giây, nhưng lúc nén mình ăn đòn đau hơn `hurt` lần; quá tay thì chiêu tự bật ra, chỉ còn `auto`.
    k: [sớm, đẹp, chuẩn]. Địch đang choáng thì luôn chuẩn, hai con sát nhau thì ít nhất cũng đẹp. brk: địch dồn Nộ tới mức này là đang gồng chiêu của nó, bấm lúc đó là PHẢN ĐÒN. */
export const HAND = { aim: 1, best: 0.12, good: 0.24, near: 0.3, hold: 2, wait: 3.12, auto: 1.12, self: 1.2, k: [0.9, 1.2, 1.35], over: 0.5, hurt: 1.2, cut: 20, spin: 5, rage: 12, brk: 82 };
/** Nước rút, chỉ ở giải nhỏ: quá `at` giây thì mọi thứ của cả hai con (đòn, lửa, độc, Giáp, hồi, hao sức quay) mạnh lên dần, thêm `grow` lần mỗi giây; tới giây `end` thì sức quay tụt thẳng, không trận nào quá 16 giây. Sự kiện `late` {} báo lúc bắt đầu. */
export const LATE = { at: 12, grow: 1, end: 15 };
/** Giải 1 (spec.nofall): không ai thua vì hết đà. Sức quay không tụt dưới `floor` phần trăm; nước rút từ giây `at`; tới giây `end` thì ai còn nhiều phần khoá hơn (cộng Giáp) thắng, how: 'time'.
    Giáp chồng nhiều nhất `cap` phần khoá và không dày lên trong nước rút (`arm` 0): không còn thua vì hết đà thì bàn toàn Đỡ thắng 96% bàn toàn Công.
    Cháy, Độc nhân `dot`, và ngấm vào con đang có Giáp chỉ còn `wall`: giữ ba cạnh tam giác quanh 70 tới 75. Cục Gạch ra Giáp nhanh `brick` lần, `k` nhân vài món bậc Đồng: không thì đeo vào chẳng giúp gì. */
export const NOFALL = { floor: 12, end: 14, end2: 22, arm: 0, count: 1, at: 12, grow: 1, cap: 0.06, melt: 0.1, dot: 0.78, brick: 1.6, wall: 0.118, douse: 0.137, k: { 'nanh-than': 0.93, 'ot-hiem': 1.85, 'ran-luc': 1.47, 'ong-tiem': 3.1, 'mong-ho': 0.98, 'meo-mun': 0.97 } };
/** Chặn vòng lặp món gọi món: món hết hồi chiêu hoặc được món khác gọi phải cách lần trước ít nhất `min` giây (va trúng cung của nó thì luôn được đánh); bị chặn thì báo `cool` { side, part } một lần. */
export const LOOP = { min: 0.3, k: 0.25 };
/** Chống khoá chết. Choáng: cả con quay; đóng băng: từng món. Hết rồi thì miễn cùng loại `x` lần thời gian vừa bị, nhiều nhất `t` giây (đóng băng: `ice`); trong `win` giây qua cứ bị đủ `stun` giây Choáng (hay `frz` giây băng, cộng mọi món) thì lần sau ngắn đi `cut` phần. Bị chặn thì báo `steady` { side, kind, part } một lần mỗi quãng miễn. */
export const STEADY = { t: 1.2, ice: 1.6, x: 2, win: 6, cut: 0.3, stun: 0.3, frz: 1.3 };
/** Tín hiệu màn trận không bao giờ được bỏ, dù bước đó có bao nhiêu tín hiệu nhỏ (ui/fight.js). */
export const KEEP = /^(clash|ko|ult|ulthit|ready|cord|counter|notch|edge|combo|freeze|thaw|partbreak|stance|molt|meteor|clones|douse|jam|late)$/, CROWD = 22;
export const STANCES = {
  thang: { name: 'Thẳng', beats: 'nghieng', text: 'Đứng vững giữa sân, thêm 6% sức quay. Khắc Nghiêng.' },
  nghieng: { name: 'Nghiêng', beats: 'bo', text: 'Lao vào địch ngay từ đầu. Khắc Bổ Nhào.' },
  bo: { name: 'Bổ Nhào', beats: 'thang', text: 'Từ trên cao bổ xuống địch. Khắc Thẳng.' },
};
export const RESO = { // Cộng hưởng: đủ 3 / đủ 5 part cùng hệ (kể cả đĩa, khớp, mũi, bệ)
  lua: ['Cháy đau hơn 30%', 'Cháy đau hơn 80%'],
  set: ['Thêm 10% chí mạng', 'Thêm 25% chí mạng'],
  gio: ['Đẩy địch mạnh hơn 20%', 'Đẩy địch mạnh hơn 50%'],
  dat: ['Nhận Giáp nhiều hơn 25%', 'Nhận Giáp nhiều hơn 60%'],
  am: ['Hút sức quay nhiều hơn 25%', 'Hút sức quay nhiều hơn 60%'],
  doc: ['Độc đau hơn 30%', 'Độc đau hơn 80%'],
  thep: ['Khoá tối đa nhiều hơn 10%', 'Khoá tối đa nhiều hơn 25%'],
};
export function resonance(spec) {
  const n = {};
  for (const p of partList(spec)) { const el = PART[p.id].el; n[el] = (n[el] || 0) + 1; }
  return Object.entries(n).map(([el, k]) => ({ el, n: k, lv: k >= 5 ? 2 : k >= 3 ? 1 : 0 })).sort((a, b) => b.n - a.n);
}
export const partList = (s) => [...(s.ring || []), s.disk, s.joint, s.tip, s.launcher].filter(Boolean);
/** Độ lệch cân bằng 0..1 của vòng: cộng vector khối lượng từng part. */
export function imbalance(ring) {
  let x = 0, y = 0, sum = 0;
  for (const r of ring || []) { const p = PART[r.id], a = (r.at + p.size / 2) * Math.PI / 3, w = massOf(r); x += Math.cos(a) * w; y += Math.sin(a) * w; sum += w; }
  return { k: clamp(Math.hypot(x, y) / (sum + 1.6), 0, 1), a: Math.atan2(y, x) };
}

class Top {
  constructor(side, spec) {
    const core = BEASTS[spec.core || 'thep'], rival = spec.rival && RIVAL[spec.rival];
    Object.assign(this, { side, spec, core, rival, level: spec.level, scale: scaleAt(spec.level) });
    this.mods = { atk: 0, knock: 0, grip: 0, heavy: 0, absorb: 0, decay: 0, rail: 0, evade: 0, recoil: 0, mass: 0, drainRes: 0, crit: 0, burnAmp: 0, burnKeep: 0, poisonAmp: 0, reflect: 0, prey: 0, steal: 0, shieldAmp: 0, drainAmp: 0 };
    const tip = PART[spec.tip?.id], disk = PART[spec.disk?.id], joint = PART[spec.joint?.id];
    this.shape = shapeOf(spec, rival?.mass || 0); this.agil = this.shape.agil;
    this.tipKind = rival?.tip || tip?.tipKind || 'semi';
    let mass = (disk?.mass ?? 6) + (joint?.mass ?? 1) + (tip?.mass ?? 0.5), ringMass = 0;
    for (const r of spec.ring || []) ringMass += massOf(r);
    if (rival) ringMass += rival.mass * 0.6;
    this.baseMass = 0.55 + 0.03 * (mass + ringMass);
    this.inertia = (0.0086 + 0.00022 * ringMass) * (disk?.phys.inertia ?? 1);
    this.imb = imbalance(spec.ring);
    this.wobbleBase = (disk?.phys.wobble || 0) + (joint?.phys.wobble || 0);
    this.damp = disk?.phys.damp || 0;
    this.height = joint?.phys.height || 0;
    Object.assign(this, {
      dir: spec.dir || core.dir, x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, w: 0, lx: 0, ly: 0, ang: 0,
      a: TOP_A * this.shape.scale, knock: 0, taken: 0, rest: 0, dash: 0, dashDir: 1, dashHot: 0, railCd: 0.5, scrape: 0, state: 'spin',
      stun: 0, stFree: 0, stAt: 0, stK: 1, slow: 0, slowK: 0, ghost: 0, sky: 0, haste: 1, anchorBuff: 1, decayMul: 1, decayAdd: 0,
      lockMax: Math.round((spec.lock || lockAt(spec.level)) * this.shape.lock), shield: 0, charge: 0, chargeMax: 30, burn: 0, poison: 0, purse: spec.gold ?? 8, mirrorAmp: 1, regen: 0, energy: spec.rage || 0, gold: 0, clones: 0, ults: 0,
      landQ: 0, wallDmg: 0, wallT: 0, dealt: 0, hitK: 1, inHit: false, halfDone: false, lowDone: false,
    });
    this.sectors = Array(6).fill(null);
    this.parts = [];
    for (const r of spec.ring || []) { const h = this.addPart(PART[r.id], r.tier, 'ring', r.at, r); for (const x of r.in || []) { const q = this.addPart(PART[x.id], x.tier, 'inlay', r.at, x); q.host = h; (h.inlays ||= []).push(q); } }
    for (const s of ['disk', 'joint', 'tip', 'launcher']) if (spec[s]) this.addPart(PART[spec[s].id], spec[s].tier, s, -1, spec[s]);
    this.addPart({ id: 'core', el: core.el, on: core.passive, v: {} }, 0, 'core');
    if (rival) this.addPart({ id: 'rival', el: 'thep', on: rival.trick, v: rival.cd ? { cd: [rival.cd] } : {} }, 0, 'rival');
    for (const x of spec.training || []) { const { t, tier } = trOf(x); this.addPart({ id: 'tr-' + t.id, name: t.names[tier], el: t.el || 'thep', on: t.on, v: Object.fromEntries(Object.entries(t.v).map(([k, a]) => [k, [a[tier]]])) }, 0, 'training'); }
    for (const k of activeCombos(spec.ring || [], (id) => PART[id].size)) this.addPart({ id: 'kb-' + k.id, name: k.name, el: 'thep', on: k.on, v: {} }, 0, 'combo');
  }
  addPart(def, tier, slot, at, item) {
    const v = PART[def.id] ? val(def, tier) : Object.fromEntries(Object.entries(def.v).map(([k, a]) => [k, a[0]]));
    const p = { def, id: def.id, tier, v, slot, at: at ?? -1, size: def.size || 1, mem: 0, bonus: 0, cd: v.cd || 0, cdT: v.cd ? v.cd * 0.6 : 0, dmg: 0, uses: 0, arm: 0, fix: 0, shots: 0, /* ba số chỉ để kể lại sau trận, luật không đọc */ on: PART[def.id] ? hooks(def, tier) : def.on || {}, tags: def.tags || [], plus: item?.plus || 0, charm: item?.charm || null, grow: item?.grow || 0, amp: 1, frz: 0, host: null, inlays: null };
    if (p.charm) { const c = CHARMS[p.charm]; p.charmN = charmPower(p.charm, p.size, tier); if (c.amp) p.amp = c.amp; if (c.fast) { if (p.cd) p.cd *= c.fast; else if (p.on.hit) { p.cd = c.auto; p.auto = 1; } } }
    this.parts.push(p);
    if (slot === 'ring') for (let i = 0; i < p.size; i++) this.sectors[(at + i) % 6] = p;
    return p;
  }
  get spin() { return Math.abs(this.w) / W100 * 100; }
  set spin(v) { this.w = this.dir * Math.max(0, v) / 100 * W100; }
  /** Đổi mod thành tham số cơ học; gọi mỗi bước vì part có thể đổi mod giữa trận. */
  derive() {
    const m = this.mods;
    this.tip = TIPS[this.tipKind];
    this.m = this.baseMass * (1 + m.mass);
    this.k2 = this.inertia;
    this.def = clamp(0.1 + this.damp * 0.3 + (this.height < 0 ? 0.1 : 0), 0, 0.6);
    this.rec = Math.max(0.02, 0.22 * (1 + m.recoil));
    this.grip = this.dir < 0 ? 0.11 : 0.045;
    this.airK = 1; this.rail = 1 + m.rail;
    this.wobble = clamp((this.selfBalance ? 0 : this.imb.k) + this.wobbleBase, 0, 1);
    this.decay = Math.max(0.25, 1 + m.decay) * this.decayMul * (1 + 0.3 * this.wobble) * this.dcG;
    this.anchor = (1 + m.grip * 0.8) * this.anchorBuff;
  }
}

const fm = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const STAT = { atk: 'Sát thương', crit: 'Chí mạng', knock: 'Lực đẩy', heavy: 'Cú nặng', burnAmp: 'Cháy', poisonAmp: 'Độc', shieldAmp: 'Giáp', drainAmp: 'Hút', evade: 'Né', reflect: 'Phản đòn', steal: 'Hút khoá' };
/** Bộ lệnh mà part dùng. Mỗi part giữ một ctx cố định nên không cấp phát trong trận. */
class Ctx {
  constructor(m, me, part) { this.m = m; this.me = me; this.part = part; this.mine = false; this.k = 1; this.ik = part.host ? INLAY_K : 1; /* món khảm: việc gì cũng chỉ bằng nửa món đeo ngoài, không riêng sát thương */ }
  get foe() { return this.m.t[1 - this.me.side]; }
  get time() { return this.m.time; }
  chance(pct) { return this.m.R() * 100 < pct; }
  dmg(n, { crit = false, delay = 0 } = {}) {
    const { m, me, part } = this;
    let x = n; if (me.inHit) { x += part.bonus; part.bonusUsed = part.bonus; x *= me.hitK; }
    x *= this.k * part.amp;
    const foe = this.foe;
    if (delay > 0) m.later(delay, () => m.damage(me, foe, x, { crit, part })); else m.damage(me, foe, x, { crit, part });
  }
  burn(n) { this.m.burn(this.me, this.foe, n * this.k, this.part); }
  drain(n) { this.m.drain(this.me, this.foe, n * this.k, this.part); }
  /** Bào sức quay đối thủ mà mình không hồi. */
  drainOnly(n) { const f = this.foe; f.spin = Math.max(0, f.spin - n * this.ik * this.m.ramp); }
  poison(n) { this.m.poison(this.me, this.foe, n * this.k, this.part); }
  is(p, tag) { return p.tags.includes(tag); }
  count(tag) { let n = 0; for (const p of this.me.parts) if (p.tags.includes(tag)) n++; return n; }
  countEl(el) { let n = 0; for (const p of this.me.parts) if (p.def.el === el && p.slot !== 'core' && p.slot !== 'combo') n++; return n; }
  /** Kề nhau trên vòng. Món khảm đứng chỗ món chủ, và luôn kề với món chủ. */
  adjacent(p) { const a = this.part, A = a.host || a, B = p.host || p; if (p === a || A.slot !== 'ring' || B.slot !== 'ring') return false; return A === B || (A.at + A.size) % 6 === B.at || (B.at + B.size) % 6 === A.at; }
  /** Part vòng bên trái / phải (theo chiều cung tăng dần). */
  left() { const a = this.part.host || this.part; return a.slot === 'ring' ? this.me.sectors[(a.at + 5) % 6] : null; }
  right() { const a = this.part.host || this.part; return a.slot === 'ring' ? this.me.sectors[(a.at + a.size) % 6] : null; }
  /** Part vòng to nhất / nhỏ nhất, dùng cho bí kíp nói về kích thước. */
  biggest() { let b = null; for (const p of this.me.parts) if (p.slot === 'ring' && (!b || p.size > b.size)) b = p; return b; }
  /** Báo cho màn hình: món này vừa tác động lên món kia (label: chữ hiện trên món nhận). */
  tell(p, label, bad) { if (this.time > 0.05) this.m.ev({ k: 'buff', side: p.ctx.me.side, from: this.part, part: p, label, bad: bad ? 1 : 0 }); }
  hasteAdj(s) { s *= this.ik; for (const p of this.me.parts) if (p.cd && this.adjacent(p)) { p.cdT += s; this.tell(p, `nhanh ${fm(s)}s`); } }
  hasteAll(s, tag) { s *= this.ik; for (const p of this.me.parts) if (p.cd && p !== this.part && (!tag || p.tags.includes(tag))) { p.cdT += s; this.tell(p, `nhanh ${fm(s)}s`); } }
  /** Đóng băng n part vòng của đối thủ trong s giây: không ra đòn, không hồi chiêu. */
  freeze(s, n = 1) { this.m.freeze(this.me, this.foe, s * this.ik, n, this.part); }
  /** Phá hỏng n part vòng của đối thủ tới hết trận. Chỉ dành cho món huyền thoại và trùm. */
  breakPart(n = 1) { const l = this.foe.parts.filter((p) => p.slot === 'ring' && !p.dead && !this.m.safe(p)); while (n-- > 0 && l.length) { const p = l.splice(Math.floor(this.m.R() * l.length), 1)[0]; p.dead = 1; this.m.ev({ k: 'partbreak', side: this.foe.side, part: p }); } }
  /** Gỡ băng và sửa part của mình. */
  thaw() { for (const p of this.me.parts) p.frz = 0; }
  regen(n) { this.me.regen += n * this.k; }
  /** Bắt một part khác ra đòn ngay (k: độ mạnh). */
  trigger(p, k = 1) { this.tell(p, 'ra đòn!'); this.m.trigger(p, k); }
  combo() { this.m.ev({ k: 'combo', side: this.me.side, name: this.part.def.name, id: this.part.id }); }
  shield(n) { this.m.shield(this.me, n * this.k, this.part); }
  repair(n) { this.m.repair(this.me, n * this.ik, this.part); }
  maxLock(n) { this.me.lockMax += n; this.me.lock += n; }
  hurtSelf(n) { const t = this.me; t.lock = Math.max(1, t.lock - n); }
  spin(n, { over = 0 } = {}) { n *= this.ik; const t = this.me; t.spin = Math.min(Math.max(t.spin, over ? 160 : 110), t.spin + n); if (n && !over) this.m.ev({ k: 'spin', side: t.side, n }); }
  charge(n) { this.m.charge(this.me, n > 0 ? n * this.ik : n, this.part); }
  energy(n) { this.me.energy = Math.min(100, this.me.energy + n * this.ik); }
  stun(s) { this.m.stun(this.foe, s * this.ik, this.part); }
  slow(k, s) { s *= this.ik; const f = this.foe; this.m.ev({ k: 'slow', side: f.side, part: this.part, t: s, n: k }); f.slow = Math.max(f.slow, s); f.slowK = Math.max(k, f.slow > 0 ? f.slowK : 0); }
  push(v) { this.m.push(this.me, this.foe, v * this.k); }
  pull(v) { const { me, foe } = this, dx = me.x - foe.x, dy = me.y - foe.y, d = Math.hypot(dx, dy) || 1; foe.vx += dx / d * v * 1.7; foe.vy += dy / d * v * 1.7; me.vx -= dx / d * v * 0.9; me.vy -= dy / d * v * 0.9; me.rest = 0; foe.rest = 0; }
  lift(v) {
    const f = this.foe; if (f.noLift || f.z > 0.05) return;
    f.vz = 2.8 * v; f.z = 1e-4; f.knock = C.knockT;
    this.m.ev({ k: 'lift', side: f.side, v }); this.m.emit(this.me, 'foeLift');
  }
  onFoeLand(n) { this.foe.landQ += n * this.me.hitK * this.k; }
  wallbang(n) { const f = this.foe; f.wallDmg = n; f.wallT = 1.6; f.wallPart = this.part; }
  dash(k) { this.m.dashAt(this.me, this.foe, k); }
  rebound(k) { this.m.later(0.3, () => this.m.dashAt(this.me, this.foe, k)); }
  stick(k) { const { me, foe } = this; me.vx *= k; me.vy *= k; foe.vx *= k; foe.vy *= k; me.rest = 0; }
  ghost(s) { this.me.ghost = s; }
  refresh(n) { const l = this.me.parts.filter((p) => p.cd && p !== this.part); for (let i = 0; i < n && l.length; i++) { const p = l.splice(Math.floor(this.m.R() * l.length), 1)[0]; p.cdT = p.cd; this.tell(p, 'xong chiêu'); } }
  adjBonus(up) { const { me, part } = this; for (const i of [part.at + 5, part.at + part.size]) { const q = me.sectors[i % 6]; if (q && q !== part) { q.bonus += up; this.tell(q, `+${fm(up)}`); } } }
  copyNext(k) {
    const { me, part, m } = this, q = me.sectors[(part.at + part.size) % 6];
    if (!q || q === part || !q.on.hit) return;
    this.tell(q, 'nhân bản'); this.m.trigger(q, k * me.mirrorAmp);
  }
  /** Việc hẹn giờ giữ đúng độ mạnh lúc ra đòn (trigger đổi k tạm thời rồi trả lại ngay). */
  keep(fn) { const k = this.k; return () => { const o = this.k; this.k = k; fn(); this.k = o; }; }
  shot(kind, fn, delay = 0) {
    fn = this.keep(fn);
    const { m, me, part } = this, foe = this.foe, fly = kind === 'mini' ? 0.55 : 0.34;
    m.later(delay, () => m.ev({ k: 'shot', kind, side: me.side, el: part.def.el, t: fly }));
    m.later(delay + fly, () => { m.ev({ k: 'shothit', kind, side: me.side, x: foe.x, y: foe.y }); fn(); });
  }
  bolt(fn) { this.m.ev({ k: 'bolt', side: this.me.side }); this.m.later(0.05, this.keep(fn)); }
  skyDrop(fn) { this.m.skyDrop(this.me, 1.2, fn); }
  molt(k) {
    const t = this.me; t.lock = t.lockMax * k; t.baseMass *= 0.72; t.haste *= 1.25; t.burn = 0;
    const d = t.parts.find((p) => p.slot === 'disk'); if (d) d.dead = 1;
    this.m.ev({ k: 'molt', side: t.side });
  }
  stat(k, v) { this.me.mods[k] += v * this.k; if (this.time > 0.05 && v > 0 && STAT[k]) this.m.ev({ k: 'stat', side: this.me.side, part: this.part, label: `${STAT[k]} +${fm(k === 'crit' ? v * this.k : v * this.k * 100)}%` }); }
  fx(name) { this.m.ev({ k: 'fx', name, side: this.me.side, part: this.part }); this.part.flash = this.m.time; }
}

/** Món khảm ra đòn cùng món chủ, mạnh bằng chừng này. */
export const INLAY_K = 0.5;
export class Match {
  constructor(a, b, seed = 1) {
    this.R = rng(seed); this.seed = seed; this.show = !!(a.show || b.show); this.open = a.open || (this.show ? 15 : 7); /* spec.open: trận ngắn của giải nhỏ */ this.time = 0; this.n = 0; this.over = false; this.result = null;
    this.events = []; this.q = []; this.lastHit = -1; this.lastGrind = 0; this.hits = 0;
    this.pockets = POCKETS.map((p) => ({ ...p }));
    this.t = [new Top(0, a), new Top(1, b)];
    this.tale = [0, 1].map(() => ({ jam: {}, douse: 0, melt: 0, miss: 0 })); // chuyện của trận, để kể nguyên nhân thua (run/lrun.js story)
    this.nofall = a.nofall || b.nofall || 0; this.nf1 = this.nofall === 1; /* 1: trọn luật của giải 1; 2 (giải 2): chỉ giữ sàn sức quay và mốc hết giờ */ /* giải 1: không ai thua vì hết đà; sức quay chạm FLOOR thì giữ ở đó, quá END giây thì ai còn nhiều phần khoá hơn thắng (how: 'time') */ this.hurry = 1; this.small = !!(a.links || b.links); this.loose = this.small && !(a.steady || b.steady); /* chương 3, 4 của Hành Trình (spec.steady): vẫn luật giải nhỏ nhưng có chống khoá chết */ this.tri = this.small || !!(a.tri || b.tri || TRI.all); // tam giác kiểu (data/types.js): chỉ giải nhỏ
    // urge: hai con quay lâu chưa chạm nhau thì bị kéo lại gần dần, trận không có lúc chết. early: mấy giây đầu chưa ai văng khỏi sân.
    this.hooks = {
      urge: 1, early: 0,
      pockets: this.pockets,
      preContact: (A, B) => this.preContact(A, B),
      railOn: (t) => { this.ev({ k: 'rail', side: t.side }); this.emit(t, 'rail'); },
      dashOut: (t) => this.ev({ k: 'dash', side: t.side }),
      landed: (t, v) => this.landed(t, v),
      wall: (t, vn, x, y) => this.wall(t, vn, x, y),
      cling: (t) => this.cling(t),
    };
    for (const t of this.t) {
      for (const p of t.parts) { p.ctx = new Ctx(this, t, p); if (p.host) p.ctx.k = INLAY_K; if (p.plus) p.ctx.k *= 1 + PLUS_K * p.plus; }
      if (this.tri) for (const p of t.parts) if (p.slot === 'rival') p.kind = typeOfTop(t.spec); else if (p.slot === 'ring') { p.kind = typeOf(p.id); if (this.small) { p.ctx.k *= kOf(p.id); const b = SMALL[p.id]; if (b) { const own = p.on, n = b[1] * SMALL_T[p.tier]; p.on = { ...own, hit(c, v, h) { own.hit?.(c, v, h); c[b[0]](n); } }; } } if (this.nf1) p.ctx.k *= NOFALL.k[p.id] || 1; if (this.nf1 && p.id === 'cuc-gach-xep-hang') { p.cd /= NOFALL.brick; p.cdT /= NOFALL.brick; } }
      if (t.spec.bonds) { for (const p of t.parts) if (p.slot === 'ring') p.ctx.k *= OWN_K[verbOf(p.id)] ?? 0.85; } else for (const l of t.spec.links || []) for (const at of [l.a, l.b]) { const p = t.sectors[at]; if (p) p.ctx.k *= 1 + LINK_K; }
      if (t.spec.bonds && t.spec.links) t.bonds = chainsOf(t.spec.ring).filter((c) => c.rule).map((c) => ({ ...c, parts: c.at.map((h) => t.sectors[h]), last: -9, no: 0, c: 0, dmg: 0, sh: -9 })); /* mối có luật riêng (data/verbs.js BOND) */
      for (const r of resonance(t.spec)) if (r.lv) this.applyReso(t, r);
      t.lock = t.lockMax; t.dcG = 1;
      this.emit(t, 'init'); for (const p of t.parts) if (p.host) p.ctx.ik = p.ctx.k; for (const p of t.parts) if (p.charm && CHARMS[p.charm].init) CHARMS[p.charm].init(p.ctx, p.charmN);
      t.lock = t.lockMax * (1 - (t.spec.hurt || 0)); /* giải 4: vết thương từ trận trước (run/forms.js) */
      this.place(t);
    }
    // tape: mọi việc tay người làm trong trận, ghi theo bước sim: [bước, 'u', bước đang thấy trên hình] hay [0, 'c']. Đưa lại băng này vào spec.tape thì trận diễn lại y hệt.
    this.tape = []; this.play = a.tape ? [...a.tape] : null; this.t[0].hand = !a.auto && !!(a.hand || a.tape); this.t[0].auto = !!a.auto; /* auto: Nộ đầy là chiêu tự ra, mạnh HAND.self lần, bằng trung bình một cú bấm CHUẨN */
    this.stanceDuel();
    for (const t of this.t) if (t.spec.edge) { t.mods.atk += 0.25; t.mods.knock += 0.15; this.must(0.7, () => { this.ev({ k: 'edge', side: t.side }); t.energy = Math.min(100, t.energy + 20); }); }
    for (const t of this.t) { t.derive(); this.emit(t, 'launch'); }
  }
  /** Phóng căng dây (giữ nút QUAY! rồi thả đúng vạch): thêm sức quay và Nộ. Chỉ gọi trước bước đầu tiên. */
  cord() { const t = this.t[0]; if (this.n || t.taut) return; t.taut = 1; this.tape.push([0, 'c']); t.spin += HAND.spin; t.energy = Math.min(100, t.energy + HAND.rage); this.ev({ k: 'cord', side: 0 }); }
  /** Vòng ngắm lúc `at` (bước đang thấy): 0 vừa mở, 1 vừa khít, quá 1 là đã qua. */
  ringAt(at) { const t = this.t[0]; return t.rdy == null ? 0 : Math.max(0, at * DT - t.rdy) / HAND.aim; }
  /** Đã nén được bao nhiêu: 0 chưa, 1 hết cỡ. */
  overAt(at) { const t = this.t[0]; return t.rdy == null ? 0 : Math.max(0, Math.min(1, (at * DT - t.rdy - HAND.aim - this.hw) / HAND.hold)); }
  get hw() { return HAND.best * (this.t[0].spec.hw || 0.6); }
  /** Điểm canh nếu bấm lúc này: 0 sớm, 1 đẹp, 2 chuẩn, 3 đang nén. */
  grade(at) { const [t, f] = this.t, d = this.ringAt(at) * HAND.aim - HAND.aim; if (f.stun > 0) return this.overAt(at) > 0.7 ? 3 : 2; if (d > this.hw) return 3; return d > -this.hw ? 2 : d > -HAND.good || Math.hypot(t.x - f.x, t.y - f.y) < HAND.near ? 1 : 0; }
  /** Chiêu bấm lúc này mạnh gấp mấy. */
  powerAt(at) { const g = this.grade(at); return g === 3 ? 1 + HAND.over * this.overAt(at) : HAND.k[g]; }
  /** Địch đang gồng chiêu (tầm này mà THẢ! là Phản đòn). */
  get winding() { const f = this.t[1]; return f.energy >= HAND.brk && f.state === 'spin' && !f.stun; }
  /** Trận còn ngã ngũ hay chưa: có con đã vỡ, văng hay hết đà thì nút THẢ! phải tắt. */
  get alive() { return !this.over && this.t.every((t) => t.state === 'spin'); }
  /** Bấm THẢ!. Trả điểm canh, hoặc -1 khi chưa tới lúc. */
  release(at = this.n) { const t = this.t[0]; if (this.over || t.rdy == null || t.rel != null) return -1; this.tape.push([this.n, 'u', at]); t.ctr = this.winding ? 2 : 0; t.relK = this.powerAt(at); t.rel = this.grade(at); if (!t.ctr && t.rel < 2 && !t.spec.nocut) t.ctr = 1; return t.rel; }
  applyReso(t, { el, lv }) {
    const v = (a, b) => (lv === 2 ? b : a), m = t.mods;
    if (el === 'lua') m.burnAmp += v(0.3, 0.8); else if (el === 'set') m.crit += v(10, 25); else if (el === 'gio') m.knock += v(0.2, 0.5);
    else if (el === 'dat') m.shieldAmp += v(0.25, 0.6); else if (el === 'am') m.drainAmp += v(0.25, 0.6); else if (el === 'doc') m.poisonAmp += v(0.3, 0.8); else t.lockMax *= 1 + v(0.1, 0.25);
    t.lockMax = Math.round(t.lockMax);
  }
  /** Vị trí và vận tốc lúc chạm sân, theo tư thế phóng và lực kéo dây (0..1). */
  place(t) {
    const R = this.R, st = t.spec.stance || 'thang', pw = 0.9 + 0.14 * (t.spec.power ?? 0.6), tip = TIPS[t.tipKind];
    const ang = Math.PI * (t.side ? -0.25 : 0.75) + (R() - 0.5) * 0.7, r = st === 'thang' ? 0.42 : 0.68;
    const tx = -Math.sin(ang) * -t.dir, ty = Math.cos(ang) * -t.dir, sp = (st === 'nghieng' ? 2.6 : 1.1) + tip.move * 0.6 * R(), inw = 0.35 + 0.5 * R();
    t.x = Math.cos(ang) * r; t.y = Math.sin(ang) * r;
    t.vx = tx * sp - Math.cos(ang) * inw; t.vy = ty * sp - Math.sin(ang) * inw;
    t.lx = 0.1 * (R() - 0.5); t.ly = 0.1 * (R() - 0.5); t.ang = R() * 6.28;
    t.spin = 100 * pw * (st === 'thang' ? 1.06 : 1);
    if (st === 'bo') { const f = this.t[1 - t.side]; this.skyDrop(t, 0.9, () => { this.push(t, f, 0.7); }); }
  }
  stanceDuel() {
    const [a, b] = this.t, sa = a.spec.stance || 'thang', sb = b.spec.stance || 'thang';
    const w = STANCES[sa].beats === sb ? a : STANCES[sb].beats === sa ? b : null;
    if (!w) return;
    const l = this.t[1 - w.side];
    this.must(2.7, () => { this.ev({ k: 'stance', side: w.side }); this.damage(w, l, l.lockMax * 0.08, { flat: 1 }); w.energy += 12; });
  }
  ev(e) { e.time = this.time; this.events.push(e); }
  /** Mở bài: mọi sát thương và hút sức quay bắt đầu ở một phần ba rồi mạnh dần. Trận biểu diễn (spec.show) mở bài dài hơn. */
  /** Nhịp mở màn: khoá hay sức quay (k, 0..1) đã tụt nhanh hơn nhịp thì đòn nhẹ dần, để trận nào cũng có mở bài. */
  early(k) { const end = this.open * 0.72; if (this.time >= end) return 1; const pace = 1 - this.time / end; return k < pace ? Math.max(0.04, (k / pace) ** 2) : 1; }
  get ramp() { const k = this.time / this.open; return k >= 1 ? this.hurry : this.show ? 0.14 + 0.86 * k * k : 0.34 + 0.66 * k; }
  /** Hàng chờ có trần: quá 300 việc hẹn giờ cùng lúc thì bỏ việc mới, chặn part gọi nhau không dứt. */
  /** Hẹn giờ cho đòn phụ: dàn quá dày thì bỏ bớt. */
  later(s, fn) { if (this.q.length > 300) return; this.q.push({ at: this.time + s, fn }); }
  /** Hẹn giờ không bao giờ bị bỏ: đòn cuối của linh thú, và mọi việc kết thúc một trạng thái (đáp xuống, hết tăng tốc, món sống lại). */
  must(s, fn) { this.q.push({ at: this.time + s, fn }); }
  emit(t, name, h) { for (const p of t.parts) { const f = p.on[name]; if (f && !p.dead && !(p.jam > this.time)) f(p.ctx, p.v, h); } }
  // ───── lệnh trận
  damage(src, dst, n, { crit = false, part = null, ult = 0, dot = 0, flat = 0, bond = null } = {}) {
    if (this.over || n <= 0) return 0;
    if (!flat && !dot) {
      n *= 1 + src.mods.atk;
      const f = src.core.passive.calc; if (f) n *= f(src.parts.find((p) => p.slot === 'core').ctx);
      if (!ult && src.mods.crit && this.R() * 100 < src.mods.crit) crit = true;
      if (crit) n *= 2;
      if (src.inHit && src.heavyNow) n *= 1 - dst.mods.absorb;
    }
    // Khởi động: 7 giây đầu mọi sát thương còn nhẹ rồi mạnh dần, để trận có mở bài. Trước giây thứ 5 khoá không bung:
    // khoá tụt nhanh hơn nhịp mở màn thì đòn nhẹ dần, nên thanh khoá vẫn nhích xuống thay vì đứng ở 1.
    n *= this.ramp;
    n *= this.early(dst.lock / dst.lockMax);
    if (dst.hand && dst.rdy != null && dst.rel == null && this.time - dst.rdy > HAND.aim + this.hw) n *= HAND.hurt; // đang nén chiêu thì hở sườn
    if (dot && this.nf1) n *= NOFALL.dot * (dst.shield > 0 || dst.behind ? NOFALL.wall : 1);
    n *= (src.spec.mul || 1) * (dst.spec.take || 1); // giải nhỏ: bên hơn SỨC đánh đau hơn và chịu đòn ít hơn (run/suc.js)
    if (!flat && dst.slow + dst.stun > 0 && src.mods.prey) n *= 1 + src.mods.prey;
    if (src.inReflect) n *= 1 + src.mods.reflect;
    if (dst.capHit) n = Math.min(n, dst.lockMax * dst.capHit);
    const sh = Math.min(dst.shield, n), before = dst.lock;
    dst.shield -= sh; dst.lock -= n - sh; if (this.time < this.open * 0.72) dst.lock = Math.max(dst.lock, Math.min(before, 1 + dst.lockMax * 0.16 * (1 - this.time / (this.open * 0.72))));
    src.dealt += n; src.acc = (src.acc || 0) + n; if (bond) { bond.dmg += n; } else if (part) { part.dmg += n; part.uses++; } else { const k = dot === 1 ? 'burn' : dot === 2 ? 'poison' : ult ? 'ult' : 'other', o = (src.by ||= { burn: 0, poison: 0, ult: 0, other: 0 }); o[k] += n; }
    dst.blow = bond ? { fume: 'poison', same_burn: 'burn' }[bond.k] || part.id : ult ? 'ult' : dot === 1 ? 'burn' : dot === 2 ? 'poison' : part?.id || 'core'; // cú cuối là của ai: màn kết liễu diễn theo
    this.ev({ k: 'dmg', side: dst.side, n, crit, dot, ult, sh, part, ...(bond && { bond: bond.k }), hp: Math.max(0, Math.min(before, n - sh)) / dst.lockMax, el: part?.def.el || (ult ? src.core.el : null) });
    if (sh > 0 && dst.shield <= 0) { this.ev({ k: 'shieldbreak', side: dst.side }); if (dst.bonds) this.bondWall(dst, src, 9); } else if (sh > 0 && dst.bonds) this.bondWall(dst, src, sh / dst.lockMax);
    if (n > sh) {
      const N = NOTCH, a = Math.ceil(before / dst.lockMax * N), b = Math.ceil(Math.max(0, dst.lock) / dst.lockMax * N);
      if (b < a && dst.lock > 0) this.ev({ k: 'notch', side: dst.side, left: b });
      if (!dst.inClick) { dst.inClick = true; this.emit(dst, 'click'); dst.inClick = false; }
    }
    if (dst.lock <= 0) this.tryBurst(dst);
    if (src.mods.steal && !dot && src.state === 'spin') this.repair(src, n * src.mods.steal);
    if (src.inReflect) this.once(src, 'youReflect', { n });
    if (crit) this.once(src, 'youCrit', { n });
    this.once(src, 'dealt', { n, dot });
    if (src.bonds && part && !dot && !bond) this.bondBlow(src, dst, part);
    return n;
  }
  // ───── mối có luật riêng (data/verbs.js BOND): không tung xúc xắc, không gì xảy ra nếu spec.bonds tắt
  /** Dãy `k` có món này, nếu còn món sống. verb: món phải thuộc động từ đó. */
  bondOf(S, part, k, verb) { if (S.bonds && !this.over && (!verb || verbOf(part.id) === verb)) for (const c of S.bonds) if (c.k === k && c.parts.includes(part)) return c; return null; }
  ripe(c) { return this.time - c.last >= BOND[c.k].cd; }
  tierOf(c) { return c.parts.reduce((a, p) => a + SMALL_T[p.tier], 0) / c.parts.length; }
  /** Món của dãy thuộc động từ này, còn dùng được trước. */
  arm(c, verb) { const l = c.parts.filter((p) => verbOf(p.id) === verb); return l.find((p) => !p.dead && !(p.frz > 0)) || l[0] || c.parts[0]; }
  /** Một dãy nổ: tín hiệu rồi cú đánh, cùng một bước. part: món châm ngòi. n đã kể bậc, chưa kể dãy ba món. */
  bondBurst(S, D, c, part, n, add = 0) {
    if (this.over || S.state !== 'spin' || D.state !== 'spin') return; const i = c.parts.indexOf(part), j = i + 1 < c.parts.length ? i + 1 : i - 1, B = BOND[c.k]; c.last = this.time; c.no++; if (c.big) n *= B.big;
    const e = { k: 'bond', side: S.side, link: c.k, size: c.size, big: c.big, at: [...c.at], a: c.at[i], b: c.at[j], n: 0, add: Math.round(add), no: c.no, x: D.x, y: D.y }; this.ev(e); e.n = Math.round(this.damage(S, D, n, { flat: 1, part, bond: c }));
  }
  /** Đếm tới lần thứ `of` của dãy. Trả true khi đủ và đã nghỉ đủ. */
  bondCount(S, c) { const B = BOND[c.k]; if (c.c < B.of) { c.c++; this.ev({ k: 'bondup', side: S.side, link: c.k, at: [...c.at], c: c.c, of: B.of }); } if (c.c < B.of || !this.ripe(c)) return false; c.c = 0; return true; }
  /** Đập vỡ hết băng trên mình địch. */
  shatter(S, D, c, part) { const ice = D.parts.filter((p) => p.frz > 0 && !p.dead); if (!ice.length || !this.ripe(c)) return; for (const p of ice) { p.frz = 0; p.frFree = this.time + STEADY.ice; this.ev({ k: 'thaw', side: D.side, part: p }); } const B = BOND.crack; this.bondBurst(S, D, c, part, B.k * this.tierOf(c) * (1 + B.more * (ice.length - 1)), ice.length); }
  /** Một món vừa đánh trúng (không kể lửa, độc, cú nổ). */
  bondBlow(S, D, part) {
    const v = verbOf(part.id); let c; if (v === 'ram') { if ((c = this.bondOf(S, part, 'crack'))) { this.shatter(S, D, c, part); if (!this.over && this.time - Math.max(c.last, c.ask || 0) >= BOND.crack.call) { c.ask = this.time; this.trigger(this.arm(c, 'freeze'), 0.5); } } if ((c = this.bondOf(S, part, 'same_ram')) && this.ripe(c)) { c.last = this.time; const B = BOND.same_ram, q = c.parts[(c.parts.indexOf(part) + 1) % c.parts.length]; this.must(B.wait, () => { if (this.over || D.state !== 'spin') return; q.ctx.lift(B.lift); q.ctx.push(B.push); this.bondBurst(S, D, c, q, B.k * this.tierOf(c)); }); } }
    else if (v === 'cut') { if ((c = this.bondOf(S, part, 'same_cut')) && this.ripe(c)) this.bondBurst(S, D, c, part, BOND.same_cut.k * this.tierOf(c), c.size); }
    else if (v === 'zap') { if ((c = this.bondOf(S, part, 'same_zap')) && this.bondCount(S, c)) { this.bondBurst(S, D, c, part, BOND.same_zap.k * this.tierOf(c)); if (!this.over) this.stun(D, BOND.same_zap.stun, null); } }
  }
  /** Món của dãy vừa châm thêm lửa hay độc lên mình địch. */
  bondDot(S, D, part) {
    const b = this.bondOf(S, part, 'same_burn', 'burn'); if (b && D.burn > 0 && this.bondCount(S, b)) { const B = BOND.same_burn, f = D.burn; D.burn = f * B.keep; this.bondBurst(S, D, b, part, f * B.k + B.base * this.tierOf(b), f - D.burn); }
    const c = this.bondOf(S, part, 'fume'); if (c && this.ripe(c)) { const a = BOND.fume.lend * this.tierOf(c); if (D.burn < 1) { D.burn += a; D.burnSrc = S; } if (D.poison < 1) { D.poison += a; D.poisonSrc = S; } } if (c && D.burn >= 1 && D.poison >= 1 && this.ripe(c)) { const B = BOND.fume, T = this.tierOf(c), add = Math.min(D.poison * (c.big ? 2 : 1), B.cap * T * (c.big ? B.big : 1)); D.poison += add; D.bondP = (D.bondP || 0) + add; D.bondC = c; this.bondBurst(S, D, c, part, (D.burn + D.poison) * B.k + B.base * T, add); }
  }
  /** Giáp của D vừa vỡ (load 9) hay vừa chịu thay `load` phần khoá. */
  bondWall(D, S, load) { for (const c of D.bonds) if (c.k === 'same_shield') { c.load = (c.load || 0) + load; if (c.load < BOND.same_shield.load || !this.ripe(c)) continue; c.load = 0; c.last = this.time; this.must(0, () => { if (this.over || S.state !== 'spin') return; const q = this.arm(c, 'shield'); q.ctx.push(BOND.same_shield.push); this.bondBurst(D, S, c, q, BOND.same_shield.k * this.tierOf(c)); }); } }
  /** Độc vừa cắn một miếng. */
  bondBite(S, D) { for (const c of S.bonds || []) if (c.k === 'same_poison' && this.bondCount(S, c)) { const B = BOND.same_poison; this.bondBurst(S, D, c, this.arm(c, 'poison'), (D.poison * B.k + B.base * this.tierOf(c)) * (1 + B.step * c.no)); } }
  /** S vừa đánh trúng: dãy nào cả trận chưa nổ thì món của nó ra đòn thêm. */
  bondCall(S) { if (this.time >= CALL.after) for (const c of S.bonds) if (!c.no && CALL[c.k] && !this.over) this.trigger(this.arm(c, CALL[c.k]), 0.5); }
  /** D vừa bị đánh trúng mà đang có Giáp, hoặc vừa nhận Giáp từ món của dãy. */
  bondThorn(D, S, had) { for (const c of D.bonds || []) if (c.k === 'thorn' && this.ripe(c) && (had || c.parts.includes(D.sectors[D.sec]) || this.time - c.sh < BOND.thorn.fresh)) this.bondBurst(D, S, c, c.parts.find((p) => verbOf(p.id) !== 'shield') || c.parts[0], BOND.thorn.k * this.tierOf(c)); }
  safe(p) { const t = p.ctx.me; return t.parts.some((q) => q.charm === 'rang' && !q.dead && (q === p || q.ctx.adjacent(p))); }
  freeze(src, dst, s, n = 1, from = null) {
    const cold = from && this.bondOf(src, from, 'same_freeze'); if (cold) n += cold.size - 1;
    const l = dst.parts.filter((p) => (p.slot === 'ring' || p.slot === 'rival') && !p.dead && !(p.frz > 0) && !this.safe(p)); let got = 0; { const k = l.filter((p) => this.loose || !(this.time < p.frFree)); if (!k.length && l.length) this.steady(dst, 'freeze', from, Math.max(...l.map((p) => p.frFree))); l.length = 0; l.push(...k); }
    while (n-- > 0 && l.length) { const p = l.splice(Math.floor(this.R() * l.length), 1)[0]; p.frz = Math.min(4, s) * this.fade(dst, Math.min(4, s), STEADY.frz); if (from && this.bondOf(src, from, 'crack')) p.frz = Math.max(p.frz * BOND.crack.hold, BOND.crack.wait + 0.3); p.frAt = this.time; if (from) from.hold = (from.hold || 0) + p.frz; p.frTo = this.time + p.frz * 1.6; got++; this.ev({ k: 'freeze', side: dst.side, part: p, from, t: p.frz }); }
    if (got && from) { const c = this.bondOf(src, from, 'crack'); if (c && this.time + BOND.crack.wait - c.last >= BOND.crack.cd) this.must(BOND.crack.wait, () => { if (!this.over) this.shatter(src, dst, c, this.arm(c, 'ram')); }); if (cold && this.ripe(cold)) this.bondBurst(src, dst, cold, from, BOND.same_freeze.k * this.tierOf(cold), got); }
    if (got) this.once(src, 'youFreeze', { n: got });
  }
  /** Phát phản ứng nhưng không cho nó tự gọi lại chính mình. */
  once(t, name, h) { const g = (t.guard ||= {}); if (g[name] || this.over) return; g[name] = 1; this.emit(t, name, h); g[name] = 0; }
  /** Part vừa ra đòn: chạy bùa rồi báo cho các part khác. */
  fire(t, p, extra) {
    if (p.charm) { const c = CHARMS[p.charm]; if (c.fire) c.fire(p.ctx, p.charmN); if (c.twice && !t.inTwice && (p.on.hit || extra?.cd)) { t.inTwice = 1; this.trigger(p, c.twice); t.inTwice = 0; } }
    if (p.inlays && !t.inInlay) { t.inInlay = 1; for (const q of p.inlays) if (!q.cd && q.on.hit) { this.trigger(q); this.once(t, 'fired', { p: q }); } t.inInlay = 0; }
    this.once(t, 'fired', { p, ...extra });
  }
  /** Món vừa tự ra đòn hay vừa được gọi chưa đủ `LOOP.min` giây thì chưa ra tiếp, dù hết hồi chiêu hay được món khác gọi. */
  hot(t, p) { if (p.cdAt == null || this.time - p.cdAt >= Math.max(LOOP.min, LOOP.k * (p.v.cd || 0))) return false; if (p.hotAt !== p.cdAt) { p.hotAt = p.cdAt; this.ev({ k: 'cool', side: t.side, part: p }); } return true; }
  trigger(p, k = 1) { const t = p.ctx.me, f = p.on.hit || p.on.cd; if (!f || p.dead || p.frz > 0 || t.depth > 3) return; if (!t.inTwice) { if (this.hot(t, p)) return; p.cdAt = this.time; } const sec = this.time | 0; if (t.trS !== sec) { t.trS = sec; t.trN = 0; } if (++t.trN > 36) return; t.depth = (t.depth || 0) + 1; const o = p.ctx.k; p.ctx.k = o * k; p.shots++; f(p.ctx, p.v, { dmg: 0, speed: 1 }); p.ctx.k = o; t.depth--; p.flash = this.time; }
  poison(src, dst, n, part) { if (n > 0) { dst.poison += n * (1 + src.mods.poisonAmp); dst.poisonSrc = src; this.ev({ k: 'poison', side: dst.side, n, part }); this.once(src, 'youPoison', { n }); if (src.bonds && part) this.bondDot(src, dst, part); } }
  tryBurst(t) {
    if (t.state !== 'spin') return;
    for (const p of t.parts) if (p.on?.burst?.(p.ctx, p.v)) return;
    t.lock = 0; t.state = 'burst'; this.emit(t, 'dying');
  }
  burn(src, dst, n, part) { if (n > 0) { dst.burn += n; dst.burnSrc = src; this.ev({ k: 'burn', side: dst.side, n, part }); this.once(src, 'youBurn', { n }); if (src.bonds && part) this.bondDot(src, dst, part); } }
  drain(src, dst, n, part) {
    n *= this.ramp * (1 + src.mods.drainAmp) * (1 - dst.mods.drainRes) * (dst.shield > 0 ? 0.55 : 1); n = Math.min(n, dst.spin);
    dst.spin -= n; if (src.spin < 110) src.spin += n * 0.7;
    this.ev({ k: 'drain', side: dst.side, n, part }); this.once(src, 'youDrain', { n });
  }
  shield(t, n, part) { n *= (1 + t.mods.shieldAmp) * (this.nf1 ? this.hurry ** NOFALL.arm : this.hurry); const s0 = t.shield; t.shield = Math.max(s0, Math.min(t.lockMax * (this.nf1 ? NOFALL.cap : t.spec.shieldCap || 1.5), t.shield + n)); if (part) part.arm += t.shield - s0; else t.arm0 = (t.arm0 || 0) + t.shield - s0; this.ev({ k: 'shield', side: t.side, n, part }); if (part && t.bonds) { const c = this.bondOf(t, part, 'thorn'); if (c) c.sh = this.time; } if (!t.inShield) { t.inShield = true; this.emit(t, 'gotShield'); t.inShield = false; } }
  repair(t, n, part) { n *= this.hurry; const v = Math.min(n, t.lockMax - t.lock); if (t.poison > 0) t.poison = Math.max(0, t.poison - n * 0.12); if (v > 0) { t.lock += v; if (part) part.fix += v; else t.fix0 = (t.fix0 || 0) + v; this.ev({ k: 'repair', side: t.side, n: v, part }); } }
  charge(t, n, part) { t.charge = clamp(t.charge + n, 0, t.chargeMax); if (n > 0) this.once(t, 'youCharge', { n }); if (n > 0) { this.ev({ k: 'charge', side: t.side, n, part }); const f = t.core.passive.charged; if (f && !t.inCharge) { t.inCharge = true; f(t.parts.find((p) => p.slot === 'core').ctx); t.inCharge = false; } } }
  /** Kéo dài một món đang đóng băng cho tới còn `s` giây; cả đợt dài thêm nhiều nhất 60%. */
  colder(p, s) { p.frz = Math.max(p.frz, Math.min(s, p.frTo - this.time)); }
  /** Cộng dồn thời gian đã bị trong `win` giây qua: cứ `per` giây thì lần này ngắn đi `cut` phần. Choáng và đóng băng cộng chung một sổ. */
  fade(o, s, per) { if (this.loose) return 1; const now = this.time, l = (o.hist = (o.hist || []).filter((x) => now - x[0] < STEADY.win)), k = (1 - STEADY.cut) ** l.reduce((a, x) => a + x[1], 0); l.push([now, s * k / per]); return k; }
  steady(t, kind, part, until) { if (t['sd' + kind] === until) return; t['sd' + kind] = until; this.ev({ k: 'steady', side: t.side, kind, part }); }
  stun(t, s, part) {
    if (t.stunImmuneShield && t.shield > 0) return; const now = this.time, hit = () => this.once(this.t[1 - t.side], 'youStun', { n: s }); /* cú bị chặn vẫn tính là đã giật trúng: bộ ăn theo Choáng còn việc để làm */ if (this.loose) t.stK = 1; /* giải 1, 2 Choáng rất ngắn, khỏi cần luật này */ else if (t.stun > 0) { s = t.stAt + s * t.stK - now; if (s <= t.stun) { hit(); return; } } /* đang Choáng: chỉ cú dài hơn mới thay, tính từ lúc bắt đầu */
    else { if (now < t.stFree) { this.steady(t, 'stun', part, t.stFree); hit(); return; } t.stK = this.fade(t, s, STEADY.stun); s *= t.stK; t.stAt = now; }
    if (part) part.hold = (part.hold || 0) + s; t.stun = this.loose ? Math.max(t.stun, s) : s; this.ev({ k: 'stun', side: t.side, t: s, part }); hit(); }
  push(src, dst, v, ang) {
    if (dst.sky) return;
    const a = ang ?? Math.atan2(dst.y - src.y, dst.x - src.x), fat = Math.min(C.fatMax, 0.75 + C.fatK * dst.taken);
    const dv = v * 1.0 * (1 + src.mods.knock) * fat / dst.m / (1 + dst.mods.grip);
    dst.vx += Math.cos(a) * dv; dst.vy += Math.sin(a) * dv; dst.knock = C.knockT; dst.dash = 0; dst.taken += Math.min(1, v * 0.5);
    this.ev({ k: 'push', side: dst.side, a, v: dv });
  }
  dashAt(me, foe, k) { const dx = foe.x - me.x, dy = foe.y - me.y, d = Math.hypot(dx, dy) || 1; me.vx = dx / d * 3.4 * k; me.vy = dy / d * 3.4 * k; me.dash = 0; me.rest = 0; me.dashHot = 0.5; this.ev({ k: 'dash', side: me.side }); }
  hop(t, h, dur) { t.skyH = h; t.skyT = 0; t.skyDur = dur; this.ev({ k: 'hop', side: t.side, t: dur }); }
  skyDrop(t, dur, fn) {
    t.sky = 1; this.hop(t, 1.4, dur);
    this.must(dur, () => { t.sky = 0; const f = this.t[1 - t.side]; if (!f.sky) { t.x = f.x * 0.8 + 0.12; t.y = f.y * 0.8 - 0.1; } t.z = 0; t.vz = 0; t.vx = t.vy = 0; this.ev({ k: 'land', side: t.side, v: 3, x: t.x, y: t.y }); fn(); });
  }
  breakWall(a, hw, dur) {
    const p = { a, hw, v: C.vOver * 0.45, broken: 1 };
    this.pockets.push(p); this.ev({ k: 'wallbreak', a, hw, t: dur });
    this.must(dur, () => { this.pockets.splice(this.pockets.indexOf(p), 1); this.ev({ k: 'wallfix', a }); });
  }
  // ───── móc vật lý
  landed(t, v) {
    this.ev({ k: 'land', side: t.side, v, x: t.x, y: t.y });
    if (t.landQ) { const n = t.landQ; t.landQ = 0; this.damage(this.t[1 - t.side], t, n); }
    if (v > 1.4) this.once(this.t[1 - t.side], 'foeLand', { v });
  }
  /** Khoá còn trên một nửa mà sắp văng: bám được thành đúng một lần mỗi trận, mất 12 sức quay. */
  cling(t) {
    if (t.spec.cling) { t.knock = 0; if (this.time - (t.clingEv ?? -9) > 1) { t.clingEv = this.time; this.ev({ k: 'cling', side: t.side, x: t.x, y: t.y }); } return true; } // giải 1: con quay của mình bám mép rồi rơi lại vào sân, không bao giờ văng
    if (this.time < this.open * 0.5) { if (this.time - (t.clingEv ?? -9) > 1) { t.clingEv = this.time; this.ev({ k: 'cling', side: t.side, x: t.x, y: t.y }); } return true; } // mở bài: chưa ai văng
    if (t.clungAt != null) return this.time - t.clungAt < 0.35;
    if (this.time > this.open * 0.8 && t.lock < t.lockMax * 0.5) return false;
    t.clungAt = this.time; t.spin = Math.max(6, t.spin - 12); t.knock = 0; this.ev({ k: 'cling', side: t.side, x: t.x, y: t.y }); return true;
  }
  /** Nộ: lần đầu đầy nhanh để ai cũng kịp ra chiêu, các lần sau chậm hơn. */
  rage(t, n) { t.energy = Math.min(100, t.energy + n * (t.ults ? 0.4 : 1)); }
  wall(t, vn, x, y) {
    if (vn > 0.5) this.ev({ k: 'wall', side: t.side, v: vn, x, y });
    if (vn > 0.7 && t.knock > 0) {
      this.emit(t, 'nearRim');
      const f = this.t[1 - t.side]; this.emit(f, 'foeWall');
      if (t.wallT > 0) { t.wallT = 0; this.damage(f, t, t.wallDmg, { part: t.wallPart }); }
    }
  }
  sectorOf(t, wx, wy) { // cung đang hướng về phía va chạm
    let a = Math.atan2(wy, wx) - t.ang; a = ((a % 6.283185) + 6.283185) % 6.283185;
    const s = Math.floor(a / (Math.PI / 3)) % 6; if (t.sectors[s] || t.shape.fill > 4) return s;
    // Vòng còn trống nhiều thì con quay thu nhỏ lại, chạm chỗ nào cũng trúng món nằm gần đó nhất.
    for (let k = 1; k < 4; k++) for (const q of [(s + k) % 6, (s + 6 - k) % 6]) if (t.sectors[q]) return q;
    return s;
  }
  preContact(A, B, nx, ny) {
    const dx = B.x - A.x, dy = B.y - A.y;
    A.sec = this.sectorOf(A, dx, dy); B.sec = this.sectorOf(B, -dx, -dy);
    const f = (t) => { const p = t.sectors[t.sec]; return (0.72 + (p ? 0.12 + 0.12 * p.size : 0)) * (1 + 0.5 * t.mods.knock) * (t.dashHot > 0 ? 1.35 + 0.5 * t.mods.rail : 1) * (t.height > 0 ? 1.08 : 1); };
    const g = (t) => 1 - Math.min(0.75, t.mods.grip); // chữ ghi giảm bao nhiêu % lực đẩy thì giảm đúng bấy nhiêu, trần 75%
    return { ka: f(A) * g(B), kb: f(B) * g(A) };
  }
  contact(h) {
    const [A, B] = this.t;
    if (h.J <= C.hitMin || this.time - this.lastHit < C.hitGap) {
      if (this.time - this.lastGrind > 0.22) { this.lastGrind = this.time; this.ev({ k: 'grind', x: h.x, y: h.y }); this.emit(A, 'grind'); this.emit(B, 'grind'); }
      return;
    }
    this.lastHit = this.time; this.hits++;
    const pa = clamp(h.SA / SA_REF, 0.5, 2.4), pb = clamp(h.SB / SA_REF, 0.5, 2.4), heavy = Math.max(pa, pb) > 1.5;
    const e = { k: 'clash', x: h.x, y: h.y, nx: h.nx, ny: h.ny, J: h.J, power: Math.max(pa, pb), heavy, opp: h.opp, sa: A.sec, sb: B.sec, pa: A.sectors[A.sec], pb: B.sectors[B.sec], z: Math.max(A.z, B.z) };
    this.ev(e);
    for (const [S, D] of [[A, B], [B, A]]) if (S.spec.lone != null && !S.loneDone) { S.loneDone = 1; const p = S.sectors[S.spec.lone]; if (p && !p.dead) { const x = { k: 'lone', side: S.side, at: S.spec.lone, n: 0, x: D.x, y: D.y }; this.ev(x); x.n = Math.round(this.damage(S, D, LONE.k * SMALL_T[p.tier], { flat: 1, part: p })); if (this.over) return; } }
    this.strike(A, B, pa, h.speedA); if (!this.over) this.strike(B, A, pb, h.speedB);
    // Quay nhỏ nhanh hơn thì có lúc kịp quật thêm một đòn ngay trong cú va này.
    for (const [S, D, p, v] of [[A, B, pa, h.speedA], [B, A, pb, h.speedB]]) if (!this.over && S.state === 'spin' && D.state === 'spin' && this.R() < doubleChance(S.shape, D.shape)) { const sa = S.acc; this.ev({ k: 'double', side: S.side, x: h.x, y: h.y, part: S.sectors[S.sec] }); this.strike(S, D, p * 0.7, v); S.acc += sa; }
    e.da = A.acc; e.db = B.acc;
  }
  /** Món Công vừa đánh trúng: hất bớt lửa và độc trên mình ngược vào địch; trúng Giáp thì chính nó (và trò riêng của địch kiểu Công) khựng lại, im một nhịp. */
  triHit(S, D, p) {
    const k = this.nf1 ? NOFALL.douse : this.small ? TRI.douse : TRI.douseBig, n = (S.burn + S.poison) * k; if (n > 0.5) { S.burn *= 1 - k; S.poison *= 1 - k; if (S.bondP) S.bondP *= 1 - k; this.tale[S.side].douse += n * TRI.back; this.ev({ k: 'douse', side: S.side, n, part: p }); this.damage(S, D, n * TRI.back, { part: p }); if (this.over) return; }
    if (TRI.jam && D.shield > 0) { p.jam = this.time + TRI.jam; for (const q of S.parts) if (q.slot === 'rival' && q.kind === 'cong') q.jam = p.jam; this.tale[S.side].jam[p.id] = (this.tale[S.side].jam[p.id] || 0) + 1; this.ev({ k: 'jam', side: S.side, t: TRI.jam, part: p }); }
  }
  /** Lửa hay độc vừa cắn `n` vào con đang có Giáp: Giáp chảy thêm. */
  triTick(t, n) { const m = Math.min(t.shield, n * (this.nf1 ? NOFALL.melt : TRI.melt)); if (this.tri && m > 0) { t.shield -= m; this.tale[t.side].melt += m; this.ev({ k: 'melt', side: t.side, n: m }); } }
  strike(S, D, power, speed) {
    S.acc = 0;
    const mine = S.sectors[S.sec], hitBy = D.sectors[D.sec];
    this.rage(S, 3.6); this.rage(D, 2.6);
    if (D.mods.evade && this.R() < D.mods.evade) { this.tale[S.side].miss++; this.ev({ k: 'evade', side: D.side }); this.emit(D, 'evaded'); return; }
    for (const p of [hitBy, D.rival && D.parts.find((q) => q.slot === 'rival')]) if (p?.on.guard?.(p.ctx, p.v)) { this.ev({ k: 'block', side: D.side }); this.once(D, 'blocked'); return; }
    if (hitBy?.inlays) for (const q of hitBy.inlays) if (q.on.guard && !q.dead && this.R() < q.ctx.ik && q.on.guard(q.ctx, q.v)) { this.ev({ k: 'block', side: D.side, part: q }); this.once(D, 'blocked'); return; } // món chặn đòn đang khảm: đỡ được một nửa số cú
    const heavy = power > 1.5, had = D.shield > 0;
    S.heavyNow = heavy; S.hitK = power * (heavy ? 1 + S.mods.heavy : 1); S.inHit = true;
    const core = S.parts.find((p) => p.slot === 'core');
    core.ctx.dmg(2.6 * S.scale);
    if (mine && !(mine.frz > 0) && !(mine.jam > this.time)) { mine.flash = this.time; if (mine.on.hit && !mine.dead) { mine.shots++; mine.on.hit(mine.ctx, mine.v); } this.fire(S, mine); if (mine.kind === 'cong' && !mine.dead) this.triHit(S, D, mine); }
    if (heavy) for (const p of S.parts) { const f = p.on?.heavy; if (f && !p.dead && !(p.frz > 0)) { p.ctx.mine = p === mine; f(p.ctx, p.v); } }
    S.inHit = false;
    this.emit(S, 'clash');
    if (D.state !== 'spin') return; if (D.bonds && !this.over) { this.bondThorn(D, S, had); if (this.over) return; } if (S.bonds && !this.over) { this.bondCall(S); if (this.over) return; }
    const h = { dmg: S.acc, speed: clamp(0.6 + speed / 4, 0.7, 2) };
    D.inHit = false;
    D.inReflect = true;
    if (hitBy?.inlays && !hitBy.dead && !(hitBy.frz > 0)) for (const q of hitBy.inlays) if (q.on.struck && !q.dead) { q.shots++; q.on.struck(q.ctx, q.v, h); } // món chạy khi bị đánh mà đang khảm thì ăn theo cung của món chủ
    if (hitBy?.on.struck && !hitBy.dead && !(hitBy.frz > 0)) { hitBy.shots++; hitBy.on.struck(hitBy.ctx, hitBy.v, h); D.inReflect = false; this.fire(D, hitBy, { wave: hitBy.id === 'trong-dong' && hitBy.n === 0 }); D.inReflect = true; }
    this.emit(D, 'struckAny', h);
    D.inReflect = false;
  }
  // ───── nhịp
  step() {
    if (this.over) return;
    while (this.play?.length && this.play[0][0] <= this.n) { const x = this.play.shift(); if (x[1] === 'c') this.cord(); else this.release(x[2]); }
    this.time = ++this.n * DT;
    if (this.q.length) { const due = this.q.filter((d) => d.at <= this.time); if (due.length) { this.q = this.q.filter((d) => d.at > this.time); due.sort((a, b) => a.at - b.at); for (const d of due) d.fn(); } }
    const sudden = this.time > 38 ? 1 + (this.time - 38) * 0.12 : 1;
    this.hooks.urge = 1 + Math.max(0, this.time - Math.max(0.6, this.lastHit) - 0.7) * 1.3;
    this.hooks.early = Math.max(0, 1 - this.time / (this.open * 2)) * 5;
    const late = this.nf1 ? NOFALL : LATE; if (this.small && this.time > late.at) { if (this.hurry === 1) this.ev({ k: 'late' }); this.hurry = 1 + late.grow * (this.time - late.at); }
    for (const t of this.t) {
      const f = this.t[1 - t.side];
      t.dcG = sudden * this.hurry; t.derive();
      if (this.small && this.time > LATE.end) t.spin -= (this.time - LATE.end) * 250 * DT;
      if (t.decayAdd) t.w -= Math.sign(t.w) * t.decayAdd / 100 * W100 * DT;
      if (t.sky) { t.skyT += DT; const k = Math.min(1, t.skyT / t.skyDur); t.z = t.skyH * Math.min(1, Math.sin(Math.min(1, k * 1.25) * Math.PI / 2)) * (k > 0.86 ? (1 - k) / 0.14 : 1); t.ang += t.w * DT; }
      else stepBody(t, f, this.R, this.hooks);
      if (t.stun > 0 && (t.stun = Math.max(0, t.stun - DT)) === 0) t.stFree = this.time + Math.min(STEADY.t, STEADY.x * (this.time - t.stAt)); t.slow = Math.max(0, t.slow - DT); t.ghost = Math.max(0, t.ghost - DT); t.wallT -= DT;
      if (t.burn > 0 && this.n % 60 === 0) {
        const s = t.burnSrc; this.triTick(t, this.damage(s, t, t.burn * 0.26 * (1 + s.mods.burnAmp) * (s.spec.burnK || 1) /* Hành Trình: chương sau địch cứng hơn nên lửa và độc cắn đau hơn (data/road.js DOTS); nhân ở vết cắn, không nhân số đang cháy, kẻo bị hất ngược cũng đau theo */, { dot: 1, flat: 1 }));
        t.burn = t.burn < 1 ? 0 : t.burn * (1 - 0.1 * (1 - Math.min(0.85, s.mods.burnKeep))) - 0.1; this.emit(s, 'foeBurnTick');
      }
      // Độc: xuyên Giáp, không tự tan; vá khoá thì bớt độc.
      if (t.poison > 0 && this.n % 120 === 60) { const g = t.shield; t.shield = 0; t.behind = g > 0; const n = this.damage(t.poisonSrc, t, t.poison * 0.5 * (t.poisonSrc?.spec.poisonK || 1), { dot: 2, flat: 1 }); if (t.bondP) { t.bondP = Math.min(t.bondP, t.poison); t.bondC.dmg += n * t.bondP / t.poison; } t.shield = g; this.triTick(t, n); if (t.poisonSrc?.bonds && !this.over) this.bondBite(t.poisonSrc, t); }
      if (t.regen > 0 && this.n % 120 === 30) this.repair(t, t.regen);
      if (this.n % 120 === 0) this.emit(t, 'tick');
      if (!t.stun && !t.sky && t.state === 'spin') for (const p of t.parts) if (p.frz > 0) { p.frz -= DT; if (p.frz <= 0) { p.frFree = this.time + Math.min(STEADY.ice, STEADY.x * (this.time - p.frAt)); this.ev({ k: 'thaw', side: t.side, part: p }); } } else if (p.cd && !p.dead) { p.cdT += t.slow > 0 ? DT * (1 - 0.6 * t.slowK) : DT; if (p.cdT >= p.cd && !this.hot(t, p)) { p.cdT = 0; p.cdAt = this.time; p.shots++; p.flash = this.time; (p.auto ? p.on.hit : p.on.cd)(p.ctx, p.v); this.fire(t, p, { cd: 1 }); this.ev({ k: 'use', side: t.side, part: p }); } }
      this.rage(t, 6.2 * DT);
      if (!t.halfDone && t.spin < 50) { t.halfDone = true; this.emit(t, 'half'); }
      if (!t.lowDone && t.spin < 30) { t.lowDone = true; this.emit(t, 'low'); this.ev({ k: 'low', side: t.side }); }
      if (t.hand && t.rdy == null && t.energy >= 100 && this.time > 2.5 && t.state === 'spin') { t.rdy = this.time; this.ev({ k: 'ready', side: t.side }); }
      if (t.energy >= 100 && (!t.hand || t.rel != null || this.time - t.rdy >= HAND.wait) && !t.stun && !t.sky && !f.sky && this.time > 2.5 && this.time - (this.ultAt ?? -9) > 2.4 && t.state === 'spin' && f.state === 'spin') {
        this.ultAt = this.time; // hai chiêu cuối không nổ chồng nhau, chiêu nào cũng được xem trọn
        t.energy = 0; t.ults++; const g = t.rel, k = t.auto ? HAND.self : !t.hand ? 1 : g == null ? HAND.auto : t.relK, ctr = t.ctr; t.rdy = t.rel = t.ctr = null; if (ctr === 2) { f.energy = Math.max(0, f.energy - 60); this.ev({ k: 'counter', side: 0 }); this.stun(f, 0.8); } else if (ctr) { f.energy = Math.max(0, f.energy - HAND.cut); this.stun(f, 0.35); } this.ev({ k: 'ult', side: t.side, core: t.spec.core || 'thep', g, x: k }); this.emit(t, 'ult'); t.core.ult(this, t, f, t.scale * k);
      }
      if (t.shield > 0) t.shield = Math.max(0, t.shield - t.lockMax * 0.004 * DT);
    }
    const [A, B] = this.t;
    if (!A.sky && !B.sky && A.state === 'spin' && B.state === 'spin') { const h = collide(A, B, this.R, this.hooks); if (h) this.contact(h); }
    // sức quay mất vì hút, vì va hay vì cạ sàn đều theo nhịp mở màn
    if (this.time < this.open * 0.72) for (const t of this.t) { const a = t.spin1 ?? t.spin, b = t.spin; if (b < a) t.spin = a - (a - b) * this.early(a / 100); t.spin1 = t.spin; }
    this.check();
  }
  check() {
    if (this.nofall) for (const t of this.t) if (t.state === 'stop' || (t.state === 'spin' && t.spin < NOFALL.floor)) { if (t.state === 'stop') { t.state = 'spin'; t.lx *= 0.4; t.ly *= 0.4; } t.spin = Math.max(t.spin, NOFALL.floor); }
    for (const t of this.t) if (t.state === 'stop') {
      let saved = false;
      for (const p of t.parts) if (p.on?.stopping?.(p.ctx, p.v)) { saved = true; break; }
      if (saved) t.state = 'spin';
    }
    const [A, B] = this.t, la = A.state !== 'spin', lb = B.state !== 'spin';
    if (!la && !lb && this.time < (this.nofall ? (this.nf1 ? NOFALL.end : NOFALL.end2) : C.tMax)) return;
    let win;
    if (la !== lb) win = la ? 1 : 0;
    else { const s = (t) => (t.lock + (this.nofall ? t.shield * NOFALL.count : 0)) / t.lockMax + (this.nofall ? 0 : t.spin / 100) + (t.state === 'spin' ? 5 : 0); win = s(A) >= s(B) ? 0 : 1; }
    const L = this.t[1 - win], how = la || lb ? { burst: 'burst', out: 'out', stop: 'spin' }[L.state] || 'spin' : 'time';
    this.over = true;
    this.result = { win, how, ...(this.tape.length && { tape: this.tape }), time: this.time, hits: this.hits, gold: A.gold, tale: this.tale, ...(this.t.some((t) => t.spec.bonds) && { bonds: this.t.map((t) => (t.bonds || []).map((c) => ({ link: c.k, at: [...c.at], size: c.size, big: c.big, times: c.no, dmg: Math.round(c.dmg), share: Math.round(100 * c.dmg / Math.max(1, t.dealt)) })).sort((x, y) => y.dmg - x.dmg)) }), max: this.t.map((t) => Math.round(t.lockMax)), left: Math.max(0, B.lock / B.lockMax), mine: Math.max(0, A.lock / A.lockMax), total: this.t.map((t) => Math.round(t.dealt)), ults: this.t.map((t) => t.ults), parts: this.t.map((t) => [...t.parts.filter((p) => p.dmg > 0).map((p) => ({ id: p.id, dmg: Math.round(p.dmg), slot: p.slot, tier: p.tier })), ...Object.entries(t.by || {}).filter((x) => x[1] >= 1).map(([id, n]) => ({ id, dmg: Math.round(n), slot: 'sum', tier: 0 }))].sort((x, y) => y.dmg - x.dmg)),
      guard: this.t.map((t) => [...t.parts.map((p) => ({ id: p.id, arm: Math.round(p.arm), fix: Math.round(p.fix), hold: +(p.hold || 0).toFixed(1), slot: p.slot, tier: p.tier })), { id: 'other', arm: Math.round(t.arm0 || 0), fix: Math.round(t.fix0 || 0), slot: 'sum', tier: 0 }].filter((p) => p.arm + p.fix + (p.hold || 0) > 0).sort((x, y) => y.arm + y.fix - x.arm - x.fix)),
      shots: this.t.map((t) => t.parts.filter((p) => p.shots > 0 && PART[p.id]).map((p) => ({ id: p.id, n: p.shots, slot: p.slot, tier: p.tier })).sort((x, y) => y.n - x.n)) };
    this.ev({ k: 'ko', by: L.blow, side: L.side, how, x: L.x, y: L.y, vx: L.vx, vy: L.vy });
  }
}
/** Mỗi nấc tôi luyện: món ra đòn mạnh thêm 12%. */
export const PLUS_K = 0.12;
export function runMatch(a, b, seed) { const m = new Match(a, b, seed); while (!m.over) { m.step(); m.events.length = 0; } return m.result; }
