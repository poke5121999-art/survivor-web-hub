# ART-SPEC: owner art for Chests Rain (web)

## Tóm tắt (tiếng Việt)

- Mỗi hình trong game có một **id cố định** (ví dụ `hero_archer`, `slime_blue_t2`, `boss_forest_roar`,
  `prop_meadow_tree_oak_3_canopy`, `tile_coast_water`). Id là hợp đồng giữa game và art: không đổi tên.
- `art/templates/` là bản vẽ mẫu: mỗi atlas có ảnh gốc 1x, ảnh phóng 4x để vẽ đè, file JSON (vị trí, chân
  đứng) và ảnh preview có ghi id. Vẽ art mới theo đúng khung, đúng hướng (nhìn sang phải), đúng chân đứng.
- Bỏ PNG vào `art/drop/<atlas>/<id>.png`, chạy `python3 art/tools/pack.py --all`, mở game là thấy. Id nào
  chưa có art thì game vẫn vẽ bằng code như cũ, nên có thể gửi art từng phần.
- Art được phép to hơn 640x360: ghi `"scale": 4` trong `_meta.json` (vẽ gấp 4 lần kích thước mẫu). Game tự
  vẽ lớp thế giới ở độ phân giải cao hơn khi có art scale > 1, UI giữ nguyên.
- Địa hình: mỗi biome cần 4 ảnh texture lặp (ground, path, water, edge) và vài ảnh tùy chọn; hình dạng
  đường, hồ, bờ, tổ quái, đấu trường boss giữ đúng như code.

## 1. How the game uses your art

The game draws every sprite with code. When an atlas frame with a sprite's id is loaded, the game draws
that frame instead, at the place, size, facing, squash and flash the code computes. A missing frame falls
back to the code drawing (logged once in the browser console), so art can arrive piece by piece.

- **Anchor / pivot.** Each id hangs from one point: the feet for characters and props, the bottom centre
  for slimes, bosses, chests and pickups, the top-left for tiles. In the template JSON this is `pivot`
  (x, y normalized in the frame); the red cross on the preview sheets marks it. Keep the template's
  proportions and the default pivot is right. Draw on a bigger canvas (a hat sticking out, a long cape)?
  Give the pivot in `_meta.json`.
- **Size.** 1 template pixel = 1 logical pixel of the 640x360 game frame. Art at `scale` N is N times the
  template size. The frame covers `sourceSize / scale` logical pixels, so you may also draw beyond the
  template box.
- **Bodies that change size.** Slime, boss and guard bodies are baked by the code at the size of the
  moment (squash when hopping, bigger in far zones, chests grow with gold). Your frame is scaled with the
  code sprite: the ratio is the code sprite's size to `tsize` (the column in the tables).
- **Facing.** Draw facing right. The game mirrors for left. To draw the left side yourself, add
  `<id>_l`.
- **Hit flash.** Generated from your art (white silhouette with the same alpha). Do not draw it.
- **Blink.** Heroes blink by swapping to an eyes-closed sprite. Optional: `<id>_blink`.
- **Animations.** Where the code has frames (rogue poses, barbarian, goblin, coin spin, flames) each frame
  is its own id. You may also animate any id: add `<id>_0`, `<id>_1`, ... instead of `<id>` (8 fps, or set
  `"anims": {"<id>": {"fps": 6}}` in `_meta.json`).
- **State variants (optional).** Heroes: `<id>_walk_0..n` while walking, `<id>_wind`, `<id>_act` while
  aiming / attacking. Bosses: `boss_<key>_<mood>` with mood `sleep`, `wince`, `roar`, `hurt` (<= 50% hp),
  `hurt2` (<= 25% hp); the base id is the calm face. A variant that is missing falls back to the base id.
- **What your art replaces.** A hero's art includes its weapon, staff, shield, scarf (all hidden once
  any frame of that hero exists). A slime's art includes its face, shine, crown (king), sack (bandit),
  branches (coral), tail (puffer), gear (outlaw, runner). A boss's art includes its face, details, decals,
  accessories (crown, tree, cactus, reeds, shell) and night shading.
- **What stays code.** Shadows (ground ellipses), selection rings and outlines, hit flashes, damage
  numbers, particles and every VFX, the tier mark above slimes (own id `slime_mark_t<n>`), helmets of
  armoured slimes, frost/burn overlays, the guard's visor/eyes/role badge, HP bars, all UI and HUD.
- **Day only.** Draw neutral daylight. Night, dusk and lights are the game's lighting pass.

## 2. Drop folder and steps

1. Put PNGs (RGBA, transparent background) in `art/drop/<atlas>/<id>.png`. `<atlas>` is any folder
   name; one folder becomes one atlas texture. Suggested: the template names (`heroes`, `monsters`,
   `bosses`, `loot`, `map_<biome>`). All `tile_<biome>_*` of one biome must be in the same folder.
2. Optional `art/drop/<atlas>/_meta.json`:
   ```json
   { "scale": 4, "filter": "linear",
     "anims": { "hero_archer_walk": { "fps": 8 } },
     "pivots": { "boss_sky": [0.5, 0.97] } }
   ```
   `scale`: pixels per template pixel (1 = same as the template, 4 = 4x). `filter`: `nearest` for pixel
   art, `linear` for painted art (default: nearest at scale 1, linear above).
3. Pack: `python3 art/tools/pack.py --all` (or one folder: `python3 art/tools/pack.py art/drop/heroes`).
   It trims, packs with padding, copies pivots from the templates, warns about ids no template knows
   (typos are never drawn), and rewrites `art/packs/index.json`, which the game reads at start.
   Max atlas side 4096 px: split a folder that does not fit.
4. Test locally: from `games/chests-rain/` run `python3 -m http.server 8000` and open
   `http://localhost:8000/index.html`. The console prints `[art] N frames from M atlases, render scale S`.
   `?art=0` turns the art off (compare with the code art), `?rs=1..4` forces the world render scale.
5. Check: `node test/node/art-override.mjs` (every id with a frame is drawn from the atlas, never by code)
   and `node test/browser/art-proof.mjs` (screenshots code vs atlas art into `art/proof/`).
6. Preview sheet of your atlas: `python3 art/tools/preview.py art/packs/<atlas>.json`.

Rebuild the templates after a game code change: `node art/tools/export-templates.mjs`, then
`python3 art/tools/preview.py` and `python3 art/tools/make_spec.py`.

## 3. Resolution

The game renders at 640x360 logical pixels. Without hi-res art nothing changes. When an atlas has
`scale` > 1, the world and HUD render targets become (640 x 360) x RS, with RS = the largest atlas scale,
capped by the screen (device pixels across the game frame) and at 4. All game logic and layout stay in
640x360 units; the code-drawn pixel art and the UI look the same (nearest upscale) and the atlas art keeps
its detail. Cost measured on the Xiaomi 17T profile: see `art/proof/PERF.md`.

## 4. Map tiles: the scheme and why

The ground is not a tile map: for each world pixel the code picks a colour from the biome palette by
signed-distance fields and noise (paths, ponds and their banks, shore rims, monster nests, the boss lair,
the wobbly map border). Every palette colour belongs to a named group: `ga` (ground: grass, snow or sand
by biome), `da` (path / dirt / mud), `wa` (water, ice or lava), `fl` (out-of-bounds floor), plus biome
groups (coast `sh` shells, volcano `bs` basalt plates...). Each group is a ramp of tones, dark to light.

Chosen scheme: **one tiling texture per group** (`tile_<biome>_ground`, `_path`, `_water`, `_edge`, and
`tile_<biome>_<group>` for biome groups). The game keeps its per-pixel classification and draws each pixel
as your texture at that world position times the brightness of the code's tone relative to the group's
middle tone. Why this one:

- It keeps the map shapes exactly: the classification is the code's, pixel for pixel.
- It needs the fewest images: 60 textures for all 10 biomes (40 core + 20 biome groups). The 4 core textures cover 97-100% of the
  ground in meadow, forest, snow, desert and swamp, 70-88% in coast, crystal, ruins and sky, 50% in
  volcano; with the biome groups listed in the tables 99.6-100% everywhere except sky (78%; the rest uses
  shared palette tones and keeps the code colours). Autotile sets would need dozens of edge pieces per
  material pair and could not follow the distance-field shapes (wobbly banks, path edges, lair rings)
  without changing them.
- The code's shading survives (darker near water and borders, pond depth), so the map still reads.
- Hi-res: the textures are sampled at full resolution by a ground shader, so 4x textures stay sharp.

Texture rules: seamless (tiles in both directions), opaque, any size; the repeat period in world pixels
is the frame size / scale (a 256 px texture at scale 4 repeats every 64 world px, like the template).
Draw the group's middle tone; the game darkens/lightens per pixel. Pixels the code paints on top of the
ground (docks, boardwalks, decals, ford stones, flat tufts) and groups without a texture keep the code
colour. Water shimmer, lava flakes, the sea and the sky below the islands stay live code passes on top.
`templates/map_<biome>.layout.png` is the whole map at 1/4 scale: the shapes your textures fill.

## 5. Not in this round (stays code-drawn)

- Lines cut from the shipped (FULL) build and never drawn: beast master / wolves, merchant, necromancer,
  guardian; crystal, shard and ghost slimes. Their code exists; no ids are exported.
- Random set pieces: props whose shape is rolled per map (some ruins, swamp, coast, volcano, crystal and
  sky set pieces, counted per biome in the export log). They have no stable image to name. Boss lair
  pieces from the lair bake helpers do have ids (`prop_<biome>_lair_<kind>`, art scaled to each piece).
- Ground decals baked into the chunk (docks, boardwalk, nest stains, lair goo), clouds, critters
  (butterflies, birds, frogs), all VFX, item icons, card art, UI and HUD.


## Id tables (generated from art/templates by art/tools/make_spec.py)

Columns: id | template size (logical px = PNG px at scale 1) | pivot (x, y normalized in the frame) | size of the code sprite the frame stands for (`tsize`, used to scale art when the code draws that sprite bigger or smaller) | notes.


### heroes (58 ids)

Heroes, helpers, pets. Feet anchor. Facing right; the game mirrors for left unless <id>_l exists.

Template: `templates/heroes.png` (1x), `templates/heroes.4x.png` (4x nearest guide), `templates/heroes.json`, preview `templates/heroes.preview.png`.


Animations (ids `<base>_0..n`, fps): `hero_thunder` 2.2 fps (f0/f1 alternate: 2.2 fps idle, 5.5 fps casting (code timing)); `hero_archmage` 2.2 fps (f0/f1 alternate like the thunder mage); `helper_goblin_run` 9 fps (run0, run1, run2, run1)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `helper_barbarian_cheer` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_crouch` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_idle` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_lift` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_strain` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_throw` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_barbarian_wind` | 26x25 | 0.50, 0.96 | 26x25 | right (mirrored for left) |
| `helper_goblin_run0` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_run1` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_run2` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_sack_0` | 7x9 | 0.50, 0.89 | 7x9 | right (mirrored for left) |
| `helper_goblin_sack_1` | 9x10 | 0.50, 0.90 | 9x10 | right (mirrored for left) |
| `helper_goblin_sack_2` | 11x11 | 0.50, 0.91 | 11x11 | right (mirrored for left) |
| `helper_goblin_sack_3` | 13x12 | 0.50, 0.92 | 13x12 | right (mirrored for left) |
| `helper_goblin_sack_4` | 15x13 | 0.50, 0.92 | 15x13 | right (mirrored for left) |
| `helper_goblin_sack_5` | 17x14 | 0.50, 0.93 | 17x14 | right (mirrored for left) |
| `helper_goblin_scoop0` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_scoop1` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_stand` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_wave0` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `helper_goblin_wave1` | 20x16 | 0.50, 0.94 | 20x16 | right (mirrored for left) |
| `hero_archer` | 18x17 | 0.39, 0.88 | 14x16 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_archmage_f0` | 27x41 | 0.30, 0.98 | 16x24 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_archmage_f1` | 27x41 | 0.30, 0.98 | 16x24 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_assassin_crouch` | 22x16 | 0.50, 0.94 | 16x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_assassin_cut` | 22x17 | 0.50, 0.94 | 16x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_assassin_dash` | 22x16 | 0.50, 0.94 | 16x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_assassin_idle` | 22x19 | 0.50, 0.95 | 16x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_blademaster_idle` | 23x19 | 0.35, 0.95 | 18x19 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_blademaster_spin` | 24x19 | 0.38, 0.95 | 18x19 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_blademaster_strike` | 24x19 | 0.38, 0.95 | 18x19 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_blademaster_wind` | 24x19 | 0.38, 0.95 | 18x19 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_hunter` | 22x20 | 0.34, 0.95 | 17x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_knight_idle` | 22x25 | 0.50, 0.96 | 18x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_knight_spin` | 22x25 | 0.50, 0.96 | 18x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_knight_strike` | 22x25 | 0.50, 0.96 | 18x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_knight_wind` | 22x25 | 0.50, 0.96 | 18x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_nightblade_crouch` | 15x13 | 0.53, 0.92 | 14x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_nightblade_cut` | 14x14 | 0.57, 0.93 | 14x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_nightblade_dash` | 15x13 | 0.53, 0.92 | 14x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_nightblade_idle` | 14x16 | 0.57, 0.94 | 14x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_ranger_p0` | 21x25 | 0.38, 0.88 | 16x20 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_rogue_crouch` | 15x14 | 0.57, 0.93 | 15x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_rogue_cut` | 15x15 | 0.57, 0.93 | 15x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_rogue_dash` | 16x15 | 0.53, 0.93 | 15x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_rogue_idle` | 15x16 | 0.57, 0.94 | 15x18 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_swordsman_idle` | 18x17 | 0.39, 0.94 | 16x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_swordsman_spin` | 19x17 | 0.42, 0.94 | 16x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_swordsman_strike` | 19x17 | 0.42, 0.94 | 16x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_swordsman_wind` | 19x16 | 0.42, 0.94 | 16x17 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_thunder_f0` | 26x40 | 0.29, 0.97 | 15x22 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_thunder_f1` | 26x40 | 0.29, 0.97 | 15x22 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `hero_wizard` | 25x35 | 0.28, 0.97 | 14x19 | hides: weapon, scarf, afterimages; right (mirrored for left) |
| `pet_falcon_fly_0` | 24x15 | 0.50, 0.93 | 24x15 | right (mirrored for left) |
| `pet_falcon_fly_1` | 24x15 | 0.50, 0.93 | 24x15 | right (mirrored for left) |
| `pet_falcon_fly_2` | 24x15 | 0.50, 0.93 | 24x15 | right (mirrored for left) |
| `pet_falcon_perch` | 8x7 | 0.50, 0.86 | 8x7 | right (mirrored for left) |
| `pet_falcon_stoop` | 16x16 | 0.50, 0.94 | 16x16 | right (mirrored for left) |


