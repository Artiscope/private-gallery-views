# Draws reference/modern-room-agreed-sample.png: the look agreed with the owner for
# the "modern" room on 3 December 2026. A picture of the target, not part of the site.
# Run: python3 modern-room-sample.py 3000 2000 6 out.png   (needs numpy and Pillow)
# A small light-and-shadow drawing of the "modern" room style, to show the
# target look. Not the gallery itself: a picture worked out from the same
# kind of sums a 3D program uses (spotlights, soft shadows, a floor sheen).
import sys, numpy as np
from PIL import Image, ImageFilter
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (360, 240)
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 2
rng = np.random.default_rng(7)
HW, DEPTH, WALL_H, CEIL = 2.7, 9.0, 3.0, 3.7   # half width, back wall at z=-DEPTH

boxes, mats = [], []     # each box: (min xyz, max xyz); material: dict
def box(lo, hi, **m): boxes.append((np.array(lo, float), np.array(hi, float))); mats.append(m)

frames = []
def frame(wall, along, w, h, cy=1.58, d=0.06):
    if wall == 'L': lo, hi = (-HW, cy - h / 2, along - w / 2), (-HW + d, cy + h / 2, along + w / 2)
    if wall == 'R': lo, hi = (HW - d, cy - h / 2, along - w / 2), (HW, cy + h / 2, along + w / 2)
    if wall == 'B': lo, hi = (along - w / 2, cy - h / 2, -DEPTH), (along + w / 2, cy + h / 2, -DEPTH + d)
    box(lo, hi, kind='frame', wall=wall, w=w, h=h, tone=0.42 + 0.1 * (len(frames) % 3))
    frames.append((wall, along, cy, h))

frame('L', -3.4, 0.85, 1.32, 1.5); frame('L', -5.7, 0.5, 0.82, 1.52); frame('L', -7.3, 0.26, 0.42, 1.55); frame('L', -7.68, 0.26, 0.42, 1.55)
frame('B', 0.3, 0.98, 1.3, 1.48)
frame('R', -7.7, 0.42, 0.72, 1.5); frame('R', -6.9, 0.55, 0.9, 1.5); frame('R', -5.35, 0.6, 0.74, 1.52); frame('R', -4.5, 0.62, 0.8, 1.52); frame('R', -3.55, 0.7, 0.9, 1.55)
n_occ_frames = len(boxes)
box((1.55, 0, -5.3), (2.35, 0.84, -3.95), kind='flat', a=0.035)                 # the plinth
box((1.66, 0.84, -5.1), (2.24, 0.88, -4.2), kind='flat', a=0.02)               # a dark tray on it
box((-HW, 0, -4.62), (-HW + 0.06, WALL_H, -4.48), kind='flat', a=0.03)        # black upright on the left wall
box((-HW, 0, -1.7), (-HW + 0.05, 2.3, 0.2), kind='flat', a=0.015)            # dark doorway near the camera
n_occ = len(boxes)
for z in np.arange(0.2, -DEPTH + 0.6, -0.95): box((-HW - 1, 3.34, z - 0.09), (HW + 1, CEIL, z + 0.09), kind='flat', a=0.03)   # ceiling beams
box((-1.98, 3.0, -DEPTH + 1.1), (-1.92, 3.06, 2), kind='flat', a=0.02); box((1.92, 3.0, -DEPTH + 1.1), (1.98, 3.06, 2), kind='flat', a=0.02)  # tracks
box((-1.95, 3.0, -DEPTH + 1.1), (1.95, 3.06, -DEPTH + 1.16), kind='flat', a=0.02)
box((-0.4, 3.22, -4.6), (0.4, 3.4, -3.8), kind='flat', a=0.09)                # ceiling unit
box((-0.1, 3.42, -4.4), (0.1, CEIL, 2), kind='flat', a=0.22)                 # pale duct along the ceiling

