// Shops, prices and reputation on the server (M5-C, Addendum 14). The server is the only place money moves:
// a trade checks, then takes and gives in one synchronous step (no await in between), writes a ledger line and is
// idempotent on its reqId, so a resent packet or a reconnect never pays twice.
//   openShop(c, npc)   the NPC agent calls this when a trader (npc.role) is talked to; npc = {id, name, role, nation, townId, pos?}
//   client -> server   {t:'shop', op:'buy'|'sell'|'back'|'close', reqId, id, slot, n, i}
//   server -> client   {t:'shop', ...rows}, {t:'wallet', wallet, gain?}
import { ITEMS, ITEM } from '../shared/data/items.js?v=20261213b';
import { addItem, removeItem, countItem, maxStack, INV_SIZE } from '../shared/inventory.js?v=20261213b';
import { SHOPS, NATIONS, JOBS, nationOf, marketMult, buyPrice, sellPrice, sellRaw, fatigueOf, repDiscount, repTier, valueOf, stackValue, shopTakes, rotatingOn, tayAnPrice, levelFromXp, BUYBACK_MS } from '../shared/data/shops.js?v=20261213b';

const WALLET_CAP = 9999999, LEDGER_MAX = 200, REACH = 24, SELL_TARGET = 10;

// room for n more of an item: free room in open stacks plus empty slots (a rolled stack never merges)
function room(inv, id, hasD) {
  const mx = maxStack(id); let r = 0;
  for (const s of inv.slots) { if (!s) r += mx; else if (s.id === id && !s.d && !hasD) r += mx - s.n; }
  return r;
}
const dist3 = (a, b) => Math.hypot(a[0] - b[0], (a[1] ?? 0) - (b[1] ?? 0), a[2] - b[2]);

