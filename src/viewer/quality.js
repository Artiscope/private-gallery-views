// Keeps the room smooth on slower phones. It times how long a frame takes
// and, if that is too slow, quietly lowers sharpness first, then switches
// off the subtlest effects (floor sheen, ceiling halos and the like, marked
// `userData.fine`). The visitor never sees a setting.
export function createQuality({ renderer, scene, camera, smallTouch, onChange }) {
  const startRatio = renderer.getPixelRatio();
  // Sharpness steps, from the starting value down to a floor of 0.75.
  const ratios = [...new Set([startRatio, startRatio * 0.8, Math.min(startRatio, 1), 0.85, 0.75]
    .map((r) => Math.round(r * 100) / 100))]
    .filter((r) => r <= startRatio && r >= 0.75)
    .sort((a, b) => b - a);
  let step = 0;
  let fineOn = true;
  // Time budget per frame for our own drawing, leaving room for the browser.
  // Generous, so a brief busy moment while loading does not cost sharpness.
  const budget = smallTouch ? 24 : 16;

  const fine = [];
  scene.traverse((o) => { if (o.userData.fine) fine.push(o); });
  const setFine = (on) => { fineOn = on; fine.forEach((o) => { o.visible = on; }); };

  // Draws a few frames and waits for the graphics chip to finish them.
  function timeFrames(n = 8) {
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t = performance.now();
    for (let i = 0; i < n; i++) renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return (performance.now() - t) / n;
  }

  function stepDown() {
    if (step < ratios.length - 1) {
      step++;
      renderer.setPixelRatio(ratios[step]);
      onChange?.();
      return true;
    }
    if (fineOn) { setFine(false); onChange?.(); return true; }
    return false;
  }

  // Before the visitor enters: try the room and settle on a level.
  // The first frames are always slow (pictures being sent to the graphics
  // chip), so warm up first and judge on the best of three tries.
  function calibrate() {
    timeFrames(4);
    timeFrames(4);
    for (let i = 0; i < 6; i++) {
      const ms = Math.min(timeFrames(), timeFrames(), timeFrames());
      if (ms <= budget) break;
      if (!stepDown()) break;
    }
  }

  // While walking: if frames stay slow for about a second, step down again.
  const recent = [];
  function noteFrame(ms) {
    if (ms > 250) return; // the tab was hidden or paused, not a slow frame
    recent.push(ms);
    if (recent.length < 40) return;
    const avg = recent.reduce((s, v) => s + v, 0) / recent.length;
    recent.length = 0;
    if (avg > (smallTouch ? 40 : 24)) stepDown();
  }

  return {
    calibrate, noteFrame, stepDown,
    describe: () => ({ pixelRatio: renderer.getPixelRatio(), fineEffects: fineOn, budgetMs: budget }),
  };
}
