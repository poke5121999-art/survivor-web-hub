// Compact HUD shaped after bloxd.io (the default; ?hud=old gives the previous HUD and everything here is inert).
// One bottom block: hotbar (slot 34 px, 44 on touch) with ONE hp bar (number "hp/max") glued on the right half of its top edge and
// hunger as a slim bar on the left half (it needs no number and keeps the block one row); the level ring carries the xp and the skill
// bar sits beside the hotbar. Phone landscape: the hp bar stands left of the hotbar instead, so the block stays one hotbar tall.
// Right column: 128 px minimap with the place label inside its rim, clock + wallet on one line, quest chip that folds after 10 s.
// Chat and toasts sit top-left on translucent dark boxes. Menus (bag, crafting book, quests, skills, settings, pause, death, character
// screen) get one sans font, a navy panel, white text, a minimum font (14 px, 15 touch) and row height (40 px, 48 touch).
// No timers per frame: layout runs on resize / ResizeObserver, the chip and the skill bar use one-shot timeouts, the menu pass runs
// once per DOM change inside a menu root. The saved minimapSize is never rewritten: hcMini() is a runtime override.
import { UI } from './ui-scale.js?v=20261223a';
const $ = s => document.querySelector(s);
export const HC = typeof location !== 'undefined' && new URLSearchParams(location.search).get('hud') !== 'old';   // bloxd-size compact HUD is the default; ?hud=old keeps the previous one
const SLOT = 52, SLOT_TOUCH = 44, SK = 44, SK_TOUCH = 38, MINI = 128, MINI_PORTRAIT = 104, EDGE = 4, M = 8, CHIP_MS = 10000, COMBAT_MS = 8000;
const FM = 'calc(var(--fm) / var(--hc))';   // right-column text px that stays >= 12 (13 touch) after its zoom by --hc
const FB = 'var(--fm)';                      // bottom block text: not scaled by --hc
const OUT = '-1px 0 #000, 1px 0 #000, 0 -1px #000, 0 1px #000, 0 0 3px #000';
const BG = 'rgba(14,19,34,.74)', SLOTBG = '#3a4a79', SEL = '#697cb1', PANEL = '#2d3959', HPRED = '#d9381e', BTN = '#267ff3', LINE = 'rgba(255,255,255,.22)';   // bloxd-like dark navy box
const MENU_ROOTS = '.screen, #svinv, #quests, #cs, #svdead, #svtip, #sktip, #qdlg, #npcsay, #map .help, #chat';
const CSS = `
html.hc { --fm: 12px; --hc: 1; --hcs: ${SLOT}px; --hcks: ${SK}px; --hcm: ${MINI}px; --hcw: 0px; }
html.hc.hct { --fm: 13px; --hcs: ${SLOT_TOUCH}px; --hcks: ${SK_TOUCH}px; }
html.hc #hotname, html.hc #hint, html.hc #mini, html.hc #minilabel, html.hc #qtrack, html.hc #vkclock, html.hc #sv .wallet { zoom: calc(var(--ui, 1) * var(--hc)); }
/* crosshair: 8 px plus, 2 px arms */
html.hc #cross { width: 8px; height: 8px; }
html.hc #cross::before, html.hc #cross::after { box-shadow: none; filter: drop-shadow(0 0 1px #000); background: rgba(255,255,255,.92); }
html.hc #cross::before { left: 3px; top: 0; width: 2px; height: 8px; } html.hc #cross::after { top: 3px; left: 0; height: 2px; width: 8px; }
/* hotbar: translucent dark, selected slot outlined white */
html.hc #hotbar { gap: 3px; padding: 2px; border-radius: 4px; border: 0; background: ${BG}; }
html.hc.hcp #hotbar { flex-wrap: wrap; width: calc(5 * var(--hcs) + 4 * 3px + 4px); }
html.hc #hotbar .s { width: var(--hcs); height: var(--hcs); border-radius: 4px; border: 1px solid rgba(255,255,255,.12); box-sizing: border-box; background: ${SLOTBG}cc; }
html.hc #hotbar .s img { width: calc(var(--hcs) - 8px); height: calc(var(--hcs) - 8px); }
html.hc #hotbar .s i { font: 700 ${FB} var(--f); color: #fff; text-shadow: ${OUT}; left: 2px; top: 0; }
html.hc #hotbar .s b { font-size: ${FB} !important; text-shadow: ${OUT} !important; }
html.hc #hotbar .s.on { border-color: ${SEL}; box-shadow: 0 0 0 2px #fff; background: ${SLOTBG}; z-index: 1; }
/* hp: one bar with "hp/max", hunger: slim bar on the other half of the same row */
html.hc #sv .bars { left: 50%; bottom: 46px; gap: 8px; align-items: flex-end; }
html.hc #sv .bar { border-radius: 3px; position: relative; box-shadow: 0 0 0 1px rgba(255,255,255,.2); background: rgba(14,19,34,.8); }
html.hc #sv .bar.hp { order: 2; flex: 0 0 calc(50% - 4px); height: 14px; width: auto; }
html.hc #sv .bar.fd, html.hc #sv .bar.air { order: 1; flex: 1 1 0; height: 5px; width: auto; }
html.hc #sv .bar.hp i { background: ${HPRED}; } html.hc #sv .bar.hp { border-radius: 6px; }
html.hc #sv .bar.hp::after { content: attr(data-v); position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 700 ${FB}/1 var(--f); color: #fff; text-shadow: ${OUT}; }
/* level ring carries the xp, skill bar sits beside the hotbar */
html.hc #skxp { display: none; }
html.hc #skhud { gap: 5px; align-items: flex-end; font-size: ${FB}; }
html.hc #skhud .lv { width: 38px; height: 38px; border: 0; background: conic-gradient(var(--c, #d9b25a) calc(var(--xp, 0) * 1%), #26304c 0); box-shadow: none; }
html.hc #skhud .lv::before { content: ''; position: absolute; inset: 4px; border-radius: 50%; background: #121a2e; }
html.hc #skhud .lv b { position: relative; font: 700 15px var(--f); color: #fff; }
html.hc #skhud .lv small { display: none; }
html.hc #skhud .mid { position: relative; }
html.hc #skhud.hcq .mid { display: none; }
html.hc #skhud .res { position: absolute; left: 3px; right: 3px; top: -5px; height: 4px; }
html.hc #skhud .khi { position: absolute; left: 0; right: 0; top: -17px; height: 8px; }
html.hc #skhud .row { gap: 3px; padding: 2px; border-radius: 4px; background: ${BG}; border: 0; box-shadow: none; }
html.hc .sk { width: var(--hcks); height: var(--hcks); border-radius: 3px; border-color: rgba(255,255,255,.12); }
html.hc .sk .ring { border-radius: 3px; }
html.hc .sk em { font: 700 ${FB} var(--f, system-ui); text-shadow: ${OUT}; }
/* top-right column: dark navy boxes, 4 px corners */
html.hc #mini { top: 8px; right: 8px; border-radius: 4px; border: 1px solid ${LINE}; box-shadow: none; background: #0e1322; }
html.hc #minilabel { top: calc(var(--hcm) - 14px) !important; right: calc(8px + var(--hcm) / 2) !important; width: auto !important; transform: translateX(50%); max-width: calc(var(--hcm) - 12px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font: 600 ${FM} var(--f); padding: 1px 8px; border-radius: 3px; background: rgba(14,19,34,.8); text-shadow: none; color: #fff; }
html.hc #minilabel:empty { display: none; }
html.hc #vkclock, html.hc #sv .wallet { top: calc(var(--hcm) + 12px) !important; height: 24px; box-sizing: border-box; display: flex; align-items: center; padding: 0 8px; font: 600 ${FM} var(--f); background: ${BG}; border: 1px solid ${LINE}; margin: 0; white-space: nowrap; color: #fff; }
html.hc #vkclock { right: 8px !important; width: auto !important; border-radius: 0 4px 4px 0; gap: 5px; }
html.hc #vkclock .ic { font-size: ${FM}; width: auto; } html.hc #vkclock .tm { font-size: calc(var(--fm) * 1.15 / var(--hc)); } html.hc #vkclock .dy { flex: none; font-size: ${FM}; }
html.hc #sv .wallet { right: calc(8px + var(--hcw)) !important; border-radius: 4px 0 0 4px; border-right: 0; color: #ffe08a; }
html.hc #qtrack { top: calc(var(--hcm) + 12px + 24px + 4px) !important; right: 8px !important; width: 200px; padding: 3px 8px; font-size: ${FM}; pointer-events: auto; cursor: pointer; box-sizing: border-box; background: ${BG}; border: 1px solid ${LINE}; border-radius: 4px; color: #fff; }
html.hc #qtrack b { font-size: calc(var(--fm) * 1.08 / var(--hc)); margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #ffb454; }
html.hc #qtrack .d { font-size: ${FM}; }
html.hc #qtrack:not(.ex) .s, html.hc #qtrack:not(.ex) .d { display: none; }
html.hc #qtrack.ex { width: 236px; } html.hc #qtrack.ex b { white-space: normal; }
/* loose labels and the top-left feed on translucent dark boxes (white on rgba(14,19,34,.74) >= 4.5:1 over any sky) */
html.hc #hotname, html.hc #hint { padding: 2px 8px; border-radius: 3px; background: ${BG}; text-shadow: none; white-space: nowrap; color: #fff; }
html.hc #hotname { font-size: calc(var(--fm) * 1.15 / var(--hc)); transition: opacity .4s; } html.hc #hotname:empty, html.hc #hint:empty { display: none; }
html.hc #hint { font-size: ${FM}; }
html.hc #toast { left: 8px; top: 40px; transform: none; text-align: left; font: 600 14px var(--f); color: #fff; text-shadow: none; background: ${BG}; padding: 5px 10px; border-radius: 4px; max-width: 340px; }
html.hc #toast:empty { display: none; }
html.hc #toast small { font: 13px var(--f); color: #dfe6f5; margin-top: 2px; }
html.hc #chat { left: 8px !important; top: 104px !important; bottom: auto !important; width: 340px !important; font-size: 14px !important; }
html.hc #chat .log { background: ${BG}; padding: 4px 8px; border-radius: 4px; text-shadow: none !important; } html.hc #chat .log:empty { display: none; }
/* menus: one sans font, navy panel, white text, clear active tab, rows >= 40 px (48 touch) */
html.hc :is(${MENU_ROOTS}), html.hc :is(${MENU_ROOTS}) * { font-family: var(--f) !important; }
html.hc .panel, html.hc #svinv .panel, html.hc #quests .panel, html.hc #skills .panel { background: ${PANEL} !important; border: 1px solid ${SEL} !important; border-radius: 8px !important; box-shadow: 0 10px 40px rgba(0,0,0,.5) !important; color: #fff; }
html.hc #qtrack, html.hc #qtrack *, html.hc #toast, html.hc #toast *, html.hc #vkclock, html.hc #vkclock *, html.hc #minilabel, html.hc #hotname, html.hc #hint { font-family: var(--f) !important; }
@media (orientation: landscape) { html.hc .panel { max-height: calc(70vh / var(--ui, 1)) !important; max-width: calc(70vw / var(--ui, 1)) !important; } html.hc #svinv .panel { max-height: calc(70vh / var(--ui, 1)) !important; max-width: calc(70vw / var(--ui, 1)) !important; } html.hc #quests .panel { width: calc(70vw / var(--ui, 1)) !important; } html.hc #skills .panel { width: min(1100px, calc(92vw / var(--ui, 1))) !important; max-width: none !important; max-height: calc(86vh / var(--ui, 1)) !important; }   /* the skill tree is a dense full-width tool: exempt from the 70 % cap */ html.hc #quests .panel { height: calc(70vh / var(--ui, 1)); } }
html.hc .screen { background: rgba(6,9,18,.78); } html.hc .screen.see { background: rgba(6,9,18,.5); }
html.hc .panel h1 { font-size: 34px; color: #fff; text-shadow: none; } html.hc .panel h2, html.hc #svinv h3 { color: #ffb454; letter-spacing: .06em; }
html.hc :is(.panel, #svinv, #quests) button, html.hc #svdead button, html.hc :is(.panel, #svinv, #quests) .bkb, html.hc .qz .tab, html.hc .bkr { min-height: 40px; box-sizing: border-box; }
html.hc .panel button, html.hc #svdead button { background: ${BTN}; border: 1px solid #5aa0ff; color: #fff; border-radius: 8px; } html.hc .panel button.ghost { background: ${SLOTBG}; border-color: ${SEL}; }
html.hc .panel button:hover, html.hc #svdead button:hover { background: #3a8fff; filter: none; }
html.hc :is(#svinv .bkb, .qz .tab, .tabs button, button.tab, .bkr) { background: ${SLOTBG}; border: 1px solid ${SEL}; color: #fff; }
html.hc :is(#svinv .bkb.on, .qz .tab.on, .tabs .on, button.tab.on, .bkr.on, .sel, [aria-selected=true]) { background: #ffb454 !important; color: #121212 !important; border-color: #ffb454 !important; }
html.hc #svinv .sl { width: 44px; height: 44px; background: ${SLOTBG}; border-color: rgba(255,255,255,.2); border-radius: 7px; } html.hc #svinv .sl em { color: #fff; } html.hc #svinv .sl:hover { border-color: #fff; }
html.hc.hct #svinv .sl, html.hc.hct .bkr { width: 48px; height: 48px; } html.hc.hct .bkr { width: auto; min-height: 48px; }
html.hc.hct :is(.panel, #svinv, #quests) button, html.hc.hct :is(#svinv .bkb, .qz .tab) { min-height: 48px; }
html.hc #hotbar { gap: 7px; } html.hc #sv .bar.hp { flex: 0 0 174px; height: 34px; } html.hc #sv .bar.hp::after { font-size: 17px; } html.hc #sv .bar.hp::before { content: '\u2665'; position: absolute; left: 8px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 17px; color: #fff; z-index: 1; }
html.hc #svinv .sl { width: 52px; height: 52px; } html.hc #svinv .sl img { width: 42px; height: 42px; }
@media (orientation: landscape) { html.hc .panel, html.hc #svinv .panel { max-width: calc(71.4vw / var(--ui, 1)) !important; max-height: calc(72.6vh / var(--ui, 1)) !important; } }
html.hc #svdead { background: rgba(40,8,10,.82); } html.hc #svdead h1 { font-size: 36px; font-weight: 700; }
html.hc #svtip, html.hc #sktip { background: rgba(14,19,34,.96); border: 1px solid #3d4b78; border-radius: 4px; color: #fff; }
html.hc input[type=text], html.hc select { background: #0e1322; border-color: #3d4b78; color: #fff; font-size: 15px; min-height: 40px; }
html.hc #map .help { background: ${BG}; color: #fff; font-size: 14px; }
`;
const S = { z: 1, mini: MINI, chipT: 0, chipEl: null, combatT: 0, hurt: 0, lastHp: -1, cb: null, st: null, mo: null, mq: 0, zoomOf: null };
const hcOf = () => (innerHeight <= 600 && innerHeight <= innerWidth ? 0.8 : 1);   // the right column only: the bottom block keeps its slot size
function classes() {
  const el = document.documentElement, pt = innerHeight > innerWidth, coarse = matchMedia('(pointer: coarse)').matches;
  el.classList.toggle('hcp', pt); el.classList.toggle('hct', coarse); el.classList.toggle('hcl', coarse && !pt && innerHeight <= 600); el.style.setProperty('--hc', String(hcOf()));
  const m = pt ? MINI_PORTRAIT : MINI; el.style.setProperty('--hcm', m + 'px'); return m;
}
// runtime override of the minimap size: compact never writes it into the saved settings (settings.minimapSize stays what the player chose)
export function hcMini(settings) { return HC ? S.mini : ((settings && settings.minimapSize) || 180); }
export function initCompact(settings, onChange) {
  if (!HC) return;
  const el = document.documentElement; el.classList.add('hc');
  const st = document.createElement('style'); st.id = 'hccss'; st.textContent = CSS; document.head.appendChild(st);
  S.mini = classes();
  addEventListener('resize', () => { const m = classes(); if (m !== S.mini) { S.mini = m; if (onChange) onChange(); } });
  // U folds/unfolds the quest chip. It is not a bound action (settings.js ACTIONS has no KeyU); skip it if the player bound KeyU, while a menu is open or while typing
  addEventListener('keydown', e => {
    if (e.code !== 'KeyU' || e.repeat || !S.chipEl || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (window.__game && window.__game.overlay) return;
    if (Object.values(settings.keys || {}).includes('KeyU')) return;
    chipToggle();
  });
  menuWatch();
}
// ---- menu pass: text below the floor grows to it (14 px, 15 touch; slot corner badges 12/13), once per DOM change inside a menu root ----
function menuWatch() {
  if (typeof MutationObserver === 'undefined') return;
  S.mo = new MutationObserver(recs => { for (const r of recs) { const t = r.target.nodeType === 1 ? r.target : r.target.parentElement; if (t && t.closest && t.closest(MENU_ROOTS)) { if (!S.mq) S.mq = requestAnimationFrame(menuPass); return; } } });
  S.mo.observe(document.body, { childList: true, subtree: true });
}
function menuPass() {
  S.mq = 0; const coarse = document.documentElement.classList.contains('hct'), MIN = coarse ? 15 : 14, BADGE = coarse ? 13 : 12;
  for (const root of document.querySelectorAll(MENU_ROOTS)) {
    if (!root.offsetParent && getComputedStyle(root).position !== 'fixed') continue;
    if (getComputedStyle(root).display === 'none') continue;
    let z = 1; for (let n = root; n && n.nodeType === 1; n = n.parentElement) { const v = parseFloat(getComputedStyle(n).zoom); if (v && v !== 1) z *= v; }
    const els = root.querySelectorAll('*'); const pz = new Map();
    for (const e of els) {
      if (e.children.length === 0 ? !e.textContent.trim() : ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      let ez = z; for (let n = e; n && n !== root; n = n.parentElement) { let v = pz.get(n); if (v === undefined) { v = parseFloat(getComputedStyle(n).zoom) || 1; pz.set(n, v); } if (v !== 1) ez *= v; }
      const fs = parseFloat(getComputedStyle(e).fontSize) * ez, want = e.matches('.sl b, .sk em, #hotbar .s i') ? BADGE : MIN;
      if (fs < want - 0.01) e.style.fontSize = (want / ez).toFixed(2) + 'px';
    }
  }
}
// ---- quest chip: full text for 10 s after a change, then one line; click / hover / U expands again ----
function chipFold() { clearTimeout(S.chipT); S.chipT = setTimeout(() => S.chipEl && S.chipEl.classList.remove('ex'), CHIP_MS); }
function chipToggle() { const e = S.chipEl; if (e.classList.toggle('ex')) chipFold(); else clearTimeout(S.chipT); }
export function hcChip(el) {
  if (!HC || !el) return;
  if (S.chipEl !== el) { S.chipEl = el; el.addEventListener('click', chipToggle); el.addEventListener('mouseenter', () => { el.classList.add('ex'); clearTimeout(S.chipT); }); el.addEventListener('mouseleave', chipFold); }
  el.classList.add('ex'); chipFold();
}
// ---- skill bar: shown when a skill is unlocked (class chosen, something on the bar) or for 8 s after combat ----
export function hcCombat() { if (!HC) return; S.cbOn = true; skillBar(); clearTimeout(S.combatT); S.combatT = setTimeout(() => { S.cbOn = false; skillBar(); }, COMBAT_MS); }
export function hcSkills(st) { if (!HC) return; S.st = st; skillBar(); }
function skillBar() { const h = $('#skhud'); if (!h) return; const has = !!(S.st && S.st.id && S.st.bar && S.st.bar.some(Boolean)); h.classList.toggle('hcq', !has && !S.cbOn); }
export function hcXp(st, el) { if (!HC || !el) return; const lv = el.querySelector('.lv'); if (!lv) return; lv.style.setProperty('--xp', st.need ? Math.min(100, 100 * st.xp / st.need).toFixed(1) : 100); lv.title = el.dataset.t || ''; }
export function hcHp(s, bar) { if (!HC || !bar) return; const v = Math.max(0, Math.round(s.hp)) + '/' + (s.maxHp || 100); if (bar.dataset.v !== v) bar.dataset.v = v; if (S.lastHp >= 0 && s.hp < S.lastHp) hcCombat(); S.lastHp = s.hp; }
// ---- layout (replaces hud-layout's stacking when compact) ----
export function layoutCompact(settings) {
  const hb = $('#hotbar'), bars = $('#sv .bars'), sk = $('#skhud'), W = document.documentElement.clientWidth || innerWidth, rt = document.documentElement.classList;
  if (!hb || !hb.offsetWidth) return;
  const Z = UI.s, edge = 20, hcl = rt.contains('hcl'), hw0 = hb.offsetWidth, s = Math.min(Z, (W - 2 * M) / hw0), hw = hw0 * s;
  hb.style.transformOrigin = '50% 100%'; hb.style.transform = `translateX(-50%) scale(${s})`; hb.style.bottom = edge + 'px';
  let top = edge + hb.offsetHeight * s;
  if (bars) {
    if (hcl) {   // phone landscape: hp + hunger stand left of the hotbar, the block stays one hotbar tall
      const bw = 240; bars.style.width = bw + 'px'; bars.style.transformOrigin = '0 100%'; bars.style.transform = `scale(${s})`;
      bars.style.left = Math.max(M, W / 2 - hw / 2 - 8 - bw * s).toFixed(1) + 'px'; bars.style.bottom = (edge + 2) + 'px';
    } else {
      bars.style.width = hw0 + 'px'; bars.style.left = '50%'; bars.style.transformOrigin = '50% 100%'; bars.style.transform = `translateX(-50%) scale(${s})`; bars.style.bottom = (top + 1) + 'px'; top += 1 + bars.offsetHeight * s;
    }
  }
  if (sk && sk.offsetWidth) {
    const sw = sk.offsetWidth, ss = Math.min(Z, (W - 2 * M) / sw), x = W / 2 + hw / 2 + 8, st = sk.style;
    if (x + sw * ss <= W - M) { st.left = x.toFixed(1) + 'px'; st.right = 'auto'; st.bottom = edge + 'px'; st.transformOrigin = '0 100%'; st.transform = `scale(${ss})`; }
    else { st.left = '50%'; st.right = 'auto'; st.bottom = (top + 4) + 'px'; st.transformOrigin = '50% 100%'; st.transform = `translateX(-50%) scale(${ss})`; top += 4 + sk.offsetHeight * ss; }
  }
  for (const id of ['#hotname', '#hint']) { const e = $(id); if (e) e.style.bottom = ((top + 4) / (Z * hcOf())).toFixed(1) + 'px'; }
  const ck = $('#vkclock'); if (ck && ck.offsetWidth) { const w = (ck.getBoundingClientRect().width / (Z * hcOf())).toFixed(1) + 'px'; if (S.cw !== w) { S.cw = w; document.documentElement.style.setProperty('--hcw', w); } }
}
