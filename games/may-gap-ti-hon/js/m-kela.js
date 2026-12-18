import * as THREE from 'three';
import { rand, pick, shuffle, ndcDistPx } from './kit.js';

// TÌM KẺ LẠ!: đám đông đi dạo trong công viên, một kẻ không phải người lẫn vào. Chạm đúng nó.
const HUMANS = ['characters/character-male-a', 'characters/character-male-b', 'characters/character-male-c', 'characters/character-male-d', 'characters/character-male-e', 'characters/character-male-f', 'characters/character-male-g',
  'characters/character-female-a', 'characters/character-female-b', 'characters/character-female-c', 'characters/character-female-d', 'characters/character-female-e', 'characters/character-female-f',
  'characters/character-worker', 'characters/character-soldier', 'characters/character-knight', 'characters/character-raider'];
const ODD = [{ id: 'characters/character-alien', name: 'người ngoài hành tinh' }, { id: 'characters/character-robot', name: 'rô-bốt' }, { id: 'characters/character-zombie', name: 'thây ma' }];
const PROPS = ['characters/wheelchair', 'characters/wheelchair-deluxe', 'characters/item-luggage-upright', 'characters/item-luggage', 'characters/aid-cane', 'characters/aid-crutch'];

function turn(o, to, k) {
  const a = ((to - o.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  o.rotation.y += a * Math.min(1, k);
}

export default {
  id: 'kela', pack: 'characters', verb: 'TÌM KẺ LẠ!', hint: 'Chạm vào kẻ không phải người', input: 'tap', base: 5,
  models: [...HUMANS, ...ODD.map(o => o.id), ...PROPS, 'forest/patch-grass', 'forest/tree', 'forest/plant', 'forest/fence', 'arena/statue', 'skate/bench'],
  create(d, ctx) {
    d.base(0x5ea865, 5.4);
    const g = [];
    for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) g.push({ x, z, s: 1.18, ry: ((x * 3 + z) & 3) * Math.PI / 2 });
    d.tiles('forest/patch-grass', g);
    d.tiles('forest/tree', [{ x: -3.7, z: -2.8 }, { x: 3.6, z: -2.6, ry: 1 }, { x: -3.9, z: 1.9, s: 0.85 }, { x: 3.8, z: 2.2, ry: 2, s: 0.9 }]);
    d.tiles('forest/fence', [-2.2, -1.1, 0, 1.1, 2.2].map(x => ({ x, z: -3.1 })));
    d.tiles('forest/plant', [{ x: -2.9, z: 0.2 }, { x: 2.9, z: -0.4, ry: 2 }, { x: -1.5, z: 2.6, ry: 1 }]);
    d.put('arena/statue', 0, 0, -2.6, 0, 0.9);
    d.put('skate/bench', -2.6, 0, -2.4, 0.4); d.put('skate/bench', 2.6, 0, -2.4, -0.4);

    const n = Math.min(13, 7 + Math.round(ctx.speed * 2.5));
    const odd = pick(ODD);
    const ids = shuffle(HUMANS.slice()).slice(0, n - 1);
    const oddIx = Math.floor(Math.random() * n);
    ids.splice(oddIx, 0, odd.id);
    const people = ids.map((id, i) => {
      const x = rand(-2.5, 2.5), z = rand(-1.8, 1.9);
      const wheel = i !== oddIx && i % 6 === 2;
      const c = d.char(id, x, z, rand(0, 6), wheel ? 'wheelchair-move-forward' : 'walk');
      let prop = null;
      if (wheel) { prop = d.put(pick(PROPS.slice(0, 2)), 0, 0, 0, 0, 1, c.obj); }
      else if (i !== oddIx && i % 5 === 1) { prop = d.put(pick(PROPS.slice(2)), 0.3, 0, 0.05, 0, 1, c.obj); }
      return { c, goal: new THREE.Vector3(rand(-2.5, 2.5), 0, rand(-1.8, 1.9)), spd: rand(0.5, 0.8) * (wheel ? 0.7 : 1) * Math.sqrt(ctx.speed), odd: i === oddIx, wheel };
    });
    ctx.setTask([`Tìm ${odd.name}!`]);
    const tmp = new THREE.Vector3(), head = new THREE.Vector3(), nd = new THREE.Vector2();
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 5.6, 4.6], look: [0, 0, 0.1], fit: 3.3, fitP: 3.5 },
      update(dt, inp) {
        for (const p of people) {
          if (m.state !== 'play') break;
          tmp.subVectors(p.goal, p.c.obj.position);
          const L = tmp.length();
          if (L < 0.2) p.goal.set(rand(-2.5, 2.5), 0, rand(-1.8, 1.9));
          else { p.c.obj.position.addScaledVector(tmp, Math.min(L, p.spd * dt) / L); turn(p.c.obj, Math.atan2(tmp.x, tmp.z), dt * 6); }
        }
        if (m.state === 'play' && inp.down) {
          let best = null, bd = 1e9;
          for (const p of people) {
            head.copy(p.c.obj.position); head.y = 0.45; d.toNdc(head, nd);
            const dd = ndcDistPx(nd, inp.screen, ctx.W, ctx.H);
            if (dd < bd) { bd = dd; best = p; }
          }
          if (best && bd < Math.max(44, ctx.H * 0.07)) {
            const oddP = people.find(p => p.odd);
            m.focus.copy(oddP.c.obj.position).setY(0.6);
            if (best.odd) { m.state = 'won'; best.c.play('die', { once: true }); for (const p of people) if (!p.odd && !p.wheel) p.c.play('emote-yes', { once: true }); }
            else { m.state = 'lost'; best.c.play('emote-no', { once: true }); oddP.c.play('emote-yes', { once: true }); ctx.burst('spark', m.focus, 14, { color: 0xff5577, speed: 2 }); }
            for (const p of people) if (p.wheel) p.c.play('wheelchair-sit');
          }
        }
      },
      bot(want) {
        if (m.state !== 'play') return null;
        const p = want === 'win' ? people.find(q => q.odd) : people.find(q => !q.odd);
        head.copy(p.c.obj.position); head.y = 0.45; d.toNdc(head, nd);
        this._k = (this._k || 0) + 1;
        return { x: nd.x, y: nd.y, down: this._k > 20 && this._k % 4 === 0 };
      },
    };
    return m;
  },
};
