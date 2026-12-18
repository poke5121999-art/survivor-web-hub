import * as THREE from 'three';
import { pick, shuffle, ndcDistPx } from './kit.js';

// TÍNH TIỀN!: tờ danh sách ghi vài món, chạm đúng quầy có món đó. Chạm sai quầy là trượt.
const GOODS = [
  { id: 'shop/display-bread', name: 'Bánh mì', top: 0.5 },
  { id: 'shop/display-fruit', name: 'Trái cây', top: 0.55 },
  { id: 'shop/display-flowers', name: 'Hoa', top: 0.6 },
  { id: 'shop/display-cans', name: 'Đồ hộp', top: 0.85 },
  { id: 'shop/shelf-bags', name: 'Nước ép', top: 0.85 },
  { id: 'shop/shelf-boxes', name: 'Bánh quy', top: 0.85 },
  { id: 'shop/clothing-rack', name: 'Áo khoác', top: 0.8 },
  { id: 'shop/clothing-table', name: 'Áo thun', top: 0.6 },
  { id: 'shop/freezer', name: 'Kem', top: 0.35 },
];

export default {
  id: 'tien', pack: 'shop', verb: 'TÍNH TIỀN!', hint: 'Chạm đúng quầy có món trong danh sách', input: 'tap', base: 6,
  models: [...GOODS.map(g => g.id), 'shop/floor', 'shop/floor-wood', 'shop/wall', 'shop/wall-window', 'shop/wall-door-rotate', 'shop/wall-corner', 'shop/cash-register', 'shop/cash-register-self',
    'shop/shopping-cart', 'shop/shopping-basket', 'shop/column', 'shop/freezers-standing', 'shop/shelf-end', 'shop/display-small', 'shop/bottle-return', 'shop/hand-truck', 'shop/mannequin', 'shop/fence', 'shop/fence-door-rotate'],
  create(d, ctx) {
    d.base(0x9c8a78, 4.6);
    d.grid('shop/floor', -3, 3, -2, 1); d.grid('shop/floor-wood', -3, 3, 2, 2);
    ['shop/wall-corner', 'shop/wall', 'shop/wall-window', 'shop/wall', 'shop/wall-door-rotate', 'shop/wall', 'shop/wall-window'].forEach((id, i) => d.put(id, -3 + i, 0, -2.8, id === 'shop/wall-corner' ? Math.PI / 2 : 0));
    d.put('shop/freezers-standing', -2, 0, -2.25); d.put('shop/freezers-standing', 2, 0, -2.25);
    d.put('shop/shelf-end', -3.2, 0, -0.2, Math.PI / 2); d.put('shop/column', 3.4, 0, -2.4); d.put('shop/display-small', 3.3, 0, 0.1, -0.6);
    d.put('shop/bottle-return', -3.3, 0, -1.6, Math.PI / 2); d.put('shop/mannequin', 3.2, 0, -1.1, -0.8); d.put('shop/hand-truck', -3.1, 0, 1.6, 0.8);
    d.tiles('shop/fence', [{ x: -2.5, z: 2.6 }, { x: -1.5, z: 2.6 }, { x: 2.0, z: 2.6 }, { x: 3.0, z: 2.6 }]);
    d.put('shop/fence-door-rotate', 0.6, 0, 2.6); d.put('shop/cash-register', 1.4, 0, 1.6, Math.PI); d.put('shop/cash-register-self', -1.9, 0, 1.7, Math.PI);
    const basket = d.put('shop/shopping-basket', 0.55, 0.6, 1.45, 0.3, 1.2);
    d.put('shop/shopping-cart', -0.6, 0, 1.6, 2.6);

    const goods = shuffle(GOODS.slice()).slice(0, 6);
    const slots = [[-2.1, -1.3], [0, -1.3], [2.1, -1.3], [-2.1, 0.15], [0, 0.15], [2.1, 0.15]];
    const stalls = goods.map((g, i) => ({ ...g, o: d.put(g.id, slots[i][0], 0, slots[i][1], 0, 1.15), got: false, bump: 0 }));
    const need = ctx.speed >= 1.35 ? 3 : 2;
    const list = shuffle(stalls.slice()).slice(0, need);
    const p = d.char(ctx.player, 1.4, 2.15, Math.PI, 'idle');
    const flyers = [];
    const nd = new THREE.Vector2(), tmp = new THREE.Vector3();
    const task = () => ctx.setTask(list.map(s => (s.got ? '✓ ' : '') + s.name), list.map(s => s.got));
    task();
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 5.0, 5.2], look: [0, 0.2, 0.0], fit: 3.3 },
      update(dt, inp) {
        for (const s of stalls) if (s.bump > 0) { s.bump -= dt; const k = 1.15 * (1 + Math.sin(s.bump * 18) * s.bump * 0.5); s.o.scale.set(k, 1.15 * (2 - k / 1.15), k); }
        for (let i = flyers.length - 1; i >= 0; i--) {
          const f = flyers[i]; f.t += dt * 2.2;
          const k = Math.min(1, f.t);
          f.o.position.lerpVectors(f.a, basket.position, k); f.o.position.y += Math.sin(k * Math.PI) * 1.2; f.o.scale.setScalar(0.28 * (1 - k * 0.5));
          if (k >= 1) { f.o.visible = false; flyers.splice(i, 1); }
        }
        if (m.state !== 'play' || !inp.down) return;
        let best = null, bd = 1e9;
        for (const s of stalls) { tmp.copy(s.o.position); tmp.y = s.top * 0.7; d.toNdc(tmp, nd); const dd = ndcDistPx(nd, inp.screen, ctx.W, ctx.H); if (dd < bd) { bd = dd; best = s; } }
        if (!best || bd > Math.max(60, ctx.H * 0.11)) return;
        best.bump = 0.5;
        if (list.includes(best) && !best.got) {
          best.got = true; ctx.sfx('tap', { rate: 1.3 }); task();
          const f = d.put(best.id, 0, 0, 0, 0, 0.28); const a = best.o.position.clone(); a.y = best.top;
          flyers.push({ o: f, a, t: 0 });
          ctx.burst('star', a, 6, { color: 0xffe066, speed: 2, size: 0.5 });
          p.play('interact-left', { once: true });
          if (list.every(s => s.got)) { m.state = 'won'; m.focus.set(0.55, 0.9, 1.45); ctx.sfx('prize'); p.play('emote-yes', { once: true }); }
        } else if (!list.includes(best)) {
          m.state = 'lost'; m.focus.copy(best.o.position).setY(0.8); p.play('emote-no', { once: true });
        }
      },
      bot(want) {
        if (m.state !== 'play') return null;
        const s = want === 'win' ? list.find(q => !q.got) : stalls.find(q => !list.includes(q));
        tmp.copy(s.o.position); tmp.y = s.top * 0.7; d.toNdc(tmp, nd);
        this._k = (this._k || 0) + 1;
        return { x: nd.x, y: nd.y, down: this._k > 15 && this._k % 10 === 0 };
      },
    };
    return m;
  },
};
