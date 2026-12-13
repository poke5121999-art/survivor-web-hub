// Villagers (M5-B): people with a name, a job, a home, a workplace and a day, living in the starter village and the
// Xích Thạch towns. Three layers:
//   life   (npcLife)   a town's census, one game day per step: age, wed, birth, death, children grow up into a job,
//                      new families move into free houses, service roles always have someone. Pure data, cheap, run
//                      lazily for any elapsed time (a town nobody visits still ages) and testable at 1000x.
//   nav    (buildNav)  a walkable surface of the town taken from the real blocks (floors, stairs, terraces), A* over it
//                      with a per-tick budget and waypoint smoothing.
//   sim    (tickNpcs)  only while a player is near: each villager follows dayPlan() (sleep, work, eat, gather, home) by
//                      walking real paths; if a villager cannot get there in time it is placed there (never stuck).
// NPCs are not creatures: they are not in this.mobs, nothing damages them (damageNpc returns 0) and attack/skill code
// that looks up this.mobs by id never finds them. Exports on the server: npcsNear(pos, r), townOf(pos), onTalk.
import { SOLID, KIND, BOXES, PROP, ID, LEAVES } from '../shared/blocks.js?v=20261213b';
import { genFor } from '../shared/gen.js?v=20261213b';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261213b';
import { OVERWORLD } from '../shared/dimensions.js?v=20261213b';
import { weatherAt } from '../shared/weather.js?v=20261213b';
import { hash2 } from '../shared/hash.js?v=20261213b';
import { festivalDay, FESTIVAL_FROM, FESTIVAL_TO } from '../shared/data/story.js?v=20261213b';
import { JOBS, CULTURE_JOBS, CULTURE, ADULT_AGE, YEAR_DAYS, makeName, dayPlan, periodOf, SAY, SAY_PERIOD, SAY_RAIN, SAY_CHILD, SAY_ELDER, SAY_FAMILY, ALARM_MS, moodOf, moodLines } from '../shared/data/npcs.js?v=20261213b';

const ACTIVE_R = 110, VIEW = 72, MAXL = 4, WALK = 1.45, RUN = 2.3;
const FURN = new Set([...Array(1024).keys()].filter(i => PROP[i] || i === ID.bed || i === ID.chest || i === ID.crafting_table || i === ID.furnace || i === ID.barometer || i === ID.da_dan_duong || i === ID.glowshroom));
const maxY1 = id => (BOXES[id] ? Math.max(...BOXES[id].map(b => b[4])) : 16);
const LOW = id => KIND[id] === 4 && maxY1(id) <= 2;
const PASS = id => !SOLID[id] || LOW(id);
const WIDE = id => !BOXES[id] || BOXES[id].some(b => (b[3] - b[0]) * (b[5] - b[2]) >= 128);
const topAt = id => { const bx = BOXES[id]; if (!bx) return 16; let t = 0; for (const b of bx) if (b[0] < 8 && b[3] > 8 && b[2] < 8 && b[5] > 8) t = Math.max(t, b[4]); return t || 8; };   // top at the cell centre, 1/16

