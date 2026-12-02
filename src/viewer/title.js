// The exhibition title, lettered on the entrance wall above the works, as a
// gallery paints its title on the wall: the gallery's name in small spaced
// capitals, the title beneath it in the serif. Dark lettering on the white
// wall. Nothing is shown if the viewing has no title.
import { Mesh, PlaneGeometry, MeshStandardMaterial, CanvasTexture, SRGBColorSpace } from 'three';
import { ROOM } from './layout.js';

const W = 6;            // metres across the lettering's canvas
const H = 1;            // and its height

export function buildTitleWall({ title, galleryName }) {
  if (!title?.trim()) return null;
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = Math.round((2048 * H) / W);
  const g = c.getContext('2d');
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const px = c.width / W;           // pixels per metre
  const draw = () => {
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = '#2a2320';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    if (galleryName?.trim()) {
      g.font = `600 ${Math.round(0.06 * px)}px 'Hanken Grotesk', sans-serif`;
      g.letterSpacing = `${Math.round(0.06 * px * 0.22)}px`;
      g.fillText(galleryName.trim().toUpperCase(), c.width / 2, 0.2 * px);
    }
    g.letterSpacing = '0px';
    // The title: as large as fits, up to letters about 26cm tall.
    let size = 0.26 * px;
    g.font = `400 ${size}px Newsreader, serif`;
    while (g.measureText(title).width > c.width * 0.94 && size > 0.06 * px) {
      size *= 0.94;
      g.font = `400 ${size}px Newsreader, serif`;
    }
    g.fillText(title.trim(), c.width / 2, 0.2 * px + size * 1.25);
    t.needsUpdate = true;
  };
  draw();
  if (document.fonts?.load) {
    Promise.all([
      document.fonts.load("600 26px 'Hanken Grotesk'"),
      document.fonts.load('400 80px Newsreader'),
    ]).then(draw).catch(() => {});
  }
  const mesh = new Mesh(new PlaneGeometry(W, H), new MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0 }));
  // On the entrance wall, facing down the room, above the tallest works.
  mesh.position.set((ROOM.main.minX + ROOM.main.maxX) / 2, ROOM.height - 0.18 - H / 2, ROOM.main.maxZ - 0.004);
  mesh.rotation.y = Math.PI;
  mesh.renderOrder = 2;
  return mesh;
}
