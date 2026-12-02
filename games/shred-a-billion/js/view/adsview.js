// Drop 12 (owner override, Mini-Mart style): the ad bubble. One card built in code (no art file), pooled: it is made
// once and shown / hidden; the claim burst uses a fixed pool of spark spans. Click / tap the card, or press B, to claim
// (the game is pointer-locked while playing, so a key is needed on desktop). A pill under it counts down the x2 income.
// The sim decides everything (js/sim/ads.js; co-op: the host); this only draws game.ads and sends the click.
import { T } from '../sim/i18n.js';
import { Num } from '../sim/economy.js';
import { AD } from '../sim/ads.js';
import { FEATURES } from '../sim/features.js';

const UI = './art/ui/';
const SPARKS = 10;
const CSS = `
#adCard { position: absolute; right: calc(14px * var(--ui)); top: calc(96px * var(--ui)); z-index: 6; pointer-events: auto; cursor: pointer;
  display: flex; align-items: center; gap: calc(8px * var(--ui)); padding: calc(6px * var(--ui)) calc(12px * var(--ui)) calc(6px * var(--ui)) calc(6px * var(--ui));
  border-radius: calc(16px * var(--ui)); background: linear-gradient(160deg, #ffe27a, #ffb21f 60%, #ff8a00); color: #3b1d00;
  box-shadow: 0 0 0 calc(3px * var(--ui)) #fff6, 0 calc(4px * var(--ui)) calc(14px * var(--ui)) #0008; font-weight: 900;
  transform: translateX(140%); transition: transform .35s cubic-bezier(.2,1.4,.4,1), opacity .25s; opacity: 0; }
#adCard.on { transform: translateX(0); opacity: 1; animation: adBob 1.6s ease-in-out infinite; }
#adCard.claimed { animation: adPop .45s ease-out forwards; }
#adCard .ic { width: calc(40px * var(--ui)); height: calc(40px * var(--ui)); border-radius: 50%; background: #fff8; display: grid; place-items: center; animation: adSpin 2.4s linear infinite; }
#adCard .ic img { width: 80%; height: 80%; }
#adCard .h { font-size: calc(17px * var(--ui)); line-height: 1; letter-spacing: .02em; }
#adCard .d { font-size: calc(11px * var(--ui)); font-weight: 700; opacity: .8; margin-top: 2px; }
#adCard .key { font-size: calc(12px * var(--ui)); background: #3b1d00; color: #ffe27a; border-radius: 6px; padding: 1px 6px; margin-left: 2px; }
#adCard .life { position: absolute; left: 10%; right: 10%; bottom: calc(-5px * var(--ui)); height: calc(4px * var(--ui)); border-radius: 2px; background: #0006; overflow: hidden; }
#adCard .life b { display: block; height: 100%; width: 100%; background: #fff; transform-origin: left; }
#adCard .spk { position: absolute; left: 30px; top: 50%; width: 10px; height: 10px; border-radius: 50%; background: radial-gradient(#fff, #ffd318 60%, #ffd31800); opacity: 0; pointer-events: none; }
#adCard.claimed .spk { animation: adSpk .5s ease-out forwards; }
#adPill { position: absolute; right: calc(14px * var(--ui)); top: calc(96px * var(--ui)); z-index: 5; display: flex; align-items: center; gap: 6px; font-weight: 900;
  font-size: calc(14px * var(--ui)); color: #ffe27a; background: rgba(16, 22, 61, 0.72); border-radius: 999px; padding: 3px 12px 3px 4px; }
#adPill img { height: calc(22px * var(--ui)); }
@keyframes adBob { 0%,100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(calc(-5px * var(--ui))) rotate(1.5deg); } }
@keyframes adSpin { 0%,100% { transform: rotate(-8deg) scale(1); } 50% { transform: rotate(8deg) scale(1.08); } }
@keyframes adPop { 0% { transform: scale(1); opacity: 1; } 35% { transform: scale(1.25); opacity: 1; } 100% { transform: scale(.4) translateY(calc(-60px * var(--ui))); opacity: 0; } }
@keyframes adSpk { 0% { opacity: 1; transform: translate(0, 0) scale(1); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.3); } }
`;

