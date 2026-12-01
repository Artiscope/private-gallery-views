// The 3D gallery viewer. Self-contained: it is handed the gallery details by
// the visit screens (which get them from /src/data) and knows nothing about
// where they came from.
//
// Colour handling:
//  - Output is sRGB, and every colour we type in (walls, bench, brass) is
//    treated as sRGB and converted properly before lighting.
//  - The room uses AgX filmic tone mapping, which keeps the dim, warm mood
//    without harsh blown-out highlights.
//  - In stage 3 the artworks will opt out of tone mapping and lighting
//    (toneMapped false, unlit material), so each picture shows exactly the
//    colours in its file and the light pool is added around it, not on it.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, SRGBColorSpace, AgXToneMapping, MathUtils,
} from 'three';
import { colours } from '../theme.js';
import { ROOM } from './layout.js';
import { loadSurfaceTextures } from './textures.js';
import { buildRoom } from './room.js';
import { buildBench } from './bench.js';
import { addLights, makeEnvironment } from './lighting.js';
import { attachLook } from './look.js';

export function canShow3D() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const isSmallTouch = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;

// Wide on a laptop, a touch narrower on a tall phone so it does not stretch.
function fitFov(camera) {
  const targetHorizontal = 74;
  const v = 2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(targetHorizontal / 2)) / camera.aspect));
  camera.fov = MathUtils.clamp(v, 48, 88);
  camera.updateProjectionMatrix();
}

export async function createViewer({ container, gallery }) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmallTouch() ? 1.5 : 2));
  renderer.domElement.className = 'viewer-canvas';
  renderer.domElement.setAttribute('aria-label', 'The gallery room. Drag to look around.');
  renderer.domElement.setAttribute('role', 'img');
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color('#0e0a09');
  const reflections = makeEnvironment(renderer);

  const textures = await loadSurfaceTextures(renderer);
  scene.add(buildRoom({ colours, featureWallColour: gallery.feature_wall_colour || colours.featureWall, textures }));
  scene.add(buildBench(colours));
  addLights(scene);
  // Only the polished things (oak floor, brass, velvet sheen) get the
  // reflection map. Walls stay matt and are lit by the lamps alone.
  scene.traverse((o) => {
    if (o.material?.userData.reflective) {
      o.material.envMap = reflections;
      o.material.envMapIntensity = o.material.userData.reflective;
    }
  });

  const camera = new PerspectiveCamera(60, 1, 0.05, 60);
  camera.position.set(ROOM.entrance.x, ROOM.entrance.eye, ROOM.entrance.z);

  // Draw only when something changed, to save battery on phones.
  let dirty = true;
  let visible = false;
  const requestRender = () => { dirty = true; };
  const look = attachLook(camera, renderer.domElement, requestRender);
  look.set(0, -0.04);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fitFov(camera);
    requestRender();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  await renderer.compileAsync(scene, camera);

  renderer.setAnimationLoop(() => {
    if (!visible || !dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  });

  return {
    show() { visible = true; requestRender(); },
    hide() { visible = false; },
    // For checking speed: draws continuously for a while and counts frames.
    async measureFps(seconds = 3) {
      let frames = 0;
      const start = performance.now();
      await new Promise((done) => {
        const tick = () => {
          renderer.render(scene, camera);
          frames++;
          if (performance.now() - start < seconds * 1000) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
      return Math.round((frames / (performance.now() - start)) * 1000);
    },
    debug: import.meta.env.DEV ? { scene, camera, renderer, requestRender } : undefined,
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      look.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
