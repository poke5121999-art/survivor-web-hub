// Difficulty by distance from the starting village (PR-6.2, PROGRESSION §6). Pure: server, tests and the journal read it.
// 0-250 m: tier 1 only; 250-800 m: tiers 1-2; beyond: tiers 2-3. A creature's tier sets its level, HP, damage, which
// elites can show up and how rich its loot is.
export const BANDS = [{ to: 250, tiers: [1, 1] }, { to: 800, tiers: [1, 2] }, { to: Infinity, tiers: [2, 3] }];
export function tierRange(dist) { for (const b of BANDS) if (dist < b.to) return b.tiers; return BANDS[BANDS.length - 1].tiers; }
// r in [0,1): the tier of one creature spawned at that distance
export function rollTier(dist, r) { const [lo, hi] = tierRange(dist); return lo + Math.min(hi - lo, Math.floor(r * (hi - lo + 1))); }
// lvl: creature level range; hp/dmg: multipliers; coins: multiplier; gear: rarity bonus for gear drops; elite: chance of
// a Tinh Anh / Thủ Lĩnh among hostiles (tier 1 has no Thủ Lĩnh)
export const TIER = {
  1: { lvl: [1, 6], hp: 1, dmg: 1, coins: 1, gear: 0, elite: [0.055, 0] },
  2: { lvl: [6, 14], hp: 1.5, dmg: 1.3, coins: 1.5, gear: 0.5, elite: [0.055, 0.015] },
  3: { lvl: [14, 24], hp: 2.2, dmg: 1.7, coins: 2.2, gear: 1.2, elite: [0.09, 0.04] },
  // M7: kỷ 4 creatures of the sky and the water (sky.js spawns them with this tier; no distance band rolls it). Their data
  // already carries kỷ 4 HP and damage, so the multipliers stay 1.
  4: { lvl: [40, 50], hp: 1, dmg: 1.6, coins: 2.6, gear: 1.5, elite: [0, 0] },
};
export const distFrom = (x, z, centre = [0, 0]) => Math.hypot(x - centre[0], z - centre[1]);
