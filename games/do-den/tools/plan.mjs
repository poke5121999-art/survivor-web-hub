// Kế hoạch màn: 3 màn dạy tay, còn lại sinh theo tham số. Đích độ khó là tỉ lệ thắng của kiểu chơi "casual" (tools/solve.mjs).
// Nhịp học từ Royal Match (docs/PHAN-TICH.md): cơ chế mới mỗi 3-5 màn, màn khó đầu ở 14, siêu khó ở x9, màn thở ở x0.
// intro: tên cơ chế/tính năng màn đó giới thiệu (main.js hiện thẻ "Mới!" và bàn tay hướng dẫn).

export const HAND = [
  { id: 1, benches: 5, boats: 'rr', grid: ['rrr', 'rrr'], mods: {}, intro: 'tap', tag: '' },
  { id: 2, benches: 5, boats: 'rg', grid: ['grg', 'rgr'], mods: {}, intro: 'bench', tag: '' },
  { id: 3, benches: 5, boats: 'byr', grid: ['ybyb', '#yb#', '.rrr'], mods: {}, intro: 'path', tag: '' },
];

const E = [0.82, 0.95], N = [0.55, 0.75], H = [0.3, 0.45], SH = [0.12, 0.26], B = [0.92, 1.0];
const L = (w, h, colors, [lo, hi], extra = {}) => ({ w, h, colors, lo, hi, ...extra });

export const PLAN = [
  L(5, 4, 3, E, { intro: 'magnet' }),                                   // 4
  L(5, 5, 3, N, { shape: 'heart' }),                                    // 5
  L(5, 5, 3, E, { hidden: 3, intro: 'hidden' }),                        // 6
  L(6, 5, 3, N, { walls: 1 }),                                          // 7
  L(6, 5, 4, E, { intro: 'addBench' }),                                 // 8
  L(6, 6, 4, N, { hidden: 4 }),                                         // 9
  L(5, 5, 3, B, { shape: 'diamond' }),                                  // 10
  L(6, 6, 4, E, { ice: 2, intro: 'ice' }),                              // 11
  L(6, 6, 4, N, { ice: 3, hidden: 2 }),                                 // 12
  L(6, 7, 4, N, { walls: 1, intro: 'shuffle' }),                        // 13
  L(6, 7, 4, H, { hidden: 3, tag: 'khó' }),                             // 14
  L(6, 6, 4, E, { tunnels: 1, tunnelLen: 3, intro: 'tunnel' }),         // 15
  L(7, 7, 4, N, { tunnels: 1, hidden: 3 }),                             // 16
  L(7, 7, 5, N, { walls: 2, intro: 'lift' }),                           // 17
  L(7, 7, 5, N, { ice: 2, tunnels: 1 }),                                // 18
  L(7, 8, 5, H, { hidden: 4, tag: 'khó' }),                             // 19
  L(6, 6, 4, B, { shape: 'heart', intro: 'streak' }),                   // 20
  L(6, 6, 4, E, { ropes: 2, intro: 'rope' }),                           // 21
  L(7, 8, 5, N, { ropes: 2, hidden: 3 }),                               // 22
  L(7, 7, 5, N, { ice: 2, intro: 'event' }),                            // 23
  L(7, 8, 5, H, { ice: 2, tunnels: 1, tag: 'khó' }),                    // 24
  L(7, 8, 5, N, { shape: 'lanes', hidden: 3 }),                         // 25
  L(6, 7, 4, E, { sleep: 3, intro: 'sleep' }),                          // 26
  L(7, 8, 5, N, { sleep: 3, ropes: 2 }),                                // 27
  L(8, 8, 6, N, { hidden: 4, walls: 2 }),                               // 28
  L(8, 9, 6, SH, { hidden: 4, ice: 2, tag: 'siêu khó' }),               // 29
  L(6, 6, 4, B, { shape: 'diamond', star: 4, intro: 'star' }),          // 30
  L(7, 7, 5, E, { gates: 1, gateNeed: 2, intro: 'gate' }),              // 31
  L(7, 8, 5, N, { gates: 1, gateNeed: 3, hidden: 3 }),                  // 32
  L(8, 8, 5, N, { tunnels: 2, ropes: 2 }),                              // 33
  L(8, 8, 6, H, { ice: 3, sleep: 2, tag: 'khó' }),                      // 34
  L(7, 8, 5, N, { shape: 'arch', hidden: 3, intro: 'pass' }),           // 35
  L(8, 8, 6, N, { gates: 2, gateNeed: 2, ice: 2 }),                     // 36
  L(8, 9, 6, N, { tunnels: 1, sleep: 3, hidden: 3 }),                   // 37
  L(8, 9, 6, H, { ropes: 3, ice: 2, tag: 'khó' }),                      // 38
  L(8, 9, 6, SH, { hidden: 5, tunnels: 1, gates: 1, tag: 'siêu khó' }), // 39
  L(6, 7, 4, B, { shape: 'heart', star: 5 }),                           // 40
];