### monsters (107 ids)

Slimes and event monsters. Bottom-centre anchor (where the body meets the ground).

Template: `templates/monsters.png` (1x), `templates/monsters.4x.png` (4x nearest guide), `templates/monsters.json`, preview `templates/monsters.preview.png`.


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `event_cart` | 18x13 | 0.50, 1.00 | 18x13 |  |
| `event_cart_tilt` | 18x13 | 0.50, 1.00 | 18x13 |  |
| `event_lucky_body` | 24x10 | 0.50, 1.00 | 24x10 |  |
| `event_lucky_lid` | 24x8 | 0.50, 1.00 | 24x8 | lifted 4 px per open step by code |
| `event_slimelet_p0_v0` | 9x7 | 0.50, 1.00 | 9x7 |  |
| `event_slimelet_p0_v1` | 9x7 | 0.50, 1.00 | 9x7 |  |
| `event_slimelet_p1_v0` | 10x6 | 0.50, 1.00 | 10x6 |  |
| `event_slimelet_p1_v1` | 10x6 | 0.50, 1.00 | 10x6 |  |
| `event_slimelet_p2_v0` | 8x8 | 0.50, 1.00 | 8x8 |  |
| `event_slimelet_p2_v1` | 8x8 | 0.50, 1.00 | 8x8 |  |
| `event_thief_s0_f0_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f0_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f0_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f0_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f1_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f1_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f1_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f1_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f2_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f2_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f2_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f2_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f3_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f3_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f3_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s0_f3_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f0_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f0_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f0_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f0_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f1_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f1_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f1_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f1_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f2_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f2_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f2_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f2_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f3_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f3_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f3_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s1_f3_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f0_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f0_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f0_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f0_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f1_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f1_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f1_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f1_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f2_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f2_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f2_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f2_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f3_0` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f3_1` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f3_2` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `event_thief_s2_f3_3` | 23x19 | 0.61, 1.00 | 23x19 | right (mirrored for left) |
| `slime_bandit` | 17x12 | 0.59, 1.00 | 16x12 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_bandit_gilded` | 17x12 | 0.59, 1.00 | 16x12 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_blue` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_blue_gilded` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_blue_t1` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_blue_t2` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_blue_t3` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_coral` | 15x17 | 0.47, 1.00 | 17x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_coral_gilded` | 15x17 | 0.47, 1.00 | 17x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_gold` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_king` | 30x28 | 0.50, 1.00 | 32x22 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_king_crown` | 15x9 | 0.50, 1.00 | 15x9 | only drawn when the king has no art of its own |
| `slime_king_gilded` | 30x28 | 0.50, 1.00 | 32x22 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_king_t1` | 30x28 | 0.50, 1.00 | 32x22 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_king_t2` | 30x28 | 0.50, 1.00 | 32x22 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_king_t3` | 30x28 | 0.50, 1.00 | 32x22 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_mark_t1` | 7x6 | 0.50, 1.00 | 7x6 | zone tier mark above the slime |
| `slime_mark_t2` | 9x5 | 0.50, 1.00 | 9x5 | zone tier mark above the slime |
| `slime_mark_t3` | 9x5 | 0.50, 1.00 | 9x5 | zone tier mark above the slime |
| `slime_mimic_box` | 24x10 | 0.50, 1.00 | 24x10 |  |
| `slime_mimic_lid` | 24x8 | 0.50, 1.00 | 24x8 |  |
| `slime_mvp_coast` | 42x37 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_crystal` | 42x39 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_desert` | 42x34 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_forest` | 42x36 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_hat_coast` | 19x11 | 0.50, 1.00 | 19x11 | only drawn when the MVP has no art |
| `slime_mvp_hat_crystal` | 18x13 | 0.50, 1.00 | 18x13 | only drawn when the MVP has no art |
| `slime_mvp_hat_desert` | 22x10 | 0.50, 1.00 | 22x10 | only drawn when the MVP has no art |
| `slime_mvp_hat_forest` | 21x11 | 0.50, 1.00 | 21x11 | only drawn when the MVP has no art |
| `slime_mvp_hat_meadow` | 13x15 | 0.50, 1.00 | 13x15 | only drawn when the MVP has no art |
| `slime_mvp_hat_ruins` | 19x10 | 0.50, 1.00 | 19x10 | only drawn when the MVP has no art |
| `slime_mvp_hat_sky` | 19x10 | 0.50, 1.00 | 19x10 | only drawn when the MVP has no art |
| `slime_mvp_hat_snow` | 19x12 | 0.50, 1.00 | 19x12 | only drawn when the MVP has no art |
| `slime_mvp_hat_swamp` | 21x12 | 0.50, 1.00 | 21x12 | only drawn when the MVP has no art |
| `slime_mvp_hat_volcano` | 18x9 | 0.50, 1.00 | 18x9 | only drawn when the MVP has no art |
| `slime_mvp_meadow` | 42x42 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_ruins` | 42x36 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_sky` | 42x34 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_snow` | 42x37 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_swamp` | 42x37 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_mvp_volcano` | 42x35 | 0.50, 1.00 | 40x28 | hides: face, hat |
| `slime_outlaw` | 20x20 | 0.50, 1.00 | 20x14 | hides: gear / sack, face |
| `slime_pink` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_pink_gilded` | 14x11 | 0.50, 1.00 | 16x11 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_puffer` | 18x13 | 0.56, 1.00 | 17x13 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_puffer_gilded` | 18x13 | 0.56, 1.00 | 17x13 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_runner` | 20x18 | 0.60, 1.00 | 18x13 | hides: gear / sack, face |
| `slime_stone` | 22x16 | 0.50, 1.00 | 22x15 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |
| `slime_stone_gilded` | 22x16 | 0.50, 1.00 | 22x15 | hides: face, shine, crown (king), sack/tail/branches; with squash and zone growth |


### bosses (80 ids)

Bosses (one per map) with face moods, guards and bugs. Bottom-centre anchor.

Template: `templates/bosses.png` (1x), `templates/bosses.4x.png` (4x nearest guide), `templates/bosses.json`, preview `templates/bosses.preview.png`.


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `boss_coast` | 68x58 | 0.50, 1.00 | 70x48 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_coast_hurt` | 68x58 | 0.50, 1.00 | 70x48 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_coast_hurt2` | 68x58 | 0.50, 1.00 | 70x48 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_coast_roar` | 68x58 | 0.50, 1.00 | 70x48 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_coast_sleep` | 68x58 | 0.50, 1.00 | 70x48 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_coast_wince` | 68x58 | 0.50, 1.00 | 70x48 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal` | 70x64 | 0.50, 1.00 | 72x66 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal_hurt` | 70x64 | 0.50, 1.00 | 72x66 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal_hurt2` | 70x64 | 0.50, 1.00 | 72x66 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal_roar` | 70x64 | 0.50, 1.00 | 72x66 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal_sleep` | 70x64 | 0.50, 1.00 | 72x66 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_crystal_wince` | 70x64 | 0.50, 1.00 | 72x66 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert` | 80x50 | 0.50, 1.00 | 84x46 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert_hurt` | 80x50 | 0.50, 1.00 | 84x46 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert_hurt2` | 80x50 | 0.50, 1.00 | 84x46 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert_roar` | 80x50 | 0.50, 1.00 | 84x46 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert_sleep` | 80x50 | 0.50, 1.00 | 84x46 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_desert_wince` | 80x50 | 0.50, 1.00 | 84x46 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest` | 62x72 | 0.50, 1.00 | 64x49 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest_hurt` | 62x72 | 0.50, 1.00 | 64x49 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest_hurt2` | 62x72 | 0.50, 1.00 | 64x49 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest_roar` | 62x72 | 0.50, 1.00 | 64x49 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest_sleep` | 62x72 | 0.50, 1.00 | 64x49 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_forest_wince` | 62x72 | 0.50, 1.00 | 64x49 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow` | 58x56 | 0.50, 1.00 | 60x42 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow_hurt` | 58x56 | 0.50, 1.00 | 60x42 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow_hurt2` | 58x55 | 0.50, 1.00 | 60x42 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow_roar` | 58x56 | 0.50, 1.00 | 60x42 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow_sleep` | 58x56 | 0.50, 1.00 | 60x42 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_meadow_wince` | 58x56 | 0.50, 1.00 | 60x42 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins` | 70x59 | 0.50, 1.00 | 74x60 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins_hurt` | 70x59 | 0.50, 1.00 | 74x60 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins_hurt2` | 70x59 | 0.50, 1.00 | 74x60 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins_roar` | 70x59 | 0.50, 1.00 | 74x60 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins_sleep` | 70x59 | 0.50, 1.00 | 74x60 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_ruins_wince` | 70x59 | 0.50, 1.00 | 74x60 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky` | 82x77 | 0.50, 0.90 | 82x70 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky_hurt` | 82x77 | 0.50, 0.90 | 82x70 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky_hurt2` | 82x77 | 0.50, 0.90 | 82x70 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky_roar` | 82x77 | 0.50, 0.90 | 82x70 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky_sleep` | 82x77 | 0.50, 0.90 | 82x70 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_sky_wince` | 82x77 | 0.50, 0.90 | 82x70 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow` | 62x56 | 0.50, 1.00 | 64x57 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow_hurt` | 62x56 | 0.50, 1.00 | 64x57 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow_hurt2` | 62x56 | 0.50, 1.00 | 64x57 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow_roar` | 62x56 | 0.50, 1.00 | 64x57 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow_sleep` | 62x56 | 0.50, 1.00 | 64x57 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_snow_wince` | 62x56 | 0.50, 1.00 | 64x57 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp` | 66x64 | 0.50, 1.00 | 68x49 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp_hurt` | 66x64 | 0.50, 1.00 | 68x49 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp_hurt2` | 66x64 | 0.50, 1.00 | 68x49 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp_roar` | 66x64 | 0.50, 1.00 | 68x49 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp_sleep` | 66x64 | 0.50, 1.00 | 68x49 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_swamp_wince` | 66x64 | 0.50, 1.00 | 68x49 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano` | 68x51 | 0.50, 1.00 | 70x53 | calm; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano_hurt` | 68x51 | 0.50, 1.00 | 70x53 | optional; hurt; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano_hurt2` | 68x51 | 0.50, 1.00 | 70x53 | optional; hurt2; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano_roar` | 68x51 | 0.50, 1.00 | 70x53 | optional; roar; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano_sleep` | 68x51 | 0.50, 1.00 | 70x53 | optional; sleep; hides: face, details, decals, accessories, night shading; with squash |
| `boss_volcano_wince` | 68x51 | 0.50, 1.00 | 70x53 | optional; wince; hides: face, details, decals, accessories, night shading; with squash |
| `bug_coast` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_crystal` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_desert` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_forest` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_meadow` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_ruins` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_sky` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_snow` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_swamp` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `bug_volcano` | 13x9 | 0.46, 1.00 | 13x9 | eyes stay code-drawn on top |
| `guard_coast` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_crystal` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_desert` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_forest` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_meadow` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_ruins` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_sky` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_snow` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_swamp` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |
| `guard_volcano` | 26x19 | 0.50, 1.00 | 26x19 | visor, eyes, horns and role badge stay code-drawn on top |


### loot (28 ids)

World pickups and the treasure chest. Bottom-centre anchor.

Template: `templates/loot.png` (1x), `templates/loot.4x.png` (4x nearest guide), `templates/loot.json`, preview `templates/loot.preview.png`.


Animations (ids `<base>_0..n`, fps): `loot_coin` 5.6 fps (4 spin frames, a turn per 0.71 s)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `chest_diamond_closed` | 32x23 | 0.50, 1.00 | 32x23 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_diamond_full` | 32x26 | 0.50, 1.00 | 32x26 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_diamond_open` | 32x15 | 0.50, 1.00 | 32x15 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_gold_closed` | 32x23 | 0.50, 1.00 | 32x23 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_gold_full` | 32x26 | 0.50, 1.00 | 32x26 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_gold_open` | 32x15 | 0.50, 1.00 | 32x15 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_silver_closed` | 32x23 | 0.50, 1.00 | 32x23 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_silver_full` | 32x26 | 0.50, 1.00 | 32x26 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_silver_open` | 32x15 | 0.50, 1.00 | 32x15 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_wood_closed` | 32x23 | 0.50, 1.00 | 32x23 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_wood_full` | 32x26 | 0.50, 1.00 | 32x26 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `chest_wood_open` | 32x15 | 0.50, 1.00 | 32x15 | drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide) |
| `loot_bag_r0` | 12x13 | 0.50, 1.00 | 12x13 |  |
| `loot_bag_r1` | 12x13 | 0.50, 1.00 | 12x13 |  |
| `loot_bag_r2` | 12x13 | 0.50, 1.00 | 12x13 |  |
| `loot_bag_r3` | 12x13 | 0.50, 1.00 | 12x13 |  |
| `loot_bar` | 13x9 | 0.50, 1.00 | 13x9 |  |
| `loot_coin_0` | 7x7 | 0.50, 1.00 | 7x7 |  |
| `loot_coin_1` | 5x7 | 0.50, 1.00 | 5x7 |  |
| `loot_coin_2` | 3x7 | 0.50, 1.00 | 3x7 |  |
| `loot_coin_3` | 5x7 | 0.50, 1.00 | 5x7 |  |
| `loot_crown` | 11x9 | 0.50, 1.00 | 11x9 |  |
| `loot_gem` | 10x9 | 0.50, 1.00 | 10x9 |  |
| `loot_rarity_gem_r0` | 7x7 | 0.50, 1.00 | 7x7 |  |
| `loot_rarity_gem_r1` | 7x7 | 0.50, 1.00 | 7x7 |  |
| `loot_rarity_gem_r2` | 7x7 | 0.50, 1.00 | 7x7 |  |
| `loot_rarity_gem_r3` | 7x7 | 0.50, 1.00 | 7x7 |  |
| `loot_stack` | 9x9 | 0.50, 1.00 | 9x9 |  |


### map_meadow (141 ids)

