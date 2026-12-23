// M4 machine data (CONTENT §5): power sources, consumers' stress cost, processing recipes. Units: rpm (vòng/phút),
// stress L ("lực"); a consumer uses cost × |rpm|; time is seconds at 16 rpm and scales with 16 / |rpm|.
import { ITEM } from './items.js?v=20261223a';

// sources: rpm and stress capacity. waterwheel needs water touching it; windmill: 32 L per sail (≤ 16) in its plane;
// steam engine: capacity per boiler block (≤ 4 levels), burns coal in the boiler; combustion engine burns fuel oil
export const SOURCES = {
  waterwheel: { rpm: 8, cap: 256 },
  windmill: { rpm: 6, capPerSail: 32, maxSails: 16 },
  steam_engine: { rpmPerLevel: 16, capPerLevel: 1024, maxLevel: 4, burn: 20 },          // one coal per 20 s per level
  combustion_engine: { rpm: 64, cap: 2048, burn: 30 },                                     // one fuel oil per 30 s
};
// stress per rpm
export const COST = { belt: 1 / 16, arm: 2, crusher: 8, press: 8, mixer: 4, washer: 4, oil_well: 8, funnel: 0, splitter: 0 };
export const OIL_WELL = { everyS: 10, ground: ['redsand', 'redrock'] };   // one crude oil per 10 s at 16 rpm, standing on the red desert
// processing: input stacks → outputs; time at 16 rpm
const r = (machine, inp, out, time, extra = {}) => ({ machine, in: inp.map(([k, n]) => [ITEM[k], n]), out: out.map(([k, n]) => [ITEM[k], n]), time, ...extra });
export const PROCESS = [
  r('crusher', [['raw_iron', 1]], [['iron_dust', 2]], 4), r('crusher', [['raw_copper', 1]], [['copper_dust', 2]], 4),
  r('crusher', [['raw_tin', 1]], [['tin_dust', 2]], 4), r('crusher', [['coal', 1]], [['coal_dust', 2]], 3),
  r('crusher', [['sulfur', 1]], [['sulfur_dust', 2]], 3), r('crusher', [['cobble', 1]], [['gravel', 1]], 3), r('crusher', [['gravel', 1]], [['sand', 1]], 3),
  r('press', [['iron_ingot', 1]], [['iron_plate', 1]], 3), r('press', [['copper_ingot', 1]], [['copper_plate', 1]], 3),
  r('press', [['brass_ingot', 1]], [['brass_plate', 1]], 3), r('press', [['steel_ingot', 1]], [['steel_plate', 1]], 4),
  r('mixer', [['copper_dust', 3], ['tin_dust', 1]], [['bronze_ingot', 4]], 6), r('mixer', [['copper_dust', 2], ['silver_dust', 1]], [['brass_ingot', 3]], 6),
  r('mixer', [['sulfur_dust', 1], ['coal_dust', 2], ['saltpeter', 2]], [['gunpowder', 4]], 5), r('mixer', [['coal_dust', 2], ['sulfur_dust', 1], ['sand', 1]], [['fuel_oil', 1]], 8),
  r('mixer', [['sand', 2], ['gravel', 2], ['lime', 1]], [['concrete', 4]], 4),
  // M8 explosives chain (GDD §3.6): acid needs water touching the mixer (like the washer); high explosive from powder and acid
  r('mixer', [['sulfur_dust', 2]], [['acid', 1]], 6, { water: true }), r('mixer', [['gunpowder', 3], ['acid', 1]], [['high_explosive', 2]], 8),
  // dyes from flowers and gems (CONTENT §16); washing (needs water touching the washer) gives half as much again
  r('crusher', [['flower_red', 1]], [['dye_red', 2]], 2), r('crusher', [['flower_yellow', 1]], [['dye_yellow', 2]], 2), r('crusher', [['flower_blue', 1]], [['dye_blue', 2]], 2),
  r('crusher', [['jade_gem', 1]], [['dye_jade', 4]], 3), r('crusher', [['coal_dust', 1]], [['dye_black', 1]], 2), r('crusher', [['limestone', 1]], [['lime', 1]], 3),
  r('washer', [['iron_dust', 2]], [['iron_dust_w', 3]], 3), r('washer', [['copper_dust', 2]], [['copper_dust_w', 3]], 3), r('washer', [['tin_dust', 2]], [['tin_dust_w', 3]], 3),   // washed dust is a new item: not washable again
  r('washer', [['gravel', 1]], [['sand', 1]], 2),
  r('refinery', [['crude_oil', 2]], [['fuel_oil', 3]], 6, { heat: true }),
  // the smelter is heated (coal) not driven: time is real seconds
  r('smelter', [['iron_dust', 1]], [['iron_ingot', 1]], 3, { heat: true }), r('smelter', [['copper_dust', 1]], [['copper_ingot', 1]], 3, { heat: true }),
  r('smelter', [['tin_dust', 1]], [['tin_ingot', 1]], 3, { heat: true }), r('smelter', [['iron_dust', 2], ['coal_dust', 1]], [['steel_ingot', 1]], 6, { heat: true }),
  r('smelter', [['silver_dust', 1]], [['silver_ingot', 1]], 3, { heat: true }),
  r('smelter', [['iron_dust_w', 1]], [['iron_ingot', 1]], 3, { heat: true }), r('smelter', [['copper_dust_w', 1]], [['copper_ingot', 1]], 3, { heat: true }), r('smelter', [['tin_dust_w', 1]], [['tin_ingot', 1]], 3, { heat: true }),
];
export const SMELTER_FUEL_S = 12;   // seconds of heat per coal (or coal dust)
// belt: items per tile and speed in tiles per second per rpm
export const BELT = { perTile: 4, tilesPerSecPerRpm: 1 / 16 };
export const ARM = { swingS: 0.8 };   // one item per swing at 16 rpm
export const DEPOT_SLOTS = 81;
