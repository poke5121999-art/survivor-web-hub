import * as THREE from 'three';
import { pick, shuffle, ndcDistPx } from './kit.js';

// ĐƯA ĐỒ!: ba người trong quảng trường, mỗi người có bong bóng nói ra món mình cần.
// Người chơi cầm một món; chạm đúng người cần món đó để đưa. Đưa đúng hai lần là thắng.
// Giọng điệu tử tế: người được giúp vẫy cảm ơn, đưa nhầm thì họ lắc đầu nhẹ, không ai bị trêu.
const NEEDS = [
  { id: 'characters/aid-glasses', name: 'Kính', at: 'head', pos: [0, 0.2, 0.2], s: 1.0 },
  { id: 'characters/aid-sunglasses', name: 'Kính râm', at: 'head', pos: [0, 0.2, 0.2], s: 1.0, with: 'characters/aid-cane-low-vision' },
  { id: 'characters/aid_hearing', name: 'Máy trợ thính', at: 'head', pos: [0.3, 0.18, 0], s: 1.2 },
  { id: 'characters/aid-mask', name: 'Khẩu trang', at: 'head', pos: [0, 0.1, 0.03], s: 1.0 },
  { id: 'characters/aid-cane', name: 'Gậy', at: 'hand', s: 1.2 },
  { id: 'characters/aid-cane-blind', name: 'Gậy dò đường', at: 'hand', s: 1.2 },
  { id: 'characters/aid-crutch', name: 'Nạng', at: 'hand', s: 1.2 },
  { id: 'characters/item-luggage-upright', name: 'Va li', at: 'hand', s: 1.2 },
  { id: 'characters/wheelchair', name: 'Xe lăn', at: 'seat', s: 1 },
  { id: 'characters/wheelchair-power', name: 'Xe lăn điện', at: 'seat', s: 1 },
];
const SEAT_ALT = ['characters/wheelchair-deluxe', 'characters/wheelchair-power-deluxe'];
const PEOPLE = ['characters/character-male-a', 'characters/character-male-b', 'characters/character-male-d', 'characters/character-male-e', 'characters/character-male-f',
  'characters/character-female-a', 'characters/character-female-b', 'characters/character-female-c', 'characters/character-female-d', 'characters/character-female-e', 'characters/character-female-f', 'characters/character-worker'];

let bubbleTex = null;
function bubble() {
  if (bubbleTex) return bubbleTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2a1d4a'; g.beginPath(); g.arc(64, 58, 52, 0, 7); g.fill(); g.beginPath(); g.moveTo(50, 100); g.lineTo(64, 126); g.lineTo(78, 100); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 58, 46, 0, 7); g.fill(); g.beginPath(); g.moveTo(54, 98); g.lineTo(64, 116); g.lineTo(74, 98); g.fill();
  bubbleTex = new THREE.CanvasTexture(c); bubbleTex.colorSpace = THREE.SRGBColorSpace;
  return bubbleTex;
}

