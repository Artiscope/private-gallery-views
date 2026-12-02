// Drag to look around, plus taps (a press without a drag) and mouse hover.
// Gentle and limited: no fast spins, and the view never tips far up or down.
const TAP_MOVE = 6;      // pixels
const TAP_TIME = 500;    // milliseconds

export function attachLook(camera, element, { onChange, onTap, onHover, onDragStart }) {
  camera.rotation.order = 'YXZ';
  let yaw = camera.rotation.y;
  let pitch = camera.rotation.x;
  let press = null;
  const fingers = new Set(); // pointers currently down

  const apply = () => { camera.rotation.set(pitch, yaw, 0); onChange(); };

  const down = (e) => {
    fingers.add(e.pointerId);
    // A second finger (a pinch) is neither a tap nor a look: ignore it.
    if (fingers.size > 1) { press = null; return; }
    if (e.button !== undefined && e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, id: e.pointerId, t: performance.now(), dragging: false };
    element.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!press || e.pointerId !== press.id) {
      if (e.pointerType === 'mouse') onHover?.(e.clientX, e.clientY);
      return;
    }
    if (!press.dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_MOVE) {
      press.dragging = true;
      onDragStart?.();
    }
    if (!press.dragging) return;
    const speed = 2.2 / Math.max(element.clientHeight, 1);
    yaw += (e.clientX - press.lastX) * speed;
    pitch += (e.clientY - press.lastY) * speed;
    pitch = Math.max(-0.55, Math.min(0.45, pitch));
    press.lastX = e.clientX;
    press.lastY = e.clientY;
    apply();
  };
  const up = (e) => {
    fingers.delete(e.pointerId);
    if (!press || e.pointerId !== press.id) return;
    const wasTap = !press.dragging && performance.now() - press.t < TAP_TIME;
    press = null;
    if (wasTap) onTap?.(e.clientX, e.clientY);
  };
  const cancel = (e) => { fingers.delete(e.pointerId); press = null; };

  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', cancel);
  element.addEventListener('pointerleave', () => onHover?.(null));

  return {
    get: () => ({ yaw, pitch }),
    set(newYaw, newPitch) { yaw = newYaw; pitch = newPitch; apply(); },
    dispose() {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', cancel);
    },
  };
}
