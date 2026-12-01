// The hung works: picture, frame, soft wall shadow, warm light pool and a
// slim brass picture light for each.
//
// The picture itself uses an unlit material with tone mapping switched off,
// so it shows exactly the colours in its image file. The room's mood is
// added around it (the light pool on the wall), never on top of it.
import {
  Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, MeshBasicMaterial,
  MeshStandardMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, AdditiveBlending, Color,
} from 'three';
import { FRAME_WIDTH } from './hang.js';

const FRAME_DEPTH = 0.035;
const CANVAS_DEPTH = 0.025;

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

export function buildArtworks(placements, { colours, renderer, reflections }) {
  const group = new Group();
  const loader = new TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const shadowMat = new MeshBasicMaterial({ map: softRectTexture(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false });
  const poolTex = poolTexture();
  const poolMat = new MeshBasicMaterial({
    map: poolTex, color: new Color('#ffcf9c'), transparent: true, opacity: 0.42,
    blending: AdditiveBlending, depthWrite: false,
  });
  const brass = new MeshStandardMaterial({ color: colours.brass, metalness: 1, roughness: 0.3, envMap: reflections, envMapIntensity: 1.2 });
  const lampGlow = new MeshBasicMaterial({ color: new Color('#fff0d2') });
  const canvasEdge = new MeshStandardMaterial({ color: '#d8cfbf', roughness: 0.9 });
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

    // Light pool on the wall, a little above centre as if from the lamp.
    const pool = new Mesh(new PlaneGeometry(W + 1.5, H + 1.7), poolMat);
    pool.position.set(0, H * 0.12, 0.004);
    pool.renderOrder = 3;
    piece.add(pool);

    // Soft shadow under and to the side of the frame.
    const shadow = new Mesh(new PlaneGeometry((W + 0.1) * 1.6, (H + 0.1) * 1.6), shadowMat);
    shadow.position.set(0.02, -0.045, 0.002);
    shadow.renderOrder = 2;
    piece.add(shadow);

    // Frame, or the canvas edge if unframed.
    const depth = work.framed ? FRAME_DEPTH : CANVAS_DEPTH;
    const body = new Mesh(new BoxGeometry(W, H, depth), work.framed ? frameMat(work.frame_colour || '#16110f') : canvasEdge);
    body.position.z = depth / 2 + 0.003;
    piece.add(body);

    // The picture: unlit and outside tone mapping, so its colours are true.
    const pictureMat = new MeshBasicMaterial({ color: '#8a8178', toneMapped: false });
    const picture = new Mesh(new PlaneGeometry(w, h), pictureMat);
    picture.position.z = depth + 0.0035;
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

    for (const m of [picture, body]) m.userData.workIndex = index;
    group.add(piece);

    let size = null; // 'thumb' or 'large' currently showing
    const set = (texture, which) => {
      const old = pictureMat.map;
      pictureMat.map = texture;
      pictureMat.color.set('#ffffff');
      pictureMat.needsUpdate = true;
      if (old && old !== texture && size === 'large') old.dispose();
      size = which;
    };
    let thumb = null;
    return {
      placement: p,
      index,
      async loadThumb() {
        thumb = await loadTexture(work.images.thumb);
        if (!size) set(thumb, 'thumb');
      },
      async loadLarge() {
        if (size === 'large') return;
        const t = await loadTexture(work.images.large);
        set(t, 'large');
      },
      dropLarge() {
        if (size === 'large' && thumb) set(thumb, 'thumb');
      },
      isLarge: () => size === 'large',
      targets: [picture, body],
    };
  });

  return { group, items };
}
