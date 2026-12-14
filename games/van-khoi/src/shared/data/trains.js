// Train consists as blocks (M6): the NPC line's locomotive and open coaches, the minecart and the bamboo raft. Shared: the
// server seats riders by these, the client meshes them. A car is { len (bogey to bogey, m), blocks: [a, y, l, id], seats:
// [[a, y, l]] } in the car frame: a along the track (+a = forward), y up from the rail cell, l to the left of forward.
import { ID } from '../blocks.js?v=20261214c';

function car(len, fill) { const blocks = [], seats = []; fill((a, y, l, id) => blocks.push([a, y, l, typeof id === 'string' ? ID[id] : id]), (a, y, l) => seats.push([a, y, l])); return { len, blocks, seats }; }
const B = (k, a0, a1, y0, y1, l0, l1, id) => { for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let l = l0; l <= l1; l++) k(a, y, l, id); };

// Đầu tàu: black lacquer and brass, a long boiler with a chimney and a steam dome, a red cab with the driver's seat
export const LOCO = car(9, (k, seat) => {
  k(-4, 0, 0, 'bogey_x'); k(4, 0, 0, 'bogey_x');
  B(k, -5, 5, 1, 1, -1, 1, 'black_lacquer');
  B(k, -5, 1, 2, 3, -1, 1, 'black_lacquer'); B(k, -4, 0, 4, 4, 0, 0, 'black_lacquer');
  for (const a of [-3, -1]) B(k, a, a, 2, 3, -1, 1, 'brass');
  k(-5, 2, 0, 'iron_block'); k(-5, 3, 0, 'lantern'); k(-6, 1, 0, 'coupler');
  k(-3, 5, 0, 'iron_block'); k(-3, 6, 0, 'iron_block'); k(0, 5, 0, 'brass');
  B(k, 2, 5, 2, 3, -1, -1, 'lacquer_red'); B(k, 2, 5, 2, 3, 1, 1, 'lacquer_red'); B(k, 5, 5, 2, 3, 0, 0, 'lacquer_red');
  k(3, 3, -1, 'glass'); k(3, 3, 1, 'glass'); k(5, 3, 0, 'glass');
  B(k, 2, 5, 4, 4, -1, 1, 'roof_tile_slab'); k(3, 2, 0, 'train_controls'); k(6, 1, 0, 'coupler');
  seat(3, 2.45, 0);
});
// Toa khách: an open coach: plank floor, lacquered corner posts, a tiled roof, four benches a side
export const COACH = car(9, (k, seat) => {
  k(-4, 0, 0, 'bogey_x'); k(4, 0, 0, 'bogey_x');
  B(k, -5, 5, 1, 1, -1, 1, 'planks'); B(k, -5, 5, 1, 1, 0, 0, 'rug_red');
  for (const a of [-5, 5]) for (const l of [-1, 1]) B(k, a, a, 2, 3, l, l, 'lacquer_post');
  B(k, -5, 5, 4, 4, -1, 1, 'roof_tile_slab'); B(k, -4, 4, 4, 4, 0, 0, 'roof_tile');
  for (const a of [-3, -1, 1, 3]) for (const l of [-1, 1]) { k(a, 2, l, 'bench_x'); seat(a, 2.4, l); }
  for (const a of [-5, 5]) k(a, 2, 0, 'fence_post');
  k(-6, 1, 0, 'coupler');
});
// one engine and one coach: 19.2 m bogey to bogey, 19.8 m over the buffers, so the whole train stands beside a terminal
// platform (27 m, of which ~25 m has track: v7 lays only 12 m past the station) with no car past the buffer stop
export const NPC_CONSIST = [LOCO, COACH];
export const MINECART = { len: 0.01, blocks: [[0, 0, 0, ID.mine_cart]], seats: [[0, 0.55, 0]] };
export const RAFT = { len: 0.01, blocks: [[-1, 0, 0, ID.bamboo_wall], [0, 0, 0, ID.bamboo_wall], [1, 0, 0, ID.bamboo_wall], [-1, 0, 1, ID.bamboo_wall], [0, 0, 1, ID.bamboo_wall], [1, 0, 1, ID.bamboo_wall]], seats: [[0, 0.5, 0.5]], raft: true };
// v8 worlds (one through line, 35 m platforms, 62 m of track past each terminus platform): the full NPC train again, engine
// and two coaches (29.4 m bogey to bogey); v7 worlds keep NPC_CONSIST
export const NPC_CONSIST_3 = [LOCO, COACH, COACH];
// M7, the airship of the first NPC air route (airgen.js): one car, no blocks (the client builds it in code,
// train-models.js buildAirship), its pose the gondola floor's middle on the line's path. Eight seats in the gondola facing
// forward (the bench tops 1.0 m over the path), the pilot's seat at the bow (flag 1: crew only). box: the gondola, for a
// right click [half length, half width, height].
export const AIRSHIP = { len: 2, blocks: [], seats: [[-2.7, 1.38, 0.72], [-2.7, 1.38, -0.72], [-1.0, 1.38, 0.72], [-1.0, 1.38, -0.72], [0.7, 1.38, 0.72], [0.7, 1.38, -0.72], [2.4, 1.38, 0.72], [2.4, 1.38, -0.72], [3.9, 1.38, 0, 1]], air: true, box: [4.8, 1.6, 3.2] };
