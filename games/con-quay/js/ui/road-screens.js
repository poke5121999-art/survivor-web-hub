// Các màn của Hành Trình sau trận, mỗi phase một hàm: async (J) => {}. J là Journey (ui/road.js), luật là J.run (r6/T/API.md).
// Hàm vẽ màn, đợi người chơi, gọi lệnh của J.run cho tới khi phase đã đổi rồi trả về; Journey lưu và gọi màn kế tiếp.
// Ngoài phase: over(J, kết quả của record()) trả 'title' hoặc 'again'; collection(J, back); settings(J, back) mở đè lên màn đang đứng.
import { parts, shop } from './road-loot.js';
import { quan, event, charm, upgrade, transmute, lost } from './road-rooms.js';
import { over, collection, settings } from './road-end.js';
export const SCREENS = { parts, shop, quan, event, charm, upgrade, transmute, lost, over, collection, settings };
