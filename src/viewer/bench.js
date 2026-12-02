// A low bench in green velvet on slim brass feet, with a soft shadow. The
// cushion has soft upholstered edges and a piped seam round its top and
// foot, the detail that makes it read as a made piece of furniture.
import {
  Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, CylinderGeometry, PlaneGeometry, MeshBasicMaterial,
  TubeGeometry, CatmullRomCurve3, Vector3,
} from 'three';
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
  const radius = 0.06;
  const cushion = new Mesh(new RoundedBoxGeometry(length, cushionH, depth, 6, radius), velvet);
  cushion.position.y = seatTop - cushionH / 2;
  g.add(cushion);

  // Piping along the two seams, following the rounded edge of the cushion.
  const piping = new MeshPhysicalMaterial({
    color: '#1f3a33', roughness: 0.7, metalness: 0, sheen: 1, sheenRoughness: 0.5, sheenColor: '#5d8a7c',
  });
  const inset = radius * 0.29;
  for (const y of [seatTop - inset, seatTop - cushionH + inset]) {
    const pts = roundedRect(length / 2 - inset, depth / 2 - inset, radius * 0.75, 10)
      .map(([px, pz]) => new Vector3(px, y, pz));
    const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, true), 240, 0.0045, 6, true), piping);
    tube.userData.fine = true;
    g.add(tube);
  }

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

// Points round a rectangle with rounded corners, centred on the origin.
function roundedRect(hx, hz, r, steps) {
  const pts = [];
  const corners = [[hx - r, hz - r, 0], [-(hx - r), hz - r, Math.PI / 2], [-(hx - r), -(hz - r), Math.PI], [hx - r, -(hz - r), 1.5 * Math.PI]];
  for (const [cx, cz, a0] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}
