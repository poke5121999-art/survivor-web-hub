# Battling-top physics: facts, player rules, simulation model

Labels: **M** measured (by us or by the source), **D** documented (source states it, no measurement shown), **C** computed by us from cited numbers, **G** guess / design choice.
Prototype: `D:/con-quay-ref/proto/physics.mjs` (run `node physics.mjs 200`). Frame tracker: `D:/con-quay-ref/proto/track.py`.

## (a) Facts

### Size, mass, spin
| Fact | Value | Label, source |
|---|---|---|
| Xtreme Stadium battle zone diameter; tornado ridge diameter | 36.5 cm; 21 cm (0.575 R) | D https://beyblade.fandom.com/wiki/Xtreme_Stadium (read through search result) |
| Pocket widths: over zone; xtreme zone | 12 cm; 19 cm | D same page. With two over zones, about 37 % of the rim is an exit (C) |
| Blade masses (Beyblade X) | Dran Sword 34.5-35.3 g, Wizard Rod 35.2-35.8 g, Cobalt Dragoon 37.6-38.0 g | D https://sites.google.com/view/beybladexdatabase/ (parts pages; search result) |
| Whole top | Hells Scythe 4-60T 41.5 g | D https://beysandbricks.com/beyblade-x/ (search result) |
| Average launch | about 5,000 rpm (520 rad/s) | D second-hand, blog on the BeyLogger protocol https://zeli.app/story/50208628. Claims of 8,000-10,000 rpm were not confirmed |
| Launcher power sensor exists (light patches seen through launcher holes) | qualitative | D https://breezewiki.discard.no/beyblade/wiki/BeyLogger |
| Solo spin times, Burst tops, 3 trials each | 13.8 s (Xcalius, attack) to 69.4 s (Kerbeus); most 40-69 s | M school experiment, https://www.oliphantscienceawards.com.au/files/3521_259-004_hooper_report_watermark.pdf |
| Solo spin times, Beyblade X | about 71 s first top shown, about 144 s "9-60 Ball" build, 367 s custom high-inertia top | M https://youtu.be/Wi4N5v55We0?t=480 (transcript) |
| The faster of two opposite-spin tops is drained by contact | 1 min 50 s alone, shorter with a hand-spun opposite-spin top beside it | M (one trial) https://youtu.be/MMIqYwRzLsY?t=390 |

### Our frame measurements
Source: https://youtu.be/Sh76ECevHXw (Beyblade X attack v attack, 60 fps, near-top view, Double Xtreme Stadium). Positions normalised by the outer rail ellipse (= 1 R). Coarse blob tracker, so treat p90 and above as upper limits (identity swaps); speeds away from the camera plane carry about 15 % error.
| Quantity | Value |
|---|---|
| Travel speed, opening 4 s | median 4.2-4.9 R/s, p90 about 8 R/s (clip 3:42) |
| Travel speed, middle | median 2.0-2.4 R/s, p90 3.2-4.5 R/s |
| Travel speed, last 4 s | median 1.5-1.8 R/s |
| Rail dash, followed by hand frame by frame (2:44.5) | about 6 R/s, i.e. 1.1 m/s, one quarter of the rim in 0.25 s |
| Contacts | 15 in 12 s (1.25/s) at 3:42; spacing 0.3-1.6 s, denser at the end |
| Match length, attack v attack | about 7-14 s including the grinding end |
| End phase | last 3-4 s: both tops lean on each other in the centre and grind, one lies down |
| Top radius / bowl radius | about 0.12-0.13 |
| Orbit direction | right-spin (clockwise) tops travel **counter-clockwise** round the bowl |

Slow motion, https://youtu.be/jacXgsQWSa4?t=54 (labelled "40x slowed down" by the author): after a hit one top flies off with its tip clear of the floor (shadow separates) for a large part of the bowl, while the other hardly moves. Blade tilts 20-40 degrees in flight, then the top lands and rights itself. Seen in frames.