// seeded stream per town: a uint32 in town.rs advanced by mulberry32
function trnd(t) { let a = (t.rs = (t.rs + 0x6d2b79f5) >>> 0); a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
const pick = (t, a) => a[Math.floor(trnd(t) * a.length)];

export function installNpcs(Server) {
  const P = Server.prototype;
  const DAY_MS = 24 * 60 * 1000;

  // ---------------------------------------------------------------------------------------------------------------
  // towns from the generator's sites
  // ---------------------------------------------------------------------------------------------------------------
  function jobOfBuilding(m) {
    const n = m.name || '';
    if (m.kind === 'shop') return /Vải|Thảm/.test(n) ? 'weaver' : 'trader';
    if (m.kind === 'workshop') return /Gốm/.test(n) ? 'potter' : 'smith';
    if (m.kind === 'inn') return 'cook';
    if (m.kind === 'hall') return 'scholar';
    return null;
  }
  async function finishTown(S, t, sn) {
    const id = t.id;
    // service roles: one per workplace building, two guards, fields and the other places by size
      const req = {}; for (const w of t.works) req[w.job] = (req[w.job] || 0) + 1;
      req.guard = 2; req.farmer = t.kind === 'city' ? 2 : Math.max(3, Math.ceil(t.homes.length / 4)); req.fisher = 1; req.builder = 1; if (t.nation === 'xich_thach') req.miner = 1;
      t.required = req;
      t.cap = t.homes.reduce((a, h) => a + h.cap, 0); t.n0 = Math.round(t.cap * (t.kind === 'city' ? 0.55 : 0.65));
      const key = `${S.worldId}/${t.dim}/${id}`, rec = await S.store.get('towns', key);
      if (rec && rec.v === 1) Object.assign(t, rec); else { t.v = 1; t.t = S.days(); t.rs = hash2(S.world.seed | 0, id.length * 31 + sn, 77) >>> 0; t.nextId = 1; t.residents = []; t.houses = t.homes.map(() => ({ occ: [], waves: 0 })); t.stats = { born: 0, died: 0, wed: 0, moved: 0 }; t.events = []; seedTown(S, t); }
      t.key = key; t.rt = null; t.nav = null; t.dirty = true;
    S.towns.set(id, t);
    for (const n of t.residents) S.npcById.set(n.id, n);
  }
  P.npcsInit = async function () {
    this.towns = new Map(); this.npcById = new Map(); this.npcPaths = 0; this.npcStat = { paths: 0, fails: 0, teleports: 0 };
    const ver = this.world.genVersion || 2, sites = genFor(ver).sites(this.world.seed);
    for (const s of sites) {
      if (s.kind !== 'village' && s.kind !== 'town') continue;
      const id = s.kind === 'village' ? 'village' : 'town' + s.n, b = s.b, W = ([x, y, z]) => [x + s.x, y + s.y, z + s.z];
      const cx = s.x + (b.w >> 1), cz = s.z + (b.d >> 1), gy = s.y + b.ground + 1;
      const t = { id, kind: s.kind, nation: s.kind === 'village' ? 'dai_phong' : 'xich_thach', dim: OVERWORLD, center: [cx, cz], gy, r: s.kind === 'village' ? 74 : 62, box: [s.x, s.z, s.x + b.w - 1, s.z + b.d - 1], yr: [s.y, s.y + Math.min(b.h, 40)], homes: [], works: [], places: {} };
      for (const m of b.meta.buildings || []) {
        const door = W(m.door), box = [...W(m.box.slice(0, 3)), ...W(m.box.slice(3))];
        if (m.kind === 'house' || m.kind === 'bighouse') t.homes.push({ kind: m.kind, name: m.name || 'Nhà', door, box, cap: m.kind === 'bighouse' ? 6 : 4, beds: [] });
        const job = jobOfBuilding(m); if (job) t.works.push({ job, name: m.name, door, box });
      }
      if (b.meta.places) for (const [k, v] of Object.entries(b.meta.places)) t.places[k] = Array.isArray(v[0]) ? v.map(W) : W(v);
      else t.places = { plaza: [cx + 6, gy, cz + 6], fields: [cx + 44, gy, cz + 44], pond: [cx + 44, gy, cz + 30], gate: [cx, gy, cz + 62], yard: [cx - 24, gy, cz + 14], quarry: [cx, gy, cz + 62], gates: [[cx, gy, cz + 62], [cx, gy, cz - 62], [cx + 62, gy, cz], [cx - 62, gy, cz]] };
      await finishTown(this, t, s.n | 0);
    }
    const H = this.cityHooks && this.cityHooks(), cz = (this.genZones ? this.genZones() : []).find(q => q.kind === 'city');   // the capital: its houses and workplaces come from the city plan
    if (H && cz && H.places && H.places.plaza) {
      const pl = H.places, g = pl.gates || [], gy = pl.plaza[1], R = 112;
      const t = { id: H.id, kind: 'city', nation: cz.nation || 'dai_phong', dim: OVERWORLD, center: [cz.x, cz.z], gy, r: 118, box: [cz.x - R, cz.z - R, cz.x + R, cz.z + R], yr: [cz.h - 5, cz.h + 35], homes: [], works: [], places: {} };
      for (const m of H.buildings) {
        if (m.kind === 'house' || m.kind === 'bighouse') t.homes.push({ kind: m.kind, name: m.name || 'Nhà', door: m.door.slice(), box: m.box.slice(), cap: m.kind === 'bighouse' ? 6 : 4, beds: [] });
        const job = jobOfBuilding(m); if (job) t.works.push({ job, name: m.name, door: m.door.slice(), box: m.box.slice() });
      }
      t.places = { plaza: pl.plaza, market: pl.market, marketSouth: pl.marketSouth, fields: pl.marketSouth, pond: pl.lake, yard: pl.market, gate: g[1] || pl.plaza, quarry: g[0] || pl.plaza, gates: g };
      t.gather = [pl.plaza, pl.market, pl.marketSouth, pl.plaza];   // by day the crowd spreads over the square and the two market streets
      await finishTown(this, t, 0);
    }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // life: the census
  // ---------------------------------------------------------------------------------------------------------------
  function newNpc(S, t, o) {
    const sex = o.sex || (trnd(t) < 0.5 ? 'm' : 'f'); let nm = makeName(() => trnd(t), t.nation, sex, o.family);
    for (let k = 0; k < 8 && t.residents.some(r => r.name === nm.name); k++) nm = makeName(() => trnd(t), t.nation, sex, o.family);   // names are unique in a town
    const n = { id: (t.id === 'village' ? 'v' : t.kind === 'city' ? 'c' : t.id[4] + 'x') + t.nextId++, name: nm.name, family: nm.family, sex, age: o.age, job: null, home: o.home ?? -1, partner: null, parents: o.parents || [], children: [], mood: Math.round(trnd(t) * 100) / 100, look: Math.floor(trnd(t) * 65536), lastBirth: -99 };
    t.residents.push(n); S.npcById.set(n.id, n); return n;
  }
  const live = (t, id) => t.residents.find(n => n.id === id);
  const occ = (t, h) => t.residents.filter(n => n.home === h).length;
  function moveIn(t, n, h) {
    if (n.home >= 0) leaveHouse(t, n);
    n.home = h; const H = t.houses[h]; if (!H.occ.length) H.waves++; H.occ.push(n.id); t.dirty = true;
  }
  function leaveHouse(t, n) { if (n.home < 0) return; const H = t.houses[n.home]; H.occ = H.occ.filter(i => i !== n.id); n.home = -1; }
  const freeHouse = (t, need = 1, wantEmpty = true) => {
    const hs = t.homes.map((h, i) => [i, occ(t, i)]).filter(([i, o]) => t.homes[i].cap - o >= need);
    const empty = hs.filter(([, o]) => o === 0); const pool = wantEmpty && empty.length ? empty : hs;
    return pool.length ? pool[Math.floor(trnd(t) * pool.length)][0] : -1;
  };
  function seedTown(S, t) {
    const order = t.homes.map((_, i) => i).sort(() => trnd(t) - 0.5);
    for (const h of order) {
      if (t.residents.length >= t.n0) break;
      const kind = trnd(t), cap = t.homes[h].cap;
      const fam = makeName(() => trnd(t), t.nation, 'm').family;
      const members = [];
      if (kind < 0.62) { // couple with children
        const a = 20 + Math.floor(trnd(t) * 28), m = newNpc(S, t, { sex: 'm', age: a, family: fam, home: -1 }), w = newNpc(S, t, { sex: 'f', age: Math.max(17, a - 4 + Math.floor(trnd(t) * 5)), home: -1 });
        m.partner = w.id; w.partner = m.id; members.push(m, w);
        const k = Math.min(cap - 2, Math.floor(trnd(t) * 3.4));
        for (let i = 0; i < k; i++) { const c = newNpc(S, t, { age: Math.floor(trnd(t) * Math.min(26, Math.max(2, a - 17))), family: fam, parents: [m.id, w.id] }); m.children.push(c.id); w.children.push(c.id); members.push(c); }
      } else if (kind < 0.78) members.push(newNpc(S, t, { age: 19 + Math.floor(trnd(t) * 14), family: fam }));
      else if (kind < 0.92) { const m = newNpc(S, t, { sex: 'm', age: 58 + Math.floor(trnd(t) * 20), family: fam }), w = newNpc(S, t, { sex: 'f', age: 55 + Math.floor(trnd(t) * 20) }); m.partner = w.id; w.partner = m.id; members.push(m, w); }
      else { const m = newNpc(S, t, { sex: 'm', age: 18 + Math.floor(trnd(t) * 6), family: fam }), w = newNpc(S, t, { sex: 'f', age: 17 + Math.floor(trnd(t) * 6) }); m.partner = w.id; w.partner = m.id; members.push(m, w); }
      for (const n of members) { n.home = -1; moveIn(t, n, h); n.lastBirth = -99; if (n.age >= ADULT_AGE) n.job = null; }
    }
    assignAllJobs(t);
  }
  const counts = t => { const c = {}; for (const n of t.residents) if (n.job) c[n.job] = (c[n.job] || 0) + 1; return c; };
  function deficit(t) { const c = counts(t), out = []; for (const [j, k] of Object.entries(t.required)) if ((c[j] || 0) < k) out.push([j, k - (c[j] || 0)]); return out.sort((a, b) => b[1] - a[1]); }
  function assignJob(t, n) {
    const d = deficit(t), par = n.parents.map(i => live(t, i)).filter(Boolean).map(p => p.job);
    const inherit = d.find(([j]) => par.includes(j));
    n.job = inherit ? inherit[0] : d.length ? d[0][0] : pick(t, CULTURE_JOBS[t.nation].filter(j => !['guard', 'miner', 'fisher'].includes(j) || trnd(t) < 0.3));
    // a workplace for building jobs: the building with the fewest workers of this job; spots by place otherwise
    t.dirty = true;
  }
  function assignAllJobs(t) { for (const n of t.residents.filter(r => r.age >= ADULT_AGE && !r.job).sort(() => trnd(t) - 0.5)) assignJob(t, n); }
  function fillRoles(t, S) {   // vai dịch vụ không bao giờ trống: người kế nhận ngay, không có thì gọi người từ thị trấn khác (ở đây: đến ngay, 1 ngày)
    for (const [j, k] of deficit(t)) for (let i = 0; i < k; i++) {
      const surplus = t.residents.filter(n => n.age >= ADULT_AGE && n.age < 64 && n.job && (counts(t)[n.job] > (t.required[n.job] || 0)) && n.job !== j);
      const apprentices = t.residents.filter(n => n.age >= ADULT_AGE && n.age < 24 && n.job && counts(t)[n.job] > 1 && n.job !== j);
      const cand = surplus[0] || apprentices[0];
      if (cand) { cand.job = j; t.dirty = true; }
      else { const h = freeHouse(t, 1); const n = newNpc(S, t, { age: 20 + Math.floor(trnd(t) * 15) }); n.job = j; if (h >= 0) moveIn(t, n, h); else n.home = -1; t.stats.moved++; ev(t, `${n.name} đến làm ${JOBS[j].vi}`); }
    }
  }
  const ev = (t, text) => { t.events.push(text); if (t.events.length > 24) t.events.shift(); t.dirty = true; };
  const hazard = a => { const y = a < 5 ? 0.012 : a < 50 ? 0.003 : a < 60 ? 0.014 : Math.min(0.95, 0.03 * Math.exp((a - 60) / 8.5)); return 1 - Math.pow(1 - y, 1 / YEAR_DAYS); };
  const kin = (a, b) => a.parents.some(p => b.parents.includes(p)) || a.parents.includes(b.id) || b.parents.includes(a.id);
  P.npcLife = function (t, days) {
    for (let d = 0; d < days; d++) {
      // ages and deaths
      for (const n of [...t.residents]) {
        n.age += 1 / YEAR_DAYS;
        if (trnd(t) < hazard(n.age)) {
          if (n.partner) { const p = live(t, n.partner); if (p) p.partner = null; }
          for (const c of n.children) { const k = live(t, c); if (k) k.parents = k.parents.filter(i => i !== n.id); }
          leaveHouse(t, n); t.residents = t.residents.filter(r => r !== n); this.npcById.delete(n.id); t.stats.died++; ev(t, `${n.name} qua đời ở tuổi ${Math.floor(n.age)}`);
        }
      }
      for (const n of t.residents) if (n.age >= ADULT_AGE && !n.job) { assignJob(t, n); ev(t, `${n.name} nhận nghề ${JOBS[n.job].vi}`); }
      // marriage
      const men = t.residents.filter(n => n.sex === 'm' && !n.partner && n.age >= 18 && n.age < 46), women = t.residents.filter(n => n.sex === 'f' && !n.partner && n.age >= 18 && n.age < 42);
      for (const w of women) {
        if (trnd(t) > 0.03) continue;
        const m = men.filter(x => !x.partner && !kin(x, w))[0]; if (!m) continue;
        let h = -1;
        if (m.home >= 0 && t.homes[m.home].cap - occ(t, m.home) >= 1 && occ(t, m.home) === 1 && trnd(t) < 0.5) h = m.home;       // the man's own house (he lived alone)
        else if (w.home >= 0 && occ(t, w.home) === 1 && trnd(t) < 0.5) h = w.home;
        if (h < 0) h = freeHouse(t, 2); if (h < 0 && m.home >= 0 && occ(t, m.home) < t.homes[m.home].cap) h = m.home;
        if (h < 0) continue;
        m.partner = w.id; w.partner = m.id; moveIn(t, m, h); moveIn(t, w, h); t.stats.wed++; ev(t, `${m.name} và ${w.name} thành vợ chồng`);
      }
      // births, while the house has room and the town is not full
      const popNow = t.residents.length;
      if (popNow < t.cap * 0.95) for (const w of t.residents) {
        if (w.sex !== 'f' || !w.partner || w.age < 17 || w.age > 40 || w.home < 0) continue;
        const m = live(t, w.partner); if (!m || w.children.filter(c => live(t, c)).length >= 4 || (t.t - w.lastBirth) < 1.2 * YEAR_DAYS) continue;
        if (occ(t, w.home) >= t.homes[w.home].cap || trnd(t) > 0.04 * (1.5 - popNow / t.cap)) continue;
        const c = newNpc(this, t, { age: 0, family: m.family, parents: [m.id, w.id], home: -1 }); moveIn(t, c, w.home); m.children.push(c.id); w.children.push(c.id); w.lastBirth = t.t; t.stats.born++; ev(t, `${w.name} sinh con: ${c.name}`);
      }
      // grown children of a full or crowded house move out when they marry (handled above); newcomers fill free houses
      const low = t.n0 * 0.85;
      if (t.residents.length < low && trnd(t) < 0.3) {
        const h = freeHouse(t, 2) >= 0 && trnd(t) < 0.5 ? freeHouse(t, 2) : freeHouse(t, 1);
        if (h >= 0) { const fam = makeName(() => trnd(t), t.nation, 'm').family, a = 20 + Math.floor(trnd(t) * 15);
          const m = newNpc(this, t, { sex: 'm', age: a, family: fam }); moveIn(t, m, h); assignJob(t, m);
          if (t.homes[h].cap - occ(t, h) >= 1 && trnd(t) < 0.6) { const w = newNpc(this, t, { sex: 'f', age: a - 2 }); m.partner = w.id; w.partner = m.id; moveIn(t, w, h); assignJob(t, w); }
          t.stats.moved++; ev(t, `gia đình ${fam} dọn đến ở`); }
      }
      // a young single now and then comes to settle where a house stands empty (they meet the locals, marry, stay)
      if (t.residents.length < t.n0 * 1.15 && trnd(t) < 0.03) {
        const h = freeHouse(t, 1);
        if (h >= 0) { const a = newNpc(this, t, { age: 18 + Math.floor(trnd(t) * 12) }); moveIn(t, a, h); assignJob(t, a); t.stats.moved++; ev(t, `${a.name} đến sống ở làng`); }
      }
      if (t.residents.length > t.n0 * 1.45 && trnd(t) < 0.2) { const lv = t.residents.filter(n => n.age >= 20 && n.age < 50 && !n.children.length)[0]; if (lv) { if (lv.partner) { const p = live(t, lv.partner); if (p) p.partner = null; } leaveHouse(t, lv); t.residents = t.residents.filter(r => r !== lv); this.npcById.delete(lv.id); ev(t, `${lv.name} rời làng`); } }
      fillRoles(t, this);
      t.t += 1; t.dirty = true;
    }
    for (const n of t.residents) if (!Number.isFinite(n.age)) n.age = 20;   // a NaN in a census would spread; never allowed
  };

  // ---------------------------------------------------------------------------------------------------------------
  // nav: walkable surface from the real blocks
  // ---------------------------------------------------------------------------------------------------------------
  P.buildNav = async function (t) {
    const [x0, z0, x1, z1] = t.box, W = x1 - x0 + 1, D = z1 - z0 + 1, [y0, y1] = t.yr;
    const cols = new Map();
    for (let cz = Math.floor(z0 / CW); cz <= Math.floor(z1 / CW); cz++) for (let cx = Math.floor(x0 / CW); cx <= Math.floor(x1 / CW); cx++) { cols.set(cx + ',' + cz, (await this.column(t.dim, cx, cz)).data.slice()); if (cols.size % 6 === 0) await new Promise(r => setTimeout(r, 0)); }   // a copy: the column cache may evict; yield now and then so the tick keeps running
    const blk = (x, y, z) => { if (y < 0) return ID.bedrock; if (y >= CH) return 0; const cx = Math.floor(x / CW), cz = Math.floor(z / CW), c = cols.get(cx + ',' + cz); return c ? c[idx(x - cx * CW, y, z - cz * CW)] : ID.stone; };
    const lv = new Int16Array(W * D * MAXL), nl = new Uint8Array(W * D);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const ci = (z - z0) * W + (x - x0); let k = 0;
      for (let y = y0; y < y1 && k < MAXL; y++) {
        const a = blk(x, y, z), up = blk(x, y + 1, z);
        if (!PASS(a) || !PASS(up) || KIND[a] === 2 || KIND[up] === 2) continue;
        let h16;
        if (SOLID[a] && LOW(a)) h16 = y * 16 + maxY1(a);
        else { const s = blk(x, y - 1, z); if (!SOLID[s] || LOW(s) || FURN.has(s) || !WIDE(s) || LEAVES[s] || KIND[s] === 2) continue; h16 = (y - 1) * 16 + topAt(s); }
        lv[ci * MAXL + k++] = h16 + 1;   // 0 means none
      }
      nl[ci] = k;
    }
    // beds in each house, for sleeping
    for (const h of t.homes) { h.beds = []; const [bx0, by0, bz0, bx1, by1, bz1] = h.box; for (let y = Math.max(by0, h.door[1] - 1); y <= Math.min(by1, h.door[1] + 12); y++) for (let z = bz0; z <= bz1; z++) for (let x = bx0; x <= bx1; x++) if (blk(x, y, z) === ID.bed) h.beds.push([x, y, z]); }
    t.nav = { x0, z0, W, D, lv, nl, g: new Float32Array(W * D * MAXL), stamp: new Uint32Array(W * D * MAXL), from: new Int32Array(W * D * MAXL), cur: 1, tcache: new Map() };
  };
  const nodeXYZ = (N, id) => { const k = id % MAXL, ci = (id - k) / MAXL, x = ci % N.W, z = (ci - x) / N.W; return [N.x0 + x, N.lv[ci * MAXL + k] - 1, N.z0 + z]; };   // y in 1/16
  const nodeAt = (N, x, z, k) => { x -= N.x0; z -= N.z0; return x < 0 || z < 0 || x >= N.W || z >= N.D ? -1 : (z * N.W + x) * MAXL + k; };
  // nearest node to world (x, feet y in blocks, z): within r cells, level within yTol blocks
  function snap(N, x, y, z, r = 4, yTol = 1.2, exclude) {
    let best = -1, bd = 1e9; const xi = Math.floor(x), zi = Math.floor(z);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const gx = xi + dx - N.x0, gz = zi + dz - N.z0; if (gx < 0 || gz < 0 || gx >= N.W || gz >= N.D) continue;
      const ci = gz * N.W + gx;
      for (let k = 0; k < N.nl[ci]; k++) { const h = (N.lv[ci * MAXL + k] - 1) / 16, dy = Math.abs(h - y); if (dy > yTol) continue; const d = dx * dx + dz * dz + dy * dy * 4; if (d < bd && (!exclude || !exclude.has(ci * MAXL + k))) { bd = d; best = ci * MAXL + k; } }
    }
    return best;
  }
  // A* over nodes: 4 neighbours, step up <= 1.05 blocks, drop <= 3; budget in expansions. Returns node ids or null.
  function astar(N, a, b, budget = 9000) {
    if (a < 0 || b < 0) return null; if (a === b) return [a];
    const [bx, , bz] = nodeXYZ(N, b); N.cur++; const open = [[0, a]], g = N.g, st = N.stamp, from = N.from, cur = N.cur; g[a] = 0; st[a] = cur; from[a] = -1;
    let n = 0;
    const push = e => { open.push(e); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= e[0]) break; open[i] = open[p]; i = p; } open[i] = e; };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= last[0]) break; open[i] = open[c]; i = c; } open[i] = last; } return top; };
    while (open.length && n++ < budget) {
      const [, id] = pop(); if (id === b) { const path = []; for (let i = b; i >= 0; i = from[i]) path.push(i); return path.reverse(); }
      const k = id % MAXL, ci = (id - k) / MAXL, x = ci % N.W, z = (ci - x) / N.W, h = N.lv[id] - 1;
      for (let d = 0; d < 4; d++) {
        const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), nz = z + (d === 2 ? 1 : d === 3 ? -1 : 0); if (nx < 0 || nz < 0 || nx >= N.W || nz >= N.D) continue;
        const nci = nz * N.W + nx;
        for (let j = 0; j < N.nl[nci]; j++) {
          const nid = nci * MAXL + j, dh = (N.lv[nid] - 1) - h; if (dh > 17 || dh < -48) continue;
          const ng = g[id] + 1 + (dh > 9 ? 1.5 : 0) + (dh < -16 ? 1 : 0);
          if (st[nid] === cur && g[nid] <= ng) continue; st[nid] = cur; g[nid] = ng; from[nid] = id;
          push([ng + Math.abs(N.x0 + nx - bx) + Math.abs(N.z0 + nz - bz), nid]);
        }
      }
    }
    return null;
  }
  function smooth(N, path) {   // drop waypoints a straight, level walk can skip
    if (path.length < 3) return path; const out = [path[0]]; let i = 0;
    while (i < path.length - 1) {
      let j = Math.min(path.length - 1, i + 10); for (; j > i + 1; j--) if (clear(N, path[i], path[j])) break;
      out.push(path[j]); i = j;
    }
    return out;
  }
  function clear(N, a, b) {
    const [ax, ah, az] = nodeXYZ(N, a), [bx, bh, bz] = nodeXYZ(N, b); if (Math.abs(ah - bh) > 8) return false;
    const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 2;
    for (let s = 1; s < n; s++) {
      const x = Math.floor(ax + (bx - ax) * s / n), z = Math.floor(az + (bz - az) * s / n), gx = x - N.x0, gz = z - N.z0; let ok = false;
      if (gx >= 0 && gz >= 0 && gx < N.W && gz < N.D) { const ci = gz * N.W + gx; for (let k = 0; k < N.nl[ci]; k++) if (Math.abs(N.lv[ci * MAXL + k] - 1 - ah) <= 8) ok = true; }
      if (!ok) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // where things are: targets by purpose
  // ---------------------------------------------------------------------------------------------------------------
  function workOf(t, n) {   // the workplace record of an NPC with a building job (the n-th worker takes the n-th building)
    const ws = t.works.filter(w => w.job === n.job); if (!ws.length) return null;
    const mates = t.residents.filter(r => r.job === n.job).map(r => r.id).sort(), i = Math.max(0, mates.indexOf(n.id)); return ws[i % ws.length];
  }
  function insideOf(N, door, box, jit, hall) {   // a node a few steps inside a building from its door (a hall: deeper, and on its raised floor)
    const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2, dx = cx - door[0], dz = cz - door[2], L = Math.hypot(dx, dz) || 1, step = hall ? 7 + (jit % 5) : 3 + (jit % 4);
    const at = (dy, tol) => snap(N, door[0] + 0.5 + dx / L * step + ((jit >> 2) % 3 - 1), door[1] + dy, door[2] + 0.5 + dz / L * step + ((jit >> 4) % 3 - 1), hall ? 5 : 4, tol);
    let b = at(0, 1.1); if (b < 0 && hall) b = at(2, 1.1); if (b < 0) b = at(0, 1.6);
    return b;
  }
  function target(t, n, kind) {
    const N = t.nav, key = n.id + kind + (n.home | 0) + n.job; let node = N.tcache.get(key); if (node !== undefined) return node;
    const jit = n.look, pl = t.places, used = (N.used ||= new Set()); let b = -1;   // used: spots already given to someone, so a crowd spreads out instead of standing on one cell
    if (kind === 'home' || kind === 'sleep') {
      const h = t.homes[n.home]; if (h) {
        if (kind === 'sleep' && h.beds.length) { const mates = t.residents.filter(r => r.home === n.home).map(r => r.id).sort(), bed = h.beds[mates.indexOf(n.id) % h.beds.length]; b = snap(N, bed[0] + 0.5, bed[1], bed[2] + 0.5, 2, 1.5); N.tcache.set(key + 'b', bed); }
        if (b < 0) b = insideOf(N, h.door, h.box, jit);
      }
    } else if (kind === 'work') {
      const w = n.job && JOBS[n.job].place === 'building' ? workOf(t, n) : null;
      if (w) b = insideOf(N, w.door, w.box, jit, w.job === 'scholar');
      else if (n.job) { const p = pl[JOBS[n.job].place === 'building' ? 'plaza' : JOBS[n.job].place] || pl.plaza; b = snap(N, p[0] + ((jit % 5) - 2), p[1], p[2] + (((jit >> 3) % 5) - 2), 6, 1.5, used); }
    } else if (kind === 'school') { const w = t.works.find(x => x.job === 'scholar'); if (w) b = insideOf(N, w.door, w.box, jit, true); }
    else { const p = t.gather ? t.gather[(jit >> 5) % t.gather.length] : pl.plaza, a = (jit % 360) * Math.PI / 180, r = 2 + (jit >> 8) % (t.gather ? 8 : 5); b = snap(N, p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r, 5, 1.5); }   // gather / eat / play
    if (b < 0) { const p = pl.plaza; b = snap(N, p[0], p[1], p[2], 10, 2); }
    if (b >= 0 && kind !== 'home' && kind !== 'sleep') used.add(b);
    N.tcache.set(key, b); return b;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // sim
  // ---------------------------------------------------------------------------------------------------------------
  const STATE = { idle: 0, walk: 1, work: 2, sleep: 3, sit: 4, talk: 5, run: 6 };
  P.npcHour = function () { return this.npcClock !== undefined && this.npcClock !== null ? this.npcClock : this.time() * 24; };
  function materialize(S, t) {
    t.rt = new Map(); const hour = S.npcHour(), rainy = false;
    for (const n of t.residents) spawnRt(S, t, n, hour, rainy);
  }
  function spawnRt(S, t, n, hour, rainy) {
    const goal = goalOf(S, t, n, hour, rainy), node = target(t, n, goal.kind), p = node >= 0 ? nodeXYZ(t.nav, node) : [t.center[0], t.gy * 16, t.center[1]];
    const r = { pos: [p[0] + 0.5, p[1] / 16, p[2] + 0.5], yaw: (n.look % 628) / 100, path: null, pi: 0, goal: goal.kind, node, st: 'idle', t: 0, stuck: 0, wait: 0, talkUntil: 0, ph: 0, spd: 0 };
    t.rt.set(n.id, r); n.rt = r; return r;
  }
  function goalOf(S, t, n, hour, rainy) {
    const rest = S.npcRest !== undefined ? S.npcRest : Math.floor(S.days()) % 7 === 6, plan = dayPlan(hour, n.age, rest);
    if (plan !== 'sleep' && hour >= FESTIVAL_FROM && hour < FESTIVAL_TO && (S.npcFestival !== undefined ? S.npcFestival : festivalDay(S.days()))) return { kind: 'gather' };   // festival day: everybody on the square
    if (plan === 'work') { const J = JOBS[n.job]; if (!n.job) return { kind: 'gather' }; if (rainy && J.outdoor) return { kind: 'home' }; return { kind: 'work' }; }
    if (plan === 'wake' || plan === 'home') return { kind: 'home' };
    if (plan === 'sleep') return { kind: 'sleep' };
    if (plan === 'school') return { kind: 'school' };
    return { kind: 'gather' };   // eat, gather
  }
  P.tickNpcs = function (dt) {
    if (!this.towns) return;
    this.npcTick = (this.npcTick || 0) + 1; this.npcPaths = 0;
    const day = this.days(), hour = this.npcHour();
    const players = [...this.conns.values()].filter(c => c.player && c.player.dim === OVERWORLD && !c.player.dead);
    for (const t of this.towns.values()) {
      // the census catches up one game day at a time (cap: a year of absence is simulated at once)
      const lag = Math.floor(day - t.t); if (lag >= 1 && !(t.t > day)) this.npcLife(t, Math.min(lag, 8 * 120));
      const near = t.force || players.some(c => Math.hypot(c.player.pos[0] - t.center[0], c.player.pos[2] - t.center[1]) < t.r + ACTIVE_R);
      if (!near) { if (t.rt) { for (const n of t.residents) n.rt = null; t.rt = null; } continue; }
      if (!t.nav) { if (!t.loading) { t.loading = this.buildNav(t).then(() => { t.loading = null; }).catch(e => { t.loading = null; t.navFail = true; this.log('error', 'npc nav: ' + e.message); }); } continue; }
      if (!t.rt) materialize(this, t);
      const rainy = this.npcRain !== undefined ? this.npcRain : weatherAt(this.world.seed, t.center[0], t.center[1], day).rain > 0.45;   // tests pin the weather and the day
      // new people appear, the dead vanish
      for (const n of t.residents) if (!t.rt.has(n.id)) spawnRt(this, t, n, hour, rainy);
      if (t.rt.size !== t.residents.length) for (const id of [...t.rt.keys()]) if (!live(t, id)) t.rt.delete(id);
      for (const n of t.residents) stepNpc(this, t, n, n.rt, dt, hour, rainy, day);
    }
  };
  function stepNpc(S, t, n, r, dt, hour, rainy, day) {
    if (!r) return; const N = t.nav;
    r.t += dt;
    if (r.talkUntil > r.t) { r.st = 'talk'; return; }
    const goal = goalOf(S, t, n, hour, rainy);
    if (goal.kind !== r.goal) { r.goal = goal.kind; r.node = target(t, n, goal.kind); r.path = null; r.arrived = false; r.stuck = 0; r.walkT = 0; r.anchor = r.node >= 0 ? nodeXYZ(t.nav, r.node) : null; r.wait = (n.look % 40) / 20; }   // a little reaction time, so a town does not move as one
    if (r.wait > 0) { r.wait -= dt; r.st = r.arrived ? idleState(r) : 'idle'; return; }
    const here = snap(N, r.pos[0], r.pos[1], r.pos[2], 2, 1.6);
    if (!r.path && !r.arrived) {
      if (r.node < 0 || here < 0) r.arrived = true;
      else if (here === r.node) r.arrived = true;
      else if (S.npcPaths < 3) { S.npcPaths++; const p = astar(N, here, r.node); r.path = p && smooth(N, p); r.pi = 1; S.npcStat.paths++; if (!p) { S.npcStat.fails++; S.npcStat.lastFail = { who: n.name, job: n.job, goal: r.goal, from: nodeXYZ(N, here), to: nodeXYZ(N, r.node) }; r.arrived = true; place(N, r); } }
    }
    if (r.path && !r.arrived) {
      r.walkT = (r.walkT || 0) + dt;
      const wp = nodeXYZ(N, r.path[Math.min(r.pi, r.path.length - 1)]), tx = wp[0] + 0.5, tz = wp[2] + 0.5, ty = wp[1] / 16, dx = tx - r.pos[0], dz = tz - r.pos[2], d = Math.hypot(dx, dz);
      const spd = (n.age < ADULT_AGE ? RUN * 0.75 : WALK) * (goal.kind === 'work' && hour < 8.3 ? 1.25 : 1);
      if (d < 0.18) { r.pi++; if (r.pi >= r.path.length) { r.arrived = true; r.path = null; } }
      else { const stp = Math.min(d, spd * dt); r.pos[0] += dx / d * stp; r.pos[2] += dz / d * stp; let da = Math.atan2(dz, dx) - r.yaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; r.yaw += da * Math.min(1, dt * 8); r.spd = spd; }
      r.pos[1] += (ty - r.pos[1]) * Math.min(1, dt * 8);
      r.st = 'walk';
      if (r.walkT > 150 || !Number.isFinite(r.pos[0])) { S.npcStat.teleports++; place(N, r); r.path = null; r.arrived = true; }   // never stuck: after 2.5 game-minutes of walking, it is simply there
      return;
    }
    // arrived: do the thing
    r.spd = 0; r.st = idleState(r);
    if (goal.kind === 'sleep') { const bed = N.tcache.get(n.id + 'sleep' + (n.home | 0) + n.job + 'b'); if (bed) { r.pos[0] = bed[0] + 0.5; r.pos[2] = bed[2] + 0.5; r.pos[1] = bed[1] + 9 / 16; } r.st = 'sleep'; }
    else if (goal.kind === 'work') { r.st = 'work'; if (((r.t * 0.37 + n.look) % 17) < dt * 0.37 && JOBS[n.job] && JOBS[n.job].outdoor) { r.arrived = false; r.node = wander(N, r, n, 2); r.path = null; } }
    else if (goal.kind === 'gather' && ((r.t * 0.31 + n.look) % 29) < dt * 0.31) { r.arrived = false; r.node = wander(N, r, n, 4); r.path = null; }
    if (r.st === 'walk') r.st = 'idle';
  }
  // a short walk around where the goal put the villager (never drifting: always relative to the anchor)
  function wander(N, r, n, rad) { const a = r.anchor; if (!a) return r.node; r.wn = ((r.wn || 0) + 1) | 0; const h = hash2(n.look, r.wn, 5); return snap(N, a[0] + 0.5 + (h % (2 * rad + 1)) - rad, a[1] / 16, a[2] + 0.5 + ((h >> 8) % (2 * rad + 1)) - rad, 3, 1.2); }
  const idleState = r => (r.goal === 'work' ? 'work' : r.goal === 'sleep' ? 'sleep' : r.goal === 'gather' || r.goal === 'school' ? 'sit' : 'idle');
  function place(N, r) { if (r.node >= 0) { const p = nodeXYZ(N, r.node); r.pos[0] = p[0] + 0.5; r.pos[2] = p[2] + 0.5; r.pos[1] = p[1] / 16; } }

  // ---------------------------------------------------------------------------------------------------------------
  // messages, talk, exports
  // ---------------------------------------------------------------------------------------------------------------
  P.sendNpcs = function () {
    if (!this.towns) return; this.npcSend = (this.npcSend || 0) + 1; const withInfo = this.npcSend % 20 === 1;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || p.dim !== OVERWORLD) continue; const list = [], info = [];
      for (const t of this.towns.values()) { if (!t.rt) continue; if (Math.hypot(p.pos[0] - t.center[0], p.pos[2] - t.center[1]) > t.r + VIEW) continue;
        for (const n of t.residents) { const r = n.rt; if (!r || Math.hypot(r.pos[0] - p.pos[0], r.pos[2] - p.pos[2]) > VIEW) continue;
          list.push([n.id, +r.pos[0].toFixed(2), +r.pos[1].toFixed(2), +r.pos[2].toFixed(2), +r.yaw.toFixed(2), STATE[r.st] ?? 0, +r.spd.toFixed(2)]);
          if (withInfo || !(c.npcSeen ||= new Set()).has(n.id)) { c.npcSeen ||= new Set(); c.npcSeen.add(n.id); info.push([n.id, n.name, n.job, +n.age.toFixed(1), n.sex, n.look, t.nation]); } } }
      if (this.storyEntries) this.storyEntries(c, list, info, withInfo);   // M5-B2: the standing story NPCs
      if (list.length || c.hadNpcs) { c.send({ t: 'npcs', list, info }); c.hadNpcs = list.length > 0; }
    }
  };
  P.npcsNear = function (pos, r = 20, dim = OVERWORLD) {
    const out = []; if (!this.towns || dim !== OVERWORLD) return out;
    for (const t of this.towns.values()) { if (!t.rt) continue; for (const n of t.residents) { const q = n.rt; if (q && Math.hypot(q.pos[0] - pos[0], q.pos[1] - pos[1], q.pos[2] - pos[2]) <= r) out.push(npcView(t, n)); } }
    return out;
  };
  const npcView = (t, n) => ({ id: n.id, name: n.name, job: n.job, age: n.age, sex: n.sex, townId: t.id, nation: t.nation, pos: n.rt ? n.rt.pos : null, hp: 100, maxHp: 100, invulnerable: true });
  P.townOf = function (pos, dim = OVERWORLD) {
    if (!this.towns || dim !== OVERWORLD) return null;
    for (const t of this.towns.values()) if (Math.hypot(pos[0] - t.center[0], pos[2] - t.center[1]) <= t.r) return t;
    return null;
  };
  // the quest/economy module's view of the towns (M5-C questTowns): every NPC town plus the clock tower stop
  const TOWN_NAME = { village: 'Làng Gió Đầu Nguồn', city_dai_phong: 'Kinh Thành Gió Lộng' };
  P.allTowns = function () {
    const out = [];
    if (this.towns) for (const t of this.towns.values()) out.push({ id: t.id, name: TOWN_NAME[t.id] || `Thị trấn ${CULTURE[t.nation].vi} ${t.id.replace('town', '') | 0 ? t.id.replace('town', '') : ''}`.trim(), nation: t.nation, pos: [t.center[0] + 0.5, t.gy, t.center[1] + 0.5], fields: t.kind === 'village' ? 1 : 0 });
    const z = (this.genZones ? this.genZones() : []).find(q => q.kind === 'clocktower'); if (z) out.push({ id: 'clocktower', name: 'Trạm Tháp Đồng Hồ Gãy', nation: 'dai_phong', pos: [z.x + 0.5, z.h + 1, z.z + 0.5], fields: 0 });
    return out;
  };
  // who sells and who gives quests: traders, smiths and farmers keep a shop; the oldest scholar or elder is the
  // Thầy Nghề (master shop: Bùa Tẩy Ấn, job change); any other adult talks quests
  const SHOP_ROLE = { trader: 'trader', smith: 'smith', farmer: 'farmer', scholar: 'master' };
  P.damageNpc = function (id, dmg) { return 0; };   // villagers cannot be hurt, pushed or killed by any player, skill, blast or vehicle
  // A11-5: the mood of the town. A hostile creature hurting a player (or dying) inside a town's radius is an "attack" for four real minutes.
  const alarmAt = (S, pos, dim) => { const t = S.townOf && S.townOf(pos, dim); if (t) { (S.townAlarm ||= {})[t.id] = Date.now(); } };
  const hurt0 = P.hurt, mobDied0 = P.mobDied;
  P.hurt = function (c, dmg, cause, from) { const r = hurt0.call(this, c, dmg, cause, from); if (r && cause === 'mob' && c.player) alarmAt(this, c.player.pos, c.player.dim); return r; };
  P.mobDied = function (c, m) { if (m && !m.boss && m.pos) alarmAt(this, m.pos, m.dim); return mobDied0.call(this, c, m); };
  // shot tools (tools/m5-last-shots.mjs), "__" worlds only: pin the inputs of the mood. { op:'mood', rain, festival, alarm, hunger } (undefined/null lets the world decide)
  const debug0 = P.onDebug;
  P.onDebug = async function (c, m) {
    if (m.op === 'mood' && String(this.world.name).startsWith('__') && c.player) { for (const [k, f] of [['rain', 'npcRain'], ['festival', 'npcFestival'], ['alarm', 'npcAlarm'], ['hunger', 'npcHunger']]) if (k in m) this[f] = m[k] === null ? undefined : k === 'rain' ? +m[k] : !!m[k]; 
      if (m.near) { const n = this.npcById.get(m.near) || [...this.towns.values()].flatMap(t => t.residents).find(x => x.rt && x.age >= ADULT_AGE && x.job); if (n && n.rt) { c.player.pos = [n.rt.pos[0] - 1.6, n.rt.pos[1] + 0.02, n.rt.pos[2]]; c.send({ t: 'tp', dim: OVERWORLD, pos: c.player.pos, name: n.id }); c.dbgNpc = n.id; } }
      c.send({ t: 'debugged', op: 'mood', npc: c.dbgNpc }); return; }
    return debug0.call(this, c, m);
  };
  P.townMood = function (c, t, n) {
    const p = c.player, day = this.days(), hour = this.npcHour();
    const rain = this.npcRain !== undefined ? this.npcRain > 0.45 : weatherAt(this.world.seed, t.center[0], t.center[1], day).rain > 0.45;
    const festival = this.npcFestival !== undefined ? this.npcFestival : festivalDay(day);
    const alarm = this.npcAlarm !== undefined ? !!this.npcAlarm : Date.now() - ((this.townAlarm && this.townAlarm[t.id]) || -1e12) < ALARM_MS;
    const farmers = t.residents.filter(x => x.job === 'farmer' && x.age >= ADULT_AGE).length;
    const hungry = this.npcHunger !== undefined ? !!this.npcHunger : farmers < Math.min(2, (t.required && t.required.farmer) || 2);
    const rep = this.repOf ? this.repOf(p, t.nation, t.id) : 0;
    return moodOf({ alarm, festival: festival && hour >= FESTIVAL_FROM && hour < FESTIVAL_TO, rain, hungry, rep, hour });
  };
  P.onTalk = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const n = this.npcById && this.npcById.get(m.id), t = n && [...this.towns.values()].find(x => x.residents.includes(n)); if (!n || !n.rt || !t) return;
    if (Math.hypot(n.rt.pos[0] - p.pos[0], n.rt.pos[1] - p.pos[1], n.rt.pos[2] - p.pos[2]) > 5.5) return;
    if ((c.talkCd || 0) > Date.now()) return; c.talkCd = Date.now() + 300;
    const hour = this.npcHour(), day = this.days(), rainy = this.npcRain !== undefined ? this.npcRain > 0.45 : weatherAt(this.world.seed, t.center[0], t.center[1], day).rain > 0.45, rest = Math.floor(day) % 7 === 6;
    n.rt.talkUntil = n.rt.t + 4; n.rt.yaw = Math.atan2(p.pos[2] - n.rt.pos[2], p.pos[0] - n.rt.pos[0]);
    const lines = n.age < ADULT_AGE ? SAY_CHILD : null, pl = dayPlan(hour, n.age, rest), say = n.job && SAY[n.job] ? SAY[n.job][pl === 'work' ? 'work' : 'rest'] : SAY_PERIOD[periodOf(hour)];
    const r = k => { n.talkN = ((n.talkN || 0) + 1) | 0; return hash2(n.look, n.talkN, 99) % k; };
    const mood = this.townMood(c, t, n), ml = moodLines(n.job, n.age < ADULT_AGE, mood); let text;
    if (ml && n.age < ADULT_AGE && r(3) !== 0) text = ml[r(ml.length)];
    else if (lines) text = lines[r(lines.length)];
    else if (ml && r(4) !== 0) text = ml[r(ml.length)];
    else if (rainy && r(3) === 0) text = SAY_RAIN[r(SAY_RAIN.length)];
    else if (n.age >= 62 && r(3) === 0) text = SAY_ELDER[r(SAY_ELDER.length)];
    else if (r(4) === 0) text = SAY_PERIOD[periodOf(hour)][r(2)];
    else if (r(5) === 0 && n.partner) { const q = t.residents.find(x => x.id === n.partner); text = SAY_FAMILY.partner.replace('{p}', q ? q.name : 'người ấy'); }
    else if (r(5) === 0 && n.children.length) text = SAY_FAMILY.kids.replace('{n}', n.children.filter(i => t.residents.some(x => x.id === i)).length || n.children.length);
    else text = say[r(say.length)];
    const role = n.age >= ADULT_AGE ? (SHOP_ROLE[n.job] || (n.age >= 62 ? 'master' : null)) : null, shop = !!(role && this.openShop);
    c.send({ t: 'say', id: n.id, name: n.name, job: n.job, jobVi: n.job ? JOBS[n.job].vi : (n.age < ADULT_AGE ? 'Trẻ nhỏ' : 'Dân làng'), town: CULTURE[t.nation].vi, text, mood, shop });
    const v = { ...npcView(t, n), role: role || 'villager' };
    if (shop) return this.openShop(c, v);
    if (n.age >= ADULT_AGE && this.talkTo) return this.talkTo(c, v);   // quest offers of this town
  };
  P.saveNpcs = async function () {
    if (!this.towns) return;
    for (const t of this.towns.values()) if (t.dirty) { t.dirty = false; const rec = { v: 1, id: t.id, t: t.t, rs: t.rs, nextId: t.nextId, residents: t.residents.map(n => { const { rt, ...q } = n; return q; }), houses: t.houses, stats: t.stats, events: t.events }; await this.store.put('towns', t.key, rec); }
  };
}
