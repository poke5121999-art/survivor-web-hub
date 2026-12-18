import * as THREE from 'three';
import { rand, shuffle } from './kit.js';
import { DUNGEON_DECOR } from './m-neb.js';

// TRÙM — TRỐN ORC: orc cầm kiếm đuổi khắp hầm. Giữ ngón tay chỗ nào thì chạy tới đó.
// Bước 1: nhặt đủ 6 đồng xu. Bước 2: cổng mở, chạy ra cổng. Orc chạm vào là thua.
// Orc chậm hơn người chơi nhưng nhanh dần; cột và thùng chắn đường cả hai bên, dùng chúng để cắt đuôi.
const SOLIDS = [[-1.6, -0.7], [1.6, -0.7], [-1.3, 1.2], [1.4, 1.15], [0, 0.25]];
export default {
  id: 'orc', pack: 'dungeon', boss: true, verb: 'TRỐN ORC!', hint: 'Giữ để chạy: nhặt 6 xu rồi ra cổng', input: 'move', base: 14,
  models: ['dungeon/floor', 'dungeon/floor-detail', 'dungeon/wall', 'dungeon/wall-half', 'dungeon/wall-opening', 'dungeon/column', 'dungeon/barrel', 'dungeon/pot', 'dungeon/coin', 'dungeon/gate',
    'dungeon/banner', 'dungeon/character-orc', 'dungeon/weapon-sword', 'dungeon/table', 'dungeon/chair', 'dungeon/chest', 'dungeon/potion', 'dungeon/wood-support', 'dungeon/stones', ...DUNGEON_DECOR],
  create(d, ctx) {
    const s = ctx.speed, X = 3.0, Z = 2.1;
    d.base(0x4a4560, 5.0);
    const fl = [], det = [];
    for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) (((x * 3 + z * 5) & 7) === 1 ? det : fl).push({ x, z });
    d.tiles('dungeon/floor', fl); d.tiles('dungeon/floor-detail', det);
    const back = [];
    for (let x = -3; x <= 3; x++) if (x !== 0) back.push({ x, z: -3 });
    d.tiles('dungeon/wall', back.filter(b => Math.abs(b.x) !== 2)); d.tiles('dungeon/wall-opening', back.filter(b => Math.abs(b.x) === 2));
    const sides = [];
    for (let z = -2; z <= 2; z++) sides.push({ x: -3.9, z, ry: Math.PI / 2 }, { x: 3.9, z, ry: -Math.PI / 2 });
    d.tiles('dungeon/wall-half', sides);
    d.tiles('dungeon/banner', [{ x: -1, z: -2.5 }, { x: 1, z: -2.5 }]);
    const gate = d.put('dungeon/gate', 0, 0, -2.6, 0, 1.25), door = gate.getObjectByName('door');
    d.put('dungeon/stairs', 0, -0.9, -3.4, Math.PI, 1);
    // Vật chắn: cột, thùng, bàn ở giữa.
    d.put('dungeon/column', SOLIDS[0][0], 0, SOLIDS[0][1]); d.put('dungeon/column', SOLIDS[1][0], 0, SOLIDS[1][1]);
    d.put('dungeon/barrel', SOLIDS[2][0], 0, SOLIDS[2][1], 0, 1.2); d.put('dungeon/barrel', SOLIDS[3][0], 0, SOLIDS[3][1], 0.5, 1.2);
    d.put('dungeon/table', SOLIDS[4][0], 0, SOLIDS[4][1], 0.3, 1.1); d.put('dungeon/potion', SOLIDS[4][0] + 0.15, 0.35, SOLIDS[4][1], 0, 0.6);
    d.put('dungeon/chair', 0.75, 0, 0.5, -1.2);
    // Trang trí ngoài sàn.
    d.put('dungeon/chest', -2.7, 0, -2.4, 0.4); d.put('dungeon/pot', 2.7, 0, -2.4); d.put('dungeon/stones', -4.4, 0, 1.8, 0, 0.8); d.put('dungeon/rocks', 4.4, 0, 1.6, 0.4, 0.7);
    d.put('dungeon/wood-support', -2.0, 0, -2.6, 0, 0.9); d.put('dungeon/wood-structure', 4.5, 0, -1.6, 0, 0.8); d.put('dungeon/dirt', -4.5, 0, -1.4, 0, 0.7);
    d.put('dungeon/shield-rectangle', 2.0, 0.45, -2.55, 0, 1.2); d.put('dungeon/weapon-spear', 2.5, 0, -2.5, 0, 1.3).rotation.z = -0.2;

    // Xu: rải xa nhau và xa vật chắn.
    const spots = shuffle([[-2.4, -1.6], [2.4, -1.6], [-2.5, 0.3], [2.5, 0.2], [-0.6, -1.5], [0.7, -1.6], [-2.3, 1.8], [2.3, 1.8], [0.2, 1.9], [-0.4, 1.0], [0.9, -0.4], [-0.9, -0.3]]);
    const NEED = 6;
    const coins = spots.slice(0, NEED).map(([x, z]) => ({ p: new THREE.Vector3(x, 0, z), o: d.put('dungeon/coin', x, 0.15, z, rand(0, 3), 0.7), got: false }));
    const p = d.char(ctx.player, 0, 1.4, Math.PI, 'idle');
    const corner = Math.random() < 0.5 ? -1 : 1;
    const orc = d.char('dungeon/character-orc', corner * 2.6, -1.9, 0, 'walk', 1.15);
    const arm = orc.obj.getObjectByName('arm-right');
    d.put('dungeon/weapon-sword', 0, -0.3, 0.05, 0, 1.2, arm || orc.obj);
    const SPD = 2.7 * s, pp = p.obj.position, op = orc.obj.position, dest = pp.clone();
    const exit = new THREE.Vector3(0, 0, -2.2);
    let got = 0, open = 0, t = 0, swing = 0, lastA = Math.PI;
    const tmp = new THREE.Vector3(), dir = new THREE.Vector3(), goal = new THREE.Vector3(), ndc = new THREE.Vector2(), sp1 = new THREE.Vector3(), so1 = new THREE.Vector3();
    const task = () => ctx.setTask(got < NEED ? [`Xu: ${got}/${NEED}`] : ['Chạy ra cổng!']);
    task();
    const push = (v, r) => {
      for (const [x, z] of SOLIDS) { const dx = v.x - x, dz = v.z - z, L = Math.hypot(dx, dz), R = 0.38 + r; if (L < R && L > 1e-4) { v.x = x + dx / L * R; v.z = z + dz / L * R; } }
      v.x = THREE.MathUtils.clamp(v.x, -X, X); v.z = THREE.MathUtils.clamp(v.z, -Z, Z + 0.1);
    };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 6.6, 5.2], look: [0, 0, 0], fit: 3.7, fitP: 3.6 },
      update(dt, inp) {
        t += dt;
        for (const c of coins) if (!c.got) { c.o.rotation.y += dt * 3; c.o.position.y = 0.15 + Math.sin(t * 4 + c.p.x) * 0.05; }
        if (open > 0 && door) { open = Math.min(1, open + dt * 2.5); door.position.y = open * 0.75; }
        if (m.state !== 'play') { if (swing > 0) swing -= dt; return; }
        if (inp.down || inp.held) dest.set(THREE.MathUtils.clamp(inp.local.x, -X, X), 0, THREE.MathUtils.clamp(inp.local.z, -Z - (open > 0 ? 0.6 : 0), Z));
        tmp.subVectors(dest, pp); tmp.y = 0;
        const L = tmp.length();
        if (L > 0.05) { pp.addScaledVector(tmp, Math.min(L, SPD * dt) / L); p.obj.rotation.y = Math.atan2(tmp.x, tmp.z); p.play('sprint', { speed: s }); } else p.play('idle');
        push(pp, 0.22);
        // Orc: đuổi thẳng, nhanh dần từ 0,5 tới 0,7 lần tốc độ người chơi.
        const os = SPD * Math.min(0.7, 0.5 + t * 0.02);
        dir.subVectors(pp, op); dir.y = 0;
        const D = dir.length();
        if (D > 1e-3) { op.addScaledVector(dir, Math.min(D, os * dt) / D); orc.obj.rotation.y = Math.atan2(dir.x, dir.z); }
        push(op, 0.25);
        for (const c of coins) if (!c.got && pp.distanceTo(c.p) < 0.45) {
          c.got = true; c.o.visible = false; got++; ctx.sfx('coin', { rate: 1 + got * 0.06 }); ctx.burst('star', c.p, 8, { color: 0xffd54a, speed: 2.2, size: 0.6, lift: 1 });
          task();
          if (got === NEED) { open = 0.0001; ctx.sfx('open'); }
        }
        if (D < 0.42) {
          m.state = 'lost'; orc.play('attack-melee-right', { once: true }); p.play('die', { once: true }); ctx.sfx('crash'); swing = 0.5;
          m.focus.copy(pp).setY(0.5);
        } else if (open > 0 && pp.distanceTo(exit) < 0.45) {
          m.state = 'won'; p.play('emote-yes', { once: true }); orc.play('emote-no', { once: true }); m.focus.copy(exit).setY(0.7);
        }
      },
      bot(want) {
        if (want !== 'win' || m.state !== 'play') return null;
        // Mục tiêu: xu có lợi nhất (gần mình, xa orc), hết xu thì ra cổng. Né orc bằng lực đẩy ngược khi nó tới gần.
        let target = exit, best = 1e9;
        if (got < NEED) for (const c of coins) if (!c.got) { const sc = pp.distanceTo(c.p) - 1.2 * Math.min(op.distanceTo(c.p), 3); if (sc < best) { best = sc; target = c.p; } }
        // Thử 16 hướng, mỗi hướng mô phỏng trước 0,6 s (mình chạy thẳng, orc đuổi theo, cả hai bị vật chắn đẩy):
        // chọn hướng giữ orc xa nhất trong suốt quãng đó mà vẫn tiến về mục tiêu.
        let bs = -1e9, bestA = lastA;
        const os = SPD * Math.min(0.7, 0.5 + t * 0.02), h = 1 / 30;
        for (let k = 0; k < 16; k++) {
          const a = k * Math.PI / 8, sx = Math.sin(a), sz = Math.cos(a);
          sp1.copy(pp); so1.copy(op);
          let minD = 9;
          for (let n = 0; n < 18; n++) {
            sp1.x += sx * SPD * h; sp1.z += sz * SPD * h; push(sp1, 0.22);
            dir.subVectors(sp1, so1); dir.y = 0; const D = dir.length();
            if (D > 1e-3) so1.addScaledVector(dir, Math.min(D, os * h) / D);
            push(so1, 0.25);
            minD = Math.min(minD, so1.distanceTo(sp1));
          }
          tmp.set(THREE.MathUtils.clamp(pp.x + sx * 0.7, -X, X), 0, THREE.MathUtils.clamp(pp.z + sz * 0.7, -Z, Z));
          let sc = -1.5 * tmp.distanceTo(target) + 2.2 * Math.min(tmp.distanceTo(op), 1.8) + 0.4 * Math.cos(a - lastA);
          if (tmp.distanceTo(pp) < 0.35) sc -= 2;
          if (minD < 0.55) sc -= 20;
          if (sc > bs) { bs = sc; bestA = a; }
        }
        lastA = bestA;
        goal.set(pp.x + Math.sin(bestA) * 0.8, 0, pp.z + Math.cos(bestA) * 0.8);
        const n = d.toNdc(goal, ndc);
        return { x: n.x, y: n.y, down: true };
      },
    };
    return m;
  },
};
