// node tools/balance.mjs [số trận mỗi cặp=60] — ma trận năm linh thú với bộ part mẫu ở ba giai đoạn, cùng thời lượng, số cú va, kiểu kết liễu.
import { Match } from '../js/sim/match.js';
import { PARTS } from '../js/data/parts.js';
import { BEASTS, BEAST_IDS, RIVALS } from '../js/data/beasts.js';
const N = +process.argv[2] || 60;
const g = (id, tier = 0) => ({ id, tier });
const ring = (tier, ...ids) => { let at = 0; return ids.map((id) => { const p = PARTS.find((q) => q.id === id), r = { id, tier, at }; at += p.size; return r; }); };
export const DECKS = {
  early: {
    lv: 1, t: 0,
    'chu-tuoc': [['nanh-than', 'long-vu-ruc', 'banh-phao'], 'dia-goc', 'khop-goc', 'mui-phang', 'day-keo'],
    'thanh-long': [['kim-thu-loi', 'dao-xung', 'cuon-tesla'], 'dia-goc', 'khop-goc', 'mui-banh-rang', 'day-keo'],
    'bach-ho': [['mong-ho', 'chong-chong', 'quat-ba-tieu'], 'dia-goc', 'khop-goc', 'mui-phang', 'day-keo'],
    'huyen-vu': [['mai-rua', 'gach-bat-trang', 'da-ong'], 'dia-goc', 'khop-goc', 'mui-bi', 'day-keo'],
    'cuu-vi-ho': [['rang-doi', 'guong-vo', 'cao-su-den'], 'dia-goc', 'khop-goc', 'mui-kim', 'day-keo'],
  },
  mid: {
    lv: 5, t: 1,
    'chu-tuoc': [['nanh-than', 'lo-ren', 'long-vu-ruc', 'banh-phao'], 'dia-goc', 'khop-goc', 'mui-cao-su', 'may-mai'],
    'thanh-long': [['kim-thu-loi', 'dao-xung', 'cuon-tesla', 'nam-cham'], 'dia-song-sinh', 'khop-goc', 'mui-banh-rang', 'be-luc-lien'],
    'bach-ho': [['mong-ho', 'sao-dieu', 'canh-nang', 'quat-ba-tieu'], 'dia-lech', 'khop-ca-kheo', 'mui-phang', 'kiem-phong'],
    'huyen-vu': [['trong-dong', 'mai-rua', 'gach-bat-trang'], 'dia-gang', 'khop-tu-siet', 'mui-bi', 'trong-lenh'],
    'cuu-vi-ho': [['rang-doi', 'guong-vo', 'cao-su-den', 'man-suong'], 'nhan-tinh-cau', 'khop-goc', 'mui-kim', 'day-keo'],
  },
  late: {
    lv: 9, t: 3,
    'chu-tuoc': [['canh-phuong', 'lo-ren', 'nanh-than'], 'dia-than', 'khop-ve-sau', 'mui-cao-su', 'may-mai'],
    'thanh-long': [['ray-dien', 'cuon-tesla', 'kim-thu-loi'], 'dia-song-sinh', 'khop-giam-chan', 'mui-banh-rang', 'be-luc-lien'],
    'bach-ho': [['vuot-cuong-phong', 'canh-nang', 'sao-dieu'], 'dia-lech', 'khop-ca-kheo', 'mui-phang', 'kiem-phong'],
    'huyen-vu': [['trong-dong', 'coc-bach-dang', 'da-ong'], 'coi-xay', 'khop-tu-siet', 'mui-bi', 'trong-lenh'],
    'cuu-vi-ho': [['dong-ho-cat', 'cao-su-den', 'rang-doi'], 'nhan-tinh-cau', 'khop-ve-sau', 'mui-kim', 'day-keo'],
  },
};
export const deck = (stage, b) => { const D = DECKS[stage], d = D[b], t = D.t; return { name: b, core: b, level: D.lv, ring: ring(t, ...d[0]), disk: g(d[1], t), joint: g(d[2], t), tip: g(d[3], t), launcher: g(d[4], t) }; };
const q = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
if (process.argv[1]?.endsWith('balance.mjs')) {
  for (const stage of process.argv[3]?.split(',') || ['early', 'mid', 'late']) {
    const T = [], H = [], U = [], how = {}, wr = {}; console.log(`\n== ${stage}`);
    console.log(' '.repeat(12) + BEAST_IDS.map((b) => b.padStart(11)).join(''));
    for (const a of BEAST_IDS) {
      let row = a.padEnd(12), sum = 0;
      for (const b of BEAST_IDS) {
        let w = 0;
        for (let i = 0; i < N; i++) { const m = new Match(deck(stage, a), deck(stage, b), i * 31 + 7 + a.length * 1000 + b.length); while (!m.over) { m.step(); m.events.length = 0; } const r = m.result; if (r.win === 0) w++; T.push(r.time); H.push(r.hits); U.push(m.t[0].ults + m.t[1].ults); how[r.how] = (how[r.how] || 0) + 1; const k = (r.win ? b : a) + ':' + r.how; wr[k] = (wr[k] || 0) + 1; }
        row += `${Math.round(w / N * 100)}%`.padStart(11); if (a !== b) sum += w / N;
      }
      console.log(row, '  tb', Math.round(sum / 4 * 100) + '%');
    }
    const n = T.length; console.log('giây 10/50/90:', [0.1, 0.5, 0.9].map((p) => q(T, p).toFixed(1)).join(' / '), '| cú va:', [0.1, 0.5, 0.9].map((p) => q(H, p)).join(' / '), '| chiêu cuối/trận:', (U.reduce((x, y) => x + y, 0) / n).toFixed(1), '| kết liễu:', Object.entries(how).map(([k, v]) => `${k} ${Math.round(v / n * 100)}%`).join(' '));
    console.log(BEAST_IDS.map((b) => b + ' thắng bằng ' + ['burst', 'out', 'spin', 'time'].map((h) => `${h}:${wr[b + ':' + h] || 0}`).join(' ')).join('\n'));
  }
}
