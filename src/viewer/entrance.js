// The foyer: where the visitor arrives (owner's choice B, 4 December 2026),
// in the manner of the modern room. A white lobby under a dark beamed
// ceiling with a black lighting track, a poured concrete floor, and in the
// far wall a tall, deep black portal set off-centre. To its left the
// exhibition is lettered as gallery wall text, lit by two spotlights on
// the track, with a low black bench before it. Inside the portal, black
// velvet curtains hide the gallery until the visitor walks in.
import {
  Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, CircleGeometry, MeshPhysicalMaterial,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Color, AdditiveBlending, SpotLight,
} from 'three';
import { ROOM } from './layout.js';
import { scallopTexture, haloTexture, CONCRETE_TILE } from './textures.js';
import { buildTitleWall } from './title.js';

// The plate over the doorway inside the gallery: "Exit" in white on black.
function exitTexture() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 200;
  const g = c.getContext('2d');
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const draw = () => {
    g.fillStyle = '#0d0d0d';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#eceef0';
    g.font = '600 96px Archivo, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Exit', c.width / 2, c.height / 2 + 4);
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.load?.('600 96px Archivo').then(draw).catch(() => {});
  return t;
}

const box = (w, h, d, mat, x, y, z) => {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};

const TRACK_OUT = 1.1;          // the track's distance from the portal wall

