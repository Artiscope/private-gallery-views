// The architecture: floor, walls, ceiling, the opening to the side room,
// the shadow gap glow and the ceiling downlights.
import {
  Group, Mesh, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial,
  CircleGeometry, RingGeometry, AdditiveBlending, Color, DoubleSide,
} from 'three';
import { ROOM } from './layout.js';
import { FLOOR_TILE, topGlowTexture, edgeFadeTexture, haloTexture } from './textures.js';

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

export function buildRoom({ colours, featureWallColour, textures }) {
  const group = new Group();
  const H = ROOM.height;
  const { main, side, opening } = ROOM;

  const plaster = new MeshStandardMaterial({
    color: colours.plaster, map: textures.plaster, roughness: 0.92, metalness: 0,
  });
  const feature = new MeshStandardMaterial({
    color: featureWallColour, map: textures.plaster, roughness: 0.9, metalness: 0,
  });
  const ceiling = new MeshStandardMaterial({ color: '#17110e', roughness: 1, metalness: 0 });
  const oak = new MeshStandardMaterial({
    color: new Color(1, 1, 1), map: textures.oak, roughness: 0.42, metalness: 0,
  });
  oak.userData.reflective = 0.9;

  // Floor: one sheet under both rooms, herringbone at true plank size.
  const fx0 = side.minX, fx1 = main.maxX, fz0 = main.minZ, fz1 = main.maxZ;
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
  floor.name = 'floor';
  group.add(floor);

  // Ceilings.
  const ceilMain = new Mesh(new PlaneGeometry(main.maxX - main.minX, main.maxZ - main.minZ), ceiling);
  ceilMain.rotation.x = Math.PI / 2;
  ceilMain.position.set(0, H, (main.minZ + main.maxZ) / 2);
  group.add(ceilMain);
  const ceilSide = new Mesh(new PlaneGeometry(side.maxX - side.minX + ROOM.wallThickness, side.maxZ - side.minZ), ceiling);
  ceilSide.rotation.x = Math.PI / 2;
  ceilSide.position.set((side.minX + side.maxX + ROOM.wallThickness) / 2, H, (side.minZ + side.maxZ) / 2);
  group.add(ceilSide);

  // Main room walls.
  const mw = main.maxX - main.minX;
  const mainLen = main.maxZ - main.minZ;
  wall(group, feature, { x: 0, z: main.minZ, width: mw, facing: '+z' });            // feature wall
  wall(group, plaster, { x: 0, z: main.maxZ, width: mw, facing: '-z' });            // entrance wall
  wall(group, plaster, { x: main.maxX, z: (main.minZ + main.maxZ) / 2, width: mainLen, facing: '-x' }); // right
  // Left wall, in three parts around the opening.
  wall(group, plaster, { x: main.minX, z: (main.minZ + opening.minZ) / 2, width: opening.minZ - main.minZ, facing: '+x' });
  wall(group, plaster, { x: main.minX, z: (opening.maxZ + main.maxZ) / 2, width: main.maxZ - opening.maxZ, facing: '+x' });
  wall(group, plaster, { x: main.minX, z: (opening.minZ + opening.maxZ) / 2, width: opening.maxZ - opening.minZ, y0: opening.height, facing: '+x' });

  // Thickness of the opening (the reveals), so it reads as a real wall.
  const t = ROOM.wallThickness;
  for (const [z, facing] of [[opening.minZ, '+z'], [opening.maxZ, '-z']]) {
    wall(group, plaster, { x: main.minX - t / 2, z, width: t, y1: opening.height, facing });
  }
  const soffit = panel(t, opening.maxZ - opening.minZ, plaster);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(main.minX - t / 2, opening.height, (opening.minZ + opening.maxZ) / 2);
  group.add(soffit);

  // Side room walls.
  const sw = side.maxX - side.minX;
  wall(group, plaster, { x: side.minX, z: (side.minZ + side.maxZ) / 2, width: sw, facing: '+x' });
  wall(group, plaster, { x: (side.minX + side.maxX) / 2, z: side.minZ, width: sw, facing: '+z' });
  wall(group, plaster, { x: (side.minX + side.maxX) / 2, z: side.maxZ, width: sw, facing: '-z' });
  // Its right wall is the back of the main left wall, either side of the opening.
  wall(group, plaster, { x: side.maxX, z: (side.minZ + opening.minZ) / 2, width: opening.minZ - side.minZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: (opening.maxZ + side.maxZ) / 2, width: side.maxZ - opening.maxZ, facing: '-x' });
  wall(group, plaster, { x: side.maxX, z: (opening.minZ + opening.maxZ) / 2, width: opening.maxZ - opening.minZ, y0: opening.height, facing: '-x' });

  group.add(shadowGap(colours));
  group.add(skirting());
  group.add(downlights());
  return group;
}