export default {
  id: 'dua', pack: 'characters', verb: 'ĐƯA ĐỒ!', hint: 'Chạm người đang cần món bạn cầm', input: 'tap', base: 6,
  models: [...NEEDS.map(n => n.id), ...SEAT_ALT, ...PEOPLE, 'characters/aid-cane-low-vision', 'characters/aid-defibrillator-green', 'characters/aid-defibrillator-red', 'characters/item-luggage',
    'forest/patch-grass', 'forest/tree', 'forest/plant', 'skate/bench', 'shop/floor', 'shop/wall', 'shop/wall-window', 'shop/column'],
  create(d, ctx) {
    d.base(0x8fc970, 4.6);
    const g = [];
    for (let x = -3; x <= 3; x++) for (let z = -1; z <= 2; z++) g.push({ x, z });
    d.tiles('shop/floor', g);
    const gr = [];
    for (let x = -3; x <= 3; x++) gr.push({ x, z: -2, ry: (x & 3) * Math.PI / 2 });
    d.tiles('forest/patch-grass', gr);
    d.tiles('shop/wall', [{ x: -3, z: -2.9 }, { x: -1, z: -2.9 }, { x: 1, z: -2.9 }, { x: 3, z: -2.9 }]);
    d.tiles('shop/wall-window', [{ x: -2, z: -2.9 }, { x: 0, z: -2.9 }, { x: 2, z: -2.9 }]);
    d.tiles('forest/tree', [{ x: -3.4, z: -1.9, s: 0.8 }, { x: 3.5, z: -1.7, s: 0.85 }]);
    d.tiles('forest/plant', [{ x: -2.6, z: 2.4 }, { x: 2.7, z: 2.3, ry: 2 }, { x: -0.6, z: -2.1 }]);
    // Trạm cấp cứu: hộp máy khử rung tim (AED) treo trên hai cột, như ở nhà ga.
    d.put('shop/column', -3.3, 0, 0.6); d.put('shop/column', 3.3, 0, 0.6);
    d.put('characters/aid-defibrillator-green', -3.3, 0.55, 0.92, 0, 1.4); d.put('characters/aid-defibrillator-red', 3.3, 0.55, 0.92, 0, 1.4);
    d.put('characters/item-luggage', 2.9, 0, 1.8, 0.6, 1.3);

    const needs = shuffle(NEEDS.slice()).slice(0, 3);
    // Mỗi màn chỉ một người cần xe lăn để không trùng.
    for (let i = 1; i < 3; i++) if (needs[i].at === 'seat' && needs.slice(0, i).some(n => n.at === 'seat')) needs[i] = NEEDS.find(n => n.at !== 'seat' && !needs.includes(n));
    const who = shuffle(PEOPLE.slice()).slice(0, 3);
    const xs = [-1.3, 0, 1.3];
    const bt = bubble();
    const people = needs.map((n, i) => {
      const seat = n.at === 'seat';
      if (seat) d.put('skate/bench', xs[i], 0, -0.95, 0, 1.1);
      const c = d.char(who[i], xs[i], seat ? -0.82 : -0.6, 0, seat ? 'sit' : 'idle');
      if (seat) c.obj.position.y = 0.12;
      if (n.with) d.put(n.with, 0.3, 0, 0.05, 0, 1.2, c.obj);
      const sp = new THREE.Sprite(d.own(new THREE.SpriteMaterial({ map: bt })));
      sp.scale.setScalar(0.9); sp.position.set(xs[i], 1.45, -0.8); d.root.add(sp);
      const icon = d.put(n.id, xs[i], 1.45, -0.42, 0, 1);
      const box = new THREE.Box3().setFromObject(icon), sz = new THREE.Vector3(); box.getSize(sz);
      const k = 0.5 / Math.max(sz.x, sz.y, sz.z); icon.scale.setScalar(k);
      box.setFromObject(icon); icon.position.y += 1.5 - (box.min.y + box.max.y) / 2;
      return { n, c, sp, icon, done: false, bob: i * 1.7 };
    });
    let order = shuffle([0, 1, 2]).slice(0, 2), step = 0, give = null, cool = 0;
    const p = d.char(ctx.player, 0, 1.45, Math.PI, 'holding-both');
    const held = order.map(ix => { const o = d.put(people[ix].n.id, 0, 0, 0, 0, 1); o.visible = false; return o; });
    const hand = new THREE.Vector3(0.55, 0.42, 1.5), tmp = new THREE.Vector3(), nd = new THREE.Vector2();
    const setHeld = () => {
      held.forEach((o, i) => { o.visible = i === step; });
      const o = held[step]; if (!o) return;
      const n = people[order[step]].n;
      o.scale.setScalar(n.at === 'seat' ? 0.8 : 1.6); o.position.copy(hand); if (n.at === 'seat') o.position.y = 0;
      ctx.setTask([`Đưa ${n.name} (${step + 1}/2)`]);
    };
    setHeld();
    const attach = (P, o) => {
      const n = P.n;
      if (n.at === 'seat') { o.position.set(P.c.obj.position.x, 0, -0.6); o.rotation.y = 0; o.scale.setScalar(n.s); P.c.obj.position.set(o.position.x, 0, -0.6); P.c.play('wheelchair-sit'); return; }
      const bone = P.c.obj.getObjectByName(n.at === 'head' ? 'head' : 'arm-right') || P.c.obj;
      bone.add(o); o.scale.setScalar(n.s);
      if (n.at === 'head') o.position.set(...n.pos); else { o.position.set(0, -0.32, 0.05); }
      o.rotation.set(0, 0, 0);
    };
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 2.3, 4.6], look: [0, 0.8, -0.1], fit: 2.35, fitP: 2.5 },
      update(dt, inp) {
        const ho = held[step]; if (ho && !give) { ho.rotation.y += dt * 2; if (people[order[step]].n.at !== 'seat') ho.position.y = hand.y + Math.sin(people[0].bob * 1.3) * 0.04; }
        for (const P of people) { P.bob += dt * 3; P.icon.rotation.y += dt * 1.6; P.sp.position.y = 1.45 + Math.sin(P.bob) * 0.03; }
        if (give) {
          give.t += dt * 2.6;
          const k = Math.min(1, give.t);
          give.o.position.lerpVectors(give.a, give.b, k); give.o.position.y += Math.sin(k * Math.PI) * 0.9;
          if (k >= 1) {
            attach(give.P, give.o); give.P.sp.visible = false; give.P.icon.visible = false; give.P.done = true;
            give.P.c.play(give.P.n.at === 'seat' ? 'wheelchair-sit' : 'emote-yes', { once: give.P.n.at !== 'seat' });
            tmp.copy(give.P.c.obj.position).setY(1.0); ctx.burst('star', tmp, 12, { color: 0xff8fb8, speed: 2.2, size: 0.8 }); ctx.sfx('coin');
            give = null; step++;
            if (step >= order.length) { m.state = 'won'; m.focus.copy(tmp); p.play('emote-yes', { once: true }); ctx.setTask(['Cảm ơn bạn!']); }
            else setHeld();
          }
        }
        cool -= dt;
        if (m.state !== 'play' || give || !inp.down || cool > 0) return;
        let best = null, bd = 1e9;
        for (const P of people) {
          if (P.done) continue;
          tmp.copy(P.c.obj.position); tmp.y = 0.9; d.toNdc(tmp, nd);
          const dd = ndcDistPx(nd, inp.screen, ctx.W, ctx.H);
          if (dd < bd) { bd = dd; best = P; }
        }
        if (!best || bd > Math.max(70, ctx.H * 0.13)) return;
        if (best === people[order[step]]) {
          const o = held[step]; o.visible = true;
          give = { P: best, o, a: o.position.clone(), b: best.c.obj.position.clone().setY(best.n.at === 'seat' ? 0 : 0.6), t: 0 };
          p.obj.rotation.y = Math.atan2(best.c.obj.position.x - p.obj.position.x, best.c.obj.position.z - p.obj.position.z);
          p.play('interact-right', { once: true }); ctx.sfx('swish');
        } else {
          m.state = 'lost'; best.c.play('emote-no', { once: true }); m.focus.copy(best.c.obj.position).setY(1.0);
          ctx.burst('dot', m.focus, 8, { color: 0xb3a8c9, speed: 1.5, size: 0.4 });
        }
      },
      bot(want) {
        if (m.state !== 'play' || give) return { x: 0, y: -0.9, down: false };
        const target = want === 'win' ? people[order[step]] : people.find(P => !P.done && P !== people[order[step]]);
        tmp.copy(target.c.obj.position); tmp.y = 0.9; d.toNdc(tmp, nd);
        this._k = (this._k || 0) + 1;
        return { x: nd.x, y: nd.y, down: this._k > 18 && this._k % 6 === 0 };
      },
    };
    return m;
  },
};