Map of meadow: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_meadow.png` (1x), `templates/map_meadow.4x.png` (4x nearest guide), `templates/map_meadow.json`, preview `templates/map_meadow.preview.png`, map layout `templates/map_meadow.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_meadow_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_meadow_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_meadow_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_meadow_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_meadow_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_meadow_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_meadow_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_meadow_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_meadow_bush_7` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_7` |
| `prop_meadow_bush_8` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_8` |
| `prop_meadow_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_meadow_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_meadow_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_meadow_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_meadow_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_meadow_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_meadow_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_meadow_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_meadow_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_meadow_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_meadow_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_meadow_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_meadow_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_meadow_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_meadow_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_meadow_lair_boulder` | 55x39 | 0.50, 0.92 | 55x39 | biome-free id: `prop_lair_boulder` |
| `prop_meadow_lair_pillar` | 15x40 | 0.50, 0.95 | 15x40 | biome-free id: `prop_lair_pillar` |
| `prop_meadow_lair_rib` | 40x46 | 0.90, 0.96 | 40x46 | biome-free id: `prop_lair_rib` |
| `prop_meadow_lair_shroom` | 30x33 | 0.50, 0.94 | 30x33 | biome-free id: `prop_lair_shroom` |
| `prop_meadow_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_meadow_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_meadow_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_meadow_misc_14x27_edf5c7` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_edf5c7` |
| `prop_meadow_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_meadow_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_meadow_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_meadow_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_meadow_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_meadow_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_meadow_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_meadow_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_meadow_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_meadow_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_meadow_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_meadow_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_meadow_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_meadow_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_meadow_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_meadow_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_meadow_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_meadow_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_meadow_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_meadow_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_meadow_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_meadow_stump_0` | 14x13 | 0.50, 0.77 | 14x13 | biome-free id: `prop_stump_0` |
| `prop_meadow_stump_1` | 16x14 | 0.50, 0.79 | 16x14 | biome-free id: `prop_stump_1` |
| `prop_meadow_stump_2` | 19x16 | 0.47, 0.81 | 19x16 | biome-free id: `prop_stump_2` |
| `prop_meadow_tree_birch_0_canopy` | 30x27 | 0.50, 1.48 | 30x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_meadow_tree_birch_0_shadow` | 30x19 | 0.13, 0.21 | 30x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_meadow_tree_birch_0_trunk` | 7x21 | 0.43, 0.95 | 7x21 | trunk; biome-free id: `prop_tree_birch_0_trunk` |
| `prop_meadow_tree_birch_1_canopy` | 34x30 | 0.50, 1.47 | 34x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_meadow_tree_birch_1_shadow` | 33x22 | 0.12, 0.23 | 33x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_meadow_tree_birch_1_trunk` | 7x23 | 0.43, 0.96 | 7x23 | trunk; biome-free id: `prop_tree_birch_1_trunk` |
| `prop_meadow_tree_birch_2_canopy` | 39x34 | 0.49, 1.41 | 39x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_meadow_tree_birch_2_shadow` | 37x24 | 0.14, 0.25 | 37x24 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_meadow_tree_birch_2_trunk` | 8x24 | 0.50, 0.96 | 8x24 | trunk; biome-free id: `prop_tree_birch_2_trunk` |
| `prop_meadow_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_meadow_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_meadow_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_meadow_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_meadow_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_meadow_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_meadow_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_meadow_tree_oak_0_shadow` | 31x20 | 0.19, 0.25 | 31x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_meadow_tree_oak_0_trunk` | 7x17 | 0.43, 0.94 | 7x17 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_meadow_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_meadow_tree_oak_1_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_meadow_tree_oak_1_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_meadow_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_meadow_tree_oak_2_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_meadow_tree_oak_2_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_meadow_tree_oak_3_canopy` | 46x37 | 0.50, 1.30 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_meadow_tree_oak_3_shadow` | 44x28 | 0.20, 0.29 | 44x28 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_meadow_tree_oak_3_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_meadow_tree_oak_4_canopy` | 53x42 | 0.49, 1.29 | 53x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_meadow_tree_oak_4_shadow` | 50x32 | 0.22, 0.28 | 50x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_meadow_tree_oak_4_trunk` | 9x25 | 0.44, 0.96 | 9x25 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_meadow_tree_oak_5_canopy` | 60x47 | 0.50, 1.28 | 60x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_meadow_tree_oak_5_shadow` | 56x35 | 0.21, 0.29 | 56x35 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_meadow_tree_oak_5_trunk` | 9x27 | 0.44, 0.96 | 9x27 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_meadow_tree_pine_0_canopy` | 20x28 | 0.50, 1.07 | 20x28 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_meadow_tree_pine_0_shadow` | 25x15 | 0.36, 0.40 | 25x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_meadow_tree_pine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_meadow_tree_pine_1_canopy` | 24x34 | 0.50, 1.06 | 24x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_meadow_tree_pine_1_shadow` | 29x17 | 0.34, 0.41 | 29x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_meadow_tree_pine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_meadow_tree_pine_2_canopy` | 28x40 | 0.50, 1.05 | 28x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_meadow_tree_pine_2_shadow` | 33x19 | 0.36, 0.42 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_meadow_tree_pine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_meadow_tree_pine_3_canopy` | 31x46 | 0.48, 1.04 | 31x46 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_meadow_tree_pine_3_shadow` | 37x20 | 0.35, 0.40 | 37x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_meadow_tree_pine_3_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_meadow_tree_wallOak_0_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_meadow_tree_wallOak_0_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_meadow_tree_wallOak_0_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_wallOak_0_trunk` |
| `prop_meadow_tree_wallOak_1_canopy` | 48x38 | 0.50, 1.29 | 48x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_meadow_tree_wallOak_1_shadow` | 46x29 | 0.22, 0.28 | 46x29 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_meadow_tree_wallOak_1_trunk` | 8x23 | 0.50, 0.96 | 8x23 | trunk; biome-free id: `prop_tree_wallOak_1_trunk` |
| `prop_meadow_tree_wallOak_2_canopy` | 55x43 | 0.49, 1.28 | 55x43 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_meadow_tree_wallOak_2_shadow` | 51x32 | 0.22, 0.28 | 51x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_meadow_tree_wallOak_2_trunk` | 9x25 | 0.44, 0.96 | 9x25 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_meadow_tree_wallOak_3_canopy` | 62x48 | 0.50, 1.27 | 62x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_meadow_tree_wallOak_3_shadow` | 58x37 | 0.22, 0.30 | 58x37 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_meadow_tree_wallOak_3_trunk` | 9x28 | 0.44, 0.96 | 9x28 | trunk; biome-free id: `prop_tree_wallOak_3_trunk` |
| `prop_meadow_tree_wallPine_0_canopy` | 24x34 | 0.50, 1.06 | 24x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_meadow_tree_wallPine_0_shadow` | 29x17 | 0.34, 0.41 | 29x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_meadow_tree_wallPine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_0_trunk` |
| `prop_meadow_tree_wallPine_1_canopy` | 28x40 | 0.50, 1.05 | 28x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_meadow_tree_wallPine_1_shadow` | 33x19 | 0.36, 0.42 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_meadow_tree_wallPine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_1_trunk` |
| `prop_meadow_tree_wallPine_2_canopy` | 33x48 | 0.48, 1.04 | 33x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_meadow_tree_wallPine_2_shadow` | 38x22 | 0.37, 0.41 | 38x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_meadow_tree_wallPine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_2_trunk` |
| `prop_meadow_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_meadow_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_meadow_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_meadow_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_meadow_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_meadow_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_meadow_99` | 11x11 | 0.45, 0.91 | 11x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `tile_meadow_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 22.82% of the map |
| `tile_meadow_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 74.54% of the map |
| `tile_meadow_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.09% of the map |
| `tile_meadow_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.54% of the map |


### map_forest (138 ids)

Map of forest: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_forest.png` (1x), `templates/map_forest.4x.png` (4x nearest guide), `templates/map_forest.json`, preview `templates/map_forest.preview.png`, map layout `templates/map_forest.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_forest_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_forest_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_forest_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_forest_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_forest_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_forest_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_forest_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_forest_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_forest_bush_7` | 25x20 | 0.48, 0.85 | 25x20 | biome-free id: `prop_bush_7` |
| `prop_forest_bush_8` | 29x23 | 0.48, 0.87 | 29x23 | biome-free id: `prop_bush_8` |
| `prop_forest_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_forest_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_forest_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_forest_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_forest_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_forest_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_forest_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_forest_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_forest_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_forest_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_forest_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_forest_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_forest_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_forest_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_forest_lair_boulder` | 47x33 | 0.50, 0.91 | 47x33 | biome-free id: `prop_lair_boulder` |
| `prop_forest_lair_pillar` | 17x52 | 0.50, 0.96 | 17x52 | biome-free id: `prop_lair_pillar` |
| `prop_forest_lair_rib` | 34x38 | 0.88, 0.95 | 34x38 | biome-free id: `prop_lair_rib` |
| `prop_forest_lair_shroom` | 24x25 | 0.50, 0.92 | 24x25 | biome-free id: `prop_lair_shroom` |
| `prop_forest_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_forest_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_forest_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_forest_misc_14x27_a926e5` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_a926e5` |
| `prop_forest_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_forest_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_forest_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_forest_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_forest_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_forest_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_forest_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_forest_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_forest_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_forest_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_forest_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_forest_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_forest_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_forest_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_forest_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_forest_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_forest_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_forest_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_forest_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_forest_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_forest_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_forest_stump_0` | 14x13 | 0.50, 0.77 | 14x13 | biome-free id: `prop_stump_0` |
| `prop_forest_stump_1` | 16x14 | 0.50, 0.79 | 16x14 | biome-free id: `prop_stump_1` |
| `prop_forest_stump_2` | 19x15 | 0.47, 0.80 | 19x15 | biome-free id: `prop_stump_2` |
| `prop_forest_tree_birch_0_canopy` | 30x27 | 0.50, 1.48 | 30x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_forest_tree_birch_0_shadow` | 30x19 | 0.13, 0.21 | 30x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_forest_tree_birch_0_trunk` | 7x21 | 0.43, 0.95 | 7x21 | trunk; biome-free id: `prop_tree_birch_0_trunk` |
| `prop_forest_tree_birch_1_canopy` | 34x30 | 0.50, 1.47 | 34x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_forest_tree_birch_1_shadow` | 33x22 | 0.12, 0.23 | 33x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_forest_tree_birch_1_trunk` | 7x23 | 0.43, 0.96 | 7x23 | trunk; biome-free id: `prop_tree_birch_1_trunk` |
| `prop_forest_tree_birch_2_canopy` | 39x34 | 0.49, 1.41 | 39x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_forest_tree_birch_2_shadow` | 37x24 | 0.14, 0.25 | 37x24 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_forest_tree_birch_2_trunk` | 8x24 | 0.50, 0.96 | 8x24 | trunk; biome-free id: `prop_tree_birch_2_trunk` |
| `prop_forest_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_forest_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_forest_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_forest_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_forest_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_forest_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_forest_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_forest_tree_oak_0_shadow` | 31x20 | 0.19, 0.25 | 31x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_forest_tree_oak_0_trunk` | 7x17 | 0.43, 0.94 | 7x17 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_forest_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_forest_tree_oak_1_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_forest_tree_oak_1_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_forest_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_forest_tree_oak_2_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_forest_tree_oak_2_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_forest_tree_oak_3_canopy` | 46x37 | 0.50, 1.30 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_forest_tree_oak_3_shadow` | 44x28 | 0.20, 0.29 | 44x28 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_forest_tree_oak_3_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_forest_tree_oak_4_canopy` | 53x42 | 0.49, 1.29 | 53x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_forest_tree_oak_4_shadow` | 50x32 | 0.22, 0.28 | 50x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_forest_tree_oak_4_trunk` | 9x25 | 0.44, 0.96 | 9x25 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_forest_tree_oak_5_canopy` | 60x47 | 0.50, 1.28 | 60x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_forest_tree_oak_5_shadow` | 56x35 | 0.21, 0.29 | 56x35 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_forest_tree_oak_5_trunk` | 9x27 | 0.44, 0.96 | 9x27 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_forest_tree_pine_0_canopy` | 21x36 | 0.48, 1.06 | 21x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_forest_tree_pine_0_shadow` | 28x16 | 0.32, 0.38 | 28x16 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_forest_tree_pine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_forest_tree_pine_1_canopy` | 25x44 | 0.48, 1.05 | 25x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_forest_tree_pine_1_shadow` | 34x19 | 0.32, 0.37 | 34x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_forest_tree_pine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_forest_tree_pine_2_canopy` | 29x51 | 0.48, 1.04 | 29x51 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_forest_tree_pine_2_shadow` | 38x21 | 0.34, 0.38 | 38x21 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_forest_tree_pine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_forest_tree_pine_3_canopy` | 32x59 | 0.50, 1.03 | 32x59 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_forest_tree_pine_3_shadow` | 43x23 | 0.33, 0.35 | 43x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_forest_tree_pine_3_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_forest_tree_wallOak_0_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_forest_tree_wallOak_0_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_forest_tree_wallOak_0_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_wallOak_0_trunk` |
| `prop_forest_tree_wallOak_1_canopy` | 48x38 | 0.50, 1.29 | 48x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_forest_tree_wallOak_1_shadow` | 46x29 | 0.22, 0.28 | 46x29 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_forest_tree_wallOak_1_trunk` | 8x23 | 0.50, 0.96 | 8x23 | trunk; biome-free id: `prop_tree_wallOak_1_trunk` |
| `prop_forest_tree_wallOak_2_canopy` | 55x43 | 0.49, 1.28 | 55x43 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_forest_tree_wallOak_2_shadow` | 51x32 | 0.22, 0.28 | 51x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_forest_tree_wallOak_2_trunk` | 9x25 | 0.44, 0.96 | 9x25 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_forest_tree_wallOak_3_canopy` | 62x48 | 0.50, 1.27 | 62x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_forest_tree_wallOak_3_shadow` | 58x37 | 0.22, 0.30 | 58x37 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_forest_tree_wallOak_3_trunk` | 9x28 | 0.44, 0.96 | 9x28 | trunk; biome-free id: `prop_tree_wallOak_3_trunk` |
| `prop_forest_tree_wallPine_0_canopy` | 25x41 | 0.48, 1.05 | 25x41 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_forest_tree_wallPine_0_shadow` | 32x18 | 0.34, 0.39 | 32x18 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_forest_tree_wallPine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_0_trunk` |
| `prop_forest_tree_wallPine_1_canopy` | 29x48 | 0.48, 1.04 | 29x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_forest_tree_wallPine_1_shadow` | 37x20 | 0.35, 0.40 | 37x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_forest_tree_wallPine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_1_trunk` |
| `prop_forest_tree_wallPine_2_canopy` | 34x58 | 0.50, 1.03 | 34x58 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_forest_tree_wallPine_2_shadow` | 44x24 | 0.34, 0.38 | 44x24 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_forest_tree_wallPine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_2_trunk` |
| `prop_forest_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_forest_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_forest_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_forest_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_174` | 17x11 | 0.47, 0.91 | 17x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_179` | 21x14 | 0.48, 0.93 | 21x14 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_forest_219` | 7x4 | 0.43, 0.75 | 7x4 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_224` | 8x4 | 0.50, 0.75 | 8x4 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_forest_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_forest_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_forest_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 22.67% of the map |
| `tile_forest_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 73.58% of the map |
| `tile_forest_ms` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'ms', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.39% of the map |
| `tile_forest_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.96% of the map |
| `tile_forest_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.19% of the map |


