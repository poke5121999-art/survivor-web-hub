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
