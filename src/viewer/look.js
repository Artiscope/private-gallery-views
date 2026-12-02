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
  // After a drag, the view glides to a gentle stop rather than halting dead.
  let glide = null;
  const stopGlide = () => { if (glide) cancelAnimationFrame(glide.frame); glide = null; };
  const PITCH_DOWN = -0.45, PITCH_UP = 0.3;   // radians: never tip far up or down

  const apply = () => { camera.rotation.set(pitch, yaw, 0); onChange(); };

  const down = (e) => {
    stopGlide();
    fingers.add(e.pointerId);
    // A second finger (a pinch) is neither a tap nor a look: ignore it.
    if (fingers.size > 1) { press = null; return; }
    if (e.button !== undefined && e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, id: e.pointerId, t: performance.now(), dragging: false, vx: 0, vy: 0, lastT: performance.now() };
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
    const dYaw = (e.clientX - press.lastX) * speed;
    const dPitch = (e.clientY - press.lastY) * speed;
    yaw += dYaw;
    pitch = Math.max(PITCH_DOWN, Math.min(PITCH_UP, pitch + dPitch));
    // Remember how fast the view was turning, for the glide afterwards.
    const now = performance.now();
    const dt = Math.max(8, now - press.lastT);
    press.vx = press.vx * 0.6 + (dYaw / dt) * 0.4;
    press.vy = press.vy * 0.6 + (dPitch / dt) * 0.4;
    press.lastT = now;
    press.lastX = e.clientX;
    press.lastY = e.clientY;
    apply();
  };
  const up = (e) => {
    fingers.delete(e.pointerId);
    if (!press || e.pointerId !== press.id) return;
    const wasTap = !press.dragging && performance.now() - press.t < TAP_TIME;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Glide only if the finger was still moving when it lifted.
    if (press.dragging && !reduced && performance.now() - press.lastT < 80) {
      let vx = Math.max(-0.004, Math.min(0.004, press.vx));
      let vy = Math.max(-0.004, Math.min(0.004, press.vy));
      let last = performance.now();
      const step = (now) => {
        const dt = Math.min(40, now - last);
        last = now;
        yaw += vx * dt;
        pitch = Math.max(PITCH_DOWN, Math.min(PITCH_UP, pitch + vy * dt));
        const keep = Math.pow(0.9, dt / 16);
        vx *= keep; vy *= keep;
        apply();
        if (Math.abs(vx) + Math.abs(vy) > 0.00002) glide.frame = requestAnimationFrame(step);
        else glide = null;
      };
      glide = { frame: requestAnimationFrame(step) };
    }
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
    set(newYaw, newPitch) { stopGlide(); yaw = newYaw; pitch = newPitch; apply(); },
    dispose() {
      stopGlide();
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', cancel);
    },
  };
}
