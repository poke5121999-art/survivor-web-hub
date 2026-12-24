// Bí kíp chỉ quái mới dạy (src 'drop' trong training2.js): [bí kíp]: các quái có thể để lại nó khi bạn thắng. Tỉ lệ theo độ khó nằm ở run.js finish().
const T = {
  'boc-dau': ['tuong-ot', 'xe-cuu-hoa'], 'lua-rom': ['am-sieu-toc', 'den-kho', 'bap-rang'], 'cu-thu-nam': ['but-chi', 'com-pa', 'hai-dang'], 'qua-tai': ['dia-cau', 'lo-vi-song', 'luon-dien'],
  'don-chan-tuong': ['yo-yo', 'xe-lu', 'cau-rong'], 'gai-mit': ['nhim', 'sau-rieng', 'chom-chom'], 'cu-da': ['bo-hung', 'lat-dat', 'heo-dat'], 'rut-dau': ['trung-kinh', 'ca-noc', 'thap-rua'],
  'tan-hinh': ['kem-oc-que', 'tac-ke', 'ma-troi'], 'ac-mong': ['con-doi', 'tra-sua', 'cay-da'], 'phat-tac': ['vit-vang', 'bot-bien', 'thuong-luong'], axit: ['nho-tim', 'lon-nuoc-ngot', 'no-than'],
  'khong-lo': ['ta-vang', 'gau-bong', 'robot-cot'], 'noi-duoi': ['gach-xep', 'hop-nhac', 'dau-may'], 'can-nang': ['da-tang', 'noi-com', 'gach-xep'], 'hiep-phu': ['banh-bao', 'may-khoan', 'dong-ho-bao-thuc'],
};
export const TEACH = {};
for (const t in T) for (const r of T[t]) (TEACH[r] ||= []).push(t);
export const TAUGHT = Object.keys(T);
