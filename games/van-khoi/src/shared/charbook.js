// Addendum 20: the account's characters and their looks. Pure data + a small book kept in the save store (Node tests use
// MemoryStore, the browser IdbStore): one record `_acct/chars` in `world_state` (no new object store, so no IndexedDB
// version bump; world keys all start with `w`, so deleting a world never touches it).
//   look  : { v, body, skin, hair, hairCol, accent }  indices into the tables below (0 of hair / hairCol / accent = the class's own)
//   char  : { id, name, cls, look, worldId, pkey, created, lastPlayed }   pkey: the player record in that world (`${worldId}/${pkey}`)
// Saves from before characters existed: every world becomes one character (pkey 'host', the record the solo player always had)
// with the default look, so nothing is lost and nobody is asked to pick again.
export const BODIES = [
  { id: 'can_doi', vi: 'Cân đối', sx: 1, sz: 1, h: 1, hd: 1 },
  { id: 'manh_mai', vi: 'Mảnh mai', sx: 0.9, sz: 0.93, h: 1.03, hd: 1 },
  { id: 'vam_vo', vi: 'Vạm vỡ', sx: 1.13, sz: 1.08, h: 1.02, hd: 0.97 },
  { id: 'nho_nhan', vi: 'Nhỏ nhắn', sx: 0.97, sz: 0.97, h: 0.9, hd: 1.07 },
];
export const SKINS = [
  { vi: 'Ngà', hex: 0xebc6a2 }, { vi: 'Mật ong', hex: 0xd8a77c }, { vi: 'Bánh mật', hex: 0xc98e6a },
  { vi: 'Nâu đồng', hex: 0xa66f4b }, { vi: 'Nâu trầm', hex: 0x80533a }, { vi: 'Gỗ mun', hex: 0x5a3828 },
];
export const DEFAULT_SKIN = 2;   // the avatar's SKIN before looks existed
export const HAIRS = [
  { id: 'class', vi: 'Theo lớp' }, { id: 'short', vi: 'Ngắn gọn' }, { id: 'tousled', vi: 'Rối gió' }, { id: 'tail', vi: 'Đuôi ngựa' },
  { id: 'topknot', vi: 'Búi tó' }, { id: 'long', vi: 'Xoã dài' }, { id: 'buns', vi: 'Búi đôi' }, { id: 'crop', vi: 'Húi cua' },
];
export const HAIR_COLS = [
  { vi: 'Theo lớp', hex: null }, { vi: 'Đen tuyền', hex: 0x141010 }, { vi: 'Nâu đen', hex: 0x2e2018 }, { vi: 'Hạt dẻ', hex: 0x5c3620 },
  { vi: 'Nâu đỏ', hex: 0x7c3522 }, { vi: 'Vàng rơm', hex: 0xb8995a }, { vi: 'Bạc', hex: 0xbdb9b2 }, { vi: 'Chàm', hex: 0x2b3f73 }, { vi: 'Son', hex: 0x9a2a24 },
];
export const ACCENTS = [
  { vi: 'Theo lớp', trim: null, sash: null }, { vi: 'Vàng kim', trim: 0xd9b25a, sash: 0x7a5a24 }, { vi: 'Son đỏ', trim: 0xd04a32, sash: 0x7a1d16 },
  { vi: 'Ngọc bích', trim: 0x56b893, sash: 0x24584a }, { vi: 'Chàm', trim: 0x6a86cc, sash: 0x22325c }, { vi: 'Bạc', trim: 0xdfe3e8, sash: 0x4a4f56 }, { vi: 'Tím sim', trim: 0xa877c8, sash: 0x4a2a5a },
];
export const LOOK_KEYS = { body: BODIES, skin: SKINS, hair: HAIRS, hairCol: HAIR_COLS, accent: ACCENTS };
export const defaultLook = () => ({ v: 1, body: 0, skin: DEFAULT_SKIN, hair: 0, hairCol: 0, accent: 0 });
// any value (a saved look, a peer's message, undefined) -> a valid look
export function normLook(l) {
  const d = defaultLook(); if (!l || typeof l !== 'object') return d;
  for (const k in LOOK_KEYS) { const v = Number(l[k]); if (Number.isInteger(v) && v >= 0 && v < LOOK_KEYS[k].length) d[k] = v; }
  return d;
}
// five digits (every table is shorter than 10): what co-op peers are told 10 times a second
export const lookCode = l => { const L = normLook(l); return `${L.body}${L.skin}${L.hair}${L.hairCol}${L.accent}`; };
export function decodeLook(code) {
  const s = String(code || ''); if (!/^\d{5}$/.test(s)) return defaultLook();
  return normLook({ body: +s[0], skin: +s[1], hair: +s[2], hairCol: +s[3], accent: +s[4] });
}
export const skinHex = l => SKINS[normLook(l).skin].hex;
export function randomLook(rnd = Math.random) {
  const pick = t => Math.floor(rnd() * t.length);
  return normLook({ body: pick(BODIES), skin: pick(SKINS), hair: 1 + Math.floor(rnd() * (HAIRS.length - 1)), hairCol: 1 + Math.floor(rnd() * (HAIR_COLS.length - 1)), accent: pick(ACCENTS) });
}

