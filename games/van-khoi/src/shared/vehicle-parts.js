// M7 physics vehicles, shared by the server (the body, src/server/vbody.js) and the client (key card, HUD): what each block
// weighs and does as a part of a vehicle, the kind a build turns into, the controls of each kind, the fuel items, and the
// quarter-turn rotation of block ids (a build is turned into the vehicle frame when activated and back when anchored).
// Units: m, t (tonnes), s, kN. Vehicle frame: +z is forward (where the pilot seat looks), +y up, +x the pilot's left.
import { BLOCKS, ID } from './blocks.js?v=20261223a';
import { familyOf } from './data/feedback.js?v=20261223a';
import { ITEM } from './data/items.js?v=20261223a';

export const MAX_BLOCKS = 2048;
// density by material family (t per block): ships of planks float on their own, steel hulls need their dry hull air
const RHO_FAMILY = { wood: 0.3, cloth: 0.1, leaves: 0.1, soil: 1.4, sand: 1.5, snow: 0.3, stone: 1.8, ore: 2.2, metal: 1.6, machine: 1.6, glass: 0.6, ceramic: 1.2, liquid: 1.0, unbreakable: 3 };
// the parts (CONTENT §7). thrust kN along the block's axis, burn: fuel units a second at full power, lift: t at full heat
const PARTS = {
  anchor_core: { rho: 0.5 }, pilot_seat: { rho: 0.2, seat: 2 }, seat: { rho: 0.1, seat: 1 },
  balloon: { rho: 0.05, lift: 2.5 }, burner: { rho: 0.3, burner: 1, burn: 0.6 }, float: { rho: 0.1 },
  propeller_water: { rho: 0.4, thrust: 8, medium: 'water', burn: 0.5 },
  propeller_air: { rho: 0.3, thrust: 6, liftThrust: 18, medium: 'air', burn: 0.3, vmax: 70 },   // on an upright axis it is a lifting rotor
  jet: { rho: 0.8, thrust: 30, medium: 'air', burn: 2, vmax: 160 },
  wing: { rho: 0.15, wing: 6 }, flap: { rho: 0.1, flap: 4 }, rudder: { rho: 0.1, rudder: 3 },
  fuel_tank: { rho: 0.5, tank: 400 },
  steel_plate_block: { rho: 0.7 },   // a plate, not a solid block of steel: hulls of it float on their dry air
};
export const FUEL_ITEMS = { [ITEM.coal]: 25, [ITEM.fuel_oil]: 100 };
const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
// per block id: { base, rho, axis?, facing?, ...part }
export const PART_OF = BLOCKS.map((b, i) => {
  if (!b) return null;
  const m = b.id.match(/^(.*)_([nesw]|[xyz])$/), base = m && PARTS[m[1]] ? m[1] : b.id, P = PARTS[base];
  const fam = familyOf(i);
  const o = { base, rho: P ? P.rho : RHO_FAMILY[fam] ?? 0.6, ...(P || {}) };
  if (m && PARTS[m[1]] && AXIS[m[2]]) o.axis = AXIS[m[2]];
  if (m && PARTS[m[1]] && 'nesw'.includes(m[2])) o.facing = m[2];
  return o;
});
// a working part of a vehicle (core, seat, screw, wing, tank...), as against the plain blocks a hull or a deck is made of
export const isPart = id => { const P = PART_OF[id]; return !!(P && PARTS[P.base] && P.base !== 'steel_plate_block'); };
// what a block counts as when a build is activated: never liquids, plants or the air
// natural ground (stone, soil, sand, ores, leaves) never comes along even when a player laid it: a slipway or a runway of
// stone under a build stays put
const GROUND = new Set(['stone', 'dirt', 'grass', 'sand', 'gravel', 'snow', 'redrock', 'redsand', 'clay', 'bedrock', 'granite', 'limestone', 'slate', 'basalt', 'farmland', 'path', 'cloudstone']);
export const BUILDABLE = id => id > 0 && !!BLOCKS[id] && id !== ID.water && id !== ID.lava && !GROUND.has(BLOCKS[id].id) && !BLOCKS[id].terrain && !/leaves|^ore_/.test(BLOCKS[id].id) && !['cross', 'liquid'].includes(BLOCKS[id].kind || 'cube');

