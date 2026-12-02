// The living room in the side room: quiet, warm and pale, so the work above
// the sofa is the strongest thing in it. A low cream bouclé sofa, an oak
// slab table, a slatted walnut wall, a black floor lamp, dried pampas in a
// tall vase, a round pouf, a soft wool rug and a window onto a garden.
//
// Everything here is made in code, with its surface textures drawn on
// canvases at load, so the room needs no extra downloads. Each piece is
// built as its own group, so a scanned model can later replace any one of
// them without touching the rest.
import {
  Group, Mesh, InstancedMesh, Object3D, PlaneGeometry, CylinderGeometry, SphereGeometry, LatheGeometry,
  BoxGeometry, ConeGeometry, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  CanvasTexture, DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Vector2, Vector3, Color, BackSide, AdditiveBlending,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM, LIVING } from './layout.js';
import { softShadowTexture, topGlowTexture } from './textures.js';

// ---- Surface textures, drawn once ----

// A small seeded random generator, so the room looks the same every visit.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Bouclé: a height field of small tight loops, turned into a normal map.
function boucleNormal(size = 512) {
  const rand = seeded(11);
  const h = new Float32Array(size * size);
  for (let k = 0; k < 9000; k++) {
    const cx = rand() * size, cy = rand() * size, r = 1.6 + rand() * 2.4;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 1.2) continue;
      // A ring of yarn: raised at radius r, falling away inside and out.
      const v = Math.exp(-((d - r) ** 2) / 1.4);
      const px = (Math.floor(cx + x) + size) % size, py = (Math.floor(cy + y) + size) % size;
      h[py * size + px] = Math.max(h[py * size + px], v);
    }
  }
  return heightToNormal(h, size, 1.4);
}

