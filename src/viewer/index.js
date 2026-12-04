// The 3D gallery viewer. Self-contained: it is handed the gallery details
// and works by the visit screens (which get them from /src/data) and knows
// nothing about where they came from. It talks back only through events.
//
// Colour handling:
//  - Output is sRGB, and every colour we type in (walls, bench, brass) is
//    treated as sRGB and converted properly before lighting.
//  - The room uses Neutral tone mapping (made for showing true colours), so
//    white walls read as white and highlights roll off softly. AgX, used
//    before, turned the gallery white grey.
//  - The artworks use unlit materials with tone mapping off, so each picture
//    shows exactly the colours in its file.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, SRGBColorSpace, NeutralToneMapping, MathUtils,
  Raycaster, Vector2, Vector3, Mesh, PlaneGeometry, MeshBasicMaterial,
  CatmullRomCurve3, Group, CubeCamera, WebGLCubeRenderTarget, HalfFloatType, PMREMGenerator,
} from 'three';
import { colours } from '../theme.js';
import { ROOM, setRoomStyle } from './layout.js';
import { loadSurfaceTextures, loadConcrete, footstepsTexture } from './textures.js';
import { buildRoom } from './room.js';
import { buildBench } from './bench.js';
import { buildPlinth } from './plinth.js';
import { buildLivingRoom } from './living.js';
import { buildEntrance } from './entrance.js';
import { buildPanelling } from './panelling.js';
import { addLights, makeEnvironment } from './lighting.js';
import { attachLook } from './look.js';
import { autoHang, fitsAboveSofa, sofaPlacement } from './hang.js';
import { buildArtworks } from './artworks.js';
import { EYE, isWalkable, nearestWalkable, planPath, standPoint, closePoint, nearestDistance, stepBackPoint, calmStop, roomOf } from './navigation.js';
import { buildScaleFigure, placeFigure } from './scale-figure.js';
import { createQuality } from './quality.js';

// A gently rounded path through the way-points, walked at an even pace.
function smoothPath(pts) {
  let samples = pts.map(([x, z]) => new Vector3(x, EYE, z));
  if (pts.length > 2) {
    try {
      const rounded = new CatmullRomCurve3(samples, false, 'centripetal').getPoints(24 * (pts.length - 1));
      if (rounded.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))) samples = rounded;
    } catch { /* keep the straight legs */ }
  }
  const lengths = [0];
  for (let i = 1; i < samples.length; i++) lengths.push(lengths[i - 1] + samples[i].distanceTo(samples[i - 1]));
  const total = lengths[lengths.length - 1] || 1;
  return {
    length: total,
    at(t, target) {
      const d = Math.min(1, Math.max(0, t)) * total;
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < d) i++;
      const span = lengths[i] - lengths[i - 1] || 1;
      return target.lerpVectors(samples[i - 1], samples[i], Math.min(1, (d - lengths[i - 1]) / span));
    },
  };
}

