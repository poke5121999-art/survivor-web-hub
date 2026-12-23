# VFX and look-dev bible: battling-tops auto battler (three.js)

Written 2026-12-23. Tags: **[SEEN]** read from frames I opened; **[SRC]** from a cited page; **[DESIGN]** my recommendation, not measured in any reference and not yet tested on a phone.
Units: `R` = radius of a top. Bowl radius is about 6-9 R in the owner's clip (estimated by eye). Times in ms. Reference timing precision: +-33 ms where the clip was sampled at 30 fps (fire, spirit, grinder, orange burst, first sash clash), +-100 ms at 10 fps, +-200 ms at 5 fps, coarser where stated.
Frames: `D:/con-quay-ref/ref/<moment>/<clipId>_<seconds>s.jpg`, one `_sheet.jpg` per folder (files in alphabetical order, 6 per row). File times are seek times; a few sit one frame off the beat described.

## 0. What the owner's clip really shows (read first)

Several "ultimates" in 6udz-I6ClTo are caption jokes over real footage, with no composited effect. Do not brief the team to "copy the bird from the clip": it is not there.

| Caption | What the frames show |
|---|---|
| Fire tops (0-2.7 s) | Composited fire on the bowl floor, parted by the tops, colour changes when they clash. Best effect in the clip |
| Red vs blue tops (2.9-5 s) | Wet starry-blue bowl, light column behind the red top, one-frame explosion |
| Vermilion Bird from the sky (7.4-11.2 s) | No bird. A real top is knocked out about 8.2 s, circles the rim outside, falls back in about 9.7 s |
| True spirit body / cosmic sash (11.5-14 s) | Composited thin red smoke dragon, about 3-4 R tall, then red ribbon arcs. Real VFX |
| Clones (14.2-17.8 s) | A real top splits on a hit into red core + white ring + dark ring, and all three keep spinning |
| Mount Tai meteor (18.4-21.4 s) | Heavy gold top launched from standing height, camera follows it, slow motion. No fire or crater |
| Wall jump (21.6-25 s) | Real top riding the bowl rim in slow motion |
| Blown to bits (27.2 s) | Real or rendered burst, small dark parts, no flash at all |
| Blood drain (32-35 s) | Two real tops touching, no effect |
| Grinder (48-52 s) | Composited: small sparks, then a full-screen fire burst with colour cycling |

So the owner is reacting to two things: **real plastic weight** and **very short, very bright VFX**. The game needs both. The strongest free gift is the clone idea: our tops are made of parts, so a "clone" skill can split the top into its own parts.

## 1. Rules that hold across all references