### map_snow (142 ids)

Map of snow: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_snow.png` (1x), `templates/map_snow.4x.png` (4x nearest guide), `templates/map_snow.json`, preview `templates/map_snow.preview.png`, map layout `templates/map_snow.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_snow_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_snow_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_snow_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_snow_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_snow_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_snow_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_snow_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_snow_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_snow_bush_7` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_7` |
| `prop_snow_bush_8` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_8` |
| `prop_snow_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_snow_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_snow_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_snow_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_snow_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_snow_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_snow_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_snow_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_snow_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_snow_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_snow_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_snow_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_snow_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_snow_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_snow_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_snow_lair_boulder` | 47x33 | 0.50, 0.91 | 47x33 | biome-free id: `prop_lair_boulder` |
| `prop_snow_lair_icespikes` | 40x43 | 0.50, 0.95 | 40x43 | biome-free id: `prop_lair_icespikes` |
| `prop_snow_lair_pillar` | 15x40 | 0.50, 0.95 | 15x40 | biome-free id: `prop_lair_pillar` |
| `prop_snow_lair_rib` | 40x46 | 0.07, 0.96 | 40x46 | biome-free id: `prop_lair_rib` |
| `prop_snow_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_snow_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_snow_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_snow_misc_14x27_29e154` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_29e154` |
| `prop_snow_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_snow_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_snow_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_snow_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_snow_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_snow_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_snow_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_snow_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_snow_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_snow_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_snow_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_snow_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_snow_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_snow_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_snow_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_snow_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_snow_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_snow_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_snow_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_snow_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_snow_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_snow_stump_0` | 14x13 | 0.50, 0.77 | 14x13 | biome-free id: `prop_stump_0` |
| `prop_snow_stump_1` | 16x13 | 0.50, 0.77 | 16x13 | biome-free id: `prop_stump_1` |
| `prop_snow_stump_2` | 19x16 | 0.47, 0.81 | 19x16 | biome-free id: `prop_stump_2` |
| `prop_snow_tree_birch_0_canopy` | 30x27 | 0.50, 1.48 | 30x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_snow_tree_birch_0_shadow` | 39x13 | 0.21, 0.23 | 39x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_snow_tree_birch_0_trunk` | 7x17 | 0.43, 0.94 | 7x17 | trunk; biome-free id: `prop_tree_birch_0_trunk` |
| `prop_snow_tree_birch_1_canopy` | 34x30 | 0.50, 1.47 | 34x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_snow_tree_birch_1_shadow` | 42x13 | 0.19, 0.23 | 42x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_snow_tree_birch_1_trunk` | 7x18 | 0.43, 0.94 | 7x18 | trunk; biome-free id: `prop_tree_birch_1_trunk` |
| `prop_snow_tree_birch_2_canopy` | 39x34 | 0.49, 1.41 | 39x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_snow_tree_birch_2_shadow` | 45x14 | 0.20, 0.21 | 45x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_snow_tree_birch_2_trunk` | 8x18 | 0.50, 0.94 | 8x18 | trunk; biome-free id: `prop_tree_birch_2_trunk` |
| `prop_snow_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_snow_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_snow_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_snow_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_snow_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_snow_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_snow_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_snow_tree_oak_0_shadow` | 40x12 | 0.28, 0.25 | 40x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_snow_tree_oak_0_trunk` | 7x13 | 0.43, 0.92 | 7x13 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_snow_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_snow_tree_oak_1_shadow` | 46x13 | 0.26, 0.23 | 46x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_snow_tree_oak_1_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_snow_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_snow_tree_oak_2_shadow` | 49x13 | 0.27, 0.23 | 49x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_snow_tree_oak_2_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_snow_tree_oak_3_canopy` | 46x37 | 0.50, 1.30 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_snow_tree_oak_3_shadow` | 50x14 | 0.24, 0.21 | 50x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_snow_tree_oak_3_trunk` | 8x15 | 0.50, 0.93 | 8x15 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_snow_tree_oak_4_canopy` | 53x42 | 0.49, 1.29 | 53x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_snow_tree_oak_4_shadow` | 60x15 | 0.27, 0.20 | 60x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_snow_tree_oak_4_trunk` | 9x16 | 0.44, 0.94 | 9x16 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_snow_tree_oak_5_canopy` | 60x47 | 0.50, 1.28 | 60x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_snow_tree_oak_5_shadow` | 66x17 | 0.27, 0.18 | 66x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_snow_tree_oak_5_trunk` | 9x17 | 0.44, 0.94 | 9x17 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_snow_tree_pine_0_canopy` | 20x28 | 0.50, 1.07 | 20x28 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_snow_tree_pine_0_shadow` | 25x15 | 0.36, 0.40 | 25x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_snow_tree_pine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_snow_tree_pine_1_canopy` | 24x34 | 0.50, 1.06 | 24x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_snow_tree_pine_1_shadow` | 29x17 | 0.34, 0.41 | 29x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_snow_tree_pine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_snow_tree_pine_2_canopy` | 28x40 | 0.50, 1.05 | 28x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_snow_tree_pine_2_shadow` | 33x19 | 0.36, 0.42 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_snow_tree_pine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_snow_tree_pine_3_canopy` | 31x46 | 0.48, 1.04 | 31x46 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_snow_tree_pine_3_shadow` | 37x20 | 0.35, 0.40 | 37x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_snow_tree_pine_3_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_snow_tree_wallOak_0_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_snow_tree_wallOak_0_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_snow_tree_wallOak_0_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_wallOak_0_trunk` |
| `prop_snow_tree_wallOak_1_canopy` | 48x38 | 0.50, 1.29 | 48x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_snow_tree_wallOak_1_shadow` | 46x29 | 0.22, 0.28 | 46x29 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_snow_tree_wallOak_1_trunk` | 8x23 | 0.50, 0.96 | 8x23 | trunk; biome-free id: `prop_tree_wallOak_1_trunk` |
| `prop_snow_tree_wallOak_2_canopy` | 55x43 | 0.49, 1.28 | 55x43 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_snow_tree_wallOak_2_shadow` | 51x32 | 0.22, 0.28 | 51x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_snow_tree_wallOak_2_trunk` | 9x25 | 0.44, 0.96 | 9x25 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_snow_tree_wallOak_3_canopy` | 62x48 | 0.50, 1.27 | 62x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_snow_tree_wallOak_3_shadow` | 58x37 | 0.22, 0.30 | 58x37 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_snow_tree_wallOak_3_trunk` | 9x28 | 0.44, 0.96 | 9x28 | trunk; biome-free id: `prop_tree_wallOak_3_trunk` |
| `prop_snow_tree_wallPine_0_canopy` | 24x34 | 0.50, 1.06 | 24x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_snow_tree_wallPine_0_shadow` | 29x17 | 0.34, 0.41 | 29x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_snow_tree_wallPine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_0_trunk` |
| `prop_snow_tree_wallPine_1_canopy` | 28x40 | 0.50, 1.05 | 28x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_snow_tree_wallPine_1_shadow` | 33x19 | 0.36, 0.42 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_snow_tree_wallPine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_1_trunk` |
| `prop_snow_tree_wallPine_2_canopy` | 33x48 | 0.48, 1.04 | 33x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_snow_tree_wallPine_2_shadow` | 38x22 | 0.37, 0.41 | 38x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_snow_tree_wallPine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_wallPine_2_trunk` |
| `prop_snow_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_snow_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_snow_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_snow_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_snow_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_snow_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_snow_99` | 11x11 | 0.45, 0.91 | 11x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `tile_snow_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 22.82% of the map |
| `tile_snow_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 74.56% of the map |
| `tile_snow_mud` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'mud', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.28% of the map |
| `tile_snow_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.79% of the map |
| `tile_snow_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.49% of the map |


### map_desert (127 ids)

