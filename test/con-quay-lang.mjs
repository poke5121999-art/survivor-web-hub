// node test/con-quay-lang.mjs [--quick]: đổi tiếng thì CHỈ chữ đổi. Chạy cùng một thứ ở từng tiếng rồi so với tiếng gốc:
// hàng của mọi sạp, lựa chọn của mọi chuyện lạ (hình, món phải đưa, giá), con số in trên mọi món mọi bậc, lượt chơi và trận của bot, rồi ba bộ kiểm tra sim, content, pack.
// Cuối cùng quét mã: luật không được đọc nghĩa từ chữ in ra màn (.test/.includes/.match lên text, name...). Chỗ mới phải dùng id.
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), G = path.join(here, '../games/con-quay'), LANGS = ['vi', 'en', ...(fs.existsSync(path.join(G, 'js/data/lang/zh')) ? ['zh'] : [])];
const i0 = process.argv.indexOf('--dump');

if (i0 > 0) {
  const J = '../games/con-quay/js/', [{ PARTS, PART, fillText, val }, { CHARMS, CHARM_IDS, charmText, charmPower }, { ENC }, { Run }, { BEAST_IDS }, { TRAINING, TRAINING_ALL }, say, brief, { playRun }] = await Promise.all([J + 'data/parts.js', J + 'data/combos.js', J + 'data/encounters.js', J + 'run/run.js', J + 'data/beasts.js', J + 'data/training.js', J + 'ui/say.js', J + 'ui/brief.js', '../games/con-quay/tools/bot.mjs'].map((f) => import(f)));
  const out = {}, esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), dot = (s) => s.replace(',', '.');
  /** Số nào điền vào ô nào trong một câu: thứ tự chữ thì mỗi tiếng một khác, cặp ô và số thì phải y nhau. */
  const slots = (s, v) => { const l = [...s.matchAll(/\{(\w+)(?:\*(\d+))?\}/g)]; if (!l.length) return ''; let re = '^', i = 0; for (const m of l) { re += esc(s.slice(i, m.index)) + '(.*?)'; i = m.index + m[0].length; } const got = new RegExp(re + esc(s.slice(i)) + '$', 's').exec(fillText(s, v)); return [...new Set(l.map((m, k) => m[0] + '=' + dot(got[k + 1])))].sort().join(' '); };
  const tagged = (h) => [...h.matchAll(/data-ic="(\w+)"[^>]*><span class="bi__v"><svg.*?<\/svg><b>([^<]*)<\/b>/g)].map((m) => m[1] + dot(m[2])).sort().join(' ');
  for (const p of PARTS) for (let t = 0; t < 4; t++) { out[`số ${p.id} bậc ${t}`] = [slots(p.text || '', val(p, t)), ...(p.perks || []).map((k) => slots(k?.text || '', val(p, t)))].join(' | '); out[`số ngắn ${p.id} bậc ${t}`] = tagged(brief.partFull({ id: p.id, tier: t }, (x) => x)); }
  for (const c of CHARM_IDS) for (const z of [1, 2, 3]) for (let t = 0; t < 4; t++) { const s = CHARMS[c].text; if (!s.includes('{n}')) continue; const [a, b] = s.split('{n}'); out[`bùa ${c} ${z} ${t}`] = dot(charmText(c, z, t).slice(a.length, b.length ? -b.length : undefined)) + ' của ' + charmPower(c, z, t); }
  for (const id of TRAINING_ALL) for (let t = 0; t < 4; t++) out[`bí kíp ${id} ${t}`] = slots(TRAINING[id].text, Object.fromEntries(Object.entries(TRAINING[id].v || {}).map(([k, a]) => [k, a[t]])));
  for (const e of Object.values(ENC)) {
    if (e.pick) out['sạp ' + e.id] = PARTS.filter((p) => e.pick(p)).map((p) => p.id).join(' ');
    if (e.options) for (const d of [2, 5, 9]) for (let s = 0; s < 10; s++) {
      const r = Run.create(e.beast || BEAST_IDS[s % 5], s * 7 + d); r.s.day = r.s.level = d; r.s.gold = 60; if (s % 5 < 4) for (let i = 0; i < d + 2; i++) r.receive(r.rollPart(() => true));
      r.s.training = TRAINING_ALL.slice(s, s + 2).map((x) => x + '@0').slice(0, s % 3); const have = r.all().map(({ it }) => ({ it, name: it.id }));
      out[`chuyện ${e.id} ${d} ${s}`] = e.options(r).map((o) => [o.charm || say.picOf(o), say.raises(o) ? 'nâng' : '', say.lostOf(o, have)?.it.uid ?? '', o.cost ?? '', tagged(say.optBits(o))].join(',')).join(' / ');
    }
  }
  // sổ trận ghi tên địch bằng chữ (foe): chỉ để in, nên bỏ ra khi so
  for (const b of BEAST_IDS) for (let s = 1; s <= 3; s++) { const r = await playRun(b, s * 101); out[`lượt ${b} ${s}`] = createHash('sha1').update(JSON.stringify((r.run || r).s || r, (k, v) => (k === 'foe' && typeof v === 'string' ? '' : v))).digest('hex').slice(0, 12); }
  fs.writeFileSync(process.argv[i0 + 1], JSON.stringify(out)); process.exit(0);
}

