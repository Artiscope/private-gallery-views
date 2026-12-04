// The architecture: floor, walls, ceiling, the opening to the side room,
// and in the classic room the laylight ceiling.
import {
  Group, Mesh, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, RepeatWrapping,
  BoxGeometry, AdditiveBlending, Color, Vector2, Vector3, ShaderChunk,
} from 'three';
import { ROOM, LIVING } from './layout.js';
import { FLOOR_TILE, CONCRETE_TILE, topGlowTexture, edgeFadeTexture, sideFadeTexture } from './textures.js';

// The oak floor: colour, roughness and normal maps (scripts/make-floor.py),
// so every plank has its own grain, sheen and bevelled seams.
//
// Its reflections come from a capture of the finished room (see index.js),
// "box projected": each reflection is traced to the wall it would really
// come from, so lit walls, works and the bench appear in the right place in
// the floor rather than floating at infinity. Until the capture is made,
// box projection is off (boxOn = 0) and a stand-in reflection is used.
function oakFloor(textures) {
  return boxFloor(new MeshStandardMaterial({
    map: textures.oak, roughnessMap: textures.oakRough, normalMap: textures.oakNormal,
    // Oiled oak: the roughness map (about 0.4) is scaled down a little for
    // a soft, satin sheen.
    roughness: 0.72, metalness: 0, normalScale: new Vector2(0.9, 0.9),
  }), 'oak-floor-box');
}

// The modern room's poured concrete: matte, with a soft satin sheen that
// comes and goes with the trowelling (its roughness map), and the same
// box-projected reflection of the room as the oak.
function concreteFloor(textures) {
  return boxFloor(new MeshStandardMaterial({
    map: textures.concrete, roughnessMap: textures.concreteRough,
    roughness: 1, metalness: 0,
  }), 'concrete-floor-box');
}

// Adds the box-projected room reflection to a floor material.
function boxFloor(material, cacheKey) {
  const box = {
    boxMin: { value: new Vector3() }, boxMax: { value: new Vector3() },
    boxCapture: { value: new Vector3() }, boxOn: { value: 0 },
  };
  material.userData.box = box;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, box);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vBoxWorldPos;\nvoid main() {')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n\tvBoxWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    const pars = ShaderChunk.envmap_physical_pars_fragment.replace(
      'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
      'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );\n\t\treflectVec = boxProject( reflectVec );',
    );
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `
uniform vec3 boxMin;
uniform vec3 boxMax;
uniform vec3 boxCapture;
uniform float boxOn;
varying vec3 vBoxWorldPos;
vec3 boxProject( vec3 v ) {
  if ( boxOn < 0.5 ) return v;
  vec3 rbMax = ( boxMax - vBoxWorldPos ) / v;
  vec3 rbMin = ( boxMin - vBoxWorldPos ) / v;
  vec3 rb = vec3( v.x > 0.0 ? rbMax.x : rbMin.x, v.y > 0.0 ? rbMax.y : rbMin.y, v.z > 0.0 ? rbMax.z : rbMin.z );
  float fa = min( min( rb.x, rb.y ), rb.z );
  return normalize( vBoxWorldPos + v * fa - boxCapture );
}
${pars}`);
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}

const PLASTER_TILE = 2.5; // metres per repeat of the plaster mottling

// A flat panel facing +z by default, with its texture scaled to real metres.
function panel(width, height, material, tile = PLASTER_TILE) {
  const geo = new PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * width) / tile, (uv.getY(i) * height) / tile);
  return new Mesh(geo, material);
}

// Places a wall panel. `facing` is the direction the visible side looks.
function wall(group, material, { x, z, width, y0 = 0, y1 = ROOM.height, facing }) {
  const m = panel(width, y1 - y0, material);
  m.position.set(x, (y0 + y1) / 2, z);
  m.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[facing];
  group.add(m);
  return m;
}

// The entrance wall either side of the front doorway, and over it.
export function entranceRuns() {
  const { main, door } = ROOM;
  return [
    { x: (main.minX + door.x0) / 2, z: main.maxZ, width: door.x0 - main.minX },
    { x: (door.x1 + main.maxX) / 2, z: main.maxZ, width: main.maxX - door.x1 },
    { x: (door.x0 + door.x1) / 2, z: main.maxZ, width: door.x1 - door.x0, y0: door.height },
  ];
}

