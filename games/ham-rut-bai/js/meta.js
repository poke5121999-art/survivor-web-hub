// MetaSave: phần giữ lại giữa các ván. Hai trục duy nhất: cấp anh hùng (chỉ số) và hàng 3 ô trang bị.
// Vàng và XP luôn được giữ khi chết. Lưu localStorage (hoặc kho giả khi test).
import { RARITIES, GEAR_SLOTS, GEAR_BASE, CHARM_KINDS, WEAPON_NAMES, ARMOR_NAMES, MAX_GEAR_LEVEL, xpForLevel, MAX_LEVEL, LEVEL_HP, LEVEL_DMG, DAILY_KEYS, START_GEMS, PASS_TIERS, PASS_XP_PER_TIER, passReward } from './data.js';
import { Rng } from './rng.js';

/**
 * @typedef {{id:string,slot:string,rarity:number,lvl:number,kind?:string,name:string}} GearItem
 * @typedef {{v:number,gold:number,gems:number,xp:number,hero:string,heroes:string[],gear:Record<string,GearItem|null>,
 *   keys:{day:string,n:number},pass:{xp:number,premium:boolean,free:number[],prem:number[]},
 *   stats:{runs:number,rooms:number,bestDepth:number,kills:number,deaths:number,clears:number,keysUsed:number},
 *   flags:{noAds:boolean,skipTickets:number,shake:boolean,sound:boolean,tutorial:boolean,firstClear:boolean,itemSeq:number}}} MetaSave
 */
export const SAVE_KEY = 'hrb-save';
const todayKey = (now = Date.now()) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function newSave(now = Date.now()) {
  return {
    v: 1, gold: 0, gems: START_GEMS, xp: 0, hero: 'Rogue', heroes: ['Rogue'],
    gear: { weapon: null, armor: null, charm: null },
    keys: { day: todayKey(now), n: DAILY_KEYS },
    pass: { xp: 0, premium: false, free: [], prem: [] },
    stats: { runs: 0, rooms: 0, bestDepth: 0, kills: 0, deaths: 0, clears: 0, keysUsed: 0 },
    flags: { noAds: false, skipTickets: 0, shake: !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches), sound: true, tutorial: false, firstClear: false, itemSeq: 0 },
  };
}

export function levelFromXp(xp) { let lv = 1; while (lv < MAX_LEVEL && xp >= xpForLevel(lv)) { xp -= xpForLevel(lv); lv++; } return { level: lv, into: xp, need: lv >= MAX_LEVEL ? 1 : xpForLevel(lv) }; }
export const upgradeCost = item => Math.round(60 * Math.pow(item.lvl + 1, 1.5) * (1 + item.rarity * 0.6));
export const sellValue = item => Math.round(40 * RARITIES[item.rarity].mul * (1 + item.lvl * 0.6));
export function itemValue(item) {
  if (!item) return 0;
  const m = RARITIES[item.rarity].mul * (1 + 0.15 * item.lvl);
  if (item.slot === 'weapon') return GEAR_BASE.dmg * m;
  if (item.slot === 'armor') return GEAR_BASE.hp * m;
  return GEAR_BASE[item.kind] * m;
}
export const itemPower = item => item ? Math.round(itemValue(item) * 1000 * (item.slot === 'charm' ? 1.4 : 1)) : 0;
export function itemStatText(item) {
  const v = Math.round(itemValue(item) * 100);
  if (item.slot === 'weapon') return `+${v}% sát thương`;
  if (item.slot === 'armor') return `+${v}% máu tối đa`;
  return `+${v}% ${CHARM_KINDS.find(k => k.kind === item.kind).label}`;
}

/** Sinh một món trang bị. rng truyền vào để chạy lại được; rarity cố định hoặc bốc theo trọng số. */
export function rollItem(rng, rarity, slot) {
  if (rarity == null) { const r = rng.next(); rarity = r < 0.55 ? 0 : r < 0.82 ? 1 : r < 0.95 ? 2 : r < 0.99 ? 3 : 4; }
  slot = slot || rng.pick(GEAR_SLOTS).id;
  const it = { id: '', slot, rarity, lvl: 0, name: '' };
  if (slot === 'weapon') it.name = WEAPON_NAMES[rarity];
  else if (slot === 'armor') it.name = ARMOR_NAMES[rarity];
  else { const k = rng.pick(CHARM_KINDS); it.kind = k.kind; it.name = k.name; }
  return it;
}

