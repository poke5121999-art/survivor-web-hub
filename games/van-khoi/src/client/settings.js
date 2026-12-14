// Settings and key bindings, kept in localStorage and mirrored to HubSave (D-10: settings belong to the account).
export const ACTIONS = [
  // [action, default code, group]
  ['forward', 'KeyW', 'move'], ['back', 'KeyS', 'move'], ['left', 'KeyA', 'move'], ['right', 'KeyD', 'move'],
  ['jump', 'Space', 'move'], ['sneak', 'ShiftLeft', 'move'], ['sprint', 'ControlLeft', 'move'],
  ['inventory', 'KeyE', 'ui'], ['drop', 'KeyQ', 'ui'], ['swap', 'KeyF', 'ui'], ['camera', 'F5', 'ui'], ['chat', 'KeyT', 'ui'], ['waypoint', 'KeyY', 'ui'],
  ['map', 'KeyM', 'ui'], ['quests', 'KeyJ', 'ui'], ['book', 'KeyB', 'ui'], ['character', 'KeyP', 'ui'], ['skills', 'KeyK', 'ui'], ['journal', 'KeyO', 'ui'], ['debug', 'F3', 'ui'],
  ['skill1', 'KeyR', 'skill'], ['skill2', 'KeyG', 'skill'], ['skill3', 'KeyZ', 'skill'], ['skill4', 'KeyX', 'skill'],
  ['skill5', 'KeyC', 'skill'], ['skill6', 'KeyV', 'skill'], ['skill7', 'KeyH', 'skill'], ['skill8', 'KeyN', 'skill'],
];
const DEFAULTS = {
  v: 1, preset: null, view: null, fov: 72, sens: 1, invertY: false, volume: 0.8, music: 0.5, sfx: 1, amb: 1, uiVol: 1,
  uiScale: 1, minimap: true, minimapSize: 180, minimapRotate: false, reduceMotion: false, reduceFlash: false, auras: true, lang: 'vi',
  keys: Object.fromEntries(ACTIONS.map(([a, k]) => [a, k])),
};
const KEY = 'vankhoi.settings';
export function loadSettings() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { s = {}; }
  const out = { ...DEFAULTS, ...s, keys: { ...DEFAULTS.keys, ...(s.keys || {}) } };
  if (!out.preset) out.preset = guessPreset();
  return out;
}
export function saveSettings(s, fromCloud = false) {
  if (!fromCloud) s.savedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(s));
  if (fromCloud) return;
  try { if (window.HubSave && window.HubSave.storeSave) window.HubSave.storeSave('van-khoi', { settings: s }); } catch { /* offline or not signed in */ }
}
// phones and integrated GPUs start on low; discrete GPUs on medium
export function guessPreset() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    if (/Mobile|Android|iPhone|iPad/.test(navigator.userAgent)) return 'low';
    if (/RTX|GTX|Radeon RX|RX \d|Arc A/i.test(name)) return 'med';
  } catch { /* no webgl2: the game will say so */ }
  return 'low';
}
export function keyName(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt').replace('Space', 'Space');
}
