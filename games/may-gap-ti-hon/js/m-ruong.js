import * as THREE from 'three';
import { rand, pick } from './kit.js';

// MỞ RƯƠNG!: giữ ngón tay (hoặc chạm) chỗ nào thì nhân vật chạy tới đó. Lượm chìa rồi tới rương.
export default {
  id: 'ruong', pack: 'dungeon', verb: 'MỞ RƯƠNG!', hint: 'Chạm để chạy: lấy chìa, tới rương', input: 'move', base: 6,
  models: ['dungeon/floor', 'dungeon/floor-detail', 'dungeon/wall', 'dungeon/wall-opening', 'dungeon/wall-half', 'dungeon/wall-narrow', 'dungeon/column', 'dungeon/banner', 'dungeon/gate',
    'dungeon/barrel', 'dungeon/pot', 'dungeon/table', 'dungeon/chair', 'dungeon/wood-support', 'dungeon/stones', 'dungeon/potion', 'dungeon/key', 'dungeon/chest', 'dungeon/coin', 'dungeon/weapon-sword', 'dungeon/shield-round'],
  create(d, ctx) {
    d.base(0x4a4560, 4.4);
    const fl = [], det = [];
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) ((x * 7 + z * 3) % 4 === 0 ? det : fl).push({ x, z });
    d.tiles('dungeon/floor', fl); d.tiles('dungeon/floor-detail', det);
    const back = ['dungeon/wall', 'dungeon/wall-narrow', 'dungeon/wall-opening', 'dungeon/wall-narrow', 'dungeon/wall'];
    back.forEach((id, i) => d.put(id, -2 + i, 0, -3));
    for (let z = -2; z <= 1; z++) { d.put(z % 2 ? 'dungeon/wall-half' : 'dungeon/wall', -3, 0, z, Math.PI / 2); d.put(z % 2 ? 'dungeon/wall' : 'dungeon/wall-half', 3, 0, z, -Math.PI / 2); }
    d.put('dungeon/gate', 0, 0, -2.45); d.put('dungeon/banner', -1, 0, -2.0); d.put('dungeon/banner', 1, 0, -2.0);
    d.put('dungeon/column', -2.5, 0, -2.5); d.put('dungeon/column', 2.5, 0, -2.5);
    d.put('dungeon/barrel', -2.4, 0, 1.9); d.put('dungeon/barrel', -2.0, 0, 2.3, 0.6, 0.8); d.put('dungeon/pot', 2.4, 0, 2.2);
    d.put('dungeon/table', 2.2, 0, -1.6, 0.2); d.put('dungeon/chair', 1.7, 0, -1.3, 2.4); d.put('dungeon/potion', 2.3, 0.315, -1.65, 0, 0.6);
    d.put('dungeon/wood-support', -2.2, 0, 0.2, Math.PI / 2, 0.9); d.put('dungeon/stones', -2.3, 0, -1.6);
    d.put('dungeon/weapon-sword', 2.15, 0.32, -1.4, 1.2, 0.7).rotation.z = Math.PI / 2; d.put('dungeon/shield-round', 2.75, 0.5, 0.6, -Math.PI / 2);

    // Chìa và rương ở hai phía, người đứng giữa: đi hết ~5,5 ô.
    const side = Math.random() < 0.5 ? 1 : -1;
    const keyP = new THREE.Vector3(side * rand(1.3, 1.8), 0, rand(-1.4, 1.2));
    const chestP = new THREE.Vector3(-side * rand(1.2, 1.7), 0, rand(-1.6, -0.6));
    const key = d.put('dungeon/key', keyP.x, 0.15, keyP.z, 0, 0.8);
    const chest = d.put('dungeon/chest', chestP.x, 0, chestP.z, -side * 0.6, 1.25);
    const coins = [0, 1, 2, 3, 4].map(() => { const c = d.put('dungeon/coin', chestP.x, 0.3, chestP.z, 0, 0.6); c.visible = false; return c; });
    const coinV = coins.map(() => new THREE.Vector3());
    const p = d.char(ctx.player, 0, 1.3, Math.PI, 'idle');
    const dest = p.obj.position.clone();
    const SPD = 2.7 * ctx.speed;
    let hasKey = false, opened = 0, t = 0;
    const tmp = new THREE.Vector3();
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 5.4, 4.3], look: [0, 0, -0.1], fit: 3.1 },
      update(dt, inp) {
        t += dt;
        if (m.state === 'play' && (inp.down || inp.held)) dest.set(THREE.MathUtils.clamp(inp.local.x, -2.4, 2.4), 0, THREE.MathUtils.clamp(inp.local.z, -2.3, 2.3));
        tmp.subVectors(dest, p.obj.position); tmp.y = 0;
        const L = tmp.length();
        if (L > 0.05 && m.state === 'play') {
          const st = Math.min(L, SPD * dt);
          p.obj.position.addScaledVector(tmp, st / L);
          p.obj.rotation.y = Math.atan2(tmp.x, tmp.z);
          p.play('sprint', { speed: ctx.speed });
        } else if (m.state === 'play') p.play('idle');
        if (!hasKey) {
          key.rotation.y += dt * 3; key.position.y = 0.15 + Math.sin(t * 5) * 0.05;
          if (p.obj.position.distanceTo(keyP) < 0.45) { hasKey = true; ctx.sfx('prize'); ctx.burst('star', keyP, 10, { color: 0xffd54a, speed: 2.4, size: 0.7 }); }
        } else { key.position.set(p.obj.position.x, 0.95 + Math.sin(t * 7) * 0.04, p.obj.position.z); key.rotation.y += dt * 6; }
        if (hasKey && m.state === 'play' && p.obj.position.distanceTo(chestP) < 0.62) {
          m.state = 'won'; opened = 0.0001; key.visible = false; ctx.sfx('open'); p.play('emote-yes', { once: true });
          m.focus.set(chestP.x, 0.5, chestP.z);
          coins.forEach((c, i) => { c.visible = true; coinV[i].set(Math.cos(i * 1.3) * 1.2, 3.2 + i * 0.25, Math.sin(i * 1.3) * 1.2); });
        }
        if (opened > 0) {
          opened += dt;
          const k = Math.min(1, opened * 6), b = 1.25 * (1 + Math.sin(k * Math.PI) * 0.35);
          chest.scale.set(b, 1.25 * (2 - b / 1.25), b);
          coins.forEach((c, i) => {
            if (c.position.y < 0.05 && coinV[i].y < 0) return;
            coinV[i].y -= 9 * dt; c.position.addScaledVector(coinV[i], dt); c.rotation.y += dt * 10;
          });
        }
      },
      onTimeout() { m.state = 'lost'; p.play('emote-no', { once: true }); m.focus.copy(p.obj.position).setY(0.5); },
      bot(want) {
        if (want !== 'win') return null;
        const goal = hasKey ? chestP : keyP;
        const n = d.toNdc(goal, new THREE.Vector2());
        return { x: n.x, y: n.y, down: true };
      },
    };
    return m;
  },
};
