import * as THREE from 'three';
import { rand } from './kit.js';

// NÉM RỔ!: vạch lực chạy lên xuống cạnh người chơi, chạm đúng lúc vạch nằm trong ô xanh để ném vào rổ.
// Có 2 quả, vào 1 quả là thắng. Lệch dưới ô thì bóng thiếu lực rơi trước máy, lệch trên thì đập bảng bật ra.
export default {
  id: 'nem', pack: 'arcade', verb: 'NÉM RỔ!', hint: 'Chạm khi vạch lực vào ô xanh', input: 'tap', base: 5,
  models: ['arcade/basketball-game', 'arcade/floor', 'arcade/wall', 'arcade/wall-window', 'arcade/wall-corner', 'arcade/column', 'arcade/ticket-machine', 'arcade/arcade-machine', 'arcade/vending-machine'],
  create(d, ctx) {
    d.base(0x4b3d78, 3.8);
    d.grid('arcade/floor', -2, 2, -2, 2);
    for (let x = -2; x <= 2; x++) d.put(x % 2 ? 'arcade/wall-window' : 'arcade/wall', x, 0, -2.8);
    d.put('arcade/wall-corner', -2.5, 0, -2.3, Math.PI / 2); d.put('arcade/wall-corner', 2.5, 0, -2.3, Math.PI);
    d.put('arcade/column', -2.6, 0, -2.6); d.put('arcade/column', 2.6, 0, -2.6);
    d.put('arcade/ticket-machine', -1.9, 0, -1.7, 0.5, 1.3); d.put('arcade/arcade-machine', 1.9, 0, -1.8, -0.4, 1.4); d.put('arcade/vending-machine', 2.4, 0, 0.6, -1.2, 1.2);
    const S = 2.3;
    const mach = d.put('arcade/basketball-game', 0, 0, -1.2, 0, S);
    const hoop = new THREE.Vector3(0, 0.74 * S, -1.2 - 0.36 * S);

    const p = d.char(ctx.player, 0.15, 1.35, Math.PI, 'holding-both');
    const ball = new THREE.Mesh(d.own(new THREE.SphereGeometry(0.13, 16, 12)), d.own(new THREE.MeshLambertMaterial({ color: 0xff7a1a })));
    d.root.add(ball); d.shadow(ball, 0.28);
    const hand = new THREE.Vector3(0.15, 0.98, 1.2);

    // Vạch lực: luôn quay về camera. Nền tối, ô xanh, kim vàng.
    const meter = new THREE.Group(); meter.position.set(1.0, 1.0, 1.1); d.root.add(meter);
    const H = 1.1, zc = rand(0.62, 0.82), zh = Math.max(0.13, 0.2 / Math.sqrt(ctx.speed));
    const plane = (w, h, c, z) => { const m = new THREE.Mesh(d.own(new THREE.PlaneGeometry(w, h)), d.own(new THREE.MeshBasicMaterial({ color: c, depthTest: false }))); m.position.z = z; m.renderOrder = 6 + z * 100; meter.add(m); return m; };
    plane(0.26, H + 0.08, 0x2a1d4a, 0);
    const zone = plane(0.18, zh * H, 0x5fd068, 0.01); zone.position.y = (zc - 0.5) * H;
    const needle = plane(0.34, 0.05, 0xffd23f, 0.02);

    const BALLS = 2, FLY = 0.75 / Math.sqrt(ctx.speed), F = 0.75 * ctx.speed;
    let left = BALLS, tt = rand(0, 1), k = 0, fl = null, wait = 0, made = false;
    const from = new THREE.Vector3(), to = new THREE.Vector3(), vel = new THREE.Vector3();
    ctx.setTask([`Bóng: ${left}`]);
    const level = t => 0.5 - 0.5 * Math.cos(t * Math.PI * 2 * F);
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [1.5, 2.2, 4.6], look: [0.2, 1.0, -0.5], fit: 2.3, fitP: 2.2 },
      update(dt, inp) {
        meter.quaternion.copy(ctx.camera.quaternion);
        if (!fl && left > 0 && m.state === 'play') { tt += dt; k = level(tt); ball.position.copy(hand); }
        needle.position.y = (k - 0.5) * H;
        if (wait > 0) wait -= dt;
        if (!fl && left > 0 && wait <= 0 && m.state === 'play' && inp.down) {
          left--; ctx.setTask([`Bóng: ${left}`]);
          const e = k - zc;
          made = Math.abs(e) < zh / 2;
          from.copy(hand);
          to.copy(hoop); to.y += 0.05;
          if (!made) { to.z += e < 0 ? 1.2 + e * 2 : -0.3; to.y += e < 0 ? -0.5 : 0.25; to.x += rand(-0.15, 0.15); }
          fl = { t: 0, phase: 'fly' };
          p.play('holding-both-shoot', { once: true, fade: 0.05 }); ctx.sfx('swish');
        }
        if (fl) {
          fl.t += dt;
          if (fl.phase === 'fly') {
            const u = Math.min(1, fl.t / FLY);
            ball.position.lerpVectors(from, to, u); ball.position.y += Math.sin(u * Math.PI) * 1.1;
            ball.rotation.x -= dt * 12;
            if (u >= 1) {
              fl.phase = 'drop'; fl.t = 0;
              if (made) { vel.set(0, -1.5, 0.4); ctx.sfx('coin'); ctx.burst('star', hoop, 14, { color: 0xffd23f, speed: 2.6, size: 0.8 }); }
              else { vel.set(rand(-0.6, 0.6), 1.2, 1.4); ctx.sfx('thud'); }
            }
          } else {
            vel.y -= 9 * dt; ball.position.addScaledVector(vel, dt);
            const floorY = made && ball.position.z < -0.2 ? 0.45 * S : 0.13;
            if (ball.position.y < floorY) { ball.position.y = floorY; vel.y = Math.abs(vel.y) * 0.45; vel.x *= 0.7; vel.z *= 0.7; if (Math.abs(vel.y) > 0.6) ctx.sfx('thud', { vol: 0.6 }); }
            if (fl.t > 0.55) {
              fl = null;
              if (made && m.state === 'play') { m.state = 'won'; m.focus.copy(hoop); p.play('emote-yes', { once: true }); }
              else if (left === 0 && m.state === 'play') { m.state = 'lost'; m.focus.copy(hoop).setY(0.8); p.play('emote-no', { once: true }); }
              else wait = 0.15;
            }
          }
        }
        mach.scale.y = S * (1 + (fl && fl.phase === 'drop' && made ? Math.sin(fl.t * 30) * 0.02 : 0));
      },
      bot(want) {
        if (m.state !== 'play' || fl || left === 0 || wait > 0) return { x: 0, y: 0, down: false };
        // Bot nhìn kim như người: dự đoán khung kế tiếp, chạm khi kim ở giữa ô (thắng) hoặc xa hẳn ô (thua).
        const nk = level(tt + 1 / 60);
        const e = Math.abs(nk - zc);
        return { x: 0, y: 0, down: want === 'win' ? e < zh * 0.45 : e > zh + 0.12 };
      },
    };
    return m;
  },
};