Map of desert: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_desert.png` (1x), `templates/map_desert.4x.png` (4x nearest guide), `templates/map_desert.json`, preview `templates/map_desert.preview.png`, map layout `templates/map_desert.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_desert_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_desert_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_desert_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_desert_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_desert_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_desert_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_desert_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_desert_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_desert_bush_7` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_7` |
| `prop_desert_bush_8` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_8` |
| `prop_desert_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_desert_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_desert_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_desert_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_desert_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_desert_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_desert_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_desert_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_desert_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_desert_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_desert_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_desert_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_desert_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_desert_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_desert_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_desert_lair_boulder` | 35x25 | 0.50, 0.88 | 35x25 | biome-free id: `prop_lair_boulder` |
| `prop_desert_lair_pillar` | 17x52 | 0.50, 0.96 | 17x52 | biome-free id: `prop_lair_pillar` |
| `prop_desert_lair_rib` | 40x46 | 0.07, 0.96 | 40x46 | biome-free id: `prop_lair_rib` |
| `prop_desert_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_desert_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_desert_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_desert_misc_14x27_954ece` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_954ece` |
| `prop_desert_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_desert_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_desert_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_desert_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_desert_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_desert_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_desert_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_desert_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_desert_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_desert_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_desert_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_desert_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_desert_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_desert_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_desert_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_desert_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_desert_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_desert_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_desert_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_desert_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_desert_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_desert_stump_0` | 14x13 | 0.50, 0.77 | 14x13 | biome-free id: `prop_stump_0` |
| `prop_desert_stump_1` | 16x14 | 0.50, 0.79 | 16x14 | biome-free id: `prop_stump_1` |
| `prop_desert_stump_2` | 19x16 | 0.47, 0.81 | 19x16 | biome-free id: `prop_stump_2` |
| `prop_desert_tree_birch_0_canopy` | 20x28 | 0.50, 0.93 | 20x28 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_desert_tree_birch_0_shadow` | 19x9 | 0.42, 0.33 | 19x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_desert_tree_birch_1_canopy` | 20x32 | 0.50, 0.94 | 20x32 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_desert_tree_birch_1_shadow` | 21x10 | 0.38, 0.30 | 21x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_desert_tree_birch_2_canopy` | 20x37 | 0.50, 0.95 | 20x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_desert_tree_birch_2_shadow` | 22x10 | 0.36, 0.30 | 22x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_desert_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_desert_tree_blossom_0_shadow` | 26x12 | 0.19, 0.25 | 26x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_desert_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_desert_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_desert_tree_blossom_1_shadow` | 37x14 | 0.14, 0.21 | 37x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_desert_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_desert_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_desert_tree_oak_0_shadow` | 38x12 | 0.18, 0.25 | 38x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_desert_tree_oak_0_trunk` | 7x13 | 0.43, 0.92 | 7x13 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_desert_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_desert_tree_oak_1_shadow` | 42x13 | 0.24, 0.23 | 42x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_desert_tree_oak_1_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_desert_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_desert_tree_oak_2_shadow` | 46x13 | 0.17, 0.23 | 46x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_desert_tree_oak_2_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_desert_tree_oak_3_canopy` | 46x37 | 0.50, 1.30 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_desert_tree_oak_3_shadow` | 54x14 | 0.26, 0.21 | 54x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_desert_tree_oak_3_trunk` | 8x15 | 0.50, 0.93 | 8x15 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_desert_tree_oak_4_canopy` | 53x42 | 0.49, 1.29 | 53x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_desert_tree_oak_4_shadow` | 59x15 | 0.27, 0.20 | 59x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_desert_tree_oak_4_trunk` | 9x16 | 0.44, 0.94 | 9x16 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_desert_tree_oak_5_canopy` | 60x47 | 0.50, 1.28 | 60x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_desert_tree_oak_5_shadow` | 66x16 | 0.26, 0.19 | 66x16 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_desert_tree_oak_5_trunk` | 9x17 | 0.44, 0.94 | 9x17 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_desert_tree_pine_0_canopy` | 21x33 | 0.48, 0.94 | 21x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_desert_tree_pine_0_shadow` | 23x11 | 0.17, 0.27 | 23x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_desert_tree_pine_1_canopy` | 26x39 | 0.50, 0.95 | 26x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_desert_tree_pine_1_shadow` | 25x12 | 0.24, 0.25 | 25x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_desert_tree_pine_2_canopy` | 25x45 | 0.48, 0.96 | 25x45 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_desert_tree_pine_2_shadow` | 27x13 | 0.19, 0.23 | 27x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_desert_tree_pine_3_canopy` | 25x51 | 0.48, 0.96 | 25x51 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_desert_tree_pine_3_shadow` | 30x14 | 0.17, 0.21 | 30x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_desert_tree_wallOak_0_canopy` | 39x29 | 0.49, 0.90 | 39x29 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_desert_tree_wallOak_0_shadow` | 41x10 | 0.39, 0.30 | 41x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_desert_tree_wallOak_1_canopy` | 45x34 | 0.49, 0.91 | 45x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_desert_tree_wallOak_1_shadow` | 48x11 | 0.35, 0.27 | 48x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_desert_tree_wallOak_2_canopy` | 51x38 | 0.49, 0.92 | 51x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_desert_tree_wallOak_2_shadow` | 52x11 | 0.37, 0.27 | 52x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_desert_tree_wallOak_2_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_desert_tree_wallOak_3_canopy` | 58x43 | 0.50, 0.93 | 58x43 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_desert_tree_wallOak_3_shadow` | 61x13 | 0.38, 0.23 | 61x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_desert_tree_wallPine_0_canopy` | 27x42 | 0.48, 0.93 | 27x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_desert_tree_wallPine_0_shadow` | 33x12 | 0.39, 0.25 | 33x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_desert_tree_wallPine_1_canopy` | 29x48 | 0.48, 0.94 | 29x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_desert_tree_wallPine_1_shadow` | 42x13 | 0.33, 0.23 | 42x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_desert_tree_wallPine_2_canopy` | 28x56 | 0.50, 0.95 | 28x56 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_desert_tree_wallPine_2_shadow` | 43x15 | 0.28, 0.20 | 43x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_desert_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_desert_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_desert_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_desert_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_desert_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_desert_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_desert_99` | 11x11 | 0.45, 0.91 | 11x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `tile_desert_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 22.82% of the map |
| `tile_desert_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 74.53% of the map |
| `tile_desert_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.08% of the map |
| `tile_desert_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.2% of the map |


### map_swamp (144 ids)

Map of swamp: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_swamp.png` (1x), `templates/map_swamp.4x.png` (4x nearest guide), `templates/map_swamp.json`, preview `templates/map_swamp.preview.png`, map layout `templates/map_swamp.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_swamp_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_swamp_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_swamp_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_swamp_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_swamp_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_swamp_bush_4` | 21x20 | 0.48, 0.85 | 21x20 | biome-free id: `prop_bush_4` |
| `prop_swamp_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_swamp_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_swamp_bush_7` | 25x23 | 0.48, 0.87 | 25x23 | biome-free id: `prop_bush_7` |
| `prop_swamp_bush_8` | 29x27 | 0.48, 0.89 | 29x27 | biome-free id: `prop_bush_8` |
| `prop_swamp_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_swamp_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_swamp_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_swamp_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_swamp_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_swamp_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_swamp_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_swamp_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_swamp_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_swamp_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_swamp_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_swamp_camp_tent` | 36x44 | 0.50, 0.93 | 36x44 | biome-free id: `prop_camp_tent` |
| `prop_swamp_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_swamp_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_swamp_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_swamp_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_swamp_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_swamp_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_swamp_misc_14x27_3503a1` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_3503a1` |
| `prop_swamp_misc_22x18_b22fe5` | 22x18 | 0.50, 0.94 | 22x18 | biome-free id: `prop_misc_22x18_b22fe5` |
| `prop_swamp_misc_36x44_a6b7e4` | 36x44 | 0.50, 0.93 | 36x44 | biome-free id: `prop_misc_36x44_a6b7e4` |
| `prop_swamp_misc_5x10_9869f8` | 5x10 | 0.40, 0.90 | 5x10 | biome-free id: `prop_misc_5x10_9869f8` |
| `prop_swamp_misc_5x13_c5a6b0` | 5x13 | 0.40, 0.92 | 5x13 | biome-free id: `prop_misc_5x13_c5a6b0` |
| `prop_swamp_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_swamp_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_swamp_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_swamp_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_swamp_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_swamp_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_swamp_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_swamp_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_swamp_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_swamp_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_swamp_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_swamp_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_swamp_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_swamp_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_swamp_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_swamp_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_swamp_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_swamp_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_swamp_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_swamp_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_swamp_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_swamp_stump_0` | 14x14 | 0.50, 0.79 | 14x14 | biome-free id: `prop_stump_0` |
| `prop_swamp_stump_1` | 16x14 | 0.50, 0.79 | 16x14 | biome-free id: `prop_stump_1` |
| `prop_swamp_stump_2` | 19x15 | 0.47, 0.80 | 19x15 | biome-free id: `prop_stump_2` |
| `prop_swamp_tree_birch_0_canopy` | 33x34 | 0.48, 0.94 | 33x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_swamp_tree_birch_0_shadow` | 36x11 | 0.31, 0.27 | 36x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_swamp_tree_birch_1_canopy` | 38x39 | 0.50, 0.95 | 38x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_swamp_tree_birch_1_shadow` | 41x12 | 0.34, 0.25 | 41x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_swamp_tree_birch_1_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_tree_birch_1_trunk` |
| `prop_swamp_tree_birch_2_canopy` | 42x44 | 0.50, 0.95 | 42x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_swamp_tree_birch_2_shadow` | 43x13 | 0.28, 0.23 | 43x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_swamp_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_swamp_tree_blossom_0_shadow` | 35x12 | 0.14, 0.25 | 35x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_swamp_tree_blossom_0_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_swamp_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_swamp_tree_blossom_1_shadow` | 41x14 | 0.17, 0.21 | 41x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_swamp_tree_blossom_1_trunk` | 8x15 | 0.50, 0.93 | 8x15 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_swamp_tree_oak_0_canopy` | 32x33 | 0.50, 1.09 | 32x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_swamp_tree_oak_0_shadow` | 31x20 | 0.19, 0.25 | 31x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_swamp_tree_oak_0_trunk` | 21x17 | 0.48, 0.94 | 21x17 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_swamp_tree_oak_1_canopy` | 37x37 | 0.49, 1.08 | 37x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_swamp_tree_oak_1_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_swamp_tree_oak_1_trunk` | 24x19 | 0.50, 0.95 | 24x19 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_swamp_tree_oak_2_canopy` | 41x40 | 0.49, 1.07 | 41x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_swamp_tree_oak_2_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_swamp_tree_oak_2_trunk` | 24x20 | 0.50, 0.95 | 24x20 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_swamp_tree_oak_3_canopy` | 46x44 | 0.50, 1.09 | 46x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_swamp_tree_oak_3_shadow` | 44x28 | 0.20, 0.29 | 44x28 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_swamp_tree_oak_3_trunk` | 24x22 | 0.50, 0.95 | 24x22 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_swamp_tree_oak_4_canopy` | 53x50 | 0.49, 1.08 | 53x50 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_swamp_tree_oak_4_shadow` | 50x32 | 0.22, 0.28 | 50x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_swamp_tree_oak_4_trunk` | 27x25 | 0.48, 0.96 | 27x25 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_swamp_tree_oak_5_canopy` | 60x56 | 0.50, 1.07 | 60x56 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_swamp_tree_oak_5_shadow` | 56x35 | 0.21, 0.29 | 56x35 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_swamp_tree_oak_5_trunk` | 27x27 | 0.48, 0.96 | 27x27 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_swamp_tree_pine_0_canopy` | 20x35 | 0.50, 0.89 | 20x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_swamp_tree_pine_0_shadow` | 30x17 | 0.20, 0.24 | 30x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_swamp_tree_pine_0_trunk` | 13x14 | 0.46, 0.93 | 13x14 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_swamp_tree_pine_1_canopy` | 23x42 | 0.48, 0.93 | 23x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_swamp_tree_pine_1_shadow` | 35x20 | 0.20, 0.25 | 35x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_swamp_tree_pine_1_trunk` | 13x16 | 0.46, 0.94 | 13x16 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_swamp_tree_pine_2_canopy` | 26x49 | 0.50, 0.96 | 26x49 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_swamp_tree_pine_2_shadow` | 40x22 | 0.17, 0.23 | 40x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_swamp_tree_pine_2_trunk` | 14x18 | 0.50, 0.94 | 14x18 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_swamp_tree_pine_3_canopy` | 30x56 | 0.50, 0.98 | 30x56 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_swamp_tree_pine_3_shadow` | 46x25 | 0.17, 0.20 | 46x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_swamp_tree_pine_3_trunk` | 14x20 | 0.50, 0.95 | 14x20 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_swamp_tree_wallOak_0_canopy` | 41x40 | 0.49, 1.07 | 41x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_swamp_tree_wallOak_0_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_swamp_tree_wallOak_0_trunk` | 24x20 | 0.50, 0.95 | 24x20 | trunk; biome-free id: `prop_tree_wallOak_0_trunk` |
| `prop_swamp_tree_wallOak_1_canopy` | 48x46 | 0.50, 1.07 | 48x46 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_swamp_tree_wallOak_1_shadow` | 46x29 | 0.22, 0.28 | 46x29 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_swamp_tree_wallOak_1_trunk` | 24x23 | 0.50, 0.96 | 24x23 | trunk; biome-free id: `prop_tree_wallOak_1_trunk` |
| `prop_swamp_tree_wallOak_2_canopy` | 55x52 | 0.49, 1.06 | 55x52 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_swamp_tree_wallOak_2_shadow` | 51x32 | 0.22, 0.28 | 51x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_swamp_tree_wallOak_2_trunk` | 27x25 | 0.48, 0.96 | 27x25 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_swamp_tree_wallOak_3_canopy` | 62x57 | 0.50, 1.07 | 62x57 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_swamp_tree_wallOak_3_shadow` | 58x37 | 0.22, 0.30 | 58x37 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_swamp_tree_wallOak_3_trunk` | 27x28 | 0.48, 0.96 | 27x28 | trunk; biome-free id: `prop_tree_wallOak_3_trunk` |
| `prop_swamp_tree_wallPine_0_canopy` | 23x39 | 0.48, 0.90 | 23x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_swamp_tree_wallPine_0_shadow` | 34x19 | 0.21, 0.26 | 34x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_swamp_tree_wallPine_0_trunk` | 13x15 | 0.46, 0.93 | 13x15 | trunk; biome-free id: `prop_tree_wallPine_0_trunk` |
| `prop_swamp_tree_wallPine_1_canopy` | 26x46 | 0.50, 0.93 | 26x46 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_swamp_tree_wallPine_1_shadow` | 38x21 | 0.18, 0.24 | 38x21 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_swamp_tree_wallPine_1_trunk` | 14x17 | 0.50, 0.94 | 14x17 | trunk; biome-free id: `prop_tree_wallPine_1_trunk` |
| `prop_swamp_tree_wallPine_2_canopy` | 31x54 | 0.48, 0.96 | 31x54 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_swamp_tree_wallPine_2_shadow` | 46x26 | 0.17, 0.23 | 46x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_swamp_tree_wallPine_2_trunk` | 14x19 | 0.50, 0.95 | 14x19 | trunk; biome-free id: `prop_tree_wallPine_2_trunk` |
| `prop_swamp_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_swamp_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_swamp_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_swamp_174` | 15x15 | 0.47, 0.93 | 15x15 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_179` | 15x18 | 0.47, 0.94 | 15x18 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_184` | 17x9 | 0.47, 0.89 | 17x9 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_189` | 17x12 | 0.47, 0.92 | 17x12 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_194` | 11x12 | 0.45, 0.92 | 11x12 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_209` | 11x11 | 0.45, 0.91 | 11x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_swamp_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_swamp_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_swamp_dk` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'dk', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.23% of the map |
| `tile_swamp_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 20.37% of the map |
| `tile_swamp_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 68.85% of the map |
| `tile_swamp_mud` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'mud', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.28% of the map |
| `tile_swamp_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 4.16% of the map |
| `tile_swamp_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 4.1% of the map |


### map_coast (135 ids)

