// Desktop shell: the game is served from cq://app, nothing else may be loaded, saves live in the user data folder.
const { app, BrowserWindow, protocol, session, ipcMain, net, Menu } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

const ROOT = process.env.CQ_ROOT || path.join(__dirname, 'app'); // CQ_ROOT / CQ_PAGE: serve the raw web tree to list what it asks for
const PAGE = process.env.CQ_PAGE || 'index.html';
app.setName('ConQuayThanThu');
app.setPath('userData', process.env.CQ_USERDATA || path.join(app.getPath('appData'), 'ConQuayThanThu'));
protocol.registerSchemesAsPrivileged([{ scheme: 'cq', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND'); // Chromium's own fetches (spelling dictionaries, ...) resolve nothing
for (const s of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability']) app.commandLine.appendSwitch(s);

const saveFile = () => path.join(app.getPath('userData'), 'save.json');
ipcMain.on('save:read', (e) => { try { e.returnValue = JSON.parse(fs.readFileSync(saveFile(), 'utf8')); } catch { e.returnValue = null; } });
ipcMain.on('save:write', (e, data) => { const f = saveFile(), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(data)); fs.renameSync(t, f); e.returnValue = true; });

app.whenReady().then(() => {
  protocol.handle('cq', async (req) => {
    const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url).pathname)));
    if (!file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
    try { return await net.fetch(pathToFileURL(file).href); } catch { console.log('MISSING ' + req.url); return new Response('', { status: 404 }); }
  });
  // Everything that is not part of the package is refused and written to the log.
  session.defaultSession.webRequest.onBeforeRequest((d, done) => {
    const ok = /^(cq|data|blob|devtools|file):/.test(d.url);
    if (!ok) console.log('BLOCKED ' + d.url);
    done({ cancel: !ok });
  });
  session.defaultSession.setSpellCheckerEnabled(false); // otherwise dictionaries are downloaded from Google
  session.defaultSession.setSpellCheckerLanguages([]);
  Menu.setApplicationMenu(null);
  // Cỡ cửa sổ được nhớ; chế độ toàn màn hình do trang giữ trong bản lưu (conquay.pc) và gọi lại lúc mở.
  const winFile = path.join(app.getPath('userData'), 'window.json'); let kept = {}; try { kept = JSON.parse(fs.readFileSync(winFile, 'utf8')); } catch { /* lần đầu */ }
  const [w, h] = process.env.CQ_SIZE ? process.env.CQ_SIZE.split('x').map(Number) : [kept.w || 1280, kept.h || 800];
  const win = new BrowserWindow({ width: w, height: h, useContentSize: true, backgroundColor: '#0b0f1a', title: 'Con Quay Thần Thú',
    fullscreen: !!process.env.CQ_FULL || (app.isPackaged && !process.env.CQ_SIZE),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
  win.setMinimumSize(960, 540);
  win.on('close', () => { if (!win.isFullScreen()) { const [cw, ch] = win.getContentSize(); try { fs.writeFileSync(winFile, JSON.stringify({ w: cw, h: ch })); } catch { /* đĩa chỉ đọc */ } } });
  ipcMain.removeAllListeners('win:full'); ipcMain.on('win:full', (e, v) => win.setFullScreen(!!v));
  ipcMain.removeAllListeners('win:quit'); ipcMain.on('win:quit', () => app.quit());
  ipcMain.removeAllListeners('win:state'); ipcMain.on('win:state', (e) => { e.returnValue = { full: win.isFullScreen() || win.__wantFull, lang: process.env.CQ_LANG || app.getPreferredSystemLanguages()[0] || app.getLocale() }; });
  win.__wantFull = !!process.env.CQ_FULL || (app.isPackaged && !process.env.CQ_SIZE);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('cq://app/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.webContents.on('render-process-gone', (e, d) => console.log('RENDERER GONE ' + d.reason));
  win.loadURL('cq://app/' + PAGE);
});
app.on('window-all-closed', () => app.quit());
