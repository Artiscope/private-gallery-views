// Auto-hang: decides which wall each work goes on and where.
// Pure arithmetic, no 3D, so it can be tested on its own.
//
// Rules from the brief:
//  - Works go round the walls in tour order, so neighbours in the tour are
//    neighbours on the wall.
//  - The lead work hangs in the centre of the feature wall.
//  - At least 80cm between frames.
//  - Larger works prefer the longer walls.
//  - A small viewing uses the main room only, spaced generously; a large one
//    spreads into the side room as well.
import { ROOM } from './layout.js';

export const CENTRE_HEIGHT = 1.5;     // metres, centre of every work
export const FRAME_WIDTH = 0.035;     // metres, each side, when framed
const MIN_GAP = 0.8;                  // between frames
const END_MARGIN = 0.25;              // from each corner or opening edge
const END_SHARE = 0.6;                // end spaces are this share of the gap between frames

const { main, side, opening } = ROOM;

// The walls in walking order, after the feature wall. Each has a start
// point, a direction of travel and the way it faces.
function circuitWalls() {
  return [
    { id: 'left', room: 'main', start: [main.minX, main.minZ], dir: [0, 1], normal: [1, 0], length: opening.minZ - main.minZ },
    { id: 'side-back', room: 'side', start: [side.maxX, side.minZ], dir: [-1, 0], normal: [0, 1], length: side.maxX - side.minX },
    { id: 'side-end', room: 'side', start: [side.minX, side.minZ], dir: [0, 1], normal: [1, 0], length: side.maxZ - side.minZ },
    { id: 'side-front', room: 'side', start: [side.minX, side.maxZ], dir: [1, 0], normal: [0, -1], length: side.maxX - side.minX },
    { id: 'entrance', room: 'main', start: [main.minX, main.maxZ], dir: [1, 0], normal: [0, -1], length: main.maxX - main.minX },
    { id: 'right', room: 'main', start: [main.maxX, main.maxZ], dir: [0, -1], normal: [-1, 0], length: main.maxZ - main.minZ },
  ];
}
const FEATURE = { id: 'feature', room: 'main', start: [main.maxX, main.minZ], dir: [-1, 0], normal: [0, 1], length: main.maxX - main.minX };

// Extra cost for opening up a wall, so small viewings stay in the main room
// and away from the wall behind the visitor as they arrive. Opening the side
// room at all costs SIDE_ROOM_COST once; after that its walls are cheap, so
// works spread round it rather than bunching on one wall.
const WALL_USE_COST = { left: 0, right: 0, entrance: 3, 'side-back': 0.3, 'side-end': 0.3, 'side-front': 0.3 };
const SIDE_ROOM_COST = 5;

export const outerWidth = (w) => w.width_cm / 100 + (w.framed ? 2 * FRAME_WIDTH : 0);
export const outerHeight = (w) => w.height_cm / 100 + (w.framed ? 2 * FRAME_WIDTH : 0);

// Spacing and cost for a group of works sharing one wall.
function groupFit(works, wall) {
  const usable = wall.length - 2 * END_MARGIN;
  if (!works.length) return { ok: true, cost: 0, gap: 0 };
  const total = works.reduce((s, w) => s + outerWidth(w), 0);
  const gap = (usable - total) / (works.length - 1 + 2 * END_SHARE);
  if (gap < MIN_GAP) return { ok: false };
  const crowding = works.length / gap;                                  // spread works out
  const size = works.reduce((s, w) => s + outerWidth(w) ** 2, 0) * (3 / wall.length); // big on long walls
  return { ok: true, gap, cost: crowding + size + (WALL_USE_COST[wall.id] ?? 0) };
}

// Lay a group evenly along a wall, returning a placement per work.
function lay(works, wall, gap) {
  let along = END_MARGIN + gap * END_SHARE;
  return works.map((w) => {
    const width = outerWidth(w);
    const t = along + width / 2;
    along += width + gap;
    return place(w, wall, t);
  });
}

function place(work, wall, t) {
  const x = wall.start[0] + wall.dir[0] * t;
  const z = wall.start[1] + wall.dir[1] * t;
  return {
    work,
    wall: wall.id,
    room: wall.room,
    centre: [x, CENTRE_HEIGHT, z],
    normal: [wall.normal[0], 0, wall.normal[1]],
    width: outerWidth(work),
    height: outerHeight(work),
  };
}

