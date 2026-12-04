// Panelled walls for the main room: tall panels with raised mouldings, a
// deep skirting and a cornice, in the walls' own paint colour.
//
// The panels are set out from the hang: each work gets a panel of its own,
// centred on it, and the spaces between are divided into narrower panels.
// So a moulding never crosses a work, whatever its size, and every work
// looks as though the wall was built for it.
//
// All the mouldings, skirtings and cornices of one colour are a single
// instanced mesh, so the whole room's joinery costs two draw calls.
import { InstancedMesh, BoxGeometry, MeshStandardMaterial, Matrix4, Vector3 } from 'three';
import { ROOM } from './layout.js';
import { DOOR_CLEAR } from './hang.js';

const PROFILE = 0.045;       // width of a moulding
const PROUD = 0.016;         // how far it stands from the wall
const MARGIN = 0.28;         // space round a work inside its panel
const GAP = 0.14;            // between panels, and at wall ends
const FILL = 1.1;            // target width of the panels between works
const BOTTOM = 0.34;         // panels start above the skirting
const TOP_GAP = 0.36;        // and stop below the cornice
const SKIRTING = 0.2;        // dark stone, under the laylight (owner's choice A)
const CORNICE = 0.2;

// The main room's walls: where each starts, the way along it, its length.
function walls() {
  const { main, opening, door } = ROOM;
  const a = door.x0 - DOOR_CLEAR, b = door.x1 + DOOR_CLEAR;
  return [
    { id: 'feature', start: [main.maxX, main.minZ], dir: [-1, 0], length: main.maxX - main.minX },
    { id: 'right', start: [main.maxX, main.maxZ], dir: [0, -1], length: main.maxZ - main.minZ },
    // Either side of the front doorway, and only the cornice over it.
    { id: 'entrance-left', start: [main.minX, main.maxZ], dir: [1, 0], length: a - main.minX },
    { id: 'entrance', start: [b, main.maxZ], dir: [1, 0], length: main.maxX - b },
    { id: 'over-door', start: [a, main.maxZ], dir: [1, 0], length: b - a, corniceOnly: true },
    { id: 'left', start: [main.minX, main.minZ], dir: [0, 1], length: opening.minZ - main.minZ },
    { id: 'left-front', start: [main.minX, opening.maxZ], dir: [0, 1], length: main.maxZ - opening.maxZ },
  ];
}

// Panel spans [from, to] along a wall of the given length, round the works
// (each { t, width }) hanging on it.
export function panelSpans(length, works) {
  const fixed = works
    .map(({ t, width }) => [Math.max(GAP, t - width / 2 - MARGIN), Math.min(length - GAP, t + width / 2 + MARGIN)])
    .sort((a, b) => a[0] - b[0]);
  // Join any work panels that would touch.
  const joined = [];
  for (const s of fixed) {
    const last = joined[joined.length - 1];
    if (last && s[0] - last[1] < GAP) last[1] = Math.max(last[1], s[1]);
    else joined.push([...s]);
  }
  // Divide each free stretch into panels about FILL wide; a stretch too
  // small for a panel is given to the work panel beside it.
  const spans = [];
  let cursor = 0;
  const fillTo = (end) => {
    const free = end - cursor - 2 * GAP;
    if (free >= 0.6) {
      const n = Math.max(1, Math.round(free / (FILL + GAP)));
      const w = (free - (n - 1) * GAP) / n;
      for (let i = 0; i < n; i++) spans.push([cursor + GAP + i * (w + GAP), cursor + GAP + i * (w + GAP) + w]);
    } else if (spans.length && free > 0) {
      spans[spans.length - 1][1] = end - GAP;
    }
  };
  for (const [a, b] of joined) {
    fillTo(a);
    spans.push([a, b]);
    cursor = b;
  }
  fillTo(length);
  return spans;
}

export function buildPanelling({ placements, featureColour, wallColour, plasterMap }) {
  const H = ROOM.height;
  const pieces = { feature: [], plain: [], stone: [] };
  for (const wall of walls()) {
    const [sx, sz] = wall.start;
    const [dx, dz] = wall.dir;
    const works = placements
      .filter((p) => p.wall === wall.id)
      .map((p) => ({ t: (p.centre[0] - sx) * dx + (p.centre[2] - sz) * dz, width: p.width }))
      .filter((w) => w.t > 0 && w.t < wall.length);
    const list = wall.id === 'feature' ? pieces.feature : pieces.plain;
    const add = (t, y, len, h, depth, to = list) => to.push({ wall, t, y, len, h, depth });
    for (const [a, b] of wall.corniceOnly ? [] : panelSpans(wall.length, works)) {
      const w = b - a, y0 = BOTTOM, y1 = H - TOP_GAP;
      add((a + b) / 2, y1 - PROFILE / 2, w, PROFILE, PROUD);                       // top
      add((a + b) / 2, y0 + PROFILE / 2, w, PROFILE, PROUD);                       // bottom
      add(a + PROFILE / 2, (y0 + y1) / 2, PROFILE, y1 - y0 - 2 * PROFILE, PROUD);   // left
      add(b - PROFILE / 2, (y0 + y1) / 2, PROFILE, y1 - y0 - 2 * PROFILE, PROUD);   // right
    }
    // Skirting with a slim top bead, and a stepped cornice.
    if (!wall.corniceOnly) {
      add(wall.length / 2, SKIRTING / 2, wall.length, SKIRTING, 0.025, pieces.stone);
      add(wall.length / 2, SKIRTING + 0.008, wall.length, 0.016, 0.032, pieces.stone);
    }
    // A deep stepped cornice running into the ceiling.
    add(wall.length / 2, H - CORNICE / 2, wall.length, CORNICE, 0.05);
    add(wall.length / 2, H - 0.03, wall.length, 0.06, 0.11);
    add(wall.length / 2, H - 0.008, wall.length, 0.016, 0.16);
    add(wall.length / 2, H - CORNICE - 0.012, wall.length, 0.024, 0.026);
  }

  const box = new BoxGeometry(1, 1, 1);
  const up = new Vector3(0, 1, 0);
  const m = new Matrix4(), basis = new Matrix4(), scale = new Matrix4();
  const make = (list, colour, stone = false) => {
    // Eggshell paint: a soft sheen, so the mouldings catch the light. The
    // skirting is a dark honed stone.
    const mat = stone
      ? new MeshStandardMaterial({ color: colour, roughness: 0.35, metalness: 0 })
      : new MeshStandardMaterial({ color: colour, map: plasterMap, roughness: 0.62, metalness: 0 });
    const mesh = new InstancedMesh(box, mat, list.length);
    list.forEach(({ wall, t, y, len, h, depth }, i) => {
      const dir = new Vector3(wall.dir[0], 0, wall.dir[1]);
      const out = new Vector3().crossVectors(dir, up).negate();   // into the room
      // Keep the basis right-handed so faces are not turned inside out.
      const zAxis = new Vector3().crossVectors(dir, up);
      basis.makeBasis(dir, up, zAxis);
      scale.makeScale(len, h, depth);
      const pos = new Vector3(wall.start[0], y, wall.start[1])
        .addScaledVector(dir, t)
        .addScaledVector(out, depth / 2 + 0.001);
      m.copy(basis).premultiply(new Matrix4().makeTranslation(pos.x, pos.y, pos.z)).multiply(scale);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  };
  return [make(pieces.feature, featureColour), make(pieces.plain, wallColour), make(pieces.stone, '#655e56', true)];
}
