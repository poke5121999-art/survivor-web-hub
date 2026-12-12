// Server messages over Unity Relay (M3): a message is JSON with typed arrays carried as base64, split into frames
// that fit a relay packet, and put back together on the other side. Frame: [1 kind=7][u16 msg id][u16 index]
// [u16 count][bytes]. Small messages are one frame.
const MAX = 1100;
const TA = { u32: Uint32Array, u16: Uint16Array, u8: Uint8Array, f32: Float32Array };
const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const enc = new TextEncoder(), dec = new TextDecoder();

export function toBytes(m) {
  const json = JSON.stringify(m, (k, v) => {
    if (v instanceof Uint32Array) return { __ta: 'u32', d: b64e(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (v instanceof Uint16Array) return { __ta: 'u16', d: b64e(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (v instanceof Float32Array) return { __ta: 'f32', d: b64e(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (v instanceof Uint8Array) return { __ta: 'u8', d: b64e(v) };
    return v;
  });
  return enc.encode(json);
}
export function fromBytes(u8) {
  return JSON.parse(dec.decode(u8), (k, v) => (v && v.__ta ? new TA[v.__ta](b64d(v.d).buffer) : v));
}
let nextId = 1;
export function frames(m) {
  const b = toBytes(m), n = Math.max(1, Math.ceil(b.length / MAX)), id = nextId++ & 0xffff, out = [];
  for (let i = 0; i < n; i++) {
    const part = b.subarray(i * MAX, Math.min(b.length, (i + 1) * MAX)), f = new Uint8Array(7 + part.length);
    f[0] = 7; f[1] = id >> 8; f[2] = id & 255; f[3] = i >> 8; f[4] = i & 255; f[5] = n >> 8; f[6] = n & 255; f.set(part, 7);
    out.push(f);
  }
  return out;
}
// one per peer: feed frames in arrival order (Relay over WebSocket keeps order), get whole messages out
export class Joiner {
  constructor() { this.parts = new Map(); }
  push(f) {
    if (f[0] !== 7) return null;
    const id = (f[1] << 8) | f[2], i = (f[3] << 8) | f[4], n = (f[5] << 8) | f[6];
    if (n === 1) return fromBytes(f.subarray(7));
    let p = this.parts.get(id); if (!p) { p = { n, got: 0, list: new Array(n) }; this.parts.set(id, p); }
    if (!p.list[i]) { p.list[i] = f.slice(7); p.got++; }
    if (p.got < n) return null;
    this.parts.delete(id);
    const len = p.list.reduce((a, x) => a + x.length, 0), all = new Uint8Array(len); let o = 0; for (const x of p.list) { all.set(x, o); o += x.length; }
    return fromBytes(all);
  }
}
