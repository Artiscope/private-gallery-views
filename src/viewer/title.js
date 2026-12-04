// The welcome lettered on the lobby wall beside the portal (owner's
// request, 4 December 2026): only the company's name in small spaced
// capitals and, large beneath it, "Welcome, [viewer]" ("Welcome" for a
// public show). Left-aligned, black on white, as a gallery letters its
// walls. The exhibition's details are on the card inside the gallery.
import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from 'three';

const W = 2.2;          // metres across the lettering's canvas
const H = 0.9;          // and its height

export function buildTitleWall({ galleryName, welcome = {} }) {
  const name = galleryName?.trim() || '';
  const who = welcome.name?.trim() || '';
  const greeting = who ? `Welcome, ${who}` : 'Welcome';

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
    if (name) {
      const s = 0.07;
      y += s * px;
      g.font = `600 ${Math.round(s * px)}px Archivo, sans-serif`;
      g.letterSpacing = `${Math.round(s * px * 0.22)}px`;
      g.fillStyle = '#1a1a1a';
      g.fillText(name.toUpperCase(), 0, y);
      g.letterSpacing = '0px';
      y += 0.12 * px;
    }
    // The greeting as large as fits, up to letters about 27cm tall.
    let size = 0.27;
    g.font = `600 ${Math.round(size * px)}px Archivo, sans-serif`;
    while (g.measureText(greeting).width > canvas.width && size > 0.1) {
      size *= 0.94;
      g.font = `600 ${Math.round(size * px)}px Archivo, sans-serif`;
    }
    y += size * px;
    g.fillStyle = '#141414';
    g.fillText(greeting, 0, y);
    t.needsUpdate = true;
  };
  draw();
  if (document.fonts?.load) document.fonts.load('600 26px Archivo').then(draw).catch(() => {});
  const mesh = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({
    map: t, transparent: true, depthWrite: false,
  }));
  mesh.renderOrder = 4;
  mesh.userData.width = W;
  mesh.userData.height = H;
  return mesh;
}
