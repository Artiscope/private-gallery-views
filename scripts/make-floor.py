"""Makes the oak herringbone floor: colour, roughness and normal maps.

    python3 scripts/make-floor.py

Writes public/textures/oak-floor-colour.jpg, oak-floor-rough.jpg and
oak-floor-normal.jpg, plus the tile size in public/textures/floor.json.
Needs Python 3 with numpy and Pillow. Written in Python because the
project's Node image tool (sharp) is not always installed; the site itself
only loads the finished images.

Planks are 7cm by 49cm, laid in herringbone. Each plank has its own tone,
grain, figure and pores, and a fine bevel at every seam. The pattern tiles
without a seam.
"""
import json
import math
import os
import numpy as np
from PIL import Image

OUT = 'public/textures'
W = 0.07            # plank width, metres
N_LEN = 7           # plank length in plank widths (49cm)
M, NCH = 16, 2      # tile repeats: M steps one way, NCH chains the other
TILE_X = M * math.sqrt(2) * W
TILE_Y = NCH * N_LEN * math.sqrt(2) * W
PX = 1024
PY = round(PX * TILE_Y / TILE_X)
OAK = np.array([0xb4, 0x89, 0x5c]) / 255.0     # natural oak, the house colour


def hash3(a, b, c):
    """Repeatable random numbers in 0..1 from integer arrays."""
    h = (a.astype(np.int64) * 374761393 + b.astype(np.int64) * 668265263 + c.astype(np.int64) * 2147483647) & 0xffffffff
    h = (h ^ (h >> 13)) * 1274126177 & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967295.0


def vnoise(x, y, seed):
    """Smooth value noise."""
    x0 = np.floor(x).astype(np.int64)
    y0 = np.floor(y).astype(np.int64)
    tx = x - x0
    ty = y - y0
    tx = tx * tx * (3 - 2 * tx)
    ty = ty * ty * (3 - 2 * ty)
    s = np.full_like(x0, seed)
    a = hash3(x0, y0, s)
    b = hash3(x0 + 1, y0, s)
    c = hash3(x0, y0 + 1, s)
    d = hash3(x0 + 1, y0 + 1, s)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(x, y, seed, octaves=4):
    v = np.zeros_like(x)
    amp, f, total = 0.5, 1.0, 0.0
    for o in range(octaves):
        v += amp * vnoise(x * f, y * f, seed + o * 17)
        total += amp
        amp *= 0.5
        f *= 2.03
    return v / total


# ---- Herringbone geometry (same method as scripts/make-textures.mjs) ----
yy, xx = np.mgrid[0:PY, 0:PX].astype(np.float64)
wx = (xx + 0.5) / PX * TILE_X / W
wy = (yy + 0.5) / PY * TILE_Y / W
qx = (wx - wy) / math.sqrt(2)
qy = (wx + wy) / math.sqrt(2)

found = np.zeros(wx.shape, bool)
C = np.zeros(wx.shape, np.int64)
K = np.zeros(wx.shape, np.int64)
T = np.zeros(wx.shape, np.int64)
ALONG = np.zeros(wx.shape)
ACROSS = np.zeros(wx.shape)
c0 = np.floor((qx - qy) / (2 * N_LEN)).astype(np.int64)
for dc in (0, -1, 1):
    c = c0 + dc
    x = qx - c * N_LEN
    y = qy + c * N_LEN
    k = np.floor(y).astype(np.int64)
    m0 = ~found & (x >= k) & (x < k + N_LEN)
    C[m0], K[m0], T[m0] = c[m0], k[m0], 0
    ALONG[m0], ACROSS[m0] = (x - k)[m0], (y - k)[m0]
    found |= m0
    k = np.floor(x).astype(np.int64)
    m1 = ~found & (y >= k + 1) & (y < k + 1 + N_LEN)
    C[m1], K[m1], T[m1] = c[m1], k[m1], 1
    ALONG[m1], ACROSS[m1] = (y - k - 1)[m1], (x - k)[m1]
    found |= m1

