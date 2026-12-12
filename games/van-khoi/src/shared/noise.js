// Value noise on an integer lattice with smoothstep fade. No Math.sin/exp/pow: results are identical on every JS engine,
// so a guest can regenerate the host's terrain from the seed alone.
import { hash2, hash3 } from './hash.js?v=20261212c';

const fade = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function value2(x, z, s) {
  const x0 = Math.floor(x), z0 = Math.floor(z), tx = fade(x - x0), tz = fade(z - z0);
  const a = hash2(x0, z0, s) / 4294967296, b = hash2(x0 + 1, z0, s) / 4294967296;
  const c = hash2(x0, z0 + 1, s) / 4294967296, d = hash2(x0 + 1, z0 + 1, s) / 4294967296;
  return lerp(lerp(a, b, tx), lerp(c, d, tx), tz) * 2 - 1;
}

export function value3(x, y, z, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  const tx = fade(x - x0), ty = fade(y - y0), tz = fade(z - z0), k = 1 / 4294967296;
  const c000 = hash3(x0, y0, z0, s) * k, c100 = hash3(x0 + 1, y0, z0, s) * k;
  const c010 = hash3(x0, y0 + 1, z0, s) * k, c110 = hash3(x0 + 1, y0 + 1, z0, s) * k;
  const c001 = hash3(x0, y0, z0 + 1, s) * k, c101 = hash3(x0 + 1, y0, z0 + 1, s) * k;
  const c011 = hash3(x0, y0 + 1, z0 + 1, s) * k, c111 = hash3(x0 + 1, y0 + 1, z0 + 1, s) * k;
  return lerp(lerp(lerp(c000, c100, tx), lerp(c010, c110, tx), ty), lerp(lerp(c001, c101, tx), lerp(c011, c111, tx), ty), tz) * 2 - 1;
}

// Fractal sum, each octave on its own seed so octaves do not correlate. Result roughly in [-1, 1].
export function fbm2(x, z, s, oct) {
  let sum = 0, amp = 1, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += value2(x * f, z * f, s + i * 1013) * amp;
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}
