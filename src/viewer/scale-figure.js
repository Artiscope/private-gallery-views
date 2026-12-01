// A faint standing figure, 175cm tall, placed beside a work to show its size.
import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from 'three';

export const FIGURE_HEIGHT = 1.75;
const ASPECT = 0.32; // width to height

function silhouette() {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 500;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  // Head
  g.beginPath(); g.ellipse(80, 38, 23, 29, 0, 0, Math.PI * 2); g.fill();
  // Neck, shoulders, body and legs, as one calm shape.
  g.beginPath();
  g.moveTo(70, 64); g.lineTo(90, 64); g.lineTo(92, 80);
  g.bezierCurveTo(124, 84, 138, 92, 140, 118);   // right shoulder
  g.lineTo(146, 250); g.lineTo(134, 254); g.lineTo(124, 140);
  g.lineTo(122, 262); g.lineTo(112, 490); g.lineTo(88, 490); g.lineTo(82, 286);
  g.lineTo(78, 286); g.lineTo(72, 490); g.lineTo(48, 490); g.lineTo(38, 262);
  g.lineTo(36, 140); g.lineTo(26, 254); g.lineTo(14, 250); g.lineTo(20, 118);
  g.bezierCurveTo(22, 92, 36, 84, 68, 80);       // left shoulder
  g.closePath();
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildScaleFigure() {
  const mesh = new Mesh(
    new PlaneGeometry(FIGURE_HEIGHT * ASPECT, FIGURE_HEIGHT),
    new MeshBasicMaterial({ map: silhouette(), color: '#2a211c', transparent: true, opacity: 0.55, depthWrite: false }),
  );
  mesh.visible = false;
  mesh.renderOrder = 5;
  return mesh;
}

// Stands the figure just in front of the wall, beside the work.
export function placeFigure(mesh, placement) {
  const [cx, , cz] = placement.centre;
  const [nx, , nz] = placement.normal;
  // Along the wall, to the visitor's left of the work, which stays clear of
  // the details panel on wide screens.
  const lx = -nz, lz = nx;
  const along = placement.width / 2 + 0.25 + (FIGURE_HEIGHT * ASPECT) / 2;
  mesh.position.set(cx + lx * along + nx * 0.35, FIGURE_HEIGHT / 2, cz + lz * along + nz * 0.35);
  mesh.rotation.set(0, Math.atan2(nx, nz), 0);
}
