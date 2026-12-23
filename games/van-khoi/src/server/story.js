// Standing story NPCs on the server (M5-B2). Bà Lão Gió gives the main chapters in person, the five job masters run the
// job-change trial (talk -> trial -> return) for tiers 2-5, every station has a trader with one repeatable quest a game
// day, and on festival days the plaza gets lanterns, a stall and everybody gathers. Also: the quest marks ("!" and "?")
// sent to each player, the festival state, and the chat "/" commands.
//   client -> server: talk {id} (as for villagers) · quest {op:'main', id} · quest {op:'daily'} · master {op: start|claim|cancel, branch?}
//   server -> client: npcs list gets the story NPCs too · qmarks {list:[[id,'!'|'?',x,y,z]]} · festival {on, sites}
// NPCs here are fixed: put on a real ground cell once (storyEnsure), invulnerable (damageNpc already returns 0, and they are
// not in this.mobs), never moved. Reach for every interaction is REACH blocks (data/story.js).
import { STATION, masterName } from '../shared/data/stations.js?v=20261223a';
import { SOLID, KIND, BOXES, PROP, LEAVES } from '../shared/blocks.js?v=20261223a';
import { OVERWORLD } from '../shared/dimensions.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { CLASSES, TRIALS, TIER_LEVEL } from '../shared/data/classes.js?v=20261223a';
import { MAIN, mainDef, TEMPLATES, MAX_OPEN_PLAYER, describeStep } from '../shared/data/quests.js?v=20261223a';
import { countItem, removeItem } from '../shared/inventory.js?v=20261223a';
import { REACH, WINDGRAN, WAKE, MASTERS, VENDOR, traderOf, festivalDay, festivalNow } from '../shared/data/story.js?v=20261223a';

