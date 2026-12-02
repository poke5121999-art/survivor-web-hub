// Drop 12 (owner override) -> drop 20: the staff robots in the world are GROUND robots. Each hired unit is the Last Outlet delivery
// robot (the same robotified PlayerAvatar the co-op remotes use: one avatar.glb, one robot geometry shared by every unit, one kit
// material per unit = its own paint from STAFF.paints) driven by game.staff.bots (feet position, heading, ground speed, jump / bend /
// carry flags from the sim). Animation = the avatar's own clips through RemoteAvatars.driven: Idle / Walk / Run by speed, Jump in the
// air, CrouchIdle + the Grab one-shot while it bends to pick a coin, the Armful hold while it carries. The carried money is a small
// Bitcoin coin stack in front of the chest (one shared geometry, one material per unit tinted by the best tier carried).
// Nothing is allocated per frame (the pose object is reused).
import * as THREE from 'three';
import { RemoteAvatars } from './remotes.js';
import { coinGeometry, coinAtlas, TIER_TINT } from './coin.js';
import { STAFF } from '../sim/staff.js';
import { FEATURES } from '../sim/features.js';

const GRAB_EVERY = 0.62, FAR = 20, FARTHER = 45, GONE = 90;   // the skeleton pose is evaluated every 2nd frame (every 4th beyond FAR m, every 6th beyond FARTHER); beyond GONE or outside the view a unit is neither animated nor drawn (its position still moves every frame)
const _m = new THREE.Matrix4(), _fr = new THREE.Frustum(), _sp = new THREE.Sphere();   // s between two picks while it digs (the Grab one-shot runs 0.42 s)
export class StaffView {
  // opts.shared(): the co-op RemoteAvatars (its loaded template is adopted); opts.ensure(): starts loading it
  constructor(scene, opts = {}) {
    this.scene = scene; this.opts = opts; this.t = 0; this.ra = null; this.units = []; this.pose = { x: 0, y: 0, z: 0, yaw: 0, mov: 0, crouch: false, air: false, carry: false, act: 0, paint: 0 };
    this.stackGeo = null; this.wanted = false; this.frame = 0;
  }
  update(dt, game, cam) {
    if (!FEATURES.STAFF_ENABLED) return;   // staff off: no robots in the world
    const bots = game.staff.bots; this.t += dt; this.frame++; let any = false;
    for (let i = 0; i < bots.length; i++) if (bots[i].hired) { any = true; break; }
    if (!any && !this.ra) return;
    if (!this.ra) this.ra = new RemoteAvatars(this.scene, { bare: true, max: STAFF.slotLevels.length });
    if (!this.ra.ok) {
      const sh = this.opts.shared && this.opts.shared();
      if (sh && sh.ok) this.ra.adopt(sh);
      else { if (!this.wanted && this.opts.ensure) { this.wanted = true; this.opts.ensure(); } return; }
    }
    const dt0 = dt, P = this.pose, ra = this.ra; if (cam) _fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i]; let u = this.units[i];
      if (!b.hired) { if (u && u.on) { ra.remove(i); u.on = false; if (u.stack) u.stack.visible = false; } continue; }
      const dig = b.state === 'dig' || b.bend === 1;
      if (!u) u = this.units[i] = { on: false, stack: null, mat: null, grab: 0, act: 0, fill: -1, tier: -1, acc: 0, v: null };
      // outside the view / far away: not animated, not drawn (a skinned mesh is not frustum culled); a far unit animates every other frame
      if (cam) {
        _sp.center.set(b.pos[0], b.pos[1] + 0.8, b.pos[2]); _sp.radius = 1.4;
        const d = Math.hypot(b.pos[0] - cam.position.x, b.pos[2] - cam.position.z);
        if (d > GONE || !_fr.intersectsSphere(_sp)) { if (!u.v) { P.x = b.pos[0]; P.y = b.pos[1]; P.z = b.pos[2]; P.yaw = (b.heading || 0) + Math.PI; P.mov = 0; P.crouch = P.air = P.carry = false; P.act = 0; P.paint = STAFF.paints[i % STAFF.paints.length]; u.v = ra.driven(i, P, dt0, this.t); u.on = !!u.v; }   // built once, off screen, so it does not hitch when it first comes into view
          ra.hide(i); u.acc = 0; continue; }
        u.acc += dt0; const per = d > FARTHER ? 6 : d > FAR ? 4 : 2;
        if ((this.frame + i) % per !== 0 && u.v && u.on) { const r = u.v.root; r.position.set(b.pos[0], b.pos[1], b.pos[2]); r.rotation.y = (b.heading || 0) + Math.PI; continue; }
        dt = u.acc; u.acc = 0;
      } else dt = dt0;
      P.x = b.pos[0]; P.y = b.pos[1]; P.z = b.pos[2]; P.yaw = (b.heading || 0) + Math.PI;   // the avatar faces -Z at yaw 0, the sim heading is atan2(dx, dz)
      P.mov = b.speed || 0; P.crouch = dig; P.air = !!b.air; P.carry = (b.value > 0 || b.full) && !dig; P.paint = STAFF.paints[i % STAFF.paints.length];
      if (dig) { u.grab -= dt; if (u.grab <= 0) { u.grab = GRAB_EVERY; u.act++; } } else u.grab = 0.15;
      P.act = u.act;
      const v = ra.driven(i, P, dt, this.t);
      if (!v) continue;
      u.v = v;
      u.on = true;
      this.stack(u, v, b);
    }
  }
  // the carried coins: a stack in front of the chest, its height = how full the cargo is, its tint = the most valuable tier in it
  stack(u, v, b) {
    if (!u.stack) {
      if (!this.stackGeo) this.stackGeo = coinGeometry({ r: 0.12, h: 0.03, stack: 4, seg: 12 });
      u.mat = new THREE.MeshLambertMaterial({ map: coinAtlas(false) });
      u.stack = new THREE.Mesh(this.stackGeo, u.mat); u.stack.name = 'StaffCoins'; u.stack.position.set(0, 0.86, -0.4); u.stack.rotation.set(0.0, 0, 0); u.stack.frustumCulled = false;
      v.root.add(u.stack);
    }
    const carrying = b.value > 0 || b.full, st = b.st, cap = st ? st.cap : 1;
    u.stack.visible = carrying;
    if (!carrying) return;
    const fill = Math.min(1, Math.max(0.15, b.value / Math.max(1, cap))), q = Math.round(fill * 8);
    if (q !== u.fill) { u.fill = q; u.stack.scale.set(1 + fill * 0.25, 0.35 + fill * 1.1, 1 + fill * 0.25); }
    let tier = 0; for (let t = 5; t >= 0; t--) if (b.cargo[t] > 0) { tier = t; break; }
    if (tier !== u.tier) { u.tier = tier; const c = TIER_TINT[tier] || TIER_TINT[0]; u.mat.color.setRGB(Math.min(1, c[0] * 1.6), Math.min(1, c[1] * 1.6), Math.min(1, c[2] * 1.6)); }
  }
}
