// Điều khiển theo luật của chủ dự án: PC = WASD đi + chuột trái bắn/nhắm theo con trỏ; chạm = cần trái đi, chạm giữ/kéo bên phải nhắm và bắn theo ngón tay.
// Không auto-aim, không phím lạ. Đầu ra: {mx,mz,fire,ax,az} đúng định dạng sim.step.
export class Input {
  constructor(el, world, getPlayer) {
    this.el = el; this.world = world; this.getPlayer = getPlayer;
    this.enabled = false; this.bot = null;
    this.keys = new Set(); this.out = { mx: 0, mz: 0, fire: false, ax: 0, az: 0 };
    this.mouse = { x: 0, y: 0, down: false, has: false };
    this.stick = null; this.aim = null; this.lastType = 'mouse';
    this.ui = { base: document.getElementById('stickBase'), knob: document.getElementById('stickKnob'), aim: document.getElementById('aimRing') };
    const k = e => e.code;
    addEventListener('keydown', e => { if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k(e))) { this.keys.add(k(e)); if (this.enabled) e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(k(e)));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });
    el.addEventListener('pointerdown', e => this.down(e));
    addEventListener('pointermove', e => this.move(e));
    addEventListener('pointerup', e => this.up(e));
    addEventListener('pointercancel', e => this.up(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  down(e) {
    if (!this.enabled) return;
    this.lastType = e.pointerType;
    if (e.pointerType === 'mouse') { if (e.button === 0) { this.mouse.down = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.has = true; } return; }
    const w = innerWidth;
    if (e.clientX < w * 0.5 && !this.stick) { this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; this.showStick(); }
    else if (e.clientX >= w * 0.5 && !this.aim) { this.aim = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.showAim(); }
    e.preventDefault();
  }
  move(e) {
    if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.has = true; return; }
    if (this.stick && e.pointerId === this.stick.id) { this.stick.x = e.clientX; this.stick.y = e.clientY; this.showStick(); }
    if (this.aim && e.pointerId === this.aim.id) { this.aim.x = e.clientX; this.aim.y = e.clientY; this.showAim(); }
  }
  up(e) {
    if (e.pointerType === 'mouse') { if (e.button === 0) this.mouse.down = false; return; }
    if (this.stick && e.pointerId === this.stick.id) { this.stick = null; this.ui.base.classList.remove('on'); }
    if (this.aim && e.pointerId === this.aim.id) { this.aim = null; this.ui.aim.classList.remove('on'); }
  }
  reset() { this.stick = this.aim = null; this.mouse.down = false; this.keys.clear(); for (const n of ['base', 'aim']) this.ui[n].classList.remove('on'); }
  showStick() {
    const s = this.stick, R = 56; const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    const b = this.ui.base; b.classList.add('on'); b.style.transform = `translate(${s.ox - 70}px,${s.oy - 70}px)`;
    this.ui.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  }
  showAim() { const a = this.aim, r = this.ui.aim; r.classList.add('on'); r.style.transform = `translate(${a.x - 36}px,${a.y - 36}px)`; }

  /** Gọi mỗi khung: tính input cho sim. */
  poll() {
    const o = this.out; o.mx = o.mz = 0; o.fire = false;
    if (this.bot) { const b = this.bot(); if (b) { Object.assign(o, b); } return o; }
    if (!this.enabled) { o.ax = o.az = 0; return o; }
    const K = this.keys;
    let mx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
    let mz = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
    if (this.stick) { const s = this.stick, dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy); if (d > 8) { const k = Math.min(1, d / 56); mx += dx / d * k; mz += dy / d * k; } }
    const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    o.mx = mx; o.mz = mz;
    const p = this.getPlayer();
    let tp = null;
    if (this.aim) { tp = this.aim; o.fire = true; }
    else if (this.mouse.has && this.lastType === 'mouse') { tp = this.mouse; o.fire = this.mouse.down; }
    if (tp) {
      const g = this.world.screenToGround(tp.x, tp.y);
      if (g) { o.ax = g.x - p.x; o.az = g.z - p.z; if (Math.hypot(o.ax, o.az) < 0.2) { o.ax = o.az = 0; o.fire = false; } }
    } else { o.ax = 0; o.az = 0; }
    return o;
  }
}
