// Authoritative server. Runs in a Web Worker (solo, or the host of a co-op room) and in Node for tests.
// It never generates terrain for clients: a client regenerates any column from the seed and applies the server's
// edits of that column (D-04). The server keeps its own generated columns only where it must check rules.
import { normLook, lookCode } from '../shared/charbook.js?v=20261214c';
import { generateColumn, sampleColumn, CW, CH, idx, SEA } from '../shared/worldgen.js?v=20261214c';
import { BLOCKS, ID, SOLID, KIND } from '../shared/blocks.js?v=20261214c';
import { genFor } from '../shared/gen.js?v=20261214c';
import { dimension, hasDimension, OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261214c';
import { installPlay, installPlayDefaults, installCrops, newPlayerState } from './play.js?v=20261214c';
import { installMobs } from './mobs.js?v=20261214c';
import { installFauna5 } from './fauna5.js?v=20261214c';
import { addItem } from '../shared/inventory.js?v=20261214c';
import { ITEM } from '../shared/data/items.js?v=20261214c';
import { digest } from '../shared/hash.js?v=20261214c';
import { installDaDanDuong } from './da-dan-duong.js?v=20261214c';
import { installMachines, loadFuel } from './machines.js?v=20261214c';
import { installEconomy } from './economy.js?v=20261214c';
import { installQuests } from './quests.js?v=20261214c';
import { installClasses } from './classes.js?v=20261214c';
import { installM5Class } from './m5-class.js?v=20261214c';
import { installM6Class } from './m6-class.js?v=20261214c';
import { buildShowcase, stockShowcase } from './showcase.js?v=20261214c';
import { installBosses } from './bosses.js?v=20261214c';
import { installNpcs } from './npcs.js?v=20261214c';
import { installStory } from './story.js?v=20261214c';
import { installTutor } from './tutor.js?v=20261214c';
import { installSites } from './sites.js?v=20261214c';
import { installTrains } from './trains.js?v=20261214c';
import { installBossTrain } from './boss-train.js?v=20261214c';
import { installVehicles } from './vehicles.js?v=20261214c';
import { installSky } from './sky.js?v=20261214c';
import { installBossStorm } from './boss-storm.js?v=20261214c';
import { installM8Guns } from './m8-guns.js?v=20261214c';
import { wallBlocks, patchAt, wallRows, wallSize, PATCH } from '../shared/texwall.js?v=20261214c';

export const GEN_VERSION = 8;   // 8: M7 sky islands, storm arena, Thành Chìm, Xác Khí Cầu, grand Ga Cũ / Thành Đá Vỡ; 7: M6 rail line, stations, viaduct, new ruins; 6: rivers with big meanders, wide and narrow reaches, sand on inner bends only; 5: terrain v5 (meandering rivers, slabs, broken cliffs); 4: M5 towns (Xích Thạch) and a seeded clock tower; 3: M2 ores; worlds keep their own version
export const PROTOCOL = 2;   // 2: M3 co-op (peers, players, digest)
const MOVE_CAP_S = 1.2, TICK = 50, DAY_MS = 24 * 60 * 1000, SAVE_EVERY = 1500, REACH = 6.5;
const PLACEABLE = new Set(BLOCKS.map((b, i) => (b && i !== ID.bedrock && i !== ID.water && i !== ID.lava && i !== ID.farmland ? i : 0)).filter(Boolean));

export class Server {
  constructor(store, log = () => {}) {
    this.store = store; this.log = log;
    this.conns = new Map(); this.nextId = 1;
    this.edits = new Map();     // "dim/cx,cz" -> Map(index -> value)   (loaded columns only)
    this.dirty = new Set(); this.cols = new Map();
    this.ticks = 0; this.timer = null; this.lastSave = 0;
    this.boxes = new Map(); this.boxDirty = new Set(); this.furnaces = new Set(); this.drops = new Map(); this.mobsInit();
    // machine collections exist from construction on: a tick or a relink can never meet an undefined one (acceptance M4 #10)
    this.mach = new Map(); this.nets = []; this.fuelers = []; this.arms = []; this.procs = []; this.beltOrder = []; this.layoutDirty = true; this.machDirty = false; this.machStats = { tickMs: 0 };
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
    await this.machinesInit();
    await this.npcsInit();
    this.timer = setInterval(() => this.tick(), TICK);
    this.log('info', `world open ${worldId} seed ${w.seed}`);
    return w;
  }
  static async createWorld(store, { name, seed, mode = 'survival', trainPhysics = false, genVersion = GEN_VERSION }) {   // genVersion: tests of an older generator's worlds
    const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const w = { v: 1, id, name: String(name || 'Thế giới mới').slice(0, 32), seed: seed >>> 0, genVersion, mode, trainPhysics: !!trainPhysics, created: Date.now(), playedMs: 0, time: 0.3,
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
  // opt.guest: a co-op guest over the relay. Its position packets are checked against how far it can move (acceptance M5 #16);
  // the host's own link is not checked (the host runs this server in its own tab and can edit its save anyway)
  connect(send, opt = {}) { const id = this.nextId++; this.conns.set(id, { id, send, player: null, guest: !!opt.guest }); return id; }
  // co-op: the host's link layer says a guest has gone quiet (on) or is back (off). While away the body is safe: mobs do not target it
  // and hurt() does nothing, so a closed tab beside a boss does not come back dead (acceptance M5 #9)
  peerAway(cid, on) { const c = this.conns.get(cid); if (!c) return false; if (on) c.away = c.away || Date.now(); else c.away = 0; return true; }
  async receive(cid, m) {
    const c = this.conns.get(cid); if (!c) return;
    try { await this.handle(c, m); } catch (e) { this.log('error', `${m.t}: ${e.message}`); c.send({ t: 'error', why: e.message }); }
  }
  // two players in one room never share a name (the default 'Thợ Thức' is common): the later one gets ' 2', ' 3'...
  uniqueName(c, base) {
    const taken = new Set([...this.conns.values()].filter(o => o !== c && o.player && o.name).map(o => o.name));
    if (!taken.has(base)) return base;
    for (let k = 2; k < 100; k++) { const nm = base.slice(0, 16 - String(k).length - 1) + ' ' + k; if (!taken.has(nm)) return nm; }
    return base;
  }
  async handle(c, m) {
    if (m.sel !== undefined && c.player && m.t !== 'pos') c.player.sel = m.sel | 0;   // the slot the player acted with, not the last pos packet's (acceptance M3 #12)
    switch (m.t) {
      case 'hello': {
        if (m.v !== PROTOCOL) return c.send({ t: 'kick', why: 'protocol' });
        if (c.player) return;   // a repeated hello (the guest re-sends until it hears us)
        const key = `${this.worldId}/${String(m.player || 'host').replace(/[^\w-]/g, '').slice(0, 64) || 'host'}`;
        // the same player again (a reloaded tab, a dropped link): the new connection takes over the old one
        for (const o of [...this.conns.values()]) if (o !== c && o.key === key) { if (o.player) { this.syncPets(o); await this.store.put('players', o.key, o.player); } o.send({ t: 'kick', why: 'replaced' }); this.conns.delete(o.id); for (const q of this.conns.values()) if (q !== o) q.send({ t: 'left', id: o.id, name: o.name }); }
        let p = await this.store.get('players', key);
        if (p && !p.dim) p.dim = OVERWORLD;   // records from before dimensions
        if (p && p.held) { for (const st of p.held) addItem(p.inv, st.id, st.n, st.d); delete p.held; }
        if (!p) p = { v: 1, dim: OVERWORLD, pos: this.spawnPoint().pos, respawn: null, waypoints: [], deathPos: null, yaw: 0, pitch: 0, hotbar: [ID.planks, ID.stone_brick, ID.cobble, ID.roof_tile_stairs_n, ID.glass || ID.planks, ID.lacquer_red, ID.torch, ID.lantern, ID.roof_tile_slab], sel: 0 };
        newPlayerState(p, this.mode());
        if (m.look) p.look = normLook(m.look); else if (p.look) p.look = normLook(p.look);   // Addendum 20: the character's look, shown to co-op peers
        c.player = p; if (this.trainHello) this.trainHello(c); c.key = key; c.name = this.uniqueName(c, String(m.name || 'Thợ Thức').slice(0, 16)); c.craft = new Array(4).fill(null); c.craftW = 2;
        c.send({ t: 'welcome', id: c.id, seed: this.world.seed, dim: p.dim, genVersion: this.world.genVersion, time: this.time(), days: this.days(), player: p, mode: this.mode(), world: { id: this.worldId, name: this.world.name } });
        this.sendInv(c); this.sendStat(c); this.sendCls(c); this.faunaHello(c);
        if (m.cls && !this.cls(c).id) this.onClassMsg(c, { t: 'pickClass', id: String(m.cls) });   // Addendum 20: the class chosen on the new-character screen   // M5 fauna: journal pages, tamed animals follow their owner back in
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
      case 'pos': if (c.player && !c.player.dead) { this.movePos(c, m.p); c.player.yaw = +m.yaw || 0; c.player.pitch = +m.pitch || 0; if (m.sel !== c.player.sel) { c.player.sel = m.sel; } c.sprinting = !!m.sprint; c.underwater = !!m.wet; } return;
      case 'act': return this.relayAct(c, m.k);   // a swing / shot: the others' avatars play it (acceptance M5 #11)
      case 'talk': return this.onTalk(c, m);
      case 'click': return this.onClick(c, m);
      case 'close': return this.closeUi(c);
      case 'use': return this.onUse(c, m);
      case 'pickup': return this.onPickup(c, m);
      case 'attack': return this.onAttack(c, m);
      case 'feed': return this.onFeed(c, m);
      case 'look': return this.onLook(c, m);   // M5 fauna: the client says which creature the crosshair is on (Sổ Sinh Vật)
      case 'ride': return this.onRide(c, m);
      case 'dismount': return this.dismount(c);
      case 'minfo': return this.machineInfo(c, m);
      case 'chat': { const text = String(m.text || '').slice(0, 160); if (!text || !c.player) return; if (text[0] === '/') return this.onCommand(c, text); for (const o of this.conns.values()) o.send({ t: 'chat', name: c.name, text }); return; }
      case 'toss': return this.onToss(c, m);
      case 'swapHand': return this.onSwapHand(c);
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
        if (m.id === ID.da_dan_duong && (await this.blockAt(c.player.dim, m.x, m.y, m.z)) === ID.da_dan_duong) await this.stonePlaced(c, m.x, m.y, m.z);
        return;
      }
      case 'save': await this.save(true); c.send({ t: 'saved' }); return;
      case 'bye': if (c.player) { this.closeUi(c); if (c.mount) this.dismount(c); this.syncPets(c); await this.store.put('players', c.key, c.player); } this.conns.delete(c.id); await this.save(true); for (const o of this.conns.values()) o.send({ t: 'left', id: c.id, name: c.name }); return;
      case 'digest': return this.onDigest(c, m);
      case 'shoot': return this.onShoot(c, m);   // M5: bamboo crossbow
      case 'enhance': return this.onEnhance(c, m);   // M5: anvil
      case 'cast': this.relayAct(c, 2); return this.onClassMsg(c, m);
      case 'pickClass': case 'learn': case 'jobChange': case 'bar': case 'ap': case 'respec': return this.onClassMsg(c, m);   // M5-A
    }
  }
  // test harness: a showcase line (m.kind 'line') or a field of 2 000 machines + 5 000 belt tiles ('field') at x,y,z
  async buildFactory(c, m) {
    const X = m.x | 0, Y = m.y | 0, Z = m.z | 0, dim = c.player.dim, list = [];
    // bulk: write straight into the columns and tell clients once (thousands of blocks)
    const put = async (x, y, z, v) => {
      const cur = await this.blockAt(dim, x, y, z); await this.machineSet(dim, x, y, z, v, cur, null);
      const cx = Math.floor(x / CW), cz = Math.floor(z / CW), i = idx(x - cx * CW, y, z - cz * CW), col = await this.column(dim, cx, cz), e = await this.editsOf(dim, cx, cz);
      col.data[i] = v; if (col.base[i] === v) e.delete(i); else e.set(i, v); this.dirty.add(chunkKey(dim, cx, cz)); list.push([x, y, z, v]);
    };
    const flush = () => { for (const o of this.conns.values()) if (o.player && o.player.dim === dim) o.send({ t: 'blocks', dim, list: list.splice(0) }); };
    if (m.kind === 'line') {
      for (let x = -2; x <= 15; x++) for (let z = -3; z <= 5; z++) await put(X + x, Y - 1, Z + z, (x + z) & 1 ? ID.steel_plate_block : ID.concrete);
      for (let x = -2; x <= 15; x++) for (let y = 0; y < 3; y++) await put(X + x, Y + y, Z - 3, y === 2 || x % 4 === 0 ? ID.steel_block : ID.glass);
      await put(X, Y, Z + 1, ID.water); await put(X, Y, Z, ID.waterwheel_x); await put(X + 1, Y, Z, ID.shaft_x); await put(X + 2, Y, Z, ID.cog_small_x); await put(X + 3, Y, Z, ID.shaft_x);
      await put(X + 2, Y, Z - 1, ID.cog_large_x); await put(X + 4, Y, Z, ID.crusher_e); await put(X + 4, Y, Z + 2, ID.chest); await put(X + 4, Y, Z + 1, ID.arm_n);
      for (let x = 5; x <= 7; x++) await put(X + x, Y, Z, ID.belt_e);
      await put(X + 8, Y, Z, ID.washer_e); await put(X + 8, Y, Z + 1, ID.water);
      for (let x = 9; x <= 10; x++) await put(X + x, Y, Z, ID.belt_e);
      await put(X + 11, Y, Z, ID.smelter_e); await put(X + 12, Y, Z, ID.depot);
      await put(X + 4, Y, Z + 4, ID.windmill_z); for (const [u, v] of [[-1, 0], [1, 0], [0, 1], [0, 2], [-2, 0], [2, 0]]) await put(X + 4 + u, Y + v, Z + 4, ID.sail);
      await put(X + 13, Y, Z + 2, ID.steam_engine_w); await put(X + 14, Y, Z + 2, ID.boiler); await put(X + 14, Y + 1, Z + 2, ID.boiler); await put(X + 15, Y, Z + 2, ID.water); await put(X + 12, Y, Z + 2, ID.shaft_x); await put(X + 11, Y, Z + 2, ID.press_w);
      const box = await this.container(`${c.player.dim}/${X + 4},${Y},${Z + 2}`, 'chest'); box.slots[0] = { id: ITEM.raw_iron, n: 64 };
      flush(); await this.relink(); const sm = this.mach.get(`${c.player.dim}/${X + 11},${Y},${Z}`); if (sm) loadFuel(sm, ITEM.coal, 40); for (const dy of [0, 1]) { const b = this.mach.get(`${c.player.dim}/${X + 14},${Y + dy},${Z + 2}`); if (b) loadFuel(b, ITEM.coal, 30); } const pr = this.mach.get(`${c.player.dim}/${X + 11},${Y},${Z + 2}`); if (pr) pr.inp.push({ id: ITEM.iron_ingot, n: 32 });
      return;
    }
    if (m.kind === 'showcase') { const info = await buildShowcase(this, dim, put, flush); await this.relink(); await stockShowcase(this, dim, info); this.dbgInfo = info; return; }   // tools/m4-beauty.mjs
    if (m.kind === 'texwall') {   // R-2: every cube block as a 3x3 patch on a wall (sides, facing +z) and on a floor 12 m below (tops); tools/texture-wall.mjs
      const L = wallBlocks(), rows = wallRows(L.length), S = wallSize(L.length);
      for (let x = -1; x <= S.w; x++) for (let y = -1; y <= S.h; y++) await put(X + x, Y + y, Z - 1, ID.concrete);   // backing, so the gaps read as a frame
      for (let x = -2; x <= S.w + 1; x++) for (let z = -2; z <= S.h + 1; z++) await put(X + x, Y - 12, Z + 6 + z, ID.concrete);
      for (let k = 0; k < L.length; k++) { const o = patchAt(k, rows); for (let dx = 0; dx < PATCH; dx++) for (let dy = 0; dy < PATCH; dy++) { await put(X + o.x + dx, Y + o.y + dy, Z, L[k].id); await put(X + o.x + dx, Y - 11, Z + 6 + (S.h - o.y - dy), L[k].id); } }
      flush(); this.dbgInfo = { list: L, rows, size: S }; return;
    }
    if (m.kind === 'models') {   // every machine once, facing south (+z), 4 m apart on a platform (tools/m4-models.mjs)
      const names = m.names || [];
      for (let x = -2; x <= names.length * 4 + 2; x++) for (let z = -4; z <= 4; z++) await put(X + x, Y - 1, Z + z, (x + z) & 1 ? ID.steel_plate_block : ID.concrete);
      for (let i = 0; i < names.length; i++) if (ID[names[i]] !== undefined) await put(X + i * 4, Y, Z, ID[names[i]]);
      flush(); return;
    }
    if (m.kind === 'field') {
      for (let L = 0; L < 50; L++) { const z = Z + L * 2; await put(X - 1, Y, z + 1, ID.water); await put(X - 1, Y, z, ID.waterwheel_x); for (let x = 0; x < 100; x++) await put(X + x, Y, z, ID.belt_e); }
      for (let k = 0; k < 500; k++) { const x = X + (k % 25) * 4, z = Z + 102 + Math.floor(k / 25) * 4; await put(x, Y, z + 1, ID.water); await put(x, Y, z, ID.waterwheel_x); await put(x + 1, Y, z, ID.crusher_n); await put(x + 1, Y, z + 1, ID.arm_n); await put(x + 2, Y, z, ID.shaft_x); await put(x + 1, Y, z + 2, ID.chest); }
      flush(); await this.relink(); for (const r of this.mach.values()) if (r.items) r.items.push({ id: ITEM.coal, t: 0.6 }, { id: ITEM.raw_iron, t: 0.1 });
    }
  }
  // co-op: everyone sees everyone else in the same dimension (10 Hz): pose, held item, worn gear and rarity, class (the outfit),
  // flags: 1 hurt since the last list, 2 seated (riding); then the look (5 digits, Addendum 20) and the job tier
  sendPlayers() {
    const all = [...this.conns.values()].filter(c => c.player);
    for (const o of all) { const hp = o.player.hp; o.hurtF = hp !== undefined && o.lastHp !== undefined && hp < o.lastHp ? 1 : 0; o.lastHp = hp; }
    for (const c of all) {
      const list = all.filter(o => o !== c && o.player.dim === c.player.dim).map(o => { const p = o.player, held = p.inv && p.inv.slots[p.sel | 0];
        return [o.id, o.name, p.pos.map(v => +v.toFixed(2)), +(p.yaw || 0).toFixed(2), +(p.pitch || 0).toFixed(2), held ? held.id : 0, p.inv ? Object.fromEntries(Object.entries(p.inv.equip).filter(([, s]) => s).map(([k, s]) => [k, { id: s.id, d: { r: (s.d && s.d.r) || 0 } }])) : {}, !!p.dead,
          (p.cls && p.cls.id) || 0, o.hurtF | (o.mount != null ? 2 : 0), lookCode(p.look), (p.cls && p.cls.tier) | 0]; });
      c.send({ t: 'players', list });
    }
  }
  // a swing (k 0), a crossbow shot (1) or a cast (2): one tiny event to the others in the same dimension, at most 8 a second
  relayAct(c, k) {
    const p = c.player; if (!p || p.dead) return; const now = Date.now(); if (now - (c.actAt || 0) < 120) return; c.actAt = now;
    const m = { t: 'act', id: c.id, k: (k | 0) & 3 }; for (const o of this.conns.values()) if (o !== c && o.player && o.player.dim === p.dim) o.send(m);
  }
  // Acceptance M5 #16: a position packet is taken only if the body could have got there. Three budgets (across, up, down) refill at
  // the fastest legal speed and hold at most ~1.2 s of it, so packets bunched by the network pass and a jump of tens of metres does not.
  // Teleports are the server's own: anything that moves the body here (waystone, /home, respawn, a dash, dismounting, later a train)
  // assigns a NEW p.pos array, which this notices (mv.ref) and answers with a grace period for packets still sent from the old place.
  // moveGrace(c) is the explicit flag for a mover that keeps the same array. Riding: the server moves the body, client packets are ignored.
  movePos(c, q) {
    const p = c.player;
    if (!Array.isArray(q) || q.length < 3 || !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || !Number.isFinite(q[2])) { this.moveReject(c, null, 'bad position'); return false; }
    if (!c.guest) { p.pos = [q[0], q[1], q[2]]; return true; }
    if (c.mount != null) return false;
    const now = Date.now(), L = this.moveLimits(c); let mv = c.mv;
    if (!mv || mv.ref !== p.pos) { mv = c.mv = { ref: p.pos, at: now, h: L.h * MOVE_CAP_S + 1.5, u: L.u * 0.6 + 1.6, d: L.d * MOVE_CAP_S + 3, grace: mv ? now + 3000 : 0, rej: mv ? mv.rej : 0, logAt: 0, fixAt: 0, quiet: 0 }; }
    const el = Math.min(2, (now - mv.at) / 1000); mv.at = now;
    mv.h = Math.min(L.h * MOVE_CAP_S + 1.5, mv.h + L.h * el); mv.u = Math.min(L.u * 0.6 + 1.6, mv.u + L.u * el); mv.d = Math.min(L.d * MOVE_CAP_S + 3, mv.d + L.d * el);
    const o = p.pos, hd = Math.hypot(q[0] - o[0], q[2] - o[2]), dy = q[1] - o[1], up = dy > 0 ? dy : 0, dn = dy < 0 ? -dy : 0;
    if (hd <= mv.h && up <= mv.u && dn <= mv.d) { mv.h -= hd; mv.u -= up; mv.d -= dn; mv.grace = 0; p.pos = mv.ref = [q[0], q[1], q[2]]; return true; }
    if (mv.grace > now) return false;   // sent before the client heard of the teleport: drop quietly
    this.moveReject(c, `${hd.toFixed(1)} m across, ${dy.toFixed(1)} m up (budget ${mv.h.toFixed(1)} / ${mv.u.toFixed(1)} / ${mv.d.toFixed(1)} m)`);
    return false;
  }
  moveLimits(c) { const cr = this.mode() === 'creative'; return { h: cr ? 15 : 7.5, u: cr ? 15 : 9, d: 60 }; }   // m/s: fly 14, sprint 5.9, jump 8.6, terminal fall 55
  moveGrace(c) { if (c.mv) c.mv.ref = null; }
  moveReject(c, why, kind = 'too fast') {
    const now = Date.now(), mv = c.mv || (c.mv = { rej: 0, logAt: 0, fixAt: 0, quiet: 0 }); mv.rej = (mv.rej || 0) + 1;
    if (now - mv.logAt >= 1000) { this.log('warn', `move rejected (${kind}) ${c.name}: ${why || 'not three finite numbers'}${mv.quiet ? `; ${mv.quiet} more since the last line` : ''}; ${mv.rej} in all`); mv.logAt = now; mv.quiet = 0; } else mv.quiet++;
    if (now - mv.fixAt >= 250 && c.player) { mv.fixAt = now; c.send({ t: 'posfix', dim: c.player.dim, pos: c.player.pos.slice() }); }   // put the client back where the server has it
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
    if (m.op === 'factory') await this.buildFactory(c, m);
    if (m.op === 'give') { addItem(p.inv, m.id, m.n || 1, m.d); this.sendInv(c); }
    if (m.op === 'equip') { p.inv.equip[m.slot] = { id: m.id, n: 1, d: m.d }; this.sendInv(c); }
    if (m.op === 'spawn') { const mob = this.spawnMob(m.sp, p.dim, m.x, m.y, m.z, { plain: !m.elite, age: m.age }); if (m.elite) { mob.elite = m.elite; mob.mods = m.mods || ['toc_luot']; } mob.state = 'idle'; mob.frozen = !!m.frozen; }
    if (m.op === 'drop') this.spawnDrop(c.key, p.dim, m.pos, m.stack, m.r || 0);
    if (m.op === 'mobs') this.mobsOn = !!m.on;
    if (m.op === 'set') await this.setBlock(c, m.x | 0, m.y | 0, m.z | 0, m.b | 0, undefined, true);   // shot tools: a wall to shoot at
    if (m.op === 'clearMobs') for (const [id, mob] of this.mobs) if (!mob.owner && !mob.boss) this.mobs.delete(id);   // shot tools: an empty field
    if (m.op === 'hp') { p.hp = m.hp; this.sendStat(c); }
    c.send({ t: 'debugged', op: m.op, info: m.op === 'factory' ? this.dbgInfo : undefined });
  }
  reject(c, m, cur, why) { c.send({ t: 'blocks', list: [[m.x, m.y, m.z, cur]], seq: m.seq, rejected: why }); }

  async setBlock(c, x, y, z, v, seq, force = false) {
    const dim = c.player ? c.player.dim : OVERWORLD;
    if (y < 1 || y >= CH - 1) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'height');
    const p = c.player;
    if (!force && p && Math.hypot(x + 0.5 - p.pos[0], y + 0.5 - (p.pos[1] + 1.6), z + 0.5 - p.pos[2]) > REACH + 1.5 + (this.reachOf ? this.reachOf(c) : 0)) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'reach');
    const cur = await this.blockAt(dim, x, y, z);
    if (cur === ID.bedrock || (cur === ID.da_dan_duong && !force && !(await this.canBreakStone(c, x, y, z)))) return this.reject(c, { x, y, z, seq }, cur, 'unbreakable');
    if (cur === ID.da_dan_duong && !force) await this.stoneBroken(c, x, y, z);
    let drops = [];
    if (!force && v === 0 && cur) { drops = this.digRules(c, cur); if (drops === null) return this.reject(c, { x, y, z, seq }, cur, 'unbreakable'); }
    if (cur === ID.chest || cur === ID.furnace) {   // a broken container spills into the breaker's bag
      const key = `${dim}/${x},${y},${z}`, box = await this.container(key, cur === ID.chest ? 'chest' : 'furnace');
      for (const s of box.slots) if (s) drops.push([s.id, s.n, s.d]);
      this.boxes.delete(key); this.furnaces.delete(key); await this.store.del('containers', `${this.worldId}/${key}`);
    }
    if (this.mach) await this.machineSet(dim, x, y, z, v, cur, drops, c);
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
    if (this.ticks % 2 === 1 && (this.conns.size > 1 || this.hadOthers)) { this.sendPlayers(); this.hadOthers = this.conns.size > 1; }   // one more (empty) list after the last guest leaves
    if (this.ticks % 2 === 0 && this.towns) { this.tickNpcs(0.1); this.sendNpcs(); }   // M5-B villagers
    if (this.ticks % 2 === 0 && this.mach) this.tickMachines(0.1);
    if (this.ticks % 2 === 0) this.tickClasses(0.1);
    if (this.ticks % 5 === 3 && this.mach) this.sendMachines();
    if (now - this.lastSave > SAVE_EVERY && (this.dirty.size || this.invDirty || this.ticks % 200 === 0)) { this.invDirty = false; this.save(); }   // a bag change is on disk within ~1.5 s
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
      // what sits on the cursor or in the craft grid is saved with the player, so a tab that dies does not lose it
      for (const c of this.conns.values()) if (c.player) { this.syncPets(c); await this.store.put('players', c.key, { ...c.player, held: [c.cursor, ...(c.craft || [])].filter(Boolean) }); }
      if (this.regions && this.regions.size) await this.store.putMany('regions', [...this.regions].map(([k, R]) => [`${this.worldId}/${k}`, R]));
      if (this.saveMachines) await this.saveMachines();
      if (this.saveNpcs) await this.saveNpcs();
      this.world.time = this.time(); this.world.days = this.days(); await this.store.put('worlds', this.worldId, this.world);
    } finally { this.saving = false; }
  }
  close() { clearInterval(this.timer); }
}

