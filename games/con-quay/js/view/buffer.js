// Vùng vẽ thật của WebGL có thể nhỏ hơn canvas: máy hết bộ nhớ đồ hoạ thì trình duyệt cấp nửa cỡ mà canvas.width vẫn đọc ra cỡ đã xin.
// three.js đặt khung nhìn theo canvas.width nên hình phóng gấp đôi từ góc dưới trái. Đọc cỡ thật ngay sau khi đổi cỡ, rồi vẽ đúng ở độ nét thấp hơn.
/** set(dpr) đổi cỡ máy vẽ r. Trả về dpr thật sự dùng được. */
export function fitBuffer(r, dpr, set) {
  set(dpr); const gl = r.getContext(), c = r.domElement;
  for (let i = 0; i < 4; i++) { const k = gl.drawingBufferWidth / c.width; if (!(k > 0 && k < 0.99)) break; dpr *= k; console.warn(`vùng vẽ bị cấp nhỏ: ${gl.drawingBufferWidth} thay vì ${c.width}`); set(dpr); }
  return dpr;
}