### Motion
* **Gyroscopic precession** rate = m g l / (I w): slow spin means faster, wider wobble. Textbook. With l = 2 cm and gyration radius 1.8 cm: 1.2 rad/s at 5,000 rpm, 6 rad/s at 1,000 rpm (C).
* **Sleeping top**: upright spin is stable only above w_c = 2 sqrt(I1 m g l) / I3, about 38 rad/s (360 rpm) for these numbers (C). Textbook formula. Below it the lean grows exponentially: this is the end wobble.
* **Friction makes a top rise.** Slip at a rounded peg gives a torque that lifts the axis; a wider peg rises faster. D Tanriverdi, https://arxiv.org/abs/2108.00861 (also uses f = -kN v/|v| and slip speed w x r_peg, which is the drive law used below).
* **Why flat tips run and sharp tips stand.** The bowl floor is tilted against the axis, so the tip touches off-centre, on its uphill side. The slip there is w * r_tip sideways, friction pushes the top along the slope. Wide tip: 3 mm x 520 rad/s = 1.6 m/s of slip; sharp 0.5 mm: 0.26 m/s (C). Wider tip moves faster, D student paper https://docs.google.com/document/d/1TdNmKINT0lJWhtU1pKg3YiqofX-srxEQvbY6HSD1ORU . The predicted direction (opposite to spin) matches the clip.
* **Flower pattern**: petals through the centre from a mobile top launched banked, D https://beysics.blogspot.com/2019/11 . Radial and angular frequencies differ in a real bowl, so the ellipse precesses (C). A shallow bowl gives a natural frequency near sqrt(g*0.22/R) = 3.4 rad/s, i.e. 2 R/s at r = 0.6, the measured mid-match speed.
* **Bank launch** = hold the launcher parallel to the bowl wall; flat launch keeps the top centred. D same blog. Sources disagree on whether banking helps stamina tops.
* **Spin decay** = tip friction torque mu m g r_c (constant) + air drag (grows with w). Computed tip loss alone: about 17 rad/s2 flat (3 mm), 3 rad/s2 sharp: 30 s against more than 100 s, which agrees with the timed tops above (C).
* **Moment of inertia** I = m k^2: rim weight counts by radius squared. D/M https://youtu.be/Wi4N5v55We0?t=83 .

### Collision
* **Same spin**: surfaces at the contact move in opposite senses, so slip speeds add (about 1,000 rad/s x 24 mm = 25 m/s) and teeth hit hard. **Opposite spin**: slip speeds subtract, contact is soft and friction moves spin from fast to slow ("spin equalisation"). D https://youtu.be/MMIqYwRzLsY?t=300 ; https://beyblade.fandom.com/wiki/Spin_Absorption
* Equalisation takes several contacts, contact about 5 ms (stated in that video), and rubber transfers more. The slower top gains, so spin-steal tops are launched softly on purpose. D same video.
* In Beyblade X hard metal blades keep spin steal small. D, disputed: https://www.toymana.com/blogs/news/beyblade-x-spin-direction-guide-right-spin-vs-left-spin-strategies
* **Smash, upper, recoil.** Smash: few, exposed, sharp contact points. Upper: long slopes lift a taller opponent. Recoil: too many or badly placed points throw the attacker back. D https://sites.google.com/view/hmsdb/beyblade-terminology
* **LAD (life after death)**: keeps turning while leaning or rolling on its tip edge or disk. Wide, free-spinning tips have it; pure flat tips do not. Hard launch of such a tip can self-KO. D https://sites.google.com/view/databeys/spin-steal-meta-and-how-to-compete-in-it
* **Burst**: the bit holds the lock; attack/balance bits are tight, stamina/defence bits loose. D https://youtu.be/UakZKnIsoq8?t=94
* **Restitution**: no measured value found for these blades. 0.55 is a **G**.
* **Rail dash**: bit gear meshes with the stadium rail and speeds the top up; the centre chip is free-spinning. D https://www.takaratomyasia.com/documents/beybladex/1705650582_Beyblade%20X_Start%20Dash%20Guide.pdf . No official speed exists; our 6 R/s is the only number.
* **Finishes**: spin 1, over 2, burst 2, xtreme 3; first to 4 in X. D https://en.wikipedia.org/wiki/Beyblade