export class Meta {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null), now = () => Date.now()) {
    this.storage = storage; this.now = now; this.listeners = new Set();
    this.d = this.load();
    this.rollDay();
  }
  load() {
    try { const raw = this.storage && this.storage.getItem(SAVE_KEY); if (raw) { const d = JSON.parse(raw); return { ...newSave(this.now()), ...d, flags: { ...newSave(this.now()).flags, ...d.flags }, stats: { ...newSave(this.now()).stats, ...d.stats }, pass: { ...newSave(this.now()).pass, ...d.pass } }; } } catch (e) { /* save hỏng: làm lại */ }
    return newSave(this.now());
  }
  save() { try { this.storage && this.storage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch (e) { /* hết chỗ */ } this.listeners.forEach(f => f(this.d)); }
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); }
  rollDay() { const t = todayKey(this.now()); if (this.d.keys.day !== t) { this.d.keys = { day: t, n: DAILY_KEYS }; this.save(); } }
  get level() { return levelFromXp(this.d.xp).level; }

  /** Chỉ số cơ bản của anh hùng khi vào ván, gồm cấp + trang bị. */
  stats() {
    const lv = this.level, g = this.d.gear;
    const s = { hp: 100 * (1 + LEVEL_HP * (lv - 1)), dmg: 12 * (1 + LEVEL_DMG * (lv - 1)), crit: 0.05, aspd: 0, gold: 0, level: lv };
    if (g.weapon) s.dmg *= 1 + itemValue(g.weapon);
    if (g.armor) s.hp *= 1 + itemValue(g.armor);
    if (g.charm) s[g.charm.kind] += itemValue(g.charm);
    return s;
  }
  addGold(n) { this.d.gold += Math.round(n); this.save(); }
  addGems(n) { this.d.gems += n; this.save(); }
  spendGems(n) { if (this.d.gems < n) return false; this.d.gems -= n; this.save(); return true; }
  spendGold(n) { if (this.d.gold < n) return false; this.d.gold -= n; this.save(); return true; }
  /** Cộng XP; trả về {from,to} nếu lên cấp. */
  addXp(n) { const a = this.level; this.d.xp += Math.round(n); this.save(); const b = this.level; return b > a ? { from: a, to: b } : null; }
  addPassXp(n) { this.d.pass.xp = Math.min(PASS_TIERS * PASS_XP_PER_TIER, this.d.pass.xp + n); this.save(); }
  get passTier() { return Math.min(PASS_TIERS, Math.floor(this.d.pass.xp / PASS_XP_PER_TIER)); }

  /** Món mới: tự trang bị nếu ô trống hoặc mạnh hơn; ngược lại trả {better:false} để giao diện hỏi bán. */
  nextItemId() { return 'it' + (++this.d.flags.itemSeq); }
  consider(item) {
    if (!item.id) item.id = this.nextItemId();
    const cur = this.d.gear[item.slot];
    return { item, cur, better: !cur || itemPower(item) > itemPower(cur) };
  }
  equip(item) { const old = this.d.gear[item.slot]; this.d.gear[item.slot] = item; this.save(); return old; }
  sell(item) { const v = sellValue(item); this.addGold(v); return v; }
  upgrade(slot) {
    const it = this.d.gear[slot]; if (!it || it.lvl >= MAX_GEAR_LEVEL) return false;
    if (!this.spendGold(upgradeCost(it))) return false;
    it.lvl++; this.save(); return true;
  }
  unlockHero(id) { if (!this.d.heroes.includes(id)) { this.d.heroes.push(id); this.save(); return true; } return false; }
  selectHero(id) { if (this.d.heroes.includes(id)) { this.d.hero = id; this.save(); } }

  // Chìa hầm: 3 chìa miễn phí mỗi ngày, mở phòng kho báu.
  useKey() { this.rollDay(); if (this.d.keys.n <= 0) return false; this.d.keys.n--; this.d.stats.keysUsed++; this.save(); return true; }

  claimPass(tier, premium) {
    const list = premium ? this.d.pass.prem : this.d.pass.free;
    if (tier > this.passTier || list.includes(tier) || (premium && !this.d.pass.premium)) return null;
    const r = passReward(tier, premium); list.push(tier);
    if (r.kind === 'gems') this.d.gems += r.n; else if (r.kind === 'gold') this.d.gold += r.n; else if (r.kind === 'hero') this.unlockHero(r.id);
    else if (r.kind === 'chest') r.item = rollItem(new Rng(tier * 977 + (premium ? 13 : 7)), r.rarity);
    this.save(); return r;
  }
  reset() { this.d = newSave(this.now()); this.save(); }
}
