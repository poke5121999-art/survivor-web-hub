// Language: Vietnamese is the source. English is laid on top of it string by string, Chinese on top of the English: a text missing in Chinese shows the English, never the Vietnamese.
// Loaded before main.js so the first screen is already right. Changes no rule and no save: only display strings.
// English is the default whatever the browser, Steam or the system says; only the player's own choice (Settings, conquay.lang) changes it.
// Offered: LANGS. Vietnamese is no longer offered and an old saved 'vi' is ignored; ?lang=vi still shows the source, for tests and translators.
import { WORDS, setLang } from './data/words.js';
import { PART } from './data/parts.js';
import { RIVAL, BEASTS } from './data/beasts.js';
import words from './data/lang/en/words.js';
import data from './data/lang/en/data.js';
import road from './data/lang/en/road.js';
import story from './data/lang/en/story.js';
import bosses from './data/lang/en/bosses.js';
import packs from './data/lang/en/index.js';
import answers from './data/lang/en/answers.js';
import { TAB } from './data/lang/tables.js';
import { TOKENS } from './ui/brief.js'; // read while the data is still Vietnamese: it looks words up by their Vietnamese name
import * as EN from './data/lang/en/ui.js';
import zhWords, { road as zhRoad } from './data/lang/zh/words.js';
import zhTables from './data/lang/zh/tables.js';
import zhSubs from './data/lang/zh/subs.js';
import * as ZH from './data/lang/zh/ui.js';

/** What the chooser in Settings shows, in this order, each in its own language. */
export const LANGS = [['en', 'English'], ['zh', '简体中文']];
const known = (l) => (LANGS.some(([k]) => k === l) ? l : null), asked = new URLSearchParams(location.search).get('lang');
function saved() { try { return known(localStorage.getItem('conquay.lang')); } catch { return null; } }
/** The language the player reads. */
export const LANG = asked === 'vi' ? 'vi' : known(asked) || saved() || 'en';
/** Settings calls this: keeps the choice and reloads. Returns false for a language that is not offered. */
export function setLanguage(l) { if (!known(l)) return false; localStorage.setItem('conquay.lang', l); const u = new URL(location.href); u.searchParams.delete('lang'); if (u.href === location.href) location.reload(); else location.replace(u.href); return true; }
/** Chinese first, then English. */
const zh = LANG === 'zh', UI = { HARD: zh ? { ...EN.HARD, ...ZH.HARD } : EN.HARD, HARD_RE: zh ? [...ZH.HARD_RE, ...EN.HARD_RE] : EN.HARD_RE, ICONS: zh ? { ...EN.ICONS, ...ZH.ICONS } : EN.ICONS, TERM_RE: zh ? EN.TERM_RE.map((re, i) => new RegExp(`${ZH.TERM_RE[i].source}|${re.source}`, re.flags)) : EN.TERM_RE, PC: zh ? { ...EN.PC, ...ZH.PC } : EN.PC, KEYS: zh ? ZH.PC_KEYS : EN.PC_KEYS };
// The screens read this from the window (importing this file again under another URL would run it twice).
// over: texts that win over the English tables a screen imports itself (js/ui/road.js); sub(id): a spoken line as subtitle, or undefined for the English one.
window.CQLANG = { lang: LANG, list: LANGS, set: setLanguage, pc: LANG !== 'vi' ? UI.PC : null, keys: LANG !== 'vi' ? UI.KEYS : null, over: zh ? { ...bosses, ...zhRoad } : bosses, sub: (id) => (zh ? zhSubs[id] : undefined) };

