// Worker entry: one Server, the local player on the worker's own port. (Co-op guests join over Relay in M3.)
import { Server } from './server.js?v=20261212d';
import { IdbStore } from './store.js?v=20261212d';
let server = null, cid = 0;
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
    if (m.t === 'ping') { postMessage({ t: 'pong', ticks: server ? server.ticks : 0, at: m.at }); return; }
    if (server) await server.receive(cid, m);
  } catch (err) { postMessage({ t: 'log', level: 'error', msg: String(err && err.message || err) }); }
};
