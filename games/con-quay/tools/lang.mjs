// node tools/lang.mjs [en] [--stamp] [--sheet out.tsv] [--hard out.tsv] [--list]
// Every player-visible string with its key; which are missing or stale in js/data/lang/<lang>/; placeholders and length.
//   words.js          key = its own key            tables     part.<id>.<field>, rival.<id>.<field>, beast.<id>.<field>
//   other data tables <file>.<export>.<id>.<field>  hard-coded ui/main/run/html: file:line (not translatable by key yet)
// --stamp records the hash of today's Vietnamese for every translated key (js/data/lang/<lang>/_source.json);
// a later change of the source then shows as stale. Run --stamp right after translating or re-checking.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), lang = args[0] && !args[0].startsWith('--') ? args[0] : 'en';
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1] || true; };
const load = (p) => import(pathToFileURL(path.join(root, p)).href);
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const VN = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵÀÁẢÃẠÈÉẺẼẸÌÍỈĨỊÒÓỎÕỌÙÚỦŨỤỲÝỶỸỴ]/;
const FIELDS = new Set(['name', 'title', 'text', 'trickName', 'trickText', 'passiveName', 'passiveText', 'ultName', 'ultText', 'play', 'label', 'desc', 'say']);

const source = new Map(), seen = new Set(); // key -> Vietnamese
const add = (k, s) => { if (typeof s === 'string' && s && !source.has(k)) source.set(k, s); };
function walk(v, key, field) {
  if (typeof v === 'string') { if (VN.test(v) || FIELDS.has(field)) add(key, v); return; }
  if (!v || typeof v !== 'object' || seen.has(v)) return; seen.add(v);
  for (const [k, x] of Object.entries(v)) walk(x, `${key}.${x && typeof x === 'object' && x.id ? x.id : k}`, Array.isArray(v) ? field : k);
}
const { WORDS } = await load('js/data/words.js'); for (const [k, s] of Object.entries(WORDS.vi)) add(k, s);
const table = (name, rows) => { for (const [id, row] of rows) { seen.add(row); for (const [f, s] of Object.entries(row)) if (FIELDS.has(f)) add(`${name}.${id}.${f}`, s); } };
const { PART } = await load('js/data/parts.js'), { BEASTS, RIVAL } = await load('js/data/beasts.js');
table('part', Object.entries(PART)); table('rival', Object.entries(RIVAL)); table('beast', Object.entries(BEASTS));
const files = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'lang' ? [] : files(`${d}/${e.name}`)) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
const failed = [];
for (const f of files('js/data')) {
  if (f.endsWith('/words.js')) continue;
  try { for (const [name, v] of Object.entries(await load(f))) walk(v, `${f.slice(8, -3)}.${name}`); } catch (e) { failed.push(f + ': ' + e.message.split('\n')[0]); }
}

// Text still written inside code: string literals (comments skipped) holding Vietnamese letters.
function literals(src) {
  const out = []; let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; } else if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; }
    else if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2), end = j < 0 ? src.length : j + 2; line += src.slice(i, end).split('\n').length - 1; i = end; }
    else if (c === "'" || c === '"' || c === '`') { let j = i + 1; while (j < src.length && src[j] !== c && (c === '`' || src[j] !== '\n')) j += src[j] === '\\' ? 2 : 1; out.push([line, src.slice(i + 1, j)]); line += src.slice(i, j).split('\n').length - 1; i = j + 1; }
    else i++;
  }
  return out;
}
const hard = [];
for (const f of [...files('js/ui'), ...files('js/run'), 'js/main.js', 'index.html']) {
  if (/ui\/(pc|pad)\.js$/.test(f)) continue; // their text has its own table (data/lang/<l>/ui.js)
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  const list = f.endsWith('.html') ? src.split('\n').flatMap((l, i) => (/<script/.test(l) ? [] : [[i + 1, l]])) : literals(src);
  for (const [line, s] of list) for (const bit of s.split(/<[^>]*>|\$\{[^}]*\}|[<>]|="|"/)) if (VN.test(bit)) hard.push([f, line, bit.trim()]);
}

