// Auto-hang: decides which wall each work goes on and where.
// Pure arithmetic, no 3D, so it can be tested on its own.
//
// Rules from the brief:
//  - Works go round the walls in tour order, so neighbours in the tour are
//    neighbours on the wall.
//  - The lead work hangs in the centre of the feature wall.
//  - At least 80cm between frames.
//  - Larger works prefer the longer walls.
//  - The side room is a living room: one work hangs above its sofa, and
//    its other walls (the window and the slatted walnut) stay clear.
//  - The main room is sized to the viewing: the shortest length, in half
//    metres, that hangs every work generously.
import { ROOM, LIVING, MAIN_LENGTH, setMainLength } from './layout.js';

export const CENTRE_HEIGHT = 1.5;     // metres, centre of every work
export const FRAME_WIDTH = 0.035;     // metres, each side, when framed
const MIN_GAP = 0.8;                  // between frames
const END_MARGIN = 0.25;              // from each corner or opening edge
const END_SHARE = 0.6;                // end spaces are this share of the gap between frames

const GENEROUS_GAP = 1.1;             // a length is accepted once every gap is at least this

// The walls in walking order after the feature wall, clockwise as seen from
// above (owner's choice, 4 December 2026): down the right-hand wall to the
// entrance, across it, into the living room, then up the left-hand wall.
// Each has a start point, a direction of travel and the way it faces. Read
// from ROOM each time, as the main room's length changes with the viewing.
function circuitWalls() {
  const { main, side, opening } = ROOM;
  const art = LIVING.artWall;
  return [
    { id: 'right', room: 'main', start: [main.maxX, main.minZ], dir: [0, 1], normal: [-1, 0], length: main.maxZ - main.minZ },
    { id: 'entrance', room: 'main', start: [main.maxX, main.maxZ], dir: [-1, 0], normal: [0, -1], length: main.maxX - main.minX },
    // Above the living room sofa: one work at most, sized to sit over it.
    { id: 'side-end', room: 'side', start: [side.minX, art.z1], dir: [0, -1], normal: [1, 0], length: art.z1 - art.z0, maxWorks: 1, sofa: true },
    { id: 'left', room: 'main', start: [main.minX, opening.minZ], dir: [0, -1], normal: [1, 0], length: opening.minZ - main.minZ },
  ];
}
function featureWall() {
  const { main } = ROOM;
  return { id: 'feature', room: 'main', start: [main.maxX, main.minZ], dir: [-1, 0], normal: [0, 1], length: main.maxX - main.minX };
}

// Extra cost for using a wall. The wall behind the visitor as they arrive is
// used last. The living room wall is a small reward, so a viewing of three
// or more works always has one at home above the sofa.
const WALL_USE_COST = { left: 0, right: 0, entrance: 3, 'side-end': -1.5 };

// The modern room frames works in slim black mouldings with a wide white
// mount, so a framed work takes more wall there. Set before hanging.
let modernFrames = false;
export const MODERN_FRAME = 0.022;                     // moulding, each side
export function setFrameStyle(style) { modernFrames = style === 'modern'; }
export const mountWidth = (w) => (modernFrames && w.framed
  ? Math.min(0.12, 0.03 + (0.13 * Math.min(w.width_cm, w.height_cm)) / 100) : 0);
const border = (w) => (w.framed ? 2 * ((modernFrames ? MODERN_FRAME : FRAME_WIDTH) + mountWidth(w)) : 0);
export const outerWidth = (w) => w.width_cm / 100 + border(w);
export const outerHeight = (w) => w.height_cm / 100 + border(w);

