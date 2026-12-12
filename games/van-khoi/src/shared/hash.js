// Deterministic integer hashes. Only integer ops and IEEE + - * /, so every browser and Node agree bit for bit.
export function mix32(h) {
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
export function hash2(x, z, s) {
  return mix32((Math.imul(x | 0, 0x1f1f1f1f) ^ Math.imul(z | 0, 0x2545f491) ^ Math.imul(s | 0, 0x9e3779b1)) | 0);
}
export function hash3(x, y, z, s) {
  return mix32((Math.imul(x | 0, 0x1f1f1f1f) ^ Math.imul(y | 0, 0x3c6ef372) ^ Math.imul(z | 0, 0x2545f491) ^ Math.imul(s | 0, 0x9e3779b1)) | 0);
}
export const hash2f = (x, z, s) => hash2(x, z, s) / 4294967296;
export const hash3f = (x, y, z, s) => hash3(x, y, z, s) / 4294967296;
export function digest(arr, h = 0x811c9dc5) {
  const u8 = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
