import * as THREE from 'three';
import { rand } from './kit.js';

// DỪNG!: vòng quay thưởng quay tít, chạm một lần để phanh. Vòng chậm dần đều trong DEC giây rồi dừng;
// kim đỏ phía trên chỉ vào ô vàng là thắng. Ô vàng được viền sáng để đọc rõ ở cỡ điện thoại.
const SLICES = 8, HALF = Math.PI / SLICES;
// Góc tâm ô vàng trong hệ của nút rotate-z (đo trên ảnh chụp model, góc 0 = trục +x, ngược chiều kim đồng hồ).
// Vòng có 8 ô; ô vàng cam nằm lệch -22,5° so với trục +x. Kim là mũi xám có sẵn trên model, ở đỉnh vòng.
const GOLD = -Math.PI / 8;

export default {
  id: 'dung', pack: 'arcade', verb: 'DỪNG!', hint: 'Chạm để dừng kim ở ô vàng', input: 'tap', base: 5,
  models: ['arcade/prize-wheel', 'arcade/floor', 'arcade/wall', 'arcade/wall-door-rotate', 'arcade/wall-corner', 'arcade/gambling-machine', 'arcade/pinball', 'arcade/dance-machine', 'arcade/air-hockey', 'arcade/cash-register', 'arcade/prizes'],
  create(d, ctx) {
    d.base(0x4b3d78, 3.8);
    d.grid('arcade/floor', -2, 2, -2, 2);
    ['arcade/wall', 'arcade/wall', 'arcade/wall-door-rotate', 'arcade/wall', 'arcade/wall'].forEach((id, i) => d.put(id, i - 2, 0, -2.8));
    d.put('arcade/wall-corner', -2.5, 0, -2.3, Math.PI / 2); d.put('arcade/wall-corner', 2.5, 0, -2.3, Math.PI);
    d.put('arcade/gambling-machine', -1.75, 0, -1.6, 0.5, 1.4); d.put('arcade/pinball', 1.8, 0, -1.6, -0.5, 1.3);
    d.put('arcade/dance-machine', -2.2, 0, 0.7, 1.2, 1.1); d.put('arcade/air-hockey', 2.0, 0, 1.2, -0.3, 1.0);
    d.put('arcade/cash-register', 1.9, 0, -0.2, -1.2, 1.2); d.put('arcade/prizes', -1.0, 0, -2.25, 0, 1.0);

    const S = 3.4;
    const wheel = d.put('arcade/prize-wheel', 0, 0, -0.9, 0, S);
    const rot = wheel.getObjectByName('rotate-z') || wheel;
    // Viền vàng quanh ô thắng: con của nút quay nên quay theo vòng.
    const rim = new THREE.Mesh(d.own(new THREE.RingGeometry(0.185, 0.245, 12, 1, GOLD - HALF, HALF * 2)), d.own(new THREE.MeshBasicMaterial({ color: 0xfff27a, side: THREE.DoubleSide })));
    rim.position.z = 0.062; rot.add(rim);
    const hub = new THREE.Vector3(0, 0.55 * S, -0.9 + 0.05 * S);

    const p = d.char(ctx.player, 1.15, 0.45, -0.6, 'idle');
    const W0 = rand(5.5, 6.5) * Math.pow(ctx.speed, 0.7), DEC = 0.7;
    let a = rand(0, Math.PI * 2), w = W0, braking = false, bt = 0, a0 = 0, lastSlice = 0, rest = 0;
    const TOP = Math.PI / 2;
    // Khoảng cách góc (có dấu) từ tâm ô vàng tới kim khi vòng ở góc x.
    const err = x => { let e = (GOLD + x - TOP) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; return e; };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0.3, 1.9, 4.3], look: [0.15, 1.45, -0.6], fit: 1.9, fitP: 1.75 },
      update(dt, inp) {
        if (!braking && m.state === 'play') {
          a += w * dt;
          if (inp.down) { braking = true; bt = 0; a0 = a; p.play('interact-left', { once: true }); ctx.sfx('tap'); }
        } else if (braking && bt < DEC) {
          bt = Math.min(DEC, bt + dt);
          a = a0 + W0 * bt - W0 * bt * bt / (2 * DEC);
          if (bt >= DEC) {
            rest = 0.0001;
            const win = Math.abs(err(a)) < HALF * 0.92;
            m.focus.copy(hub).setY(hub.y + 0.6);
            if (win) { m.state = 'won'; p.play('emote-yes', { once: true }); ctx.burst('star', m.focus, 16, { color: 0xfff27a, speed: 3, size: 0.9 }); }
            else { m.state = 'lost'; p.play('emote-no', { once: true }); }
          }
        }
        rot.rotation.z = a;
        const sl = Math.floor((a - TOP + GOLD + HALF) / (HALF * 2));
        if (sl !== lastSlice) { lastSlice = sl; ctx.sfx('click', { rate: braking ? 0.9 : 1.1 }); }
        if (rest > 0) { rest += dt; wheel.scale.setScalar(S * (1 + Math.sin(rest * 20) * Math.max(0, 0.4 - rest) * 0.12)); }
      },
      onTimeout() { m.state = 'lost'; m.focus.copy(hub); p.play('emote-no', { once: true }); },
      bot(want) {
        if (braking || m.state !== 'play') return { x: 0, y: 0, down: false };
        // Bot tính góc dừng nếu phanh ở khung kế tiếp, như người đã quen tốc độ vòng.
        const stop = a + w / 60 + W0 * DEC / 2;
        const e = Math.abs(err(stop));
        return { x: 0, y: 0, down: want === 'win' ? e < HALF * 0.5 : e > HALF * 2.5 };
      },
    };
    return m;
  },
};