// Spacing and cost for a group of works sharing one wall.
function groupFit(works, wall) {
  const usable = wall.length - 2 * END_MARGIN;
  if (!works.length) return { ok: true, cost: 0, gap: 0 };
  if (wall.maxWorks && works.length > wall.maxWorks) return { ok: false };
  if (wall.sofa && works.some((w) => !fitsAboveSofa(w))) return { ok: false };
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

// Above the sofa a work must clear the sofa's back and stay below the ceiling.
export function fitsAboveSofa(w) {
  const a = LIVING.artWall;
  return outerHeight(w) <= a.maxTop - a.minBottom && outerWidth(w) <= a.z1 - a.z0 - 2 * END_MARGIN;
}

// Where a work would hang above the living room sofa, centred on the sofa.
export function sofaPlacement(work) {
  const { side } = ROOM;
  const a = LIVING.artWall;
  return {
    work, wall: 'side-end', room: 'side',
    centre: [side.minX, Math.max(CENTRE_HEIGHT, a.minBottom + outerHeight(work) / 2), (a.z0 + a.z1) / 2],
    normal: [1, 0, 0], width: outerWidth(work), height: outerHeight(work),
  };
}

function place(work, wall, t) {
  const x = wall.start[0] + wall.dir[0] * t;
  const z = wall.start[1] + wall.dir[1] * t;
  const y = wall.sofa ? Math.max(CENTRE_HEIGHT, LIVING.artWall.minBottom + outerHeight(work) / 2) : CENTRE_HEIGHT;
  return {
    work,
    wall: wall.id,
    room: wall.room,
    centre: [x, y, z],
    normal: [wall.normal[0], 0, wall.normal[1]],
    width: outerWidth(work),
    height: outerHeight(work),
  };
}

// Feature wall: lead in the centre, `before` works to one side and `after`
// works to the other, spaced evenly. The tour goes clockwise, so the works
// after the lead hang to its right as you face it (see hangAt).
function featureFit(lead, before, after) {
  const half = featureWall().length / 2;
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
 * Sizes the main room to the viewing, then hangs it. Sets ROOM's length as
 * a side effect, so call it before building the room.
 * @param works   works in tour order, each with width_cm, height_cm, framed, isLead
 * @returns { placements (in tour order), roomsUsed: 1 | 2, length }
 */
export function autoHang(works) {
  let fallback = null;
  for (let len = MAIN_LENGTH.min; len <= MAIN_LENGTH.max + 1e-9; len += MAIN_LENGTH.step) {
    setMainLength(len);
    const result = hangAt(works);
    if (!result) continue;
    if (smallestGap(result.placements) >= GENEROUS_GAP) return { ...result, length: len };
    fallback ??= { ...result, length: len };
  }
  if (!fallback) throw new Error(`Too many works to hang (${works.length}).`);
  setMainLength(fallback.length);
  return hangAt(works) && fallback;
}

// The smallest gap between neighbouring frames on any one wall.
export function smallestGap(placements) {
  const walls = {};
  for (const p of placements) (walls[p.wall] ??= []).push(p);
  let min = Infinity;
  for (const ps of Object.values(walls)) {
    const axis = ps[0].normal[0] !== 0 ? 2 : 0;
    const sorted = [...ps].sort((a, b) => a.centre[axis] - b.centre[axis]);
    for (let i = 1; i < sorted.length; i++) {
      min = Math.min(min, Math.abs(sorted[i].centre[axis] - sorted[i - 1].centre[axis]) - (sorted[i].width + sorted[i - 1].width) / 2);
    }
  }
  return min;
}

// Hangs the works in the room as it is now sized, or returns null.
function hangAt(works) {
  if (!works.length) return { placements: [], roomsUsed: 1 };
  const FEATURE = featureWall();
  const n = works.length;
  const leadIndex = Math.max(0, works.findIndex((w) => w.isLead));
  const lead = works[leadIndex];
  // Everyone else, going round the room from the lead.
  const ring = [];
  for (let k = 1; k < n; k++) ring.push(works[(leadIndex + k) % n]);

  let best = null;
  const walls = circuitWalls();

  for (let a = 0; a <= Math.min(2, ring.length); a++) {          // after the lead, to its right
    for (let b = 0; b <= Math.min(2, ring.length - a); b++) {     // before the lead, to its left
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
            const fit = groupFit(rest.slice(i, j), walls[wi]);
            if (!fit.ok) break;
            const c = cost[wi][i] + fit.cost;
            if (c < cost[wi + 1][j]) { cost[wi + 1][j] = c; prev[wi + 1][j] = i; }
          }
        }
      }
      const total = cost[W][m] + feature.cost;
      if (total < (best?.total ?? Infinity)) best = { total, feature, before, after, rest, prev };
    }
  }

  if (!best) return null;

  // Rebuild the chosen split.
  const { rest, prev, feature, before, after } = best;
  const groups = [];
  let j = rest.length;
  for (let wi = walls.length; wi > 0; wi--) {
    const i = prev[wi][j];
    groups[wi - 1] = rest.slice(i, j);
    j = i;
  }

  const byId = new Map();
  byId.set(lead.id, place(lead, FEATURE, FEATURE.length / 2));
  // Clockwise: the next works hang to the lead's right, the last to its left.
  before.forEach((w, i) => byId.set(w.id, place(w, FEATURE, FEATURE.length / 2 + feature.before[i])));
  after.forEach((w, i) => byId.set(w.id, place(w, FEATURE, FEATURE.length / 2 - feature.after[i])));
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
