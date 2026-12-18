import * as THREE from 'three';

// BAY!: trượt qua lại trong lòng máng (half-pipe). Chạm đúng lúc đang lên tới mép máng để bay lên xoay một vòng.
// Bay đủ 3 lần là thắng. Chạm khi đang ở lòng máng hay đang đi xuống là mất thăng bằng, ngã.
const BOWL = ['skate/bowl-side', 'skate/bowl-side-low', 'skate/bowl-corner-inner', 'skate/bowl-corner-outer', 'skate/bowl-corner-inner-low', 'skate/bowl-corner-outer-low', 'skate/bowl-platform',
  'skate/obstacle-corner', 'skate/obstacle-end', 'skate/slope-smooth', 'skate/half-pipe-low', 'skate/steps-rail', 'skate/rail-low', 'skate/benches', 'skate/scooter'];
const LIP = 2.05, FLAT = 1.1, H = 0.8;
const yOf = ax => ax <= FLAT ? 0 : H * (1 - Math.sqrt(Math.max(0, 1 - ((ax - FLAT) / (LIP + 0.05 - FLAT)) ** 2)));

export default {
  id: 'bowl', pack: 'skate', verb: 'BAY!', hint: 'Chạm khi lên tới mép máng', input: 'tap', base: 6,
  models: [...BOWL, 'skate/half-pipe', 'skate/floor-wood', 'skate/structure-wood-platform', 'skate/floor-concrete', 'skate/skateboard'],
  create(d, ctx) {
    const s = ctx.speed;
    d.base(0x8c86a8, 4.6);
    const conc = []; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 2; z++) if (Math.abs(x) > 2 || z < -1 || z > 1) conc.push({ x, z });
    d.tiles('skate/floor-concrete', conc);
    const wood = []; for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) wood.push({ x, z });
    d.tiles('skate/floor-wood', wood);
    const pipe = []; for (let z = -1; z <= 1; z++) pipe.push({ x: 1.55, z, ry: -Math.PI / 2 }, { x: -1.55, z, ry: Math.PI / 2 });
    d.tiles('skate/half-pipe', pipe);
    const deck = []; for (let z = -1; z <= 1; z++) deck.push({ x: 2.55, z }, { x: -2.55, z });
    d.tiles('skate/structure-wood-platform', deck);
    // Bowl nhỏ phía sau: cạnh + góc trong/ngoài, bản cao và bản thấp.
    d.tiles('skate/bowl-side', [{ x: -0.5, z: -2.6 }, { x: 0.5, z: -2.6 }]);
    d.put('skate/bowl-corner-inner', -1.5, 0, -2.6, Math.PI / 2); d.put('skate/bowl-corner-inner', 1.5, 0, -2.6, 0);
    d.put('skate/bowl-corner-outer', -2.5, 0, -2.6, Math.PI / 2); d.put('skate/bowl-corner-outer', 2.5, 0, -2.6, 0);
    d.tiles('skate/bowl-side-low', [{ x: -0.5, z: -3.6 }, { x: 0.5, z: -3.6 }]);
    d.put('skate/bowl-corner-inner-low', -1.5, 0, -3.6, Math.PI / 2); d.put('skate/bowl-corner-outer-low', 1.5, 0, -3.6, 0);
    d.tiles('skate/bowl-platform', [{ x: -2.5, z: -3.6 }, { x: 2.5, z: -3.6 }]);
    d.put('skate/obstacle-corner', -3.6, 0, 1.6, Math.PI); d.put('skate/obstacle-end', -3.6, 0, 0.6, Math.PI / 2);
    d.put('skate/slope-smooth', 3.7, 0, -1.6, Math.PI); d.put('skate/half-pipe-low', 3.7, 0, 1.4, -Math.PI / 2);
    d.put('skate/steps-rail', -3.6, 0, -1.5, Math.PI / 2); d.put('skate/rail-low', 0, 0, 2.2, Math.PI / 2, 1.2);
    d.put('skate/benches', 3.5, 0, 0.2, -Math.PI / 2); d.put('skate/scooter', 2.6, 0.8, 0.9, 0.7);

    const p = d.char(ctx.player, 0, 0, Math.PI / 2, 'skate');
    const board = d.put('skate/skateboard', 0, 0, 0, 0, 1, p.obj);
    const w = Math.PI * 2 / (1.7 / s), TA = 0.6 / Math.sqrt(s), NEED = 3;
    let ph = 0.25, air = 0, airs = 0, bail = 0, spin = 0, side = 1;
    ctx.setTask([`Bay: 0/${NEED}`]);
    const out = () => Math.sin(ph) * Math.cos(ph) >= 0;   // đang đi ra phía mép
    const inWin = () => Math.abs(Math.sin(ph)) > 0.86 && out();
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 2.3, 5.0], look: [0, 0.6, 0], fit: 2.6, fitP: 2.4 },
      update(dt, inp) {
        if (bail > 0) {
          bail += dt; p.obj.position.y = Math.max(0, p.obj.position.y - dt * 2); p.obj.position.x *= 1 - dt * 2;
          p.obj.rotation.z = Math.min(1.5, bail * 6) * side;
          return;
        }
        if (air > 0) {
          air += dt;
          const k = Math.min(1, air / TA);
          p.obj.position.y = H + Math.sin(k * Math.PI) * 1.1;
          spin = k * Math.PI * 2;
          if (k >= 1) { air = 0; spin = 0; p.play('skate', { fade: 0.06 }); ctx.sfx('thud', { vol: 0.7 }); if (airs >= NEED && m.state === 'play') { m.state = 'won'; p.play('skate-grab', { once: true }); } }
        } else {
          ph += w * dt;
          const x = LIP * Math.sin(ph);
          p.obj.position.set(x, yOf(Math.abs(x)), 0);
          if (m.state === 'play' && inp.down) {
            if (inWin()) {
              air = 0.0001; airs++; side = Math.sign(Math.sin(ph));
              ph = side > 0 ? Math.PI / 2 + 0.001 : Math.PI * 1.5 + 0.001;
              p.obj.position.x = LIP * side;
              p.play('skate-air', { fade: 0.04 }); ctx.sfx('swish', { rate: 1.2 }); ctx.setTask([`Bay: ${airs}/${NEED}`]);
              m.focus.set(p.obj.position.x, 1.6, 0); ctx.burst('star', m.focus, 8, { color: 0xffe066, speed: 2, size: 0.6 });
            } else {
              bail = 0.0001; m.state = 'lost'; side = Math.sign(Math.sin(ph)) || 1; p.play('die', { once: true }); ctx.sfx('crash');
              m.focus.set(p.obj.position.x, 0.5, 0);
            }
          }
        }
        // Nghiêng theo mặt máng; khi bay thì xoay một vòng quanh trục đứng.
        const x = p.obj.position.x, ax = Math.abs(x);
        const slope = air > 0 ? 0 : Math.atan2(yOf(ax + 0.01) - yOf(ax), 0.01) * Math.sign(x);
        p.obj.rotation.set(0, (Math.cos(ph) >= 0 ? Math.PI / 2 : -Math.PI / 2) + spin, 0);
        p.obj.rotation.x = 0; p.obj.rotation.z = slope * (Math.cos(ph) >= 0 ? 1 : -1) * 0.9;
        board.rotation.x = air > 0 ? Math.sin(air / TA * Math.PI) * 0.5 : 0;
      },
      onTimeout() { m.state = 'lost'; m.focus.set(p.obj.position.x, 0.6, 0); },
      bot(want) {
        if (m.state !== 'play' || air > 0 || bail > 0) return { x: 0, y: 0, down: false };
        const nph = ph + w / 60, sn = Math.sin(nph);
        if (want === 'win') return { x: 0, y: 0, down: Math.abs(sn) > 0.95 && sn * Math.cos(nph) >= 0 };
        return { x: 0, y: 0, down: Math.abs(sn) < 0.3 };
      },
    };
    return m;
  },
};
