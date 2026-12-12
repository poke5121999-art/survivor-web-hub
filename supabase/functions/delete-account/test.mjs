// Offline tests for delete-account against a fake Supabase (no network, no real keys).
// Run: node --experimental-strip-types --test supabase/functions/delete-account/test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, CONFIRM } from './index.ts';

const ID = '11111111-2222-3333-4444-555555555555', OTHER = '99999999-2222-3333-4444-555555555555';
const cfg = { url: 'https://x.supabase.co', anonKey: 'anon', serviceKey: 'service', enabled: true };
function fake({ userOk = true, savesOk = true, delOk = true } = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', auth: init.headers && init.headers.Authorization });
    if (url.endsWith('/auth/v1/user')) return new Response(JSON.stringify(userOk ? { id: ID } : { msg: 'bad jwt' }), { status: userOk ? 200 : 401 });
    if (url.includes('/rest/v1/game_saves')) return new Response(null, { status: savesOk ? 204 : 500 });
    if (url.includes('/auth/v1/admin/users/')) return new Response('{}', { status: delOk ? 200 : 500 });
    return new Response('?', { status: 404 });
  };
  return { f, calls };
}
const req = (body, token = 'user-token', method = 'POST') => new Request('https://fn/delete-account', {
  method, headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {}, body: method === 'POST' ? JSON.stringify(body) : undefined,
});

test('switched off by default: 503 and no call goes out', async () => {
  const { f, calls } = fake();
  const r = await handle(req({ confirm: CONFIRM }), { ...cfg, enabled: false }, f);
  assert.equal(r.status, 503); assert.equal(calls.length, 0);
});
test('no token: 401; no confirmation: 400; nothing deleted', async () => {
  const { f, calls } = fake();
  assert.equal((await handle(req({ confirm: CONFIRM }, ''), cfg, f)).status, 401);
  assert.equal((await handle(req({}), cfg, f)).status, 400);
  assert.equal(calls.length, 0);
});
test('an invalid or expired token is refused before any delete', async () => {
  const { f, calls } = fake({ userOk: false });
  assert.equal((await handle(req({ confirm: CONFIRM }), cfg, f)).status, 401);
  assert.deepEqual(calls.map(c => c.method), ['GET']);
});
test('deletes only the caller: the id comes from the token, a user id in the body is ignored', async () => {
  const { f, calls } = fake();
  const r = await handle(req({ confirm: CONFIRM, user_id: OTHER, id: OTHER }), cfg, f);
  assert.equal(r.status, 200); assert.equal((await r.json()).deleted, ID);
  const dels = calls.filter(c => c.method === 'DELETE');
  assert.equal(dels.length, 2);
  assert.ok(dels[0].url.endsWith(`game_saves?user_id=eq.${ID}`)); assert.ok(dels[1].url.endsWith(`/admin/users/${ID}`));
  assert.ok(!calls.some(c => c.url.includes(OTHER)));
  assert.equal(calls[0].auth, 'Bearer user-token'); assert.equal(dels[1].auth, 'Bearer service');
});
test('if the saves cannot be deleted the account is kept', async () => {
  const { f, calls } = fake({ savesOk: false });
  assert.equal((await handle(req({ confirm: CONFIRM }), cfg, f)).status, 502);
  assert.ok(!calls.some(c => c.url.includes('/admin/users/')));
});
test('CORS preflight and wrong method', async () => {
  const { f } = fake();
  assert.equal((await handle(new Request('https://fn', { method: 'OPTIONS' }), cfg, f)).status, 204);
  assert.equal((await handle(req(null, 'x', 'GET'), cfg, f)).status, 405);
});
