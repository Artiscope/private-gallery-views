// The hung works: picture, frame, soft wall shadow, warm light pool and a
// slim brass picture light for each.
//
// The picture itself uses an unlit material with tone mapping switched off,
// so it shows exactly the colours in its image file. The room's mood is
// added around it (the light pool on the wall), never on top of it.
import {
  Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, MeshBasicMaterial,
  MeshStandardMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, AdditiveBlending, Color,
  CircleGeometry, RingGeometry,
} from 'three';
import { FRAME_WIDTH } from './hang.js';
import { ROOM } from './layout.js';
import { scallopTexture, haloTexture } from './textures.js';

// Each work has its own wall-washer: a can in the ceiling this far out from
// the wall, throwing a scallop of light down the wall over the work.
const WASHER_OUT = 0.8;
const SCALLOP_WIDTH = 3.4;

// The two ends of each wall a work can hang on, so a scallop of light stops
// at the end of its wall and never spills over a doorway.
function wallEnds(id) {
  const { main, side, opening } = ROOM;
  return {
    feature: [[main.minX, main.minZ], [main.maxX, main.minZ]],
    left: [[main.minX, main.minZ], [main.minX, opening.minZ]],
    right: [[main.maxX, main.minZ], [main.maxX, main.maxZ]],
    entrance: [[main.minX, main.maxZ], [main.maxX, main.maxZ]],
    'side-back': [[side.minX, side.minZ], [side.maxX, side.minZ]],
    'side-end': [[side.minX, side.minZ], [side.minX, side.maxZ]],
    'side-front': [[side.minX, side.maxZ], [side.maxX, side.maxZ]],
  }[id];
}

// A scallop plane for one work, trimmed to its wall. Measured along the
// work's own left-to-right direction, from its centre.
function scallopGeometry(p) {
  const half = SCALLOP_WIDTH / 2;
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
  const geo = new PlaneGeometry(width, ROOM.height);
  geo.translate((from + to) / 2, 0, 0);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (pos.getX(i) + half) / SCALLOP_WIDTH);
  return geo;
}

// Frames stand 5cm proud of the wall, with the picture set 1.2cm back
// inside them, so the frame's inner edges catch the light as real
// mouldings do. Unframed canvases are deep gallery-wrapped stretchers.
const FRAME_DEPTH = 0.05;
const FRAME_RECESS = 0.012;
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
    fit(work.artist, "600 26px Mulish, Helvetica, Arial, sans-serif", 34);
    fit(work.title, "italic 400 36px 'Cormorant Garamond', Georgia, serif", 76);
    g.fillStyle = '#5e544d';
    fit([work.year, work.medium].filter(Boolean).join(', '), "400 22px Mulish, Helvetica, Arial, sans-serif", 132);
    fit(`${work.width_cm} x ${work.height_cm} cm`, "400 22px Mulish, Helvetica, Arial, sans-serif", 166);
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw).catch(() => {});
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