export class AdsView {
  // root: the HUD root; o: { claim(id): send the claim, sfx(name, opts), toast(title, sub, ms) }
  constructor(root, game, o) {
    this.g = game; this.o = o; this.cur = 0; this.kind = ''; this.lifeK = -1; this.pillS = -1; this.lumpT = 0; this.gone = 0;
    if (!document.getElementById('adCss')) { const s = document.createElement('style'); s.id = 'adCss'; s.textContent = CSS; document.head.appendChild(s); }
    const c = this.card = document.createElement('div'); c.id = 'adCard';
    c.innerHTML = `<div class="ic"><img alt=""></div><div><div class="h"></div><div class="d"></div></div><span class="key">B</span><i class="life"><b></b></i>` +
      Array.from({ length: SPARKS }, (_, i) => { const a = i / SPARKS * 6.283; return `<i class="spk" style="--dx:${Math.round(Math.cos(a) * 70)}px;--dy:${Math.round(Math.sin(a) * 50)}px"></i>`; }).join('');
    c.style.visibility = 'hidden';
    c.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.claim(); });
    this.img = c.querySelector('.ic img'); this.h = c.querySelector('.h'); this.d = c.querySelector('.d'); this.life = c.querySelector('.life b');
    const p = this.pill = document.createElement('div'); p.id = 'adPill'; p.className = 'hidden'; p.innerHTML = `<img src="${UI}boost_money.webp" alt=""><span></span>`;
    this.pillT = p.querySelector('span');
    root.appendChild(c); root.appendChild(p);
    if (!FEATURES.ADS_ENABLED) { c.style.display = 'none'; p.style.display = 'none'; }   // ads off: no card, no x2 pill
  }
  // click / tap / B: claim the ad on screen (the burst plays at once; the host resolves the reward)
  claim() {
    const a = this.g.ads.ad; if (!a || this.c === a.id) return false;
    this.c = a.id; this.card.classList.remove('on'); this.card.classList.add('claimed'); this.gone = 0.5;
    this.o.sfx && this.o.sfx('BoostPickup');
    this.o.claim(a.id); return true;
  }
  onEvent(e) {
    if (e.type === 'adSpawn') this.o.sfx && this.o.sfx('Appear', { vol: 0.35 });
    else if (e.type === 'adClaim' && this.o.toast) this.o.toast(e.kind === 'x2' ? T('ad.toast.x2', e.sec) : T('ad.toast.lump', Num.money(e.pay)), '', 2400);
  }
  update(dt) {
    if (!FEATURES.ADS_ENABLED) return;
    const ads = this.g.ads, a = ads.ad, c = this.card;
    if (this.gone > 0) { this.gone -= dt; if (this.gone <= 0) { c.classList.remove('claimed'); c.style.visibility = 'hidden'; this.cur = 0; } }
    else if (a && a.id !== this.cur && a.id !== this.c) {
      this.cur = a.id; this.kind = a.kind; this.lumpT = 0;
      this.img.src = UI + (a.kind === 'x2' ? 'boost_money.webp' : 'coin.webp');
      this.h.textContent = a.kind === 'x2' ? T('ad.x2.title') : '+' + Num.short(this.lump());
      this.d.textContent = a.kind === 'x2' ? T('ad.x2.desc', AD.boostSec) : T('ad.lump.desc');
      c.style.visibility = 'visible'; c.classList.add('on');
    } else if (!a && this.cur) { c.classList.remove('on'); this.cur = 0; this.gone = 0.4; }
    if (a && a.id === this.cur) {
      const k = Math.round(Math.max(0, a.left / a.life) * 50);
      if (k !== this.lifeK) { this.lifeK = k; this.life.style.transform = `scaleX(${k / 50})`; }
      if (a.kind === 'lump' && (this.lumpT += dt) > 1) { this.lumpT = 0; this.h.textContent = '+' + Num.short(this.lump()); }
    }
    // the x2 countdown (only the ad's own boost; orbs show in the boosts column as before)
    const s = Math.ceil(ads.boostLeft || 0), show = s > 0 && !(a && a.id === this.cur);
    if (show !== !this.pill.classList.contains('hidden')) this.pill.classList.toggle('hidden', !show);
    if (show && s !== this.pillS) { this.pillS = s; this.pillT.textContent = T('ad.pill', s); }
  }
  lump() { const ads = this.g.ads; return ads.wireLump || ads.lumpValue(); }
}
