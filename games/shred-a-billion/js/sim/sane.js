// Save sanitizers (drop 9): everything restored from a save goes through these, so a corrupt, hand-edited or
// old-rev save can never hang a loop, NaN-propagate or throw on every frame. Bad values fall back to a default
// instead of wiping the run. JSON turns NaN/Infinity into null, so null is the common corrupt value.
export const num = (v, d = 0, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && Number.isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
export const int = (v, d = 0, lo = -2147483648, hi = 2147483647) => Math.trunc(num(v, d, lo, hi));
export const tally = (v) => Array.isArray(v) && v.length === 6 ? v.map(x => num(x, 0, 0, 1e15)) : [0, 0, 0, 0, 0, 0];
export const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
// a map of id -> count (upgrade levels, ranks, perks): drops non-finite or negative entries
export const counts = (v, hi = 1e6) => { const o = {}; for (const [k, x] of Object.entries(obj(v))) { const n = num(x, -1); if (n >= 0) o[k] = Math.min(hi, n); } return o; };
export const vec3 = (v) => Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(x => typeof x === 'number' && Number.isFinite(x));
export const strs = (v) => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
// run one subsystem's load; a throw resets only that subsystem and is reported (the rest of the run survives)
export function guard(name, fn, reset, report) { try { fn(); return true; } catch (e) { try { reset(); } catch (e2) { } if (report) report(name, e); return false; } }
