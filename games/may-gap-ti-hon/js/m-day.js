import * as THREE from 'three';
import { rand, pick } from './kit.js';
import { arenaYard, ARENA_MODELS, RACK_PROPS } from './m-do.js';

// ĐẨY RA!: võ đài vuông viền đá. Giữ ngón tay chỗ nào thì chạy tới đó; húc đấu sĩ văng qua viền là thắng.
// Đấu sĩ đi về phía người chơi để đẩy lại, nhưng chậm hơn nên người chơi luôn thắng được nếu vào đúng phía.
const B = 1.95;          // nửa cạnh võ đài (mép trong viền)
export default {
  id: 'day', pack: 'arena', verb: 'ĐẨY RA!', hint: 'Giữ để chạy, húc đấu sĩ ra khỏi võ đài', input: 'move', base: 5,
  models: [...ARENA_MODELS, ...RACK_PROPS],
  create(d, ctx) {
    arenaYard(d, { half: 3 });
    // Viền võ đài: border-straight bốn cạnh, border-corner bốn góc.
    const edge = [];
    for (let i = -1; i <= 1; i++) edge.push({ x: i, z: -B - 0.35, ry: Math.PI }, { x: i, z: B + 0.35 }, { x: -B - 0.35, z: i, ry: -Math.PI / 2 }, { x: B + 0.35, z: i, ry: Math.PI / 2 });
    d.tiles('arena/border-straight', edge);
    d.tiles('arena/border-corner', [{ x: -B - 0.15, z: -B - 0.15, ry: Math.PI }, { x: B + 0.15, z: -B - 0.15, ry: Math.PI / 2 }, { x: -B - 0.15, z: B + 0.15, ry: -Math.PI / 2 }, { x: B + 0.15, z: B + 0.15 }]);

    const s = ctx.speed, SPD = 2.7 * s, FOE = 0.75 * s, R2 = 0.6;
    const p = d.char(ctx.player, rand(-0.6, 0.6), 1.1, Math.PI, 'idle');
    const foe = d.char('arena/character-soldier', rand(-0.7, 0.7), -0.5, 0, 'walk');
    const dest = p.obj.position.clone();
    const tmp = new THREE.Vector3(), n = new THREE.Vector3(), out = new THREE.Vector3(), goal = new THREE.Vector3();
    let fly = 0, vy = 0, shove = 0;
    const fp = foe.obj.position, pp = p.obj.position;
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 5.4, 4.4], look: [0, 0, 0.2], fit: 3.0, fitP: 3.2 },
      update(dt, inp) {
        if (m.state === 'play') {
          if (inp.down || inp.held) dest.set(THREE.MathUtils.clamp(inp.local.x, -B + 0.2, B - 0.2), 0, THREE.MathUtils.clamp(inp.local.z, -B + 0.2, B - 0.2));
          tmp.subVectors(dest, pp); tmp.y = 0;
          const L = tmp.length();
          if (L > 0.05) { pp.addScaledVector(tmp, Math.min(L, SPD * dt) / L); p.obj.rotation.y = Math.atan2(tmp.x, tmp.z); p.play('sprint', { speed: s }); }
          else p.play('idle');
          // Đấu sĩ: tiến về phía người chơi.
          tmp.subVectors(pp, fp); tmp.y = 0;
          const F = tmp.length();
          if (F > 0.5) fp.addScaledVector(tmp, FOE * dt / F);
          foe.obj.rotation.y = Math.atan2(tmp.x, tmp.z);
          // Va chạm: người chơi nặng đà hơn nên đẩy được đấu sĩ.
          n.subVectors(fp, pp); n.y = 0;
          const dd = n.length();
          if (dd < R2 && dd > 1e-4) {
            n.divideScalar(dd);
            const ov = R2 - dd;
            fp.addScaledVector(n, ov * 0.9); pp.addScaledVector(n, -ov * 0.1);
            if (shove <= 0) { ctx.sfx('thud'); p.play('attack-kick-right', { once: true, fade: 0.05 }); shove = 0.35; }
          }
          shove -= dt;
          pp.x = THREE.MathUtils.clamp(pp.x, -B + 0.15, B - 0.15); pp.z = THREE.MathUtils.clamp(pp.z, -B + 0.15, B - 0.15);
          if (Math.abs(fp.x) > B + 0.05 || Math.abs(fp.z) > B + 0.05) {
            m.state = 'won'; fly = 0.0001; vy = 2.4;
            out.set(Math.abs(fp.x) > B ? Math.sign(fp.x) : 0, 0, Math.abs(fp.z) > B ? Math.sign(fp.z) : 0);
            foe.play('die', { once: true }); p.play('emote-yes', { once: true }); ctx.sfx('crash');
            m.focus.copy(fp).setY(0.5); ctx.burst('smoke', m.focus, 10, { color: 0xe8d2b0, speed: 1.5, size: 1 });
          }
        }
        if (fly > 0) {
          fly += dt; vy -= 9 * dt;
          fp.addScaledVector(out, dt * 2.2); fp.y = Math.max(-0.6, fp.y + vy * dt);
          foe.obj.rotation.x = Math.min(1.4, fly * 4) * (out.z || 0); foe.obj.rotation.z = -Math.min(1.4, fly * 4) * (out.x || 0);
        }
      },
      onTimeout() { m.state = 'lost'; foe.play('emote-yes', { once: true }); p.play('emote-no', { once: true }); m.focus.copy(fp).setY(0.6); },
      bot(want) {
        if (want !== 'win' || m.state !== 'play') return null;
        // Chọn mép gần đấu sĩ nhất, vòng ra phía đối diện rồi húc thẳng.
        if (Math.abs(fp.x) > Math.abs(fp.z)) out.set(Math.sign(fp.x) || 1, 0, 0); else out.set(0, 0, Math.sign(fp.z) || -1);
        tmp.subVectors(pp, fp);
        const behind = tmp.dot(out), side = Math.abs(tmp.x * out.z - tmp.z * out.x);
        if (behind < -0.35 && side < 0.3) goal.copy(fp).addScaledVector(out, 1.5);
        else if (behind < -0.35) goal.copy(fp).addScaledVector(out, -0.75);
        else { goal.copy(fp).addScaledVector(out, -0.85); goal.x += out.z * 0.9 * (tmp.x * out.z - tmp.z * out.x >= 0 ? 1 : -1); goal.z += -out.x * 0.9 * (tmp.x * out.z - tmp.z * out.x >= 0 ? 1 : -1); }
        goal.y = 0;
        const v = d.toNdc(goal, ndc);
        return { x: v.x, y: v.y, down: true };
      },
    };
    const ndc = new THREE.Vector2();
    return m;
  },
};