# Plank identity, wrapped so the tile repeats.
id0 = np.mod(K, M)
id1 = np.mod(C, NCH)
id2 = T
r1 = hash3(id0, id1, id2)
r2 = hash3(id0 + 7, id1, id2)
r3 = hash3(id0, id1 + 3, id2)
r4 = hash3(id0 + 11, id1 + 5, id2)

# Plank-local position in metres.
u = ACROSS * W                    # across the plank
v = ALONG * W                     # along the plank
off = r3 * 50.0

# ---- Wood ----
# Long fine streaks, broader bands, a softly wandering figure, and pores.
streaks = fbm(u * 160 + off, v * 3.0 + off, 1, 4)
bands = fbm(u * 38 + off * 0.7, v * 1.1 + off, 2, 3)
wander = fbm(v * 1.6 + off, u * 3 + off, 3, 3)
figure = np.sin(2 * math.pi * (u * 14 + wander * 1.8 + r4 * 3))
pores = vnoise(u * 900 + off, v * 60 + off, 4)
pores = np.clip((pores - 0.72) / 0.28, 0, 1)

plank_tone = 0.9 + r1 * 0.17                 # plank to plank
warm = (r2 - 0.5) * 0.1                      # a little warmer or cooler
along_shade = 1 + (vnoise(v * 0.8 + off, r1 * 9, 5) - 0.5) * 0.06
tone = plank_tone * along_shade * (
    1 + (streaks - 0.5) * 0.16 + (bands - 0.5) * 0.10 + figure * 0.035 - pores * 0.10
)

# ---- Seams: a fine bevel at every plank edge ----
edge = np.minimum.reduce([u, W - u, v, N_LEN * W - v])
bevel = np.clip(edge / 0.0018, 0, 1)
bevel = bevel * bevel * (3 - 2 * bevel)          # 0 in the seam, 1 on the face
seam_dark = 0.55 + 0.45 * bevel
tone = tone * seam_dark

colour = np.empty(wx.shape + (3,))
colour[..., 0] = OAK[0] * tone * (1 + warm)
colour[..., 1] = OAK[1] * tone
colour[..., 2] = OAK[2] * tone * (1 - warm * 1.2)
# The room's warm lamps add colour of their own, so the wood is laid down a
# little calmer than the house oak, and reads as natural oak once lit.
grey = colour.mean(-1, keepdims=True)
colour = np.clip(grey + (colour - grey) * 0.82, 0, 1)

# ---- Roughness: oiled oak, each plank a little different ----
rough = 0.40 + (r4 - 0.5) * 0.12 + (streaks - 0.5) * 0.08 + pores * 0.12
rough = rough * bevel + 0.85 * (1 - bevel)
rough = np.clip(rough, 0.2, 0.95)

# ---- Normal map from a height field: bevels plus faint grain relief ----
height = bevel * 1.0 + (streaks - 0.5) * 0.06 - pores * 0.04
px_m = TILE_X / PX                                # metres per pixel
gy, gx = np.gradient(height, px_m)
strength = 0.0018                                 # relief depth in metres
nx = -gx * strength
ny = gy * strength                                # image rows run down, texture v runs up
nz = np.ones_like(nx)
norm = np.sqrt(nx * nx + ny * ny + nz * nz)
normal = np.stack([nx / norm, ny / norm, nz / norm], -1)

os.makedirs(OUT, exist_ok=True)
Image.fromarray((colour * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/oak-floor-colour.jpg', quality=90, optimize=True)
r8 = (rough * 255 + 0.5).astype(np.uint8)
Image.fromarray(np.stack([r8, r8, r8], -1)).save(f'{OUT}/oak-floor-rough.jpg', quality=92, optimize=True)
Image.fromarray(((normal * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/oak-floor-normal.jpg', quality=95, optimize=True)
with open(f'{OUT}/floor.json', 'w') as f:
    json.dump({'floorTileMetres': [round(TILE_X, 4), round(TILE_Y, 4)], 'plankCm': [round(W * 100), round(W * N_LEN * 100)]}, f, indent=2)
    f.write('\n')
print(f'floor tile {TILE_X:.4f} x {TILE_Y:.4f} m at {PX} x {PY} px; unmatched pixels: {int((~found).sum())}')
