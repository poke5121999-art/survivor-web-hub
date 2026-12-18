import * as THREE from 'three';
import { rand, pick, shuffle } from './kit.js';

// GẮP!: chính nhân vật là cái móc. Đung đưa qua lại trên hố đồ chơi, chạm để thả xuống,
// trúng món có ngôi sao thì gắp lên.
const TOYS = ['arcade/arcade-machine', 'arcade/pinball', 'arcade/vending-machine', 'arcade/gambling-machine', 'arcade/dance-machine', 'arcade/air-hockey', 'arcade/basketball-game', 'arcade/ticket-machine'];

export default {
  id: 'gap', pack: 'arcade', verb: 'GẮP!', hint: 'Chạm đúng lúc để thả móc', input: 'tap', base: 5,
  models: [...TOYS, 'arcade/floor', 'arcade/wall-window', 'arcade/wall', 'arcade/wall-corner', 'arcade/claw-machine', 'arcade/prize-wheel', 'arcade/column', 'arcade/prizes'],
  create(d, ctx) {
    d.base(0x4b3d78, 3.6);
    d.grid('arcade/floor', -2, 2, -1, 2);
    for (let x = -2; x <= 2; x++) d.put(x % 2 ? 'arcade/wall' : 'arcade/wall-window', x, 0, -1.8);
    d.put('arcade/wall-corner', -2.5, 0, -1.3, Math.PI / 2); d.put('arcade/wall-corner', 2.5, 0, -1.3, Math.PI);
    d.put('arcade/claw-machine', -2.3, 0, 0.4, 0.5, 1.2); d.put('arcade/prize-wheel', 2.35, 0, 0.3, -0.5, 1.2);
    d.put('arcade/column', -2.6, 0, -1.7); d.put('arcade/column', 2.6, 0, -1.7);
    d.put('arcade/prizes', 0, 0, -1.45, 0, 1.3);

    const ids = shuffle(TOYS.slice()).slice(0, 6);
    const toys = ids.map((id, i) => { const o = d.put(id, -1.5 + i * 0.6, 0, rand(-0.15, 0.15), rand(-0.4, 0.4), 0.55); return o; });
    const target = ctx.speed > 1.6 ? toys[1 + Math.floor(Math.random() * 4)] : pick(toys.slice(1, 5));
    const star = new THREE.Sprite(d.own(new THREE.SpriteMaterial({ map: ctx.tex('ui/star.png'), depthTest: false })));
    star.scale.setScalar(0.32); star.renderOrder = 5; d.root.add(star);

    const p = d.char(ctx.player, 0, 0, 0, 'fall');
    const ropeMat = d.own(new THREE.MeshLambertMaterial({ color: 0xd7d0e6 }));
    const rope = new THREE.Mesh(d.own(new THREE.CylinderGeometry(0.025, 0.025, 1, 6).translate(0, 0.5, 0)), ropeMat);
    d.root.add(rope);
    const TOP = 1.75, LOW = 0.42, AMP = 1.55, W = 2.1 * ctx.speed;
    let phase = 'swing', t = Math.random() * 3, y = TOP, x = 0, timer = 0, grabbed = null;
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 1.4, 4.6], look: [0, 1.25, 0], fit: 2.2, fitP: 2.4 },
      update(dt, inp) {
        if (phase === 'swing') {
          t += dt; x = Math.sin(t * W) * AMP;
          if (inp.down) { phase = 'drop'; ctx.sfx('tap'); p.play('jump'); }
        } else if (phase === 'drop') {
          y -= dt * 4.2 * ctx.speed;
          if (y <= LOW) {
            y = LOW; phase = 'hold'; timer = 0;
            const best = toys.reduce((b, o) => Math.abs(o.position.x - x) < Math.abs(b.position.x - x) ? o : b, toys[0]);
            if (best === target && Math.abs(best.position.x - x) < 0.24) {
              grabbed = best; p.play('pick-up', { once: true }); m.state = 'won'; m.focus.set(x, 0.5, 0);
            } else { p.play('emote-no', { once: true }); m.state = 'lost'; m.focus.set(x, 0.4, 0); ctx.sfx('drop'); }
          }
        } else if (phase === 'hold') {
          timer += dt;
          if (timer > 0.25) { y = Math.min(TOP, y + dt * 3.2); if (grabbed) { grabbed.position.set(x, y - 0.32, 0.05); grabbed.rotation.z = Math.sin(timer * 9) * 0.15; } }
        }
        p.obj.position.set(x, y, 0);
        p.obj.rotation.z = phase === 'swing' ? -Math.cos(t * W) * 0.25 : 0;
        rope.position.set(x, y + 0.62, 0); rope.scale.y = 3.4 - y;
        star.position.set(target.position.x, 0.75 + Math.sin(performance.now() / 160) * 0.06, target.position.z);
        star.visible = !grabbed;
      },
      bot(want) {
        if (phase !== 'swing') return null;
        const dx = Math.abs(x - target.position.x);
        if (want === 'win') return { x: 0, y: -0.3, down: dx < 0.12 };
        return { x: 0, y: -0.3, down: dx > 0.9 };
      },
    };
    return m;
  },
};
