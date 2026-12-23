// M8 guns on the server (CONTENT §8, GDD §3.6, CLASSES §4): firing (rate, mag, damage, falloff, head shots, pierce, the class
// passives Tay Vững, Nạp Chớp, Mũi Vỡ, Xuyên Thấu, Giữ Cò, Điểm Yếu, Nín Thở, Không Ngừng, Đạn Cháy, Thuốc Nổ Khéo), reloading on
// the data's clock, attachments on the gun's stack, rockets and guided missiles, thrown bombs, and the blasts they make.
//
// The shooter's client aims, predicts the spread (seeded: shared/guns.js shotDir, the server repeats it) and picks the creatures
// its bullets met (what the player saw on screen); the server checks each claim (alive, in range, near the aimed line, nothing solid
// in between) before any damage. Hits on blocks are cosmetic. Nothing here allocates per tick when no gun is busy.
import { ID, SOLID, LEAVES, KIND } from '../shared/blocks.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { GUNS, ATTACH, BOMB, ROCKET_BLAST, SLOT_ORDER } from '../shared/data/guns.js?v=20261223a';
import { gunStats, canAttach, damageAt, reloadTime, shotDir } from '../shared/guns.js?v=20261223a';
import { addItem, countItem, removeItem } from '../shared/inventory.js?v=20261223a';
import { holdBonus } from '../shared/classmods.js?v=20261223a';

const OVERWORLD = 'overworld';
export const SAFE_KINDS = new Set(['village', 'town', 'city', 'station', 'airfield']);   // blasts never break blocks here (GDD §3.10)
const PROJ_STEP = 0.25, MAX_PROJ = 48, GRAV = 20;
// the shooter's spread seed: the same 32-bit number on both sides (from the connection id the client got in 'welcome')
export const seedOf = id => { let h = 2166136261; const s = String(id); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; };

