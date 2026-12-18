import * as THREE from 'three';
import { preload, character } from './assets.js';
import { rand } from './kit.js';

// Sảnh: bên trong lồng kính máy gắp. Nhân vật cao bằng người thật, còn khu trò chơi bên ngoài
// phóng to ×5 nên khách và máy móc trông như người khổng lồ nhìn vào.
const S = 5, OUT_Y = -1.9;
export const LOBBY_MODELS = ['arcade/floor', 'arcade/prizes', 'arcade/column', 'arcade/wall', 'arcade/wall-window', 'arcade/wall-door-rotate', 'arcade/wall-corner',
  'arcade/character-gamer', 'arcade/character-employee', 'arcade/arcade-machine', 'arcade/pinball', 'arcade/dance-machine', 'arcade/air-hockey', 'arcade/basketball-game',
  'arcade/vending-machine', 'arcade/gambling-machine', 'arcade/ticket-machine', 'arcade/prize-wheel', 'arcade/cash-register', 'arcade/claw-machine', 'shop/gacha-machine'];

export function buildLobby(d, ctx) {
  // Hố đồ chơi trên nóc tủ máy
  d.grid('arcade/floor', -2, 2, -2, 2, 0, 1);
  d.put('arcade/prizes', -1.55, 0, -1.6, 0.5, 1.0); d.put('arcade/prizes', 1.6, 0, -1.6, -0.5, 1.0);
  const toys = [['arcade/pinball', -1.6, -0.4], ['arcade/vending-machine', -0.9, -1.2], ['arcade/arcade-machine', 0.75, -1.05], ['arcade/gambling-machine', -1.75, 0.7], ['arcade/ticket-machine', 1.75, 1.3]];
  for (const [id, x, z] of toys) d.put(id, x, 0, z, rand(-0.6, 0.6), 0.5);
  d.put('arcade/air-hockey', -0.9, 0, 1.5, 0.4, 0.45);
  d.put('arcade/basketball-game', 0.1, 0, -1.6, 0, 0.45);
  for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) { const c = d.put('arcade/column', x, 0, z); c.scale.set(0.35, 3.4, 0.35); }
  // Thân tủ: tường arcade phóng ×2, mặt trước có ô cửa nhả quà.
  for (const [id, x] of [['arcade/wall', -1.25], ['arcade/wall-window', 1.25]]) { const w = d.put(id, x, -2.0, 2.55, 0, 2.5); w.scale.y = 2; }
  for (const z of [-1.25, 1.25]) { const w = d.put('arcade/wall', -2.55, -2.0, z, Math.PI / 2, 2.5); w.scale.y = 2; const w2 = d.put('arcade/wall', 2.55, -2.0, z, -Math.PI / 2, 2.5); w2.scale.y = 2; }
  // Kính: mặt phẳng mờ, chỉ ba mặt sau/bên để không che camera.
  const glassM = d.own(new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  const gGeo = d.own(new THREE.PlaneGeometry(4.8, 3.4).translate(0, 1.7, 0));
  for (const [x, z, ry] of [[0, -2.4, 0], [-2.4, 0, Math.PI / 2], [2.4, 0, -Math.PI / 2]]) { const g = new THREE.Mesh(gGeo, glassM); g.position.set(x, 0, z); g.rotation.y = ry; g.renderOrder = 3; d.root.add(g); }
  const gacha = d.put('shop/gacha-machine', 1.2, 0, 0.2, -0.5, 1.1);

  // Khu trò chơi khổng lồ bên ngoài
  d.tiles('arcade/floor', (() => { const l = []; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 2; z++) l.push({ x: x * S, y: OUT_Y, z: z * S, s: S }); return l; })());
  const room = [
    ['arcade/claw-machine', -10, -12, 0.3], ['arcade/dance-machine', -5, -14, 0], ['arcade/arcade-machine', 5, -14.5, 0], ['arcade/arcade-machine', 8, -14, -0.2],
    ['arcade/pinball', 11, -10, -0.5], ['arcade/prize-wheel', -13, -6, 0.9], ['arcade/vending-machine', 13, -4, -1.1], ['arcade/cash-register', 11, 3, -1.4],
    ['arcade/ticket-machine', -12.5, 1.5, 1.2], ['arcade/gambling-machine', 8, -8.5, -0.3], ['arcade/air-hockey', -8, -6.5, 0.2], ['arcade/basketball-game', 0, -13, 0],
  ];
  for (const [id, x, z, ry] of room) d.put(id, x, OUT_Y, z, ry, S);
  ['arcade/wall', 'arcade/wall-window', 'arcade/wall', 'arcade/wall-door-rotate', 'arcade/wall', 'arcade/wall-window', 'arcade/wall'].forEach((id, i) => d.put(id, (i - 3) * S, OUT_Y, -18, 0, S));
  d.put('arcade/wall-corner', -17.5, OUT_Y, -16.5, Math.PI / 2, S); d.put('arcade/wall-corner', 17.5, OUT_Y, -16.5, Math.PI, S);
  d.put('arcade/column', -15, OUT_Y, -10, 0, S * 0.8); d.put('arcade/column', 15, OUT_Y, -11, 0, S * 0.8);
  const gamer = d.char('arcade/character-gamer', -1.3, -4.0, 0.2, 'idle', S); gamer.obj.position.y = OUT_Y;
  const staff = d.char('arcade/character-employee', 3.6, -6.2, -0.4, 'idle', S); staff.obj.position.y = OUT_Y;
  d.shadowOf.splice(d.shadowOf.length - 2, 2);
  gamer.play('emote-yes'); staff.play('interact-left');

  let hero = null, heroId = null, locked = false, pop = 0, shake = 0;
  const black = d.own(new THREE.MeshBasicMaterial({ color: 0x140c24 }));
  const L = {
    gacha, focus: new THREE.Vector3(0, 0.6, 0),
    cam: { pos: [0, 1.25, 4.2], look: [0, 1.0, -0.3], fit: 2.0, fitP: 2.3 },
    gachaCam: { pos: [1.5, 1.3, 3.0], look: [0.8, 0.55, 0.3], fit: 1.3, fitP: 1.5 },
    async setHero(id, isLocked) {
      heroId = id; await preload([id]);
      if (heroId !== id) return;
      if (hero) { hero.mixer.stopAllAction(); hero.obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); d.root.remove(hero.obj); d.chars.splice(d.chars.indexOf(hero), 1); d.shadowOf = d.shadowOf.filter(s => s.obj !== hero.obj); }
      hero = character(id); locked = isLocked;
      hero.obj.position.set(-0.2, 0, 0.5); hero.obj.rotation.y = 0.15;
      if (locked) hero.obj.traverse(o => { if (o.isMesh) o.material = black; });
      d.root.add(hero.obj); d.chars.push(hero); d.shadow(hero.obj, 0.55);
      hero.play(locked ? 'idle' : 'emote-yes', { once: !locked });
      pop = 0.0001;
    },
    cheer() { if (hero) hero.play('emote-yes', { once: true }); },
    spin() { shake = 0.9; },
    update(dt, t) {
      if (hero && !locked && hero.anim === 'emote-yes' && !hero.mixer._actions.some(a => a.isRunning())) hero.play('idle');
      if (pop > 0) { pop += dt; const k = Math.min(1, pop * 4); hero.obj.scale.setScalar(k < 1 ? 0.6 + 0.4 * (1 + Math.sin(k * Math.PI) * 0.3) * k : 1); if (k >= 1) pop = 0; }
      if (shake > 0) { shake -= dt; gacha.rotation.z = Math.sin(shake * 40) * shake * 0.12; gacha.position.y = Math.abs(Math.sin(shake * 20)) * 0.06; }
      gamer.obj.rotation.y = 0.25 + Math.sin(t * 0.6) * 0.15;
      staff.obj.rotation.y = -0.35 + Math.sin(t * 0.5 + 1) * 0.12;
    },
  };
  return L;
}
