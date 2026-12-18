import * as THREE from 'three';
import { preload, loadAnims, isReady } from './assets.js';
import { input, bindInput, beginFrame, resetInput } from './input.js';
import { FX, sfx } from './fx.js';
import { Diorama, shuffle } from './kit.js';
import { MICRO, BOSSES, byId } from './micros.js';
import { buildLobby, LOBBY_MODELS } from './lobby.js';
import { CHARACTERS, GACHA_COST, loadSave, writeSave, charName } from './save.js';

const Q = new URLSearchParams(location.search);
const FIXED = Q.has('fixed');            // test: bước thời gian cố định 1/60 s, không phụ thuộc fps
const $ = id => document.getElementById(id);

// ---------- Renderer, cảnh, camera ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
scene.background = (() => {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2a1d5c'); gr.addColorStop(0.55, '#7b4fb0'); gr.addColorStop(1, '#ff9ec4');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
scene.fog = new THREE.Fog(0x7b4fb0, 30, 90);
scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6b5a8e, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 4); scene.add(sun);
const fx = new FX(scene);
let W = 1, H = 1, viewShift = { x: 0, y: 0 };

function resize() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  // Trần ~3,2 triệu điểm ảnh: máy 2756x1268 DPR cao không phải vẽ 10 triệu điểm mỗi khung.
  const pr = Math.min(dpr, Math.sqrt(3.2e6 / (W * H)));
  renderer.setPixelRatio(Math.max(0.75, pr));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  applyViewShift();
  fx.setScale(H * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
}
function applyViewShift() {
  if (viewShift.x || viewShift.y) camera.setViewOffset(W, H, viewShift.x, viewShift.y, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
// Sảnh có bảng che: dời tâm hình để nhân vật nằm ở phần còn trống.
// Lúc chơi màn dọc: đẩy cảnh xuống thấp một chút cho gần ngón cái, chừa chỗ cho chữ động từ ở trên.
function setLobbyShift(on) {
  const land = W > H && H < 600;
  viewShift = on ? (land ? { x: Math.min(W * 0.46, 460) / 2, y: 0 } : { x: 0, y: Math.min(H * 0.42, 330) / 2 }) : (W < H ? { x: 0, y: -H * 0.09 } : { x: 0, y: 0 });
  applyViewShift();
}
addEventListener('resize', () => { resize(); setLobbyShift(phase === 'lobby' || phase === 'gacha'); retarget(); });

// ---------- Camera bay giữa các diorama ----------
const camFrom = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
const camTo = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
const camLook = new THREE.Vector3();
let camT = 1, camDur = 0.7, camSpec = null, camOrigin = new THREE.Vector3();
function poseFor(spec, origin, out) {
  const look = out.look.set(...spec.look).add(origin);
  const dir = new THREE.Vector3(...spec.pos).sub(new THREE.Vector3(...spec.look)).normalize();
  const vf = THREE.MathUtils.degToRad(40);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  // Màn dọc: nhìn cao hơn và cho cắt bớt hai mép, nếu không cảnh co lại giữa một khoảng trời trống.
  const portrait = camera.aspect < 1;
  if (portrait) { dir.y += 0.35 * (1 - camera.aspect); dir.normalize(); }
  const eff = portrait ? Math.max(hf, vf * 0.6) : Math.min(vf, hf);
  const dist = (spec.fitP && portrait ? spec.fitP : spec.fit) / Math.sin(eff / 2);
  out.pos.copy(look).addScaledVector(dir, dist);
  return out;
}
function flyTo(spec, origin, dur) {
  camSpec = spec; camOrigin.copy(origin);
  camFrom.pos.copy(camera.position); camFrom.look.copy(camLook);
  poseFor(spec, origin, camTo);
  camT = dur > 0 ? 0 : 1; camDur = dur;
  if (dur <= 0) { camera.position.copy(camTo.pos); camLook.copy(camTo.look); camera.lookAt(camLook); }
}
function retarget() { if (camSpec) { poseFor(camSpec, camOrigin, camTo); if (camT >= 1) { camera.position.copy(camTo.pos); camLook.copy(camTo.look); } } }
function updateCam(dt) {
  if (camT < 1) {
    camT = Math.min(1, camT + dt / camDur);
    const k = camT < 0.5 ? 4 * camT ** 3 : 1 - (-2 * camT + 2) ** 3 / 2;
    camera.position.lerpVectors(camFrom.pos, camTo.pos, k);
    camera.position.y += Math.sin(k * Math.PI) * camFrom.pos.distanceTo(camTo.pos) * 0.18;
    camLook.lerpVectors(camFrom.look, camTo.look, k);
    camera.fov = 40 + Math.sin(k * Math.PI) * 16;
    camera.updateProjectionMatrix();
  } else { camera.position.copy(camTo.pos); camLook.copy(camTo.look); if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix(); } }
  camera.lookAt(camLook);
}

// ---------- Trạng thái ----------
const save = loadSave();
sfx.muted = save.muted;
let phase = 'boot', phaseT = 0;
let lobbyD = null, lobby = null;
let run = null, cur = null; // cur = { micro, d, m, timer, total }
let oldD = null, slot = 0;
let pickIx = Math.max(0, CHARACTERS.findIndex(c => c.id === save.current));
const texCache = new Map();
const tex = url => { let t = texCache.get(url); if (!t) { t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; texCache.set(url, t); } return t; };
const local = new THREE.Vector3();
const inp = { down: false, held: false, released: false, active: false, screen: input.screen, px: input.px, local };
const NEUTRAL = { down: false, held: false, released: false, active: false, screen: input.screen, px: input.px, local };
const _w = new THREE.Vector3();

function slotOrigin(k) { const a = k * 0.95 + 0.4; return new THREE.Vector3(Math.cos(a) * 34, 0, Math.sin(a) * 34); }

// ---------- HUD ----------
function show(id, on) { $(id).classList.toggle('hide', !on); }
function setPhase(p) { phase = p; phaseT = 0; document.body.classList.toggle('playing', !['lobby', 'gacha', 'boot', 'over'].includes(p)); }
function hudLives() {
  const el = $('lives');
  if (el.children.length !== 4) el.innerHTML = '<img src="ui/star.png" alt=""><img src="ui/star.png" alt=""><img src="ui/star.png" alt=""><img src="ui/star.png" alt="">';
  [...el.children].forEach((img, i) => { const lost = i >= run.lives; img.classList.toggle('lost', lost); img.src = lost ? 'ui/star-empty.png' : 'ui/star.png'; });
}
function hudSpeed() { $('speed').textContent = '×' + run.speed.toFixed(2).replace('.', ',').replace(/,?0+$/, ''); }
function setTask(arr, done) { $('task').innerHTML = (arr || []).map((s, i) => `<span class="${done && done[i] ? 'done' : ''}">${s}</span>`).join(''); }
function stamp(txt, cls) { const s = $('stamp'); s.textContent = txt; s.className = cls; void s.offsetWidth; }
function banner(txt) { const b = $('banner'); b.textContent = txt; b.classList.add('hide'); void b.offsetWidth; b.classList.remove('hide'); }
const ICON = { tap: 'ui/in-tap.png', hold: 'ui/in-hold.png', move: 'ui/in-move.png', aim: 'ui/in-aim.png' };
function verb(micro) {
  $('verbWord').textContent = micro.verb; $('verbHint').textContent = micro.hint; $('verbIcon').src = ICON[micro.input];
  const v = $('verb'); v.classList.add('hide'); void v.offsetWidth; v.classList.remove('hide');
  const w = $('verbWord'); w.style.animation = 'none'; void w.offsetWidth; w.style.animation = '';
}
function whoosh() { const w = $('whoosh'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); sfx.play('whoosh'); }

function refreshLobbyUI() {
  const c = CHARACTERS[pickIx], un = save.unlocked.includes(c.id);
  $('charName').textContent = un ? c.name : '???';
  $('charState').textContent = un ? (c.id === save.current ? 'Đang chọn' : 'Chạm CHƠI để chọn') : 'Chưa mở — quay máy gacha';
  $('playBtn').disabled = !un;
  $('tickets').textContent = $('tickets2').textContent = save.tickets;
  $('best').textContent = save.best;
  $('spinBtn').disabled = save.tickets < GACHA_COST || save.unlocked.length >= CHARACTERS.length;
  $('spinBtn').textContent = save.unlocked.length >= CHARACTERS.length ? 'Đã mở hết' : `Quay (${GACHA_COST} vé)`;
  $('mute').firstElementChild.src = sfx.muted ? 'ui/ic-audio-off.png' : 'ui/ic-audio-on.png';
}

// ---------- Sảnh ----------
async function enterLobby(dur = 0) {
  setPhase('lobby');
  show('hud', false); show('over', false); show('gacha', false); show('lobby', true); show('verb', false); show('stamp', false);
  setTask([]);
  setLobbyShift(true);
  flyTo(lobby.cam, lobbyD.root.position, dur);
  if (dur > 0.8) whoosh();
  await lobby.setHero(CHARACTERS[pickIx].id, !save.unlocked.includes(CHARACTERS[pickIx].id));
  refreshLobbyUI();
}
function cyclePick(dir) {
  pickIx = (pickIx + dir + CHARACTERS.length) % CHARACTERS.length;
  const c = CHARACTERS[pickIx];
  sfx.play('tap', { rate: 1.1 });
  lobby.setHero(c.id, !save.unlocked.includes(c.id));
  refreshLobbyUI();
}
function openGacha() {
  setPhase('gacha'); show('lobby', false); show('gacha', true);
  $('gachaMsg').textContent = `Mỗi lượt quay tốn ${GACHA_COST} vé, ra một nhân vật mới.`;
  flyTo(lobby.gachaCam, lobbyD.root.position, 0.6); refreshLobbyUI();
}
async function spinGacha() {
  const locked = CHARACTERS.filter(c => !save.unlocked.includes(c.id));
  if (save.tickets < GACHA_COST || !locked.length) return;
  save.tickets -= GACHA_COST;
  const got = locked[Math.floor(Math.random() * locked.length)];
  save.unlocked.push(got.id); save.current = got.id; writeSave(save);
  pickIx = CHARACTERS.indexOf(got);
  $('spinBtn').disabled = true;
  lobby.spin(); sfx.play('drop');
  await new Promise(r => setTimeout(r, 900));
  fx.win(lobbyD.world(_w.set(1.15, 0.9, 0.05), new THREE.Vector3()));
  sfx.play('prize');
  await lobby.setHero(got.id, false);
  $('gachaMsg').textContent = `Bạn nhận được: ${got.name}!`;
  refreshLobbyUI();
}

// ---------- Vòng chạy ----------
function newRun() {
  return { lives: 4, count: 0, wins: 0, speed: 1, bag: [], lastId: null, forced: null, endless: false, bossIx: Math.floor(Math.random() * BOSSES.length) };
}
// Trò thứ 10, 20, 30…: trùm thật (dài 12–15 s, nhiều bước), luân phiên giữa các trùm.
const bossTurn = () => !run.forced && run.count > 0 && (run.count + 1) % 10 === 0;
function drawMicro() {
  if (run.forced) return byId(run.forced);
  if (bossTurn()) return BOSSES[run.bossIx++ % BOSSES.length];
  if (!run.bag.length) { run.bag = shuffle(MICRO.map(m => m.id)); if (run.bag[run.bag.length - 1] === run.lastId) run.bag.unshift(run.bag.pop()); }
  return byId(run.bag.pop());
}
function peekMicro() {
  if (run.forced) return byId(run.forced);
  if ((run.count + 2) % 10 === 0) return BOSSES[run.bossIx % BOSSES.length];
  return run.bag.length ? byId(run.bag[run.bag.length - 1]) : null;
}
const modelsFor = micro => [...micro.models, save.current];

async function startRun(forced) {
  sfx.unlock();
  run = newRun(); run.forced = forced || null;
  show('lobby', false); show('gacha', false); show('over', false); show('hud', true);
  setLobbyShift(false);
  hudLives(); hudSpeed(); $('count').textContent = '0';
  await nextMicro();
}

async function nextMicro() {
  const micro = drawMicro(); run.lastId = micro.id;
  const boss = !!micro.boss;
  // Trùm dài 12–15 s ở ×1: tốc độ chỉ tăng theo căn bậc hai để ở ×2,2 trùm vẫn còn ~9 s.
  const sp = boss ? Math.sqrt(run.speed) : run.speed;
  setPhase('loading');
  if (!isReady(modelsFor(micro))) { show('loading', true); $('loading').classList.remove('out'); $('loadMsg').textContent = 'Đang nạp thế giới tí hon…'; await preload(modelsFor(micro)); $('loading').classList.add('out'); }
  slot++;
  // Diorama cũ chưa kịp dọn (chuyển cảnh dồn dập) thì dọn ngay, đừng ghi đè mất tham chiếu.
  if (cur) { if (oldD) oldD.dispose(); oldD = cur.d; }
  const d = new Diorama(scene, slotOrigin(slot), { camera });
  setTask([]);
  const ctx = {
    speed: sp, boss, player: save.current, camera, W, H,
    sfx: (n, o) => sfx.play(n, o), tex, setTask,
    burst: (kind, p, n, o) => fx.burst(kind, d.world(p, _w), n, o),
  };
  const m = micro.create(d, ctx);
  d.update(0);
  const total = micro.base / sp;
  cur = { micro, d, m, timer: total, total, ctx };
  setPhase('intro');
  input.groundY = d.root.position.y;
  flyTo(m.cam, d.root.position, Math.max(0.45, 0.75 / Math.sqrt(run.speed)));
  whoosh(); verb(micro); resetInput();
  $('timer').style.transform = 'scaleX(1)'; $('timer').classList.remove('late');
  // Nạp trước pack của trò kế tiếp trong lúc chơi trò này.
  const nx = peekMicro(); if (nx) preload(modelsFor(nx));
}

function finishMicro() {
  const won = cur.m.state === 'won';
  setPhase('result');
  show('verb', false); show('stamp', true);
  const f = cur.d.world(cur.m.focus, new THREE.Vector3());
  if (won) { stamp(pickPhrase(true), 'win'); fx.win(f); sfx.play(cur.micro.boss ? 'prize' : 'win'); run.wins++; save.tickets += cur.micro.boss ? 3 : 1; }
  else { stamp(pickPhrase(false), 'lose'); fx.lose(f); sfx.play('lose'); run.lives--; }
  run.count++;
  $('count').textContent = run.count;
  hudLives();
  writeSave(save);
}
const WIN = ['ĐẠT!', 'NGON!', 'QUÁ ĐỈNH!', 'CHUẨN!'], LOSE = ['TOANG!', 'HỤT RỒI!', 'ỐI!', 'TRƯỢT!'];
const pickPhrase = w => (w ? WIN : LOSE)[Math.floor(Math.random() * 4)];

function afterResult() {
  show('stamp', false);
  if (run.forced) { setPhase('idle'); return; }
  if (run.lives <= 0) return gameOver(false);
  if (run.wins >= 30 && !run.endless) return gameOver(true);
  if (run.count % 4 === 0 && run.speed < 2.2) {
    run.speed = Math.min(2.2, +(run.speed * 1.12).toFixed(3)); hudSpeed();
    $('speed').classList.remove('pop'); void $('speed').offsetWidth; $('speed').classList.add('pop');
    setPhase('speedUp'); banner('NHANH HƠN!'); sfx.play('speedup');
    return;
  }
  if (bossTurn()) { setPhase('boss'); banner('TRÙM!'); sfx.play('speedup', { rate: 0.8 }); return; }
  nextMicro();
}

function gameOver(escaped) {
  setPhase(escaped ? 'escape' : 'over');
  save.best = Math.max(save.best, run.count); save.runs++; writeSave(save);
  show('hud', false); setTask([]);
  $('overTitle').textContent = escaped ? 'Thoát khỏi máy gắp!' : 'Hết mạng!';
  $('overCount').textContent = run.count;
  $('overSub').textContent = `Thắng ${run.wins} trò, được ${run.wins} vé. Kỷ lục: ${save.best}.`;
  show('over', true);
  sfx.play(escaped ? 'prize' : 'over');
}

function backToLobby() {
  if (cur) { if (oldD) oldD.dispose(); oldD = cur.d; cur = null; }
  setPhase('boot');
  enterLobby(0.9);
}

// ---------- Vòng lặp ----------
const frameMs = []; let lastT = performance.now(), simT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastT) / 1000; lastT = now;
  frameMs.push(dt * 1000); if (frameMs.length > 600) frameMs.shift();
  dt = FIXED ? 1 / 60 : Math.min(dt, 1 / 20);
  simT += dt; phaseT += dt;
  beginFrame(dt, camera, W, H);
  if (cur) { local.copy(input.ground).sub(cur.d.root.position); inp.down = input.down; inp.held = input.held; inp.released = input.released; inp.active = input.active; }

  if (phase === 'intro' && camT >= 1 && cur) { setPhase('play'); }
  if (lobbyD) lobbyD.root.visible = phase === 'lobby' || phase === 'gacha' || camT < 1 && camSpec === lobby.cam || !cur;
  if (phase === 'play') {
    if (!cur.freeze) cur.timer -= dt;
    cur.m.update(dt, inp);
    if (cur.m.state === 'play' && cur.timer <= 0) { if (cur.m.onTimeout) cur.m.onTimeout(); else cur.m.state = 'lost'; }
    const k = Math.max(0, cur.timer / cur.total);
    $('timer').style.transform = `scaleX(${k})`;
    if (cur.timer < 1.2 && !$('timer').classList.contains('late')) { $('timer').classList.add('late'); }
    if (phaseT > 0.7 && !$('verb').classList.contains('hide')) show('verb', false);
    if (cur.m.state !== 'play') finishMicro();
  } else if (phase === 'result') {
    cur.m.update(dt, NEUTRAL);
    if (phaseT > 1.05) afterResult();
  } else if ((phase === 'speedUp' || phase === 'boss') && phaseT > 1.3) nextMicro();
  else if (phase === 'idle' && cur) cur.m.update(dt, NEUTRAL);

  if (cur) cur.d.update(dt);
  if (oldD && camT >= 1) { oldD.dispose(); oldD = null; }
  if (oldD) oldD.update(dt);
  if (lobbyD) { lobbyD.update(dt); lobby.update(dt, simT); }
  updateCam(dt);
  fx.update(dt, camera);
  renderer.render(scene, camera);
}

