// HUD layout (acceptance M5 #8): the bottom pieces (hotbar, hp/hunger/air bars, skill bar with the CẤP ring) used to be placed
// independently and the skill bar covered hotbar slots 8-9 at 1280x720. Now one function stacks them: the hotbar sits on the
// bottom edge, the bars on top of it and the skill bar either at the right of the hotbar (when there is room) or on top of the
// bars; each is scaled down (never up) to fit the window width, so a 390 px phone portrait works too. The wallet sits beside the
// minimap, not on it. Runs on resize and whenever one of the boxes changes size (ResizeObserver): no timers, no per-frame work.
// M6 (R-14): the pieces grow with the UI factor (ui-scale.js) and still shrink to fit the width; #hotname/#hint are zoomed
// by --ui, so their bottom offset is given in their own (zoomed) pixels.
import { UI } from './ui-scale.js?v=20261223a';
import { HC, layoutCompact } from './hud-compact.js?v=20261223a';   // ?hud=compact prototype
const $ = s => document.querySelector(s);
const EDGE = 14, GAP = 6, M = 8, COLUMN = ['#mini', '#minilabel', '#qtrack', '#vkclock'];
export function layoutHud(settings) {
  if (HC) return layoutCompact(settings);
  const hb = $('#hotbar'), bars = $('#sv .bars'), sk = $('#skhud'), W = document.documentElement.clientWidth || innerWidth;
  if (!hb || !hb.offsetWidth) return;
  const fit = w => Math.min(UI.s, (W - 2 * M) / w);
  const hw = hb.offsetWidth, hh = hb.offsetHeight, sh = fit(hw);
  hb.style.transformOrigin = '50% 100%'; hb.style.transform = `translateX(-50%) scale(${sh})`; hb.style.bottom = EDGE + 'px';
  let top = EDGE + hh * sh;
  if (bars && bars.offsetWidth) { const s = fit(bars.offsetWidth); bars.style.transformOrigin = '50% 100%'; bars.style.transform = `translateX(-50%) scale(${s})`; bars.style.bottom = (top + 4) + 'px'; top += 4 + bars.offsetHeight * s; }
  if (sk && sk.offsetWidth) {
    const sw = sk.offsetWidth, s = fit(sw), room = W - (W / 2 + hw * sh / 2) - EDGE - M;   // free width to the right of the hotbar
    const st = sk.style;
    const sr = Math.min(s, room / sw);   // at the right of the hotbar it may give up a little of the UI factor (not below 1) rather than stack
    if (sr >= Math.min(s, Math.max(1, UI.s * 0.8))) { st.left = 'auto'; st.right = EDGE + 'px'; st.bottom = EDGE + 'px'; st.transformOrigin = '100% 100%'; st.transform = `scale(${sr})`; }
    else {
      // stacked over the bars: on a short landscape phone (919x423) it reaches up beside the right column (minimap, quest
      // tracker, clock), so it slides left until it clears the column
      let cx = W / 2; const half = sw * s / 2, H = document.documentElement.clientHeight || innerHeight, skTop = H - (top + GAP + sk.offsetHeight * s);
      let colL = W, colB = 0; for (const id of COLUMN) { const e = $(id); if (!e || e.classList.contains('hidden') || !e.offsetWidth) continue; const r = e.getBoundingClientRect(); colL = Math.min(colL, r.left); colB = Math.max(colB, r.bottom); }
      if (skTop < colB && cx + half > colL - GAP) cx = Math.max(M + half, colL - GAP - half);
      st.left = cx.toFixed(1) + 'px'; st.right = 'auto'; st.bottom = (top + GAP) + 'px'; st.transformOrigin = '50% 100%'; st.transform = `translateX(-50%) scale(${s})`; top += GAP + sk.offsetHeight * s;
    }
  }
  for (const id of ['#hotname', '#hint']) { const e = $(id); if (e) e.style.bottom = ((top + GAP) / UI.s).toFixed(1) + 'px'; }
  const wl = $('#sv .wallet'); if (wl) wl.style.right = (settings && settings.minimap ? (settings.minimapSize || 180) + 28 : 16) + 'px';
}
export function initHudLayout(settings) {
  let raf = 0; const run = () => { raf = 0; layoutHud(settings); };
  const queue = () => { if (!raf) raf = requestAnimationFrame(run); };
  addEventListener('resize', queue);
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(queue); for (const s of ['#hotbar', '#sv .bars', '#skhud', '#qtrack', '#vkclock', '#sv .wallet']) { const e = $(s); if (e) ro.observe(e); } }
  queue(); return queue;
}