export function installEconomy(Server) {
  const P = Server.prototype;
  P.nowMs = function () { return Date.now(); };

  // ---- reputation: -100..100 per nation and per town (WORLDS §4) ------------------------------------------------
  P.repOf = function (p, nation, town) { return ((p.rep && p.rep.nation[nation]) || 0) + (town && p.rep && p.rep.town[town] ? p.rep.town[town] * 0.5 : 0); };
  P.repAdd = function (c, { nation, town }, n) {
    const p = c.player; p.rep ??= { nation: {}, town: {} };
    if (nation) p.rep.nation[nation] = Math.max(-100, Math.min(100, (p.rep.nation[nation] || 0) + n));
    if (town) p.rep.town[town] = Math.max(-100, Math.min(100, (p.rep.town[town] || 0) + n));
    c.send({ t: 'rep', rep: p.rep });
  };
  // a trade earns the town a little goodwill: +1 town reputation, at most once per game day per town (no farming)
  P.tradeRep = function (c, sh) {
    const p = c.player, town = sh.npc && sh.npc.townId; if (!town || !sh.nation) return;
    const day = Math.floor(this.days()); p.repTrade ??= {}; if (p.repTrade[town] === day) return;
    p.repTrade[town] = day; this.repAdd(c, { town }, 1);
  };
  P.levelOf = function (p) { return (p.cls && p.cls.id && p.cls.level) || (p.level ?? levelFromXp(p.xp || 0)); };   // the class level (M5-A) when there is one

  // ---- the market state of every shop, saved with the world --------------------------------------------------
  P.econ = async function () {
    if (!this._econ) this._econ = (await this.store.get('world_state', `${this.worldId}/economy`)) || { v: 1, shops: {}, ledger: [] };
    return this._econ;
  };
  P.saveEcon = async function () { if (this._econ) await this.store.put('world_state', `${this.worldId}/economy`, this._econ); };
  const rotEntries = tpl => tpl.stock.filter(e => e.rot);
  // bring a shop up to the current game day: restock toward the target, sell off overflow, forget what was sold today
  P.shopCatchUp = function (rec, key, tpl, dayNow) {
    const today = Math.floor(dayNow);
    if (rec.day === undefined) { rec.day = today; rec.stock = {}; rec.sold = {}; rec.hist = {}; for (const e of tpl.stock) rec.stock[e.id] = e.fixed ? 1e9 : e.q; }
    let steps = Math.min(today - rec.day, 40); rec.day = today;
    while (steps-- > 0) {
      for (const e of tpl.stock) {
        if (e.fixed) continue;
        const s = rec.stock[e.id] ?? e.q, h = (rec.hist[e.id] ||= []); h.push(+marketMult(s, e.q, true).toFixed(3)); if (h.length > 4) h.shift();
        rec.stock[e.id] = s < e.q ? s + Math.ceil((e.q - s) * 0.4) : s - Math.ceil((s - e.q) * 0.25);
      }
      for (const id of Object.keys(rec.stock)) if (!tpl.stock.some(e => e.id === +id)) { rec.stock[id] = Math.floor(rec.stock[id] * 0.7); if (!rec.stock[id]) delete rec.stock[id]; }
      rec.sold = {};
    }
    rec.on = [...rotatingOn(key, Math.floor(today / 3), rotEntries(tpl))];
  };
  P.shopRec = async function (key, tpl) {
    const E = await this.econ(), rec = (E.shops[key] ||= {}); this.shopCatchUp(rec, key, tpl, this.days()); return rec;
  };
  const shelf = (rec, tpl) => tpl.stock.filter(e => !e.rot || rec.on.includes(e.id));
  // market multiplier and prices of one item in one shop
  const entryOf = (tpl, id) => tpl.stock.find(e => e.id === id);
  const mult = (rec, tpl, id) => { const e = entryOf(tpl, id); const s = rec.stock[id] ?? (e ? e.q : 0); return e ? (e.fixed ? 1 : marketMult(s, e.q, true)) : marketMult(s, SELL_TARGET, false); };

  // which shop a talked-to NPC runs: nation + job -> data; town id keeps the stock apart
  P.shopOfNpc = function (npc) {
    const job = JOBS[npc.role] ? npc.role : npc.role === 'elder' ? 'master' : 'trader', nation = nationOf(npc.nation), tpl = SHOPS[`${nation}:${job}`];
    return { key: `${npc.townId || 'village'}:${nation}:${job}`, tpl, nation, job };
  };
  P.openShop = async function (c, npc) {
    const p = c.player; if (!p || p.dead) return;
    const sh = this.shopOfNpc(npc);
    if (this.repOf(p, sh.nation, npc.townId) <= -30) return c.send({ t: 'toast', key: 'Người bán quay đi: danh tiếng của bạn ở đây quá thấp.' });
    c.shop = { ...sh, npc: { id: npc.id, name: npc.name, role: npc.role, townId: npc.townId, pos: npc.pos || null } };
    await this.sendShop(c);
    if (this.questEvent) this.questEvent(c, { type: 'talk', npc: npc.id, role: npc.role });
  };
  P.respecCount = function (p) { const now = this.nowMs(); p.respec ??= { times: [] }; p.respec.times = p.respec.times.filter(t => now - t < 86400000); return p.respec.times.length; };
  P.sendShop = async function (c, msg) {
    const sh = c.shop, p = c.player; if (!sh || !p) return;
    const rec = await this.shopRec(sh.key, sh.tpl), rep = this.repOf(p, sh.nation, sh.npc.townId), disc = repDiscount(rep), tier = repTier(rep);
    const L = this.levelOf(p), n = this.respecCount(p);
    const rows = shelf(rec, sh.tpl).map(e => {
      const s = e.fixed ? 1e9 : (rec.stock[e.id] ?? e.q), m = mult(rec, sh.tpl, e.id), h = rec.hist[e.id] || [], past = h.length ? h[0] : m;
      const price = e.ink ? e.ink : e.dyn ? tayAnPrice(L, n, e.dyn === 'respec_branch') : buyPrice(valueOf(e.id), m, disc);
      return { id: e.id, price, ...(e.ink ? { ink: true } : {}), stock: e.fixed ? -1 : s, trend: m > past * 1.05 ? 1 : m < past * 0.95 ? -1 : 0, need: e.rep, locked: e.rep > tier, soldOut: !e.fixed && s <= 0 };
    });
    const sell = [];
    p.inv.slots.forEach((s, slot) => { if (s && shopTakes(sh.job, s.id)) { const q = this.quoteSell(rec, sh, s, s.n, p.sellRem || 0); if (q.raw > 0) sell.push({ slot, id: s.id, n: s.n, unit: q.units[0], total: q.total, d: s.d ? { r: s.d.r || 0 } : undefined }); } });
    const now = this.nowMs(); p.buyback = (p.buyback || []).filter(b => b.until > now);
    const back = p.buyback.map((b, i) => ({ i, shop: b.shop, id: b.id, n: b.n, price: (p.sellRem || 0) === b.rem1 ? b.total : Math.max(b.total, Math.ceil(b.raw || 0)), left: Math.ceil((b.until - now) / 1000), d: b.d ? { r: b.d.r || 0 } : undefined })).filter(b => b.shop === sh.key);
    c.send({ t: 'shop', key: sh.key, name: sh.tpl.vi, npc: sh.npc.name, job: sh.job, nation: sh.nation, nationName: NATIONS[sh.nation].vi, rep: { value: Math.round(rep), tier, discount: disc, refuse: rep <= -30 }, xu: p.wallet.xu, inkHeld: countItem(p.inv, id => id === ITEM.bot_muc), rows, sell, back, level: L, ...(msg ? { msg } : {}) });
  };
  // what selling n of a stack would pay, unit by unit (each unit lowers the next one's price)
  // `rem` is the fraction of an xu the player was not paid last time: it is added to the next sale, so a 0.8 xu torch can be sold back
  P.quoteSell = function (rec, sh, stack, n, rem = 0) {
    const v = stackValue(stack), id = stack.id, e = entryOf(sh.tpl, id), units = []; let s = rec.stock[id] ?? (e ? e.q : 0), sold = rec.sold[id] || 0, acc = rem, raw = 0;
    const target = e ? e.q : SELL_TARGET;
    for (let i = 0; i < n; i++) { const m = e && e.fixed ? 1 : marketMult(s, target, !!e), r = sellRaw(v, m, fatigueOf(sold)), before = Math.floor(acc); acc += r; raw += r; units.push(Math.floor(acc) - before); s++; sold++; }
    const total = Math.floor(acc) - Math.floor(rem);
    return { total, units, raw, rem: acc - Math.floor(acc) };
  };
  const ledger = (E, line) => { E.ledger.push(line); if (E.ledger.length > LEDGER_MAX) E.ledger.splice(0, E.ledger.length - LEDGER_MAX); };

  // ---- client messages -------------------------------------------------------------------------------------------
  P.shopMsg = async function (c, m) {
    const p = c.player; if (!p || p.dead) return;
    if (m.op === 'close') { c.shop = null; return; }
    const sh = c.shop; if (!sh) return c.send({ t: 'toast', key: 'Chưa mở cửa hàng nào.' });
    if (sh.npc.pos && dist3(sh.npc.pos, p.pos) > REACH) { c.shop = null; return c.send({ t: 'toast', key: 'Bạn đã đi quá xa người bán.' }); }
    p.reqs ??= { ids: [], res: {} };
    if (m.reqId && p.reqs.res[m.reqId]) return c.send({ ...p.reqs.res[m.reqId], dup: true });   // the same order again: answer, do not repeat
    const E = await this.econ(), rec = await this.shopRec(sh.key, sh.tpl);
    // ---- from here to the end of the op nothing awaits: check, take and give are one step ----
    let res;
    if (m.op === 'buy') res = this.doBuy(c, sh, rec, E, m);
    else if (m.op === 'sell') res = this.doSell(c, sh, rec, E, m);
    else if (m.op === 'back') res = this.doBack(c, sh, rec, E, m);
    else return;
    if (m.reqId) { p.reqs.ids.push(m.reqId); p.reqs.res[m.reqId] = { t: 'shopres', reqId: m.reqId, ok: res.ok, msg: res.msg, xu: p.wallet.xu }; while (p.reqs.ids.length > 40) delete p.reqs.res[p.reqs.ids.shift()]; }
    c.send({ t: 'shopres', reqId: m.reqId, ok: res.ok, msg: res.msg, xu: p.wallet.xu });
    if (res.ok) { this.tradeRep(c, sh); this.sendInv(c); c.send({ t: 'wallet', wallet: p.wallet, gain: res.gain || undefined }); this._econDirty = true; }
    await this.sendShop(c, res.msg);
  };
  const fail = msg => ({ ok: false, msg });
  P.doBuy = function (c, sh, rec, E, m) {
    const p = c.player, id = m.id | 0, n = Math.max(1, Math.min(64, m.n | 0 || 1)), e = entryOf(sh.tpl, id);
    if (!e || (e.rot && !rec.on.includes(id))) return fail('Quầy không có món này.');
    const rep = this.repOf(p, sh.nation, sh.npc.townId), disc = repDiscount(rep);
    if (rep <= -30) return fail('Người bán không muốn bán cho bạn.');
    if (e.rep > repTier(rep)) return fail(`Cần danh tiếng bậc ${e.rep} để mua món này.`);
    const it = ITEMS[id], hasD = !!(it.gear || it.tool);
    if (!e.fixed && (rec.stock[id] ?? e.q) < n) return fail('Hết hàng, chờ nhập thêm.');
    if (room(p.inv, id, hasD) < n) return fail('Túi đồ không đủ chỗ.');
    if (e.ink) {   // W-7.6: paid in Bột Mực, one blueprint at a time; a plan already learnt or in the bag is not sold twice
      const plan = it.plan; if ((p.plans && p.plans[plan]) || countItem(p.inv, x => x === id)) return fail('Bạn đã có bản vẽ này.');
      if (countItem(p.inv, x => x === ITEM.bot_muc) < e.ink) return fail(`Cần ${e.ink} Bột Mực.`);
      removeItem(p.inv, x => x === ITEM.bot_muc, e.ink); addItem(p.inv, id, 1);
      ledger(E, { day: +this.days().toFixed(2), who: c.key, shop: sh.key, op: 'buy', id, n: 1, xu: 0, ink: e.ink, bal: p.wallet.xu });
      return { ok: true, msg: `Đã đổi ${e.ink} Bột Mực lấy ${it.vi}.`, gain: 0 };
    }
    let s = e.fixed ? 1e9 : rec.stock[id] ?? e.q, total = 0;
    const L = this.levelOf(p), cnt = this.respecCount(p);
    for (let i = 0; i < n; i++) { total += e.dyn ? tayAnPrice(L, cnt, e.dyn === 'respec_branch') : buyPrice(valueOf(id), e.fixed ? 1 : marketMult(s, e.q, true), disc); s--; }
    if (p.wallet.xu < total) return fail('Không đủ xu.');
    p.wallet.xu -= total; if (!e.fixed) rec.stock[id] = s;
    const d = it.gear ? { r: 0, rolls: [], enh: 0 } : it.tool ? { dur: it.tool.dur } : undefined;
    if (hasD) for (let i = 0; i < n; i++) addItem(p.inv, id, 1, d); else addItem(p.inv, id, n);
    ledger(E, { day: +this.days().toFixed(2), who: c.key, shop: sh.key, op: 'buy', id, n, xu: -total, bal: p.wallet.xu });
    if (this.questEvent) this.questEvent(c, { type: 'buy', item: id, n });
    return { ok: true, msg: `Đã mua ${n} ${it.vi} (−${total} xu).`, gain: 0 };
  };
  P.doSell = function (c, sh, rec, E, m) {
    const p = c.player, slot = m.slot | 0, st = p.inv.slots[slot];
    if (!st) return fail('Ô đồ trống.');
    if (!shopTakes(sh.job, st.id)) return fail('Người bán không thu món này.');
    const n = Math.max(1, Math.min(st.n, m.n | 0 || st.n)), q = this.quoteSell(rec, sh, st, n, p.sellRem || 0);
    if (q.raw <= 0) return fail('Món này không đáng giá.');
    if (p.wallet.xu + q.total > WALLET_CAP) return fail('Ví đã đầy.');
    const id = st.id, d = st.d ? structuredClone(st.d) : undefined, e = entryOf(sh.tpl, id);
    st.n -= n; if (st.n <= 0) p.inv.slots[slot] = null;
    const rem0 = p.sellRem || 0; p.wallet.xu += q.total; p.sellRem = q.rem; rec.stock[id] = (rec.stock[id] ?? (e ? e.q : 0)) + n; rec.sold[id] = (rec.sold[id] || 0) + n;
    p.buyback = (p.buyback || []).filter(b => b.until > this.nowMs()); p.buyback.push({ shop: sh.key, id, n, d, total: q.total, raw: q.raw, rem0, rem1: q.rem, until: this.nowMs() + BUYBACK_MS }); if (p.buyback.length > 20) p.buyback.shift();
    ledger(E, { day: +this.days().toFixed(2), who: c.key, shop: sh.key, op: 'sell', id, n, xu: q.total, bal: p.wallet.xu });
    return { ok: true, msg: `Đã bán ${n} ${ITEMS[id].vi} (+${q.total} xu).`, gain: q.total };
  };
  // buy back something you sold in the last 10 minutes for exactly what you got
  P.doBack = function (c, sh, rec, E, m) {
    const p = c.player, now = this.nowMs(); p.buyback = (p.buyback || []).filter(b => b.until > now);
    const b = p.buyback[m.i | 0]; if (!b || b.shop !== sh.key) return fail('Hết hạn mua lại.');
    const exact = (p.sellRem || 0) === b.rem1, cost = exact ? b.total : Math.max(b.total, Math.ceil(b.raw || 0));   // nothing sold since: undo the fraction too; else pay the rounded-up value (never a profit)
    if (p.wallet.xu < cost) return fail('Không đủ xu.');
    const hasD = !!b.d; if (room(p.inv, b.id, hasD) < b.n) return fail('Túi đồ không đủ chỗ.');
    p.wallet.xu -= cost; if (exact) p.sellRem = b.rem0; rec.stock[b.id] = Math.max(0, (rec.stock[b.id] || 0) - b.n); rec.sold[b.id] = Math.max(0, (rec.sold[b.id] || 0) - b.n);
    if (hasD) addItem(p.inv, b.id, b.n, b.d); else addItem(p.inv, b.id, b.n);
    p.buyback.splice(m.i | 0, 1);
    ledger(E, { day: +this.days().toFixed(2), who: c.key, shop: sh.key, op: 'back', id: b.id, n: b.n, xu: -cost, bal: p.wallet.xu });
    return { ok: true, msg: `Đã mua lại ${ITEMS[b.id].vi} (−${cost} xu).` };
  };

  // ---- Bùa Tẩy Ấn: use the charm held in hand; the skill tree (another module) does the resetting -----------------
  P.useRespec = function (c, held, branch) {
    const p = c.player, now = this.nowMs(); p.respec ??= { times: [] };
    if (!this.resetSkills) return c.send({ t: 'toast', key: 'Cây kỹ năng chưa mở, bùa chưa dùng được.' });
    if (p.respec.last && now - p.respec.last < 600000) return c.send({ t: 'toast', key: `Bùa còn nguội ${Math.ceil((600000 - (now - p.respec.last)) / 60000)} phút.` });
    if (this.resetSkills(c, branch ? 'branch' : 'all') === false) return;
    held.n--; if (held.n <= 0) p.inv.slots[p.sel | 0] = null;
    p.respec.last = now; p.respec.times.push(now); this.sendInv(c);
    c.send({ t: 'toast', key: 'Ấn đã tẩy, điểm kỹ năng được trả lại.' });
  };
}
