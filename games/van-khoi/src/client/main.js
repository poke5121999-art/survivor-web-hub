// Vạn Khối client: world menu, then the game loop. The server runs in a worker (solo; co-op host in M3); the client
// regenerates columns from the seed in its own workers and applies the server's edits (D-04).
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { WorldRenderer } from './render/renderer.js?v=20261223a';
import { BLOCKS, ID, KIND, SOLID, LAYERS, BASE, MACHINE } from '../shared/blocks.js?v=20261223a';
import { CW, CH, idx, sampleColumn } from '../shared/worldgen.js?v=20261223a';
import { genFor } from '../shared/gen.js?v=20261223a';
import { OVERWORLD } from '../shared/dimensions.js?v=20261223a';
import { IdbStore, STORES } from '../server/store.js?v=20261223a';
import { Server, PROTOCOL } from '../server/server.js?v=20261223a';
import { ClientWorld } from './world.js?v=20261223a';
import { Player } from './player.js?v=20261223a';
import { Fx, ViewModel, Avatar } from './fx.js?v=20261223a';
import { entLight, bind as entBind } from './entlight.js?v=20261223a';
import { Audio, materialOf } from './audio.js?v=20261223a';
import { MapTiles, blockIcon, drawMarker } from './hud.js?v=20261223a';
import { Survival, itemIcon } from './survival.js?v=20261223a';
import { StoryUI } from './story-ui.js?v=20261223a';   // M5-B2: clock, waypoint, quest marks, festival
import { QuestsUI } from './quests-ui.js?v=20261223a';   // M5-C: quest log (J), tracker, shop, dialogue
import { Skills } from './skills.js?v=20261223a';   // M5-A: classes, skill tree, skill bar
import { Dresser, setAuraEnabled } from './gear-visual.js?v=20261223a';
import { BossView } from './boss-view.js?v=20261223a';
import { SkyView } from './sky-view.js?v=20261223a';   // M7: arrows of Bè Cướp, the gust push, the waystone shimmer
import { Props } from './props.js?v=20261223a';
import { KineticsView } from './kinetics-view.js?v=20261223a';
import { TrainsView } from './trains-view.js?v=20261223a';   // M6: trains, riding, the ticket window
import { VehiclesView } from './vehicles-view.js?v=20261223a';   // M7: physics vehicles, seats, controls, the vehicle HUD
import { streamOrder } from './stream-ahead.js?v=20261223a';   // M6 A8-6: columns ahead first when moving fast
import { Hints, coversHud } from './hints.js?v=20261223a';
import { WakeScene } from './wake.js?v=20261223a';   // UX-1.5: the wake-up scene
import { lockPointer, setLockGuard } from './pointer.js?v=20261223a';
import { initHudLayout } from './hud-layout.js?v=20261223a';
import { HC, initCompact, hcMini } from './hud-compact.js?v=20261223a';   // ?hud=compact prototype
import { UI, initUiScale, applyUiScale } from './ui-scale.js?v=20261223a';   // R-14: UI follows the viewport
import { TutorPointer } from './tutor.js?v=20261223a';   // chapter 1 pointers: tree, stone, meat, bed
import { Feel } from './feel.js?v=20261223a';
import { Guns } from './guns.js?v=20261223a';   // M8: guns, attachments, rockets, bombs   // Addendum 19: place / break feel
import { routeUse, shouldHintSneak, SNEAK_HINT } from './use-route.js?v=20261223a';
import { rejectMessage } from './reject-text.js?v=20261223a';
import { cardHtml } from './machine-card.js?v=20261223a';
import { GEAR_SETS, ITEMS, ITEM } from '../shared/data/items.js?v=20261223a';
import { RARITY } from '../shared/inventory.js?v=20261223a';
import { loadProfile, deleteGameData, deleteAccount, ACCOUNT_DELETE } from './cloud.js?v=20261223a';
import { openRoom, joinByCode, joinError } from './coop.js?v=20261223a';
import { GEN_LATEST } from '../shared/gen.js?v=20261223a';
import { itemName } from '../shared/data/items.js?v=20261223a';
import { weatherAt } from '../shared/weather.js?v=20261223a';
import { loadSettings, saveSettings, ACTIONS, keyName } from './settings.js?v=20261223a';
import { t, setLang, LANGS } from './i18n.js?v=20261223a';
import { CharBook, skinHex, decodeLook } from '../shared/charbook.js?v=20261223a';   // Addendum 20: characters and their looks

window.__errors = [];
// V8's Math.hypot copies its arguments into a new array on every call (idle allocation, acceptance M6 #1: ~400 B a frame
// from the per-frame distance checks of NPCs, drops, the minimap...). The page's own version: up to 3 arguments with
// sqrt (the game's values never come near overflow), Infinity beats NaN as in the spec, more arguments go to the original.
{ const h0 = Math.hypot, sqrt = Math.sqrt, abs = Math.abs;
  Math.hypot = function hypot(a, b, c, d, e) {
    if (d !== undefined) return h0(a, b, c, d, e);
    if (a === undefined) return 0;
    a = +a; b = b === undefined ? 0 : +b; c = c === undefined ? 0 : +c;
    const r = sqrt(a * a + b * b + c * c);
    return r === r ? r : abs(a) === Infinity || abs(b) === Infinity || abs(c) === Infinity ? Infinity : NaN;
  }; }
addEventListener('error', e => window.__errors.push(String(e.message || e)));
addEventListener('unhandledrejection', e => window.__errors.push(String(e.reason && e.reason.message || e.reason)));
const $ = s => document.querySelector(s);
const q = new URLSearchParams(location.search), CAP = +q.get('cap') || 0, PACE = q.has('pace') ? +q.get('pace') : 1;
const KIN_R = { low: 32, med: 56, high: 72 };   // moving machine parts drawn within this many metres
const BUILD = (new URL(import.meta.url).searchParams.get('v') || 'dev');   // the hub's cache key = the release rev
const settings = loadSettings(); setLang(settings.lang);
initUiScale(settings, () => applySettings());
initCompact(settings, () => applySettings());   // a resize that changes the UI factor resizes the minimap and re-lays the HUD
loadProfile(settings, saveSettings).then(r => { window.__profile = r; if (r.applied) setLang(settings.lang); });   // cloud profile (M3)
const audio = new Audio(); audio.setVolume(settings.volume); audio.setLevels(settings);
let store = null, game = null;
let CUR = null, book = null, cs = null;   // Addendum 20: the character being played, the account's book of characters, the open character screen

// block hardness in seconds of digging without tools (tools arrive in M2)
const HARD = { plant: 0.05, leaves: 0.25, soil: 0.45, sand: 0.4, wood: 0.85, stone: 1.2, metal: 1.5, glass: 0.3, water: 0 };
function hardness(b) {
  const id = BLOCKS[b].id, k = KIND[b];
  if (k === 1 || k === 3) return HARD.plant;
  if (/leaves/.test(id)) return HARD.leaves;
  if (/ore_/.test(id)) return 1.5;
  const m = materialOf(id); return m === 'grass' ? HARD.soil : HARD[m] || 1;
}
const INTERACT_IDS = new Set([...BLOCKS.map((b, i) => i).filter(i => BLOCKS[i] && /^(clutch|gearbox|boiler|depot|blueprint_table|mech_workbench|anvil|oil_well|refinery|washer_|arm_|funnel_|crusher_|press_|mixer_|smelter_|combustion_engine_)/.test(BLOCKS[i].id)), ID.crafting_table, ID.chest, ID.furnace, ID.bed, ID.da_dan_duong, ID.barometer, ID.station, ID.loader, ID.loader_unload, ID.ship_counter, ...BLOCKS.map((b, i) => i).filter(i => BLOCKS[i] && /^rail_sw/.test(BLOCKS[i].id)), ID.bogey_x, ID.bogey_z, ID.train_controls, ID.schedule, ID.sky_waystone, ID.anchor_core, ID.fuel_tank, ...BLOCKS.map((b, i) => i).filter(i => BLOCKS[i] && /^(pilot_seat|seat)_[nesw]$/.test(BLOCKS[i].id))]);   // M8: a seat of a build opens its Lõi Neo panel
const PALETTE_TOOLS = ['thuoc_ray', 'minecart', 'raft_bamboo'].map(k => ITEM[k]).filter(Boolean);   // creative: the M6 tools that are items, not blocks (ACCEPT-M6 §3.7e)
const PLACEABLE = BLOCKS.map((b, i) => i).filter(i => i && BLOCKS[i] && i !== ID.bedrock && BASE[i] === i && !/^rice_[123]$/.test(BLOCKS[i].id) && KIND[i] !== 2 && i !== ID.da_dan_duong && i !== ID.farmland && i !== ID.sky_waystone);

// ---------------------------------------------------------------------------------------------------- menu ----
// The world manager (from the character screen): export, import and delete saves. Characters are made and played on the
// character screen (Addendum 20); a world is made there for each new character.
async function menu() {
  $('#menu').classList.remove('hidden');
  const p = $('#menuPanel');
  const worlds = (await store.all('worlds')).filter(w => !String(w.name || '').startsWith('__')).sort((a, b) => (b.lastPlayed || b.created) - (a.lastPlayed || a.created));
  const owners = id => (book ? book.list().filter(c => c.worldId === id).map(c => c.name) : []);
  p.innerHTML = `<h1>${t('title')}</h1><div class="tag">${t('tagline')}</div><div class="orn"></div>
    <h2>${t('worlds')}</h2><div class="worlds">${worlds.length ? worlds.map(w => `<div class="world"><div class="grow"><b>${esc(w.name)}</b><small>#${w.seed} · ${new Date(w.lastPlayed || w.created).toLocaleString()}${owners(w.id).length ? ' · ' + esc(owners(w.id).join(', ')) : ''}</small></div>
      <button class="small ghost" data-exp="${w.id}">${t('export')}</button><button class="small ghost" data-del="${w.id}">${t('del')}</button></div>`).join('') : `<div class="tag">${t('none')}</div>`}</div>
    <div class="row wrap" style="margin-top:14px"><button id="wback">‹ Nhân vật</button><button class="ghost" id="wimport">${t('import')}</button><span class="grow"></span><button class="ghost" id="wset">${t('settings')}</button></div>`;
  p.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const w = worlds.find(x => x.id === b.dataset.del); if (!confirm(t('delAsk', w.name))) return; await deleteWorld(w.id); menu(); });
  p.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportWorld(b.dataset.exp));
  $('#wback').onclick = () => { hide('#menu'); charMenu(); };
  $('#wimport').onclick = importWorld;
  $('#wset').onclick = () => openSettings(() => menu());
}
// Addendum 20: the character screen. Select first when the account has characters, else straight to the class carousel.
async function charMenu(opt = {}) {
  hide('#menu');
  const { openCharScreen } = await import('./charscreen.js');
  book ||= await new CharBook(store).load(playerName());
  const play = async ch => {
    let w = ch.worldId && await store.get('worlds', ch.worldId);
    if (!w) {   // its world was deleted in the world manager: the character starts again in a new one
      w = await Server.createWorld(store, { name: `Miền của ${ch.name}`.slice(0, 32), seed: (Math.random() * 2 ** 31) >>> 0, mode: 'survival' });
      ch = await book.update(ch.id, { worldId: w.id });
    }
    await book.touch(ch.id); CUR = ch; closeChars(); start(ch.worldId);
  };
  cs = openCharScreen({
    book, store, settings, audio, hubName: playerName(), start: opt.start,
    play,
    create: async ({ name, cls, look, world }) => {
      let wid = world.id;
      if (!wid) {
        const s = String(world.seed || '').trim(), seed = s ? (/^\d+$/.test(s) ? +s : strHash(s)) : (Math.random() * 2 ** 31) >>> 0;
        wid = (await Server.createWorld(store, { name: world.name || `Miền của ${name}`, seed, mode: world.mode || 'survival', trainPhysics: !!world.trainPhysics })).id;
        try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch { /* not granted: still saved */ }
      }
      const ch = await book.create({ name, cls, look, worldId: wid }); await play(ch); return ch;
    },
    join: async (code, ch) => { CUR = { ...ch, pkey: null }; const j = await joinByCode(code, ch.name); closeChars(); game = new Game('guest-' + code.toUpperCase(), j); window.__game = game; await game.start(); },
    worlds: () => { closeChars(); menu(); },
    settings: () => openSettings(() => {}),
    remove: async ch => { await book.remove(ch.id); },
    joinError,
  });
  window.__cs = cs; return cs;
}
function closeChars() { if (cs) { cs.close(); cs = null; window.__cs = null; } }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strHash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
async function deleteWorld(id) {
  await store.del('worlds', id);
  for (const s of STORES) if (s !== 'worlds') for (const k of await store.keys(s, id + '/')) await store.del(s, k);
}
async function exportWorld(id) {
  const out = { format: 'vankhoi-world', v: 1, world: await store.get('worlds', id), chunks: {}, players: {} };
  for (const k of await store.keys('chunks', id + '/')) { const r = await store.get('chunks', k); out.chunks[k.slice(id.length + 1)] = { v: r.v, edits: Array.from(r.edits) }; }
  for (const k of await store.keys('players', id + '/')) out.players[k.slice(id.length + 1)] = await store.get('players', k);
  for (const r of Object.values(out.players)) if (r && r.pages) for (const [pk, v] of Object.entries(r.pages)) if (v instanceof Blob) r.pages[pk] = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(v); });   // map pages are Blobs in IndexedDB: data URLs in the JSON file
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
  a.download = (out.world.name || 'world').replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.vankhoi'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importWorld() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.vankhoi,application/json';
  inp.onchange = async () => {
    try {
      const d = JSON.parse(await inp.files[0].text()); if (d.format !== 'vankhoi-world') throw new Error('not a world file');
      const id = 'w' + Date.now().toString(36); const w = { ...d.world, id, name: d.world.name + ' (nhập)' };
      await store.put('worlds', id, w);
      await store.putMany('chunks', Object.entries(d.chunks).map(([k, r]) => [`${id}/${k}`, { v: r.v, edits: Uint32Array.from(r.edits) }]));
      for (const [k, p] of Object.entries(d.players)) await store.put('players', `${id}/${k}`, p);
      menu();
    } catch (e) { alert('File thế giới hỏng: ' + e.message); }
  };
  inp.click();
}