## (b) Pro tips as rules the player can discover
| Tip | Part choice | What the player sees |
|---|---|---|
| Flat tip runs, sharp tip stands | bigger `tipR`, `flat` | wide petals and rim laps, dies early; sharp: small circle in the centre |
| Weight on the outside spins longer | disk with higher `k2` | slower spin loss, stiffer wobble, but launcher gives slightly less rpm |
| Heavy wins trades | `m` | the light top flies, the heavy one shrugs |
| Few sharp points smash, many points recoil | blade `atk`, `rec` | big single sparks against both tops bouncing apart |
| Round blade for opposite spin | low `atk`, low `rec` | soft hits, long grind |
| Rubber blade steals spin, only from opposite spin | `grip`, `dir` | its spin bar rises on contact while the fast one drops |
| Weak launch for the stealer | launch power down | loses the opening, gains more per contact |
| LAD tip wins the last five seconds | `lad` | leans, rolls round in circles, still turning when the other lies down |
| Bank the launch for attack, keep it flat for stamina | launch angle | rail at once, or straight to the centre |
| A hard-launched flat tip can throw itself out | launch power up on flat | self-KO risk after a bad recoil |
| Low blade gets under a tall one | short spacer + `lift` | opponent leaves the floor |
| Tall spacer scrapes later but is easier to topple | spacer height = l | longer lean, bigger lean per hit |
| Tight bit resists burst | `lock` | fewer clicks per hit |
| Gear on the bit chains dashes | `gear` | rail flash, then a dive at the opponent |
| Defence wants a ball tip | medium `tipR`, high `def` | pushed out, rolls back to the centre |
| Late hits decide | everything | same hit does little at 0:03 and ejects at 0:20 |

## (c) Simulation model
Units: R = 1 (18.25 cm), s, rad/s, mass 1 = 42 g. g = 53.8. Step 1/120 s. One seeded RNG per match, drawn in fixed order.

**State per top**: x, y, vx, vy, z, vz, w (signed), lx, ly (lean vector, rad), burst 0..1, `taken` (sum of impulse received), timers knock, rest, dash, cd.

**Integration order** (semi-implicit Euler): forces on A, integrate A, rim and pockets A; the same for B; then the A-B collision; then finish checks.

1. Bowl: a = -g s(r) r^, s = s1 r + s2 max(0, r - 0.575).
2. Tip: contact offset c = (1-flat) min(1, 2.2 s + lean) + flat tanh((s+lean)/0.07). Slip u = v + w tipR c (z^ x r^). a -= drive g u/(|u| + 0.25). Then a -= vDrag v.
3. Homing (cheat): a += home (0.6 + 0.4 move) min(1, |w|/250) towards the opponent, off for 0.25-0.75 s after each contact.
4. Spin loss: dw = -muSpin g tipR (0.35 + 0.65 c)(1 + 0.35 min(3, |v|/3))/k2, and dw = -w (air airK + airQ airK |w|)(0.0108/k2).
5. Lean: rotate by prec*sign(w)/|w| per second (precession); q = wCrit/|w|; growth rate = -rise(1 - q^2) for q < 1, +grow(1 - 1/q^2)(1 - 0.45 lad) for q > 1. Above leanTouch the blade scrapes: dw = -(26 - 20 lad) lean/leanTouch. Nutation is only a render effect (see e).
6. Rail: at r > railR, |w| > railMinW and tangential speed > 1, a geared tip has chance 0.85 gear to dash. Tangential speed is driven to railV for railT x (0.6..1.4), then the top leaves aimed mostly at the opponent.
7. Rim at r = 0.96: a pocket takes the top if it was hit within knockT and its outward speed > hold x v_pocket, with hold = 0.75 + grit |w|/w0 + fresh max(0, 1 - taken/freshT). `hold` is the "footing" meter worth showing to the player: undamaged tops cannot be ejected by one normal hit. Airborne above wallH leaves over the wall at 0.75 hold vOver. Otherwise reflect with wallE and add the scrape impulse.

**Collision** (n from A to B, t = z^ x n, approaching only, height difference < 0.10):
```
vn   = (vA - vB).n ;  ut = (vA - vB).t + wA aA + wB aB      // same sign adds, opposite sign subtracts
jn   = mr * max((1+e) vn, vn + vPop*(0.6..1.4))         // vPop x 1.7 for opposite spin, or they grind without end
S_i  = kSmash atk_i tooth_i vn/(vn+biteV) (0.3*100*tanh(|ut|/100) + 62*min(1.1,|w_i|/500))   // blade tooth impulse
to_B = (S_A (1-def_B) + S_B rec_B) * min(fatMax, fat0 + fatK taken_B)      // and the mirror for A
jt   = clamp(ut / (1/mA + 1/mB + aA^2/IA + aB^2/IB), +-mu (jn + (S_A+S_B)/2)),  mu = max(grip)
wA  -= jt aA/IA ;  wB -= jt aB/IB        // one law: both lose (same spin), fast -> slow (opposite spin)
w_i *= 1 - hitLoss (to_i + jn/2 + 0.4)
dv_i = cap tanh((jn+to_i)/m_i/cap), cap = cap0 + capK taken_i ; leave with at least 0.6 vPop separation (1.2 for opposite spin)
taken_i += min(1, to_i)
```
The smash part does not conserve the pair's momentum on purpose (the rest goes "into the floor"): it lets blade shape decide who flies. Each hit also adds lean, lift (vz = liftK S lift 2/m if S > 0.8) and burst += burstK min(1.5, to_i - burstJ0)/lock x (1 + 0.4 spin lost).

