// M7: a vehicle as a rigid body of 1 m blocks, stepped against the voxel world (ported from the P2 prototype,
// proto/lib/body.js, and made allocation-free: typed arrays, scalar maths, no vectors made per step).
// Forces: gravity, buoyancy of every block and of the dry hull air (the displaced water volume), water drag, balloon
// lift (hot air from the burners), thrusters along their axis, wings / flaps / rudders as flat plates (lift up to the
// stall at 15°, then a flat plate), air drag by projected area. Contacts: block corners inside solid world cells,
// sequential impulses with friction, one positional correction. Units: m, t, s, kN.
// world: { peek(x, y, z) -> block id, -1 when the column is not loaded }
// Vehicle frame: +z forward (the pilot seat's look), +y up, +x the pilot's left. cells: [x, y, z, id, ...], core at 0,0,0.
import { SOLID, ID } from '../shared/blocks.js?v=20261214a';
import { PART_OF, vehicleKind } from '../shared/vehicle-parts.js?v=20261214a';

export const G = 9.81, RHO_W = 1.0, RHO_AIR = 0.00122, SUBSTEPS = 3, DT = 1 / 60;
const WATER = ID.water, WATER_TOP = 0.875, STALL = 0.27, DEFL = 0.44;   // the top water cell's surface; stall 15.5°; ±25° of a control surface
const MAXC = 1024;
// contact scratch (one body steps at a time)
const cR = new Float64Array(MAXC * 3), cN = new Float64Array(MAXC * 3), cPen = new Float64Array(MAXC), cW = new Float64Array(MAXC * 3), cK = new Float64Array(MAXC);
const t3 = new Float64Array(3), u3 = new Float64Array(3);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const FB = new Float64Array(2);   // the face a corner leaves its solid cell through: [distance, face]
function face(world, d, k, nx, ny, nz) { if (d < FB[0]) { const nb = world.peek(nx, ny, nz); if (!(nb > 0 && SOLID[nb])) { FB[0] = d; FB[1] = k; } } }