// ---------------------------------------------------------------------------------------------- settings ----
function openSettings(onClose) {
  const p = $('#settingsPanel'); $('#settings').classList.remove('hidden');
  const rng = (k, min, max, step) => `<label class="set">${t(k)}<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${settings[k]}"></label>`;
  const chk = k => `<label class="set">${t(k)}<input type="checkbox" data-k="${k}" ${settings[k] ? 'checked' : ''}></label>`;
  const groups = ['move', 'ui', 'skill'];
  p.innerHTML = `<h2>${t('settings')}</h2>
    <label class="set">${t('preset')}<select data-k="preset">${['low', 'med', 'high'].map(v => `<option value="${v}" ${settings.preset === v ? 'selected' : ''}>${t(v)}</option>`).join('')}</select></label>
    ${rng('view', 4, 12, 1)}${rng('fov', 55, 100, 1)}${rng('sens', 0.2, 3, 0.05)}${chk('invertY')}${rng('volume', 0, 1, 0.05)}${rng('music', 0, 1, 0.05)}${rng('sfx', 0, 1, 0.05)}${rng('amb', 0, 1, 0.05)}${rng('uiVol', 0, 1, 0.05)}
    ${rng('uiScale', 0.7, 1.5, 0.05)}${chk('minimap')}${rng('minimapSize', 120, 280, 10)}${chk('minimapRotate')}${chk('reduceMotion')}${chk('reduceFlash')}${chk('auras')}
    <label class="set">${t('lang')}<select data-k="lang">${LANGS.map(l => `<option ${settings.lang === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${groups.map(g => `<h2>${t(g)}</h2><div class="keys">${ACTIONS.filter(a => a[2] === g).map(([a]) => `<span>${t(a)}</span><button data-key="${a}">${keyName(settings.keys[a])}</button>`).join('')}</div>`).join('')}
    <h2>Dữ liệu</h2><div class="row wrap"><button class="ghost" id="sdel">Xoá dữ liệu game</button>${ACCOUNT_DELETE ? '<button class="ghost" id="sdelacc">Xoá tài khoản hub (mọi game)</button>' : ''}<span id="sdelr" style="opacity:.75;font-size:13px"></span></div>
    <div class="row" style="margin-top:16px"><button class="ghost" id="sreset">${t('reset')}</button><span class="grow"></span><button id="sclose">${t('close')}</button></div>`;
  p.querySelector('#sdel').onclick = async () => {
    if (!confirm('Xoá mọi thế giới, cài đặt và bản lưu đám mây của Vạn Khối trên tài khoản này? Không hoàn tác được.')) return;
    if (game) { try { game.server.terminate && game.server.terminate(); } catch {} }
    try { store && store.db && store.db.close(); } catch {}
    const r = await deleteGameData(); window.__deleted = r;
    p.querySelector('#sdelr').textContent = `Đã xoá: thế giới ${r.idb ? 'xong' : 'lỗi'}, ${r.local} khoá máy, đám mây: ${r.cloud}. Đang về menu…`;
    setTimeout(() => { location.href = location.pathname; }, 1800);   // back to an empty menu (acceptance M3 #15)
  };
  if (p.querySelector('#sdelacc')) p.querySelector('#sdelacc').onclick = async () => {
    if (prompt('Xoá vĩnh viễn TÀI KHOẢN HUB của bạn.\n\nĐây không chỉ là Vạn Khối: tài khoản dùng chung cho mọi game trên hub sẽ bị xoá, cùng mọi bản lưu đám mây của mọi game, hồ sơ và tên. Không khôi phục được.\n\nGõ XOA để xác nhận.') !== 'XOA') return;
    await deleteGameData(); const r = await deleteAccount();
    p.querySelector('#sdelr').textContent = r.ok ? 'Đã xoá tài khoản.' : 'Chưa xoá được: ' + r.why;
    if (r.ok) setTimeout(() => location.href = '../../index.html', 1500);
  };
  if (!settings.view) settings.view = game ? game.W.view : 6;
  p.querySelector('[data-k=view]').value = settings.view;
  p.querySelectorAll('[data-k]').forEach(el => el.oninput = el.onchange = () => {
    const k = el.dataset.k; settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    if (k === 'lang') setLang(settings.lang);
    if (k === 'preset' && game) { if (game.kin) game.kin.drawR = KIN_R[settings.preset] || 64; game.W.setPreset(settings.preset); settings.view = game.W.view; p.querySelector('[data-k=view]').value = settings.view; game.horizonAt = null; }
    applySettings(); saveSettings(settings);
  });
  p.querySelectorAll('[data-key]').forEach(b => b.onclick = () => {
    b.classList.add('wait'); b.textContent = t('pressKey');
    const h = e => { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') { for (const a in settings.keys) if (settings.keys[a] === e.code) settings.keys[a] = null; settings.keys[b.dataset.key] = e.code; } saveSettings(settings); removeEventListener('keydown', h, true); openSettings(onClose); };
    addEventListener('keydown', h, true);
  });
  $('#sreset').onclick = () => { localStorage.removeItem('vankhoi.settings'); Object.assign(settings, loadSettings()); saveSettings(settings); applySettings(); openSettings(onClose); };
  $('#sclose').onclick = () => { $('#settings').classList.add('hidden'); onClose && onClose(); };
}
function applySettings() {
  applyUiScale(settings);
  audio.setVolume(settings.volume); audio.setLevels(settings); setAuraEnabled(settings.auras !== false);
  if (!game) return;
  const W = game.W; W.camera.fov = settings.fov; W.camera.updateProjectionMatrix();
  if (settings.view && settings.view !== W.view) { W.view = settings.view; W.u.uLodNear.value = W.view * 16 - 12; game.lastCol = null; }
  // the minimap's CSS box is zoomed by --ui like the column under it; its bitmap follows the zoom and the device pixels so it stays sharp
  const m = $('#mini'), mk = UI.s * Math.min(2, devicePixelRatio || 1); m.classList.toggle('hidden', !settings.minimap); m.width = m.height = Math.round(hcMini(settings) * mk); m.style.width = m.style.height = hcMini(settings) + 'px'; game.miniK2 = m.width / hcMini(settings); game.miniKey = null;   // resizing cleared it
  if (game.hudQueue) game.hudQueue();
  $('#minilabel').style.top = (hcMini(settings) + 16) + 'px'; $('#minilabel').style.width = hcMini(settings) + 'px';
  game.fx.quality = settings.preset === 'low' ? 0.5 : 1;
}

// -------------------------------------------------------------------------------------------------- game ----
class Game {
  constructor(worldId, remote = null) {
    this.settings = settings;
    this.remote = remote; this.others = new Map();
    this.worldId = worldId; this.dim = OVERWORLD;
    this.W = new WorldRenderer($('#c'), settings.preset);
    if (settings.view) this.W.view = settings.view;
    this.world = new ClientWorld(); this.player = new Player(this.world);
    this.fx = new Fx(this.W, this.W.layerColor); this.feel = new Feel(this.W.scene, this.W.layerColor, audio, settings); this.vm = new ViewModel(this.W.atlas, this.W.layerColor); this.avatar = new Avatar('none', CUR && CUR.look); this.W.scene.add(this.avatar.root); if (CUR) this.vm.rig.setSkinTone(skinHex(CUR.look)); entLight.attach(this.W.scene); this.feel.lightEnt = entLight.add(this.feel.lightRoot, 0.3, false); entBind(this.feel.mesh, this.feel.lightEnt); this.avatar.ent = entLight.add(this.avatar.root, 0.42);
    // every scene drawn in a frame (world, the post passes' full-screen quad, the held item) must hold the same lights of
    // each kind: when they differ, three's lights state changes between the renders and every lit material rebuilds its
    // program parameters each frame (alloc profile, idle M5 #2). The world has Fx's hemisphere light; pad the world and the
    // quad scene to the ViewModel's hemisphere + two directional lights and, while a torch is held, its flame's point
    // light. Intensity 0: nothing looks different.
    // Lights on every layer too: three only collects the lights the pass's camera layers see (shadow, water passes).
    const pad = sc => { const p = new THREE.PointLight(0, 0); p.visible = false; sc.add(new THREE.DirectionalLight(0, 0), new THREE.DirectionalLight(0, 0), p); return p; };
    this.lightPads = [pad(this.W.scene), pad(this.W.fsScene)]; this.W.fsScene.add(new THREE.HemisphereLight(0, 0, 0));
    for (const sc of [this.W.scene, this.W.fsScene]) for (const o of sc.children) if (o.isLight) o.layers.enableAll();
    this.map = new MapTiles();
    this.keys = new Set(); this.mouse = { l: false, r: false }; this.camMode = 0; this.camSide = 0;
    this.hotbar = [ID.planks, ID.stone_brick, ID.cobble, ID.roof_tile_stairs_n, ID.roof_tile_slab, ID.lacquer_red, ID.torch, ID.lantern, ID.jade_tile]; this.sel = 0;
    this.dig = null; this.seq = 1; this.pending = new Map(); this.jobs = []; this.gen = 0; this.inq = []; this.inq2 = []; this.looping = false;
    addEventListener('visibilitychange', () => { if (document.hidden) this.drainInbox(); });
    this.editsKnown = new Set(); this.wantEdits = new Set();
    this.shake = 0; this.stats = { calls: 0, tris: 0 }; this.ft = []; this.time = 0.3; this.ready = false;
    this.lastPos = 0; this.mapSaved = performance.now();
    addEventListener('resize', () => this.W.resize());
  }
  async start() {
    show('#loading'); $('#loadtxt').textContent = t('loading');
    if (this.remote) { this.server = this.remote.server; this.server.onmessage = e => this.later(this.onServer, e.data); this.onServer({ t: 'opened' }); return; }
    this.server = new Worker(new URL('../server/server.worker.js?v=20261223a', import.meta.url), { type: 'module' });
    this.server.onerror = e => window.__errors.push('server worker: ' + e.message);
    this.server.onmessage = e => this.later(this.onServer, e.data);
    this.server.postMessage({ t: 'open', worldId: this.worldId });
  }
  // Messages from the server and the workers are handled at the start of the next frame, not as they arrive. A frame
  // asks for the next one when it ends (?cap= by a timer, a vsync'd display by its rAF); a message handled in between
  // (a 10 ms horizon mesh, 3-4 ms of NPC updates, a column's map tile) delayed that request past the next vsync, and a
  // 17 ms frame became a 33 ms one, several times a minute while streaming at 30 m/s. In the frame the same work only
  // makes that frame longer. Before the loop runs and while the page is hidden (no frames) they run at once.
  later(fn, arg) { if (this.looping && !document.hidden) this.inq.push(fn, arg); else fn.call(this, arg); }
  drainInbox() {
    const q = this.inq; if (!q.length) return;
    this.inq = this.inq2; this.inq2 = q;   // handlers may queue more: those wait for the next frame
    for (let i = 0; i < q.length; i += 2) { try { q[i].call(this, q[i + 1]); } catch (e) { window.__errors.push('message: ' + e.message); console.error(e); } }
    q.length = 0;
  }
  send(m) { this.server.postMessage(m); }
  onServer(m) {
    switch (m.t) {
      case 'opened': this.send({ t: 'hello', v: PROTOCOL, name: CUR ? CUR.name : playerName(), player: this.remote ? playerId() : (CUR && CUR.pkey) || 'host', uid: this.remote ? this.remote.uid : undefined, look: CUR ? CUR.look : undefined, cls: CUR ? CUR.cls : undefined }); break;
      case 'peerOut': if (this.coop) this.coop.sendTo(m.peer, m.m); break;
      case 'players': this.onPlayers(m.list); break;
      case 'kin': if (this.kin && m.dim === this.dim) this.kin.setKinetics(m.list); break;
      case 'beltItems': if (this.kin) this.kin.setItems(m.list); break;
      case 'debugged': this.debugged = m; break;
      case 'minfo': this.minfo = m; this.showMachine(); break;
      case 'act': { const o = this.others.get(m.id); if (o) o.a.act(m.k); break; }   // a co-op player swung, shot or cast
      case 'posfix': if (m.dim === this.dim) { this.player.pos = m.pos.slice(); this.player.vel = [0, 0, 0]; } break;   // the server refused a move (acceptance M5 #16)
      case 'left': this.toast(`${m.name} đã rời phòng`); break;
      case 'chat': this.chatLine(m.name, m.text); break;
      case 'kick': window.__errors.push('kick: ' + m.why); alert('Mất kết nối: ' + ({ protocol: 'phiên bản khác nhau', 'already here': 'bạn đã ở trong phòng này ở tab khác', replaced: 'bạn vừa vào lại phòng này ở tab khác', 'host left': 'chủ phòng đã rời phòng, phòng đã đóng' }[m.why] || m.why)); location.reload(); break;
      case 'digested': this.digestResult = m; if (m.bad.length) window.__errors.push('digest mismatch ' + JSON.stringify(m.bad)); break;
      case 'welcome': this.welcome(m); break;
      case 'wake': this.wakePending = m; break;   // UX-1.5: played once the world is on screen
      case 'col': this.onCol(m); break;
      case 'blocks': if (m.rejected) { this.toast(rejectMessage(m.rejected)); audio.deny(); } if (m.list.length > 32 && !m.seq) { this.applyBlocks(m.list); break; } for (const [x, y, z, v] of m.list) if (!(m.seq && this.pending.get(m.seq) === v && !m.rejected)) this.applyBlock(x, y, z, v); if (m.seq) this.pending.delete(m.seq); break;
      case 'time': this.time = m.time; this.days = m.days; this.serverTicks = m.ticks; break;
      case 'pong': this.pong = m; break;
      case 'saved': this.toast(t('saved')); break;
      case 'log': (m.level === 'error' ? console.error : console.log)('[server]', m.msg); if (m.level === 'error') window.__errors.push('server: ' + m.msg); break;
      case 'error': window.__errors.push('server: ' + m.why); break;
      case 'boss': case 'bossfx': if (this.boss) this.boss.onServer(m); break;   // M5-D
      case 'hit': if (this.boss) this.boss.onHit(m); if (this.surv) this.surv.onServer(m); if (this.guns) this.guns.onHit(m); break;
      case 'killed': if (this.guns) this.guns.onKilled(m); if (this.surv) this.surv.onServer(m); break;
      case 'gmag': case 'gmods': case 'greload': case 'greloaded': case 'gfx': case 'proj': case 'projp': case 'projEnd': case 'boom': if (this.guns) this.guns.onServer(m); break;   // M8
      default: if (this.skyView && this.skyView.onServer(m)) break; if (this.trainsView && this.trainsView.onServer(m)) break; if (this.veh && this.veh.onServer(m)) break; if (this.tutor && this.tutor.onServer(m)) break; if (this.story && this.story.onServer(m)) break; if (this.qui && this.qui.onServer(m)) break; if (this.skills && this.skills.onServer(m)) break; if (this.surv) this.surv.onServer(m);
    }
  }
  async welcome(m) {
    if (m.genVersion > GEN_LATEST) { alert('Thế giới của chủ phòng mới hơn bản game này, hãy tải lại trang.'); location.reload(); return; }
    this.worldName = (m.world && m.world.name) || ''; this.seed = m.seed; this.dim = m.dim; this.time = m.time; this.myId = m.id; this.mode = m.mode || 'creative'; this.days = m.days || m.time; this.W.onThunder = dist => audio.thunder(dist);   // the sound lags the flash by 3 s per km
    this.surv = new Survival(this, this.mode); this.audio = audio; this.skills = new Skills(this); this.guns = new Guns(this); if (this.mode === 'survival') this.qui = new QuestsUI(this); this.story = new StoryUI(this); if (this.qui) this.tutor = new TutorPointer(this); this.hudQueue = initHudLayout(settings); this.story.restore(m.player); this.boss = new BossView(this);
    const p = m.player; this.player.pos = p.pos.slice(); this.player.yaw = p.yaw || -Math.PI / 2; this.player.pitch = p.pitch || 0;
    const colors = this.W.layerColor.map(c => c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)));
    const NW = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
    this.workers = [];
    for (let i = 0; i < NW; i++) {
      const w = new Worker(new URL('./columns.worker.js?v=20261223a', import.meta.url), { type: 'module' });
      w.postMessage({ t: 'init', seed: this.seed, colors, genVersion: m.genVersion, lite: settings.preset === 'low' }); w.busy = 0; w.onerror = e => window.__errors.push('columns worker: ' + e.message);
      w.onmessage = e => { w.busy--; this.later(this.onMesh, e.data); this.pump(); };
      this.workers.push(w);
    }
    this.horizon = new Worker(new URL('./horizon.worker.js?v=20261223a', import.meta.url), { type: 'module' });
    this.horizon.postMessage({ t: 'init', seed: this.seed, genVersion: m.genVersion }); this.genr = genFor(m.genVersion); this.horizon.onerror = e => window.__errors.push('horizon: ' + e.message);
    this.horizon.onmessage = e => { this.horizonBusy = false; this.later(this.setHorizon, e.data); };
    this.W.addLandmarks(this.genr.sites(this.seed));
    this.props = new Props(this.W.scene); this.props.add(this.genr.sites(this.seed));
    this.kin = new KineticsView(this.W.scene, this.world); this.kin.drawR = KIN_R[settings.preset] || 64; this.hints = new Hints(this); this.trainsView = new TrainsView(this); this.veh = new VehiclesView(this); this.skyView = new SkyView(this);
    this.zones = this.genr.zones(this.seed);
    // ACCEPT-M7 §3.8-9: the NPC stations and the airship fields on the minimap and the map (fixed by the seed: built once)
    this.stops = []; try { for (const L of this.genr.railLines ? this.genr.railLines(this.seed) : []) for (const S of L.stations) this.stops.push({ x: S.x, z: S.z, kind: 'station', name: S.name }); for (const L of this.genr.airLines ? this.genr.airLines(this.seed) : []) for (const S of L.stations) this.stops.push({ x: S.x, z: S.z, kind: 'airfield', name: S.name }); } catch { this.stops = []; }
    await this.map.restore(await store.get('players', `${this.worldId}/${this.dim}/map`)).catch(() => {});
    applySettings(); this.buildHotbar();
    this.last = this.last0 = performance.now(); requestAnimationFrame(() => this.loop());
    this.input();
  }
  // ---- columns ----
  onCol(m) {
    const k = m.cx + ',' + m.cz; this.wantEdits.delete(k); this.editsKnown.add(k);
    for (const w of this.workers) w.postMessage({ t: 'edits', list: [[m.cx, m.cz, m.edits, true]] });
    this.queueMesh(m.cx, m.cz, false);
    if (m.edits.length) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && this.world.cols.has((m.cx + dx) + ',' + (m.cz + dz))) this.queueMesh(m.cx + dx, m.cz + dz, false);
  }
  queueMesh(cx, cz, urgent) {
    const k = cx + ',' + cz, gen = ++this.gen; this.jobs = this.jobs.filter(j => j.k !== k);
    const j = { t: 'mesh', cx, cz, gen, k }; this.meshGen = this.meshGen || new Map(); this.meshGen.set(k, gen);
    if (urgent) this.jobs.unshift(j); else this.jobs.push(j);
    this.pump();
  }
  pump() { if (!this.workers) return; for (const w of this.workers) while (w.busy < 2 && this.jobs.length) { const j = this.jobs.shift(); w.busy++; w.postMessage({ t: 'mesh', cx: j.cx, cz: j.cz, gen: j.gen }); } }
  onMesh(m) {
    const k = m.cx + ',' + m.cz;
    if (this.meshGen.get(k) !== m.gen) return;
    this.meshGen.delete(k);
    const c = this.colCenter(); if ((m.cx - c[0]) ** 2 + (m.cz - c[1]) ** 2 > (this.W.view + 2) ** 2) return;
    this.world.cols.set(k, m.blocks); this.W.setColumn(m.cx, m.cz, m.mesh); this.map.put(m.cx, m.cz, m.tile);
    (this.meshTimes = this.meshTimes || []).push(m.tGen + m.tMesh); if (this.meshTimes.length > 200) this.meshTimes.shift(); (this.genTimes = this.genTimes || []).push(m.tGen); if (this.genTimes.length > 200) this.genTimes.shift();
  }
  setHorizon(d) { this.W.setHorizon(d); }
  // Shader programs for what is in the scene but not drawn yet (an NPC or a creature still out of view, a new effect):
  // compiled now, in the background, not when it first comes into view. Compiled on first draw, two entity-lit
  // programs cost a 46 ms frame 1.4 s into a 30 m/s flight from the village (the draw waited 2 x 12 ms for the link).
  // three compiles here without asking the link status; the GPU process links meanwhile, and the first draw finds it done.
  warmPrograms() {
    const seen = this.warmed || (this.warmed = new WeakSet()), news = this.warmList || (this.warmList = []); news.length = 0;
    this.W.scene.traverse(o => { const m = o.material; if (!m || !(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; if (Array.isArray(m) ? m.some(x => !seen.has(x)) : !seen.has(m)) news.push(o); });
    if (news.length && this.W.warm(news)) for (const o of news) for (const m of [].concat(o.material)) seen.add(m);
  }
  colCenter() { return [Math.floor(this.player.pos[0] / CW), Math.floor(this.player.pos[2] / CW)]; }
  // every frame: a small check that stays optimized; the work only when the column under the player changed
  stream() {
    const cx0 = Math.floor(this.player.pos[0] / CW), cz0 = Math.floor(this.player.pos[2] / CW);
    if (cx0 === this.lastCx && cz0 === this.lastCz && this.lastCol) return; this.lastCx = cx0; this.lastCz = cz0; this.lastCol = cx0 + ',' + cz0;
    this.streamAt(cx0, cz0);
  }
  streamAt(cx0, cz0) {
    const V = this.W.view;
    const ask = [], order = [];
    const vel = this.trainsView && this.trainsView.speed() > 8 ? this.trainsView.vel : this.veh && this.veh.speed() > 8 ? this.veh.vel2 : null;
    if (vel) { for (const [cx, cz] of streamOrder(cx0, cz0, V, vel)) { const k = cx + ',' + cz; if (!this.editsKnown.has(k) && !this.wantEdits.has(k)) { this.wantEdits.add(k); ask.push([cx, cz]); } } }
    else {
      for (let dz = -V - 1; dz <= V + 1; dz++) for (let dx = -V - 1; dx <= V + 1; dx++) {
        const d = dx * dx + dz * dz; if (d > (V + 1) * (V + 1)) continue;
        const cx = cx0 + dx, cz = cz0 + dz, k = cx + ',' + cz;
        if (!this.editsKnown.has(k) && !this.wantEdits.has(k)) { this.wantEdits.add(k); order.push([d, cx, cz]); }
      }
      order.sort((a, b) => a[0] - b[0]);
      for (const [, cx, cz] of order) ask.push([cx, cz]);
    }
    for (let i = 0; i < ask.length; i += 64) this.send({ t: 'want', dim: this.dim, cols: ask.slice(i, i + 64) });
    // columns whose edits are known but which are not meshed (came back into range)
    for (const k of this.editsKnown) { if (this.world.cols.has(k) || (this.meshGen && this.meshGen.has(k))) continue; const [x, z] = k.split(',').map(Number); if ((x - cx0) ** 2 + (z - cz0) ** 2 <= V * V) this.queueMesh(x, z, false); }
    this.W.prune(cx0, cz0);
    const R2 = (V + 2) ** 2;
    for (const k of [...this.world.cols.keys()]) { const [x, z] = k.split(',').map(Number); if ((x - cx0) ** 2 + (z - cz0) ** 2 > R2) this.world.cols.delete(k); }
    for (const k of [...this.editsKnown]) { const [x, z] = k.split(',').map(Number); if ((x - cx0) ** 2 + (z - cz0) ** 2 > (V + 4) ** 2) this.editsKnown.delete(k); }
    this.jobs = this.jobs.filter(j => { const [x, z] = j.k.split(',').map(Number); return (x - cx0) ** 2 + (z - cz0) ** 2 <= R2; });
  }
  // ---- edits ----
  // many blocks at once (a machine field, a structure): one edit message per column, one remesh per column
  applyBlocks(list) {
    const per = new Map();
    for (const [x, y, z, v] of list) { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), k = cx + ',' + cz; this.world.set(x, y, z, v); let a = per.get(k); if (!a) per.set(k, a = { cx, cz, e: [] }); a.e.push(idx(x - cx * CW, y, z - cz * CW), v); }
    for (const a of per.values()) { for (const w of this.workers) w.postMessage({ t: 'edits', list: [[a.cx, a.cz, Uint32Array.from(a.e), false]] }); this.queueMesh(a.cx, a.cz, true); }
  }
  applyBlock(x, y, z, v) {
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), i = idx(x - cx * CW, y, z - cz * CW);
    this.world.set(x, y, z, v);
    for (const w of this.workers) w.postMessage({ t: 'edits', list: [[cx, cz, Uint32Array.of(i, v), false]] });
    this.queueMesh(cx, cz, true);
    const lx = x - cx * CW, lz = z - cz * CW;   // light reaches 15 blocks: neighbours remesh after the own column
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      if ((dx < 0 && lx > 14) || (dx > 0 && lx < 1) || (dz < 0 && lz > 14) || (dz > 0 && lz < 1)) continue;
      if (this.world.cols.has((cx + dx) + ',' + (cz + dz))) this.queueMesh(cx + dx, cz + dz, false);
    }
  }
  digBlock(x, y, z) {
    const b = this.world.get(x, y, z); if (b <= 0 || b === ID.bedrock) return false;
    const s = this.seq++; this.pending.set(s, 0); this.applyBlock(x, y, z, 0); this.send({ t: 'dig', x, y, z, seq: s });
    const a = this.feel.breakBlock(x, y, z, b, this.player.dir());
    if (!settings.reduceMotion) this.shake = Math.min(1, this.shake + a.camera.shake * 1.6);
    return true;
  }
  placeBlock(x, y, z, id, hit = null) {
    if (!BLOCKS[id]) return false;   // items (>= 1000) are used, not placed
    const cur = this.world.get(x, y, z); if (cur < 0 || (cur && SOLID[cur])) return false;
    const d = this.player.dir(), alongX = Math.abs(d[0]) > Math.abs(d[2]), away = alongX ? (d[0] > 0 ? 'e' : 'w') : (d[2] > 0 ? 's' : 'n');
    const n = BLOCKS[id].id, back = { n: 's', s: 'n', e: 'w', w: 'e' };
    if (/_stairs_n$/.test(n)) id = ID[n.slice(0, -1) + away];                  // stairs climb away from the player
    else if (/^chair_s$/.test(n)) id = ID['chair_' + back[away]];               // chairs face the player
    else if (/^(bench|curtain|banner)_x$/.test(n)) id = ID[n.slice(0, -1) + (alongX ? 'z' : 'x')];   // across the view
    else if (/_s$/.test(n) && ID[n.slice(0, -1) + 'n'] !== undefined && /^(belt|arm|crusher|press|mixer|smelter|washer|funnel|splitter|steam_engine|combustion_engine|pilot_seat|seat)_/.test(n)) id = ID[n.slice(0, -1) + away];   // M7: a seat looks where the player looks   // machines face (and deliver) away from the player
    else if (/_x$/.test(n) && ID[n.slice(0, -1) + 'y'] !== undefined && hit) id = ID[n.slice(0, -1) + (hit.nx ? 'x' : hit.ny ? 'y' : 'z')];   // shafts and cogs run along the face they are put on
    const p = this.player.pos; if (SOLID[id] && x + 1 > p[0] - 0.3 && x < p[0] + 0.3 && y + 1 > p[1] && y < p[1] + 1.8 && z + 1 > p[2] - 0.3 && z < p[2] + 0.3) return false;
    const s = this.seq++; this.pending.set(s, id); this.applyBlock(x, y, z, id); this.send({ t: 'place', x, y, z, id, seq: s, sel: this.sel });
    this.feel.place(x, y, z, id); this.vm.swing = 1; if (!settings.reduceMotion) this.shake = Math.min(1, this.shake + 0.06);
    return true;
  }
  // ---- input ----
  input() {
    const c = $('#c'), act = code => { for (const a in settings.keys) if (settings.keys[a] === code) return a; return null; };
    const locked = () => document.pointerLockElement === c;
    $('#click').textContent = t('clickToPlay');
    $('#click').onclick = () => { audio.start(); try { const pr = c.requestPointerLock && c.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch { /* refused: the screen stays */ } };   // a click on the screen is the gesture: straight to the browser
    setLockGuard(() => !this.overlay && !(this.surv && this.surv.dead));   // pointer.js: no lock while a panel is open or the death screen is up
    document.addEventListener('pointerlockerror', () => { if (!locked() && !this.overlay) show('#click'); });
    document.addEventListener('pointerlockchange', () => { if (locked()) { hide('#click'); hide('#pause'); } else if (!this.overlay) this.pause(); });
    addEventListener('mousemove', e => { if (this.resumeL && locked() && !this.overlay) { this.resumeL = false; if (e.buttons & 1) this.mouse.l = true; }   // a button still held when the lock returns digs on without a second click
      if (!locked() || (this.wake && this.wake.on)) return; if (this.veh && this.veh.mouse(e.movementX, e.movementY * (settings.invertY ? -1 : 1), settings.sens)) return; const s = 0.0022 * settings.sens * (this.guns ? this.guns.sensK : 1); if (this.guns) this.guns.mouse(e.movementX, e.movementY); this.player.yaw += e.movementX * s; this.player.pitch = Math.max(-1.55, Math.min(1.55, this.player.pitch - e.movementY * s * (settings.invertY ? -1 : 1))); });
    c.addEventListener('mousedown', e => { if (!locked()) return; if (e.button === 1) { e.preventDefault(); if (e.altKey && this.story) this.story.key(e.shiftKey); return; } if (this.guns && this.surv && !this.surv.dead && this.guns.mouseDown(e.button)) return;   // M8: a gun in hand takes both buttons (fire, aim)
      if (e.button === 0 && this.surv && !this.surv.dead && this.surv.m5.shoot()) return;   // the bamboo crossbow shoots along the crosshair
      if (e.button === 0 && this.surv && !this.surv.dead && this.surv.attack(this.player.eye(), this.player.dir(), (this.target() || { dist: 6 }).dist)) return; if (e.button === 0) this.mouse.l = true; if (e.button === 2) { this.mouse.r = true; if (this.surv && this.surv.on && !this.surv.dead && this.surv.feed(this.player.eye(), this.player.dir(), (this.target() || { dist: 6 }).dist)) return; this.use(); } });
    addEventListener('mouseup', e => { if (this.guns) this.guns.mouseUp(e.button); if (e.button === 0) { this.mouse.l = false; this.resumeL = false; this.dig = null; this.fx.setCrack(null); } if (e.button === 2) this.mouse.r = false; });
    c.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (!locked()) return; this.select((this.sel + (e.deltaY > 0 ? 1 : 8)) % 9); }, { passive: true });
    addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT' && e.code !== 'Escape') return;
      if (e.target.tagName === 'INPUT') return;
      const a = act(e.code);
      if (/^Digit[1-9]$/.test(e.code) && locked() && !e.altKey) this.select(+e.code[5] - 1);   // Alt+1..8 casts the skill bar (skills.js)
      if (this.overlay === 'dead') return;   // only the respawn button works while dead
      if (e.code === 'Escape' && this.overlay === 'inv') { this.surv.close(); return; }
      if (e.code === 'Escape' && this.overlay === 'quests') { this.qui.close(); return; }
      if (e.code === 'Escape' && this.overlay) { this.closeOverlay(); return; }
      if (a === 'debug') { e.preventDefault(); $('#debug').classList.toggle('hidden'); }
      if (a === 'camera') { e.preventDefault(); this.camMode = (this.camMode + 1) % 3; }
      if (a === 'map') { e.preventDefault(); this.overlay === 'map' ? this.closeOverlay() : this.openMap(); }
      if (a === 'character' && this.surv && this.surv.on && (!this.overlay || this.overlay === 'inv')) { e.preventDefault(); this.surv.toggle(); }
      if (a === 'book' && this.surv && (!this.overlay || this.overlay === 'inv')) { e.preventDefault(); this.surv.toggleBook(); }
      if (a === 'journal' && this.surv && this.surv.on && (!this.overlay || this.overlay === 'inv')) { e.preventDefault(); this.surv.fauna.toggle(); }   // M5 fauna: Sổ Sinh Vật
      if (a === 'inventory') { e.preventDefault(); if (this.surv && this.surv.on) { if (!this.overlay || this.overlay === 'inv') this.surv.toggle(); } else this.overlay === 'palette' ? this.closeOverlay() : this.openPalette(); }
      if (a === 'drop' && locked()) { if (this.surv && this.surv.on) this.send({ t: 'toss', sel: this.sel, all: e.ctrlKey }); else { this.hotbar[this.sel] = 0; this.buildHotbar(); } }   // survival: throws one (Ctrl: the stack) on the ground
      if (a === 'swap' && locked() && this.surv && this.surv.on) this.send({ t: 'swapHand', sel: this.sel });
      if (a === 'chat' && locked()) { e.preventDefault(); this.openChat(); }
      if (e.key === '/' && locked()) { e.preventDefault(); this.openChat('/'); }
      if (a === 'waypoint' && locked() && this.story) { e.preventDefault(); this.story.key(e.shiftKey); }
      if (a === 'quests' && this.qui && !this.surv.dead && (locked() || this.overlay === 'quests')) { e.preventDefault(); this.qui.toggle(); }
      if (locked() && this.guns && !e.altKey && this.guns.onKey(e)) { e.preventDefault(); return; }   // M8: R reloads (Shift+R: the launcher's load) while a gun is in hand
      if (this.skills && this.skills.key(a, e, locked())) return;   // K: skill tree, R G Z X C V: cast
      if (a) this.keys.add(a);
      if (locked() && (a || e.code === 'Space' || e.code.startsWith('F'))) e.preventDefault();
    });
    addEventListener('keyup', e => { const a = act(e.code); if (a) this.keys.delete(a); });
    addEventListener('blur', () => this.keys.clear());
    addEventListener('beforeunload', () => this.send({ t: 'save' }));
    addEventListener('pagehide', () => this.send({ t: 'close' }));   // items on the cursor / craft grid go back to the bag before the tab dies
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.send({ t: 'save' }); });
    show('#click');
  }
  select(i) { this.sel = i; this.buildHotbar(); const b = this.hotbar[i]; const n = $('#hotname'); n.textContent = b ? (b >= 1000 ? itemName(b) : blockName(b)) : ''; n.style.opacity = 1; clearTimeout(this.hnT); this.hnT = setTimeout(() => n.style.opacity = 0, HC ? 1200 : 1500); }
  buildHotbar() {
    const inv = this.surv && this.surv.on && this.surv.inv;
    $('#hotbar').innerHTML = this.hotbar.map((b, i) => `<div class="s${i === this.sel ? ' on' : ''}"><i>${i + 1}</i>${b ? `<img src="${itemIcon(b)}">` : ''}${inv && inv[i] && inv[i].n > 1 ? `<b style="position:absolute;right:3px;bottom:0;font:700 12px system-ui;text-shadow:0 1px 2px #000">${inv[i].n}</b>` : ''}</div>`).join('');
    const h = this.hotbar[this.sel]; this.vm.setHeld(h);
  }
  onPlayers(list) {
    const seen = new Set();
    for (const [id, name, pos, yaw, pitch, held, equip, dead, cls, flags, look, tier] of list) {
      seen.add(id); let o = this.others.get(id);
      if (!o) { const a = new Avatar(); this.W.scene.add(a.root); o = { a, ent: entLight.add(a.root, 0.42), d: new Dresser(a), pos: pos.slice(), to: pos.slice(), yaw, pitch, name };
        const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.font = '600 26px system-ui'; g.textAlign = 'center'; g.fillStyle = '#0008'; g.fillRect(0, 0, 256, 40); g.fillStyle = '#f0d890'; g.fillText(name, 128, 30);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(1.6, 0.3, 1); sp.position.y = 2.15; sp.renderOrder = 10; a.root.add(sp); o.label = sp;
        this.others.set(id, o); this.toast(`${name} đã vào phòng`); }
      const t = now(), gap = Math.max(0.05, (t - (o.at || t - 100)) / 1000); o.vy = (pos[1] - o.to[1]) / gap; o.at = t;
      o.to = pos; o.yaw = yaw; o.pitch = pitch; if (look !== o.lookC) { o.lookC = look; o.a.setLook(decodeLook(look)); } o.a.setTier5(tier >= 5); o.d.set(equip, held, cls || 'none'); o.a.dead = !!dead; o.a.sit = flags & 2 ? 2 : 0; if (flags & 1) o.a.hurt(); o.label.visible = !dead;
    }
    for (const [id, o] of this.others) if (!seen.has(id)) { entLight.remove(o.ent); this.W.scene.remove(o.a.root); o.d.clear(); o.label.material.map.dispose(); this.others.delete(id); }
  }
  // looking at a machine: ask the server for its state twice a second and show it under the crosshair (GDD §3.6)
  machinePanel(dt) {
    if ((this.mpAt = (this.mpAt || 0) - dt) > 0) return; this.mpAt = 0.1;   // ten looks a second are enough
    dt = 0.1;
    const hit = this.ready && this.overlay == null ? this.target() : null, b = hit ? hit.b : 0, n = BLOCKS[b] && BLOCKS[b].id;
    const isM = b && (MACHINE[b] || b === ID.clutch_off);
    if (!isM) { if (this.mpanel) this.mpanel.style.display = 'none'; this.minfoAt = 0; return; }
    this.minfoAt = (this.minfoAt || 0) - dt;
    if (this.minfoAt <= 0 || !this.minfo || this.minfo.x !== hit.x || this.minfo.y !== hit.y || this.minfo.z !== hit.z) { if (this.minfoAt <= 0) { this.minfoAt = 0.5; this.send({ t: 'minfo', x: hit.x, y: hit.y, z: hit.z }); } }
    if (this.mpanel) this.mpanel.style.display = this.minfo && !this.minfo.none ? 'block' : 'none';
    if (this.minfo && this.minfo.items != null && this.minfo.x === hit.x && this.minfo.y === hit.y && this.minfo.z === hit.z) this.showMachine();   // the belt's count follows what is drawn, every look
  }
  showMachine() {
    const m = this.minfo; if (!m || m.none) return;
    if (!this.mpanel) { this.mpanel = document.createElement('div'); this.mpanel.id = 'mpanel'; this.mpanel.style.cssText = 'position:fixed;left:50%;top:56%;transform:translateX(-50%);background:#14110ccc;border:1px solid #c9a24a88;border-radius:8px;padding:8px 12px;color:#f0e6d0;font:13px system-ui;min-width:220px;pointer-events:none;z-index:5'; document.body.appendChild(this.mpanel); }
    const NAME = ITEMS[BASE[this.world.get(m.x, m.y, m.z)]] ? ITEMS[BASE[this.world.get(m.x, m.y, m.z)]].vi : m.type;
    this.mpanel.innerHTML = cardHtml(m, NAME, { itemName, beltList: this.kin ? this.kin.itemList : null });
  }
  // chat (co-op): T opens a line at the bottom left, Enter sends to everyone in the world, Esc closes
  openChat(prefill) {
    if (!this.chatBox) {
      const w = document.createElement('div'); w.id = 'chat'; w.style.cssText = 'position:fixed;left:12px;bottom:120px;width:420px;font:14px system-ui;color:#f0e6d0;z-index:6;pointer-events:none';
      w.innerHTML = '<div class="log" style="display:flex;flex-direction:column;gap:2px;text-shadow:0 1px 2px #000"></div><input maxlength="160" placeholder="Nói gì đó… (Enter gửi, Esc đóng)" style="display:none;width:100%;margin-top:4px;pointer-events:auto;background:#14110ccc;color:#fff;border:1px solid #c9a24a88;border-radius:6px;padding:6px">';
      document.body.appendChild(w); this.chatBox = w; const inp = w.querySelector('input');
      inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') { const v = inp.value.trim(); if (v) this.send({ t: 'chat', text: v }); inp.value = ''; this.closeChat(); } if (ev.key === 'Escape') this.closeChat(); };
    }
    this.overlay = 'chat'; document.exitPointerLock && document.exitPointerLock(); const inp = this.chatBox.querySelector('input'); inp.style.display = 'block'; if (prefill) inp.value = prefill; setTimeout(() => { inp.focus(); if (prefill) inp.setSelectionRange(inp.value.length, inp.value.length); }, 0);
  }
  closeChat() { if (!this.chatBox) return; this.chatBox.querySelector('input').style.display = 'none'; this.overlay = null; lockPointer(); }
  chatLine(name, text) {
    if (!this.chatBox) { this.openChat(); this.closeChat(); }
    const log = this.chatBox.querySelector('.log'), d = document.createElement('div'); d.innerHTML = `<b style="color:#f0d890">${esc(name)}:</b> ${esc(text)}`; log.appendChild(d);
    while (log.children.length > 8) log.firstChild.remove(); setTimeout(() => { d.style.transition = 'opacity 1s'; d.style.opacity = '0.25'; }, 12000);
  }
  syncHotbar() { this.hotbar = this.surv.inv.slice(0, 9).map(s => (s ? s.id : 0)); this.buildHotbar(); }
  use() {
    const hit = this.target(), b = this.hotbar[this.sel], surv = !!(this.surv && this.surv.on);
    if (surv && this.surv.dead) return;
    // Shift is the "sneak" action (rebindable), never the key code: this.keys holds action names
    const interact = !!hit && INTERACT_IDS.has(hit.b), sneak = this.keys.has('sneak');
    if (this.veh && !sneak && this.veh.tryClick(this.player.eye(), this.player.dir(), hit ? hit.dist : 7, this.sel)) return;   // M7: a right click on a vehicle: a seat, the core's panel, fuel
    if (this.trainsView && !sneak && this.trainsView.tryBoard(this.player.eye(), this.player.dir(), hit ? hit.dist : 7)) return;   // M6: a right click on a car boards it (only a car in front of the block aimed at: ACCEPT-M6 §3.7c)
    if (hit && b >= 1000 && ITEMS[b] && (ITEMS[b].key === 'thuoc_ray' || ITEMS[b].vehicle)) { this.send({ t: 'use', x: hit.x, y: hit.y, z: hit.z, sel: this.sel, item: b }); return; }   // M6 tools work in creative too (item: the palette's pick)
    const route = routeUse({ survival: surv, hasHit: !!hit, interact, sneak, held: b, clutch: !!hit && (hit.b === ID.clutch || hit.b === ID.clutch_off) });
    if (route === 'use') {
      this.send({ t: 'use', x: hit.x, y: hit.y, z: hit.z, ...(surv ? { sel: this.sel } : {}) }); if (surv) this.vm.swing = 1;
      if (shouldHintSneak({ route, interact, held: b }) && now() - (this.sneakHintAt || -1e9) > 20000) { this.sneakHintAt = now(); this.toast(SNEAK_HINT); }
      return;
    }
    if (route === 'use-air') { this.send({ t: 'use', sel: this.sel }); return; }
    if (route === 'place') this.placeBlock(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz, b, hit);
  }
  target() { return this.world.raycast(this.player.eye(), this.player.dir(), 6 + this.reachBonus()); }
  // the frame's aim: scratch eye, direction and hit record (fx and feel copy the cell; nothing keeps the record)
  targetF() { const T = this.aimT ||= { e: [0, 0, 0], d: [0, 0, 0], h: { x: 0, y: 0, z: 0, b: 0, nx: 0, ny: 0, nz: 0, dist: 0 } }; return this.world.raycast(this.player.eyeTo(T.e), this.player.dirTo(T.d), 6 + this.reachBonus(), T.h); }   // Cờ Lê Nhanh: +1 m
  reachBonus() { const m = this.skills && this.skills.mods; return m && m.reach > 0 ? Math.min(3, m.reach) : 0; }
  pause() {
    if (this.overlay) return;
    show('#pause'); this.send({ t: 'save' });
    $('#pausePanel').innerHTML = `<h1 style="font-size:34px">${t('title')}</h1><div class="orn"></div><div class="row wrap" style="justify-content:center"><button id="pres">${t('resume')}</button><button class="ghost" id="pset">${t('settings')}</button><button class="ghost" id="pquit">${t('saveQuit')}</button></div>${this.remote ? '' : `<div class="row" style="justify-content:center;margin-top:10px">${this.coop ? `<div>Mã phòng: <b style="font-size:22px;letter-spacing:2px" id="pcode">${this.coop.code}</b> · ${this.coop.region}</div>` : '<button class="ghost" id="phost">Mở cho bạn bè (2–4 người)</button>'}</div>`}`;
    if ($('#phost')) $('#phost').onclick = async () => { $('#phost').disabled = true; $('#phost').textContent = 'Đang mở phòng...'; try { this.coop = await openRoom(this, playerName()); window.__coop = this.coop; this.pause(); } catch (e) { $('#phost').textContent = 'Lỗi: ' + (e.message || e); } };
    $('#pres').onclick = () => { hide('#pause'); audio.start(); lockPointer(); };
    $('#pset').onclick = () => { hide('#pause'); openSettings(() => this.pause()); };
    $('#pquit').onclick = async () => { this.send({ t: 'bye' }); await this.saveMap(); setTimeout(() => location.reload(), 300); };
  }
  openPalette() {
    this.overlay = 'palette'; document.exitPointerLock && document.exitPointerLock(); show('#palette'); $('#palTitle').textContent = t('blocks');
    const g = $('#palette .grid'); g.innerHTML = PLACEABLE.map(b => `<div data-b="${b}" title="${blockName(b)}"><img src="${blockIcon(b)}"></div>`).join('') + PALETTE_TOOLS.map(b => `<div data-b="${b}" title="${itemName(b)}"><img src="${itemIcon(b)}"></div>`).join('');
    g.querySelectorAll('[data-b]').forEach(d => d.onclick = () => { this.hotbar[this.sel] = +d.dataset.b; this.buildHotbar(); audio.ui(); });
  }
  closeOverlay() { const o = this.overlay; this.overlay = null; hide('#' + o); audio.start(); lockPointer(); }
  // ---- map ----
  openMap() {
    this.overlay = 'map'; document.exitPointerLock && document.exitPointerLock(); show('#map'); $('#map .help').textContent = t('mapHelp');
    const cv = $('#map canvas'), view = this.mapView = this.mapView || { x: this.player.pos[0], z: this.player.pos[2], s: 1 };
    view.x = this.player.pos[0]; view.z = this.player.pos[2];
    let drag = null;
    if (this.surv && this.surv.on) this.send({ t: 'stones' });   // Đá Dẫn Đường you know, to travel from the map
    cv.onmousedown = e => { drag = [e.clientX, e.clientY, view.x, view.z]; };
    cv.onmousemove = e => { if (drag) { view.x = drag[2] - (e.clientX - drag[0]) / view.s; view.z = drag[3] - (e.clientY - drag[1]) / view.s; } };
    cv.onmouseleave = () => { drag = null; };
    cv.onmouseup = e => {
      const moved = drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 4; drag = null; if (moved) return;
      // a click on a known stone: travel (free when standing at a stone, otherwise one Bùa Ấn) (acceptance M3 #5)
      const S = this.surv && this.surv.stones; if (!S) return;
      const to = (x, z) => [cv.width / 2 + (x - view.x) * view.s, cv.height / 2 + (z - view.z) * view.s];
      const hit = S.list.find(q => q.dim === this.dim && Math.hypot(to(q.pos[0], q.pos[2])[0] - e.clientX, to(q.pos[0], q.pos[2])[1] - e.clientY) < 14);
      if (!hit) return;
      if (!confirm(`Đi tới ${hit.name}? ${S.at ? 'Bạn đang đứng ở một cột: miễn phí.' : `Tốn 1 Bùa Ấn (đang có ${S.charms || 0}).`}`)) return;
      this.send({ t: 'travel', to: hit.id }); this.closeOverlay();
    };
    cv.onwheel = e => { view.s = Math.max(0.25, Math.min(6, view.s * (e.deltaY > 0 ? 0.85 : 1.18))); };
  }
  drawMap() {
    const cv = $('#map canvas'); if (cv.width !== innerWidth) { cv.width = innerWidth; cv.height = innerHeight; }
    const g = cv.getContext('2d'), v = this.mapView;
    this.map.draw(g, cv.width, cv.height, v.x, v.z, v.s);
    const to = (x, z) => [cv.width / 2 + (x - v.x) * v.s, cv.height / 2 + (z - v.z) * v.s];
    this.markers(g, to, 1); if (this.story) this.story.drawMarks(g, to, 1);
  }
  // ACCEPT-M7 §4c: at the controls of a vehicle (pilot seat, a minecart or raft, the cab of one's own train) the hands are on
  // the controls: the first-person arm and held item are not drawn (they covered the lower right, the plane's cockpit)
  atControls() {
    const V = this.veh && this.veh.riding, T = this.trainsView && this.trainsView.riding;
    return !!((V && V.pilot) || (T && (T.kind === 'cart' || T.kind === 'raft' || (T.kind === 'player' && !T.car && !T.seat))));
  }
  markers(g, to, big) {
    for (const z of this.zones) { const [sx, sy] = to(z.x, z.z); drawMarker(g, sx, sy, z.kind === 'village' || z.kind === 'city' ? 'village' : 'landmark', big ? (z.name || t(z.kind === 'village' ? 'village' : z.kind === 'town' ? 'town' : 'tower')) : ''); }   // v6 zones carry their own names (capital, ruins, arenas)
    for (const q of this.stops || []) { const [sx, sy] = to(q.x, q.z); drawMarker(g, sx, sy, q.kind, big ? q.name : ''); }
    const S = big && this.surv && this.surv.stones;
    if (S) for (const q of S.list) if (q.dim === this.dim) { const [sx, sy] = to(q.pos[0], q.pos[2]); g.save(); g.translate(sx, sy); g.rotate(Math.PI / 4); g.fillStyle = '#3fb06a'; g.strokeStyle = '#0a2a18'; g.lineWidth = 2; g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12); g.restore(); g.font = '600 13px system-ui'; g.fillStyle = '#fff'; g.strokeStyle = '#000a'; g.lineWidth = 3; g.textAlign = 'center'; g.strokeText(q.name, sx, sy - 12); g.fillText(q.name, sx, sy - 12); }
    const [px, py] = to(this.player.pos[0], this.player.pos[2]); drawMarker(g, px, py, 'player', big ? t('you') : '', this.player.yaw);
  }
  // panels cover the minimap, its label, the quest tracker and the next-step card
  coverHud() {
    const on = coversHud(this.overlay, this.surv && this.surv.ui); if (on === this.hudCovered) return; this.hudCovered = on;
    for (const sel of ['#mini', '#minilabel', '#qtrack', '#vkclock']) { const el = $(sel); if (el) el.style.visibility = on ? 'hidden' : 'visible'; }
    if (this.hints) this.hints.setCovered(on);
  }
  // The minimap is redrawn when what it shows has changed (moved a third of a pixel, turned, new map tiles, new quest
  // marks or waypoint), not every frame: at high frame rates most frames would repaint the same picture.
  drawMini() {
    if (!settings.minimap) return;
    const cv = $('#mini'), S = hcMini(settings), sc = 1.4, p = this.player.pos, st = this.story;
    const rot = settings.minimapRotate ? -this.player.yaw - Math.PI / 2 : 0, K = this.miniK ||= { x: NaN, z: 0, yaw: 0, rot: 0, rev: -1, map: null, marks: null, wp: null, S: 0 };
    if (this.miniKey === K && Math.abs(p[0] - K.x) < 0.25 && Math.abs(p[2] - K.z) < 0.25 && Math.abs(this.player.yaw - K.yaw) < 0.004 && rot === K.rot && this.map.rev === K.rev && this.map === K.map && S === K.S
      && (!st || (st.marks === K.marks && st.wp === K.wp))) return;
    this.miniKey = K; K.x = p[0]; K.z = p[2]; K.yaw = this.player.yaw; K.rot = rot; K.rev = this.map.rev; K.map = this.map; K.S = S; K.marks = st ? st.marks : null; K.wp = st ? st.wp : null;
    const g = cv.getContext('2d'), k2 = this.miniK2 || 1; g.setTransform(k2, 0, 0, k2, 0, 0);
    g.save(); g.beginPath(); if (HC) g.rect(0, 0, S, S); else g.arc(S / 2, S / 2, S / 2, 0, 7); g.clip();
    this.map.draw(g, S, S, p[0], p[2], sc, rot);
    const c = Math.cos(rot), s = Math.sin(rot), m = S / 2 - 8, out = this.miniTo ||= [0, 0];
    const to = this.miniToFn ||= (x, z) => { const P = this.player.pos, M = this.miniM; const dx = (x - P[0]) * 1.4, dz = (z - P[2]) * 1.4; const rx = dx * M[0] - dz * M[1], rz = dx * M[1] + dz * M[0]; const d = Math.hypot(rx, rz); if (d > M[2]) { out[0] = M[3] + rx / d * M[2]; out[1] = M[3] + rz / d * M[2]; } else { out[0] = M[3] + rx; out[1] = M[3] + rz; } return out; };
    const M = this.miniM ||= [0, 0, 0, 0]; M[0] = c; M[1] = s; M[2] = m; M[3] = S / 2;
    for (const z of this.zones) { const o = to(z.x, z.z); drawMarker(g, o[0], o[1], z.kind === 'village' ? 'village' : 'landmark', ''); }
    for (const q of this.stops) { const dx = q.x - p[0], dz = q.z - p[2]; if (dx * dx + dz * dz > 260 * 260) continue; const o = to(q.x, q.z); drawMarker(g, o[0], o[1], q.kind, ''); }   // near ones only: a far stop would sit on the rim
    if (this.story) this.story.drawMarks(g, to, 0);
    drawMarker(g, S / 2, S / 2, 'player', '', this.player.yaw + rot);
    g.restore();
    if (!settings.minimapRotate) { g.fillStyle = '#e8c15a'; g.font = '700 12px system-ui'; g.textAlign = 'center'; g.fillText('B', S / 2, 13); }
    const inVillage = Math.hypot(p[0], p[2]) < 60;
    if (inVillage !== this.miniVillage) { this.miniVillage = inVillage; $('#minilabel').textContent = inVillage ? t('village') : ''; }
  }
  // the page's one IndexedDB connection: a new one every 30 s stayed open with its listeners (+5 a save: acceptance M3 #18)
  async saveMap() {
    this.mapSaved = performance.now(); if (this.mapSaving) return this.mapSaving;   // one save at a time (the quit button waits for it)
    const map = this.map, key = `${this.worldId}/${this.dim}/map`;
    this.mapSaving = (async () => { try { const rec = await map.serialize(); const ix = store || await IdbStore.open(); await ix.put('players', key, rec); } catch (e) { console.warn('map save', e); } finally { this.mapSaving = null; } })();
    return this.mapSaving;
  }
  toast(title, sub) { const el = $('#toast'); el.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : ''); el.style.opacity = 1; clearTimeout(this.toastT); this.toastT = setTimeout(() => el.style.opacity = 0, 2200); }
  // ---- frame ----
  loop() {
    // bench.html?cap=60 (or index.html?cap=60): render at most 60 frames a second like a vsync'd display, so a bench
    // measures real frame times instead of how far the CPU runs ahead of the GPU with the frame limiter off
    // (CAP: the next frame is asked for by a timer, like a vsync'd display waking the page every 1000 / CAP ms)
    // frame pacing: never start frames faster than the GPU finishes them. Without it, with no vsync, the high preset's
    // 1.4 ms CPU frame ran ahead of its GPU frame, the queue filled and a GPU-process sync (freeing a canvas image) waited
    // out the whole backlog: 100-240 ms stalls in a trace. Waits only when frames come faster than the GPU time (never at
    // 60 Hz), at most 6 ms.
    if (PACE) { const until = this.last0 + Math.min(6, this.W.gpuMs * PACE); while (performance.now() < until) for (let i = 0; i < 20000; i++) spin = (spin + 1) & 1023; }   // each performance.now() is a new boxed number: look at the clock every ~20 µs, not every few ns
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    { const ft = this.ft, v = now - this.last0; if (ft.length < 120) ft.push(v); else { ft.copyWithin(0, 1); ft[119] = v; } } this.last0 = now;   // raw frame time (dt is clamped), the last 120: slid in place (push + shift regrew the array every few frames)
    this.looping = true; this.drainInbox();
    try { this.frame(dt); } catch (e) { window.__errors.push('frame: ' + e.message); console.error(e); }
    this.frameN = (this.frameN || 0) + 1; this.work = performance.now() - now;   // frames drawn, CPU ms spent in this one
    this.loopFn ||= () => this.loop();
    if (CAP) setTimeout(this.capFn ||= () => requestAnimationFrame(this.loopFn), Math.max(0, this.last0 + 1000 / CAP - performance.now() - 0.5)); else requestAnimationFrame(this.loopFn);
  }
  frame(dt) {
    const P = this.player, W = this.W;
    const inp = this.inp ||= {}, K = this.keys;   // one input record, refilled each frame
    inp.f = K.has('forward'); inp.b = K.has('back'); inp.l = K.has('left'); inp.r = K.has('right'); inp.jump = K.has('jump'); inp.sneak = K.has('sneak'); inp.sprint = K.has('sprint'); inp.down = K.has('sneak');
    // UX-1.5: lying down, nothing to steer; a panel open, dead or the pointer not locked: no input either (fields, not for-in)
    if ((this.wake && this.wake.on) || this.overlay || (this.surv && this.surv.dead) || document.pointerLockElement !== (this.canvasEl ||= $('#c'))) inp.f = inp.b = inp.l = inp.r = inp.jump = inp.sneak = inp.sprint = inp.down = false;
    if (this.drive) Object.assign(inp, this.drive);
    const loaded = !!this.world.col(Math.floor(P.pos[0] / CW), Math.floor(P.pos[2] / CW));
    const riding = (this.trainsView && this.trainsView.rideStep(dt, P, this.keys)) || (this.veh && this.veh.rideStep(dt, P, this.keys)) || (this.surv && this.surv.fauna.rideStep(dt, P, this.keys));   // M5 fauna: riding a tamed buffalo, the server moves it
    if (loaded && !riding) { for (let s = dt; s > 0; s -= 0.025) P.update(s < 0.025 ? s : 0.025, inp); }
    if (P.pos[1] < -20) { const z = this.zones[0]; P.pos = [z.x + 3.5, z.h + 2, z.z + 6.5]; P.vel = [0, 0, 0]; }
    if (P.landed > 9 && this.surv && this.surv.on) this.send({ t: 'fall', v: P.landed });
    if (P.landed > 9) { audio.land(P.landed); if (!settings.reduceMotion) this.shake = Math.min(1, this.shake + P.landed * 0.02); }
    if (P.stepDist > (P.sprinting ? 2.6 : 2.1)) { P.stepDist = 0; const b = this.world.get(Math.floor(P.pos[0]), Math.floor(P.pos[1] - 0.2), Math.floor(P.pos[2])); if (b > 0) audio.step(materialOf(BLOCKS[b].id)); }
    if (P.inWater && !this.wasWet && Math.abs(P.vel[1]) > 4) {   // entering water from a fall: droplet ring, ripple on the surface, splash sound
      const cx = Math.floor(P.pos[0]), cz = Math.floor(P.pos[2]); let sy = Math.floor(P.pos[1] + 0.4); for (let i = 0; i < 12 && this.world.get(cx, sy + 1, cz) === ID.water; i++) sy++;
      const sp = Math.abs(P.vel[1]), act = this.feel.event('water.splash', [P.pos[0], sy + 0.875, P.pos[2]], { speed: sp, prio: 3 });
      W.addRipple(P.pos[0], P.pos[2], Math.min(0.09, 0.03 + sp * 0.005)); if (act && act.camera && !settings.reduceMotion) this.shake = Math.min(1, this.shake + act.camera.shake);
    }
    this.wasWet = P.inWater;
    this.stream();
    // low preset inside the capital: draw columns out to 4 (not 5) and let the city's far LOD carry the rest
    if ((this.warmT = (this.warmT || 0) - dt) <= 0) { this.warmT = 0.5; this.warmPrograms(); }
    if ((this.denseT = (this.denseT || 0) - dt) <= 0) { this.denseT = 0.25; const P = this.player.pos, dense = settings.preset === 'low' && this.zones && this.zones.some(z => z.city && Math.abs(P[0] - z.x) < z.r + 24 && Math.abs(P[2] - z.z) < z.r + 24); this.W.drawR = dense ? Math.min(4, this.W.view) : null; }   // 4 Hz: the zone list is not scanned every frame
    if (!this.horizonBusy && (!this.horizonAt || Math.hypot(P.pos[0] - this.horizonAt[0], P.pos[2] - this.horizonAt[1]) > 96)) { this.horizonAt = [P.pos[0], P.pos[2]]; this.horizonBusy = true; const [n, step] = W.p.horizon; this.horizon.postMessage({ t: 'build', cx: P.pos[0], cz: P.pos[2], n, step }); }
    // digging
    if (this.overlay && (this.mouse.l || this.mouse.r || this.dig)) { if (this.mouse.l) this.resumeL = true; this.mouse.l = this.mouse.r = false; this.dig = null; this.fx.setCrack(null); }   // a panel took the pointer: the held button is not a dig any more (re-read from mousemove when the lock returns)
    const hit = this.overlay ? null : this.targetF();
    // render audit #12: walking through tall grass put the selection box around the eye; plants show their own (smaller)
    // box, and none at all closer than 1.2 m
    this.fx.select(hit && !(KIND[hit.b] === 1 && hit.dist < 1.2) ? hit : null, hit && KIND[hit.b] === 1);
    {   // placement ghost: where a right click would put the held block
      const held = this.hotbar[this.sel], cc = this.ghostCell ||= [0, 0, 0], cell = hit && !this.mouse.l && BLOCKS[held] && !INTERACT_IDS.has(hit.b) ? (cc[0] = hit.x + hit.nx, cc[1] = hit.y + hit.ny, cc[2] = hit.z + hit.nz, cc) : null;   // scratch cell (feel.preview copies it)
      let ok = !!cell; if (cell) { const cur = this.world.get(cell[0], cell[1], cell[2]), p = P.pos; ok = cur >= 0 && !(cur && SOLID[cur]) && !(SOLID[held] && cell[0] + 1 > p[0] - 0.3 && cell[0] < p[0] + 0.3 && cell[1] + 1 > p[1] && cell[1] < p[1] + 1.8 && cell[2] + 1 > p[2] - 0.3 && cell[2] < p[2] + 0.3); }
      this.feel.preview(cell, ok);
    }
    if (this.mouse.l && hit) {
      if (!this.dig || this.dig.x !== hit.x || this.dig.y !== hit.y || this.dig.z !== hit.z) this.dig = { x: hit.x, y: hit.y, z: hit.z, t: 0, need: (this.surv && this.surv.on ? this.surv.digNeed(hit.b, this.hotbar[this.sel]) : null) ?? hardness(hit.b), tick: 0 };
      this.dig.t += dt; this.dig.tick -= dt; this.vm.swing = Math.max(this.vm.swing, 0.6);
      if (this.dig.tick <= 0) { this.dig.tick = 0.22; const a = this.feel.hit(hit, this.dig.need === Infinity ? 0 : this.dig.t / this.dig.need); if (a.camera && !settings.reduceMotion) this.shake = Math.min(1, this.shake + a.camera.shake); }
      this.fx.setCrack(hit, this.dig.t / this.dig.need);
      if (this.dig.need !== Infinity && this.dig.t >= this.dig.need) { this.digBlock(hit.x, hit.y, hit.z); this.dig = null; this.fx.setCrack(null); }
    }
    if (this.last - this.lastPos > 200) { this.lastPos = this.last; this.send({ t: 'pos', p: P.pos, yaw: P.yaw, pitch: P.pitch, sel: this.sel, sprint: P.sprinting, wet: this.world.get(Math.floor(P.eye()[0]), Math.floor(P.eye()[1]), Math.floor(P.eye()[2])) === ID.water }); }
    if (this.last - this.mapSaved > 30000) this.saveMap();   // this.last: the frame's start time (performance.now() returns a new boxed number per call)
    // camera
    this.time += dt / (24 * 60); W.time = this.time; this.days = (this.days || 0) + dt / (24 * 60);
    if ((this.wxT = (this.wxT || 0) - dt) <= 0) { this.wxT = 0.5; const wx = this.forceWeather || (this.dim === OVERWORLD ? weatherAt(this.seed, P.pos[0], P.pos[2], this.days) : { rain: 0, storm: 0, fog: 0, wind: [0, 0] }); W.setWeather(wx); this.weather = wx; audio.rain(wx.rain, W.u.uCave.value > 0.4); }
    if (this.wake && this.wake.on && !this.wake.update(dt)) { /* scene over */ }
    const eye = P.eyeTo(this.eyeS ||= [0, 0, 0]), d = P.dirTo(this.dirS ||= [0, 0, 0]), cam = W.camera;   // scratch: read this frame only
    this.shake = Math.max(0, this.shake - dt * 3);
    const sh = this.shake * this.shake * 0.08, jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    if (this.camMode === 0) { cam.position.x = eye[0]; cam.position.y = eye[1]; cam.position.z = eye[2]; }   // fields: frame() is too big to inline set(), and doubles passed to a call are boxed
    else {
      const back = this.camMode === 1 ? -1 : 1, far = this.veh ? this.veh.camDist() : 4; let dist = far;   // M7: riding, the chase camera stands off by the vehicle's size
      for (let s = 0.3; s <= far; s += 0.25) { const x = eye[0] + d[0] * s * back, y = eye[1] + d[1] * s * back, z = eye[2] + d[2] * s * back; const b = this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (b !== 0 && (b < 0 || SOLID[b])) { dist = s - 0.3; break; } }
      // M8 polish: with a gun or crossbow shouldered the back camera slides over the right shoulder (eased), so the weapon reads
      // beside the head instead of hiding behind it; it turns in by the small angle that keeps the crosshair on what the eye aims at
      // 20 m out. The side step stops short of a solid block.
      const hl = d[0] * d[0] + d[2] * d[2] > 1e-6 ? 1 / Math.sqrt(d[0] * d[0] + d[2] * d[2]) : 0, rx = -d[2] * hl, rz = d[0] * hl;
      let side = this.camMode === 1 && this.avatar && this.avatar.heldKind === 'crossbow' && !riding ? 0.62 : 0;
      for (let s = 0.2; s <= side; s += 0.2) { const b = this.world.get(Math.floor(eye[0] + d[0] * dist * back + rx * (s + 0.25)), Math.floor(eye[1] + d[1] * dist * back), Math.floor(eye[2] + d[2] * dist * back + rz * (s + 0.25))); if (b !== 0 && (b < 0 || SOLID[b])) { side = Math.max(0, s - 0.2); break; } }
      this.camSide = this.camSide + (side - this.camSide) * Math.min(1, dt * 8);
      cam.position.set(eye[0] + d[0] * dist * back + rx * this.camSide, eye[1] + d[1] * dist * back, eye[2] + d[2] * dist * back + rz * this.camSide);
    }
    cam.rotation.order = 'YXZ';
    const yawR = this.camMode === 2 ? -P.yaw + Math.PI / 2 : -P.yaw - Math.PI / 2, pitchR = this.camMode === 2 ? -P.pitch : P.pitch;
    { const r = cam.rotation, gn = this.guns && this.camMode === 0 ? this.guns : null; r._x = pitchR + jy + (gn ? gn.camP : 0); r._y = yawR + jx - (gn ? gn.camY : 0) + (this.camMode === 1 && this.camSide > 0.001 ? Math.atan(this.camSide / 24) : 0); r._z = 0; r._onChangeCallback(); }   // M8: the gun's recoil rides on the camera
    { const fov = settings.fov * (this.guns && this.camMode === 0 ? this.guns.fovK : 1); if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); } }   // M8: aiming down sights zooms   // = rotation.set(...) without boxed arguments
    if (this.wake && this.wake.on) this.wake.apply(cam);   // UX-1.5
    this.avatar.root.visible = this.camMode !== 0;
    const myCls = (this.skills && this.skills.st && this.skills.st.id) || 'none';
    this.avatar.setTier5(!!(this.skills && this.skills.st && this.skills.st.tier >= 5));   // Addendum 20: the job tier 5 dress (no-op unless it changes)
    if (this.surv) { (this.dresser ||= new Dresser(this.avatar)); if (this.surv.equip !== this.dressEq || this.hotbar[this.sel] !== this.dressHeld || settings.auras !== this.dressAura || myCls !== this.dressCls || this.surv.inv !== this.dressInv) { this.dressEq = this.surv.equip; this.dressHeld = this.hotbar[this.sel]; this.dressAura = settings.auras; this.dressCls = myCls; this.dressInv = this.surv.inv; const hs = this.surv.inv && this.surv.inv[this.sel]; this.dresser.set(this.surv.equip, this.hotbar[this.sel], myCls, hs && hs.d); }   // M8: a gun's attachments show on the avatar   // set() builds a JSON key: only when something changed
      this.dresser.update(dt, settings.reduceFlash);
      const gl = this.surv.equip && this.surv.equip.hands, gk = gl ? gl.id + ':' + ((gl.d && gl.d.r) || 0) : '';
      if (gk !== this.gloveKey) { this.gloveKey = gk; const st = gl && GEAR_SETS.find(x => ITEMS[gl.id] && ITEMS[gl.id].key.endsWith('_' + x.key)); this.vm.setGlove(st ? st.color : null, gl && gl.d && gl.d.r >= 3 ? RARITY[gl.d.r].color : 0); } }
    {   // R-12: the avatar's state, and the swing told to the others (acceptance M5 #11): one tiny 'act' when a strike starts
      const A = this.avatar, sw = this.vm.swing, dead = !!(this.surv && this.surv.dead), hp = this.surv && this.surv.stat ? this.surv.stat.hp : 0;
      A.air = !P.ground && !P.inWater && !riding; A.vy = P.vel[1]; A.dead = dead; A.sit = riding ? 2 : 0;
      if (hp < (this.lastHp ?? hp) && !dead) A.hurt(); this.lastHp = hp;
      if (sw > (this.actSw || 0) + 1e-6 && (sw >= 0.99 || now() - (this.actAt || 0) > 340) && this.others.size && now() - (this.actAt || 0) > 150) { this.actAt = now(); this.send({ t: 'act', k: 0 }); }
      this.actSw = Math.max(0, sw - dt * 4.5);
      if (this.camMode !== 0) A.update(dt, P.pos, P.yaw, P.pitch, Math.hypot(P.vel[0], P.vel[2]), sw);
    }
    // underground: is the sky above the eye blocked by more than a thin roof?
    if (((this.caveN = (this.caveN || 0) + 1) & 7) === 0) { let solid = 0; for (let y = Math.floor(eye[1]) + 1; y < Math.min(CH, eye[1] + 48); y++) { const b = this.world.get(Math.floor(eye[0]), y, Math.floor(eye[2])); if (b > 0 && SOLID[b]) solid++; } W.caveTarget = solid >= 6 ? 1 : 0; }
    {   // camera eye inside water (the top cell's surface sits at 14/16): fog, tint, wobble, muffled sound
      const ex = Math.floor(cam.position.x), ey = Math.floor(cam.position.y), ez = Math.floor(cam.position.z), fy = cam.position.y - ey; let dep = -1;
      if (this.world.get(ex, ey, ez) === ID.water) { let n = 0; while (n < 12 && this.world.get(ex, ey + 1 + n, ez) === ID.water) n++; if (n > 0 || fy < 0.86) dep = n + 1 - fy; }
      this.under = dep >= 0; W.setUnderwater(this.under, Math.max(0, dep)); audio.setUnder(this.under);
    }
    this.fx.update(dt, this.world); this.feel.update(dt, this.world, W.camera.position);
    this.feel.rainAmt = W.wx && !this.under ? W.wx.rain * (1 - W.u.uCave.value) : 0; this.feel.rainSplash(dt, this.world, W.camera.position);
    if (this.surv) this.surv.update(dt, P);
    if (this.qui) this.qui.update(dt); if (this.tutor) this.tutor.update(dt);
    if (this.story) this.story.update(dt);
    if (this.skills) this.skills.update(dt);
    if (this.surv && this.surv.m5) this.surv.m5.update(dt);
    if (this.boss) this.boss.update(dt, P);
    if (this.props) this.props.update(dt, W.camera.position);
    W.reduceFlash = settings.reduceFlash;
    if (this.trainsView) this.trainsView.update(dt);
    if (this.veh) this.veh.update(dt);
    if (this.skyView) this.skyView.update(dt);
    if (this.kin) { this.kin.update(dt, W.camera.position); if ((this.humAt = (this.humAt || 0) - dt) <= 0) { this.humAt = 0.5; const [lv, rpm, st] = this.kin.loudness(W.camera.position); audio.machines(lv, rpm, st); } }
    this.machinePanel(dt);
    if (this.others.size) for (const [oid, o] of this.others) { const k = Math.min(1, dt * 10), sp = Math.hypot(o.to[0] - o.pos[0], o.to[2] - o.pos[2]) * 10; if (this.veh && this.veh.seatOf(oid, o.pos)) o.a.sit = 2; else for (let i = 0; i < 3; i++) o.pos[i] += (o.to[i] - o.pos[i]) * k; o.a.air = Math.abs(o.vy || 0) > 1.6; o.a.vy = o.vy || 0; o.a.update(dt, o.pos, o.yaw, o.pitch, sp, 0); o.d.update(dt, settings.reduceFlash); }   // M7: a co-op rider is drawn on the seat of the drawn vehicle
    entLight.frame(dt, W, this.world, cam);
    this.stats = W.render(dt);
    if (this.guns) this.guns.update(dt);   // M8: input, recoil, the view model, the world effects (with hit-stop)
    if (this.camMode === 0 && !(this.wake && this.wake.on) && !this.atControls()) { this.vm.update(dt, Math.hypot(P.vel[0], P.vel[2]) > 0.5 && P.ground, P.sprinting); this.vm.light(dt, W, this.world, eye, cam.quaternion); this.lightPads[0].visible = this.lightPads[1].visible = litIn(this.vm.flameLight, this.vm.scene); this.vm.draw(W.r, cam); }
    if ((this.ambDt = (this.ambDt || 0) + dt) >= 0.1) { audio.update(this.ambDt, W.atmos ? W.atmos.night : 0, eye[1], W.u.uCave.value, this.boss ? this.boss.fightLevel() : 0, !!(this.surv && this.surv.dead)); this.ambDt = 0; }   // the ambience glides over 1 s: 10 calls a second (each boxed its numbers); M8: the enclosure (reverb, cave music), the boss fight and death steer the music
    this.coverHud();
    this.drawMini();
    if (this.overlay === 'map') this.drawMap();
    if (!this.ready && this.world.cols.size > 8 && loaded) { this.ready = true; $('#loading').classList.add('done'); show('#hud'); this.toast(t('welcome'), t(this.surv && this.surv.on ? 'hintSurvival' : 'hint')); this.hints && this.hints.start(); }
    else if (!this.ready) { $('#loading .bar i').style.width = Math.min(100, this.world.cols.size / ((this.W.view * 2 + 1) ** 2 * 0.785) * 100) + '%'; }
    if (this.wakePending && this.ready && this.surv && this.surv.on) { const wp = this.wakePending; this.wakePending = null; (this.wake ||= new WakeScene(this)).start(wp); }
    if (!$('#debug').classList.contains('hidden') && (this.dbgN = (this.dbgN || 0) + 1) % 15 === 0) {
      const ms = [...this.ft].sort((a, b) => a - b), s = this.genr.sampleColumn(this.seed, Math.floor(P.pos[0]), Math.floor(P.pos[2]));
      $('#debug').textContent = `Vạn Khối ${BUILD} · ${W.presetName} · view ${W.view}\n${(1000 / (ms.reduce((a, b) => a + b, 0) / ms.length)).toFixed(0)} fps  p50 ${ms[ms.length >> 1].toFixed(1)} ms  p99 ${ms[Math.floor(ms.length * 0.99)].toFixed(1)} ms\ncalls ${this.stats.calls}  tris ${(this.stats.tris / 1000).toFixed(0)}k  cols ${this.world.cols.size}  jobs ${this.jobs.length}\npos ${P.pos.map(v => v.toFixed(1)).join(' ')}  dim ${this.dim}\nbiome ${s.biome}  time ${(this.time % 1).toFixed(3)}  server ticks ${this.serverTicks || 0}`;
    }
  }
}
const now = () => performance.now();
let spin = 0;   // the pacing wait's counter (keeps the inner loop from being optimized away)
// is light l in scene sc with every ancestor visible (three counts only those)?
function litIn(l, sc) { if (!l) return false; for (let o = l; o; o = o.parent) { if (!o.visible) return false; if (o === sc) return true; } return false; }
const show = s => $(s).classList.remove('hidden'), hide = s => $(s).classList.add('hidden');
function blockName(b) { return itemName(b); }

function playerName() { try { const w = window.HubSave && HubSave.whoAmI(); if (w && w.name) return w.name; } catch {} return localStorage.getItem('vankhoi.name') || 'Thợ Thức'; }
// a stable id per account (or per browser for guests of the hub gate), so a guest's bag survives rejoining
function playerId() { try { const w = window.HubSave && HubSave.whoAmI(); if (w && w.userId) return 'u' + w.userId.replace(/-/g, '').slice(0, 24); } catch {} let id = localStorage.getItem('vankhoi.pid'); if (!id) { id = 'p' + Math.random().toString(36).slice(2, 12); localStorage.setItem('vankhoi.pid', id); } return id; }
async function start(worldId) {
  hide('#menu'); game = new Game(worldId); window.__game = game; await game.start();
}

// --------------------------------------------------------------------------------------------------- bench ----
// bench.html: a fixed 20 s flight over the starter village and meadow on a throwaway world; shows ms/frame p50/p99,
// hitches and the GPU name so the owner can run it on a phone or laptop (ROADMAP M1, NEEDS-OWNER).
async function bench() {
  const TRAIN = new URLSearchParams(location.search).has('train');   // M6: fly along the NPC line of seed 3 with a train in view
  const w = await Server.createWorld(store, { name: '__bench', seed: TRAIN ? 3 : 1234, mode: new URLSearchParams(location.search).get('mode') || 'creative' });
  await start(w.id);
  const g = game;
  const wxq = new URLSearchParams(location.search).get('weather');   // bench.html?weather=rain|storm: measure the cost of rain
  if (wxq) g.forceWeather = { rain: 1, storm: wxq === 'storm' ? 1 : 0, fog: 0.3, wind: [4, 2], kind: wxq };
  if (new URLSearchParams(location.search).get('noaa')) g.W.noAA = true;   // bench.html?noaa=1: the same route without FXAA (its cost)
  await new Promise(r => { const c = () => g.ready && g.jobs.length === 0 ? r() : setTimeout(c, 200); c(); });
  let yaw0 = -Math.PI / 2;
  if (TRAIN) {   // start over the village station, facing along the line, a train coming toward the flight
    const L = (await import('../shared/structures.js')).railLines(3)[0], st = L.stations[0], c = L.cells[Math.min(L.cells.length - 1, st.cell + 60)];
    g.player.pos = [st.x + 0.5, st.y + 1, st.z + 0.5]; yaw0 = Math.atan2(c.z - st.z, c.x - st.x);
    await new Promise(r => { const c2 = () => g.jobs.length === 0 && !g.wantEdits.size ? r() : setTimeout(c2, 200); setTimeout(c2, 500); });
    g.debugged = null; g.send({ t: 'debug', op: 'trainSync', at: [c.x, c.y, c.z], ahead: 150, minV: 5 }); await new Promise(r => { const c3 = () => g.debugged ? r() : setTimeout(c3, 50); c3(); });
  }
  if (new URLSearchParams(location.search).has('vehicle')) {   // M7: four vehicles along the route (a hovering balloon and helicopter, a warship and a plane on the ground)
    const { DESIGNS } = await import('../shared/data/vehicles.js'), P0 = g.player.pos.slice(), gh = (x, z) => g.genr.sampleColumn(g.seed, Math.floor(x), Math.floor(z)).h;
    for (const [k, dx, dy, dz, hover] of [['balloon', 0, 24, -70, 1], ['heli', 14, 18, -120, 1], ['warship', -24, 2, -175, 0], ['plane', 22, 3, -235, 0]]) {
      const x = Math.floor(P0[0] + dx), z = Math.floor(P0[2] + dz); g.debugged = null; g.send({ t: 'debug', op: 'vspawn', cells: DESIGNS[k], at: [x, gh(x, z) + dy, z], hover: !!hover, fuel: 400 });
      await new Promise(r => { const c4 = () => g.debugged ? r() : setTimeout(c4, 50); c4(); });
    }
    await new Promise(r => setTimeout(r, 1500));
  }
  g.player.fly = true; g.player.pos[1] += 18; g.player.pitch = -0.25; g.ft.length = 0;
  const all = [], t0 = performance.now();
  hide('#click'); g.drive = { f: true }; const tris = [], calls = [], work = [], ttris = [], gpu = []; let seen = g.frameN;
  // one sample per drawn frame (with ?cap= most animation frames draw nothing)
  await new Promise(r => { const step = () => { const e = (performance.now() - t0) / 1000; g.player.yaw = yaw0 + Math.sin(e * 0.3) * (TRAIN ? 0.5 : 1.2); if (g.frameN !== seen) { seen = g.frameN; all.push(g.ft[g.ft.length - 1] || 0); work.push(g.work || 0); tris.push(g.stats.tris); calls.push(g.stats.calls); ttris.push(g.trainsView ? g.trainsView.tris : 0); (g.vtris ||= []).push(g.veh ? g.veh.tris : 0); gpu.push(g.W.gpuMs); } if (e < 20) requestAnimationFrame(step); else r(); }; step(); });
  g.drive = null;
  const s = all.slice(10).sort((a, b) => a - b), p = f => s[Math.min(s.length - 1, Math.floor(s.length * f))];
  const gl = $('#c').getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const res = { preset: settings.preset, view: g.W.view, frames: s.length, p50: +p(0.5).toFixed(1), p99: +p(0.99).toFixed(1), hitches: s.filter(v => v > 50).length, over33: s.filter(v => v > 33.4).length, cap: CAP || null, workP99: +(() => { const w = work.slice(10).sort((a, b) => a - b); return w[Math.floor(w.length * 0.99)]; })().toFixed(2), workMax: +Math.max(...work.slice(10)).toFixed(1), gpuMs: +(gpu.slice(10).reduce((a, b) => a + b, 0) / Math.max(1, gpu.length - 10)).toFixed(2), fps: +(1000 / p(0.5)).toFixed(0), trisMax: Math.max(...tris), callsMax: Math.max(...calls), vehTrisMax: Math.max(0, ...(g.vtris || [0]).slice(10)), trainTrisMax: Math.max(0, ...ttris), trainFrames: ttris.filter(v => v > 0).length, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown', ua: navigator.userAgent };
  window.__bench = res;
  await deleteWorld(w.id);
  show('#settings'); $('#settingsPanel').innerHTML = `<h2>Bench · Vạn Khối</h2><pre style="white-space:pre-wrap;font:13px ui-monospace,monospace">${esc(JSON.stringify(res, null, 2))}</pre><div class="row"><button onclick="location.reload()">Chạy lại</button><button class="ghost" onclick="location.href='index.html'">Vào game</button></div><p style="color:var(--dim);font-size:13px">Chụp màn hình này gửi lại cho người làm game.</p>`;
}

// ---------------------------------------------------------------------------------------------------- boot ----
(async () => {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) { $('#menuPanel').innerHTML = `<h1>${t('title')}</h1><div class="tag">${t('noWebgl')}</div>`; return; }
  store = await IdbStore.open();
  if (q.has('bench')) bench(); else if (q.get('world')) start(q.get('world')); else charMenu();
  window.__vk = { store, start, Server, settings, ITEM, ID, charMenu, closeChars, book: () => book,
    // co-op helpers for tools/m3-coop.mjs (the same calls the pause menu and the join button make)
    host: async () => { game.coop = await openRoom(game, playerName()); window.__coop = game.coop; return { code: game.coop.code, region: game.coop.region }; },
    join: async code => { const j = await joinByCode(code, playerName()); hide('#menu'); game = new Game('guest-' + code, j); window.__game = game; await game.start(); return true; } };
})();
