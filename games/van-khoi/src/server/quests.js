// Quests on the server (M5-C): per player a state machine offer -> accept -> progress -> turn in, driven by one tiny
// event bus. Other modules only need to call
//     this.questEvent(c, { type, ... })
// types: pickup {item,n} craft {item,n} place {block,pos} kill {sp,hostile,boss,pos} feed breed sleep stone {first}
//        buy {item,n} talk {npc,role} pos {pos}. This file wraps the existing server paths (pickup, craft, place, kill,
//        feed, bed, Đá Dẫn Đường, travel) itself, so they stay untouched; a boss module calls
//        this.questEvent(c, { type:'kill', boss:'moc_quy' }) and an NPC module this.talkTo(c, npc) / this.openShop(c, npc).
// Side quests are generated per town from the world state (src/shared/data/quests.js templates), refreshed each game hour.
import { ID, BLOCKS, SOLID } from '../shared/blocks.js?v=20261223a';
import { ITEMS, ITEM, TAGS } from '../shared/data/items.js?v=20261223a';
import { FAUNA } from '../shared/data/fauna.js?v=20261223a';
import { countItem, removeItem } from '../shared/inventory.js?v=20261223a';
import { MAIN, mainDef, TEMPLATES, TEMPLATE, giverName, MAX_OPEN_TOWN, MAX_OPEN_PLAYER, OFFER_DAYS, describeStep } from '../shared/data/quests.js?v=20261223a';
import { NATIONS, JOBS } from '../shared/data/shops.js?v=20261223a';
import { OVERWORLD } from '../shared/dimensions.js?v=20261223a';