export class VBody {
  constructor(cells, { ceiling = 172 } = {}) {
    const n = cells.length / 4; this.n = n; this.cells = Int16Array.from(cells);
    let m = 0, cx = 0, cy = 0, cz = 0;
    const rho = this.rho = new Float32Array(n), counts = { n, liftProps: 0 };
    for (let i = 0; i < n; i++) { const P = PART_OF[cells[i * 4 + 3]] || { rho: 0.6, base: '?' }; const r = P.rho; rho[i] = r; m += r; cx += r * (cells[i * 4] + 0.5); cy += r * (cells[i * 4 + 1] + 0.5); cz += r * (cells[i * 4 + 2] + 0.5); counts[P.base] = (counts[P.base] || 0) + 1; if (P.thrust && P.medium === 'air' && P.axis && P.axis[1]) counts.liftProps++; }
    this.mass = m; this.com = [cx / m, cy / m, cz / m]; this.minY = 1e9; for (let i = 0; i < n; i++) this.minY = Math.min(this.minY, cells[i * 4 + 1]); this.counts = counts; this.kind = vehicleKind(counts);
    const bp = this.bp = new Float32Array(n * 3), I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const x = cells[i * 4] + 0.5 - this.com[0], y = cells[i * 4 + 1] + 0.5 - this.com[1], z = cells[i * 4 + 2] + 0.5 - this.com[2], r = rho[i];
      bp[i * 3] = x; bp[i * 3 + 1] = y; bp[i * 3 + 2] = z;
      I[0] += r / 6 + r * (y * y + z * z); I[4] += r / 6 + r * (x * x + z * z); I[8] += r / 6 + r * (x * x + y * y);
      I[1] -= r * x * y; I[2] -= r * x * z; I[5] -= r * y * z;
    }
    I[3] = I[1]; I[6] = I[2]; I[7] = I[5]; this.I = I; this.invI = inv3(I); this.Iavg = (I[0] + I[4] + I[8]) / 3;
    // parts
    this.thr = []; this.aero = []; this.rudders = []; this.balloons = []; this.burners = 0; this.tank = 0; this.seats = []; this.liftCap = 0; this.balloonCap = 0;
    for (let i = 0; i < n; i++) {
      const id = cells[i * 4 + 3], P = PART_OF[id]; if (!P) continue;
      const x = bp[i * 3], z = bp[i * 3 + 2];
      if (P.seat) this.seats.push({ x: cells[i * 4] + 0.5, y: cells[i * 4 + 1] + 0.45, z: cells[i * 4 + 2] + 0.5, pilot: P.seat === 2, cell: [cells[i * 4], cells[i * 4 + 1], cells[i * 4 + 2]] });
      if (P.tank) this.tank += P.tank;
      if (P.burner) this.burners++;
      if (P.lift) { this.balloons.push(i); this.balloonCap += P.lift * G; }
      if (P.thrust) {
        const ax = P.axis || [0, 0, 1], role = ax[1] ? 'lift' : ax[2] ? 'fwd' : 'side';
        this.thr.push({ i, role, thrust: role === 'lift' && P.liftThrust ? P.liftThrust : P.thrust, medium: P.medium, burn: P.burn || 0, vmax: P.vmax || 0, dx: ax[0] ? (z < 0 ? 1 : -1) : 0, dy: ax[1], dz: ax[2], arm: z });
        if (role === 'lift') this.liftCap += role === 'lift' && P.liftThrust ? P.liftThrust : P.thrust;
      }
      if (P.wing || P.flap) {
        const tail = z < -2.5, ctl = P.flap ? (Math.abs(x) >= 2.5 ? 'roll' : 'pitch') : null;
        this.aero.push({ i, area: P.wing || P.flap, inc: P.wing && !tail ? 0.07 : 0, ctl, sx: x >= 0 ? 1 : -1, sz: z < 0 ? -1 : 1, vert: false });
      }
      if (P.rudder) { this.rudders.push(i); this.aero.push({ i, area: P.rudder, inc: 0, ctl: 'yaw', sx: 1, sz: z < 0 ? -1 : 1, vert: true }); }
    }
    this.seats.sort((a, b) => b.pilot - a.pilot);
    // dry hull air (displaced water volume) and contact samples (corners with an empty cell around them)
    this.air = hullAir(this.cells, this.com);
    this.samples = surfaceCorners(this.cells, this.com);
    let r2 = 0; for (let i = 0; i < n; i++) r2 = Math.max(r2, bp[i * 3] ** 2 + bp[i * 3 + 1] ** 2 + bp[i * 3 + 2] ** 2); this.radius = Math.sqrt(r2) + 0.9;
    // projected areas for air drag: across x (yz), y (xz), z (xy) silhouettes; thin plates (wings, flaps, rudders) count a quarter
    this.area = projected(this.cells);
    this.pos = new Float64Array(3); this.q = new Float64Array([0, 0, 0, 1]); this.vel = new Float64Array(3); this.ang = new Float64Array(3); this.R = new Float64Array(9);
    this.control = { thr: 0, steer: 0, lift: 0, pitch: 0, roll: 0, brake: 0 };
    this.mods = { thrust: 1, stable: 1, mass: 1, lift: 1, speed: 1, ceiling: ceiling };
    this.fuel = 0; this.free = false; this.heat = 0; this.liftCmd = 0; this.holdY = null; this.targetY = null; this.stalled = 0; this.burnRate = 0; this.submerged = 0; this.contacts = 0; this.rest = 0; this.sleeping = false; this.out = false;
    this.friction = this.kind === 'plane' ? 0.06 : 0.6; this.latFriction = this.kind === 'plane' ? 0.8 : this.friction;
    this.updateR();
  }
  updateR() {
    const [x, y, z, w] = this.q, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
  }
  // world vectors of the local axes (columns of R)
  fwd(o) { const R = this.R; o[0] = R[2]; o[1] = R[5]; o[2] = R[8]; return o; }
  left(o) { const R = this.R; o[0] = R[0]; o[1] = R[3]; o[2] = R[6]; return o; }
  up(o) { const R = this.R; o[0] = R[1]; o[1] = R[4]; o[2] = R[7]; return o; }
  // a point of the vehicle frame (cell coordinates) in the world
  toWorld(x, y, z, o = [0, 0, 0]) { const R = this.R, a = x - this.com[0], b = y - this.com[1], c = z - this.com[2]; o[0] = this.pos[0] + R[0] * a + R[1] * b + R[2] * c; o[1] = this.pos[1] + R[3] * a + R[4] * b + R[5] * c; o[2] = this.pos[2] + R[6] * a + R[7] * b + R[8] * c; return o; }
  // world inverse inertia times v, into o
  invIw(vx, vy, vz, o) {
    const R = this.R, J = this.invI;
    const lx = R[0] * vx + R[3] * vy + R[6] * vz, ly = R[1] * vx + R[4] * vy + R[7] * vz, lz = R[2] * vx + R[5] * vy + R[8] * vz;
    const mx = J[0] * lx + J[1] * ly + J[2] * lz, my = J[3] * lx + J[4] * ly + J[5] * lz, mz = J[6] * lx + J[7] * ly + J[8] * lz;
    o[0] = R[0] * mx + R[1] * my + R[2] * mz; o[1] = R[3] * mx + R[4] * my + R[5] * mz; o[2] = R[6] * mx + R[7] * my + R[8] * mz; return o;
  }
  airDensity(y) { const c = this.mods.ceiling; return y <= c - 20 ? 1 : y >= c + 20 ? 0 : (c + 20 - y) / 40; }
  // one server tick: SUBSTEPS steps of DT. Returns the fuel burnt.
  tick(world) { let burnt = 0; for (let s = 0; s < SUBSTEPS; s++) { this.forces(world, DT); this.integrate(DT); this.collide(world); burnt += this.burnRate * DT; } if (!this.free) this.fuel = Math.max(0, this.fuel - burnt); return burnt; }

  forces(world, dt) {
    this.updateR();
    const R = this.R, bp = this.bp, n = this.n, pos = this.pos, vel = this.vel, ang = this.ang, M = this.mods, C = this.control, mass = this.mass;
    let Fx = 0, Fy = -mass * G * M.mass, Fz = 0, Tx = 0, Ty = 0, Tz = 0;
    const add = (fx, fy, fz, rx, ry, rz) => { Fx += fx; Fy += fy; Fz += fz; Tx += ry * fz - rz * fy; Ty += rz * fx - rx * fz; Tz += rx * fy - ry * fx; };
    const fuelOk = this.free || this.fuel > 0;
    let sub = 0; this.burnRate = 0; this.stalled = 0;
    // buoyancy + vertical water damping per block
    for (let i = 0; i < n; i++) {
      const lx = bp[i * 3], ly = bp[i * 3 + 1], lz = bp[i * 3 + 2];
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
      const f = subFrac(world, pos[0] + rx, pos[1] + ry, pos[2] + rz); if (f <= 0) continue;
      sub += f;
      const vy = vel[1] + ang[2] * rx - ang[0] * rz, sp = Math.abs(vy);
      add(0, RHO_W * f * G - vy * f * (0.6 + 0.25 * sp) * Math.max(1, mass / n), 0, rx, ry, rz);
    }
    const air = this.air;
    for (let i = 0; i < air.length; i += 3) {
      const lx = air[i], ly = air[i + 1], lz = air[i + 2];
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
      const f = subFrac(world, pos[0] + rx, pos[1] + ry, pos[2] + rz); if (f > 0) { sub += f; add(0, RHO_W * f * G, 0, rx, ry, rz); }
    }
    this.submerged = sub;
    const fx_ = R[2], fy_ = R[5], fz_ = R[8], lx_ = R[0], ly_ = R[3], lz_ = R[6], ux = R[1], uy = R[4], uz = R[7];
    if (sub > 0) {   // the hull through the water: little drag along the keel, much across it; spin damped by the wetted share
      const A = Math.pow(sub, 2 / 3), vf = vel[0] * fx_ + vel[1] * fy_ + vel[2] * fz_, vs = vel[0] * lx_ + vel[1] * ly_ + vel[2] * lz_;
      const df = 0.5 * RHO_W * 0.04 * A * vf * Math.abs(vf) + 0.2 * A * vf, ds = 0.5 * RHO_W * 0.8 * A * vs * Math.abs(vs) + 0.3 * sub * vs;
      add(-fx_ * df - lx_ * ds, -fy_ * df - ly_ * ds, -fz_ * df - lz_ * ds, 0, 0, 0);
      const d = Math.min(1, sub / n) * this.Iavg * 1.2 * M.stable; Tx -= ang[0] * d; Ty -= ang[1] * d * 0.5; Tz -= ang[2] * d;
    }
    const y0 = pos[1], rhoA = this.airDensity(y0);
    // ---- controllers of the simple kinds: heli collective / attitude, balloon heat --------------------------------------
    const kind = this.kind;
    if (kind === 'heli') {
      const u = C.lift; if (u || this.holdY === null) this.holdY = y0;
      const vyT = u ? u * 4 : clamp((this.holdY - y0) * 0.8, -2, 2), cosT = Math.max(0.5, uy);
      this.liftCmd = clamp((mass * G * M.mass + mass * 2.2 * (vyT - vel[1])) / (this.liftCap * M.thrust * M.lift * Math.max(0.05, rhoA) * cosT), 0, 1);
    } else this.liftCmd = C.lift;
    if (this.balloons.length) {
      if (this.burners) {
        if (C.lift) { this.targetY = y0 + C.lift * 10; this.liftHeld = true; } else if (this.liftHeld || this.targetY === null) { this.targetY = y0 + vel[1]; this.liftHeld = false; }   // held: climb or sink; let go: stay
        const want = mass * G * M.mass + mass * (0.35 * clamp(this.targetY - y0, -12, 12) - 1.2 * vel[1]);
        this.heat = clamp(want / (this.balloonCap * M.lift * Math.max(0.05, rhoA)), 0, 1.25);
        if (!fuelOk) this.heat = Math.max(0, this.heat - 0.5);   // no fuel: the envelope cools, the balloon sinks slowly
        this.burnRate += 0.6 * this.burners * this.heat;
      } else this.heat = 1;
      const L = (this.balloonCap / this.balloons.length) * this.heat * M.lift * rhoA;
      for (const i of this.balloons) { const lx = bp[i * 3], ly = bp[i * 3 + 1], lz = bp[i * 3 + 2]; add(0, L, 0, R[0] * lx + R[1] * ly + R[2] * lz, R[3] * lx + R[4] * ly + R[5] * lz, R[6] * lx + R[7] * ly + R[8] * lz); }
    }
    // ---- thrusters ---------------------------------------------------------------------------------------------------
    let react = 0, sideCap = 0;
    for (const T of this.thr) if (T.role === 'side') sideCap += T.thrust * Math.abs(T.arm);
    const autoYaw = kind === 'heli' || kind === 'balloon';
    let sideCmd = C.steer;
    if (kind === 'heli') {   // tail rotor: cancel the rotors' torque and turn at the asked rate
      const want = this.liftCmd * this.liftCap * 0.2 * M.thrust * rhoA + (C.steer * 0.9 + ang[1]) * this.I[4] * 8;
      sideCmd = sideCap > 0 ? clamp(want / sideCap, -1, 1) : 0;
    }
    if (fuelOk) for (const T of this.thr) {
      const cmd = T.role === 'fwd' ? C.thr : T.role === 'lift' ? this.liftCmd : sideCmd; if (!cmd) continue;
      const i = T.i, lx = bp[i * 3], ly = bp[i * 3 + 1], lz = bp[i * 3 + 2];
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
      const wet = world.peek(Math.floor(pos[0] + rx), Math.floor(pos[1] + ry), Math.floor(pos[2] + rz)) === WATER;
      if ((T.medium === 'water') !== wet) continue;
      // direction: along the axis, signed toward forward / up; side thrusters push so that +steer turns right
      const ax = T.dx * (T.role === 'side' ? 1 : 0), ay = T.dy, az = T.dz;
      const dx = R[0] * ax + R[1] * ay + R[2] * az, dy = R[3] * ax + R[4] * ay + R[5] * az, dz = R[6] * ax + R[7] * ay + R[8] * az;
      let f = T.thrust * M.thrust * cmd * (T.medium === 'air' ? rhoA : 1);
      if (T.vmax) { const along = vel[0] * dx + vel[1] * dy + vel[2] * dz; f *= Math.max(0, 1 - along * Math.sign(cmd) / (T.vmax * M.speed)); }
      add(dx * f, dy * f, dz * f, rx, ry, rz);
      if (T.role === 'lift') react += f * 0.2;
      this.burnRate += T.burn * Math.abs(cmd);
    }
    if (react) { Tx += ux * react; Ty += uy * react; Tz += uz * react; }   // the rotors' reaction turns the body (a tail rotor answers it)
    // ---- control surfaces and wings (flat plates), rudders in water --------------------------------------------------
    const V0 = Math.hypot(vel[0], vel[1], vel[2]);
    for (const S of this.aero) {
      const i = S.i, lx = bp[i * 3], ly = bp[i * 3 + 1], lz = bp[i * 3 + 2];
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
      const vx = vel[0] + ang[1] * rz - ang[2] * ry, vy = vel[1] + ang[2] * rx - ang[0] * rz, vz = vel[2] + ang[0] * ry - ang[1] * rx, V = Math.hypot(vx, vy, vz);
      const wet = world.peek(Math.floor(pos[0] + rx), Math.floor(pos[1] + ry), Math.floor(pos[2] + rz)) === WATER;
      if (wet && S.vert && C.thr && C.steer) { const k = C.steer * S.area * Math.abs(C.thr) * 4 * (S.sz < 0 ? 1 : -1); add(lx_ * k, ly_ * k, lz_ * k, rx, ry, rz); }   // the screw's wash over the rudder turns a slow boat
      if (V < 1) continue;
      if (wet && !S.vert) continue;   // wings under water do nothing useful
      const rho = wet ? RHO_W * 0.5 : RHO_AIR * rhoA;
      // local velocity: the normal (y for plates, x for rudders) and the chord (z)
      const vn = S.vert ? vx * lx_ + vy * ly_ + vz * lz_ : vx * ux + vy * uy + vz * uz, vc = vx * fx_ + vy * fy_ + vz * fz_;
      let alpha = Math.atan2(-vn, Math.abs(vc)) * (vc < 0 ? -1 : 1) + S.inc;
      if (S.ctl === 'pitch') alpha += C.pitch * DEFL * (S.sz < 0 ? -1 : 1);
      else if (S.ctl === 'roll') alpha += C.roll * DEFL * S.sx;
      else if (S.ctl === 'yaw') alpha += C.steer * DEFL * (S.sz < 0 ? 1 : -1);
      const aa = Math.abs(alpha), sg = alpha < 0 ? -1 : 1;
      const CL = aa <= STALL ? 4.4 * alpha : sg * Math.max(0.45, 1.1 * Math.abs(Math.sin(2 * Math.min(aa, 1.5708))) * (aa < 0.45 ? 1.15 : 1));
      const CD = 0.03 + 0.06 * CL * CL + (aa > STALL ? 1.2 * Math.sin(aa) ** 2 : 0);
      if (aa > STALL && S.inc) this.stalled++;
      const qd = 0.5 * rho * V * V * S.area, hx = vx / V, hy = vy / V, hz = vz / V;
      const nx = S.vert ? lx_ : ux, ny = S.vert ? ly_ : uy, nz = S.vert ? lz_ : uz, d = nx * hx + ny * hy + nz * hz;
      let wx = nx - hx * d, wy = ny - hy * d, wz = nz - hz * d; const wl = Math.hypot(wx, wy, wz);
      if (wl > 1e-6) { const k = qd * CL / wl; wx *= k; wy *= k; wz *= k; } else wx = wy = wz = 0;
      add(wx - hx * qd * CD, wy - hy * qd * CD, wz - hz * qd * CD, rx, ry, rz);
    }
    // ---- the simple kinds keep themselves upright (balloon, heli: Eureka-style helm) and turn on A/D -------------------
    if (autoYaw) {
      let tx = 0, tz = 0, tyU = 1;
      if (kind === 'heli') { const h = Math.hypot(fx_, fz_) || 1; tx = fx_ / h * C.thr * 0.3 - (C.thr ? 0 : clamp(vel[0] * 0.08, -0.3, 0.3)); tz = fz_ / h * C.thr * 0.3 - (C.thr ? 0 : clamp(vel[2] * 0.08, -0.3, 0.3)); }   // W tilts the rotor forward; let go, it leans against the drift
      const l = Math.hypot(tx, tyU, tz), dxU = tx / l, dyU = tyU / l, dzU = tz / l;
      const k = this.Iavg * 20 * M.stable, c = this.Iavg * 9 * M.stable;
      Tx += (uy * dzU - uz * dyU) * k - ang[0] * c; Tz += (ux * dyU - uy * dxU) * k - ang[2] * c;
      if (kind === 'balloon') Ty += (-C.steer * 0.5 - ang[1]) * this.Iavg * 2;
    }
    // a plane on its gear steers with the tail wheel (the rudder pedals): a yaw torque that fades in with speed (x 6: at x 1.5
    // the gear's side friction won and the autopilot could not hold a 7 m strip, tests/m7-vehicles "by the keys")
    if (kind === 'plane' && this.contacts && C.steer) Ty -= C.steer * this.I[4] * 6 * clamp(V0 / 6, 0, 1);
    // ---- air drag by silhouette (local axes), a little linear damping ---------------------------------------------
    {
      const A = this.area, vlx = R[0] * vel[0] + R[3] * vel[1] + R[6] * vel[2], vly = R[1] * vel[0] + R[4] * vel[1] + R[7] * vel[2], vlz = R[2] * vel[0] + R[5] * vel[1] + R[8] * vel[2];
      const k = 0.5 * RHO_AIR * rhoA, dlx = -(k * 1.0 * A[0] * Math.abs(vlx) + 0.004 * mass) * vlx, dly = -(k * 1.0 * A[1] * Math.abs(vly) + 0.004 * mass) * vly, dlz = -(k * 0.5 * A[2] * Math.abs(vlz) + 0.004 * mass) * vlz;
      add(R[0] * dlx + R[1] * dly + R[2] * dlz, R[3] * dlx + R[4] * dly + R[5] * dlz, R[6] * dlx + R[7] * dly + R[8] * dlz, 0, 0, 0);
      const ad = this.Iavg * 0.05; Tx -= ang[0] * ad; Ty -= ang[1] * ad; Tz -= ang[2] * ad;
    }
    // integrate velocities (semi-implicit Euler)
    vel[0] += Fx / mass * dt; vel[1] += Fy / mass * dt; vel[2] += Fz / mass * dt;
    this.invIw(Tx, Ty, Tz, t3); ang[0] += t3[0] * dt; ang[1] += t3[1] * dt; ang[2] += t3[2] * dt;
    const w = Math.hypot(ang[0], ang[1], ang[2]); if (w > 6) { ang[0] *= 6 / w; ang[1] *= 6 / w; ang[2] *= 6 / w; }
  }
  integrate(dt) {
    const p = this.pos, v = this.vel, w = this.ang, q = this.q;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    const x = q[0], y = q[1], z = q[2], s = q[3], h = 0.5 * dt;
    q[0] += h * (w[0] * s + w[1] * z - w[2] * y); q[1] += h * (w[1] * s + w[2] * x - w[0] * z); q[2] += h * (w[2] * s + w[0] * y - w[1] * x); q[3] += h * (-w[0] * x - w[1] * y - w[2] * z);
    const l = Math.hypot(q[0], q[1], q[2], q[3]); q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
    this.updateR();
  }
  // corners inside solid world cells -> contacts (normal: the nearest face with an empty neighbour), sequential impulses
  collide(world) {
    const S = this.samples, R = this.R, pos = this.pos; let nc = 0;
    for (let i = 0; i < S.length && nc < MAXC; i += 3) {
      const lx = S[i], ly = S[i + 1], lz = S[i + 2];
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz;
      const wx = pos[0] + rx, wy = pos[1] + ry, wz = pos[2] + rz, x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
      const id = world.peek(x, y, z); if (id <= 0 || !SOLID[id]) continue;
      // candidate faces: distance to leave the cell through it, if the neighbour there is free
      FB[0] = 9; FB[1] = 3;
      face(world, y + 1 - wy, 3, x, y + 1, z); face(world, wy - y, 2, x, y - 1, z); face(world, wx - x, 0, x - 1, y, z); face(world, x + 1 - wx, 1, x + 1, y, z); face(world, wz - z, 4, x, y, z - 1); face(world, z + 1 - wz, 5, x, y, z + 1);
      let best = FB[0]; const bn = FB[1]; if (best === 9) best = y + 1 - wy;
      const o = nc * 3; cR[o] = rx; cR[o + 1] = ry; cR[o + 2] = rz; cN[o] = bn === 0 ? -1 : bn === 1 ? 1 : 0; cN[o + 1] = bn === 2 ? -1 : bn === 3 ? 1 : 0; cN[o + 2] = bn === 4 ? -1 : bn === 5 ? 1 : 0; cPen[nc] = best; nc++;
    }
    this.contacts = nc;
    const v = this.vel, w = this.ang, im = 1 / this.mass;
    if (!nc) { this.rest = 0; return; }
    for (let c = 0; c < nc; c++) {   // per contact: (I^-1 (r x n)) and the effective mass along the normal
      const o = c * 3, rx = cR[o], ry = cR[o + 1], rz = cR[o + 2], nx = cN[o], ny = cN[o + 1], nz = cN[o + 2];
      this.invIw(ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx, t3); cW[o] = t3[0]; cW[o + 1] = t3[1]; cW[o + 2] = t3[2];
      cK[c] = im + nx * (t3[1] * rz - t3[2] * ry) + ny * (t3[2] * rx - t3[0] * rz) + nz * (t3[0] * ry - t3[1] * rx);
    }
    const mu = this.control.brake ? 0.7 : this.friction;
    for (let it = 0; it < 6; it++) for (let c = 0; c < nc; c++) {
      const o = c * 3, rx = cR[o], ry = cR[o + 1], rz = cR[o + 2], nx = cN[o], ny = cN[o + 1], nz = cN[o + 2];
      const vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, vn = vx * nx + vy * ny + vz * nz;
      if (vn >= 0) continue;
      const jn = -(1 + (vn < -2 ? 0.15 : 0)) * vn / cK[c];
      let Jx = nx * jn, Jy = ny * jn, Jz = nz * jn;
      const tx = vx - nx * vn, ty = vy - ny * vn, tz = vz - nz * vn, tl = Math.hypot(tx, ty, tz);
      if (tl > 1e-6) {
        const ux = tx / tl, uy = ty / tl, uz = tz / tl;
        this.invIw(ry * uz - rz * uy, rz * ux - rx * uz, rx * uy - ry * ux, u3);
        const along = ux * R[2] + uy * R[5] + uz * R[8], m2 = mu + (this.latFriction - mu) * (1 - along * along);   // gear: rolls along, grips across
        const kT = im + ux * (u3[1] * rz - u3[2] * ry) + uy * (u3[2] * rx - u3[0] * rz) + uz * (u3[0] * ry - u3[1] * rx), jt = Math.min(tl / kT, m2 * jn);
        Jx -= ux * jt; Jy -= uy * jt; Jz -= uz * jt;
      }
      v[0] += Jx * im; v[1] += Jy * im; v[2] += Jz * im;
      this.invIw(ry * Jz - rz * Jy, rz * Jx - rx * Jz, rx * Jy - ry * Jx, t3); w[0] += t3[0]; w[1] += t3[1]; w[2] += t3[2];
    }
    let px = 0, py = 0, pz = 0;
    for (let c = 0; c < nc; c++) { const o = c * 3, p = Math.min(cPen[c], 0.3) * 0.6; if (cN[o] && Math.abs(cN[o] * p) > Math.abs(px)) px = cN[o] * p; if (cN[o + 1] && Math.abs(cN[o + 1] * p) > Math.abs(py)) py = cN[o + 1] * p; if (cN[o + 2] && Math.abs(cN[o + 2] * p) > Math.abs(pz)) pz = cN[o + 2] * p; }
    this.pos[0] += px; this.pos[1] += py; this.pos[2] += pz;
  }
  // a still body on the ground (or afloat with nothing driving it) stops being stepped until something wakes it
  settle() {
    const sp = Math.hypot(this.vel[0], this.vel[1], this.vel[2]) + Math.hypot(this.ang[0], this.ang[1], this.ang[2]) * 2, C = this.control;
    const driven = C.thr || C.steer || C.lift || C.pitch || C.roll || (this.heat > 0 && this.burners && (this.targetY !== null && Math.abs(this.targetY - this.pos[1]) > 0.5)) || (this.kind === 'heli' && this.liftCmd > 0.05);
    this.rest = !driven && sp < (this.contacts ? 0.12 : 0.05) ? this.rest + 1 : 0;
    if (this.rest > 60) { this.sleeping = true; this.vel.fill(0); this.ang.fill(0); }
  }
  wake() { this.sleeping = false; this.rest = 0; }
  // the pose numbers a client needs
  pitchRoll() { const R = this.R; return [Math.asin(clamp(R[5], -1, 1)), Math.asin(clamp(R[3], -1, 1))]; }   // nose up +, left wing up (banked right) +
}