// `chosenWallColour` is the company's own choice, if it made one: in the
// modern room only the far wall takes it, and stays white without one.
export function buildRoom({ colours, featureWallColour, chosenWallColour = null, textures }) {
  if (ROOM.style === 'modern') return buildModernRoom({ colours, textures, farWallColour: chosenWallColour });
  const group = new Group();
  const H = ROOM.height;
  const { main, side, opening } = ROOM;

  const plaster = new MeshStandardMaterial({
    color: colours.plaster, map: textures.plaster, roughness: 0.92, metalness: 0,
  });
  // The gallery's own walls: a warm off-white, under daylight from the
  // laylight (owner's choice A, 4 December 2026).
  const galleryWalls = new MeshStandardMaterial({
    color: CLASSIC_WALL, map: textures.plaster, roughness: 0.92, metalness: 0,
  });
  const feature = new MeshStandardMaterial({
    color: featureWallColour, map: textures.plaster, roughness: 0.9, metalness: 0,
  });
  const oak = oakFloor(textures);
  oak.userData.reflective = 0.9;

  // The gallery floor: pale oak in wide boards running down the room.
  const boards = boxFloor(new MeshStandardMaterial({
    map: boardTexture(), color: '#dccdb8', roughness: 0.48, metalness: 0,
  }), 'board-floor-box');
  boards.userData.reflective = 0.9;
  {
    const g = new PlaneGeometry(main.maxX - main.minX, main.maxZ - main.minZ);
    const u = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) {
      u.setXY(i, (p.getX(i) + (main.minX + main.maxX) / 2) / BOARD_TILE, (-p.getY(i) + (main.minZ + main.maxZ) / 2) / BOARD_TILE);
    }
    const f = new Mesh(g, boards);
    f.rotation.x = -Math.PI / 2;
    f.position.set((main.minX + main.maxX) / 2, 0, (main.minZ + main.maxZ) / 2);
    f.name = 'floor';
    group.add(f);
  }
  // The living room and the opening keep their herringbone.
  const fx0 = side.minX, fx1 = main.minX, fz0 = side.minZ, fz1 = side.maxZ;
  const floorGeo = new PlaneGeometry(fx1 - fx0, fz1 - fz0);
  const uv = floorGeo.attributes.uv;
  const pos = floorGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const wx = pos.getX(i) + (fx0 + fx1) / 2;
    const wz = -pos.getY(i) + (fz0 + fz1) / 2;
    uv.setXY(i, wx / FLOOR_TILE[0], wz / FLOOR_TILE[1]);
  }
  const floor = new Mesh(floorGeo, oak);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((fx0 + fx1) / 2, 0, (fz0 + fz1) / 2);
  floor.userData.floor = true;
  group.add(floor);

  // Ceilings: the gallery's is pale, with the laylight down the middle.
  group.add(laylightCeiling());
  // The living room has a pale, lit ceiling, as a home does.
  const homeCeiling = new MeshStandardMaterial({ color: '#efebe4', roughness: 0.95, metalness: 0 });
  const ceilSide = new Mesh(new PlaneGeometry(side.maxX - side.minX + ROOM.wallThickness, side.maxZ - side.minZ), homeCeiling);
  ceilSide.rotation.x = Math.PI / 2;
  ceilSide.position.set((side.minX + side.maxX + ROOM.wallThickness) / 2, H, (side.minZ + side.maxZ) / 2);
  group.add(ceilSide);

  // Main room walls.
  const mw = main.maxX - main.minX;
  const mainLen = main.maxZ - main.minZ;
  wall(group, feature, { x: 0, z: main.minZ, width: mw, facing: '+z' });            // feature wall
  // Entrance wall, in three parts round the front doorway (entrance.js
  // dresses the doorway and builds the foyer beyond it).
  for (const r of entranceRuns()) wall(group, galleryWalls, { ...r, facing: '-z' });
  wall(group, galleryWalls, { x: main.maxX, z: (main.minZ + main.maxZ) / 2, width: mainLen, facing: '-x' }); // right
  // Left wall, in three parts around the opening.
  wall(group, galleryWalls, { x: main.minX, z: (main.minZ + opening.minZ) / 2, width: opening.minZ - main.minZ, facing: '+x' });
  wall(group, galleryWalls, { x: main.minX, z: (opening.maxZ + main.maxZ) / 2, width: main.maxZ - opening.maxZ, facing: '+x' });
  wall(group, galleryWalls, { x: main.minX, z: (opening.minZ + opening.maxZ) / 2, width: opening.maxZ - opening.minZ, y0: opening.height, facing: '+x' });

  // Thickness of the opening (the reveals), so it reads as a real wall.
  // A touch deeper in tone than the walls, as the inside of a thick
  // opening catches less light.
  const t = ROOM.wallThickness;
  const reveal = plaster.clone();
  reveal.color = new Color(colours.plaster).multiplyScalar(0.86);
  for (const [z, facing] of [[opening.minZ, '+z'], [opening.maxZ, '-z']]) {
    wall(group, reveal, { x: main.minX - t / 2, z, width: t, y1: opening.height, facing });
  }
  const soffit = panel(t, opening.maxZ - opening.minZ, reveal);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(main.minX - t / 2, opening.height, (opening.minZ + opening.maxZ) / 2);
  group.add(soffit);

  // Side room walls.
  const sw = side.maxX - side.minX;
  wall(group, plaster, { x: side.minX, z: (side.minZ + side.maxZ) / 2, width: sw, facing: '+x' });
  // The window wall, in four parts round the window (living.js glazes it).
  const win = LIVING.window;
  wall(group, plaster, { x: (side.minX + win.x0) / 2, z: side.minZ, width: win.x0 - side.minX, facing: '+z' });
  wall(group, plaster, { x: (win.x1 + side.maxX) / 2, z: side.minZ, width: side.maxX - win.x1, facing: '+z' });
  wall(group, plaster, { x: (win.x0 + win.x1) / 2, z: side.minZ, width: win.x1 - win.x0, y1: win.y0, facing: '+z' });
  wall(group, plaster, { x: (win.x0 + win.x1) / 2, z: side.minZ, width: win.x1 - win.x0, y0: win.y1, facing: '+z' });
  wall(group, plaster, { x: (side.minX + side.maxX) / 2, z: side.maxZ, width: sw, facing: '-z' });
  // Its right wall is the back of the main left wall, either side of the opening.
  wall(group, plaster, { x: side.maxX, z: (side.minZ + opening.minZ) / 2, width: opening.minZ - side.minZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: (opening.maxZ + side.maxZ) / 2, width: side.maxZ - opening.maxZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: (opening.minZ + opening.maxZ) / 2, width: opening.maxZ - opening.minZ, y0: opening.height, facing: '-x' });

  // The laylight replaces the dark ceiling's downlights and shadow gap.
  group.add(skirting());
  group.add(cornerShade());
  return group;
}