# One spotlight per work (two share the small pair), on the tracks, aimed just above the work.
lights = []
def spot(pos, aim, power=1.0, inner=6, outer=46): lights.append((np.array(pos, float), np.array(aim, float), power, np.cos(np.radians(inner)), np.cos(np.radians(outer))))
for wall, along, cy, h in frames:
    if wall == 'L': spot((-1.95, 2.97, along + 0.12), (-HW, cy + 0.3, along))
    if wall == 'R': spot((1.95, 2.97, along + 0.12), (HW, cy + 0.3, along))
    if wall == 'B': spot((along, 2.97, -DEPTH + 1.13), (along, cy + 0.3, -DEPTH), 1.3)
for p, aim, *_ in lights:                                                       # the fittings themselves
    d = (aim - p); d /= np.linalg.norm(d); c = p + np.array([0, 0.05, 0])
    box(c - np.array([0.05, 0.07, 0.16]), c + np.array([0.05, 0.02, 0.16]), kind='flat', a=0.015)

def trace(o, d):
    """Nearest hit of rays (o, d). Returns t, normal, id (-1 room shell, else box index)."""
    n = len(o); t = np.full(n, 1e9); nrm = np.zeros((n, 3)); idx = np.full(n, -1)
    inv = 1.0 / np.where(np.abs(d) < 1e-9, 1e-9, d)
    shell = [(0, -HW, 1), (0, HW, -1), (1, 0.0, 1), (1, CEIL, -1), (2, -DEPTH, 1), (2, 4.0, -1)]
    for ax, c, s in shell:
        tt = (c - o[:, ax]) * inv[:, ax]; ok = (tt > 1e-4) & (tt < t) & (d[:, ax] * s < 0)
        t = np.where(ok, tt, t); nrm[ok] = 0; nrm[ok, ax] = s; idx[ok] = -1
    for i, (lo, hi) in enumerate(boxes):
        t1 = (lo - o) * inv; t2 = (hi - o) * inv
        tn = np.minimum(t1, t2); tf = np.maximum(t1, t2)
        near = tn.max(1); far = tf.min(1); ok = (near < far) & (near > 1e-4) & (near < t)
        if not ok.any(): continue
        ax = tn.argmax(1); t = np.where(ok, near, t); idx[ok] = i
        nn = np.zeros((n, 3)); nn[np.arange(n), ax] = -np.sign(d[np.arange(n), ax]); nrm[ok] = nn[ok]
    return t, nrm, idx

def blocked(p, ldir, dist):
    """True where something stands between p and the light (frames, plinth, upright)."""
    inv = 1.0 / np.where(np.abs(ldir) < 1e-9, 1e-9, ldir); out = np.zeros(len(p), bool)
    for lo, hi in boxes[:n_occ]:
        t1 = (lo - p) * inv; t2 = (hi - p) * inv
        near = np.minimum(t1, t2).max(1); far = np.maximum(t1, t2).min(1)
        out |= (near < far) & (far > 1e-3) & (near < dist - 1e-3)
    return out


# ---------- soft cloudy patterns, for poured concrete and hand-finished plaster ----------
def _hash(ix, iz, seed):
    h = np.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453
    return h - np.floor(h)
def vnoise(x, z, seed=0.0):
    ix, iz = np.floor(x), np.floor(z); fx, fz = x - ix, z - iz
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz)
    a, b = _hash(ix, iz, seed), _hash(ix + 1, iz, seed); c, d = _hash(ix, iz + 1, seed), _hash(ix + 1, iz + 1, seed)
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
def clouds(x, z, seed=0.0):
    """Broad soft patches with finer ones inside them, between about -1 and 1."""
    out = 0; amp = 1.0; tot = 0
    for k, scale in enumerate([0.38, 0.9, 2.1, 4.6, 11.0]):
        out = out + amp * (vnoise(x * scale + 13.7 * k, z * scale * 0.82 - 7.3 * k, seed + k) - 0.5); tot += amp; amp *= 0.64
    return 2 * out / tot

PX = None  # width of one picture dot at one metre, set with the camera

