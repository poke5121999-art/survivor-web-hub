// R-16: floating damage numbers (FEEDBACK.md `mob.hit`, `mob.hit.heavy`, `player.hurt`). White for a normal hit, gold and bigger
// for a crit, grey "0" when nothing got through, red when the player is the one hurt. A fixed pool of DOM nodes made once: a
// number takes a free node, the per-frame work is one projection (a reused vector) and two style writes per live number.
// Reduce-motion: the number does not rise or drift, it appears where it hit and fades. Nothing is created while playing.
export const DMG_POOL = 16, DMG_LIFE = 0.6, DMG_RISE = 0.9;
export const DMG_COLOR = { hit: '#ffffff', crit: '#ffc93c', hurt: '#ff4638', zero: '#9aa0a8' };
const CSS = `#dmgnums{position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden}
#dmgnums b{position:absolute;left:0;top:0;display:none;font:800 28px/1 system-ui;text-shadow:0 2px 3px #000,0 0 6px #000a;will-change:transform,opacity;white-space:nowrap}`;
export class DamageNumbers {
  // cam: a three.js camera; V: a Vector3 class (projection reuses one instance); doc: the document
  constructor({ doc, cam, V, reduce = () => false, size = () => [innerWidth, innerHeight] }) {
    this.cam = cam; this.reduce = reduce; this.size = size; this.v = new V(); this.live = 0; this.seq = 0;
    if (!doc.getElementById('dmgcss')) { const st = doc.createElement('style'); st.id = 'dmgcss'; st.textContent = CSS; doc.head.appendChild(st); }
    this.root = doc.createElement('div'); this.root.id = 'dmgnums'; doc.body.appendChild(this.root);
    this.pool = [];
    for (let i = 0; i < DMG_POOL; i++) { const el = doc.createElement('b'); this.root.appendChild(el); this.pool.push({ el, on: false, t: 0, x: 0, y: 0, z: 0, sx: 0, sy: 0, screen: false, big: 1, dx: 0 }); }
  }
  // kind: 'hit' | 'crit' | 'hurt'; pos: world [x,y,z] (null: on the screen, for the player's own wounds)
  spawn(pos, dmg, kind = 'hit') {
    let s = null; for (let i = 0; i < this.pool.length; i++) if (!this.pool[i].on) { s = this.pool[i]; break; }
    if (!s) { s = this.pool[0]; for (let i = 1; i < this.pool.length; i++) if (this.pool[i].t > s.t) s = this.pool[i]; }   // all busy: reuse the oldest
    else this.live++;
    const n = Math.round(dmg), k = kind === 'hit' && n <= 0 ? 'zero' : kind; this.seq++;
    s.on = true; s.t = 0; s.screen = !pos; s.dx = ((this.seq * 37) % 11 - 5) * 0.045;   // a small deterministic drift so a flurry does not stack
    if (pos) { s.x = pos[0]; s.y = pos[1] + 1.0; s.z = pos[2]; } else { s.sx = 0.5 + s.dx * 0.4; s.sy = 0.62; }
    s.big = k === 'crit' ? 1.5 : k === 'hurt' ? 1.15 : 1;
    const el = s.el; el.textContent = k === 'crit' ? n + '!' : String(n); el.style.color = DMG_COLOR[k] || DMG_COLOR.hit; el.style.display = 'block'; el.style.opacity = '1';
  }
  update(dt) {
    if (!this.live) return; const [W, H] = this.size(), calm = this.reduce(), v = this.v;
    for (let i = 0; i < this.pool.length; i++) {
      const s = this.pool[i]; if (!s.on) continue;
      s.t += dt; if (s.t >= DMG_LIFE) { s.on = false; s.el.style.display = 'none'; this.live--; continue; }
      const k = s.t / DMG_LIFE, rise = calm ? 0 : DMG_RISE * (1 - (1 - k) * (1 - k)); let px, py;
      if (s.screen) { px = s.sx * W; py = s.sy * H - (calm ? 0 : rise * 60); }
      else {
        v.set(s.x + (calm ? 0 : s.dx * k * 3), s.y + rise, s.z).project(this.cam);
        if (v.z > 1 || v.z < -1) { s.el.style.opacity = '0'; continue; }   // behind the camera
        px = (v.x * 0.5 + 0.5) * W; py = (-v.y * 0.5 + 0.5) * H;
      }
      const pop = calm ? 1 : k < 0.15 ? 0.7 + k * 2 : 1;   // a short pop at the start
      s.el.style.transform = 'translate(' + (px | 0) + 'px,' + (py | 0) + 'px) translate(-50%,-50%) scale(' + (s.big * pop).toFixed(2) + ')';
      s.el.style.opacity = k > 0.6 ? String(1 - (k - 0.6) / 0.4) : '1';
    }
  }
}
