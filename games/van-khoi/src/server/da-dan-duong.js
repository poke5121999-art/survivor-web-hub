// Đá Dẫn Đường (Addendum 5, M2): the stones are registered when first touched (generated ones) or placed (crafted
// ones), each player keeps the list they have touched, and can travel between them: free when standing at a stone,
// one Bùa Ấn (travel charm) from the world map. Registry in world_state `${world}/da_dan_duong` (older worlds: `${world}/waystones`, moved on first read).
import { ID } from '../shared/blocks.js?v=20261213c';
import { ITEM } from '../shared/data/items.js?v=20261213c';
import { countItem, removeItem } from '../shared/inventory.js?v=20261213c';

const near = (a, b, r) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= r;

export function installDaDanDuong(Server) {
  const P = Server.prototype;
  P.stones = async function () {
    if (!this._stones) {
      let S = await this.store.get('world_state', `${this.worldId}/da_dan_duong`);
      if (!S) {   // a world saved before the rename: the registry lived under the old key and the stones had the old name
        S = await this.store.get('world_state', `${this.worldId}/waystones`);
        if (S) { for (const q of S.list || []) if (typeof q.name === 'string') q.name = q.name.replace(/^Cột Ấn Khắc/, 'Đá Dẫn Đường'); await this.store.put('world_state', `${this.worldId}/da_dan_duong`, S); }
      }
      this._stones = S || { v: 1, list: [] };
    }
    return this._stones;
  };
  P.saveStones = async function () { if (this._stones) await this.store.put('world_state', `${this.worldId}/da_dan_duong`, this._stones); };
  P.stoneName = function (dim, x, z) {
    if (Math.hypot(x, z) < 80) return 'Làng Gió Đầu Nguồn';
    const zs = this.genZones ? this.genZones() : [];
    for (const zz of zs) if (zz.kind === 'clocktower' && Math.hypot(x - zz.x, z - zz.z) < 40) return 'Tháp Đồng Hồ Gãy';
    return `Đá Dẫn Đường ${Math.round(x)}, ${Math.round(z)}`;
  };
  P.registerStone = async function (c, dim, x, y, z, owner = null) {
    const S = await this.stones(); let s = S.list.find(q => q.dim === dim && q.pos[0] === x && q.pos[1] === y && q.pos[2] === z);
    if (!s) { s = { id: 's' + (S.list.length + 1) + '_' + ((x * 73856093 ^ z * 19349663) >>> 0).toString(36), dim, pos: [x, y, z], name: this.stoneName(dim, x, z), owner }; S.list.push(s); await this.saveStones(); }
    return s;
  };
  P.sendStones = async function (c, at) {
    const S = await this.stones(), p = c.player;
    c.send({ t: 'stones', at: at ? at.id : null, list: S.list.filter(s => p.knownStones.includes(s.id)).map(s => ({ id: s.id, dim: s.dim, pos: s.pos, name: s.name, mine: s.owner === c.key })), charms: countItem(p.inv, id => id === ITEM.travel_charm) });
  };
  P.touchStone = async function (c, x, y, z) {
    const p = c.player, s = await this.registerStone(c, p.dim, x, y, z);
    const first = !p.knownStones.includes(s.id); if (first) { p.knownStones.push(s.id); c.send({ t: 'toast', key: `Đã khắc ấn: ${s.name}` }); }
    await this.sendStones(c, s);
  };
  P.onNameStone = async function (c, m) {
    const S = await this.stones(), s = S.list.find(q => q.id === m.id); if (!s || (s.owner && s.owner !== c.key)) return;
    s.name = String(m.name || '').trim().slice(0, 24) || s.name; await this.saveStones(); await this.sendStones(c);
  };
  // travel: from a stone (within 4 blocks of a known one) for free, or anywhere for one charm
  P.onTravel = async function (c, m) {
    const p = c.player, S = await this.stones(), to = S.list.find(q => q.id === m.to);
    if (!p || p.dead || !to || !p.knownStones.includes(to.id)) return c.send({ t: 'toast', key: 'Chưa khắc ấn ở cột đó.' });
    const atStone = S.list.some(q => q.dim === p.dim && p.knownStones.includes(q.id) && near([q.pos[0] + 0.5, q.pos[1], q.pos[2] + 0.5], p.pos, 4));
    if (!atStone) { if (!removeItem(p.inv, id => id === ITEM.travel_charm, 1)) return c.send({ t: 'toast', key: 'Cần một Bùa Ấn để đi từ đây.' }); this.sendInv(c); }
    p.dim = to.dim; p.pos = [to.pos[0] + 0.5, to.pos[1], to.pos[2] + 2.5];
    c.send({ t: 'tp', dim: p.dim, pos: p.pos, name: to.name }); this.log('info', `${c.name} travelled to ${to.name}`);
  };
  // a placed (crafted) Đá Dẫn Đường belongs to its placer; breaking it unregisters it
  P.stonePlaced = async function (c, x, y, z) { const s = await this.registerStone(c, c.player.dim, x, y, z, c.key); if (!c.player.knownStones.includes(s.id)) c.player.knownStones.push(s.id); await this.sendStones(c, s); };
  P.stoneBroken = async function (c, x, y, z) { const S = await this.stones(), dim = c.player.dim, i = S.list.findIndex(q => q.dim === dim && q.pos[0] === x && q.pos[1] === y && q.pos[2] === z); if (i >= 0) { S.list.splice(i, 1); await this.saveStones(); } };
  P.canBreakStone = async function (c, x, y, z) { const S = await this.stones(), s = S.list.find(q => q.dim === c.player.dim && q.pos[0] === x && q.pos[1] === y && q.pos[2] === z); return !!(s && s.owner === c.key); };
}