// the fraction of a 1 m block centred at (x, y, z) under the water surface (the top water cell's surface sits at 14/16)
function subFrac(world, x, y, z) {
  const cx = Math.floor(x), cz = Math.floor(z), yb = y - 0.5, y0 = Math.floor(yb);
  if (world.peek(cx, y0, cz) === WATER) {
    if (world.peek(cx, y0 + 1, cz) !== WATER) return clamp(y0 + WATER_TOP - yb, 0, 1);
    return world.peek(cx, y0 + 2, cz) === WATER ? 1 : clamp(y0 + 1 + WATER_TOP - yb, 0, 1);
  }
  if (world.peek(cx, y0 + 1, cz) !== WATER) return 0;   // the bottom sits in the bed or in the air: only the part in the cell above can be wet
  const top = world.peek(cx, y0 + 2, cz) === WATER ? y0 + 2 : y0 + 1 + WATER_TOP;
  return clamp(Math.min(yb + 1, top) - (y0 + 1), 0, 1);
}
// empty cells water cannot reach from the sides or below without climbing over a wall: the dry hull (prototype T41)
function hullAir(cells, com) {
  const n = cells.length / 4; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { const x = cells[i * 4], y = cells[i * 4 + 1], z = cells[i * 4 + 2]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z; }
  x0--; y0--; z0--; x1++; y1++; z1++;
  const W = x1 - x0 + 1, H = y1 - y0 + 1, D = z1 - z0 + 1, id = (x, y, z) => ((y - y0) * D + (z - z0)) * W + (x - x0);
  const full = new Uint8Array(W * H * D), seen = new Uint8Array(W * H * D);
  for (let i = 0; i < n; i++) if (SOLID[cells[i * 4 + 3]] || cells[i * 4 + 3]) full[id(cells[i * 4], cells[i * 4 + 1], cells[i * 4 + 2])] = 1;
  const st = [];
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
    if (x === x0 || x === x1 || z === z0 || z === z1 || y === y0) { const i = id(x, y, z); if (!full[i]) { seen[i] = 1; st.push(x, y, z); } }
  const D6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
  while (st.length) {
    const z = st.pop(), y = st.pop(), x = st.pop();
    for (const [dx, dy, dz] of D6) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (nx < x0 || nx > x1 || ny > y1 || nz < z0 || nz > z1) continue;
      const i = id(nx, ny, nz); if (full[i] || seen[i]) continue; seen[i] = 1; st.push(nx, ny, nz);
    }
  }
  const out = [];
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = id(x, y, z); if (!full[i] && !seen[i]) out.push(x + 0.5 - com[0], y + 0.5 - com[1], z + 0.5 - com[2]); }
  return Float32Array.from(out);
}
// the corners of the blocks that touch an empty cell (interior corners never meet the world), relative to the COM
function surfaceCorners(cells, com) {
  const n = cells.length / 4, occ = new Set(), key = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  for (let i = 0; i < n; i++) occ.add(key(cells[i * 4], cells[i * 4 + 1], cells[i * 4 + 2]));
  const seen = new Set(), out = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
    const x = cells[i * 4] + (k & 1), y = cells[i * 4 + 1] + ((k >> 1) & 1), z = cells[i * 4 + 2] + ((k >> 2) & 1), kk = key(x, y, z);
    if (seen.has(kk)) continue; seen.add(kk);
    let open = false; for (let j = 0; j < 8 && !open; j++) if (!occ.has(key(x - (j & 1), y - ((j >> 1) & 1), z - ((j >> 2) & 1)))) open = true;
    if (open) out.push(x - com[0], y - com[1], z - com[2]);
  }
  return Float32Array.from(out);
}
// silhouette areas across x, y, z (thin parts count a quarter)
function projected(cells) {
  const n = cells.length / 4, sx = new Map(), sy = new Map(), sz = new Map();
  for (let i = 0; i < n; i++) {
    const x = cells[i * 4], y = cells[i * 4 + 1], z = cells[i * 4 + 2], P = PART_OF[cells[i * 4 + 3]], thin = P && (P.wing || P.flap || P.rudder) ? 0.25 : 1;
    const a = y * 4096 + z, b = x * 4096 + z, c = x * 4096 + y;
    sx.set(a, Math.max(sx.get(a) || 0, thin)); sy.set(b, Math.max(sy.get(b) || 0, P && (P.wing || P.flap) ? 1 : thin)); sz.set(c, Math.max(sz.get(c) || 0, thin));
  }
  const sum = m => { let s = 0; for (const v of m.values()) s += v; return s; };
  return [sum(sx), sum(sy), sum(sz)];
}
export function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

