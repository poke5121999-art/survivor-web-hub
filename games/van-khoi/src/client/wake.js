// UX-1.5: the wake-up scene of a new survival world. The camera opens on the sky, lying on the ground beside the wind
// station, fades in, stands up and turns; Bà Lão Gió (a puppet over the server's fixed one) walks up and talks. Then the
// server starts chapter 1 (the 8-step tutorial). Only a deliberate hold of Space (HOLD_S) skips it; a click, the click-to-play click or a tap does not. One camera offset per frame, no allocation.
import { WAKE } from '../shared/data/story.js?v=20261214b';

const HOLD_S = 0.8;   // hold Space this long to skip: a tap or the first click never does
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = x => x * x * (3 - 2 * x);
const CSS = `#wakefade{position:fixed;inset:0;background:#000;pointer-events:none;z-index:7}
#wakecap{position:fixed;left:50%;bottom:20%;transform:translateX(-50%);width:min(640px,88vw);padding:12px 18px;background:linear-gradient(#1b1712f2,#120f0cf2);border:1px solid #c9a24a88;border-radius:12px;color:#f2e8d2;font:16px/1.5 system-ui;z-index:8;display:none;pointer-events:none}
#wakehint{position:fixed;left:50%;top:9%;transform:translateX(-50%);padding:8px 18px;background:#120f0ce6;border:1px solid #c9a24a99;border-radius:999px;color:#f2e8d2;font:600 15px system-ui;z-index:30;pointer-events:none;overflow:hidden;white-space:nowrap}
#wakehint u{position:absolute;left:0;top:0;bottom:0;width:0;background:#c9a24a55;text-decoration:none} #wakehint span{position:relative}
#wakecap b{display:block;color:#e8c25a;font:700 14px system-ui;margin-bottom:4px} #wakecap i{display:block;margin-top:6px;font-size:12px;color:#a89878;font-style:normal}`;
export class WakeScene {
  constructor(game) {
    this.g = game; this.on = false; this.t = 0; this.line = -1; this.pending = null;
    if (!document.getElementById('wakecss')) { const st = document.createElement('style'); st.id = 'wakecss'; st.textContent = CSS; document.head.appendChild(st); }
    this.fade = document.createElement('div'); this.fade.id = 'wakefade'; this.cap = document.createElement('div'); this.cap.id = 'wakecap';
    this.hint = document.createElement('div'); this.hint.id = 'wakehint'; this.hint.innerHTML = '<u></u><span>Giữ Space để bỏ qua</span>'; this.bar = this.hint.firstChild;
    this.held = 0; this.down = false;   // seconds Space has been held (counted in update, so a tap adds nothing noticeable and a lost keyup is caught by the blur reset)
    this.kd = e => { if (this.on && e.code === 'Space' && !e.repeat) this.down = true; };   // the key still reaches the game (movement keys are not touched)
    this.ku = e => { if (e.code === 'Space') { this.down = false; this.held = 0; } };
    this.blur = () => { this.down = false; this.held = 0; };
  }
  start(m) {
    const g = this.g, P = g.player; this.on = true; this.t = 0; this.line = -1; this.lines = m.lines || WAKE.lines;
    this.base = P.pos.slice(); this.yaw0 = P.yaw; this.pitch0 = P.pitch;
    const G = m.gran || [P.pos[0] - 6, P.pos[1], P.pos[2] + 3], dx = G[0] - P.pos[0], dz = G[2] - P.pos[2], d = Math.hypot(dx, dz) || 1;
    this.ux = dx / d; this.uz = dz / d; this.gy = G[1]; this.yawTo = Math.atan2(dz, dx);
    this.from = [G[0] + this.ux * WAKE.walkFrom * 0.5, G[2] + this.uz * WAKE.walkFrom * 0.5];   // where she comes from: further out along the same line
    this.stop = [P.pos[0] + this.ux * WAKE.stopAt, P.pos[2] + this.uz * WAKE.stopAt]; this.walkT = Math.hypot(this.from[0] - this.stop[0], this.from[1] - this.stop[1]) / WAKE.walkSpeed;
    this.puppetPos = [this.from[0], this.gy, this.from[1]];
    document.body.append(this.fade, this.cap, this.hint); this.held = 0; this.down = false; this.fade.style.opacity = 1;
    addEventListener('keydown', this.kd, true); addEventListener('keyup', this.ku, true); addEventListener('blur', this.blur);
    const npcs = g.surv && g.surv.npcs; if (npcs) npcs.puppet = { id: 'npc_windgran', to: this.puppetPos, st: 'idle', spd: 0, yaw: this.yawTo + Math.PI, snap: true };
  }
  // called each frame before the camera is placed; returns false when the scene is over
  update(dt) {
    if (!this.on) return false;
    const g = this.g, P = g.player, reduce = g.settings && g.settings.reduceMotion; this.t += dt; const t = this.t;
    if (this.down && t > 0.4) { this.held += dt; if (this.held >= HOLD_S) { this.tail(); return this.end(true); } } this.bar.style.width = (this.down && t > 0.4 ? Math.min(100, this.held / HOLD_S * 100) : 0) + '%';
    this.fade.style.opacity = String(1 - ease(clamp(t / WAKE.fade, 0, 1)));
    const k = ease(clamp((t - 0.7) / WAKE.rise, 0, 1)), kk = reduce ? (t > 0.7 ? 1 : 0) : k;   // reduce-motion: no slow rise, the eye just snaps up
    P.yaw = this.yaw0 + (this.yawTo - this.yaw0) * (reduce ? 1 : ease(clamp((t - 1.2) / 2, 0, 1)));
    this.lift = 0.22 + (1.62 - 0.22) * kk; this.pitchAdd = (1.15 - 0.2) * (1 - kk) * (this.pitch0 === 0 ? 1 : 1); this.roll = 0.14 * (1 - kk);
    P.pos[0] = this.base[0]; P.pos[1] = this.base[1]; P.pos[2] = this.base[2]; P.vel[0] = P.vel[1] = P.vel[2] = 0;
    // Bà Lão Gió walks up, then talks
    const pu = g.surv && g.surv.npcs && g.surv.npcs.puppet, w = clamp((t - 1.0) / Math.max(0.1, this.walkT), 0, 1);
    if (pu) {
      pu.to[0] = this.from[0] + (this.stop[0] - this.from[0]) * w; pu.to[2] = this.from[1] + (this.stop[1] - this.from[1]) * w; pu.to[1] = this.gy;
      pu.st = w >= 1 ? 'talk' : w > 0 ? 'walk' : 'idle'; pu.spd = w > 0 && w < 1 ? WAKE.walkSpeed : 0; pu.yaw = w >= 1 ? this.yawTo + Math.PI : Math.atan2(this.stop[1] - this.from[1], this.stop[0] - this.from[0]);
    }
    if (w >= 1) {
      const li = Math.floor((t - 1.0 - this.walkT) / WAKE.lineS);
      if (li !== this.line) { this.line = li; if (li >= this.lines.length) return this.end(false); this.cap.style.display = 'block'; this.cap.innerHTML = `<b>Bà Lão Gió</b>${this.lines[li].replace(/</g, '&lt;')}<i>Giữ Space để bỏ qua</i>`; }
    }
    return true;
  }
  // skipped: the chapter's dialogue is still said, as captions that do not block play (one line every WAKE.lineS seconds)
  tail() {
    const from = Math.max(0, this.line), lines = this.lines.slice(from), cap = document.createElement('div'); cap.id = 'wakecap'; cap.style.display = 'block'; document.body.append(cap);
    let i = 0; const say = () => { if (i >= lines.length) { cap.remove(); this.tailT = 0; return; } cap.innerHTML = `<b>Bà Lão Gió</b>${lines[i++].replace(/</g, '&lt;')}`; this.tailT = setTimeout(say, WAKE.lineS * 1000); };
    clearTimeout(this.tailT); say();
  }
  // the camera: lying on the back looking at the sky, then up and level
  apply(cam) { cam.position.y = this.base[1] + this.lift + (cam.position.y - (this.base[1] + 1.62)); cam.rotation.x += this.pitchAdd; cam.rotation.z = this.roll; }
  end(skipped) {
    if (!this.on) return false; this.on = false;
    removeEventListener('keydown', this.kd, true); removeEventListener('keyup', this.ku, true); removeEventListener('blur', this.blur);
    this.fade.remove(); this.cap.remove(); this.hint.remove(); const npcs = this.g.surv && this.g.surv.npcs; if (npcs) npcs.puppet = null;
    this.g.player.yaw = this.yawTo; this.g.player.pitch = 0; this.g.cam && 0; this.g.W.camera.rotation.z = 0;
    this.g.send({ t: 'wake', op: skipped ? 'skip' : 'done' }); return false;
  }
}
