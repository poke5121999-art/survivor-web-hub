// Feedback registry (Addendum 19, docs/design/FEEDBACK.md): every player action answers with sound, visual, camera and
// UI feedback, looked up here by action id; every block falls in a material family whose recipes say how it sounds and
// breaks. tests/feedback.test.mjs fails when an action or a block family lacks a sound or a visual.
//
// Sound recipes are data for client/feel-audio.js (procedural WebAudio; nothing is a file). Layer kinds:
//   n: noise band  { f centre Hz, q, d seconds, g dB, hp?, lp? }
//   t: tone        { f Hz, f2? slide-to Hz, d, g, wave? }
//   m: modal ring  { fs: [Hz...], ds: [decay s...], g }      (metal, glass, ore bell)
//   s: sub thump   { f, d, g }
//   x: scatter     { n: [min, max], over: seconds, layer: <one of the above> }   (debris raining down)
// Every play adds pitch ±PITCH and gain ±GAIN_DB at random, and picks one of VARIANTS fixed detunes, so no two hits
// are the same sample (GF §1.3: 3+ variations, small randomisation).
import { BLOCKS } from '../blocks.js?v=20261223a';

export const VARIANTS = [1, 0.955, 1.045, 0.985];
export const PITCH = 0.05, GAIN_DB = 1.5;
export const VOICES = 24;   // voice limit; lowest priority / oldest voice is dropped first

