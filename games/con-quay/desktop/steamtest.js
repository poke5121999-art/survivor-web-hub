// electron steamtest.js — do the two Steamworks bindings load in this Electron? Never calls init while Steam runs.
const { app } = require('electron'), { execSync } = require('node:child_process');
app.whenReady().then(() => {
  let steam = ''; try { steam = execSync('pgrep -x steam').toString().trim(); } catch { /* not running */ }
  console.log('electron', process.versions.electron, 'node', process.versions.node, 'modules ABI', process.versions.modules, '| steam client running:', !!steam);
  for (const name of ['steamworks.js', 'steamworks-ffi-node']) {
    try {
      const m = require(name); console.log(name, 'LOADED, exports:', Object.keys(m).join(','));
      if (steam) continue;
      try { const r = name === 'steamworks.js' ? m.init(480) : (m.default || m.SteamworksSDK).getInstance().init({ appId: 480 }); console.log(name, 'init returned', String(r).slice(0, 100)); } catch (e) { console.log(name, 'init without a Steam client:', String(e.message || e).slice(0, 200)); }
    } catch (e) { console.log(name, 'FAILED to load:', String(e.message).slice(0, 300)); }
  }
  app.exit(0);
});
