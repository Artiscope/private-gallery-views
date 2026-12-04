// A few real lights for the whole room, plus a soft reflection map so the
// oak floor and brass pick up warm highlights without a real-time mirror.
import {
  HemisphereLight, SpotLight, PointLight, Scene, Mesh, BoxGeometry, MeshBasicMaterial,
  BackSide, PlaneGeometry, CircleGeometry, PMREMGenerator, Color,
} from 'three';
import { ROOM, LIVING } from './layout.js';

// Downlights down the middle of the main room, about 4m apart, from near the
// entrance to near the feature wall. The ceiling cans in room.js are drawn
// at these same points. The living room has no downlight: it is lit as a
// home is, by its window, its lamp and a strip of light over the sofa.
export function downlightSpots() {
  const first = -2.3;
  const last = ROOM.main.minZ + 2.3;
  const n = Math.max(2, Math.round((first - last) / 4) + 1);
  return Array.from({ length: n }, (_, i) => [0, first + ((last - first) * i) / (n - 1)]);
}

export function addLights(scene) {
  if (ROOM.style === 'modern') { addModernLights(scene); return; }
  // Daylight from the laylight overhead: a soft, even fill from above, a
  // little warmer where it bounces off the oak.
  scene.add(new HemisphereLight('#fbf8f2', '#8a7258', 2.2));

  // The room lights point down, so they pool on the floor and leave the
  // walls to the wall-washers above each work (see artworks.js). This is
  // what gives the walls their soft rise and fall of light.
  for (const [x, z] of downlightSpots()) {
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

  addLivingLights(scene);
}

// The modern room is dim: the art is the brightest thing in it. Each work's
// spotlight on the track is drawn with the work (artworks.js); here there
// is only a low fill from the pale walls and floor, and a soft wash down
// the middle of the floor from the light bouncing off the lit walls.
function addModernLights(scene) {
  scene.add(new HemisphereLight('#f6f3ee', '#4d4944', 0.6));
  const { main } = ROOM;
  const len = main.maxZ - main.minZ;
  // Only over the far part of the room, so the floor is lighter towards
  // the far wall and darker by the visitor, as in the photograph.
  const n = Math.max(2, Math.round(len / 5));
  for (let i = 0; i < n; i++) {
    const z = main.minZ + 1.4 + ((len * 0.4) * i) / Math.max(1, n - 1);
    const l = new SpotLight('#fbf3e8', 30, 0, 1.1, 1, 2);
    l.position.set(0, ROOM.wallTop, z);
    l.target.position.set(0, 0, z);
    scene.add(l, l.target);
  }
  addLivingLights(scene);
}

// The living room: daylight from the window, a warm wash down the sofa wall
// from the strip of light in the ceiling, and the floor lamp's glow.
function addLivingLights(scene) {
  const { side, height: H } = ROOM;
  const { window: win, lamp, sofa } = LIVING;
  const midX = (win.x0 + win.x1) / 2;
  const day = new SpotLight('#eef2f6', 16, 0, 1.15, 1, 2);
  day.position.set(midX, 2.2, win.z + 0.05);
  day.target.position.set(midX - 0.4, 0, win.z + 3.2);
  scene.add(day, day.target);

  const cove = new SpotLight('#ffe2bf', 7, 0, 1.1, 1, 2);
  cove.position.set(side.minX + 0.5, H - 0.03, (sofa.z0 + sofa.z1) / 2);
  cove.target.position.set(side.minX, 0.9, (sofa.z0 + sofa.z1) / 2);
  scene.add(cove, cove.target);

  // Daylight bouncing round a bright room: a soft, sourceless fill so the
  // walls away from the window stay pale rather than grey.
  const bounce = new PointLight('#fbf6ee', 5, 7, 1.5);
  bounce.position.set((side.minX + side.maxX) / 2, 2.4, (side.minZ + side.maxZ) / 2);
  scene.add(bounce);

  const glow = new PointLight('#ffcf98', 2.2, 4.5, 2);
  glow.position.set(lamp.x + 0.15, 1.3, lamp.z - 0.12);
  scene.add(glow);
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
