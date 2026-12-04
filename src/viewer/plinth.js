// The modern room's black plinth, standing where the classic room has its
// velvet bench: a matte black block with a shallow tray on top, and a soft
// shadow where it meets the floor.
import { Group, Mesh, BoxGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial } from 'three';
import { ROOM } from './layout.js';
import { softShadowTexture } from './textures.js';

export function buildPlinth() {
  const { x, z, length, depth, seatTop: h } = ROOM.bench;
  const g = new Group();
  const black = new MeshStandardMaterial({ color: '#232120', roughness: 0.82, metalness: 0 });
  const block = new Mesh(new BoxGeometry(length, h, depth), black);
  block.position.y = h / 2;
  g.add(block);
  const trayMat = new MeshStandardMaterial({ color: '#0c0b0b', roughness: 0.55, metalness: 0 });
  const tray = new Mesh(new BoxGeometry(length * 0.72, 0.035, depth * 0.68), trayMat);
  tray.position.y = h + 0.0175;
  g.add(tray);
  // Soft dark contact where the block meets the floor.
  const shadow = new Mesh(
    new PlaneGeometry(length + 0.7, depth + 0.7),
    new MeshBasicMaterial({ map: softShadowTexture(), transparent: true, depthWrite: false, opacity: 0.95 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  shadow.renderOrder = 1;
  g.add(shadow);
  g.position.set(x, 0, z);
  g.name = 'bench';
  return g;
}
