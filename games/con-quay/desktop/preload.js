// The game keeps using localStorage. It is mirrored to <userData>/save.json, one plain file that Steam Cloud can sync.
const { ipcRenderer, contextBridge } = require('electron');
const state = location.protocol === 'cq:' ? ipcRenderer.sendSync('win:state') : null;
if (state) contextBridge.exposeInMainWorld('desktop', {
  startedFull: state.full,
  lang: state.lang, // system language; Steam's game language goes here (CQ_LANG) once steamworks is wired
  setFull: (v) => ipcRenderer.send('win:full', !!v),
  quit: () => ipcRenderer.send('win:quit'),
});
const mine = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('conquay.')).sort().map((k) => [k, localStorage.getItem(k)]));
let last = '';
const flush = () => { const d = mine(), s = JSON.stringify(d); if (s !== last) { ipcRenderer.sendSync('save:write', d); last = s; } };
if (location.protocol === 'cq:') {
  const file = ipcRenderer.sendSync('save:read');
  if (file) { // the file wins: it is what the cloud brought from another machine
    for (const k of Object.keys(mine())) if (!(k in file)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(file)) localStorage.setItem(k, v);
    last = JSON.stringify(mine());
  }
  setInterval(flush, 1000);
  addEventListener('pagehide', flush);
  addEventListener('beforeunload', flush);
}