// The shadow gap: a slim warm line where wall meets ceiling, with a faint
// glow fading down the wall beneath it.
function shadowGap() {
  const g = new Group();
  const { main, side } = ROOM;
  const H = ROOM.height;
  const lineMat = new MeshBasicMaterial({ color: new Color('#e9c98f') });
  const glowMat = new MeshBasicMaterial({
    map: topGlowTexture(), color: new Color('#c58a4a'), transparent: true, opacity: 0.22,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const runs = [
    // [x, z, length, rotationY] for walls of both rooms, inset 1cm from the wall.
    [0, main.minZ + 0.01, main.maxX - main.minX, 0],
    [0, main.maxZ - 0.01, main.maxX - main.minX, Math.PI],
    [main.maxX - 0.01, (main.minZ + main.maxZ) / 2, main.maxZ - main.minZ, -Math.PI / 2],
    [main.minX + 0.01, (main.minZ + main.maxZ) / 2, main.maxZ - main.minZ, Math.PI / 2],
    [side.minX + 0.01, (side.minZ + side.maxZ) / 2, side.maxX - side.minX, Math.PI / 2],
    [(side.minX + side.maxX) / 2, side.minZ + 0.01, side.maxX - side.minX, 0],
    [(side.minX + side.maxX) / 2, side.maxZ - 0.01, side.maxX - side.minX, Math.PI],
  ];
  for (const [x, z, len, ry] of runs) {
    const line = new Mesh(new PlaneGeometry(len, 0.03), lineMat);
    line.position.set(x, H - 0.015, z);
    line.rotation.y = ry;
    g.add(line);
    const glow = new Mesh(new PlaneGeometry(len, 0.9), glowMat);
    glow.position.set(x, H - 0.03 - 0.45, z);
    glow.rotation.y = ry;
    glow.renderOrder = 2;
    g.add(glow);
  }
  return g;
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
    [0, main.maxZ, main.maxX - main.minX, Math.PI],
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

// Small round lights set into the ceiling, as in the reference, each with
// a dark bronze trim and a soft halo on the ceiling around it.
function downlights() {
  const g = new Group();
  const mat = new MeshBasicMaterial({ color: new Color('#f1d9a6') });
  const trim = new MeshBasicMaterial({ color: new Color('#3a2c1f') });
  const halo = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#a8875a'), transparent: true, opacity: 0.35,
    blending: AdditiveBlending, depthWrite: false,
  });
  const trimGeo = new RingGeometry(0.075, 0.098, 40);
  const haloGeo = new PlaneGeometry(0.9, 0.9);
  const geo = new CircleGeometry(0.075, 32);
  const spots = [];
  for (const z of [-7.3, -10.6]) for (const x of [-2.4, 0, 2.4]) spots.push([x, z]);
  spots.push([ROOM.side.minX + 2.5, (ROOM.side.minZ + ROOM.side.maxZ) / 2]);
  for (const [x, z] of spots) {
    const d = new Mesh(geo, mat);
    d.rotation.x = Math.PI / 2;
    d.position.set(x, ROOM.height - 0.002, z);
    const ring = new Mesh(trimGeo, trim);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, ROOM.height - 0.002, z);
    const glow = new Mesh(haloGeo, halo);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(x, ROOM.height - 0.004, z);
    glow.renderOrder = 2;
    glow.userData.fine = true;
    g.add(d, ring, glow);
  }
  g.userData.spots = spots;
  return g;
}