// ---------- Nút ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  sfx.unlock(); sfx.play('tap');
  const act = b.dataset.act;
  if (act === 'prev') cyclePick(-1);
  else if (act === 'next') cyclePick(1);
  else if (act === 'play') { const c = CHARACTERS[pickIx]; if (!save.unlocked.includes(c.id)) return; save.current = c.id; writeSave(save); startRun(); }
  else if (act === 'gacha') openGacha();
  else if (act === 'back') enterLobby(0.6);
  else if (act === 'spin') spinGacha();
  else if (act === 'again') { if (cur) { if (oldD) oldD.dispose(); oldD = cur.d; cur = null; } setPhase('boot'); startRun(); }
  else if (act === 'home') backToLobby();
});
$('mute').addEventListener('click', () => { sfx.muted = !sfx.muted; save.muted = sfx.muted; writeSave(save); sfx.unlock(); refreshLobbyUI(); });

// ---------- Khởi động ----------
async function boot() {
  resize(); bindInput(canvas);
  requestAnimationFrame(t => { lastT = t; frame(t); });
  await Promise.all([loadAnims(), preload([...LOBBY_MODELS, save.current, CHARACTERS[pickIx].id])]);
  lobbyD = new Diorama(scene, new THREE.Vector3(0, 0, 0), { camera });
  lobby = buildLobby(lobbyD, { camera, tex });
  await enterLobby(0);
  $('loading').classList.add('out');
  // Nạp trước trò đầu tiên trong lúc người chơi còn ở sảnh.
  preload(MICRO.flatMap(m => m.models).filter((v, i, a) => a.indexOf(v) === i && v.startsWith('arcade/')));
  window.MGTH.ready = true;
}

