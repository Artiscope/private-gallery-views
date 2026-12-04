// Colours taken from a company's logo, for the pages its viewers see
// (owner's choice, 4 December 2026):
//   - the page background: a deep shade of the logo's main colour;
//   - the accent (main buttons, small labels): the logo's main colour,
//     made light enough to read, unless the company chose its own accent;
//   - the tile behind the logo: light behind dark lettering, none behind
//     light lettering, so the logo always reads.
// Worked out once per logo in the browser and kept for the visit.
const HOUSE_BRASS = '#c9a35c';
const cache = new Map();

const hex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

// Reads the logo: its most telling colour, and how light its lettering is.
function readLogo(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, w, h);
        const px = g.getImageData(0, 0, w, h).data;
        // A solid background in the file (say a white box) is its corners' colour.
        const at = (x, y) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]]; };
        const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)].filter((p) => p[3] > 200);
        const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 40;
        const box = corners.length === 4 && corners.every((p) => near(p, corners[0])) ? corners[0] : null;
        // Ink: the logo's own marks, not its box, not see-through.
        const buckets = new Map();
        let inkL = 0, inkN = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 128) continue;
          const p = [px[i], px[i + 1], px[i + 2]];
          if (box && near(p, box)) continue;
          const [hue, s, l] = toHsl(p);
          inkL += lum(p); inkN += 1;
          if (s < 0.25 || l < 0.12 || l > 0.92) continue;
          const key = Math.round(hue / 30) % 12;
          const b = buckets.get(key) ?? { n: 0, r: 0, g: 0, bl: 0, w: 0 };
          const weight = s * (1 - Math.abs(l - 0.5));
          b.n += 1; b.w += weight; b.r += p[0] * weight; b.g += p[1] * weight; b.bl += p[2] * weight;
          buckets.set(key, b);
        }
        const best = [...buckets.values()].sort((a, b) => b.w - a.w)[0];
        resolve({
          main: best && best.n > 3 ? [best.r / best.w, best.g / best.w, best.bl / best.w] : null,
          inkLight: inkN ? inkL / inkN > 0.4 : false,
          box: box ? box.slice(0, 3) : null,
        });
      } catch { resolve(null); }   // a picture we may not read: house colours
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// The colours for one company's pages, or null to keep the house colours.
export async function logoColours(gallery) {
  if (!gallery?.logo) return null;
  const key = gallery.id || gallery.logo;
  if (!cache.has(key)) cache.set(key, readLogo(gallery.logo));
  const read = await cache.get(key);
  if (!read) return null;
  const out = {};
  if (read.main) {
    const [h, s] = toHsl(read.main);
    // A deep shade of the logo's colour, quiet enough for long reading.
    out.panel = hex(fromHsl(h, Math.min(s, 0.5), 0.14));
    // The accent: the logo's colour, lightened until dark text reads on it.
    const chosen = /^#[0-9a-f]{6}$/i.test(gallery.accent_colour || '') && gallery.accent_colour.toLowerCase() !== HOUSE_BRASS;
    if (!chosen) {
      let [, , l] = toHsl(read.main);
      let acc = read.main;
      const ink = fromHsl(h, Math.min(s, 0.5), 0.14);
      while (contrast(acc, ink) < 4.5 && l < 0.9) { l += 0.04; acc = fromHsl(h, Math.max(s, 0.35), l); }
      out.accent = hex(acc);
    }
  }
  // Light lettering with no box of its own sits straight on the dark page.
  // A box of its own keeps that colour, so the edges never show.
  out.tile = read.box ? hex(read.box) : (read.inkLight ? 'transparent' : 'var(--plaster)');
  return out;
}
