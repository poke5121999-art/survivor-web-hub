// Mốc thắng: ở trận thắng thứ 4 và thứ 7, chọn 1 trong 3. Luật nằm ở js/run/run.js grant(); ở đây chỉ là danh sách thưởng.
// k: 'legend' (một món huyền thoại bậc `tier`), 'charm' (chọn 1 trong 3 bùa, dán lên một món, món đó lên `up` bậc), 'gift' (quà linh thú, `n` phần), 'gold' { gold, xp }, 'up' (nâng `n` lần), 'skill' (chọn 1 trong 3 bí kíp).
export const MILE = {
  4: { opts: [{ k: 'legend', tier: 2 }, { k: 'charm', up: 1 }, { k: 'gift', n: 2 }] },
  7: { opts: [{ k: 'legend', tier: 3 }, { k: 'charm', up: 2 }, { k: 'gift', n: 3 }] },
};
/** Cạn uy tín lần đầu: còn một mạng, chọn 1 trong 3 lối quay lại. */
export const FATE = { opts: [{ k: 'gold', gold: 20 }, { k: 'up', n: 2 }, { k: 'legend', tier: 2 }] };