**Finish**: burst >= 1; pocket (over or xtreme); |w| < wStop or lean > leanFall. Both on the same step is a draw.
**LAD**: `lad` slows lean growth and lowers the scrape cost, so an LAD top circles at 25-60 degrees for a few seconds.

### Starting constants (current `physics.mjs`)
```js
export const C = {
  g: 53.8,              // 9.81 / 0.1825
  s1: 0.22, ridge: 0.575, s2: 0.45, // slope = s1*r, plus s2*(r-ridge) outside the tornado ridge
  vDrag: 0.28,          // 1/s, linear travel damping
  air: 0.022,          // 1/s per unit airK, linear air drag on spin
  airQ: 0.000014,       // 1/rad, quadratic air drag on spin
  muSpin: 0.12,         // tip friction in the spin-loss torque
  home: 3.53,            // R/s^2, anime cheat: weak pull towards the opponent, times (.6+.4*tip.move)
  vPop: 1.7, knockT: 1.0, // every contact separates at least this fast (R/s); knocked state lasts knockT s
  biteV: 0.5,
  eN: 0.55,             // restitution blade-blade
  kSmash: 0.0381,        // tooth impulse per unit of surface slip speed
  tooth0: 0.35, tooth1: 1.3, // random tooth phase multiplier range
  slipRef: 100,
  liftK: 0.55,          // smash impulse -> vertical speed
  wallE: 0.5, wallR: 0.96, wallH: 0.16,
  vOver: 0.77, vXtreme: 1.5,    // outward speed needed to enter a pocket
  fresh: 5.15, freshT: 10, // extra ejection speed while undamaged; fades to 0 when taken = freshT (each hit adds at most 1)
  grit: 0.9,            // a fresh top needs this much more speed to be ejected (keeps the opening safe)
  fat0: 0.5, fatK: 0.12, fatMax: 1.5, // knock multiplier = fat0 + fatK*(sum of impulse taken): loosened tops fly further
  cap0: 1.9, capK: 0.413, capMax: 5.5, // max speed change one hit may give (R/s); grows with damage taken
  hitLoss: 0.00733,       // share of spin lost to heat per unit impulse taken, any spin direction
  railR: 0.82, railV: 6.0, railT: 0.34, railCd: 0.813, railMinW: 230, railCost: 0.035,
  wCrit: 95,            // rad/s, game value (real about 38): below this the top wobbles
  wStop: 22, leanTouch: 0.42, leanFall: 1.05,
  rise: 1.6, grow: 1.15, kickLean: 0.13,
  prec: 610,            // precession rate = prec*gLen/|w|  (real: g*l/k^2)
  burstJ0: 0.75, burstK: 0.0592,
  hitMin: 0.75, hitGap: 0.12, tMax: 90,
};
export const TOPS = {
  attack:  {m:0.98,k2:.0098,a:.130,atk:1.9,rec:0.17,def:.00,grip:.16,lift:.5,tipR:0.0121,flat:1, drive:0.0395,move:2.66,gear:1,airK:0.8,lad:.15,lock:1.05,w0:620,dir:1},
  defence: {m:1.16,k2:.0096,a:.128,atk:0.627,rec:0.163,def:0.353,grip:.10,lift:.1,tipR:.0078,flat:.25,drive:.022,move:.7,gear:.2,airK:0.818,lad:.35,lock:1.5,w0:580,dir:1},
  stamina: {m:1.00,k2:.0118,a:.134,atk:0.621,rec:.22,def:0.124,grip:.08,lift:.1,tipR:.0040,flat:0, drive:.012,move:.5,gear:0,airK:1.0,lad:.65,lock:1.1,w0:590,dir:1},
  stealer: {m:1.02,k2:.0110,a:.132,atk:0.788,rec:.22,def:0.0667,grip:0.227,lift:.2,tipR:.0062,flat:.2,drive:.022,move:0.907,gear:.2,airK:0.84,lad:0.576,lock:1.0,w0:540,dir:-1},
};
```

### Results, 200 seeds per pairing, sides swapped every other seed
T and hits are 10th/50th/90th percentile. Finish = winner : how the loser went out, in %.

