// Language: Vietnamese is the source; other languages lay an overlay on top, string by string (missing = Vietnamese).
// Loaded before main.js so the first screen is already right. Changes no rule and no save: only display strings.
// Choice: ?lang=, then the player's setting (conquay.lang), then the shell (Steam / system), then the browser.
import { WORDS, setLang } from './data/words.js';
import { PART } from './data/parts.js';
import { RIVAL, BEASTS } from './data/beasts.js';
import words from './data/lang/en/words.js';
import data from './data/lang/en/data.js';
import { HARD, HARD_RE, PC, PC_KEYS } from './data/lang/en/ui.js';

const known = (l) => (l === 'vi' || l === 'en' ? l : null);
function choose() {
  const saved = known(new URLSearchParams(location.search).get('lang')) || known(localStorage.getItem('conquay.lang')); if (saved) return saved;
  const list = window.desktop?.lang ? [window.desktop.lang] : navigator.languages || [navigator.language];
  // anyone who lists Vietnamese at all keeps it (many Vietnamese phones are set to English first)
  return list.some((l) => /^(vi|vietnamese)/i.test(l)) ? 'vi' : 'en';
}
export const LANG = choose();
export function setLanguage(l) { localStorage.setItem('conquay.lang', l); location.reload(); }
// js/ui/pc.js reads this from the window (importing this file again under another URL would run it twice)
window.CQLANG = { lang: LANG, set: setLanguage, pc: LANG === 'en' ? PC : null, keys: LANG === 'en' ? PC_KEYS : null };

if (LANG === 'en') {
  WORDS.en = words; setLang('en'); document.documentElement.lang = 'en';
  const table = { part: PART, rival: RIVAL, beast: BEASTS };
  for (const [key, text] of Object.entries(data)) { const [t, id, field] = key.split('.'); if (table[t][id]) table[t][id][field] = text; }
  swapPage();
  // longer words than the Vietnamese: "Fears" ran into the type triangle beside it
  document.head.append(Object.assign(document.createElement('style'), { textContent: '.ft__tri{margin-right:calc(var(--r,1rem)*2.5)}' }));
}
/** The stopgap for hard-coded text: swap whole phrases as they appear in the page. */
function swapPage() {
  const vi = /[^\x00-\x7f]|^(Thua|Chơi|Xong|Vòng|Con Quay|\d+,\d)$/;
  const tr = (s) => { const k = s.trim(); if (!k || !vi.test(k)) return null; if (Object.hasOwn(HARD, k)) return s.replace(k, HARD[k]); for (const [re, to] of HARD_RE) if (re.test(k)) return s.replace(k, k.replace(re, to)); return null; };
  const node = (n) => {
    if (n.nodeType === 3) { const v = tr(n.data); if (v != null) n.data = v; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    const a = n.getAttribute('aria-label'), v = a && tr(a); if (v) n.setAttribute('aria-label', v);
    for (let c = n.firstChild; c; c = c.nextSibling) node(c);
  };
  new MutationObserver((list) => { for (const m of list) if (m.type === 'characterData') node(m.target); else for (const n of m.addedNodes) node(n); })
    .observe(document.body, { childList: true, characterData: true, subtree: true });
  node(document.body); document.title = 'Spirit Tops';
}
