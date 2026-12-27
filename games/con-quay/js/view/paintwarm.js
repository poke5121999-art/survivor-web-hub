// Làm nóng phần vẽ CSS của màn đấu. Chrome dịch chương trình GPU cho từng kiểu tô (dải màu chuyển, bộ lọc màu, bóng mờ, chữ viền dày...)
// đúng lúc kiểu đó hiện lần đầu, và khi dịch thì cả trang đứng hình 50-430 ms (đo bằng CQ_TRACE=1 node tools/soak.mjs: việc nằm ở
// RasterDecoderImpl::DoEndRaster + Dawn trong tiến trình GPU, không ở JS hay WebGL). Ở đây mọi kiểu hiện thử một lần, trong suốt tới mức không đổi nổi một nấc màu nào trên màn (0,0015 x 255 < 0,5), chữ mẫu chỉ là số,
// lúc người chơi còn ở màn chính. Lớp CSS nào thêm vào màn đấu mà có dải màu, bộ lọc hay bóng mờ thì thêm mẫu vào STEPS;
// soak in "HUD hiện lần đầu" cạnh khung dài để biết lớp nào chưa có mẫu.
import { beat } from './gently.js';
const IMG = `<img src="${new URL('../../art/emblem-neutral.webp', import.meta.url).href}" alt="">`, IC = '<svg viewBox="0 0 24 24"><path d="M9 3h6v18H9z" fill="currentColor"/></svg>';
const num = (c, t) => `<div class="fx-num"><b class="${c}" style="opacity:1;transform:translate(300px,200px)">${t}</b></div>`, cue = (c, t) => `<div class="cue"><b class="${c}" style="opacity:1">${t}</b></div>`;
const pt = (c, t = 2, sub = '') => `<div class="pt t${t} el-lua ${c}">${IMG}<span class="pt__w"><i class="pt__cd" style="transform:translateY(-40%)"></i></span><i class="pt__f"></i>${sub}<i class="pt__bd" style="opacity:1"></i></div>`;
const bars = (x) => `<div class="bar bar--lock"><i class="ghost" style="transform:scaleX(.8)"></i><i class="fill" style="transform:scaleX(.7)"></i><i class="ov ov--burn" style="transform:translateX(${x}50%) scaleX(.2)"></i><i class="ov ov--psn" style="transform:translateX(${x}40%) scaleX(.1)"></i><i class="shield" style="transform:scaleX(.3)"></i><u></u><u></u><b class="fh__n">000</b><span><em class="sh">+56</em><strong>1234</strong></span></div><div class="bar bar--spin"><i class="fill" style="transform:scaleX(.5)"></i><span>${IC}<strong>45%</strong></span></div><div class="bar bar--rage is-full"><i class="fill" style="transform:scaleX(.9)"></i><span>00</span></div><div class="sts"><span class="st" data-k="burn"><i>${IC}</i><b>12</b></span></div>`;
const fh = (side, x, body) => `<div class="fh fh--${side}" style="--tm:${side === 'me' ? '#2fa8ff' : '#ff3b30'};--ch:54px;--pw:62px;--cw:62px;--rows:5"><div class="fh__p">${IMG.replace('<img', '<img class="fh__face"')}${bars(x)}</div><div class="feed" style="opacity:1"><span class="feed__p">${IMG}</span><b>000 0000</b><em data-k="dmg">${IC}<b>22</b></em></div><div class="strip">${body}</div></div>`;
const CELLS = pt('', 0) + pt('lit', 1) + pt('is-frz', 2) + pt('is-dead', 3) + pt('', 2, IMG.replace('<img', '<img class="pt--in"'));
/** [html, 1 nếu là lớp ghép thẳng vào khung hình chính] */
export const STEPS = [
  [fh('me', '', CELLS) + fh('foe', '-', CELLS)],
  ['<div class="arcs"><i style="--c:#ff5b3a;opacity:1;transform:translate(300px,200px) rotate(.5rad) scale(2,1)"></i></div>' + num('s0 hot', '−123') + num('s1', '−4567890') + num('s1 txt', '000') + cue('cue--top s1', '000 000 0000') + '<button class="btn fc fc--skip">' + IC + '<small>000</small></button>'],
  ['<div class="bn"><div class="s0" style="--el:#ff6a1f;opacity:1">' + IMG + '<b style="font-size:60px">000 000 0000</b></div></div>' + cue('cue--ko', '0000') + cue('cue--ko cue--lost', '0000 000')],
];

let job = null;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Đợi n khung thật. Đếm khung chứ không đếm giờ: lúc GPU đang dịch thì khung ngừng ra, đếm giờ sẽ gỡ mẫu trước khi nó kịp được vẽ. */
const frames = async (n) => { for (let i = 0; i < n; i++) await Promise.race([new Promise((ok) => requestAnimationFrame(ok)), wait(1000)]); };
/** Chạy một lần cho cả trang; gọi lại thì trả về cùng lời hứa. Mỗi mẫu ở lại đủ lâu để hoạt ảnh CSS đi hết các chặng tô. */
export const warmPaint = () => (job ||= (async () => {
  const live = [];
  for (const [html, top] of STEPS) {
    await beat(); while (document.hidden) await wait(300); // trang ẩn thì không vẽ, làm nóng cũng vô ích
    const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = `position:fixed;inset:0;z-index:98;pointer-events:none;contain:strict;${top ? 'transform:scale(.03);transform-origin:0 0' : 'opacity:.0015'}`; d.innerHTML = html; document.body.append(d);
    live.push(Promise.all([frames(24), wait(400)]).then(() => d.remove())); await frames(5);
  }
  await Promise.all(live);
})().catch((e) => console.warn('làm nóng CSS', e.message)));
