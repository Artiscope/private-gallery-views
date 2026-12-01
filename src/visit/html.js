// Tiny helpers for writing screens as template strings safely.
const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => map[ch]);

export function framedImage(work, src, alt, { frameWidth = '8px', loading = 'lazy' } = {}) {
  const ratio = `${work.width_cm} / ${work.height_cm}`;
  const cls = work.framed ? 'artwork artwork--framed' : 'artwork';
  const style = `aspect-ratio:${ratio};${work.framed ? `--frame:${esc(work.frame_colour)};--frame-width:${frameWidth};` : ''}`;
  return `<img class="${cls}" style="${style}" src="${esc(src)}" alt="${esc(alt)}" loading="${loading}" decoding="async">`;
}

// Links that should be real email links only when a real address exists.
export const isEmail = (v) => typeof v === 'string' && /^[^\s@[\]]+@[^\s@[\]]+\.[^\s@[\]]+$/.test(v);
