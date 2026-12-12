// First-person movement against the client world: axis-separated AABB sweep, step-up onto slabs and stairs, swimming.
import { KIND } from '../shared/blocks.js?v=20261212d';
const W = 0.3, H = 1.8, EYE = 1.62, G = 28, JUMP = 8.6, WALK = 4.4, SPRINT = 5.9, SNEAK = 1.4, SWIM = 3.0;

export class Player {
  constructor(world) { this.world = world; this.pos = [0, 80, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.ground = false; this.inWater = false; this.fly = false; this.stepDist = 0; }
  eye() { return [this.pos[0], this.pos[1] + (this.sneak ? EYE - 0.15 : EYE), this.pos[2]]; }
  dir() { const cp = Math.cos(this.pitch); return [Math.cos(this.yaw) * cp, Math.sin(this.pitch), Math.sin(this.yaw) * cp]; }
  collides(p) {
    const x0 = Math.floor(p[0] - W), x1 = Math.floor(p[0] + W), y0 = Math.floor(p[1]), y1 = Math.floor(p[1] + H), z0 = Math.floor(p[2] - W), z1 = Math.floor(p[2] + W);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const bs = this.world.boxes(x, y, z); if (!bs) continue;
      for (const b of bs) if (p[0] + W > b[0] && p[0] - W < b[3] && p[1] + H > b[1] && p[1] < b[4] && p[2] + W > b[2] && p[2] - W < b[5]) return b;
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
    if (this.fly) { this.vel[1] = ((input.jump ? 1 : 0) - (input.down ? 1 : 0)) * sp; }
    else if (this.inWater) {
      this.vel[1] -= G * 0.25 * dt; this.vel[1] *= Math.pow(0.1, dt);
      if (input.jump) this.vel[1] = Math.min(this.vel[1] + 30 * dt, headWet ? 3.2 : 5.5);
    } else {
      this.vel[1] -= G * dt; if (this.vel[1] < -55) this.vel[1] = -55;
      if (input.jump && this.ground) { this.vel[1] = JUMP; this.ground = false; this.jumped = true; }
    }
    const before = this.pos.slice(), wasGround = this.ground, vy0 = this.vel[1];
    this.ground = false;
    for (const ax of [1, 0, 2]) {
      const p = this.pos.slice(); p[ax] += this.vel[ax] * dt;
      // sneaking keeps you from walking off an edge
      if (ax !== 1 && this.sneak && wasGround) { const q = p.slice(); q[1] -= 0.6; if (!this.collides(q)) { this.vel[ax] = 0; continue; } }
      const hit = this.collides(p);
      if (!hit) { this.pos = p; continue; }
      if (ax === 1) { if (this.vel[1] < 0) { this.ground = true; this.pos[1] = hit[4]; } else this.pos[1] = hit[1] - H - 1e-4; this.vel[1] = 0; continue; }
      // step up to 0.55 (slabs, stairs) when on the ground
      if ((wasGround || this.inWater) && hit[4] - this.pos[1] <= 0.55) { const up = p.slice(); up[1] = hit[4] + 1e-4; if (!this.collides(up)) { this.pos = up; continue; } }   // step onto the top of what we hit
      this.vel[ax] = 0;
    }
    if (!this.ground && this.vel[1] <= 0) { const q = this.pos.slice(); q[1] -= 0.02; if (this.collides(q)) this.ground = true; }
    const moved = Math.hypot(this.pos[0] - before[0], this.pos[2] - before[2]);
    if (this.ground) this.stepDist += moved;
    this.landed = !wasGround && this.ground ? -vy0 : 0;
  }
}
