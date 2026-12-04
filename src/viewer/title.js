// The exhibition title, lettered on the foyer wall above the doorway into
// the gallery: the company's name in small spaced capitals, the title
// beneath it, in brushed silver on the black wall (owner's choice,
// 4 December 2026). With no title, the company's name alone is lettered, a
// little larger.
import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from 'three';

const W = 4.6;          // metres across the lettering's canvas
const H = 1.1;          // and its height

export function buildTitleWall({ title, galleryName }) {
  const name = galleryName?.trim() || '';
  const heading = title?.trim() || '';
  if (!name && !heading) return null;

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
    // Halo-lit: first a soft warm light round the letters, as if lit from
    // behind and thrown on the wall, then the crisp silver letters on top.
    for (const halo of [true, false]) letters(halo);
    t.needsUpdate = true;
  };
  const letters = (halo) => {
    g.shadowColor = halo ? 'rgba(255,232,200,0.85)' : 'transparent';
    g.shadowBlur = halo ? 0.09 * px : 0;
    // Brushed silver: bright along the top of each letter, cooler below.
    const ink = g.createLinearGradient(0, 0, 0, canvas.height);
    ink.addColorStop(0, '#f2f3f4');
    ink.addColorStop(0.55, '#c3c7cb');
    ink.addColorStop(1, '#9ea3a8');
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const fit = (text, size, weight) => {
      g.font = `${weight} ${size}px Archivo, sans-serif`;
      while (g.measureText(text).width > canvas.width * 0.94 && size > 0.05 * px) {
        size *= 0.94;
        g.font = `${weight} ${size}px Archivo, sans-serif`;
      }
      return size;
    };
    if (heading) {
      if (name) {
        const s = Math.round(0.075 * px);
        g.font = `600 ${s}px Archivo, sans-serif`;
        g.letterSpacing = `${Math.round(s * 0.22)}px`;
        g.fillText(name.toUpperCase(), canvas.width / 2, 0.3 * px);
        g.letterSpacing = '0px';
      }
      // The title: as large as fits, up to letters about 28cm tall.
      const size = fit(heading, 0.28 * px, 600);
      g.fillText(heading, canvas.width / 2, (name ? 0.3 * px : 0.2 * px) + size * 1.2);
    } else {
      const s = Math.round(0.12 * px);
      g.font = `600 ${s}px Archivo, sans-serif`;
      g.letterSpacing = `${Math.round(s * 0.2)}px`;
      g.fillText(name.toUpperCase(), canvas.width / 2, 0.62 * px);
      g.letterSpacing = '0px';
    }
  };
  draw();
  if (document.fonts?.load) {
    Promise.all([document.fonts.load('600 26px Archivo'), document.fonts.load('600 80px Archivo')]).then(draw).catch(() => {});
  }
  const mesh = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({
    map: t, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mesh.renderOrder = 2;
  return mesh;
}
