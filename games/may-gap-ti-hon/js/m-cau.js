import * as THREE from 'three';
import { rand } from './kit.js';

// QUA CẦU!: chạy tự động qua dãy bục gỗ và cây cầu treo trên suối. Chạm để nhảy qua chỗ hở.
// Rơi xuống nước là thua, tới bục có cờ là thắng. Thế giới trôi, người đứng yên (như NHẢY!).
const TOP = 0.47, WATER = 0.08;
export default {
  id: 'cau', pack: 'forest', verb: 'QUA CẦU!', hint: 'Chạm để nhảy qua chỗ hở', input: 'tap', base: 5,
  models: ['forest/platform', 'forest/bridge', 'forest/rocks-ramp', 'forest/rocks-high', 'forest/rocks-low', 'forest/stones', 'forest/tree', 'forest/tree-high', 'forest/plant',
    'forest/building-structure', 'forest/building-roof', 'forest/building-platform', 'forest/ladder', 'forest/flag', 'forest/tent', 'forest/patch-grass'],
  create(d, ctx) {
    const s = ctx.speed, V = 2.6 * s, VY = 4.3 * s, G = 15 * s * s, PX = -0.7;
    const L = V * 2 * VY / G;   // tầm nhảy, không đổi theo tốc độ
    d.base(0x3d8fc4, 4.4);
    const water = new THREE.Mesh(d.own(new THREE.PlaneGeometry(9, 4.2).rotateX(-Math.PI / 2)), d.own(new THREE.MeshLambertMaterial({ color: 0x46b4e6, transparent: true, opacity: 0.9 })));
    water.position.y = WATER; d.root.add(water);
    const bank = []; for (let x = -4; x <= 4; x++) bank.push({ x, z: -2.0, ry: (x & 3) * Math.PI / 2 }, { x, z: -3.0 });
    d.tiles('forest/patch-grass', bank);
    d.tiles('forest/tree', [{ x: -3.4, z: -2.6 }, { x: -1.2, z: -2.9, s: 0.9 }, { x: 1.6, z: -2.7 }, { x: 3.6, z: -2.4, s: 0.85 }]);
    d.put('forest/tree-high', 0.3, 0, -3.2); d.tiles('forest/plant', [{ x: -2.4, z: -1.7 }, { x: 2.5, z: -1.8, ry: 2 }]);

    const W = new THREE.Group(); d.root.add(W);
    const solids = [], plats = [], gaps = [];
    let u = -3;
    const plat = n => { for (let k = 0; k < n; k++) plats.push({ x: u + 0.5 + k, z: 0 }); solids.push([u, u + n]); u += n; };
    const bridge = () => { d.put('forest/bridge', u + 0.52, 0.2, 0, 0, 1, W); solids.push([u, u + 1.04]); u += 1.04; };
    const gap = w => { gaps.push([u, u + w]); u += w; };
    plat(4); gap(rand(0.6, 0.75)); plat(1); bridge(); plat(1); gap(rand(0.75, 0.88)); plat(1); gap(rand(0.85, 0.95));
    const goal = u; plat(3);
    d.tiles('forest/platform', plats, W);
    // Trang trí trôi theo đường: dốc đá đầu, đá giữa suối, nhà trên cây ở đích.
    d.put('forest/rocks-ramp', -3.4, 0, 0.1, Math.PI / 2, 1, W); d.put('forest/tent', -2.4, TOP, -0.85, 0.4, 0.7, W);
    gaps.forEach(([a, b], i) => d.put(i % 2 ? 'forest/rocks-low' : 'forest/stones', (a + b) / 2, -0.25, 0.9 + i * 0.15, i, 0.6, W));
    d.put('forest/rocks-high', goal - 3, -0.1, -1.1, 0.3, 0.8, W);
    d.put('forest/building-structure', goal + 1.6, TOP, -0.75, 0, 0.9, W); d.put('forest/building-roof', goal + 1.6, TOP + 0.9, -0.75, 0, 0.9, W);
    d.put('forest/building-platform', goal + 2.6, 0, 0.9, 0, 0.8, W); d.put('forest/ladder', goal + 2.6, 0, 1.45, 0, 0.8, W);
    const flag = d.put('forest/flag', goal + 0.9, TOP, -0.25, 0, 1.2, W);

    const p = d.char(ctx.player, PX, 0, Math.PI / 2, 'sprint');
    let dist = -0.3, y = TOP, vy = 0, air = false, falling = false;
    const onSolid = x => { for (let i = 0; i < solids.length; i++) if (x > solids[i][0] - 0.1 && x < solids[i][1] + 0.1) return true; return false; };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0.5, 2.0, 4.8], look: [0.5, 0.45, 0], fit: 2.3, fitP: 2.1 },
      update(dt, inp) {
        if (m.state === 'play' && !falling) {
          if (inp.down && !air) { air = true; vy = VY; p.play('jump', { fade: 0.05 }); ctx.sfx('tap', { rate: 1.25 }); }
          dist += V * dt;
          if (!air && !onSolid(dist)) { falling = true; vy = 0; p.play('fall'); }
        }
        if (air || falling) {
          vy -= G * dt; y += vy * dt;
          if (air && y <= TOP && vy < 0) {
            if (onSolid(dist)) { y = TOP; air = false; vy = 0; p.play('sprint', { fade: 0.06, speed: s }); ctx.sfx('thud', { vol: 0.7 }); }
            else { air = false; falling = true; p.play('fall'); }
          }
          if (falling && y < WATER - 0.1 && m.state === 'play') {
            m.state = 'lost'; m.focus.set(PX, 0.3, 0); ctx.sfx('drop', { rate: 0.7 });
            ctx.burst('dot', m.focus, 22, { color: 0x9fe3ff, speed: 3.2, size: 0.4, gravity: 9, lift: 2 });
          }
          if (falling && y < -0.6) { y = -0.6; vy = 0; }
        }
        if (m.state === 'play' && !air && dist > goal + 0.6) { m.state = 'won'; p.play('emote-yes', { once: true }); m.focus.set(PX, 0.9, 0); }
        if (m.state === 'won') flag.rotation.y += dt * 6;
        W.position.x = PX - dist;
        p.obj.position.y = y;
      },
      bot(want) {
        if (want !== 'win' || m.state !== 'play') return null;
        if (air || falling) return { x: 0, y: 0, down: false };
        const g = gaps.find(([a]) => a > dist - 0.05);
        if (!g) return { x: 0, y: 0, down: false };
        // Bật sao cho đỉnh cú nhảy nằm giữa chỗ hở, nhưng không trễ hơn mép.
        const take = Math.min((g[0] + g[1]) / 2 - L / 2, g[0] + 0.02);
        return { x: 0, y: 0, down: dist >= take - V / 120 };
      },
    };
    return m;
  },
};