// trim: dB so every family's break peaks near -6 dBFS (measured with tools/feel-capture.mjs; render audit #23: wood and
// metal were near inaudible, sand 11 dB louder than stone)
// weight: W0 feather … W4 boss (camera and hit-stop scale with it)
export const FAMILIES = {
  soil: {
    trim: 8, w: 1, color: null,
    place: [{ k: 'n', f: 300, q: 0.7, d: 0.07, g: 0, lp: 1200 }, { k: 's', f: 90, d: 0.06, g: -6 }],
    hit: [{ k: 'n', f: 260, q: 0.7, d: 0.045, g: -6 }],
    break: [{ k: 'n', f: 350, q: 0.7, d: 0.14, g: 0 }, { k: 'x', n: [2, 3], over: 0.12, layer: { k: 'n', f: 900, q: 1, d: 0.03, g: -8 } }],
    hitParts: { n: 2, v: 1.6, life: 0.5, grav: 1.2, shape: 'chip' }, breakParts: { n: 14, v: 2.4, life: 0.7, dust: 3, bounce: 0.25 }, squash: 0.04, placeDust: 4,
  },
  sand: {
    trim: 2, w: 1,
    place: [{ k: 'n', f: 1800, q: 0.6, d: 0.11, g: -2, hp: 800 }],
    hit: [{ k: 'n', f: 2200, q: 0.7, d: 0.05, g: -6 }],
    break: [{ k: 'n', f: 1600, q: 0.6, d: 0.22, g: -1 }, { k: 'x', n: [6, 10], over: 0.2, layer: { k: 'n', f: 3000, q: 1, d: 0.008, g: -10 } }],
    hitParts: { n: 3, v: 2.2, life: 0.4, grav: 1, shape: 'grain' }, breakParts: { n: 16, v: 2.2, life: 0.7, dust: 4, bounce: 0.1 }, squash: 0.05, placeDust: 5,
  },
  snow: {
    trim: 3, w: 0,
    place: [{ k: 'n', f: 1200, q: 0.5, d: 0.09, g: -3, lp: 3000 }],
    hit: [{ k: 'n', f: 1500, q: 0.5, d: 0.06, g: -7, lp: 2500 }],
    break: [{ k: 'n', f: 1000, q: 0.5, d: 0.2, g: -2 }, { k: 'n', f: 5000, q: 1.5, d: 0.03, g: -12 }],
    hitParts: { n: 3, v: 1.2, life: 0.8, grav: 0.5, shape: 'grain' }, breakParts: { n: 12, v: 1.8, life: 0.9, dust: 4, bounce: 0.1 }, squash: 0.04, placeDust: 4,
  },
  stone: {
    trim: -6, w: 3,
    place: [{ k: 't', f: 130, f2: 90, d: 0.08, g: -2 }, { k: 'n', f: 2500, q: 1.2, d: 0.025, g: -4 }],
    hit: [{ k: 'n', f: 3000, q: 1.4, d: 0.03, g: -5 }, { k: 't', f: 180, d: 0.04, g: -8 }],
    break: [{ k: 'n', f: 2000, q: 0.9, d: 0.09, g: 0 }, { k: 'x', n: [3, 5], over: 0.16, layer: { k: 'n', f: 4000, q: 2, d: 0.02, g: -9 } }, { k: 's', f: 70, d: 0.12, g: -4 }],
    hitParts: { n: 3, v: 3, life: 0.5, grav: 1.2, shape: 'shard' }, breakParts: { n: 14, v: 3.5, life: 0.9, dust: 3, bounce: 0.35 }, squash: 0.02, placeDust: 4,
  },
  ore: {
    trim: -7, w: 3,
    place: [{ k: 't', f: 130, f2: 90, d: 0.08, g: -2 }, { k: 'n', f: 2500, q: 1.2, d: 0.025, g: -4 }, { k: 'm', fs: [2100, 3400], ds: [0.14, 0.1], g: -14 }],
    hit: [{ k: 'n', f: 3000, q: 1.4, d: 0.03, g: -5 }, { k: 't', f: 180, d: 0.04, g: -8 }, { k: 't', f: 2800, d: 0.06, g: -12 }],
    break: [{ k: 'n', f: 2000, q: 0.9, d: 0.09, g: 0 }, { k: 'x', n: [3, 5], over: 0.16, layer: { k: 'n', f: 4000, q: 2, d: 0.02, g: -9 } }, { k: 's', f: 70, d: 0.12, g: -4 }, { k: 'm', fs: [1900, 3100, 4700], ds: [0.25, 0.18, 0.12], g: -10 }],
    hitParts: { n: 3, v: 3, life: 0.5, grav: 1.2, shape: 'shard', sparkle: 1 }, breakParts: { n: 14, v: 3.5, life: 0.9, dust: 3, bounce: 0.35, sparkle: 4 }, squash: 0.02, placeDust: 4,
  },
  wood: {
    trim: -1, w: 2,
    place: [{ k: 't', f: 260, d: 0.09, g: -2 }, { k: 't', f: 520, d: 0.05, g: -10 }, { k: 'n', f: 1000, q: 1, d: 0.02, g: -6 }],
    hit: [{ k: 't', f: 330, d: 0.05, g: -6 }, { k: 'n', f: 900, q: 1, d: 0.015, g: -8 }],
    break: [{ k: 'n', f: 700, q: 1.2, d: 0.08, g: -1 }, { k: 'x', n: [2, 4], over: 0.14, layer: { k: 't', f: 650, d: 0.03, g: -8 } }, { k: 'n', f: 2000, q: 2, d: 0.025, g: -8 }],
    hitParts: { n: 3, v: 2, life: 0.6, grav: 1, shape: 'splinter' }, breakParts: { n: 12, v: 2.6, life: 1, dust: 2, bounce: 0.3 }, squash: 0.03, placeDust: 3,
  },
  leaves: {
    trim: 1, w: 0,
    place: [{ k: 'n', f: 4000, q: 0.5, d: 0.06, g: -6, hp: 2000 }],
    hit: [{ k: 'n', f: 5000, q: 0.5, d: 0.03, g: -9 }],
    break: [{ k: 'n', f: 4000, q: 0.5, d: 0.12, g: -4 }, { k: 'n', f: 6000, q: 1, d: 0.04, g: -10 }],
    hitParts: { n: 4, v: 1, life: 0.9, grav: 0.3, shape: 'leaf' }, breakParts: { n: 12, v: 1.6, life: 1.2, dust: 0, bounce: 0 }, squash: 0, placeDust: 3,
  },
  cloth: {
    trim: 1, w: 0,
    place: [{ k: 'n', f: 900, q: 0.4, d: 0.08, g: -4, lp: 1500 }],
    hit: [{ k: 'n', f: 1100, q: 0.4, d: 0.04, g: -9 }],
    break: [{ k: 'n', f: 800, q: 0.4, d: 0.15, g: -3 }, { k: 'n', f: 3000, q: 0.6, d: 0.05, g: -9 }],
    hitParts: { n: 2, v: 1.2, life: 0.7, grav: 0.5, shape: 'fibre' }, breakParts: { n: 10, v: 1.6, life: 1, dust: 1, bounce: 0.05 }, squash: 0.06, placeDust: 3,
  },
  ceramic: {
    trim: -1, w: 2,
    place: [{ k: 't', f: 900, d: 0.07, g: -4 }, { k: 't', f: 1350, d: 0.05, g: -8 }, { k: 'n', f: 4000, q: 1.5, d: 0.015, g: -8 }],
    hit: [{ k: 't', f: 1100, d: 0.04, g: -8 }],
    break: [{ k: 'x', n: [4, 6], over: 0.2, layer: { k: 't', f: 1800, d: 0.025, g: -6 } }, { k: 'n', f: 3000, q: 1, d: 0.06, g: -5 }],
    hitParts: { n: 2, v: 2.4, life: 0.5, grav: 1.2, shape: 'shard' }, breakParts: { n: 12, v: 3, life: 0.9, dust: 1, bounce: 0.45 }, squash: 0.02, placeDust: 3,
  },
  glass: {
    trim: -1, w: 2,
    place: [{ k: 't', f: 2400, d: 0.1, g: -6 }, { k: 'n', f: 6000, q: 2, d: 0.02, g: -9 }],
    hit: [{ k: 't', f: 3200, d: 0.08, g: -9 }],
    break: [{ k: 'n', f: 6000, q: 1, d: 0.1, g: -3 }, { k: 'x', n: [8, 12], over: 0.3, layer: { k: 't', f: 5000, d: 0.03, g: -10 } }],
    hitParts: { n: 2, v: 2.2, life: 0.6, grav: 1, shape: 'shard', clear: 1 }, breakParts: { n: 16, v: 3, life: 1.2, dust: 0, bounce: 0.45, clear: 1 }, squash: 0, placeDust: 2,
  },
  metal: {
    trim: -10, w: 3,
    place: [{ k: 'm', fs: [560, 1546, 3024], ds: [0.32, 0.14, 0.07], g: -4 }, { k: 'n', f: 5000, q: 2, d: 0.01, g: -6 }],
    hit: [{ k: 'm', fs: [616, 1700, 3326], ds: [0.18, 0.08, 0.04], g: -8 }],
    break: [{ k: 'm', fs: [560, 1546, 3024], ds: [0.45, 0.2, 0.1], g: -2 }, { k: 'n', f: 3000, q: 1.5, d: 0.06, g: -5 }, { k: 's', f: 80, d: 0.1, g: -6 }],
    hitParts: { n: 3, v: 5, life: 0.25, grav: 0.6, shape: 'spark' }, breakParts: { n: 10, v: 3, life: 1, dust: 0, bounce: 0.4, sparks: 8 }, squash: 0.015, placeDust: 2,
  },
  machine: {
    trim: -7, w: 3,
    place: [{ k: 'm', fs: [260, 718, 1404], ds: [0.3, 0.12, 0.06], g: -4 }, { k: 't', f: 60, d: 0.12, g: -4 }, { k: 'n', f: 800, q: 1, d: 0.04, g: -8 }],
    hit: [{ k: 't', f: 120, d: 0.05, g: -6 }, { k: 'n', f: 2000, q: 1.4, d: 0.02, g: -8 }],
    break: [{ k: 'm', fs: [260, 718, 1404], ds: [0.45, 0.2, 0.1], g: -3 }, { k: 'x', n: [3, 3], over: 0.15, layer: { k: 't', f: 3000, d: 0.02, g: -10 } }, { k: 'n', f: 6000, q: 0.8, d: 0.2, g: -14 }],
    hitParts: { n: 3, v: 4, life: 0.3, grav: 0.7, shape: 'spark' }, breakParts: { n: 12, v: 3, life: 1, dust: 2, bounce: 0.4, sparks: 10 }, squash: 0.015, placeDust: 4,
  },
  liquid: {
    trim: 2, w: 1,
    place: [{ k: 'n', f: 1200, q: 0.6, d: 0.25, g: -3, lp: 3000 }, { k: 't', f: 180, f2: 110, d: 0.08, g: -8 }],
    hit: [{ k: 'n', f: 900, q: 0.5, d: 0.08, g: -10 }],
    break: [{ k: 'n', f: 1200, q: 0.6, d: 0.25, g: -3 }],
    hitParts: { n: 4, v: 1.5, life: 0.6, grav: 1, shape: 'drop' }, breakParts: { n: 16, v: 2, life: 0.6, dust: 0, bounce: 0 }, squash: 0, placeDust: 0,
  },
  unbreakable: {
    trim: 2, w: 3,
    place: [{ k: 't', f: 900, d: 0.025, g: -9 }],
    hit: [{ k: 't', f: 900, d: 0.025, g: -9 }, { k: 'n', f: 5000, q: 3, d: 0.012, g: -10 }],
    break: [{ k: 't', f: 900, d: 0.025, g: -9 }],
    hitParts: { n: 3, v: 3, life: 0.25, grav: 0.6, shape: 'spark' }, breakParts: { n: 0, v: 0, life: 0, dust: 0, bounce: 0 }, squash: 0, placeDust: 0,
  },
};

