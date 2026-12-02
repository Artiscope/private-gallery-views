import { TextureLoader, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Metres per repeat of the oak floor maps (planks 7cm by 49cm in
// herringbone), from scripts/make-floor.py and public/textures/floor.json.
export const FLOOR_TILE = [1.5839, 1.3859];

export async function loadSurfaceTextures(renderer) {
  const loader = new TextureLoader();
  const [oak, oakRough, oakNormal, plaster] = await Promise.all([
    loader.loadAsync('/textures/oak-floor-colour.jpg'),
    loader.loadAsync('/textures/oak-floor-rough.jpg'),
    loader.loadAsync('/textures/oak-floor-normal.jpg'),
    loader.loadAsync('/textures/plaster.jpg'),
  ]);
  // Colour images are sRGB; the roughness and normal maps are plain data.
  for (const t of [oak, plaster]) t.colorSpace = SRGBColorSpace;
  for (const t of [oak, oakRough, oakNormal, plaster]) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  return { oak, oakRough, oakNormal, plaster };
}

// A soft dark oval, used to fake the contact shadow under things.
export function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

// A vertical fade from full at the top to nothing, for the warm glow that
// spills down the wall from the shadow gap.
export function topGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// A fade from solid at one edge to nothing, used for soft contact shading
// where walls meet the floor.
export function edgeFadeTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.3, 'rgba(0,0,0,0.45)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  return new CanvasTexture(c);
}

// A soft round glow, bright in the middle.
export function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// A fade from solid at the left edge to nothing at the right, for the soft
// shading that gathers in the vertical corners of a room.
export function sideFadeTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 4;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.25, 'rgba(0,0,0,0.45)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 4);
  return new CanvasTexture(c);
}

// The scallop of light a ceiling wall-washer throws down a wall, worked out
// from the light itself rather than drawn by hand: a lamp set into the
// ceiling `out` metres from the wall, aimed at the wall at `aimY`, with a
// soft-edged beam. Returns an alpha mask covering `width` metres of wall,
// floor to ceiling, brightest where the light is strongest.
export function scallopTexture({ height, width = 3, out = 0.8, aimY = 1.0, beam = 46 } = {}) {
  const W = 128, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const L = [0, height - 0.02, out];
  const aim = [0 - L[0], aimY - L[1], 0 - L[2]];
  const al = Math.hypot(...aim);
  const dir = aim.map((v) => v / al);
  const cosOuter = Math.cos((beam * Math.PI) / 180);
  const values = new Float32Array(W * H);
  let max = 0;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W - 0.5) * width;
      const y = (1 - (j + 0.5) / H) * height;
      const v = [x - L[0], y - L[1], -L[2]];
      const r2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
      const r = Math.sqrt(r2);
      const cosd = (v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / r;
      let cone = Math.min(1, Math.max(0, (cosd - cosOuter) / (1 - cosOuter)));
      cone = cone * cone * (3 - 2 * cone);
      // Fade to nothing towards the sides, so the edge of the patch never shows.
      const side = Math.min(1, (0.5 - Math.abs((i + 0.5) / W - 0.5)) / 0.18);
      const e = (cone * (L[2] / r) * side * side * (3 - 2 * side)) / Math.max(r2, 0.05);
      values[j * W + i] = e;
      if (e > max) max = e;
    }
  }
  for (let k = 0; k < W * H; k++) {
    // Ease the very top so the peak by the ceiling does not glare.
    const a = Math.pow(values[k] / (max || 1), 0.75);
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = 255;
    img.data[k * 4 + 3] = Math.round(Math.min(1, a) * 255);
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// The footsteps marker: a pair of shoe prints, toes towards the top of the
// image, drawn white on transparent so it can be tinted brass. Each print is
// the ball of the foot, the narrow waist of the sole and a separate heel.
export function footstepsTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const m = 256 / 0.62;                         // pixels per metre; the canvas is 62cm across
  g.fillStyle = '#ffffff';
  const ell = (x, y, rx, ry, a) => {
    g.beginPath();
    g.ellipse(128 + x * m, 128 + y * m, rx * m, ry * m, a, 0, Math.PI * 2);
    g.fill();
  };
  for (const [side, ox, oy] of [[-1, -0.075, 0.06], [1, 0.075, -0.06]]) {
    const a = side * 0.1;                       // toes turned out a little
    const at = (dx, dy) => [ox + dx * Math.cos(a) - dy * Math.sin(a), oy + dx * Math.sin(a) + dy * Math.cos(a)];
    ell(...at(side * 0.005, -0.05), 0.047, 0.072, a);
    ell(...at(-side * 0.004, 0.025), 0.03, 0.06, a);
    ell(...at(0, 0.112), 0.037, 0.04, a);
  }
  return new CanvasTexture(c);
}
