// Drop 14: the chest cosmetic sets, read from the ORIGINAL PROJECT (~/shred-ref/step0/step0.md): Game.Cosmetics.CosmeticCatalog
// Paints[13] / Liveries[13] / Trails[10] in CosmeticLook byte order (index 0 none, 1..8 the chest set, 9 the gold piece,
// 10..12 the Supporter Pack, not offered: no DLC); ChestSets: chest 2 opens Paint, 3 Livery, 4 Trail, 5 Gold (SetChestShow).
// Colours (sRGB, as the materials store them): Paint = ToolPaint Main / Second, Livery = DroneLivery Body / Tip, Trail =
// AvatarTrail styles (start colour white, tint from the texture: the swatch is the texture's colour [inferred]).
// Retargeted to the Lóc Cóc robot (owner override): Paint paints the robot's body (Main) and its decal (Second); Livery its
// trim (Body) and accent glow (Tip); Trail the sparkles its steps and jetpack leave. Index 0 keeps the robot's factory look.
import { num } from './sane.js';

export const SET_LEVEL = { paint: 2, livery: 3, trail: 4, gold: 5 };
export const PAINT_SET = [
  ['none', [0.49, 0.482, 0.298], [0.949, 0.89, 0.737]], ['fire_sale', [0.784, 0.216, 0.184], [0.945, 0.925, 0.882]], ['getaway', [0.141, 0.149, 0.173], [0.722, 0.196, 0.173]],
  ['mint', [0.498, 0.812, 0.682], [0.953, 0.922, 0.827]], ['yellow_cab', [0.949, 0.761, 0.188], [0.137, 0.141, 0.165]], ['bubblegum', [0.933, 0.561, 0.722], [0.549, 0.78, 0.933]],
  ['army', [0.42, 0.451, 0.282], [0.788, 0.714, 0.541]], ['chrome', [0.914, 0.925, 0.949], [0.424, 0.447, 0.494]], ['night_shift', [0.141, 0.188, 0.369], [0.184, 0.718, 0.659]],
  ['gold', [1, 0.816, 0.416], [0.165, 0.141, 0.125]]];
export const LIVERY_SET = [
  ['none', [0.659, 0.6, 0.416], [1, 0.753, 0.42]], ['police', [0.949, 0.949, 0.933], [0.847, 0.208, 0.184]], ['bumblebee', [0.949, 0.761, 0.188], [0.949, 0.761, 0.188]],
  ['ice_cream', [0.957, 0.663, 0.776], [0.91, 0.314, 0.247]], ['stealth', [0.165, 0.173, 0.192], [0.761, 0.231, 0.2]], ['tropical', [0.184, 0.718, 0.659], [0.949, 0.824, 0.231]],
  ['greenback', [0.369, 0.608, 0.416], [0.914, 0.698, 0.235]], ['cherry', [0.784, 0.216, 0.184], [0.949, 0.949, 0.933]], ['snow_day', [0.957, 0.965, 0.973], [0.498, 0.714, 0.902]],
  ['gold', [1, 0.816, 0.416], [1, 1, 1]]];
export const TRAIL_SET = [
  ['none', null, null], ['pixie', [0.78, 0.6, 1], [1, 0.95, 0.65]], ['bubbles', [0.62, 0.9, 1], [1, 1, 1]], ['hearts', [1, 0.35, 0.48], [1, 0.7, 0.77]],
  ['cash', [1, 0.77, 0.24], [0.64, 0.26, 0.11]], ['confetti', [1, 0.31, 0.63], [0.31, 0.82, 1]], ['smoke', [0.6, 0.6, 0.63], [0.85, 0.85, 0.86]],
  ['stars', [1, 0.95, 0.66], [1, 1, 1]], ['rainbow', [1, 0.35, 0.35], [0.35, 1, 0.78]], ['gold', [1, 0.83, 0.09], [1, 0.96, 0.75]]];
export const SETS = { paint: PAINT_SET, livery: LIVERY_SET, trail: TRAIL_SET };
export const GOLD_ITEM = 9;

// may this item of this set be worn? (flags: the game's world flags)
export function setOk(flags, kind, i) {
  if (!(i >= 0 && i < SETS[kind].length)) return false;
  if (i === 0) return true;
  return flags.has(`chest.${i === GOLD_ITEM ? SET_LEVEL.gold : SET_LEVEL[kind]}.open`);
}
export function freshLook() { return { paint: 0, livery: 0, trail: 0 }; }
export function loadLook(s) {
  const L = freshLook(); if (!s || typeof s !== 'object') return L;
  for (const k of ['paint', 'livery', 'trail']) L[k] = num(s[k], 0, 0, SETS[k].length - 1) | 0;
  return L;
}