def floor_look(p, t, d):
    """Colour and sheen of the poured floor at points p (seen along d from distance t)."""
    x, z = p[:, 0], p[:, 2]
    warp = clouds(x * 0.6 + 40, z * 0.6, 5.0)
    big = clouds(x + 0.5 * warp, z + 0.4 * warp, 1.0)                          # cloudy trowelled patches
    sweep = vnoise(x * 0.55 + 0.8 * big, z * 3.4, 9.0) - 0.5                   # long faint trowel sweeps
    fine = _hash(np.floor(x * 260), np.floor(z * 260), 3.0) - 0.5             # the grain of the surface
    foot = np.clip(t * PX / np.clip(-d[:, 1], 0.04, 1), 1e-4, None)            # how much floor one dot covers
    fine = fine * np.clip(0.004 / foot, 0, 1)
    tone = 1 + 0.26 * big + 0.09 * sweep + 0.05 * fine
    # Fine joints where the slabs were poured, almost invisible until the light catches them.
    def joint(dist, w=0.006): return np.clip(np.clip(w / 2 + foot / 2 - np.abs(dist), 0, np.minimum(w, foot)) / foot, 0, 1)
    j = np.maximum.reduce([joint(z + 2.9), joint(z + 6.3), joint(x + 0.95), joint(x - 1.05)])
    tone = tone * (1 - 0.22 * j)
    base = np.array([0.49, 0.447, 0.397])                                     # warm grey, as in the photo
    rgb = base[None, :] * tone[:, None] * (1 + 0.02 * big[:, None] * np.array([1, 0, -1]))
    gloss = np.clip(1.15 + 0.7 * big - 0.4 * sweep, 0.3, 2.0) * (1 - 0.6 * j)   # the sheen comes and goes with the finish
    return rgb, gloss

def albedo(p, nrm, idx, t, d):
    n = len(p); y = p[:, 1]
    plaster = 1 + 0.018 * clouds(p[:, 0] * 1.3 + p[:, 2] * 1.3, y * 1.3, 21.0)
    a = np.array([0.835, 0.812, 0.778])[None, :] * plaster[:, None]            # soft white walls
    shell = idx == -1
    a[shell & (y > WALL_H)] = 0.016
    a[shell & (nrm[:, 1] < -0.5)] = 0.010
    a[shell & (np.abs(nrm[:, 1]) < 0.5) & (y < 0.018)] *= 0.35                  # the shadow gap at the foot of the wall
    floor = shell & (nrm[:, 1] > 0.5); gloss = np.zeros(n)
    if floor.any():
        rgb, g = floor_look(p[floor], t[floor], d[floor]); a[floor] = rgb; gloss[floor] = g
    for i, m in enumerate(mats):
        sel = idx == i
        if not sel.any(): continue
        if m['kind'] == 'flat': a[sel] = m['a'] * np.array([1.0, 0.98, 0.95]); continue
        lo, hi = boxes[i]; q = p[sel]; nn = nrm[sel]; w, h = m['w'], m['h']
        u = (q[:, 2] - lo[2]) if m['wall'] in 'LR' else (q[:, 0] - lo[0]); v = q[:, 1] - lo[1]
        front = np.abs(nn[:, 0]) > 0.5 if m['wall'] in 'LR' else np.abs(nn[:, 2]) > 0.5
        e = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))
        mount = 0.13 * min(w, h) + 0.03
        paper = m['tone'] + 0.07 * (v / h) + 0.03 * clouds(u * 6, v * 6, 30.0 + i)   # a quiet stand-in for the picture
        bevel = np.where(np.abs(e - mount) < 0.004, 0.72, 1.0)                        # the cut edge of the mount
        g = np.where(e < 0.022, 0.028, np.where(e < mount, 0.9 * bevel, paper))
        g = np.where(front, g, 0.028)
        a[sel] = g[:, None] * np.array([1.0, 0.985, 0.96])
    return a, floor, gloss

LAMP = np.array([1.0, 0.94, 0.84])      # warm gallery lamps
BOUNCE = np.array([1.0, 0.955, 0.895])  # light that has come off the warm floor and walls

