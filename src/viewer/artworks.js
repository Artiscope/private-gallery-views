// The hung works: picture, frame, soft wall shadow, warm light pool and a
// slim brass picture light for each.
//
// The picture itself uses an unlit material with tone mapping switched off,
// so it shows exactly the colours in its image file. The room's mood is
// added around it (the light pool on the wall), never on top of it.
import {
  Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, MeshBasicMaterial,
  MeshStandardMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, AdditiveBlending, Color,
  CircleGeometry, RingGeometry, Shape, ExtrudeGeometry, RepeatWrapping,
} from 'three';
import { FRAME_WIDTH, CENTRE_HEIGHT, DOOR_CLEAR } from './hang.js';
import { TRACK_OUT, TRACK_Y } from './room.js';
import { ROOM } from './layout.js';
import { scallopTexture, haloTexture } from './textures.js';

// Each work has its own wall-washer: a can in the ceiling this far out from
// the wall, throwing a scallop of light down the wall over the work.
const WASHER_OUT = 0.8;
const SCALLOP_WIDTH = 3.4;

// The two ends of each wall a work can hang on, so a scallop of light stops
// at the end of its wall and never spills over a doorway.
function wallEnds(id) {
  const { main, side, opening, door } = ROOM;
  return {
    feature: [[main.minX, main.minZ], [main.maxX, main.minZ]],
    left: [[main.minX, main.minZ], [main.minX, opening.minZ]],
    right: [[main.maxX, main.minZ], [main.maxX, main.maxZ]],
    entrance: [[door.x1 + DOOR_CLEAR, main.maxZ], [main.maxX, main.maxZ]],
    'entrance-left': [[main.minX, main.maxZ], [door.x0 - DOOR_CLEAR, main.maxZ]],
    'side-back': [[side.minX, side.minZ], [side.maxX, side.minZ]],
    'side-end': [[side.minX, side.minZ], [side.minX, side.maxZ]],
    'side-front': [[side.minX, side.maxZ], [side.maxX, side.maxZ]],
  }[id];
}

// A scallop plane for one work, trimmed to its wall. Measured along the
// work's own left-to-right direction, from its centre.
function scallopGeometry(p, scallopWidth = SCALLOP_WIDTH, height = ROOM.height) {
  const half = scallopWidth / 2;
  let from = -half, to = half;
  const ends = wallEnds(p.wall);
  if (ends) {
    const ry = Math.atan2(p.normal[0], p.normal[2]);
    const lx = Math.cos(ry), lz = -Math.sin(ry);
    const along = ends.map(([x, z]) => (x - p.centre[0]) * lx + (z - p.centre[2]) * lz);
    from = Math.max(from, Math.min(...along));
    to = Math.min(to, Math.max(...along));
  }
  const width = Math.max(0.01, to - from);
  const geo = new PlaneGeometry(width, height);
  geo.translate((from + to) / 2, 0, 0);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (pos.getX(i) + half) / scallopWidth);
  return geo;
}

// Frames (owner's request, 4 December 2026): a slim 2cm moulding that fits
// the work exactly, 4cm deep, mitred at the corners, with soft rounded
// edges. The picture sits 6mm back inside it, so the inner edges catch the
// light as a fine museum frame does. Unframed canvases are deep
// gallery-wrapped stretchers.
const FRAME_DEPTH = 0.04;
const FRAME_RECESS = 0.006;

// The frame finishes offered on the work form (staff/shell.js).
// Each wood's tone as lit in the room (the swatch is the colour as seen).
const WOODS = { '#2b1d14': '#4a3222', '#b4895c': '#dcb886' };
const GILT = '#b8955a';