// block → family, by id (FEEDBACK §2). Explicit lists first; anything unmatched is reported by the test, not hidden
const RULES = [
  ['liquid', /^(water|lava)$/],
  ['unbreakable', /^(bedrock|da_dan_duong)$/],
  ['ore', /^ore_/],
  ['glass', /^glass/],
  ['machine', /^(gearbox|clutch|waterwheel|windmill|steam_engine|boiler|combustion_engine|belt|arm|crusher|press|mixer|smelter|funnel|splitter|depot|oil_well|refinery|washer|blueprint_table)(_|$)/],
  ['metal', /^(bogey|train_controls|loader|signal|coupler|barometer|iron_block|steel_block|steel_plate_block|brass|gold_trim|anvil|bell|gear_|shaft|spoke|cog|tool_wall|copper_block|rail_|mine_cart)/],
  ['cloth', /^(thatch|rug_|cushion|curtain|banner|sail|xt_awning|xt_carpet)/],
  ['ceramic', /^(roof_tile|jade_tile|xt_terracotta|xt_turquoise|xt_jar|pot|teaset|lantern|hanging_lamp|floor_lamp|xt_lamp)/],
  ['leaves', /(leaves|tallgrass|fern|drybush|flower|rice|sapling|^bamboo$|glowshroom|bonsai|wheat|crop|reed|vine|cactus|xt_palm|xt_date)/],
  ['snow', /^(snow|ice|xt_salt)/],
  ['sand', /^(sand|redsand|gravel|xt_sand$)/],
  ['soil', /^(dirt|grass|path|farmland|clay|mossy_dirt|mud|xt_dust)/],
  ['wood', /(^station$|^schedule$|^torch|goods_shelf|log|planks|bamboo|fence|post|lacquer|table|chair|bench|bookshelf|wardrobe|barrel|crate|chest|bed|counter|crafting|door|ladder|trapdoor|altar|drum|xt_wood|xt_beam|xt_shutter|xt_lattice|stairs_wood|wood)/],
  ['stone', /(stone|cobble|rock|slate|limestone|granite|basalt|brick|xt_|furnace|hearth|concrete|mossy|^ancient)/],
];
export function familyOfName(name) { for (const [f, re] of RULES) if (re.test(name)) return f; return null; }
export const FAMILY_OF = BLOCKS.map(b => (b ? familyOfName(b.id) || 'stone' : null));
export const familyOf = id => FAMILY_OF[id] || 'stone';
export const UNMATCHED = BLOCKS.map((b, i) => (b && i > 0 && !familyOfName(b.id) ? b.id : null)).filter(Boolean);

// action registry (FEEDBACK §3). sound: a family slot ('place'|'hit'|'break') or a named sound of client/audio.js;
// visual: what client/feel.js or fx.js draws; camera: shake (0..1 trauma), hitStop seconds, kick; ui; arm.
export const ACTIONS = {
  'block.place.preview': { sound: null, visual: 'ghost', camera: null, ui: null, arm: null, why: 'silent by design: the ghost is continuous' },
  'block.place':        { sound: 'family.place', visual: 'squash+dust', camera: { shake: 0.04 }, ui: null, arm: 'push' },
  'block.place.fail':   { sound: 'deny', visual: 'ghost.red', camera: null, ui: 'toast', arm: null },
  'block.mine.start':   { sound: 'family.hit', visual: 'chips', camera: null, ui: 'progress', arm: 'swing' },
  'block.mine.hit':     { sound: 'family.hit+rise', visual: 'chips', camera: { shake: 0.02 }, ui: 'progress', arm: 'swing' },
  'block.crack':        { sound: 'family.hit', visual: 'crack.stage', camera: null, ui: 'progress', arm: null },
  'block.mine.cancel':  { sound: null, visual: 'crack.fade', camera: null, ui: 'progress.out', arm: 'relax', why: 'silent by design: letting go' },
  'block.break':        { sound: 'family.break', visual: 'chunks+dust', camera: { shake: 0.12 }, ui: null, arm: 'follow' },
  'block.break.hard':   { sound: 'family.break', visual: 'chunks+dust+flash', camera: { shake: 0.2, hitStop: 0.045 }, ui: null, arm: 'follow' },
  'block.mine.unbreakable': { sound: 'family.hit', visual: 'sparks', camera: { shake: 0.04 }, ui: 'lock', arm: 'recoil' },
};
export const HARD_W = 3;