export const CLASSIC_WALL = '#ece6db';
export const CLASSIC_CEILING = '#ddd6ca';
const BOARD_TILE = 4;       // metres of floor in one board texture

// Pale oak boards, 20cm wide, in staggered lengths running down the room,
// each its own shade, with a soft grain and fine dark joints.
function boardTexture() {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  let seed = 31;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const px = S / BOARD_TILE;
  const bw = 0.2 * px;
  g.fillStyle = '#6f5840';
  g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += bw) {
    let y = -rnd() * 2 * px;
    while (y < S) {
      const len = (1.2 + rnd() * 1.4) * px;
      const v = Math.round((rnd() - 0.5) * 18);
      g.fillStyle = `rgb(${186 + v},${154 + v},${114 + v})`;
      g.fillRect(x + 1, y + 1, bw - 2, len - 2);
      // Grain: long soft lines along the board.
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(${rnd() < 0.5 ? '140,110,75' : '235,215,185'},${0.08 + rnd() * 0.12})`;
        g.lineWidth = 0.6 + rnd() * 1.6;
        const gx = x + 3 + rnd() * (bw - 6);
        g.beginPath();
        g.moveTo(gx, y + 2);
        g.bezierCurveTo(gx + (rnd() - 0.5) * 6, y + len * 0.33, gx + (rnd() - 0.5) * 6, y + len * 0.66, gx + (rnd() - 0.5) * 4, y + len - 2);
        g.stroke();
      }
      y += len;
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// The gallery ceiling: pale plaster, with a long laylight down the middle
// of the room, frosted glass in slim glazing bars set in a deep well, as
// in the great London galleries (owner's choice A, 4 December 2026).
export const LAYLIGHT = { halfWidth: 1.6, margin: 1.3, depth: 0.5 };
function laylightCeiling() {
  const g = new Group();
  const { main, height: H } = ROOM;
  const { halfWidth: hw, margin, depth } = LAYLIGHT;
  const z0 = main.minZ + margin, z1 = main.maxZ - margin;
  const plasterCeil = new MeshBasicMaterial({ color: CLASSIC_CEILING });
  const flat = (w, d, x, z, y, mat) => {
    const m = new Mesh(new PlaneGeometry(w, d), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
  };
  const mw = main.maxX - main.minX;
  // The ceiling round the opening.
  flat(mw, z0 - main.minZ, 0, (main.minZ + z0) / 2, H, plasterCeil);
  flat(mw, main.maxZ - z1, 0, (z1 + main.maxZ) / 2, H, plasterCeil);
  flat(-hw - main.minX, z1 - z0, (main.minX - hw) / 2, (z0 + z1) / 2, H, plasterCeil);
  flat(main.maxX - hw, z1 - z0, (main.maxX + hw) / 2, (z0 + z1) / 2, H, plasterCeil);
  // The well: its sides lighter towards the glass, lit by it.
  const wellMat = new MeshBasicMaterial({ map: wellTexture(), color: '#ffffff' });
  const side = (w, x, z, ry) => {
    const m = new Mesh(new PlaneGeometry(w, depth), wellMat);
    m.position.set(x, H + depth / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  side(z1 - z0, -hw, (z0 + z1) / 2, Math.PI / 2);
  side(z1 - z0, hw, (z0 + z1) / 2, -Math.PI / 2);
  side(2 * hw, 0, z0, 0);
  side(2 * hw, 0, z1, Math.PI);
  // The frosted glass, glowing softly, in its grid of glazing bars.
  const glass = new Mesh(new PlaneGeometry(2 * hw, z1 - z0), new MeshBasicMaterial({ map: laylightTexture(2 * hw, z1 - z0), toneMapped: false }));
  glass.rotation.x = Math.PI / 2;
  glass.position.set(0, H + depth, (z0 + z1) / 2);
  g.add(glass);
  return g;
}

function wellTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#f6f1e7');
  gr.addColorStop(1, '#cfc7b9');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function laylightTexture(w, d) {
  const per = 160;                     // pixels per metre
  const c = document.createElement('canvas');
  c.width = Math.round(w * per);
  c.height = Math.min(4096, Math.round(d * per));
  const g = c.getContext('2d');
  // Brighter down the middle, as daylight through frosted glass.
  const gr = g.createLinearGradient(0, 0, c.width, 0);
  gr.addColorStop(0, '#efe9dd');
  gr.addColorStop(0.5, '#fbf8f1');
  gr.addColorStop(1, '#efe9dd');
  g.fillStyle = gr;
  g.fillRect(0, 0, c.width, c.height);
  // Glazing: fine bars round small panes about 40cm square, gathered by
  // heavier bars into bays about 1.6m long, as in a Victorian laylight.
  const sy = c.height / Math.round(d * per);          // canvas may be capped
  const bars = (step, thick, colour) => {
    g.fillStyle = colour;
    const cols = Math.max(1, Math.round(w / step));
    for (let i = 1; i < cols; i++) g.fillRect(Math.round((c.width * i) / cols - thick / 2), 0, thick, c.height);
    for (let y = step * per * sy; y < c.height - 1; y += step * per * sy) g.fillRect(0, Math.round(y - thick / 2), c.width, thick);
  };
  bars(0.4, 2, '#e1dace');
  bars(1.6, 6, '#c4bcad');
  g.fillStyle = '#c4bcad';
  g.fillRect(0, 0, c.width, 6); g.fillRect(0, c.height - 6, c.width, 6);
  g.fillRect(0, 0, 6, c.height); g.fillRect(c.width - 6, 0, 6, c.height);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}


// Where wall meets floor: a slim recessed shadow gap instead of a skirting
// board, with soft contact shading up the wall and across the floor. This is
// what makes the walls feel built rather than floating.
function skirting() {
  const g = new Group();
  const { main, side, opening } = ROOM;
  const gapMat = new MeshBasicMaterial({ color: '#0a0706' });
  const fade = edgeFadeTexture();
  const wallShade = new MeshBasicMaterial({ map: fade, color: '#000000', transparent: true, opacity: 0.32, depthWrite: false });
  const floorShade = new MeshBasicMaterial({ map: fade, color: '#000000', transparent: true, opacity: 0.4, depthWrite: false });
  const t = ROOM.wallThickness;
  // [x, z, length, rotationY], each run along the foot of a wall, facing into the room.
  const runs = [
    [0, main.minZ, main.maxX - main.minX, 0],
    ...entranceRuns().filter((r) => !r.y0).map((r) => [r.x, main.maxZ, r.width, Math.PI]),
    [main.maxX, (main.minZ + main.maxZ) / 2, main.maxZ - main.minZ, -Math.PI / 2],
    [main.minX, (main.minZ + opening.minZ) / 2, opening.minZ - main.minZ, Math.PI / 2],
    [main.minX, (opening.maxZ + main.maxZ) / 2, main.maxZ - opening.maxZ, Math.PI / 2],
    [side.minX, (side.minZ + side.maxZ) / 2, side.maxX - side.minX, Math.PI / 2],
    [(side.minX + side.maxX) / 2, side.minZ, side.maxX - side.minX, 0],
    [(side.minX + side.maxX) / 2, side.maxZ, side.maxX - side.minX, Math.PI],
    [side.maxX, (side.minZ + opening.minZ) / 2, opening.minZ - side.minZ, -Math.PI / 2],
    [side.maxX, (opening.maxZ + side.maxZ) / 2, side.maxZ - opening.maxZ, -Math.PI / 2],
  ];
  for (const [x, z, len, ry] of runs) {
    const nx = Math.sin(ry), nz = Math.cos(ry);   // into the room
    const gap = new Mesh(new PlaneGeometry(len, 0.022), gapMat);
    gap.position.set(x + nx * 0.003, 0.011, z + nz * 0.003);
    gap.rotation.y = ry;
    g.add(gap);
    const up = new Mesh(new PlaneGeometry(len, 0.32), wallShade);
    up.position.set(x + nx * 0.002, 0.16, z + nz * 0.002);
    up.rotation.y = ry;
    up.renderOrder = 1;
    g.add(up);
    // Lying on the floor; the texture is flipped so the dark edge is at the wall.
    const acrossGeo = new PlaneGeometry(len, 0.28);
    const uv = acrossGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const across = new Mesh(acrossGeo, floorShade);
    across.userData.fine = true;
    across.rotation.order = 'YXZ';
    across.rotation.set(-Math.PI / 2, ry, 0);
    across.position.set(x + nx * 0.14, 0.004, z + nz * 0.14);
    across.renderOrder = 1;
    g.add(across);
  }
  // The reveals of the opening get the same gap.
  for (const z of [opening.minZ, opening.maxZ]) {
    const gap = new Mesh(new PlaneGeometry(t, 0.022), gapMat);
    gap.position.set(main.minX - t / 2, 0.011, z + (z === opening.minZ ? 0.003 : -0.003));
    gap.rotation.y = z === opening.minZ ? 0 : Math.PI;
    g.add(gap);
  }
  return g;
}


// Soft shading in the vertical corners, on both walls of each corner, so
// the corners recede the way they do in a real room.
function cornerShade() {
  const g = new Group();
  const { main, side, height: H } = ROOM;
  const mat = new MeshBasicMaterial({ map: sideFadeTexture(), color: '#000000', transparent: true, opacity: 0.3, depthWrite: false });
  const width = 0.6;
  // [corner x, corner z, direction along the wall away from the corner, wall's normal into the room]
  const strips = [
    [main.minX, main.minZ, [1, 0], [0, 1]], [main.minX, main.minZ, [0, 1], [1, 0]],
    [main.maxX, main.minZ, [-1, 0], [0, 1]], [main.maxX, main.minZ, [0, 1], [-1, 0]],
    [main.minX, main.maxZ, [1, 0], [0, -1]], [main.minX, main.maxZ, [0, -1], [1, 0]],
    [main.maxX, main.maxZ, [-1, 0], [0, -1]], [main.maxX, main.maxZ, [0, -1], [-1, 0]],
    [side.minX, side.minZ, [1, 0], [0, 1]], [side.minX, side.minZ, [0, 1], [1, 0]],
    [side.maxX, side.minZ, [-1, 0], [0, 1]], [side.maxX, side.minZ, [0, 1], [-1, 0]],
    [side.minX, side.maxZ, [1, 0], [0, -1]], [side.minX, side.maxZ, [0, -1], [1, 0]],
    [side.maxX, side.maxZ, [-1, 0], [0, -1]], [side.maxX, side.maxZ, [0, -1], [-1, 0]],
  ];
  for (const [cx, cz, [ax, az], [nx, nz]] of strips) {
    const geo = new PlaneGeometry(width, H);
    const ry = Math.atan2(nx, nz);
    // The plane's own left-to-right direction once turned to face the room.
    const lx = Math.cos(ry), lz = -Math.sin(ry);
    if (lx * ax + lz * az < 0) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    const m = new Mesh(geo, mat);
    m.rotation.y = ry;
    m.position.set(cx + ax * (width / 2) + nx * 0.002, H / 2, cz + az * (width / 2) + nz * 0.002);
    m.renderOrder = 1;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------------------
// The modern room (reference/modern-room-agreed-sample.png): smooth warm
// white walls 3m high with a fine shadow gap at their foot; above them a
// near-black void with beams across and a black lighting track 0.75m out
// from each wall and across the far end; a poured concrete floor. The
// living room through the opening is unchanged.
export const TRACK_OUT = 0.75;        // track's distance from the walls
export const TRACK_Y = 3.0;           // underside of the track

function buildModernRoom({ colours, textures, farWallColour = null }) {
  const group = new Group();
  const H = ROOM.height;
  const top = ROOM.wallTop;
  const { main, side, opening } = ROOM;

  // Smooth, warm white walls: the faintest hand-finished mottling.
  // The walls carry their own soft base light (light bounced round a pale
  // room), so the floor can stay darker by the visitor, as in the photograph.
  const white = new MeshStandardMaterial({
    color: '#f2efea', roughness: 0.94, metalness: 0,
    emissive: '#67625b',
  });
  // The far wall in the company's colour (owner's choice, 4 December 2026),
  // with the same soft base light, in proportion to how dark the colour is.
  const far = farWallColour ? new MeshStandardMaterial({
    color: farWallColour, roughness: 0.94, metalness: 0,
    emissive: new Color(farWallColour).multiplyScalar(0.42),
  }) : white;
  // Above the walls the room is dark: drawn flat so no light shows on it.
  const dark = new MeshBasicMaterial({ color: '#060505', toneMapped: false });
  // Beams: their undersides catch a little of the light from below, their
  // sides less, so each reads against the black between them.
  const beamMat = new MeshBasicMaterial({ color: '#2b2825', toneMapped: false });
  const beamSideMat = new MeshBasicMaterial({ color: '#151311', toneMapped: false });
  const trackMat = new MeshStandardMaterial({ color: '#0e0d0d', roughness: 0.55, metalness: 0.2 });
  const plaster = new MeshStandardMaterial({ color: colours.plaster, map: textures.plaster, roughness: 0.92, metalness: 0 });

  // Floors: concrete in the gallery, oak through the opening and in the
  // living room.
  const concrete = concreteFloor(textures);
  concrete.userData.reflective = 0.9;
  const mainFloorGeo = new PlaneGeometry(main.maxX - main.minX, main.maxZ - main.minZ);
  {
    const uv = mainFloorGeo.attributes.uv, pos = mainFloorGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const wx = pos.getX(i) + (main.minX + main.maxX) / 2;
      const wz = -pos.getY(i) + (main.minZ + main.maxZ) / 2;
      // Offset so a slab joint runs down the room just off centre, as poured.
      uv.setXY(i, (wx + 0.9) / CONCRETE_TILE, (wz + 0.6) / CONCRETE_TILE);
    }
  }
  const floor = new Mesh(mainFloorGeo, concrete);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((main.minX + main.maxX) / 2, 0, (main.minZ + main.maxZ) / 2);
  floor.name = 'floor';
  group.add(floor);

  const oak = oakFloor(textures);
  oak.userData.reflective = 0.9;
  const sx0 = side.minX, sx1 = main.minX, sz0 = side.minZ, sz1 = side.maxZ;
  const homeGeo = new PlaneGeometry(sx1 - sx0, sz1 - sz0);
  {
    const uv = homeGeo.attributes.uv, pos = homeGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (pos.getX(i) + (sx0 + sx1) / 2) / FLOOR_TILE[0], (-pos.getY(i) + (sz0 + sz1) / 2) / FLOOR_TILE[1]);
    }
  }
  const homeFloor = new Mesh(homeGeo, oak);
  homeFloor.rotation.x = -Math.PI / 2;
  homeFloor.position.set((sx0 + sx1) / 2, 0, (sz0 + sz1) / 2);
  homeFloor.userData.floor = true;
  group.add(homeFloor);

  // The dark ceiling over the gallery; the living room keeps its pale one.
  const ceilMain = new Mesh(new PlaneGeometry(main.maxX - main.minX, main.maxZ - main.minZ), dark);
  ceilMain.rotation.x = Math.PI / 2;
  ceilMain.position.set(0, H, (main.minZ + main.maxZ) / 2);
  group.add(ceilMain);
  const homeCeiling = new MeshStandardMaterial({ color: '#efebe4', roughness: 0.95, metalness: 0 });
  const ceilSide = new Mesh(new PlaneGeometry(side.maxX - side.minX + ROOM.wallThickness, side.maxZ - side.minZ), homeCeiling);
  ceilSide.rotation.x = Math.PI / 2;
  ceilSide.position.set((side.minX + side.maxX + ROOM.wallThickness) / 2, H, (side.minZ + side.maxZ) / 2);
  group.add(ceilSide);

  // Gallery walls: white to the wall line, dark above it.
  const mw = main.maxX - main.minX;
  const mainLen = main.maxZ - main.minZ;
  const runs = [
    { x: 0, z: main.minZ, width: mw, facing: '+z' },
    ...entranceRuns().filter((r) => !r.y0).map((r) => ({ ...r, facing: '-z' })),
    { x: main.maxX, z: (main.minZ + main.maxZ) / 2, width: mainLen, facing: '-x' },
    { x: main.minX, z: (main.minZ + opening.minZ) / 2, width: opening.minZ - main.minZ, facing: '+x' },
    { x: main.minX, z: (opening.maxZ + main.maxZ) / 2, width: main.maxZ - opening.maxZ, facing: '+x' },
  ];
  for (const [i, r] of runs.entries()) {
    wall(group, i === 0 ? far : white, { ...r, y1: top });
    wall(group, dark, { ...r, y0: top });
  }
  // Over the front doorway: white to the wall line, dark above.
  {
    const over = entranceRuns().find((r) => r.y0);
    wall(group, white, { ...over, y1: top, facing: '-z' });
    wall(group, dark, { ...over, y0: top, facing: '-z' });
  }
  // Over the opening: white up to the wall line if the opening is lower.
  const ow = opening.maxZ - opening.minZ, oz = (opening.minZ + opening.maxZ) / 2;
  if (opening.height < top) wall(group, white, { x: main.minX, z: oz, width: ow, y0: opening.height, y1: top, facing: '+x' });
  wall(group, dark, { x: main.minX, z: oz, width: ow, y0: Math.max(opening.height, top), facing: '+x' });

  // The opening's reveals and soffit, a touch deeper in tone.
  const t = ROOM.wallThickness;
  const reveal = white.clone();
  reveal.color = new Color('#f1eee8').multiplyScalar(0.84);
  for (const [z, facing] of [[opening.minZ, '+z'], [opening.maxZ, '-z']]) {
    wall(group, reveal, { x: main.minX - t / 2, z, width: t, y1: opening.height, facing });
  }
  const soffit = panel(t, ow, reveal);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(main.minX - t / 2, opening.height, oz);
  group.add(soffit);

  // The living room's walls, as in the classic room.
  const sw = side.maxX - side.minX;
  wall(group, plaster, { x: side.minX, z: (side.minZ + side.maxZ) / 2, width: sw, facing: '+x' });
  const win = LIVING.window;
  wall(group, plaster, { x: (side.minX + win.x0) / 2, z: side.minZ, width: win.x0 - side.minX, facing: '+z' });
  wall(group, plaster, { x: (win.x1 + side.maxX) / 2, z: side.minZ, width: side.maxX - win.x1, facing: '+z' });
  wall(group, plaster, { x: (win.x0 + win.x1) / 2, z: side.minZ, width: win.x1 - win.x0, y1: win.y0, facing: '+z' });
  wall(group, plaster, { x: (win.x0 + win.x1) / 2, z: side.minZ, width: win.x1 - win.x0, y0: win.y1, facing: '+z' });
  wall(group, plaster, { x: (side.minX + side.maxX) / 2, z: side.maxZ, width: sw, facing: '-z' });
  wall(group, plaster, { x: side.maxX, z: (side.minZ + opening.minZ) / 2, width: opening.minZ - side.minZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: (opening.maxZ + side.maxZ) / 2, width: side.maxZ - opening.maxZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: oz, width: ow, y0: opening.height, facing: '-x' });

  // A black steel upright on the left wall, at the edge of the opening.
  const upright = new Mesh(new BoxGeometry(0.06, H, 0.14), new MeshStandardMaterial({ color: '#121111', roughness: 0.6 }));
  upright.position.set(main.minX + 0.03, H / 2, opening.minZ - 0.07);
  group.add(upright);

  // Beams across the dark ceiling, about a metre apart.
  const beamDepth = 0.3;
  // BoxGeometry faces: +x, -x, +y, -y (underside), +z, -z.
  const beamFaces = [beamSideMat, beamSideMat, beamSideMat, beamMat, beamSideMat, beamSideMat];
  for (let z = main.maxZ - 0.3; z > main.minZ + 0.2; z -= 0.95) {
    const beam = new Mesh(new BoxGeometry(mw, beamDepth, 0.13), beamFaces);
    beam.position.set(0, H - beamDepth / 2, z);
    group.add(beam);
  }
  // A pale duct running down the middle, as in the owner's photograph.
  const duct = new Mesh(new BoxGeometry(0.22, 0.16, mainLen - 0.6), new MeshBasicMaterial({ color: '#26231f', toneMapped: false }));
  duct.position.set(0, H - beamDepth - 0.08, (main.minZ + main.maxZ) / 2 + 0.3);
  group.add(duct);

  // The black lighting track: along each long wall and across the far end.
  const tx = main.maxX - TRACK_OUT;
  const tz = main.minZ + TRACK_OUT;
  for (const x of [-tx, tx]) {
    const len = main.maxZ - tz;
    const rail = new Mesh(new BoxGeometry(0.05, 0.05, len), trackMat);
    rail.position.set(x, TRACK_Y + 0.025, (main.maxZ + tz) / 2);
    group.add(rail);
  }
  const cross = new Mesh(new BoxGeometry(2 * tx + 0.05, 0.05, 0.05), trackMat);
  cross.position.set(0, TRACK_Y + 0.025, tz);
  group.add(cross);
  // Thin black drop rods holding the track up to the beams.
  const rod = new BoxGeometry(0.012, H - beamDepth - TRACK_Y - 0.05, 0.012);
  for (let z = main.maxZ - 1.2; z > tz; z -= 2.85) {
    for (const x of [-tx, tx]) {
      const m = new Mesh(rod, trackMat);
      m.position.set(x, (TRACK_Y + 0.05 + H - beamDepth) / 2, z);
      group.add(m);
    }
  }

  // Light from the lit walls spilling onto the floor at their foot, so the
  // floor is lighter by the walls and at the far end, as in the photograph.
  const spill = new MeshBasicMaterial({
    map: topGlowTexture(), color: new Color('#b3ada4'), transparent: true, opacity: 0.85,
    blending: AdditiveBlending, depthWrite: false,
  });
  const spillRuns = [
    [0, main.minZ, mw, 0, 3.2],
    [main.maxX, (main.minZ + main.maxZ) / 2, mainLen, -Math.PI / 2, 1.6],
    [main.minX, (main.minZ + opening.minZ) / 2, opening.minZ - main.minZ, Math.PI / 2, 1.6],
  ];
  for (const [x, z, len, ry, reach] of spillRuns) {
    const nx = Math.sin(ry), nz = Math.cos(ry);
    // Brightest at the wall, fading out across the floor.
    const m = new Mesh(new PlaneGeometry(len, reach), spill);
    m.rotation.order = 'YXZ';
    m.rotation.set(-Math.PI / 2, ry, 0);
    m.position.set(x + nx * reach / 2, 0.003, z + nz * reach / 2);
    m.renderOrder = 1;
    m.userData.fine = true;
    group.add(m);
  }

  group.add(skirting());
  group.add(cornerShade());
  return group;
}
