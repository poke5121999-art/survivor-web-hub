// Mô phỏng thuần của Hầm Rút Bài: không DOM, không three.js, không Math.random, không Date.
// Cùng hạt giống + cùng chuỗi input = cùng ván, nên bot chạy headless được (test/ham-rut-bai-sim.js, test/ham-rut-bai-bot.js).
//
// Hình dạng dữ liệu (JSDoc, đặt tên trước khi viết mã):
/**
 * @typedef {{type:string,n:number,elite?:boolean}} EnemySpec
 * @typedef {{kind:'gold'|'skill'|'chest'|'heal', amount?:number, n?:number, rarity?:number, frac?:number}} Reward
 * @typedef {{id:string,kind:'fight'|'elite'|'boss'|'vault',depth:number,name:string,theme:string,enemies:EnemySpec[],reward:Reward,risk:1|2|3}} RoomCard
 * @typedef {{card:RoomCard,seed:number,waves:EnemySpec[][],obstacles:{x:number,z:number,r:number,model:string}[],theme:number,time:number,waveIdx:number,hpMul:number,dmgMul:number}} Room
 * @typedef {{id:number,type:string,x:number,z:number,hp:number,maxHp:number,r:number,state:string,spawnT:number,elite:boolean}} Enemy
 * @typedef {{seed:number,depth:number,gold:number,banked:number,xp:number,xpBanked:number,kills:number,cleared:number,revives:number}} RunState
 */
import { Rng } from './rng.js';
import { ENEMIES, CHAPTERS, SKILLS, ROOM_W, ROOM_D, ELITE_DEPTHS, BOSS_DEPTH, BOSS_HP_MUL, BOSS_DMG_MUL, SKILL_CARD_CHANCE, MERCHANT_CHANCE, MERCHANT_DEPTHS } from './data.js';
import { rollItem } from './meta.js';

export const DT = 1 / 60;
const HX = ROOM_W / 2, HZ = ROOM_D / 2;
const PR = 0.42;                      // bán kính người chơi
const RISK_COUNT = [0, 0.85, 1.2, 1.6], RISK_HP = [0, 1, 1.08, 1.18], RISK_GOLD = [0, 1.3, 1.7, 2.2];
const THEME_NAMES = { swarm: 'Bầy Xương', brutes: 'Đội Cận Vệ', casters: 'Hội Pháp Sư', assassins: 'Ổ Sát Thủ', mixed: 'Hỗn Chiến', phalanx: 'Phương Trận', snipers: 'Xạ Thủ Tro', raid: 'Toán Đột Kích' };
export const RISK_NAMES = ['', 'Thấp', 'Vừa', 'Cao'];

const hyp = Math.hypot;
let _id = 1;

export class Sim {
  /** @param {{seed?:number, base:{hp:number,dmg:number,crit:number,aspd:number,gold:number}, mode?:'run'|'vault', vaultDepth?:number}} o */
  constructor(o) {
    this.base = o.base; this.mode = o.mode || 'run'; this.tutorial = !!o.tutorial; this.chapter = o.chapter === 2 ? 2 : 1; this.ch = CHAPTERS[this.chapter];   // ván đầu đời: phòng 1 chỉ 2 quái, hiện ra ngay
    this.seed = (o.seed ?? 1) >>> 0;
    this.rng = new Rng(this.seed);
    this.time = 0; this.events = [];
    this.p = { x: 0, z: 6.4, hp: 0, maxHp: 0, iframes: 0, fireCd: 0, face: Math.PI, aimX: 0, aimZ: -1, moving: false, firing: false, vxm: 0, vzm: 0, dead: false, hurt: 0 };
    this.skills = {};
    this.run = { seed: this.seed, depth: 0, gold: 0, banked: 0, xp: 0, xpBanked: 0, kills: 0, cleared: 0, revives: 0, starter: true, hitsTaken: 0, spent: 0 };
    this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = []; this.blades = [];
    this.shop = null; this.room = null; this.draft = []; this.offers = []; this.chest = null; this.clearT = 0; this.dyingT = 0;
    this.st = {};
    this.recalc(); this.p.hp = this.p.maxHp;
    this.phase = 'skillpick'; this.pendingPicks = 1; this.offers = this.pickOffers(3);
    if (this.mode === 'vault') {
      this.run.depth = o.vaultDepth || 8; this.run.starter = false; this.phase = 'draft'; this.pendingPicks = 0; this.offers = [];
      this.draft = [this.vaultCard(this.run.depth)];
      this.skills = { multishot: 1, rapid: 1, power: 1, pierce: 1 }; this.recalc(); this.p.hp = this.p.maxHp; // hầm kho báu là phòng thưởng: vào với bộ kỹ năng sẵn
    }
  }

  // ---------- chỉ số ----------
  lv(id) { return this.skills[id] || 0; }
  recalc() {
    const b = this.base, L = id => this.lv(id), s = this.st;
    s.maxHp = b.hp * (1 + 0.25 * L('vitality'));
    const arrows = 1 + L('multishot');
    s.arrows = arrows;
    s.dmg = b.dmg * (1 + 0.3 * L('power')) * Math.max(0.55, 1 - 0.1 * (arrows - 1));
    s.interval = Math.max(0.13, 0.5 / ((1 + 0.25 * L('rapid')) * (1 + b.aspd)));
    s.crit = Math.min(0.85, b.crit + 0.12 * L('crit'));
    s.speed = 5.4 * (1 + 0.12 * L('boots'));
    s.bounce = 2 * L('ricochet'); s.pierce = L('pierce');
    s.blades = L('orbit'); s.back = L('backshot');
    s.explode = L('explosive'); s.burn = L('burn'); s.frost = L('frost'); s.chain = L('chain'); s.vamp = L('vampire');
    s.gold = 1 + (b.gold || 0);
    const old = this.p.maxHp;
    this.p.maxHp = s.maxHp;
    this.p.hp = old ? Math.min(s.maxHp, this.p.hp * (s.maxHp / old)) : s.maxHp;
  }
  /** Đổi chỉ số nền giữa ván (vừa trang bị món mới). Giữ tỉ lệ máu. */
  setBase(base) { this.base = base; this.recalc(); }