Map of coast: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_coast.png` (1x), `templates/map_coast.4x.png` (4x nearest guide), `templates/map_coast.json`, preview `templates/map_coast.preview.png`, map layout `templates/map_coast.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_coast_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_coast_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_coast_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_coast_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_coast_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_coast_bush_4` | 21x18 | 0.48, 0.83 | 21x18 | biome-free id: `prop_bush_4` |
| `prop_coast_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_coast_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_coast_bush_7` | 26x22 | 0.50, 0.86 | 26x22 | biome-free id: `prop_bush_7` |
| `prop_coast_bush_8` | 30x26 | 0.50, 0.88 | 30x26 | biome-free id: `prop_bush_8` |
| `prop_coast_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_coast_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_coast_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_coast_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_coast_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_coast_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_coast_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_coast_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_coast_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_coast_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_coast_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_coast_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_coast_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_coast_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_coast_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_coast_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_coast_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_coast_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_coast_misc_14x27_ffdb64` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_ffdb64` |
| `prop_coast_misc_18x21_4a28ad` | 18x21 | 0.72, 0.90 | 18x21 | biome-free id: `prop_misc_18x21_4a28ad` |
| `prop_coast_misc_21x26_5159b7` | 21x26 | 0.76, 0.92 | 21x26 | biome-free id: `prop_misc_21x26_5159b7` |
| `prop_coast_misc_25x32_c3c10b` | 25x32 | 0.80, 0.94 | 25x32 | biome-free id: `prop_misc_25x32_c3c10b` |
| `prop_coast_misc_27x36_1287c4` | 27x36 | 0.81, 0.94 | 27x36 | biome-free id: `prop_misc_27x36_1287c4` |
| `prop_coast_misc_28x37_852a9c` | 28x37 | 0.82, 0.95 | 28x37 | biome-free id: `prop_misc_28x37_852a9c` |
| `prop_coast_misc_30x12_ede474` | 30x12 | 0.50, 0.75 | 30x12 | biome-free id: `prop_misc_30x12_ede474` |
| `prop_coast_misc_32x14_0e2923` | 32x14 | 0.50, 0.79 | 32x14 | biome-free id: `prop_misc_32x14_0e2923` |
| `prop_coast_misc_38x20_f4cd47` | 38x20 | 0.50, 0.85 | 38x20 | biome-free id: `prop_misc_38x20_f4cd47` |
| `prop_coast_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_coast_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_coast_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_coast_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_coast_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_coast_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_coast_pillar_0` | 21x26 | 0.19, 0.92 | 21x26 | biome-free id: `prop_pillar_0` |
| `prop_coast_pillar_1` | 25x32 | 0.16, 0.94 | 25x32 | biome-free id: `prop_pillar_1` |
| `prop_coast_pillar_2` | 28x37 | 0.14, 0.95 | 28x37 | biome-free id: `prop_pillar_2` |
| `prop_coast_pillar_3` | 18x21 | 0.22, 0.90 | 18x21 | biome-free id: `prop_pillar_3` |
| `prop_coast_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_coast_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_coast_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_coast_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_coast_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_coast_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_coast_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_coast_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_coast_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_coast_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_coast_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_coast_stump_0` | 11x18 | 0.45, 0.83 | 11x18 | biome-free id: `prop_stump_0` |
| `prop_coast_stump_1` | 12x20 | 0.50, 0.85 | 12x20 | biome-free id: `prop_stump_1` |
| `prop_coast_stump_2` | 13x23 | 0.46, 0.87 | 13x23 | biome-free id: `prop_stump_2` |
| `prop_coast_tree_birch_0_canopy` | 34x26 | 0.50, 0.92 | 34x26 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_coast_tree_birch_0_shadow` | 30x8 | 0.37, 0.38 | 30x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_coast_tree_birch_1_canopy` | 39x30 | 0.49, 0.93 | 39x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_coast_tree_birch_1_shadow` | 40x8 | 0.42, 0.38 | 40x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_coast_tree_birch_2_canopy` | 45x34 | 0.49, 0.94 | 45x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_coast_tree_birch_2_shadow` | 43x9 | 0.40, 0.33 | 43x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_coast_tree_blossom_0_canopy` | 37x29 | 0.49, 1.38 | 37x29 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_coast_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_coast_tree_blossom_0_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_coast_tree_blossom_1_canopy` | 44x34 | 0.50, 1.35 | 44x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_coast_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_coast_tree_blossom_1_trunk` | 8x15 | 0.50, 0.93 | 8x15 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_coast_tree_oak_0_canopy` | 39x29 | 0.64, 1.03 | 39x29 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_coast_tree_oak_0_shadow` | 30x10 | 0.53, 0.30 | 30x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_coast_tree_oak_0_trunk` | 23x21 | 0.48, 0.95 | 23x21 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_coast_tree_oak_1_canopy` | 38x29 | 0.45, 1.14 | 38x29 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_coast_tree_oak_1_shadow` | 29x10 | 0.17, 0.30 | 29x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_coast_tree_oak_1_trunk` | 17x24 | 0.47, 0.96 | 17x24 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_coast_tree_oak_2_canopy` | 48x36 | 0.44, 1.08 | 48x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_coast_tree_oak_2_shadow` | 39x11 | 0.26, 0.27 | 39x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_coast_tree_oak_2_trunk` | 18x27 | 0.50, 0.96 | 18x27 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_coast_tree_oak_3_canopy` | 52x39 | 0.44, 1.10 | 52x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_coast_tree_oak_3_shadow` | 43x12 | 0.23, 0.25 | 43x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_coast_tree_oak_3_trunk` | 20x30 | 0.50, 0.97 | 20x30 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_coast_tree_oak_4_canopy` | 54x40 | 0.56, 1.20 | 54x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_coast_tree_oak_4_shadow` | 40x13 | 0.30, 0.23 | 40x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_coast_tree_oak_4_trunk` | 20x35 | 0.50, 0.97 | 20x35 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_coast_tree_oak_5_canopy` | 60x44 | 0.33, 1.20 | 60x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_coast_tree_oak_5_shadow` | 49x13 | 0.10, 0.23 | 49x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_coast_tree_oak_5_trunk` | 34x39 | 0.50, 0.97 | 34x39 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_coast_tree_pine_0_canopy` | 53x39 | 0.58, 1.36 | 53x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_coast_tree_pine_0_shadow` | 40x14 | 0.23, 0.21 | 40x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_coast_tree_pine_0_trunk` | 24x40 | 0.50, 0.97 | 24x40 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_coast_tree_pine_1_canopy` | 65x48 | 0.42, 1.29 | 65x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_coast_tree_pine_1_shadow` | 48x15 | 0.10, 0.20 | 48x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_coast_tree_pine_1_trunk` | 22x46 | 0.50, 0.98 | 22x46 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_coast_tree_pine_2_canopy` | 72x53 | 0.61, 1.32 | 72x53 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_coast_tree_pine_2_shadow` | 59x16 | 0.32, 0.19 | 59x16 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_coast_tree_pine_2_trunk` | 28x52 | 0.50, 0.98 | 28x52 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_coast_tree_pine_3_canopy` | 74x54 | 0.54, 1.41 | 74x54 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_coast_tree_pine_3_shadow` | 56x18 | 0.21, 0.17 | 56x18 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_coast_tree_pine_3_trunk` | 20x58 | 0.50, 0.98 | 20x58 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_coast_tree_wallOak_0_canopy` | 26x33 | 0.50, 0.91 | 26x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_coast_tree_wallOak_0_shadow` | 30x11 | 0.43, 0.27 | 30x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_coast_tree_wallOak_1_canopy` | 28x36 | 0.50, 0.92 | 28x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_coast_tree_wallOak_1_shadow` | 34x11 | 0.38, 0.27 | 34x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_coast_tree_wallOak_2_canopy` | 30x40 | 0.50, 0.93 | 30x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_coast_tree_wallOak_2_shadow` | 36x12 | 0.39, 0.25 | 36x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_coast_tree_wallOak_3_canopy` | 32x44 | 0.50, 0.93 | 32x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_coast_tree_wallOak_3_shadow` | 40x13 | 0.40, 0.23 | 40x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_coast_tree_wallPine_0_canopy` | 31x42 | 0.48, 0.93 | 31x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_coast_tree_wallPine_0_shadow` | 38x12 | 0.39, 0.25 | 38x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_coast_tree_wallPine_1_canopy` | 34x47 | 0.50, 0.94 | 34x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_coast_tree_wallPine_1_shadow` | 42x13 | 0.36, 0.23 | 42x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_coast_tree_wallPine_2_canopy` | 38x55 | 0.50, 0.95 | 38x55 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_coast_tree_wallPine_2_shadow` | 50x15 | 0.36, 0.20 | 50x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_coast_tree_wallPine_2_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_tree_wallPine_2_trunk` |
| `prop_coast_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_coast_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_coast_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_coast_174` | 17x10 | 0.47, 0.90 | 17x10 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_coast_179` | 17x14 | 0.47, 0.93 | 17x14 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_coast_184` | 13x14 | 0.46, 0.93 | 13x14 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_coast_189` | 11x9 | 0.45, 0.89 | 11x9 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_coast_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_coast_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_coast_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_coast_dt` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'dt', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 16.04% of the map |
| `tile_coast_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 12.96% of the map |
| `tile_coast_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 55.18% of the map |
| `tile_coast_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.06% of the map |
| `tile_coast_sh` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'sh', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 8.4% of the map |
| `tile_coast_uc` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'uc', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.67% of the map |
| `tile_coast_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.49% of the map |
| `tile_coast_ws` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'ws', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 4.03% of the map |


### map_volcano (130 ids)

Map of volcano: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_volcano.png` (1x), `templates/map_volcano.4x.png` (4x nearest guide), `templates/map_volcano.json`, preview `templates/map_volcano.preview.png`, map layout `templates/map_volcano.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_volcano_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_volcano_bush_0` | 20x19 | 0.50, 0.84 | 20x19 | biome-free id: `prop_bush_0` |
| `prop_volcano_bush_1` | 23x21 | 0.48, 0.86 | 23x21 | biome-free id: `prop_bush_1` |
| `prop_volcano_bush_2` | 25x22 | 0.48, 0.86 | 25x22 | biome-free id: `prop_bush_2` |
| `prop_volcano_bush_3` | 27x23 | 0.48, 0.87 | 27x23 | biome-free id: `prop_bush_3` |
| `prop_volcano_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_volcano_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_volcano_bush_6` | 29x25 | 0.48, 0.88 | 29x25 | biome-free id: `prop_bush_6` |
| `prop_volcano_bush_7` | 23x21 | 0.48, 0.86 | 23x21 | biome-free id: `prop_bush_7` |
| `prop_volcano_bush_8` | 27x24 | 0.48, 0.88 | 27x24 | biome-free id: `prop_bush_8` |
| `prop_volcano_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_volcano_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_volcano_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_volcano_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_volcano_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_volcano_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_volcano_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_volcano_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_volcano_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_volcano_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_volcano_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_volcano_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_volcano_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_volcano_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_volcano_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_volcano_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_volcano_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_volcano_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_volcano_misc_14x27_0f594b` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_0f594b` |
| `prop_volcano_misc_39x44_1b5447` | 39x44 | 0.08, 0.95 | 39x44 | biome-free id: `prop_misc_39x44_1b5447` |
| `prop_volcano_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_volcano_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_volcano_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_volcano_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_volcano_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_volcano_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_volcano_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_volcano_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_volcano_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_volcano_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_volcano_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_volcano_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_volcano_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_volcano_rock_3` | 22x18 | 0.50, 0.83 | 22x18 | biome-free id: `prop_rock_3` |
| `prop_volcano_rock_4` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_rock_4` |
| `prop_volcano_rock_5` | 32x24 | 0.50, 0.88 | 32x24 | biome-free id: `prop_rock_5` |
| `prop_volcano_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_volcano_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_volcano_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_volcano_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_volcano_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_volcano_stump_0` | 14x13 | 0.50, 0.77 | 14x13 | biome-free id: `prop_stump_0` |
| `prop_volcano_stump_1` | 16x14 | 0.50, 0.79 | 16x14 | biome-free id: `prop_stump_1` |
| `prop_volcano_stump_2` | 19x16 | 0.47, 0.81 | 19x16 | biome-free id: `prop_stump_2` |
| `prop_volcano_tree_birch_0_canopy` | 22x19 | 0.50, 0.89 | 22x19 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_volcano_tree_birch_0_shadow` | 22x8 | 0.41, 0.38 | 22x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_volcano_tree_birch_1_canopy` | 25x21 | 0.48, 0.90 | 25x21 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_volcano_tree_birch_1_shadow` | 23x8 | 0.43, 0.38 | 23x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_volcano_tree_birch_2_canopy` | 28x24 | 0.50, 0.92 | 28x24 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_volcano_tree_birch_2_shadow` | 28x9 | 0.43, 0.33 | 28x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_volcano_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_volcano_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_volcano_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_volcano_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_volcano_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_volcano_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_volcano_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_volcano_tree_oak_0_shadow` | 37x12 | 0.27, 0.25 | 37x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_volcano_tree_oak_0_trunk` | 7x13 | 0.43, 0.92 | 7x13 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_volcano_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_volcano_tree_oak_1_shadow` | 41x13 | 0.24, 0.23 | 41x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_volcano_tree_oak_1_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_volcano_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_volcano_tree_oak_2_shadow` | 45x13 | 0.24, 0.23 | 45x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_volcano_tree_oak_2_trunk` | 8x14 | 0.50, 0.93 | 8x14 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_volcano_tree_oak_3_canopy` | 46x37 | 0.50, 1.30 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_volcano_tree_oak_3_shadow` | 47x14 | 0.28, 0.21 | 47x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_volcano_tree_oak_3_trunk` | 8x15 | 0.50, 0.93 | 8x15 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_volcano_tree_oak_4_canopy` | 53x42 | 0.49, 1.29 | 53x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_volcano_tree_oak_4_shadow` | 56x15 | 0.23, 0.20 | 56x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_volcano_tree_oak_4_trunk` | 9x16 | 0.44, 0.94 | 9x16 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_volcano_tree_oak_5_canopy` | 60x47 | 0.50, 1.28 | 60x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_volcano_tree_oak_5_shadow` | 59x17 | 0.22, 0.18 | 59x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_volcano_tree_oak_5_trunk` | 9x17 | 0.44, 0.94 | 9x17 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_volcano_tree_pine_0_canopy` | 21x27 | 0.48, 0.93 | 21x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_volcano_tree_pine_0_shadow` | 18x10 | 0.28, 0.30 | 18x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_volcano_tree_pine_1_canopy` | 24x33 | 0.50, 0.94 | 24x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_volcano_tree_pine_1_shadow` | 21x11 | 0.24, 0.27 | 21x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_volcano_tree_pine_2_canopy` | 28x38 | 0.50, 0.95 | 28x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_volcano_tree_pine_2_shadow` | 25x12 | 0.32, 0.25 | 25x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_volcano_tree_pine_3_canopy` | 31x44 | 0.48, 0.95 | 31x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_volcano_tree_pine_3_shadow` | 24x13 | 0.21, 0.23 | 24x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_volcano_tree_wallOak_0_canopy` | 38x31 | 0.50, 0.90 | 38x31 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_volcano_tree_wallOak_0_shadow` | 32x9 | 0.38, 0.33 | 32x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_volcano_tree_wallOak_1_canopy` | 44x36 | 0.50, 0.92 | 44x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_volcano_tree_wallOak_1_shadow` | 41x10 | 0.34, 0.30 | 41x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_volcano_tree_wallOak_2_canopy` | 50x40 | 0.50, 0.93 | 50x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_volcano_tree_wallOak_2_shadow` | 46x11 | 0.35, 0.27 | 46x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_volcano_tree_wallOak_2_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_volcano_tree_wallOak_3_canopy` | 56x45 | 0.50, 0.93 | 56x45 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_volcano_tree_wallOak_3_shadow` | 53x12 | 0.34, 0.25 | 53x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_volcano_tree_wallPine_0_canopy` | 28x42 | 0.50, 0.95 | 28x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_volcano_tree_wallPine_0_shadow` | 30x10 | 0.40, 0.30 | 30x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_volcano_tree_wallPine_1_canopy` | 26x48 | 0.50, 0.96 | 26x48 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_volcano_tree_wallPine_1_shadow` | 30x12 | 0.37, 0.25 | 30x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_volcano_tree_wallPine_2_canopy` | 32x56 | 0.50, 0.96 | 32x56 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_volcano_tree_wallPine_2_shadow` | 39x13 | 0.36, 0.23 | 39x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_volcano_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_volcano_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_volcano_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_volcano_174` | 13x9 | 0.46, 0.89 | 13x9 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_volcano_179` | 13x12 | 0.46, 0.92 | 13x12 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_volcano_194` | 11x10 | 0.45, 0.90 | 11x10 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_volcano_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_volcano_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_volcano_bf` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'bf', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 21.76% of the map |
| `tile_volcano_bs` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'bs', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.56% of the map |
| `tile_volcano_cn` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'cn', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 24.85% of the map |
| `tile_volcano_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 21.58% of the map |
| `tile_volcano_em` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'em', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.58% of the map |
| `tile_volcano_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 25.95% of the map |
| `tile_volcano_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.92% of the map |
| `tile_volcano_sc` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'sc', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.57% of the map |
| `tile_volcano_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.96% of the map |


### map_crystal (116 ids)

Map of crystal: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_crystal.png` (1x), `templates/map_crystal.4x.png` (4x nearest guide), `templates/map_crystal.json`, preview `templates/map_crystal.preview.png`, map layout `templates/map_crystal.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_crystal_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_crystal_bush_0` | 18x16 | 0.50, 0.81 | 18x16 | biome-free id: `prop_bush_0` |
| `prop_crystal_bush_1` | 22x19 | 0.50, 0.84 | 22x19 | biome-free id: `prop_bush_1` |
| `prop_crystal_bush_2` | 23x19 | 0.48, 0.84 | 23x19 | biome-free id: `prop_bush_2` |
| `prop_crystal_bush_3` | 26x23 | 0.50, 0.87 | 26x23 | biome-free id: `prop_bush_3` |
| `prop_crystal_bush_4` | 23x20 | 0.48, 0.85 | 23x20 | biome-free id: `prop_bush_4` |
| `prop_crystal_bush_5` | 24x21 | 0.50, 0.86 | 24x21 | biome-free id: `prop_bush_5` |
| `prop_crystal_bush_6` | 27x22 | 0.48, 0.86 | 27x22 | biome-free id: `prop_bush_6` |
| `prop_crystal_bush_7` | 25x21 | 0.48, 0.86 | 25x21 | biome-free id: `prop_bush_7` |
| `prop_crystal_bush_8` | 29x24 | 0.48, 0.88 | 29x24 | biome-free id: `prop_bush_8` |
| `prop_crystal_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_crystal_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_crystal_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_crystal_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_crystal_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_crystal_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_crystal_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_crystal_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_crystal_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_crystal_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_crystal_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_crystal_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_crystal_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_crystal_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_crystal_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_crystal_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_crystal_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_crystal_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_crystal_misc_14x27_8882ca` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_8882ca` |
| `prop_crystal_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_crystal_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_crystal_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_crystal_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_crystal_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_crystal_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_crystal_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_crystal_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_crystal_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_crystal_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_crystal_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_crystal_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_crystal_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_crystal_rock_3` | 22x18 | 0.50, 0.83 | 22x18 | biome-free id: `prop_rock_3` |
| `prop_crystal_rock_4` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_rock_4` |
| `prop_crystal_rock_5` | 32x24 | 0.50, 0.88 | 32x24 | biome-free id: `prop_rock_5` |
| `prop_crystal_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_crystal_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_crystal_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_crystal_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_crystal_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_crystal_stump_0` | 14x14 | 0.50, 0.79 | 14x14 | biome-free id: `prop_stump_0` |
| `prop_crystal_stump_1` | 16x16 | 0.50, 0.81 | 16x16 | biome-free id: `prop_stump_1` |
| `prop_crystal_stump_2` | 19x18 | 0.47, 0.83 | 19x18 | biome-free id: `prop_stump_2` |
| `prop_crystal_tree_birch_0_canopy` | 28x27 | 0.50, 0.89 | 28x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_crystal_tree_birch_0_shadow` | 22x8 | 0.32, 0.38 | 22x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_crystal_tree_birch_1_canopy` | 31x31 | 0.48, 0.90 | 31x31 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_crystal_tree_birch_1_shadow` | 26x9 | 0.35, 0.33 | 26x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_crystal_tree_birch_2_canopy` | 34x35 | 0.50, 0.91 | 34x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_crystal_tree_birch_2_shadow` | 26x10 | 0.35, 0.30 | 26x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_crystal_tree_blossom_0_canopy` | 36x34 | 0.50, 0.94 | 36x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_crystal_tree_blossom_0_shadow` | 33x9 | 0.33, 0.33 | 33x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_crystal_tree_blossom_1_canopy` | 42x40 | 0.50, 0.95 | 42x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_crystal_tree_blossom_1_shadow` | 37x10 | 0.30, 0.30 | 37x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_crystal_tree_oak_0_canopy` | 35x35 | 0.49, 0.91 | 35x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_crystal_tree_oak_0_shadow` | 29x9 | 0.34, 0.33 | 29x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_crystal_tree_oak_1_canopy` | 39x39 | 0.49, 0.92 | 39x39 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_crystal_tree_oak_1_shadow` | 29x10 | 0.38, 0.30 | 29x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_crystal_tree_oak_2_canopy` | 43x44 | 0.49, 0.93 | 43x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_crystal_tree_oak_2_shadow` | 36x11 | 0.36, 0.27 | 36x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_crystal_tree_oak_3_canopy` | 47x49 | 0.49, 0.94 | 47x49 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_crystal_tree_oak_3_shadow` | 34x12 | 0.38, 0.25 | 34x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_crystal_tree_oak_4_canopy` | 53x55 | 0.49, 0.95 | 53x55 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_crystal_tree_oak_4_shadow` | 51x12 | 0.37, 0.25 | 51x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_crystal_tree_oak_5_canopy` | 60x62 | 0.50, 0.95 | 60x62 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_crystal_tree_oak_5_shadow` | 51x13 | 0.47, 0.23 | 51x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_crystal_tree_pine_0_canopy` | 20x30 | 0.50, 0.93 | 20x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_crystal_tree_pine_0_shadow` | 24x10 | 0.42, 0.30 | 24x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_crystal_tree_pine_1_canopy` | 23x36 | 0.48, 0.94 | 23x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_crystal_tree_pine_1_shadow` | 29x11 | 0.41, 0.27 | 29x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_crystal_tree_pine_2_canopy` | 26x42 | 0.50, 0.95 | 26x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_crystal_tree_pine_2_shadow` | 33x12 | 0.42, 0.25 | 33x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_crystal_tree_pine_3_canopy` | 28x47 | 0.50, 0.96 | 28x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_crystal_tree_pine_3_shadow` | 37x14 | 0.41, 0.21 | 37x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_crystal_tree_wallOak_0_canopy` | 38x31 | 0.50, 0.90 | 38x31 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_crystal_tree_wallOak_0_shadow` | 31x9 | 0.32, 0.33 | 31x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_crystal_tree_wallOak_1_canopy` | 44x36 | 0.50, 0.92 | 44x36 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_crystal_tree_wallOak_1_shadow` | 35x11 | 0.34, 0.27 | 35x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_crystal_tree_wallOak_2_canopy` | 50x40 | 0.50, 0.93 | 50x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_crystal_tree_wallOak_2_shadow` | 43x11 | 0.30, 0.27 | 43x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_crystal_tree_wallOak_2_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_tree_wallOak_2_trunk` |
| `prop_crystal_tree_wallOak_3_canopy` | 56x45 | 0.50, 0.93 | 56x45 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_crystal_tree_wallOak_3_shadow` | 48x13 | 0.27, 0.23 | 48x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_crystal_tree_wallPine_0_canopy` | 27x44 | 0.48, 0.95 | 27x44 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_crystal_tree_wallPine_0_shadow` | 33x12 | 0.42, 0.25 | 33x12 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_crystal_tree_wallPine_1_canopy` | 30x50 | 0.50, 0.96 | 30x50 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_crystal_tree_wallPine_1_shadow` | 39x14 | 0.41, 0.21 | 39x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_crystal_tree_wallPine_2_canopy` | 34x58 | 0.50, 0.97 | 34x58 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_crystal_tree_wallPine_2_shadow` | 43x15 | 0.42, 0.20 | 43x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_crystal_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_crystal_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_crystal_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_crystal_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_crystal_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_crystal_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_crystal_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_crystal_cs` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'cs', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 11.32% of the map |
| `tile_crystal_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 22.91% of the map |
| `tile_crystal_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 63.05% of the map |
| `tile_crystal_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.92% of the map |
| `tile_crystal_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.54% of the map |