// sounds of the non-block actions (render audit blocker 5: hits, kills, hurt, death, eating, pickups, crafting were
// silent). Same layer format as the families.
export const SOUNDS = {
  'mob.hit':      [{ k: 'n', f: 1400, q: 1.1, d: 0.05, g: -3 }, { k: 's', f: 85, d: 0.09, g: -2 }, { k: 't', f: 240, f2: 150, d: 0.06, g: -9 }],
  'boss.hit':     [{ k: 's', f: 48, d: 0.22, g: 0 }, { k: 'n', f: 900, q: 0.8, d: 0.12, g: -3 }, { k: 'm', fs: [196, 293, 587], ds: [0.5, 0.4, 0.25], g: -8 }],
  'mob.hit.crit': [{ k: 'n', f: 1900, q: 1.3, d: 0.06, g: -4 }, { k: 's', f: 70, d: 0.12, g: -3 }, { k: 'm', fs: [880, 2210], ds: [0.18, 0.1], g: -12 }],
  'mob.kill':     [{ k: 's', f: 60, d: 0.18, g: -1 }, { k: 'n', f: 600, q: 0.7, d: 0.22, g: -6 }, { k: 'x', n: [3, 4], over: 0.18, layer: { k: 'n', f: 2200, q: 1, d: 0.03, g: -12 } }],
  'player.hurt':  [{ k: 's', f: 55, d: 0.16, g: 0 }, { k: 'n', f: 500, q: 0.8, d: 0.08, g: -6 }, { k: 't', f: 180, f2: 120, d: 0.1, g: -10, wave: 'sawtooth' }],
  'player.death': [{ k: 't', f: 220, f2: 70, d: 0.9, g: -6, wave: 'sawtooth' }, { k: 's', f: 45, d: 0.5, g: -3 }, { k: 'n', f: 300, q: 0.5, d: 0.7, g: -12 }],
  'player.respawn': [{ k: 'm', fs: [523, 659, 784, 1047], ds: [0.9, 0.8, 0.7, 0.6], g: -8 }, { k: 'n', f: 5000, q: 0.6, d: 0.5, g: -20 }],
  'item.eat':     [{ k: 'x', n: [3, 3], over: 0.3, layer: { k: 'n', f: 1600, q: 1.2, d: 0.05, g: -6 } }, { k: 't', f: 300, d: 0.05, g: -14 }],
  'item.pickup':  [{ k: 't', f: 880, f2: 1320, d: 0.07, g: -9 }, { k: 'n', f: 6000, q: 1, d: 0.02, g: -16 }],
  'item.pickup.rare': [{ k: 'm', fs: [988, 1318, 1976], ds: [0.5, 0.4, 0.3], g: -8 }, { k: 't', f: 660, f2: 1320, d: 0.12, g: -12 }],
  'craft.done':   [{ k: 't', f: 330, d: 0.06, g: -8 }, { k: 'n', f: 1200, q: 1, d: 0.04, g: -10 }, { k: 'm', fs: [660, 990], ds: [0.25, 0.18], g: -14 }],
  'ui.open':      [{ k: 'n', f: 700, q: 1.4, d: 0.12, g: -12 }, { k: 't', f: 200, f2: 160, d: 0.1, g: -16 }],
  'ui.hotbar':    [{ k: 't', f: 1800, d: 0.02, g: -18 }],
  'player.teleport': [{ k: 'n', f: 2000, q: 0.5, d: 0.5, g: -8 }, { k: 't', f: 300, f2: 1200, d: 0.45, g: -12 }],
  'player.jump':  [{ k: 'n', f: 900, q: 0.6, d: 0.04, g: -20 }],
  'water.splash': [{ k: 'n', f: 800, q: 0.6, d: 0.4, g: -3, lp: 3200 }, { k: 's', f: 80, d: 0.25, g: -4 }, { k: 'x', n: [5, 8], over: 0.35, layer: { k: 'n', f: 2600, q: 2, d: 0.05, g: -11 } }],
};
// dB per sound so each one peaks near -8 dBFS on its own (coordinator review of 20261212h: crit clipped at 0 dBFS,
// jump was -31 dB); tools/feel-capture.mjs prints the measured peaks
export const SOUND_TRIM = { 'mob.hit': -4, 'mob.hit.crit': -6, 'mob.kill': -5, 'player.hurt': -4, 'player.death': -6.5, 'player.respawn': -3, 'item.eat': 6, 'item.pickup': 3.5, 'item.pickup.rare': -3.5, 'craft.done': -1, 'ui.open': 9, 'ui.hotbar': 10, 'player.teleport': 0.5, 'player.jump': 21, 'water.splash': -4, 'boss.hit': -7 };
// level hierarchy on top of the normalised trims (coordinator review of 20261212i: every action peaked at -8 dB, so a death
// sounded like a hotbar click). dB added after the trim: big moments stand 4 dB above routine, UI sits 8 dB under it.
export const SOUND_TIER = { big: 3, routine: -1, ui: -9 };
export const TIER_OF = { 'player.death': 'big', 'boss.hit': 'big', 'item.pickup.rare': 'big', 'mob.hit.crit': 'big', 'player.respawn': 'big', 'ui.open': 'ui', 'ui.hotbar': 'ui', 'player.jump': 'ui' };
export const soundGainDb = id => (SOUND_TRIM[id] || 0) + SOUND_TIER[TIER_OF[id] || 'routine'];
Object.assign(ACTIONS, {
  'mob.hit':      { sound: 'mob.hit', visual: 'sparks+knockback', camera: { shake: 0.08 }, ui: 'damage number', arm: 'swing' },
  'mob.hit.crit': { sound: 'mob.hit.crit', visual: 'sparks+flash', camera: { shake: 0.14, hitStop: 0.06 }, ui: 'damage number (gold)', arm: 'swing' },
  'boss.hit':     { sound: 'boss.hit', visual: 'sparks+flash', camera: { shake: 0.18, hitStop: 0.07 }, ui: 'boss bar', arm: 'swing' },
  'mob.kill':     { sound: 'mob.kill', visual: 'poof', camera: { shake: 0.12 }, ui: 'xp', arm: null },
  'player.hurt':  { sound: 'player.hurt', visual: 'red flash', camera: { shake: 0.3 }, ui: 'hp bar', arm: null },
  'player.death': { sound: 'player.death', visual: 'death screen', camera: null, ui: 'death screen', arm: null },
  'player.respawn': { sound: 'player.respawn', visual: 'fade in', camera: null, ui: 'toast', arm: null },
  'item.eat':     { sound: 'item.eat', visual: 'crumbs', camera: null, ui: 'hunger bar', arm: 'eat' },
  'item.pickup.rare': { sound: 'item.pickup.rare', visual: 'drop flies in + glint', camera: null, ui: 'slot pulse', arm: null },
  'item.pickup':  { sound: 'item.pickup', visual: 'drop flies in', camera: null, ui: 'slot pulse', arm: null },
  'craft.done':   { sound: 'craft.done', visual: 'result pulse', camera: null, ui: 'slot pulse', arm: null },
  'ui.open':      { sound: 'ui.open', visual: 'panel', camera: null, ui: 'panel', arm: null },
  'ui.hotbar':    { sound: 'ui.hotbar', visual: 'slot highlight', camera: null, ui: 'slot', arm: 'swap' },
  'player.teleport': { sound: 'player.teleport', visual: 'flash', camera: null, ui: 'toast', arm: null },
  'water.splash': { sound: 'water.splash', visual: 'droplet ring + ripple on the surface', camera: { shake: 0.06 }, ui: null, arm: null },
});   // families at or above this weight get block.break.hard (micro hit-stop)
// M5 fauna (appended): Rối Gỉ clanks and throws gears; taming chime; a journal page filling in
Object.assign(SOUNDS, {
  'mob.rustbot.attack': [{ k: 'm', fs: [420, 630, 1260], ds: [0.22, 0.16, 0.1], g: -8 }, { k: 't', f: 190, f2: 80, d: 0.2, g: -6, wave: 'sawtooth' }, { k: 'n', f: 2600, q: 2, d: 0.05, g: -10 }],
  'mob.rustbot.step': [{ k: 'n', f: 1400, q: 1.5, d: 0.05, g: -9 }, { k: 'm', fs: [310, 470], ds: [0.12, 0.08], g: -13 }],
  'pet.tame': [{ k: 'm', fs: [523, 659, 784], ds: [0.5, 0.45, 0.4], g: -9 }, { k: 't', f: 400, f2: 800, d: 0.12, g: -12 }],
  'journal.page': [{ k: 'n', f: 3500, q: 0.6, d: 0.12, g: -10 }, { k: 'm', fs: [880, 1319], ds: [0.35, 0.3], g: -12 }],
});
Object.assign(SOUND_TRIM, { 'mob.rustbot.attack': -3, 'mob.rustbot.step': 2, 'pet.tame': 0, 'journal.page': 1 });
Object.assign(ACTIONS, {
  'mob.rustbot.attack': { sound: 'mob.rustbot.attack', visual: 'gear thrown from the arm launcher', camera: { shake: 0.05 }, ui: null, arm: null },
  'mob.rustbot.step': { sound: 'mob.rustbot.step', visual: 'servo legs', camera: null, ui: null, arm: null },
  'pet.tame': { sound: 'pet.tame', visual: 'hearts toast + label', camera: null, ui: 'toast', arm: null },
  'journal.page': { sound: 'journal.page', visual: 'page fills in the Sổ Sinh Vật', camera: null, ui: 'toast', arm: null },
});
// UX acceptance M5 #6 (appended): the hunger warning at 30 % and 10 %
Object.assign(SOUNDS, { 'hunger.warn': [{ k: 't', f: 196, f2: 165, d: 0.28, g: -8, wave: 'sawtooth' }, { k: 's', f: 55, d: 0.3, g: -6 }, { k: 'n', f: 420, q: 0.9, d: 0.12, g: -14 }] });
Object.assign(SOUND_TRIM, { 'hunger.warn': 0 });
Object.assign(ACTIONS, { 'hunger.warn': { sound: 'hunger.warn', visual: 'hunger bar pulses orange', camera: null, ui: 'toast + hunger bar pulse', arm: null } });
// M6 (R-18): the sound of each skill look, one recipe per kind of effect; client/skillfx.js maps an effect to its id and shifts the pitch by class
// (workshop low, pilots airy). Appended: SOUNDS, SOUND_TRIM and ACTIONS together.
Object.assign(SOUNDS, {
  'skill.slash':  [{ k: 'n', f: 3200, q: 1.2, d: 0.12, g: -2, hp: 1500 }, { k: 't', f: 1400, f2: 500, d: 0.14, g: -10, wave: 'sawtooth' }, { k: 'm', fs: [2400, 3600], ds: [0.12, 0.08], g: -14 }],
  'skill.thrust': [{ k: 'n', f: 5000, q: 1, d: 0.06, g: -2, hp: 2500 }, { k: 't', f: 2200, f2: 3800, d: 0.09, g: -9 }, { k: 'x', n: [4, 6], over: 0.12, layer: { k: 'n', f: 4200, q: 2, d: 0.015, g: -8 } }],
  'skill.bash':   [{ k: 's', f: 70, d: 0.18, g: 0 }, { k: 'n', f: 600, q: 0.8, d: 0.12, g: -4 }, { k: 'm', fs: [260, 520], ds: [0.3, 0.2], g: -8 }],
  'skill.quake':  [{ k: 's', f: 45, d: 0.35, g: 0 }, { k: 'n', f: 300, q: 0.6, d: 0.3, g: -3 }, { k: 'x', n: [4, 6], over: 0.3, layer: { k: 'n', f: 1800, q: 1.4, d: 0.03, g: -9 } }],
  'skill.dash':   [{ k: 'n', f: 1800, q: 0.5, d: 0.2, g: -3, hp: 600 }, { k: 't', f: 300, f2: 900, d: 0.18, g: -12 }],
  'skill.wind':   [{ k: 'n', f: 2500, q: 0.4, d: 0.5, g: -5, lp: 5000 }, { k: 't', f: 500, f2: 1100, d: 0.4, g: -14 }],
  'skill.steam':  [{ k: 'n', f: 5500, q: 0.5, d: 0.55, g: -4, hp: 3000 }, { k: 's', f: 80, d: 0.2, g: -4 }],
  'skill.guard':  [{ k: 'm', fs: [440, 880, 1320], ds: [0.5, 0.4, 0.3], g: -8 }, { k: 't', f: 220, f2: 330, d: 0.25, g: -10 }],
  'skill.rune':   [{ k: 'm', fs: [523, 784, 1047], ds: [0.7, 0.6, 0.5], g: -9 }, { k: 't', f: 300, f2: 1200, d: 0.35, g: -14 }],
  'skill.focus':  [{ k: 't', f: 1800, f2: 700, d: 0.45, g: -12 }, { k: 'n', f: 4000, q: 2, d: 0.05, g: -10 }],
  'skill.flare':  [{ k: 'n', f: 3000, q: 0.6, d: 0.3, g: -3, hp: 1500 }, { k: 't', f: 600, f2: 2400, d: 0.4, g: -10 }],
  'skill.heat':   [{ k: 's', f: 55, d: 0.5, g: -2 }, { k: 'n', f: 800, q: 0.5, d: 0.6, g: -6, lp: 2500 }, { k: 't', f: 110, f2: 220, d: 0.5, g: -10, wave: 'sawtooth' }],
  'skill.repair': [{ k: 'm', fs: [1047, 1568, 2093], ds: [0.3, 0.25, 0.2], g: -10 }, { k: 't', f: 600, f2: 1200, d: 0.15, g: -14 }],
  'skill.build':  [{ k: 't', f: 160, f2: 90, d: 0.15, g: -4 }, { k: 'n', f: 2000, q: 1.4, d: 0.05, g: -6 }, { k: 'm', fs: [700, 1760], ds: [0.2, 0.12], g: -12 }],
  'skill.shot':   [{ k: 'n', f: 2600, q: 0.9, d: 0.09, g: -3 }, { k: 't', f: 1200, f2: 300, d: 0.12, g: -8, wave: 'sawtooth' }, { k: 's', f: 90, d: 0.1, g: -4 }],
  'skill.blast':  [{ k: 's', f: 50, d: 0.4, g: 0 }, { k: 'n', f: 700, q: 0.5, d: 0.45, g: -2 }, { k: 'x', n: [3, 5], over: 0.3, layer: { k: 'n', f: 3500, q: 2, d: 0.03, g: -9 } }],
  'skill.smoke':  [{ k: 'n', f: 2200, q: 0.4, d: 0.8, g: -8, lp: 3500, hp: 800 }],
  'skill.snare':  [{ k: 't', f: 500, f2: 1500, d: 0.1, g: -8, wave: 'sawtooth' }, { k: 'n', f: 4000, q: 2, d: 0.04, g: -9 }, { k: 'm', fs: [1200], ds: [0.15], g: -12 }],
  'skill.taunt':  [{ k: 's', f: 80, d: 0.25, g: -2 }, { k: 't', f: 330, f2: 220, d: 0.3, g: -6, wave: 'sawtooth' }, { k: 'm', fs: [392, 587], ds: [0.4, 0.3], g: -10 }],
  'skill.flame':  [{ k: 'n', f: 1000, q: 0.5, d: 0.35, g: -4, hp: 400 }, { k: 't', f: 90, f2: 70, d: 0.3, g: -8 }],
  'skill.swarm':  [{ k: 'n', f: 5000, q: 3, d: 0.4, g: -9 }, { k: 't', f: 220, f2: 260, d: 0.35, g: -12, wave: 'sawtooth' }],
});
// dB so each skill sound peaks near -8 dBFS (measured offline with the same recipes: slash -7.9, thrust -6.8, bash -1.8, quake -1.3 ... blast -0.1, taunt +2.5)
Object.assign(SOUND_TRIM, { 'skill.slash': 0, 'skill.thrust': -1, 'skill.bash': -6, 'skill.quake': -7, 'skill.dash': 0, 'skill.wind': 0, 'skill.steam': -6, 'skill.guard': -3, 'skill.rune': -1, 'skill.focus': 6, 'skill.flare': -3, 'skill.heat': -7,
  'skill.repair': 0, 'skill.build': -3, 'skill.shot': -4, 'skill.blast': -8, 'skill.smoke': 3, 'skill.snare': -2, 'skill.taunt': -10, 'skill.flame': 0, 'skill.swarm': 4 });
