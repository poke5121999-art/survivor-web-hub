// Stopgap for text still written inside js/ui, main.js and index.html (owned by another agent tonight): exact Vietnamese
// phrase -> English, swapped in the page by js/lang.js. Each line should become a key in words.js; see NEEDS. Delete then.
export const HARD = {
  'Con Quay': 'Spirit', 'Thần Thú': 'Tops', 'Đang lên dây cót…': 'Winding up…', 'Xoay ngang máy': 'Turn your phone', 'Xoay ngang': 'Rotate', 'Vòng của bạn': 'Your ring', 'Chi tiết món': 'Piece details',
  'Bỏ qua': 'Skip', 'Tốc độ': 'Speed', 'Nộ': 'Rage', 'ĐÚNG BÀI!': 'HARD COUNTER!', 'Vỡ món!': 'Piece broke!', 'Choáng': 'Stun', 'Bám thành!': 'Wall ride!', 'Né': 'Dodge', 'Chặn': 'Block', 'Lột xác!': 'Molted!', 'Cài đặt': 'Settings', 'Quay lại': 'Back',
  'Chơi': 'Play', 'Lượt mới': 'New run', 'Bộ sưu tập': 'Collection', 'Chơi tiếp': 'Continue', 'Xong': 'Done', 'Mở hết mọi thứ': 'Unlock everything', 'Đọc kỹ': 'Details', 'Chi tiết': 'Details', 'Thu gọn': 'Less', 'Tiếp tục': 'Continue', 'Thắng': 'You win', 'Thua': 'You lose',
  // words after a number in a piece's sentence (UNIT in js/ui/brief.js)
  'sát thương': 'damage', 'Cháy': 'Burn', 'Độc': 'Poison', 'dấu Nguyền': 'Curse', 'điện': 'Charge', 'Giáp': 'Shield', 'khoá': 'Health', 'khoá tối đa': 'max Health', 'sức quay': 'Spin', 'chí mạng': 'crit', 'kinh nghiệm': 'experience', 'mỗi lần ra đòn': 'per hit', 'giây': 's',
  'uy tín': 'lives', 'bí kíp': 'trick', 'bậc': 'tier', 'bậc, hai lần': 'tier, twice', 'mỗi ngày': 'every day', 'trúng': 'chance', 'may rủi': 'luck', 'Quay may rủi': 'Spin and hope', 'món bất kỳ': 'any piece', 'thêm món': 'extra piece', 'Thêm một món': 'One more piece', 'Thêm một món y hệt': 'One more just like it', 'món y hệt': 'exact copy', 'đổi món': 'swap', 'Đổi lấy món khác': 'Swap for another piece', 'chọn bùa': 'choose a charm', 'dán bùa': 'charm', 'bùa ngẫu nhiên': 'random charm', 'Mất': 'You lose it', 'Học bí kíp': 'Learn a trick', 'Chuyện lạ': 'Odd tale', 'Đủ thứ, đủ hệ': 'A bit of everything', 'Không món nào nâng được': 'No piece can go up',
  'Đồ gốc, chưa có tác dụng gì. Nên thay sớm.': 'A rookie piece. It does nothing yet, so swap it soon.',
  'Đồng': 'Bronze', 'Bạc': 'Silver', 'Vàng': 'Gold', 'Kim cương': 'Diamond', 'vàng': 'coins', 'Vòng': 'Ring', 'SỨC': 'POWER',
};
// what a stop has or an answer gives (js/ui/say.js): short labels built from these words
const GIVE = { 'món Huyền Thoại': 'Legendary piece', 'bí kíp': 'trick', 'món': 'piece', 'lên bậc': 'tier up', 'vàng mỗi ngày': 'daily coins', 'vàng': 'coins', 'uy tín': 'lives', 'khoá': 'Health', 'Nộ': 'Rage', 'kinh nghiệm': 'experience' }, ELS = { 'Lửa': 'Fire', 'Sét': 'Thunder', 'Gió': 'Wind', 'Đất': 'Earth', 'Ám': 'Shadow', 'Thép': 'Steel', 'Độc': 'Poison' };
const cap = (t) => t && t[0].toUpperCase() + t.slice(1), low = (t) => t[0].toLowerCase() + t.slice(1), GIVES = Object.keys(GIVE).join('|');
const VERB = { 'Cầm': 'Pawn', 'Nấu chảy': 'Melt down', 'Đổi': 'Swap', 'Giao': 'Hand over', 'Đốt': 'Burn' };
/** Phrases with a changing part: [pattern, replacement]. */
export const HARD_RE = [
  [new RegExp(`^(${GIVES})(?: hoặc(?: (${GIVES}))?)?$`, 'i'), (m, a, b) => cap(GIVE[low(a)] || GIVE[a]) + (/ hoặc/.test(m) ? ' or' : '') + (b ? ' ' + GIVE[b] : '')],
  [/^Món ((?:(?:Lửa|Sét|Gió|Đất|Ám|Thép|Độc)(?:, |,)?)+)$/, (m, l) => l.replace(/\p{L}+/gu, (x) => ELS[x]) + (/,$/.test(l) ? '' : ' pieces')],
  [/^(.+), cao hơn (\d) bậc$/, (m, a, n) => `${a}, ${n} tier${n > 1 ? 's' : ''} higher`],
  [/^(★ )?(?:Chọn )?1 trong (\d) (món|bí kíp)$/, (m, s = '', n, k) => `${s}${/^Chọn/.test(m) ? 'Choose ' : ''}1 of ${n} ${k === 'món' ? 'pieces' : 'tricks'}`], [/^★ 1 trong (\d)$/, '★ 1 of $1'], [/^chọn 1 trong (\d) (món|bí kíp)$/, (m, n, k) => `choose 1 of ${n} ${k === 'món' ? 'pieces' : 'tricks'}`],
  [/^Dán (.+)$/, 'Put on a $1'], [/^bùa (?!ngẫu)(.+)$/, '$1'], [/^Mất (.+)$/, 'You lose $1'], [/^(.+) món nào\?$/, (m, v) => `${VERB[v] || v} which piece?`],
  [/^(\d+),(\d)$/, '$1.$2'], // decimal comma
  [/^giây(?=[ :.,])/, 's'], // "3 giây: ..." in a piece's sentence
  [/^(.+), ngày (\d+), thắng (\d+)$/, '$1, day $2, $3 wins'],
  [/^Khoá (.+) sắp bung!$/, (m, a) => `${a === 'địch' ? 'Foe' : a === 'của bạn' ? 'Your' : a + '’s'} last latch is going!`],
  [/^Liên hoàn x(\d+)$/, 'Combo x$1'],
  [/^(Địch|Bạn) chọn đúng thế!$/, (m, a) => (a === 'Bạn' ? 'You read the launch!' : 'They read your launch!')],
];
/** js/ui/pc.js, same keys as its Vietnamese table. */
export const PC = { voice: 'Voices', subs: 'Subtitles', paused: 'Paused', resume: 'Resume', settings: 'Settings', home: 'Main menu', quit: 'Quit game', quitQ: 'Quit the game?', saved: 'Your run is saved.', stay: 'Stay', done: 'Done', back: 'Back',
  ult: 'Auto ultimate', video: 'Video', sound: 'Sound', keys: 'Controls', master: 'Master', music: 'Music', sfx: 'Effects', quality: 'Quality', auto: 'Auto', low: 'Low', mid: 'Medium', high: 'High', window: 'Display', windowed: 'Window', full: 'Fullscreen',
  res: '3D sharpness', ui: 'UI size', shake: 'Screen shake', flash: 'Flashes', off: 'Off', soft: 'Soft', max: 'Full', motion: 'Reduce motion', on: 'On', later: 'Change after the fight', book: 'Open guide', books: '40 play styles', all: 'Unlock everything', allBtn: 'Unlock',
  credits: 'Art made with AI (Google Flow). Sound: ElevenLabs and Kenney (CC0). Voices made with ElevenLabs. Fonts: Dela Gothic One, Be Vietnam Pro.' };
