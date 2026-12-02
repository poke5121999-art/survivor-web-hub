// Drop 12 (owner-override addition, Mini-Mart style): clickable ad bubbles for instant progress. An ad floats out every
// ~60-90 s, lives AD.life seconds, and is claimed by one click (never watched, never blocking). Rewards (random per
// spawn): 'x2' = the money boost (economy boost kind 0, the same one the golden orbs start) at x2 for AD.boostSec,
// extending a running money boost and never lowering its power; 'lump' = instant cash worth AD.lumpMinutes of the
// current income (the Gold Teller's "minute of income": max(60, best minute of the last 3, dps x 60)), capped to
// AD.lumpCap x lifetime earnings so it never trivialises the late game.
// Host-authoritative: the host's sim spawns and resolves; guests mirror wire() and send a claim command (coop.js).
// Saved: the pending ad and the ad boost still running (the economy's own boosts are not saved by the game).
import { num } from './sane.js';
import { SRC } from './economy.js';
import { FEATURES } from './features.js';   // ADS_ENABLED: off = no ad spawns, no claims, saved ad data kept untouched

// ---- tuning: everything about ads in one block ----
export const AD = {
  firstAt: 45,          // s of play before the first ad
  gapMin: 60, gapMax: 90,   // s between ads (from the previous one leaving)
  life: 14,             // s an ad stays clickable before it drifts off
  maxOnScreen: 1,       // ads visible at once
  boostKind: 0,         // economy boost kind 0 = money multiplier (stat 20)
  boostPower: 2,        // x2 income
  boostSec: 30,         // s of x2
  lumpMinutes: 0.75,    // 45 s of current income
  lumpFloor: 50,        // $ at the very start
  lumpCap: 0.08,        // at most 8 % of lifetime earnings (+ the floor)
  xChance: 0.5,         // chance of 'x2' (else 'lump')
};

export class Ads {
  // its own RNG: the game's shared one must not shift (drones, orbs, pile picks stay identical)
  constructor(g, seed = 0xAD5) { this.g = g; let a = seed | 0; this.rand = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; this.reset(); }
  reset() { this.next = AD.firstAt; this.ad = null; this.seq = 0; this.boostLeft = 0; this.claims = 0; this.lastPay = 0; }
  // the cash a lump would pay right now
  lumpValue() {
    const g = this.g, F = g.finds, e = g.econ;
    let m = Math.max(60, F && F.bestMinute ? F.bestMinute() : 0); const ips = e.dps || 0; if (ips * 60 > m) m = ips * 60;
    const v = Math.min(AD.lumpMinutes * m, AD.lumpFloor + AD.lumpCap * Math.max(0, e.lifetime || 0));
    return Math.max(AD.lumpFloor, Math.floor(v));
  }
  step(dt) {
    if (!FEATURES.ADS_ENABLED || !(dt > 0)) return;
    if (this.boostLeft > 0) this.boostLeft = Math.max(0, this.boostLeft - dt);
    if (this.ad) { this.ad.left -= dt; if (this.ad.left <= 0) { this.g.events.push({ type: 'adGone', id: this.ad.id }); this.ad = null; this.next = this.gap(); } return; }
    this.next -= dt;
    if (this.next <= 0) {
      const kind = this.rand() < AD.xChance ? 'x2' : 'lump';
      this.ad = { id: ++this.seq, kind, left: AD.life, life: AD.life, x: 0.15 + this.rand() * 0.7 };
      this.g.events.push({ type: 'adSpawn', id: this.ad.id, kind });
    }
  }
  gap() { return AD.gapMin + this.rand() * (AD.gapMax - AD.gapMin); }
  // a click: claims the ad with this id (who = the player seat for co-op toasts); returns the reward or null
  claim(id, who = 0) {
    if (!FEATURES.ADS_ENABLED) return null;
    const a = this.ad; if (!a || a.id !== id) return null;
    this.ad = null; this.next = this.gap(); this.claims++;
    const g = this.g, e = g.econ;
    let r;
    if (a.kind === 'x2') { this.applyBoost(AD.boostSec); r = { kind: 'x2', sec: AD.boostSec, power: AD.boostPower }; }
    else { const pay = this.lumpValue(); e.add(pay, SRC.Reward); this.lastPay = pay; r = { kind: 'lump', pay }; }
    e.track('AdsClaimed');
    g.events.push({ type: 'adClaim', id, who, ...r });
    return r;
  }
  // extend a running money boost to at least `sec`, never lowering its power (an orb's x4.9 stays x4.9)
  applyBoost(sec) {
    const e = this.g.econ, ex = e.boosts.find(b => b.kind === AD.boostKind && b.remaining > 0);
    if (ex) { ex.remaining = Math.max(ex.remaining, sec); ex.duration = Math.max(ex.duration, sec); ex.power = Math.max(ex.power || 0, AD.boostPower); e.recalc(); e.events.push({ type: 'boost', kind: AD.boostKind, duration: sec, power: ex.power }); }
    else e.startBoost(AD.boostKind, sec, AD.boostPower);
    this.boostLeft = Math.max(this.boostLeft, sec);
  }
  save() { if (!FEATURES.ADS_ENABLED && this._raw) return this._raw; return { n: this.next, s: this.seq, c: this.claims, b: this.boostLeft, a: this.ad ? { id: this.ad.id, k: this.ad.kind, l: this.ad.left, x: this.ad.x } : null }; }
  load(s) {
    this.reset(); this._raw = s && typeof s === 'object' ? s : null; if (!FEATURES.ADS_ENABLED || !s || typeof s !== 'object') return;   // off: the saved ad state is kept as is and written back
    this.next = num(s.n, AD.firstAt, 0, AD.gapMax * 2); this.seq = num(s.s, 0, 0, 1e9) | 0; this.claims = num(s.c, 0, 0, 1e9) | 0;
    const A = s.a; if (A && typeof A === 'object' && (A.k === 'x2' || A.k === 'lump')) this.ad = { id: num(A.id, 1, 1, 1e9) | 0, kind: A.k, left: num(A.l, AD.life, 0.5, AD.life), life: AD.life, x: num(A.x, 0.5, 0, 1) };
    const b = num(s.b, 0, 0, AD.boostSec); if (b > 0) this.applyBoost(b);   // the ad boost still running comes back
  }
  wire() { if (!FEATURES.ADS_ENABLED) return null; return { a: this.ad ? [this.ad.id, this.ad.kind, +this.ad.left.toFixed(2), +this.ad.x.toFixed(3)] : null, b: +this.boostLeft.toFixed(2), lp: this.lumpValue() }; }
  applyWire(w) { if (!FEATURES.ADS_ENABLED || !w) return; const A = w.a; this.ad = A ? { id: A[0], kind: A[1], left: A[2], life: AD.life, x: A[3] } : null; this.boostLeft = w.b || 0; this.wireLump = w.lp || 0; }
}