// A long soft streak of warm light on the polished floor below each work,
// suggesting the reflection of its pool of light.
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(255,255,255,0.9)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildArtworks(placements, { colours, renderer, reflections }) {
  const group = new Group();
  const loader = new TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const shadowMat = new MeshBasicMaterial({ map: softRectTexture(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false });
  // Scallops: warm white on the white walls; on the dark feature wall a
  // deeper tint, so the light reads as lighting the aubergine rather than
  // greying it.
  const scallopTex = scallopTexture({ height: ROOM.height, width: SCALLOP_WIDTH, out: WASHER_OUT });
  const scallopMat = new MeshBasicMaterial({
    map: scallopTex, color: new Color('#ffe4c4'), transparent: true, opacity: 0.42,
    blending: AdditiveBlending, depthWrite: false,
  });
  const featureScallopMat = scallopMat.clone();
  featureScallopMat.color = new Color('#8a5266');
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
  const streakMat = new MeshBasicMaterial({
    map: streakTexture(), color: new Color('#ffcf9c'), transparent: true, opacity: 0.09,
    blending: AdditiveBlending, depthWrite: false,
  });
  const brass = new MeshStandardMaterial({ color: colours.brass, metalness: 1, roughness: 0.3, envMap: reflections, envMapIntensity: 1.2 });
  const lampGlow = new MeshBasicMaterial({ color: new Color('#fff0d2') });
  const canvasEdge = new MeshStandardMaterial({ color: '#d8cfbf', roughness: 0.9 });
  const labelGeo = new PlaneGeometry(LABEL_W, LABEL_H);
  const frameMats = new Map();
  const frameMat = (hex) => {
    if (!frameMats.has(hex)) frameMats.set(hex, new MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.05 }));
    return frameMats.get(hex);
  };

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
    const scallop = new Mesh(scallopGeometry(p), p.wall === 'feature' ? featureScallopMat : scallopMat);
    scallop.position.set(0, ROOM.height / 2 - p.centre[1], 0.004);
    scallop.renderOrder = 3;
    piece.add(scallop);

    // Its can in the ceiling, with a faint halo.
    const ceilingY = ROOM.height - p.centre[1] - 0.002;
    for (const [geo, mat, dy] of [[canGeo, canMat, 0], [canTrimGeo, canTrim, 0], [canHaloGeo, canHalo, -0.002]]) {
      const m = new Mesh(geo, mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(0, ceilingY + dy, WASHER_OUT);
      if (mat === canHalo) { m.renderOrder = 2; m.userData.fine = true; }
      piece.add(m);
    }

    // A gentler glow kept close round the frame.
    const pool = new Mesh(new PlaneGeometry(W + 0.9, H + 1.0), poolMat);
    pool.position.set(0, H * 0.1, 0.0045);
    pool.renderOrder = 3;
    piece.add(pool);

    // Soft shadow under and to the side of the frame.
    const shadow = new Mesh(new PlaneGeometry((W + 0.1) * 1.6, (H + 0.1) * 1.6), shadowMat);
    shadow.position.set(0.02, -0.06, 0.002);
    shadow.renderOrder = 2;
    piece.add(shadow);

    // Frame, or the canvas edge if unframed.
    const depth = work.framed ? FRAME_DEPTH : CANVAS_DEPTH;
    const solidParts = [];
    if (work.framed) {
      // Four mouldings round a recessed picture, with a backing behind it.
      const mat = frameMat(work.frame_colour || '#16110f');
      const fw = FRAME_WIDTH;
      for (const [bw, bh, x, y] of [
        [W, fw, 0, H / 2 - fw / 2], [W, fw, 0, -H / 2 + fw / 2],
        [fw, H - 2 * fw, -W / 2 + fw / 2, 0], [fw, H - 2 * fw, W / 2 - fw / 2, 0],
      ]) {
        const bar = new Mesh(new BoxGeometry(bw, bh, depth), mat);
        bar.position.set(x, y, depth / 2 + 0.003);
        piece.add(bar);
        solidParts.push(bar);
      }
      const back = new Mesh(new PlaneGeometry(W - 2 * fw, H - 2 * fw), mat);
      back.position.z = 0.004;
      piece.add(back);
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

    // Slim brass picture light above the frame.
    const top = H / 2;
    const barLength = Math.min(0.9, Math.max(0.32, W * 0.5));
    const arm = new Mesh(new CylinderGeometry(0.008, 0.008, 0.17, 10), brass);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, top + 0.13, 0.085);
    const bar = new Mesh(new CylinderGeometry(0.016, 0.016, barLength, 16), brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, top + 0.13, 0.17);
    const glow = new Mesh(new BoxGeometry(barLength * 0.92, 0.004, 0.012), lampGlow);
    glow.position.set(0, top + 0.113, 0.17);
    piece.add(arm, bar, glow);
    const bloom = new Mesh(new PlaneGeometry(barLength * 1.6, 0.28), barHalo);
    bloom.position.set(0, top + 0.112, 0.18);
    bloom.renderOrder = 5;
    bloom.userData.fine = true;
    piece.add(bloom);

    // Light fanning down from the lamp to the top of the frame.
    const cone = new Mesh(new PlaneGeometry(barLength * 1.5, 0.42), coneMat);
    cone.position.set(0, top + 0.12 - 0.21, 0.005);
    cone.renderOrder = 4;
    cone.userData.fine = true;
    piece.add(cone);

    // Warm sheen on the floor in front of the work.
    const streak = new Mesh(new PlaneGeometry(W * 0.9 + 0.3, 1.8), streakMat);
    streak.rotation.x = -Math.PI / 2;
    streak.position.set(0, -p.centre[1] + 0.006, 0.9);
    streak.renderOrder = 2;
    streak.userData.fine = true;
    piece.add(streak);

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
    };
  });

  return { group, items };
}
