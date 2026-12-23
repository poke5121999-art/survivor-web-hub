// M5 fauna (server): taming (W-6.10), riding, and the creature journal (A10-6, W-7.6). Installed after mobs.js; mobs.js calls
// tameHook / tameFed / tickPet / tameCode, server.js routes 'look' / 'ride' / 'dismount' and calls faunaHello / syncPets.
//   fox:    fed raw meat 3 times inside 3 game days (>= 0.2 day apart) -> follows and sits on command
//   buffalo: a rope halter on an adult -> rideable; the server steers it from the rider's WASD + camera yaw
//   wolf:   bone twice (the first makes it calm for 25 s) -> follows and sits like the fox
// A tamed animal has an owner (the player key), a follow/stay toggle, is never a target, and is saved with its owner.
import { FAUNA, TAME, DAY_S } from '../shared/data/fauna.js?v=20261223a';
import { ITEMS, ITEM } from '../shared/data/items.js?v=20261223a';
import { addItem } from '../shared/inventory.js?v=20261223a';
import { JOURNAL, OBSERVE_S, OBSERVE_RANGE, pageXp, pageInk } from '../shared/data/journal.js?v=20261223a';

const FOLLOW_AT = 4, RUN_AT = 6, TELEPORT_AT = 30, TURN = 7, RIDE_STALE = 1000;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const nameOf = sp => (JOURNAL[sp] ? JOURNAL[sp].vi : sp);