export function canShow3D() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const isSmallTouch = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Walking: a slow, gentle start and a long soft settle at the end, the way
// a person slows to a stop in front of a picture.
// Walking pace: a short, smooth start, an even glide, and a short, smooth
// finish, like a dolly on rails. `a` is the share of the time spent getting
// up to speed (and again slowing down). The speed rises along a soft
// S-curve, so there is no jolt at the start or the end, and no slow creep
// before the movement gets going.
function walkEase(t, a = 0.28) {
  const v = 1 / (1 - a);                                    // cruising speed
  const ramp = (u) => v * (u / 2 - (a / (2 * Math.PI)) * Math.sin((Math.PI * u) / a));
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < a) return ramp(t);
  if (t > 1 - a) return 1 - ramp(1 - t);
  return ramp(a) + v * (t - a);
}
// A soft ease for turning the head.
const turnEase = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// The lens: close to how people see, about 62 degrees across on a laptop.
// Wider lenses lean the frames and stretch the room at the edges. On a phone
// held upright the view is capped at 72 degrees top to bottom, so the screen
// is not filled with ceiling.
function fitFov(camera, insets) {
  const targetHorizontal = 62;
  const v = 2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(targetHorizontal / 2)) / camera.aspect));
  camera.fov = MathUtils.clamp(v, 40, 72);
  camera.updateProjectionMatrix();
  // Lens shift (like a tilt-shift camera): moves the centre of view into the
  // band not covered by controls, without tilting the camera, so walls and
  // frames stay upright and square.
  const bandCentre = insets.top + (1 - insets.top - insets.bottom) / 2;
  camera.projectionMatrix.elements[9] = -(1 - 2 * bandCentre);
  const left = insets.left || 0, right = insets.right || 0;
  const bandCentreX = left + (1 - left - right) / 2;          // share from the left
  camera.projectionMatrix.elements[8] = -(2 * bandCentreX - 1);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export async function createViewer({ container, gallery, works, title, roomStyle, welcome = {}, onProgress }) {
  // Classic (panelled, oak) or modern (white walls, dark ceiling, concrete).
  setRoomStyle(roomStyle);
  const modern = ROOM.style === 'modern';
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  // The modern room is dimmer: the art is the brightest thing in it.
  renderer.toneMappingExposure = modern ? 1.05 : 1.2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmallTouch() ? 1.5 : 2));
  renderer.domElement.className = 'viewer-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  // The finish over the room: very fine grain and a gentle darkening
  // towards the edges, as a good camera lens gives. Laid over the picture
  // in CSS, so it costs phones almost nothing and never alters the colours
  // the room's lights or the artworks are drawn with.
  const finish = document.createElement('div');
  finish.className = 'viewer-finish';
  finish.setAttribute('aria-hidden', 'true');
  container.appendChild(finish);

  const fade = document.createElement('div');
  fade.className = 'viewer-fade';
  container.appendChild(fade);

  const scene = new Scene();
  scene.background = new Color('#0e0a09');
  const reflections = makeEnvironment(renderer);

  // Hang the works first: the hang sizes the main room to the viewing, and
  // the room is then built to that size.
  const hang = autoHang(works);

  // Concrete is used by the modern room and by the foyer in both styles.
  const textures = { ...(await loadSurfaceTextures(renderer)), ...(await loadConcrete(renderer)) };
  const roomGroup = buildRoom({ colours, featureWallColour: gallery.feature_wall_colour || colours.featureWall, chosenWallColour: gallery.feature_wall_colour || null, textures });
  const benchGroup = modern ? buildPlinth() : buildBench(colours);
  const livingGroup = buildLivingRoom();
  scene.add(roomGroup, benchGroup, livingGroup);
  // Panelled walls, set out round the works as they hang (classic room).
  if (!modern) scene.add(...buildPanelling({
    placements: hang.placements,
    featureColour: gallery.feature_wall_colour || colours.featureWall,
    wallColour: colours.plaster,
    plasterMap: textures.plaster,
  }));
  // The foyer, where the visitor arrives facing the title and the doorway.
  const entranceGroup = buildEntrance({
    textures,
    title,
    artists: works.map((w) => w.artist),
    galleryName: gallery?.name,
    welcome,
  });
  scene.add(entranceGroup);
  entranceGroup.traverse((o) => { o.userData.entrance = true; });
  const curtains = entranceGroup.userData.curtains;
  addLights(scene);
  scene.traverse((o) => {
    if (o.material?.userData?.reflective) {
      o.material.envMap = reflections;
      o.material.envMapIntensity = o.material.userData.reflective;
    }
  });

  const art = buildArtworks(hang.placements, { colours, renderer, reflections });
  scene.add(art.group);
  // Count the works as their pictures arrive, for the loading screen.
  let hung = 0;
  onProgress?.({ loaded: 0, total: works.length });
  await Promise.all(art.items.map((i) => i.loadThumb().catch(() => {}).then(() => {
    hung++;
    onProgress?.({ loaded: hung, total: works.length });
  })));
  const clickTargets = art.items.flatMap((i) => i.targets);
  const floor = scene.getObjectByName('floor');

  // The floor reflects the real room: capture it once, now the works are
  // hung, from the middle of the main room at about chest height, and give
  // that to the floor. Its box projection (room.js) then places each
  // reflection where the wall it comes from really is. Done once at
  // loading, so it costs nothing while walking.
  try {
    const box = floor.material.userData.box;
    const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
    const capture = new CubeCamera(0.05, 40, target);
    const cz = (ROOM.main.minZ + ROOM.main.maxZ) / 2;
    capture.position.set(0, 1.2, cz);
    floor.visible = false;
    capture.update(renderer, scene);
    floor.visible = true;
    const pmrem = new PMREMGenerator(renderer);
    const roomReflection = pmrem.fromCubemap(target.texture).texture;
    pmrem.dispose();
    target.dispose();
    floor.material.envMap = roomReflection;
    // Concrete has a softer sheen than oiled oak.
    floor.material.envMapIntensity = modern ? 0.55 : 1.5;
    box.boxMin.value.set(ROOM.main.minX, 0, ROOM.main.minZ);
    box.boxMax.value.set(ROOM.main.maxX, ROOM.wallTop ?? ROOM.height, ROOM.main.maxZ);
    box.boxCapture.value.copy(capture.position);
    box.boxOn.value = 1;
    floor.material.needsUpdate = true;
  } catch {
    floor.visible = true; // keep the stand-in reflection
  }
  const solids = [];
  for (const g of [roomGroup, benchGroup, livingGroup, entranceGroup]) g.traverse((o) => { if (o.isMesh && !o.material.transparent) solids.push(o); });

  const figure = buildScaleFigure();
  scene.add(figure);

  // Footsteps that show where you will stand, pointing the way you will
  // walk, in a deep walnut brown that sits on the oak and the rug like a
  // soft print rather than a sign. They fade in and out gently.
  const steps = new Mesh(new PlaneGeometry(0.5, 0.5), new MeshBasicMaterial({
    map: footstepsTexture(), color: new Color('#2b1d14'), transparent: true, opacity: 0,
    depthWrite: false, toneMapped: false,
  }));
  steps.rotation.order = 'YXZ';
  steps.position.y = 0.016;
  steps.renderOrder = 4;
  steps.visible = false;
  scene.add(steps);
  const STEPS_OPACITY = 0.55;
  let stepsTarget = 0;
  let stepsLast = 0;
  function showSteps(x, z) {
    steps.position.set(x, 0.016, z);
    // Toes point from where you are to where you will stand.
    steps.rotation.set(-Math.PI / 2, Math.atan2(-(x - camera.position.x), -(z - camera.position.z)), 0);
    steps.visible = true;
    stepsTarget = STEPS_OPACITY;
    requestRender();
  }
  function hideSteps(now = false) {
    stepsTarget = 0;
    if (now) { steps.material.opacity = 0; steps.visible = false; }
    requestRender();
  }
  // Called every frame: eases the footsteps' opacity towards its target.
  function fadeSteps(time) {
    const dt = stepsLast ? Math.min(0.1, (time - stepsLast) / 1000) : 0.016;
    stepsLast = time;
    const o = steps.material.opacity;
    if (Math.abs(o - stepsTarget) < 0.01) {
      steps.material.opacity = stepsTarget;
      if (!stepsTarget) steps.visible = false;
      return false;
    }
    steps.material.opacity = o + (stepsTarget - o) * Math.min(1, dt * 9);
    return true;
  }

  const camera = new PerspectiveCamera(60, 1, 0.05, 60);
  // Share of the screen covered by controls, set by whoever draws them.
  let insets = { top: 0, bottom: 0, left: 0, right: 0 };
  // The visitor arrives in the foyer, facing the doorway and the title.
  // On a narrow screen the visitor stands further back, so the wall text
  // and the portal both fit across the view.
  const arrival = () => ({ x: ROOM.entrance.x, z: camera.aspect < 0.8 ? ROOM.entrance.zNarrow : ROOM.entrance.z });
  camera.position.set(ROOM.entrance.x, EYE, ROOM.entrance.z);

  let dirty = true;
  let visible = false;
  const requestRender = () => { dirty = true; };

  // ---- State and events ----
  const listeners = new Set();
  // mode: entrance | inside | walking | work | closer | free | left. While walking, `heading`
  // says what you are walking to (work, closer or free).
  // zoom: how many steps closer than the usual standing place (0 to ZOOM_STEPS).
  const ZOOM_STEPS = 4;
  // arriving: the last half second of a walk, when the card eases in.
  const state = { arriving: false, mode: 'entrance', heading: null, index: -1, total: works.length, roomsUsed: hang.roomsUsed, scale: false, visiting: -1, zoom: 0, zoomSteps: ZOOM_STEPS };
  // `place`: the room the visitor is in, 'foyer', 'main' or 'side'.
  const emit = () => {
    const place = roomOf(camera.position.x, camera.position.z);
    listeners.forEach((fn) => fn({ ...state, place }));
  };
  const setState = (patch) => {
    Object.assign(state, patch);
    // Nothing lies over a work while the visitor stands at it: the grain
    // and edge darkening fade away, so every colour is exactly as painted.
    const atWork = ['work', 'closer'].includes(state.mode)
      || (state.mode === 'walking' && ['work', 'closer'].includes(state.heading));
    finish.classList.toggle('viewer-finish--at-work', atWork);
    emit();
  };

  // ---- Movement ----
  let walk = null; // { curve, from, to, start, duration, onDone }
  const look = attachLook(camera, renderer.domElement, {
    onChange: requestRender,
    onDragStart: () => {},
    onTap: (x, y) => tap(x, y),
    onHover: (x, y) => hover(x, y),
  });
  // Looking a little up, at the doorway and the lettering above it.
  look.set(0, 0.0);

  // Zoom at a work with the scroll wheel or trackpad, and by pinching on a
  // phone or tablet, one gentle step at a time (owner's request, 4 December
  // 2026). Scrolling and pinching elsewhere in the room do nothing.
  const canvas = renderer.domElement;
  const atAWork = () => ['work', 'closer'].includes(state.mode);
  let wheelSum = 0, lastZoomAt = 0;
  const zoomStep = (dir) => {
    const now = performance.now();
    if (walk || now - lastZoomAt < 350) return;
    lastZoomAt = now;
    zoomTo(state.zoom + dir);
  };
  canvas.addEventListener('wheel', (e) => {
    if (!atAWork()) return;
    e.preventDefault();
    wheelSum += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    if (Math.abs(wheelSum) < 60) return;
    zoomStep(wheelSum < 0 ? 1 : -1);
    wheelSum = 0;
  }, { passive: false });
  const fingersDown = new Map();
  let pinchFrom = 0;
  const spread = () => { const [a, b] = [...fingersDown.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    fingersDown.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingersDown.size === 2) pinchFrom = spread();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingersDown.has(e.pointerId)) return;
    fingersDown.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingersDown.size !== 2 || !pinchFrom || !atAWork()) return;
    const ratio = spread() / pinchFrom;
    if (ratio > 1.2 || ratio < 0.83) { zoomStep(ratio > 1 ? 1 : -1); pinchFrom = spread(); }
  });
  const lift = (e) => { fingersDown.delete(e.pointerId); if (fingersDown.size < 2) pinchFrom = 0; };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  // `approach`: a point straight out from a work, so the last stretch is
  // walked head-on and the frame is square and still on arrival.
  function walkTo(x, z, yaw, pitch, onDone, { approach = null, quick = false, gentle = false, spin = 0 } = {}) {
    const from = { x: camera.position.x, z: camera.position.z, ...look.get() };
    let route = planPath([from.x, from.z], [x, z]);
    // Leaving the foyer for the gallery: the curtains part as you go.
    if (roomOf(from.x, from.z) === 'foyer' && roomOf(x, z) !== 'foyer') curtains?.open(requestRender);
    if (approach && isWalkable(approach[0], approach[1]) && Math.hypot(x - from.x, z - from.z) > 2.2
        && Math.hypot(approach[0] - from.x, approach[1] - from.z) > 0.8) {
      // Use the head-on point only if the route carries on through it towards
      // the work. If it would mean walking past and doubling back (as at a
      // doorway), go straight to the work instead: a kink there swings the view.
      const lead = planPath([from.x, from.z], approach);
      const before = lead[lead.length - 2] ?? [from.x, from.z];
      const ax = approach[0] - before[0], az = approach[1] - before[1];
      const bx = x - approach[0], bz = z - approach[1];
      const onward = (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1);
      if (onward > 0.5) route = [...lead, [x, z]];
    }
    // Drop way-points that sit on top of each other.
    const pts = [];
    for (const p of route) {
      const last = pts[pts.length - 1];
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) pts.push(p);
    }
    if (pts.length < 2) pts.push([x, z]);
    const length = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    // A big turn (more than about 150 degrees) goes the way the tour goes:
    // clockwise on "Next work", the other way on "Previous work" (owner's
    // request, 4 December 2026). Half turns, as from the right-hand wall to
    // the living room, could otherwise swing either way.
    let delta = angleDiff(from.yaw, yaw);
    if (spin && Math.abs(delta) > 2.6 && Math.sign(delta) !== spin) delta += spin * 2 * Math.PI;
    const turn = Math.abs(delta);
    if (reducedMotion() || length < 0.05) {
      // Short fade instead of movement.
      fade.classList.add('viewer-fade--on');
      setTimeout(() => {
        camera.position.set(x, EYE, z);
        look.set(yaw, pitch);
        fade.classList.remove('viewer-fade--on');
        onDone?.();
      }, reducedMotion() ? 200 : 0);
      return;
    }
    const curve = smoothPath(pts);
    // A person's strolling pace in a gallery (owner's choice, 4 December
    // 2026): about 1.3m a second, a gentle start and an unhurried stop,
    // never more than six seconds, and never rushing a big turn of the head.
    // A zoom step is a lean in or out, not a walk: quick and smooth.
    // A gentle settle (stepping back from a work you walked up to) is slow
    // and soft, about two seconds, whatever the distance.
    // Walking in from the foyer is the slow, ceremonial walk along the
    // runner and through the doorway (owner's request, 4 December 2026):
    // about 1.6m a second, never hurried.
    const fromFoyer = !quick && roomOf(from.x, from.z) === 'foyer';
    const duration = (fromFoyer ? Math.min(11, Math.max(3, 1 + length / 1.6, (turn / (Math.PI / 2)) * 1.4))
      : quick ? Math.max(0.55, 0.35 + length / 1.8)
      : gentle ? Math.max(1.8, 1.4 + length / 1.2, (turn / (Math.PI / 2)) * 1.4)
      : Math.min(6, Math.max(1.6, 0.9 + length / 1.3, (turn / (Math.PI / 2)) * 1.2))) * 1000;
    walk = { curve, from, yaw, delta, pitch, start: performance.now(), duration, onDone, length: curve.length, arriving: false, quick: quick || gentle };
    if (state.arriving) setState({ arriving: false });
  }

  function stepWalk(now) {
    if (!walk) return;
    const t = Math.min(1, (now - walk.start) / walk.duration);
    const e = walkEase(t);
    walk.curve.at(e, camera.position);
    // One smooth turn, always the short way and in one direction only, from
    // the view you leave to the view you arrive at, settled a little before
    // you stop (owner's choice, 4 December 2026): no glance along the route
    // and back, which felt like a head spin. Never faster than a calm turn
    // of the head (about 100 degrees a second), so no bend in the route can
    // snap the view.
    const share = walk.quick ? 0.75 : 0.85;
    const turnT = turnEase(Math.min(1, t / share));
    const want = walk.from.yaw + walk.delta * turnT;
    const dt = Math.min(0.1, (now - (walk.lastT ?? now)) / 1000) || 1 / 60;
    const have = walk.lastYaw ?? walk.from.yaw;
    const maxTurn = 1.75 * dt;
    const yawNow = have + Math.max(-maxTurn, Math.min(maxTurn, angleDiff(have, want)));
    walk.lastYaw = yawNow; walk.lastT = now;
    look.set(yawNow, walk.from.pitch + (walk.pitch - walk.from.pitch) * turnT);
    // A barely-there rise and fall in step, about a centimetre, fading in and
    // out with the pace, so walking never feels like gliding on rails.
    const pace = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    camera.position.y = walk.quick ? EYE : EYE + 0.009 * pace * (Math.abs(Math.sin((Math.PI * walk.length * e) / 0.72)) - 0.5);
    // The card starts to ease in for the last half second of the walk.
    if (!walk.arriving && walk.duration - (now - walk.start) < 520) { walk.arriving = true; setState({ arriving: true }); }
    if (t >= 1 && walk.lastYaw !== undefined && Math.abs(angleDiff(walk.lastYaw, walk.yaw)) > 0.003) {
      // The turn was held to a calm pace on the way: finish it gently before
      // the walk counts as done, rather than snapping at the end.
      const left = angleDiff(walk.lastYaw, walk.yaw);
      const dt = Math.min(0.1, (now - walk.lastT) / 1000) || 1 / 60;
      walk.lastYaw += Math.sign(left) * Math.min(Math.abs(left), 1.75 * dt);
      walk.lastT = now;
      look.set(walk.lastYaw, walk.pitch);
      return;
    }
    if (t >= 1) {
      camera.position.y = EYE;
      const done = walk.onDone;
      walk = null;
      done?.();
    }
  }

  // Keep the large image only for the work in view and its neighbours,
  // so phones do not run out of memory.
  function manageImages(index) {
    const n = works.length;
    const next = (index + 1) % n;
    const keep = new Set([index, next, (index - 1 + n) % n]);
    art.items.forEach((item, i) => {
      if (i === index || i === next) item.loadLarge().then(requestRender).catch(() => {});
      else if (!keep.has(i)) item.dropLarge();
    });
  }

  // Show or hide the standing figure. When it appears, take a small step
  // back if needed so the figure and the work are both in view.
  function setScale(on) {
    figure.visible = Boolean(on) && state.index >= 0;
    state.scale = figure.visible;
    if (figure.visible) {
      const p = placementOf(state.index);
      placeFigure(figure, p);
      if (state.mode === 'work' && !walk) {
        const extra = 2 * (0.25 + 0.6);
        const wide = { ...p, width: p.width + extra, height: Math.max(p.height, 1.9) };
        const s = standPoint(wide, camera, insets);
        const sideShift = -(0.25 + 0.6) / 2;                 // centre between figure and work
        const lx = -p.normal[2], lz = p.normal[0];
        setState({ mode: 'walking', heading: 'work' });
        walkTo(s.x + lx * -sideShift, s.z + lz * -sideShift, s.yaw, s.pitch, () => setState({ mode: 'work' }));
      }
    }
    requestRender();
    emit();
  }

  // ---- See it in a living room ----
  // One work at a time can visit the living room. It hangs above the sofa,
  // the work that hangs there normally steps aside, and both go back to
  // their own places when the visitor returns it or moves on to another work.
  const sofaIndex = hang.placements.findIndex((p) => p.room === 'side');
  const ownsSofa = (i) => i === sofaIndex;
  let visiting = -1;              // the work now above the sofa, if it is a visitor
  let visitPlacement = null;
  const placementOf = (i) => (i === visiting ? visitPlacement : hang.placements[i]);
  const canVisit = (i) => i >= 0 && !ownsSofa(i) && fitsAboveSofa(works[i]);

  function hangBack() {
    if (visiting < 0) return;
    art.items[visiting].hangAt(hang.placements[visiting]);
    if (sofaIndex >= 0) art.items[sofaIndex].setShown(true);
    visiting = -1;
    visitPlacement = null;
    state.visiting = -1;
    requestRender();
  }

  function seeAtHome(i) {
    if (!canVisit(i) || walk) return;
    if (visiting !== i) {
      hangBack();
      visitPlacement = sofaPlacement(works[i]);
      art.items[i].hangAt(visitPlacement);
      if (sofaIndex >= 0) art.items[sofaIndex].setShown(false);
      visiting = i;
      state.visiting = i;
    }
    if (state.scale) { figure.visible = false; state.scale = false; }
    walkToWork(i);
  }

  // Trying another work above the sofa without leaving the living room
  // (owner's request, 4 December 2026): a soft dip, the picture changes,
  // and the view settles square to the new work. `i` may be the work that
  // lives there, which simply takes its place back.
  const inLivingRoom = () => state.index >= 0 && (visiting === state.index || ownsSofa(state.index));
  function swapAtHome(i) {
    if (walk || i === state.index || !inLivingRoom() || !(canVisit(i) || ownsSofa(i))) return;
    const swap = () => {
      art.items[state.index].leaveDetail();
      hangBack();
      if (!ownsSofa(i)) {
        visitPlacement = sofaPlacement(works[i]);
        art.items[i].hangAt(visitPlacement);
        if (sofaIndex >= 0) art.items[sofaIndex].setShown(false);
        visiting = i;
        state.visiting = i;
      }
      if (state.scale) { figure.visible = false; state.scale = false; }
      const s = standPoint(placementOf(i), camera, insets);
      camera.position.set(s.x, EYE, s.z);
      look.set(s.yaw, s.pitch);
      setState({ mode: 'work', heading: 'work', index: i, zoom: 0, arriving: false });
      manageImages(i);
      requestRender();
    };
    if (reducedMotion()) { swap(); return; }
    fade.classList.add('viewer-fade--soft', 'viewer-fade--on');
    setTimeout(() => {
      swap();
      requestAnimationFrame(() => fade.classList.remove('viewer-fade--on'));
      setTimeout(() => fade.classList.remove('viewer-fade--soft'), 400);
    }, 320);
  }

  function returnToGallery() {
    if (visiting < 0 || walk) return;
    const i = visiting;
    hangBack();
    walkToWork(i);
  }

  // Out of the living room (owner's request, 4 December 2026): a visiting
  // work goes back to its own wall and the visitor with it; otherwise the
  // visitor walks through the opening and stops just inside the gallery,
  // looking down the room.
  function leaveLivingRoom() {
    if (walk) return;
    if (visiting >= 0) { returnToGallery(); return; }
    if (state.index >= 0) art.items[state.index].leaveDetail();
    const { main, opening } = ROOM;
    setState({ mode: 'walking', heading: 'free', zoom: 0 });
    walkTo(main.minX + 1.6, (opening.minZ + opening.maxZ) / 2, -0.35, 0, () => setState({ mode: 'free' }));
  }

  // `spin`: -1 going forward round the room (clockwise), 1 going back.
  function goTo(index, spin = 0) {
    const i = ((index % works.length) + works.length) % works.length;
    // Moving on to another work takes a visiting work back to its place.
    if (visiting >= 0 && visiting !== i) hangBack();
    walkToWork(i, spin);
  }

  // Zoom step `level`: 0 is the usual standing place, ZOOM_STEPS the closest.
  // The distance shrinks by the same share each step, so every step feels
  // alike, near or far.
  function zoomTo(level) {
    if (state.index < 0 || walk || !['work', 'closer'].includes(state.mode)) return;
    const i = state.index;
    level = Math.max(0, Math.min(ZOOM_STEPS, level));
    if (level === state.zoom) return;
    const p = placementOf(i);
    const s = standPoint(p, camera, insets);
    if (level === 0) {
      art.items[i].leaveDetail();
      setState({ mode: 'walking', heading: 'work', zoom: 0 });
      walkTo(s.x, s.z, s.yaw, s.pitch, () => setState({ mode: 'work' }), { quick: true });
      return;
    }
    const far = Math.hypot(p.centre[0] - s.x, p.centre[2] - s.z);
    const near = Math.min(nearestDistance(p), far);
    const c = closePoint(p, far * (near / far) ** (level / ZOOM_STEPS));
    if (state.zoom === 0) art.items[i].loadDetail().then(requestRender).catch(() => {});
    setState({ mode: 'walking', heading: 'closer', zoom: level });
    walkTo(c.x, c.z, c.yaw, c.pitch, () => setState({ mode: 'closer' }), { quick: true });
  }

  function walkToWork(i, spin = 0) {
    if (state.index >= 0 && state.index !== i) art.items[state.index].leaveDetail();
    if (state.scale && state.index !== i) { figure.visible = false; state.scale = false; }
    hideSteps();
    const wasFree = state.mode === 'free' || (state.mode === 'walking' && state.heading === 'free');
    setState({ mode: 'walking', heading: 'work', index: i, zoom: 0, arriving: false }); // lets the controls update first
    const s = standPoint(placementOf(i), camera, insets);
    const p = placementOf(i);
    const dist = Math.hypot(p.centre[0] - s.x, p.centre[2] - s.z);
    const arrive = () => { setState({ mode: 'work', index: i }); manageImages(i); };
    // Already near the work and in front of it (having walked up to it
    // freely): no walk round to a set spot. Ease back a little from where
    // you are, turning gently square to the work, then the card shows
    // (owner's request, 4 December 2026).
    const ox = camera.position.x - p.centre[0], oz = camera.position.z - p.centre[2];
    const here = Math.hypot(ox, oz);
    const inFront = ox * p.normal[0] + oz * p.normal[2];
    if (wasFree && here > 0.3 && inFront > 0.3 && here < dist + 2.5) {
      let bx = (ox / here) * 0.4 + p.normal[0] * 0.6, bz = (oz / here) * 0.4 + p.normal[2] * 0.6;
      const len = Math.hypot(bx, bz) || 1;
      bx /= len; bz /= len;
      const [x, z] = nearestWalkable(p.centre[0] + bx * dist, p.centre[2] + bz * dist);
      const d = Math.hypot(p.centre[0] - x, p.centre[2] - z);
      walkTo(x, z, Math.atan2(bx, bz), Math.atan2(p.centre[1] - EYE, d), arrive, { gentle: true });
      return;
    }
    const approach = [p.centre[0] + p.normal[0] * (dist + 1.2), p.centre[2] + p.normal[2] * (dist + 1.2)];
    walkTo(s.x, s.z, s.yaw, s.pitch, arrive, { approach, spin });
  }

  // ---- Picking things with the pointer ----
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  function pick(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    // First solid thing under the pointer: a work, the floor, or a wall.
    const hit = raycaster.intersectObjects([...clickTargets, ...solids], false)
      .find((h) => h.object.userData.workIndex === undefined || art.items[h.object.userData.workIndex].shown);
    if (!hit) return null;
    if (hit.object.userData.workIndex !== undefined) return { work: hit.object.userData.workIndex };
    // From inside the gallery, the "Exit" plate, the doorway and anything
    // seen through it all mean leaving.
    if (hit.object.userData.entrance && roomOf(camera.position.x, camera.position.z) !== 'foyer') return { exit: true };
    if (hit.object === floor || hit.object.userData.floor) return { floor: [hit.point.x, hit.point.z] };
    return null;
  }

  // Leaving (owner's request, 4 December 2026): a few steps to the doorway,
  // a calm fade, then the visit screens take the visitor back to the
  // welcome page they first opened (state mode 'left').
  function leaveGallery() {
    if (walk) return;
    if (state.index >= 0) art.items[state.index].leaveDetail();
    if (visiting >= 0) hangBack();
    if (state.scale) { figure.visible = false; state.scale = false; }
    hideSteps();
    setState({ mode: 'walking', heading: 'left', zoom: 0 });
    const midX = (ROOM.door.x0 + ROOM.door.x1) / 2;
    walkTo(midX, ROOM.main.maxZ - 0.9, Math.PI, 0, () => {
      fade.classList.add('viewer-fade--on');
      setTimeout(() => setState({ mode: 'left' }), 450);
    });
  }

  function tap(x, y) {
    const hit = pick(x, y);
    if (!hit) return;
    if (hit.work !== undefined) { goTo(hit.work); return; }
    if (hit.exit) { leaveGallery(); return; }
    const { yaw, pitch } = look.get();
    // Stop short of the wall ahead, so it never fills the view.
    const [px, pz] = calmStop(camera.position.x, camera.position.z, ...nearestWalkable(...hit.floor), yaw);
    if (Math.hypot(px - camera.position.x, pz - camera.position.z) < 0.2) return;
    showSteps(px, pz);
    setState({ mode: 'walking', heading: 'free' });
    walkTo(px, pz, yaw, Math.max(pitch, -0.1), () => {
      hideSteps();
      setState({ mode: 'free' });
    });
    requestRender();
  }

  function hover(x, y) {
    if (walk || x === null) { if (stepsTarget && !walk) hideSteps(); return; }
    const hit = pick(x, y);
    const overFloor = hit?.floor && isWalkable(...hit.floor);
    renderer.domElement.style.cursor = hit?.work !== undefined || hit?.exit || overFloor ? 'pointer' : '';
    if (overFloor) showSteps(hit.floor[0], hit.floor[1]);
    else if (stepsTarget) hideSteps();
  }

  // ---- Sizing and drawing ----
  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fitFov(camera, insets);
    // Still at the start: stand where this screen shape sees the foyer best.
    if (state.mode === 'entrance' && !walk) {
      const a = arrival();
      camera.position.set(a.x, EYE, a.z);
    }
    requestRender();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  await renderer.compileAsync(scene, camera);

  // Settle on a quality level this device can draw smoothly.
  const quality = createQuality({ renderer, scene, camera, smallTouch: isSmallTouch(), onChange: () => { resize(); } });
  quality.calibrate();

  // If the phone takes the graphics back (low on memory), say so calmly.
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    walk = null;
    setState({ mode: 'lost' });
  });

  let lastFrame = 0;
  renderer.setAnimationLoop((now) => {
    if (!visible || state.mode === 'lost') { lastFrame = 0; return; }
    if (walk) {
      stepWalk(now);
      dirty = true;
      if (lastFrame) quality.noteFrame(now - lastFrame);
      lastFrame = now;
    } else lastFrame = 0;
    if (steps.visible && fadeSteps(now)) dirty = true;
    else stepsLast = 0;
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  });

  return {
    on(fn) { listeners.add(fn); fn({ ...state }); return () => listeners.delete(fn); },
    get state() { return { ...state }; },
    show() { visible = true; requestRender(); },
    hide() { visible = false; },
    beginTour() { goTo(0, -1); },
    next() { goTo(state.index < 0 ? 0 : state.index + 1, -1); },
    previous() { goTo(state.index <= 0 ? works.length - 1 : state.index - 1, 1); },
    goTo,
    // The living room: can this work be seen above the sofa, is it the
    // sofa's own work, and moving a work there and back.
    canSeeAtHome: canVisit,
    livesAtHome: ownsSofa,
    seeAtHome,
    swapAtHome,
    inLivingRoom,
    returnToGallery,
    leaveLivingRoom,
    // Coming back in after leaving: start afresh in the lobby, curtains
    // drawn, the tour from the beginning.
    returnToLobby() {
      walk = null;
      hideSteps(true);
      const a = arrival();
      camera.position.set(a.x, EYE, a.z);
      look.set(0, 0.0);
      curtains?.close(requestRender, true);
      fade.classList.remove('viewer-fade--on');
      setState({ mode: 'entrance', heading: null, index: -1, zoom: 0, arriving: false });
      requestRender();
    },
    // Zoom in one gentle step (owner's choice, 4 December 2026): from the
    // usual standing place to about 75cm away in ZOOM_STEPS even steps.
    lookCloser() { zoomTo(state.zoom + 1); },
    // One level back: from close up to the work, from the work to the room.
    stepBack() {
      if (walk) return;
      if (state.mode === 'closer') { zoomTo(state.zoom - 1); return; }
      if (state.mode === 'work' && inLivingRoom()) { leaveLivingRoom(); return; }
      if (state.mode === 'work') {
        const { yaw } = look.get();
        const [x, z] = stepBackPoint(camera.position.x, camera.position.z, yaw);
        setState({ mode: 'walking', heading: 'free' });
        walkTo(x, z, yaw, 0, () => setState({ mode: 'free' }));
      }
    },
    setScale,
    setInsets(next) {
      next = { top: 0, bottom: 0, left: 0, right: 0, ...next };
      if (['top', 'bottom', 'left', 'right'].every((k) => Math.abs(next[k] - insets[k]) < 0.005)) return;
      insets = next;
      resize();
    },
    // From the foyer, a slow walk along the runner and through the doorway,
    // stopping just inside the gallery, looking down the room.
    lookFreely() {
      if (walk) return;
      if (roomOf(camera.position.x, camera.position.z) !== 'foyer') { setState({ mode: 'free' }); return; }
      setState({ mode: 'walking', heading: 'inside' });
      walkTo((ROOM.door.x0 + ROOM.door.x1) / 2, ROOM.main.maxZ - 1.5, 0, 0, () => setState({ mode: 'inside' }));
    },
    continueTour() { goTo(state.index < 0 ? 0 : state.index); },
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
    debug: import.meta.env.DEV ? { scene, camera, renderer, requestRender, hang, art, look, quality } : undefined,
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      look.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      finish.remove();
      fade.remove();
    },
  };
}
