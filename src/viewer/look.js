// Drag to look around. Gentle and limited: no fast spins, and the view
// never tips too far up or down.
export function attachLook(camera, element, onChange) {
  camera.rotation.order = 'YXZ';
  let yaw = camera.rotation.y;
  let pitch = camera.rotation.x;
  let dragging = null;

  const apply = () => {
    camera.rotation.set(pitch, yaw, 0);
    onChange();
  };

  const down = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = { x: e.clientX, y: e.clientY, id: e.pointerId };
    element.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const speed = 2.2 / Math.max(element.clientHeight, 1); // radians per screen height
    yaw += (e.clientX - dragging.x) * speed;
    pitch += (e.clientY - dragging.y) * speed;
    pitch = Math.max(-0.55, Math.min(0.45, pitch));
    dragging.x = e.clientX;
    dragging.y = e.clientY;
    apply();
  };
  const up = (e) => {
    if (dragging && e.pointerId === dragging.id) dragging = null;
  };

  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', up);

  return {
    set(newYaw, newPitch) { yaw = newYaw; pitch = newPitch; apply(); },
    dispose() {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
    },
  };
}
