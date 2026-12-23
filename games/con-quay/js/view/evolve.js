// Mô hình và khả năng nhìn thấy được của các dạng tiến hoá: thêm khối lên part gốc. EVOLVE[id] = (b, tier) => {} chạy sau khi dựng part gốc.
import { EVOLVE_A } from './evolve-a.js';
import { EVOLVE_B } from './evolve-b.js';
export const EVOLVE = { ...EVOLVE_A, ...EVOLVE_B };
