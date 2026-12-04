// A low bench in deep brown leather, button-tufted, on slim brass feet,
// with a soft shadow (owner's choice A, 4 December 2026). The cushion has
// soft upholstered edges and a piped seam round its top and foot.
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

  // Waxed leather: a soft sheen, with a faint clear coat catching the light.
  const velvet = new MeshPhysicalMaterial({
    color: '#4a2b1f', roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45,
  });
  velvet.userData.reflective = 0.5;
  const radius = 0.06;
  const cushion = new Mesh(new RoundedBoxGeometry(length, cushionH, depth, 6, radius), velvet);
  cushion.position.y = seatTop - cushionH / 2;
  g.add(cushion);

  // Piping along the two seams, following the rounded edge of the cushion.
  const piping = new MeshPhysicalMaterial({ color: '#2e1a12', roughness: 0.45, metalness: 0, clearcoat: 0.3 });
  const inset = radius * 0.29;
  for (const y of [seatTop - inset, seatTop - cushionH + inset]) {
    const pts = roundedRect(length / 2 - inset, depth / 2 - inset, radius * 0.75, 10)
      .map(([px, pz]) => new Vector3(px, y, pz));
    const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, true), 240, 0.0045, 6, true), piping);
    tube.userData.fine = true;
    g.add(tube);
  }

  // Buttons sunk into the top in a diamond pattern.
  const buttonMat = new MeshStandardMaterial({ color: '#24140d', roughness: 0.4, metalness: 0 });
  const buttonGeo = new CylinderGeometry(0.014, 0.014, 0.01, 12);
  for (let row = 0; row < 3; row++) {
    const bz = (row - 1) * (depth / 3.4);
    const cols = row === 1 ? 7 : 6;
    for (let k = 0; k < cols; k++) {
      const bx = (k - (cols - 1) / 2) * (length / 7.6);
      const btn = new Mesh(buttonGeo, buttonMat);
      btn.position.set(bx, seatTop - 0.002, bz);
      btn.userData.fine = true;
      g.add(btn);
    }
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
