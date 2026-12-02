// A few real lights for the whole room, plus a soft reflection map so the
// oak floor and brass pick up warm highlights without a real-time mirror.
import {
  HemisphereLight, SpotLight, Scene, Mesh, BoxGeometry, MeshBasicMaterial,
  BackSide, PlaneGeometry, CircleGeometry, PMREMGenerator, Color,
} from 'three';
import { ROOM } from './layout.js';

// Downlights down the middle of the main room and one in the side room.
// The ceiling cans in room.js are drawn at these same points.
export const DOWNLIGHTS = [[0, -2.3], [0, -5.4], [0, -8.7], [ROOM.side.minX + 2.5, -2.7]];

export function addLights(scene) {
  // Soft fill so the walls between the pools of light never go grey.
  scene.add(new HemisphereLight('#fff8f0', '#6b5038', 2.1));

  // The room lights point down, so they pool on the floor and leave the
  // walls to the wall-washers above each work (see artworks.js). This is
  // what gives the walls their soft rise and fall of light.
  for (const [x, z] of DOWNLIGHTS) {
    const l = new SpotLight('#fff1e2', 22, 0, 0.8, 1, 2);
    l.position.set(x, ROOM.height - 0.05, z);
    l.target.position.set(x, 0, z);
    scene.add(l, l.target);
  }

  // A soft wash on the feature wall, where the lead work will hang.
  const wash = new SpotLight('#ffd8b8', 24, 0, 0.85, 1, 2);
  wash.position.set(0, ROOM.height - 0.2, ROOM.main.minZ + 5);
  wash.target.position.set(0, 1.7, ROOM.main.minZ);
  scene.add(wash, wash.target);

  // A downlight over the bench so the velvet reads green, not black.
  const benchLight = new SpotLight('#ffe6c8', 30, 0, 0.42, 0.9, 2);
  benchLight.position.set(ROOM.bench.x, ROOM.height - 0.05, ROOM.bench.z + 0.4);
  benchLight.target.position.set(ROOM.bench.x, 0, ROOM.bench.z);
  scene.add(benchLight, benchLight.target);
}

// A tiny stand-in room, dark with warm strips where the real one has its
// light sources. Rendered once into an environment map.
export function makeEnvironment(renderer) {
  const env = new Scene();
  const box = new Mesh(new BoxGeometry(8, 4, 12), new MeshBasicMaterial({ color: new Color('#120d0b'), side: BackSide }));
  box.position.set(0, 2, 0);
  env.add(box);
  const warm = new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(2.2) });
  // Shadow gap strips along the top of each long wall.
  for (const sx of [-1, 1]) {
    const strip = new Mesh(new PlaneGeometry(12, 0.08), warm);
    strip.position.set(sx * 3.98, 3.95, 0);
    strip.rotation.y = -sx * Math.PI / 2;
    env.add(strip);
  }
  // Downlights.
  for (const z of [-2.4, 2.2]) for (const x of [-2.4, 0, 2.4]) {
    const d = new Mesh(new CircleGeometry(0.12, 16), warm);
    d.rotation.x = Math.PI / 2;
    d.position.set(x, 3.98, z);
    env.add(d);
  }
  // Faint glow off the plaster walls.
  const wallGlow = new MeshBasicMaterial({ color: new Color('#3b3128') });
  for (const sx of [-1, 1]) {
    const w = new Mesh(new PlaneGeometry(12, 3), wallGlow);
    w.position.set(sx * 3.96, 1.8, 0);
    w.rotation.y = -sx * Math.PI / 2;
    env.add(w);
  }
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.02, 0.1, 30);
  pmrem.dispose();
  return target.texture;
}