// ---- the kind of vehicle a build is, and its controls (UX-5.16) --------------------------------------------------------
export const KINDS = {
  boat: { vi: 'Thuyền', keys: [['W / S', 'Ga tới / lùi (cần ga giữ nguyên)'], ['A / D', 'Bẻ lái (Bánh Lái dưới nước)'], ['Shift giữ', 'Rời ghế'], ['Chuột', 'Nhìn quanh']] },
  warship: { vi: 'Chiến hạm', keys: [['W / S', 'Ga tới / lùi (cần ga giữ nguyên)'], ['A / D', 'Bẻ lái (Bánh Lái dưới nước)'], ['Shift giữ', 'Rời ghế'], ['Chuột', 'Nhìn quanh · pháo gắn tàu: M9']] },
  balloon: { vi: 'Khí cầu', keys: [['Space / Shift', 'Lên / xuống (Lò Khí Nóng hâm bóng)'], ['W / S', 'Ga cánh quạt'], ['A / D', 'Quay hướng'], ['Shift giữ khi chạm đất', 'Rời ghế']] },
  heli: { vi: 'Trực thăng', keys: [['Space / Shift', 'Lên / xuống (cánh quạt nâng)'], ['W / S', 'Chúi mũi tới / lùi'], ['A / D', 'Quay đuôi (cánh quạt đuôi)'], ['Shift giữ khi chạm đất', 'Rời ghế']] },
  plane: { vi: 'Máy bay', keys: [['W / S', 'Cần ga'], ['Chuột', 'Cần lái: lên xuống, nghiêng'], ['A / D', 'Bánh lái hướng'], ['Space', 'Bật/tắt tự lái (dưới đất: cất cánh, lên 40 m; trên không: giữ độ cao)'], ['L', 'Tự hạ cánh thẳng phía trước (khi đang tự lái)'], ['Shift giữ', 'Rời ghế']] },
};
export const PASSENGER_KEYS = [['Chuột', 'Nhìn quanh'], ['Shift giữ', 'Rời ghế'], ['Chuột phải lên ghế khác', 'Đổi chỗ']];
// counts: { [base]: n, liftProps, n }
export function vehicleKind(counts) {
  if (counts.liftProps > 0) return 'heli';
  if ((counts.wing || 0) >= 4) return 'plane';
  if ((counts.balloon || 0) > 0) return 'balloon';
  return counts.n >= 300 ? 'warship' : 'boat';
}

// ---- quarter turns about +y: offsets and block ids -------------------------------------------------------------------
// k quarter turns of R_y(k·90°): (x, z) -> (z, -x) per turn, so a block facing s (+z) ends up facing e (+x)
export function rotOffset(k, x, z) { k = ((k % 4) + 4) % 4; for (let i = 0; i < k; i++) { const t = x; x = z; z = -t; } return [x, z]; }
const ORDER = ['s', 'e', 'n', 'w'];
const ROT_ID = [];
for (let k = 0; k < 4; k++) ROT_ID.push(new Uint16Array(BLOCKS.length).map((_, i) => {
  const b = BLOCKS[i]; if (!b || !k) return i; const n = b.id;
  let m = n.match(/^(.*)_([nesw])$/);
  if (m) { const d = ORDER[(ORDER.indexOf(m[2]) + k) % 4], to = ID[m[1] + '_' + d]; if (to !== undefined) return to; }
  m = n.match(/^rail_c_([ns])([ew])$/);
  if (m) { const r = c => ORDER[(ORDER.indexOf(c) + k) % 4], a = r(m[1]), bb = r(m[2]), ns = [a, bb].find(c => c === 'n' || c === 's'), ew = [a, bb].find(c => c === 'e' || c === 'w'), to = ID[`rail_c_${ns}${ew}`]; if (to !== undefined) return to; }
  m = n.match(/^(.*)_([xz])$/);
  if (m && k % 2) { const to = ID[m[1] + '_' + (m[2] === 'x' ? 'z' : 'x')]; if (to !== undefined) return to; }
  return i;
}));
export const rotId = (k, id) => ROT_ID[((k % 4) + 4) % 4][id] ?? id;
// the quarter turns that bring facing f (of a seat) to +z: the build is turned by -k into the vehicle frame
export const facingTurns = f => ({ s: 0, e: 1, n: 2, w: 3 }[f] ?? 0);
