// Làm nóng phần vẽ CSS của màn đấu. Chrome dịch chương trình GPU cho từng kiểu tô (dải màu chuyển, bộ lọc màu, bóng mờ, chữ viền dày...)
// đúng lúc kiểu đó hiện lần đầu, và khi dịch thì cả trang đứng hình 50-430 ms (đo bằng CQ_TRACE=1 node tools/soak.mjs: việc nằm ở
// RasterDecoderImpl::DoEndRaster + Dawn trong tiến trình GPU, không ở JS hay WebGL). Ở đây mọi kiểu hiện thử một lần, gần như trong suốt,
// lúc người chơi còn ở màn chính. Lớp CSS nào thêm vào màn đấu mà có dải màu, bộ lọc hay bóng mờ thì thêm mẫu vào STEPS;
// soak in "HUD hiện lần đầu" cạnh khung dài để biết lớp nào chưa có mẫu.
const IMG = `<img src="${new URL('../../art/emblem-neutral.webp', import.meta.url).href}" alt="">`;
const num = (c, t, z = 1) => `<div class="fx-num"><div class="${c} on" style="left:50%;top:50%;--z:${z}">${t}</div></div>`;
const cue = (c, t, s = 0) => `<div class="cue"><div class="cue__t ${c} s${s}">${t}</div></div>`;
const pt = (c, sub = '') => `<div class="pt t2 n2 ${c}" style="--by:#ffd23d">${IMG}<i class="pt__cd" style="transform:scaleY(.4)"></i><u></u>${sub}</div>`;
const fh = (c, body) => `<div class="fh fh--me ${c}">${body}</div>`;
const lock = (ov) => `<div class="bar bar--lock"><i class="ghost"></i><i class="fill" style="transform:scaleX(.7)"></i>${ov}<u></u><u></u><span>1234 <em class="sh">+56</em> <em class="rg">+7/giây</em></span></div>`;
const two = '<div class="fh__two"><div class="bar bar--spin"><i class="fill"></i><span>45%</span></div><div class="bar bar--rage is-full"><i class="fill" style="transform:scaleX(.9)"></i><span>Nộ</span></div></div>';
const HIT = ['is-fired', 'is-struck', 'is-dead', 'is-frz is-struck', 'is-frz is-fired', 'is-dead is-fired', 'is-hitby is-fired', 'is-hitby is-struck is-fired'];
const GRAD = ['ov ov--burn', 'shield'].flatMap((k) => ['scaleX(.005)', 'scaleX(.012)', 'scaleX(.028)', 'scaleX(.05)', 'scaleX(.2)', 'translateX(40%) scaleX(.2)', 'translateX(97.2%) scaleX(.028)'].map((t) => lock(`<i class="${k}" style="transform-origin:0 50%;transform:${t}"></i>`))).join('');
const LOW = [['.0073544', '2.78721%', '.0278721'], ['.0440233', '36.1619%', '.012'], ['.0440233', '55.9383%', '.0050']].map(([b, x, p]) => `<div class="bar bar--lock"><i class="ghost" style="transform:scaleX(.0437)"></i><i class="fill" style="transform:scaleX(.0352)"></i><i class="ov ov--burn" style="transform:translateX(${x}) scaleX(${b})"></i><i class="ov ov--psn" style="transform:translateX(0%) scaleX(${p})"></i><i class="shield"></i><u></u><u></u><span>13</span></div>`).join('') + two;
/** [html, 1 nếu là lớp ghép thẳng vào khung hình chính] */
export const STEPS = [
  // Dải màu chuyển là nặng nhất (200-430 ms một chương trình), và cắt theo góc bo ra nhiều chương trình khác nhau: vạch nằm lọt lòng thanh,
  // đè lên mép, hay hẹp tới mức nằm trọn trong góc. Để chung một bước cho GPU dịch song song.
  // Trúng đòn (is-hit) thì thanh đang rung nằm lớp riêng, lại thêm một bộ nữa.
  [fh('', GRAD) + `<div class="fh fh--foe is-hit">${GRAD}</div>`],
  [['me is-hit is-low', 'me is-low', 'foe is-hit is-notch', 'foe is-hit is-low'].map((c) => `<div class="fh fh--${c}">${LOW}</div>`).join('')],
  [fh('is-low', `<div class="fh__top">${IMG.replace('<img', '<img class="fh__face"')}<div class="fh__name"><b>Tên</b></div><div class="fh__st"><span class="st">Độc 3</span></div></div>${lock('')}${two}<div class="strip">${pt('', `<div class="pt pt--in t1">${IMG}</div>`)}${pt('is-hitby')}</div>`)],
  [fh('', `<div class="strip">${HIT.map((c) => pt(c)).join('')}</div><div class="feed on">${IMG}<i>▸</i><span>đóng băng</span></div>`)],
  // Bộ lọc màu và thanh đang rung ghép thẳng vào khung hình chính; qua lớp mờ thì lại là chương trình khác. Nên để rõ, chỉ thu còn vài điểm ảnh ở góc.
  [fh('', `<div class="strip">${HIT.map((c) => pt(c, `<div class="pt pt--in t1 ${c}">${IMG}</div>`)).join('')}</div>`), 1],
  [fh('is-hit is-low', lock('<i class="shield" style="transform:scaleX(.3)"></i>') + two), 1],
  ['<div class="arcs"><i style="--c:#ff5b3a;opacity:1;transform:translate(300px,200px) rotate(.5rad) scale(2,1)"></i><b style="opacity:1;color:#ffd23d;transform:translate(300px,200px) scale(1.2)">+12%</b></div>' + num('n-dmg', '1234567890') + num('n-dmg n-crit n-me', '1234567890', 2.3) + num('n-sh', '123', 1.6) + num('n-heal', '+12') + num('n-stun', 'Choáng x3')],
  [cue('cue--notch', 'Khoá địch sắp bung!') + cue('cue--stance', 'Bạn bám được thành!') + cue('cue--edge', 'ĐÚNG BÀI!') + cue('cue--combo', 'Cối xay gió!') + '<div class="chain on lv1 hit"><b>x12</b><span>Liên hoàn</span></div><div class="chain on lv4 hit"><b>x45</b><span>THẦN THÁNH</span></div>'],
  [cue('cue--ult', 'PHƯỢNG HOÀNG NIẾT BÀN')], [cue('cue--ko', 'BUNG!') + cue('cue--ko cue--lost', 'CẠN SỨC!', 1)],
];

let job = null;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Đợi n khung thật. Đếm khung chứ không đếm giờ: lúc GPU đang dịch thì khung ngừng ra, đếm giờ sẽ gỡ mẫu trước khi nó kịp được vẽ. */
const frames = async (n) => { for (let i = 0; i < n; i++) await Promise.race([new Promise((ok) => requestAnimationFrame(ok)), wait(1000)]); };
/** Chạy một lần cho cả trang; gọi lại thì trả về cùng lời hứa. Mỗi mẫu ở lại đủ lâu để hoạt ảnh CSS đi hết các chặng tô. */
export const warmPaint = () => (job ||= (async () => {
  const live = [];
  for (const [html, top] of STEPS) {
    while (document.hidden) await wait(300); // trang ẩn thì không vẽ, làm nóng cũng vô ích
    const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = `position:fixed;inset:0;z-index:98;pointer-events:none;contain:strict;${top ? 'transform:scale(.03);transform-origin:0 0' : 'opacity:.01'}`; d.innerHTML = html; document.body.append(d);
    live.push(Promise.all([frames(24), wait(400)]).then(() => d.remove())); await frames(5);
  }
  await Promise.all(live);
})().catch((e) => console.warn('làm nóng CSS', e.message)));
