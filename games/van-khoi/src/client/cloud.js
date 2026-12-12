// Cloud profile and data deletion (M3, D-10): settings and favourites follow the hub account through HubSave
// (`game_saves`, game id `van-khoi`); worlds stay local (IndexedDB, export/import). "Delete game data" removes the
// local database, local keys and the account's cloud row for this game.
const GAME = 'van-khoi';
// Deleting the hub account itself goes through the hub's Edge Function `delete-account` (supabase/functions/). It is
// off until the coordinator has deployed it and the owner says so (Addendum 16); the button only shows when on.
export const ACCOUNT_DELETE = true;   // coordinator 2026-12-12: function deployed, owner approved

export async function deleteAccount() {
  const s = window.HubSession && HubSession.get(), cfg = window.SUPABASE_CONFIG;
  if (!ACCOUNT_DELETE) return { ok: false, why: 'switched off' };
  if (!s || s.kind !== 'member' || !s.accessToken || !cfg || !cfg.url) return { ok: false, why: 'no-account' };
  const r = await fetch(cfg.url.replace(/\/+$/, '') + '/functions/v1/delete-account', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + s.accessToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'DELETE MY ACCOUNT' }) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true } : { ok: false, why: j.error || 'HTTP ' + r.status };
}

export async function loadProfile(settings, save) {
  try {
    if (!window.HubSave || !HubSave.isAvailable || !HubSave.isAvailable()) return { ok: false, why: 'no-account' };
    const r = await HubSave.loadSave(GAME);
    if (!r.ok || !r.found || !r.payload) return { ok: r.ok, why: r.reason || 'empty' };
    const cloud = r.payload;
    if (cloud.settings && (cloud.settings.savedAt || 0) > (settings.savedAt || 0)) { Object.assign(settings, cloud.settings); save(settings, true); return { ok: true, applied: true }; }
    return { ok: true, applied: false };
  } catch (e) { return { ok: false, why: String(e.message || e) }; }
}

// returns what was removed, step by step, so the UI and the smoke test can show it
export async function deleteGameData() {
  const out = { idb: false, local: 0, cloud: 'skipped' };
  await new Promise(res => { const r = indexedDB.deleteDatabase('vankhoi'); r.onsuccess = () => { out.idb = true; res(); }; r.onerror = () => res(); r.onblocked = () => res(); });
  for (const k of Object.keys(localStorage)) if (k.startsWith('vankhoi') || k.startsWith('vk-')) { localStorage.removeItem(k); out.local++; }
  for (const k of Object.keys(sessionStorage)) if (k.startsWith('vk-')) sessionStorage.removeItem(k);
  try {
    const s = window.HubSession && HubSession.get(), cfg = window.SUPABASE_CONFIG;
    if (s && s.kind === 'member' && s.accessToken && cfg && cfg.url) {
      const base = cfg.url.replace(/\/+$/, '') + '/rest/v1/game_saves?game_id=eq.' + GAME;
      const h = { apikey: cfg.anonKey, Authorization: 'Bearer ' + s.accessToken, Prefer: 'return=representation' };
      const del = await fetch(base, { method: 'DELETE', headers: h });
      const after = await fetch(base + '&select=game_id', { headers: h });
      const rows = after.ok ? await after.json() : null;
      out.cloud = del.ok && rows && rows.length === 0 ? 'deleted' : `HTTP ${del.status}, rows left ${rows ? rows.length : '?'}`;
    } else out.cloud = 'no-account';
  } catch (e) { out.cloud = 'error: ' + (e.message || e); }
  return out;
}