def direct(p, nrm, soft=True):
    out = np.zeros(len(p))
    for lp, aim, power, ci, co in lights:
        axis = aim - lp; axis /= np.linalg.norm(axis)
        ns = SAMPLES if soft else 1
        for s in range(ns):
            j = lp + (rng.normal(0, 0.045, 3) if ns > 1 else 0)
            L = j - p; dist = np.linalg.norm(L, axis=1); ld = L / dist[:, None]
            cosn = np.clip((nrm * ld).sum(1), 0, None); cs = (-ld * axis).sum(1)
            cone = np.clip((cs - co) / (ci - co), 0, 1); cone = cone ** 2.2 * (3 - 2 * cone) + 0.05 * np.clip((cs - 0.2) / 0.8, 0, 1)
            e = 3.5 * power * cone * cosn / (dist * dist + 0.15)
            lit = e > 2e-4
            if soft and lit.any():
                sh = np.zeros(len(p), bool); sh[lit] = blocked(p[lit] + nrm[lit] * 2e-3, ld[lit], dist[lit]); e = np.where(sh, 0, e)
            out += e / ns
    return out

def shade(p, nrm, idx, t, d, soft=True):
    a, floor, gloss = albedo(p, nrm, idx, t, d)
    wallness = np.exp(-np.minimum(HW - np.abs(p[:, 0]), p[:, 2] + DEPTH) / 1.4)
    depth = np.clip((p[:, 2] + DEPTH) / (DEPTH + 1.5), 0, 1)                   # 0 at the far wall, 1 by the camera
    fill = (0.15 + 0.10 * wallness + 0.03 * np.clip(1 - p[:, 1] / 3.0, 0, 1)) * (1.08 - 0.5 * depth ** 1.3)
    fill = np.where(p[:, 1] > WALL_H + 0.02, 0.10 * (1 + 2.2 * (np.abs(nrm[:, 2]) > 0.5)), fill)
    near = np.minimum(np.minimum(np.where(nrm[:, 1] > 0.5, 9, p[:, 1]), HW - np.abs(p[:, 0])), p[:, 2] + DEPTH)
    near = np.clip(near, 0, None)
    crease = 1 - 0.30 * np.exp(-near / 0.16) - 0.10 * np.exp(-near / 0.7)        # corners and wall feet sit darker
    lo, hi = boxes[n_occ_frames]
    dx = np.maximum(np.maximum(lo[0] - p[:, 0], p[:, 0] - hi[0]), 0); dz = np.maximum(np.maximum(lo[2] - p[:, 2], p[:, 2] - hi[2]), 0)
    foot = np.where(floor, 1 - 0.5 * np.exp(-np.hypot(dx, dz) / 0.2) - 0.12 * np.exp(-np.hypot(dx, dz) / 0.8), 1)
    spill = np.where(floor, 0.75 + 0.9 * np.exp(-np.minimum(HW - np.abs(p[:, 0]), p[:, 2] + DEPTH) / 1.1) + 0.35 * (1 - depth), 1.0)
    fill = fill * spill
    dl = direct(p, nrm, soft)
    return a * (dl[:, None] * LAMP + (fill * crease * foot)[:, None] * BOUNCE), floor, gloss

eye = np.array([-0.15, 1.45, 1.1]); fov = np.radians(75)
ys, xs = np.mgrid[0:H, 0:W]; asp = W / H; tx = np.tan(fov / 2); PX = 2 * tx / W
jx, jy = rng.random((H, W)), rng.random((H, W))                                  # tiny offsets smooth every edge
d = np.stack([(2 * (xs + jx) / W - 1) * tx, (1 - 2 * (ys + jy) / H) * tx / asp + 0.012, -np.ones((H, W))], -1).reshape(-1, 3)
d /= np.linalg.norm(d, axis=1)[:, None]; o = np.broadcast_to(eye, d.shape).copy()
t, nrm, idx = trace(o, d); p = o + d * t[:, None]
col, floor, gloss = shade(p, nrm, idx, t, d)