// ---- names -------------------------------------------------------------------------------------------------------------
export const NAME_MIN = 2, NAME_MAX = 16;   // 16: the server's limit for a player's name (Server.uniqueName)
export const cleanName = raw => String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
const nameKey = s => cleanName(s).toLocaleLowerCase('vi');
// { ok, name, err }: err describes what is wrong with the name as it is
export function checkName(raw, taken = []) {
  const name = cleanName(raw), len = [...name].length;
  if (!len) return { ok: false, name, err: 'Chưa có tên' };
  if (len < NAME_MIN) return { ok: false, name, err: `Tên quá ngắn: cần ít nhất ${NAME_MIN} ký tự` };
  if (len > NAME_MAX) return { ok: false, name, err: `Tên quá dài: tối đa ${NAME_MAX} ký tự` };
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} '\-]*$/u.test(name)) return { ok: false, name, err: 'Tên có ký tự không dùng được (chỉ chữ, số, dấu cách, gạch nối)' };
  if (!/\p{L}/u.test(name)) return { ok: false, name, err: 'Tên chưa có chữ cái nào' };
  const k = nameKey(name); if (taken.some(t => nameKey(t) === k)) return { ok: false, name, err: 'Tên này đã có nhân vật khác của bạn dùng' };
  return { ok: true, name, err: null };
}
const SYL1 = ['An', 'Bình', 'Cát', 'Dao', 'Đăng', 'Gia', 'Hạ', 'Khang', 'Lam', 'Minh', 'Ngân', 'Phong', 'Quân', 'Sơn', 'Thảo', 'Tùng', 'Uyên', 'Vân', 'Yên', 'Mộc', 'Hiên', 'Lĩnh', 'Trúc', 'Kha'];
const SYL2 = ['Gió', 'Đá', 'Tre', 'Sương', 'Lửa', 'Mây', 'Sóng', 'Sao', 'Thép', 'Ngọc', 'Chàm', 'Đồng', 'Núi', 'Trăng', 'Hồ', 'Rêu'];
export function randomName(taken = [], rnd = Math.random) {
  for (let i = 0; i < 40; i++) { const nm = `${SYL1[Math.floor(rnd() * SYL1.length)]} ${SYL2[Math.floor(rnd() * SYL2.length)]}`; if (checkName(nm, taken).ok) return nm; }
  return 'Lữ Khách ' + Math.floor(rnd() * 900 + 100);
}

