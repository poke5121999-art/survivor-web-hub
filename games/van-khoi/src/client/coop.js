// Co-op 2–4 players (M3): the host keeps the authoritative server in its worker and opens a Unity Relay room; each
// guest's messages arrive as frames, are joined and handed to the worker as that peer's connection. A guest talks to
// a RemoteServer that looks like the worker (postMessage / onmessage) but goes over the relay.
//
// Leaving and coming back (acceptance M3, blocker 2): a guest that closes the tab says `bye` and leaves the lobby
// (keepalive fetch); the host drops a guest that has been silent for 8 s and frees its lobby seat; a guest that is
// still listed as a member when it rejoins goes straight back in through the relay code it saved; the host closing
// tells every guest; a guest that hears nothing from the host for 8 s is told the room is gone.
import { hostRoom, joinRoom } from '../shared/net/room.js?v=20261214c';
import { frames, Joiner } from '../shared/net/wire.js?v=20261214c';

export const REGION = 'asia-southeast1';   // the owner's players are in Vietnam: PROTOTYPES P3 measured 25 ms here vs 221 ms default
const SILENT_S = 8, AWAY_S = 2.5, HELLO_RETRY_MS = 700, LAST = 'vk-lastroom';

export async function openRoom(game, playerName) {
  const room = await hostRoom({ name: `Vạn Khối · ${playerName}`, isPrivate: true, mart: 'vankhoi', difficulty: 0, region: REGION, playerName, maxPlayers: 4 });
  const joiners = new Map(), seen = new Map(), uids = new Map(), who = new Map(), away = new Set(), link = room.link, stats = { in: 0, out: 0 };
  const drop = (p, why) => {
    if (!seen.has(p)) return;
    seen.delete(p); joiners.delete(p); who.delete(p); away.delete(p); link.peers.delete(p); game.server.postMessage({ t: 'peerLeft', peer: p });   // and stop pinging it
    if (uids.has(p)) { room.free(uids.get(p)); uids.delete(p); }
    // never disconnect at the relay: it hands the same peer id to the guest when it comes back, and a dropped id stays
    // deaf; the relay forgets a closed websocket by itself
    if (why) console.info('[coop] dropped', p, why);
  };
  link.onMessage = (from, f) => {
    if (!seen.has(from) && f[0] !== 7) return;   // a keepalive from a tab that already said bye
    if (!seen.has(from)) console.info('[coop] host: new peer', from, 'known', [...seen.keys()].length);
    seen.set(from, performance.now());
    if (away.delete(from)) game.server.postMessage({ t: 'peerAway', peer: from, on: false });   // heard from it again
    let j = joiners.get(from); if (!j) joiners.set(from, j = new Joiner());
    stats.in += f.length; const m = j.push(f); if (!m) return;
    if (m.t === 'hello' && m.uid) uids.set(from, m.uid);
    // the same player coming back on a new relay seat: free the old seat now instead of waiting for it to go silent (acceptance M5 #9)
    if (m.t === 'hello' && m.player) { for (const [q, who0] of who) if (q !== from && who0 === m.player) drop(q, 'replaced'); who.set(from, m.player); }
    game.server.postMessage({ t: 'peerIn', peer: from, m });
    if (m.t === 'bye') drop(from);
  };
  link.onPeerLeft = p => drop(p, 'relay');
  link.onClose = why => { console.info('[coop] host relay closed:', why); for (const p of [...seen.keys()]) drop(p, 'relay closed'); game.toast && game.toast('Phòng co-op đã đóng', String(why)); };
  const sendTo = (peer, m) => { for (const f of frames(m)) { stats.out += f.length; link.send(peer, f); } };
  // keep the relay seat alive even when nobody talks; drop guests that went silent
  const ping = setInterval(() => {
    for (const p of link.peers) link.send(p, new Uint8Array([0]));
    const now = performance.now(); for (const [p, t] of seen) { if (now - t > SILENT_S * 1000) drop(p, 'silent'); else if (now - t > AWAY_S * 1000 && !away.has(p)) { away.add(p); game.server.postMessage({ t: 'peerAway', peer: p, on: true }); } }   // quiet for 2.5 s: its body is safe until it is back
  }, 1000);
  let closed = false;
  const close = (keepalive = false) => {
    if (closed) return; closed = true; clearInterval(ping);
    for (const p of link.peers) sendTo(p, { t: 'kick', why: 'host left' });
    setTimeout(() => room.close(keepalive), keepalive ? 0 : 150);
  };
  addEventListener('pagehide', () => close(true));
  return { code: room.code, region: room.region, sendTo, stats, peers: () => seen.size, close };
}