### map_ruins (138 ids)

Map of ruins: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_ruins.png` (1x), `templates/map_ruins.4x.png` (4x nearest guide), `templates/map_ruins.json`, preview `templates/map_ruins.preview.png`, map layout `templates/map_ruins.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_ruins_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_ruins_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_ruins_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_ruins_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_ruins_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_ruins_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_ruins_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_ruins_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_ruins_bush_7` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_7` |
| `prop_ruins_bush_8` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_8` |
| `prop_ruins_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_ruins_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_ruins_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_ruins_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_ruins_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_ruins_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_ruins_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_ruins_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_ruins_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_ruins_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_ruins_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_ruins_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_ruins_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_ruins_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_ruins_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_ruins_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_ruins_log_1` | 32x14 | 0.06, 0.79 | 32x14 | biome-free id: `prop_log_1` |
| `prop_ruins_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_ruins_misc_14x27_850551` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_850551` |
| `prop_ruins_misc_26x31_3acf42` | 26x31 | 0.46, 0.94 | 26x31 | biome-free id: `prop_misc_26x31_3acf42` |
| `prop_ruins_misc_43x39_ac5b17` | 43x39 | 0.05, 0.92 | 43x39 | biome-free id: `prop_misc_43x39_ac5b17` |
| `prop_ruins_misc_48x39_28f475_trunk` | 1x1 | 0.00, 0.00 | 1x1 | trunk; biome-free id: `prop_misc_48x39_28f475_trunk` |
| `prop_ruins_misc_50x51_647ea5` | 50x51 | 0.06, 0.94 | 50x51 | biome-free id: `prop_misc_50x51_647ea5` |
| `prop_ruins_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_ruins_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_ruins_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_ruins_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_ruins_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_ruins_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_ruins_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_ruins_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_ruins_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_ruins_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_ruins_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_ruins_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_ruins_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_ruins_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_ruins_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_ruins_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_ruins_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_ruins_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_ruins_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_ruins_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_ruins_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_ruins_stump_0` | 14x14 | 0.50, 0.79 | 14x14 | biome-free id: `prop_stump_0` |
| `prop_ruins_stump_1` | 16x15 | 0.50, 0.80 | 16x15 | biome-free id: `prop_stump_1` |
| `prop_ruins_stump_2` | 19x15 | 0.47, 0.80 | 19x15 | biome-free id: `prop_stump_2` |
| `prop_ruins_tree_birch_0_canopy` | 11x24 | 0.45, 0.92 | 11x24 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_ruins_tree_birch_0_shadow` | 17x9 | 0.29, 0.33 | 17x9 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_ruins_tree_birch_1_canopy` | 12x34 | 0.50, 0.94 | 12x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_ruins_tree_birch_1_shadow` | 22x11 | 0.27, 0.27 | 22x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_ruins_tree_birch_2_canopy` | 13x31 | 0.46, 0.94 | 13x31 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_ruins_tree_birch_2_shadow` | 22x10 | 0.27, 0.30 | 22x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_ruins_tree_blossom_0_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_ruins_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_ruins_tree_blossom_0_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_ruins_tree_blossom_1_canopy` | 44x35 | 0.50, 1.31 | 44x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_ruins_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_ruins_tree_blossom_1_trunk` | 8x22 | 0.50, 0.95 | 8x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_ruins_tree_oak_0_canopy` | 32x27 | 0.50, 1.33 | 32x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_ruins_tree_oak_0_shadow` | 31x20 | 0.19, 0.25 | 31x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_ruins_tree_oak_0_trunk` | 7x17 | 0.43, 0.94 | 7x17 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_ruins_tree_oak_1_canopy` | 37x30 | 0.49, 1.33 | 37x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_ruins_tree_oak_1_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_ruins_tree_oak_1_trunk` | 8x19 | 0.50, 0.95 | 8x19 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_ruins_tree_oak_2_canopy` | 41x33 | 0.49, 1.30 | 41x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_ruins_tree_oak_2_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_ruins_tree_oak_2_trunk` | 8x20 | 0.50, 0.95 | 8x20 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_ruins_tree_oak_3_canopy` | 51x24 | 0.55, 1.62 | 51x24 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_ruins_tree_oak_3_shadow` | 50x20 | 0.30, 0.20 | 50x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_ruins_tree_oak_3_trunk` | 15x23 | 0.47, 0.96 | 15x23 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_ruins_tree_oak_4_canopy` | 59x26 | 0.54, 1.69 | 59x26 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_ruins_tree_oak_4_shadow` | 57x22 | 0.30, 0.18 | 57x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_ruins_tree_oak_4_trunk` | 16x26 | 0.50, 0.96 | 16x26 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_ruins_tree_oak_5_canopy` | 66x29 | 0.55, 1.76 | 66x29 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_ruins_tree_oak_5_shadow` | 63x24 | 0.29, 0.17 | 63x24 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_ruins_tree_oak_5_trunk` | 16x30 | 0.50, 0.97 | 16x30 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_ruins_tree_pine_0_canopy` | 12x32 | 0.50, 1.03 | 12x32 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_ruins_tree_pine_0_shadow` | 23x14 | 0.22, 0.29 | 23x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_ruins_tree_pine_0_trunk` | 7x7 | 0.43, 0.86 | 7x7 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_ruins_tree_pine_1_canopy` | 14x38 | 0.50, 1.03 | 14x38 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_ruins_tree_pine_1_shadow` | 26x15 | 0.19, 0.27 | 26x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_ruins_tree_pine_1_trunk` | 7x7 | 0.43, 0.86 | 7x7 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_ruins_tree_pine_2_canopy` | 15x45 | 0.47, 1.02 | 15x45 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_ruins_tree_pine_2_shadow` | 30x16 | 0.20, 0.25 | 30x16 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_ruins_tree_pine_2_trunk` | 7x7 | 0.43, 0.86 | 7x7 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_ruins_tree_pine_3_canopy` | 17x52 | 0.47, 1.02 | 17x52 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_ruins_tree_pine_3_shadow` | 33x19 | 0.18, 0.26 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_ruins_tree_pine_3_trunk` | 7x7 | 0.43, 0.86 | 7x7 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_ruins_tree_wallOak_0_canopy` | 40x33 | 0.50, 0.91 | 40x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_0_canopy` |
| `prop_ruins_tree_wallOak_0_shadow` | 44x10 | 0.41, 0.30 | 44x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_0_shadow` |
| `prop_ruins_tree_wallOak_1_canopy` | 46x37 | 0.50, 0.92 | 46x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_1_canopy` |
| `prop_ruins_tree_wallOak_1_shadow` | 50x11 | 0.44, 0.27 | 50x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_1_shadow` |
| `prop_ruins_tree_wallOak_2_canopy` | 52x42 | 0.50, 0.93 | 52x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_2_canopy` |
| `prop_ruins_tree_wallOak_2_shadow` | 57x8 | 0.46, 0.38 | 57x8 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_2_shadow` |
| `prop_ruins_tree_wallOak_3_canopy` | 59x47 | 0.49, 0.94 | 59x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallOak_3_canopy` |
| `prop_ruins_tree_wallOak_3_shadow` | 57x10 | 0.47, 0.30 | 57x10 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallOak_3_shadow` |
| `prop_ruins_tree_wallPine_0_canopy` | 28x41 | 0.50, 0.93 | 28x41 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_0_canopy` |
| `prop_ruins_tree_wallPine_0_shadow` | 39x11 | 0.33, 0.27 | 39x11 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_0_shadow` |
| `prop_ruins_tree_wallPine_1_canopy` | 28x47 | 0.50, 0.94 | 28x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_1_canopy` |
| `prop_ruins_tree_wallPine_1_shadow` | 40x13 | 0.33, 0.23 | 40x13 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_1_shadow` |
| `prop_ruins_tree_wallPine_2_canopy` | 32x55 | 0.50, 0.95 | 32x55 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_wallPine_2_canopy` |
| `prop_ruins_tree_wallPine_2_shadow` | 46x14 | 0.33, 0.21 | 46x14 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_wallPine_2_shadow` |
| `prop_ruins_wall_0` | 24x16 | 0.04, 0.88 | 24x16 | biome-free id: `prop_wall_0` |
| `prop_ruins_wall_1` | 32x19 | 0.03, 0.89 | 32x19 | biome-free id: `prop_wall_1` |
| `prop_ruins_wall_2` | 20x13 | 0.05, 0.85 | 20x13 | biome-free id: `prop_wall_2` |
| `small_ruins_164` | 15x16 | 0.47, 0.94 | 15x16 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_169` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_184` | 13x11 | 0.46, 0.91 | 13x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_189` | 13x14 | 0.46, 0.93 | 13x14 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_204` | 15x17 | 0.47, 0.94 | 15x17 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_209` | 11x12 | 0.45, 0.92 | 11x12 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_ruins_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_ruins_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `tile_ruins_c` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'c', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.05% of the map |
| `tile_ruins_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 21.89% of the map |
| `tile_ruins_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 53.67% of the map |
| `tile_ruins_m` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'm', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.08% of the map |
| `tile_ruins_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 2.48% of the map |
| `tile_ruins_s` | 64x64 | 0.00, 0.00 | 64x64 | biome group 's', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 17.97% of the map |
| `tile_ruins_v` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'v', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.33% of the map |
| `tile_ruins_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.53% of the map |


### map_sky (118 ids)

Map of sky: tiling ground textures (tile_*) and props. Props: foot anchor.

Template: `templates/map_sky.png` (1x), `templates/map_sky.4x.png` (4x nearest guide), `templates/map_sky.json`, preview `templates/map_sky.preview.png`, map layout `templates/map_sky.layout.png`.


Animations (ids `<base>_0..n`, fps): `prop_sky_camp_flame` 9 fps (campfire flames)


| id | size | pivot | tsize | notes |
|---|---|---|---|---|
| `prop_sky_bush_0` | 18x15 | 0.50, 0.80 | 18x15 | biome-free id: `prop_bush_0` |
| `prop_sky_bush_1` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_1` |
| `prop_sky_bush_2` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_2` |
| `prop_sky_bush_3` | 25x19 | 0.48, 0.84 | 25x19 | biome-free id: `prop_bush_3` |
| `prop_sky_bush_4` | 21x17 | 0.48, 0.82 | 21x17 | biome-free id: `prop_bush_4` |
| `prop_sky_bush_5` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_5` |
| `prop_sky_bush_6` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_6` |
| `prop_sky_bush_7` | 23x18 | 0.48, 0.83 | 23x18 | biome-free id: `prop_bush_7` |
| `prop_sky_bush_8` | 27x21 | 0.48, 0.86 | 27x21 | biome-free id: `prop_bush_8` |
| `prop_sky_camp_banner_0` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_0` |
| `prop_sky_camp_banner_1` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_1` |
| `prop_sky_camp_banner_2` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_2` |
| `prop_sky_camp_banner_3` | 16x26 | 0.12, 0.96 | 16x26 | biome-free id: `prop_camp_banner_3` |
| `prop_sky_camp_barrel` | 10x12 | 0.50, 0.92 | 10x12 | biome-free id: `prop_camp_barrel` |
| `prop_sky_camp_crate` | 11x12 | 0.45, 0.92 | 11x12 | biome-free id: `prop_camp_crate` |
| `prop_sky_camp_fire` | 18x9 | 0.50, 0.67 | 18x9 | biome-free id: `prop_camp_fire` |
| `prop_sky_camp_flame_0` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_0` |
| `prop_sky_camp_flame_1` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_1` |
| `prop_sky_camp_flame_2` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_2` |
| `prop_sky_camp_flame_3` | 9x12 | 0.44, 1.00 | 9x12 | biome-free id: `prop_camp_flame_3` |
| `prop_sky_camp_tent` | 32x26 | 0.44, 0.88 | 32x26 | biome-free id: `prop_camp_tent` |
| `prop_sky_fence_0` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_0` |
| `prop_sky_fence_1` | 28x13 | 0.04, 0.85 | 28x13 | biome-free id: `prop_fence_1` |
| `prop_sky_fence_2` | 22x13 | 0.05, 0.85 | 22x13 | biome-free id: `prop_fence_2` |
| `prop_sky_log_0` | 24x14 | 0.08, 0.79 | 24x14 | biome-free id: `prop_log_0` |
| `prop_sky_log_2` | 40x14 | 0.05, 0.79 | 40x14 | biome-free id: `prop_log_2` |
| `prop_sky_misc_14x27_31ec98` | 14x27 | 0.21, 0.96 | 14x27 | biome-free id: `prop_misc_14x27_31ec98` |
| `prop_sky_misc_22x52_4b1aab` | 22x52 | 0.50, 0.94 | 22x52 | biome-free id: `prop_misc_22x52_4b1aab` |
| `prop_sky_mrock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_mrock_0` |
| `prop_sky_mrock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_mrock_1` |
| `prop_sky_mrock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_mrock_2` |
| `prop_sky_mrock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_mrock_3` |
| `prop_sky_mrock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_mrock_4` |
| `prop_sky_mrock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_mrock_5` |
| `prop_sky_pillar_0` | 11x22 | 0.45, 0.91 | 11x22 | biome-free id: `prop_pillar_0` |
| `prop_sky_pillar_1` | 12x28 | 0.50, 0.93 | 12x28 | biome-free id: `prop_pillar_1` |
| `prop_sky_pillar_2` | 13x33 | 0.46, 0.94 | 13x33 | biome-free id: `prop_pillar_2` |
| `prop_sky_pillar_3` | 11x17 | 0.45, 0.88 | 11x17 | biome-free id: `prop_pillar_3` |
| `prop_sky_rock_0` | 12x10 | 0.50, 0.70 | 12x10 | biome-free id: `prop_rock_0` |
| `prop_sky_rock_1` | 14x11 | 0.50, 0.73 | 14x11 | biome-free id: `prop_rock_1` |
| `prop_sky_rock_2` | 17x13 | 0.47, 0.77 | 17x13 | biome-free id: `prop_rock_2` |
| `prop_sky_rock_3` | 21x16 | 0.48, 0.81 | 21x16 | biome-free id: `prop_rock_3` |
| `prop_sky_rock_4` | 26x19 | 0.50, 0.84 | 26x19 | biome-free id: `prop_rock_4` |
| `prop_sky_rock_5` | 31x22 | 0.48, 0.86 | 31x22 | biome-free id: `prop_rock_5` |
| `prop_sky_shroom_0` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_0` |
| `prop_sky_shroom_1` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_1` |
| `prop_sky_shroom_2` | 14x14 | 0.50, 0.86 | 14x14 | biome-free id: `prop_shroom_2` |
| `prop_sky_shroom_3` | 10x12 | 0.50, 0.83 | 10x12 | biome-free id: `prop_shroom_3` |
| `prop_sky_shroom_4` | 12x13 | 0.50, 0.85 | 12x13 | biome-free id: `prop_shroom_4` |
| `prop_sky_stump_0` | 14x14 | 0.50, 0.79 | 14x14 | biome-free id: `prop_stump_0` |
| `prop_sky_stump_1` | 16x13 | 0.50, 0.77 | 16x13 | biome-free id: `prop_stump_1` |
| `prop_sky_stump_2` | 19x16 | 0.47, 0.81 | 19x16 | biome-free id: `prop_stump_2` |
| `prop_sky_tree_birch_0_canopy` | 37x27 | 0.41, 1.48 | 37x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_0_canopy` |
| `prop_sky_tree_birch_0_shadow` | 30x19 | 0.13, 0.21 | 30x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_0_shadow` |
| `prop_sky_tree_birch_0_trunk` | 10x21 | 0.30, 0.95 | 10x21 | trunk; biome-free id: `prop_tree_birch_0_trunk` |
| `prop_sky_tree_birch_1_canopy` | 41x30 | 0.41, 1.47 | 41x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_1_canopy` |
| `prop_sky_tree_birch_1_shadow` | 33x22 | 0.12, 0.23 | 33x22 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_1_shadow` |
| `prop_sky_tree_birch_1_trunk` | 10x23 | 0.30, 0.96 | 10x23 | trunk; biome-free id: `prop_tree_birch_1_trunk` |
| `prop_sky_tree_birch_2_canopy` | 47x34 | 0.40, 1.41 | 47x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_birch_2_canopy` |
| `prop_sky_tree_birch_2_shadow` | 37x24 | 0.14, 0.25 | 37x24 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_birch_2_shadow` |
| `prop_sky_tree_birch_2_trunk` | 11x24 | 0.36, 0.96 | 11x24 | trunk; biome-free id: `prop_tree_birch_2_trunk` |
| `prop_sky_tree_blossom_0_canopy` | 45x30 | 0.40, 1.33 | 45x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_0_canopy` |
| `prop_sky_tree_blossom_0_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_0_shadow` |
| `prop_sky_tree_blossom_0_trunk` | 11x19 | 0.36, 0.95 | 11x19 | trunk; biome-free id: `prop_tree_blossom_0_trunk` |
| `prop_sky_tree_blossom_1_canopy` | 52x35 | 0.42, 1.31 | 52x35 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_blossom_1_canopy` |
| `prop_sky_tree_blossom_1_shadow` | 41x26 | 0.20, 0.27 | 41x26 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_blossom_1_shadow` |
| `prop_sky_tree_blossom_1_trunk` | 11x22 | 0.36, 0.95 | 11x22 | trunk; biome-free id: `prop_tree_blossom_1_trunk` |
| `prop_sky_tree_oak_0_canopy` | 39x27 | 0.41, 1.33 | 39x27 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_0_canopy` |
| `prop_sky_tree_oak_0_shadow` | 31x20 | 0.19, 0.25 | 31x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_0_shadow` |
| `prop_sky_tree_oak_0_trunk` | 10x17 | 0.30, 0.94 | 10x17 | trunk; biome-free id: `prop_tree_oak_0_trunk` |
| `prop_sky_tree_oak_1_canopy` | 45x30 | 0.40, 1.33 | 45x30 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_1_canopy` |
| `prop_sky_tree_oak_1_shadow` | 36x23 | 0.19, 0.26 | 36x23 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_1_shadow` |
| `prop_sky_tree_oak_1_trunk` | 11x19 | 0.36, 0.95 | 11x19 | trunk; biome-free id: `prop_tree_oak_1_trunk` |
| `prop_sky_tree_oak_2_canopy` | 49x33 | 0.41, 1.30 | 49x33 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_2_canopy` |
| `prop_sky_tree_oak_2_shadow` | 39x25 | 0.21, 0.28 | 39x25 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_2_shadow` |
| `prop_sky_tree_oak_2_trunk` | 11x20 | 0.36, 0.95 | 11x20 | trunk; biome-free id: `prop_tree_oak_2_trunk` |
| `prop_sky_tree_oak_3_canopy` | 54x37 | 0.43, 1.30 | 54x37 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_3_canopy` |
| `prop_sky_tree_oak_3_shadow` | 44x28 | 0.20, 0.29 | 44x28 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_3_shadow` |
| `prop_sky_tree_oak_3_trunk` | 11x22 | 0.36, 0.95 | 11x22 | trunk; biome-free id: `prop_tree_oak_3_trunk` |
| `prop_sky_tree_oak_4_canopy` | 62x42 | 0.42, 1.29 | 62x42 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_4_canopy` |
| `prop_sky_tree_oak_4_shadow` | 50x32 | 0.22, 0.28 | 50x32 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_4_shadow` |
| `prop_sky_tree_oak_4_trunk` | 12x25 | 0.33, 0.96 | 12x25 | trunk; biome-free id: `prop_tree_oak_4_trunk` |
| `prop_sky_tree_oak_5_canopy` | 69x47 | 0.43, 1.28 | 69x47 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_oak_5_canopy` |
| `prop_sky_tree_oak_5_shadow` | 56x35 | 0.21, 0.29 | 56x35 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_oak_5_shadow` |
| `prop_sky_tree_oak_5_trunk` | 12x27 | 0.33, 0.96 | 12x27 | trunk; biome-free id: `prop_tree_oak_5_trunk` |
| `prop_sky_tree_pine_0_canopy` | 29x28 | 0.34, 1.07 | 29x28 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_0_canopy` |
| `prop_sky_tree_pine_0_shadow` | 25x15 | 0.36, 0.40 | 25x15 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_0_shadow` |
| `prop_sky_tree_pine_0_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_0_trunk` |
| `prop_sky_tree_pine_1_canopy` | 33x34 | 0.36, 1.06 | 33x34 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_1_canopy` |
| `prop_sky_tree_pine_1_shadow` | 29x17 | 0.34, 0.41 | 29x17 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_1_shadow` |
| `prop_sky_tree_pine_1_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_1_trunk` |
| `prop_sky_tree_pine_2_canopy` | 38x40 | 0.37, 1.05 | 38x40 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_2_canopy` |
| `prop_sky_tree_pine_2_shadow` | 33x19 | 0.36, 0.42 | 33x19 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_2_shadow` |
| `prop_sky_tree_pine_2_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_2_trunk` |
| `prop_sky_tree_pine_3_canopy` | 41x46 | 0.37, 1.04 | 41x46 | canopy (sways; a see-through copy is drawn when something stands behind); biome-free id: `prop_tree_pine_3_canopy` |
| `prop_sky_tree_pine_3_shadow` | 37x20 | 0.35, 0.40 | 37x20 | shadow (optional; drawn in the shadow pass); biome-free id: `prop_tree_pine_3_shadow` |
| `prop_sky_tree_pine_3_trunk` | 7x8 | 0.43, 0.88 | 7x8 | trunk; biome-free id: `prop_tree_pine_3_trunk` |
| `prop_sky_wall_0` | 24x15 | 0.04, 0.87 | 24x15 | biome-free id: `prop_wall_0` |
| `prop_sky_wall_1` | 32x18 | 0.03, 0.89 | 32x18 | biome-free id: `prop_wall_1` |
| `prop_sky_wall_2` | 20x12 | 0.05, 0.83 | 20x12 | biome-free id: `prop_wall_2` |
| `small_sky_194` | 11x14 | 0.45, 0.93 | 11x14 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_sky_199` | 15x12 | 0.47, 0.92 | 15x12 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `small_sky_21` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_28` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_35` | 15x8 | 0.47, 0.88 | 15x8 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_42` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_49` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_56` | 15x11 | 0.47, 0.91 | 15x11 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_63` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_70` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_77` | 15x13 | 0.47, 0.92 | 15x13 | grass/flower; the code leans it in the wind with 7 pre-leaned frames, art is drawn upright |
| `small_sky_99` | 11x11 | 0.45, 0.91 | 11x11 | grass/flower; the code leans it in the wind with 5 pre-leaned frames, art is drawn upright |
| `tile_sky_ck` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'ck', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.8% of the map |
| `tile_sky_edge` | 64x64 | 0.00, 0.00 | 64x64 | edge texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0% of the map |
| `tile_sky_ground` | 64x64 | 0.00, 0.00 | 64x64 | ground texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 74.04% of the map |
| `tile_sky_path` | 64x64 | 0.00, 0.00 | 64x64 | path texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 1.91% of the map |
| `tile_sky_so` | 64x64 | 0.00, 0.00 | 64x64 | biome group 'so', tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0.26% of the map |
| `tile_sky_water` | 64x64 | 0.00, 0.00 | 64x64 | water texture, tiles seamlessly every 64 world px (any size works: the period is the frame size / scale); 0% of the map |


Total: 1602 ids.