// Autopilot of a plane (what a player's stick would do; prototype P2b, re-tuned for this frame): altitude -> climb rate ->
// flight-path angle (PI on the elevator, pitch-rate damping); bank -> ailerons; speed -> throttle, and below the minimum
// speed the climb gives way. Below the rotation speed the stick stays centred on the ground.
// mode 'land': a glide at -1.5 m/s to the ground, a flare under 3 m, then the throttle off and the brakes on.
export function planeAutopilot(b, { alt, speed = 36, bank = 0, climbRate = 3, rotate = 28, vmin = 27, mode = 'fly', ground = null }) {
  const R = b.R, C = b.control, ap = b.ap ||= { i: 0, kp: 3, ki: 1, kd: 3 };
  const fx = R[2], fy = R[5], fz = R[8], lx = R[0], ly = R[3], lz = R[6], V = Math.hypot(b.vel[0], b.vel[1], b.vel[2]);
  const roll = Math.asin(clamp(ly, -1, 1));
  const qRate = -(b.ang[0] * lx + b.ang[1] * ly + b.ang[2] * lz), rRate = b.ang[0] * fx + b.ang[1] * fy + b.ang[2] * fz;
  const vf = b.vel[0] * fx + b.vel[1] * fy + b.vel[2] * fz, agl = ground === null ? 99 : b.pos[1] - ground;
  let vyCmd = clamp((alt - b.pos[1]) * 0.2, -climbRate, climbRate);
  if (mode === 'land') vyCmd = agl > 8 ? -1.8 : agl > 2.5 ? -1.0 : -0.4;
  if (V < vmin && mode !== 'land') vyCmd = Math.min(vyCmd, -0.5 * (vmin - V));   // too slow: trade height for speed
  const onGround = b.contacts > 0 && agl < 3;
  if ((V < rotate || onGround) && mode !== 'land') { ap.i = 0; C.pitch = clamp((V >= rotate ? 0.6 : 0) - qRate * 2, -1, 1); }   // the run: stick centred, back at the rotation speed
  else {
    const g = Math.asin(clamp(b.vel[1] / Math.max(V, 1), -1, 1)), gc = Math.asin(clamp(vyCmd / Math.max(V, 1), -0.3, 0.3)), e = gc - g;
    const alpha = Math.asin(clamp(fy, -1, 1)) - g;   // angle of attack of the fuselage: keep well under the stall
    ap.i = clamp(ap.i + e * DT * SUBSTEPS * ap.ki, -0.6, 0.6);
    C.pitch = clamp(e * ap.kp + ap.i - qRate * ap.kd - Math.max(0, alpha - 0.16) * 6, -1, 1);
  }
  C.roll = clamp((bank - roll) * 3 - rRate * 2, -1, 1);
  // hold a line, not only a heading: a heading hold lets a 0.5° error carry it a wheel off a 7 m strip in 250 m. The line
  // starts where the autopilot was switched on, along the heading then, snapped to the block grid when within 3° (strips
  // are laid along the grid; a plane rolled out on one is never exactly square to it). Cross-track offset -> up to 20°.
  const hdg = Math.atan2(fx, fz);
  if (ap.hdg === undefined) { const sq = Math.round(hdg / (Math.PI / 2)) * (Math.PI / 2); ap.hdg = Math.abs(hdg - sq) < 0.053 ? sq : hdg; ap.ox = b.pos[0]; ap.oz = b.pos[2]; }
  const cross = (b.pos[0] - ap.ox) * Math.cos(ap.hdg) - (b.pos[2] - ap.oz) * Math.sin(ap.hdg);
  let he = hdg - (ap.hdg - clamp(cross * 0.08, -0.35, 0.35)); while (he > Math.PI) he -= 2 * Math.PI; while (he < -Math.PI) he += 2 * Math.PI;
  C.steer = clamp(he * 3 + b.ang[1] * 2, -1, 1);
  if (mode === 'land' && onGround) { C.thr = 0; C.brake = 1; C.pitch = 0; ap.i = 0; }
  else if (onGround && mode !== 'land') { C.brake = 0; C.thr = 1; }   // the take-off run: full power until it flies off
  else { C.brake = 0; C.thr = clamp(0.5 + ((mode === 'land' ? speed - 4 : speed) - vf) * 0.2, 0, 1); }
}
