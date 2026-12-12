// Co-op 2–4 players (M3): the host keeps the authoritative server in its worker and opens a Unity Relay room; each
// guest's messages arrive as frames, are joined and handed to the worker as that peer's connection. A guest talks to
// a RemoteServer that looks like the worker (postMessage / onmessage) but goes over the relay.
import { hostRoom, joinRoom } from '../shared/net/room.js?v=20261212e';
import { frames, Joiner } from '../shared/net/wire.js?v=20261212e';

export const REGION = 'asia-southeast1';   // the owner's players are in Vietnam: PROTOTYPES P3 measured 25 ms here vs 221 ms default

export async function openRoom(game, playerName) {
  const room = await hostRoom({ name: `Vạn Khối · ${playerName}`, isPrivate: true, mart: 'vankhoi', difficulty: 0, region: REGION, playerName, maxPlayers: 4 });
  const joiners = new Map(), link = room.link, stats = { in: 0, out: 0 };
  link.onMessage = (from, f) => {
    let j = joiners.get(from); if (!j) joiners.set(from, j = new Joiner());
    stats.in += f.length; const m = j.push(f); if (m) game.server.postMessage({ t: 'peerIn', peer: from, m });
  };
  link.onPeerLeft = p => { joiners.delete(p); game.server.postMessage({ t: 'peerLeft', peer: p }); };
  const sendTo = (peer, m) => { for (const f of frames(m)) { stats.out += f.length; link.send(peer, f); } };
  // keep the relay seat alive even when nobody talks
  const ping = setInterval(() => { for (const p of link.peers) link.send(p, new Uint8Array([0])); }, 5000);
  return { code: room.code, region: room.region, sendTo, stats, close() { clearInterval(ping); room.close(); } };
}

export class RemoteServer {
  constructor(link) {
    this.link = link; this.onmessage = null; this.joiner = new Joiner(); this.stats = { in: 0, out: 0 };
    link.onMessage = (from, f) => { this.stats.in += f.length; const m = this.joiner.push(f); if (m && this.onmessage) this.onmessage({ data: m }); };
    link.onClose = why => { if (this.onmessage) this.onmessage({ data: { t: 'kick', why: 'host: ' + (why || 'closed') } }); };
  }
  postMessage(m) { for (const f of frames(m)) { this.stats.out += f.length; this.link.send(this.link.hostId, f); } }
  terminate() { this.link.close(); }
}
export async function joinByCode(code, playerName) {
  const r = await joinRoom({ code: String(code).trim().toUpperCase(), playerName });
  return { room: r, server: new RemoteServer(r.link) };
}