const WALLET_CAP = 9999999, TURNIN_REACH = 90, TOWN_REACH = 170;
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
const rngOf = seed => { let h = typeof seed === 'string' ? hashStr(seed) : seed >>> 0; return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const matchItem = (spec, id) => (spec.startsWith('#') ? TAGS[spec.slice(1)].some(k => ITEM[k] === id) : ITEM[spec] === id);
const blockMatch = (st, b) => { const key = BLOCKS[b] && BLOCKS[b].id; if (!key) return false; return (st.blocks || [st.block]).some(n => key === n || key.startsWith(n + '_')); };
const inArea = (st, pos) => !st.at || (pos && d2(pos, st.at) <= (st.r || 30));
const GREET = {
  elder: ['Gió kể về con suốt buổi sáng. Có việc cho đôi tay con đây.', 'Ngồi xuống đi, con. Gió thổi thì chuyện mới tới.'],
  trader: ['Hàng mới về, xem thử đi.', 'Mua rẻ, bán đắt, ai cũng sống. Cần gì cứ nói.'],
  smith: ['Lò vẫn nóng. Cần gì thì nói.', 'Sắt không biết nói dối, người thì có.'],
  farmer: ['Mùa này mưa thất thường, ruộng khổ lắm.', 'Có rảnh thì giúp tôi một tay nhé.'],
  _: ['Chào bạn. Làng này dạo gần đây nhiều việc lắm.', 'Bạn từ xa tới à?'],
};

export function installQuests(Server) {
  const P = Server.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { return f.call(this, o, ...a); }; };

  // ---- towns: the town agent's list when it exists, else the generated village and the clock tower ------------------
  P.questTowns = function () {
    if (this.allTowns) return this.allTowns();
    if (!this._qtowns) {
      const zs = this.genZones ? this.genZones() : [], out = [];
      for (const z of zs) {
        if (z.kind === 'village') out.push({ id: 'village', name: 'Làng Gió Đầu Nguồn', nation: 'dai_phong', pos: [z.x + 0.5, z.h + 1, z.z + 0.5], fields: 1 });
        else if (z.kind === 'clocktower') out.push({ id: 'clocktower', name: 'Trạm Tháp Đồng Hồ Gãy', nation: 'dai_phong', pos: [z.x + 0.5, z.h + 1, z.z + 0.5], fields: 0 });
      }
      this._qtowns = out;
    }
    return this._qtowns;
  };
  P.questTownAt = function (pos, reach = TOWN_REACH) {
    if (this.townOf) { const nt = this.townOf(pos); if (nt) { const t = this.questTowns().find(q => q.id === nt.id); if (t) return t; } }   // the NPC module's town, in quest form
    let best = null, bd = reach; for (const t of this.questTowns()) { const d = d2(t.pos, pos); if (d < bd) { bd = d; best = t; } }
    return best;
  };
  P.questLandmarks = function () { return this.questTowns().filter(t => t.id !== 'village').map(t => ({ name: t.name, pos: t.pos })); };

  // ---- per-town offers, saved in store 'quests' --------------------------------------------------------------------
  P.townOffers = async function (id) {
    this._offers ??= new Map();
    if (!this._offers.has(id)) this._offers.set(id, (await this.store.get('quests', `${this.worldId}/offers/${id}`)) || { v: 1, offers: [], cd: {}, hour: -1, n: 0 });
    return this._offers.get(id);
  };
  P.saveOffers = async function () { if (!this._offers) return; for (const id of this._offersDirty || []) await this.store.put('quests', `${this.worldId}/offers/${id}`, this._offers.get(id)); this._offersDirty?.clear(); };
  const dirtyOffers = (s, id) => { (s._offersDirty ||= new Set()).add(id); };
  P.questCtx = async function (town, rng, day) {
    const C = await this.crops(), S = await this.stones(), others = this.questTowns().filter(t => t.id !== town.id);
    const fields = town.fields ?? C.list.filter(k => Math.hypot(k.x - town.pos[0], k.z - town.pos[2]) < 120).length;
    return { rng, pick: a => a[Math.floor(rng() * a.length)], town, other: others.length ? others[Math.floor(rng() * others.length)] : null, day, fields, stones: S.list.length, landmarks: this.questLandmarks() };
  };
  // build one offer from a template (null when the world state does not fit); the tests and the generator both use this
  P.offerFromTemplate = async function (town, tplId, seed) {
    const T = await this.townOffers(town.id), tpl = TEMPLATE[tplId], rng = rngOf(`${this.world.seed}:${town.id}:${tplId}:${seed}`), day = this.days();
    const made = tpl.make(await this.questCtx(town, rng, day)); if (!made) return null;
    const role = tpl.roles ? tpl.roles[Math.floor(rng() * tpl.roles.length)] : ['trader', 'farmer', 'smith', 'elder'][Math.floor(rng() * 4)];
    const q = { ...made, id: `${tplId}:${town.id}:${seed}:${T.n++}`, tpl: tplId, kind: 'side', state: 'offered', days: tpl.days || OFFER_DAYS, expires: day + OFFER_DAYS,
      giver: { name: giverName(town.nation, rng), role, town: town.name, townId: town.id, nation: town.nation, pos: town.pos }, town: { id: town.id, name: town.name, nation: town.nation }, step: 0 };
    T.offers.push(q); T.cd[tplId] = day; dirtyOffers(this, town.id);
    return q;
  };
  // a game hour passes -> at most one new offer per hour, up to 3 open, weighted by template, with a cooldown and no duplicate target
  P.refreshTown = async function (town) {
    const T = await this.townOffers(town.id), day = this.days(), hourNow = Math.floor(day * 24);
    const before = T.offers.length; T.offers = T.offers.filter(o => o.expires > day); if (T.offers.length !== before) dirtyOffers(this, town.id);
    if (T.hour < 0) T.hour = hourNow - 3;
    let rounds = Math.min(hourNow - T.hour, 6); T.hour = hourNow;
    while (rounds-- > 0 && T.offers.length < MAX_OPEN_TOWN) {
      const hr = hourNow - rounds, rng = rngOf(`${this.world.seed}:${town.id}:${hr}`);
      const pool = TEMPLATES.filter(t => day - (T.cd[t.id] ?? -9) >= t.cooldown); let sum = pool.reduce((a, t) => a + t.weight, 0), pickT = null;
      for (let tries = 0; tries < 8 && pool.length; tries++) {
        let w = rng() * sum; pickT = pool[0]; for (const t of pool) { w -= t.weight; if (w <= 0) { pickT = t; break; } }
        const q = await this.offerFromTemplate(town, pickT.id, hr);
        if (!q) { pool.splice(pool.indexOf(pickT), 1); sum -= pickT.weight; continue; }
        if (T.offers.some(o => o !== q && o.tpl === q.tpl && o.key === q.key)) { T.offers.pop(); continue; }   // the same (template, target) is already open
        break;
      }
    }
    return T;
  };

  // ---- the player's side ---------------------------------------------------------------------------------------------
  P.questInit = async function (c) {
    const p = c.player; p.quests ??= { v: 1, active: [], done: {}, tracked: null }; p.rep ??= { nation: {}, town: {} };
    await this.econ();
    if (this.mode() !== 'creative') {
      // main chapters are given in person by Bà Lão Gió (story.js availableMain / quest op 'main'), not forced on a new player
      for (const q of p.quests.active) if (q.spawn && q.state === 'active') await this.spawnLost(c, q);
    }
    this.sendQuests(c);
  };
  P.acceptMain = function (c, id) {
    const p = c.player, def = mainDef(id); if (!def || p.quests.done[id] || p.quests.active.some(q => q.id === id)) return null;
    const q = { id, tpl: 'main', kind: 'main', title: def.title, desc: def.intro, giver: { name: def.giver, role: def.by || 'elder', town: 'Làng Gió Đầu Nguồn', townId: 'village', nation: def.nation }, steps: structuredClone(def.steps), step: 0, reward: def.reward, state: 'active', next: def.next || null };
    if (this.questMainSetup) this.questMainSetup(c, q);   // M6: a world without the NPC line counts the ride as done
    p.quests.active.push(q); p.quests.tracked ??= id; if (!p.quests.active.some(o => o.id === p.quests.tracked)) p.quests.tracked = id;
    c.send({ t: 'qtoast', title: q.title, sub: describeStep(q.steps[0]) });
    this.questSettle(c, q); return q;
  };
  P.sendQuests = function (c, extra) {
    const p = c.player; if (!p || !p.quests) return;
    this.questMarkLairs(c);
    if (extra && extra.offers) c.questExtra = extra;   // a background resend (a lair found) keeps the offers the log last showed
    c.send({ t: 'quests', active: p.quests.active, done: Object.keys(p.quests.done), tracked: p.quests.tracked, rep: p.rep, ...extra });
  };
  // the tracker points at a boss step's lair: the lair is chosen at run time (bosses.js), so the step's `mark` is filled in
  // once it is known; until then it is looked up in the background and the log is sent again
  P.questMarkLairs = function (c) {
    if (!this.bossLairPos) return;
    for (const q of c.player.quests.active) for (const st of q.steps) {
      if (st.type !== 'kill' || !st.boss || st.mark) continue;
      const lair = this.bossSt && this.bossSt.lairs[st.boss];
      if (lair) { st.mark = lair.pos.slice(); continue; }
      const key = c.key + '/' + st.boss; this._markBusy ??= new Set(); if (this._markBusy.has(key)) continue; this._markBusy.add(key);
      this.bossLairPos(st.boss).then(() => this.sendQuests(c, c.questExtra)).catch(e => this.log('error', 'quest mark: ' + e.message)).finally(() => this._markBusy.delete(key));
    }
  };
  const owned = (p, test) => countItem(p.inv, test);
  // steps that read the player's state rather than an event: have n of an item, stand near a point
  P.questSettle = function (c, q) {
    const p = c.player; let moved = false;
    for (let guard = 0; guard < 12 && q.state === 'active'; guard++) {
      const st = q.steps[q.step]; if (!st) break;
      if (st.type === 'have') { st.prog = Math.min(st.n, owned(p, id => matchItem(st.item, id))); if (st.prog < st.n) break; }
      else if (st.type === 'arrive') { if (p.dim !== OVERWORLD || d2(p.pos, st.at) > st.r) break; st.prog = 1; }
      else if (st.type === 'vehicle' && st.prog < st.n) { if (!(st.alt || []).some(a => a.have && owned(p, id => id === ITEM[a.have]) > 0)) break; st.prog = st.n; }   // M7: the route without vehicles
      else if (st.prog < st.n) break;
      moved = true; this.questNext(c, q);
    }
    return moved;
  };
  P.questNext = function (c, q) {
    q.step++;
    if (q.step >= q.steps.length) {
      q.state = 'ready';
      if (q.kind === 'main') return this.questComplete(c, q.id);
      c.send({ t: 'qtoast', title: 'Xong việc: ' + q.title, sub: `Quay lại gặp ${q.giver.name} ở ${q.turnName || q.giver.town} để nhận thưởng` });
    } else c.send({ t: 'qtoast', title: q.title, sub: 'Tiếp theo: ' + describeStep(q.steps[q.step]) });
  };
  P.questAdvance = function (c, q, ev) {
    const st = q.steps[q.step]; if (!st) return false;
    let hit = 0;
    switch (st.type) {
      case 'gather': hit = ev.type === 'pickup' && matchItem(st.item, ev.item) ? ev.n : 0; break;
      case 'craft': hit = ev.type === 'craft' && ITEM[st.item] === ev.item ? ev.n : 0; break;
      case 'buy': hit = ev.type === 'buy' && ITEM[st.item] === ev.item ? ev.n : 0; break;
      case 'place': hit = ev.type === 'place' && blockMatch(st, ev.block) && inArea(st, ev.pos) ? 1 : 0; break;
      case 'kill': hit = ev.type === 'kill' && (st.boss ? ev.boss === st.boss : !ev.boss && (st.sp ? ev.sp === st.sp : !st.hostile || ev.hostile)) && inArea(st, ev.pos) ? 1 : 0; break;
      case 'feed': case 'breed': case 'sleep': hit = ev.type === st.type ? 1 : 0; break;
      case 'stone': hit = ev.type === 'stone' && (!st.fresh || ev.first) ? 1 : 0; break;
      case 'talk': hit = ev.type === 'talk' && ((st.npc && ev.npc === st.npc) || (st.role && ev.role === st.role)) ? 1 : 0; break;
      case 'ride': hit = ev.type === 'ride' && (!st.line || ev.line === st.line) && (st.to === undefined || ev.to === st.to) ? 1 : 0; break;   // M6: arrived by NPC train
      case 'train': hit = ev.type === 'train' && ev.op === st.op && (!st.cargo || ev.cargo) ? ev.n || 1 : 0; break;   // M6: a train assembled / a timetable loop that carried goods
      case 'vehicle': hit = (ev.type === 'vehicle.' + st.op && (!st.kind || ev.kind === st.kind) && (st.y === undefined || (ev.y ?? -1) >= st.y)) || (ev.type === 'sky' && (st.alt || []).some(a => a.sky)) ? 1 : 0; break;   // M7: vehicle events, or the sky route
    }
    let changed = false;
    if (hit) { st.prog = Math.min(st.n, st.prog + hit); changed = true; if (st.prog >= st.n) this.questNext(c, q); }
    return this.questSettle(c, q) || changed;
  };
  P.questEvent = function (c, ev) {
    const p = c.player; if (!p || !p.quests || p.dead) return;
    let changed = false;
    for (const q of [...p.quests.active]) if (q.state === 'active') changed = this.questAdvance(c, q, ev) || changed;
    if (changed) this.sendQuests(c);
  };

  // ---- accept, turn in, abandon -----------------------------------------------------------------------------------------
  P.questAccept = async function (c, offerId, townId) {
    const p = c.player, Q = p.quests; if (!Q || p.dead) return;
    const town = this.questTowns().find(t => t.id === townId); if (!town) return c.send({ t: 'toast', key: 'Không rõ nơi giao việc.' });
    if (Q.active.length >= MAX_OPEN_PLAYER) return c.send({ t: 'toast', key: `Đang nhận quá nhiều việc (${MAX_OPEN_PLAYER}).` });
    if (d2(p.pos, town.pos) > TOWN_REACH) return c.send({ t: 'toast', key: 'Bạn ở quá xa để nhận việc này.' });
    if (this.repOf(p, town.nation, town.id) <= -20) return c.send({ t: 'toast', key: 'Dân ở đây không tin bạn đủ để giao việc.' });
    const T = await this.refreshTown(town), i = T.offers.findIndex(o => o.id === offerId); if (i < 0) return c.send({ t: 'toast', key: 'Việc này đã có người nhận hoặc hết hạn.' });
    const q = T.offers.splice(i, 1)[0]; dirtyOffers(this, town.id);
    q.state = 'active'; q.deadline = this.days() + q.days; q.step = 0;
    Q.active.push(q); Q.tracked ??= q.id;
    if (q.give) this.giveOrDrop(c, q.give.map(([k, n]) => [ITEM[k], n]));
    if (q.spawn) await this.spawnLost(c, q);
    c.send({ t: 'qtoast', title: 'Nhận việc: ' + q.title, sub: describeStep(q.steps[0]) });
    this.questSettle(c, q); this.sendQuests(c);
    return q;
  };
  // the lost keepsake lies on the ground with a light pillar (rarity 4 never despawns), once per session
  P.spawnLost = async function (c, q) {
    this._lostDrops ??= new Set(); const key = c.key + '/' + q.id, sp = q.spawn;
    if (this._lostDrops.has(key) || owned(c.player, id => id === ITEM[sp.id])) return;
    let y = 120; for (; y > 2; y--) { const b = await this.blockAt(OVERWORLD, sp.at[0], y, sp.at[2]); if (b && SOLID[b]) break; }
    this._lostDrops.add(key); sp.at[1] = y + 1;
    this.spawnDrop(c.key, OVERWORLD, [sp.at[0] + 0.5, y + 1.3, sp.at[2] + 0.5], { id: ITEM[sp.id], n: 1 }, 4);
  };
  // pay out exactly once: the quest leaves `active` in the same step that grants, so a second turn-in finds nothing
  P.questComplete = function (c, id) {
    const p = c.player, Q = p.quests, i = Q.active.findIndex(q => q.id === id); if (i < 0) return { ok: false, why: 'Không có việc này.' };
    const q = Q.active[i]; if (q.state !== 'ready' || Q.done[q.id]) return { ok: false, why: 'Việc chưa xong.' };
    if (q.kind !== 'main') { const at = q.turnAt || q.giver.pos; if (p.dim !== OVERWORLD || d2(p.pos, at) > TURNIN_REACH) return { ok: false, why: `Hãy tới ${q.turnName || q.giver.town} để trả việc.` }; }
    for (const st of q.steps) if (st.type === 'have' && st.deliver && owned(p, id => matchItem(st.item, id)) < st.n) return { ok: false, why: `Còn thiếu ${ITEMS[ITEM[st.item]].vi}.` };
    for (const st of q.steps) if (st.type === 'have' && st.deliver) removeItem(p.inv, id => matchItem(st.item, id), st.n);
    for (const [k, n] of q.consume || []) removeItem(p.inv, id => id === ITEM[k], n);
    Q.active.splice(i, 1); Q.done[q.id] = +this.days().toFixed(2); q.state = 'done'; if (Q.tracked === q.id) Q.tracked = Q.active[0] ? Q.active[0].id : null;
    const R = q.reward, E = this._econ;
    if (R.xu) { const g = Math.min(R.xu, WALLET_CAP - p.wallet.xu); p.wallet.xu += g; if (E) E.ledger.push({ day: +this.days().toFixed(2), who: c.key, shop: q.id, op: 'quest', xu: g, bal: p.wallet.xu }); c.send({ t: 'wallet', wallet: p.wallet, gain: g }); }
    const nat = q.giver.nation && NATIONS[q.giver.nation]; if (nat && R.xp) { const k = nat.coin; p.wallet[k] = Math.min(99999, (p.wallet[k] || 0) + Math.max(1, Math.round(R.xp / 10))); }
    if (R.items && R.items.length) this.giveOrDrop(c, R.items.map(([k, n]) => [ITEM[k], n]));
    if (R.xp) { if (this.grantXp) this.grantXp(c, R.xp, 'quest'); else p.xp = (p.xp || 0) + R.xp; }
    if (typeof R.rep === 'number') this.repAdd(c, { nation: q.giver.nation, town: q.giver.townId }, R.rep); else if (R.rep) this.repAdd(c, R.rep, R.rep.n);
    if (q.repOther) this.repAdd(c, { nation: q.repOther.nation, town: q.repOther.id }, 2);
    this.sendInv(c); this.sendStat(c);
    c.send({ t: 'qtoast', title: 'Hoàn thành: ' + q.title, sub: [R.xu ? `+${R.xu} xu` : '', R.xp ? `+${R.xp} EXP` : ''].filter(Boolean).join('  ') });
    this.log('info', `${c.name} finished quest ${q.id}`);
    this.sendQuests(c); return { ok: true };
  };
  P.questAbandon = function (c, id) {
    const Q = c.player.quests, i = Q.active.findIndex(q => q.id === id); if (i < 0 || Q.active[i].kind === 'main') return;
    const q = Q.active.splice(i, 1)[0]; if (Q.tracked === id) Q.tracked = Q.active[0] ? Q.active[0].id : null;
    this.repAdd(c, { nation: q.giver.nation, town: q.giver.townId }, -1); this.sendQuests(c);
  };
  P.questMsg = async function (c, m) {
    const p = c.player; if (!p || !p.quests) return;
    switch (m.op) {
      case 'log': { const town = this.questTownAt(p.pos), offers = []; if (town) { const T = await this.refreshTown(town); offers.push(...T.offers); } return this.sendQuests(c, { offers, town: town ? { id: town.id, name: town.name, nation: town.nation } : null }); }
      case 'accept': return this.questAccept(c, String(m.id), String(m.town));
      case 'turnin': { const r = this.questComplete(c, String(m.id)); if (!r.ok) c.send({ t: 'toast', key: r.why }); return; }
      case 'abandon': return this.questAbandon(c, String(m.id));
      case 'track': if (p.quests.active.some(q => q.id === m.id)) { p.quests.tracked = m.id; this.sendQuests(c); } return;
      case 'trade': if (c.talk) return this.openShop(c, c.talk); return;
    }
  };
  P.questTick = async function () {
    this._qn = (this._qn || 0) + 1;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || !p.quests || p.dead) continue;
      this.questEvent(c, { type: 'pos', pos: p.pos });
      if (this._qn % 5) continue;
      if (this._econDirty) { this._econDirty = false; await this.saveEcon(); }
      const day = this.days(); let lost = false;
      for (const q of [...p.quests.active]) if (q.deadline && q.deadline < day && q.state !== 'ready') { p.quests.active.splice(p.quests.active.indexOf(q), 1); if (p.quests.tracked === q.id) p.quests.tracked = null; this.repAdd(c, { nation: q.giver.nation, town: q.giver.townId }, -2); c.send({ t: 'toast', key: 'Hết hạn: ' + q.title }); lost = true; }
      if (lost) this.sendQuests(c);
      const town = this.questTownAt(p.pos); if (town) await this.refreshTown(town);
    }
  };

  // ---- talking: the NPC agent calls this with the NPC that was addressed -----------------------------------------------
  P.talkTo = async function (c, npc) {
    const p = c.player; if (!p || !p.quests || p.dead) return;
    const town = (npc.townId && this.questTowns().find(t => t.id === npc.townId)) || this.questTownAt(p.pos); c.talk = npc;
    const offers = town ? (await this.refreshTown(town)).offers : [];
    const ready = p.quests.active.filter(q => q.state === 'ready' && (q.kind === 'main' || d2(p.pos, q.turnAt || q.giver.pos) <= TURNIN_REACH));
    const rep = this.repOf(p, npc.nation || (town && town.nation) || 'dai_phong', town && town.id), g = GREET[npc.role] || GREET._;
    const line = npc.line ? npc.line : rep <= -20 ? 'Ta không có việc cho người như bạn.' : rep >= 30 ? 'Là bạn đấy à. Ngồi đi, ta quý bạn.' : g[Math.floor(rngOf(`${c.key}:${npc.id}:${Math.floor(this.days())}`)() * g.length)];
    c.send({ t: 'dialog', npc: { id: npc.id, name: npc.name, role: npc.role, nation: npc.nation }, town: town ? { id: town.id, name: town.name } : null, line, offers: rep <= -20 ? [] : offers, ready: ready.map(q => ({ id: q.id, title: q.title, reward: q.reward })), trade: !npc.noTrade && !!(JOBS[npc.role] || npc.role === 'elder'), rep: Math.round(rep), ...(npc.extra || {}) });
    this.questEvent(c, { type: 'talk', npc: npc.id, role: npc.role });
  };

  // ---- hooks into the existing paths, by wrapping (no edits in play.js / mobs.js) -------------------------------------
  const FALLBACK = (s, p) => { if (s.npcsNear) return false; const z = s.genZones && s.genZones()[0]; return z && Math.hypot(p.pos[0] - z.x, p.pos[2] - z.z) < z.r + 20; };
  wrap('handle', async function (o, c, m) {
    if (m.t === 'quest') return this.questMsg(c, m);
    if (m.t === 'shop') { if (m.op === 'open' && c.talk) return this.openShop(c, c.talk); return this.shopMsg(c, m); }
    const p = c.player, before = m.t === 'place' && p ? await this.blockAt(p.dim, m.x, m.y, m.z) : null;
    const r = await o.call(this, c, m);
    if (m.t === 'hello' && c.player) await this.questInit(c);
    else if (m.t === 'place' && p && !p.dead && before !== m.id && (await this.blockAt(p.dim, m.x, m.y, m.z)) === m.id) this.questEvent(c, { type: 'place', block: m.id, pos: [m.x, m.y, m.z] });
    return r;
  });
  wrap('onClick', async function (o, c, m) {
    let probe = null; const have = id => countItem(c.player.inv, i => i === id) + (c.cursor && c.cursor.id === id ? c.cursor.n : 0);
    if (m.area === 'result' && c.player) { const r = this.craftResult(c); if (r) probe = { id: r.id, was: have(r.id) }; }
    const out = await o.call(this, c, m);
    if (probe) { const n = have(probe.id) - probe.was; if (n > 0) this.questEvent(c, { type: 'craft', item: probe.id, n }); }
    return out;
  });
  wrap('onPickup', function (o, c, m) {
    const d = this.drops.get(m.id), n = d ? d.stack.n : 0, id = d ? d.stack.id : 0, r = o.call(this, c, m);
    if (d && typeof id === 'number' && !this.drops.has(m.id)) this.questEvent(c, { type: 'pickup', item: id, n });
    return r;
  });
  wrap('giveOrDrop', function (o, c, list) { const r = o.call(this, c, list); for (const [id, n] of list || []) if (typeof id === 'number') this.questEvent(c, { type: 'pickup', item: id, n }); return r; });
  wrap('mobDied', function (o, c, m) { const r = o.call(this, c, m); if (m.boss) return r;   // bosses report {boss} for every participant from bossDied
    this.questEvent(c, { type: 'kill', sp: m.sp, hostile: FAUNA[m.sp] && FAUNA[m.sp].hostile === 2, elite: m.elite, pos: [m.pos[0], m.pos[1], m.pos[2]] }); return r; });
  wrap('onFeed', function (o, c, msg) {
    const mob = this.mobs.get(msg.id), was = mob ? mob.fed || 0 : 0, r = o.call(this, c, msg);
    if (mob && (mob.fed || 0) > was) { this.questEvent(c, { type: 'feed' }); if (r) this.questEvent(c, { type: 'breed' }); }
    return r;
  });
  wrap('touchStone', async function (o, c, x, y, z) {
    const known = c.player.knownStones.length, r = await o.call(this, c, x, y, z);
    this.questEvent(c, { type: 'stone', first: c.player.knownStones.length > known }); return r;
  });
  wrap('onTravel', async function (o, c, m) { const r = await o.call(this, c, m); this.questEvent(c, { type: 'travel' }); return r; });
  wrap('onUse', async function (o, c, m) {
    const p = c.player;
    if (p && !p.dead && p.quests) {
      const held = p.inv.slots[p.sel | 0], use = held && ITEMS[held.id].use;
      if (use === 'respec' || use === 'respec_branch') return this.useRespec(c, held, use === 'respec_branch');
      if (m.x !== undefined) {
        const b = await this.blockAt(p.dim, m.x, m.y, m.z);
        if (b === ID.bed) this.questEvent(c, { type: 'sleep' });
        // until the town module puts real traders and elders in the village: the counter is a trader, the bell the elder
        if ((b === ID.counter || b === ID.bell) && FALLBACK(this, p)) {
          const z = this.genZones()[0], at = [z.x, z.h, z.z];
          return b === ID.counter ? this.openShop(c, { id: 'trader_village', name: 'Thương nhân Gió', role: 'trader', nation: 'dai_phong', townId: 'village', pos: [m.x + 0.5, m.y, m.z + 0.5] })
            : this.talkTo(c, { id: 'ba_lao_gio', name: 'Bà Lão Gió', role: 'elder', nation: 'dai_phong', townId: 'village', pos: at });
        }
      }
    }
    return o.call(this, c, m);
  });
  // test harness (worlds named "__*" only, like server.js onDebug): drive quests, shops and the clock from a browser script
  wrap('onDebug', async function (o, c, m) {
    if (String(this.world.name).startsWith('__') && c.player && ['qevent', 'qtalk', 'qshop', 'qwallet', 'qday', 'qrep'].includes(m.op)) {
      const p = c.player, z = this.genZones()[0], npc = m.npc || { id: 'dbg', name: m.op === 'qshop' ? 'Thương nhân Gió' : 'Bà Lão Gió', role: m.op === 'qshop' ? (m.role || 'trader') : 'elder', nation: m.nation || 'dai_phong', townId: 'village', pos: p.pos.slice() };
      if (m.op === 'qevent') this.questEvent(c, m.ev);
      if (m.op === 'qtalk') await this.talkTo(c, { ...npc, pos: [z.x, z.h, z.z] });
      if (m.op === 'qshop') await this.openShop(c, npc);
      if (m.op === 'qwallet') { p.wallet.xu = m.xu; c.send({ t: 'wallet', wallet: p.wallet }); }
      if (m.op === 'qday') this.t0 -= (m.n || 1) * 24 * 60 * 1000;
      if (m.op === 'qrep') this.repAdd(c, { nation: m.nation || 'dai_phong' }, m.n || 0);
      return c.send({ t: 'debugged', op: m.op });
    }
    return o.call(this, c, m);
  });
  wrap('tickSurvival', function (o) { const r = o.call(this); if (this.mode() !== 'creative') this.questTick().catch(e => this.log('error', 'quests: ' + e.message)); return r; });
  wrap('save', async function (o, force) { const r = await o.call(this, force); await this.saveEcon(); await this.saveOffers(); return r; });
}
