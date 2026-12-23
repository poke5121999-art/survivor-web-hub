// M8 guns on the client: input (LMB fire / hold for automatics, RMB aim down sights, R reload, Shift+R launcher load), the shot
// itself (seeded spread shared with the server, a voxel ray and a creature slab test per pellet, the claimed hits sent to the
// server, which checks them), the camera's recoil (shared RecoilCam: data kick per shot within ±5 %), ADS zoom and sensitivity,
// the HUD (ammo, dynamic crosshair, hit / head / kill markers, reload ring, scope overlay), and the shots, rockets, bombs and
// blasts of everyone around (tracers, impacts, sound). The view model, effects and sound live in gun-view.js, gun-fx.js,
// gun-audio.js. Nothing here allocates per frame while idle; a shot allocates its small message.
import { ITEMS, ITEM, itemName } from '../shared/data/items.js?v=20261223a';
import { GUNS, ATTACH, SLOT_ORDER, SLOT_NAME } from '../shared/data/guns.js?v=20261223a';
import { gunStats, spreadOf, shotDir, kickOf, RecoilCam, DEG } from '../shared/guns.js?v=20261223a';
import { BLOCKS, SOLID, KIND } from '../shared/blocks.js?v=20261223a';
import { GunView } from './gun-view.js?v=20261223a';
import { GunFx } from './gun-fx.js?v=20261223a';
import { GunAudio } from './gun-audio.js?v=20261223a';

const seedOf = id => { let h = 2166136261; const s = String(id); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; };
const now = () => performance.now();
// a block's chip/dust colour by its texture family (a rough palette is enough for a puff)
const DUST = { stone: [0.5, 0.5, 0.5], dirt: [0.42, 0.3, 0.2], wood: [0.5, 0.36, 0.2], sand: [0.78, 0.7, 0.5], leaves: [0.25, 0.42, 0.18], snow: [0.9, 0.92, 0.95], metal: [0.45, 0.45, 0.48], glass: [0.7, 0.8, 0.85] };
const dustOf = b => { const k = (BLOCKS[b] && BLOCKS[b].id) || ''; if (/leaves|grass_plant|fern/.test(k)) return [DUST.leaves, 0]; if (/log|plank|wood|bamboo/.test(k)) return [DUST.wood, 0]; if (/sand/.test(k)) return [DUST.sand, 0]; if (/dirt|grass|mud|clay|farmland/.test(k)) return [DUST.dirt, 0]; if (/snow|ice/.test(k)) return [DUST.snow, 0]; if (/iron|steel|copper|brass|plate|rail|machine/.test(k)) return [DUST.metal, 1]; if (/glass/.test(k)) return [DUST.glass, 1]; return [DUST.stone, 1]; };
const CSS = `
#gunhud { position: absolute; right: 26px; bottom: 92px; text-align: right; font: 600 14px system-ui; color: #f2e8d0; text-shadow: 0 1px 3px #000c; pointer-events: none; display: none; }
#gunhud .mag { font: 800 40px/1 system-ui; letter-spacing: 1px; font-variant-numeric: tabular-nums; }
#gunhud .mag.low { color: #ff9a6a; } #gunhud .mag.empty { color: #ff5a4a; }
#gunhud .res { font: 600 18px system-ui; opacity: .8; font-variant-numeric: tabular-nums; } #gunhud .nm { font: 600 13px system-ui; opacity: .9; margin-top: 2px; }
#gunhud .att { font: 500 11px system-ui; opacity: .7; margin-top: 2px; } #gunhud .ld { font: 600 12px system-ui; color: #ffd27a; }
#gunhud .bar { width: 150px; height: 4px; background: #0007; border-radius: 2px; margin: 6px 0 0 auto; overflow: hidden; } #gunhud .bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg,#d9a24a,#ffe09a); }
#gxh { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; display: none; }
#gxh i { position: absolute; background: rgba(255,255,255,.9); box-shadow: 0 0 2px #000, 0 0 1px #000; }
#gxh i.h { width: 9px; height: 2px; top: -1px; } #gxh i.v { width: 2px; height: 9px; left: -1px; } #gxh b { position: absolute; left: -1px; top: -1px; width: 2px; height: 2px; background: #fff; box-shadow: 0 0 2px #000; }
#ghit { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; opacity: 0; }
#ghit i { position: absolute; width: 10px; height: 2px; background: #fff; box-shadow: 0 0 2px #000; }
#ghit.head i { background: #ffd24a; } #ghit.kill i { background: #ff4a3a; width: 13px; }
#gscope { position: absolute; inset: 0; pointer-events: none; display: none; }
#gscope .lens { position: absolute; left: 50%; top: 50%; border-radius: 50%; transform: translate(-50%,-50%); box-shadow: 0 0 0 200vmax #050403, inset 0 0 60px 30px #000c; }
#gscope svg { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); overflow: visible; }
#gscope .rim { position: absolute; left: 50%; top: 50%; border-radius: 50%; transform: translate(-50%,-50%); border: 6px solid #1a1612; box-shadow: inset 0 0 18px #000; }
`;