// ---- the book ----------------------------------------------------------------------------------------------------------
export const BOOK_STORE = 'world_state', BOOK_KEY = '_acct/chars', MAX_CHARS = 12;
const newId = () => 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
export function normChar(c) {
  return { id: String(c.id), name: cleanName(c.name).slice(0, 32) || 'Lữ Khách', cls: c.cls || null, look: normLook(c.look), worldId: c.worldId || null, pkey: c.pkey || 'host', created: +c.created || Date.now(), lastPlayed: +c.lastPlayed || 0 };
}
export class CharBook {
  constructor(store) { this.store = store; this.d = null; }
  // legacyName: the name the old saves played under (the hub name or 'Thợ Thức')
  async load(legacyName = 'Thợ Thức') {
    const d = await this.store.get(BOOK_STORE, BOOK_KEY);
    if (d && Array.isArray(d.chars)) { this.d = { v: 1, chars: d.chars.map(normChar) }; return this; }
    this.d = { v: 1, chars: [], migrated: Date.now() };
    const worlds = (await this.store.all('worlds')).filter(w => w && w.id && !String(w.name || '').startsWith('__')).sort((a, b) => (a.created || 0) - (b.created || 0));
    for (const w of worlds) {
      const p = await this.store.get('players', `${w.id}/host`), taken = this.d.chars.map(c => c.name);
      let name = cleanName(legacyName).slice(0, NAME_MAX) || 'Thợ Thức'; if (!checkName(name, taken).ok) { for (let k = 2; k < 99; k++) { const nm = name.slice(0, NAME_MAX - 3) + ' ' + k; if (checkName(nm, taken).ok) { name = nm; break; } } }
      this.d.chars.push(normChar({ id: newId() + this.d.chars.length, name, cls: (p && p.cls && p.cls.id) || null, look: p && p.look, worldId: w.id, pkey: 'host', created: w.created, lastPlayed: w.lastPlayed || w.created }));
    }
    await this.save(); return this;
  }
  save() { return this.store.put(BOOK_STORE, BOOK_KEY, this.d); }
  list() { return this.d.chars.slice().sort((a, b) => (b.lastPlayed || b.created) - (a.lastPlayed || a.created)); }
  get(id) { return this.d.chars.find(c => c.id === id) || null; }
  names(except = null) { return this.d.chars.filter(c => c.id !== except).map(c => c.name); }
  check(name, except = null) { return checkName(name, this.names(except)); }
  async create({ name, cls, look, worldId }) {
    if (this.d.chars.length >= MAX_CHARS) throw new Error(`Đã đủ ${MAX_CHARS} nhân vật`);
    const ch = this.check(name); if (!ch.ok) throw new Error(ch.err);
    const id = newId(), c = normChar({ id, name: ch.name, cls, look, worldId, pkey: id, created: Date.now(), lastPlayed: Date.now() });
    this.d.chars.push(c); await this.save(); return c;
  }
  async update(id, patch) { const c = this.get(id); if (!c) throw new Error('Không thấy nhân vật này'); Object.assign(c, normChar({ ...c, ...patch, id })); await this.save(); return c; }
  async touch(id) { const c = this.get(id); if (c) { c.lastPlayed = Date.now(); await this.save(); } }
  async remove(id, withRecord = true) {
    const c = this.get(id); if (!c) return false;
    this.d.chars = this.d.chars.filter(x => x.id !== id); await this.save();
    if (withRecord && c.worldId) await this.store.del('players', `${c.worldId}/${c.pkey}`);
    return true;
  }
  // what a slot shows: level and class from the character's own player record (the class may have been re-picked in game)
  async info(c) {
    const w = c.worldId ? await this.store.get('worlds', c.worldId) : null, p = w ? await this.store.get('players', `${c.worldId}/${c.pkey}`) : null;
    return { world: w ? w.name : null, mode: w ? w.mode : null, level: (p && p.cls && p.cls.level) || 1, tier: (p && p.cls && p.cls.tier) || 1, cls: (p && p.cls && p.cls.id) || c.cls };
  }
}
