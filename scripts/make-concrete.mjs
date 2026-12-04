// Makes the modern room's poured concrete floor, generated as the agreed
// sample was (scripts/reference/modern-room-sample.py), so nothing is
// downloaded: a warm grey with broad cloudy trowelled patches, long faint
// trowel sweeps, a fine grain, and slab joints along the tile's edges.
//   public/textures/concrete-colour.jpg  colour
//   public/textures/concrete-rough.jpg   roughness (the sheen comes and goes
//                                        with the finish, as on a real floor)
// One tile covers TILE metres square and repeats without a seam; the joints
// fall where tiles meet, so slabs are TILE metres across.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const TILE = 3.4;          // metres; slab size
const PX = 1024;           // pixels across a tile (about 3.3mm each)

const fract = (v) => v - Math.floor(v);
const hash = (ix, iz, seed) => fract(Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453);
const mod = (a, m) => ((a % m) + m) % m;
// Value noise that repeats every `period` lattice cells, so the tile wraps.
function vnoise(x, z, period, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const h = (a, b) => hash(mod(a, period[0]), mod(b, period[1]), seed);
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
// Broad soft patches with finer ones inside them, about -1 to 1. u and v run
// 0 to 1 across the tile; each layer has a whole number of cells per tile.
function clouds(u, v, seed, cells = [2, 4, 8, 16, 36]) {
  let out = 0, amp = 1, tot = 0;
  cells.forEach((n, k) => {
    out += amp * (vnoise(u * n + 0.37 * k, v * n - 0.61 * k, [n, n], seed + k) - 0.5);
    tot += amp; amp *= 0.62;
  });
  return (2 * out) / tot;
}

const colour = Buffer.alloc(PX * PX * 3);
const rough = Buffer.alloc(PX * PX);
const base = [172, 167, 160];           // warm grey, as in the owner's photo
const jointPx = 1.6;                    // joint width in pixels (about 5mm)
for (let y = 0; y < PX; y++) {
  for (let x = 0; x < PX; x++) {
    const u = x / PX, v = y / PX;
    const warp = clouds(u + 0.31, v + 0.17, 5, [2, 4, 8]);
    const big = clouds(mod(u + 0.08 * warp, 1), mod(v + 0.06 * warp, 1), 1);
    // Long trowel sweeps run across the room (along u).
    const sweep = vnoise(u * 3 + 0.9 * big, v * 22, [3, 22], 9) - 0.5;
    const grain = hash(x, y, 3) - 0.5;
    let tone = 1 + 0.15 * big + 0.05 * sweep + 0.035 * grain;
    // Slab joints along two edges of the tile: fine and soft.
    const dj = Math.min(x, PX - x, y, PX - y);
    const joint = Math.max(0, 1 - dj / jointPx);
    tone *= 1 - 0.28 * joint;
    const i = (y * PX + x) * 3;
    colour[i] = Math.max(0, Math.min(255, base[0] * tone * (1 + 0.012 * big)));
    colour[i + 1] = Math.max(0, Math.min(255, base[1] * tone));
    colour[i + 2] = Math.max(0, Math.min(255, base[2] * tone * (1 - 0.012 * big)));
    // Smoother (shinier) where the trowel worked longest; joints are matte.
    const gloss = Math.max(0, Math.min(1, 0.5 + 0.35 * big - 0.2 * sweep));
    const r = 0.62 - 0.22 * gloss + 0.25 * joint;
    rough[y * PX + x] = Math.round(Math.max(0, Math.min(1, r)) * 255);
  }
}
await sharp(colour, { raw: { width: PX, height: PX, channels: 3 } }).jpeg({ quality: 88 }).toFile('public/textures/concrete-colour.jpg');
await sharp(rough, { raw: { width: PX, height: PX, channels: 1 } }).jpeg({ quality: 90 }).toFile('public/textures/concrete-rough.jpg');
writeFileSync('public/textures/concrete.json', `${JSON.stringify({ tileMetres: TILE }, null, 2)}\n`);
console.log('concrete tile', TILE, 'm at', PX, 'px');
