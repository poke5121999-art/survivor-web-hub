import * as THREE from 'three';
import { pick, shuffle } from './kit.js';

// NHẢY!: trượt ván qua công viên, chạm để ollie qua hai chướng ngại. Thế giới trôi, người đứng yên.
const OBST = [
  { id: 'skate/obstacle-box', half: 0.5, h: 0.22, ry: 0 },
  { id: 'skate/bench', half: 0.39, h: 0.5, ry: 0 },
  { id: 'skate/obstacle-middle', half: 0.5, h: 0.3, ry: Math.PI / 2 },
  { id: 'skate/pallet', half: 0.25, h: 0.16, ry: 0, stack: 2 },
  { id: 'skate/obstacle-box-grind', half: 0.5, h: 0.21, ry: Math.PI / 2 },
];
const DECOR_BACK = ['skate/half-pipe', 'skate/ramp', 'skate/bowl-side', 'skate/structure-wood-platform', 'skate/benches', 'skate/rail-high', 'skate/steps-rail', 'skate/half-pipe-low', 'skate/vehicle', 'skate/scooter'];

export default {
  id: 'nhay', pack: 'skate', verb: 'NHẢY!', hint: 'Chạm để bật ván qua chướng ngại', input: 'tap', base: 5,
  models: [...OBST.map(o => o.id), ...DECOR_BACK, 'skate/floor-concrete', 'skate/fence', 'skate/skateboard'],
  create(d, ctx) {
    const s = ctx.speed, V = 4.2 * s, G = 15 * s * s, VY = 5.2 * s;
    const scroll = new THREE.Group(); d.root.add(scroll);
    d.base(0x8c86a8, 4.2);
    const floor = []; for (let x = -9; x <= 9; x++) for (let z = -3; z <= 1; z++) floor.push({ x, z });
    const fl = d.tiles('skate/floor-concrete', floor); scroll.add(fl);
    const fence = []; for (let x = -9; x <= 9; x++) fence.push({ x, z: 0.75 }, { x, z: -3.4 });
    scroll.add(d.tiles('skate/fence', fence));
    const decor = shuffle(DECOR_BACK.slice()).map((id, i) => d.put(id, -8 + i * 1.9, 0, -2.0, id === 'skate/vehicle' ? Math.PI / 2 : 0));
    // Hai chướng ngại cách nhau đủ xa để kịp tiếp đất rồi nhảy tiếp.
    const pickO = shuffle(OBST.slice()).slice(0, 2);
    const gap = 4.6 + Math.random() * 1.6;
    const obs = pickO.map((o, i) => {
      const g = new THREE.Group(); g.position.set(5.5 + i * gap, 0, -0.5);
      const n = o.stack || 1;
      for (let k = 0; k < n; k++) d.put(o.id, 0, k * 0.155, 0, o.ry, 1, g);
      d.root.add(g);
      return { g, half: o.half, h: o.h * n, passed: false };
    });

    const p = d.char(ctx.player, 0, -0.5, Math.PI / 2, 'skate');
    const board = d.put('skate/skateboard', 0, 0, 0, 0, 1, p.obj);
    board.position.set(0, 0, 0);
    let y = 0, vy = 0, air = false, crashed = false, dist = 0, roll = 0;
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [1.2, 1.55, 4.4], look: [1.7, 0.45, -0.5], fit: 2.0, fitP: 3.0 },
      update(dt, inp) {
        if (!crashed) {
          dist += V * dt;
          fl.position.x = -(dist % 1); scroll.children[1].position.x = fl.position.x;
          for (const o of decor) { o.position.x -= V * 0.6 * dt; if (o.position.x < -9) o.position.x += 19; }
          for (const o of obs) o.g.position.x -= V * dt;
          if (inp.down && !air && m.state === 'play') { air = true; vy = VY; p.play('skate-air'); ctx.sfx('tap', { rate: 1.2 }); }
        }
        if (air || crashed) {
          vy -= G * dt; y += vy * dt;
          if (y <= 0 && !crashed) { y = 0; air = false; vy = 0; p.play('skate', { fade: 0.08 }); }
        }
        if (!crashed && m.state === 'play') {
          for (const o of obs) {
            const dx = Math.abs(o.g.position.x);
            if (dx < o.half + 0.16 && y < o.h - 0.03) {
              crashed = true; vy = 3.2 * s; m.state = 'lost'; p.play('die', { once: true }); m.focus.set(0, 0.4, -0.5); ctx.sfx('drop');
            } else if (!o.passed && o.g.position.x < -(o.half + 0.2)) { o.passed = true; ctx.sfx('tick', { rate: 1.5 }); }
          }
          if (obs.every(o => o.passed) && !air) { m.state = 'won'; p.play('skate-grab', { once: true }); m.focus.set(0, 0.6, -0.5); }
        }
        if (crashed) { roll += dt * 9; p.obj.rotation.z = Math.min(roll, 1.5); if (y < -0.0) { y = 0; vy = 0; } }
        p.obj.position.y = y;
        board.rotation.x = air ? Math.sin(Math.min(1, y * 2) * Math.PI) * 0.4 : 0;
      },
      bot(want) {
        if (want !== 'win') return null;
        const next = obs.find(o => !o.passed && o.g.position.x > -o.half);
        if (!next || air) return { x: 0, y: 0, down: false };
        // Bật sao cho chướng ngại nằm đúng dưới đỉnh cú nhảy.
        const tAir = 2 * VY / G, lead = (next.g.position.x - next.half - 0.16) / V;
        const best = (tAir - 2 * (next.half + 0.16) / V) / 2;
        return { x: 0, y: 0, down: lead <= best && lead > 0 };
      },
    };
    return m;
  },
};