export function installFauna5(Server) {
  const P = Server.prototype;
  const toast = (c, text) => c.send({ t: 'toast', key: text });   // the client prints an unknown key as it is

  P.ownerConn = function (m) { for (const c of this.conns.values()) if (c.key === m.owner && c.player) return c; return null; };
  // snapshot code of a mob for connection c: 0 wild, 1 mine and following, 2 mine and sitting, 3 somebody else's, 4 mine and ridden
  P.tameCode = function (m, c) { return !m.owner ? 0 : m.owner !== c.key ? 3 : m.rider ? 4 : m.follow ? 1 : 2; };

  P.tameNow = function (c, m) {
    m.owner = c.key; m.follow = true; m.state = 'idle'; m.calmUntil = 0; m.hurtBy = null; m.target = null; m.love = 0; m.feeds = null; m.boneFeeds = 0;
    c.send({ t: 'tamed', id: m.id, sp: m.sp }); toast(c, `${nameOf(m.sp)} đã nhận bạn làm chủ. Bấm chuột phải tay không để bảo nó ở lại hoặc đi theo.`);
    this.grantXp(c, 6, 'tame');
  };
  P.consumeHeld = function (c, held) { const p = c.player; if (--held.n <= 0) p.inv.slots[p.sel | 0] = null; this.sendInv(c); };

  // RMB on a creature, before the ordinary feeding. Returns true when the click was handled here.
  P.tameHook = function (c, m, held, msg = {}) {
    const T = TAME[m.sp], key = held && ITEMS[held.id] ? ITEMS[held.id].key : null, now = Date.now();
    if (m.owner) {
      if (m.owner !== c.key) { toast(c, 'Con này đã có chủ.'); return true; }
      if (m.rider) return true;
      if (key && key === FAUNA[m.sp].breed) return false;   // its own food: feed it as usual (heals, breeds)
      if (T && T.ride && !msg.sneak && key !== T.item) return this.mount(c, m);
      m.follow = !m.follow; m.state = m.follow ? 'idle' : 'sit';
      toast(c, m.follow ? `${nameOf(m.sp)} đi theo bạn.` : `${nameOf(m.sp)} ngồi chờ ở đây.`);
      return true;
    }
    if (!T || m.elite || !key || key !== T.item) return false;
    if (T.how === 'halter') {
      if (m.age < FAUNA[m.sp].life.adult) { toast(c, 'Con non còn nhỏ, chưa đeo cương được.'); return true; }
      this.consumeHeld(c, held); this.tameNow(c, m); return true;
    }
    if (T.how === 'bone') {
      if (m.hurtAt && now - m.hurtAt < 20000) { toast(c, `${nameOf(m.sp)} còn đang giận, đừng đụng vào nó.`); return true; }
      if (m.boneAt && now - m.boneAt > 60000) m.boneFeeds = 0;
      this.consumeHeld(c, held); m.boneFeeds = (m.boneFeeds || 0) + 1; m.boneAt = now;
      if (m.boneFeeds >= T.feeds) this.tameNow(c, m);
      else { m.calmUntil = now + T.calm * 1000; m.state = 'idle'; m.target = null; m.t = 0; toast(c, `${nameOf(m.sp)} ngửi khúc xương và dịu lại (${m.boneFeeds}/${T.feeds}). Cho thêm một khúc nữa.`); }
      return true;
    }
    if (T.how === 'feed') {   // the fox: not hungry yet means the meat stays in the bag (acceptance M5 #10)
      const ms = this.tameWaitMs(m); if (ms > 0) { toast(c, `${nameOf(m.sp)} chưa đói. Đói lại sau khoảng ${Math.ceil(ms / 60000)} phút.`); c.send({ t: 'feedcd', id: m.id, sp: m.sp, ms }); return true; }
    }
    return false;   // 'feed' (the fox): counted by tameFed after the normal feeding
  };
  // milliseconds until a fox taken for taming is hungry again (0: it eats now)
  P.tameWaitMs = function (m) {
    const T = TAME[m.sp]; if (!T || T.how !== 'feed' || m.owner) return 0;
    const d = this.days(), last = (m.feeds || []).filter(x => d - x < T.days).pop(); if (last === undefined) return 0;
    return Math.max(0, Math.round((T.gap - (d - last)) * 24 * 60 * 1000));   // whole ms: 0.2 day came out as 288000.00000000006 and broke the bound
  };
  // called by onFeed once a creature has eaten: a fox adds the feeding to its taming progress
  P.tameFed = function (c, m) {
    const T = TAME[m.sp]; if (!T || T.how !== 'feed' || m.owner || m.elite) return;
    const d = this.days(); m.feeds = (m.feeds || []).filter(x => d - x < T.days);
    if (m.feeds.length && d - m.feeds[m.feeds.length - 1] < T.gap) { toast(c, `${nameOf(m.sp)} chưa đói lại. Chờ một lúc rồi cho ăn tiếp.`); return; }
    m.feeds.push(d);
    if (m.feeds.length >= T.feeds) this.tameNow(c, m);
    else toast(c, `${nameOf(m.sp)} bắt đầu quen bạn (${m.feeds.length}/${T.feeds} lần cho ăn).`);
  };

  // ---- riding ----
  P.mount = function (c, m) {
    const p = c.player; if (c.mount && this.mobs.get(c.mount)) return true;
    m.rider = c.id; c.mount = m.id; m.follow = true; c.ride = null; m.state = 'idle';
    p.pos = [m.pos[0], m.pos[1] + TAME[m.sp].ride.seat, m.pos[2]];
    c.send({ t: 'mount', id: m.id, seat: TAME[m.sp].ride.seat }); toast(c, 'Đang cưỡi. WASD để lái theo hướng nhìn, Shift để xuống.');
    return true;
  };
  P.dismount = function (c) {
    const m = c.mount != null ? this.mobs.get(c.mount) : null; c.mount = null; c.ride = null; const p = c.player;
    if (m) {
      m.rider = null; m.state = 'idle';
      const a = m.yaw + Math.PI / 2, x = m.pos[0] + Math.cos(a) * 1.5, z = m.pos[2] + Math.sin(a) * 1.5, gy = this.groundY(m.dim, x, m.pos[1] + 2, z);
      if (p) p.pos = [x, gy === null ? m.pos[1] : gy, z];
    }
    c.send({ t: 'dismount', pos: p ? p.pos.slice() : null });
  };
  P.onRide = function (c, m) { if (!c.mount) return; const cl = v => Math.max(-1, Math.min(1, +v || 0)); c.ride = { f: cl(m.f), s: cl(m.s), yaw: +m.yaw || 0, at: Date.now() }; };

  // ---- one tamed animal per tick (replaces the wild AI in tickMobs) ----
  P.tickPet = function (m, dt, players) {
    const F = FAUNA[m.sp], T = TAME[m.sp], oc = this.ownerConn(m);
    if (!oc || m.hp <= 0) { this.mobs.delete(m.id); return; }   // the owner left (the pet was saved with them)
    if (m.rider && !this.conns.has(m.rider)) m.rider = null;   // its rider's connection was replaced or dropped
    m.age += dt / DAY_S; m.t += dt; if (m.frozen) return;
    const p = oc.player, speed = F.speed * (m.age < (F.life ? F.life.adult : 0) ? 0.8 : 1);
    let move = 0;
    if (m.rider === oc.id) {
      if (p.dead) { this.dismount(oc); return; }
      const r = oc.ride && Date.now() - oc.ride.at < RIDE_STALE ? oc.ride : null;
      if (r && (r.f || r.s)) {
        const cy = Math.cos(r.yaw), sy = Math.sin(r.yaw), wx = cy * r.f - sy * r.s, wz = sy * r.f + cy * r.s;
        const want = Math.atan2(wz, wx), da = wrap(want - m.yaw);
        m.yaw = wrap(m.yaw + Math.max(-TURN * dt, Math.min(TURN * dt, da)));
        move = T.ride.speed * Math.max(0, 1 - Math.abs(da) / 2.4);   // it slows through a sharp turn
      }
      m.state = move > 0.5 ? 'flee' : 'idle';   // 'flee' is the run gait on the client
      this.mobStep(m, F, move, dt);
      p.pos = [m.pos[0], m.pos[1] + T.ride.seat, m.pos[2]];
      return;
    }
    const dx = p.pos[0] - m.pos[0], dz = p.pos[2] - m.pos[2], d = Math.hypot(dx, dz);
    if (p.dim !== m.dim) { if (m.follow) { m.dim = p.dim; m.pos = p.pos.slice(); } return; }
    if (!m.follow) { m.state = 'sit'; return; }
    if (d > TELEPORT_AT || Math.abs(p.pos[1] - m.pos[1]) > 12) {   // left behind: catch up beside the owner
      const a = Math.random() * 6.28, x = p.pos[0] + Math.cos(a) * 2.5, z = p.pos[2] + Math.sin(a) * 2.5, gy = this.groundY(m.dim, x, p.pos[1] + 3, z);
      m.pos = [x, gy === null ? p.pos[1] : gy, z]; m.state = 'idle'; return;
    }
    if (d > FOLLOW_AT) { m.yaw = Math.atan2(dz, dx); move = speed * (d > RUN_AT ? 1.5 : 0.9); m.state = d > RUN_AT ? 'flee' : 'wander'; }
    else m.state = 'idle';
    this.mobStep(m, F, move, dt);
  };

  // ---- persistence: pets live in the owner's player record ----
  P.syncPets = function (c) {
    const p = c.player; if (!p) return;
    p.pets = [...this.mobs.values()].filter(m => m.owner === c.key && m.hp > 0).map(m => ({ sp: m.sp, variant: m.variant, age: +m.age.toFixed(3), hp: m.hp, follow: !!m.follow }));
  };
  P.faunaHello = function (c) {
    const p = c.player; p.journal ??= {}; p.pets ??= [];
    const live = [...this.mobs.values()].some(m => m.owner === c.key);
    if (!live && this.mobsOn) for (const q of p.pets) {
      const a = Math.random() * 6.28, x = p.pos[0] + Math.cos(a) * 2.5, z = p.pos[2] + Math.sin(a) * 2.5, gy = this.groundY(p.dim, x, p.pos[1] + 3, z);
      const m = this.spawnMob(q.sp, p.dim, x, gy === null ? p.pos[1] : gy, z, { plain: true, age: q.age, tier: 1 });
      m.variant = q.variant; m.hp = Math.min(m.maxHp, q.hp); m.owner = c.key; m.ownerName = c.name; m.follow = q.follow !== false; m.state = m.follow ? 'idle' : 'sit';
    }
    c.send({ t: 'journal', pages: p.journal });
  };

  // ---- Sổ Sinh Vật: aim at a species for OBSERVE_S seconds within range and its page fills in, once ----
  P.onLook = function (c, msg) {
    const p = c.player, m = p && !p.dead ? this.mobs.get(msg.id) : null;
    if (!m || m.boss || m.hp <= 0 || m.dim !== p.dim || !JOURNAL[m.sp]) { c.look = null; return; }
    const vx = m.pos[0] - p.pos[0], vy = m.pos[1] + 0.5 - (p.pos[1] + 1.6), vz = m.pos[2] - p.pos[2], d = Math.hypot(vx, vy, vz);
    if (d > OBSERVE_RANGE) { c.look = null; return; }
    const cp = Math.cos(p.pitch || 0), dot = (Math.cos(p.yaw || 0) * cp * vx + Math.sin(p.pitch || 0) * vy + Math.sin(p.yaw || 0) * cp * vz) / Math.max(d, 0.1);
    if (dot < Math.cos(0.12 + 1.1 / Math.max(d, 2))) { c.look = null; return; }   // the aim is not on it
    const now = Date.now(); let L = c.look;
    if (L && L.sp === m.sp && now - L.last < 1500) { L.acc += Math.min(now - L.last, 1000); L.last = now; } else L = c.look = { sp: m.sp, acc: 0, last: now, beh: new Set(), st: new Set() };
    L.beh.add(m.owner ? (m.follow ? 'idle' : 'sit') : m.act ? 'attack' : m.state || 'idle');
    const F = FAUNA[m.sp]; L.st.add(F.life ? (m.age < F.life.adult ? 'young' : m.age > F.life.span * 0.8 ? 'old' : 'adult') : 'adult');
    const j = p.journal ??= {}, page = j[m.sp];
    if (page) { let ch = false; for (const b of L.beh) if (!page.beh.includes(b)) { page.beh.push(b); ch = true; } for (const s of L.st) if (!page.st.includes(s)) { page.st.push(s); ch = true; } if (ch) c.send({ t: 'journal', pages: j }); return; }
    if (L.acc < OBSERVE_S * 1000) return;
    const xp = pageXp(m.sp); j[m.sp] = { at: +this.days().toFixed(3), beh: [...L.beh], st: [...L.st] };
    this.grantXp(c, xp, 'journal'); this.invDirty = true;
    const ink = pageInk(m.sp), left = addItem(p.inv, ITEM.bot_muc, ink); if (left) this.spawnDrop(c.key, p.dim, p.pos.slice(), { id: ITEM.bot_muc, n: left }, 0); this.sendInv(c);   // W-7.6
    c.send({ t: 'journal', pages: j }); c.send({ t: 'journalPage', sp: m.sp, xp, ink });
    c.look = null;
  };
}