export class RemoteServer {
  constructor(link, room) {
    this.link = link; this.room = room; this.onmessage = null; this.joiner = new Joiner(); this.stats = { in: 0, out: 0 }; this.heard = performance.now(); this.gone = false;
    link.onMessage = (from, f) => { this.heard = performance.now(); this.stats.in += f.length; const m = this.joiner.push(f); if (m && this.onmessage) this.onmessage({ data: m }); };
    link.onClose = why => this.lost('host: ' + (why || 'closed'));
    this.watch = setInterval(() => { if (performance.now() - this.heard > SILENT_S * 1000) this.lost('host left'); else if (!this.left) this.link.send(this.link.hostId, new Uint8Array([0])); }, 1000);   // a keepalive even when the game loop sleeps
    addEventListener('pagehide', () => this.leave(true));
  }
  lost(why) { console.info('[coop] guest lost:', why, 'heard', ((performance.now() - this.heard) / 1000).toFixed(1), 's ago, bytes in', this.stats.in); if (this.gone) return; this.gone = true; clearInterval(this.watch); if (this.onmessage) this.onmessage({ data: { t: 'kick', why } }); }
  postMessage(m) {
    for (const f of frames(m)) { this.stats.out += f.length; this.link.send(this.link.hostId, f); }
    // the relay can lose the very first frames of a fresh seat; say hello again every 0.7 s until the host answers
    if (m.t === 'hello' && !this.helloRetry) this.helloRetry = setInterval(() => { if (this.stats.in > 0 || this.gone || this.left) { clearInterval(this.helloRetry); return; } console.info('[coop] hello again'); for (const f of frames(m)) this.link.send(this.link.hostId, f); }, HELLO_RETRY_MS);
  }
  leave(keepalive = false) {
    if (this.left) return; this.left = true; clearInterval(this.watch);
    try { this.postMessage({ t: 'bye' }); } catch { /* link down */ }
    try { this.room.leave(keepalive); } catch { /* lobby gone */ }
    try { localStorage.removeItem(LAST); } catch { /* private mode */ }
    setTimeout(() => this.link.close(), keepalive ? 0 : 200);
  }
  terminate() { this.leave(); }
}

// Unity's lobby errors, said plainly
export function joinError(e) {
  const s = String(e && e.message || e);
  if (/lobby is full|16004/.test(s)) return 'Phòng đã đủ 4 người.';
  if (/not found|404|16001/.test(s)) return 'Không tìm thấy phòng có mã này (mã sai, hoặc chủ phòng đã đóng phòng).';
  if (/room has no relay/.test(s)) return 'Phòng chưa sẵn sàng, thử lại sau vài giây.';
  if (/Failed to fetch|NetworkError/.test(s)) return 'Không kết nối được máy chủ phòng (mạng?).';
  return 'Không vào được phòng.';
}

export async function joinByCode(code, playerName) {
  code = String(code).trim().toUpperCase();
  // a fresh anonymous Unity player every time: after an F5 the old one is still a lobby member and its relay peer id
  // would be the dead tab's; the game identity is playerId (localStorage), not the Unity player
  try { sessionStorage.removeItem('vk-ugs-session'); } catch { /* private mode */ }
  let r; console.info('[coop] joining', code);
  try { r = await joinRoom({ code, playerName }); console.info('[coop] joined lobby + relay'); }
  catch (e) {
    // still a member from a tab that died: go back in through the relay code saved last time
    const last = (() => { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch { return null; } })();
    console.info('[coop] join failed:', String(e.message).slice(0, 120), 'saved room:', !!last);
    if (/already a member/.test(String(e.message)) && last && last.code === code) r = await joinRoom({ lobbyId: last.lobbyId, relay: last.relay, lobbyCode: code, playerName });
    else throw e;
  }
  try { localStorage.setItem(LAST, JSON.stringify({ code, lobbyId: r.lobby.id, relay: r.relay })); } catch { /* private mode */ }
  return { room: r, server: new RemoteServer(r.link, r), uid: r.uid };
}
