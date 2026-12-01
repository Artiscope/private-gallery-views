// A low bench in green velvet on slim brass feet, with a soft shadow.
import { Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, CylinderGeometry, PlaneGeometry, MeshBasicMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM } from './layout.js';
import { softShadowTexture } from './textures.js';

export function buildBench(colours) {
  const { length, depth, seatTop, x, z } = ROOM.bench;
  const g = new Group();
  const cushionH = 0.26;

  const velvet = new MeshPhysicalMaterial({
    color: colours.velvet, roughness: 0.82, metalness: 0,
    sheen: 1, sheenRoughness: 0.45, sheenColor: '#6f9c8d',
  });
  velvet.userData.reflective = 0.3;
  const cushion = new Mesh(new RoundedBoxGeometry(length, cushionH, depth, 4, 0.035), velvet);
  cushion.position.y = seatTop - cushionH / 2;
  g.add(cushion);

  const brass = new MeshStandardMaterial({ color: colours.brass, metalness: 1, roughness: 0.32 });
  brass.userData.reflective = 1;
  const legH = seatTop - cushionH;
  const legGeo = new CylinderGeometry(0.022, 0.016, legH, 20);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new Mesh(legGeo, brass);
    leg.position.set(sx * (length / 2 - 0.12), legH / 2, sz * (depth / 2 - 0.09));
    g.add(leg);
  }

  // Faked contact shadow, baked into a soft texture rather than a real shadow.
  const shadow = new Mesh(
    new PlaneGeometry(length + 0.9, depth + 0.8),
    new MeshBasicMaterial({ map: softShadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.003;
  shadow.renderOrder = 1;
  g.add(shadow);

  g.position.set(x, 0, z);
  g.name = 'bench';
  return g;
}