// Wood grain along a moulding: long soft streaks with the odd darker line,
// pale enough to be multiplied by the frame's own colour. One texture is
// 0.5m of moulding along and 6cm across.
let grainTexture = null;
function woodGrain() {
  if (grainTexture) return grainTexture;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e9e9';
  g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 260; i++) {
    const y = rnd() * c.height;
    const dark = rnd() < 0.18;
    g.strokeStyle = dark ? `rgba(70,50,35,${0.25 + rnd() * 0.25})` : `rgba(${rnd() < 0.5 ? '255,255,255' : '120,100,80'},${0.08 + rnd() * 0.14})`;
    g.lineWidth = dark ? 0.8 + rnd() * 1.2 : 1 + rnd() * 3;
    g.beginPath();
    const amp = 1 + rnd() * 3, freq = 0.004 + rnd() * 0.01, phase = rnd() * 6.3;
    for (let x = 0; x <= c.width; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  grainTexture = new CanvasTexture(c);
  grainTexture.colorSpace = SRGBColorSpace;
  grainTexture.wrapS = grainTexture.wrapT = RepeatWrapping;
  grainTexture.repeat.set(2, 1 / 0.06);
  grainTexture.anisotropy = 8;
  return grainTexture;
}

// A faint shadow just inside a frame's edge, a little deeper along the
// top, where the light comes from: transparent in the middle.
function lipTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const band = (x0, y0, x1, y1, a, w) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    if (x0 === x1) g.fillRect(0, Math.min(y0, y1), 256, w); else g.fillRect(Math.min(x0, x1), 0, w, 256);
  };
  band(0, 0, 0, 10, 0.42, 10);       // top
  band(0, 256, 0, 250, 0.16, 6);     // bottom
  band(0, 0, 7, 0, 0.26, 7);         // left
  band(256, 0, 249, 0, 0.26, 7);     // right
  const t = new CanvasTexture(c);
  return t;
}

// One side of a mitred frame: a trapezium, the long edge `length` along x
// at y = 0 and the inner edge `width` below it, pushed out `depth`, with
// rounded edges. Its texture runs along the moulding.
const sideCache = new Map();
function frameSide(length, width, depth) {
  const key = `${length.toFixed(4)}|${width}|${depth}`;
  if (sideCache.has(key)) return sideCache.get(key);
  const r = 0.0025;
  const s = new Shape();
  s.moveTo(-length / 2 + r, -r);
  s.lineTo(length / 2 - r, -r);
  s.lineTo(length / 2 - width + r * 0.4, -width + r);
  s.lineTo(-length / 2 + width - r * 0.4, -width + r);
  s.closePath();
  const geo = new ExtrudeGeometry(s, {
    depth: depth - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1,
  });
  geo.translate(0, 0, r);
  sideCache.set(key, geo);
  return geo;
}

// Frame finishes: waxed oak with its grain, satin black, painted white,
// and a soft burnished gilt.
const finishCache = new Map();
function frameFinish(hex) {
  const colour = (hex || '#16110f').toLowerCase();
  if (finishCache.has(colour)) return finishCache.get(colour);
  let mat;
  if (WOODS[colour]) {
    mat = new MeshStandardMaterial({ color: WOODS[colour], map: woodGrain(), roughness: 0.5, metalness: 0 });
  } else if (colour === GILT) {
    mat = new MeshStandardMaterial({ color: '#c7a565', map: woodGrain(), roughness: 0.32, metalness: 0.75 });
  } else if (colour === '#f2efe9') {
    mat = new MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0 });
  } else {
    // Black and any other colour: a close-grained satin finish.
    mat = new MeshStandardMaterial({ color: colour, map: woodGrain(), roughness: 0.42, metalness: 0.04 });
  }
  finishCache.set(colour, mat);
  return mat;
}
const CANVAS_DEPTH = 0.038;

// The wall label: a small printed card beside each work, 12cm by 8cm.
const LABEL_W = 0.12;
const LABEL_H = 0.08;
const LABEL_GAP = 0.12;          // from the frame's edge

