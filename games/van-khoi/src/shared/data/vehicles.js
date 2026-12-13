// M7: sample builds of every vehicle kind, as cell lists [x, y, z, id, ...] around the Lõi Neo at 0,0,0 with the pilot
// seat looking toward +z. The tests (tests/m7-vehicles*.test.mjs), the shot tool and the bench place them block by block
// in the world and activate them like a player would; they double as the reference builds of the ROADMAP M7 gates.
import { ID } from '../blocks.js?v=20261214a';

function build(f) { const c = [], seen = new Set(); f((x, y, z, id) => { const k = x + ',' + y + ',' + z; if (seen.has(k)) { for (let i = 0; i < c.length; i += 4) if (c[i] === x && c[i + 1] === y && c[i + 2] === z) c[i + 3] = ID[id] ?? id; return; } seen.add(k); c.push(x, y, z, ID[id] ?? id); }); return c; }

// Thuyền 200 khối: a 8 x 16 plank hull with a one-high gunwale, a deck house at the stern, a screw and a rudder astern
export const BOAT = build(put => {
  for (let x = -4; x < 4; x++) for (let z = -8; z < 8; z++) put(x, 0, z, 'planks');
  for (let x = -4; x < 4; x++) for (const z of [-8, 7]) put(x, 1, z, 'planks');
  for (let z = -7; z < 7; z++) for (const x of [-4, 3]) put(x, 1, z, 'planks');
  for (let x = -3; x < 3; x++) for (let z = -5; z <= -3; z++) put(x, 1, z, 'planks');
  for (let x = -3; x < 3; x++) for (const z of [-5, -2]) for (let y = 2; y <= 3; y++) if (!(z === -2 && x >= -1 && x <= 0 && y === 2)) put(x, y, z, x === -3 || x === 2 ? 'lacquer_red' : 'planks');
  for (let x = -3; x < 3; x++) for (let z = -5; z <= -2; z++) put(x, 4, z, 'planks_slab');
  put(0, 0, 0, 'anchor_core'); put(0, 1, 1, 'pilot_seat_s'); put(-2, 1, 2, 'seat_s'); put(2, 1, 2, 'seat_s'); put(1, 1, -6, 'fuel_tank');
  put(0, 0, -9, 'propeller_water_z'); put(-1, 0, -9, 'propeller_water_z'); put(1, 0, -9, 'rudder_z');
  for (let z = 4; z <= 6; z++) put(0, 1, z, 'planks');
});
// Khí cầu: a plank basket on posts, a burner under a 5 x 5 x 4 envelope, a pusher propeller
export const BALLOON = build(put => {
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) put(x, 0, z, 'planks');
  put(0, 0, 0, 'anchor_core'); put(0, 1, 1, 'pilot_seat_s'); put(-1, 1, 1, 'seat_s'); put(1, 1, -1, 'fuel_tank'); put(0, 0, -2, 'propeller_air_z');   // the core stays open to a right click from above
  for (const [x, z] of [[-1, -1], [1, 1]]) for (let y = 1; y <= 4; y++) put(x, y, z, 'fence_post');
  for (const [x, z] of [[-1, 1], [1, -1]]) for (let y = 2; y <= 4; y++) put(x, y, z, 'fence_post');
  put(0, 4, 0, 'burner');
  for (let y = 5; y <= 8; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(z) < 4) put(x, y, z, 'balloon');
});
// Máy bay: a plank fuselage with a jet in the nose, 2 x 16 wings with ailerons at the tips, a tailplane with elevators and a
// fin, two gear legs under the wing (it sits nose-up, a tail-dragger)
export const PLANE = build(put => {
  for (let z = -7; z <= 4; z++) put(0, 0, z, 'planks');
  put(0, 0, 0, 'anchor_core'); put(0, 1, 1, 'pilot_seat_s'); put(0, 1, -1, 'fuel_tank'); put(0, 0, 5, 'jet_z');
  for (let x = 1; x <= 8; x++) for (const s of [1, -1]) for (const z of [-1, 0]) put(x * s, 0, z, x >= 6 && z === -1 ? 'flap' : 'wing');
  for (let x = 1; x <= 3; x++) for (const s of [1, -1]) put(x * s, 0, -7, 'wing');
  for (const s of [1, -1]) put(s, 0, -8, 'flap');
  put(0, 1, -7, 'rudder_z'); put(0, 2, -7, 'rudder_z');
  put(2, -1, 0, 'planks'); put(-2, -1, 0, 'planks');
});
// Trực thăng: a cabin, a 3 x 3 rotor of upright propellers on a mast, a tail boom with a fin and a tail rotor
export const HELI = build(put => {
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 2; z++) put(x, 0, z, 'planks');
  put(0, 0, 0, 'anchor_core'); put(0, 1, 1, 'pilot_seat_s'); put(-1, 1, 1, 'seat_s'); put(1, 1, 0, 'fuel_tank'); put(0, 1, -1, 'planks');
  for (let x = -1; x <= 1; x++) put(x, 1, 2, 'glass');
  for (let z = -2; z >= -6; z--) put(0, 1, z, 'planks');
  put(0, 2, -6, 'rudder_z'); put(1, 1, -6, 'propeller_air_x'); put(0, 2, -1, 'planks');   // the mast stands behind the core: the core stays reachable
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) put(x, 3, z, 'propeller_air_y');
});
// Chiến hạm: a 12 x 30 steel-plated hull two decks high, a bridge, four screws, two rudders, twin funnels; the guns wait for
// the Bệ Xoay (M9): the barbettes are there, empty
export const WARSHIP = build(put => {
  const W = 6, L = 15;
  for (let x = -W; x < W; x++) for (let z = -L; z < L; z++) put(x, 0, z, 'steel_plate_block');
  for (let y = 1; y <= 2; y++) { for (let x = -W; x < W; x++) for (const z of [-L, L - 1]) put(x, y, z, 'steel_plate_block'); for (let z = -L; z < L; z++) for (const x of [-W, W - 1]) put(x, y, z, 'steel_plate_block'); }
  for (let x = -W + 1; x < W - 1; x++) for (let z = -L + 1; z < L - 1; z++) if (Math.abs(x) > 1 || Math.abs(z) > 3) put(x, 2, z, 'planks');   // the deck
  for (let x = -3; x <= 2; x++) for (let z = -3; z <= 3; z++) for (let y = 3; y <= 5; y++) if (x === -3 || x === 2 || z === -3 || z === 3 || y === 5) put(x, y, z, y === 4 && (z === 3) && Math.abs(x + 0.5) < 2 ? 'glass' : y === 5 ? 'steel_block' : 'steel_plate_block');
  for (const z of [-6, -9]) for (let y = 3; y <= 6; y++) put(0, y, z, y === 6 ? 'black_lacquer' : 'iron_block');
  for (const z of [9, 12]) { for (let x = -1; x <= 0; x++) for (let dz = 0; dz <= 1; dz++) put(x, 3, z + dz, 'steel_block'); }
  put(0, 1, 0, 'anchor_core'); put(0, 3, 2, 'pilot_seat_s'); put(-2, 3, 0, 'seat_s'); put(1, 3, 0, 'seat_s'); put(-2, 3, -2, 'fuel_tank'); put(1, 3, -2, 'fuel_tank');
  for (const x of [-5, -4, -2, 1, 3, 4]) put(x, 0, -L - 1, 'propeller_water_z');
  for (const x of [-3, 2]) put(x, 0, -L - 2, 'rudder_z');
  for (let z = -L + 2; z < L - 2; z += 4) for (const x of [-W, W - 1]) put(x, 2, z, 'lantern');
});
export const DESIGNS = { boat: BOAT, balloon: BALLOON, plane: PLANE, heli: HELI, warship: WARSHIP };
// a design turned k quarter turns about +y (k = 1: the pilot looks east), ids turned with it
import { rotOffset, rotId } from '../vehicle-parts.js?v=20261214a';
export function turned(cells, k) { const o = []; for (let i = 0; i < cells.length; i += 4) { const [x, z] = rotOffset(k, cells[i], cells[i + 2]); o.push(x, cells[i + 1], z, rotId(k, cells[i + 3])); } return o; }
