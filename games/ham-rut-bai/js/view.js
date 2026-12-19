// Phần vẽ 3D của Hầm Rút Bài: dựng hầm bằng KayKit Dungeon, nhân vật KayKit có xương, đạn/xu/bóng đổ bằng InstancedMesh.
// Chỉ ĐỌC trạng thái từ Sim (sim.js), không sửa. Ngân sách: ≤ 80 draw call mỗi cảnh (đo bằng renderer.info, xem tools/perf-probe.js).
import * as THREE from 'three';
import { inst, instanced, character, preload, loadAnims, template } from './assets.js';
import { FX, Bolts } from './fx.js';
import { ENEMIES, ROOM_W, ROOM_D } from './data.js';

const HX = ROOM_W / 2, HZ = ROOM_D / 2;
const ENEMY_POOL = { minion: 12, warrior: 5, rogue: 6, mage: 6, boss: 1, boss2: 1 };
const MODELS = ['dungeon/floor_tile_large', 'dungeon/wall', 'dungeon/wall_doorway', 'dungeon/pillar', 'dungeon/torch_mounted', 'dungeon/banner_red', 'dungeon/coin', 'dungeon/bottle_A_green',
  'dungeon/crates_stacked', 'dungeon/column', 'dungeon/barrel_large', 'dungeon/barrel_small', 'dungeon/chest', 'dungeon/rubble_large', 'dungeon/floor_tile_large_rocks', 'dungeon/candle_triple',
  'weapon/arrow', 'weapon/dagger', 'weapon/Skeleton_Axe', 'weapon/Skeleton_Blade', 'weapon/Skeleton_Staff', 'weapon/Skeleton_Shield_Small_A', 'weapon/Skeleton_Shield_Large_A',
  'enemy/Skeleton_Minion', 'enemy/Skeleton_Warrior', 'enemy/Skeleton_Rogue', 'enemy/Skeleton_Mage'];
export const heroModel = id => `hero/${id}`;
const HERO_IDS = ['Rogue', 'Rogue_Hooded', 'Mage', 'Knight', 'Barbarian'];

