// The exhibition as gallery wall text, lettered in black on the white foyer
// wall beside the portal (owner's choice B, 4 December 2026): the
// company's name in small spaced capitals, the title large beneath it
// (over two lines if long), then "Works by" and the artists. Left-aligned,
// as a gallery letters its walls. With no title, the company's name alone.
// Beneath, the welcome (owner's request, 4 December 2026): "Welcome,
// [viewer]", then the salesperson's note and their name.
import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from 'three';

const W = 2.2;          // metres across the lettering's canvas
const H = 2.3;          // and its height

// "Works by ...": each artist once, up to four, then "and N more".
function artistsLine(artists) {
  const names = [...new Set(artists.map((a) => a?.trim()).filter(Boolean))];
  if (!names.length) return '';
  if (names.length === 1) return `Works by ${names[0]}`;
  const shown = names.slice(0, 4);
  const more = names.length - shown.length;
  return more > 0
    ? `Works by ${shown.join(', ')} and ${more} more`
    : `Works by ${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

export function buildTitleWall({ title, galleryName, artists = [], welcome = {} }) {
  const name = galleryName?.trim() || '';
  const heading = title?.trim() || '';
  if (!name && !heading) return null;
  const byline = artistsLine(artists);

  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = Math.round((2048 * H) / W);
  const g = canvas.getContext('2d');
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const px = canvas.width / W;      // pixels per metre
  const draw = () => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    let y = 0;
    const line = (text, size, weight, colour, spacing = 0) => {
      g.font = `${weight} ${Math.round(size * px)}px Archivo, sans-serif`;
      g.letterSpacing = `${Math.round(size * px * spacing)}px`;
      g.fillStyle = colour;
      g.fillText(text, 0, y);
      g.letterSpacing = '0px';
    };
    if (name) { y += 0.07 * px; line(name.toUpperCase(), 0.062, 600, '#1a1a1a', 0.22); }
    if (heading) {
      // The title in letters about 27cm tall, broken over two lines if it
      // is too wide, and made smaller only if it still does not fit.
      let size = 0.27;
      const fits = (s, text) => { g.font = `600 ${Math.round(s * px)}px Archivo, sans-serif`; return g.measureText(text).width <= canvas.width; };
      const words = heading.split(/\s+/);
      let lines = [heading];
      if (!fits(size, heading) && words.length > 1) {
        let best = null;
        for (let i = 1; i < words.length; i++) {
          const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
          g.font = `600 ${Math.round(size * px)}px Archivo, sans-serif`;
          const wide = Math.max(g.measureText(a).width, g.measureText(b).width);
          if (!best || wide < best.wide) best = { wide, lines: [a, b] };
        }
        lines = best.lines;
      }
      while (lines.some((l) => !fits(size, l)) && size > 0.08) size *= 0.94;
      y += name ? 0.1 * px : 0;
      for (const l of lines) { y += size * 1.05 * px; line(l, size, 600, '#141414'); }
    }
    if (byline) { y += 0.14 * px; line(byline, 0.08, 500, '#4a4744'); }
    const who = welcome.name?.trim();
    const note = welcome.note?.trim();
    if (who || note) y += 0.12 * px;
    if (who) { y += 0.15 * px; line(`Welcome, ${who}`, 0.15, 600, '#141414'); }
    if (note) {
      // The note in a comfortable measure, at most five lines.
      const size = 0.095;
      g.font = `400 ${Math.round(size * px)}px Archivo, sans-serif`;
      const words = note.split(/\s+/);
      const lines = [];
      let cur = '';
      for (const w of words) {
        const next = cur ? `${cur} ${w}` : w;
        if (g.measureText(next).width > canvas.width && cur) { lines.push(cur); cur = w; } else cur = next;
      }
      if (cur) lines.push(cur);
      if (lines.length > 5) { lines.length = 5; lines[4] = `${lines[4].replace(/\s+\S*$/, '')}…`; }
      y += 0.04 * px;
      for (const l of lines) { y += size * 1.5 * px; line(l, size, 400, '#2a2826'); }
      if (welcome.sign) { y += 0.11 * px; line(welcome.sign, 0.07, 500, '#5a5652'); }
    }
    t.needsUpdate = true;
  };
  draw();
  if (document.fonts?.load) {
    Promise.all([document.fonts.load('600 26px Archivo'), document.fonts.load('500 26px Archivo')]).then(draw).catch(() => {});
  }
  const mesh = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({
    map: t, transparent: true, depthWrite: false,
  }));
  mesh.renderOrder = 4;
  mesh.userData.width = W;
  mesh.userData.height = H;
  return mesh;
}
