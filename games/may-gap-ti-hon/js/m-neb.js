import * as THREE from 'three';
import { rand } from './kit.js';

// NÉ BẪY!: hành lang hầm ngục có bẫy chông thò thụt theo nhịp. Giữ để đi, thả để đứng chờ.
// Chông rung nhẹ trước khi bật lên (báo trước), đứng trên ô bẫy lúc chông lên là thua. Tới cổng là thắng.
export const DUNGEON_DECOR = ['dungeon/dirt', 'dungeon/rocks', 'dungeon/wood-structure', 'dungeon/stairs', 'dungeon/shield-rectangle', 'dungeon/weapon-spear'];
export default {
  id: 'neb', pack: 'dungeon', verb: 'NÉ BẪY!', hint: 'Giữ để đi, thả để đứng chờ bẫy hạ', input: 'hold', base: 6,
  models: ['dungeon/floor', 'dungeon/floor-detail', 'dungeon/wall', 'dungeon/wall-half', 'dungeon/wall-narrow', 'dungeon/column', 'dungeon/banner', 'dungeon/gate', 'dungeon/trap', 'dungeon/barrel', 'dungeon/pot', ...DUNGEON_DECOR],
  create(d, ctx) {
    d.base(0x4a4560, 4.6);
    const s = ctx.speed;
    // Dựng hành lang theo trục x rồi xoay -90° để đường đi chạy từ sau ra trước: người chơi đi về phía camera, thấy mặt.
    const G = new THREE.Group(); G.rotation.y = -Math.PI / 2; d.root.add(G);
    const fl = [], det = [];
    for (let x = -3; x <= 3; x++) for (let z = -1; z <= 1; z++) ((x + z * 3) % 3 === 0 ? det : fl).push({ x, z });
    d.tiles('dungeon/floor', fl, G); d.tiles('dungeon/floor-detail', det, G);
    const side = [];
    for (let x = -3; x <= 2; x++) side.push({ x, z: -1.9 }, { x, z: 1.9, ry: Math.PI });
    d.tiles('dungeon/wall', side.filter((_, i) => i % 4 > 1), G); d.tiles('dungeon/wall-narrow', side.filter((_, i) => i % 4 < 2), G);
    d.tiles('dungeon/banner', [{ x: -1, z: -1.4 }, { x: 1.3, z: -1.4 }], G);
    d.tiles('dungeon/column', [{ x: -3.4, z: -1.4 }, { x: -3.4, z: 1.4 }, { x: 3.0, z: -1.4 }, { x: 3.0, z: 1.4 }], G);
    d.put('dungeon/wall-half', -3.5, 0, 0, Math.PI / 2, 1, G);
    d.put('dungeon/wood-structure', -2.2, 0, -2.9, 0, 1, G); d.put('dungeon/dirt', 0.4, 0, -3.0, 0, 0.8, G); d.put('dungeon/rocks', -0.8, 0, 3.0, 0.5, 0.7, G);
    d.put('dungeon/stairs', 3.6, -0.9, 0, -Math.PI / 2, 1, G); d.put('dungeon/barrel', 2.2, 0, -2.7, 0, 1, G); d.put('dungeon/pot', 1.6, 0, 2.8, 0.4, 1, G);
    d.put('dungeon/shield-rectangle', 0.1, 0.4, 1.45, Math.PI, 1.3, G); d.put('dungeon/weapon-spear', -2.0, 0, 1.5, 0, 1.4, G).rotation.x = 0.25;
    const gate = d.put('dungeon/gate', 2.95, 0, 0, -Math.PI / 2, 1.3, G);
    const door = gate.getObjectByName('door');

    // Bẫy: cách nhau 1,2; khoảng trống giữa hai bẫy đủ chỗ đứng chờ.
    const N = s >= 1.5 ? 4 : 3, X0 = -1.55, SP = N === 4 ? 1.1 : 1.3, P = 1.55 / s, UP = 0.46;
    const traps = [];
    for (let i = 0; i < N; i++) {
      const o = d.put('dungeon/trap', X0 + i * SP, 0, 0, 0, 1.15, G);
      traps.push({ x: X0 + i * SP, o, sp: o.getObjectByName('spikes'), ph: (i * 0.37 + rand(0, 0.25)) % 1, was: false });
    }
    // Chông lên trong khoảng [0, UP) của chu kỳ; 0,12 chu kỳ trước đó là rung báo.
    const frac = (tr, t) => ((t / P + tr.ph) % 1 + 1) % 1;
    const lethal = (tr, t) => frac(tr, t) < UP;
    const HIT = 0.42, SPD = 1.9 * s, END = 2.55;
    const p = d.char(ctx.player, -2.7, 0, Math.PI / 2, 'idle'); G.add(p.obj);
    let t = 0, x = -2.7, dead = false, open = 0;
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 5.4, 4.4], look: [0, 0, 0.1], fit: 3.2, fitP: 2.4 },
      update(dt, inp) {
        t += dt;
        for (const tr of traps) {
          const f = frac(tr, t), up = f < UP;
          const y = up ? 0 : f > 1 - 0.12 ? -0.17 + Math.sin(t * 60) * 0.015 : -0.2;
          if (tr.sp) tr.sp.position.y += ((up ? 0.0 : y) - tr.sp.position.y) * Math.min(1, dt * (up ? 40 : 12));
          if (up && !tr.was && Math.abs(tr.x - x) < 2) ctx.sfx('click', { rate: 0.7, vol: 0.6 });
          tr.was = up;
        }
        if (m.state === 'play') {
          if (inp.held) { x += SPD * dt; p.play('walk', { speed: 1.2 * s }); } else p.play('idle');
          for (const tr of traps) if (Math.abs(tr.x - x) < HIT && lethal(tr, t)) {
            dead = true; m.state = 'lost'; p.play('die', { once: true }); ctx.sfx('crash');
            m.focus.set(0, 0.4, x); ctx.burst('spark', m.focus, 14, { color: 0xff6b6b, speed: 2.4 });
          }
          if (m.state === 'play' && x >= END) { m.state = 'won'; open = 0.0001; p.play('emote-yes', { once: true }); ctx.sfx('open'); m.focus.set(0, 0.6, 2.9); }
        }
        if (open > 0 && door) { open = Math.min(1, open + dt * 3); door.position.y = open * 0.7; }
        p.obj.position.x = x;
      },
      bot(want) {
        if (m.state !== 'play') return null;
        if (want !== 'win') {
          // Muốn thua: đi tới sát bẫy đầu tiên rồi đứng ngay trên nó.
          const tr = traps[0];
          return { x: 0, y: 0, down: x < tr.x };
        }
        // Nếu đi liền từ giờ, có ô bẫy nào lên đúng lúc mình đứng trên nó không? Có thì đứng chờ (khi đang ở chỗ an toàn).
        const onTrap = traps.some(tr => Math.abs(tr.x - x) < HIT + 0.02);
        const dt = 1 / 60;
        let xx = x, tt = t, safe = true;
        const next = traps.find(tr => tr.x + HIT > x);
        const lim = next ? Math.min(END, next.x + HIT + 0.05) : END;
        while (xx < lim) { xx += SPD * dt; tt += dt; for (const tr of traps) if (Math.abs(tr.x - xx) < HIT + 0.04 && lethal(tr, tt)) safe = false; if (!safe) break; }
        return { x: 0, y: 0, down: safe || onTrap };
      },
    };
    return m;
  },
};