  // ---------- rút bài ----------
  /**
   * Lần rút này có lá kỹ năng không? Hàm thuần của (hạt giống, phòng): tung xu mỗi phòng, và không bao giờ vắng quá 2 phòng liền
   * (hai phòng liền không có thì phòng thứ ba chắc chắn có). Nhờ vậy makeDraft vẫn lặp lại được.
   */
  skillCardAt(depth) {
    let dry = 0, present = true;
    for (let d = 1; d <= depth; d++) { present = this.rng.fork(d * 977 + 13).chance(SKILL_CARD_CHANCE) || dry >= 2; dry = present ? 0 : dry + 1; }
    return present;
  }
  /** Ba lá bài cho phòng depth. Chỉ phụ thuộc hạt giống + depth + tỉ lệ máu: gọi lại ra y hệt. */
  makeDraft(depth) {
    const r = this.rng.fork(depth * 31 + 7);
    if (depth >= BOSS_DEPTH) return [this.bossCard()];
    const elite = ELITE_DEPTHS.includes(depth);
    const hpRatio = this.p.hp / this.p.maxHp;
    const skillHere = this.skillCardAt(depth);
    const merchant = !elite && depth >= 3 && depth < BOSS_DEPTH - 1 && (MERCHANT_DEPTHS.includes(depth) || r.chance(MERCHANT_CHANCE));
    // loại thưởng của 3 lá
    let kinds;
    if (elite) kinds = r.shuffle(skillHere ? ['skill', 'chest', 'gold'] : ['chest', 'gold', 'heal']);
    else {
      const healOk = !skillHere || hpRatio < 0.85 || r.chance(0.35);
      const rest = r.shuffle(['gold', 'chest', ...(healOk ? ['heal'] : [])]).slice(0, skillHere ? 2 : 3);
      if (merchant) rest[r.pick(rest.map((k, i) => (k === 'heal' ? -1 : i)).filter(i => i >= 0))] = 'shop';
      kinds = r.shuffle(skillHere ? ['skill', ...rest] : rest);
    }
    // rủi ro: lá thương nhân luôn thấp (không có quái); lá kỹ năng không bao giờ thấp (kỹ năng phải trả giá)
    const pool = r.shuffle([1, 2, 3]), risks = [0, 0, 0];
    const take = f => { const k = pool.findIndex(f); return pool.splice(k, 1)[0]; };
    kinds.forEach((k, i) => { if (k === 'shop') risks[i] = take(x => x === 1); });
    kinds.forEach((k, i) => { if (k === 'skill') risks[i] = take(x => x >= 2); });
    kinds.forEach((k, i) => { if (!risks[i]) risks[i] = take(() => true); });
    const themes = this.themesFor(depth);
    const used = new Set();
    return [0, 1, 2].map(i => {
      const risk = risks[i];
      if (kinds[i] === 'shop') return { id: `d${depth}c${i}`, kind: 'shop', depth, name: 'Thương Nhân', theme: 'shop', enemies: [], reward: { kind: 'shop' }, risk: 1 };
      const free = themes.filter(t => !used.has(t));
      const theme = r.pick(free.length ? free : themes);
      used.add(theme);
      const budget = this.tutorial && depth === 1 ? 1.8 : (3 + 1.4 * depth) * RISK_COUNT[risk];
      const reward = this.rewardFor(kinds[i], depth, risk, elite);
      if (elite) {
        const et = r.pick(['warrior', 'rogue', 'mage']);
        const esc = Math.max(2, Math.round(budget * 0.45));
        return { id: `d${depth}c${i}`, kind: 'elite', depth, name: 'Tinh Anh: ' + ENEMIES[et].name, theme: et, enemies: [{ type: et, n: 1, elite: true }, { type: 'minion', n: esc }], reward, risk };
      }
      return { id: `d${depth}c${i}`, kind: 'fight', depth, name: THEME_NAMES[theme], theme, enemies: this.compose(theme, budget), reward, risk };
    });
  }
  themesFor(depth) {
    if (this.chapter === 2) return depth <= 2 ? ['swarm', 'raid', 'swarm'] : ['phalanx', 'snipers', 'raid', 'brutes', 'casters', 'mixed'];
    return depth <= 2 ? ['swarm', 'swarm', 'swarm'] : depth <= 3 ? ['swarm', 'brutes', 'casters'] : ['swarm', 'brutes', 'casters', 'assassins', 'mixed'];
  }
  compose(theme, budget) {
    const share = { swarm: { minion: 1 }, brutes: { warrior: 0.6, minion: 0.4 }, casters: { mage: 0.55, minion: 0.45 }, assassins: { rogue: 0.6, minion: 0.4 },
      mixed: { minion: 0.3, warrior: 0.25, mage: 0.2, rogue: 0.25 },
      phalanx: { warrior: 0.7, mage: 0.3 }, snipers: { mage: 0.75, rogue: 0.25 }, raid: { rogue: 0.5, warrior: 0.3, minion: 0.2 } }[theme];
    const out = [];
    for (const [t, f] of Object.entries(share)) out.push({ type: t, n: Math.max(1, Math.round(budget * f / ENEMIES[t].cost)) });
    return out.sort((a, b) => b.n - a.n);
  }
  rewardFor(kind, depth, risk, elite) {
    if (kind === 'gold') return { kind, amount: Math.round((70 + depth * 22) * RISK_GOLD[risk] * (elite ? 1.5 : 1)) };
    if (kind === 'heal') return { kind, frac: [0, 0.4, 0.45, 0.55][risk] };
    if (kind === 'skill') return { kind, n: risk === 3 || elite ? 2 : 1 };
    const base = elite ? (depth >= 10 ? 3 : 2) : [0, 1, 1, 2][risk] + (depth >= 9 ? 1 : 0);
    return { kind: 'chest', rarity: Math.min(4, base) };
  }
  bossCard() { return { id: 'boss', kind: 'boss', depth: BOSS_DEPTH, name: this.ch.bossName, theme: 'boss', enemies: [{ type: this.ch.boss, n: 1 }], reward: { kind: 'chest', rarity: 3 }, risk: 3 }; }
  vaultCard(depth) {
    return { id: 'vault', kind: 'vault', depth, name: 'Hầm Kho Báu', theme: 'vault', enemies: [{ type: 'minion', n: 9 }, { type: 'rogue', n: 2 }, { type: 'warrior', n: 1 }], reward: { kind: 'chest', rarity: 2 }, risk: 2 };
  }
  openDraft() { this.run.depth++; this.draft = this.makeDraft(this.run.depth); this.phase = 'draft'; this.events.push({ t: 'draft' }); }

