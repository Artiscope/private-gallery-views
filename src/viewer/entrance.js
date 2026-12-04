// The foyer: where the visitor arrives, facing the doorway into the gallery
// with the exhibition title lettered above it (owner's request, 4 December
// 2026): black and silver. Black polished plaster walls divided by flush
// brushed-steel inlays, a steel portal round the doorway with black lacquer
// doors standing open, a polished black marble floor with white veining,
// nickel wall lights, silver lettering and a deep red runner leading
// through the doorway into the gallery.
import {
  Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, CircleGeometry, RingGeometry, MeshPhysicalMaterial,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Color, AdditiveBlending, SpotLight,
} from 'three';
import { ROOM } from './layout.js';
import { haloTexture } from './textures.js';
import { buildTitleWall } from './title.js';

const PX = 160;                     // floor texture pixels per metre

// Seeded so the stone and the wool look the same on every visit.
function random(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

// Polished black marble in 90cm slabs, each with its own drift of fine
// white veins, and a hairline joint between slabs.
function marbleTexture(width, depth) {
  const c = document.createElement('canvas');
  c.width = Math.round(width * PX);
  c.height = Math.round(depth * PX);
  const g = c.getContext('2d');
  const rnd = random(19);
  g.fillStyle = '#121212';
  g.fillRect(0, 0, c.width, c.height);
  const slab = 0.9 * PX;
  const x0 = (c.width / 2) % slab;
  for (let y = 0; y < c.height; y += slab) {
    for (let x = x0 - slab; x < c.width; x += slab) {
      const v = Math.round(rnd() * 6);
      g.fillStyle = `rgb(${16 + v},${16 + v},${17 + v})`;
      g.fillRect(x + 1, y + 1, slab - 2, slab - 2);
      // Cloudy depth in the stone.
      for (let k = 0; k < 10; k++) {
        g.fillStyle = `rgba(255,255,255,${0.01 + rnd() * 0.02})`;
        g.beginPath();
        g.arc(x + rnd() * slab, y + rnd() * slab, 10 + rnd() * 40, 0, Math.PI * 2);
        g.fill();
      }
      // Veins: long, softly blurred drifts gently curving across the slab.
      g.save();
      g.beginPath();
      g.rect(x + 1, y + 1, slab - 2, slab - 2);
      g.clip();
      g.filter = 'blur(0.8px)';
      g.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const main = k === 0;
        g.strokeStyle = `rgba(215,215,212,${main ? 0.26 : 0.07 + rnd() * 0.08})`;
        g.lineWidth = main ? 1.4 : 0.8;
        g.beginPath();
        const sx = x + rnd() * slab, ex = x + rnd() * slab;
        g.moveTo(sx, y);
        g.bezierCurveTo(sx + (ex - sx) * 0.35 + (rnd() - 0.5) * slab * 0.2, y + slab * 0.35, sx + (ex - sx) * 0.65 + (rnd() - 0.5) * slab * 0.2, y + slab * 0.65, ex, y + slab);
        g.stroke();
      }
      g.filter = 'none';
      g.restore();
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Deep red wool with a darker border, the pile shown as fine flecks.
function runnerTexture(width, length) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round((256 * length) / width);
  const g = c.getContext('2d');
  const rnd = random(5);
  g.fillStyle = '#6e151b';
  g.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < c.width * c.height * 0.06; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,0,6,0.22)' : 'rgba(170,60,60,0.12)';
    g.fillRect(rnd() * c.width, rnd() * c.height, 1.5, 1.5);
  }
  const b = Math.round((0.08 / width) * c.width);
  g.fillStyle = 'rgba(45,6,10,0.55)';
  g.fillRect(0, 0, b, c.height);
  g.fillRect(c.width - b, 0, b, c.height);
  g.fillRect(0, 0, c.width, b);
  g.fillRect(0, c.height - b, c.width, b);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The plate over the doorway inside the gallery: "Exit" in bright silver
// on black, softly lit from within.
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

// A soft wash of light for laying on a wall: full at the bottom edge,
// fading smoothly to nothing at the top (turn it over for light from above).
let washTexture = null;
function lightWash() {
  if (washTexture) return washTexture;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.12, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  washTexture = new CanvasTexture(c);
  return washTexture;
}

const box = (w, h, d, mat, x, y, z) => {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};

export function buildEntrance({ plasterMap, title, galleryName }) {
  const group = new Group();
  const { door, foyer, main } = ROOM;
  const t = ROOM.wallThickness;
  const front = main.maxZ + t;                 // the foyer side of the entrance wall
  const fw = foyer.maxX - foyer.minX;
  const fd = foyer.maxZ - front;
  const FH = foyer.height;
  const midX = (door.x0 + door.x1) / 2;
  const dw = door.x1 - door.x0;

  // Black polished plaster: a soft satin sheen that shows the light moving
  // across it. Brushed steel and lacquer pick up the room's reflections.
  const black = new MeshStandardMaterial({ color: '#202020', map: plasterMap, roughness: 0.32, metalness: 0 });
  black.userData.reflective = 0.5;
  const steel = new MeshStandardMaterial({ color: '#e4e6e9', roughness: 0.22, metalness: 0.9 });
  steel.userData.reflective = 2.2;
  // Concealed lines of warm light, and the washes they throw on the walls.
  const lightLine = new MeshBasicMaterial({ color: '#fff1dc', toneMapped: false });
  const washMat = new MeshBasicMaterial({
    map: lightWash(), color: new Color('#ffdcae'), transparent: true, opacity: 0.8,
    blending: AdditiveBlending, depthWrite: false,
  });
  const washDown = washMat.clone();
  washDown.opacity = 0.4;
  const lacquer = new MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.18, metalness: 0 });
  lacquer.userData.reflective = 0.9;

  // Floor: polished black marble, and a brushed steel sill in the doorway.
  const marble = new MeshStandardMaterial({ map: marbleTexture(fw, fd), roughness: 0.14, metalness: 0 });
  marble.userData.reflective = 1.4;
  const floor = new Mesh(new PlaneGeometry(fw, fd), marble);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((foyer.minX + foyer.maxX) / 2, 0, front + fd / 2);
  floor.userData.floor = true;
  group.add(floor);
  const sill = box(dw, 0.008, t + 0.02, steel, midX, 0.002, main.maxZ + t / 2);
  sill.userData.floor = true;
  group.add(sill);

  // Walls: the doorway wall in three parts, the sides and the back.
  const plane = (w, h, mat, x, y, z, ry) => {
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };
  plane(door.x0 - foyer.minX, FH, black, (foyer.minX + door.x0) / 2, FH / 2, front, 0);
  plane(foyer.maxX - door.x1, FH, black, (door.x1 + foyer.maxX) / 2, FH / 2, front, 0);
  plane(dw, FH - door.height, black, midX, (FH + door.height) / 2, front, 0);
  plane(fd, FH, black, foyer.minX, FH / 2, front + fd / 2, Math.PI / 2);
  plane(fd, FH, black, foyer.maxX, FH / 2, front + fd / 2, -Math.PI / 2);
  // The back wall, seen through the doorway from the gallery, holds a
  // little light so it never reads as a hole.
  const backBlack = black.clone();
  backBlack.emissive = new Color('#202020');
  plane(fw, FH, backBlack, (foyer.minX + foyer.maxX) / 2, FH / 2, foyer.maxZ, Math.PI);

  // Flush steel inlays: a slim strip at the foot and head of every wall,
  // and upright strips dividing the side and back walls into tall panels.
  const walls = [
    { len: door.x0 - foyer.minX, x: (foyer.minX + door.x0) / 2, z: front, ry: 0 },
    { len: foyer.maxX - door.x1, x: (door.x1 + foyer.maxX) / 2, z: front, ry: 0 },
    { len: fd, x: foyer.minX, z: front + fd / 2, ry: Math.PI / 2, panels: true },
    { len: fd, x: foyer.maxX, z: front + fd / 2, ry: -Math.PI / 2, panels: true },
    { len: fw, x: (foyer.minX + foyer.maxX) / 2, z: foyer.maxZ, ry: Math.PI, panels: true },
  ];
  const along = (len, h, d, mat, x, z, ry, y) => {
    const m = new Mesh(new BoxGeometry(len, h, d), mat);
    m.rotation.y = ry;
    m.position.set(x + Math.sin(ry) * d / 2, y, z + Math.cos(ry) * d / 2);
    group.add(m);
    return m;
  };
  for (const w of walls) {
    along(w.len, 0.07, 0.004, steel, w.x, w.z, w.ry, 0.035);            // skirting strip
    along(w.len, 0.025, 0.004, steel, w.x, w.z, w.ry, FH - 0.0125);     // at the ceiling
    // A concealed light line just above the skirting and just below the
    // ceiling, washing the wall up from the floor and down from the top.
    along(w.len, 0.012, 0.006, lightLine, w.x, w.z, w.ry, 0.076);
    along(w.len, 0.012, 0.006, lightLine, w.x, w.z, w.ry, FH - 0.032);
    const up = along(w.len, 2.2, 0.001, washMat, w.x, w.z, w.ry, 0.08 + 1.1);
    up.position.x += Math.sin(w.ry) * 0.006; up.position.z += Math.cos(w.ry) * 0.006;
    up.renderOrder = 3;
    const down = along(w.len, 1.2, 0.001, washDown, w.x, w.z, w.ry, FH - 0.04 - 0.6);
    down.rotation.z = Math.PI;
    down.position.x += Math.sin(w.ry) * 0.006; down.position.z += Math.cos(w.ry) * 0.006;
    down.renderOrder = 3;
    if (!w.panels) continue;
    const n = Math.max(2, Math.round(w.len / 1.3));
    const lx = Math.cos(w.ry), lz = -Math.sin(w.ry);
    for (let i = 1; i < n; i++) {
      const s = -w.len / 2 + (w.len * i) / n;
      along(0.018, FH - 0.095, 0.004, steel, w.x + lx * s, w.z + lz * s, w.ry, (FH + 0.07 - 0.025) / 2);
    }
  }
  // Over the doorway wall, the lettering sits on a plain black field;
  // tall steel uprights frame the two stretches either side of it.
  for (const x of [foyer.minX + 0.9, foyer.maxX - 0.9]) {
    group.add(box(0.018, FH - 0.095, 0.004, steel, x, (FH + 0.07 - 0.025) / 2, front + 0.002));
  }

  // Ceiling: matt black, with a slot of light running front to back each
  // side and recessed downlights with steel trims.
  const ceil = new Mesh(new PlaneGeometry(fw, fd), new MeshBasicMaterial({ color: '#0e0e0e' }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((foyer.minX + foyer.maxX) / 2, FH, front + fd / 2);
  group.add(ceil);
  const lineLight = new MeshBasicMaterial({ color: '#fff3e2', toneMapped: false });
  for (const x of [foyer.minX + 0.5, foyer.maxX - 0.5]) {
    const slot = new Mesh(new PlaneGeometry(0.035, fd - 0.6), lineLight);
    slot.rotation.x = Math.PI / 2;
    slot.position.set(x, FH - 0.002, front + fd / 2);
    group.add(slot);
  }
  const lampMat = new MeshBasicMaterial({ color: '#fff1dc', toneMapped: false });
  const trimGeo = new RingGeometry(0.06, 0.085, 32);
  const lampGeo = new CircleGeometry(0.06, 24);
  // A long backlit ceiling panel over the runner, framed in steel, leading
  // the eye to the doorway.
  const boxLen = fd - 1.4, boxW = 1.1;
  const lightBox = new Mesh(new PlaneGeometry(boxW, boxLen), new MeshBasicMaterial({ color: '#fff6ea', toneMapped: false }));
  lightBox.rotation.x = Math.PI / 2;
  lightBox.position.set(midX, FH - 0.004, front + 0.7 + boxLen / 2);
  group.add(lightBox);
  for (const [w, d, x, z] of [
    [boxW + 0.08, 0.04, midX, front + 0.7], [boxW + 0.08, 0.04, midX, front + 0.7 + boxLen],
    [0.04, boxLen, midX - boxW / 2 - 0.02, front + 0.7 + boxLen / 2], [0.04, boxLen, midX + boxW / 2 + 0.02, front + 0.7 + boxLen / 2],
  ]) group.add(box(w, 0.03, d, steel, x, FH - 0.015, z));
  // Downlights each side of it.
  for (const z of [front + 1.4, front + 3.2, front + 5.0]) for (const x of [midX - 1.6, midX + 1.6]) {
    const lamp = new Mesh(lampGeo, lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(x, FH - 0.002, z);
    const trim = new Mesh(trimGeo, steel);
    trim.rotation.x = Math.PI / 2;
    trim.position.set(x, FH - 0.003, z);
    group.add(lamp, trim);
  }

  // The doorway: a deep brushed steel portal standing proud of the black
  // wall, lined in steel through the thickness of the wall.
  const cw = 0.085, cp = 0.07;
  // The portal is halo-lit: a line of light hidden behind its outer edge
  // throws a soft glow on the black wall all round it.
  for (const [w, h, x, y, rz] of [
    [0.5, door.height + cw, door.x0 - cw - 0.25, (door.height + cw) / 2, Math.PI / 2],
    [0.5, door.height + cw, door.x1 + cw + 0.25, (door.height + cw) / 2, -Math.PI / 2],
    [dw + 2 * cw, 0.5, midX, door.height + cw + 0.25, 0],
  ]) {
    const glow = new Mesh(new PlaneGeometry(rz ? h : w, rz ? w : h), washMat);
    glow.rotation.z = rz;
    glow.position.set(x, y, front + 0.005);
    glow.renderOrder = 3;
    group.add(glow);
  }
  group.add(box(cw, door.height + cw, cp, steel, door.x0 - cw / 2, (door.height + cw) / 2, front + cp / 2));
  group.add(box(cw, door.height + cw, cp, steel, door.x1 + cw / 2, (door.height + cw) / 2, front + cp / 2));
  group.add(box(dw + 2 * cw, cw, cp, steel, midX, door.height + cw / 2, front + cp / 2));
  plane(t, door.height, steel, door.x0, door.height / 2, main.maxZ + t / 2, Math.PI / 2);
  plane(t, door.height, steel, door.x1, door.height / 2, main.maxZ + t / 2, -Math.PI / 2);
  const soffit = new Mesh(new PlaneGeometry(dw, t), steel);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(midX, door.height, main.maxZ + t / 2);
  group.add(soffit);
  // On the gallery side the same steel portal, so the way out is plain to
  // see from anywhere in the room (owner's request, 4 December 2026), with
  // a black plate lettered "Exit" above it. Selecting the plate walks the
  // visitor back out to the foyer (index.js).
  const gw = 0.07, gp = 0.05;
  group.add(box(gw, door.height + gw, gp, steel, door.x0 - gw / 2, (door.height + gw) / 2, main.maxZ - gp / 2));
  group.add(box(gw, door.height + gw, gp, steel, door.x1 + gw / 2, (door.height + gw) / 2, main.maxZ - gp / 2));
  group.add(box(dw + 2 * gw, gw, gp, steel, midX, door.height + gw / 2, main.maxZ - gp / 2));
  const signY = door.height + gw + 0.16;
  group.add(box(0.66, 0.22, 0.02, steel, midX, signY, main.maxZ - 0.01));
  const sign = new Mesh(new PlaneGeometry(0.64, 0.2), new MeshBasicMaterial({ map: exitTexture(), toneMapped: false }));
  sign.position.set(midX, signY, main.maxZ - 0.021);
  sign.rotation.y = Math.PI;
  sign.userData.exit = true;
  group.add(sign);

  // The pair of black lacquer doors, standing open against the wall, each
  // with a full-height steel pull.
  const leafW = dw / 2 - 0.005, leafH = door.height - 0.012, leafT = 0.055;
  for (const side of [-1, 1]) {
    const leaf = new Group();
    leaf.add(box(leafW, leafH, leafT, lacquer, (side * leafW) / 2, leafH / 2 + 0.006, 0));
    // A fine steel edge round each face.
    for (const face of [-1, 1]) {
      const z = face * (leafT / 2 + 0.002), cx = (side * leafW) / 2, e = 0.012, inset = 0.06;
      leaf.add(box(leafW - 2 * inset, e, 0.004, steel, cx, inset, z));
      leaf.add(box(leafW - 2 * inset, e, 0.004, steel, cx, leafH - inset, z));
      leaf.add(box(e, leafH - 2 * inset, 0.004, steel, cx - side * (leafW / 2 - inset), leafH / 2, z));
      leaf.add(box(e, leafH - 2 * inset, 0.004, steel, cx + side * (leafW / 2 - inset), leafH / 2, z));
    }
    const pull = new Mesh(new CylinderGeometry(0.014, 0.014, 1.5, 16), steel);
    pull.position.set(side * (leafW - 0.12), 1.15, leafT / 2 + 0.05);
    leaf.add(pull);
    for (const y of [0.5, 1.8]) leaf.add(box(0.012, 0.012, 0.05, steel, side * (leafW - 0.12), y, leafT / 2 + 0.025));
    leaf.position.set(side > 0 ? door.x1 + cw + 0.01 : door.x0 - cw - 0.01, 0, front + leafT / 2 + 0.015);
    leaf.rotation.y = -side * 0.07;
    group.add(leaf);
  }

  // Nickel wall lights either side, each throwing a soft warm wash up and
  // down the black wall.
  const shadeMat = new MeshBasicMaterial({ color: '#fff4e4', toneMapped: false });
  const glowMat = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#ffd9a8'), transparent: true, opacity: 0.62,
    blending: AdditiveBlending, depthWrite: false,
  });
  for (const x of [foyer.minX + 0.45, foyer.maxX - 0.45]) {
    group.add(box(0.07, 0.3, 0.02, steel, x, 2.1, front + 0.01));
    const body = new Mesh(new CylinderGeometry(0.045, 0.045, 0.3, 24), steel);
    body.position.set(x, 2.1, front + 0.085);
    group.add(body);
    for (const y of [2.255, 1.945]) {
      const lens = new Mesh(new CircleGeometry(0.038, 20), shadeMat);
      lens.rotation.x = y > 2.1 ? -Math.PI / 2 : Math.PI / 2;
      lens.position.set(x, y + (y > 2.1 ? 0.002 : -0.002), front + 0.085);
      group.add(lens);
    }
    for (const [y, h] of [[2.75, 1.2], [1.45, 1.0]]) {
      const glow = new Mesh(new PlaneGeometry(0.32, h), glowMat);
      glow.position.set(x, y, front + 0.004);
      glow.renderOrder = 3;
      glow.userData.fine = true;
      group.add(glow);
    }
  }

  // The red runner, from near the foyer's back wall up to the doorway; it
  // stops at the threshold and never runs into the gallery.
  const rw = 1.3, rz0 = front, rz1 = foyer.maxZ - 0.5;
  const rl = rz1 - rz0;
  const wool = new MeshStandardMaterial({ map: runnerTexture(rw, rl), roughness: 0.95, metalness: 0 });
  const runner = box(rw, 0.012, rl, wool, midX, 0.006, (rz0 + rz1) / 2);
  runner.userData.floor = true;
  group.add(runner);

  // The title above the doorway, in silver.
  const lettering = buildTitleWall({ title, galleryName, ink: 'silver' });
  if (lettering) {
    const top = door.height + cw;
    lettering.position.set(midX, (top + FH) / 2 + 0.02, front + 0.006);
    group.add(lettering);
  }

  // Light: a wash down the doorway wall, and a pool on the runner.
  const wash = new SpotLight('#fff0dc', 34, 9, 0.6, 1, 1.6);
  wash.position.set(midX, FH - 0.1, front + 2.4);
  wash.target.position.set(midX, 1.2, front);
  const pool = new SpotLight('#fff3e4', 40, 9, 1.0, 1, 1.6);
  pool.position.set(midX, FH - 0.1, front + fd / 2 + 0.3);
  pool.target.position.set(midX, 0, front + fd / 2);
  group.add(wash, wash.target, pool, pool.target);

  // Black velvet curtains drawn across the doorway, so nothing of the
  // gallery shows from the foyer (owner's request, 4 December 2026). They
  // part slowly as the visitor walks in and close again when they leave
  // by the Exit.
  group.userData.curtains = buildCurtains(group, { door, z: main.maxZ + t / 2 });

  return group;
}

const CURTAIN_MS = 2600;

function buildCurtains(group, { door, z }) {
  const dw = door.x1 - door.x0;
  const w = dw / 2 + 0.04;                       // each panel, overlapping in the middle
  const h = door.height - 0.01;
  const velvet = new MeshPhysicalMaterial({
    color: '#0d0c0c', roughness: 0.9, metalness: 0, sheen: 1, sheenRoughness: 0.5, sheenColor: '#4a4848',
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
  const set = (target, onFrame) => {
    if (open === target && !anim) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    close: (onFrame) => set(0, onFrame),
    get isOpen() { return open > 0.5; },
  };
}
