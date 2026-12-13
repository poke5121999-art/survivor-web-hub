// Worker entry: one Server, the local player on the worker's own port. (Co-op guests join over Relay in M3.)
import { Server } from './server.js?v=20261213d';
import { IdbStore } from './store.js?v=20261213d';
let server = null, cid = 0;
const peers = new Map();   // relay peer id -> server connection id (co-op guests, M3)
const log = (level, msg) => postMessage({ t: 'log', level, msg });
const send = (m, tr) => postMessage(m, tr || []);
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.t === 'open') {
      const store = await IdbStore.open();
      server = new Server(store, log);
      await server.openWorld(m.worldId);
      cid = server.connect(send);
      postMessage({ t: 'opened' });
      return;
    }
    if (m.t === 'peerIn' && server) {
      let id = peers.get(m.peer);
      if (id === undefined) { id = server.connect(out => postMessage({ t: 'peerOut', peer: m.peer, m: out }), { guest: true }); peers.set(m.peer, id); }
      await server.receive(id, m.m); return;
    }
    if (m.t === 'peerLeft' && server) { const id = peers.get(m.peer); if (id !== undefined) { await server.receive(id, { t: 'bye' }); peers.delete(m.peer); } return; }
    if (m.t === 'peerAway' && server) { const id = peers.get(m.peer); if (id !== undefined) server.peerAway(id, !!m.on); return; }
    if (m.t === 'ping') { postMessage({ t: 'pong', ticks: server ? server.ticks : 0, at: m.at }); return; }
    if (server) await server.receive(cid, m);
  } catch (err) { postMessage({ t: 'log', level: 'error', msg: String(err && err.message || err) }); }
};
