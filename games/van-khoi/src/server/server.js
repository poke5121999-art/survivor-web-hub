// Authoritative server. Runs in a Web Worker (solo, or the host of a co-op room) and in Node for tests.
// It never generates terrain for clients: a client regenerates any column from the seed and applies the server's
// edits of that column (D-04). The server keeps its own generated columns only where it must check rules.
import { generateColumn, sampleColumn, CW, CH, idx, SEA } from '../shared/worldgen.js?v=20261212e';
import { BLOCKS, ID, SOLID, KIND } from '../shared/blocks.js?v=20261212e';
import { genFor } from '../shared/gen.js?v=20261212e';
import { dimension, hasDimension, OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261212e';
import { installPlay, installPlayDefaults, installCrops, newPlayerState } from './play.js?v=20261212e';
import { installMobs } from './mobs.js?v=20261212e';
import { addItem } from '../shared/inventory.js?v=20261212e';
import { digest } from '../shared/hash.js?v=20261212e';
import { installWaystones } from './waystones.js?v=20261212e';

export const GEN_VERSION = 3;   // 3: M2 ores (tin, silver, sulfur, jade); worlds keep their own version
export const PROTOCOL = 2;   // 2: M3 co-op (peers, players, digest)
const TICK = 50, DAY_MS = 24 * 60 * 1000, SAVE_EVERY = 1500, REACH = 6.5;
const PLACEABLE = new Set(BLOCKS.map((b, i) => (b && i !== ID.bedrock && i !== ID.water && i !== ID.lava && i !== ID.farmland ? i : 0)).filter(Boolean));

export class Server {
  constructor(store, log = () => {}) {
    this.store = store; this.log = log;
    this.conns = new Map(); this.nextId = 1;
    this.edits = new Map();     // "dim/cx,cz" -> Map(index -> value)   (loaded columns only)
    this.dirty = new Set(); this.cols = new Map();
    this.ticks = 0; this.timer = null; this.lastSave = 0;
    this.boxes = new Map(); this.boxDirty = new Set(); this.furnaces = new Set(); this.drops = new Map(); this.mobsInit();
  }

  async openWorld(worldId) {
    const w = await this.store.get('worlds', worldId);
    if (!w) throw new Error(`world not found: ${worldId}`);
    this.world = w; this.worldId = worldId;
    if (w.genVersion > GEN_VERSION) throw new Error(`world made by a newer build: genVersion ${w.genVersion} > ${GEN_VERSION}`);
    this.t0 = Date.now() - (w.days ?? w.time ?? 0.3) * DAY_MS;   // days: game days since creation (fraction = time of day)
    this.mobsOn = this.mode() === 'survival';
    this.regions = new Map(); for (const k of await this.store.keys('regions', worldId + '/')) this.regions.set(k.slice(worldId.length + 1), await this.store.get('regions', k));
    this.genZones = () => genFor(this.world.genVersion).zones(this.world.seed);
    this.timer = setInterval(() => this.tick(), TICK);
    this.log('info', `world open ${worldId} seed ${w.seed}`);
    return w;
  }
  static async createWorld(store, { name, seed, mode = 'survival' }) {
    const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const w = { v: 1, id, name: String(name || 'Thế giới mới').slice(0, 32), seed: seed >>> 0, genVersion: GEN_VERSION, mode, created: Date.now(), playedMs: 0, time: 0.3,
      // Addendum 12: weather is a pure function of (seed, time, region); the save only keeps per-dimension overrides
      // (forced storms, last lightning strike) and per-chunk snow/wetness lives with the chunk record
      weather: { [OVERWORLD]: { v: 1, override: null, lastStrike: 0 } } };
    await store.put('worlds', id, w);
    return w;
  }
  spawnPoint() {
    // the starter village plaza (Addendum 3): every seed has the village at the origin
    const v = genFor(this.world.genVersion).zones(this.world.seed)[0];
    return { dim: OVERWORLD, pos: [v.x + 3.5, v.h + 1.02, v.z + 6.5] };
  }
  time() { return ((Date.now() - this.t0) % DAY_MS) / DAY_MS; }
  days() { return (Date.now() - this.t0) / DAY_MS; }

  // ---- connections ------------------------------------------------------------------------------------------------
  connect(send) { const id = this.nextId++; this.conns.set(id, { id, send, player: null }); return id; }
  async receive(cid, m) {
    const c = this.conns.get(cid); if (!c) return;
    try { await this.handle(c, m); } catch (e) { this.log('error', `${m.t}: ${e.message}`); c.send({ t: 'error', why: e.message }); }
  }
  async handle(c, m) {
    switch (m.t) {
      case 'hello': {
        if (m.v !== PROTOCOL) return c.send({ t: 'kick', why: 'protocol' });
        const key = `${this.worldId}/${String(m.player || 'host').replace(/[^\w-]/g, '').slice(0, 64) || 'host'}`;
        for (const o of this.conns.values()) if (o !== c && o.key === key) return c.send({ t: 'kick', why: 'already here' });
        let p = await this.store.get('players', key);
        if (p && !p.dim) p.dim = OVERWORLD;   // records from before dimensions
        if (!p) p = { v: 1, dim: OVERWORLD, pos: this.spawnPoint().pos, respawn: null, waypoints: [], deathPos: null, yaw: 0, pitch: 0, hotbar: [ID.planks, ID.stone_brick, ID.cobble, ID.roof_tile_stairs_n, ID.glass || ID.planks, ID.lacquer_red, ID.torch, ID.lantern, ID.roof_tile_slab], sel: 0 };
        newPlayerState(p, this.mode());
        c.player = p; c.key = key; c.name = String(m.name || 'Thợ Thức').slice(0, 16); c.craft = new Array(4).fill(null); c.craftW = 2;
        c.send({ t: 'welcome', id: c.id, seed: this.world.seed, dim: p.dim, genVersion: this.world.genVersion, time: this.time(), days: this.days(), player: p, mode: this.mode(), world: { id: this.worldId, name: this.world.name } });
        this.sendInv(c); this.sendStat(c);
        for (const d of this.drops.values()) if (d.owner === key) c.send({ t: 'drop', drop: d });
        this.log('info', `hello ${c.name} at ${p.pos.map(v => v.toFixed(1)).join(',')}`);
        return;
      }
      case 'want': {   // {dim, cols:[[cx,cz],...]} -> edits of each column
        const dim = m.dim || OVERWORLD; if (!hasDimension(dim)) return;
        for (const [cx, cz] of m.cols.slice(0, 64)) {
          const e = await this.editsOf(dim, cx, cz);
          const arr = new Uint32Array(e.size * 2); let i = 0; for (const [k, v] of e) { arr[i++] = k; arr[i++] = v; }
          c.send({ t: 'col', dim, cx, cz, edits: arr }, [arr.buffer]);
        }
        return;
      }
      case 'pos': if (c.player && !c.player.dead) { c.player.pos = m.p; c.player.yaw = m.yaw; c.player.pitch = m.pitch; if (m.sel !== c.player.sel) { c.player.sel = m.sel; } c.sprinting = !!m.sprint; c.underwater = !!m.wet; } return;
      case 'click': return this.onClick(c, m);
      case 'close': return this.closeUi(c);
      case 'use': return this.onUse(c, m);
      case 'pickup': return this.onPickup(c, m);
      case 'attack': return this.onAttack(c, m);
      case 'feed': return this.onFeed(c, m);
      case 'nameStone': return this.onNameStone(c, m);
      case 'travel': return this.onTravel(c, m);
      case 'stones': return this.sendStones(c);
      case 'debug': return this.onDebug(c, m);
      case 'fall': return this.onFall(c, m);
      case 'respawn': return this.onRespawn(c);
      case 'dig': return this.setBlock(c, m.x, m.y, m.z, 0, m.seq);
      case 'waypoint': if (c.player) { c.player.waypoints = (m.list || []).slice(0, 64).map(w => ({ dim: String(w.dim || c.player.dim), name: String(w.name || '').slice(0, 24), pos: w.pos.slice(0, 3).map(Number) })); } return;
      case 'place': {
        const cur = await this.blockAt(c.player.dim, m.x, m.y, m.z);
        if (!PLACEABLE.has(m.id)) return this.reject(c, m, cur, 'not placeable');
        if (cur && SOLID[cur]) return this.reject(c, m, cur, 'occupied');
        if (!this.placeRules(c, m.id)) return this.reject(c, m, cur, 'not held');
        await this.setBlock(c, m.x, m.y, m.z, m.id, m.seq);
        if (m.id === ID.waystone && (await this.blockAt(c.player.dim, m.x, m.y, m.z)) === ID.waystone) await this.stonePlaced(c, m.x, m.y, m.z);
        return;
      }
      case 'save': await this.save(true); c.send({ t: 'saved' }); return;
      case 'bye': if (c.player) await this.store.put('players', c.key, c.player); this.conns.delete(c.id); await this.save(true); for (const o of this.conns.values()) o.send({ t: 'left', id: c.id, name: c.name }); return;
      case 'digest': return this.onDigest(c, m);
    }
  }
  // co-op: everyone sees everyone else in the same dimension (10 Hz): pose, held item, worn gear and rarity
  sendPlayers() {
    const all = [...this.conns.values()].filter(c => c.player);
    for (const c of all) {
      const list = all.filter(o => o !== c && o.player.dim === c.player.dim).map(o => { const p = o.player, held = p.inv && p.inv.slots[p.sel | 0];
        return [o.id, o.name, p.pos.map(v => +v.toFixed(2)), +(p.yaw || 0).toFixed(2), +(p.pitch || 0).toFixed(2), held ? held.id : 0, p.inv ? Object.fromEntries(Object.entries(p.inv.equip).filter(([, s]) => s).map(([k, s]) => [k, { id: s.id, d: { r: (s.d && s.d.r) || 0 } }])) : {}, !!p.dead]; });
      c.send({ t: 'players', list });
    }
  }
  // a guest proves its terrain matches the host's: digests of the columns it has, compared here (M3 acceptance)
  async onDigest(c, m) {
    const bad = [];
    for (const [cx, cz, d] of (m.list || []).slice(0, 32)) { const col = await this.column(c.player.dim, cx, cz); if (digest(col.data) !== d) bad.push([cx, cz]); }
    c.send({ t: 'digested', n: (m.list || []).length, bad });
  }
  // test harness commands, only in worlds whose name starts with "__" (tools/m2-*.mjs)
  async onDebug(c, m) {
    if (!String(this.world.name).startsWith('__') || !c.player) return;
    const p = c.player;
    if (m.op === 'time') this.t0 = Date.now() - (Math.floor(this.days()) + +m.at) * DAY_MS;   // 'at', not 't': t is the message type
    if (m.op === 'give') { addItem(p.inv, m.id, m.n || 1, m.d); this.sendInv(c); }
    if (m.op === 'equip') { p.inv.equip[m.slot] = { id: m.id, n: 1, d: m.d }; this.sendInv(c); }
    if (m.op === 'spawn') { const mob = this.spawnMob(m.sp, p.dim, m.x, m.y, m.z, { plain: !m.elite, age: m.age }); if (m.elite) { mob.elite = m.elite; mob.mods = m.mods || ['toc_luot']; } mob.state = 'idle'; mob.frozen = !!m.frozen; }
    if (m.op === 'drop') this.spawnDrop(c.key, p.dim, m.pos, m.stack, m.r || 0);
    if (m.op === 'mobs') this.mobsOn = !!m.on;
    if (m.op === 'hp') { p.hp = m.hp; this.sendStat(c); }
    c.send({ t: 'debugged', op: m.op });
  }
  reject(c, m, cur, why) { c.send({ t: 'blocks', list: [[m.x, m.y, m.z, cur]], seq: m.seq, rejected: why }); }

  async setBlock(c, x, y, z, v, seq, force = false) {
    const dim = c.player ? c.player.dim : OVERWORLD;
    if (y < 1 || y >= CH - 1) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'height');
    const p = c.player;
    if (!force && p && Math.hypot(x + 0.5 - p.pos[0], y + 0.5 - (p.pos[1] + 1.6), z + 0.5 - p.pos[2]) > REACH + 1.5) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'reach');
    const cur = await this.blockAt(dim, x, y, z);
    if (cur === ID.bedrock || (cur === ID.waystone && !force && !(await this.canBreakStone(c, x, y, z)))) return this.reject(c, { x, y, z, seq }, cur, 'unbreakable');
    if (cur === ID.waystone && !force) await this.stoneBroken(c, x, y, z);
    let drops = [];
    if (!force && v === 0 && cur) { drops = this.digRules(c, cur); if (drops === null) return this.reject(c, { x, y, z, seq }, cur, 'unbreakable'); }
    if (cur === ID.chest || cur === ID.furnace) {   // a broken container spills into the breaker's bag
      const key = `${dim}/${x},${y},${z}`, box = await this.container(key, cur === ID.chest ? 'chest' : 'furnace');
      for (const s of box.slots) if (s) drops.push([s.id, s.n, s.d]);
      this.boxes.delete(key); this.furnaces.delete(key); await this.store.del('containers', `${this.worldId}/${key}`);
    }
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), lx = x - cx * CW, lz = z - cz * CW, i = idx(lx, y, lz);
    const col = await this.column(dim, cx, cz), e = await this.editsOf(dim, cx, cz);
    col.data[i] = v;
    if (col.base[i] === v) e.delete(i); else e.set(i, v);
    this.dirty.add(chunkKey(dim, cx, cz));
    for (const o of this.conns.values()) if (o.player && o.player.dim === dim) o.send({ t: 'blocks', dim, list: [[x, y, z, v]], seq: o === c ? seq : undefined, by: c.id });
    if (drops.length && c.player) this.giveOrDrop(c, drops);
    if (v === 0 && (KIND[cur] !== 1)) await this.breakSupported(c, dim, x, y + 1, z);
  }
  // plants and torches standing on a block that went away break too
  async breakSupported(c, dim, x, y, z) {
    const above = await this.blockAt(dim, x, y, z);
    if (above && (KIND[above] === 1 || KIND[above] === 3)) await this.setBlock(c, x, y, z, 0, undefined, true);
  }
  async blockAt(dim, x, y, z) { if (y < 0 || y >= CH) return 0; const cx = Math.floor(x / CW), cz = Math.floor(z / CW); const col = await this.column(dim, cx, cz); return col.data[idx(x - cx * CW, y, z - cz * CW)]; }
  async column(dim, cx, cz) {
    const k = chunkKey(dim, cx, cz); let col = this.cols.get(k);
    if (col) { this.cols.delete(k); this.cols.set(k, col); return col; }
    const D = dimension(dim), base = D.generate((this.world.seed ^ D.seedSalt) >>> 0, cx, cz, this.world.genVersion || 2), data = base.slice();
    for (const [i, v] of await this.editsOf(dim, cx, cz)) data[i] = v;
    col = { base, data }; this.cols.set(k, col);
    if (this.cols.size > 256) { const old = this.cols.keys().next().value; if (!this.dirty.has(old)) this.cols.delete(old); }
    return col;
  }
  async editsOf(dim, cx, cz) {
    const k = chunkKey(dim, cx, cz); let e = this.edits.get(k);
    if (e) return e;
    const rec = await this.store.get('chunks', `${this.worldId}/${k}`);
    e = new Map();
    if (rec && rec.edits) for (let i = 0; i < rec.edits.length; i += 2) e.set(rec.edits[i], rec.edits[i + 1]);
    this.edits.set(k, e);
    return e;
  }

  tick() {
    this.ticks++;
    const now = Date.now();
    if (this.ticks % 20 === 0) { for (const c of this.conns.values()) c.send({ t: 'time', time: this.time(), days: this.days(), ticks: this.ticks }); this.tickSurvival(); this.tickDrops(); }
    if (this.ticks % 4 === 0) this.tickFurnaces(0.2);
    if (this.ticks % 100 === 50) this.tickCrops().catch(e => this.log('error', 'crops: ' + e.message));
    if (this.ticks % 2 === 0 && this.mobsOn) { this.tickMobs(0.1); this.sendMobs(); }
    if (this.ticks % 2 === 1 && this.conns.size > 1) this.sendPlayers();
    if (now - this.lastSave > SAVE_EVERY && (this.dirty.size || this.ticks % 200 === 0)) this.save();
  }
  async save(force = false) {
    if (this.saving && !force) return; this.saving = true; this.lastSave = Date.now();
    try {
      const entries = [];
      for (const k of this.dirty) { const e = this.edits.get(k); const arr = new Uint32Array(e.size * 2); let i = 0; for (const [a, b] of e) { arr[i++] = a; arr[i++] = b; } entries.push([`${this.worldId}/${k}`, { v: 1, edits: arr }]); }
      this.dirty.clear();
      if (entries.length) await this.store.putMany('chunks', entries);
      const boxes = [...this.boxDirty].map(k => [`${this.worldId}/${k}`, this.boxes.get(k)]).filter(e => e[1]); this.boxDirty.clear();
      if (boxes.length) await this.store.putMany('containers', boxes);
      for (const c of this.conns.values()) if (c.player) await this.store.put('players', c.key, c.player);
      if (this.regions && this.regions.size) await this.store.putMany('regions', [...this.regions].map(([k, R]) => [`${this.worldId}/${k}`, R]));
      this.world.time = this.time(); this.world.days = this.days(); await this.store.put('worlds', this.worldId, this.world);
    } finally { this.saving = false; }
  }
  close() { clearInterval(this.timer); }
}

installPlay(Server);
installMobs(Server);
installWaystones(Server);
installCrops(Server);
installPlayDefaults(Server);