// Feature wall: lead in the centre, `before` works to its right and
// `after` works to its left (as you face it), spaced evenly each side.
function featureFit(lead, before, after) {
  const half = FEATURE.length / 2;
  const sideFit = (list) => {
    if (!list.length) return { ok: true, cost: 0, offsets: [] };
    const room = half - outerWidth(lead) / 2 - END_MARGIN;
    const total = list.reduce((s, w) => s + outerWidth(w), 0);
    const gap = (room - total) / (list.length + 1);
    if (gap < MIN_GAP) return { ok: false };
    let along = outerWidth(lead) / 2 + gap;
    const offsets = list.map((w) => { const o = along + outerWidth(w) / 2; along += outerWidth(w) + gap; return o; });
    return { ok: true, cost: list.length / gap, offsets };
  };
  const r = sideFit(before);
  const l = sideFit(after);
  if (!r.ok || !l.ok) return { ok: false };
  // Keep the feature wall calm: a strong preference for one work each side
  // at most, and the two sides balanced.
  const balance = Math.abs(before.length - after.length) * 2;
  return { ok: true, cost: r.cost + l.cost + balance, before: r.offsets, after: l.offsets };
}

/**
 * @param works   works in tour order, each with width_cm, height_cm, framed, isLead
 * @returns { placements (in tour order), roomsUsed: 1 | 2 }
 */
export function autoHang(works) {
  if (!works.length) return { placements: [], roomsUsed: 1 };
  const n = works.length;
  const leadIndex = Math.max(0, works.findIndex((w) => w.isLead));
  const lead = works[leadIndex];
  // Everyone else, going round the room from the lead.
  const ring = [];
  for (let k = 1; k < n; k++) ring.push(works[(leadIndex + k) % n]);

  let best = null;
  for (const useSide of [false, true]) {
  const walls = circuitWalls().map((w) => ({ ...w, closed: w.room === 'side' && !useSide }));
  const extra = useSide ? SIDE_ROOM_COST : 0;

  for (let a = 0; a <= Math.min(2, ring.length); a++) {          // after the lead, to its left
    for (let b = 0; b <= Math.min(2, ring.length - a); b++) {     // before the lead, to its right
      const after = ring.slice(0, a);
      const before = ring.slice(ring.length - b).reverse();       // nearest the lead first
      const feature = featureFit(lead, before, after);
      if (!feature.ok) continue;
      const rest = ring.slice(a, ring.length - b);

      // Split `rest` into consecutive groups, one per wall, at least cost.
      const m = rest.length;
      const W = walls.length;
      const cost = Array.from({ length: W + 1 }, () => new Array(m + 1).fill(Infinity));
      const prev = Array.from({ length: W + 1 }, () => new Array(m + 1).fill(-1));
      cost[0][0] = 0;
      for (let wi = 0; wi < W; wi++) {
        for (let i = 0; i <= m; i++) {
          if (cost[wi][i] === Infinity) continue;
          for (let j = i; j <= m; j++) {
            if (j > i && walls[wi].closed) break;
            const fit = groupFit(rest.slice(i, j), walls[wi]);
            if (!fit.ok) break;
            const c = cost[wi][i] + fit.cost;
            if (c < cost[wi + 1][j]) { cost[wi + 1][j] = c; prev[wi + 1][j] = i; }
          }
        }
      }
      const total = cost[W][m] + feature.cost + extra;
      if (total < (best?.total ?? Infinity)) best = { total, feature, before, after, rest, prev, walls };
    }
  }
  }

  if (!best) throw new Error(`Too many works to hang (${n}).`);

  // Rebuild the chosen split.
  const { rest, prev, feature, before, after, walls } = best;
  const groups = [];
  let j = rest.length;
  for (let wi = walls.length; wi > 0; wi--) {
    const i = prev[wi][j];
    groups[wi - 1] = rest.slice(i, j);
    j = i;
  }

  const byId = new Map();
  byId.set(lead.id, place(lead, FEATURE, FEATURE.length / 2));
  before.forEach((w, i) => byId.set(w.id, place(w, FEATURE, FEATURE.length / 2 - feature.before[i])));
  after.forEach((w, i) => byId.set(w.id, place(w, FEATURE, FEATURE.length / 2 + feature.after[i])));
  walls.forEach((wall, wi) => {
    const group = groups[wi];
    if (!group.length) return;
    const fit = groupFit(group, wall);
    lay(group, wall, fit.gap).forEach((p) => byId.set(p.work.id, p));
  });

  const placements = works.map((w) => byId.get(w.id));
  const roomsUsed = placements.some((p) => p.room === 'side') ? 2 : 1;
  return { placements, roomsUsed };
}
