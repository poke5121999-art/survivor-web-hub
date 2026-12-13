// UI scale (render audit #18 / R-14): the panels and the HUD were drawn at a fixed CSS size, so at 1920x1080 the bag was a
// 340 px box with 9-12 px text, and at 2560x1440 smaller still. One factor now follows the viewport: 1 up to 1280x720,
// growing with the smaller of width/1280 and height/720 up to 2.25, times the player's 'Cỡ giao diện' setting (0.7-1.5).
// It lands in the CSS variable --ui; panels use `zoom: var(--ui)` and divide their vw/vh limits by it (inside a zoomed
// box Chrome multiplies vw/vh by the zoom too). The HUD stack (hud-layout.js) scales by transform with the same factor.
// Phones stay at 1 (their CSS pixels are already big); what does not fit reflows or scrolls inside the viewport.
// Recomputed on resize and when the setting changes; nothing per frame.
export const UI = { s: 1 };
export function uiScaleFor(w, h, mult = 1) {
  const auto = Math.min(2.25, Math.max(1, Math.min(w / 1280, h / 720)));
  return Math.max(0.7, Math.round(auto * (mult || 1) * 20) / 20);
}
export function applyUiScale(settings) {
  const el = document.documentElement, s = uiScaleFor(el.clientWidth || innerWidth, el.clientHeight || innerHeight, settings && settings.uiScale);
  if (s === UI.s && el.style.getPropertyValue('--ui')) return false;
  UI.s = s; el.style.setProperty('--ui', String(s)); return true;
}
// onChange runs when a resize changes the factor (main.js resizes the minimap canvas and re-lays the HUD)
export function initUiScale(settings, onChange) {
  applyUiScale(settings);
  addEventListener('resize', () => { if (applyUiScale(settings) && onChange) onChange(UI.s); });
}
