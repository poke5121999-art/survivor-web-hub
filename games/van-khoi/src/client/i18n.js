// UI strings. Vietnamese first; English for every key (M12 completes the long texts).
const T = {
  vi: {
    title: 'Vạn Khối', tagline: 'Đào, dựng, lái máy và khám phá một thế giới khối vô tận',
    play: 'Chơi', newWorld: 'Tạo thế giới', worlds: 'Thế giới của bạn', none: 'Chưa có thế giới nào.', name: 'Tên', seed: 'Hạt giống (để trống = ngẫu nhiên)',
    create: 'Tạo', cancel: 'Huỷ', del: 'Xoá', delAsk: 'Xoá thế giới "{0}"? Không lấy lại được.', export: 'Xuất file', import: 'Nhập file',
    settings: 'Cài đặt', resume: 'Chơi tiếp', saveQuit: 'Lưu và thoát', loading: 'Đang dựng thế giới…', saved: 'Đã lưu',
    preset: 'Chất lượng hình', low: 'Thấp', med: 'Vừa', high: 'Cao', view: 'Tầm nhìn (cột)', fov: 'Góc nhìn', sens: 'Độ nhạy chuột', invertY: 'Đảo trục Y',
    volume: 'Âm lượng tổng', music: 'Nhạc nền', sfx: 'Hiệu ứng', amb: 'Âm môi trường', uiVol: 'Âm giao diện', uiScale: 'Cỡ giao diện', minimap: 'Bản đồ nhỏ', minimapSize: 'Cỡ bản đồ nhỏ', minimapRotate: 'Bản đồ xoay theo hướng nhìn', reduceMotion: 'Giảm rung lắc', reduceFlash: 'Giảm chớp sáng', auras: 'Hào quang trang bị',
    lang: 'Ngôn ngữ', keys: 'Phím', pressKey: 'Bấm phím…', reset: 'Mặc định', close: 'Đóng',
    move: 'Di chuyển', ui: 'Giao diện', skill: 'Kỹ năng (từ M5)',
    forward: 'Đi tới', back: 'Lùi', left: 'Sang trái', right: 'Sang phải', jump: 'Nhảy / bơi lên', sneak: 'Ngồi', sprint: 'Chạy nhanh',
    inventory: 'Túi đồ', drop: 'Vứt', swap: 'Đổi tay', camera: 'Góc nhìn', chat: 'Trò chuyện', map: 'Bản đồ', quests: 'Sổ quest', book: 'Sổ Vạn Vật', character: 'Nhân vật', skills: 'Kỹ năng', journal: 'Sổ Sinh Vật', debug: 'Thông số',
    skill1: 'Kỹ năng 1', skill2: 'Kỹ năng 2', skill3: 'Kỹ năng 3', skill4: 'Kỹ năng 4', skill5: 'Kỹ năng 5', skill6: 'Kỹ năng 6', skill7: 'Kỹ năng 7', skill8: 'Kỹ năng 8',
    clickToPlay: 'Bấm để chơi', village: 'Làng Gió Đầu Nguồn', tower: 'Tháp Đồng Hồ Gãy', town: 'Thị trấn Xích Thạch', you: 'Bạn', blocks: 'Khối xây', mapHelp: 'Kéo để dời · lăn để phóng · M để đóng',
    noWebgl: 'Trình duyệt này không chạy được WebGL2.', welcome: 'Chào mừng tới Làng Gió Đầu Nguồn', hint: 'Chuột trái: đào · Chuột phải: đặt · E: khối xây · M: bản đồ', hintSurvival: 'Chuột trái: đào, đánh · Chuột phải: đặt, dùng · E: túi đồ · B: Sổ Vạn Vật · M: bản đồ',
  },
  en: {
    title: 'Van Khoi', tagline: 'Dig, build, drive machines and explore an endless block world',
    play: 'Play', newWorld: 'New world', worlds: 'Your worlds', none: 'No worlds yet.', name: 'Name', seed: 'Seed (empty = random)',
    create: 'Create', cancel: 'Cancel', del: 'Delete', delAsk: 'Delete world "{0}"? This cannot be undone.', export: 'Export file', import: 'Import file',
    settings: 'Settings', resume: 'Resume', saveQuit: 'Save and quit', loading: 'Building the world…', saved: 'Saved',
    preset: 'Graphics', low: 'Low', med: 'Medium', high: 'High', view: 'View distance (columns)', fov: 'Field of view', sens: 'Mouse sensitivity', invertY: 'Invert Y',
    volume: 'Master volume', music: 'Music', sfx: 'Effects', amb: 'Ambience', uiVol: 'Interface sounds', uiScale: 'UI size', minimap: 'Minimap', minimapSize: 'Minimap size', minimapRotate: 'Rotate minimap with view', reduceMotion: 'Reduce motion', reduceFlash: 'Reduce flashes', auras: 'Gear auras',
    lang: 'Language', keys: 'Keys', pressKey: 'Press a key…', reset: 'Defaults', close: 'Close',
    move: 'Movement', ui: 'Interface', skill: 'Skills (from M5)',
    forward: 'Forward', back: 'Back', left: 'Left', right: 'Right', jump: 'Jump / swim up', sneak: 'Sneak', sprint: 'Sprint',
    inventory: 'Inventory', drop: 'Drop', swap: 'Swap hands', camera: 'Camera', chat: 'Chat', map: 'Map', quests: 'Quest log', book: 'Codex', character: 'Character', skills: 'Skills', journal: 'Creature journal', debug: 'Debug',
    skill1: 'Skill 1', skill2: 'Skill 2', skill3: 'Skill 3', skill4: 'Skill 4', skill5: 'Skill 5', skill6: 'Skill 6', skill7: 'Skill 7', skill8: 'Skill 8',
    clickToPlay: 'Click to play', village: 'Windspring Village', tower: 'Broken Clock Tower', town: 'Xich Thach town', you: 'You', blocks: 'Building blocks', mapHelp: 'Drag to pan · wheel to zoom · M to close',
    noWebgl: 'This browser cannot run WebGL2.', welcome: 'Welcome to Windspring Village', hint: 'Left mouse: dig · Right mouse: place · E: blocks · M: map',
  },
};
let lang = 'vi';
export function setLang(l) { lang = T[l] ? l : 'vi'; }
export function t(k, ...a) { let s = (T[lang] && T[lang][k]) || T.vi[k] || k; a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; }
export const LANGS = Object.keys(T);