const VIEW = 72, SEE = 150;
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
const rngOf = seed => { let h = hashStr(seed); return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function installStory(Server) {
  const P = Server.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { return f.call(this, o, ...a); }; };
  const DAY_MS = 24 * 60 * 1000;

  // ---- who stands where ------------------------------------------------------------------------------------------------
  P.storyDefs = function () {
    if (this._storyDefs) return this._storyDefs;
    const towns = this.allTowns ? this.allTowns() : [], out = [WINDGRAN, ...MASTERS];
    towns.forEach((t, n) => out.push(traderOf(t, t.nation, n)));
    out.push(VENDOR);
    return (this._storyDefs = out);
  };
  P.storyDef = function (id) { return this.storyDefs().find(d => d.id === id) || null; };
  P.storySites = function () { return (this.allTowns ? this.allTowns() : []).map(t => t.id); };
  const siteRef = (S, id) => {
    const t = S.towns && S.towns.get(id), pl = t && t.places && t.places.plaza;
    if (pl) return [pl[0], pl[1], pl[2]];
    if (t) return [t.center[0] + 6, t.gy, t.center[1] + 6];
    const a = S.allTowns().find(q => q.id === id); return a ? [a.pos[0], a.pos[1], a.pos[2]] : null;
  };
  const FULL = b => SOLID[b] && KIND[b] === 0 && !BOXES[b] && !PROP[b] && !LEAVES[b];
  const FREE = b => !SOLID[b] && KIND[b] !== 2;
  // the nearest ground cell around (x, z) a person can stand on: a full block below, two free blocks above, room around it
  async function findSpot(S, x, z, y0, taken, minGap, tol = 1) {
    const cells = []; for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) cells.push([dx, dz, dx * dx + dz * dz]);
    cells.sort((a, b) => a[2] - b[2]);
    let fallback = null;
    for (const [dx, dz] of cells) {
      const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
      if (taken.some(p => Math.hypot(p[0] - (cx + 0.5), p[2] - (cz + 0.5)) < minGap)) continue;
      let y = -1; for (let yy = y0 + 5; yy >= y0 - 6; yy--) { const below = await S.blockAt(OVERWORLD, cx, yy - 1, cz); if (FULL(below)) { if (FREE(await S.blockAt(OVERWORLD, cx, yy, cz)) && FREE(await S.blockAt(OVERWORLD, cx, yy + 1, cz))) y = yy; break; } }
      if (y < 0 || Math.abs(y - y0) > tol) continue;   // on the ground of the square, not on a roof or a wall top
      let open = 0; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (FREE(await S.blockAt(OVERWORLD, cx + ox, y, cz + oz)) && FREE(await S.blockAt(OVERWORLD, cx + ox, y + 1, cz + oz))) open++;
      const spot = [cx + 0.5, y, cz + 0.5]; if (open >= 7) return spot; fallback ||= spot;
    }
    return fallback || (tol < 6 ? findSpot(S, x, z, y0, taken, minGap, 6) : null);
  }
  // compute the spots of one site once (deterministic from the world, so nothing is saved): its NPCs, the festival poles and stall
  P.storyEnsure = async function (siteId) {
    this._storySpots ??= new Map(); this._storyDeco ??= new Map(); this._storyBusy ??= new Map();
    if (this._storyDeco.has(siteId)) return true;
    if (this._storyBusy.has(siteId)) return this._storyBusy.get(siteId);
    const job = (async () => {
      const ref = siteRef(this, siteId); if (!ref) return false;
      const taken = [], defs = this.storyDefs().filter(d => d.site === siteId && d.kind !== 'vendor');
      for (const d of defs) {
        const spot = await findSpot(this, ref[0] + d.off[0], ref[2] + d.off[1], Math.round(ref[1]), taken, 2.4); if (!spot) continue;
        taken.push(spot); this._storySpots.set(d.id, { pos: spot, yaw: Math.atan2(ref[2] - spot[2], ref[0] - spot[0]) });
      }
      // festival: a ring of lantern poles round the plaza and a stall with its vendor behind the counter
      const poles = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, s = await findSpot(this, ref[0] + Math.cos(a) * 11, ref[2] + Math.sin(a) * 11, Math.round(ref[1]), [...taken, ...poles], 3); if (s) poles.push(s); }
      const stall = await findSpot(this, ref[0] + VENDOR.off[0], ref[2] + VENDOR.off[1], Math.round(ref[1]), [...taken, ...poles], 4);
      let vendor = null;
      if (stall) { const yaw = Math.atan2(ref[2] - stall[2], ref[0] - stall[0]); vendor = [stall[0] - Math.cos(yaw) * 1.4, stall[1], stall[2] - Math.sin(yaw) * 1.4]; if (siteId === 'village') this._storySpots.set(VENDOR.id, { pos: vendor, yaw }); }
      this._storyDeco.set(siteId, { site: siteId, ref, poles, stall: stall ? { pos: stall, yaw: Math.atan2(ref[2] - stall[2], ref[0] - stall[0]) } : null });
      return true;
    })();
    this._storyBusy.set(siteId, job);
    try { return await job; } finally { this._storyBusy.delete(siteId); }
  };
  P.storyEnsureAll = async function () { for (const s of this.storySites()) await this.storyEnsure(s); };
  P.storySpot = function (id) { const s = this._storySpots && this._storySpots.get(id); return s ? s.pos : null; };
  const nearNpc = (S, c, id, reach = REACH) => { const p = c.player, pos = S.storySpot(id); return !!(p && !p.dead && p.dim === OVERWORLD && pos && dist3(p.pos, pos) <= reach); };
  P.storyNear = function (c, id) { return nearNpc(this, c, id); };
  P.festivalOn = function () { return this.npcFestival !== undefined ? this.npcFestival : festivalNow(this.days()); };

  // ---- main chapters, in person ---------------------------------------------------------------------------------------
  // by: who hands it over ('elder' Bà Lão Gió, 'stationmaster' a Trưởng Ga; undefined: anyone). A chapter of the Trưởng Ga
  // falls back to Bà Lão Gió in a world without the NPC line (M6, chapter 3)
  P.mainGiver = function (d) { return d.by === 'stationmaster' && !(this.masterDefs && this.masterDefs().length) ? 'elder' : d.by || 'elder'; };
  P.availableMain = function (p, by) {
    const Q = p.quests; if (!Q) return [];
    return MAIN.filter(d => !Q.done[d.id] && !Q.active.some(q => q.id === d.id) && (!d.needs || Q.done[d.needs]) && (!by || this.mainGiver(d) === by));
  };
  const mainView = d => ({ id: d.id, title: d.title, desc: d.intro, steps: d.steps.map(describeStep), reward: d.reward });
  async function windDialog(S, c, def) {
    const p = c.player, avail = S.availableMain(p, 'elder'), cur = p.quests.active.find(q => q.kind === 'main'), other = S.availableMain(p, 'stationmaster')[0];
    let line;
    if (avail.length) line = avail[0].intro;
    else if (cur) line = `Chương con đang làm: ${cur.title}. Việc tiếp theo: ${describeStep(cur.steps[Math.min(cur.step, cur.steps.length - 1)])}.`;
    else if (other) line = `Gió bảo con có việc ở nhà ga: ${masterName(STATION.village)} đang đợi con (${other.title}).`;
    else line = 'Gió đã kể hết cho con rồi. Khi nào gió đổi hướng, ta sẽ gọi.';
    return S.talkTo(c, { ...def, townId: 'village', pos: S.storySpot(def.id), line, noTrade: true, extra: { main: avail.map(mainView), trade: false } });
  }

  // ---- job masters --------------------------------------------------------------------------------------------------
  // the state of the trial of the next tier for this player, as the master sees it
  P.masterView = function (c, def) {
    const K = this.cls(c), out = { cls: def.cls, name: CLASSES[def.cls].vi };
    if (!K.id) return { ...out, state: 'noclass' };
    if (K.id !== def.cls) { const other = MASTERS.find(m => m.cls === K.id); return { ...out, state: 'other', other: other ? other.name : null, mine: CLASSES[K.id].vi }; }
    if (K.tier >= 5) return { ...out, state: 'max', job: CLASSES[K.id].jobs[5].vi };
    const next = K.tier + 1, need = TIER_LEVEL[next], T = TRIALS[K.id][next], jobs = CLASSES[K.id].jobs;
    const base = { ...out, tier: next, need, level: K.level, vi: T.vi, kills: K.trial && K.trial.tier === next ? K.trial.kills : 0, need_kills: T.kills, items: T.items.filter(([k]) => ITEM[k] !== undefined).map(([k, n]) => ({ k, n, vi: ITEMS[ITEM[k]].vi, have: countItem(c.player.inv, id => id === ITEM[k]) })) };
    if (next === 2) base.branches = [['a', jobs['2a'].vi, CLASSES[K.id].branches.a], ['b', jobs['2b'].vi, CLASSES[K.id].branches.b]];
    else base.job = (jobs[next === 5 ? 5 : next + (K.branch || 'a')] || jobs[1]).vi;
    if (K.trial && K.trial.tier === next) return { ...base, state: base.kills >= T.kills && base.items.every(i => i.have >= i.n) && K.level >= need ? 'ready' : 'trial' };
    return { ...base, state: K.level < need ? 'locked' : 'offer' };
  };
  async function masterDialog(S, c, def) {
    const v = S.masterView(c, def);
    const line = v.state === 'noclass' ? 'Con chưa chọn lớp. Hãy chọn một con đường trước, rồi quay lại gặp ta.'
      : v.state === 'other' ? `Ta chỉ dạy ${v.name}. Con theo ${v.mine}, hãy tìm ${v.other || 'Thầy Nghề của lớp con'} ở làng này.`
      : v.state === 'max' ? 'Con đã tới bậc cao nhất của con đường này. Ta không còn gì để dạy, chỉ còn chuyện để kể.'
      : v.state === 'locked' ? `${def.hello} Khi nào con đạt cấp ${v.need} (con đang cấp ${v.level}), ta sẽ giao Thử Thách Nghề.`
      : v.state === 'offer' ? `${def.hello} Con đã đủ cấp. Thử Thách Nghề bậc ${v.tier}: ${v.vi}`
      : v.state === 'trial' ? `Thử Thách đang dở: ${v.vi} Xong thì quay lại đây.`
      : 'Con làm xong rồi. Đưa ta xem, rồi ta đổi nghề cho con.';
    return S.talkTo(c, { ...def, townId: 'village', pos: S.storySpot(def.id), line, noTrade: true, extra: { master: { ...v, npc: def.id }, trade: false } });
  }
  P.masterNear = async function (c, clsId) {
    await this.storyEnsure('village'); const def = MASTERS.find(m => m.cls === clsId); return !!(def && nearNpc(this, c, def.id));
  };
  async function masterMsg(S, c, m) {
    const def = MASTERS.find(d => d.id === m.npc); if (!def || !nearNpc(S, c, def.id)) return c.send({ t: 'toast', key: 'Bạn đứng quá xa Thầy Nghề.' });
    const K = S.cls(c); if (K.id !== def.cls) return S.clsErr(c, `Ta chỉ dạy ${CLASSES[def.cls].vi}`);
    const op = String(m.op); if (!['start', 'claim', 'cancel'].includes(op)) return;
    S.clsJob(c, { op, branch: m.branch });
    return masterDialog(S, c, def);
  }

  // ---- the daily quest of a trader -----------------------------------------------------------------------------------------
  const dayInt = S => Math.floor(S.days());
  P.traderDaily = async function (def) {
    const town = this.questTowns().find(t => t.id === def.site); if (!town) return null;
    const day = dayInt(this), T = await this.townOffers(town.id); T.daily ??= {};
    const rec = T.daily[def.id]; if (rec && rec.day === day) return rec.q;
    const rng = rngOf(`${this.world.seed}:${def.id}:${day}`), pool = TEMPLATES.filter(t => !t.roles || t.roles.includes('trader')).map(t => [rng(), t]).sort((a, b) => a[0] - b[0]);
    for (const [, tpl] of pool) {
      const q = await this.offerFromTemplate(town, tpl.id, 'd' + day + def.id); if (!q) continue;
      T.offers.splice(T.offers.indexOf(q), 1);
      const pos = this.storySpot(def.id) || town.pos;
      q.giver = { ...q.giver, name: def.name, role: 'trader', npcId: def.id, pos: pos.slice() }; q.daily = true; q.expires = day + 1;
      T.daily[def.id] = { day, q }; this._offersDirty ??= new Set(); this._offersDirty.add(town.id); return q;
    }
    return null;
  };
  const dailyTaken = (p, def, day) => !!(p.quests.daily && p.quests.daily[def.id] === day);
  async function traderDialog(S, c, def, line) {
    const p = c.player, q = await S.traderDaily(def), day = dayInt(S), town = S.questTowns().find(t => t.id === def.site);
    const open = q && !dailyTaken(p, def, day), mine = p.quests.active.find(a => a.giver && a.giver.npcId === def.id);
    return S.talkTo(c, { ...def, townId: def.site, nation: town ? town.nation : def.nation, pos: S.storySpot(def.id) || (town && town.pos), line: line || (open ? 'Hôm nay tôi có một việc nhờ bạn, một việc mỗi ngày thôi. Xong thì mang về, tôi trả công.' : mine ? 'Việc hôm nay bạn đang làm đó. Xong thì quay lại.' : 'Hôm nay tôi hết việc nhờ rồi. Mai ghé lại nhé, hoặc xem hàng.'),
      extra: { daily: open ? { npc: def.id, title: q.title, desc: q.desc, reward: q.reward, steps: q.steps.map(describeStep), days: q.days } : null } });
  }
  P.acceptDaily = async function (c, def) {
    const p = c.player, Q = p.quests, day = dayInt(this); if (!Q || p.dead) return;
    if (!nearNpc(this, c, def.id)) return c.send({ t: 'toast', key: 'Bạn đứng quá xa người này.' });
    if (dailyTaken(p, def, day)) return c.send({ t: 'toast', key: 'Hôm nay bạn đã nhận việc của người này rồi.' });
    if (Q.active.length >= MAX_OPEN_PLAYER) return c.send({ t: 'toast', key: `Đang nhận quá nhiều việc (${MAX_OPEN_PLAYER}).` });
    const town = this.questTowns().find(t => t.id === def.site); if (town && this.repOf(p, town.nation, town.id) <= -20) return c.send({ t: 'toast', key: 'Dân ở đây không tin bạn đủ để giao việc.' });
    const src = await this.traderDaily(def); if (!src) return c.send({ t: 'toast', key: 'Hôm nay không có việc.' });
    const q = structuredClone(src); q.id = `daily:${def.id}:${day}`; q.state = 'active'; q.deadline = this.days() + q.days; q.step = 0; q.steps.forEach(s => { s.prog = 0; });
    Q.daily ??= {}; Q.daily[def.id] = day; Q.active.push(q); Q.tracked ??= q.id;
    if (q.give) this.giveOrDrop(c, q.give.map(([k, n]) => [ITEM[k], n]));
    if (q.spawn) await this.spawnLost(c, q);
    c.send({ t: 'qtoast', title: 'Nhận việc: ' + q.title, sub: describeStep(q.steps[0]) });
    this.questSettle(c, q); this.sendQuests(c);
    return traderDialog(this, c, def);
  };

  // ---- talk ------------------------------------------------------------------------------------------------------------
  wrap('onTalk', async function (o, c, m) {
    const def = typeof m.id === 'string' && m.id.startsWith('npc_') ? this.storyDef(m.id) : null;
    if (!def) return o.call(this, c, m);
    const p = c.player; if (!p || p.dead || !p.quests) return;
    if (def.kind === 'vendor' && !this.festivalOn()) return;
    if (!nearNpc(this, c, def.id)) return c.send({ t: 'toast', key: 'Bạn đứng quá xa để nói chuyện.' });
    if ((c.talkCd || 0) > Date.now()) return; c.talkCd = Date.now() + 300;
    def.talkUntil = Date.now() + 4000;
    if (def.kind === 'windgran') return windDialog(this, c, def);
    if (def.kind === 'master') return masterDialog(this, c, def);
    if (def.kind === 'vendor') return traderDialog(this, c, def, 'Quầy hội hôm nay có đủ thứ! Lễ hội một năm mới có một lần.');
    return traderDialog(this, c, def);
  });
  // UX-1.5: a new survival world opens with the wake-up scene (never in the "__" test worlds); the scene ends, or is skipped, with
  // { t:'wake', op:'done' } and Bà Lão Gió's chapter 1 starts then. Offered once per player.
  P.wakeHello = function (c) {
    const p = c.player; if (!p || !p.quests || this.mode() !== 'survival' || String(this.world.name).startsWith('__') || p.woke) return;
    if (p.quests.done.main1 || p.quests.active.some(q => q.id === 'main1')) { p.woke = 1; return; }
    p.woke = 1; c.wake = true; c.send({ t: 'wake', gran: this.storySpot(WINDGRAN.id), lines: WAKE.lines });
  };
  wrap('handle', async function (o, c, m) {
    if (m.t === 'wake') {
      if (!c.wake || !c.player || !c.player.quests) return; c.wake = false;
      if (this.availableMain(c.player, 'elder').some(d => d.id === 'main1')) { this.acceptMain(c, 'main1'); this.sendQuests(c); }
      return;
    }
    if (m.t === 'quest' && c.player && c.player.quests) {
      if (m.op === 'main') {
        if (!nearNpc(this, c, WINDGRAN.id)) return c.send({ t: 'toast', key: 'Hãy tới gặp Bà Lão Gió để nhận chương.' });
        const d = this.availableMain(c.player, 'elder').find(x => x.id === m.id); if (!d) return;
        this.acceptMain(c, d.id); this.sendQuests(c); return windDialog(this, c, WINDGRAN);
      }
      if (m.op === 'daily') { const def = this.storyDef(String(m.npc)); if (def && def.role === 'trader') return this.acceptDaily(c, def); return; }
    }
    if (m.t === 'master') return masterMsg(this, c, m);
    return o.call(this, c, m);
  });
  // the job change from the K panel needs the master too: standing next to the master of your own class
  wrap('onClassMsg', async function (o, c, m) {
    if (m.t === 'jobChange' && (m.op === 'start' || m.op === 'claim') && c.player) {
      const K = this.cls(c);
      if (K.id && !(await this.masterNear(c, K.id))) { const def = MASTERS.find(d => d.cls === K.id); return this.clsErr(c, `Hãy tới gặp ${def.name} ở Làng Gió để chuyển job`); }
    }
    return o.call(this, c, m);
  });
  // main chapters are offered, not forced: chapter 1 waits for Bà Lão Gió, the next one after the last is done
  wrap('questComplete', function (o, c, id) {
    const r = o.call(this, c, id);
    const nx = r.ok && this.availableMain(c.player)[0];
    if (nx) c.send({ t: 'toast', key: this.mainGiver(nx) === 'stationmaster' ? `${nx.giver} có chương mới cho bạn (${nx.title}). Hãy tới ${STATION.village}.` : 'Bà Lão Gió có chương mới cho bạn. Hãy tới gặp bà.' });
    return r;
  });
  wrap('sendQuests', function (o, c, extra) {
    const p = c.player; if (!p || !p.quests) return o.call(this, c, extra);
    const avail = this.availableMain(p).map(d => { const sm = this.mainGiver(d) === 'stationmaster', at = sm ? (this.mainMasterPos ? this.mainMasterPos() : null) : this.storySpot(WINDGRAN.id); return { id: d.id, title: d.title, who: sm ? d.giver : 'Bà Lão Gió', at: at || null }; });
    return o.call(this, c, { avail, ...extra });
  });

  // ---- what the client needs each second: story NPCs in the list, quest marks, festival state ----------------------------
  const STATE_TALK = 5;
  P.storyEntries = function (c, list, info, withInfo) {
    const p = c.player, now = Date.now(); if (!p || !this._storySpots) return;
    for (const def of this.storyDefs()) {
      const sp = this._storySpots.get(def.id); if (!sp) continue; if (def.kind === 'vendor' && !this.festivalOn()) continue;
      if (Math.hypot(sp.pos[0] - p.pos[0], sp.pos[2] - p.pos[2]) > VIEW) continue;
      list.push([def.id, +sp.pos[0].toFixed(2), +sp.pos[1].toFixed(2), +sp.pos[2].toFixed(2), +sp.yaw.toFixed(2), (def.talkUntil || 0) > now ? STATE_TALK : 0, 0]);
      c.npcSeen ||= new Set();
      if (withInfo || !c.npcSeen.has(def.id)) { c.npcSeen.add(def.id); info.push([def.id, def.name, def.job, def.age, def.sex, def.look, def.nation]); }
    }
  };
  // the mark above each NPC for this player: '!' something to take, '?' something to hand in
  P.storyMarks = async function (c) {
    const p = c.player, out = []; if (!p || !p.quests || p.dead || p.dim !== OVERWORLD || !this._storySpots) return out;
    const day = dayInt(this), ready = p.quests.active.filter(q => q.state === 'ready');
    for (const def of this.storyDefs()) {
      const pos = this._storySpots.get(def.id) && this._storySpots.get(def.id).pos; if (!pos) continue; let k = null;
      if (def.kind === 'windgran') k = this.availableMain(p, 'elder').length ? '!' : null;
      else if (def.kind === 'master') { const v = this.masterView(c, def); k = v.state === 'offer' ? '!' : v.state === 'ready' ? '?' : null; }
      else if (def.kind === 'trader') {
        if (ready.some(q => q.giver && (q.giver.npcId === def.id || (!q.giver.npcId && q.giver.townId === def.site && q.kind !== 'main')))) k = '?';
        else if (!dailyTaken(p, def, day) && Math.hypot(pos[0] - p.pos[0], pos[2] - p.pos[2]) < SEE) { const q = await this.traderDaily(def); if (q) k = '!'; }
        else if (!dailyTaken(p, def, day)) { const T = this._offers && this._offers.get(def.site), r = T && T.daily && T.daily[def.id]; if (r && r.day === day) k = '!'; }
      }
      if (k) out.push([def.id, k, +pos[0].toFixed(1), +pos[1].toFixed(1), +pos[2].toFixed(1)]);
    }
    return out;
  };
  P.storyTick = async function () {
    this._storyN = (this._storyN || 0) + 1;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || p.dead || p.dim !== OVERWORLD) continue;
      for (const id of this.storySites()) { const ref = siteRef(this, id); if (ref && Math.hypot(ref[0] - p.pos[0], ref[2] - p.pos[2]) < SEE) await this.storyEnsure(id); }
      if (p.quests) { const marks = await this.storyMarks(c), sig = JSON.stringify(marks); if (sig !== c.markSig) { c.markSig = sig; c.send({ t: 'qmarks', list: marks }); } }
      const on = this.festivalOn(), day = dayInt(this), fsig = on ? 'on' + day : 'off';
      if (fsig !== c.festSig) { c.festSig = fsig; c.send({ t: 'festival', on, day, sites: on ? [...this._storyDeco.values()] : [] }); }
    }
  };
  wrap('tickSurvival', function (o) {
    const r = o.call(this);
    if (this.towns && this.mode() === 'survival' && !this._storyRun) { this._storyRun = true; this.storyTick().catch(e => this.log('error', 'story: ' + e.message)).finally(() => { this._storyRun = false; }); }
    return r;
  });
  // festival sites need to be there for a joining client: send the state once its player exists
  wrap('handle', async function (o, c, m) {
    const r = await o.call(this, c, m);
    if (m.t === 'hello' && c.player && this.towns) { c.markSig = c.festSig = null; await this.storyEnsure('village').catch(() => {}); this.wakeHello(c); }
    return r;
  });

  // ---- chat "/" commands ----------------------------------------------------------------------------------------------
  const HELP = ['/help: các lệnh', '/time: giờ và ngày trong game', '/home: về giường hoặc làng (tốn 1 Bùa Ấn khi chơi sinh tồn)', '/w <tên> <lời>: nhắn riêng', '/seed: hạt giống thế giới (chỉ chế độ sáng tạo)'];
  const hhmm = S => { const m = Math.floor(S.time() * 24 * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  P.onCommand = function (c, text) {
    const say = line => c.send({ t: 'chat', name: 'Hệ thống', text: line });
    const [cmd, ...rest] = text.slice(1).trim().split(/\s+/), arg = rest.join(' '), p = c.player;
    switch ((cmd || '').toLowerCase()) {
      case 'help': case '?': HELP.forEach(say); return;
      case 'time': say(`Bây giờ là ${hhmm(this)}, ngày thứ ${dayInt(this) + 1}${festivalDay(this.days()) ? ' (ngày Lễ Hội Gió)' : ''}.`); return;
      case 'seed': if (this.mode() !== 'creative') return say('Lệnh /seed chỉ dùng được ở chế độ sáng tạo.'); say(`Hạt giống thế giới: ${this.world.seed}`); return;
      case 'home': {
        if (!p || p.dead) return say('Bạn không về nhà được lúc này.');
        if (p.dim !== OVERWORLD) return say('Lệnh /home chỉ dùng được ở thế giới chính.');
        const r = p.respawn && p.respawn.dim === OVERWORLD ? p.respawn : this.spawnPoint();
        if (this.mode() !== 'creative') {
          if (!p.inv || countItem(p.inv, id => id === ITEM.travel_charm) < 1) return say('Cần 1 Bùa Ấn để về nhà bằng lệnh.');
          removeItem(p.inv, id => id === ITEM.travel_charm, 1);
          this.sendInv(c);
        }
        p.pos = r.pos.slice(); c.send({ t: 'tp', dim: p.dim, pos: p.pos, name: 'nhà' }); say('Đã về nhà.'); return;
      }
      case 'w': case 'msg': case 'tell': {
        const to = rest[0], msg = rest.slice(1).join(' ').slice(0, 160); if (!to || !msg) return say('Cách dùng: /w <tên> <lời nhắn>');
        const dst = [...this.conns.values()].find(o => o.player && o.name && o.name.toLowerCase() === to.toLowerCase());
        if (!dst) return say(`Không thấy người chơi "${to.slice(0, 24)}".`); if (dst === c) return say('Bạn không thể nhắn riêng cho chính mình.');
        dst.send({ t: 'chat', name: `${c.name} (thì thầm)`, text: msg }); c.send({ t: 'chat', name: `Bạn → ${dst.name}`, text: msg }); return;
      }
      default: say('Lệnh không rõ. Gõ /help để xem danh sách.');
    }
  };

  // ---- test harness (worlds named "__*" only) ----------------------------------------------------------------------------
  wrap('onDebug', async function (o, c, m) {
    if (String(this.world.name).startsWith('__') && c.player && ['story', 'storyat', 'festival', 'storytrial'].includes(m.op)) {
      if (m.op === 'story') { await this.storyEnsureAll(); }
      if (m.op === 'storytrial') { const K = this.cls(c); if (K.trial) { K.trial.kills = K.trial.need; this.sendCls(c); } }   // the trial's kills done, for tests and screenshots
      if (m.op === 'storyat') { await this.storyEnsure(m.site || 'village'); const pos = this.storySpot(m.id); if (pos) { c.player.pos = [pos[0] + (m.dx ?? 2.2), pos[1] + 0.02, pos[2] + (m.dz ?? 0)]; c.send({ t: 'tp', dim: OVERWORLD, pos: c.player.pos, name: m.id }); } }
      if (m.op === 'festival') { this.npcFestival = m.on === null || m.on === undefined ? undefined : !!m.on; if (m.day !== undefined) this.t0 = Date.now() - (m.day + (this.time())) * DAY_MS; }
      return c.send({ t: 'debugged', op: m.op });
    }
    return o.call(this, c, m);
  });
}