export class Guns {
  constructor(g) {
    this.g = g; this.view = new GunView(g.vm); this.fx = new GunFx(g); this.au = new GunAudio(g.audio); g.gunAudio = this.au;
    this.rc = new RecoilCam(); this.seq = 0; this.burst = 0; this.lastShot = -1e9; this.nextAt = 0; this.bloom = 0; this.M = {}; this.S = null; this.key = null; this.slot = -1;
    this.reloading = null; this.queue = []; this.camP = 0; this.camY = 0; this.sensK = 1; this.fovK = 1; this.clickQ = false; this.trigger = false; this.hitIds = new Set(); this.hitAt = 0; this.markT = 0;
    this._d = [0, 0, 0]; this._c = [0, 0, 0]; this._o = [0, 0, 0]; this._r = [0, 0, 0]; this._f = [0, 0, 0]; this._hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, b: 0, dist: 0 };
    if (!document.getElementById('m8css')) { const st = document.createElement('style'); st.id = 'm8css'; st.textContent = CSS; document.head.appendChild(st); }
    const hud = document.getElementById('hud') || document.body;
    hud.insertAdjacentHTML('beforeend', '<div id="gunhud"><div class="mag">0</div><div class="res"></div><div class="nm"></div><div class="att"></div><div class="ld"></div><div class="bar"><i></i></div></div><div id="gxh"><i class="h"></i><i class="h"></i><i class="v"></i><i class="v"></i><b></b></div><div id="ghit"><i></i><i></i><i></i><i></i></div><div id="gscope"><div class="lens"></div><div class="rim"></div><svg></svg></div>');
    this.el = { hud: document.getElementById('gunhud'), xh: document.getElementById('gxh'), hit: document.getElementById('ghit'), scope: document.getElementById('gscope'), cross: document.getElementById('cross') };
    const q = s => this.el.hud.querySelector(s); this.el.mag = q('.mag'); this.el.res = q('.res'); this.el.nm = q('.nm'); this.el.att = q('.att'); this.el.ld = q('.ld'); this.el.bar = q('.bar i');
    this.xhI = [...this.el.xh.querySelectorAll('i')]; this.hitI = [...this.el.hit.querySelectorAll('i')];
    this.hitI.forEach((e, i) => { const a = 45 + i * 90; e.style.transform = `rotate(${a}deg) translate(7px,-1px)`; e.style.transformOrigin = '0 1px'; });
    this.hudSig = ''; this.lastXh = -1; this.scopeOn = false;
  }
  // ---- what is in hand -------------------------------------------------------------------------------------------------------
  stack() { const s = this.g.surv; if (!s || !s.on || !s.inv) return null; return s.inv[this.g.sel] || null; }
  heldGun() { const st = this.stack(), it = st && ITEMS[st.id]; return it && it.gun ? st : null; }
  get active() { return !!this.key; }
  get ads() { return this.view.ads; }
  _refresh() {
    const st = this.heldGun(), inv = this.g.surv && this.g.surv.inv, sel = this.g.sel;
    if (inv === this._inv && sel === this._sel && this.M === this._M) return; this._inv = inv; this._sel = sel; this._M = this.M;
    if (!st) { if (this.key) { this.key = null; this.S = null; this.view.hide(); this.cancelReload(); this.hud(); if (this.g.skills && this.g.skills.drawBar) this.g.skills.drawBar(); } return; }
    const it = ITEMS[st.id], d = st.d || {}, att = d.att || {};
    const sig = it.gun + '|' + (att.optic || '') + (att.muzzle || '') + (att.mag || '') + (att.stock || '') + '|' + sel;
    if (sig !== this.sig || !this.S) {
      const swap = !this.key || this.key !== it.gun || this.slot !== sel; this.sig = sig; this.key = it.gun; this.slot = sel; this.S = gunStats(it.gun, att, this.M); this.G = GUNS[it.gun];
      if (swap) { if (this.g.skills && this.g.skills.drawBar) setTimeout(() => this.g.skills.drawBar(), 0); this.cancelReload(); this.burst = 0; this.bloom = 0; this.au.prepare(it.gun); this.au.foley('raise', 0.4); this.g.send({ t: 'gmods' }); }
      this.view.show(it.gun, att); this.view.adsTime = this.S.adsT;
    }
    this.mag = d.mag | 0; this.ammoKey = (this.S.ammoAlt && d.ammo && this.S.ammoAlt.includes(d.ammo)) ? d.ammo : this.S.ammo; this.hud();
  }
  reserve() { const inv = this.g.surv && this.g.surv.inv; if (!inv || !this.ammoKey) return 0; if (this.g.mode === 'creative') return 999; const id = ITEM[this.ammoKey]; let n = 0; for (const s of inv) if (s && s.id === id) n += s.n; return n; }
  // ---- input ----------------------------------------------------------------------------------------------------------------
  // returns true when the gun took the button
  mouseDown(btn) {
    if (!this.key) {
      const st = this.stack(), it = st && ITEMS[st.id]; if (btn === 2 && it && it.bomb && !this.g.surv.dead) { this.g.send({ t: 'bomb', dir: this.g.player.dir() }); this.g.vm.swing = 1; this.au.foley('fuse', 0.4); return true; }
      return false;
    }
    if (btn === 0) { this.trigger = true; this.clickQ = true; return true; }
    if (btn === 2) { this.adsHeld = true; return true; }
    return false;
  }
  mouseUp(btn) { if (btn === 0) this.trigger = false; if (btn === 2) this.adsHeld = false; }
  mouse(dx, dy) { if (this.key) this.view.mouse(dx, dy); }
  onKey(e) {
    if (!this.key || e.code !== ((this.g.settings && this.g.settings.keys && this.g.settings.keys.skill1) || 'KeyR')) return false;   // UX §5: with a gun in hand the first skill key reloads; skill 1 moves to Alt+1
    if (e.shiftKey) { if (this.S.ammoAlt) { this.g.send({ t: 'ammoKind', sel: this.g.sel }); this.cancelReload(); } return true; }
    this.reload(); return true;
  }
  reload() {
    if (!this.key || this.reloading || (this.reloadAsk && now() - this.reloadAsk < 400)) return;
    if (this.mag >= this.S.mag) return; if (this.reserve() <= 0) { this.g.toast && this.g.toast(`Hết ${itemName(ITEM[this.ammoKey])}`); this.au.foley('dry', 0.5); return; }
    this.reloadAsk = now(); this.g.send({ t: 'greload', sel: this.g.sel });
  }
  cancelReload() { if (this.reloading) { this.reloading = null; this.view.cancelReload(); this.queue.length = 0; } }
  // ---- firing ---------------------------------------------------------------------------------------------------------------
  _canFire() { const g = this.g; return this.key && !g.overlay && !(g.atControls && g.atControls()) && !(g.surv && g.surv.dead) && document.pointerLockElement && this.view.drawT >= 0.55 && this.view.sprint < 0.5; }
  fire() {
    const g = this.g, S = this.S, P = g.player, t = now();
    if (this.reloading && !S.perShell) return;
    if (this.mag <= 0) { this.au.foley('dry', 0.55); this.view.dry(); this.nextAt = t + 250; if (this.reserve() > 0) this.reload(); return; }
    if (this.reloading && S.perShell) { this.reloading = null; this.view.cancelReload(); this.queue.length = 0; }   // the shotgun fires out of a reload
    const ads = this.view.ads, speed = Math.hypot(P.vel[0], P.vel[2]), air = !P.ground && !P.inWater;
    if (t - this.lastShot > S.recoil.burstReset * 1000) this.burst = 0;
    const seq = ++this.seq, seed = this.seed ??= seedOf(g.myId), aim = P.dirTo(this._d), eye = P.eyeTo(this._o);
    const deg = spreadOf(S, { ads, speed, air, bloom: this.bloom, still: speed < 0.2, noSway: !!this.M.noSway });
    const hits = [], ends = [], hm = this.hitMap ||= new Map(); hm.clear();
    if (!S.rocket) {
      const centre = S.pellets > 1 ? shotDir(seed, seq, 99, aim, deg, this._c) : null, cone = S.pellets > 1 ? S.cone + (S.coneAds - S.cone) * ads : deg;
      for (let k = 0; k < S.pellets; k++) {
        const d = shotDir(seed, seq, k, centre || aim, cone, this._r); this._trace(eye, d, S, hm, ends, k);
      }
      for (const [id, h] of hm) hits.push([id, h[0], h[1]]);
      this.hitIds.clear(); for (const h of hits) this.hitIds.add(h[0]); this.hitAt = t;
    }
    g.send({ t: 'fire', seq, sel: g.sel, dir: [aim[0], aim[1], aim[2]], ads: +ads.toFixed(2), hits, ends });
    this.mag--; if (this.mag < 0) this.mag = 0;
    // feel: kick, view model, flash, smoke, tracers, cases, sound
    const kk = kickOf(S, this.burst, ads, this._f); const side = this.G.recoil.pattern.length > 6 ? 1 : (Math.random() < 0.5 ? -1 : 1);
    this.rc.kick(kk[0], kk[1] * side, S.recoil.keep, S.recoil.recover); this.lastKick = [kk[0], kk[1] * side]; this.kicks = (this.kicks || 0) + 1;
    this.burst++; this.lastShot = t; this.bloom = Math.min(S.spread.bloomMax, this.bloom + S.spread.bloom); this.nextAt = t + S.interval * 1000;
    const sil = !!(S.att.muzzle), heavy = S.kind === 'shotgun' || S.kind === 'sniper' || S.kind === 'launcher';
    this.view.fire(sil, this.mag === 0); this.au.shot(this.key, sil);
    if (g.avatar && g.camMode !== 0) g.avatar.act(0);   // third person: the avatar's shouldered kick
    if (heavy && !(g.settings && g.settings.reduceMotion)) g.shake = Math.min(1, (g.shake || 0) + (S.kind === 'launcher' ? 0.45 : 0.22));
    const mw = this.view.muzzleWorld, fx = this.fx;
    if (!sil) fx.flash([mw.x, mw.y, mw.z], 7, 2.2 * S.flash, 1.3 * S.flash, 0.55 * S.flash);
    fx.puff(mw.x + aim[0] * 0.15, mw.y + aim[1] * 0.15, mw.z + aim[2] * 0.15, aim[0] * 1.2, 0.25, aim[2] * 1.2, 0.05, heavy ? 0.5 : 0.28, heavy ? 1.2 : 0.7, 0.8, 0.78, 0.75, sil ? 0.25 : 0.45, 3, 0.25);
    if (S.kind === 'launcher') for (let i = 0; i < 8; i++) { const bx = this.view.ejectWorld; void bx; fx.puff(eye[0] - aim[0] * 1.1, eye[1] - 0.15 - aim[1] * 1.1, eye[2] - aim[2] * 1.1, -aim[0] * (3 + Math.random() * 3) + (Math.random() - 0.5), Math.random() * 0.8, -aim[2] * (3 + Math.random() * 3) + (Math.random() - 0.5), 0.2, 1.2, 1.6, 0.8, 0.78, 0.74, 0.6, 2.5, 0.3); }
    for (let i = 0; i < ends.length; i++) { const e = ends[i]; if (S.pellets === 1 || i % 2 === 0) fx.tracer([mw.x, mw.y, mw.z], e); this._impact(e, aim); }
    if (S.kind === 'pistol' || S.kind === 'rifle') this._eject();
    else if (S.kind === 'sniper') { this._q(S.bolt * 0.12, 'boltUp'); this._q(S.bolt * 0.32, 'boltBack'); this._q(S.bolt * 0.45, 'eject'); this._q(S.bolt * 0.6, 'boltFwd'); }
    else if (S.kind === 'shotgun') { this._q(S.pump * 0.12, 'pump'); this._q(S.pump * 0.38, 'eject'); }
    if (this.mag === 0 && this.reserve() > 0) this._q(0.32, 'autoreload');
    this.hud();
  }
  // one pellet: blocks by the world's ray, creatures by a slab test up to the block; pierce lets the sniper go through two
  _trace(eye, d, S, hm, ends, k) {
    const g = this.g, H = this._hit, max = S.range; let blockD = max; H.b = 0;
    const r = this._ray(eye, d, max, H); if (r) blockD = H.dist;
    let pierce = S.pierce + Math.round(this.M.pierce || 0), from = 0, endD = blockD, endKind = r ? 1 : 0;
    const skip = this._skip ||= new Set(); skip.clear();
    while (pierce > 0) {
      const m = this._pick(eye, d, from, endD, skip); if (!m) break;
      const v = m.v, h = hm.get(v.id); const head = m.y > v.pos[1] + v.size[1] * (v.scale || 1) * 0.74 ? 1 : 0;
      if (h) { h[1]++; h[0] = h[0] || head; } else hm.set(v.id, [head, 1]);
      skip.add(v); pierce--; if (pierce <= 0) { endD = m.t; endKind = 2; }
    }
    if (ends.length < 12) { const e = [eye[0] + d[0] * endD, eye[1] + d[1] * endD, eye[2] + d[2] * endD, endKind]; if (endKind === 1) { e.push(H.nx || 0, H.ny || 0, H.nz || 0, r ? r.b : 0); } ends.push(e); }
    void k;
  }
  // the voxel ray of a bullet: solid blocks stop it, plants and liquids do not (the server's line test agrees)
  _ray(o, d, max, out) {
    const W = this.g.world; let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]), tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
    let tx = (sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx, ty = (sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy, tz = (sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz, nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= max) {
      const b = W.get(x, y, z);
      if (b > 0 && SOLID[b] && KIND[b] !== 1 && KIND[b] !== 2) { out.x = x; out.y = y; out.z = z; out.b = b; out.nx = nx; out.ny = ny; out.nz = nz; out.dist = t; return out; }
      if (b < 0) return null;   // unloaded: nothing to hit
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; } else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
  _pick(eye, dir, t0min, maxD, skip) {
    let best = null, bd = maxD, by = 0; const s = this.g.surv;
    const test = v => {
      if (!v || v.dead || skip.has(v) || !v.size) return; const sc = v.scale || 1, w = v.size[0], h = v.size[1], r = Math.max(w, v.size[2]) / 2 * sc, cx = v.pos[0], cz = v.pos[2], y0 = v.pos[1], y1 = v.pos[1] + h * sc;
      let t0 = t0min, t1 = bd;
      for (let a = 0; a < 3; a++) {
        const lo = a === 1 ? y0 : (a ? cz : cx) - r, hi = a === 1 ? y1 : (a ? cz : cx) + r, o = eye[a], dd = dir[a];
        if (Math.abs(dd) < 1e-6) { if (o < lo || o > hi) return; continue; }
        let ta = (lo - o) / dd, tb = (hi - o) / dd; if (ta > tb) { const q = ta; ta = tb; tb = q; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return;
      }
      if (t0 < bd) { bd = t0; best = v; by = eye[1] + dir[1] * (t0 + 0.05); }
    };
    if (s && s.mobs) for (const v of s.mobs.values()) test(v);
    if (this.g.boss && this.g.boss.targets) for (const v of this.g.boss.targets) test(v);
    return best ? (this._pk ||= { v: null, t: 0, y: 0 }, this._pk.v = best, this._pk.t = bd, this._pk.y = by, this._pk) : null;
  }
  _impact(e, d) {
    if (e[3] === 1) { const [col, hard] = dustOf(e[7] || 0); this.fx.impactBlock(e, [e[4], e[5], e[6]], col, hard, this.S && this.S.kind === 'sniper' ? 1.6 : this.S && this.S.kind === 'shotgun' ? 0.7 : 1, e[7] || 0); if (Math.random() < 0.6) this.au.foley('hull', 0.12); }
    else if (e[3] === 2) this.fx.impactMob(e, d, false);
  }
  _eject() {
    const v = this.view, ew = v.ejectWorld, P = this.g.player, yaw = P.yaw, r = this._r, f = this._f;
    f[0] = Math.cos(yaw); f[1] = 0; f[2] = Math.sin(yaw); r[0] = -f[2]; r[1] = 0; r[2] = f[0];
    const d = P.dirTo(this._c); r[0] = -d[2]; r[2] = d[0]; const l = Math.hypot(r[0], r[2]) || 1; r[0] /= l; r[2] /= l;
    this.fx.shell([ew.x, ew.y, ew.z], r, d, this.S.kind === 'shotgun', this.S.kind === 'pistol' ? 0.75 : this.S.kind === 'sniper' ? 1.3 : 1);
  }
  _q(dt, what) { this.queue.push(now() + dt * 1000, what); }
  // ---- server messages ------------------------------------------------------------------------------------------------------
  onServer(m) {
    const g = this.g;
    switch (m.t) {
      case 'gmag': if (this.key && m.sel === g.sel) { this.mag = m.mag; if (m.dry) { this.au.foley('dry', 0.5); this.view.dry(); } this.hud(); } return true;
      case 'gmods': this.M = m.M || {}; this._M = null; this.S = null; this._inv = null; return true;
      case 'greload': {
        if (!this.key || m.sel !== g.sel) return true; this.reloadAsk = 0;
        const T = m.T, empty = (m.have | 0) === 0, S = this.S; this.reloading = { t0: now(), T, per: m.per, add: m.add }; this.view.reload(T, empty, !!m.per, m.add);
        this.queue.length = 0;
        if (m.per) { for (let i = 0; i < Math.max(1, m.add); i++) this._q(S.reloadStart + (i + 0.55) * S.reload, 'shell'); if (empty) this._q(T - 0.3, 'pump'); }
        else if (S.kind === 'launcher') { this._q(T * 0.15, 'raise'); this._q(T * 0.45, 'rocketIn'); }
        else { this._q(T * 0.14, 'magOut'); this._q(T * 0.58, 'magIn'); if (empty) { if (S.kind === 'pistol') this._q(T * 0.8, 'slide'); else if (S.kind === 'sniper') { this._q(T * 0.08, 'boltUp'); this._q(T * 0.82, 'boltFwd'); } else this._q(T * 0.76, 'rack'); } }
        return true;
      }
      case 'greloaded': if (m.sel === g.sel) { if (typeof m.mag === 'number') this.mag = m.mag; this.reloading = null; this.view.reloadDone(); this.reloadMs = m.ms; this.hud(); } return true;
      case 'gfx': this.remoteShot(m); return true;
      case 'proj': { const R = this.fx.proj(m); if (m.k !== 'bomb') { const p = g.W.camera.position, dd = Math.hypot(m.o[0] - p.x, m.o[1] - p.y, m.o[2] - p.z); if (m.who !== g.myId) this.au.shot('gun_launcher', false, m.o, dd); } if (m.who === g.myId && m.k === 'guided_missile') this.guided = R; return true; }
      case 'projp': this.fx.projp(m); return true;
      case 'projEnd': this.fx.projEnd(m); if (this.guided && this.guided.id === -1) this.guided = null; return true;
      case 'boom': {
        const p = g.W.camera.position, dist = Math.hypot(m.p[0] - p.x, m.p[1] - p.y, m.p[2] - p.z);
        this.fx.explode(m.p, m.r || 3, g.world, dist); this.au.boom(m.p, dist);
        if (dist < (m.r || 3) * 3 && !(g.settings && g.settings.reduceMotion)) this.stopT = Math.max(this.stopT || 0, 0.09);
        if (!(g.settings && g.settings.reduceMotion)) g.shake = Math.min(1, (g.shake || 0) + Math.max(0, 1.1 - dist / ((m.r || 3) * 7)));
        return true;
      }
    }
    return false;
  }
  // somebody else's shot: sound in 3D, flash light, tracers to the ends they saw, impacts, and the whiz of a bullet near my head
  remoteShot(m) {
    const g = this.g, cam = g.W.camera.position, o = m.o, d = m.d, dist = Math.hypot(o[0] - cam.x, o[1] - cam.y, o[2] - cam.z);
    this.au.prepare(m.w); this.au.shot(m.w, !!m.sil, o, dist);
    { const oth = g.others && g.others.get(m.who); if (oth && oth.a.act) oth.a.act(0); }   // the shooter's avatar kicks
    const mz = [o[0] + d[0] * 0.8, o[1] - 0.25 + d[1] * 0.8, o[2] + d[2] * 0.8];
    if (!m.sil) { this.fx.flash(mz, 6, 2, 1.2, 0.5); const P = g.skills && g.skills.pool; if (P) P.glow(mz[0], mz[1], mz[2], 0.15, 0.5, 0.06, this.fx.hotC ||= [1, 0.62, 0.25]); }
    for (const e of m.ends || []) {
      this.fx.tracer(mz, e); this._impact(e, d);
      // closest approach of the tracer to my ear
      const vx = cam.x - mz[0], vy = cam.y - mz[1], vz = cam.z - mz[2], L = Math.hypot(e[0] - mz[0], e[1] - mz[1], e[2] - mz[2]) || 1, ux = (e[0] - mz[0]) / L, uy = (e[1] - mz[1]) / L, uz = (e[2] - mz[2]) / L, t = vx * ux + vy * uy + vz * uz;
      if (t > 2 && t < L) { const px = vx - ux * t, py = vy - uy * t, pz = vz - uz * t; if (px * px + py * py + pz * pz < 9) this.au.foley('whiz', 0.5); }
    }
  }
  // ---- per frame ------------------------------------------------------------------------------------------------------------
  update(dt) {
    const g = this.g; this._refresh();
    // hit-stop (ART-AUDIO §4): a kill or a blast close by holds the gun and the effects almost still for 50-90 ms
    let dv = dt * (this.slow || 1); if (this.stopT > 0) { this.stopT -= dt; dv *= 0.08; }   // (slow: the shot tools' slow motion)
    this.fx.update(dv, g.W.camera); this.au.listen(g.W.camera);
    // queued foley / ejections / auto reload
    if (this.queue.length) { const t = now(); for (let i = 0; i < this.queue.length; i += 2) { if (this.queue[i] > t) continue; const w = this.queue[i + 1]; this.queue.splice(i, 2); i -= 2; if (w === 'eject') this._eject(); else if (w === 'autoreload') this.reload(); else this.au.foley(w, 0.55); } }
    if (!this.key) { this.camP = this.camY = 0; this.sensK = 1; this.fovK = 1; this.rc.reset(); this._scope(false); return; }
    // fire: a click always queues one shot; automatics keep firing while held
    const t = now();
    if ((this.clickQ || (this.trigger && this.S.auto)) && t >= this.nextAt && this._canFire()) { this.clickQ = false; this.fire(); }
    else if (this.clickQ && t >= this.nextAt + 200) this.clickQ = false;
    // guided missile: steer along my aim at 10 Hz while LMB is held
    if (this.guided && this.trigger && (this.steerT = (this.steerT || 0) - dt) <= 0) { this.steerT = 0.1; const d = g.player.dirTo(this._d); g.send({ t: 'steer', id: this.guided.id, d: [d[0], d[1], d[2]] }); }
    // recoil: the permanent share moves the aim; the transient part rides on the camera
    this.rc.update(dt);
    if (this.rc.permP || this.rc.permY) { const P = g.player; P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch + this.rc.permP)); P.yaw += this.rc.permY; this.rc.permP = this.rc.permY = 0; }
    // scope sway (×4, ×8): a slow figure of eight, still while holding breath (sneak) or with Tay Không Run
    const ads = this.view.ads, S = this.S; let swP = 0, swY = 0;
    if (S.sway && ads > 0.5 && !this.M.noSway) { const hb = g.keys && g.keys.has('sneak') ? 0.15 : 1, tt = t / 1000; swP = Math.sin(tt * 1.1) * 0.0022 * S.sway * hb; swY = Math.sin(tt * 0.55) * 0.003 * S.sway * hb; }
    this.camP = this.rc.pitch + swP; this.camY = this.rc.yaw + swY;
    this.bloom = Math.max(0, this.bloom - dt * (t - this.lastShot > 120 ? 6 : 0.8) * S.spread.bloom * 4);
    // zoom: the gun's iron zoom or the optic's, eased with ADS; mouse sensitivity follows the zoom
    const z = 1 + (S.zoom - 1) * ads; this.fovK = 1 / z; this.sensK = 1 / Math.pow(z, 0.9);
    if (!this.view._envTex) this.view.makeEnvMap(g.W.r);
    { const L = g.vm && g.vm.lit; if (L) this.view.tone(Math.min(1, 0.15 + 0.85 * L.sky + 0.4 * L.blk)); }
    this.view.update(dv, this._st(), g.W.camera);
    this._scope(S.reticle === 'scope' && ads > 0.92);
    this._crosshair(ads);
    if (this.markT > 0) { this.markT -= dt; this.el.hit.style.opacity = Math.max(0, Math.min(1, this.markT / 0.12)).toFixed(2); }
    if (this.reloading) { const u = Math.min(1, (t - this.reloading.t0) / 1000 / this.reloading.T); this.el.bar.style.width = (u * 100).toFixed(1) + '%'; } else if (this.barOn) this.el.bar.style.width = '0';
    this.barOn = !!this.reloading;
  }
  _st() {
    const P = this.g.player, s = this._stO ||= { ads: false, sprint: false, speed: 0, air: false, vy: 0, firing: false, strafe: 0 };
    s.ads = !!this.adsHeld && !(this.g.overlay); s.sprint = !!P.sprinting; s.speed = Math.hypot(P.vel[0], P.vel[2]); s.air = !P.ground && !P.inWater; s.vy = P.vel[1]; s.firing = this.trigger || now() - this.lastShot < 300;
    const K = this.g.keys; s.strafe = K ? (K.has('right') ? 1 : 0) - (K.has('left') ? 1 : 0) : 0; return s;
  }
  // a hit report from the server about one of the creatures my last shot claimed
  onHit(m) { if (!this.key || now() - this.hitAt > 600 || !this.hitIds.has(m.id)) return; const head = !!m.crit; this.mark(head ? 'head' : ''); this.au.foley(head ? 'headmark' : 'hitmark', 0.35); if (m.pos) this.fx.impactMob(m.pos, this._d, head); }
  onKilled(m) { if (now() - this.hitAt > 1500 || !this.hitIds.has(m.id)) return; this.mark('kill'); this.au.foley('killmark', 0.45); if (!(this.g.settings && this.g.settings.reduceMotion)) this.stopT = Math.max(this.stopT || 0, 0.05); }
  mark(cls) { const e = this.el.hit; e.className = cls; this.markT = cls === 'kill' ? 0.4 : 0.22; e.style.opacity = '1'; }
  _crosshair(ads) {
    const S = this.S, P = this.g.player, cam = this.g.W.camera, show = ads < 0.5 && !this.scopeOn && this.view.sprint < 0.5;
    const vis = (this.key ? 1 : 0) + (show ? 2 : 0);   // style writes only when the state changes (no per-frame strings)
    if (vis !== this.xhVis) { this.xhVis = vis; if (this.el.cross) this.el.cross.style.display = this.key ? 'none' : ''; this.el.xh.style.display = show ? 'block' : 'none'; }
    if (!show) { this.lastXh = -1; return; }
    const so = this._spO ||= { ads: 0, speed: 0, air: false, bloom: 0 }; so.ads = ads; so.speed = Math.hypot(P.vel[0], P.vel[2]); so.air = !P.ground && !P.inWater; so.bloom = this.bloom;
    const deg = S.pellets > 1 ? S.cone + (S.coneAds - S.cone) * ads : spreadOf(S, so);
    const px = Math.round(4 + Math.tan(deg * DEG) / Math.tan(cam.fov * DEG / 2) * innerHeight / 2 / ((window.UI && window.UI.s) || 1));
    if (px === this.lastXh) return; this.lastXh = px; const [l, r, u, d] = this.xhI;
    l.style.left = (-px - 9) + 'px'; r.style.left = px + 'px'; u.style.top = (-px - 9) + 'px'; d.style.top = px + 'px';
  }
  _scope(on) {
    if (on === this.scopeOn) return; this.scopeOn = on; this.view.setScope(on); const e = this.el.scope; e.style.display = on ? 'block' : 'none'; if (!on) return;
    const R = Math.min(innerWidth, innerHeight) * 0.46, sv = e.querySelector('svg'), lens = e.querySelector('.lens'), rim = e.querySelector('.rim'), x8 = this.S.zoom >= 8;
    lens.style.width = lens.style.height = rim.style.width = rim.style.height = (R * 2) + 'px';
    const L = []; L.push(`<line x1="${-R}" y1="0" x2="${-R * 0.06}" y2="0"/><line x1="${R * 0.06}" y1="0" x2="${R}" y2="0"/><line x1="0" y1="${-R}" x2="0" y2="${-R * 0.06}"/>`);
    L.push(`<line x1="0" y1="${R * 0.06}" x2="0" y2="${R}"/>`);
    for (let i = 1; i <= (x8 ? 6 : 4); i++) { const y = R * 0.06 * i * 1.4; L.push(`<line x1="${-R * 0.025}" y1="${y}" x2="${R * 0.025}" y2="${y}" stroke-width="1.2"/>`); }
    sv.innerHTML = `<g stroke="#0a0806" stroke-width="2" fill="none">${L.join('')}<line x1="${-R}" y1="0" x2="${-R * 0.55}" y2="0" stroke-width="5"/><line x1="${R * 0.55}" y1="0" x2="${R}" y2="0" stroke-width="5"/><line x1="0" y1="${R * 0.55}" x2="0" y2="${R}" stroke-width="5"/></g><circle r="1.6" fill="#ff3a24"/>`;
  }
  // the ammo panel (only rebuilt when something on it changed)
  hud() {
    const show = !!this.key; this.el.hud.style.display = show ? 'block' : 'none'; if (!show) { if (this.el.cross) this.el.cross.style.display = ''; return; }
    const S = this.S, res = this.reserve(), att = S.att, sig = this.mag + '|' + res + '|' + this.sig + '|' + this.ammoKey + '|' + (this.reloading ? 1 : 0);
    if (sig === this.hudSig) return; this.hudSig = sig;
    this.el.mag.textContent = this.mag; this.el.mag.className = 'mag' + (this.mag === 0 ? ' empty' : this.mag <= Math.ceil(S.mag * 0.25) ? ' low' : '');
    this.el.res.textContent = `/ ${this.g.mode === 'creative' ? '∞' : res}`; this.el.nm.textContent = GUNS[this.key].vi;
    this.el.att.textContent = SLOT_ORDER.filter(s => att[s]).map(s => ATTACH[Object.keys(ATTACH).find(k => ATTACH[k] === att[s])].vi).join(' · ');
    this.el.ld.textContent = S.ammoAlt ? `Đạn: ${itemName(ITEM[this.ammoKey])} (Shift+R đổi)` : this.reloading ? 'Đang nạp…' : (this.mag === 0 && res > 0 ? 'R để nạp' : '');
    void SLOT_NAME;
  }
}