// ---------- API cho test ----------
window.MGTH = {
  ready: false, renderer, scene, camera, input,
  get phase() { return phase; }, get run() { return run; }, get cur() { return cur; }, save,
  micros: MICRO.map(m => m.id), bosses: BOSSES.map(m => m.id),
  // Chơi một trò qua đúng state machine; bot điều khiển model input. Trả về 'won' | 'lost'.
  async runMicro(id, { want = 'win', speed = 1, freeze = false } = {}) {
    if (cur) { if (oldD) oldD.dispose(); oldD = cur.d; cur = null; }
    setPhase('boot');
    sfx.unlock();
    run = newRun(); run.forced = id; run.speed = speed; run.lives = 99;
    show('lobby', false); show('gacha', false); show('over', false); show('stamp', false); show('hud', true); setLobbyShift(false);
    hudLives(); hudSpeed();
    input.bot = null;
    await nextMicro();
    cur.freeze = freeze;
    const m = cur.m;
    input.bot = want === 'none' ? null : () => m.bot(want);
    await new Promise(r => { const iv = setInterval(() => { if (phase === 'result' || phase === 'idle') { clearInterval(iv); r(); } }, 50); });
    input.bot = null;
    return m.state;
  },
  startRun, enterLobby: () => backToLobby(), openGacha, spinGacha,
  frameStats() { const a = frameMs.slice(-240).sort((x, y) => x - y); return { avg: a.reduce((s, v) => s + v, 0) / a.length, p99: a[Math.floor(a.length * 0.99)], calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }; },
  resetFrames() { frameMs.length = 0; },
};
boot().catch(e => { $('loadMsg').textContent = 'Không mở được máy gắp: ' + e.message; console.error(e); });
