import * as THREE from 'three';
import { rand, shuffle } from './kit.js';

// GRIND!: ba đoạn rail thấp nối nhau. Giữ khi chạm đầu rail để trượt lên và giữ suốt đoạn rail;
// thả ra trong vạch vàng cuối rail để bật xuống. Thả giữa chừng thì ngã khỏi rail, giữ quá cuối rail thì vấp.
const DECOR = ['skate/rail-slope', 'skate/rail-slope-smooth', 'skate/rail-high-curve', 'skate/rail-curve', 'skate/steps', 'skate/ramp-rail', 'skate/obstacle-middle-rail', 'skate/structure-platform', 'skate/structure-wood', 'skate/plank'];
export default {
  id: 'grind', pack: 'skate', verb: 'GRIND!', hint: 'Giữ trên rail, thả ở vạch vàng', input: 'hold', base: 5.5,
  models: [...DECOR, 'skate/rail-low', 'skate/rail-low-end', 'skate/floor-concrete', 'skate/fence', 'skate/skateboard'],
  create(d, ctx) {
    const s = ctx.speed, V = 2.7 * s, RY = 0.25, REL = 0.3 * s + 0.2;
    d.base(0x8c86a8, 4.2);
    const scroll = new THREE.Group(); d.root.add(scroll);
    const floor = []; for (let x = -9; x <= 9; x++) for (let z = -3; z <= 1; z++) floor.push({ x, z });
    const fl = d.tiles('skate/floor-concrete', floor); scroll.add(fl);
    const fence = []; for (let x = -9; x <= 9; x++) fence.push({ x, z: 0.75 }, { x, z: -3.4 });
    const fe = d.tiles('skate/fence', fence); scroll.add(fe);
    const decor = shuffle(DECOR.slice()).map((id, i) => d.put(id, -8 + i * 1.9, 0, -2.1, id.includes('rail') ? Math.PI / 2 : 0));

    // Rail: đoạn [a, b] theo trục x của đường chạy.
    const W = new THREE.Group(); d.root.add(W);
    const rails = [], mids = [], ends = [];
    let u = 1.2;
    for (let r = 0; r < 3; r++) {
      const n = r === 1 ? 3 : 2;
      for (let k = 0; k < n; k++) (k === 0 || k === n - 1 ? ends : mids).push({ x: u + 0.5 + k, z: -0.5, ry: k === 0 ? -Math.PI / 2 : Math.PI / 2 });
      rails.push({ a: u, b: u + n });
      u += n + rand(1.0, 1.3);
    }
    d.tiles('skate/rail-low', mids, W); d.tiles('skate/rail-low-end', ends, W);
    // Vạch vàng: chỗ thả ra ở cuối mỗi rail.
    const markGeo = d.own(new THREE.PlaneGeometry(1, 0.5).rotateX(-Math.PI / 2)), markMat = d.own(new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false }));
    const marks = new THREE.InstancedMesh(markGeo, markMat, 3);
    rails.forEach((r, i) => marks.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(r.b - REL / 2, 0.012, -0.5), new THREE.Quaternion(), new THREE.Vector3(REL, 1, 1))));
    W.add(marks);
    const FIN = rails[2].b + 1.0;

    const p = d.char(ctx.player, 0, -0.5, Math.PI / 2, 'skate');
    d.put('skate/skateboard', 0, 0, 0, 0, 1, p.obj);
    let dist = -0.3, y = 0, vy = 0, on = -1, air = false, crashed = false, roll = 0, spark = 0, snd = 0;
    const foot = new THREE.Vector3(), SPARK = { color: 0xffd27a, speed: 1.6, size: 0.35, life: 0.3 };
    const fail = why => {
      crashed = true; m.state = 'lost'; vy = 2.5 * s; air = true; p.play('die', { once: true }); ctx.sfx('crash');
      m.focus.set(0, 0.4, -0.5); ctx.setTask([why]);
    };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [1.1, 1.6, 4.4], look: [1.5, 0.4, -0.5], fit: 2.0, fitP: 3.0 },
      update(dt, inp) {
        if (!crashed) {
          const u0 = dist;
          dist += V * dt;
          fl.position.x = -(dist % 1); fe.position.x = fl.position.x;
          for (const o of decor) { o.position.x -= V * 0.6 * dt; if (o.position.x < -9) o.position.x += 19; }
          if (m.state === 'play') {
            if (on < 0) {
              let r = null;
              for (let i = 0; i < rails.length; i++) if (u0 < rails[i].a && dist >= rails[i].a) r = rails[i];
              if (r) {
                if (inp.held) { on = rails.indexOf(r); air = false; y = RY; vy = 0; p.play('skate-grab', { fade: 0.05 }); ctx.sfx('grind'); }
                else fail('Chưa giữ khi tới rail!');
              }
            } else {
              const r = rails[on];
              if (!inp.held) {
                if (dist >= r.b - REL) { on = -1; air = true; vy = 3.0 * Math.sqrt(s); p.play('skate-air', { fade: 0.05 }); ctx.sfx('tap', { rate: 1.3 }); }
                else fail('Thả sớm quá!');
              } else if (dist > r.b + 0.08) fail('Giữ quá cuối rail!');
              else {
                spark -= dt; snd -= dt;
                if (spark <= 0) { spark = 0.05; ctx.burst('spark', foot.set(0, RY, -0.5), 2, SPARK); }
                if (snd <= 0) { snd = 0.13; ctx.sfx('grind', { vol: 0.8 }); }
              }
            }
            if (m.state === 'play' && dist >= FIN && !air) { m.state = 'won'; p.play('skate-grab', { once: true }); m.focus.set(0, 0.6, -0.5); }
          }
        }
        if (air) {
          vy -= 15 * s * dt; y += vy * dt;
          if (y <= 0 && !crashed) { y = 0; air = false; vy = 0; p.play('skate', { fade: 0.08 }); ctx.sfx('thud', { vol: 0.6 }); }
          if (crashed && y < 0) { y = 0; vy = 0; }
        }
        if (crashed) { roll += dt * 9; p.obj.rotation.z = Math.min(roll, 1.5); }
        W.position.x = -dist;
        p.obj.position.y = y;
        p.obj.rotation.y = Math.PI / 2 + (on >= 0 ? 0.5 : 0);
      },
      bot(want) {
        if (want !== 'win' || m.state !== 'play') return null;
        // Giữ trước đầu rail kế tiếp; trên rail thì giữ tới giữa vạch vàng rồi thả.
        if (on >= 0) return { x: 0, y: 0, down: dist + V / 60 < rails[on].b - REL * 0.5 };
        const nx = rails.find(q => q.a > dist);
        return { x: 0, y: 0, down: !!nx && nx.a - dist < 0.5 };
      },
    };
    return m;
  },
};
