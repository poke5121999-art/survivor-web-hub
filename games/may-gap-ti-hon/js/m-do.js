import * as THREE from 'three';
import { rand, shuffle } from './kit.js';

// Sân đấu trường dùng chung cho ĐỠ! và ĐẨY RA!: hai trò cộng lại dùng đủ 22 model pack Arena.
export const ARENA_MODELS = ['arena/floor', 'arena/floor-detail', 'arena/wall', 'arena/wall-gate', 'arena/wall-corner', 'arena/column', 'arena/column-damaged',
  'arena/banner', 'arena/statue', 'arena/tree', 'arena/trophy', 'arena/block', 'arena/stairs', 'arena/stairs-corner', 'arena/stairs-corner-inner', 'arena/bricks',
  'arena/weapon-rack', 'arena/weapon-sword', 'arena/weapon-spear', 'arena/border-straight', 'arena/border-corner', 'arena/character-soldier'];
// Đồ của pack Characters treo trên giá vũ khí, khiên treo tường: trang trí đấu trường.
export const RACK_PROPS = ['characters/weapon-sword', 'characters/weapon-spear', 'characters/weapon-bow', 'characters/weapon-arrow', 'characters/weapon-shooter', 'characters/shield-rectangle'];

export function arenaYard(d, { half = 3 } = {}) {
  d.base(0xc98d62, half + 2.2);
  const fl = [], det = [];
  for (let x = -half; x <= half; x++) for (let z = -half + 1; z <= half; z++) (((x * 5 + z * 3) & 7) === 0 ? det : fl).push({ x, z });
  d.tiles('arena/floor', fl); d.tiles('arena/floor-detail', det);
  // Tường sau: cổng ở giữa, góc ở hai đầu.
  const back = -half - 0.2;
  const walls = [];
  for (let x = -half + 1; x <= half - 1; x++) if (x !== 0) walls.push({ x, z: back });
  d.tiles('arena/wall', walls);
  d.put('arena/wall-gate', 0, 0, back);
  d.put('arena/wall-corner', -half, 0, back, 0); d.put('arena/wall-corner', half, 0, back, -Math.PI / 2);
  // Khán đài: bậc thang + khối hai góc sau, bậc góc trong/ngoài để nối.
  d.put('arena/block', -half - 1, 0, back + 0.1); d.put('arena/block', half + 1, 0, back + 0.1);
  d.put('arena/stairs', -half - 1, 0, back + 1.1, Math.PI); d.put('arena/stairs', half + 1, 0, back + 1.1, Math.PI);
  d.put('arena/stairs-corner', -half - 1, 0, back + 2.1, Math.PI); d.put('arena/stairs-corner-inner', half + 1, 0, back + 2.1, -Math.PI / 2);
  d.put('arena/statue', -half - 1, 0.5, back + 0.1, 0.4, 0.8); d.put('arena/trophy', half + 1, 0.5, back + 0.1, -0.4, 1.2);
  d.tiles('arena/column', [{ x: -half + 0.4, z: back + 0.7 }, { x: half - 0.4, z: back + 0.7 }, { x: -half - 0.9, z: half - 0.3 }]);
  d.put('arena/column-damaged', half + 0.9, 0, half - 0.6, 0.7);
  d.put('arena/bricks', half + 0.6, 0, half + 0.4, 1.3); d.put('arena/bricks', -half - 0.5, 0, half + 0.6, 0.3, 0.8);
  d.tiles('arena/banner', [{ x: -1, z: back + 0.36 }, { x: 1, z: back + 0.36 }]);
  d.tiles('arena/tree', [{ x: -half - 1.4, z: 0.2, s: 0.9 }, { x: half + 1.5, z: -0.3, s: 1.0 }]);
  // Giá vũ khí bên trái: kiếm, giáo của Arena + đồ của pack Characters.
  const rack = d.put('arena/weapon-rack', -half - 0.6, 0, 0.9, Math.PI / 2);
  d.put('arena/weapon-sword', 0.18, 0.45, 0.02, 0, 1, rack).rotation.z = 0.2;
  d.put('arena/weapon-spear', -0.2, 0, 0.05, 0, 1, rack).rotation.z = -0.15;
  const props = shuffle(RACK_PROPS.slice());
  d.put(props[0], -half - 0.6, 0.47, 0.75, Math.PI / 2, 1.1); d.put(props[1], -half - 0.6, 0.47, 1.1, Math.PI / 2, 1.1);
  d.put(props[2], half + 0.5, 0, 1.4, -0.9, 1.3); d.put(props[3], half + 0.7, 0, 1.0, -0.4, 1.3);
  d.put(props[4], -half - 0.3, 0, 2.0, 0.6, 1.3); d.put(props[5], half + 0.3, 0, 2.2, -0.2, 1.3);
}

