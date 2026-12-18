import * as THREE from 'three';
import { rand } from './kit.js';

// TRÙM — LINE SKATE: một đường trượt liền qua công viên, tám trạm nối nhau:
// bật qua hộp → grind rail → bật qua ghế → lên dốc bay, chạm khi đang bay để làm trò → grind rail dài → bật qua chồng pallet
// → grind rail → bật qua hộp.
// Chạm = bật ván / làm trò trên không, giữ = bám rail. Ngã một lần là thua; tới vạch đích là thắng.
const TOP_DECOR = ['skate/half-pipe', 'skate/bowl-side', 'skate/structure-wood-platform', 'skate/rail-high', 'skate/vehicle', 'skate/benches', 'skate/steps', 'skate/rail-slope', 'skate/scooter', 'skate/obstacle-corner'];
export default {
  id: 'line', pack: 'skate', boss: true, verb: 'LINE SKATE!', hint: 'Chạm để bật và làm trò, giữ để bám rail', input: 'hold', base: 15,
  models: [...TOP_DECOR, 'skate/floor-concrete', 'skate/fence', 'skate/skateboard', 'skate/obstacle-box', 'skate/bench', 'skate/pallet', 'skate/ramp', 'skate/rail-low', 'skate/rail-low-end', 'skate/obstacle-middle'],
  create(d, ctx) {
    const s = ctx.speed, V = 2.5 * s, VY = 5.0 * s, G = 15 * s * s, KICK = 4.6 * s, TT = 0.42 / s, RY = 0.25;
    d.base(0x8c86a8, 4.2);
    const scroll = new THREE.Group(); d.root.add(scroll);
    const floor = []; for (let x = -9; x <= 9; x++) for (let z = -3; z <= 1; z++) floor.push({ x, z });
    const fl = d.tiles('skate/floor-concrete', floor); scroll.add(fl);
    const fence = []; for (let x = -9; x <= 9; x++) fence.push({ x, z: 0.75 }, { x, z: -3.4 });
    const fe = d.tiles('skate/fence', fence); scroll.add(fe);
    const decor = TOP_DECOR.map((id, i) => d.put(id, -8 + i * 1.9, 0, -2.2, id.includes('rail') ? Math.PI / 2 : id === 'skate/vehicle' ? Math.PI / 2 : 0));

    const W = new THREE.Group(); d.root.add(W);
    const Z = -0.5;
    // Trạm: obs = vật phải bật qua, rail = đoạn phải bám, kick = dốc bay.
    const st = [];
    let u = 2.4;
    const obs = (id, half, h, n = 1, ry = 0) => { for (let k = 0; k < n; k++) d.put(id, u, k * 0.155, Z, ry, 1, W); st.push({ type: 'obs', u, half, h: h * n }); u += rand(2.3, 2.7); };
    const rail = n => {
      const ends = [], mids = [];
      for (let k = 0; k < n; k++) (k === 0 || k === n - 1 ? ends : mids).push({ x: u + 0.5 + k, z: Z, ry: k === 0 ? -Math.PI / 2 : Math.PI / 2 });
      if (mids.length) d.tiles('skate/rail-low', mids, W);
      d.tiles('skate/rail-low-end', ends, W);
      st.push({ type: 'rail', a: u, b: u + n }); u += n + rand(2.2, 2.6);
    };
    const kick = () => { d.put('skate/ramp', u + 0.5, 0, Z, -Math.PI / 2, 1, W); st.push({ type: 'kick', a: u, b: u + 1 }); u += 4.2; };
    obs('skate/obstacle-box', 0.5, 0.22, 1, Math.PI / 2);
    rail(2);
    obs('skate/bench', 0.24, 0.5, 1, Math.PI / 2);
    kick();
    rail(3);
    obs('skate/pallet', 0.25, 0.16, 2);
    rail(2);
    obs('skate/obstacle-box', 0.5, 0.22, 1, Math.PI / 2);
    const FIN = u - 0.8;
    // Vạch đích: hàng chướng ngại giữa đặt ngang làm cổng.
    d.put('skate/obstacle-middle', FIN + 0.8, 0, -1.6, 0, 1, W);
    const finMat = d.own(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    const fin = new THREE.Mesh(d.own(new THREE.PlaneGeometry(0.25, 1.6).rotateX(-Math.PI / 2)), finMat); fin.position.set(FIN, 0.013, Z); W.add(fin);
    const NT = st.length;

    const p = d.char(ctx.player, 0, Z, Math.PI / 2, 'skate');
    const board = d.put('skate/skateboard', 0, 0, 0, 0, 1, p.obj);
    let dist = -0.5, y = 0, vy = 0, air = false, grind = -1, fromKick = false, trick = 0, done = 0, crashed = false, roll = 0, spark = 0, snd = 0;
    const foot = new THREE.Vector3(), SPARK = { color: 0xffd27a, speed: 1.6, size: 0.35, life: 0.3 };
    const task = () => ctx.setTask([`Trạm: ${done}/${NT}`]);
    task();
    const gnd = x => { for (const q of st) if (q.type === 'kick' && x >= q.a && x <= q.b) return 0.32 * (x - q.a); return 0; };
    const ok = () => { done++; task(); ctx.sfx('coin', { rate: 1 + done * 0.05 }); };
    const fail = why => { crashed = true; m.state = 'lost'; air = true; vy = 2.6 * s; grind = -1; p.play('die', { once: true }); ctx.sfx('crash'); m.focus.set(0, 0.4, Z); ctx.setTask([why]); };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [1.2, 1.7, 4.6], look: [1.6, 0.5, -0.5], fit: 2.1, fitP: 3.1 },
      update(dt, inp) {
        if (!crashed) {
          const u0 = dist; dist += V * dt;
          fl.position.x = -(dist % 1); fe.position.x = fl.position.x;
          for (const o of decor) { o.position.x -= V * 0.6 * dt; if (o.position.x < -9) o.position.x += 19; }
          if (m.state === 'play') {
            if (grind >= 0) {
              const r = st[grind];
              if (!inp.held || dist > r.b) { grind = -1; air = true; vy = 2.6 * Math.sqrt(s); p.play('skate-air', { fade: 0.05 }); ok(); }
              else {
                spark -= dt; snd -= dt;
                if (spark <= 0) { spark = 0.05; ctx.burst('spark', foot.set(0, RY, Z), 2, SPARK); }
                if (snd <= 0) { snd = 0.13; ctx.sfx('grind', { vol: 0.8 }); }
              }
            } else if (inp.down) {
              // Nhấn ngay trước đầu rail là để bám rail, không bật ván.
              let nearRail = false;
              for (let i = 0; i < NT; i++) if (st[i].type === 'rail' && st[i].a - dist > 0 && st[i].a - dist < 0.7) nearRail = true;
              if (!air && !nearRail) { air = true; fromKick = false; vy = VY; p.play('skate-air', { fade: 0.05 }); ctx.sfx('tap', { rate: 1.2 }); }
              else if (fromKick && trick === 0) { trick = 0.0001; p.play('skate-grab', { fade: 0.04 }); ctx.sfx('swish', { rate: 1.3 }); }
            }
            for (let i = 0; i < NT; i++) {
              const q = st[i];
              if (q.type === 'rail' && grind < 0 && u0 < q.a && dist >= q.a) {
                if (inp.held && y < 0.9) { grind = i; air = false; y = RY; vy = 0; p.play('skate-grab', { fade: 0.05 }); }
                else if (y < 0.3) fail('Chưa giữ khi tới rail!');
              }
              if (q.type === 'rail' && grind < 0 && air && vy < 0 && y <= RY + 0.02 && dist > q.a && dist < q.b) { if (inp.held) { grind = i; air = false; y = RY; vy = 0; } else fail('Rơi lên rail mà không bám!'); }
              if (q.type === 'obs' && !q.passed && Math.abs(dist - q.u) < q.half + 0.16 && y < q.h - 0.03) fail('Va vào chướng ngại!');
              if (q.type === 'obs' && !q.passed && dist > q.u + q.half + 0.2 && m.state === 'play') { q.passed = true; ok(); }
              if (q.type === 'kick' && u0 < q.b && dist >= q.b && !air) { air = true; fromKick = true; trick = 0; vy = KICK; p.play('skate-air', { fade: 0.05 }); }
            }
          }
        }
        if (trick > 0) { trick += dt; p.obj.rotation.y = Math.PI / 2 + Math.min(1, trick / TT) * Math.PI * 2; }
        if (grind < 0) {
          if (air) {
            vy -= G * dt; y += vy * dt;
            const g = gnd(dist);
            if (y <= g && vy < 0) {
              y = g; air = false; vy = 0;
              if (!crashed && m.state === 'play') {
                if (fromKick) {
                  if (trick === 0) fail('Bay mà chưa làm trò!');
                  else if (trick < TT) fail('Chưa xoay xong đã tiếp đất!');
                  else { ok(); p.play('skate', { fade: 0.08 }); }
                  fromKick = false; trick = 0;
                } else p.play('skate', { fade: 0.08 });
                if (!crashed) ctx.sfx('thud', { vol: 0.6 });
              }
            }
          } else if (!crashed) y = gnd(dist);
        }
        if (m.state === 'play' && !crashed && dist >= FIN && !air && grind < 0) { m.state = 'won'; p.play('skate-grab', { once: true }); m.focus.set(0, 0.7, Z); ctx.setTask([`Trạm: ${done}/${NT}`, 'Line hoàn hảo!']); }
        if (crashed) { roll += dt * 9; p.obj.rotation.z = Math.min(roll, 1.5); }
        if (trick === 0) p.obj.rotation.y = Math.PI / 2 + (grind >= 0 ? 0.5 : 0);
        W.position.x = -dist; p.obj.position.y = y;
        board.rotation.x = air ? Math.sin(Math.min(1, y * 1.5) * Math.PI) * 0.35 : 0;
      },
      bot(want) {
        if (want !== 'win' || m.state !== 'play') return null;
        const no = { x: 0, y: 0, down: false }, yes = { x: 0, y: 0, down: true };
        if (grind >= 0) return dist + V / 60 < st[grind].b - 0.1 ? yes : no;
        if (air && fromKick) return trick === 0 && vy < KICK - 0.3 ? yes : no;
        const nx = st.find(q => (q.type === 'obs' ? q.u + q.half : q.type === 'rail' ? q.a : q.b) > dist);
        if (!nx) return no;
        if (nx.type === 'rail') return nx.a - dist < 0.5 && !air ? yes : no;
        if (nx.type === 'obs' && !air) {
          // Bật sao cho đỉnh cú nhảy nằm ngay trên chướng ngại; update cộng quãng đường trước rồi mới xử lý chạm.
          const nd = dist + V / 60, take = nx.u - V * VY / G;
          return nd >= take - V / 120 && nd < nx.u - nx.half - 0.1 ? yes : no;
        }
        return no;
      },
    };
    return m;
  },
};