const dir = `js/data/lang/${lang}`, mod = async (n) => (fs.existsSync(path.join(root, dir, n)) ? load(`${dir}/${n}`) : {});
const done = { ...(await mod('words.js')).default, ...(await mod('data.js')).default }, ui = await mod('ui.js');
const stampFile = path.join(root, dir, '_source.json'), stamp = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
const missing = [], stale = [], extra = Object.keys(done).filter((k) => !source.has(k)), holes = [], long = [];
const marks = (s) => (s.match(/\{[^}]*\}|<\/?[a-z]+[^>]*>/gi) || []).sort().join(' ');
for (const [k, vi] of source) {
  const en = done[k]; if (en == null) { missing.push(k); continue; }
  if (stamp[k] && stamp[k] !== hash(vi)) stale.push(k);
  if (marks(vi) !== marks(en)) holes.push(`${k}: vi [${marks(vi)}] ${lang} [${marks(en)}]`);
  // Longer than the Vietnamese by a third and past a button's room: look at it on screen (desktop/pctest.mjs english).
  const n = en.replace(/\{[^}]*\}/g, '00').length, m = vi.replace(/\{[^}]*\}/g, '00').length;
  if (!/\.(text|trickText|passiveText|ultText|play)$/.test(k) && n > 12 && n > m * 1.3) long.push(`${k}: ${m} -> ${n}  ${en}`);
}
if (opt('--stamp')) { fs.writeFileSync(stampFile, JSON.stringify(Object.fromEntries(Object.keys(done).filter((k) => source.has(k)).sort().map((k) => [k, hash(source.get(k))])), null, 1) + '\n'); stale.length = 0; }
const tsv = (rows) => rows.map((r) => r.map((c) => String(c).replace(/[\t\n]+/g, ' ')).join('\t')).join('\n') + '\n';
if (opt('--sheet')) fs.writeFileSync(opt('--sheet'), tsv([['key', 'vi', lang], ...missing.map((k) => [k, source.get(k), ''])]));
if (opt('--hard')) fs.writeFileSync(opt('--hard'), tsv([['file', 'line', 'vi', 'in the stopgap table'], ...hard.map(([f, l, s]) => [f, l, s, ui.HARD && Object.hasOwn(ui.HARD, s) ? 'yes' : ''])]));
const groups = {}; for (const k of source.keys()) { const g = /^(part|rival|beast)\./.exec(k)?.[1] || (k.includes('.') && !/^(bg|gr|sv|rv|nick):/.test(k) ? 'other data' : 'words'); (groups[g] ||= [0, 0])[0]++; if (done[k] != null) groups[g][1]++; }
console.log(`language ${lang}`); for (const [g, [all, n]] of Object.entries(groups)) console.log(`  ${g}: ${n}/${all} translated`);
console.log(`  hard-coded in code: ${hard.length} pieces in ${new Set(hard.map((h) => h[0])).size} files`);
for (const [t, l] of [['STALE', stale], ['PLACEHOLDERS DIFFER', holes], ['UNKNOWN KEYS', extra], ['CHECK LENGTH', long], ['COULD NOT LOAD', failed]]) if (l.length) console.log(`${t} (${l.length})\n  ` + l.slice(0, 40).join('\n  '));
const coreMissing = missing.filter((k) => Object.hasOwn(WORDS.vi, k));
console.log(`missing: ${missing.length} (${coreMissing.length} in words.js)` + (coreMissing.length ? ': ' + coreMissing.join(' ') : ''));
if (opt('--list')) for (const [k, s] of source) console.log(`${k}\t${s}\t${done[k] ?? ''}`);
process.exit(holes.length || extra.length ? 1 : 0);
