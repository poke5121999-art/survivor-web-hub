// Luồng phụ tính các ảnh lớn lúc vào game, bắt đầu khi phần lớn mã còn đang tải: ảnh nhiễu, lòng chảo, mặt đường (sân cần ngay), rồi tấm hình hạt và hiệu ứng món.
// Nhập bằng import() kèm ?v= của chính tệp này: importmap không có tác dụng trong luồng phụ, mà địa chỉ phải trùng với trang thì mới dùng chung bộ đệm.
const v = self.location.search, n = +(self.name || 0), run = (it) => { let q; do q = it.next(); while (!q.done); return q.value; }, canvas = (w, h) => new OffscreenCanvas(w, h), send = (k, o, t) => postMessage({ k, ...o }, t);
const rest = Promise.all([import('./sigcells.js' + v)]), { noisePixels, atlasPixels } = await import('./grain.js' + v);
if (n) { const pix = import('./wokpixels.js' + v), noise = run(noisePixels()); send('noise', { d: noise }); const { wokPixels, asphaltPixels } = await pix, wok = wokPixels(n, noise), m = n * 0.75, asph = asphaltPixels(m, noise); send('wok', { wok, asph, n, m }, /* m: cỡ mặt đường, khớp keep(asphaltMap, ...) trong arena-chao.js */ [wok.buffer, asph.buffer]); }
{ const d = new Uint8Array(768 * 768 * 4); run(atlasPixels(d, canvas)); send('atlas', { d }, [d.buffer]); }
{ const [{ cells, CELL }] = await rest, b = run(cells(canvas)).transferToImageBitmap(); send('cells', { b, at: { ...CELL } }, [b]); }
close();