// ĐỠ!: lính quanh đấu trường lần lượt phóng giáo. Kéo ngón tay để xoay khiên về phía giáo bay tới.
export default {
  id: 'do', pack: 'arena', verb: 'ĐỠ!', hint: 'Kéo để xoay khiên về phía giáo', input: 'aim', base: 5,
  models: [...ARENA_MODELS, ...RACK_PROPS, 'characters/shield-round'],
  create(d, ctx) {
    arenaYard(d, { half: 3 });
    const s = ctx.speed;
    const p = d.char(ctx.player, 0, 0.4, 0, 'holding-left');
    const arm = p.obj.getObjectByName('arm-left');
    const shield = d.put('characters/shield-round', 0, 0, 0, 0, 1.7, arm || p.obj);
    shield.position.set(0.02, -0.16, 0.12);
    // Hướng phóng: hai bên và chéo trước/sau, không thẳng sau lưng camera để luôn nhìn thấy lính.
    const dirs = shuffle([-2.2, -1.5, -0.8, 0.8, 1.5, 2.2, 3.14]).slice(0, 3);
    const R = 2.2;
    const throwers = dirs.map(th => {
      const c = d.char('arena/character-soldier', Math.sin(th) * R, 0.4 + Math.cos(th) * R, th + Math.PI, 'idle');
      const sp = d.put('arena/weapon-spear', 0, -3, 0); sp.visible = false;
      return { th, c, sp, from: new THREE.Vector3(Math.sin(th) * (R - 0.35), 0.5, 0.4 + Math.cos(th) * (R - 0.35)), t: 0, st: 'wait', v: new THREE.Vector3(), spin: 0 };
    });
    const center = new THREE.Vector3(0, 0.5, 0.4), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), tmp = new THREE.Vector3();
    const TELL = 0.42 / s, FLY = 0.55 / s, GAP = 0.2 / s;
    let cur = 0, face = 0, clock = 0.3 / s;
    ctx.setTask([`Giáo: ${throwers.length}`]);
    const angTo = th => { let e = (th - face) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; return e; };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 4.6, 4.2], look: [0, 0.2, 0.3], fit: 2.9, fitP: 2.7 },
      update(dt, inp) {
        if (m.state === 'play' && inp.active) {
          const want = Math.atan2(inp.local.x - center.x, inp.local.z - center.z);
          face += angTo(want) * Math.min(1, dt * 22);
        }
        p.obj.rotation.y = face;
        clock -= dt;
        const T = throwers[cur];
        if (T && m.state === 'play') {
          if (T.st === 'wait' && clock <= 0) { T.st = 'tell'; T.t = 0; T.c.play('holding-right', { fade: 0.05 }); T.sp.visible = true; }
          if (T.st === 'tell') {
            T.t += dt;
            T.sp.position.copy(T.from); T.sp.position.y = 0.55 + Math.sin(T.t * 40) * 0.02;
            dir.subVectors(center, T.from).normalize(); T.sp.quaternion.setFromUnitVectors(up, dir);
            if (T.t >= TELL) { T.st = 'fly'; T.t = 0; T.v.copy(dir).multiplyScalar(T.from.distanceTo(center) / FLY); T.c.play('attack-melee-right', { once: true, fade: 0.05 }); ctx.sfx('swish', { rate: 1.3 }); }
          } else if (T.st === 'fly') {
            T.sp.position.addScaledVector(T.v, dt);
            tmp.subVectors(T.sp.position, center); tmp.y = 0;
            if (tmp.length() < 0.55) {
              if (Math.abs(angTo(T.th)) < 0.8) {
                T.st = 'bounce'; T.t = 0; T.v.multiplyScalar(-0.35); T.v.y = 3.2; T.spin = rand(8, 12);
                ctx.sfx('clang'); ctx.burst('spark', T.sp.position, 12, { color: 0xfff0a0, speed: 3, size: 0.6, life: 0.4 });
                p.play('holding-left', { fade: 0.02 });
                cur++; clock = GAP;
                ctx.setTask([`Giáo: ${throwers.length - cur}`]);
                if (cur >= throwers.length) { m.state = 'won'; m.focus.copy(center); p.play('emote-yes', { once: true }); }
              } else {
                T.st = 'hit'; m.state = 'lost'; m.focus.copy(center); p.play('die', { once: true }); ctx.sfx('crash');
                ctx.burst('spark', center, 14, { color: 0xff6b6b, speed: 2.5 });
              }
            }
          }
        }
        for (const q of throwers) if (q.st === 'bounce') {
          q.t += dt; q.v.y -= 9 * dt; q.sp.position.addScaledVector(q.v, dt); q.sp.rotateX(q.spin * dt);
          if (q.sp.position.y < 0.05) { q.sp.position.y = 0.05; q.st = 'done'; ctx.sfx('thud', { vol: 0.5 }); }
          if (q.t > 0.8) q.c.play('idle');
        }
      },
      onTimeout() { m.state = throwers.every(q => q.st === 'bounce' || q.st === 'done') ? 'won' : 'lost'; m.focus.copy(center); },
      bot(want) {
        if (m.state !== 'play') return null;
        // Nhìn lính đang giơ giáo rồi kéo khiên về phía đó; muốn thua thì quay lưng lại.
        const T = throwers[cur] || throwers[throwers.length - 1];
        const th = want === 'win' ? T.th : T.th + Math.PI;
        tmp.set(center.x + Math.sin(th) * 1.4, 0, center.z + Math.cos(th) * 1.4);
        const n = d.toNdc(tmp, ndc);
        return { x: n.x, y: n.y, down: true };
      },
    };
    const ndc = new THREE.Vector2();
    return m;
  },
};
