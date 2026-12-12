// Regional weather (Addendum 12): deterministic from (seed, x, z, game time), so every co-op client and the server
// agree without sending anything. Weather fronts are noise fields that drift with a slowly turning wind; a front
// brings rain, its core brings a thunderstorm; mornings near water bring fog. Cheap: a few value-noise samples.
import { value2, fbm2 } from './noise.js?v=20261212d';

const FRONT = 900;          // metres across a typical front
export function windAt(seed, days) { const a = value2(days * 0.35, 0.5, seed + 4401) * Math.PI; return [Math.cos(a) * 9, Math.sin(a) * 9]; }   // m per game-minute scale
// days: game days since the world began (fractional)
export function weatherAt(seed, x, z, days) {
  const w = windAt(seed, days), drift = days * 60 * 20;   // a front crosses ~1 km in about an hour of real play
  const u = (x - w[0] * drift / 9 * 0.12) / FRONT, v = (z - w[1] * drift / 9 * 0.12) / FRONT;
  const wet = fbm2(u, v, seed + 4402, 3) * 0.8 + value2(days * 0.5, 7.5, seed + 4403) * 0.45;   // fronts + a regional wet/dry spell
  const rain = clamp01((wet - 0.18) * 3.2);
  const storm = clamp01((wet - 0.36) * 5) * clamp01(value2(u * 3, v * 3, seed + 4404) * 2 + 0.6);
  const hour = (days % 1) * 24;
  const morning = hour > 4.5 && hour < 9 ? 1 - Math.abs(hour - 6.5) / 2.5 : 0;
  const fog = clamp01(Math.max(rain * 0.35, morning * clamp01(fbm2(x / 400 + Math.floor(days) * 3.1, z / 400, seed + 4405, 2) * 2 + 0.3)));
  return { rain, storm, fog, wind: w, kind: storm > 0.3 ? 'storm' : rain > 0.25 ? 'rain' : fog > 0.3 ? 'fog' : 'clear' };
}
// the barometer: what the next day brings at this place, in quarter-day steps
export function forecast(seed, x, z, days) { return [0, 0.25, 0.5, 0.75, 1].map(d => ({ at: days + d, ...weatherAt(seed, x, z, days + d) })); }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