const bad = [], tmp = fs.mkdtempSync(path.join(here, '.cq-lang-')), hook = new URL('./con-quay-tongue.mjs', import.meta.url).href;
const go = (L, file, ...args) => { process.env.CQ_LANG = L; return spawnSync(process.execPath, ['--import', hook, file, ...args], { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 28 }); };
try {
  const dump = {}; for (const L of LANGS) { const f = path.join(tmp, L + '.json'), r = go(L, fileURLToPath(import.meta.url), '--dump', f); if (r.status) { console.log(r.stderr.slice(0, 2000)); bad.push(`${L}: không chạy được`); continue; } dump[L] = JSON.parse(fs.readFileSync(f)); }
  const src = dump.vi || {}; for (const L of LANGS.slice(1)) { const l = Object.keys(src).filter((k) => src[k] !== dump[L]?.[k]); console.log(`${L}: ${Object.keys(src).length} kết quả, khác tiếng gốc ${l.length}`); for (const k of l) bad.push(`${L} ${k}: gốc "${src[k]}" khác "${dump[L]?.[k]}"`); }
  if (!process.argv.includes('--quick')) for (const t of ['sim', 'content', 'pack']) { const l = LANGS.map((L) => { const r = go(L, path.join(here, `con-quay-${t}.mjs`)); return { L, code: r.status, tail: r.stdout.trim().split('\n').at(-1), all: r.stdout }; }); for (const x of l) { console.log(`${t} ${x.L}: mã ${x.code}, ${x.tail.slice(0, 200)}`); if (x.code !== l[0].code || x.tail !== l[0].tail) bad.push(`${t}: ${x.L} khác tiếng gốc\n${x.all.slice(0, 3000)}`); } }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// ── Quét mã. Được phép: đọc câu GỐC (raw(o).text trong say.js), cắt chữ để vẽ, và các chỗ kê dưới đây.
const FREE = { 'js/lang.js': 'lớp đè chữ', 'js/data/words.js': 'bảng chữ', 'js/data/terms.js': 'mẫu tìm từ khoá của từng tiếng, chỉ để in lời giải nghĩa', 'js/ui/brief.js': 'tô màu từ khoá trong câu', 'js/ui/widgets.js': 'tô màu từ khoá trong câu' };
const VN = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/, files = (d) => fs.readdirSync(path.join(G, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (/^(lang|vendor)$/.test(e.name) ? [] : files(d + '/' + e.name)) : e.name.endsWith('.js') ? [d + '/' + e.name] : []));
const READ = [/\/((?:[^/\\\n[]|\\.|\[(?:[^\]\\]|\\.)*\])+)\/[a-z]*\.(?:test|exec)\(/g, /\.(?:includes|startsWith|endsWith|indexOf|match|search)\(['"/]([^'"\n]*?)['"/]/g, /\b(?:text|name|title|why|trickText|passiveText)\s*[!=]==?\s*'([^']*)'/g, /\b(?:text|title|why|trickText|passiveText|ultText)\??\.(?:includes|match|startsWith|endsWith|indexOf|search)\(()/g];
let sites = 0; for (const f of files('js')) { if (FREE[f]) continue; fs.readFileSync(path.join(G, f), 'utf8').split('\n').forEach((line, i) => {
  if (/^\s*(\/\/|\/?\*)/.test(line) || (f === 'js/ui/say.js' && /raw\(|^  (const one|else if|const up|const luck|if \(l\.join|const all)/.test(line))) return;
  for (const re of READ) for (const m of line.matchAll(re)) { if (m[1] && !VN.test(m[1])) continue; if (m[1] === '' && re !== READ[3]) continue; sites++; bad.push(`${f}:${i + 1} đọc nghĩa từ chữ: ${m[0].slice(0, 90)}`); }
}); }
console.log(`quét mã: ${sites} chỗ đọc nghĩa từ chữ in ra màn`);
console.log(bad.length ? 'HỎNG ' + bad.length + '\n' + bad.slice(0, 40).join('\n') : 'ĐẠT: đổi tiếng chỉ đổi chữ'); process.exit(bad.length ? 1 : 0);
