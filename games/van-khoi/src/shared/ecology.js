// Cheap far simulation of wildlife (Addendum 10): each 64 × 64 m region keeps population counts per species and a
// grass level; one step per game hour applies logistic growth on the region's carrying capacity, grazing, and
// predation (fox ← duck, wolf ← buffalo (deer, goat and hen join the herbivores; the extra prey sets stay one per predator), crane ← carp). Creatures near players are real entities (server/mobs.js);
// when they despawn their count folds back into the region, and spawning draws from it. Deterministic per seed.
import { hash2 } from './hash.js?v=20261212e';

export const REGION = 64;
// carrying capacity per region (K) and growth rates per game day; predators: prey and how many prey one predator eats per day
export const ECO = {
  buffalo_wind: { K: 8, r: 0.06, grass: 0.012 },
  duck_reed: { K: 16, r: 0.14, grass: 0.002 },
  boar_moss: { K: 8, r: 0.08, grass: 0.008 },
  deer_spot: { K: 8, r: 0.06, grass: 0.0015 },
  goat_crag: { K: 6, r: 0.06, grass: 0.001 },
  hen_forest: { K: 14, r: 0.14, grass: 0.0004 },
  crane_mist: { K: 4, r: 0.05, prey: 'carp_gold', eat: 0.5 },
  carp_gold: { K: 24, r: 0.2 },
  fox_ember: { K: 4, r: 0.05, prey: 'duck_reed', eat: 0.35 },
  wolf_ash: { K: 4, r: 0.04, prey: 'buffalo_wind', eat: 0.08 },
};
export const ECO_SPECIES = Object.keys(ECO);

export function newRegion(seed, rx, rz) {
  const n = {}; for (const sp of ECO_SPECIES) n[sp] = ECO[sp].K * (0.5 + (hash2(rx * 31 + ECO_SPECIES.indexOf(sp), rz, seed + 991) % 1000) / 2000);
  return { v: 1, n, grass: 1, day: 0 };
}

// advance one region by `days` game days in hourly steps
export function stepRegion(R, days) {
  const steps = Math.max(1, Math.round(days * 24)), h = days / steps;
  for (let s = 0; s < steps; s++) {
    const n = R.n, g = R.grass;
    // grazing lowers grass; grass regrows toward 1
    let graze = 0; for (const sp of ECO_SPECIES) if (ECO[sp].grass) graze += ECO[sp].grass * n[sp];
    R.grass = Math.max(0, Math.min(1, g + h * (0.5 * (1 - g) - graze * g)));
    for (const sp of ECO_SPECIES) {
      const E = ECO[sp]; let K = E.K;
      if (E.grass) K *= 0.3 + 0.7 * R.grass;                                   // herbivores need grass
      if (E.prey) K *= Math.min(1.2, 0.2 + n[E.prey] / ECO[E.prey].K);          // predators need prey
      let dn = E.r * n[sp] * (1 - n[sp] / Math.max(0.01, K));
      if (E.prey) { const eaten = Math.min(n[E.prey] * 0.5, E.eat * n[sp] * n[E.prey] / (n[E.prey] + ECO[E.prey].K * 0.3)); n[E.prey] -= eaten * h; }
      if (n[sp] < 0.3 * E.K) dn += 0.03 * E.K;                                 // animals wander in from neighbouring regions
      n[sp] = Math.max(0.05, n[sp] + dn * h);
    }
  }
  R.day += days;
  return R;
}