export function buildEntrance({ textures, title, galleryName, artists = [], welcome = {} }) {
  const group = new Group();
  const { door, foyer, main } = ROOM;
  const t = ROOM.wallThickness;
  const front = main.maxZ + t;                 // the foyer side of the entrance wall
  const fw = foyer.maxX - foyer.minX;
  const fd = foyer.maxZ - front;
  const FH = foyer.height;
  const top = foyer.wallTop;
  const cx = (foyer.minX + foyer.maxX) / 2;
  const midX = (door.x0 + door.x1) / 2;
  const dw = door.x1 - door.x0;

  // Materials, as in the modern room: warm white walls carrying their own
  // soft base light, a dark void above them, black for the portal and the
  // bench, and poured concrete underfoot.
  const white = new MeshStandardMaterial({ color: '#f2efea', roughness: 0.94, metalness: 0, emissive: '#6d6861' });
  const dark = new MeshBasicMaterial({ color: '#060505', toneMapped: false });
  const beamMat = new MeshBasicMaterial({ color: '#2b2825', toneMapped: false });
  const beamSide = new MeshBasicMaterial({ color: '#151311', toneMapped: false });
  const black = new MeshStandardMaterial({ color: '#0e0e0e', roughness: 0.55, metalness: 0 });
  const trackMat = new MeshStandardMaterial({ color: '#0e0d0d', roughness: 0.55, metalness: 0.2 });
  const gap = new MeshBasicMaterial({ color: '#1c1a18' });

  // Floor.
  const concrete = new MeshStandardMaterial({
    map: textures.concrete, roughnessMap: textures.concreteRough, roughness: 1, metalness: 0,
  });
  concrete.userData.reflective = 0.6;
  const floorGeo = new PlaneGeometry(fw, fd);
  {
    const uv = floorGeo.attributes.uv, pos = floorGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (pos.getX(i) + cx + 0.4) / CONCRETE_TILE, (-pos.getY(i) + front + fd / 2) / CONCRETE_TILE);
    }
  }
  const floor = new Mesh(floorGeo, concrete);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, front + fd / 2);
  floor.userData.floor = true;
  group.add(floor);

  // Walls: white to the wall line, dark above; the portal wall in three
  // parts round the opening. A slim shadow gap at the foot of each.
  const plane = (w, h, mat, x, y, z, ry) => {
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };
  const runs = [
    { w: door.x0 - foyer.minX, x: (foyer.minX + door.x0) / 2, z: front, ry: 0 },
    { w: foyer.maxX - door.x1, x: (door.x1 + foyer.maxX) / 2, z: front, ry: 0 },
    { w: fd, x: foyer.minX, z: front + fd / 2, ry: Math.PI / 2 },
    { w: fd, x: foyer.maxX, z: front + fd / 2, ry: -Math.PI / 2 },
    { w: fw, x: cx, z: foyer.maxZ, ry: Math.PI },
  ];
  for (const r of runs) {
    plane(r.w, top, white, r.x, top / 2, r.z, r.ry);
    plane(r.w, FH - top, dark, r.x, (top + FH) / 2, r.z, r.ry);
    const g = plane(r.w, 0.02, gap, r.x + Math.sin(r.ry) * 0.003, 0.01, r.z + Math.cos(r.ry) * 0.003, r.ry);
    g.renderOrder = 1;
  }
  plane(dw, top - door.height, white, midX, (top + door.height) / 2, front, 0);
  plane(dw, FH - top, dark, midX, (top + FH) / 2, front, 0);

  // Ceiling: dark, with beams across about a metre apart, and the black
  // track running along in front of the portal wall on drop rods.
  const ceil = new Mesh(new PlaneGeometry(fw, fd), dark);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, FH, front + fd / 2);
  group.add(ceil);
  const beamDepth = 0.3;
  const beamFaces = [beamSide, beamSide, beamSide, beamMat, beamSide, beamSide];
  for (let z = front + 0.35; z < foyer.maxZ - 0.1; z += 0.95) {
    const beam = new Mesh(new BoxGeometry(fw, beamDepth, 0.13), beamFaces);
    beam.position.set(cx, FH - beamDepth / 2, z);
    group.add(beam);
  }
  const trackZ = front + TRACK_OUT;
  group.add(box(fw - 0.6, 0.05, 0.05, trackMat, cx, top + 0.025, trackZ));
  for (const x of [foyer.minX + 0.6, cx, foyer.maxX - 0.6]) {
    group.add(box(0.012, FH - beamDepth - top - 0.05, 0.012, trackMat, x, (top + 0.05 + FH - beamDepth) / 2, trackZ));
  }

  // The wall text: left-aligned, to the left of the portal.
  const portalSide = 0.3, portalTop = 0.45, portalDepth = 0.55;
  const text = buildTitleWall({ title, galleryName, artists, welcome });
  const textRight = door.x0 - portalSide - 0.5;
  if (text) {
    text.position.set(textRight - text.userData.width / 2, 2.85 - text.userData.height / 2, front + 0.004);
    group.add(text);
  }
  const textCentre = text ? textRight - text.userData.width / 2 : -1.6;

  // Spotlights on the track: one on the wall text, one on the portal, each
  // throwing the modern room's soft oval of light down the wall.
  const scallopW = 2.8;
  const scallopMat = new MeshBasicMaterial({
    map: scallopTexture({ height: top, width: scallopW, out: TRACK_OUT, aimY: 1.85, beam: 40 }),
    color: new Color('#ffe9cf'), transparent: true, opacity: 0.38, blending: AdditiveBlending, depthWrite: false,
  });
  const headGeo = new CylinderGeometry(0.042, 0.048, 0.15, 20);
  const lensMat = new MeshBasicMaterial({ color: new Color('#fff4e2'), toneMapped: false });
  const haloMat = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#ffe8c8'), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  });
  for (const x of [textCentre, midX]) {
    const s = new Mesh(new PlaneGeometry(scallopW, top), scallopMat);
    s.position.set(x, top / 2, front + 0.004);
    s.renderOrder = 3;
    group.add(s);
    const head = new Group();
    head.add(new Mesh(headGeo, black));
    const lens = new Mesh(new CircleGeometry(0.03, 20), lensMat);
    lens.position.y = -0.076;
    lens.rotation.x = Math.PI / 2;
    head.add(lens);
    const halo = new Mesh(new PlaneGeometry(0.22, 0.22), haloMat);
    halo.position.y = -0.08;
    halo.rotation.x = Math.PI / 2;
    halo.renderOrder = 5;
    head.add(halo);
    head.position.set(x, top - 0.08, trackZ);
    head.rotation.x = -Math.atan2(TRACK_OUT, top - 1.85);
    group.add(head);
  }

  // The portal: a deep black frame standing out from the wall, lined in
  // black right through to the gallery.
  const ph = door.height + portalTop;
  const pz = front + portalDepth / 2;
  group.add(box(portalSide, ph, portalDepth, black, door.x0 - portalSide / 2, ph / 2, pz));
  group.add(box(portalSide, ph, portalDepth, black, door.x1 + portalSide / 2, ph / 2, pz));
  group.add(box(dw, portalTop, portalDepth, black, midX, door.height + portalTop / 2, pz));
  plane(t, door.height, black, door.x0, door.height / 2, main.maxZ + t / 2, Math.PI / 2);
  plane(t, door.height, black, door.x1, door.height / 2, main.maxZ + t / 2, -Math.PI / 2);
  const soffit = new Mesh(new PlaneGeometry(dw, t), black);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(midX, door.height, main.maxZ + t / 2);
  group.add(soffit);
  const sill = box(dw, 0.006, t + portalDepth, black, midX, 0.003, main.maxZ + (t + portalDepth) / 2);
  sill.userData.floor = true;
  group.add(sill);

  // The low black bench before the wall text.
  const fb = foyer.bench;
  // A solid black seat on a recessed base, so it seems to float.
  group.add(box(fb.length, fb.height - 0.07, fb.depth, black, fb.x, 0.07 + (fb.height - 0.07) / 2, fb.z));
  group.add(box(fb.length - 0.12, 0.07, fb.depth - 0.12, gap, fb.x, 0.035, fb.z));

  // On the gallery side, a slim black frame round the doorway, and a black
  // plate lettered "Exit" above it. Selecting the plate walks the visitor
  // back out to the foyer (index.js).
  const gw = 0.07, gp = 0.04;
  group.add(box(gw, door.height + gw, gp, black, door.x0 - gw / 2, (door.height + gw) / 2, main.maxZ - gp / 2));
  group.add(box(gw, door.height + gw, gp, black, door.x1 + gw / 2, (door.height + gw) / 2, main.maxZ - gp / 2));
  group.add(box(dw + 2 * gw, gw, gp, black, midX, door.height + gw / 2, main.maxZ - gp / 2));
  const signY = door.height + gw + 0.16;
  const sign = new Mesh(new PlaneGeometry(0.64, 0.2), new MeshBasicMaterial({ map: exitTexture(), toneMapped: false }));
  sign.position.set(midX, signY, main.maxZ - 0.006);
  sign.rotation.y = Math.PI;
  sign.userData.exit = true;
  group.add(sign);

  // Real light: a broad wash on the portal wall from the track, and a soft
  // pool down the middle of the floor.
  const wash = new SpotLight('#fff3e6', 26, 10, 0.9, 1, 1.6);
  wash.position.set(cx - 0.3, top, trackZ + 0.2);
  wash.target.position.set(cx - 0.3, 1.4, front);
  const pool = new SpotLight('#fbf3e8', 20, 10, 1.1, 1, 1.6);
  pool.position.set(cx, top, front + fd / 2);
  pool.target.position.set(cx, 0, front + fd / 2);
  group.add(wash, wash.target, pool, pool.target);

  // Black velvet curtains deep inside the portal, so nothing of the
  // gallery shows from the foyer. They part slowly as the visitor walks in
  // and close again when they leave by the Exit.
  group.userData.curtains = buildCurtains(group, { door, z: main.maxZ + t / 2 });

  return group;
}

