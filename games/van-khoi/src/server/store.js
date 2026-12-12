// World storage. IndexedDB in browsers (inside the server worker), a Map in Node tests.
// Stores: worlds (meta), chunks (per column: edits as Uint32Array [index, value, ...]), players.
const DB = 'vankhoi', VER = 2;
// v2 (M2): containers (chests, furnaces), entities, regions (ecology counts), world_state, towns, quests, vehicles, trains
export const STORES = ['worlds', 'chunks', 'players', 'containers', 'entities', 'regions', 'world_state', 'towns', 'quests', 'vehicles', 'trains'];
export class MemoryStore {
  constructor() { this.t = Object.fromEntries(STORES.map(s => [s, new Map()])); }
  async get(store, key) { const v = this.t[store].get(key); return v === undefined ? undefined : structuredClone(v); }
  async put(store, key, value) { this.t[store].set(key, structuredClone(value)); }
  async del(store, key) { this.t[store].delete(key); }
  async keys(store, prefix = '') { return [...this.t[store].keys()].filter(k => k.startsWith(prefix)); }
  async all(store) { return [...this.t[store].values()].map(v => structuredClone(v)); }
  async putMany(store, entries) { for (const [k, v] of entries) await this.put(store, k, v); }
}
export class IdbStore {
  static open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const db = r.result; for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
      r.onsuccess = () => { const s = new IdbStore(); s.db = r.result; s.db.onversionchange = () => s.db.close(); res(s); };   // an older tab must let a newer one upgrade
      r.onblocked = () => console.warn('IndexedDB upgrade waiting for another tab to close');
      r.onerror = () => rej(r.error);
    });
  }
  tx(store, mode, f) { return new Promise((res, rej) => { const t = this.db.transaction(store, mode), o = t.objectStore(store); const out = f(o); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); }
  get(store, key) { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  put(store, key, value) { return this.tx(store, 'readwrite', o => { o.put(value, key); }); }
  putMany(store, entries) { return this.tx(store, 'readwrite', o => { for (const [k, v] of entries) o.put(v, k); }); }
  del(store, key) { return this.tx(store, 'readwrite', o => { o.delete(key); }); }
  keys(store, prefix = '') { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).getAllKeys(); r.onsuccess = () => res(r.result.filter(k => String(k).startsWith(prefix))); r.onerror = () => rej(r.error); }); }
  all(store) { return new Promise((res, rej) => { const r = this.db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
}