Object.assign(ACTIONS, Object.fromEntries(Object.keys(SOUNDS).filter(k => k.startsWith('skill.')).map(k => [k, { sound: k, visual: 'skill effect (client/skillfx.js)', camera: null, ui: null, arm: null }])));
// M6 boss 3, Đầu Tàu Ma (appended): the ghost whistle (a chord sliding down), a hiss of steam, the clack of a switch
// lever, the derail (iron on gravel, a long scrape). Appended: SOUNDS, SOUND_TRIM and ACTIONS together.
Object.assign(SOUNDS, {
  'boss.train.whistle': [{ k: 't', f: 740, f2: 620, d: 1.1, g: -8, wave: 'sawtooth' }, { k: 't', f: 932, f2: 780, d: 1.1, g: -10, wave: 'sawtooth' }, { k: 't', f: 1108, f2: 930, d: 1.0, g: -13 }, { k: 'n', f: 2400, q: 0.7, d: 1.0, g: -16, hp: 1200 }],
  'boss.train.steam': [{ k: 'n', f: 4200, q: 0.5, d: 0.7, g: -3, hp: 2200 }, { k: 'n', f: 900, q: 0.6, d: 0.4, g: -10 }, { k: 's', f: 60, d: 0.2, g: -8 }],
  'boss.train.lever': [{ k: 'm', fs: [520, 1310, 2080], ds: [0.18, 0.12, 0.08], g: -8 }, { k: 'n', f: 2600, q: 1.6, d: 0.04, g: -6 }, { k: 's', f: 110, d: 0.08, g: -10 }],
  'boss.train.derail': [{ k: 's', f: 42, d: 0.6, g: 0 }, { k: 'n', f: 700, q: 0.5, d: 0.9, g: -2 }, { k: 'm', fs: [180, 270, 410, 620], ds: [0.9, 0.7, 0.5, 0.4], g: -8 }, { k: 'x', n: [6, 9], over: 0.6, layer: { k: 'n', f: 3200, q: 2, d: 0.04, g: -10 } }],
});
Object.assign(SOUND_TRIM, { 'boss.train.whistle': -2, 'boss.train.steam': -3, 'boss.train.lever': 0, 'boss.train.derail': -8 });
Object.assign(TIER_OF, { 'boss.train.whistle': 'big', 'boss.train.derail': 'big' });
Object.assign(ACTIONS, {
  'boss.train.whistle': { sound: 'boss.train.whistle', visual: 'the headlamp flares, the warning lamps of the loop blink', camera: { shake: 0.12 }, ui: 'toast', arm: null },
  'boss.train.steam': { sound: 'boss.train.steam', visual: 'white steam bursts round the telegraph', camera: { shake: 0.1 }, ui: null, arm: null },
  'boss.train.lever': { sound: 'boss.train.lever', visual: 'the lever handle tilts, its lamp turns green', camera: null, ui: 'toast', arm: null },
  'boss.train.derail': { sound: 'boss.train.derail', visual: 'the train tips over in a burst of iron and gravel', camera: { shake: 0.6, hitStop: 0.08 }, ui: 'toast + boss bar (Trật bánh)', arm: null },
});
// M6 trains (review of the m6-train sheet, appended): the clack of an axle over a rail joint (timed by the client to the
// speed: each axle of each car near the camera, every 12.5 m), the steam whistle of the NPC engine leaving a station (a
// warm three-note chord with breath, not the ghost's falling one), the brake squeal while it slows into a platform.
Object.assign(SOUNDS, {
  'train.clack':   [{ k: 'n', f: 1300, q: 1.6, d: 0.035, g: -2 }, { k: 's', f: 95, d: 0.06, g: -3 }, { k: 'm', fs: [740, 1630], ds: [0.07, 0.05], g: -14 }],
  'train.whistle': [{ k: 't', f: 523, f2: 515, d: 1.35, g: -7, wave: 'sawtooth' }, { k: 't', f: 659, f2: 650, d: 1.35, g: -9, wave: 'triangle' }, { k: 't', f: 784, f2: 775, d: 1.3, g: -11, wave: 'triangle' }, { k: 'n', f: 1900, q: 0.8, d: 1.3, g: -15, hp: 900 }],
  'train.brake':   [{ k: 'n', f: 3300, q: 9, d: 0.7, g: -6 }, { k: 't', f: 2650, f2: 2400, d: 0.65, g: -16 }, { k: 'n', f: 600, q: 0.6, d: 0.4, g: -14 }],
});
Object.assign(SOUND_TRIM, { 'train.clack': 0, 'train.whistle': -3, 'train.brake': 9 });
Object.assign(TIER_OF, { 'train.whistle': 'big' });
Object.assign(ACTIONS, {
  'train.clack': { sound: 'train.clack', visual: 'the wheels turn and the rods swing with the distance run', camera: null, ui: null, arm: null },
  'train.whistle': { sound: 'train.whistle', visual: 'a burst of steam at the whistle, puffs from the chimney quicken', camera: null, ui: null, arm: null },
  'train.brake': { sound: 'train.brake', visual: 'sparks off the wheel treads', camera: null, ui: null, arm: null },
});
// M7 physics vehicles (appended): the parts' material families, and the vehicle sounds: the anchor core waking (a low hum
// rising into a jade chime), dropping anchor (an iron clunk), sitting down, fuel poured in (a glug), an engine starving
// (sputters). Appended: RULES, FAMILY_OF / UNMATCHED fixed up, then SOUNDS, SOUND_TRIM and ACTIONS together.
{
  const M7_RULES = [['metal', /^(anchor_core|pilot_seat_|propeller_|jet_|burner|fuel_tank)/], ['cloth', /^(balloon|wing|flap|float)$/], ['wood', /^(seat_|rudder_)/]];
  RULES.push(...M7_RULES);
  BLOCKS.forEach((b, i) => { if (!b) return; const r = M7_RULES.find(([, re]) => re.test(b.id)); if (!r) return; FAMILY_OF[i] = r[0]; const k = UNMATCHED.indexOf(b.id); if (k >= 0) UNMATCHED.splice(k, 1); });
}
Object.assign(SOUNDS, {
  'vehicle.activate': [{ k: 't', f: 70, f2: 140, d: 0.9, g: -6, wave: 'sawtooth' }, { k: 's', f: 55, d: 0.5, g: -4 }, { k: 'm', fs: [660, 990, 1320], ds: [0.8, 0.6, 0.5], g: -10 }],
  'vehicle.anchor': [{ k: 's', f: 48, d: 0.35, g: 0 }, { k: 'm', fs: [220, 330, 470], ds: [0.5, 0.4, 0.3], g: -8 }, { k: 'n', f: 900, q: 0.6, d: 0.2, g: -8 }],
  'vehicle.board': [{ k: 'n', f: 500, q: 0.8, d: 0.08, g: -6 }, { k: 's', f: 110, d: 0.08, g: -8 }],
  'vehicle.refuel': [{ k: 't', f: 180, f2: 120, d: 0.25, g: -8 }, { k: 'n', f: 700, q: 1.2, d: 0.3, g: -10, lp: 1500 }, { k: 't', f: 240, f2: 160, d: 0.2, g: -12 }],
  'vehicle.empty': [{ k: 'x', n: [3, 4], over: 0.6, layer: { k: 'n', f: 260, q: 0.6, d: 0.07, g: -4 } }, { k: 't', f: 90, f2: 40, d: 0.5, g: -10, wave: 'sawtooth' }],
});
Object.assign(SOUND_TRIM, { 'vehicle.activate': -4, 'vehicle.anchor': -6, 'vehicle.board': 0, 'vehicle.refuel': 2, 'vehicle.empty': -2 });
Object.assign(ACTIONS, {
  'vehicle.activate': { sound: 'vehicle.activate', visual: 'the anchor core flares jade, the build lifts free of the world', camera: { shake: 0.15 }, ui: 'toast + vehicle HUD', arm: null },
  'vehicle.anchor': { sound: 'vehicle.anchor', visual: 'the body settles and becomes world blocks again', camera: { shake: 0.2 }, ui: 'toast', arm: null },
  'vehicle.board': { sound: 'vehicle.board', visual: 'the view moves to the seat, the key card shows', camera: null, ui: 'vehicle HUD + key card', arm: null },
  'vehicle.refuel': { sound: 'vehicle.refuel', visual: 'the fuel gauge fills', camera: null, ui: 'toast + fuel gauge', arm: null },
  'vehicle.empty': { sound: 'vehicle.empty', visual: 'the throttle bar greys out, the fuel gauge blinks red', camera: null, ui: 'toast', arm: null },
});
// ACCEPT-M6 #4, boss 3 (appended): a bright two-bell ding when a Ghi Bẫy can be thrown now (the train under 4 s from its
// switch), and a glassy crack with a hiss when a Toa Ma breaks (it bursts into the train, or counts toward Hơi Ma's end)
Object.assign(SOUNDS, {
  'boss.train.window': [{ k: 'm', fs: [1568, 2349, 3136], ds: [0.5, 0.4, 0.3], g: -6 }, { k: 't', f: 1976, f2: 1976, d: 0.35, g: -12, wave: 'triangle' }],
  'boss.train.wagon': [{ k: 'n', f: 3000, q: 1.2, d: 0.12, g: -4 }, { k: 'n', f: 900, q: 0.5, d: 0.45, g: -10, hp: 500 }, { k: 'm', fs: [660, 990], ds: [0.25, 0.2], g: -12 }],
});
Object.assign(SOUND_TRIM, { 'boss.train.window': 0, 'boss.train.wagon': -2 });
Object.assign(ACTIONS, {
  'boss.train.window': { sound: 'boss.train.window', visual: 'the lever beam turns white and widens, the hint names the lever', camera: null, ui: 'centre hint', arm: null },
  'boss.train.wagon': { sound: 'boss.train.wagon', visual: 'the wagon breaks in a puff of cyan steam', camera: { shake: 0.1 }, ui: 'centre hint (n/3 at Hơi Ma)', arm: null },
});