// Prints the label in the house fonts once they have loaded. Words come
// only from the work's own record; nothing is made up.
function labelTexture(work) {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 256;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const draw = () => {
    const g = c.getContext('2d');
    g.fillStyle = '#f7f5f0';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#2a2224';
    g.textBaseline = 'top';
    const fit = (text, font, y, max = 330) => {
      g.font = font;
      let s = String(text ?? '');
      while (s.length > 1 && g.measureText(s).width > max) s = s.slice(0, -2) + '…';
      g.fillText(s, 28, y);
    };
    fit(work.artist, "600 26px Archivo, Helvetica, Arial, sans-serif", 34);
    fit(work.title, "600 32px Archivo, Helvetica, Arial, sans-serif", 76);
    g.fillStyle = '#5e544d';
    fit([work.year, work.medium].filter(Boolean).join(', '), "400 22px Archivo, Helvetica, Arial, sans-serif", 132);
    fit(`${work.width_cm} x ${work.height_cm} cm`, "400 22px Archivo, Helvetica, Arial, sans-serif", 166);
    t.needsUpdate = true;
  };
  draw();
  // Redraw once the label's own fonts have arrived.
  if (document.fonts?.load) {
    Promise.all([
      document.fonts.load("600 26px Archivo"),
      document.fonts.load('600 32px Archivo'),
      document.fonts.load("400 22px Archivo"),
    ]).then(draw).catch(() => {});
  }
  return t;
}

function softRectTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // Draw the rectangle off the canvas and keep only its blurred shadow.
  g.shadowColor = 'rgba(0,0,0,1)';
  g.shadowBlur = 18;
  g.shadowOffsetX = 1000;
  g.fillRect(24 - 1000, 24, 80, 80);
  return new CanvasTexture(c);
}

function poolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 118, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// The fan of light thrown down the wall by the picture light: a soft
// trapezoid, brightest just under the lamp.
function coneTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.filter = 'blur(6px)';
  g.beginPath();
  g.moveTo(70, 0); g.lineTo(186, 0); g.lineTo(250, 128); g.lineTo(6, 128);
  g.closePath();
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildArtworks(placements, { colours, renderer, reflections }) {
  const group = new Group();
  const loader = new TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const shadowMat = new MeshBasicMaterial({ map: softRectTexture(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false });
  // Scallops: warm white on the white walls; on the deep green main wall a
  // deeper tint, so the light reads as lighting the aubergine rather than
  // greying it.
  const scallopTex = scallopTexture({ height: ROOM.height, width: SCALLOP_WIDTH, out: WASHER_OUT });
  const scallopMat = new MeshBasicMaterial({
    map: scallopTex, color: new Color('#ffe4c4'), transparent: true, opacity: 0.42,
    blending: AdditiveBlending, depthWrite: false,
  });
  const featureScallopMat = scallopMat.clone();
  featureScallopMat.color = new Color('#6f9a84');
  featureScallopMat.opacity = 0.34;
  // A small warm glow kept close round the frame, from the picture light.
  const poolTex = poolTexture();
  const poolMat = new MeshBasicMaterial({
    map: poolTex, color: new Color('#ffcf9c'), transparent: true, opacity: 0.16,
    blending: AdditiveBlending, depthWrite: false,
  });
  // The wall-washer cans in the ceiling.
  const canMat = new MeshBasicMaterial({ color: new Color('#f1d9a6') });
  const canTrim = new MeshBasicMaterial({ color: new Color('#3a2c1f') });
  const canHalo = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#a8875a'), transparent: true, opacity: 0.3,
    blending: AdditiveBlending, depthWrite: false,
  });
  const canGeo = new CircleGeometry(0.05, 28);
  const canTrimGeo = new RingGeometry(0.05, 0.068, 32);
  const canHaloGeo = new PlaneGeometry(0.7, 0.7);
  // A soft bloom round each picture light's glowing strip.
  const barHalo = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#ffdcae'), transparent: true, opacity: 0.35,
    blending: AdditiveBlending, depthWrite: false,
  });
  const coneMat = new MeshBasicMaterial({
    map: coneTexture(), color: new Color('#ffd9a8'), transparent: true, opacity: 0.4,
    blending: AdditiveBlending, depthWrite: false,
  });
  const brass = new MeshStandardMaterial({ color: colours.brass, metalness: 1, roughness: 0.3, envMap: reflections, envMapIntensity: 1.2 });
  const lampGlow = new MeshBasicMaterial({ color: new Color('#fff0d2') });
  const canvasEdge = new MeshStandardMaterial({ color: '#d8cfbf', roughness: 0.9 });
  const labelGeo = new PlaneGeometry(LABEL_W, LABEL_H);

  // The modern room: one spotlight per work on the black track, aimed just
  // above the work, throwing a soft warm oval that fades to grey between
  // works.
  const modern = ROOM.style === 'modern';
  const MODERN_SCALLOP_W = 2.9;
  const modernScallopMat = new MeshBasicMaterial({
    map: modern ? scallopTexture({ height: ROOM.wallTop, width: MODERN_SCALLOP_W, out: TRACK_OUT, aimY: CENTRE_HEIGHT + 0.3, beam: 40 }) : null,
    color: new Color('#ffe9cf'), transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false,
  });
  const headMat = new MeshStandardMaterial({ color: '#111010', roughness: 0.5, metalness: 0.25 });
  const lensMat = new MeshBasicMaterial({ color: new Color('#fff4e2'), toneMapped: false });
  const lensHalo = new MeshBasicMaterial({
    map: haloTexture(), color: new Color('#ffe8c8'), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  });
  const headGeo = new CylinderGeometry(0.042, 0.048, 0.15, 20);
  const lensGeo = new CircleGeometry(0.03, 20);
  const lensHaloGeo = new PlaneGeometry(0.22, 0.22);
  const frameBack = new MeshBasicMaterial({ color: '#0d0b0a' });
  const lipMat = new MeshBasicMaterial({ map: lipTexture(), color: '#000000', transparent: true, depthWrite: false, toneMapped: false });

  const loadTexture = async (url) => {
    const t = await loader.loadAsync(url);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };

  const items = placements.map((p, index) => {
    const { work } = p;
    const w = work.width_cm / 100;
    const h = work.height_cm / 100;
    const W = p.width;
    const H = p.height;
    const piece = new Group();
    piece.position.set(...p.centre);
    piece.rotation.y = Math.atan2(p.normal[0], p.normal[2]);

    // The wall-washer's scallop of light, floor to ceiling, over the work.
    // In the living room the work is lit as at home, by its picture light
    // and the strip over the sofa, so it has no gallery wall-washer.
    const home = p.room === 'side';
    const galleryLights = [];   // hidden while the work visits the living room
    if (modern && !home) {
      const scallop = new Mesh(scallopGeometry(p, MODERN_SCALLOP_W, ROOM.wallTop), modernScallopMat);
      scallop.position.set(0, ROOM.wallTop / 2 - p.centre[1], 0.004);
      scallop.renderOrder = 3;
      piece.add(scallop);
      galleryLights.push(scallop);
      // The spotlight's head on the track, tilted towards the work.
      const head = new Group();
      head.add(new Mesh(headGeo, headMat));
      const lens = new Mesh(lensGeo, lensMat);
      lens.position.y = -0.076;
      lens.rotation.x = Math.PI / 2;
      head.add(lens);
      const halo = new Mesh(lensHaloGeo, lensHalo);
      halo.position.y = -0.08;
      halo.rotation.x = Math.PI / 2;
      halo.renderOrder = 5;
      halo.userData.fine = true;
      head.add(halo);
      head.position.set(0, TRACK_Y - 0.08 - p.centre[1], TRACK_OUT);
      head.rotation.x = -Math.atan2(TRACK_OUT, TRACK_Y - (CENTRE_HEIGHT + 0.3));
      piece.add(head);
      galleryLights.push(head);
    }
    if (!modern && !home) {
      const scallop = new Mesh(scallopGeometry(p), p.wall === 'feature' ? featureScallopMat : scallopMat);
      scallop.position.set(0, ROOM.height / 2 - p.centre[1], 0.004);
      scallop.renderOrder = 3;
      piece.add(scallop);
      galleryLights.push(scallop);
    }

    // Its can in the ceiling, with a faint halo.
    const ceilingY = ROOM.height - p.centre[1] - 0.002;
    for (const [geo, mat, dy] of (home || modern) ? [] : [[canGeo, canMat, 0], [canTrimGeo, canTrim, 0], [canHaloGeo, canHalo, -0.002]]) {
      const m = new Mesh(geo, mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(0, ceilingY + dy, WASHER_OUT);
      if (mat === canHalo) { m.renderOrder = 2; m.userData.fine = true; }
      piece.add(m);
      galleryLights.push(m);
    }

    // A gentler glow kept close round the frame (classic room only).
    if (!modern || home) {
      const pool = new Mesh(new PlaneGeometry(W + 0.9, H + 1.0), poolMat);
      pool.position.set(0, H * 0.1, 0.0045);
      pool.renderOrder = 3;
      piece.add(pool);
    }

    // Soft shadow under and to the side of the frame. In the modern room the
    // spotlight is higher and further out, so the shadow falls lower.
    const shadow = new Mesh(new PlaneGeometry((W + 0.1) * (modern ? 1.4 : 1.6), (H + 0.1) * (modern ? 1.45 : 1.6)), shadowMat);
    shadow.position.set(modern ? 0.03 : 0.02, modern ? -0.085 : -0.06, 0.002);
    shadow.renderOrder = 2;
    piece.add(shadow);

    // Frame, or the canvas edge if unframed.
    const depth = work.framed ? FRAME_DEPTH : CANVAS_DEPTH;
    const solidParts = [];
    if (work.framed) {
      // Four mitred mouldings that meet the picture's edge exactly.
      const mat = frameFinish(work.frame_colour);
      const fw = FRAME_WIDTH;
      for (const [len, x, y, rz] of [
        [W, 0, H / 2, 0], [W, 0, -H / 2, Math.PI],
        [H, -W / 2, 0, Math.PI / 2], [H, W / 2, 0, -Math.PI / 2],
      ]) {
        const bar = new Mesh(frameSide(len, fw, depth), mat);
        bar.position.set(x, y, 0.003);
        bar.rotation.z = rz;
        piece.add(bar);
        solidParts.push(bar);
      }
      // A dark backing behind the picture, so no wall shows at its edges.
      const back = new Mesh(new PlaneGeometry(w + 0.004, h + 0.004), frameBack);
      back.position.z = depth - FRAME_RECESS - 0.002;
      piece.add(back);
      // The moulding's soft shadow falling just inside onto the picture.
      const lip = new Mesh(new PlaneGeometry(w, h), lipMat);
      lip.position.z = depth - FRAME_RECESS + 0.0012;
      lip.renderOrder = 2;
      piece.add(lip);
    } else {
      const body = new Mesh(new BoxGeometry(W, H, depth), canvasEdge);
      body.position.z = depth / 2 + 0.003;
      piece.add(body);
      solidParts.push(body);
    }

    // The picture: unlit and outside tone mapping, so its colours are true.
    // Until (or if never) the image arrives, a quiet neutral panel shows.
    const pictureMat = new MeshBasicMaterial({ color: '#cfc8bc', toneMapped: false });
    const picture = new Mesh(new PlaneGeometry(w, h), pictureMat);
    picture.position.z = work.framed ? depth + 0.003 - FRAME_RECESS : depth + 0.0035;

    // The wall label, to the right of the work, level with its foot.
    const label = new Mesh(labelGeo, new MeshStandardMaterial({ map: labelTexture(work), roughness: 0.85 }));
    label.position.set(W / 2 + LABEL_GAP + LABEL_W / 2, -H / 2 + LABEL_H / 2, 0.007);
    piece.add(label);
    piece.add(picture);

    // Slim brass picture light above the frame (not in the modern gallery,
    // where the track spotlights light the works).
    const top = H / 2;
    const brassLight = !modern || home;
    const barLength = Math.min(0.9, Math.max(0.32, W * 0.5));
    const arm = new Mesh(new CylinderGeometry(0.008, 0.008, 0.17, 10), brass);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, top + 0.13, 0.085);
    const bar = new Mesh(new CylinderGeometry(0.016, 0.016, barLength, 16), brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, top + 0.13, 0.17);
    const glow = new Mesh(new BoxGeometry(barLength * 0.92, 0.004, 0.012), lampGlow);
    glow.position.set(0, top + 0.113, 0.17);
    if (brassLight) piece.add(arm, bar, glow);
    const bloom = new Mesh(new PlaneGeometry(barLength * 1.6, 0.28), barHalo);
    bloom.position.set(0, top + 0.112, 0.18);
    bloom.renderOrder = 5;
    bloom.userData.fine = true;
    if (brassLight) piece.add(bloom);

    // Light fanning down from the lamp to the top of the frame.
    const cone = new Mesh(new PlaneGeometry(barLength * 1.5, 0.42), coneMat);
    cone.position.set(0, top + 0.12 - 0.21, 0.005);
    cone.renderOrder = 4;
    cone.userData.fine = true;
    if (brassLight) piece.add(cone);


    for (const m of [picture, ...solidParts]) m.userData.workIndex = index;
    group.add(piece);

    let size = null; // 'thumb' or 'large' currently showing
    const set = (texture, which) => {
      const old = pictureMat.map;
      pictureMat.map = texture;
      pictureMat.color.set('#ffffff');
      pictureMat.needsUpdate = true;
      if (old && old !== texture && old !== thumb) old.dispose();
      size = which;
    };
    let thumb = null;
    return {
      placement: p,
      index,
      async loadThumb() {
        // For checking only (never in the live site): ?slow or ?slow=2000
        // delays each picture so the loading screen can be seen.
        const slow = import.meta.env.DEV && new URLSearchParams(location.search).get('slow');
        if (slow !== null && slow !== undefined && slow !== false) {
          await new Promise((r) => setTimeout(r, (Number(slow) || 250) * (index + 1)));
        }
        // For checking only: ?broken makes the third picture fail to load.
        if (import.meta.env.DEV && index === 2 && new URLSearchParams(location.search).has('broken')) {
          throw new Error('Picture unavailable (test)');
        }
        thumb = await loadTexture(work.images.thumb);
        if (!size) set(thumb, 'thumb');
      },
      async loadLarge() {
        if (size === 'large' || size === 'detail') return;
        const t = await loadTexture(work.images.large);
        set(t, 'large');
      },
      // The sharpest image, for looking closer.
      async loadDetail() {
        if (size === 'detail') return;
        const lowMemory = (navigator.deviceMemory ?? 8) <= 3;
        const t = await loadTexture((!lowMemory && work.images.detail) || work.images.large);
        set(t, 'detail');
      },
      dropLarge() {
        if ((size === 'large' || size === 'detail') && thumb) set(thumb, 'thumb');
      },
      isLarge: () => size === 'large' || size === 'detail',
      leaveDetail() { if (size === 'detail') this.dropLarge(); },
      targets: [picture, ...solidParts],
      // Hangs the work somewhere else (the living room), or back in its own
      // place when given its own placement. Gallery lights only go with it
      // when it is in the gallery.
      hangAt(q) {
        piece.position.set(...q.centre);
        piece.rotation.y = Math.atan2(q.normal[0], q.normal[2]);
        const atOwnPlace = q === p;
        for (const m of galleryLights) m.visible = atOwnPlace;
      },
      setShown(on) { piece.visible = on; },
      get shown() { return piece.visible; },
    };
  });

  return { group, items };
}
