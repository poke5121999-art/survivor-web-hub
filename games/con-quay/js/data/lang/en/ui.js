// Stopgap for text still written inside js/ui, main.js and index.html (owned by another agent tonight): exact Vietnamese
// phrase -> English, swapped in the page by js/lang.js. Each line should become a key in words.js; see NEEDS. Delete then.
export const HARD = {
  'Con Quay': 'Spirit', 'Thần Thú': 'Tops', 'Đang lên dây cót…': 'Winding up…', 'Xoay ngang máy': 'Turn your phone', 'Xoay ngang': 'Rotate', 'Vòng của bạn': 'Your ring', 'Chi tiết món': 'Part details',
  'Bỏ qua': 'Skip', 'Tốc độ': 'Speed', 'Nộ': 'Rage', 'ĐÚNG BÀI!': 'HARD COUNTER!', 'Vỡ món!': 'Part broke!', 'Choáng': 'Stun', 'Bám thành!': 'Wall ride!', 'Né': 'Dodge', 'Chặn': 'Block', 'Lột xác!': 'Molted!', 'Cài đặt': 'Settings', 'Quay lại': 'Back',
  'Chơi': 'Play', 'Lượt mới': 'New run', 'Bộ sưu tập': 'Collection', 'Chơi tiếp': 'Continue', 'Xong': 'Done', 'Mở hết mọi thứ': 'Unlock everything', 'Đọc kỹ': 'Details', 'Chi tiết': 'Details', 'Thu gọn': 'Less', 'Tiếp tục': 'Continue', 'Thắng': 'You win', 'Thua': 'You lose',
  'Đồng': 'Bronze', 'Bạc': 'Silver', 'Vàng': 'Gold', 'Kim cương': 'Diamond', 'vàng': 'gold', 'Vòng': 'Ring', 'SỨC': 'POWER',
};
/** Phrases with a changing part: [pattern, replacement]. */
export const HARD_RE = [
  [/^(\d+),(\d)$/, '$1.$2'], // decimal comma
  [/^(.+), ngày (\d+), thắng (\d+)$/, '$1, day $2, $3 wins'],
  [/^Khoá (.+) sắp bung!$/, (m, a) => `${a === 'địch' ? 'Foe' : a === 'của bạn' ? 'Your' : a + '’s'} Lock is about to burst!`],
  [/^Liên hoàn x(\d+)$/, 'Combo x$1'],
  [/^(Địch|Bạn) chọn đúng thế!$/, (m, a) => (a === 'Bạn' ? 'You read the launch!' : 'They read your launch!')],
];
/** js/ui/pc.js, same keys as its Vietnamese table. */
export const PC = { paused: 'Paused', resume: 'Resume', settings: 'Settings', home: 'Main menu', quit: 'Quit game', quitQ: 'Quit the game?', saved: 'Your run is saved.', stay: 'Stay', done: 'Done', back: 'Back',
  ult: 'Auto ultimate', video: 'Video', sound: 'Sound', keys: 'Controls', master: 'Master', music: 'Music', sfx: 'Effects', quality: 'Quality', auto: 'Auto', low: 'Low', mid: 'Medium', high: 'High', window: 'Display', windowed: 'Window', full: 'Fullscreen',
  res: '3D sharpness', ui: 'UI size', shake: 'Screen shake', flash: 'Flashes', off: 'Off', soft: 'Soft', max: 'Full', motion: 'Reduce motion', on: 'On', later: 'Change after the fight', book: 'Open guide', books: '40 play styles', all: 'Unlock everything', allBtn: 'Unlock',
  credits: 'Art made with AI (Google Flow). Sound: ElevenLabs and Kenney (CC0). Fonts: Dela Gothic One, Be Vietnam Pro.' };
export const PC_KEYS = [['Move the highlight', '← ↑ → ↓', 'D-pad, left stick'], ['Select (hold: wind cord)', 'Enter, Space', 'A'], ['Beast move', 'Space, Enter', 'A'], ['Back, close, pause', 'Esc', 'B'], ['Quick sell', 'X, Delete', 'X'], ['Inspect part', 'C, Y', 'Y'], ['Switch area', 'Q, E', 'LB, RB'], ['Settings', 'M', 'Start'], ['Fullscreen', 'F11', '']];
