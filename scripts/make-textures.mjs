// Makes the room's surface textures, so nothing is downloaded from elsewhere.
// The floor now comes from scripts/make-floor.py (colour, roughness and
// normal maps); the oak written here is no longer used by the room.
//   oak-herringbone.jpg  dark oak planks laid in herringbone, tiles seamlessly
//   plaster.jpg          faint soft mottling for the plaster walls
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { colours } from '../src/theme.js';

const OUT = 'public/textures';
mkdirSync(OUT, { recursive: true });

// Small repeatable random numbers.
const hash = (a, b, c = 0) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

// ---------- Herringbone oak ----------
// Plank width W metres, length n * W. Pattern geometry is worked out in
// "plank units" then turned 45 degrees. The tile repeats every M steps one
// way and N chains the other way, so the texture wraps without a seam.
export const FLOOR = { W: 0.09, n: 6, M: 16, N: 3 };
const { W, n, M, N } = FLOOR;
const tileX = M * Math.SQRT2 * W;           // metres
const tileY = N * n * Math.SQRT2 * W;       // metres
const PX = 1024;
const PY = Math.round((PX * tileY) / tileX);

function findPlank(qx, qy) {
  const c0 = Math.floor((qx - qy) / (2 * n));
  for (const c of [c0, c0 - 1, c0 + 1]) {
    const x = qx - c * n;
    const y = qy + c * n;
    let k = Math.floor(y);
    if (x >= k && x < k + n) return { c, k, t: 0, along: x - k, across: y - k };
    k = Math.floor(x);
    if (y >= k + 1 && y < k + 1 + n) return { c, k, t: 1, along: y - k - 1, across: x - k };
  }
  return null;
}

const mod = (a, m) => ((a % m) + m) % m;
const oak = [1, 3, 5].map((i) => parseInt(colours.oak.slice(i, i + 2), 16) / 255);
const floor = Buffer.alloc(PX * PY * 3);
for (let py = 0; py < PY; py++) {
  for (let px = 0; px < PX; px++) {
    const wx = ((px + 0.5) / PX) * tileX / W;
    const wy = ((py + 0.5) / PY) * tileY / W;
    const qx = (wx - wy) / Math.SQRT2;
    const qy = (wx + wy) / Math.SQRT2;
    const p = findPlank(qx, qy);
    let shade = 1;
    let warm = 0;
    if (p) {
      const id = [mod(p.k, M), mod(p.c, N), p.t];
      const tone = 0.86 + hash(...id) * 0.26;            // plank to plank
      warm = (hash(id[0] + 7, id[1], id[2]) - 0.5) * 0.12;
      const phase = hash(id[0], id[1] + 3, id[2]) * 50;
      // Fine grain running along the plank.
      const grain = 0.94
        + 0.05 * Math.sin((p.across * 7.0 + phase) * Math.PI * 2 + Math.sin(p.along * 1.3 + phase) * 1.6)
        + 0.03 * Math.sin((p.across * 23.0 + phase * 2) * Math.PI * 2);
      shade = tone * grain;
      // Seams between planks.
      const edge = Math.min(p.across, 1 - p.across, p.along, n - p.along);
      if (edge < 0.035) shade *= 0.62;
      else if (edge < 0.07) shade *= 0.88;
    }
    const i = (py * PX + px) * 3;
    floor[i] = Math.min(255, oak[0] * shade * (1 + warm) * 255);
    floor[i + 1] = Math.min(255, oak[1] * shade * 255);
    floor[i + 2] = Math.min(255, oak[2] * shade * (1 - warm) * 255);
  }
}
await sharp(floor, { raw: { width: PX, height: PY, channels: 3 } })
  .jpeg({ quality: 88, mozjpeg: true }).toFile(`${OUT}/oak-herringbone.jpg`);

// ---------- Plaster ----------
// Wrapping value noise, mostly near white, multiplied by the wall colour.
const S = 512;
const lattice = (x, y, f, seed) => hash(mod(x, f), mod(y, f), seed);
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y, f, seed) {
  const gx = (x / S) * f, gy = (y / S) * f;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const tx = smooth(gx - x0), ty = smooth(gy - y0);
  const a = lattice(x0, y0, f, seed), b = lattice(x0 + 1, y0, f, seed);
  const c = lattice(x0, y0 + 1, f, seed), d = lattice(x0 + 1, y0 + 1, f, seed);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
const plaster = Buffer.alloc(S * S * 3);
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const v = 0.5 * noise(x, y, 4, 1) + 0.3 * noise(x, y, 12, 2) + 0.2 * noise(x, y, 48, 3);
    const g = Math.round((0.94 + v * 0.06) * 255);
    const i = (y * S + x) * 3;
    plaster[i] = g; plaster[i + 1] = g; plaster[i + 2] = g;
  }
}
await sharp(plaster, { raw: { width: S, height: S, channels: 3 } })
  .jpeg({ quality: 90 }).toFile(`${OUT}/plaster.jpg`);

writeFileSync(`${OUT}/textures.json`, `${JSON.stringify({ floorTileMetres: [tileX, tileY] }, null, 2)}\n`);
console.log('floor tile', tileX.toFixed(3), 'x', tileY.toFixed(3), 'm at', PX, 'x', PY, 'px');