# The floor's sheen: a soft mirror of the room, stronger at a low angle and where the finish is smoother.
refl = np.zeros((len(p), 3))
if floor.any():
    fo = p[floor] + np.array([0, 2e-3, 0]); fo[:, 0] = np.clip(fo[:, 0], -HW + 2e-3, HW - 2e-3); fo[:, 2] = np.clip(fo[:, 2], -DEPTH + 2e-3, 3.9); fd = d[floor] * np.array([1, -1, 1])
    fd = fd + rng.normal(0, 0.012, fd.shape); fd /= np.linalg.norm(fd, axis=1)[:, None]
    t2, n2, i2 = trace(fo, fd); c2, _, _ = shade(fo + fd * t2[:, None], n2, i2, t2 + t[floor], fd, soft=False)
    fres = 0.012 + 0.30 * (1 - np.clip(-d[floor][:, 1], 0, 1)) ** 5
    refl[floor] = c2 * (fres * gloss[floor])[:, None]
R = refl.reshape(H, W, 3)
def _gauss(arr, r):
    r = max(0.6, float(r)); k = int(r * 3) + 1; xs_ = np.arange(-k, k + 1); g = np.exp(-xs_ ** 2 / (2 * r * r)); g /= g.sum()
    out = np.pad(arr, ((k, k), (0, 0), (0, 0)), mode='edge')
    out = sum(g[i] * out[i:i + arr.shape[0]] for i in range(2 * k + 1))
    out = np.pad(out, ((0, 0), (k, k), (0, 0)), mode='edge')
    return sum(g[i] * out[:, i:i + arr.shape[1]] for i in range(2 * k + 1))
def blur(arr, r):
    """A soft blur of an H x W x 3 picture, radius r dots. Wide blurs are worked out on a smaller copy."""
    f = int(r // 5)
    if f < 2: return _gauss(arr, r)
    h, w = arr.shape[:2]; ph, pw = (-h) % f, (-w) % f
    a = np.pad(arr, ((0, ph), (0, pw), (0, 0)), mode='edge')
    small = a.reshape(a.shape[0] // f, f, a.shape[1] // f, f, 3).mean((1, 3))
    small = _gauss(small, r / f)
    big = np.repeat(np.repeat(small, f, 0), f, 1)[:h, :w]
    return _gauss(big, f * 0.6)
R = 0.25 * blur(R, W / 150) + 0.75 * blur(R, W / 30)                              # part crisp, part smeared, like satin concrete
lin = col.reshape(H, W, 3) + R

# The lamps themselves: a small bright lens on each fitting.
for lp, aim, power, ci, co in lights:
    q = lp + np.array([0, -0.03, 0]) - eye
    if q[2] >= -0.3: continue
    sx = (q[0] / -q[2] / tx + 1) / 2 * W; sy = (1 - (q[1] / -q[2] - 0.012) * asp / tx) / 2 * H
    if -q[2] < 2.2: continue
    rad = max(0.8, 0.012 / -q[2] / PX)
    yy, xx = np.mgrid[0:H, 0:W]; g = np.exp(-((xx - sx) ** 2 + (yy - sy) ** 2) / (2 * rad * rad))
    lin += g[..., None] * LAMP * 0.9

# Photographic finish: a soft halo round the brightest light, a gentle curve, a little grain.
bright = np.clip(lin - 0.62, 0, None)
lin = lin + 0.22 * blur(bright, W / 38) + 0.10 * blur(bright, W / 12)
lin = lin * 1.04
x = np.clip(lin, 0, None); lin = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14)          # filmic curve
img = np.clip(lin, 0, 1) ** (1 / 2.2)
yy, xx = np.mgrid[0:H, 0:W]; r2 = ((xx / W - 0.5) * 2) ** 2 + ((yy / H - 0.52) * 2) ** 2
img = img * (1 - 0.20 * np.clip(r2, 0, 2) / 2)[..., None]
img = img + rng.normal(0, 0.0065, (H, W, 1)) + rng.normal(0, 0.002, (H, W, 3))
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(sys.argv[4] if len(sys.argv) > 4 else 'test.png')
