// M5-A: classes, levels, skill trees, the skill bar, job change, and casting. All rules are server-side; the client
// only shows `cls` state and plays `fx` events.
//   client -> server: pickClass {id} · learn {id} · cast {slot|id, dir?} · jobChange {op: start|claim|cancel, branch?}
//                     bar {slot, id} · ap {luc,khe,tri,ben} · respec {kind: sp|ap|branch, tier?, branch?}
//   server -> client: cls {...full state | part: true, res, khi, cd} · fx {k, who, sk, o, d, ...}
// Other modules award experience with `this.grantXp(c, n, why)` (why: 'kill' | 'craft' | 'quest' | ...).
// Skills hit creatures only through `damageMob` (mobs.js) and never touch players or NPCs: targets come from
// `this.mobs` filtered by isFoe(); there is no PvP.
import { ID, SOLID } from '../shared/blocks.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { FAUNA } from '../shared/data/fauna.js?v=20261223a';
import { addItem, countItem, removeItem } from '../shared/inventory.js?v=20261223a';
import { MAX_HP } from './play.js?v=20261223a';
import { passiveSum } from '../shared/classmods.js?v=20261223a';
import {
  CLASSES, SKILLS, TIER_LEVEL, TIER_CAP, BAR_SLOTS, RE_PICK_MS, TRIALS, STATS, need, resMax, lvFactor, treeFor, jobName,
} from '../shared/data/classes.js?v=20261223a';

const FX_RANGE = 96, DT_FIELDS = 0.1;
// a creature a skill may hurt: a real creature, not an NPC or a townsperson (NPCs are immortal: GDD §3.8)
const isFoe = m => m.hp > 0 && FAUNA[m.sp] && !m.npc && !m.invuln && !m.friendly && !m.townsfolk;
const now = () => Date.now();
const num = v => (Number.isFinite(+v) ? +v : 0);
const FLAGS = new Set(['invuln', 'noFall', 'calm']);   // buff keys that are on/off, not scaled by skill level

export const newCls = () => ({
  v: 1, id: null, tier: 1, branch: null, level: 1, xp: 0, ap: 0, pts: { luc: 0, khe: 0, tri: 0, ben: 0 }, sp: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  skills: {}, bar: new Array(BAR_SLOTS).fill(null), pickedAt: 0, trial: null, crafted: {}, free: null, freeReset: {}, lastStand: 0,
});

