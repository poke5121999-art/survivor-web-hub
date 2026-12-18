import * as THREE from 'three';
import { rand, pick, shuffle } from './kit.js';

// ĐẨY XE!: đẩy xe đẩy dọc lối đi siêu thị, kéo ngón tay sang trái/phải để lách xe khác, xe hàng, giỏ, nhân viên.
// Đụng là đổ xe. Tới quầy thanh toán cuối lối là thắng. Thế giới trôi về phía camera.
const OBST = [
  { id: 'shop/shopping-cart', ry: 0, s: 1.3 }, { id: 'shop/hand-truck', ry: 0.4, s: 1.2 }, { id: 'shop/display-small', ry: 0, s: 0.9 },
  { id: 'shop/shopping-basket', ry: 0.6, s: 1.6 }, { id: 'shop/bottle-return', ry: Math.PI, s: 0.8 }, { id: 'shop/freezer', ry: 0, s: 0.75 },
];
const LANES = [-0.72, 0, 0.72], CAND = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1], WA = 0.45;
export default {
  id: 'xe', pack: 'shop', verb: 'ĐẨY XE!', hint: 'Kéo trái phải để lách', input: 'move', base: 5.5,
  models: [...OBST.map(o => o.id), 'shop/floor', 'shop/floor-wood', 'shop/shelf-bags', 'shop/shelf-boxes', 'shop/shelf-end', 'shop/cash-register-self', 'shop/cash-register', 'shop/character-employee', 'shop/wall', 'shop/column'],
  create(d, ctx) {
    const s = ctx.speed, V = 2.7 * s, SIDE = 5 * s;
    d.base(0x9c8a78, 4.0);
    const W = new THREE.Group(); d.root.add(W);
    const fl = [], sh1 = [], sh2 = [];
    for (let z = -10; z <= 3; z++) for (let x = -1; x <= 1; x++) fl.push({ x, z });
    for (let z = -12; z <= 3; z++) ((z & 1) ? sh1 : sh2).push({ x: -1.85, z, ry: Math.PI / 2 }, { x: 1.85, z: z + 0.5, ry: -Math.PI / 2 });
    d.tiles('shop/floor', fl, W); d.tiles('shop/shelf-bags', sh1, W); d.tiles('shop/shelf-boxes', sh2, W);
    const END = -10.5;
    d.tiles('shop/floor-wood', [-1, 0, 1].flatMap(x => [{ x, z: END - 1 }, { x, z: END - 2 }]), W);
    d.put('shop/cash-register-self', -1.2, 0, END - 1.2, 0, 1.2, W); d.put('shop/cash-register', 1.2, 0, END - 1.2, 0, 1.2, W);
    d.put('shop/shelf-end', -1.6, 0, END + 0.4, Math.PI / 2, 1, W); d.put('shop/shelf-end', 1.6, 0, END + 0.4, -Math.PI / 2, 1, W);
    d.tiles('shop/wall', [-2, -1, 0, 1, 2].map(x => ({ x, z: END - 2.6 })), W);
    d.put('shop/column', -2.3, 0, END - 2.3, 0, 1, W); d.put('shop/column', 2.3, 0, END - 2.3, 0, 1, W);
    const clerk = d.char('shop/character-employee', 0, END - 1.7, 0, 'idle'); W.add(clerk.obj);

    // Chướng ngại: mỗi hàng chặn 1–2 làn, luôn chừa ít nhất một làn.
    const obs = [];
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      if (r === 2) continue;   // hàng thứ ba là nhân viên đi ngang
      const z = -1.6 - r * (8.2 / rows);
      const lanes = shuffle([0, 1, 2]).slice(0, r % 2 ? 2 : 1);
      for (const l of lanes) {
        const o = pick(OBST);
        obs.push({ x: LANES[l], z, g: d.put(o.id, LANES[l], 0, z, o.ry + rand(-0.2, 0.2), o.s, W) });
      }
    }
    // Hàng thứ ba: một nhân viên đi ngang lối (vật cản di động).
    const walker = d.char('shop/character-employee', -1.0, -1.6 - 2 * (8.2 / rows), Math.PI / 2, 'walk'); W.add(walker.obj);
    obs.push({ x: -1.0, z: walker.obj.position.z, g: walker.obj, walk: true });

    const p = d.char(ctx.player, 0, 1.75, Math.PI, 'holding-both');
    const cart = d.put('shop/shopping-cart', 0, 0, 1.25, Math.PI, 1.45);
    let dist = 0, x = 0, crash = 0, t = 0;
    const CZ = 1.25;
    const m = {
      state: 'play', focus: new THREE.Vector3(),
      cam: { pos: [0, 2.9, 4.0], look: [0, 0.3, -1.2], fit: 2.2, fitP: 2.0 },
      update(dt, inp) {
        t += dt;
        for (const o of obs) if (o.walk) { o.x = Math.sin(t * 1.3 * s) * WA; o.g.position.x = o.x; o.g.rotation.y = Math.cos(t * 1.3 * s) > 0 ? Math.PI / 2 : -Math.PI / 2; }
        if (m.state === 'play') {
          dist += V * dt;
          if (inp.active) { const tx = THREE.MathUtils.clamp(inp.local.x, -1.0, 1.0); x += THREE.MathUtils.clamp(tx - x, -SIDE * dt, SIDE * dt); }
          for (const o of obs) {
            const dz = o.z + dist - CZ;
            if (Math.abs(dz) < 0.5 && Math.abs(o.x - x) < (o.walk ? 0.45 : 0.52)) {
              m.state = 'lost'; crash = 0.0001; ctx.sfx('bump'); p.play('die', { once: true });
              m.focus.set(x, 0.5, CZ - 0.3); ctx.burst('spark', m.focus, 12, { color: 0xffe066, speed: 2.4 });
              break;
            }
          }
          if (m.state === 'play' && END + dist > CZ + 0.4) { m.state = 'won'; m.focus.set(x, 0.8, CZ - 0.5); p.play('emote-yes', { once: true }); clerk.play('emote-yes', { once: true }); ctx.sfx('open'); }
        }
        if (crash > 0) { crash += dt; cart.rotation.z = Math.min(1.5, crash * 6) * (x >= 0 ? -1 : 1); cart.position.y = Math.sin(Math.min(1, crash * 4) * Math.PI) * 0.2; }
        W.position.z = dist;
        p.obj.position.x = x; cart.position.x = x;
        p.obj.rotation.y = Math.PI + (inp.active && m.state === 'play' ? THREE.MathUtils.clamp(x - inp.local.x, -0.5, 0.5) : 0);
        if (m.state === 'play') p.play('holding-both');
      },
      bot(want) {
        if (m.state !== 'play') return null;
        // Nhìn 2,6 m phía trước, chọn làn trống gần nhất; muốn thua thì lái thẳng vào vật cản gần nhất.
        let tx = x;
        // Hàng vật cản gần nhất chưa qua; với nhân viên đi ngang thì đoán chỗ người đó lúc xe tới.
        let rowZ = null;
        for (const o of obs) { const dz = o.z + dist - CZ; if (dz < 0.5 && (rowZ === null || o.z > rowZ)) rowZ = o.z; }
        if (rowZ !== null) {
          const ta = Math.max(0, -(rowZ + dist - CZ) / V);
          const ox = o => o.walk ? Math.sin((t + ta) * 1.3 * s) * WA : o.x;
          const row = obs.filter(o => o.z === rowZ);
          if (want === 'win') {
            let best = -1;
            for (const lx of CAND) {
              let gap = 9;
              for (const o of row) {
                if (!o.walk) { gap = Math.min(gap, Math.abs(o.x - lx)); continue; }
                // Nhân viên đi ngang: xét cả quãng xe đi ngang qua người đó (±0,25 s quanh lúc tới).
                for (let k = -5; k <= 5; k++) gap = Math.min(gap, Math.abs(Math.sin((t + ta + k * 0.05) * 1.3 * s) * WA - lx) + 0.07);
              }
              const score = gap - Math.abs(lx - x) * 0.15;
              if (gap > 0.62 && score > best) { best = score; tx = lx; }
            }
          } else tx = ox(row[0]);
        }
        const n = d.toNdc(tmp.set(tx, 0, CZ - 1.0), ndc);
        return { x: n.x, y: n.y, down: false };
      },
    };
    const tmp = new THREE.Vector3(), ndc = new THREE.Vector2();
    return m;
  },
};