// M7 sky (appended): the families of the new blocks (the rule list above was read before they existed), and the sounds of
// Phượng Bão (thunder cracking over a lightning mark, the wing-beat of a gust, its screech, the rush of the dive), the bow
// of Bè Cướp and the chime of a Đá Dịch Chuyển. SOUNDS, SOUND_TRIM and ACTIONS together.
for (const [n, f] of [['sea_lamp', 'glass'], ['balloon_cloth', 'cloth'], ['rust_plate', 'metal'], ['sky_waystone', 'unbreakable']]) { const i = BLOCKS.findIndex(b => b && b.id === n); if (i > 0) { FAMILY_OF[i] = f; const u = UNMATCHED.indexOf(n); if (u >= 0) UNMATCHED.splice(u, 1); } }
Object.assign(SOUNDS, {
  'boss.storm.thunder': [{ k: 'n', f: 3800, q: 0.4, d: 0.12, g: 0, hp: 1800 }, { k: 's', f: 48, d: 0.9, g: -2 }, { k: 'n', f: 420, q: 0.5, d: 1.6, g: -6 }, { k: 'x', n: [4, 7], over: 0.5, layer: { k: 'n', f: 2600, q: 1.5, d: 0.05, g: -8 } }],
  'boss.storm.gust': [{ k: 'n', f: 700, q: 0.3, d: 0.9, g: -2 }, { k: 'n', f: 1800, q: 0.5, d: 0.6, g: -8, hp: 900 }, { k: 's', f: 70, d: 0.25, g: -6 }],
  'boss.storm.screech': [{ k: 't', f: 1900, f2: 1250, d: 0.9, g: -6, wave: 'sawtooth' }, { k: 't', f: 2450, f2: 1500, d: 0.8, g: -10 }, { k: 'n', f: 3400, q: 1.2, d: 0.7, g: -14 }],
  'boss.storm.dive': [{ k: 'n', f: 900, q: 0.4, d: 0.5, g: -4 }, { k: 't', f: 520, f2: 140, d: 0.5, g: -8, wave: 'sawtooth' }, { k: 's', f: 52, d: 0.45, g: 0 }],
  'mob.raft.bow': [{ k: 't', f: 240, f2: 120, d: 0.14, g: -6 }, { k: 'n', f: 2200, q: 1.4, d: 0.12, g: -10 }],
  'sky.warp': [{ k: 'm', fs: [660, 990, 1320, 1980], ds: [0.6, 0.5, 0.45, 0.4], g: -8 }, { k: 'n', f: 5200, q: 0.8, d: 0.5, g: -16, hp: 3000 }],
});
Object.assign(SOUND_TRIM, { 'boss.storm.thunder': -6, 'boss.storm.gust': -3, 'boss.storm.screech': -2, 'boss.storm.dive': -4, 'mob.raft.bow': 0, 'sky.warp': 0 });
Object.assign(TIER_OF, { 'boss.storm.thunder': 'big', 'boss.storm.screech': 'big', 'boss.storm.dive': 'big' });
Object.assign(ACTIONS, {
  'boss.storm.thunder': { sound: 'boss.storm.thunder', visual: 'a column of light over each mark brightens, then a jagged bolt strikes it', camera: { shake: 0.2 }, ui: null, arm: null },
  'boss.storm.gust': { sound: 'boss.storm.gust', visual: 'snow streaks blow down the cyan lane; whoever stood in it is thrown along it', camera: { shake: 0.12 }, ui: null, arm: null },
  'boss.storm.screech': { sound: 'boss.storm.screech', visual: 'the roc rears, crest and eyes flare', camera: null, ui: 'toast', arm: null },
  'boss.storm.dive': { sound: 'boss.storm.dive', visual: 'wings folded, the roc strikes down its red lane and lands in a burst of cloudstone', camera: { shake: 0.5, hitStop: 0.06 }, ui: 'toast (Đáp đất)', arm: null },
  'mob.raft.bow': { sound: 'mob.raft.bow', visual: 'the archer looses; an arrow flies its arc', camera: null, ui: null, arm: null },
  'sky.warp': { sound: 'sky.warp', visual: 'cloudstone motes spiral up round the traveller', camera: null, ui: 'toast (Đã tới …)', arm: null },
});
// Addendum 20: the new-character screen. A soft high tap on hover, a whoosh when the cards slide, a plucked pair (D-A, the
// pentatonic of đàn tranh) on select, a low gong on "Tạo nhân vật", a refusal buzz, and a short flourish per class when it is
// picked: the anvil for Thợ Máy, wind and a flute for Hoa Tiêu, a bowstring for Xạ Thủ, a drawn blade for Kiếm Khách, a
// servo and beeps for Cơ Sư. Played by client/charscreen.js through feel-audio.js.
Object.assign(SOUNDS, {
  'cs.hover': [{ k: 't', f: 1568, d: 0.03, g: -14 }, { k: 'n', f: 3200, q: 2, d: 0.015, g: -20 }],
  'cs.slide': [{ k: 'n', f: 900, q: 0.5, d: 0.22, g: -10, lp: 2400 }, { k: 't', f: 330, f2: 392, d: 0.08, g: -16 }],
  'cs.select': [{ k: 'm', fs: [587, 880], ds: [0.35, 0.28], g: -8 }, { k: 't', f: 1175, d: 0.05, g: -14 }],
  'cs.create': [{ k: 'm', fs: [196, 294, 392, 587], ds: [1.4, 1.1, 0.9, 0.7], g: -4 }, { k: 's', f: 55, d: 0.4, g: -4 }, { k: 'n', f: 5200, q: 0.6, d: 0.6, g: -18 }],
  'cs.deny': [{ k: 't', f: 220, f2: 180, d: 0.12, g: -10, wave: 'square' }],
  'cs.flourish.tho_may': [{ k: 'm', fs: [523, 1307, 2093, 3140], ds: [0.9, 0.6, 0.4, 0.25], g: -6 }, { k: 's', f: 70, d: 0.12, g: -4 }, { k: 'x', n: [4, 6], over: 0.4, layer: { k: 'n', f: 4200, q: 2, d: 0.02, g: -14 } }],
  'cs.flourish.hoa_tieu': [{ k: 'n', f: 600, q: 0.4, d: 0.8, g: -6, lp: 1800 }, { k: 't', f: 784, f2: 1047, d: 0.5, g: -12 }],
  'cs.flourish.xa_thu': [{ k: 't', f: 140, f2: 90, d: 0.18, g: -4, wave: 'sawtooth' }, { k: 'n', f: 2600, q: 1.5, d: 0.25, g: -10 }, { k: 'm', fs: [1760], ds: [0.3], g: -16 }],
  'cs.flourish.kiem_khach': [{ k: 'n', f: 5200, q: 3, d: 0.35, g: -8, hp: 3000 }, { k: 'm', fs: [2637, 3520, 4699], ds: [0.8, 0.6, 0.4], g: -12 }],
  'cs.flourish.co_su': [{ k: 't', f: 300, f2: 900, d: 0.25, g: -10, wave: 'square' }, { k: 'x', n: [3, 3], over: 0.3, layer: { k: 't', f: 1320, d: 0.05, g: -14 } }],
});
Object.assign(SOUND_TRIM, { 'cs.hover': 6, 'cs.slide': 2, 'cs.select': 0, 'cs.create': -2, 'cs.deny': 0, 'cs.flourish.tho_may': -2, 'cs.flourish.hoa_tieu': 0, 'cs.flourish.xa_thu': 0, 'cs.flourish.kiem_khach': 0, 'cs.flourish.co_su': 0 });
Object.assign(TIER_OF, { 'cs.hover': 'ui', 'cs.slide': 'ui', 'cs.select': 'ui', 'cs.deny': 'ui', 'cs.create': 'big' });
Object.assign(ACTIONS, {
  'cs.hover': { sound: 'cs.hover', visual: 'card lifts a little, its frame brightens', camera: null, ui: 'card hover', arm: null },
  'cs.slide': { sound: 'cs.slide', visual: 'the card row slides to centre the picked card', camera: null, ui: 'carousel slide', arm: null },
  'cs.select': { sound: 'cs.select', visual: 'card raised and lit, panel cross-fades, scene dips and relights', camera: null, ui: 'panel swap', arm: null },
  'cs.create': { sound: 'cs.create', visual: 'light column on both characters, screen fades to the world', camera: null, ui: 'fade out', arm: null },
  'cs.deny': { sound: 'cs.deny', visual: 'the field shakes, the reason shows under it', camera: null, ui: 'error text', arm: null },
  'cs.flourish.tho_may': { sound: 'cs.flourish.tho_may', visual: 'sparks burst from the anvil, the forge flares', camera: null, ui: null, arm: null },
  'cs.flourish.hoa_tieu': { sound: 'cs.flourish.hoa_tieu', visual: 'a gust of wind streaks past, the scarf flies', camera: null, ui: null, arm: null },
  'cs.flourish.xa_thu': { sound: 'cs.flourish.xa_thu', visual: 'a snow flurry bursts round the hunter', camera: null, ui: null, arm: null },
  'cs.flourish.kiem_khach': { sound: 'cs.flourish.kiem_khach', visual: 'bamboo leaves whirl up in a ring', camera: null, ui: null, arm: null },
  'cs.flourish.co_su': { sound: 'cs.flourish.co_su', visual: 'jade sparks rise, the drone blinks', camera: null, ui: null, arm: null },
});
