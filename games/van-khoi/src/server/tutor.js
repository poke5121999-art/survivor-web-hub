// Tutorial pointers for chapter 1 (acceptance M5 #6): the step text says what to do, this says where.
//   client -> server: { t: 'tutor' }   (the client asks every ~3 s while a pointing step is current)
//   server -> client: { t: 'tutor', step, kind: 'tree'|'stone'|'animal'|'bed', pos: [x,y,z] | null, hint }
// Steps of main1 that point: 0 nearest tree, 2 nearest exposed stone (never an 8-deep shaft), 4 nearest raw-meat animal, 5 nearest bed.
import { ID, SOLID, BLOCKS } from '../shared/blocks.js?v=20261214a';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261214a';
import { ITEMS } from '../shared/data/items.js?v=20261214a';
import { FAUNA } from '../shared/data/fauna.js?v=20261214a';

const IS_LOG = new Uint8Array(BLOCKS.length); BLOCKS.forEach((b, i) => { if (b && /(^|_)log$/.test(b.id)) IS_LOG[i] = 1; });
const IS_AIR = b => !b || !SOLID[b];
export const STONE_HINT = 'Không thấy đá lộ ra gần đây: đào bậc thang chéo (một khối ngang, một khối xuống), đừng đào thẳng xuống chân.';
const MEAT_SP = Object.keys(FAUNA).filter(k => (FAUNA[k].drops || []).some(d => d[0] === 'raw_meat') && FAUNA[k].hostile < 2);

export function installTutor(Server) {
  const P = Server.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { return f.call(this, o, ...a); }; };

  // nearest cell inside radius r (horizontal) and y0..y1 for which score(data, i, lx, y, lz) returns a number; lowest score wins
  P.tutorScan = async function (dim, pos, r, y0, y1, score) {
    let best = null, bs = Infinity; y0 = Math.max(1, y0 | 0); y1 = Math.min(CH - 2, y1 | 0);
    const cx0 = Math.floor((pos[0] - r) / CW), cx1 = Math.floor((pos[0] + r) / CW), cz0 = Math.floor((pos[2] - r) / CW), cz1 = Math.floor((pos[2] + r) / CW);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const col = await this.column(dim, cx, cz), D = col.data;
      for (let lz = 0; lz < CW; lz++) for (let lx = 0; lx < CW; lx++) {
        const x = cx * CW + lx, z = cz * CW + lz, dx = x + 0.5 - pos[0], dz = z + 0.5 - pos[2], h2 = dx * dx + dz * dz; if (h2 > r * r || h2 >= bs) continue;
        for (let y = y0; y <= y1; y++) { const v = score(D, lx, y, lz); if (v === null) continue; const s = h2 + v + (y - pos[1]) * (y - pos[1]) * 0.5; if (s < bs) { bs = s; best = [x, y, z]; } }
      }
    }
    return best;
  };
  const at = (D, lx, y, lz) => D[idx(lx, y, lz)];
  // exposed stone: a stone block with open air above it or beside it in its own column (reachable from the surface without digging)
  const exposedStone = (D, lx, y, lz) => {
    if (at(D, lx, y, lz) !== ID.stone) return null;
    if (IS_AIR(at(D, lx, y + 1, lz)) && !(at(D, lx, y + 1, lz) === ID.water)) return 0;
    if (lx > 0 && IS_AIR(at(D, lx - 1, y, lz))) return 8; if (lx < CW - 1 && IS_AIR(at(D, lx + 1, y, lz))) return 8;
    if (lz > 0 && IS_AIR(at(D, lx, y, lz - 1))) return 8; if (lz < CW - 1 && IS_AIR(at(D, lx, y, lz + 1))) return 8;
    return null;
  };
  P.tutorTarget = async function (c) {
    const p = c.player; if (!p || !p.quests) return null;
    const q = p.quests.active.find(a => a.id === 'main1' && a.state === 'active'); if (!q) return null;
    const step = Math.min(q.step, q.steps.length - 1), pos = p.pos, dim = p.dim;
    if (step === 0) {
      const b = await this.tutorScan(dim, pos, 48, pos[1] - 12, pos[1] + 20, (D, lx, y, lz) => (IS_LOG[at(D, lx, y, lz)] ? 0 : null));
      if (b) { let y = b[1]; while (y > 1 && IS_LOG[await this.blockAt(dim, b[0], y - 1, b[2])]) y--; b[1] = y; }
      return { step, kind: 'tree', pos: b, hint: b ? 'Cây gần nhất' : 'Không có cây gần đây: đi ra khỏi làng tìm rừng' };
    }
    if (step === 2) {
      const b = await this.tutorScan(dim, pos, 72, pos[1] - 14, pos[1] + 30, exposedStone);
      return { step, kind: 'stone', pos: b, hint: b ? 'Đá lộ thiên: đào từ bên cạnh, khỏi đào sâu' : STONE_HINT };
    }
    if (step === 4) {
      let have = 0; for (const s of p.inv.slots) if (s && ITEMS[s.id] && ITEMS[s.id].key === 'raw_meat') have += s.n;
      if (have) return { step, kind: 'furnace', pos: null, hint: 'Đã có thịt sống: bỏ vào Lò Luyện cùng nhiên liệu (than, gỗ) để nướng' };
      let best = null, bs = Infinity;
      for (const m of this.mobs.values()) {
        if (m.dim !== dim || m.hp <= 0 || m.owner || m.boss || !MEAT_SP.includes(m.sp)) continue;
        const d = Math.hypot(m.pos[0] - pos[0], m.pos[2] - pos[2]), s = d * (FAUNA[m.sp].hostile ? 1.8 : 1); if (d < 160 && s < bs) { bs = s; best = m; }
      }
      return { step, kind: 'animal', pos: best ? [best.pos[0], best.pos[1], best.pos[2]] : null, hint: best ? 'Thịt sống: hạ con thú này' : 'Không thấy thú nào gần: đi dọc đồng cỏ hoặc bờ sông tìm vịt, gà, lợn' };
    }
    if (step === 5) {
      const b = await this.tutorScan(dim, pos, 96, pos[1] - 12, pos[1] + 30, (D, lx, y, lz) => (at(D, lx, y, lz) === ID.bed ? 0 : null));
      return { step, kind: 'bed', pos: b, hint: b ? 'Giường: bấm chuột phải để ngủ (cần ban đêm)' : 'Không thấy giường: chế một cái từ ván gỗ và len, hoặc vào nhà trong làng' };
    }
    return null;
  };
  wrap('handle', async function (o, c, m) {
    if (m.t === 'tutor') {
      const now = Date.now(); if ((c.tutorAt || 0) > now) return; c.tutorAt = now + 1500;
      const r = await this.tutorTarget(c).catch(e => { this.log('error', 'tutor: ' + e.message); return null; });
      return c.send({ t: 'tutor', ...(r || { step: -1, kind: null, pos: null, hint: '' }) });
    }
    return o.call(this, c, m);
  });
}
