// Authoritative server. Runs in a Web Worker (solo, or the host of a co-op room) and in Node for tests.
// It never generates terrain for clients: a client regenerates any column from the seed and applies the server's
// edits of that column (D-04). The server keeps its own generated columns only where it must check rules.
import { generateColumn, sampleColumn, CW, CH, idx, SEA } from '../shared/worldgen.js?v=20261212b';
import { BLOCKS, ID, SOLID, KIND } from '../shared/blocks.js?v=20261212b';
import { zones } from '../shared/structures.js?v=20261212b';
import { dimension, hasDimension, OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261212b';

export const GEN_VERSION = 2;
export const PROTOCOL = 1;
const TICK = 50, DAY_MS = 24 * 60 * 1000, SAVE_EVERY = 1500, REACH = 6.5;
const PLACEABLE = new Set(BLOCKS.map((b, i) => (b && i !== ID.bedrock && i !== ID.water && i !== ID.lava ? i : 0)).filter(Boolean));

export class Server {
  constructor(store, log = () => {}) {
    this.store = store; this.log = log;
    this.conns = new Map(); this.nextId = 1;
    this.edits = new Map();     // "dim/cx,cz" -> Map(index -> value)   (loaded columns only)
    this.dirty = new Set(); this.cols = new Map();
    this.ticks = 0; this.timer = null; this.lastSave = 0;
  }

  async openWorld(worldId) {
    const w = await this.store.get('worlds', worldId);
    if (!w) throw new Error(`world not found: ${worldId}`);
    this.world = w; this.worldId = worldId;
    if (w.genVersion !== GEN_VERSION) this.log('warn', `world genVersion ${w.genVersion}, build ${GEN_VERSION}`);
    this.t0 = Date.now() - (w.time || 0.3) * DAY_MS;
    this.timer = setInterval(() => this.tick(), TICK);
    this.log('info', `world open ${worldId} seed ${w.seed}`);
    return w;
  }
  static async createWorld(store, { name, seed }) {
    const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const w = { v: 1, id, name: String(name || 'Thế giới mới').slice(0, 32), seed: seed >>> 0, genVersion: GEN_VERSION, created: Date.now(), playedMs: 0, time: 0.3,
      // Addendum 12: weather is a pure function of (seed, time, region); the save only keeps per-dimension overrides
      // (forced storms, last lightning strike) and per-chunk snow/wetness lives with the chunk record
      weather: { [OVERWORLD]: { v: 1, override: null, lastStrike: 0 } } };
    await store.put('worlds', id, w);
    return w;
  }
  spawnPoint() {
    // the starter village plaza (Addendum 3): every seed has the village at the origin
    const v = zones(this.world.seed)[0];
    return { dim: OVERWORLD, pos: [v.x + 3.5, v.h + 1.02, v.z + 6.5] };
  }
  time() { return ((Date.now() - this.t0) % DAY_MS) / DAY_MS; }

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
        const key = `${this.worldId}/${m.player || 'host'}`;
        let p = await this.store.get('players', key);
        if (p && !p.dim) p.dim = OVERWORLD;   // records from before dimensions
        if (!p) p = { v: 1, dim: OVERWORLD, pos: this.spawnPoint().pos, respawn: null, waypoints: [], deathPos: null, yaw: 0, pitch: 0, hotbar: [ID.planks, ID.stone_brick, ID.cobble, ID.roof_tile_stairs_n, ID.glass || ID.planks, ID.lacquer_red, ID.torch, ID.lantern, ID.roof_tile_slab], sel: 0 };
        c.player = p; c.key = key; c.name = String(m.name || 'Thợ Thức').slice(0, 16);
        c.send({ t: 'welcome', id: c.id, seed: this.world.seed, dim: p.dim, genVersion: this.world.genVersion, time: this.time(), player: p, world: { id: this.worldId, name: this.world.name } });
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
      case 'pos': if (c.player) { c.player.pos = m.p; c.player.yaw = m.yaw; c.player.pitch = m.pitch; c.player.sel = m.sel; } return;
      case 'dig': return this.setBlock(c, m.x, m.y, m.z, 0, m.seq);
      case 'waypoint': if (c.player) { c.player.waypoints = (m.list || []).slice(0, 64).map(w => ({ dim: String(w.dim || c.player.dim), name: String(w.name || '').slice(0, 24), pos: w.pos.slice(0, 3).map(Number) })); } return;
      case 'place': {
        if (!PLACEABLE.has(m.id)) return c.send({ t: 'reject', seq: m.seq, why: 'not placeable' });
        const cur = await this.blockAt(c.player.dim, m.x, m.y, m.z);
        if (cur && SOLID[cur]) return this.reject(c, m, cur, 'occupied');
        return this.setBlock(c, m.x, m.y, m.z, m.id, m.seq);
      }
      case 'save': await this.save(true); c.send({ t: 'saved' }); return;
      case 'bye': this.conns.delete(c.id); await this.save(true); return;
    }
  }
  reject(c, m, cur, why) { c.send({ t: 'blocks', list: [[m.x, m.y, m.z, cur]], seq: m.seq, rejected: why }); }

  async setBlock(c, x, y, z, v, seq) {
    const dim = c.player ? c.player.dim : OVERWORLD;
    if (y < 1 || y >= CH - 1) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'height');
    const p = c.player;
    if (p && Math.hypot(x + 0.5 - p.pos[0], y + 0.5 - (p.pos[1] + 1.6), z + 0.5 - p.pos[2]) > REACH + 1.5) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'reach');
    const cur = await this.blockAt(dim, x, y, z);
    if (cur === ID.bedrock) return this.reject(c, { x, y, z, seq }, cur, 'bedrock');
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), lx = x - cx * CW, lz = z - cz * CW, i = idx(lx, y, lz);
    const col = await this.column(dim, cx, cz), e = await this.editsOf(dim, cx, cz);
    col.data[i] = v;
    if (col.base[i] === v) e.delete(i); else e.set(i, v);
    this.dirty.add(chunkKey(dim, cx, cz));
    for (const o of this.conns.values()) if (o.player && o.player.dim === dim) o.send({ t: 'blocks', dim, list: [[x, y, z, v]], seq: o === c ? seq : undefined, by: c.id });
  }
  async blockAt(dim, x, y, z) { if (y < 0 || y >= CH) return 0; const cx = Math.floor(x / CW), cz = Math.floor(z / CW); const col = await this.column(dim, cx, cz); return col.data[idx(x - cx * CW, y, z - cz * CW)]; }
  async column(dim, cx, cz) {
    const k = chunkKey(dim, cx, cz); let col = this.cols.get(k);
    if (col) { this.cols.delete(k); this.cols.set(k, col); return col; }
    const D = dimension(dim), base = D.generate((this.world.seed ^ D.seedSalt) >>> 0, cx, cz), data = base.slice();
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
    if (this.ticks % 20 === 0) for (const c of this.conns.values()) c.send({ t: 'time', time: this.time(), ticks: this.ticks });
    if (now - this.lastSave > SAVE_EVERY && (this.dirty.size || this.ticks % 200 === 0)) this.save();
  }
  async save(force = false) {
    if (this.saving && !force) return; this.saving = true; this.lastSave = Date.now();
    try {
      const entries = [];
      for (const k of this.dirty) { const e = this.edits.get(k); const arr = new Uint32Array(e.size * 2); let i = 0; for (const [a, b] of e) { arr[i++] = a; arr[i++] = b; } entries.push([`${this.worldId}/${k}`, { v: 1, edits: arr }]); }
      this.dirty.clear();
      if (entries.length) await this.store.putMany('chunks', entries);
      for (const c of this.conns.values()) if (c.player) await this.store.put('players', c.key, c.player);
      this.world.time = this.time(); await this.store.put('worlds', this.worldId, this.world);
    } finally { this.saving = false; }
  }
  close() { clearInterval(this.timer); }
}
