// The status card under the crosshair, as a pure function of the server's 'minfo' message (so a test can read it).
// Machines that need no power (the depot, a funnel...) do not say "0 v/p · no power" in orange (acceptance M4 #16);
// a belt says how many items it carries from what the player can see (the drawn list), not from the last server count.
export const NEEDS_POWER = new Set(['shaft', 'cog_small', 'cog_large', 'gearbox', 'clutch', 'waterwheel', 'windmill', 'steam_engine', 'combustion_engine', 'belt', 'arm', 'crusher', 'press', 'mixer', 'washer', 'oil_well', 'funnel', 'splitter']);
export const WHY = { ok: 'đang chạy', 'no power': 'không có lực', overload: 'quá tải — nguồn không đủ sức', jammed: 'kẹt — hai nguồn quay lệch tốc', 'no input': 'thiếu đầu vào', 'output full': 'đầu ra đầy', 'no fuel': 'hết nhiên liệu', 'no water': 'không chạm nước', 'no sails': 'chưa có cánh buồm', 'no oil': 'không đứng trên mỏ dầu (cát đỏ, đá son)' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// items of the drawn belt list [x, y, z, dir, t, id, ...] standing on tile (x, y, z)
export function beltCountAt(list, x, y, z) {
  let n = 0; if (!list) return n;
  for (let i = 0; i + 5 < list.length; i += 6) if (list[i] === x && list[i + 1] === y && list[i + 2] === z) n++;
  return n;
}
// { head, status, color, lines[] } ; lines are plain text
export function cardModel(m, { itemName = id => '#' + id, beltList = null } = {}) {
  const power = NEEDS_POWER.has(m.type);
  const lines = [], list = a => (a || []).map(s => `${itemName(s.id)} ×${s.n}`).join(', ');
  if (m.cap) lines.push(`Sức ${m.used} / ${m.cap} L`);
  if (m.inp && m.inp.length) lines.push(`Vào: ${list(m.inp)}`);
  if (m.out && m.out.length) lines.push(`Ra: ${list(m.out)}`);
  if (m.filter) lines.push(`Lọc: ${itemName(m.filter)}`);
  if (m.fuel != null) lines.push(`Nhiên liệu: ${m.fuel} giây`);
  if (m.sails != null) lines.push(`Cánh buồm: ${m.sails}`);
  if (m.items != null) lines.push(`Đang chở: ${beltList ? beltCountAt(beltList, m.x, m.y, m.z) : m.items}`);
  // a machine that needs no force is never "no power": it only reports its own trouble
  const idle = !power && (m.status === 'no power' || !m.status);
  const status = idle ? '' : (WHY[m.status] || m.status || '');
  return { rpmText: power ? `${Math.abs(m.rpm)} v/p` : '', status, color: m.status === 'ok' ? '#7ddc8a' : '#ff9a6a', lines };
}
export function cardHtml(m, name, opts) {
  const c = cardModel(m, opts);
  const bar = m.cap ? `<div style="height:6px;background:#333;border-radius:3px;margin:4px 0"><div style="height:6px;width:${Math.min(100, m.used / m.cap * 100)}%;background:${m.used > m.cap ? '#e74c3c' : '#c9a24a'};border-radius:3px"></div></div>` : '';
  const cap = m.cap ? `<br>${esc(c.lines[0])}` : '';
  return `<b>${esc(name)}</b>${c.rpmText ? ' · ' + c.rpmText : ''}${c.status ? `<br><span style="color:${c.color}">${esc(c.status)}</span>` : ''}${cap}${bar}` + c.lines.slice(m.cap ? 1 : 0).map(l => '<br>' + esc(l)).join('');
}