const VI = /[^\x00-\x7f]|^(Thua|Chơi|Xong|Vòng|Con Quay|\d+,\d)$/, COMMA = /\d,\d(?!\d\d)/, POINT = /(\d),(\d)(?!\d\d)/g; // the game prints 2,5; English reads 2.5
if (LANG !== 'vi') {
  WORDS.en = { ...words, ...road, ...story, ...bosses }; setLang('en'); document.documentElement.lang = 'en';
  if (zh) { WORDS.zh = { ...WORDS.en, ...zhRoad, ...zhWords }; setLang('zh'); document.documentElement.lang = 'zh-Hans'; document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../css/zh.css' + new URL(import.meta.url).search, import.meta.url).href })); }
  const table = { part: PART, rival: RIVAL, beast: BEASTS };
  for (const [key, text] of Object.entries(data)) { const [t, id, field] = key.split('.'); if (table[t][id]) table[t][id][field] = text; }
  for (const pack of zh ? [...packs, zhTables] : packs) for (const [name, texts] of Object.entries(pack)) for (const [key, text] of Object.entries(texts)) lay(TAB[name] || table[name], key.split('.'), text);
  relook(); speak();
  swapPage();
  // longer words than the Vietnamese: "Fears" ran into the type triangle beside it
  document.head.append(Object.assign(document.createElement('style'), { textContent: '.ft__tri{margin-right:calc(var(--r,1rem)*2.5)}' }));
}
/** One text into a data table: keys are the ids and fields tools/lang.mjs prints. A key that is gone is skipped. */
function lay(o, path, text) {
  const step = (x, k) => (x == null ? x : Array.isArray(x) ? x.find((y) => y?.id === k) ?? x[k] : x[k] ?? Object.values(x).find((y) => y?.id === k));
  for (const k of path.slice(0, -1)) o = step(o, k); const k = path.at(-1); if (o && typeof o[k] === 'string') o[k] = text;
}
/** Words that are looked for inside a sentence, and the names under the little pictures. */
function relook() {
  TAB['terms.TERMS'].forEach((t, i) => { t[0] = UI.TERM_RE[i]; });
  for (const [k, [name, say]] of Object.entries(UI.ICONS)) if (TOKENS[k]) { TOKENS[k][2] = name; TOKENS[k][3] = say; }
}
/** Answers of the old events are made by functions: put each finished sentence into English on its way out. The source sentence goes along in `src`: js/ui/say.js finds pictures and short forms by it. */
function speak() {
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), list = [...answers].sort(([a], [b]) => a.split('{}').length - b.split('{}').length || b.length - a.length).map(([a, b]) => [new RegExp(`^${a.split('{}').map(esc).join('(.+?)')}$`), b]);
  const el = { Lửa: 'Fire', Sét: 'Thunder', Gió: 'Wind', Đất: 'Earth', Ám: 'Shadow', Độc: 'Poison', Thép: 'Steel' };
  const say = (t) => { for (const [re, b] of list) { const m = re.exec(t); if (m) { let i = 0; return b.replace(/\{\}/g, () => { const x = m[++i]; return el[x] || x; }); } } return t; };
  for (const e of Object.values(TAB['encounters.ENC'])) if (e.options && !e.options.said) { const get = e.options; e.options = (r) => get(r).map((o) => ({ ...o, src: { name: o.name, text: o.text }, name: say(o.name), text: say(o.text) })); e.options.said = 1; }
}
/** The stopgap for hard-coded text: one whole phrase, or null when it is not one of ours. */
export function swap(s) { const k = s.trim(); if (!k || !(VI.test(k) || COMMA.test(k))) return null; if (Object.hasOwn(UI.HARD, k)) return s.replace(k, () => UI.HARD[k]); for (const [re, to] of UI.HARD_RE) if (re.test(k)) return s.replace(k, () => k.replace(re, to)); return COMMA.test(k) ? s.replace(POINT, '$1.$2') : null; }
/** Swaps whole phrases as they appear in the page. */
function swapPage() {
  const node = (n) => {
    if (n.nodeType === 3) { const v = swap(n.data); if (v != null) n.data = v; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    const a = n.getAttribute('aria-label'), v = a && swap(a); if (v) n.setAttribute('aria-label', v);
    for (let c = n.firstChild; c; c = c.nextSibling) node(c);
  };
  new MutationObserver((list) => { for (const m of list) if (m.type === 'characterData') node(m.target); else for (const n of m.addedNodes) node(n); })
    .observe(document.body, { childList: true, characterData: true, subtree: true });
  node(document.body); document.title = zh ? '神兽陀螺' : 'Spirit Tops';
}