const ANIM = {
  minion: { move: 'Running_C', speed: 1.0, atk: '1H_Melee_Attack_Chop' },
  warrior: { move: 'Walking_D_Skeletons', speed: 1.1, atk: '2H_Melee_Attack_Spin' },
  rogue: { move: 'Running_B', speed: 0.9, atk: '1H_Melee_Attack_Stab' },
  mage: { move: 'Walking_D_Skeletons', speed: 1.0, atk: 'Spellcast_Shoot' },
  boss: { move: 'Walking_D_Skeletons', speed: 1.0, atk: '2H_Melee_Attack_Spin' },
  boss2: { move: 'Walking_D_Skeletons', speed: 1.0, atk: 'Spellcast_Shoot' },
};
const v3 = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), e4 = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x120d1c);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x120d1c, 30, 60);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 120);
    this.hemi = new THREE.HemisphereLight(0xfff0dd, 0x5a4a70, 2.0);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.0); this.sun.position.set(-6, 14, 8);
    this.torch = new THREE.PointLight(0xffa24a, 9, 14, 1.4); this.torch.position.set(0, 3.2, 5);
    this.scene.add(this.hemi, this.sun, this.torch);
    this.fx = new FX(this.scene); this.bolts = new Bolts(this.scene);
    this.mode = 'game'; this.ents = new Map(); this.dying = []; this.pool = {}; this.heroes = {}; this.hero = null; this.heroId = null;
    this.raycaster = new THREE.Raycaster(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.props = new THREE.Group(); this.scene.add(this.props); this.propKey = '';
    this.tele = []; this.time = 0; this.aspect = 1; this.camBase = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.cb = {};
    this.stats = { calls: 0, tris: 0 };
  }

  async load(onProgress) {
    await preload(MODELS.concat(HERO_IDS.map(heroModel)));
    await loadAnims();
    onProgress && onProgress(0.7);
    this.buildStatic();
    this.buildPools();
    this.warmUp();
    onProgress && onProgress(1);
  }

  // ----- sàn, tường, đuốc: dựng một lần -----
  buildStatic() {
    const g = new THREE.Group(); this.scene.add(g);
    const floor = [];
    for (let x = -12; x <= 12; x += 4) for (let z = -14; z <= 14; z += 4) {
      const inside = Math.abs(x) <= 4 && Math.abs(z) <= 6;
      floor.push({ x, z, y: 0, ry: ((x * 7 + z * 13) & 3) * Math.PI / 2, color: inside ? 0xffffff : 0x7a7088 });
    }
    this.floor = instanced('dungeon/floor_tile_large', floor, { colors: true }); this.floorTiles = floor.map(f => ({ color: f.color, inside: f.color === 0xffffff })); g.add(this.floor);
    const S = 0.55;
    const back = [{ x: -4, z: -HZ - 0.5, sy: S }, { x: 4, z: -HZ - 0.5, sy: S }, { x: -8, z: -HZ - 0.5, sy: S }, { x: 8, z: -HZ - 0.5, sy: S }];
    const side = [];
    for (const sx of [-1, 1]) for (let z = -14; z <= 10; z += 4) side.push({ x: sx * (HX + 0.5), z: z + 2 - (z >= -6 ? 0 : 0), ry: sx * Math.PI / 2, sy: S });
    // tường bên: phủ z từ -16 đến 12 (các đoạn 4 đơn vị, tâm -14..10 + 2)
    g.add(instanced('dungeon/wall', back.concat(side), {}));
    this.door = instanced('dungeon/wall_doorway', [{ x: 0, z: -HZ - 0.5, sy: S }]); g.add(this.door);
    const pillars = [];
    for (const sx of [-1, 1]) for (const z of [-HZ - 0.5, 0, HZ + 0.5]) pillars.push({ x: sx * (HX + 0.5), z, sy: 0.62, sx: 0.8, sz: 0.8 });
    pillars.push({ x: -2.1, z: -HZ - 0.5, sy: 0.62, sx: 0.5, sz: 0.5 }, { x: 2.1, z: -HZ - 0.5, sy: 0.62, sx: 0.5, sz: 0.5 });
    g.add(instanced('dungeon/pillar', pillars));
    const torches = [], flames = [];
    for (const x of [-3.9, -1.9, 1.9, 3.9]) { torches.push({ x, z: -HZ, y: 1.55 }); flames.push({ x, z: -HZ + 0.6, y: 2.2 }); }
    for (const sx of [-1, 1]) for (const z of [-3, 3]) { torches.push({ x: sx * HX, z, y: 1.55, ry: -sx * Math.PI / 2 }); flames.push({ x: sx * (HX - 0.6), z, y: 2.2 }); }
    g.add(instanced('dungeon/torch_mounted', torches));
    this.flames = flames;
    g.add(instanced('dungeon/banner_red', [{ x: -3, z: -HZ + 0.02, y: 0.1, s: 0.55 }, { x: 3, z: -HZ + 0.02, y: 0.1, s: 0.55 }]));
    g.add(instanced('dungeon/candle_triple', [{ x: -4.3, z: 7.2, s: 1.2 }, { x: 4.3, z: -6.8, s: 1.2 }]));
    this.doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(new URL('../fx/circle_05.png', import.meta.url).href), color: 0xffd23f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.doorGlow.rotation.x = -Math.PI / 2; this.doorGlow.position.set(0, 0.06, -HZ + 0.9); this.doorGlow.renderOrder = 3; this.scene.add(this.doorGlow);

    // bóng đổ tròn (1 draw call)
    const sg = new THREE.CircleGeometry(1, 20); sg.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 48);
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 2; this.shadows.count = 0; this.scene.add(this.shadows);

    // đạn người chơi, lưỡi xoay, xu, tim
    const arrow = template('weapon/arrow'); this.arrowMesh = this.mkInst(arrow, 120);
    this.bladeMesh = this.mkInst(template('weapon/dagger'), 6);
    this.coinMesh = this.mkInst(template('dungeon/coin'), 200);
    this.heartMesh = this.mkInst(template('dungeon/bottle_A_green'), 12);
    // vạch ngắm: hiện khi đang giữ bắn, để người chơi thấy mình đang nhắm đâu
    const ag = new THREE.PlaneGeometry(0.14, 7); ag.rotateX(-Math.PI / 2);
    this.aimLine = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.22, depthWrite: false })); this.aimLine.visible = false; this.aimLine.renderOrder = 2; this.scene.add(this.aimLine);
    // vạch báo trước đòn đánh
    const tg = new THREE.PlaneGeometry(1, 1); tg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.35, depthWrite: false })); m.visible = false; m.renderOrder = 2; m.position.y = 0.05; this.scene.add(m); this.tele.push(m); }
  }
  mkInst(tpl, n) {
    let mesh = null; tpl.updateMatrixWorld(true); tpl.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.count = 0;
    im.userData.base = mesh.matrixWorld.clone();   // mesh nén meshopt nằm trong hệ toạ độ chuẩn hoá: kích thước thật nằm ở ma trận của node
    this.scene.add(im); return im;
  }
  buildPools() {
    for (const [type, n] of Object.entries(ENEMY_POOL)) {
      const d = ENEMIES[type]; this.pool[type] = [];
      for (let i = 0; i < n; i++) { const c = character(d.model, { weapon: d.weapon, offhand: d.offhand }); c.obj.visible = false; this.scene.add(c.obj); this.pool[type].push(c); }
    }
    for (const id of HERO_IDS) { const c = character(heroModel(id)); c.obj.visible = false; this.scene.add(c.obj); this.heroes[id] = c; }
  }
  setHero(id) { if (this.hero) this.hero.obj.visible = false; this.heroId = id; this.hero = this.heroes[id] || this.heroes.Rogue; this.hero.obj.visible = true; this.hero.obj.scale.setScalar(1.3); this.hero.play('Idle'); }

  /** Vẽ thử một khung với mọi loại vật thể đang hiện để trình biên dịch shader và tải ảnh xong trước khi chơi (tránh khựng ở lần đầu thấy trùm/pháp sư). */
  warmUp() {
    const all = [...Object.values(this.pool).flat(), ...Object.values(this.heroes)];
    all.forEach(c => { c.obj.visible = true; c.obj.position.set(0, 0, 3); });
    const ims = [this.arrowMesh, this.bladeMesh, this.coinMesh, this.heartMesh]; ims.forEach(m => { m.count = 1; m.setMatrixAt(0, m4.identity()); });
    this.shadows.count = 1; this.shadows.setMatrixAt(0, m4.identity());
    this.bolts.update([{ x: 0, z: 0 }]); this.tele.forEach(t => { t.visible = true; });
    this.renderer.compile(this.scene, this.camera); this.renderer.render(this.scene, this.camera);
    all.forEach(c => { c.obj.visible = false; c.obj.position.set(0, 0, 0); }); ims.forEach(m => { m.count = 0; }); this.tele.forEach(t => { t.visible = false; }); this.bolts.update([]);
  }

  // ----- vật cản theo phòng -----
  setRoom(room) {
    const key = room ? room.card.id + ':' + room.seed + ':' + room.obstacles.length : '';
    if (key === this.propKey) return; this.propKey = key;
    this.props.clear();
    if (!room) return;
    const by = {};
    for (const o of room.obstacles) { const s = o.model.endsWith('column') ? 1.5 : o.model.endsWith('barrel_large') ? 0.67 : 1; (by[o.model] = by[o.model] || []).push({ x: o.x, z: o.z, ry: o.ry, s }); }
    for (const [m, list] of Object.entries(by)) this.props.add(instanced(m, list));
    this.scene.fog.color.set([0x120d1c, 0x0d1522, 0x1a1020, 0x2a0e08, 0x2e1408, 0x240c10][room.theme]); this.renderer.setClearColor(this.scene.fog.color);
    this.hemi.color.set([0xfff0dd, 0xdfe9ff, 0xffe3e0, 0xffb98a, 0xffc9a0, 0xff9f8a][room.theme]);
    // chương 2 (theme >= 3): ánh sáng lửa tro, đuốc đỏ cam, sàn ám nâu đỏ. Chỉ đổi màu, không thêm vật thể hay draw call.
    const ch2 = room.theme >= 3;
    if (this.ch2 !== ch2) { this.ch2 = ch2; this.torch.color.set(ch2 ? 0xff5a22 : 0xffa24a); this.sun.color.set(ch2 ? 0xffd0b0 : 0xffffff); this.tintFloor(ch2); }
  }

  tintFloor(ch2) {
    const c = new THREE.Color();
    this.floor.traverse(o => { if (!o.isInstancedMesh || !o.instanceColor) return; for (const [i, t] of this.floorTiles.entries()) o.setColorAt(i, c.set(ch2 ? (t.inside ? 0xd9916a : 0x5a3a30) : t.color)); o.instanceColor.needsUpdate = true; });
  }
  // ----- camera -----
  resize(w, h, dpr) {
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.aspect = w / h; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
    const s = Math.min(1, w / 600) ; const scale = h * dpr / 2 / Math.tan(this.camera.fov * Math.PI / 360);
    this.fx.setScale(scale * 0.45); this.bolts.setScale(scale * 0.45);
    this.fitCamera();
  }
  fitCamera() {
    const f = this.camera.fov * Math.PI / 360, a = this.aspect;
    if (this.mode === 'home') {
      // chân dung anh hùng: nằm trên bảng nút. Dọc: giữa màn; ngang (PC): lệch trái, bảng nút bên phải.
      const land = a > 1.05, d = land ? 9.6 : 13.8;
      this.homeX = land ? -0.46 * a * Math.tan(f) * d : 0;
      this.camBase.set(0, 2.3, 3.9 + d); this.look.set(0, land ? 1.0 : 0.35, 3.9);
      this.camera.position.copy(this.camBase); this.camera.lookAt(this.look); return;
    }
    const pitch = 54 * Math.PI / 180;
    const dW = (HX + 1.1) / (a * Math.tan(f)), dH = ((HZ + 1.2) * Math.sin(pitch) + 1.0) / Math.tan(f);
    const d = Math.max(dW, dH);
    this.look.set(0, 0.6, -0.3);
    this.camBase.set(0, this.look.y + Math.sin(pitch) * d, this.look.z + Math.cos(pitch) * d);
    this.camera.position.copy(this.camBase); this.camera.lookAt(this.look);
  }
  setMode(mode) { this.mode = mode; this.fitCamera(); this.props.visible = mode === 'game'; }
  /** Điểm màn hình (px CSS trong canvas) -> mặt đất. */
  screenToGround(px, py, out) {
    const r = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera({ x: (px - r.left) / r.width * 2 - 1, y: -((py - r.top) / r.height) * 2 + 1 }, this.camera);
    return this.raycaster.ray.intersectPlane(this.ground, out || v3);
  }
  project(x, y, z, out = { x: 0, y: 0 }) {
    v3.set(x, y, z).project(this.camera); const r = this.canvas.getBoundingClientRect();
    out.x = (v3.x + 1) / 2 * r.width; out.y = (1 - v3.y) / 2 * r.height; return out;
  }

  // ----- đồng bộ từ sim -----
  acquire(e) {
    const list = this.pool[e.type]; let c = list.find(x => !x.obj.visible);
    if (!c) c = list[0];
    c.obj.visible = true; c.ent = e;
    const tint = e.boss ? 0xff9a7a : e.elite ? 0xffd27a : 0xffffff;
    for (const m of c.mats) m.color.set(tint);
    c.obj.scale.setScalar(e.scale * 1.3); c.spawned = false; c.lastAtk = 0; c.dead = false; c.t = 0;
    c.play('Spawn_Ground_Skeletons', { once: true }); c.state = '';
    return c;
  }
  syncEnemies(sim, dt) {
    const alive = new Set();
    for (const e of sim.enemies) {
      alive.add(e.id);
      let c = this.ents.get(e.id);
      if (!c) { c = this.acquire(e); this.ents.set(e.id, c); }
      c.ent = e;
      c.obj.position.set(e.x, e.spawnT > 0 ? -Math.min(1.2, e.spawnT * 1.2) * 0.6 : 0, e.z);
      c.obj.rotation.y = e.face;
      const a = ANIM[e.type];
      let want = c.state;
      if (e.spawnT > 0) want = 'spawn';
      else if (e.state === 'windup' || e.state === 'tele' || e.state === 'cast' || e.state === 'slam') want = e.type === 'mage' ? 'cast' : 'wind';
      else if (e.state === 'dash' || e.state === 'charge') want = 'dash';
      else if (e.state === 'rest') want = 'idle';
      else want = 'move';
      if (want !== c.state) {
        c.state = want;
        if (want === 'move') c.play(a.move, { speed: a.speed * Math.min(1.6, e.speed / 2.4) });
        else if (want === 'wind') c.play(e.type === 'warrior' || e.type === 'boss' ? 'Idle_Combat' : 'Idle_Combat', { fade: 0.08 });
        else if (want === 'cast') c.play('Spellcast_Raise', { once: true, fade: 0.08 });
        else if (want === 'dash') c.play(e.type === 'boss' ? 'Running_C' : 'Running_B', { speed: 1.3 });
        else if (want === 'idle') c.play('Idle_Combat');
      }
      if (e.atkT > 0.3 && c.lastAtk <= 0.3) c.play(a.atk, { once: true, fade: 0.06, speed: 1.3 });
      c.lastAtk = e.atkT;
      c.flash(e.flash > 0 ? 0.7 : (e.state === 'windup' || e.state === 'tele' ? 0.25 + 0.2 * Math.sin(this.time * 30) : 0));
      c.mixer.update(dt);
    }
    for (const [id, c] of this.ents) if (!alive.has(id)) {
      this.ents.delete(id);
      c.flash(0); c.play('Death_C_Skeletons', { once: true, fade: 0.05 }); c.dyingT = 1.1; this.dying.push(c);
    }
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const c = this.dying[i]; c.dyingT -= dt; c.mixer.update(dt);
      if (c.dyingT < 0.35) c.obj.position.y = -(0.35 - c.dyingT) * 3;
      if (c.dyingT <= 0) { c.obj.visible = false; c.obj.position.y = 0; this.dying.splice(i, 1); }
    }
  }
  syncHero(sim, dt) {
    const h = this.hero, p = sim.p; if (!h) return;
    h.obj.position.set(p.x, 0, p.z); h.obj.rotation.y = p.face;
    let want = 'Idle';
    if (p.dead || sim.phase === 'dying' || sim.phase === 'dead') want = 'Death_A';
    else if (p.moving) want = 'Running_A'; else if (p.firing) want = '1H_Ranged_Shooting';
    else if (sim.phase === 'clear' || sim.phase === 'victory') want = 'Cheer';
    if (want !== h.state) { h.state = want; h.play(want, { once: want === 'Death_A', speed: want === 'Running_A' ? 1.05 : 1 }); }
    h.flash(p.hurt > 0 ? 0.6 : 0);
    h.mixer.update(dt);
    this.torch.position.set(p.x, 4.6, p.z + 1.6);
  }
  syncShapes(sim) {
    const put = (im, i) => { m4.multiply(im.userData.base); im.setMatrixAt(i, m4); };
    const set = (im, i, x, y, z, ry, s) => { e4.set(0, ry, 0); q.setFromEuler(e4); m4.compose(v3.set(x, y, z), q, sc.setScalar(s)); im.setMatrixAt(i, m4); };
    // bóng
    let n = 0;
    const sh = (x, z, r) => { if (n < 48) { set(this.shadows, n++, x, 0.03, z, 0, r); } };
    if (this.hero && this.hero.obj.visible) sh(sim.p.x, sim.p.z, 0.75);
    for (const e of sim.enemies) if (e.spawnT <= 0.4) sh(e.x, e.z, e.r * 1.5 * (e.boss ? 0.9 : 1));
    for (const c of this.dying) sh(c.obj.position.x, c.obj.position.z, 0.6 * Math.max(0, c.dyingT));
    this.shadows.count = n; this.shadows.instanceMatrix.needsUpdate = true;
    // mũi tên: trục Y của model hướng theo vận tốc
    let k = 0;
    for (const b of sim.bullets) {
      if (k >= 120) break;
      v3.set(b.vx, 0, b.vz).normalize(); q.setFromUnitVectors(UP, v3);
      m4.compose(v3.set(b.x, 1.25, b.z), q, sc.setScalar(1.7)); put(this.arrowMesh, k++);
    }
    this.arrowMesh.count = k; this.arrowMesh.instanceMatrix.needsUpdate = true;
    k = 0;
    for (const bl of sim.blades) { if (k >= 6) break; e4.set(Math.PI / 2, -bl.a, 0); q.setFromEuler(e4); m4.compose(v3.set(bl.x, 1.1, bl.z), q, sc.setScalar(1.5)); put(this.bladeMesh, k++); }
    this.bladeMesh.count = k; this.bladeMesh.instanceMatrix.needsUpdate = true;
    let kc = 0, kh = 0;
    for (const p of sim.pickups) {
      if (p.kind === 'coin') { if (kc >= 200) continue; e4.set(Math.PI / 2, 0, this.time * 5 + p.id); q.setFromEuler(e4); m4.compose(v3.set(p.x, p.y + 0.3, p.z), q, sc.setScalar(2.2)); put(this.coinMesh, kc++); }
      else { if (kh >= 12) continue; e4.set(0, this.time * 2, 0); q.setFromEuler(e4); m4.compose(v3.set(p.x, p.y + 0.15 + Math.sin(this.time * 4) * 0.08, p.z), q, sc.setScalar(1.5)); put(this.heartMesh, kh++); }
    }
    this.coinMesh.count = kc; this.coinMesh.instanceMatrix.needsUpdate = true; this.heartMesh.count = kh; this.heartMesh.instanceMatrix.needsUpdate = true;
    this.bolts.update(sim.ebullets);
    // vạch báo trước
    let t = 0;
    for (const e of sim.enemies) {
      const dash = e.state === 'windup' && e.type === 'rogue' || e.state === 'tele';
      const ring = e.state === 'windup' && e.type === 'warrior' || e.state === 'slam';
      if ((dash || ring) && t < this.tele.length) {
        const m = this.tele[t++]; m.visible = true; m.material.opacity = 0.25 + 0.2 * Math.sin(this.time * 30);
        if (dash) { m.position.set(e.x + e.dx * 4.5, 0.05, e.z + e.dz * 4.5); m.rotation.y = Math.atan2(-e.dz, e.dx) ; m.scale.set(9, 1, e.boss ? 2.4 : 0.9); }
        else { m.position.set(e.x, 0.05, e.z); m.rotation.y = 0; const r = e.state === 'slam' ? 4.2 : e.r + 1.5; m.scale.set(r * 2, 1, r * 2); }
      }
    }
    for (let i = t; i < this.tele.length; i++) this.tele[i].visible = false;
    const p = sim.p, aim = p.firing && sim.phase === 'combat';
    this.aimLine.visible = aim; if (aim) { this.aimLine.position.set(p.x + p.aimX * 3.9, 0.07, p.z + p.aimZ * 3.9); this.aimLine.rotation.y = Math.atan2(p.aimX, p.aimZ); }
    this.doorGlow.material.opacity = sim.phase === 'clear' || sim.phase === 'draft' || sim.phase === 'skillpick' || sim.phase === 'chest' ? 0.55 + 0.25 * Math.sin(this.time * 4) : 0;
  }

  /** Mỗi khung vẽ. */
  frame(sim, dt) {
    this.time += dt;
    if (this.mode === 'game') {
      this.setRoom(sim.room);
      this.syncHero(sim, dt); this.syncEnemies(sim, dt); this.syncShapes(sim);
      // lửa đuốc
      if (Math.random() < 0.5) { const f = this.flames[(Math.random() * this.flames.length) | 0]; this.fx.burst('spark', f.x, f.y, f.z, 1, { color: 0xffa24a, speed: 0.6, life: 0.5, size: 0.7, gravity: -1.5, up: 0.3 }); }
    } else if (this.hero) { this.hero.mixer.update(dt); this.hero.obj.position.set(this.homeX || 0, 0, 3.9); this.hero.obj.rotation.y = Math.PI * 0.1 + Math.sin(this.time * 0.4) * 0.12; this.torch.position.set(1.5, 3, 6); this.shadows.count = 1; this.set1Shadow(); }
    this.fx.update(dt);
    this.camera.position.set(this.camBase.x + this.fx.camOff.x, this.camBase.y + this.fx.camOff.y, this.camBase.z);
    this.renderer.render(this.scene, this.camera);
    const i = this.renderer.info.render; this.stats.calls = i.calls; this.stats.tris = i.triangles;
  }
  set1Shadow() { m4.compose(v3.set(this.homeX || 0, 0.03, 3.9), q.identity(), sc.setScalar(0.8)); this.shadows.setMatrixAt(0, m4); this.shadows.instanceMatrix.needsUpdate = true; }
  /** Ẩn mọi thứ thuộc ván (khi ở sảnh). */
  hideGame() { for (const c of this.ents.values()) c.obj.visible = false; this.ents.clear(); for (const c of this.dying) c.obj.visible = false; this.dying.length = 0; this.arrowMesh.count = 0; this.coinMesh.count = 0; this.heartMesh.count = 0; this.bladeMesh.count = 0; this.bolts.update([]); this.aimLine.visible = false; for (const m of this.tele) m.visible = false; this.doorGlow.material.opacity = 0; this.propKey = ''; this.props.clear(); }
}