  // ---------- kỹ năng ----------
  pickOffers(n) {
    const pool = SKILLS.filter(s => this.lv(s.id) < s.max).map(s => s.id);
    const r = this.rng.fork(this.run.cleared * 97 + this.run.kills * 3 + Object.keys(this.skills).length * 11 + this.pendingPicks * 5 + 5);
    return r.shuffle(pool).slice(0, n);
  }
  chooseSkill(id) {
    if (this.phase !== 'skillpick' || !this.offers.includes(id)) return false;
    const hp0 = this.p.maxHp;
    this.skills[id] = this.lv(id) + 1;
    this.recalc();
    if (id === 'vitality') this.p.hp = Math.min(this.p.maxHp, this.p.hp + hp0 * 0.25);
    this.events.push({ t: 'skill', id });
    this.pendingPicks--;
    if (this.pendingPicks > 0) { this.offers = this.pickOffers(3); return true; }
    this.offers = [];
    if (this.shop) { this.phase = 'shop'; return true; }
    if (this.run.starter) { this.run.starter = false; this.openDraft(); } else this.afterReward();
    return true;
  }

  // ---------- vào phòng ----------
  pickCard(i) {
    if (this.phase !== 'draft') return null;
    const card = this.draft[i]; if (!card) return null;
    const depth = card.depth;
    if (card.kind === 'shop') { this.room = { card, seed: this.seed, waves: [], obstacles: [], theme: depth % 3, time: 0, waveIdx: 0, hpMul: 1, dmgMul: 1, total: 0, waveT: 0 }; this.openShop(depth); return this.room; }
    const r = this.rng.fork(depth * 131 + i * 17 + 3);
    const vault = card.kind === 'vault';
    const boss = card.kind === 'boss';
    const hpMul = boss ? (this.ch.bossHpMul || BOSS_HP_MUL) : vault ? 0.8 + 0.07 * (depth - 1) : (1 + 0.2 * (depth - 1)) * RISK_HP[card.risk] * this.ch.hpMul, dmgMul = boss ? (this.ch.bossDmgMul || BOSS_DMG_MUL) : vault ? 1 + 0.03 * (depth - 1) : (1 + 0.08 * (depth - 1)) * this.ch.dmgMul;
    const flat = [];
    for (const e of card.enemies) for (let k = 0; k < e.n; k++) flat.push({ type: e.type, elite: !!e.elite });
    const shuffled = card.kind === 'boss' ? flat : r.shuffle(flat);
    const nWaves = card.kind === 'boss' ? 1 : shuffled.length <= 4 ? 1 : shuffled.length <= 11 ? 2 : 3;
    const waves = []; const per = Math.ceil(shuffled.length / nWaves);
    for (let w = 0; w < nWaves; w++) waves.push(shuffled.slice(w * per, (w + 1) * per));
    const obstacles = [];
    const nObs = card.kind === 'boss' ? 2 : r.int(2, 4);
    const kinds = [{ r: 1.0, model: 'dungeon/crates_stacked' }, { r: 0.55, model: 'dungeon/column' }, { r: 0.6, model: 'dungeon/barrel_large' }, { r: 0.5, model: 'dungeon/barrel_small' }];
    for (let t = 0; t < 60 && obstacles.length < nObs; t++) {
      const k = r.pick(kinds), x = r.range(-HX + 1.6, HX - 1.6), z = r.range(-4.8, 3.2);
      if (obstacles.every(o => hyp(o.x - x, o.z - z) > o.r + k.r + 2.4) && hyp(x, z - 6.4) > 3.5) obstacles.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: k.r, model: k.model, ry: +r.range(0, 6.28).toFixed(2) });
    }
    this.room = { card, seed: this.seed, waves, obstacles, theme: depth % 3 + (this.chapter === 2 ? 3 : 0), time: 0, waveIdx: 0, hpMul, dmgMul, total: flat.length, waveT: 0 };
    this.enemies.length = 0; this.bullets.length = 0; this.ebullets.length = 0; this.pickups.length = 0;
    this.p.x = 0; this.p.z = 6.4; this.p.iframes = 1.0;
    this.phase = 'combat'; this.clearT = 0;
    this.events.push({ t: 'room', card });
    this.spawnWave();
    return this.room;
  }
  spawnPoint(r, rad) {
    for (let k = 0; k < 14; k++) {
      const x = r.range(-HX + 1, HX - 1), z = r.range(-HZ + 1.2, 1.6);
      if (hyp(x - this.p.x, z - this.p.z) < 5.5) continue;
      if (this.room.obstacles.some(o => hyp(o.x - x, o.z - z) < o.r + rad + 0.3)) continue;
      if (this.enemies.some(e => hyp(e.x - x, e.z - z) < e.r + rad + 0.5)) continue;
      return { x, z };
    }
    return { x: r.range(-4, 4), z: r.range(-7, -3) };
  }
  spawnWave() {
    const room = this.room, wave = room.waves[room.waveIdx++]; if (!wave) return;
    const r = this.rng.fork(room.card.depth * 7 + room.waveIdx * 101);
    room.waveT = 0;
    for (const sp of wave) this.addEnemy(sp.type, sp.elite, r);
    this.events.push({ t: 'wave', n: room.waveIdx, of: room.waves.length });
  }
  addEnemy(type, elite, r, at) {
    const def = ENEMIES[type], room = this.room, boss = !!def.boss;
    const scale = def.scale * (elite ? 1.3 : 1), rad = def.r * (elite ? 1.2 : 1);
    const pt = boss ? { x: 0, z: -4.5 } : at || this.spawnPoint(r, rad);
    const hp = def.hp * room.hpMul * (elite ? 3 : 1);
    const e = { id: _id++, type, x: pt.x, z: pt.z, hp, maxHp: hp, r: rad, scale, elite: !!elite, boss, dmg: def.dmg * room.dmgMul * (elite ? 1.3 : 1), speed: def.speed * (elite ? 1.05 : 1),
      state: 'spawn', spawnT: boss ? 1.6 : this.tutorial && room.card.depth === 1 ? 0.45 : 0.9 + r.range(0, 0.35), t: 0, cd: r.range(0.6, 1.6), face: 0, vx: 0, vz: 0, flash: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, hitCd: 0, bladeT: -9, dx: 0, dz: 0, phase: 1, cycle: 0, atkT: 0, wt: 0, dt2: 0, dotAcc: 0 };
    this.enemies.push(e);
    this.events.push({ t: 'spawn', id: e.id, x: e.x, z: e.z, boss });
    return e;
  }

  // ---------- vòng lặp ----------
  /** @param {{mx:number,mz:number,fire:boolean,ax:number,az:number}} inp */
  step(dt, inp) {
    this.time += dt;
    if (this.p.iframes > 0) this.p.iframes -= dt;
    if (this.p.hurt > 0) this.p.hurt -= dt;
    if (this.phase === 'combat') this.stepCombat(dt, inp);
    else if (this.phase === 'clear') this.stepClear(dt, inp);
    else if (this.phase === 'dying') { this.dyingT -= dt; if (this.dyingT <= 0) { this.phase = 'dead'; this.events.push({ t: 'dead' }); } }
  }
  stepCombat(dt, inp) {
    const room = this.room; room.time += dt; room.waveT += dt;
    this.movePlayer(dt, inp);
    this.fire(dt, inp);
    this.updateBlades();
    this.updateBullets(dt);
    this.updateEnemies(dt);
    this.updateEBullets(dt);
    this.updatePickups(dt, false);
    if (this.phase !== 'combat') return;
    if (room.waveIdx < room.waves.length && (this.enemies.length <= 2 || room.waveT > 14)) this.spawnWave();
    if (room.waveIdx >= room.waves.length && this.enemies.length === 0) this.roomCleared();
  }
  stepClear(dt, inp) {
    this.movePlayer(dt, inp);
    this.fire(dt, { ...inp, fire: false });
    this.updateBlades();
    this.updateBullets(dt);
    this.updateEBullets(dt);
    this.updatePickups(dt, true);
    this.clearT += dt;
    if ((this.clearT > 0.9 && this.pickups.length === 0) || this.clearT > 4) { this.pickups.length = 0; this.processReward(); }
  }
  roomCleared() {
    this.phase = 'clear'; this.clearT = 0; this.ebullets.length = 0;
    this.run.cleared++;
    this.p.hp = Math.min(this.p.maxHp, this.p.hp + this.p.maxHp * 0.1);
    this.events.push({ t: 'clear', depth: this.room.card.depth, boss: this.room.card.kind === 'boss', vault: this.room.card.kind === 'vault' });
  }
  processReward() {
    const card = this.room.card, rw = card.reward;
    this.events.push({ t: 'door' });
    if (card.kind === 'vault') { this.finishVault(); return; }
    switch (rw.kind) {
      case 'gold': { const n = Math.round(rw.amount * this.st.gold); this.run.gold += n; this.events.push({ t: 'goldBurst', n, x: this.p.x, z: this.p.z }); this.afterReward(); return; }
      case 'heal': { const h = this.p.maxHp * rw.frac; this.heal(h); this.events.push({ t: 'heal', n: Math.round(h) }); this.afterReward(); return; }
      case 'skill': { this.pendingPicks = rw.n || 1; this.offers = this.pickOffers(3); if (!this.offers.length) { this.afterReward(); return; } this.phase = 'skillpick'; return; }
      default: {
        const r = this.rng.fork(card.depth * 53 + 1);
        // rương: món đồ áp vào chỉ số ngay (main gọi setBase) + túi vàng dùng được ở thương nhân trong ván
        const cache = card.kind === 'boss' ? 0 : Math.round((45 + card.depth * 9) * (1 + rw.rarity * 0.5) * this.st.gold); this.run.gold += cache;
        this.chest = { rarity: rw.rarity, item: rollItem(r, rw.rarity), gold: cache }; this.phase = 'chest'; this.events.push({ t: 'chest', rarity: rw.rarity, gold: cache });
      }
    }
  }
  /** Giao diện gọi sau khi xử lý rương. */
  closeChest() { if (this.phase !== 'chest') return; this.chest = null; if (this.shop) { this.phase = 'shop'; return; } this.afterReward(); }
  // ---------- thương nhân: tiêu vàng kiếm được trong ván ----------
  /** Vàng trong túi của ván này (đã kiếm, chưa tiêu). */
  purse() { return this.run.gold - this.run.spent; }
  openShop(depth) {
    const hpPrice = Math.round(40 + 5 * depth), skPrice = Math.round(60 + 7 * depth), chPrice = Math.round(60 + 6 * depth);
    this.shop = { depth, stock: [
      { kind: 'heal', label: 'Bình Máu', desc: 'Hồi 50% máu', cost: hpPrice, sold: false },
      { kind: 'skill', label: 'Cuốn Kỹ Năng', desc: 'Chọn 1 trong 3 kỹ năng', cost: skPrice, sold: false },
      { kind: 'skill', label: 'Cuốn Kỹ Năng II', desc: 'Chọn 1 trong 3 kỹ năng', cost: Math.round(skPrice * 1.4), sold: false },
      { kind: 'skill', label: 'Cuốn Kỹ Năng III', desc: 'Chọn 1 trong 3 kỹ năng', cost: Math.round(skPrice * 1.9), sold: false },
      { kind: 'chest', label: 'Rương Lạ', desc: depth >= 9 ? 'Trang bị hạng Hiếm' : 'Trang bị hạng Tốt', cost: chPrice, sold: false, rarity: depth >= 9 ? 2 : 1 },
    ] };
    this.run.shops = (this.run.shops || 0) + 1;
    this.phase = 'shop'; this.events.push({ t: 'shop', depth });
  }
  /** Mua món thứ i ở thương nhân. Trả true nếu mua được. */
  buyShop(i) {
    const it = this.shop && this.shop.stock[i];
    if (this.phase !== 'shop' || !it || it.sold || this.purse() < it.cost) return false;
    this.run.spent += it.cost; it.sold = true;
    if (it.kind === 'heal') { this.heal(this.p.maxHp * 0.5); this.events.push({ t: 'heal', n: Math.round(this.p.maxHp * 0.5) }); }
    else if (it.kind === 'skill') { this.pendingPicks = 1; this.offers = this.pickOffers(3); if (!this.offers.length) { it.sold = false; this.run.spent -= it.cost; return false; } this.phase = 'skillpick'; }
    else { const r = this.rng.fork(this.shop.depth * 61 + this.run.spent); this.chest = { rarity: it.rarity, item: rollItem(r, it.rarity), gold: 0 }; this.phase = 'chest'; this.events.push({ t: 'chest', rarity: it.rarity, gold: 0 }); }
    return true;
  }
  leaveShop() { if (this.phase !== 'shop') return; this.shop = null; this.openDraft(); }
  /** Phần trăm máu còn lại của trùm (0..1), hoặc null nếu chưa có trùm. */
  bossHpFrac() { const b = this.enemies.find(e => e.boss); return b ? b.hp / b.maxHp : null; }
  afterReward() {
    if (this.room.card.kind === 'boss') { this.phase = 'victory'; this.events.push({ t: 'victory' }); return; }
    this.openDraft();
  }
  finishVault() {
    const d = this.run.depth;
    const rarity = this.rng.chance(0.25) ? 3 : 2;
    this.vaultReward = { gold: Math.round((300 + d * 40) * this.st.gold), gems: 5, rarity, item: rollItem(this.rng.fork(991), rarity) };
    this.run.gold += this.vaultReward.gold; this.phase = 'victory'; this.events.push({ t: 'victory', vault: true });
  }

  // ---------- người chơi ----------
  movePlayer(dt, inp) {
    const p = this.p; let mx = inp.mx || 0, mz = inp.mz || 0; const m = hyp(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    p.moving = m > 0.05;
    p.x += mx * this.st.speed * dt; p.z += mz * this.st.speed * dt;
    this.collideCircle(p, PR);
    p.vxm = mx; p.vzm = mz;
  }
  collideCircle(o, r) {
    o.x = Math.max(-HX + r, Math.min(HX - r, o.x)); o.z = Math.max(-HZ + r, Math.min(HZ - r, o.z));
    if (!this.room) return;
    for (const ob of this.room.obstacles) {
      const dx = o.x - ob.x, dz = o.z - ob.z, d = hyp(dx, dz), min = ob.r + r;
      if (d < min) { if (d > 1e-6) { const k = (min - d) / d; o.x += dx * k; o.z += dz * k; } else o.x += min; }
    }
  }
  fire(dt, inp) {
    const p = this.p; p.fireCd -= dt;
    const ax = inp.ax || 0, az = inp.az || 0, am = hyp(ax, az);
    if (am > 0.01) { p.aimX = ax / am; p.aimZ = az / am; p.face = Math.atan2(p.aimX, p.aimZ); }
    else if (p.moving) p.face = Math.atan2(p.vxm, p.vzm);
    p.firing = !!inp.fire && am > 0.01;
    if (!p.firing || p.fireCd > 0) return;
    p.fireCd = this.st.interval;
    const s = this.st, base = Math.atan2(p.aimZ, p.aimX);
    const angles = [];
    const n = s.arrows, spread = 0.17;
    for (let i = 0; i < n; i++) angles.push(base + (i - (n - 1) / 2) * spread);
    if (s.back >= 1) angles.push(base + Math.PI);
    if (s.back >= 2) { angles.push(base + Math.PI / 2); angles.push(base - Math.PI / 2); }
    for (const a of angles) this.bullets.push({ x: p.x + Math.cos(a) * 0.6, z: p.z + Math.sin(a) * 0.6, vx: Math.cos(a) * 17, vz: Math.sin(a) * 17, bounce: s.bounce, pierce: s.pierce, hit: [], life: 1.6 });
    this.events.push({ t: 'shoot', x: p.x, z: p.z, a: base });
  }
  hurtPlayer(dmg, sx, sz) {
    const p = this.p;
    if (p.iframes > 0 || p.dead || (this.phase !== 'combat' && this.phase !== 'clear')) return false;
    p.hp -= dmg; p.iframes = 0.6; p.hurt = 0.25; this.run.hitsTaken++;
    this.events.push({ t: 'hurt', dmg: Math.round(dmg), x: p.x, z: p.z });
    const d = hyp(p.x - sx, p.z - sz) || 1; p.x += (p.x - sx) / d * 0.35; p.z += (p.z - sz) / d * 0.35; this.collideCircle(p, PR);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.phase = 'dying'; this.dyingT = 1.3; this.events.push({ t: 'dying' }); }
    return true;
  }
  /** Hồi sinh sau khi trả ngọc / xem quảng cáo: về lại phòng đang đánh, nửa máu, miễn thương 2,5 giây. */
  revive() {
    if (this.phase !== 'dead' && this.phase !== 'dying') return false;
    this.p.dead = false; this.p.hp = this.p.maxHp * 0.5; this.p.iframes = 2.5; this.run.revives++;
    this.ebullets.length = 0; this.phase = 'combat';
    for (const e of this.enemies) {
      const d = hyp(e.x - this.p.x, e.z - this.p.z);
      if (d < 3.5 && !e.boss) { e.x += (e.x - this.p.x) / (d || 1) * 3; e.z += (e.z - this.p.z) / (d || 1) * 3; this.collideCircle(e, e.r); }
    }
    this.events.push({ t: 'revive' });
    return true;
  }
  heal(n) { this.p.hp = Math.min(this.p.maxHp, this.p.hp + n); }

  // ---------- đạn của người chơi ----------
  critRoll() { return this.rng.chance(this.st.crit); }
  damageEnemy(e, dmg, o = {}) {
    if (e.spawnT > 0 || e.hp <= 0) return false;
    const crit = o.crit ?? false; if (crit) dmg *= 2;
    e.hp -= dmg; e.flash = 0.1;
    if (o.dx !== undefined && !e.boss && e.type !== 'warrior') { e.x += o.dx * 0.12; e.z += o.dz * 0.12; this.collideCircle(e, e.r); }
    this.events.push({ t: 'hit', x: e.x, z: e.z, dmg: Math.round(dmg), crit, boss: e.boss, elite: e.elite, id: e.id, dot: !!o.dot });
    if (e.hp <= 0) this.killEnemy(e);
    return true;
  }
  killEnemy(e) {
    const i = this.enemies.indexOf(e); if (i < 0) return;
    this.enemies.splice(i, 1);
    const def = ENEMIES[e.type], depth = this.room.card.depth;
    this.run.kills++;
    this.run.xp += def.xp * (1 + 0.05 * depth) * (e.elite ? 3 : 1);
    const gold = def.gold * (1 + 0.1 * depth) * (e.elite ? 3 : 1) * this.st.gold * (this.room.card.kind === 'vault' ? 3 : 1);
    const coins = Math.min(e.boss ? 24 : 7, 1 + Math.floor(gold / 3));
    for (let k = 0; k < coins; k++) this.dropPickup('coin', e.x, e.z, gold / coins);
    if (!e.boss && this.rng.chance(e.elite ? 0.5 : 0.07)) this.dropPickup('heart', e.x, e.z, 0.08);
    if (this.st.vamp) this.heal(this.p.maxHp * 0.02 * this.st.vamp);
    this.events.push({ t: 'kill', x: e.x, z: e.z, type: e.type, elite: e.elite, boss: e.boss, id: e.id });
    if (e.boss) { this.ebullets.length = 0; for (const o of this.enemies.slice()) this.killEnemy(o); }
  }
  dropPickup(kind, x, z, val) {
    const a = this.rng.range(0, 6.283), sp = this.rng.range(2, 5.5);
    this.pickups.push({ kind, x, z, y: 0.5, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: this.rng.range(4, 7), val, t: 0, id: _id++ });
  }
  nearestEnemy(x, z, maxD, skip) {
    let best = null, bd = maxD;
    for (const e of this.enemies) { if ((skip && skip.includes(e.id)) || e.spawnT > 0) continue; const d = hyp(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  applyHitEffects(e, dmg) {
    const s = this.st;
    if (s.burn) { e.burnT = 3; e.burnDps = Math.max(e.burnDps, s.dmg * 0.25 * s.burn); }
    if (s.frost) { e.slowT = 1.5; e.slowF = Math.min(0.6, 0.25 + 0.1 * s.frost); }
    if (s.explode) {
      const rad = 1.4 + 0.3 * s.explode; this.events.push({ t: 'boom', x: e.x, z: e.z, r: rad });
      for (const o of this.enemies.slice()) if (o !== e && hyp(o.x - e.x, o.z - e.z) < rad + o.r) this.damageEnemy(o, dmg * 0.5, {});
    }
    if (s.chain && this.rng.chance(0.3 * s.chain)) {
      const o = this.nearestEnemy(e.x, e.z, 5.5, [e.id]);
      if (o) { this.events.push({ t: 'chain', x1: e.x, z1: e.z, x2: o.x, z2: o.z }); this.damageEnemy(o, dmg * 0.6, {}); }
    }
  }
  updateBullets(dt) {
    const B = this.bullets;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i];
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      let dead = b.life <= 0;
      if (!dead) {
        let hitWall = false;
        if (b.x < -HX) { b.x = -HX; b.vx = Math.abs(b.vx); hitWall = true; } else if (b.x > HX) { b.x = HX; b.vx = -Math.abs(b.vx); hitWall = true; }
        if (b.z < -HZ) { b.z = -HZ; b.vz = Math.abs(b.vz); hitWall = true; } else if (b.z > HZ) { b.z = HZ; b.vz = -Math.abs(b.vz); hitWall = true; }
        if (hitWall) { if (b.bounce > 0) { b.bounce--; b.hit.length = 0; this.events.push({ t: 'bounce', x: b.x, z: b.z }); } else dead = true; }
      }
      if (!dead && this.room) for (const ob of this.room.obstacles) {
        const dx = b.x - ob.x, dz = b.z - ob.z, d = hyp(dx, dz);
        if (d < ob.r + 0.15) {
          if (b.bounce > 0 && d > 1e-6) { const nx = dx / d, nz = dz / d, dot = b.vx * nx + b.vz * nz; b.vx -= 2 * dot * nx; b.vz -= 2 * dot * nz; b.x = ob.x + nx * (ob.r + 0.2); b.z = ob.z + nz * (ob.r + 0.2); b.bounce--; b.hit.length = 0; this.events.push({ t: 'bounce', x: b.x, z: b.z }); }
          else dead = true;
          break;
        }
      }
      if (!dead) for (const e of this.enemies) {
        if (e.spawnT > 0 || b.hit.includes(e.id)) continue;
        if (hyp(e.x - b.x, e.z - b.z) < e.r + 0.22) {
          const crit = this.critRoll(), dmg = this.st.dmg;
          const m = hyp(b.vx, b.vz) || 1;
          this.damageEnemy(e, dmg, { crit, dx: b.vx / m, dz: b.vz / m });
          this.applyHitEffects(e, dmg * (crit ? 2 : 1));
          b.hit.push(e.id);
          if (b.pierce > 0) b.pierce--;
          else if (b.bounce > 0) {
            b.bounce--;
            const t = this.nearestEnemy(b.x, b.z, 14, b.hit);
            if (t) { const dx = t.x - b.x, dz = t.z - b.z, d = hyp(dx, dz) || 1; b.vx = dx / d * 17; b.vz = dz / d * 17; this.events.push({ t: 'bounce', x: b.x, z: b.z }); } else dead = true;
          } else dead = true;
          break;
        }
      }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); }
    }
  }
  updateBlades() {
    const n = this.st.blades, p = this.p;
    this.blades.length = n;
    for (let i = 0; i < n; i++) {
      const a = this.time * 3.8 + i * (Math.PI * 2 / n), rad = 2.1;
      const bl = this.blades[i] || (this.blades[i] = { x: 0, z: 0, a: 0 });
      bl.x = p.x + Math.cos(a) * rad; bl.z = p.z + Math.sin(a) * rad; bl.a = a;
    }
    if (!n || this.phase !== 'combat') return;
    for (const bl of this.blades) {
      for (const e of this.enemies) {
        if (e.spawnT > 0 || this.time - e.bladeT < 0.4) continue;
        if (hyp(e.x - bl.x, e.z - bl.z) < e.r + 0.45) { e.bladeT = this.time; this.damageEnemy(e, this.st.dmg * 0.8, { dx: Math.cos(bl.a + 1.57), dz: Math.sin(bl.a + 1.57) }); this.events.push({ t: 'blade' }); }
      }
      for (let i = this.ebullets.length - 1; i >= 0; i--) { const eb = this.ebullets[i]; if (hyp(eb.x - bl.x, eb.z - bl.z) < 0.7) { this.ebullets.splice(i, 1); this.events.push({ t: 'bounce', x: bl.x, z: bl.z }); } }
    }
  }

  // ---------- quái ----------
  updateEnemies(dt) {
    const p = this.p, E = this.enemies;
    for (const e of E.slice()) {
      if (e.hp <= 0) continue;
      e.t += dt; if (e.flash > 0) e.flash -= dt; if (e.hitCd > 0) e.hitCd -= dt; if (e.atkT > 0) e.atkT -= dt;
      if (e.spawnT > 0) { e.spawnT -= dt; if (e.spawnT <= 0) { e.state = 'move'; if (e.boss) this.events.push({ t: 'bossIntro' }); } continue; }
      if (e.burnT > 0) {
        e.burnT -= dt; e.hp -= e.burnDps * dt; e.dotAcc += e.burnDps * dt;
        if (e.dotAcc >= 4) { this.events.push({ t: 'hit', x: e.x, z: e.z, dmg: Math.round(e.dotAcc), crit: false, dot: true, id: e.id }); e.dotAcc = 0; }
        if (e.hp <= 0) { this.killEnemy(e); continue; }
      }
      let slow = 1; if (e.slowT > 0) { e.slowT -= dt; slow = 1 - e.slowF; }
      const dx = p.x - e.x, dz = p.z - e.z, dist = hyp(dx, dz) || 1, ux = dx / dist, uz = dz / dist;
      const sp = e.speed * slow;
      e.cd -= dt;
      switch (e.type) {
        case 'minion': this.aiChase(e, dt, sp, ux, uz, dist); break;
        case 'warrior': this.aiWarrior(e, dt, sp, ux, uz, dist); break;
        case 'rogue': this.aiRogue(e, dt, sp, ux, uz, dist); break;
        case 'mage': this.aiMage(e, dt, sp, ux, uz, dist); break;
        case 'boss': this.aiBoss(e, dt, sp, ux, uz, dist); break;
        case 'boss2': this.aiBoss2(e, dt, sp, ux, uz, dist); break;
      }
      if (e.state !== 'dash' && e.state !== 'charge') e.face = Math.atan2(ux, uz);
    }
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j]; if (a.spawnT > 0 || b.spawnT > 0) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz), min = (a.r + b.r) * 0.9;
      if (d < min && d > 1e-6) { const k = (min - d) / d / 2; const wa = a.boss ? 0 : 1, wb = b.boss ? 0 : 1; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; }
    }
    for (const e of E) this.collideCircle(e, e.r);
  }
  move(e, dt, vx, vz) { e.x += vx * dt; e.z += vz * dt; e.vx = vx; e.vz = vz; }
  touch(e, dist, mul = 1) {
    if (dist < e.r + PR + 0.1 && e.hitCd <= 0) { if (this.hurtPlayer(e.dmg * mul, e.x, e.z)) { e.hitCd = 0.9; e.atkT = 0.35; } }
  }
  aiChase(e, dt, sp, ux, uz, dist) { e.state = 'move'; this.move(e, dt, ux * sp, uz * sp); this.touch(e, dist); }
  aiWarrior(e, dt, sp, ux, uz, dist) {
    if (e.state === 'windup') { e.wt -= dt; if (e.wt <= 0) { if (dist < e.r + PR + 0.9) this.hurtPlayer(e.dmg, e.x, e.z); e.state = 'move'; e.cd = 1.1; e.atkT = 0.4; this.events.push({ t: 'swing', x: e.x, z: e.z }); } return; }
    e.state = 'move'; this.move(e, dt, ux * sp, uz * sp);
    if (dist < e.r + PR + 0.9 && e.cd <= 0) { e.state = 'windup'; e.wt = 0.45; this.events.push({ t: 'telegraph', id: e.id }); }
  }
  aiRogue(e, dt, sp, ux, uz, dist) {
    if (e.state === 'windup') { e.wt -= dt; if (e.wt <= 0) { e.state = 'dash'; e.dt2 = 0.5; } return; }
    if (e.state === 'dash') {
      e.dt2 -= dt; this.move(e, dt, e.dx * 12.5, e.dz * 12.5);
      if (dist < e.r + PR + 0.05 && e.hitCd <= 0) { if (this.hurtPlayer(e.dmg, e.x, e.z)) e.hitCd = 1; }
      if (e.dt2 <= 0) { e.state = 'rest'; e.wt = 0.9; e.cd = 1.2; }
      return;
    }
    if (e.state === 'rest') { e.wt -= dt; if (e.wt <= 0) e.state = 'move'; return; }
    e.state = 'move'; this.move(e, dt, ux * sp, uz * sp); this.touch(e, dist, 0.6);
    if (dist < 6.5 && dist > 2 && e.cd <= 0) { e.state = 'windup'; e.wt = 0.6; e.dx = ux; e.dz = uz; this.events.push({ t: 'telegraph', id: e.id, dash: true }); }
  }
  aiMage(e, dt, sp, ux, uz, dist) {
    if (e.state === 'windup') { e.wt -= dt; if (e.wt <= 0) { this.shootE(e, ux, uz, 6.8, e.dmg); e.state = 'move'; e.cd = 1.7; e.atkT = 0.4; } return; }
    e.state = 'move';
    if (dist < 4.5) this.move(e, dt, -ux * sp, -uz * sp); else if (dist > 8.5) this.move(e, dt, ux * sp, uz * sp); else this.move(e, dt, -uz * sp * 0.5, ux * sp * 0.5);
    if (e.cd <= 0 && dist < 13) { e.state = 'windup'; e.wt = 0.5; this.events.push({ t: 'telegraph', id: e.id }); }
  }
  shootE(e, ux, uz, speed, dmg) {
    this.ebullets.push({ x: e.x + ux * 0.6, z: e.z + uz * 0.6, vx: ux * speed, vz: uz * speed, dmg, life: 4, id: _id++ });
    this.events.push({ t: 'ebolt', x: e.x, z: e.z });
  }
  aiBoss(e, dt, sp, ux, uz, dist) {
    const hpR = e.hp / e.maxHp; e.phase = hpR < 0.3 ? 3 : hpR < 0.6 ? 2 : 1;
    const fast = e.phase === 3 ? 0.75 : 1;
    switch (e.state) {
      case 'move': {
        this.move(e, dt, ux * sp * 0.7, uz * sp * 0.7); this.touch(e, dist, 1);
        if (e.cd <= 0) { e.cycle++; const k = e.cycle % 3; e.state = k === 1 ? 'tele' : k === 2 ? 'cast' : 'slam'; e.wt = (k === 1 ? 0.9 : 0.7) * fast; e.dx = ux; e.dz = uz; this.events.push({ t: 'telegraph', id: e.id, dash: k === 1 }); }
        break;
      }
      case 'tele': e.wt -= dt; e.dx = ux; e.dz = uz; if (e.wt <= 0) { e.state = 'charge'; e.dt2 = 1.0; e.face = Math.atan2(e.dx, e.dz); } break;
      case 'charge': {
        e.dt2 -= dt; this.move(e, dt, e.dx * 12, e.dz * 12);
        if (dist < e.r + PR && e.hitCd <= 0) { if (this.hurtPlayer(e.dmg * 1.3, e.x, e.z)) e.hitCd = 1.0; }
        if (e.dt2 <= 0 || Math.abs(e.x) > HX - e.r - 0.1 || Math.abs(e.z) > HZ - e.r - 0.1) { e.state = 'rest'; e.wt = 0.9 * fast; this.events.push({ t: 'shake', n: 0.6 }); }
        break;
      }
      case 'cast': e.wt -= dt; if (e.wt <= 0) {
        const n = e.phase === 1 ? 12 : 16, off = this.rng.range(0, 6.28);
        for (let i = 0; i < n; i++) { const a = off + i * Math.PI * 2 / n; this.shootE(e, Math.cos(a), Math.sin(a), 5.2, e.dmg * 0.5); }
        if (e.phase >= 2) { const alive = this.enemies.filter(o => !o.boss).length; if (alive < 5) for (let k = 0; k < 2; k++) this.addEnemy('minion', false, this.rng, { x: e.x + (k ? 2.5 : -2.5), z: e.z + 1 }); }
        e.state = 'rest'; e.wt = 0.9 * fast; e.atkT = 0.5;
      } break;
      case 'slam': e.wt -= dt; if (e.wt <= 0) {
        this.events.push({ t: 'shake', n: 0.9 }); this.events.push({ t: 'boom', x: e.x, z: e.z, r: 4.2 });
        if (dist < 4.2 + PR) this.hurtPlayer(e.dmg, e.x, e.z);
        const n = 8; for (let i = 0; i < n; i++) { const a = e.cycle + i * Math.PI * 2 / n; this.shootE(e, Math.cos(a), Math.sin(a), 6.2, e.dmg * 0.4); }
        e.state = 'rest'; e.wt = 1.0 * fast; e.atkT = 0.5;
      } break;
      case 'rest': e.wt -= dt; if (e.wt <= 0) { e.state = 'move'; e.cd = 1.1 * fast; } break;
      default: e.state = 'move'; e.cd = 1;
    }
  }
  /** Pháp Vương Xương (trùm chương 2): giữ khoảng cách, dịch chuyển + bắn quạt, bắn quạt 3 loạt, vòng đạn + triệu hồi sát thủ. */
  aiBoss2(e, dt, sp, ux, uz, dist) {
    const hpR = e.hp / e.maxHp; e.phase = hpR < 0.3 ? 3 : hpR < 0.6 ? 2 : 1;
    const fast = e.phase === 3 ? 0.75 : 1, p = this.p;
    switch (e.state) {
      case 'move':
        if (dist < 5.5) this.move(e, dt, -ux * sp, -uz * sp); else if (dist > 9) this.move(e, dt, ux * sp * 0.7, uz * sp * 0.7); else this.move(e, dt, -uz * sp * 0.6, ux * sp * 0.6);
        this.touch(e, dist, 1);
        if (e.cd <= 0) { e.cycle++; const k = e.cycle % 3; e.k = k === 1 ? 'blink' : k === 2 ? 'fan' : 'nova'; e.state = 'windup'; e.wt = (k === 1 ? 0.8 : 0.7) * fast; this.events.push({ t: 'telegraph', id: e.id }); }
        break;
      case 'windup': e.wt -= dt; if (e.wt <= 0) {
        if (e.k === 'blink') {
          const r = this.rng; this.events.push({ t: 'spawn', x: e.x, z: e.z, boss: true });
          e.x = -Math.sign(p.x || 1) * r.range(1.5, 3.8); e.z = r.range(-6.6, -2.5); this.collideCircle(e, e.r); this.events.push({ t: 'spawn', x: e.x, z: e.z, boss: true });
          const base = Math.atan2(p.z - e.z, p.x - e.x); for (let i = -1; i <= 1; i++) this.shootE(e, Math.cos(base + i * 0.25), Math.sin(base + i * 0.25), 6.4, e.dmg * 0.45);
          e.state = 'rest'; e.wt = 0.7 * fast;
        } else if (e.k === 'fan') { e.state = 'fan'; e.volleys = 3; e.wt = 0; }
        else {
          const n = e.phase === 1 ? 14 : 18, off = this.rng.range(0, 6.28);
          for (let i = 0; i < n; i++) { const a = off + i * Math.PI * 2 / n; this.shootE(e, Math.cos(a), Math.sin(a), 4.8, e.dmg * 0.5); }
          if (e.phase >= 2 && this.enemies.filter(o => !o.boss).length < 4) for (const sx of [-2.4, 2.4]) this.addEnemy('rogue', false, this.rng, { x: e.x + sx, z: e.z + 1.2 });
          this.events.push({ t: 'shake', n: 0.5 }); e.state = 'rest'; e.wt = 1.0 * fast; e.atkT = 0.5;
        }
      } break;
      case 'fan': e.wt -= dt; if (e.wt <= 0) {
        const base = Math.atan2(p.z - e.z, p.x - e.x); for (let i = -2; i <= 2; i++) this.shootE(e, Math.cos(base + i * 0.2), Math.sin(base + i * 0.2), 6.6, e.dmg * 0.45);
        e.volleys--; e.wt = 0.42 * fast; e.atkT = 0.4; if (e.volleys <= 0) { e.state = 'rest'; e.wt = 0.9 * fast; }
      } break;
      case 'rest': e.wt -= dt; if (e.wt <= 0) { e.state = 'move'; e.cd = 1.0 * fast; } break;
      default: e.state = 'move'; e.cd = 1;
    }
  }
  updateEBullets(dt) {
    const B = this.ebullets, p = this.p;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      let dead = b.life <= 0 || Math.abs(b.x) > HX + 0.3 || Math.abs(b.z) > HZ + 0.3;
      if (!dead && this.room) for (const ob of this.room.obstacles) if (hyp(b.x - ob.x, b.z - ob.z) < ob.r) { dead = true; break; }
      if (!dead && hyp(b.x - p.x, b.z - p.z) < PR + 0.25) { this.hurtPlayer(b.dmg, b.x - b.vx * 0.1, b.z - b.vz * 0.1); dead = true; }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); }
    }
  }
  updatePickups(dt, magnet) {
    const P = this.pickups, p = this.p;
    for (let i = P.length - 1; i >= 0; i--) {
      const k = P[i]; k.t += dt;
      if (k.y > 0.25 || k.vy > 0) { k.vy -= 18 * dt; k.y += k.vy * dt; k.x += k.vx * dt; k.z += k.vz * dt; k.vx *= 0.97; k.vz *= 0.97; if (k.y <= 0.25) { k.y = 0.25; k.vy = 0; k.vx = k.vz = 0; } }
      k.x = Math.max(-HX + 0.3, Math.min(HX - 0.3, k.x)); k.z = Math.max(-HZ + 0.3, Math.min(HZ - 0.3, k.z));
      const d = hyp(p.x - k.x, p.z - k.z);
      if (k.t > 0.55 && (magnet || d < 3.2 || k.t > 5)) { const sp = magnet ? 17 : 11; const m = d || 1; k.x += (p.x - k.x) / m * Math.min(d, sp * dt); k.z += (p.z - k.z) / m * Math.min(d, sp * dt); }
      if (k.t > 0.4 && d < 0.75) {
        if (k.kind === 'coin') { this.run.gold += k.val; this.events.push({ t: 'coin', x: k.x, z: k.z, v: k.val }); }
        else { this.heal(this.p.maxHp * k.val); this.events.push({ t: 'heart', x: k.x, z: k.z }); }
        P[i] = P[P.length - 1]; P.pop();
      }
    }
  }

  // ---------- nộp thưởng ----------
  /** Phần vàng/XP chưa chuyển sang MetaSave. Gọi khi xong phòng, khi chết và khi thắng: vàng và XP không bao giờ mất. */
  takeBank() {
    const g = Math.floor(this.run.gold - this.run.banked), x = Math.floor(this.run.xp - this.run.xpBanked);
    this.run.banked += g; this.run.xpBanked += x;
    return { gold: g, xp: x, kills: this.run.kills };
  }
  drain() { const e = this.events; this.events = []; return e; }
}
