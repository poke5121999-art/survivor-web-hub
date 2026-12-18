import * as THREE from 'three';

// Một model input cho mọi trò: chuột và chạm như nhau. Space = nhấn, mũi tên = dời con trỏ ảo.
// down/released chỉ đúng trong khung có sự kiện; endFrame() xoá chúng.
export const input = {
  down: false, held: false, released: false,
  ground: new THREE.Vector3(),
  screen: new THREE.Vector2(0, 0),   // NDC -1..1
  px: new THREE.Vector2(0, 0),       // pixel CSS
  active: false,                     // đã có con trỏ trên màn hay chưa
  groundY: 0,
  bot: null,                         // test: hàm(dt) -> {x,y,down} ghi đè input thật
};

const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const keys = { left: 0, right: 0, up: 0, down: 0 };
let el = null, pendingDown = false, pendingUp = false, pressCount = 0;

function setPx(x, y) {
  const r = el.getBoundingClientRect();
  input.px.set(x - r.left, y - r.top);
  input.screen.set((input.px.x / r.width) * 2 - 1, -(input.px.y / r.height) * 2 + 1);
  input.active = true;
}

export function bindInput(canvas) {
  el = canvas;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    setPx(e.clientX, e.clientY); pendingDown = true; pressCount++;
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', e => setPx(e.clientX, e.clientY));
  const up = e => { if (pressCount > 0) { pressCount = 0; pendingUp = true; } };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Space') { pendingDown = true; pressCount++; e.preventDefault(); }
    const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.code];
    if (k) { keys[k] = 1; input.active = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => {
    if (e.code === 'Space') { pressCount = 0; pendingUp = true; }
    const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.code];
    if (k) keys[k] = 0;
  });
}

// Gọi đầu mỗi khung, trước update của trò.
export function beginFrame(dt, camera, w, h) {
  if (input.bot) {
    const b = input.bot(dt);
    if (b) {
      input.screen.set(b.x, b.y); input.px.set((b.x + 1) / 2 * w, (1 - b.y) / 2 * h); input.active = true;
      input.down = b.down && !input.held; input.released = !b.down && input.held; input.held = !!b.down;
    } else { input.down = false; input.released = input.held; input.held = false; }
  } else {
    const kx = keys.right - keys.left, ky = keys.up - keys.down;
    if (kx || ky) {
      input.screen.x = THREE.MathUtils.clamp(input.screen.x + kx * dt * 1.6, -1, 1);
      input.screen.y = THREE.MathUtils.clamp(input.screen.y + ky * dt * 1.6, -1, 1);
      input.px.set((input.screen.x + 1) / 2 * w, (1 - input.screen.y) / 2 * h);
    }
    input.down = pendingDown; input.released = pendingUp && !pendingDown;
    if (pendingDown) input.held = true;
    if (pendingUp) { input.held = false; if (pendingDown) input.released = true; }
    pendingDown = pendingUp = false;
  }
  plane.constant = -input.groundY;
  ray.setFromCamera(input.screen, camera);
  ray.ray.intersectPlane(plane, input.ground);
}

export function resetInput() {
  input.down = input.released = input.held = false; pendingDown = pendingUp = false; pressCount = 0;
}
