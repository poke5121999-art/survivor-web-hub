import * as THREE from 'three';
import { rand, pick } from './kit.js';

// BẮN TRÚNG!: nhắm theo hướng con trỏ/ngón tay, nhả chuột trái (nhấc ngón) là bắn. Không tự ngắm.
// 3 mũi tên, bia trượt qua lại.
export default {
  id: 'ban', pack: 'forest', verb: 'BẮN TRÚNG!', hint: 'Nhắm theo ngón tay, nhả ra để bắn', input: 'aim', base: 5,
  models: ['forest/patch-grass', 'forest/patch-dirt', 'forest/tree', 'forest/tree-high', 'forest/rocks-low', 'forest/rocks-high', 'forest/stones', 'forest/tent', 'forest/fence', 'forest/flag', 'forest/plant', 'forest/target', 'forest/weapon-arrow', 'forest/weapon-bow', 'forest/building-platform', 'forest/ladder'],
  create(d, ctx) {
    d.base(0x5ea865, 5.6);
    const g = [];
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 2; z++) g.push({ x, z, s: 1.18, ry: ((x + z) & 3) * Math.PI / 2 });
    d.tiles('forest/patch-grass', g);
    d.tiles('forest/patch-dirt', [{ x: 0, z: 1.5, y: 0.01 }, { x: 0, z: 0.5, y: 0.01 }, { x: 0.9, z: 1.4, y: 0.01, ry: 1 }]);
    d.tiles('forest/tree', [{ x: -3.6, z: -3.2 }, { x: 3.4, z: -3.0, ry: 1 }, { x: -3.9, z: -0.6, s: 0.9 }, { x: 3.9, z: 0.4, ry: 2 }]);
    d.put('forest/tree-high', -2.6, 0, -3.8); d.put('forest/tree-high', 2.3, 0, -4.0, 1.5);
    d.put('forest/rocks-high', 3.7, 0.5, -1.8); d.put('forest/rocks-low', -3.3, 0, 1.6); d.put('forest/stones', 2.8, 0, 1.9);
    d.put('forest/tent', -3.0, 0, -1.9, 0.6); d.put('forest/flag', -2.2, 0, -1.4);
    d.tiles('forest/fence', [{ x: -1.6, z: -3.4 }, { x: -0.5, z: -3.4 }, { x: 0.6, z: -3.4 }, { x: 1.7, z: -3.4 }]);
    d.tiles('forest/plant', [{ x: -1.4, z: 1.8 }, { x: 1.6, z: 0.2, ry: 2 }, { x: -2.1, z: -0.3, ry: 1 }, { x: 2.4, z: -2.4 }]);
    d.put('forest/building-platform', 3.2, 0, -3.4); d.put('forest/ladder', 3.2, 0, -2.7);

    const TZ = -2.3, AMP = 1.7, W = 1.25 * ctx.speed, ph = rand(0, 6);
    const target = d.put('forest/target', 0, 0, TZ, 0, 1.25);
    const p = d.char(ctx.player, 0, 1.6, Math.PI, 'holding-left');
    // Cung cầm dọc ở tay trái, đưa ra trước ngực và phóng to: nhìn từ sau lưng chếch trái vẫn thấy rõ cánh cung.
    // (Bản pha 1 gắn cung vào xương tay, nhìn thẳng sau lưng thì người chỉ còn một khối đỏ và cung gần như mất hẳn.)
    const bow = d.put('forest/weapon-bow', 0.28, 0.12, 0.3, 0, 1.75, p.obj);
    const nock = d.put('forest/weapon-arrow', 0.2, 0.42, 0.26, 0, 1.2, p.obj);
    // Vạch nhắm: dải chấm trên mặt đất cho biết hướng bắn.
    const dots = new THREE.InstancedMesh(d.own(new THREE.CircleGeometry(0.085, 10).rotateX(-Math.PI / 2)), d.own(new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, depthTest: false })), 10);
    d.root.add(dots);
    const arrows = [0, 1, 2].map(() => { const a = d.put('forest/weapon-arrow', 0, -5, 0, 0, 1.2); a.visible = false; return { o: a, v: new THREE.Vector3(), live: false, stuck: false }; });
    let left = 3, tt = 0, wob = 0, reload = 0;
    const aim = new THREE.Vector3(0, 0, -1), mtx = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const SPEED = 11 * Math.min(1.5, ctx.speed);
    const shooter = new THREE.Vector3(0, 0.45, 1.45);
    ctx.setTask(['Tên: 3']);
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [-2.4, 2.2, 4.3], look: [0, 0.35, -0.5], fit: 2.5, fitP: 2.5 },
      update(dt, inp) {
        tt += dt;
        target.position.x = Math.sin(ph + tt * W) * AMP;
        if (wob > 0) { wob -= dt; target.rotation.x = -Math.sin(wob * 30) * wob * 0.8; }
        if (inp.active) { aim.set(inp.local.x - shooter.x, 0, inp.local.z - shooter.z); if (aim.z > -0.3) aim.z = -0.3; aim.normalize(); }
        p.obj.rotation.y = Math.atan2(aim.x, aim.z);
        if (reload > 0) { reload -= dt; bow.scale.z += (1.75 - bow.scale.z) * Math.min(1, dt * 10); if (reload <= 0 && left > 0 && m.state === 'play') nock.visible = true; }
        for (let i = 0; i < 10; i++) {
          const k = 0.45 + i * 0.38;
          pos.set(shooter.x + aim.x * k, 0.03, shooter.z + aim.z * k);
          mtx.compose(pos, q, one.setScalar(m.state === 'play' && left > 0 ? 1 - i * 0.07 : 0)); dots.setMatrixAt(i, mtx);
        }
        dots.instanceMatrix.needsUpdate = true;
        if (m.state === 'play' && left > 0 && inp.released) {
          const a = arrows[3 - left]; left--;
          a.live = true; a.o.visible = true; a.o.position.copy(shooter); a.v.copy(aim).multiplyScalar(SPEED);
          a.o.rotation.set(0, Math.atan2(aim.x, aim.z), 0);
          p.play('holding-left-shoot', { once: true, fade: 0.05 }); ctx.sfx('swish', { rate: 1.4 }); bow.scale.set(1.75, 1.75, 1.3); nock.visible = false; reload = 0.35;
          ctx.setTask([`Tên: ${left}`]);
        }
        let flying = false;
        for (const a of arrows) {
          if (!a.live) continue;
          flying = true;
          const z0 = a.o.position.z;
          a.o.position.addScaledVector(a.v, dt);
          if (z0 > TZ + 0.12 && a.o.position.z <= TZ + 0.12) {
            if (Math.abs(a.o.position.x - target.position.x) < 0.33 && m.state === 'play') {
              a.live = false; a.stuck = true; wob = 0.6; m.state = 'won'; ctx.sfx('drop', { rate: 1.4 });
              a.o.position.z = TZ + 0.12; m.focus.set(target.position.x, 0.45, TZ);
              a.dx = a.o.position.x - target.position.x;
              p.play('emote-yes', { once: true });
            }
          }
          if (a.o.position.z < -6) { a.live = false; a.o.visible = false; }
        }
        for (const a of arrows) if (a.stuck) a.o.position.x = target.position.x + a.dx;
        if (m.state === 'play' && left === 0 && !flying) { m.state = 'lost'; p.play('emote-no', { once: true }); m.focus.set(0, 0.5, 1.4); }
      },
      bot(want) {
        if (m.state !== 'play' || left === 0) return null;
        if (arrows.some(a => a.live)) return null;
        // Bot ngắm như người: đón đầu theo thời gian bay; muốn thua thì ngắm lệch hẳn.
        const tFly = (shooter.z - TZ) / SPEED;
        let x = Math.sin(ph + (tt + tFly + 2 / 60) * W) * AMP;
        if (want !== 'win') x = target.position.x > 0 ? -3.2 : 3.2;
        const n = d.toNdc(new THREE.Vector3(x, 0, TZ), new THREE.Vector2());
        this._k = (this._k || 0) + 1;
        return { x: n.x, y: n.y, down: this._k % 6 < 3 };
      },
    };
    return m;
  },
};
