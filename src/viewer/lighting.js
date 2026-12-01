// A few real lights for the whole room, plus a soft reflection map so the
// oak floor and brass pick up warm highlights without a real-time mirror.
import {
  HemisphereLight, PointLight, SpotLight, Scene, Mesh, BoxGeometry, MeshBasicMaterial,
  BackSide, PlaneGeometry, CircleGeometry, PMREMGenerator, Color,
} from 'three';
import { ROOM } from './layout.js';

export function addLights(scene) {
  scene.add(new HemisphereLight('#ffe9cc', '#2a1b12', 0.07));

  // Warm lamps down the middle of the main room, and one in the side room.
  const lamps = [[0, -2.6], [0, -6.6], [0, -10.4], [ROOM.side.minX + 2.5, -2.7]];
  for (const [x, z] of lamps) {
    const l = new PointLight('#ffe4c4', 3.2, 0, 2);
    l.position.set(x, 2.9, z);
    scene.add(l);
  }

  // A soft wash on the feature wall, where the lead work will hang.
  const wash = new SpotLight('#ffd8b8', 38, 0, 0.62, 1, 2);
  wash.position.set(0, 3.8, ROOM.main.minZ + 4.2);
  wash.target.position.set(0, 1.7, ROOM.main.minZ);
  scene.add(wash, wash.target);

  // A downlight over the bench so the velvet reads green, not black.
  const benchLight = new SpotLight('#ffe6c8', 30, 0, 0.42, 0.9, 2);
  benchLight.position.set(ROOM.bench.x, 3.95, ROOM.bench.z + 0.4);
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
