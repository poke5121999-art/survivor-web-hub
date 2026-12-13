// M6 class pass: the tier-3 passives made real (Ca Đêm, Tay Gắp Đôi is in machines.js, Mắt Ưng, Giữ Cò, Phản Đòn,
// Hào Quang Bảo Hộ). Installed after installM5Class (server.js). The numbers live in src/shared/classmods.js so the tests
// and the future vehicle / drone code call the same functions. Đứng Vững, Thợ Mỏ Chăm, Xích Bám and Nạp Liên Hoàn
// have no system to act on yet (push, drones, vehicles: M7-M10): their hooks are knockScale, droneDigMult, vehicleMod.
import { holdBonus, reflectChance, teamReduceOf, TEAM_R, EAGLE_RANGE, nightShiftSecs, knockScale } from '../shared/classmods.js?v=20261214b';

const EAGLE_MS = 12000, HOLD_GAP_MS = 1500, NIGHT_BUDGET_MS = 1500;

export function installM6Class(Server) {
  const P = Server.prototype, now = () => Date.now();

  // ---- Phản Đòn: a creature that bites the player takes the bite back (chance `reflect`) -----------------------------
  P.reflectHit = function (c, m, took) {
    const M = this.m5Mods(c); if (!(M.reflect > 0) || m.hp <= 0 || Math.random() >= reflectChance(M)) return 0;
    const got = this.damageMob(c, m, took, { kb: 0.3 });
    this.clsFx(c, { k: 'reflect', sk: null, o: [m.pos[0], m.pos[1] + 0.8, m.pos[2]], hits: [] });
    return got;
  };

  // ---- Hào Quang Bảo Hộ: allies within 10 m take less damage (the strongest aura counts once) ------------------------
  const hurt0 = P.hurt;
  P.hurt = function (c, dmg, cause, from) {
    const p = c.player;
    if (p && !p.dead) {
      let best = 0;
      for (const o of this.conns.values()) {
        if (o === c || !o.player || o.player.dim !== p.dim || o.player.dead) continue;
        const T = teamReduceOf(this.m5Mods(o)); if (T > best && Math.hypot(o.player.pos[0] - p.pos[0], o.player.pos[2] - p.pos[2]) <= TEAM_R) best = T;
      }
      if (best) dmg *= 1 - best;
    }
    return hurt0.call(this, c, dmg, cause, from);
  };
  // Đứng Vững asks this before pushing a player (no push exists yet: bosses and vehicles of M7+ will call it)
  P.knockFor = function (c, dist) { return dist * knockScale(this.m5Mods(c)); };

  // ---- Mắt Ưng: the first hit marks a creature within 100 m; the next hits on it (12 s) do markBonus more ----------------
  P.eagleBonus = function (c, m) {
    const M = this.m5Mods(c); if (!(M.markBonus > 0)) return 0;
    const p = c.player, t = now(); if (Math.hypot(m.pos[0] - p.pos[0], m.pos[1] - p.pos[1], m.pos[2] - p.pos[2]) > EAGLE_RANGE) return 0;
    const e = c.eagle;
    if (e && e.id === m.id && e.until > t) { e.until = t + EAGLE_MS; return M.markBonus; }
    c.eagle = { id: m.id, until: t + EAGLE_MS };
    this.clsFx(c, { k: 'mark', sk: null, o: [m.pos[0], m.pos[1] + 1.4, m.pos[2]], hits: [] });
    return 0;
  };
  const strike0 = P.clsStrike;
  P.clsStrike = function (c, s, m, pct, opt = {}) { const b = this.eagleBonus(c, m); return strike0.call(this, c, s, m, b ? pct * (1 + b) : pct, opt); };
  const bolt0 = P.boltHit;
  P.boltHit = function (b, mob) {
    const k = 1 + this.eagleBonus(b.c, mob), d = b.dmg; b.dmg = d * k;
    try { return bolt0.call(this, b, mob); } finally { b.dmg = d; }
  };

  // ---- Giữ Cò: shots in a row raise the bolt's damage 3 % each, up to the skill's cap ----------------------------------
  const shoot0 = P.onShoot;
  P.onShoot = function (c, m) {
    const M = this.m5Mods(c), t = now(), h = c.hold, before = this.bolts ? this.bolts.length : 0;
    const b = shoot0.call(this, c, m); if (!b || !(M.holdFire > 0)) return b;
    const n = h && h.until > t ? h.n + 1 : 0; b.dmg *= 1 + holdBonus(n, M);
    c.hold = { n, until: t + (c.shootAt ? Math.max(0, c.shootAt - t) : 0) + HOLD_GAP_MS };
    return b;
  };

  // ---- Ca Đêm: when the first player of a session comes back and has Ca Đêm, the machines run on for the time the world was
  // shut: up to offlineMin minutes, credited x1.5. `aliveAt` is the last time the world was saved; the catch-up is bounded in wall time.
  const init0 = P.machinesInit;
  P.machinesInit = async function () { await init0.call(this); const r = await this.store.get('world_state', `${this.worldId}/m6_alive`); this.aliveAt = r && r.at || 0; this.nightDone = false; };
  const save0 = P.saveMachines;
  P.saveMachines = async function () { await save0.call(this); await this.store.put('world_state', `${this.worldId}/m6_alive`, { at: now() }); };
  P.nightShift = function (c) {
    if (this.nightDone) return 0; this.nightDone = true;
    const M = this.m5Mods(c), secs = nightShiftSecs(this.aliveAt ? now() - this.aliveAt : 0, M);
    if (!(secs > 1) || !this.mach || !this.mach.size) return 0;
    const t0 = performance.now(); let done = 0;
    while (done < secs && performance.now() - t0 < NIGHT_BUDGET_MS) { this.tickMachines(0.5); done += 0.5; }
    c.send({ t: 'toast', key: 'nightShift', n: Math.round(done) });
    return done;
  };
  const tick0 = P.tickClasses;
  P.tickClasses = function (dt) {
    tick0.call(this, dt);
    for (const c of this.conns.values()) if (c.player && !c.nightChecked && c.player.cls && c.player.cls.id) { c.nightChecked = true; this.nightShift(c); }
  };
}