function heightToNormal(h, size, strength) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
    data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
    data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    data[i + 3] = 255;
  }
  const t = new DataTexture(data, size, size);
  t.wrapS = t.wrapT = RepeatWrapping;
  // DataTextures default to blocky sampling; smooth them and make mipmaps,
  // so the yarn softens with distance instead of glittering.
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Wood grain: long, slightly wandering streaks over a base colour.
function grainTexture(base, dark, light, { seed = 3, w = 512, h = 128, streaks = 220 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const rand = seeded(seed);
  for (let k = 0; k < streaks; k++) {
    const y0 = rand() * h, amp = 1 + rand() * 3, freq = 1 + rand() * 3, phase = rand() * 6.3;
    g.strokeStyle = rand() < 0.55 ? dark : light;
    g.globalAlpha = 0.06 + rand() * 0.14;
    g.lineWidth = 0.6 + rand() * 1.6;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// The rug: soft greige wool with a gentle cloudy variation and a faint
// hand-knotted texture, lighter at a narrow border.
function rugTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#a49a8c';
  g.fillRect(0, 0, 512, 768);
  const rand = seeded(5);
  for (let k = 0; k < 90; k++) {
    const x = rand() * 512, y = rand() * 768, r = 40 + rand() * 120;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() < 0.5 ? '255,250,242' : '120,110,98';
    grad.addColorStop(0, `rgba(${tone},0.10)`);
    grad.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let k = 0; k < 26000; k++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(255,252,246,0.10)' : 'rgba(70,62,54,0.10)';
    g.fillRect(rand() * 512, rand() * 768, 1.5, 1.5);
  }
  g.strokeStyle = 'rgba(214,206,194,0.5)';
  g.lineWidth = 10;
  g.strokeRect(14, 14, 484, 740);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// The view from the window: a pale sky over soft, out-of-focus trees, as a
// garden looks from inside a bright room.
function gardenTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#e9eef0');
  sky.addColorStop(0.6, '#f3f2ec');
  sky.addColorStop(1, '#e6e8de');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 512);
  g.filter = 'blur(14px)';
  const rand = seeded(9);
  const greens = ['#7f9a74', '#93ab86', '#6d8763', '#a9bb98', '#5f7a58'];
  for (let k = 0; k < 70; k++) {
    const x = rand() * 512, y = 140 + rand() * 360, r = 30 + rand() * 80;
    g.fillStyle = greens[Math.floor(rand() * greens.length)];
    g.globalAlpha = 0.55 + rand() * 0.35;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.filter = 'none';
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// ---- Helpers ----

function contactShadow(width, depth, opacity, tex) {
  const m = new Mesh(new PlaneGeometry(width, depth), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = 1;
  return m;
}

// ---- The room ----

export function buildLivingRoom() {
  const group = new Group();
  group.name = 'living-room';
  const { side, height: H } = ROOM;
  const shadowTex = softShadowTexture();

  const boucleN = boucleNormal();
  const boucle = new MeshPhysicalMaterial({
    color: '#e6dfd3', roughness: 0.96, metalness: 0, normalMap: boucleN, normalScale: new Vector2(0.22, 0.22),
    sheen: 0.6, sheenRoughness: 0.8, sheenColor: '#ffffff',
  });
  boucle.userData.reflective = 0.15;
  boucleN.repeat.set(4, 4);
  const boucleShade = boucle.clone();
  boucleShade.color = new Color('#d8d0c2');
  const oak = new MeshStandardMaterial({ map: grainTexture('#b59c7e', '#7d644a', '#d2bc9e', { seed: 4 }), roughness: 0.62, metalness: 0 });
  oak.userData.reflective = 0.4;
  const oakDark = new MeshStandardMaterial({ map: grainTexture('#8f7558', '#5e4a35', '#a88d6e', { seed: 8 }), roughness: 0.7, metalness: 0 });
  const walnut = new MeshStandardMaterial({ map: grainTexture('#6e4c34', '#3f2a1c', '#8a6446', { seed: 6, w: 128, h: 512 }), roughness: 0.6, metalness: 0 });
  walnut.userData.reflective = 0.3;
  const blackMetal = new MeshStandardMaterial({ color: '#171515', roughness: 0.42, metalness: 0.6 });
  blackMetal.userData.reflective = 0.6;
  const stone = new MeshStandardMaterial({ color: '#cfc7ba', roughness: 0.85, metalness: 0 });
  const ceramic = new MeshStandardMaterial({ color: '#7a726a', roughness: 0.55, metalness: 0 });
  ceramic.userData.reflective = 0.4;

  // Sofa: low and deep, on a recessed plinth, with soft back cushions.
  {
    const s = LIVING.sofa;
    const len = s.z1 - s.z0, depth = s.x1 - s.x0;
    const g = new Group();
    const plinth = new Mesh(new RoundedBoxGeometry(len - 0.16, 0.12, depth - 0.14, 3, 0.02), boucleShade);
    plinth.position.set(0, 0.06, 0.02);
    g.add(plinth);
    const base = new Mesh(new RoundedBoxGeometry(len, 0.2, depth, 5, 0.05), boucleShade);
    base.position.set(0, 0.22, 0);
    g.add(base);
    const backRest = new Mesh(new RoundedBoxGeometry(len, 0.4, 0.22, 5, 0.08), boucleShade);
    backRest.position.set(0, 0.46, -depth / 2 + 0.11);
    g.add(backRest);
    for (const sx of [-1, 1]) {
      const arm = new Mesh(new RoundedBoxGeometry(0.2, 0.36, depth, 5, 0.08), boucle);
      arm.position.set(sx * (len / 2 - 0.1), 0.42, 0);
      g.add(arm);
    }
    const seatW = (len - 0.4) / 3;
    for (let i = -1; i <= 1; i++) {
      const seat = new Mesh(new RoundedBoxGeometry(seatW - 0.01, 0.17, depth - 0.24, 6, 0.07), boucle);
      seat.position.set(i * seatW, 0.4, 0.1);
      g.add(seat);
      const back = new Mesh(new RoundedBoxGeometry(seatW - 0.04, 0.46, 0.22, 6, 0.1), boucle);
      back.position.set(i * seatW, 0.66, -depth / 2 + 0.27);
      back.rotation.x = -0.16;
      g.add(back);
    }
    // Two cushions in a deeper oatmeal, one at each end.
    const cushionMat = boucle.clone();
    cushionMat.color = new Color('#cbbfae');
    for (const [sx, ry] of [[-1, 0.18], [1, -0.22]]) {
      const c = new Mesh(new RoundedBoxGeometry(0.42, 0.4, 0.13, 6, 0.06), cushionMat);
      c.position.set(sx * (len / 2 - 0.42), 0.68, -depth / 2 + 0.42);
      c.rotation.set(-0.22, ry, sx * 0.05);
      g.add(c);
    }
    g.add(contactShadow(len + 0.6, depth + 0.5, 0.75, shadowTex));
    g.rotation.y = Math.PI / 2;
    g.position.set((s.x0 + s.x1) / 2, 0, (s.z0 + s.z1) / 2);
    group.add(g);
  }

  // Rug: a soft wool rug, just thick enough to have an edge.
  {
    const r = LIVING.rug;
    const rug = new Mesh(new BoxGeometry(r.x1 - r.x0, 0.012, r.z1 - r.z0), new MeshStandardMaterial({ map: rugTexture(), roughness: 1, metalness: 0 }));
    rug.position.set((r.x0 + r.x1) / 2, 0.006, (r.z0 + r.z1) / 2);
    rug.userData.floor = true;
    rug.name = 'rug';
    group.add(rug);
  }

  // Coffee table: a thick oak slab floating on a recessed plinth.
  {
    const t = LIVING.table;
    const g = new Group();
    const top = new Mesh(new RoundedBoxGeometry(t.l, 0.08, t.w, 4, 0.012), oak);
    top.position.y = t.h - 0.04;
    g.add(top);
    const plinth = new Mesh(new RoundedBoxGeometry(t.l * 0.72, t.h - 0.08, t.w * 0.66, 3, 0.01), oakDark);
    plinth.position.y = (t.h - 0.08) / 2 + 0.012;
    g.add(plinth);
    // A stone vase, a shallow stone dish and two books.
    const vase = new Mesh(new LatheGeometry([
      new Vector2(0, 0), new Vector2(0.06, 0), new Vector2(0.085, 0.05), new Vector2(0.09, 0.1),
      new Vector2(0.07, 0.17), new Vector2(0.035, 0.21), new Vector2(0.032, 0.24), new Vector2(0.03, 0.24),
    ], 36), stone);
    vase.position.set(-0.32, t.h, -0.08);
    g.add(vase);
    const dish = new Mesh(new LatheGeometry([
      new Vector2(0, 0), new Vector2(0.15, 0), new Vector2(0.19, 0.02), new Vector2(0.2, 0.028), new Vector2(0.192, 0.028),
      new Vector2(0.16, 0.008), new Vector2(0, 0.008),
    ], 48), stone);
    dish.position.set(0.12, t.h, 0.08);
    g.add(dish);
    const bookA = new Mesh(new BoxGeometry(0.26, 0.03, 0.2), new MeshStandardMaterial({ color: '#e9e3d8', roughness: 0.8 }));
    bookA.position.set(0.42, t.h + 0.015, -0.12);
    bookA.rotation.y = 0.12;
    const bookB = new Mesh(new BoxGeometry(0.22, 0.025, 0.17), new MeshStandardMaterial({ color: '#2a2624', roughness: 0.7 }));
    bookB.position.set(0.42, t.h + 0.043, -0.12);
    bookB.rotation.y = -0.06;
    g.add(bookA, bookB);
    g.add(contactShadow(t.l + 0.5, t.w + 0.4, 0.6, shadowTex));
    g.rotation.y = Math.PI / 2;
    g.position.set(t.x, 0.012, t.z);
    group.add(g);
  }

  // Floor lamp: a slim black stem and a tilted cone shade, glowing inside.
  {
    const l = LIVING.lamp;
    const g = new Group();
    const base = new Mesh(new CylinderGeometry(0.14, 0.15, 0.02, 40), blackMetal);
    base.position.y = 0.01;
    const stem = new Mesh(new CylinderGeometry(0.009, 0.009, 1.38, 12), blackMetal);
    stem.position.y = 0.71;
    const arm = new Mesh(new CylinderGeometry(0.007, 0.007, 0.2, 10), blackMetal);
    arm.position.set(0.07, 1.42, 0);
    arm.rotation.z = -1.0;
    const shadeG = new Group();
    const shade = new Mesh(new ConeGeometry(0.13, 0.22, 40, 1, true), blackMetal);
    const inner = new Mesh(new ConeGeometry(0.128, 0.218, 40, 1, true), new MeshBasicMaterial({ color: '#fff0d4', side: BackSide }));
    shadeG.add(shade, inner);
    shadeG.position.set(0.17, 1.42, 0);
    shadeG.rotation.z = -0.65;
    g.add(base, stem, arm, shadeG);
    g.add(contactShadow(0.5, 0.5, 0.5, shadowTex));
    // Turn the lamp so its shade leans over the end of the sofa.
    g.rotation.y = 1.27;
    g.position.set(l.x, 0, l.z);
    group.add(g);
  }

  // Tall vase with dried pampas grass.
  {
    const v = LIVING.vase;
    const g = new Group();
    const pot = new Mesh(new LatheGeometry([
      new Vector2(0, 0), new Vector2(0.1, 0), new Vector2(0.15, 0.18), new Vector2(0.155, 0.32),
      new Vector2(0.11, 0.52), new Vector2(0.06, 0.66), new Vector2(0.065, 0.7), new Vector2(0.055, 0.7),
    ], 40), ceramic);
    g.add(pot);
    const stemMat = new MeshStandardMaterial({ color: '#b9a582', roughness: 0.9 });
    const plumeMat = new MeshStandardMaterial({ color: '#dccaa6', roughness: 1, metalness: 0 });
    const rand = seeded(17);
    const stems = 11;
    const plumeGeo = new SphereGeometry(1, 6, 5);
    const plumes = new InstancedMesh(plumeGeo, plumeMat, stems * 22);
    const dummy = new Object3D();
    let n = 0;
    for (let i = 0; i < stems; i++) {
      const lean = (rand() - 0.5) * 0.55, turn = rand() * Math.PI * 2;
      const len = 0.75 + rand() * 0.45;
      const dir = [Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn)];
      const stem = new Mesh(new CylinderGeometry(0.003, 0.004, len, 5), stemMat);
      stem.position.set(dir[0] * len / 2, 0.66 + dir[1] * len / 2, dir[2] * len / 2);
      stem.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...dir));
      g.add(stem);
      // A soft plume of fronds round the top third of each stem.
      for (let k = 0; k < 22; k++) {
        const t = 0.62 + rand() * 0.4;
        const spread = 0.025 + rand() * 0.04;
        const a = rand() * Math.PI * 2;
        dummy.position.set(dir[0] * len * t + Math.cos(a) * spread, 0.66 + dir[1] * len * t, dir[2] * len * t + Math.sin(a) * spread);
        dummy.scale.set(0.014, 0.07 + rand() * 0.04, 0.014);
        dummy.rotation.set(lean + (rand() - 0.5) * 0.6, turn, (rand() - 0.5) * 0.6);
        dummy.updateMatrix();
        plumes.setMatrixAt(n++, dummy.matrix);
      }
    }
    plumes.count = n;
    g.add(plumes);
    g.add(contactShadow(0.55, 0.55, 0.55, shadowTex));
    g.position.set(v.x, 0, v.z);
    group.add(g);
  }

  // Round pouf in bouclé, softly domed with a sunken centre.
  {
    const p = LIVING.pouf;
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI;
      const r = p.r * (0.86 + 0.14 * Math.sin(a));
      pts.push(new Vector2(Math.max(0.001, Math.sin(a) * r), 0.2 - Math.cos(a) * 0.2));
    }
    const pouf = new Mesh(new LatheGeometry(pts, 48), boucle);
    pouf.position.set(p.x, 0.012, p.z);
    group.add(pouf);
    const sh = contactShadow(p.r * 2 + 0.4, p.r * 2 + 0.4, 0.65, shadowTex);
    sh.position.set(p.x, 0.016, p.z);
    group.add(sh);
  }

  // Slatted walnut on the wall nearest the entrance, over a dark backing so
  // the gaps read as depth.
  {
    const s = LIVING.slats;
    const backing = new Mesh(new PlaneGeometry(s.x1 - s.x0, H - 0.03), new MeshStandardMaterial({ color: '#2a1d15', roughness: 0.9 }));
    backing.position.set((s.x0 + s.x1) / 2, (H - 0.03) / 2, s.z - 0.004);
    backing.rotation.y = Math.PI;
    group.add(backing);
    const pitch = 0.1, slatW = 0.05;
    const count = Math.floor((s.x1 - s.x0 - slatW) / pitch) + 1;
    const slats = new InstancedMesh(new BoxGeometry(slatW, H - 0.03, 0.035), walnut, count);
    const dummy = new Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(s.x0 + slatW / 2 + i * pitch, (H - 0.03) / 2, s.z - 0.0225);
      dummy.updateMatrix();
      slats.setMatrixAt(i, dummy.matrix);
    }
    group.add(slats);
  }

  // The window: a slim black steel frame round a view of the garden, with a
  // deep reveal and a pale sill, and the daylight it lets fall on the floor.
  {
    const w = LIVING.window;
    const t = ROOM.wallThickness;
    const ww = w.x1 - w.x0, wh = w.y1 - w.y0, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    const view = new Mesh(new PlaneGeometry(ww, wh), new MeshBasicMaterial({ map: gardenTexture(), toneMapped: false }));
    view.position.set(cx, cy, w.z - t + 0.01);
    group.add(view);
    const reveal = new MeshStandardMaterial({ color: '#e7e2da', roughness: 0.92 });
    for (const [x, ry] of [[w.x0, Math.PI / 2], [w.x1, -Math.PI / 2]]) {
      const r = new Mesh(new PlaneGeometry(t, wh), reveal);
      r.position.set(x, cy, w.z - t / 2);
      r.rotation.y = ry;
      group.add(r);
    }
    const head = new Mesh(new PlaneGeometry(ww, t), reveal);
    head.rotation.x = Math.PI / 2;
    head.position.set(cx, w.y1, w.z - t / 2);
    group.add(head);
    const sill = new Mesh(new BoxGeometry(ww + 0.08, 0.03, t + 0.06), new MeshStandardMaterial({ color: '#ddd6cb', roughness: 0.6 }));
    sill.position.set(cx, w.y0 - 0.015, w.z - t / 2 + 0.03);
    group.add(sill);
    const bars = [];
    const fw = 0.035;
    bars.push([cx, w.y0 + fw / 2, ww, fw], [cx, w.y1 - fw / 2, ww, fw], [w.x0 + fw / 2, cy, fw, wh], [w.x1 - fw / 2, cy, fw, wh]);
    bars.push([cx, cy, 0.025, wh]);                          // one upright
    bars.push([cx, w.y0 + wh * 0.78, ww, 0.025]);            // and a transom
    for (const [x, y, bw, bh] of bars) {
      const b = new Mesh(new BoxGeometry(bw, bh, 0.04), blackMetal);
      b.position.set(x, y, w.z - t + 0.03);
      group.add(b);
    }
    // Daylight on the floor: a soft, pale patch the shape of the panes.
    const patchTex = topGlowTexture();
    const patch = new Mesh(new PlaneGeometry(ww * 0.95, 2.2), new MeshBasicMaterial({
      map: patchTex, color: '#fff7e8', transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false,
    }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(cx + 0.25, 0.008, w.z + 1.1);
    patch.renderOrder = 2;
    group.add(patch);
  }

  // A strip of light set into the ceiling along the sofa wall, washing
  // warm light down it.
  {
    const s = LIVING.sofa;
    const strip = new Mesh(new PlaneGeometry(0.05, s.z1 - s.z0 + 0.8), new MeshBasicMaterial({ color: '#fff1da', toneMapped: false }));
    strip.rotation.x = Math.PI / 2;
    strip.position.set(side.minX + 0.3, H - 0.003, (s.z0 + s.z1) / 2);
    group.add(strip);
    const slot = new Mesh(new PlaneGeometry(0.09, s.z1 - s.z0 + 0.86), new MeshBasicMaterial({ color: '#2d2723' }));
    slot.rotation.x = Math.PI / 2;
    slot.position.set(side.minX + 0.3, H - 0.002, (s.z0 + s.z1) / 2);
    group.add(slot);
    const wash = new Mesh(new PlaneGeometry(s.z1 - s.z0 + 1.2, 1.6), new MeshBasicMaterial({
      map: topGlowTexture(), color: '#ffdcb4', transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false,
    }));
    wash.rotation.y = Math.PI / 2;
    wash.position.set(side.minX + 0.006, H - 0.8, (s.z0 + s.z1) / 2);
    wash.renderOrder = 3;
    group.add(wash);
  }

  return group;
}