export const PC_KEYS = [['Move the highlight', '← ↑ → ↓', 'D-pad, left stick'], ['Select (hold: wind cord)', 'Enter, Space', 'A'], ['Beast move', 'Space, Enter', 'A'], ['Back, close, pause', 'Esc', 'B'], ['Quick sell', 'X, Delete', 'X'], ['Inspect piece', 'C, Y', 'Y'], ['Switch area', 'Q, E', 'LB, RB'], ['Settings', 'M', 'Start'], ['Fullscreen', 'F11', '']];
/** Names and one-line meanings of the little pictures (TOKENS in js/ui/brief.js). */
export const ICONS = {
  hit: ['On hit', 'this piece touches the foe.'], struck: ['Hit here', 'the foe strikes this slot.'], clash: ['Every clash', 'the two tops touch.'], cd: ['Recharge', 'fires again after this many seconds.'], start: ['Start of the fight', 'the moment the fight begins.'],
  heavy: ['Heavy hit', 'a clash with real weight behind it.'], wall: ['Wall hit', 'the foe is thrown into the wall or drops to the floor.'], ult: ['Ultimate', 'your spirit strikes.'], low: ['Low Health', 'your Health falls below this.'], fire: ['Another piece fires', 'another piece on your ring just fired.'],
  win: ['Win', 'after every fight you win.'], day: ['Every morning', 'at the start of each day.'], sell: ['Sold', 'when you sell this piece.'], buy: ['Bought', 'when you buy this piece.'], if: ['Condition', 'only works when this is true.'],
  dmg: ['Damage', 'comes straight off the foe’s Health.'], burn: ['Burn', 'costs Health every second, about half the Burn, then cools down.'], poison: ['Poison', 'goes through Shield. Costs Health every second and never wears off. Healing lowers it.'], charge: ['Charge', 'stored on your top, 30 at most. Many pieces use it to attack.'],
  shield: ['Shield', 'takes the hits first. Your Health is only touched when it is gone.'], heal: ['Heal', 'gives back lost Health.'], lock: ['Max Health', 'the most Health your top can have.'], spin: ['Spin', 'run out and you fall over.'], drain: ['Drain', 'takes Spin from the foe.'], rage: ['Rage', 'the orange bar. At 100 your spirit uses its ultimate.'],
  stun: ['Stun', 'can’t move, and no piece recharges. Stuns in quick succession get shorter.'], freeze: ['Freeze', 'that piece stops until the ice melts. Freezes in quick succession get shorter.'], slow: ['Slow', 'the foe moves slower.'], push: ['Push', 'shoves the foe away, maybe right out of the arena.'], pull: ['Pull', 'drags the foe closer.'],
  crit: ['Crit', 'a hit that deals double damage.'], evade: ['Dodge', 'the hit misses.'], haste: ['Faster', 'the piece fires sooner.'], again: ['Once more', 'the piece fires another time.'], grow: ['Grows', 'gets stronger and stays that way.'], gold: ['Coins', 'buy pieces with them.'], xp: ['Experience', 'get enough and you level up.'],
  atk: ['Stronger hits', 'adds to all damage.'], weak: ['Weaker foe', 'the foe hits softer.'], left: ['On its left', 'the piece in the slot to the left.'], right: ['On its right', 'the piece in the slot to the right.'], adj: ['Neighbors', 'the pieces on both sides.'], self: ['This piece', 'this very piece.'], opp: ['Opposite', 'the slot straight across.'], all: ['Whole ring', 'every piece on the ring.'],
  life: ['Lives', 'none left and the run is over.'], income: ['Income', 'extra coins every morning.'], item: ['Piece', 'one piece for your top.'], skill: ['Trick', 'works for the rest of the run.'], dice: ['Luck', 'it depends.'], up: ['Tier up', 'one tier higher.'], swap: ['Swap', 'give one piece, get another.'], charm: ['Charm', 'goes on a piece to make it stronger.'],
  disk: ['Disk', 'part of the body of your top.'], joint: ['Joint', 'part of the body of your top.'], tip: ['Tip', 'part of the body of your top.'], launcher: ['Launcher', 'part of the body of your top.'], bag: ['Chest piece', 'works while it sits in your chest.'], curse: ['Curse', 'each one makes the foe lose 0.1% more Spin per second, for the rest of the fight.'],
  skull: ['Difficulty', 'more skulls, more trouble.'], scale: ['Balance', 'heavy pieces on one side make your top wobble.'],
  lua: ['Fire', 'a Fire piece.'], set: ['Thunder', 'a Thunder piece.'], doc: ['Poison', 'a Poison piece.'], gio: ['Wind', 'a Wind piece.'], dat: ['Earth', 'an Earth piece.'], am: ['Shadow', 'a Shadow piece.'], thep: ['Steel', 'a Steel piece.'],
  thu: ['Animal', 'an Animal piece.'], may: ['Machine', 'a Machine piece.'], no: ['Blast', 'a Blast piece.'], luoi: ['Blade', 'a Blade piece.'], nhac: ['Music', 'a Music piece.'], co: ['Relic', 'a Relic.'], an: ['Food', 'a Food piece.'],
};
/** What to look for in a sentence to explain a word, same order as TERMS (js/data/terms.js). */
export const TERM_RE = [/\bCurse/, /\bBurn/, /\bPoison/, /\bCharge/, /\bShield/, /\bRage/, /\bStun/, /\b(freeze|frozen)/i, /\bheavy hit/i, /\bcrit/i, /\brecharge/i, /\bsocketed/i, /\bgrind/i, /\balong the rim/i, /\bhits the wall/i, /\bSpin/, /\bbalance/i, /\bHealth/];