| pair | A wins (draw = half) | match s | hits | dashes | finish % |
|---|---|---|---|---|---|
| attack v attack | 52% | 2.2/6.0/20.8 | 1/5/10 | 3.7 | at:over 66, at:stopped 32, at:xtreme 1, at:burst 1, draw 1 |
| attack v defence | 28% | 3.7/20.5/29.3 | 4/12/15 | 2.4 | de:stopped 68, at:over 26, de:over 4, at:xtreme 2, de:burst 1 |
| attack v stamina | 59% | 3.0/11.1/27.8 | 3/9/13 | 2.0 | at:over 43, st:stopped 39, at:burst 12, at:xtreme 3, st:over 3, at:stopped 1 |
| attack v stealer | 56% | 5.7/19.4/38.9 | 7/13/19 | 1.5 | st:stopped 36, at:over 26, at:burst 26, st:over 8, at:xtreme 4, st:xtreme 1 |
| defence v defence | 49% | 29.2/31.4/34.6 | 31/33/36 | 0.0 | de:stopped 100 |
| defence v stamina | 39% | 18.1/25.5/29.1 | 19/32/36 | 0.0 | st:stopped 61, de:burst 34, de:stopped 5 |
| defence v stealer | 54% | 30.4/32.5/34.1 | 44/47/50 | 0.0 | st:stopped 46, de:stopped 45, de:burst 10, draw 1 |
| stamina v stamina | 47% | 13.6/15.2/19.1 | 16/18/24 | 0.0 | st:burst 87, draw 8, st:stopped 6 |
| stamina v stealer | 62% | 14.3/34.5/37.3 | 21/48/51 | 0.0 | st:stopped 60, st:burst 38, draw 2 |
| stealer v stealer | 46% | 12.1/13.4/18.0 | 14/15/22 | 0.0 | st:burst 81, st:stopped 11, draw 9 |

Win matrix (row beats column, %):

| | attack | defence | stamina | stealer |
|---|---|---|---|---|
| attack | 52 | 28 | 59 | 56 |
| defence | 72 | 49 | 39 | 54 |
| stamina | 42 | 61 | 47 | 62 |
| stealer | 44 | 46 | 38 | 46 |

Check on 300 unseen seeds x 16 ordered pairs (`stats.mjs`, 4,800 matches): attack > stamina 58-61 %, stamina > defence 51-55 %, defence > attack 71-73 %. Match length 4.8 / 20.3 / 34.5 s, hits 5 / 18 / 48. 51 % of matches last 20-45 s and 44 % have 15-40 hits; 10 % end before 5 s. Finishes: stopped 52 %, burst 27 %, over 18 %, xtreme 2 %, draw 2 %. Attacker travel speed median 2.0, p90 4.3 R/s, against 2.0-2.4 and 3.2-4.5 measured in the clip. Two runs gave the same hash, so it is deterministic on one engine; Math.sin/exp/tanh may differ in the last bit between browsers, so replays shared across devices need the result stored or table-based functions.

### Known gaps
1. **Stamina > defence is the weak side** (about 51-61 % depending on seeds). Give stamina airK 0.95 or defence airK 0.86 first.
2. **Attack mirrors are too short** (median 6 s, 5 hits). True to the clip (7-14 s), short of the 20 s goal. Options: best of several rounds (real rule: first to 4 points), or raise `freshT` to 14.
3. **Opposite-spin and stamina pairs hit too often** (median 33-48). Count only impulses above about 1.0 as "hits" in the UI, or raise vPop.
4. **Xtreme finishes are rare** (2 %, only after a strong late hit). Lower vXtreme to about 1.2 if the xtreme zone must matter.
5. Homing 3.5 R/s2 is strong, near the slope force at mid-bowl. Check on screen that paths still look like orbits.
6. Constants were fitted on these four tops only. Refit when real parts exist: `tune.mjs <id> <seconds>`, then `ed.py "$(cat oN.json)"`.


## (d) Exaggerate against keep real
Exaggerate (G unless noted):
* Wobble threshold 95 rad/s instead of 38, so the last wobble is a visible act.
* Late knockback: damage raises it. Real tops only get easier to move because spin and lean are worse.
* Dash dive at the opponent. A real top leaves the rail tangentially wherever it happens to.
* Air time: gravity in the air is 45 % of real. A real hop lasts 0.1-0.2 s.
* Homing (3.5 R/s2, strong). Without it our first prototype had sharp-tip pairs orbiting with no contact at all.
* Hit stop 40-80 ms, time slow on the finishing hit, sparks. Keep them in the view layer, never in the sim clock.
* On screen spin blur must turn slower than reality (5,000 rpm is 83 turns/s, it aliases at 60 fps): show about 6-10 turns/s plus a blur ring.

