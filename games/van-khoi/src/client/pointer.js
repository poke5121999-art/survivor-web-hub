// Pointer lock requests (acceptance M5 #14). Fast E/Esc or K/Esc toggling made the browser refuse with "Too many pointer lock
// requests", and a lock asked for after a respawn without a user gesture was refused too. All requests go through here:
//  - at most one every MIN_GAP_MS (a burst becomes one trailing request, and only if the game still wants the lock then)
//  - never without a user gesture (navigator.userActivation): the "Bấm để chơi" screen is shown instead
//  - the promise rejection is caught; a refused lock also ends up on the "Bấm để chơi" screen
export const MIN_GAP_MS = 450;
let last = -1e9, timer = 0, guard = () => true;
export const stats = { asked: 0, sent: 0, deferred: 0, refused: 0, noGesture: 0 };   // read by tests and tools
export function setLockGuard(fn) { guard = fn; }
function needClick() { const el = document.getElementById('click'); if (el && document.pointerLockElement == null && guard()) el.classList.remove('hidden'); }
export function lockPointer() {
  stats.asked++;
  const c = document.getElementById('c'); if (!c || !c.requestPointerLock || document.pointerLockElement === c) return false;
  if (!guard()) return false;   // an overlay opened again before the trailing request fired
  if (navigator.userActivation && !navigator.userActivation.isActive) { stats.noGesture++; needClick(); return false; }
  const wait = last + MIN_GAP_MS - performance.now();
  if (wait > 0) { stats.deferred++; clearTimeout(timer); timer = setTimeout(lockPointer, wait); return false; }
  last = performance.now(); clearTimeout(timer);
  try { const p = c.requestPointerLock(); stats.sent++; if (p && p.catch) p.catch(() => { stats.refused++; needClick(); }); } catch { stats.refused++; needClick(); }
  return true;
}