export function installM8Guns(Server) {
  const P = Server.prototype;
  const heldOf = (p, sel) => p && p.inv && p.inv.slots[(sel ?? p.sel) | 0];
  const gunAt = (p, sel) => { const s = heldOf(p, sel), it = s && ITEMS[s.id]; return it && it.gun ? { s, it, G: GUNS[it.gun] } : null; };
  const statsFor = (srv, c, s, it) => gunStats(it.gun, (s.d && s.d.att) || {}, srv.m5Mods ? srv.m5Mods(c) : {});
  const ammoKey = (S, s) => (S.ammoAlt && s.d && s.d.ammo && S.ammoAlt.includes(s.d.ammo)) ? s.d.ammo : S.ammo;
  const near = (a, b, r) => Math.abs(a[0] - b[0]) < r && Math.abs(a[2] - b[2]) < r;

  // ---- protected ground: villages, towns, the capital, stations and airfields (blasts hurt creatures there, never blocks) ----
  P.blastSafe = function (dim, x, z) {
    if (dim !== OVERWORLD) return false;
    const Z = this.blastZones ||= (this.genZones ? this.genZones() : []).filter(o => SAFE_KINDS.has(o.kind)).map(o => [o.x, o.z, (o.r > 0 ? o.r : 20) + 16]);
    for (const [zx, zz, r] of Z) if ((x - zx) * (x - zx) + (z - zz) * (z - zz) < r * r) return true;
    return !!(this.safeAt && this.safeAt(x, z, dim));
  };

  // ---- a voxel line test (server columns): true when nothing solid (leaves pass while `leaf` > 0) lies between a and b --------------
  P.lineClear = function (dim, a, b, leaf = 0) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if (L < 1e-6) return true;
    const n = Math.ceil(L / 0.25); let last = '';
    for (let i = 1; i < n; i++) {
      const t = i / n, x = a[0] + dx * t, y = a[1] + dy * t, z = a[2] + dz * t, v = this.mobBlock(dim, x, y, z);
      if (v > 0 && SOLID[v] && KIND[v] !== 1) {
        const k = Math.floor(x) + ',' + Math.floor(y) + ',' + Math.floor(z); if (k === last) continue;
        if (LEAVES[v] && leaf > 0) { leaf--; last = k; continue; }
        return false;
      }
    }
    return true;
  };

  // ---- firing -----------------------------------------------------------------------------------------------------------------
  // m: { seq, sel, dir (aim, unit), ads 0..1, hits: [[mobId, head 0/1, pellets]], ends: [[x,y,z,kind]] (cosmetic, for the others) }
  P.onFire = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const g = gunAt(p, m.sel); if (!g) return;
    const { s, it } = g, S = statsFor(this, c, s, it), d = s.d ||= {}, now = Date.now(), gk = (m.sel | 0) * 4096 + s.id, st = (c.gunSt && c.gunSt.k === gk) ? c.gunSt : (c.gunSt = { k: gk, at: 0, shots: 0, seq: -1 });   // the rate is per gun in hand: a swap starts fresh
    const R = c.reloading;
    if (R && R.sel === (m.sel | 0)) { if (S.perShell) this.finishReload(c, true); else return; }   // the shotgun may cut a reload short
    if (now - st.at < S.interval * 1000 * 0.8) { this.gunsRejected = (this.gunsRejected || 0) + 1; return c.send({ t: 'gmag', sel: m.sel | 0, mag: d.mag | 0 }); }
    if (!(d.mag > 0)) return c.send({ t: 'gmag', sel: m.sel | 0, mag: 0, dry: 1 });
    const M = this.m5Mods ? this.m5Mods(c) : {};
    const free = M.freeAmmo > 0 && Math.random() < M.freeAmmo;   // Không Ngừng
    if (!free) d.mag--;
    st.shots = now - st.at < Math.max(450, S.interval * 1000 * 2.2) ? st.shots + 1 : 0; st.at = now; st.seq = m.seq | 0; this.gunShots = (this.gunShots || 0) + 1;
    let dir = Array.isArray(m.dir) && m.dir.length === 3 && m.dir.every(Number.isFinite) ? m.dir : p.dir || [1, 0, 0];
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir = [dir[0] / l, dir[1] / l, dir[2] / l];
    const eye = [p.pos[0], p.pos[1] + 1.6, p.pos[2]];
    // the others see the shot: tracer ends, flash and sound (silenced guns barely), 3D on their side
    const ends = Array.isArray(m.ends) ? m.ends.slice(0, 12).filter(e => Array.isArray(e) && e.length >= 3 && e.every(Number.isFinite)).map(e => e.slice(0, 4).map(v => +(+v).toFixed(2))) : [];
    const ev = { t: 'gfx', who: c.id, w: it.gun, o: eye.map(v => +v.toFixed(2)), d: dir.map(v => +v.toFixed(4)), ends, sil: S.att.muzzle ? 1 : 0 };
    for (const o of this.conns.values()) if (o !== c && o.player && o.player.dim === p.dim && near(o.player.pos, eye, 160)) o.send(ev);
    if (S.rocket) { this.fireRocket(c, S, ammoKey(S, s), eye, dir, m.seq | 0); if (d.mag <= 0) d.ammoIn = null; return; }
    // hits the client claims: checked, then damage with falloff, head shots, class passives
    const hits = Array.isArray(m.hits) ? m.hits.slice(0, S.pellets * (S.pierce + Math.round(M.pierce || 0)) + 1) : [];
    let landed = 0;
    const hold = M.holdFire > 0 ? holdBonus(st.shots, M) : 0, next = M.nextDmg || 0;
    for (const h of hits) {
      if (!Array.isArray(h)) continue; const mob = this.mobs.get(h[0]); if (!mob || mob.hp <= 0 || mob.dim !== p.dim || mob.owner) continue;
      const rad = (mob.rad || 0) + 1.2, cy = mob.pos[1] + 0.6, vx = mob.pos[0] - eye[0], vy = cy - eye[1], vz = mob.pos[2] - eye[2], dist = Math.hypot(vx, vy, vz);
      if (dist > S.range + rad) continue;
      const along = vx * dir[0] + vy * dir[1] + vz * dir[2], perp = Math.sqrt(Math.max(0, dist * dist - along * along));
      if (along < -1 || perp > rad + 1.6 + dist * Math.tan((S.cone || 6) * Math.PI / 180)) { this.gunsRefused = (this.gunsRefused || 0) + 1; continue; }
      if (!this.lineClear(p.dim, eye, [mob.pos[0], cy, mob.pos[2]], (M.pierce > 0 ? 1 : 0))) { this.gunsRefused = (this.gunsRefused || 0) + 1; continue; }
      const pel = Math.max(1, Math.min(S.pellets, h[2] | 0 || 1)), head = h[1] ? S.head + (M.critDmg || 0) : 1;
      let dmg = (damageAt(S, dist) * pel + ((p.stats && p.stats.atk) || 0)) * head * (1 + (M.dmg || 0) + hold + next);
      const crit = Math.random() * 100 < 5 + ((p.stats && p.stats.crit) || 0) + (M.crit || 0); if (crit) dmg *= 1.6 + (M.critDmg || 0);
      if (this.eagleBonus) dmg *= 1 + this.eagleBonus(c, mob);
      const got = this.damageMob(c, mob, dmg, { crit: crit || !!h[1], kb: S.kind === 'shotgun' ? 0.5 : S.kind === 'sniper' ? 0.4 : 0.15, from: [eye[0], eye[2]] });
      if (got > 0) { landed++; if (this.splinter) this.splinter(c, mob, got, [eye[0], eye[2]]); if (M.burn > 0 && mob.hp > 0 && this.clsBurn) this.clsBurn(c, mob, 100 * M.burn, 3000); }   // Đạn Cháy: the class system's burn (one burn per creature)
    }
    if (next && c.buffs) c.buffs = c.buffs.filter(b => !(b.mods && b.mods.nextDmg));   // Nín Thở: one shot
    this.gunHits = (this.gunHits || 0) + landed;
  };

  // ---- reloading on the data's clock ------------------------------------------------------------------------------------------
  P.onGunReload = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const g = gunAt(p, m.sel); if (!g) return;
    const { s, it } = g, S = statsFor(this, c, s, it), d = s.d ||= {}, have = d.mag | 0, room = S.mag - have, ak = ammoKey(S, s);
    if (c.reloading || room <= 0) return;
    const creative = this.mode() === 'creative', bag = creative ? 1e9 : countItem(p.inv, id => id === ITEM[ak]);
    if (bag <= 0) return c.send({ t: 'toast', key: 'noAmmo', item: ITEM[ak] });
    const add = Math.min(room, bag), T = reloadTime(S, have, add);
    const R0 = c.reloading = { sel: m.sel | 0, id: s.id, t0: Date.now(), until: Date.now() + T * 1000, add, done: 0, per: S.perShell, S, ak, creative };
    (this.reloads ||= new Set()).add(c);
    if (!S.perShell) c.reloading.timer = setTimeout(() => { if (c.reloading && c.reloading.t0 === R0.t0) this.finishReload(c, false); }, T * 1000);   // on the data's clock, not the 20 Hz tick
    c.send({ t: 'greload', sel: m.sel | 0, T, add, have, per: S.perShell ? 1 : 0 });
  };
  // the shotgun's shells go in one by one: count the ones in by now; `cut` = the player fired, keep what is in and stop
  P.finishReload = function (c, cut = false) {
    const R = c.reloading; if (!R) return; const p = c.player, s = p && p.inv.slots[R.sel];
    if (!s || s.id !== R.id) { c.reloading = null; this.reloads.delete(c); return; }
    const d = s.d ||= {}, now = Date.now();
    let n = R.add;
    if (R.per) { const el = (now - R.t0) / 1000 - R.S.reloadStart; n = Math.min(R.add, Math.max(0, Math.floor(el / R.S.reload + 1e-6))); }
    else if (cut) n = 0;
    n -= R.done;
    if (n > 0) {
      if (!R.creative) { const bag = countItem(p.inv, id => id === ITEM[R.ak]); n = Math.min(n, bag); removeItem(p.inv, id => id === ITEM[R.ak], n); }
      d.mag = (d.mag | 0) + n; R.done += n; if (R.ak !== GUNS[ITEMS[s.id].gun].ammo) d.ammoIn = R.ak;
    }
    if (cut || now >= R.until - 2) { clearTimeout(R.timer); c.reloading = null; this.reloads.delete(c); this.sendInv(c); c.send({ t: 'greloaded', sel: R.sel, mag: d.mag | 0, cut: cut ? 1 : 0, ms: now - R.t0 }); this.reloadLog = { ms: now - R.t0, T: (R.until - R.t0) / 1000 }; }
  };
  P.tickReloads = function () {
    if (!this.reloads || !this.reloads.size) return; const now = Date.now();
    for (const c of this.reloads) {
      const R = c.reloading, p = c.player; if (!R || !p || p.dead || (p.sel | 0) !== R.sel || !this.conns.has(c.id)) { c.reloading = null; this.reloads.delete(c); if (p && R) c.send({ t: 'greloaded', sel: R.sel, cut: 1, ms: now - R.t0 }); continue; }
      if (now >= R.until || R.per) this.finishReload(c, false);
    }
  };

  // ---- attachments: drag one onto a gun in the bag (from, to = bag indices); detach puts it back in the bag ------------------
  P.onAttach = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const a = p.inv.slots[m.from | 0], gs = p.inv.slots[m.to | 0];
    const ai = a && ITEMS[a.id], gi = gs && ITEMS[gs.id]; if (!ai || !ai.att || !gi || !gi.gun) return;
    if (!canAttach(gi.gun, ai.att)) return c.send({ t: 'toast', key: 'attNo', item: a.id });
    const A = ATTACH[ai.att], d = gs.d ||= {}, att = d.att ||= {}, old = att[A.slot];
    att[A.slot] = ai.att; if (--a.n <= 0) p.inv.slots[m.from | 0] = null;
    if (old) { const left = addItem(p.inv, ITEM[old], 1); if (left) this.spawnDrop && this.spawnDrop(c.key, p.dim, [p.pos[0], p.pos[1] + 1, p.pos[2]], { id: ITEM[old], n: 1 }, 0); }
    this.trimMag(c, gs); this.sendInv(c); c.send({ t: 'toast', key: 'attOn', item: a.id });
  };
  P.onDetach = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const gs = p.inv.slots[m.i | 0], gi = gs && ITEMS[gs.id]; if (!gi || !gi.gun || !gs.d || !gs.d.att) return;
    const k = gs.d.att[m.slot]; if (!k) return;
    if (addItem(p.inv, ITEM[k], 1)) return c.send({ t: 'toast', key: 'bagFull' });
    delete gs.d.att[m.slot]; this.trimMag(c, gs); this.sendInv(c);
  };
  // in the bag panel: an attachment on the cursor clicked onto a gun is fitted (the one it replaces comes back on the cursor);
  // a right click on a gun with an empty cursor takes its last fitted attachment onto the cursor
  const click0 = P.onClick;
  P.onClick = async function (c, m) {
    const p = c.player;
    if (p && !p.dead && m && m.area === 'inv' && !m.shift) {
      const gs = p.inv.slots[m.i | 0], gi = gs && ITEMS[gs.id], cur = c.cursor, ci = cur && ITEMS[cur.id];
      if (gi && gi.gun && ci && ci.att && !m.button) {
        if (!canAttach(gi.gun, ci.att)) { c.send({ t: 'toast', key: 'attNo', item: cur.id }); return; }
        const A = ATTACH[ci.att], d = gs.d ||= {}, att = d.att ||= {}, old = att[A.slot];
        att[A.slot] = ci.att; if (--cur.n <= 0) c.cursor = null;
        if (old) { if (!c.cursor) c.cursor = { id: ITEM[old], n: 1 }; else if (addItem(p.inv, ITEM[old], 1) && this.spawnDrop) this.spawnDrop(c.key, p.dim, [p.pos[0], p.pos[1] + 1, p.pos[2]], { id: ITEM[old], n: 1 }, 0); }
        this.trimMag(c, gs); this.sendInv(c); c.send({ t: 'toast', key: 'attOn', item: ITEM[ci.att] }); return;
      }
      if (gi && gi.gun && !cur && m.button && gs.d && gs.d.att) {
        const slot = [...SLOT_ORDER].reverse().find(k => gs.d.att[k]);
        if (slot) { const k = gs.d.att[slot]; delete gs.d.att[slot]; c.cursor = { id: ITEM[k], n: 1 }; this.trimMag(c, gs); this.sendInv(c); c.send({ t: 'toast', key: 'attOff', item: ITEM[k] }); return; }
      }
    }
    return click0.call(this, c, m);
  };
  // a smaller mag after a change: the extra rounds go back to the bag
  P.trimMag = function (c, gs) {
    const it = ITEMS[gs.id], S = gunStats(it.gun, gs.d.att || {}, {}), d = gs.d, over = (d.mag | 0) - S.mag;
    if (over > 0) { d.mag = S.mag; addItem(c.player.inv, ITEM[d.ammoIn || S.ammo], over); }
  };
  // Shift+R on the launcher: switch the load between Đạn Rồng and Tên Lửa Dẫn (the loaded one goes back to the bag)
  P.onAmmoKind = function (c, m) {
    const p = c.player; const g = gunAt(p, m.sel); if (!g || !g.G.ammoAlt) return; const d = g.s.d ||= {};
    const list = [g.G.ammo, ...g.G.ammoAlt], cur = d.ammo && list.includes(d.ammo) ? d.ammo : g.G.ammo, nx = list[(list.indexOf(cur) + 1) % list.length];
    if ((d.mag | 0) > 0) { addItem(p.inv, ITEM[d.ammoIn || cur], d.mag | 0); d.mag = 0; }
    d.ammo = nx; d.ammoIn = null; this.sendInv(c); c.send({ t: 'toast', key: 'ammoKind', item: ITEM[nx] });
  };

  // ---- rockets, guided missiles, bombs ------------------------------------------------------------------------------------------
  let projSeq = 1;
  P.fireRocket = function (c, S, ak, eye, dir, seq) {
    const p = c.player, guided = ak === 'guided_missile', o = [eye[0] + dir[0] * 0.8, eye[1] + dir[1] * 0.8 - 0.1, eye[2] + dir[2] * 0.8];
    const r = { id: projSeq++, kind: guided ? 'missile' : 'rocket', c, dim: p.dim, pos: o, vel: dir.map(v => v * S.rocket.speed), left: 6, guided, aim: guided ? { o: eye.slice(), d: dir.slice(), until: Date.now() + 400 } : null, sent: 0 };
    this.addProj(r);
    this.projSend(r, { t: 'proj', id: r.id, k: r.kind, o: o.map(v => +v.toFixed(2)), v: r.vel.map(v => +v.toFixed(2)), who: c.id });
    return r;
  };
  // m: { id, o, d }: the shooter's aim while LMB is held; the missile turns toward the point on that line ahead of it
  P.onSteer = function (c, m) {
    const r = this.projs && this.projs.find(q => q.id === (m.id | 0) && q.c === c && q.guided); if (!r) return;
    if (!Array.isArray(m.d) || !m.d.every(Number.isFinite)) return; const p = c.player;
    r.aim = { o: [p.pos[0], p.pos[1] + 1.6, p.pos[2]], d: m.d.slice(0, 3), until: Date.now() + 400 };
  };
  P.throwBomb = function (c, dir) {
    const p = c.player; if (!p || p.dead) return false; const s = heldOf(p); if (!s || s.id !== ITEM.bomb) return false;
    if ((c.bombAt || 0) > Date.now()) return true; c.bombAt = Date.now() + 600;
    if (this.mode() !== 'creative') { if (--s.n <= 0) p.inv.slots[p.sel | 0] = null; this.sendInv(c); }
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1, dd = dir.map(v => v / l), eye = [p.pos[0], p.pos[1] + 1.5, p.pos[2]];
    const r = { id: projSeq++, kind: 'bomb', c, dim: p.dim, pos: [eye[0] + dd[0] * 0.5, eye[1] + dd[1] * 0.5, eye[2] + dd[2] * 0.5], vel: [dd[0] * BOMB.throwV, dd[1] * BOMB.throwV + 3, dd[2] * BOMB.throwV], left: BOMB.fuse, fuse: true };
    this.addProj(r); this.projSend(r, { t: 'proj', id: r.id, k: 'bomb', o: r.pos.map(v => +v.toFixed(2)), v: r.vel.map(v => +v.toFixed(2)), who: c.id, fuse: BOMB.fuse });
    return true;
  };
  P.addProj = function (r) { (this.projs ||= []).push(r); if (this.projs.length > MAX_PROJ) this.projs.shift(); };
  P.projSend = function (r, msg) { for (const o of this.conns.values()) if (o.player && o.player.dim === r.dim && near(o.player.pos, r.pos, 200)) o.send(msg); };
  P.tickProjs = function (dt) {
    const L = this.projs; if (!L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i]; r.left -= dt; let boom = r.left <= 0 && !r.fuse ? r.pos : null;
      if (r.guided && r.aim && r.aim.until > Date.now()) {   // turn toward the point on the shooter's aim line a little ahead of the missile
        const a = r.aim, t = (r.pos[0] - a.o[0]) * a.d[0] + (r.pos[1] - a.o[1]) * a.d[1] + (r.pos[2] - a.o[2]) * a.d[2] + 10;
        const tx = a.o[0] + a.d[0] * t - r.pos[0], ty = a.o[1] + a.d[1] * t - r.pos[1], tz = a.o[2] + a.d[2] * t - r.pos[2], tl = Math.hypot(tx, ty, tz) || 1;
        const sp = Math.hypot(r.vel[0], r.vel[1], r.vel[2]) || 1, k = Math.min(1, dt * 3.2);
        let vx = r.vel[0] / sp + (tx / tl - r.vel[0] / sp) * k, vy = r.vel[1] / sp + (ty / tl - r.vel[1] / sp) * k, vz = r.vel[2] / sp + (tz / tl - r.vel[2] / sp) * k; const vl = Math.hypot(vx, vy, vz) || 1;
        r.vel[0] = vx / vl * sp; r.vel[1] = vy / vl * sp; r.vel[2] = vz / vl * sp;
        if ((r.sent = (r.sent || 0) + dt) >= 0.1) { r.sent = 0; this.projSend(r, { t: 'projp', id: r.id, p: r.pos.map(v => +v.toFixed(2)), v: r.vel.map(v => +v.toFixed(2)) }); }
      }
      if (r.kind === 'bomb') r.vel[1] -= GRAV * dt;
      const steps = Math.max(1, Math.ceil(Math.hypot(r.vel[0], r.vel[1], r.vel[2]) * dt / PROJ_STEP));
      for (let s = 0; s < steps && !boom; s++) {
        const h = dt / steps, nx = r.pos[0] + r.vel[0] * h, ny = r.pos[1] + r.vel[1] * h, nz = r.pos[2] + r.vel[2] * h, v = this.mobBlock(r.dim, nx, ny, nz);
        if (v < 0) { boom = r.pos; break; }
        if (v > 0 && SOLID[v] && KIND[v] !== 1) {
          if (r.kind !== 'bomb') { boom = r.pos; break; }
          // a bomb bounces: flip the axis that crossed into the block, lose speed
          const ox = this.mobBlock(r.dim, nx, r.pos[1], r.pos[2]), oy = this.mobBlock(r.dim, r.pos[0], ny, r.pos[2]);
          if (oy > 0 && SOLID[oy]) { r.vel[1] *= -0.35; r.vel[0] *= 0.6; r.vel[2] *= 0.6; } else if (ox > 0 && SOLID[ox]) r.vel[0] *= -0.4; else r.vel[2] *= -0.4;
          break;
        }
        r.pos[0] = nx; r.pos[1] = ny; r.pos[2] = nz;
        if (r.kind !== 'bomb') for (const m of this.mobs.values()) {
          if (m.dim !== r.dim || m.hp <= 0 || m.owner) continue;
          if (Math.abs(m.pos[0] - nx) < 1.4 + (m.rad || 0) && Math.abs(m.pos[2] - nz) < 1.4 + (m.rad || 0) && ny > m.pos[1] - 0.2 && ny < m.pos[1] + 2 + (m.rad || 0)) { boom = r.pos; break; }
        }
      }
      if (r.kind === 'bomb' && r.left <= 0) boom = r.pos;
      if (boom) { L.splice(i, 1); const B = r.kind === 'bomb' ? BOMB : ROCKET_BLAST; this.projSend(r, { t: 'projEnd', id: r.id }); this.blast(r.c, r.dim, boom.slice(), B.radius, B.power, B.dmg, r.kind); }
    }
  };
  // a blast: creatures in the radius take damage falling off to 40 % at the edge; blocks break (explodeAt) outside protected
  // ground; everyone near sees and hears it ('boom')
  P.blast = function (c, dim, pos, R, power, dmg, kind) {
    const M = this.m5Mods ? this.m5Mods(c) : {}, p = c && c.player;
    for (const m of this.mobs.values()) {
      if (m.dim !== dim || m.hp <= 0 || m.owner) continue; const d = Math.hypot(m.pos[0] - pos[0], m.pos[1] + 0.6 - pos[1], m.pos[2] - pos[2]);
      if (d > R + (m.rad || 0)) continue; if (!this.lineClear(dim, pos, [m.pos[0], m.pos[1] + 0.6, m.pos[2]], 2)) continue;
      if (p) this.damageMob(c, m, dmg * (1 - 0.6 * Math.min(1, d / R)) * (1 + (M.dmg || 0)), { kb: 1.2, from: [pos[0], pos[2]] });
    }
    const safe = this.blastSafe(dim, pos[0], pos[2]);
    for (const o of this.conns.values()) if (o.player && o.player.dim === dim && near(o.player.pos, pos, 220)) o.send({ t: 'boom', p: pos.map(v => +v.toFixed(2)), r: R, k: kind });
    this.blasts = (this.blasts || 0) + 1;
    if (!safe && this.explodeAt) return this.explodeAt(c, dim, pos, R, power);
    if (p && !M.selfBlast && p.dim === dim) { const d = Math.hypot(p.pos[0] - pos[0], p.pos[1] + 1 - pos[1], p.pos[2] - pos[2]); if (d < R) this.hurt(c, power * (1 - d / R) * 2, 'blast'); }
    return [];
  };

  // ---- wiring: messages and the tick ------------------------------------------------------------------------------------------
  const handle0 = P.handle;
  P.handle = async function (c, m) {
    switch (m && m.t) {
      case 'fire': return this.onFire(c, m);
      case 'greload': return this.onGunReload(c, m);
      case 'attach': return this.onAttach(c, m);
      case 'detach': return this.onDetach(c, m);
      case 'ammoKind': return this.onAmmoKind(c, m);
      case 'steer': return this.onSteer(c, m);
      case 'gmods': { const M = this.m5Mods ? this.m5Mods(c) : {}, o = {}; for (const k in M) if (Number.isFinite(M[k]) || typeof M[k] === 'boolean') o[k] = M[k]; return c.send({ t: 'gmods', M: o }); }   // the class passives the client's spread / recoil prediction needs
      case 'bomb': return this.throwBomb(c, Array.isArray(m.dir) && m.dir.every(Number.isFinite) ? m.dir : [1, 0, 0]);
    }
    return handle0.call(this, c, m);
  };
  const tc0 = P.tickClasses;
  P.tickClasses = function (dt) { tc0.call(this, dt); if (this.projs && this.projs.length) this.tickProjs(dt); };
  const tick0 = P.tick;
  P.tick = function () { tick0.call(this); if (this.reloads && this.reloads.size) this.tickReloads(); };   // 20 Hz: the shotgun's shells go in on time
}