installPlay(Server);
installMobs(Server);
installFauna5(Server);
installDaDanDuong(Server);
installCrops(Server);
installMachines(Server.prototype);
installClasses(Server);
installM5Class(Server);   // M5 class/skill/gear pass: passives made real, crossbow, anvil
installM6Class(Server);   // M6 tier 3: Ca Đêm, Mắt Ưng, Giữ Cò, Phản Đòn, Hào Quang
installBosses(Server);
installNpcs(Server);
installPlayDefaults(Server);
installEconomy(Server);   // M5-C: shops, prices, reputation
installQuests(Server);    // M5-C: quest state machine; wraps the pickup/craft/place/kill/use paths, so install it last
installTutor(Server);     // UX acceptance M5 #6: pointers for the chapter 1 tutorial steps
installStory(Server);     // M5-B2: story NPCs (Bà Lão Gió, job masters, traders), quest marks, festival, chat commands
installSites(Server);     // M5 generator v6: the capital (safe zone, trader stop, Đá Dẫn Đường name), ruin chests, spawn hooks
installTrains(Server);    // M6: NPC rail lines, player trains, stations, loaders, signals, minecart, raft (trains.js)
installBossTrain(Server); // M6: boss 3, Đầu Tàu Ma on the old loop (boss-train.js); after trains so its levers come first
installVehicles(Server);  // M7: physics vehicles (vehicles.js, vbody.js): Lõi Neo, seats, thrusters, wings, fuel
installSky(Server);       // M7: Đá Dịch Chuyển, Cá Đuối Trời, Bè Cướp, the loot of the sky sites, chapter 4 hooks (sky.js)
installBossStorm(Server); // M7: boss 4, Phượng Bão on Đấu Trường Mây (boss-storm.js)
installM8Guns(Server);    // M8: guns, attachments, reloads, rockets, guided missiles, bombs, blasts (m8-guns.js); wraps handle and tick