const CURTAIN_MS = 2600;

function buildCurtains(group, { door, z }) {
  const dw = door.x1 - door.x0;
  const w = dw / 2 + 0.04;                       // each panel, overlapping in the middle
  const h = door.height - 0.01;
  const velvet = new MeshPhysicalMaterial({
    color: '#020202', roughness: 1, metalness: 0, sheen: 0.35, sheenRoughness: 0.7, sheenColor: '#1c1c1c',
  });
  // Deep soft folds: the cloth swings in and out across its width.
  const geo = new PlaneGeometry(w, h, 64, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin((x / w) * Math.PI * 9) * 0.03 + Math.sin((x / w) * Math.PI * 23) * 0.006);
  }
  geo.computeVertexNormals();
  const panels = [-1, 1].map((side) => {
    const m = new Mesh(geo, velvet);
    m.userData.side = side;
    group.add(m);
    return m;
  });
  // open: 0 drawn across, 1 gathered at the sides.
  let open = 0;
  let anim = null;
  const place = () => {
    const gather = 1 - 0.74 * open;               // share of its width each panel keeps
    for (const m of panels) {
      const side = m.userData.side;
      const edge = side < 0 ? door.x0 : door.x1;  // the jamb it hangs from
      m.scale.set(gather, 1, 1 / Math.max(0.35, gather));
      m.position.set(edge - side * (w * gather) / 2, h / 2 + 0.005, z);
    }
  };
  place();
  const set = (target, onFrame, instant = false) => {
    if (open === target && !anim) return;
    const reduced = instant || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = open, start = performance.now();
    if (anim) cancelAnimationFrame(anim);
    const step = (now) => {
      const k = reduced ? 1 : Math.min(1, (now - start) / CURTAIN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;   // slow in, slow out
      open = from + (target - from) * e;
      place();
      onFrame?.();
      anim = k < 1 ? requestAnimationFrame(step) : null;
    };
    anim = requestAnimationFrame(step);
  };
  return {
    open: (onFrame) => set(1, onFrame),
    close: (onFrame, instant) => set(0, onFrame, instant),
    get isOpen() { return open > 0.5; },
  };
}
