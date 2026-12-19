// Mô phỏng Tiệm Máy Gắp: xác định (RNG có hạt giống), bước thời gian cố định, không đụng THREE/DOM.
// Bot chạy headless dùng chính file này (tools/balance.js, test/tiem-may-gap-sim.js).
import {
  AISLE, SLOT_X, STAND_X, AREA_Z, DOOR, ENTRY, COUNTER, WAREHOUSE, TRAY, CRATE, QUEUE, TIERS, PRIZES, PRIZE_BY_TIER, PIT_ODDS,
  MACHINES, CUSTOMERS, WORKER_ROLES, PADS, PAD_BY_ID, SLOTS, START_MACHINE, UPGRADES, WORKER_UP_COST, WORKER_MAX, MECH_BASE_INT, ECON, SNACK_SLOT,
  PIT_ODDS_MECH, ALBUM_SETS, LEGACY_PRIZE, PASS_FREE,
} from './data.js';

export const SAVE_VERSION = 1;
export const DT = 1 / 30;

function mulberry(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function freshState(seed = 1) {
  return {
    v: SAVE_VERSION, seed, rngN: 0, t: 0,
    cash: 0, gems: 0, tickets: 0, earned: 0,
    area: 1, padsDone: {}, padPaid: {},
    machines: [{ id: START_MACHINE.id, slot: START_MACHINE.slot, type: START_MACHINE.type, stock: ['ginger', 'gingerw', 'ginger'], pile: 0, skin: '' }],
    counterPile: 0, snackPile: 0, tray: [],
    p: { x: 0, z: 4.7, carry: ['ginger', 'gingerw'] },
    up: { bag: 0, speed: 0, radius: 0, grab: 0, fee: 0, stock: 0 },
    workers: [],
    boostLeft: 0, passUntil: 0, golden: false, vipOwned: false,
    daily: { last: '' }, sessions: 1, lastSeen: 0, lastDay: '',
    flags: {}, stats: { plays: 0, caught: 0, customers: 0, lost: 0, delivered: 0, byTier: [0, 0, 0, 0] },
    mood: 1,
    born: 0, album: {}, albumClaimed: {}, branches: 0, passFree: 0, passPopups: 0,
  };
}

export function createSim({ seed = 1, saved = null, nowMs = () => Date.now() } = {}) {
  const S = saved ? Object.assign(freshState(seed), saved) : freshState(seed);
  S.up = Object.assign({ bag: 0, speed: 0, radius: 0, grab: 0, fee: 0, stock: 0 }, S.up);
  S.stats = Object.assign(freshState().stats, S.stats);
  if (!S.born) S.born = nowMs();
  S.album = S.album || {}; S.albumClaimed = S.albumClaimed || {};
  const fixId = id => PRIZES[id] ? id : (LEGACY_PRIZE[id] || 'ginger');
  for (const m of S.machines) m.stock = m.stock.map(fixId);
  S.tray = S.tray.map(fixId); S.p.carry = S.p.carry.map(fixId);
  const rnd = mulberry(S.seed * 7919 + 17);
  for (let i = 0; i < S.rngN; i++) rnd();           // đưa RNG về đúng vị trí đã lưu
  const R = () => { S.rngN++; return rnd(); };
  const sim = { S, events: [], customers: [], padWait: {}, listeners: [], claw: null, nowMs };
  let nextId = saved ? 1000 : 1, spawnT = 1.5, trayT = 0, deliverT = 0, collectT = 0;
  const emit = (t, d = {}) => { const e = { t, ...d }; sim.events.push(e); for (const f of sim.listeners) f(e); };
  sim.emit = emit;

  // ---------- Tra cứu ----------
  const lvl = k => S.up[k];
  const upVal = k => UPGRADES[k].vals[S.up[k]];
  const bagCap = () => upVal('bag') + (passActive() ? 2 : 0);
  const speed = () => upVal('speed');
  const passActive = () => S.passUntil > nowMs();
  const albumBonus = () => ALBUM_SETS.reduce((a, st, i) => a + (S.albumClaimed[i] ? st.bonus : 0), 0);
  const branchMult = () => 1 + ECON.branchMult * (S.branches || 0);
  const incomeMult = () => upVal('fee') * (S.boostLeft > 0 ? ECON.boostMult : 1) * (passActive() ? ECON.passMult : 1) * (S.golden ? 1.1 : 1) * (1 + albumBonus()) * branchMult();
  sim.albumBonus = albumBonus; sim.branchMult = branchMult;
  sim.dayNo = () => sim.dayOverride != null ? sim.dayOverride : Math.floor((nowMs() - S.born) / 86400000) + 1;
  const attractDeco = () => PADS.reduce((a, p) => a + (p.kind === 'deco' && S.padsDone[p.id] ? p.attract : 0), 0);
  const machineCap = m => MACHINES[m.type].cap + upVal('stock');
  const maxTier = m => m.stock.reduce((a, id) => Math.max(a, PRIZES[id].tier), -1);
  const slotOf = m => SLOTS[m.slot];
  const hasSnack = () => !!S.padsDone.p5;
  sim.hasSnack = hasSnack; sim.bagCap = bagCap; sim.machineCap = machineCap; sim.maxTier = maxTier; sim.incomeMult = incomeMult; sim.upVal = upVal; sim.passActive = passActive;
  sim.slotOf = slotOf;
  const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  function pickTier(odds, vip) {
    let r = R(); if (vip) r *= 0.62;
    let c = 0; for (let i = 0; i < 4; i++) { c += odds[i]; if (r < c) return i; } return 0;
  }
  function pickPrize(tier) { const l = PRIZE_BY_TIER[tier]; return l[Math.floor(R() * l.length)]; }
  const hasMech = () => S.workers.some(w => w.role === 'mechanic');
  const pitOdds = () => (hasMech() ? PIT_ODDS_MECH : PIT_ODDS)[Math.min(S.area, 3) - 1];

  // ---------- Hố gắp (kỹ năng) ----------
  const PIT = { w: 0.75, d: 0.4 };
  sim.PIT = PIT;
  function newPit() {
    const pit = [];
    for (let i = 0; i < 14; i++) pit.push(spawnPit(pit));
    return pit;
  }
  function spawnPit(pit) {
    for (let k = 0; k < 20; k++) {
      const x = (R() * 2 - 1) * PIT.w * 0.95, z = (R() * 2 - 1) * PIT.d * 0.9;
      if (pit.every(o => Math.hypot(o.x - x, o.z - z) > 0.17)) { const tier = pickTier(pitOdds()); return { x, z, tier, prize: pickPrize(tier), id: nextId++ }; }
    }
    const tier = pickTier(pitOdds()); return { x: (R() * 2 - 1) * PIT.w, z: (R() * 2 - 1) * PIT.d, tier, prize: pickPrize(tier), id: nextId++ };
  }
  sim.claw = { phase: 'off', x: 0, z: 0, y: 1, t: 0, pit: newPit(), result: null, cd: 0, attempts: 0, taps: 0 };
  const C = sim.claw;
  const clawRadius = () => upVal('radius');
  function clawStart() { C.phase = 'sweepX'; C.t = R() * 3; C.result = null; C.y = 1; }
  sim.clawTap = () => {
    if (C.phase === 'sweepX') { C.phase = 'sweepZ'; C.t = R() * 3; C.lockX = C.x; C.taps++; emit('sfx', { n: 'tap' }); return true; }
    if (C.phase === 'sweepZ') { C.phase = 'drop'; C.t = 0; C.lockZ = C.z; C.taps++; emit('sfx', { n: 'tap' }); return true; }
    return false;
  };
  sim.clawActive = () => C.phase !== 'off';
  // Mục tiêu đang nhắm: quà bậc cao nhất trong vòng tròn (hoà thì quà gần tâm nhất). Vòng sáng đổi màu theo bậc của nó, và đó đúng là quà sẽ kẹp.
  function aimPoint() { return C.phase === 'sweepX' ? { x: C.x, z: 0 } : C.phase === 'sweepZ' ? { x: C.lockX, z: C.z } : { x: C.lockX ?? C.x, z: C.lockZ ?? C.z }; }
  function inRing(a, r) { return C.pit.map(o => ({ o, d: Math.hypot(o.x - a.x, o.z - a.z) })).filter(e => e.d <= r); }
  sim.aimTargets = (a = aimPoint(), r = clawRadius()) => {
    const near = inRing(a, r);
    if (sim.grabRule === 'nearest') near.sort((p, q) => p.d - q.d); else near.sort((p, q) => (q.o.tier - p.o.tier) || (p.d - q.d));
    return near.map(e => e.o);
  };
  function clawUpdate(dt) {
    if (C.phase === 'off') return;
    C.target = (C.phase === 'sweepZ' || C.phase === 'sweepX' || C.phase === 'drop') ? (sim.aimTargets()[0] || null) : C.target;
    if (C.phase === 'sweepX') { C.t += dt; C.x = Math.sin(C.t * 2 * Math.PI / ECON.clawPeriodX) * PIT.w; C.z = 0; }
    else if (C.phase === 'sweepZ') { C.t += dt; C.x = C.lockX; C.z = Math.sin(C.t * 2 * Math.PI / ECON.clawPeriodZ) * PIT.d; }
    else if (C.phase === 'drop') {
      C.t += dt; C.y = Math.max(0, 1 - C.t / 0.45);
      if (C.y <= 0) { C.phase = 'grab'; C.t = 0; clawGrab(); }
    } else if (C.phase === 'grab') { C.t += dt; if (C.t > 0.3) { C.phase = 'rise'; C.t = 0; } }
    else if (C.phase === 'rise') {
      C.t += dt; C.y = Math.min(1, C.t / 0.5);
      if (C.y >= 1) { C.phase = 'result'; C.t = 0; }
    } else if (C.phase === 'result') {
      C.t += dt;
      if (C.t > 0.55) { C.attempts++; if (sim.clawHold) { C.phase = 'off'; } else clawStart(); }
    }
  }
  function clawGrab() {
    const r = clawRadius(), want = upVal('grab');
    const near = sim.aimTargets({ x: C.x, z: C.z }, r).slice(0, want).map(o => ({ o }));
    C.result = near.map(e => e.o);
    if (!near.length) { C.miss = true; emit('sfx', { n: 'drop' }); emit('claw_miss', {}); return; }
    C.miss = false;
    for (const e of near) {
      const i = C.pit.indexOf(e.o); C.pit.splice(i, 1); C.pit.push(spawnPit(C.pit));
      S.stats.caught++; S.stats.byTier[e.o.tier]++; S.stats.byHand = (S.stats.byHand || 0) + 1; S.stats.handTier = S.stats.handTier || [0, 0, 0, 0]; S.stats.handTier[e.o.tier]++;
      noteAlbum(e.o.prize);
      if (S.p.carry.length < bagCap()) S.p.carry.push(e.o.prize); else S.tray.push(e.o.prize);
      emit('caught', { prize: e.o.prize, tier: e.o.tier, x: WAREHOUSE.x + e.o.x, z: WAREHOUSE.z + e.o.z });
    }
    emit('sfx', { n: e0tier(near) >= 2 ? 'prize' : 'win' });
  }
  function noteAlbum(prize) { if (!S.album[prize]) { S.album[prize] = 1; emit('album_new', { prize, tier: PRIZES[prize].tier }); } else S.album[prize]++; }
  const e0tier = near => near.reduce((a, e) => Math.max(a, e.o.tier), 0);

  // ---------- Người chơi ----------
  const P = S.p;
  P.tx = null; P.tz = null; P.dx = 0; P.dz = 0; P.moving = false; P.face = 0;
  sim.leaveClaw = () => { if (C.phase !== 'off' || sim.clawHold === false) { sim.moveTo(1.0, 4.95); } };
  sim.moveTo = (x, z) => { P.tx = x; P.tz = z; if (C.phase !== 'off') clawStop(); };
  sim.setDir = (dx, dz) => { P.dx = dx; P.dz = dz; if ((dx || dz) && C.phase !== 'off') clawStop(); };
  function clawStop() { C.phase = 'off'; sim.clawHold = true; }
  const zMin = () => AREA_Z[S.area - 1].min + 0.35;
  function movePlayer(dt) {
    let vx = 0, vz = 0;
    if (P.dx || P.dz) { const l = Math.hypot(P.dx, P.dz); vx = P.dx / l; vz = P.dz / l; P.tx = null; }
    else if (P.tx !== null) {
      const d = dist(P.x, P.z, P.tx, P.tz);
      if (d < 0.06) { P.tx = null; } else { vx = (P.tx - P.x) / d; vz = (P.tz - P.z) / d; }
    }
    const sp = speed();
    if (vx || vz) {
      let step = sp * dt;
      if (P.tx !== null) step = Math.min(step, dist(P.x, P.z, P.tx, P.tz));
      P.x += vx * step; P.z += vz * step; P.face = Math.atan2(vx, vz);
      P.moving = true;
    } else P.moving = false;
    P.x = Math.max(-3.2, Math.min(3.2, P.x)); P.z = Math.max(zMin(), Math.min(5.5, P.z));
  }

  // ---------- Khách ----------
  const route = (a, b) => {
    const pts = [];
    if (Math.abs(a.x) > 0.4) pts.push({ x: AISLE, z: a.z });
    pts.push({ x: AISLE, z: b.z });
    pts.push({ x: b.x, z: b.z });
    return pts;
  };
  function spawnCustomer() {
    const pool = []; for (let a = 1; a <= S.area; a++) pool.push(...CUSTOMERS[a].map(n => 'characters/character-' + n));
    const c = {
      id: nextId++, model: pool[Math.floor(R() * pool.length)], x: DOOR.x, z: DOOR.z, state: 'enter', t: 0, path: [], plays: 1 + Math.floor(R() * 3), done: 0,
      machine: null, bubble: null, snack: R() < ECON.snackChance, speedMul: 0.9 + R() * 0.25, wait: 0, face: Math.PI,
    };
    c.path = [{ x: ENTRY.x, z: ENTRY.z }];
    sim.customers.push(c); S.stats.customers++;
    emit('customer', { id: c.id });
    return c;
  }
  const queue = [];
  const bubble = (c, e) => { c.bubble = { e, t: 1.6 }; emit('bubble', { id: c.id, e, x: c.x, z: c.z }); };
  const stationFree = m => !m.busy && m.stock.length > 0;
  function chooseMachine(c) {
    const cand = S.machines.filter(m => stationFree(m) && !m.reserved);
    if (!cand.length) return null;
    let tot = 0; const w = cand.map(m => { const v = 1 + maxTier(m) * 0.9; tot += v; return v; });
    let r = R() * tot; for (let i = 0; i < cand.length; i++) { r -= w[i]; if (r <= 0) return cand[i]; }
    return cand[cand.length - 1];
  }
  function walk(c, dt) {
    const sp = ECON.walk * c.speedMul;
    while (c.path.length) {
      const tp = c.path[0], d = dist(c.x, c.z, tp.x, tp.z);
      const step = sp * dt;
      if (d <= step) { c.x = tp.x; c.z = tp.z; c.path.shift(); dt -= d / sp; if (dt <= 0) return false; }
      else { c.x += (tp.x - c.x) / d * step; c.z += (tp.z - c.z) / d * step; c.face = Math.atan2(tp.x - c.x, tp.z - c.z); return false; }
    }
    return true;
  }
  function pay(kind, amount, from) {
    const v = Math.round(amount * incomeMult() * 100) / 100;
    if (kind === 'counter') S.counterPile += v; else if (kind === 'snack') S.snackPile += v; else kind.pile += v;
    emit('pay', { amount: v, x: from.x, z: from.z, kind: kind === 'counter' ? 'counter' : kind === 'snack' ? 'snack' : kind.slot });
  }
  const tokenPrice = () => ECON.tokenPrice[S.area - 1];
  function updateCustomer(c, dt) {
    if (c.bubble) { c.bubble.t -= dt; if (c.bubble.t <= 0) c.bubble = null; }
    switch (c.state) {
      case 'enter': {
        if (!walk(c, dt)) break;
        if (queue.length >= QUEUE.length) { c.state = 'leave'; c.path = [{ x: DOOR.x, z: DOOR.z }]; break; }
        queue.push(c); c.state = 'queue'; c.path = []; c.qi = -1;
        break;
      }
      case 'queue': {
        const i = queue.indexOf(c);
        if (c.qi !== i) { c.qi = i; c.path = route({ x: c.x, z: c.z }, QUEUE[i]); if (i > 0) c.path = [{ x: AISLE, z: QUEUE[i].z }, QUEUE[i]]; }
        if (!walk(c, dt)) break;
        if (i === 0) { c.state = 'buy'; c.t = 0; }
        break;
      }
      case 'buy': {
        c.t += dt;
        if (c.t >= 0.7) {
          queue.shift();
          pay('counter', tokenPrice() * c.plays, COUNTER);
          emit('sfx', { n: 'click' });
          c.state = 'choose'; c.wait = 0;
        }
        break;
      }
      case 'choose': {
        const m = chooseMachine(c);
        if (m) { m.reserved = c.id; c.machine = m; c.path = route({ x: c.x, z: c.z }, { x: slotOf(m).ux, z: slotOf(m).uz }); c.state = 'toMachine'; break; }
        c.wait += dt;
        if (c.wait > ECON.patience) { S.stats.lost++; bubble(c, '😠'); S.mood = Math.max(0.7, S.mood - 0.04); c.state = 'leave'; c.path = route({ x: c.x, z: c.z }, DOOR); break; }
        if (c.wait > 1.2 && !c.warn) { c.warn = true; bubble(c, '🥺'); }
        break;
      }
      case 'toMachine': {
        if (!walk(c, dt)) break;
        const m = c.machine; m.busy = c.id; m.reserved = 0; c.state = 'play'; c.t = 0; c.face = slotOf(m).side > 0 ? -Math.PI / 2 : Math.PI / 2;
        if (m.stock.length === 0) { m.busy = 0; c.machine = null; c.state = 'choose'; c.wait = 0; }
        else emit('play_start', { slot: m.slot, id: c.id });
        break;
      }
      case 'play': {
        c.t += dt; const m = c.machine;
        if (c.t >= MACHINES[m.type].play) {
          // trả quà: lấy món bậc cao nhất? không: ngẫu nhiên, ưu tiên không lộ mánh
          const i = Math.floor(R() * m.stock.length); const prize = m.stock.splice(i, 1)[0];
          const tier = PRIZES[prize].tier;
          const fee = MACHINES[m.type].fee * TIERS[tier].mult;
          pay(m, fee, { x: slotOf(m).x, z: slotOf(m).z });
          S.stats.plays++;
          m.busy = 0; c.machine = null; c.done++;
          bubble(c, ['😀', '😍', '🤩', '🥳'][tier]);
          emit('play_end', { slot: m.slot, tier, prize, x: slotOf(m).x, z: slotOf(m).z, id: c.id });
          emit('sfx', { n: tier >= 2 ? 'prize' : 'coin' });
          S.mood = Math.min(1.25, S.mood + 0.01);
          if (c.done < c.plays) { c.state = 'choose'; c.wait = 0; c.warn = false; }
          else if (c.snack && hasSnack()) { const sl = SLOTS[SNACK_SLOT]; c.state = 'toSnack'; c.path = route({ x: c.x, z: c.z }, { x: sl.ux, z: sl.uz }); }
          else { c.state = 'leave'; c.path = route({ x: c.x, z: c.z }, DOOR); }
        }
        break;
      }
      case 'toSnack': {
        if (!walk(c, dt)) break;
        c.state = 'snack'; c.t = 0; break;
      }
      case 'snack': {
        c.t += dt;
        if (c.t >= 1.0) { const sl = SLOTS[SNACK_SLOT]; pay('snack', ECON.snackPrice[S.area - 1], sl); bubble(c, '😋'); c.state = 'leave'; c.path = route({ x: c.x, z: c.z }, DOOR); }
        break;
      }
      case 'leave': { if (walk(c, dt)) c.state = 'gone'; break; }
    }
  }
  function attract() {
    let a = 1 + attractDeco();
    for (const m of S.machines) { const t = maxTier(m); if (t >= 0) a += 0.2 + TIERS[t].attract * 1.2; }
    a *= S.mood;
    return a;
  }
  sim.attract = attract;
  const totalStock = () => S.machines.reduce((a, m) => a + m.stock.length, 0);
  sim.totalStock = totalStock;

  // ---------- Nhân viên ----------
  function workerRate(w) { return 1 + 0.3 * (w.lvl - 1); }
  function addWorker(role, vip = false) {
    const sp = (role === 'mechanic' || role === 'vip') ? { x: WAREHOUSE.x - 1.1, z: WAREHOUSE.z + 0.9 } : { x: TRAY.ux, z: TRAY.uz + 0.3 };
    const w = { id: nextId++, role, lvl: 1, vip, x: sp.x, z: sp.z, st: 'idle', t: 0, carry: [], path: [], target: null, home: sp };
    S.workers.push(w); return w;
  }
  sim.addWorker = addWorker;
  const mechInt = w => MECH_BASE_INT / workerRate(w) * (w.role === 'vip' ? 0.32 : 1);
  function walkW(w, dt) { const sp = 2.1 * (w.role === 'runner' || w.role === 'cashier' ? workerRate(w) ** 0.5 : 1); return walkSpeed(w, dt, sp); }
  function walkSpeed(o, dt, sp) {
    while (o.path.length) {
      const tp = o.path[0], d = dist(o.x, o.z, tp.x, tp.z), step = sp * dt;
      if (d <= step) { o.x = tp.x; o.z = tp.z; o.path.shift(); dt -= d / sp; if (dt <= 0) return false; }
      else { o.x += (tp.x - o.x) / d * step; o.z += (tp.z - o.z) / d * step; o.face = Math.atan2(tp.x - o.x, tp.z - o.z); return false; }
    }
    return true;
  }
  function updateWorker(w, dt) {
    if (w.role === 'mechanic' || w.role === 'vip') {
      w.t += dt;
      if (w.t >= mechInt(w)) {
        w.t = 0;
        if (S.tray.length < 14) {
          const tier = w.role === 'vip' ? pickTier([0.45, 0.4, 0.15, 0]) : 0;
          const prize = pickPrize(tier); S.tray.push(prize); noteAlbum(prize);
          S.stats.caught++; S.stats.byTier[tier]++;
          emit('worker_catch', { prize, tier, x: WAREHOUSE.x, z: WAREHOUSE.z, id: w.id });
        }
      }
    } else if (w.role === 'runner') {
      if (w.st === 'idle') {
        if (S.tray.length && S.machines.some(m => m.stock.length + (m.incoming || 0) < machineCap(m))) {
          w.st = 'toTray'; w.path = route({ x: w.x, z: w.z }, { x: TRAY.ux, z: TRAY.uz });
        }
      } else if (w.st === 'toTray') {
        if (walkW(w, dt)) {
          const cap = 3 + w.lvl;
          while (w.carry.length < cap && S.tray.length) w.carry.push(S.tray.shift());
          w.st = w.carry.length ? 'pick' : 'idle';
        }
      } else if (w.st === 'pick') {
        // chọn máy cần hàng nhất
        const need = S.machines.filter(m => m.stock.length < machineCap(m)).sort((a, b) => (a.stock.length / machineCap(a)) - (b.stock.length / machineCap(b)));
        if (!need.length) { w.st = 'idle'; return; }
        w.target = need[0]; const sl = slotOf(w.target);
        w.path = route({ x: w.x, z: w.z }, { x: sl.ux, z: sl.uz }); w.st = 'toMachine';
      } else if (w.st === 'toMachine') {
        if (walkW(w, dt)) { w.st = 'drop'; w.t = 0; }
      } else if (w.st === 'drop') {
        w.t += dt;
        if (w.t > ECON.deliverEvery / workerRate(w)) {
          w.t = 0; const m = w.target;
          if (w.carry.length && m.stock.length < machineCap(m)) { const pr = w.carry.shift(); m.stock.push(pr); S.stats.delivered++; emit('deliver', { slot: m.slot, from: 'worker', x: w.x, z: w.z, prize: pr }); }
          else w.st = w.carry.length ? 'pick' : 'idle';
        }
      }
    } else if (w.role === 'cashier') {
      if (w.st === 'idle') {
        const piles = [{ k: 'counter', v: S.counterPile, x: COUNTER.ux, z: COUNTER.uz }, ...S.machines.map(m => ({ k: m, v: m.pile, x: slotOf(m).ux, z: slotOf(m).uz }))];
        if (hasSnack()) piles.push({ k: 'snack', v: S.snackPile, x: SLOTS[SNACK_SLOT].ux, z: SLOTS[SNACK_SLOT].uz });
        piles.sort((a, b) => b.v - a.v);
        if (piles[0].v > 0.5) { w.target = piles[0]; w.path = route({ x: w.x, z: w.z }, piles[0]); w.st = 'go'; }
        else if (dist(w.x, w.z, w.home.x, w.home.z) > 0.3 && !w.path.length) w.path = route({ x: w.x, z: w.z }, w.home);
        else walkW(w, dt);
      } else if (w.st === 'go') {
        if (walkW(w, dt)) { collectPile(w.target.k, w.target.x, w.target.z, true); w.st = 'idle'; }
      }
    }
    if (w.role === 'mechanic' || w.role === 'vip') { /* đứng yên tại kho */ }
  }
  const pileOf = k => k === 'counter' ? S.counterPile : k === 'snack' ? S.snackPile : k.pile;
  function collectPile(k, x, z, byWorker) {
    const v = pileOf(k); if (v <= 0) return 0;
    if (k === 'counter') S.counterPile = 0; else if (k === 'snack') S.snackPile = 0; else k.pile = 0;
    S.cash += v; S.earned += v;
    emit('collect', { amount: v, x, z, worker: !!byWorker, kind: k === 'counter' ? 'counter' : k === 'snack' ? 'snack' : k.slot });
    emit('sfx', { n: 'coin' });
    return v;
  }

  // ---------- Ô mở khoá ----------
  const padLocked = p => !!p.minDay && sim.dayNo() < p.minDay;
  sim.padLocked = padLocked;
  const padVisible = (p, ignoreDay) => {
    if (S.padsDone[p.id]) return false;
    if (p.area > S.area) return false;
    if (!ignoreDay && padLocked(p)) return false;
    const i = PADS.indexOf(p);
    // ô hiện khi 2 ô chưa xong trước đó đã xong hết (tối đa 3 ô hiện cùng lúc trong cùng khu)
    let open = 0;
    for (let k = 0; k < i; k++) { const q = PADS[k]; if (q.area === p.area && !S.padsDone[q.id]) open++; }
    return open < 2;
  };
  sim.padVisible = padVisible;
  sim.visiblePads = () => PADS.filter(p => padVisible(p));
  // ô đang chờ ngày mở (hiện thẻ khoá): ô chưa xong, đã tới khu, bị khoá theo ngày
  sim.lockedPads = () => PADS.filter(p => padVisible(p, true) && padLocked(p));
  sim.nextPadCost = () => { const l = sim.visiblePads().map(p => p.cost - (S.padPaid[p.id] || 0)); if (l.length) return Math.min(...l); const k = PADS.filter(p => padVisible(p, true)).map(p => p.cost); return k.length ? Math.min(...k) : 300; };
  sim.padPos = p => p.slot ? { x: SLOTS[p.slot].x * 0.9, z: SLOTS[p.slot].z } : { x: p.x, z: p.z };
  sim.padUse = p => { const q = sim.padPos(p); return q; };
  sim.padCost = p => p.cost;
  function buyPad(p) {
    S.padsDone[p.id] = true; delete S.padPaid[p.id];
    if (p.kind === 'machine') {
      S.machines.push({ id: 'm' + nextId++, slot: p.slot, type: p.type, stock: [], pile: 0, skin: S.golden && p.type === 'claw' ? 'gold' : '' });
      if (!S.flags.firstMachine) { S.flags.firstMachine = true; emit('first_machine', {}); }
    } else if (p.kind === 'worker') { const first = p.role === 'mechanic' && !hasMech(); addWorker(p.role); if (first) C.pit = newPit(); }
    else if (p.kind === 'gate') { S.area = p.to; emit('feature_unlock', { area: p.to, name: 'khu' + p.to }); }
    emit('pad_done', { id: p.id, kind: p.kind, x: sim.padPos(p).x, z: sim.padPos(p).z, model: p.type || p.deco || p.role });
    emit('sfx', { n: 'unlock' });
  }
  sim.buyPad = buyPad;
  function updatePads(dt) {
    let on = null;
    for (const p of sim.visiblePads()) {
      const q = sim.padPos(p);
      if (dist(P.x, P.z, q.x, q.z) < 0.78) { on = p; break; }
    }
    sim.padOn = on;
    for (const k of Object.keys(sim.padWait)) if (!on || on.id !== k) delete sim.padWait[k];
    if (!on) return;
    const paid = S.padPaid[on.id] || 0, remain = on.cost - paid;
    const rate = Math.max(on.cost / ECON.padRate, 55);
    const amt = Math.min(S.cash, rate * dt, remain);
    if (amt > 0) {
      S.cash -= amt; S.padPaid[on.id] = paid + amt;
      sim.padWait[on.id] = 0;
      emit('pad_pay', { id: on.id, amount: amt, x: P.x, z: P.z });
      if (S.padPaid[on.id] >= on.cost - 1e-6) buyPad(on);
    } else {
      sim.padWait[on.id] = (sim.padWait[on.id] || 0) + dt;
      if (sim.padWait[on.id] > 2 && !on.warned) { on.warned = true; emit('out_of_currency', { pad: on.id, need: remain, have: S.cash }); }
    }
  }

  // ---------- Tương tác vùng của người chơi ----------
  function zones(dt) {
    // lấy quà khỏi khay
    if (dist(P.x, P.z, TRAY.ux, TRAY.uz) < 1.0 && S.tray.length && P.carry.length < bagCap()) {
      trayT += dt;
      if (trayT >= 0.1) { trayT = 0; P.carry.push(S.tray.shift()); emit('sfx', { n: 'tick' }); emit('pickup', { x: TRAY.x, z: TRAY.z }); }
    }
    // giao quà vào máy
    if (P.carry.length) {
      deliverT += dt;
      if (deliverT >= ECON.deliverEvery) {
        for (const m of S.machines) {
          const sl = slotOf(m);
          if (dist(P.x, P.z, sl.ux, sl.uz) < 1.0 && m.stock.length < machineCap(m)) {
            deliverT = 0; const pr = P.carry.shift(); m.stock.push(pr); S.stats.delivered++;
            emit('deliver', { slot: m.slot, from: 'player', x: P.x, z: P.z, prize: pr }); emit('sfx', { n: 'tick' });
            if (!S.flags.delivered) { S.flags.delivered = true; }
            break;
          }
        }
      }
    }
    // nhặt tiền
    collectT += dt;
    if (collectT >= 0.15) {
      collectT = 0;
      if (dist(P.x, P.z, COUNTER.ux, COUNTER.uz) < 1.05) collectPile('counter', COUNTER.x, COUNTER.z);
      if (hasSnack()) { const sl = SLOTS[SNACK_SLOT]; if (dist(P.x, P.z, sl.ux, sl.uz) < 1.05) collectPile('snack', sl.x, sl.z); }
      for (const m of S.machines) { const sl = slotOf(m); if (m.pile > 0 && dist(P.x, P.z, sl.ux, sl.uz) < 1.05) collectPile(m, sl.x, sl.z); }
    }
    // rương vàng mỗi ngày
    if (sim.crateReady() && dist(P.x, P.z, CRATE.x, CRATE.z) < 0.9) sim.claimCrate();
    // vào kho gắp
    if (!P.moving && P.tx === null && dist(P.x, P.z, WAREHOUSE.ux, WAREHOUSE.uz) < 0.45 && C.phase === 'off' && !sim.clawHold) clawStart();
    if (dist(P.x, P.z, WAREHOUSE.ux, WAREHOUSE.uz) > 1.2) sim.clawHold = false;
  }
  sim.crateReady = () => !!sim.dayKey && S.daily.last !== sim.dayKey;
  sim.setDay = k => { sim.dayKey = k; S.lastDay = k; };
  sim.claimCrate = () => {
    if (!sim.crateReady()) return false;
    S.daily.last = sim.dayKey;
    const tier = S.area >= 3 ? 3 : 2; const prize = pickPrize(tier); noteAlbum(prize);
    if (P.carry.length < bagCap()) P.carry.push(prize); else S.tray.push(prize);
    const bonus = Math.round(40 * S.area * S.area * incomeMult());
    S.cash += bonus; S.earned += bonus;
    emit('crate', { prize, tier, bonus, x: CRATE.x, z: CRATE.z });
    emit('sfx', { n: 'prize' });
    return true;
  };

  // ---------- Bước chính ----------
  sim.step = function (dt = DT) {
    S.t += dt;
    if (S.boostLeft > 0) S.boostLeft = Math.max(0, S.boostLeft - dt);
    movePlayer(dt);
    zones(dt);
    clawUpdate(dt);
    updatePads(dt);
    // sinh khách
    spawnT -= dt;
    if (spawnT <= 0) {
      if (sim.customers.length < ECON.custCap && totalStock() > 0) spawnCustomer();
      spawnT = ECON.spawnBase / attract() * (0.8 + R() * 0.4);
    }
    for (const c of sim.customers) updateCustomer(c, dt);
    for (let i = sim.customers.length - 1; i >= 0; i--) if (sim.customers[i].state === 'gone') sim.customers.splice(i, 1);
    for (const w of S.workers) updateWorker(w, dt);
    for (const m of S.machines) m.glow = Math.max(0, maxTier(m));
  };
  // reset cờ cảnh báo khi rời ô
  const _step = sim.step;
  sim.step = function (dt) { _step(dt); if (!sim.padOn) for (const p of PADS) p.warned = false; };

  // ---------- Hành động UI ----------
  sim.upgradeCost = k => UPGRADES[k].cost[S.up[k]] ?? null;
  sim.buyUpgrade = k => { const c = sim.upgradeCost(k); if (c == null || S.cash < c) return false; S.cash -= c; S.up[k]++; emit('upgrade', { k }); emit('sfx', { n: 'unlock' }); return true; };
  sim.workerCost = w => WORKER_UP_COST[w.role][w.lvl - 1] ?? null;
  sim.upgradeWorker = w => { const c = sim.workerCost(w); if (c == null || S.cash < c || w.lvl >= WORKER_MAX) return false; S.cash -= c; w.lvl++; emit('upgrade', { k: 'w' + w.id }); emit('sfx', { n: 'unlock' }); return true; };
  sim.restockAll = () => {
    if (S.gems < 8) return false; S.gems -= 8;
    for (const m of S.machines) while (m.stock.length < machineCap(m)) m.stock.push(pickPrize(pickTier([0.4, 0.4, 0.2, 0])));
    emit('sfx', { n: 'prize' }); return true;
  };
  sim.gemCash = () => { if (S.gems < 20) return false; S.gems -= 20; const v = Math.round(sim.incomePerMin() * 15); S.cash += v; emit('collect', { amount: v, x: P.x, z: P.z, worker: false, kind: 'gem' }); return true; };
  sim.startBoost = secs => { S.boostLeft += secs; };

  // ---------- Ước lượng thu nhập và ngoại tuyến ----------
  sim.supplyRate = () => S.workers.reduce((a, w) => a + ((w.role === 'mechanic' || w.role === 'vip') ? 1 / mechInt(w) : 0), 0);
  sim.demandPlays = () => (1 / (ECON.spawnBase / attract())) * 2.0;
  sim.avgRevenuePlay = () => {
    let sum = 0, n = 0;
    for (const m of S.machines) { sum += MACHINES[m.type].fee * (0.7 * 1 + 0.2 * 2.6 + 0.1 * 7) * 1; n++; }
    return (n ? sum / n : 5) + tokenPrice() * 0.9;
  };
  sim.incomePerMin = () => {
    const plays = Math.min(sim.demandPlays(), sim.supplyRate() + 0.12) * 60;
    return plays * sim.avgRevenuePlay() * incomeMult();
  };
  // Tiền ngoại tuyến: theo thời gian VÀ bị chặn bởi giá ô kế tiếp (1 ô; 1,5 ô nếu xem quảng cáo) để vắng 24 giờ không mua nổi cả khu.
  sim.offlineEarnings = (elapsedSec, ad = false) => {
    const raw = offlineRaw(elapsedSec); if (raw <= 0) return 0;
    const pad = sim.nextPadCost();
    return Math.round(ad ? Math.min(raw * 2, pad * ECON.offlineAdPads) : Math.min(raw, pad * ECON.offlinePads));
  };
  sim.offlineRaw = elapsedSec => offlineRaw(elapsedSec);
  function offlineRaw(elapsedSec) {
    const T = Math.min(elapsedSec, ECON.offlineCap); if (T < 60) return 0;
    const hasRunner = S.workers.some(w => w.role === 'runner'), hasCash = S.workers.some(w => w.role === 'cashier');
    const sup = (sim.supplyRate() * (hasRunner ? 1 : 0.35) + 0.01) * T + totalStock() * 0.5;
    const plays = Math.min(sim.demandPlays() * T, sup);
    return Math.round(plays * sim.avgRevenuePlay() * incomeMult() * ECON.offlineEff * (hasCash ? 1 : 0.6));
  }

  // ---------- Mục tiêu hiện tại (mũi tên dẫn đường) ----------
  sim.objective = () => {
    // 1) ô rẻ nhất đã đủ tiền (kể cả tiền đã đổ dở vào ô) 2) giao quà 3) nhặt tiền 4) lấy khay 5) gắp
    const nextPad = sim.visiblePads().sort((a, b) => a.cost - b.cost)[0];
    const empty = S.machines.filter(m => m.stock.length < Math.min(2, machineCap(m)));
    const pileM = S.machines.find(m => m.pile >= 1);
    if (nextPad && S.cash + (S.padPaid[nextPad.id] || 0) >= nextPad.cost - 1e-6) { const q = sim.padPos(nextPad); return { k: 'pad', text: 'Mở khoá ô mới', x: q.x, z: q.z, pad: nextPad.id }; }
    if (P.carry.length && S.machines.some(m => m.stock.length < machineCap(m))) {
      const m = empty[0] || S.machines.find(m => m.stock.length < machineCap(m)); const sl = slotOf(m);
      return { k: 'deliver', text: 'Giao quà vào máy', x: sl.ux, z: sl.uz };
    }
    if (S.counterPile >= 1 || pileM || (hasSnack() && S.snackPile >= 1)) {
      const sl = SLOTS[SNACK_SLOT], piles = [{ v: S.counterPile, x: COUNTER.ux, z: COUNTER.uz }, { v: hasSnack() ? S.snackPile : 0, x: sl.ux, z: sl.uz }, ...S.machines.map(m => ({ v: m.pile, x: slotOf(m).ux, z: slotOf(m).uz }))].filter(q => q.v >= 1);
      piles.sort((p, q) => q.v - p.v); return { k: 'cash', text: 'Nhặt tiền', x: piles[0].x, z: piles[0].z };
    }
    if (S.tray.length && P.carry.length < bagCap()) return { k: 'tray', text: 'Lấy quà ở khay', x: TRAY.ux, z: TRAY.uz };
    if (empty.length && P.carry.length === 0) return { k: 'catch', text: hasMech() ? 'Gắp quà hiếm ở kho' : 'Gắp quà ở kho', x: WAREHOUSE.ux, z: WAREHOUSE.uz };
    return { k: 'catch', text: hasMech() ? 'Săn quà hiếm ở kho' : 'Gắp thêm quà', x: WAREHOUSE.ux, z: WAREHOUSE.uz };
  };

  // ---------- Album thú bông + mở chi nhánh ----------
  sim.albumSetDone = i => ALBUM_SETS[i].ids.every(id => S.album[id] > 0);
  sim.claimAlbumSet = i => {
    if (S.albumClaimed[i] || !sim.albumSetDone(i)) return false;
    S.albumClaimed[i] = true; S.gems += ALBUM_SETS[i].gems; emit('album_set', { i, gems: ALBUM_SETS[i].gems, bonus: ALBUM_SETS[i].bonus }); emit('sfx', { n: 'prize' }); return true;
  };
  // Pass: đường free
  sim.passFreeReady = () => PASS_FREE.filter((t, i) => i >= S.passFree && S.stats.plays >= t.plays);
  sim.claimPassFree = () => { const l = sim.passFreeReady(); if (!l.length) return 0; const g = l.reduce((a, t) => a + t.gems, 0); S.passFree += l.length; S.gems += g; emit('sfx', { n: 'prize' }); return g; };
  sim.branchReady = () => !!S.padsDone[ECON.branchNeed];
  // Mở chi nhánh mới: tiệm làm lại từ đầu (ô, máy, nhân viên, nâng cấp, tiền), giữ album, ngọc, VIP, mạ vàng, Pass; +50% thu nhập vĩnh viễn mỗi chi nhánh.
  sim.openBranch = () => {
    if (!sim.branchReady()) return false;
    S.branches++;
    S.cash = 0; S.area = 1; S.padsDone = {}; S.padPaid = {}; S.counterPile = 0; S.snackPile = 0; S.tray = [];
    S.machines = [{ id: 'm' + nextId++, slot: START_MACHINE.slot, type: START_MACHINE.type, stock: ['ginger', 'gingerw', 'ginger'], pile: 0, skin: S.golden ? 'gold' : '' }];
    S.up = { bag: 0, speed: 0, radius: 0, grab: 0, fee: 0, stock: 0 };
    S.workers = S.workers.filter(w => w.role === 'vip');
    for (const k of Object.keys(S.flags)) if (k !== 'firstMachine') delete S.flags[k];
    S.flags.firstMachine = true;
    S.p.carry = ['ginger', 'gingerw']; S.p.x = 0; S.p.z = 4.7;
    sim.customers.length = 0; queue.length = 0; C.pit = newPit();
    emit('branch', { n: S.branches }); emit('sfx', { n: 'unlock' });
    return true;
  };
  return sim;
}