Keep real:
* Travel direction opposite to spin; left-spin tops go round the other way.
* Precession speeds up as spin falls. A constant wobble rate reads as a toy animation.
* Same-spin hits are violent, opposite-spin hits grind.
* Slope brings everything back to the centre; no straight-line homing across the bowl.
* Equal and opposite spin exchange on contact. Total spin never rises except from the rail.
* Spin decay by tip size. The spin bar must match what the eye sees.

## (e) What to render
* **Lean and precession**: draw axis = lean vector plus the bowl normal x 0.3. Add nutation in the view only: a small loop at I3 w / I1 (clamped to 12 Hz), amplitude decaying 0.3 s after a hit.
* **Lean into travel**: fast tops lean about 5-12 degrees towards the bowl centre in a lap, like a motorcycle.
* **Trails**: 0.6-1.0 s of path; petals for flat tips, a dot or small rosette for sharp ones. Thickness by speed.
* **Rail dash**: gear flash at entry, continuous sparks at the tip along the rail, line streak, whine rising in pitch.
* **Rim scrape**: sparks thrown opposite to the blade's surface motion (sign of w), not along travel.
* **Hits**: spark fan along the contact tangent. Same spin: wide, both ways. Opposite spin: thin, long, one way.
* **Spin steal**: glow arc from fast to slow for as long as the contact lasts.
* **Shadow gap** is the only cue that reads as height; keep the shadow on the bowl.
* **End**: circles widen, blade edge ticks the floor (sound rate = precession rate, rising), then a coin-like rattle.
* **Burst clicks**: a visible seam between blade and ring opens one step per click.

## Sources not reached
worldbeyblade.org answers with a Cloudflare challenge and never appeared in search results, so no WBO thread was read; no beybxdb page was opened; "Ultra slow motion" clip muA49s7t-PI is unavailable. No measured restitution, launcher rpm test or official dash speed was found. Fandom and shop figures were read from search extracts, not from the pages.

## (f) Dáng con quay: người chơi thật độ thế nào, và game làm lại ra sao (2026-12-24)

| Dân chơi thật làm gì | Nguồn | Trong game |
|---|---|---|
| Attack nhẹ, chạy nhanh; defense nặng, khó bị dời chỗ | https://beyblade.fandom.com/wiki/Type (D) | `agil` 1,36 xuống 0,72 và `lock` 0,85 lên 1,19 theo cỡ |
| Nặng dồn ra vành thì giữ đà lâu (OWD), dồn tâm thì đứng vững | cùng trang; Wizard Rod: https://sites.google.com/view/beybladexdatabase/beyblades/takara-tomy-beyblade-x/wizard-rod-5-70db (D) | quán tính theo khối lượng vòng, thanh "Bền" |
| Khớp thấp 60, cao 80: cao thì khó bị chạm nhưng dễ đổ | https://sites.google.com/view/beybladexdatabase/parts-system-guide/parts/ratchet (D) | Khớp Lùn, Khớp Cà Kheo đổi chiều cao mô hình |
| Mômen quán tính theo bình phương bán kính, ma sát mũi theo khối lượng | https://districtor1.socs.net/pages/uploaded_files/MiddleSchoolSTEM_GreatTopChallenge.pdf (D) | bán kính va chạm = bán kính mô hình |
| Khoan lỗ, đắp chì để chỉnh nặng nhẹ | không tìm được nguồn riêng cho con quay (G), lấy từ thói quen độ yo-yo và xe gỗ | "Khoan lỗ" nhẹ 40%, "Đắp chì" nặng 60%, 2 vàng, gỡ miễn phí |

- `js/sim/shape.js` tính dáng từ đúng các món đang lắp; luật, mô hình 3D và bảng chỉ số ở xưởng đọc chung một hàm.
- Đánh kép: nhanh hơn đối thủ bao nhiêu thì có bấy nhiêu cơ hội quật thêm một đòn (trần 45%). Đây là phần thưởng riêng của quay nhỏ, vì cú va thường thì hai bên cùng ra đòn.
- Vòng còn từ 2 cung trống trở lên thì chạm vào đâu cũng trúng món gần nhất.
- Đo bằng `node tools/shapes.mjs`: xem tỉ lệ thắng theo dáng.
