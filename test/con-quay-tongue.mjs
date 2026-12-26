// Đè một thứ tiếng lên dữ liệu trước khi chạy bất kỳ kiểm tra nào: CQ_LANG=en node --import ./test/con-quay-tongue.mjs test/con-quay-sim.mjs
// Không có trình duyệt nên chỗ nào js/lang.js đụng tới trang thì thay bằng vật giả. CQ_LANG trống hoặc 'vi' thì giữ chữ gốc.
const L = process.env.CQ_LANG;
if (L && L !== 'vi') {
  const el = { style: {}, append() {}, getAttribute() { return null; }, setAttribute() {}, addEventListener() {}, firstChild: null, nodeType: 1 }, had = ['location', 'localStorage', 'window', 'document', 'MutationObserver'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  put('location', { href: 'https://x/?lang=' + L, search: '?lang=' + L }); put('localStorage', { getItem: () => null, setItem() {} }); put('window', globalThis); put('document', { documentElement: {}, head: el, body: el, createElement: () => ({ ...el }) }); put('MutationObserver', class { observe() {} }); const first = { nodeType: 3, data: 'Chơi tiếp', nextSibling: null }; el.firstChild = first; // một chữ trên trang, để đoạn thay chữ chạy thật
  await import('../games/con-quay/js/lang.js');
  if (first.data === 'Chơi tiếp') throw new Error('js/lang.js không thay chữ trên trang'); globalThis.CQ_TONGUE = L; for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
}
