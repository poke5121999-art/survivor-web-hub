// First-person movement against the client world: axis-separated AABB sweep, step-up onto slabs and stairs, swimming.
import { KIND } from '../shared/blocks.js?v=20261214b';
const W = 0.3, H = 1.8, EYE = 1.62, G = 28, JUMP = 8.6, WALK = 4.4, SPRINT = 5.9, SNEAK = 1.4, SWIM = 3.0;

export class Player {
  constructor(world) { this.world = world; this.pos = [0, 80, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.ground = false; this.inWater = false; this.fly = false; this.stepDist = 0; }
  eye() { return [this.pos[0], this.pos[1] + (this.sneak ? EYE - 0.15 : EYE), this.pos[2]]; }
  eyeTo(o) { o[0] = this.pos[0]; o[1] = this.pos[1] + (this.sneak ? EYE - 0.15 : EYE); o[2] = this.pos[2]; return o; }   // into a scratch array (per-frame callers)
  dirTo(o) { const cp = Math.cos(this.pitch); o[0] = Math.cos(this.yaw) * cp; o[1] = Math.sin(this.pitch); o[2] = Math.sin(this.yaw) * cp; return o; }
  dir() { const cp = Math.cos(this.pitch); return [Math.cos(this.yaw) * cp, Math.sin(this.pitch), Math.sin(this.yaw) * cp]; }
  collides(p) {
    const x0 = Math.floor(p[0] - W), x1 = Math.floor(p[0] + W), y0 = Math.floor(p[1]), y1 = Math.floor(p[1] + H), z0 = Math.floor(p[2] - W), z1 = Math.floor(p[2] + W);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const bs = this.world.boxes(x, y, z); if (!bs) continue;
      for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (p[0] + W > b[0] && p[0] - W < b[3] && p[1] + H > b[1] && p[1] < b[4] && p[2] + W > b[2] && p[2] - W < b[5]) return b; }
    }
    return null;
  }
  liquidAt(p, dy) { const b = this.world.get(Math.floor(p[0]), Math.floor(p[1] + dy), Math.floor(p[2])); return b > 0 && KIND[b] === 2; }
  update(dt, input) {
    const fw = (input.f ? 1 : 0) - (input.b ? 1 : 0), st = (input.r ? 1 : 0) - (input.l ? 1 : 0);
    this.sneak = input.sneak && !this.fly; this.sprinting = input.sprint && fw > 0 && !this.sneak;
    this.inWater = this.liquidAt(this.pos, 0.4); const headWet = this.liquidAt(this.pos, EYE);
    const sp = this.fly ? 14 : this.inWater ? SWIM : this.sneak ? SNEAK : this.sprinting ? SPRINT : WALK;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    let wx = cy * fw - sy * st, wz = sy * fw + cy * st; const l = Math.hypot(wx, wz); if (l > 0) { wx /= l; wz /= l; }
    const accel = this.ground || this.inWater || this.fly ? 14 : 3;
    this.vel[0] += (wx * sp - this.vel[0]) * Math.min(1, accel * dt);
    this.vel[2] += (wz * sp - this.vel[2]) * Math.min(1, accel * dt);
    if (this.shoveT > 0) { this.shoveT -= dt; this.vel[0] = this.shove[0] + wx * sp * 0.3; this.vel[2] = this.shove[1] + wz * sp * 0.3; }   // M7: a gust of Phượng Bão throws the player
    if (this.fly) { this.vel[1] = ((input.jump ? 1 : 0) - (input.down ? 1 : 0)) * sp; }
    else if (this.inWater) {
      this.vel[1] -= G * 0.25 * dt; this.vel[1] *= Math.pow(0.1, dt);
      if (input.jump) this.vel[1] = Math.min(this.vel[1] + 30 * dt, headWet ? 3.2 : 5.5);
    } else {
      this.vel[1] -= G * dt; if (this.vel[1] < -55) this.vel[1] = -55;
      if (input.jump && this.ground) { this.vel[1] = JUMP; this.ground = false; this.jumped = true; }
    }
    // scratch vectors (no arrays per frame); this.pos becomes a new array only when the position changed, as before
    const T = this.tmp ||= { p: [0, 0, 0], q: [0, 0, 0], before: [0, 0, 0] }, before = T.before, P0 = this.pos;
    before[0] = P0[0]; before[1] = P0[1]; before[2] = P0[2];
    const wasGround = this.ground, vy0 = this.vel[1], cur = T.p; cur[0] = P0[0]; cur[1] = P0[1]; cur[2] = P0[2];
    this.ground = false;
    for (let a = 0; a < 3; a++) {
      const ax = a === 0 ? 1 : a === 1 ? 0 : 2, p = T.q; p[0] = cur[0]; p[1] = cur[1]; p[2] = cur[2]; p[ax] += this.vel[ax] * dt;
      // sneaking keeps you from walking off an edge
      if (ax !== 1 && this.sneak && wasGround && !(this.shoveT > 0)) { const y = p[1]; p[1] -= 0.6; const over = !this.collides(p); p[1] = y; if (over) { this.vel[ax] = 0; continue; } }
      const hit = this.collides(p);
      if (!hit) { cur[ax] = p[ax]; continue; }
      if (ax === 1) { if (this.vel[1] < 0) { this.ground = true; cur[1] = hit[4]; } else cur[1] = hit[1] - H - 1e-4; this.vel[1] = 0; continue; }
      // step up to 0.55 (slabs, stairs) when on the ground
      if ((wasGround || this.inWater) && hit[4] - cur[1] <= 0.55) { const top = hit[4] + 1e-4, y = p[1]; p[1] = top; if (!this.collides(p)) { cur[0] = p[0]; cur[1] = p[1]; cur[2] = p[2]; continue; } p[1] = y; }   // step onto the top of what we hit
      this.vel[ax] = 0;
    }
    if (!this.ground && this.vel[1] <= 0) { const q = T.q; q[0] = cur[0]; q[1] = cur[1] - 0.02; q[2] = cur[2]; if (this.collides(q)) this.ground = true; }
    if (cur[0] !== P0[0] || cur[1] !== P0[1] || cur[2] !== P0[2]) this.pos = [cur[0], cur[1], cur[2]];
    const moved = Math.hypot(this.pos[0] - before[0], this.pos[2] - before[2]);
    if (this.ground) this.stepDist += moved;
    this.landed = !wasGround && this.ground ? -vy0 : 0;
  }
}