export function installClasses(Server) {
  const P = Server.prototype;

  P.cls = function (c) {
    const p = c.player; if (!p.cls) p.cls = newCls();
    const K = p.cls; while (K.bar.length < BAR_SLOTS) K.bar.push(null); K.bar.length = BAR_SLOTS; return K;   // a bar saved with 6 slots grows to 8
  };
  P.clsErr = function (c, text) { c.send({ t: 'cls', err: text }); return false; };
  P.clsMaxHp = function (p) { return MAX_HP + ((p.stats && p.stats.hp) || 0); };
  P.clsLevelCap = K => TIER_CAP[K.tier];

  // ---- derived numbers ---------------------------------------------------------------------------------------------
  // everything the learned passives and the running buffs add, summed by key
  P.clsMods = function (c) {
    const K = this.cls(c), M = passiveSum(K.skills), t = now();
    if (c.buffs) for (const b of c.buffs) if (b.until > t) for (const k in b.mods) M[k] = (M[k] || 0) + b.mods[k];
    return M;
  };
  P.clsHpBonus = function (c) { const K = this.cls(c), M = this.clsMods(c); return Math.round(MAX_HP * (M.hpPct || 0)) + 4 * K.pts.ben; };
  P.clsApplyStats = function (c) { const p = c.player; if (!p.stats) return; p.stats.hp = (c.gearHp || 0) + this.clsHpBonus(c); };
  // weapon damage a skill percentage is taken from (CLASSES.md: "% vũ khí"): the held tool, at least 3, plus gear attack
  P.clsWeapon = function (p) { const h = p.inv && p.inv.slots[p.sel | 0], tool = h && ITEMS[h.id] && ITEMS[h.id].tool; return Math.max(3, tool ? tool.dmg : 0) + ((p.stats && p.stats.atk) || 0); };

  // ---- state to the client -----------------------------------------------------------------------------------------
  P.sendCls = function (c, part) {
    const p = c.player, K = this.cls(c), t = now(); c.res ??= resMax(K.level);
    if (part) { c.send({ t: 'cls', part: true, res: Math.floor(c.res), resMax: resMax(K.level), khi: c.khi | 0 }); return; }
    this.clsApplyStats(c);
    const cd = {}; if (c.cd) for (const id in c.cd) if (c.cd[id] > t) cd[id] = c.cd[id] - t;
    const next = K.tier < 5 ? { tier: K.tier + 1, level: TIER_LEVEL[K.tier + 1], trial: TRIALS[K.id] && TRIALS[K.id][K.tier + 1] || null } : null;
    c.send({
      t: 'cls', id: K.id, tier: K.tier, branch: K.branch, level: K.level, xp: K.xp, need: K.level >= 100 ? 0 : need(K.level), cap: TIER_CAP[K.tier], ap: K.ap, pts: K.pts,
      sp: K.sp, skills: K.skills, bar: K.bar, trial: K.trial, res: Math.floor(c.res), resMax: resMax(K.level), khi: c.khi | 0, cd, next,
      job: { vi: jobName(K.id, K.tier, K.branch, 'vi'), en: jobName(K.id, K.tier, K.branch, 'en') }, repick: !!K.id && K.tier === 1 && t - K.pickedAt < RE_PICK_MS,
    });
  };
  P.clsTouch = function (c) { c.clsDirty = true; };
  P.clsFx = function (c, ev) {
    const p = c.player; ev.t = 'fx'; ev.who = c.id;
    for (const o of this.conns.values()) if (o.player && o.player.dim === p.dim && Math.hypot(o.player.pos[0] - p.pos[0], o.player.pos[2] - p.pos[2]) < FX_RANGE) o.send(ev);
  };

  // ---- experience --------------------------------------------------------------------------------------------------
  // The API other modules call: this.grantXp(c, n, 'quest'). Returns the number of levels gained. At the tier's level
  // cap the bar stays full until the job change (A-31).
  P.grantXp = function (c, n, why = 'other') {
    const p = c.player; if (!p) return 0; n = Math.round(num(n)); if (n <= 0) return 0;
    const K = this.cls(c); p.xp = (p.xp || 0) + n;
    let up = 0; K.xp += n;
    up = this.clsLevelUp(c);
    if (up) { this.clsFx(c, { k: 'levelup', o: [p.pos[0], p.pos[1], p.pos[2]], lv: K.level }); this.sendStat(c); }
    this.clsTouch(c);
    return up;
  };
  P.clsLevelUp = function (c) {
    const K = this.cls(c), cap = TIER_CAP[K.tier]; let up = 0;
    while (K.level < cap && K.xp >= need(K.level)) { K.xp -= need(K.level); K.level++; K.ap += 5; K.sp[K.tier]++; up++; }
    if (K.level >= cap) K.xp = Math.min(K.xp, Math.max(0, need(K.level) - 1));
    if (up) { const p = c.player; p.hp = Math.max(p.hp, Math.min(this.clsMaxHp(p), p.hp + 10)); }
    return up;
  };
  P.classKill = function (c, m) {
    const K = this.cls(c), F = FAUNA[m.sp];
    if (K.trial && F && F.hostile >= 1 && K.trial.kills < K.trial.need) { K.trial.kills++; this.clsTouch(c); }
  };
  P.craftXp = function (c, itemId) {
    const K = this.cls(c); if (K.crafted[itemId]) return;
    K.crafted[itemId] = 1; this.grantXp(c, 3 + 2 * ((ITEMS[itemId] && ITEMS[itemId].era) || 1), 'craft');
  };

  // ---- messages ----------------------------------------------------------------------------------------------------
  P.onClassMsg = function (c, m) {
    const p = c.player; if (!p || p.dead) return;
    switch (m.t) {
      case 'pickClass': return this.clsPick(c, m);
      case 'learn': return this.clsLearn(c, m);
      case 'cast': return this.clsCast(c, m);
      case 'jobChange': return this.clsJob(c, m);
      case 'bar': return this.clsBar(c, m);
      case 'ap': return this.clsAp(c, m);
      case 'respec': return this.clsRespec(c, m);
    }
  };

  P.clsPick = function (c, m) {
    const K = this.cls(c), id = String(m.id); if (!CLASSES[id]) return this.clsErr(c, 'Không có lớp này');
    if (K.id === id) return this.sendCls(c);
    if (K.id && !(K.tier === 1 && now() - K.pickedAt < RE_PICK_MS)) return this.clsErr(c, 'Đã quá 30 phút đầu, không đổi lớp được nữa');
    K.id = id; if (!K.pickedAt) K.pickedAt = now();   // the 30 minutes run from the first pick
    K.skills = {}; K.bar.fill(null); K.sp[1] = K.level - 1; K.trial = null; K.branch = null; K.free = null;
    // a free first level of the class's first active skill, so a new character can fight at once
    const first = treeFor(id, 1, null)[0].skills.map(s => SKILLS[s]).find(s => s.type === 'C');
    if (first) { K.skills[first.id] = 1; K.bar[0] = first.id; K.free = first.id; }
    c.cd = {}; c.fields = []; c.buffs = []; c.khi = 0; c.res = resMax(K.level);
    this.sendCls(c);
  };

  P.clsLearn = function (c, m) {
    const K = this.cls(c), s = SKILLS[m.id]; if (!K.id) return this.clsErr(c, 'Hãy chọn lớp trước');
    if (!s || (s.cls !== K.id && s.cls !== '*')) return this.clsErr(c, 'Kỹ năng không thuộc lớp của bạn');
    if (s.tier > K.tier) return this.clsErr(c, 'Chưa chuyển job tới bậc này');
    if (s.tier >= 2 && s.tier <= 4 && s.branch !== K.branch) return this.clsErr(c, 'Kỹ năng của nhánh khác');
    const lv = K.skills[s.id] | 0; if (lv >= s.max) return this.clsErr(c, 'Kỹ năng đã đạt cấp tối đa');
    if (s.req && (K.skills[s.req.id] | 0) < s.req.lv) return this.clsErr(c, `Cần ${SKILLS[s.req.id].vi} cấp ${s.req.lv} trước`);
    if (K.sp[s.tier] < 1) return this.clsErr(c, 'Hết điểm kỹ năng của bậc này');
    K.sp[s.tier]--; K.skills[s.id] = lv + 1;
    if (s.type === 'C' && !K.bar.includes(s.id)) { const i = K.bar.indexOf(null); if (i >= 0) K.bar[i] = s.id; }
    this.sendCls(c); this.sendStat(c);
  };

  P.clsBar = function (c, m) {
    const K = this.cls(c), i = m.slot | 0; if (i < 0 || i >= BAR_SLOTS) return;
    if (m.id === null || m.id === undefined) { K.bar[i] = null; return this.sendCls(c); }
    const s = SKILLS[m.id]; if (!s || s.type !== 'C' || !(K.skills[s.id] | 0)) return this.clsErr(c, 'Chưa học kỹ năng này');
    const j = K.bar.indexOf(s.id); if (j >= 0) K.bar[j] = K.bar[i];
    K.bar[i] = s.id; this.sendCls(c);
  };

  P.clsAp = function (c, m) {
    const K = this.cls(c); let spend = 0; const add = {};
    for (const k of STATS) { add[k] = Math.max(0, m[k] | 0); spend += add[k]; }
    if (spend < 1 || spend > K.ap) return this.clsErr(c, 'Không đủ điểm tố chất');
    for (const k of STATS) K.pts[k] += add[k]; K.ap -= spend; this.sendCls(c); this.sendStat(c);
  };

  // ---- job change ---------------------------------------------------------------------------------------------------
  // start: needs the level of the next tier; opens a trial (kills of hostile creatures and items to hand in).
  // claim: kills done and items in the bag -> the new job. Tier 2 picks a branch. Tiers 3-5 use the same code (A-34).
  // The Thầy Nghề NPC (M5-B) calls this the same way; until then there is no distance check.
  P.clsJob = function (c, m) {
    const K = this.cls(c); if (!K.id) return this.clsErr(c, 'Hãy chọn lớp trước');
    if (m.op === 'cancel') { K.trial = null; return this.sendCls(c); }
    const next = K.tier + 1; if (next > 5) return this.clsErr(c, 'Đã ở bậc cao nhất');
    if (m.op === 'start') {
      if (K.level < TIER_LEVEL[next]) return this.clsErr(c, `Cần đạt cấp ${TIER_LEVEL[next]} để chuyển job`);
      const branch = next === 2 ? String(m.branch) : K.branch;
      if (next === 2 && branch !== 'a' && branch !== 'b') return this.clsErr(c, 'Hãy chọn một nhánh');
      const T = TRIALS[K.id][next];
      K.trial = { tier: next, branch: next === 5 ? null : branch, kills: 0, need: T.kills, items: T.items, vi: T.vi };
      return this.sendCls(c);
    }
    if (m.op === 'claim') {
      const T = K.trial; if (!T || T.tier !== next) return this.clsErr(c, 'Chưa nhận Thử Thách Nghề');
      if (K.level < TIER_LEVEL[next]) return this.clsErr(c, `Cần đạt cấp ${TIER_LEVEL[next]} để chuyển job`);
      if (T.kills < T.need) return this.clsErr(c, `Mới hạ ${T.kills}/${T.need} quái`);
      const p = c.player, items = T.items.filter(([k]) => ITEM[k] !== undefined);
      for (const [k, n] of items) if (countItem(p.inv, id => id === ITEM[k]) < n) return this.clsErr(c, `Thiếu ${ITEMS[ITEM[k]].vi} ×${n}`);
      for (const [k, n] of items) removeItem(p.inv, id => id === ITEM[k], n);
      K.tier = next; K.branch = T.branch; K.sp[next] += 3; K.trial = null;
      if (next === 2) { const left = addItem(p.inv, ITEM[CLASSES[K.id].weapon], 1, { dur: 600 }); if (left) this.spawnDrop(c.key, p.dim, [p.pos[0], p.pos[1] + 1, p.pos[2]], { id: ITEM[CLASSES[K.id].weapon], n: 1 }, 0); }
      this.clsLevelUp(c);
      this.clsFx(c, { k: 'job', o: [p.pos[0], p.pos[1], p.pos[2]], tier: next, cls: K.id, job: jobName(K.id, K.tier, K.branch, 'vi') });
      this.sendInv(c); this.sendCls(c); this.sendStat(c);
    }
  };

  // ---- resets: Bình Quên Lãng (AP), Sách Quên Kỹ (SP of one tier), Sách Đổi Hướng (branch). The first SP reset of a tier is free.
  P.clsRespec = function (c, m) {
    const K = this.cls(c), p = c.player; if (!K.id) return this.clsErr(c, 'Hãy chọn lớp trước');
    const take = key => removeItem(p.inv, id => id === ITEM[key], 1);
    const refund = tiers => {
      for (const id in K.skills) { const s = SKILLS[id]; if (!s || !tiers.includes(s.tier)) continue; const keep = id === K.free ? 1 : 0; K.sp[s.tier] += K.skills[id] - keep; if (keep) K.skills[id] = 1; else delete K.skills[id]; }
      K.bar = K.bar.map(id => (id && K.skills[id] ? id : null));
    };
    if (m.kind === 'ap') {
      if (!K.freeReset.ap) K.freeReset.ap = 1; else if (!take('binh_quen_lang')) return this.clsErr(c, 'Cần Bình Quên Lãng');
      for (const k of STATS) { K.ap += K.pts[k]; K.pts[k] = 0; }
    } else if (m.kind === 'sp') {
      const t = m.tier | 0; if (t < 1 || t > K.tier) return this.clsErr(c, 'Bậc không hợp lệ');
      if (!K.freeReset[t]) K.freeReset[t] = 1; else if (!take('sach_quen_ky')) return this.clsErr(c, 'Cần Sách Quên Kỹ');
      refund([t]);
    } else if (m.kind === 'branch') {
      if (K.tier < 2) return this.clsErr(c, 'Chưa có nhánh để đổi');
      const b = String(m.branch); if ((b !== 'a' && b !== 'b') || b === K.branch) return this.clsErr(c, 'Hãy chọn nhánh còn lại');
      if (!take('sach_doi_huong')) return this.clsErr(c, 'Cần Sách Đổi Hướng');
      refund([2, 3, 4]); K.branch = b;
    } else return;
    this.sendInv(c); this.sendCls(c); this.sendStat(c);
  };

  // Bùa Tẩy Ấn (economy.js useRespec): 'all' gives back every skill point of every tier, 'branch' swaps to the other
  // branch and gives back tiers 2-4; the charm is the price, so no book is taken here
  P.resetSkills = function (c, kind) {
    const K = this.cls(c); if (!K.id) return this.clsErr(c, 'Hãy chọn lớp trước');
    const tiers = kind === 'branch' ? [2, 3, 4] : [1, 2, 3, 4, 5];
    if (kind === 'branch') { if (K.tier < 2) return this.clsErr(c, 'Chưa có nhánh để đổi'); K.branch = K.branch === 'a' ? 'b' : 'a'; }
    for (const id in K.skills) { const sk = SKILLS[id]; if (!sk || !tiers.includes(sk.tier)) continue; const keep = id === K.free ? 1 : 0; K.sp[sk.tier] += K.skills[id] - keep; if (keep) K.skills[id] = 1; else delete K.skills[id]; }
    K.bar = K.bar.map(id => (id && K.skills[id] ? id : null));
    this.sendCls(c); this.sendStat(c); return true;
  };

  // ---- casting --------------------------------------------------------------------------------------------------------
  const dirOf = (p, m) => {
    let d = Array.isArray(m.dir) && m.dir.length === 3 && m.dir.every(Number.isFinite) ? m.dir : null;
    if (!d) { const cp = Math.cos(p.pitch || 0); d = [Math.cos(p.yaw || 0) * cp, Math.sin(p.pitch || 0), Math.sin(p.yaw || 0) * cp]; }
    const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l];
  };
  const center = m => [m.pos[0], m.pos[1] + 0.6, m.pos[2]];
  const kindOf = s => { const sp = s.spec; return sp.p === 'melee' || sp.p === 'dash' || (sp.p === 'area' && sp.at === 'self') ? 'melee' : 'ranged'; };

  P.clsFoes = function (p) { const out = []; for (const m of this.mobs.values()) if (m.dim === p.dim && isFoe(m)) out.push(m); return out; };

  // the damage of one hit of skill s (percentage `pct` of the weapon) on creature m, through the shared mob damage path
  P.clsStrike = function (c, s, m, pct, opt = {}) {
    const p = c.player, K = this.cls(c), M = this.clsMods(c), t = now(), ranged = kindOf(s) === 'ranged';
    let mult = lvFactor(K.skills[s.id] || 1, s.max) * (1 + K.pts.tri * 0.01 + (ranged ? K.pts.khe : K.pts.luc) * 0.01);
    mult *= 1 + (M.dmg || 0) + (M.nextDmg || 0) + (M.dmgPerKhi || 0) * (c.khi | 0) + (M.dmgPerMinion || 0) * this.clsMinions(c);
    if (m.mark && m.mark.until > t && m.mark.by === c.id) mult *= 1 + m.mark.bonus;
    let dmg = this.clsWeapon(p) * pct * mult;
    const crit = Math.random() * 100 < 5 + (M.crit || 0) + K.pts.khe * 0.3; if (crit) dmg *= 1.6 + (M.critDmg || 0);
    const got = this.damageMob(c, m, dmg, { crit, kb: opt.kb ?? 0, from: opt.from });
    if (s.spec.stun && (s.spec.stunChance === undefined || Math.random() < s.spec.stunChance)) this.clsStun(m, s.spec.stun);
    if (s.spec.taunt) { m.hurtBy = c.id; m.hurtAt = t + s.spec.taunt * 1000; if (m.hp > 0 && FAUNA[m.sp].hostile === 2) { m.state = 'chase'; m.target = c.id; } }
    if (s.spec.calm) m.calmUntil = t + 8000;
    if (s.spec.burn && m.hp > 0) this.clsBurn(c, m, this.clsWeapon(p) * s.spec.burn * lvFactor(K.skills[s.id] || 1, s.max), (s.spec.burnDur || 3) * 1000);
    if (s.spec.mark) m.mark = { by: c.id, until: t + s.spec.mark.dur * 1000, bonus: s.spec.mark.bonus };
    if (kindOf(s) === 'melee' && (M.khi || 0) > 0 && !s.spec.noKhi) c.khi = Math.min(5, (c.khi | 0) + 1);
    return got;
  };
  // burning: a damage-over-time the 10 Hz tick pays every half second (Ụ Pháo Lửa; Đạn Cháy at tier 4 will use it too)
  P.clsBurn = function (c, m, perSec, ms) { m.burn = { by: c.id, per: perSec, until: now() + ms, acc: 0 }; (this.burning ??= new Set()).add(m); };
  P.clsStun = function (m, sec) {
    this.stuns ??= new Map(); const until = now() + sec * 1000, e = this.stuns.get(m.id);
    if (e) { e.until = Math.max(e.until, until); return; }
    this.stuns.set(m.id, { until, was: !!m.frozen }); m.frozen = true;
  };
  P.clsMinions = function (c) { let n = 0; if (c.fields) for (const f of c.fields) if (f.kind === 'minion') n += f.count; return n; };

  // first solid block along a ray (so ground-targeted skills land on what you aim at); returns the point
  P.clsAimPoint = function (p, dir, maxD) {
    const e = [p.pos[0], p.pos[1] + 1.6, p.pos[2]]; let last = e;
    for (let d = 0.5; d <= maxD; d += 0.5) {
      const q = [e[0] + dir[0] * d, e[1] + dir[1] * d, e[2] + dir[2] * d];
      if (SOLID[this.mobBlock(p.dim, q[0], q[1], q[2])]) return last;
      last = q;
    }
    return last;
  };

  P.clsCast = function (c, m) {
    const p = c.player, K = this.cls(c); if (!K.id) return this.clsErr(c, 'Hãy chọn lớp trước');
    const id = m.id || K.bar[m.slot | 0], s = SKILLS[id], lv = s ? K.skills[id] | 0 : 0;
    if (!s || s.type !== 'C' || !lv) return this.clsErr(c, 'Chưa học kỹ năng này');
    const t = now(); c.cd ??= {}; c.res ??= resMax(K.level);
    if ((c.cd[id] || 0) > t) return this.clsErr(c, 'Kỹ năng đang hồi chiêu');
    if ((c.gcd || 0) > t) return false;
    const khiCost = typeof s.cost === 'string' ? +s.cost.slice(1) : 0, resCost = khiCost ? 0 : s.cost;
    if (khiCost && (c.khi | 0) < khiCost) return this.clsErr(c, `Cần ${khiCost} Khí`);
    if (c.res < resCost) return this.clsErr(c, 'Không đủ Năng');
    c.res -= resCost; if (khiCost) c.khi -= khiCost;
    c.cd[id] = t + s.cd * 1000; c.gcd = t + 150;
    const sp = s.spec, dir = dirOf(p, m), eye = [p.pos[0], p.pos[1] + 1.6, p.pos[2]], f = lvFactor(lv, s.max);
    const ev = { k: sp.fx || sp.p, kind: sp.p, sk: id, o: eye, d: dir, hits: [] };
    const hit = mob => { if (ev.hits.length < 10) ev.hits.push(center(mob).map(v => +v.toFixed(2))); };
    switch (sp.p) {
      case 'melee': {
        let pct = sp.pct, step = 0;
        if (sp.combo) { const cb = c.combo; step = cb && cb.id === id && cb.until > t ? (cb.n + 1) % sp.combo.length : 0; c.combo = { id, n: step, until: t + 1500 }; pct = sp.combo[step]; ev.step = step; }
        const hits = sp.hits || 1, cosA = Math.cos((sp.arc || 90) * Math.PI / 360), dh = Math.hypot(dir[0], dir[2]) || 1, hx = dir[0] / dh, hz = dir[2] / dh;
        const list = [];
        for (const mob of this.clsFoes(p)) {
          const dx = mob.pos[0] - p.pos[0], dz = mob.pos[2] - p.pos[2], hd = Math.hypot(dx, dz);
          if (hd > sp.range + 0.5 || Math.abs(mob.pos[1] + 0.5 - eye[1]) > 2.6) continue;
          if (hd > 0.4 && (dx * hx + dz * hz) / hd < cosA) continue;
          list.push([hd, mob]);
        }
        list.sort((a, b) => a[0] - b[0]);
        const M = this.clsMods(c);
        for (const [, mob] of list.slice(0, 12)) {
          let reps = hits; if (M.doubleHit && Math.random() < M.doubleHit) reps++;
          for (let i = 0; i < reps && mob.hp > 0; i++) this.clsStrike(c, s, mob, pct, { kb: i === 0 ? sp.kb : 0 });
          hit(mob);
        }
        ev.r = sp.range; break;
      }
      case 'proj': {
        const n = sp.n || 1, M = this.clsMods(c), limit = 1 + (sp.pierce || 0) + Math.round(M.pierce || 0), foes = this.clsFoes(p);
        let maxT = sp.range, ends = [];
        for (let i = 0; i < n; i++) {
          let d = dir; if (n > 1 && sp.spread) { const a = (i - (n - 1) / 2) * sp.spread * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); d = [dir[0] * ca - dir[2] * sa, dir[1], dir[0] * sa + dir[2] * ca]; }
          let tb = sp.range;
          if (!sp.ignoreBlocks) for (let k = 0.5; k < sp.range; k += 0.5) if (SOLID[this.mobBlock(p.dim, eye[0] + d[0] * k, eye[1] + d[1] * k, eye[2] + d[2] * k)]) { tb = k; break; }
          const got = [];
          for (const mob of foes) {
            if (mob.hp <= 0) continue;
            const v = [mob.pos[0] - eye[0], mob.pos[1] + 0.6 - eye[1], mob.pos[2] - eye[2]], tt = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
            if (tt < 0 || tt > tb) continue;
            const px = v[0] - d[0] * tt, py = v[1] - d[1] * tt, pz = v[2] - d[2] * tt;
            if (Math.hypot(px, py, pz) > (sp.width || 1) / 2 + 0.9) continue;   // creatures are about 1.8 m wide and tall in the ray's eyes
            got.push([tt, mob]);
          }
          got.sort((a, b) => a[0] - b[0]);
          const used = got.slice(0, limit);
          for (const [, mob] of used) { this.clsStrike(c, s, mob, sp.pct, { kb: 0, from: [eye[0], eye[2]] }); hit(mob); }
          const end = used.length === limit ? used[used.length - 1][0] : tb; ends.push(+end.toFixed(2));
        }
        ev.n = n; ev.spread = sp.spread || 0; ev.len = Math.max(...ends); ev.w = sp.width || 1; break;
      }
      case 'area': {
        const at = sp.at === 'aim' ? this.clsAimPoint(p, dir, sp.aimRange) : [p.pos[0], p.pos[1] + 0.9, p.pos[2]];
        ev.at = at.map(v => +v.toFixed(2)); ev.r = sp.r;
        if (sp.zone) { this.clsField(c, { kind: 'zone', sk: id, spec: sp, pos: at, r: sp.r, pct: sp.zone.pctPerSec * 0.5, rate: 0.5, until: t + sp.zone.dur * 1000 }, 99); ev.dur = sp.zone.dur; break; }
        const mc = sp.perMinion ? Math.max(1, this.clsMinions(c)) : 1;
        for (const mob of this.clsFoes(p)) {
          if (Math.hypot(mob.pos[0] - at[0], mob.pos[1] + 0.6 - at[1], mob.pos[2] - at[2]) > sp.r + 0.5) continue;
          if (sp.pct > 0) this.clsStrike(c, s, mob, sp.pct * mc, { kb: sp.kb, from: [at[0], at[2]] });
          else { this.clsStrikeUtil(c, s, mob); }
          hit(mob);
        }
        if (sp.frags) {   // Bình Hơi Nổ: shards of the canister fly to creatures near the blast, a few each
          const near = this.clsFoes(p).filter(m => Math.hypot(m.pos[0] - at[0], m.pos[1] + 0.6 - at[1], m.pos[2] - at[2]) <= sp.r + 2.5);
          for (let i = 0; i < sp.frags && near.length; i++) { const mob = near[i % near.length]; if (mob.hp > 0) { this.clsStrike(c, s, mob, sp.fragPct, { kb: 0, from: [at[0], at[2]] }); hit(mob); } }
          ev.frags = sp.frags;
        }
        if (sp.consume) c.fields = (c.fields || []).filter(q => q.kind !== 'minion');
        break;
      }
      case 'dash': this.clsDash(c, s, dir, ev); break;
      case 'heal': {
        const mx = this.clsMaxHp(p), add = mx * sp.pct * f; p.hp = Math.min(mx, p.hp + add); this.sendStat(c); ev.amt = Math.round(add);
        if (sp.fixR) for (const q of c.fields || []) if ((q.kind === 'turret' || q.kind === 'mine') && Math.hypot(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2]) <= sp.fixR) { q.until += sp.fixLife * 1000; ev.fixed = (ev.fixed | 0) + 1; }   // Sửa Nóng: a turret near you lasts longer
        break;
      }
      case 'shield': { const mx = this.clsMaxHp(p); c.shield = { hp: mx * sp.pct * f, max: mx * sp.pct * f, until: t + sp.dur * 1000 }; ev.dur = sp.dur; break; }
      case 'buff': case 'util': {
        const mods = {}; for (const k in sp.mods || {}) mods[k] = FLAGS.has(k) ? sp.mods[k] : sp.mods[k] * f;
        c.buffs = (c.buffs || []).filter(b => b.id !== id && b.until > t); c.buffs.push({ id, until: t + sp.dur * 1000, mods });
        if (mods.invuln) c.invulnUntil = Math.max(c.invulnUntil || 0, t + sp.dur * 1000);
        if (mods.noFall) c.noFallUntil = t + sp.dur * 1000;
        ev.dur = sp.dur; break;
      }
      case 'summon': this.clsSummon(c, s, dir, ev); break;
      case 'wall': this.clsWall(c, s, dir, ev); break;
    }
    // "next shot" buffs (Nín Thở) are spent by the first damaging cast after them
    if (c.buffs && ev.hits.length) c.buffs = c.buffs.filter(b => !(b.mods.nextDmg && b.id !== id));
    this.clsFx(c, ev);
    c.send({ t: 'cls', part: true, res: Math.floor(c.res), resMax: resMax(K.level), khi: c.khi | 0, cast: { id, ms: s.cd * 1000 } });
    return true;
  };
  P.clsStrikeUtil = function (c, s, m) {   // pct 0 skills (taunt, calm, snare): only the status
    const sp = s.spec, t = now();
    if (sp.stun) this.clsStun(m, sp.stun);
    if (sp.taunt) { m.hurtBy = c.id; m.hurtAt = t + sp.taunt * 1000; if (FAUNA[m.sp].hostile === 2) { m.state = 'chase'; m.target = c.id; } }
    if (sp.calm) m.calmUntil = t + 8000;
  };

  // dash along the aim (flat), stopping before a wall; hurts what it passes through
  P.clsDash = function (c, s, dir, ev) {
    const p = c.player, sp = s.spec, dh = Math.hypot(dir[0], dir[2]) || 1, hx = dir[0] / dh, hz = dir[2] / dh, from = p.pos.slice();
    let x = p.pos[0], z = p.pos[2], y = p.pos[1], moved = 0;
    for (let d = 0.4; d <= sp.dist; d += 0.4) {
      const nx = from[0] + hx * d, nz = from[2] + hz * d;
      if (SOLID[this.mobBlock(p.dim, nx, y + 0.1, nz)] || SOLID[this.mobBlock(p.dim, nx, y + 1.1, nz)] || this.mobBlock(p.dim, nx, y + 0.1, nz) < 0) break;
      x = nx; z = nz; moved = d;
    }
    if (sp.up) { let up = 0; while (up < sp.up && !SOLID[this.mobBlock(p.dim, x, y + up + 2.1, z)] && this.mobBlock(p.dim, x, y + up + 2.1, z) >= 0) up++; y += up; c.noFallUntil = now() + 6000; }
    p.pos = [x, y, z]; if (sp.iframes) c.invulnUntil = Math.max(c.invulnUntil || 0, now() + sp.iframes * 1000);
    if (sp.pct > 0) for (const mob of this.clsFoes(p)) {
      const vx = mob.pos[0] - from[0], vz = mob.pos[2] - from[2], tt = Math.max(0, Math.min(moved, vx * hx + vz * hz)), qx = from[0] + hx * tt, qz = from[2] + hz * tt;
      if (Math.hypot(mob.pos[0] - qx, mob.pos[2] - qz) > (sp.width || 1.8) || Math.abs(mob.pos[1] - from[1]) > 2.6) continue;
      this.clsStrike(c, s, mob, sp.pct, { kb: 1.2, from: [from[0], from[2]] }); ev.hits.length < 10 && ev.hits.push(center(mob).map(v => +v.toFixed(2)));
    }
    ev.from = from.map(v => +v.toFixed(2)); ev.to = [x, y, z].map(v => +v.toFixed(2));
  };

  // fields: things that stay and act for a while (turrets, minions, mines, zones, orbits, rain)
  P.clsField = function (c, f, max) {
    c.fields ??= []; f.acc = 0;
    const same = c.fields.filter(q => q.sk === f.sk);
    while (same.length >= max) { const old = same.shift(); c.fields.splice(c.fields.indexOf(old), 1); }
    c.fields.push(f);
  };
  P.clsSummon = function (c, s, dir, ev) {
    const p = c.player, sp = s.spec, t = now(), M = this.clsMods(c);
    const at = sp.at === 'aim' ? this.clsAimPoint(p, dir, sp.aimRange) : [p.pos[0], p.pos[1] + 1, p.pos[2]];
    if (sp.at === 'aim' && (sp.kind === 'turret' || sp.kind === 'mine')) at[1] = Math.floor(at[1]) + 0.5;   // sit on the ground
    const fld = { kind: sp.kind, sk: s.id, spec: sp, pos: at.slice(), r: sp.r || 0, range: sp.range, pct: sp.pct, rate: sp.rate || 0.5, until: t + sp.dur * 1000, follow: !!sp.follow };
    if (sp.kind === 'minion') { fld.count = Math.min(sp.n || 1, (sp.max || 1) + Math.round(M.drones || 0)); this.clsField(c, fld, 1); }   // Thêm Drone raises the cap
    else if (sp.kind === 'rain') { fld.left = sp.n; fld.rate = sp.dur / sp.n; fld.hitR = sp.hitR; fld.until += 600; this.clsField(c, fld, 2); }
    else this.clsField(c, fld, sp.max || 1);
    ev.at = at.map(v => +v.toFixed(2)); ev.dur = sp.dur; ev.r = sp.r || sp.range || 0; ev.n = sp.n || 1; ev.skind = sp.kind;
  };
  P.clsWall = function (c, s, dir, ev) {
    const p = c.player, sp = s.spec, dh = Math.hypot(dir[0], dir[2]) || 1, hx = dir[0] / dh, hz = dir[2] / dh, px = -hz, pz = hx;
    const cx = p.pos[0] + hx * sp.ahead, cz = p.pos[2] + hz * sp.ahead, by = Math.floor(p.pos[1]), made = [];
    const work = async () => {
      for (let i = -(sp.w >> 1); i <= (sp.w >> 1); i++) for (let j = 0; j < sp.h; j++) {
        const x = Math.floor(cx + px * i), z = Math.floor(cz + pz * i), y = by + j;
        if ((await this.blockAt(p.dim, x, y, z)) !== 0) continue;
        await this.setBlock(c, x, y, z, ID.cobble, undefined, true); made.push([x, y, z]);
      }
      (this.wallQueue ??= []).push({ at: now() + sp.life * 1000, dim: p.dim, list: made, c });
    };
    work().catch(e => this.log('error', 'wall: ' + e.message));
    ev.at = [cx, p.pos[1], cz].map(v => +v.toFixed(2)); ev.w = sp.w; ev.h = sp.h; ev.px = [px, pz];
  };

  // ---- the 10 Hz tick: resource, buffs, fields, stuns, walls, state to the client ---------------------------------
  P.tickClasses = function (dt) {
    const t = now();
    if (this.burning && this.burning.size) for (const m of this.burning) {
      const b = m.burn; if (!b || m.hp <= 0 || b.until <= t) { m.burn = null; this.burning.delete(m); continue; }
      b.acc += dt; if (b.acc < 0.5) continue; b.acc -= 0.5; const c = this.conns.get(b.by); if (!c || !c.player) { m.burn = null; this.burning.delete(m); continue; }
      this.damageMob(c, m, Math.max(1, b.per * 0.5), { kb: 0 });
    }
    if (this.stuns && this.stuns.size) for (const [id, e] of this.stuns) if (e.until <= t) { const m = this.mobs.get(id); if (m) m.frozen = e.was; this.stuns.delete(id); }
    if (this.wallQueue && this.wallQueue.length) for (let i = this.wallQueue.length - 1; i >= 0; i--) {
      const w = this.wallQueue[i]; if (w.at > t) continue; this.wallQueue.splice(i, 1);
      (async () => { for (const [x, y, z] of w.list) if ((await this.blockAt(w.dim, x, y, z)) === ID.cobble) await this.setBlock(w.c, x, y, z, 0, undefined, true); })().catch(() => {});
    }
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || !p.cls || !p.cls.id) { if (p && c.clsDirty) { c.clsDirty = false; this.sendCls(c); } continue; }
      const K = p.cls, mx = resMax(K.level), M = this.clsMods(c);
      c.res ??= mx; if (c.res < mx) c.res = Math.min(mx, c.res + mx * 0.02 * dt + (M.resRegen || 0) * dt);
      if (c.buffs && c.buffs.length) c.buffs = c.buffs.filter(b => b.until > t);
      if (c.shield && c.shield.until <= t) c.shield = null;
      const reg = M.regen; if (reg && !p.dead && p.hp < this.clsMaxHp(p)) p.hp = Math.min(this.clsMaxHp(p), p.hp + this.clsMaxHp(p) * reg * dt);
      if (c.fields && c.fields.length && !p.dead) this.clsTickFields(c, dt, t);
      if (c.clsDirty) { c.clsDirty = false; this.sendCls(c); }
      else if (this.ticks % 10 === 0) { const r = Math.floor(c.res); if (r !== c.lastRes) { c.lastRes = r; this.sendCls(c, true); } }
    }
  };
  P.clsTickFields = function (c, dt, t) {
    const p = c.player, K = p.cls, foes = this.clsFoes(p); let curSk = null; const mk = (kind, o, to) => this.clsFx(c, { k: kind, sk: curSk, o, to, hits: [] });
    for (let i = c.fields.length - 1; i >= 0; i--) {
      const f = c.fields[i], s = SKILLS[f.sk]; curSk = f.sk;
      if (f.until <= t || !(K.skills[f.sk] | 0)) { c.fields.splice(i, 1); continue; }
      if (f.follow) { f.pos[0] = p.pos[0]; f.pos[1] = p.pos[1] + 1.2; f.pos[2] = p.pos[2]; }
      f.acc += dt; if (f.acc < f.rate) continue; f.acc -= f.rate;
      const near = (r, ox = 0) => foes.filter(m => m.hp > 0 && Math.hypot(m.pos[0] - f.pos[0], m.pos[1] + 0.6 - f.pos[1], m.pos[2] - f.pos[2]) <= r + ox);
      switch (f.kind) {
        case 'zone': case 'orbit': for (const m of near(f.r, 0.5)) this.clsStrike(c, s, m, f.pct, { kb: 0, from: [f.pos[0], f.pos[2]] }); break;
        case 'turret': case 'minion': {
          const list = near(f.range).sort((a, b) => Math.hypot(a.pos[0] - f.pos[0], a.pos[2] - f.pos[2]) - Math.hypot(b.pos[0] - f.pos[0], b.pos[2] - f.pos[2]));
          const shots = f.count || 1;
          for (let k = 0; k < shots && list.length; k++) { const m = list[k % list.length]; if (m.hp <= 0) continue; this.strikeBy = f.kind; this.clsStrike(c, s, m, f.pct, { kb: 0, from: [f.pos[0], f.pos[2]] }); this.strikeBy = null; mk('shot', f.pos.map(v => +v.toFixed(2)), center(m).map(v => +v.toFixed(2))); }
          break;
        }
        case 'mine': if (near(1.8).length) { for (const m of near(f.r)) this.clsStrike(c, s, m, f.pct, { kb: 2, from: [f.pos[0], f.pos[2]] }); mk('boom', f.pos.map(v => +v.toFixed(2)), null); c.fields.splice(i, 1); } break;
        case 'rain': {
          if (--f.left < 0) { c.fields.splice(i, 1); break; }
          const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * f.r, q = [f.pos[0] + Math.cos(a) * d, f.pos[1], f.pos[2] + Math.sin(a) * d];
          for (const m of foes) if (m.hp > 0 && Math.hypot(m.pos[0] - q[0], m.pos[2] - q[2]) <= f.hitR) this.clsStrike(c, s, m, f.pct, { kb: 1, from: [q[0], q[2]] });
          mk('strike', q.map(v => +v.toFixed(2)), null); break;
        }
      }
    }
  };

  // ---- wrappers: damage taken (buffs, shields, invulnerability, Bất Khuất), falls, hit points -----------------------------
  // test harness (worlds named "__"): { t: 'debug', op: 'xp', n } gives experience through the real path
  const debug0 = P.onDebug;
  P.onDebug = async function (c, m) {
    if (m.op === 'xp' && String(this.world.name).startsWith('__') && c.player) { this.grantXp(c, m.n | 0, 'debug'); this.sendCls(c); c.send({ t: 'debugged', op: m.op }); return; }
    if (m.op === 'cls' && String(this.world.name).startsWith('__') && c.player) {   // showcase: jump to a tier / branch / learned skills
      const K = this.cls(c); for (const k of ['tier', 'branch', 'level', 'skills', 'bar', 'sp', 'trial']) if (m[k] !== undefined) K[k] = m[k]; c.res = m.res === 'max' ? resMax(K.level) : 1e4; c.cd = {}; if (m.khi !== undefined) c.khi = m.khi | 0; this.sendCls(c); c.send({ t: 'debugged', op: m.op }); return;
    }
    return debug0.call(this, c, m);
  };
  const hurt0 = P.hurt, fall0 = P.onFall, inv0 = P.sendInv;
  P.hurt = function (c, dmg, cause, from) {
    const p = c.player; if (!p || !p.cls || !p.cls.id) return hurt0.call(this, c, dmg, cause, from);
    const t = now(); if (c.invulnUntil > t && cause !== 'starve') return 0;
    const M = this.clsMods(c); dmg *= 1 - Math.min(0.9, M.reduce || 0);
    if (c.shield && c.shield.until > t && c.shield.hp > 0) { const a = Math.min(c.shield.hp, dmg); c.shield.hp -= a; dmg -= a; if (dmg <= 0.01) return 0; }
    if (M.lastStand && p.hp - dmg <= 0 && t - p.cls.lastStand > 300000 && cause !== 'starve' && p.hp > 1) { p.cls.lastStand = t; c.invulnUntil = t + 2000; dmg = p.hp - 1; }
    return hurt0.call(this, c, dmg, cause, from);
  };
  P.onFall = function (c, m) { if ((c.noFallUntil || 0) > now()) return; return fall0.call(this, c, m); };
  P.sendInv = function (c) { inv0.call(this, c); const p = c.player; if (p.stats) { c.gearHp = p.stats.hp || 0; this.clsApplyStats(c); } };
}