1. **Impact flashes are 1-3 frames.** Owner's clip: 33 ms (12.517 s), 33 ms (4.03 s), 100 ms (13.017 s), about 100 ms of near white (1.27-1.37 s). The picture is readable again on the next frame. [SEEN]
2. **The tops stay visible during the flash** as dark discs against the fire, or tinted shapes in the white. [SEEN 1.300, 13.017, 50.733]
3. **Aftermath carries the scale, not the flash.** After 1.27 s the fire stays bigger and has turned from violet to orange for over 1 s. After 13.0 s ribbon arcs live about 600 ms. [SEEN]
4. **Anime inserts black or white before colour.** Black, thin cross-star, then ignition. [SEEN SMWqvxgJ868 37.2-37.6]
5. **Heavy hits are held, not just flashed.** Anime tops grind in contact for 800-2000 ms with stuttering light, then release in under 300 ms. [SEEN]
6. **One colour per top, white-hot core, dark surroundings.** The bowl drops 30-60 % in brightness so the colour reads. [SEEN]
7. **Trails show path, sparks show contact, ribbons show spin.** Three shapes, three jobs. [SEEN f3K-g3IZgv4, W8XPKAu-0D0]
8. Impact text (from a combat-feel talk): anticipation may be one pose of ~100 ms; hit reaction ~100 ms; freeze ~20 ms for a basic hit, several frames for a powerful one; shake is polarising, so give a toggle. [SRC FpGgpUWEb_k 0:46-2:03] Capcom gives 8/12/16 frames (133/200/267 ms) as a light/medium/heavy example. [SRC [Capcom](https://game.capcom.com/cfn/sfv/column/131545?lang=en)]

### Shared master timeline [DESIGN]

| Class | Anticipation | Flash | Hit-stop | Slow-mo | Shake (peak, decay) | Total |
|---|---|---|---|---|---|---|
| Graze | 0 | 0 | 0 | none | 0 | 150 |
| Ordinary clash | 0 | 17-33 local | 33 | none | 0.04 R, 120 | 350 |
| Heavy clash | 60 slow-in | 33 local + 33 ring | 100 | 0.35x for 180 | 0.15 R, 260 | 900 |
| Ultimate strike | 250 | 2 impact frames x 42 | 133 | 0.2x for 350 | 0.25 R, 400 | 1200 |
| KO | 80 | 1 impact frame x 50 | 200 | 0.15x for 700 | 0.3 R, 500 | 2500 |

Hit-stop is **presentation only**: the deterministic sim runs ahead or is buffered, the view holds. Freeze the tops but keep sparks moving at 0.2x so the freeze reads as power, not lag. Catch-up runs at 1.15x maximum. Only one slow-mo at a time; a queue drops lower classes.

## 2. Moments

### 2.1 Launch / rip and landing: `ref/01-launch-landing`
[SEEN] SMWqvxgJ868: circular light ring round the launcher ~1100 ms -> black/white ink frame ~100 ms (sheet at 7.4 s) -> pink radial burst and top rushing at camera ~300 -> camera swallowed by the top ~100 -> top hanging in air ~900 -> small orange tip sparks on touchdown, repeating at bounces. Rivals: 3-2-1 with cuts to each top. App: release, 200 ms, label, pink floor trail. W8XPKAu-0D0 14.05 s: gold star spark at the tip, then a flat white-blue flare under the tip once it bites.

| t (ms) | Beat [DESIGN] |
|---|---|
| -600..0 | Tops in launchers, FOV 38 -> 34, bowl light dims 40 % |
| 0 | Rip: 1 ink frame (42) + 24 speed-line quads, FOV kick +10 in 80, back in 350 |
| 80..450 | Top falls; ghost trail 6 copies; shadow blob grows from 0.3 to 1 |
| 450 | Landing: hit-stop 50; ring 0.5->3.5 R in 260; 30 sparks low cone; 10 dust puffs; bowl ripple |
| 450..900 | Two bounces (0.35 R, 0.12 R), 8 sparks each, then trail starts |

Layers: ring mesh additive, `width = 0.25R*(1-t)`; sparks `#fff3c4 -> #ff9a2e -> #a32a08`; dust premultiplied alpha `#8fa3b8` at 0.25, 500 ms.

### 2.2 Ordinary clash: `ref/02-ordinary-clash`
[SEEN] 1.267 s: ~100+ thin sparks fanning **up and away from the contact line**, about 180 degrees wide, longest 4-5 R, visible 1 frame bright, stray sparks up to ~400 ms. 1.700 s: smaller repeat 433 ms later. 50.300 s: only ~15 red-orange specks, 1-2 frames, no flash.

| t | Beat [DESIGN] |
|---|---|
| 0 | 1 contact star, 0.9 R, 33 ms, additive; hit-stop 33 |
| 0..250 | 14-22 sparks, speed 12-26 R/s, drag 5/s, gravity 18 R/s^2, life 120-280 |
| 0..200 | Bowl light at contact: radius 4 R, intensity 1 -> 0, ease-out quad |
| 0..120 | Tops squash away: tilt 6-10 degrees, recover on a damped spring |

Spark direction = contact tangent (spin shear) 70 % + normal 30 %, cone 35 degrees, upward bias 0.35. Two fans going opposite ways when spins oppose. Never a full circle. Vary the count with impulse. Cap: 6 clashes with sparks per second, the rest get only the star.

### 2.3 Heavy clash: `ref/03-heavy-clash`, `ref/16-impact-frames`
[SEEN] 1.200-1.800 s at 30 fps: approach / approach / **spark fan** 33 / **yellow-white flood on one side** 67-100 / dark tops return with bright orange fire / fire settles by ~200 / sparks gone by ~400. 50.73 s: white-red wash ~130, red grade ~130, then dark tops with yellow-green rim fire. TTDKnm8Ohas 69.5 s: contact breaks into **3-4 thick white crescent arcs** ~300 ms with violet sparks 400+. W8XPKAu-0D0 47.0-47.8 s: spiky starburst with uneven rays held ~800, then 100-200 red/yellow burst, then a top view with thin ring. ZW4rPZcAgWI 39.2-39.9 s: 4-point cross glint, disc flash, desaturated freeze ~330, then ~900 ms full white. That white is too long: the hit is never seen.

| t | Beat [DESIGN] |
|---|---|
| -60 | Tops accelerate, trails brighten 1.5x, 6 % push-in |
| 0 | Frame A 33: contact star with 9 uneven rays (length 1.5-5 R), exposure x1.4 |
| 33 | Frame B 33: silhouettes dark, floor lit in the **winner's** colour |
| 66..166 | Hit-stop hold, star shrinks, chromatic aberration 0.006 -> 0 |
| 166..350 | 0.35x: 3 crescent arcs sweep 120 degrees, 60 sparks, ring to 5 R |
| 350..900 | Smoke 8 puffs, 20 embers with 600-900 life, bowl scorch glow fades |

Colours: core `#ffffff`, inner `#f6ee86`, mid `#e38c57`, outer `#8e4925` (sampled from 1.433 s); blue variant `#dae8f9 / #7bc8f7 / #4587da / #254c90` (sampled from TTDKnm8Ohas 69.2 s).

**Impact frame variants** (pick by seed, never the same twice running): (a) black field, thin white cross-star tilted 10-20 degrees; (b) pale flat field, black silhouettes, one accent colour; (c) inverted ink with radial scratches. At most 2 frames of 42 ms, only heavy+, minimum 1.2 s apart.

### 2.4 Clash lock / grind: `ref/04-clash-lock`
[SEEN] TTDKnm8Ohas 67.5-69.5 s: ~2000 lock. Camera changes framing about 3 times (top view, side view, wide), blue side grows and the whole frame shifts to the winner's colour, then crescents release. 26.4-27.2 s: ~800 lock with glow pulsing at ~100. SMWqvxgJ868 81.3-82.5 s: starburst centre fixed, rays re-drawn every sample.

[DESIGN] 700-1100, at most twice per match. Contact emitter 90 sparks/s in two opposed tangential jets; star flickers between 3 shapes at 12 Hz with **size** change 0.8-1.2, not brightness; border line of the two colours pushes toward the loser as spin drains; camera slow push 12 % and 8 degree roll; shake noise 0.03 R. Release: 60 dark (bowl -50 %), then the heavy recipe.

### 2.5 Rim scrape and dash: `ref/05-rim-dash`
[SEEN] f3K-g3IZgv4 (fan animation, closest to a real-time 3D look): 3.4-3.8 s camera whips from follow to tip close-up in ~330; first contact is a **fat blurred fan ~150**, then settles into fine gold lines from one point; the teeth and underside of the top are lit orange. 8.5-11.5 s: cut to top view, the whole rim becomes a purple-white light trail. 11.5-21 s: side follow, blurred wall, purple streaks. Real slow-mo eyK2Xf-PiG0: top follows the rail nearly a full lap, leaves on a tangent. App: gold sparks and chevron rail, dash to hit ~1500. W8XPKAu-0D0 41.4 s: RGB split + directional blur ~400 as the speed cue.

| t | Beat [DESIGN] |
|---|---|
| 0 | Rail catch: hit-stop 50, fat fan 12 quads (0.4 R wide) for 120 |
| 120..700 | 70 sparks/s backwards along tangent, cone 18 degrees, warm bowl light 2.5 R attached |
| 120..700 | Trail width x2, length 700; FOV 38 -> 48; edge-only radial blur 0.25; camera drops to 25 degrees and leads by 1.5 R |
| 700 | Exit: 1 ring, trail detaches and fades over 350, then goes to heavy clash |

Ordinary rim scrape: 20 sparks/s, no camera.

### 2.6 Trails and aura by element: `ref/06-trails-aura`
[SEEN] Fire in 0-2.7 s is a **floor layer**: torn noise edges, dark hole of ~1.5 R round and behind each top, brightest edge near the hull. Red top at 3.5 s: vertical translucent red column ~2.5 R tall, thin cyan rim line on the rival. SMWqvxgJ868 66.3 s: three widths of ribbon together (thin white, mid magenta, wide blue veil), wrapped round the hull and thrown backwards. W8XPKAu-0D0 43.4 s: fire made of streaks along the motion plus one thin ring.

[DESIGN] Aura = 3 parts: (1) hull shell, a lathe at 1.08 R with fresnel + scrolling noise; (2) 2 helical ribbons, 1.2-1.5 R, 1.5 turns, 24 segments; (3) floor decal 3 R in the bowl shader. Trail = one ribbon, 32 samples at 60 Hz, `w = 0.5R*(1-u)^0.6`, white core 25 % of width. Aura is off below half energy and earns layers as energy fills (0 -> trail, 50 % -> floor, 80 % -> helix, 100 % -> column).

| Element (original beasts) | Core / mid / dark | Edge and motion | Extra shape |
|---|---|---|---|
| Fire, Vermilion Bird | `#fff1b0 #ff7a1f #7a1408` | Torn, licking up 3 R/s | Feather embers, 3 shapes |
| Water, Black Tortoise | `#e6ffff #2fb8e6 #0b2f5c` | Round, slow swirl, foam line | Droplets with gravity |
| Wood / wind, Azure Dragon | `#efffd8 #35d08a #0c4a3c` | Long parallel ribbons | Leaf blades, scale arcs |
| Metal, White Tiger | `#ffffff #c9d6ea #5b6b8a` | Hard straight slashes | 3-claw cuts, white sparks |
| Earth, Qilin | `#fff0c0 #d9a033 #5a3512` | Heavy low dust, chunks | Hex or stone plates |
| Dark / drain | `#ffd9f2 #c0247a #240818` | Flows **inward** | Threads, beads |

Each element must be identifiable in greyscale by its edge and motion.

### 2.7 Ultimate intro: `ref/07-ultimate-intro`
[SEEN] SMWqvxgJ868: black ~80 -> cross star + broken ring ~330 -> tip close-up igniting -> full aura hold. 67.7-69 s: black ~400, two **eyes** open and slide up, then jaw and body lines in one glowing colour, no body fill. W8XPKAu-0D0 15.8-24.2 s: one black sample, flame ignition ~2400, vertical bars wipe ~1200, eyes close-up ~1000, pull back to full body ~1600, roar ~1000. Rivals 44.8-50.2 s: cut-in card with name ~2200, white 200, top on radial rays ~800, beast **standing behind and above the top** ~1800. Its whole ultimate runs ~11 s: fine for a puzzle game, much too long for us.

| t | Beat (first use per match: 2200 before the strike) [DESIGN] |
|---|---|
| 0 | Hit-stop 80, everything but the caster fades to 25 % over 120; rival tops stay as rim-lit outlines |
| 120..200 | Black frame 80 |
| 200..450 | Cross star at the tip, 2 rays 12 R long, 1 broken ring |
| 450..950 | Low camera 15 degrees, FOV 30; aura layers ignite bottom to top at 80 intervals |
| 950..1200 | Beast **eyes** only, 2 quads, move up 2 R |
| 1200..1800 | Line-art body appears by dissolve from eyes outward; skill name slams in 90, on one side, 20 % of screen height |
| 1800..2200 | Beast rears to 6-8 R tall, fills 60 % of height, roar = 1 shockwave + 6 % shake |

Repeat uses: 900 total (0-200, star, silhouette, go). Player may tap to skip. Composition: caster in the lower third, beast fills the upper two thirds, dark between them.

**Spirit-body shader** [DESIGN]: one skinned or vertex-animated mesh, 3-6k triangles, 1 depth-prepass draw + 1 colour draw. `f = pow(1-abs(dot(N,V)),2.2)`; `body = deep*0.35 + mid*f*1.6 + white*smoothstep(.75,1.,f)`; drawn line mask (UV2, eyes, spine, feather or scale edges) adds 2.0; two scrolling noises erode the lower body: `a *= smoothstep(d-.08, d+.08, n + h*.6)`, bright edge where `abs(a-.5)<.12`. Legs and tail melt into ribbons, so it grows out of the top and needs no ground contact. Premultiplied alpha, not pure additive, or it vanishes over a light bowl.

### 2.8 Beast strike: `ref/08-beast-strike`
[SEEN] 12.517 s: dragon of thin red smoke leans at the rival, 33 ms white-orange flash with ~6 **long** sparks thrown right, dragon still readable as red on white. 13.017-13.55 s: 100 flash, then ribbon arcs ~500. W8XPKAu-0D0 54-56.9 s: flat pale field alternating with the red close-up at ~125 per picture, contact burst ~700, **black silhouettes with one red accent held ~1000**, dissolve into red dashes ~400. xluzabz387Y 64-70 s: flames grow on both tops, birds leave them, flat silhouettes cross, 3-ray star ~600, white ~400, beast rises out of it.

| t | Beat [DESIGN] |
|---|---|
| 0..250 | Beast coils back 1.5 R (anticipation), light drains to caster |
| 250..400 | Dive along a curved path, 3 stretched ghosts, camera behind the caster |
| 400 | Impact frames (b) then (a), 42 each; rival is the only dark shape |
| 484..617 | Hold 133 |
| 617..967 | 0.2x: beast passes **through** the rival and tears into 5 ribbons, 90 sparks, 2 crescents |
| 967..1600 | Real time; rival thrown; element residue on the floor 1500-2500 |

Beast motion by kind: bird dives and pulls up; dragon spirals round the bowl, then in; tiger makes 3 cuts at 70 spacing; tortoise slams a dome outward and pushes, no dive.

### 2.9 Clones: `ref/09-clones`
[SEEN] 15.1-15.3 s: hit, then one top becomes three different-sized spinning parts; the rival is boxed in and finally thrown out at ~17.4 s. No glow at all, and it reads well because the three **differ in size and colour**.

[DESIGN] 0: hit-stop 66, flash limited to the caster. 0-180: two copies slide out from the caster's position along +-120 degrees with smear (scale 1.6 along the path). 180-2200: clones at 0.75 R, element tint, 65 % opacity, dithered, own weak trails, no floor aura; the real one keeps the full trail and shadow. Hits converge at 3 points 90 apart. End: clones collapse into the caster in 200, trails first. For split-type tops use their real parts instead of copies.

### 2.10 Meteor drop: `ref/10-meteor-drop`
[SEEN] 19.2-20.7 s: 1500 flight. Camera starts on the top at eye level, falls with it, bowl grows from ~15 % to ~85 % of width; bowl floor blows out white under it; target is gone ~200 after contact; the heavy top **stays standing**. xluzabz387Y 179.5-183.3 s: fireball grows from a dot at upper centre to full frame ~1750, radiating flat orange bands, white ~1000.

| t | Beat [DESIGN] |
|---|---|
| 0..300 | Caster jumps out of frame leaving a ring; **everyone looks up**: camera tilts to 20 degrees |
| 300..800 | Darkened bowl, target circle 3 R shrinking to 1.5 R, shadow blob grows |
| 800..1150 | Camera above the caster looking down; 1.6x stretch, cone of 40 streaks, gold `#fff0c0 #ffb42e #7a3608` |
| 1150 | Impact frame (a) 42, hit-stop 133 |
| 1283..1700 | 3 rings (0/60/140 delay) to 9 R, 24 stone plates tilt up in the bowl shader, 16 debris, 12 dust puffs outward and low |
| 1700..2600 | Caster stands in the middle, 0.3 R embers, crack decal cools `#ffb42e -> #5a3512` |

The bowl itself must react: 0.12 R dip with a damped 9 Hz wobble, table tops hop 0.1 R.

### 2.11 Drain: `ref/11-drain`
[SEEN] Nothing usable in the owner's clip. The only related frame is SMWqvxgJ868 71.5 s: dark core with 6 light beams outside. **All of this recipe is [DESIGN]**: tether of 5 threads (ribbons, 16 segments, sine offset 0.3 R) from the victim's rim to the caster; 24 beads/s travel **toward the caster** with ease-in; victim desaturates to 40 % and its spin blur weakens; caster pulses 1.00-1.05 per 300 with each bead group; 900-1400 long; no flash. End: 120 snap, threads whip home, +number. Call it spin or soul drain; use magenta/violet rather than wet red.

### 2.12 KO by ring-out: `ref/12-ko-ringout`
[SEEN] W8XPKAu-0D0 57.2-61.6 s: star burst ~600, green explosion ~400, whirl wipe ~300, then **wide static shot, glass shards everywhere, loser hanging in slow drift ~3000**. App 41-46 s: chase camera on the tumbling loser ~4000, text at the end. Owner's 20.9 s: loser crosses the rim within ~200 of contact.

[DESIGN] 0 hit (heavy, 200 hold) -> 200..450 loser flies, camera cuts to outside the bowl near the exit point -> 450 breaks an energy wall: 40 hex or glass shards (instanced, 0.1-0.5 R, tumbling, 2 tints, life 1400) + 1 ring -> 450..1250 at 0.15x, loser large in the foreground, bowl soft behind -> 1250 real time, lands among the table tops and knocks 3-5 of them over -> 1700 result word -> 2500 cut to the winner.

### 2.13 KO by burst: `ref/13-ko-burst`
[SEEN] 26.0-27.2 s: tops hang close together ~1200 in slow motion, contact, then loser leaves frame in ~100; 5-8 tiny dark parts bounce for 1500+, empty bowl is the punch line. TTDKnm8Ohas 74.6-75.9 s: white blade ~300 -> **parts separate cleanly: layer, disc, driver, each readable** ~150 -> parts drift almost still ~700. 38.2-38.6 s: ~1100 of a calm hanging top, then it splits. Rivals 54.8-60 s: blue wipe 600, parts past the camera, big part on the floor, winner circling behind it. Gsv8t5N4sCw 10.7-14 s: real burst, parts keep getting kicked by the still-spinning tops.

| t | Beat [DESIGN] |
|---|---|
| -350..0 | 0.3x approach, sound drops out, crack lines on the loser (emissive mask 0 -> 1) |
| 0 | Impact frame (b) 50, hold 200 |
| 250..950 | 0.15x: 3-5 **real part meshes** separate along their stack axis, then outward 2-4 R/s, different tumble, all in frame; white glint per part at 60 steps |
| 250..500 | 80 sparks + 1 ring + 14 small chips |
| 950..2200 | Real time: parts bounce 2-3 times, clatter, one rolls on its edge and falls |
| 2200 | Winner passes in the background with trail, focus on the broken face part |

No smoke in front of the parts: the parts are the effect.

### 2.14 KO by spin-out: `ref/14-spin-out`
[SEEN] Gsv8t5N4sCw 48-57 s: tilt grows, hull changes from a smooth blurred ring to **visible blades** as spin falls, both lean on each other at the end. jacXgsQWSa4 (40x slow motion) 250-261 s: struck top is lifted, tilts far and comes down on its edge with a sharp shadow.

[DESIGN] 0..1200: precession 2 -> 5 Hz while tilt goes 5 -> 28 degrees, spin blur fades out, trail and aura shut off layer by layer, light flickers on the hull twice. 1200: edge touches floor, 12 dull sparks, scrape. 1200..2000: roll on the edge in a shrinking circle, 3 clacks. 2000: still, 1 puff, grey 40 %. Camera 25 % push, no shake, no flash. It is the quiet KO, which makes the others louder.

### 2.15 Victory: `ref/15-victory`
[SEEN] Rivals 58.7-61 s: white fade, dark arena, winner spinning side-on, score panel slides over and the digit pops. Anime clips mostly cut to the character. Weak reference, so [DESIGN]: 0..400 light sweeps to the winner; camera orbit 40 degrees at 12 degree elevation, 1800; spin slows until the face emblem is readable; beast silhouette rises behind at 35 % opacity, 5 R; 30 slow embers; table tops light up in a wave from the bowl outward (instance colour); emblem glint 120, then reward UI.

## 3. How to build it

**One spark pool.** Write each spark once at birth into a ring buffer; solve position in the vertex shader. A shipped three.js fireworks game does this with 24k instanced streaks, stretched from the position slightly earlier to now, with a capsule SDF so slow sparks are not squares. It gives no phone numbers. [SRC [Boom Bloom](https://discourse.threejs.org/t/boom-bloom-a-firework-chain-reaction-game-in-three-js-analytic-gpu-sparks-100-procedural-mobile/95840.md)]

```glsl
// instance: p0, t0, v0, life, size, drag, colorRow
vec3 at(float t){ return p0 + v0*(1.-exp(-drag*t))/drag + vec3(0.,-.5*G*t*t,0.); }
float t = max(uTime - t0, 0.); float k = t/life;            // k>1 or uTime<t0: collapse the quad
vec3 a = at(max(t - .035,0.)), b = at(t);                   // 35 ms streak
// expand a->b in view space by size*(1-k); keep at least 1.2 px wide, scale alpha down instead
```
Bounce: one analytic reflection at the bowl height under `p0`. Use FX time, not wall time, so hit-stop slows sparks. Upload only new instance ranges.

**Ribbons.** One BufferGeometry for all trails, 12 ribbons x 32 samples, history in a small float texture or CPU-written ring; view-facing expansion; break the strip on teleport. Width and colour from one 64x16 ramp texture.

**Fire.** Bowl-floor fire goes in the **bowl shader** (one noise texture read twice, eroded, holes at top positions): zero extra overdraw. Upright flames use 8-frame flipbook quads, at most 24. Warping the UV per pixel looks better than plain scrolling, and dissolve = noise against a threshold with a bright edge. [SRC summary of search results, e.g. [UV distortion](https://kristian-dixon.github.io//2024/12/31/UV-Distortion.html), [dissolve](https://gamedev.net/shaderlab/14-sprite-dissolve-effect/)] Premultiplied alpha lets one material do both: `gl_FragColor = vec4(rgb*a, a*(1.-uAdd))`.

**Shockwave and bowl light without a full-screen pass.** Bowl material takes 4 waves `(xz, radius, strength)` and 4 lights `(xz, radius, colour)` as uniforms. Waves bend the normal and UV and add a thin bright rim; lights add diffuse and specular. No PointLight changes, no scene copy. True screen distortion only on High, in the final pass. Existing ready-made version: [ShockWave effect](https://react-postprocessing.docs.pmnd.rs/effects/shockwave).

**Fast spin without strobing.** Plain rotation at 60 fps strobes once the turn per frame nears half a blade spacing. Normal linear motion blur is wrong for wheels; games use a separate radially blurred version blended by speed. [SRC [Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-radial-motion-blur-in-unreal-engine), [patent text](https://patents.google.com/patent/US8319798), [Hargreaves](https://www.shawnhargreaves.com/detail_blur/detail_blur.html)] Sampling the blur live costs many reads ([Unity thread](https://discussions.unity.com/t/radial-blur-shader-texture/628545)). [DESIGN]:
1. At load, bake each part's top view to polar layout and box-blur along the angle into a 6-layer array: 0, 10, 25, 60, 140, 360 degrees.
2. `turn = omega*dt`; choose layer from `turn`; `sharp = 1 - smoothstep(.15,.5, turn*blades/TAU)`.
3. Sharp mesh dithers out as a **swept hull** (lathe of the max profile, alpha = blade coverage at that radius) fades in.
4. Visible streaks rotate at a capped false speed (1.5-2.5 turns/s in the right direction).
5. **Highlights stay fixed in the world**, not rotating: zf6uxvGXmp8 14.0 s shows smooth coloured rings with still highlights. This is the biggest cue for speed.
6. In slow-mo and near KO the blur drops, so the real blades and part shapes are revealed.

**Spin smear for the hull:** 2 crescents of white at 20 % on the outer 15 % of the radius.

**Post.** One final pass only. pmndrs `EffectPass` merges effects into one shader; its maintainers warn that effects which re-render the scene are the expensive ones. [SRC [repo](https://github.com/pmndrs/postprocessing)] three's UnrealBloom already works from half size with 5 mips and users report heavy cost at full canvas on weak GPUs. [SRC [docs](https://threejs.org/docs/pages/UnrealBloomPass.html), [report](https://discourse.threejs.org/t/unrealbloompass-poor-performance-on-macos-safari-with-intel/42606)] An Arm case study puts a normal mobile bloom at ~3 ms and faked bloom on planes/textures under 1 ms. [SRC [Arm](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/post-processing-effects-on-mobile-optimization-and-alternatives)] So: fake halos everywhere, real bloom only on High, input at quarter size, threshold so the bowl highlight does not bloom.
- Radial blur: 6 taps, masked to zero inside 35 % of the screen, only while strength > 0.
- Chromatic aberration: 3 taps, edges only, <= 200 ms.
- Heat haze: High only, UV offset in the final pass from up to 2 discs.
- Impact frame: `uImpact` uniform in every material (flat field, black tops, ink sparks) so it also works on Low with no render target.

**Shadows.** Analytic soft ellipse per top in the bowl shader, offset by the light and height, plus one 1024 shadow map for bowl and table updated once. In the real clips the detached shadow is what shows height, so it must move away and soften as a top jumps. [SEEN jacXgsQWSa4, 27.233 s]

**Wet plastic bowl.** Avoid `transmission`: it adds a separate pass, and MeshPhysical is the costliest built-in material. [SRC [thread](https://discourse.threejs.org/t/transmission-effect-pbr-material-performance/59274), [docs note](https://discourse.threejs.org/t/meshphysicalmaterial-can-i-measure-how-much-more-expensive-it-is/60398)] [DESIGN] MeshStandard + onBeforeCompile: blurred studio env map with 2 long softboxes, roughness 0.18 rising to 0.4 by a scratch map, fresnel edge `#5e95b2`, fake depth = darker colour by `1/dot(N,V)`, inner rim emissive line, fake top reflection = mirrored tinted blob per top.

## 4. Budget [DESIGN: targets to verify on the owner's phone, nothing here was profiled]

Frame target 16.6 ms; aim for CPU <= 5 ms, GPU <= 10 ms. FX share: GPU <= 4 ms steady, <= 6 ms at an ultimate.

| | Low | Mid (default phone) | High |
|---|---|---|---|
| Pixel ratio cap | 1.0 | 1.5 | 2.0 |
| Draw calls steady / ultimate peak | 45 / 65 | 60 / 90 | 80 / 120 |
| Live sparks / pool size | 250 / 512 | 700 / 2048 | 1800 / 4096 |
| Soft quads (smoke, flames, glow) | 16 | 40 | 80 |
| Ribbons x samples | 6x16 | 12x32 | 16x48 |
| Shards and debris | 20 | 50 | 100 |
| Full-screen passes | 0 | 1 (final) | bloom chain + final |
| Render target | none, canvas MSAA | 8-bit | half float |
| Average transparent overdraw | 1.0x | 1.8x | 2.5x |
| Peak overdraw <= 150 ms | 2x | 3.5x | 5x |
| Table tops | 40 instanced, no shadow | 90 | 160 |

- All FX use at most 6 materials and one 1024 atlas; warm up every shader and one ultimate behind the loading screen.
- No allocation during a match: fixed pools, oldest spark is overwritten.
- Adaptive: 40 frames above 19 ms drops one step in this order: post, pixel ratio, soft quads, ribbons. Never drop hit-stop, impact frame, contact star or shadows, which are nearly free and carry the feel.
- Overdraw is the known phone killer for layered transparent quads ([source](https://forums.unrealengine.com/t/particle-shader-optimization/457551.md)). Smoke covers at most 15 % of the screen; use octagon meshes, not squares.
- **Flash safety:** at most 3 general or red flashes in any second; red is tested separately; the area exemption is about 87,000 CSS px. [SRC [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)] A central FX director owns flashes: min 400 ms apart, and a "reduce flashes and shake" setting. The anime clips alternate faster than this; do not copy that.
- Test cases: 4 tops with full aura, 2 ultimates back to back, burst KO; log p50/p99 frame time and draw calls on Mid.

## 5. Look dev

**Camera.** Portrait. Default 48-55 degree elevation, FOV 38, bowl 88-94 % of width with its centre a little below the middle: this is the framing of most of the owner's bowl shots. Low 12-25 degree shots only for ultimate, dash and KO, because a top's side silhouette and reflection look premium there (zf6uxvGXmp8). Idle drift 1 degree; soft follow 15 % toward the action; never a cut under 350 ms except impact frames.

**Bowl.** Deep blue glossy plastic: `#092e53` shade, `#0b5084` body, `#1672a3` lit, `#5e95b2` edge (sampled from 31.0 s). Darker battle version `#10243a / #243d51` (3.5 s) makes VFX pop: use it as the default and lift only the rim. Fine circular scratches, an original embossed emblem in the middle, droplets on the wall, thick rounded lip with a continuous highlight. The big white floor highlight at 20.7 s sells gloss, but keep it under 8 % of the floor and off the contact zone.
Later skins: smoke-clear plastic (9.0 s), orange (26.5 s: `#d68956 / #962012`).

**Table.** Dark charcoal mat `#1a1d22`, with 60-120 colourful tops in loose rows behind and in front of the bowl, some boxes and launchers cropped by the frame edge. [SEEN 7.4-11 s, 21.6-25 s, 52-56 s] Saturation -25 % and brightness -35 % versus the fighters, light blur baked in. These should be the player's own collection: it gives scale, progress and something to knock over.

**Light.** One warm key from upper left `#ffe2c0`, cool rim from behind `#8fc7ff`, low blue ambient. Warm wood/copper against blue bowl (3.5 s, 11.5 s) is the most cinematic palette in the owner's clip: use it for the boss arena. Global exposure drops before every ultimate; that contrast, not more particles, creates "hoanh trang".

**Tops.** Metal with clear light/dark bands, coloured translucent plastic, painted face emblem. Large bevels, 3-5 readable parts, strong height differences. f3K-g3IZgv4 27.7 s is the material target: chrome with broad dark reflections beside saturated plastic. Original shapes and emblems only.

**Colour discipline.** Bowl blue owns 60 %, neutrals 25 %, FX 15 %. If the top is blue, its FX shifts to cyan-white with a violet edge so it separates from the bowl.

## 6. Do not

1. Do not use the same soft round sprite for sparks, glow, smoke and magic. Minimum shape set: streak, star, crescent, ring, torn flame, chip, shard, puff.
2. No perfectly even radial burst. Rays differ in length by 3x or more, and the fan follows contact direction.
3. No white screen over 100 ms, and never over the hit itself. The Beyblade X app holds ~900 ms.
4. No constant shake, bloom or aura. If ordinary clashes glow like ultimates, ultimates die.
5. No additive smoke; no pure additive over the bright bowl highlight.
6. No scaling-only animation (sprite grows and fades). Every layer needs motion, erosion or a shape change.
7. No linear fades: fast out, long thin tail.
8. No spinning highlight on a fast top, and no strobing blades.
9. No beast as a flat opaque model pasted behind the top; it must grow out of the hull and light the bowl.
10. No ultimate over 3 s in normal play; no full intro twice in one match for the same skill.
11. No generic yellow sparks for every element, no rainbow. Contact metal sparks stay warm; element particles are separate.
12. No big damage numbers or skill text over the contact point.
13. No smoke covering burst parts; no particles that ignore the bowl surface.
14. No copying of franchise beasts, names, emblems, launch phrases or finish words. The references are for technique only.

## 7. Clips studied

| Clip | Use | How closely viewed |
|---|---|---|
| [6udz-I6ClTo](https://www.youtube.com/shorts/6udz-I6ClTo) owner's Short | Main reference | Overview + 8 passages at 10 fps + 5 at 30 fps |
| [f3K-g3IZgv4](https://youtu.be/f3K-g3IZgv4) Beyblade X fan 3D animation | Rim dash, materials: best 3D target | Overview + 2 passages |
| [W8XPKAu-0D0](https://youtu.be/W8XPKAu-0D0) Beyblade X anime finishes | Finish structure, ink silhouettes | Overview + 14-28 s, 40-64 s |
| [SMWqvxgJ868](https://youtu.be/SMWqvxgJ868) Beyblade X anime final | Eyes-in-black intro, white line art, shock beam | Overview + 4 passages |
| [TTDKnm8Ohas](https://youtu.be/TTDKnm8Ohas) Beyblade Burst DB moves | Clash lock, crescents, part bursts | Overview + 7 passages |
| [91wlhSVFS_s](https://youtu.be/91wlhSVFS_s) Burst QuadDrive moves and avatars | Palette per move | Overview only |
| [xluzabz387Y](https://youtu.be/xluzabz387Y) Metal Fight joint moves | Beasts leaving tops, fireball | Overview + 2 passages |
| [PwMfnU2hxqI](https://youtu.be/PwMfnU2hxqI) Beyblade Burst Rivals | Portrait game ultimate, burst result | Overview + 3 passages |
| [ZW4rPZcAgWI](https://youtu.be/ZW4rPZcAgWI) Beyblade X app | Rail dash, white-out warning | Overview + 2 passages |
| [zf6uxvGXmp8](https://youtu.be/zf6uxvGXmp8) real slow motion | Low angle, gloss, spin blur | Overview + 1 full frame |
| [jacXgsQWSa4](https://youtu.be/jacXgsQWSa4) 40x slow motion | Jump, tilt, shadow | Overview + 2 passages |
| [Gsv8t5N4sCw](https://youtu.be/Gsv8t5N4sCw) real battle | Spin-out, real burst | Overview + 2 passages |
| [eyK2Xf-PiG0](https://youtu.be/eyK2Xf-PiG0) real dash slow motion | Rail path | 7 fps overview |
| [AZVAf7tAHkQ](https://youtu.be/AZVAf7tAHkQ) real + anime intercut | Real bowl next to anime cut | 4 fps overview |
| [LZuSLM6LumU](https://youtu.be/LZuSLM6LumU) impact-frame reel | Ink frame shapes | 2 fps overview |
| [FpGgpUWEb_k](https://youtu.be/FpGgpUWEb_k) combat-feel talk | Freeze, shake, timing | Transcript to 3:24, not frames |

**Gaps:** Chinese live-action top VFX edits were searched on YouTube but no usable clip turned up (they live mostly on Douyin/Bilibili, not searched). The original 2001 series was not viewed. Drain and victory have almost no reference. Real top speed was not measured. No recipe here has been built or profiled yet: first prototype should be heavy clash + spin blur + bowl shader on the owner's phone.
