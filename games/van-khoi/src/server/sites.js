// Generator v6 sites on the server (M5): the capital Kinh Thành Gió Lộng is a safe zone (no hostile spawns inside its
// wall), a trading stop with its own trader (story.js stands one per allTowns() entry) and a named Đá Dẫn Đường; chests in
// the ruins and arenas are filled from their own tables; the mob system can read the spawn hooks (Rối Gỉ round Xưởng
// Cũ) from siteSpawns(). Everything here wraps existing methods, so mobs.js, npcs.js and quests.js stay untouched.
import { genFor } from '../shared/gen.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { FAUNA } from '../shared/data/fauna.js?v=20261223a';
import { rollGear } from '../shared/inventory.js?v=20261223a';
import { OVERWORLD } from '../shared/dimensions.js?v=20261223a';

const LOOT = {
  ruin_watchtower: { items: [['iron_ingot', 1, 3, 0.6], ['copper_ingot', 1, 3, 0.5], ['torch', 3, 8, 0.6], ['coal', 2, 6, 0.5], ['apple', 1, 3, 0.4], ['paper', 1, 3, 0.3], ['bone', 1, 3, 0.3], ['travel_charm', 1, 1, 0.15]], gear: [0.35, 2, 1] },
  old_factory: { items: [['iron_ingot', 2, 5, 0.7], ['copper_ingot', 2, 4, 0.6], ['brass_ingot', 1, 2, 0.4], ['coal', 4, 10, 0.7], ['shaft_x', 2, 6, 0.5], ['cog_small_x', 1, 3, 0.4], ['cog_large_x', 1, 1, 0.25], ['gearbox', 1, 1, 0.2], ['planks', 4, 12, 0.4]], gear: [0.2, 2, 1] },
  old_mine: { items: [['iron_ingot', 1, 4, 0.6], ['coal', 4, 12, 0.8], ['torch', 4, 10, 0.7], ['copper_ingot', 1, 3, 0.5], ['silver_dust', 1, 3, 0.25], ['rail_x', 4, 12, 0.5]], gear: [0.3, 2, 1] },
  stepped_shrine: { items: [['jade_gem', 1, 2, 0.35], ['paper', 1, 4, 0.5], ['travel_charm', 1, 1, 0.3], ['rice_bowl', 1, 2, 0.4]], gear: [0.25, 1, 0.5] },
};

export function installSites(Server) {
  const P = Server.prototype;
  const gen = S => genFor(S.world.genVersion);
  const cityZone = S => (S.genZones ? S.genZones() : []).find(q => q.kind === 'city') || null;

  // ---- safe zone: hostile creatures never spawn inside the capital's wall --------------------------------------------
  P.safeAt = function (x, z, dim = OVERWORLD) { const g = gen(this); return dim === OVERWORLD && g.safeAt ? !!g.safeAt(this.world.seed, x, z) : false; };
  const spawnAround = P.spawnAround;
  P.spawnAround = function (c) {
    const p = c && c.player; if (!p || !cityZone(this)) return spawnAround.call(this, c);
    const own = Object.prototype.hasOwnProperty.call(this, 'spawnMob'), sm = this.spawnMob;
    this.spawnMob = function (sp, dim, x, y, z, opt) { if (FAUNA[sp] && FAUNA[sp].hostile === 2 && this.safeAt(x, z, dim)) { this.safeBlocked = (this.safeBlocked || 0) + 1; return null; } return sm.call(this, sp, dim, x, y, z, opt); };
    try { return spawnAround.call(this, c); } finally { if (own) this.spawnMob = sm; else delete this.spawnMob; }
  };

  // ---- the capital as a trading stop (traders, quest board via story.js / quests.js) -------------------------------------
  const allTowns = P.allTowns;
  P.allTowns = function () {
    const out = allTowns ? allTowns.call(this) : [], z = cityZone(this); if (!z) return out;
    const s = gen(this).sites(this.world.seed).find(q => q.kind === 'city'), pl = s && s.plan.places.plaza;
    if (pl && !out.some(t => t.id === z.id)) out.push({ id: z.id, name: z.name, nation: z.nation, pos: [pl[0] + 0.5, pl[1], pl[2] + 0.5], fields: 0, city: true });
    return out;
  };
  const stoneName = P.stoneName;
  P.stoneName = function (dim, x, z) { const c = cityZone(this); if (c && dim === OVERWORLD && Math.abs(x - c.x) < 110 && Math.abs(z - c.z) < 110) return c.name; return stoneName.call(this, dim, x, z); };
  // NPC hooks of the capital: its houses and workplaces (kind, name, door, box) and named places (plaza, market, palace,
  // temple, lake, gates, stall counters) for a resident simulation to use
  P.cityHooks = function () { const s = gen(this).sites(this.world.seed).find(q => q.kind === 'city'); return s ? { id: s.id, name: s.name, buildings: s.plan.buildings, places: s.plan.places, traders: s.plan.traders } : null; };   // world coordinates
  // spawn hooks for the mob system: [{ mob, x, y, z, r, max, site }]
  P.siteSpawns = function () { const g = gen(this); return g.spawnSites ? g.spawnSites(this.world.seed) : []; };

  // ---- chests in ruins and arenas --------------------------------------------------------------------------------
  const structureLoot = P.structureLoot;
  P.structureLoot = async function (key, b) {
    const [dim, xyz] = key.split('/'), [x, y, z] = xyz.split(',').map(Number);
    const site = dim === OVERWORLD && (this.genZones ? this.genZones() : []).find(q => { const R = q.kind === 'old_mine' ? 100 : 72; return LOOT[q.kind] && Math.abs(x - q.x) <= R && Math.abs(z - q.z) <= R; });
    if (!site) return structureLoot.call(this, key, b);
    let h = (x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ this.world.seed) >>> 0; const r = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296);
    const T = LOOT[site.kind]; let i = 0;
    for (const [k, a, bb, ch] of T.items) if (ITEM[k] !== undefined && r() < ch) { b.slots[(i * 7 + 3) % 30] = { id: ITEM[k], n: a + Math.floor(r() * (bb - a + 1)) }; i++; }
    const [gch, tier, rar] = T.gear, gear = ITEMS.filter(it => it && it.gear && it.gear.tier <= tier);
    if (gear.length && r() < gch) { const it = gear[Math.floor(r() * gear.length)]; b.slots[(i++ * 7 + 3) % 30] = { id: it.id, n: 1, d: rollGear(r, rar) }; }
    b.site = site.kind;
  };
}
