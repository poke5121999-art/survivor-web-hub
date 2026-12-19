// Server tĩnh cho test Máy Gắp Tí Hon: phục vụ gốc repo để ../../js/game-gate.js cũng tải được.
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml' };
function start(port) {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT)) { rsp.writeHead(403); return rsp.end(); }
      fs.readFile(p, (err, buf) => {
        if (err) { rsp.writeHead(404); return rsp.end('not found'); }
        rsp.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
        rsp.end(buf);
      });
    });
    srv.listen(port, () => res(srv));
  });
}
module.exports = { start };
if (require.main === module) start(+process.argv[2] || 8291).then(s => { console.log('serving', ROOT); setTimeout(() => s.close(), (+process.argv[3] || 600) * 1000); });
