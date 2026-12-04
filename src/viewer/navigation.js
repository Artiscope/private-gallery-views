// Where the visitor may stand, and how to get from one place to another
// without walking through a wall, the bench or the living room furniture.
import { ROOM, LIVING } from './layout.js';

export const EYE = 1.64;
const INSET = 0.45;          // keep this far from walls
const CLEAR = 0.4;           // and this far from furniture

// Read from ROOM each time: the main room's length is set per viewing.
function zones() {
  const { main, side, opening, door, foyer, wallThickness: t } = ROOM;
  return [
    { id: 'main', minX: main.minX + INSET, maxX: main.maxX - INSET, minZ: main.minZ + INSET, maxZ: main.maxZ - INSET },
    { id: 'side', minX: side.minX + INSET, maxX: side.maxX - INSET, minZ: side.minZ + INSET, maxZ: side.maxZ - INSET },
    // Through the opening.
    { id: 'door', minX: side.maxX - INSET, maxX: main.minX + INSET, minZ: opening.minZ + INSET, maxZ: opening.maxZ - INSET },
    // The foyer, and the doorway from it into the gallery.
    { id: 'foyer', minX: foyer.minX + INSET, maxX: foyer.maxX - INSET, minZ: t + INSET, maxZ: foyer.maxZ - INSET },
    { id: 'entry', minX: door.x0 + 0.3, maxX: door.x1 - 0.3, minZ: main.maxZ - INSET - 0.01, maxZ: t + INSET + 0.01 },
  ];
}

// Furniture to walk round, each grown by the clearance.
export function obstacles() {
  const { bench } = ROOM;
  const grow = (minX, maxX, minZ, maxZ) => ({ minX: minX - CLEAR, maxX: maxX + CLEAR, minZ: minZ - CLEAR, maxZ: maxZ + CLEAR });
  const { sofa, table, lamp, vase, pouf } = LIVING;
  const fb = ROOM.foyer.bench;
  return [
    grow(fb.x - fb.length / 2, fb.x + fb.length / 2, fb.z - fb.depth / 2, fb.z + fb.depth / 2),
    grow(bench.x - bench.length / 2, bench.x + bench.length / 2, bench.z - bench.depth / 2, bench.z + bench.depth / 2),
    grow(sofa.x0, sofa.x1, sofa.z0, sofa.z1),
    grow(table.x - table.w / 2, table.x + table.w / 2, table.z - table.l / 2, table.z + table.l / 2),
    grow(lamp.x - 0.18, lamp.x + 0.18, lamp.z - 0.18, lamp.z + 0.18),
    grow(vase.x - 0.18, vase.x + 0.18, vase.z - 0.18, vase.z + 0.18),
    grow(pouf.x - pouf.r, pouf.x + pouf.r, pouf.z - pouf.r, pouf.z + pouf.r),
  ];
}

const inBox = (b, x, z) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

export const roomOf = (x, z = ROOM.main.maxZ - 1) => (
  z > ROOM.main.maxZ + 0.05 ? 'foyer' : x < ROOM.main.minX - 0.1 ? 'side' : 'main');

// The rooms' own floors, wall to wall, with no keeping clear.
function bareRooms() {
  const { main, side, opening, door, foyer, wallThickness: t } = ROOM;
  return [
    main, side, { minX: foyer.minX, maxX: foyer.maxX, minZ: t, maxZ: foyer.maxZ },
    { minX: side.maxX, maxX: main.minX, minZ: opening.minZ, maxZ: opening.maxZ },
    { minX: door.x0, maxX: door.x1, minZ: main.maxZ - 0.01, maxZ: t + 0.01 },
  ];
}

// How far the floor runs from (x, z) in direction (dx, dz) before a wall.
export function wallAhead(x, z, dx, dz, limit = 6) {
  const rooms = bareRooms();
  for (let d = 0; d < limit; d += 0.05) {
    const px = x + dx * d, pz = z + dz * d;
    if (!rooms.some((r) => inBox(r, px, pz))) return d;
  }
  return limit;
}

// Where to stop when the visitor selects the floor at (x, z), coming from
// (fx, fz) and looking along yaw: never so close to the wall ahead that it
// fills the view (owner's request, 4 December 2026). Comes back along the
// walk until at least `keep` metres of floor lie ahead.
export function calmStop(fx, fz, x, z, yaw, keep = 1.7) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  const len = Math.hypot(x - fx, z - fz);
  if (len < 0.01) return [x, z];
  for (let back = 0; back <= len; back += 0.1) {
    const px = x + ((fx - x) / len) * back, pz = z + ((fz - z) / len) * back;
    if (wallAhead(px, pz, dx, dz) >= keep && isWalkable(px, pz)) return [px, pz];
  }
  return [fx, fz];
}

export function isWalkable(x, z) {
  return zones().some((r) => inBox(r, x, z)) && !obstacles().some((o) => inBox(o, x, z));
}

// Nearest place the visitor can actually stand.
export function nearestWalkable(x, z) {
  if (isWalkable(x, z)) return [x, z];
  const rooms = zones().filter((r) => ['main', 'side', 'foyer'].includes(r.id));
  const clampTo = (r, px, pz) => [Math.min(r.maxX, Math.max(r.minX, px)), Math.min(r.maxZ, Math.max(r.minZ, pz))];
  let best = null;
  for (const r of rooms) {
    const [cx, cz] = clampTo(r, x, z);
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (!best || d < best.d) best = { d, p: [cx, cz], r };
  }
  let [px, pz] = best.p;
  // Step out of any furniture by the shortest way that stays in the room.
  for (let tries = 0; tries < 4; tries++) {
    const o = obstacles().find((b) => inBox(b, px, pz));
    if (!o) break;
    const pushes = [
      [o.minX - 0.01, pz], [o.maxX + 0.01, pz], [px, o.minZ - 0.01], [px, o.maxZ + 0.01],
    ].map(([qx, qz]) => clampTo(best.r, qx, qz))
      .filter(([qx, qz]) => !inBox(o, qx, qz))
      .sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz));
    if (!pushes.length) break;
    [px, pz] = pushes[0];
  }
  return [px, pz];
}

function segmentHitsBox(a, b, box) {
  // Slab test on the x/z plane.
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], box.minX, box.maxX], [a[1], b[1] - a[1], box.minZ, box.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let ta = (lo - p) / d, tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

// A straight leg is fine if it stays on the floor and clear of furniture.
function legClear(p, q) {
  const obs = obstacles();
  if (obs.some((o) => segmentHitsBox(p, q, o))) return false;
  for (let t = 0.05; t < 1; t += 0.05) {
    if (!isWalkable(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)) return false;
  }
  return true;
}

// Way-points from a to b (each [x, z]), going round furniture and through
// the opening when changing rooms.
export function planPath(a, b) {
  const { main, side, opening, door, wallThickness: t } = ROOM;
  const doorZ = (opening.minZ + opening.maxZ) / 2;
  const doorMain = [main.minX + 0.9, doorZ];
  const doorSide = [side.maxX - 0.6, doorZ];
  // Either side of the front doorway, on the line down its middle.
  const midX = (door.x0 + door.x1) / 2;
  const inFoyer = [midX, t + 1.0];
  const inGallery = [midX, main.maxZ - 1.0];
  const points = [a];
  const ra = roomOf(a[0], a[1]);
  const rb = roomOf(b[0], b[1]);
  if (ra !== rb) {
    if (ra === 'foyer') points.push(inFoyer, inGallery);
    if (ra === 'side') points.push(doorSide, doorMain);
    if (rb === 'side') points.push(doorMain, doorSide);
    if (rb === 'foyer') points.push(inGallery, inFoyer);
  }
  points.push(b);

  // Where a leg would cross furniture, try passing one corner, then two, and
  // keep the shortest route that stays clear.
  const m = 0.05;
  const corners = obstacles().flatMap((o) => [
    [o.minX - m, o.minZ - m], [o.maxX + m, o.minZ - m], [o.minX - m, o.maxZ + m], [o.maxX + m, o.maxZ + m],
  ]).filter(([x, z]) => isWalkable(x, z));
  const len = (route) => route.reduce((s2, p, i) => (i ? s2 + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0), 0);
  const clear = (route) => route.every((p, i) => !i || legClear(route[i - 1], p));
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const p = out[out.length - 1];
    const q = points[i];
    if (!legClear(p, q)) {
      let best = null;
      for (const c of corners) {
        const r = [p, c, q];
        if (clear(r) && (!best || len(r) < len(best))) best = r;
      }
      if (!best) {
        for (const c1 of corners) for (const c2 of corners) {
          if (c1 === c2) continue;
          const r = [p, c1, c2, q];
          if (clear(r) && (!best || len(r) < len(best))) best = r;
        }
      }
      if (best) out.push(...best.slice(1, -1));
    }
    out.push(q);
  }
  return out;
}

// Where to stand to see a work comfortably: far enough that it sits well
// inside the part of the screen not covered by controls, never closer than
// 1.2m, and inside the room. `insets` are the shares of the screen height
// covered at the top and bottom.
export function standPoint(placement, camera, insets = { top: 0, bottom: 0, left: 0, right: 0 }) {
  const vHalf = (camera.fov * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
  const avail = Math.max(0.35, 1 - insets.top - insets.bottom);
  const availW = Math.max(0.35, 1 - (insets.left || 0) - (insets.right || 0));
  // Where a person would stand (owner's choice, 4 December 2026): about one
  // and a half times the work's diagonal away, never closer than 1.5m, and
  // far enough back that the work sits clean in the clear part of the
  // screen, at most about 55% of its height and 60% of its width, with calm
  // wall round it.
  const diagonal = Math.hypot(placement.width, placement.height);
  const bySize = 1.5 * diagonal;
  // Small works keep more wall round them, as they would on a real wall:
  // a 50cm work fills about 42% of the clear height, a large one 55%.
  const share = Math.min(0.55, Math.max(0.4, 0.34 + 0.15 * Math.max(placement.height, placement.width)));
  const needH = placement.height / (avail * share) / 2 / Math.tan(vHalf);
  const needW = placement.width / (availW * (share + 0.05)) / 2 / Math.tan(hHalf);
  const roomDepth = placement.room === 'side' ? 5 : (placement.wall === 'feature' ? ROOM.main.maxZ - ROOM.main.minZ : 8);
  // Above the sofa, stand back past the coffee table, as you would at home.
  const minD = placement.wall === 'side-end' ? 3.4 : 1.5;
  const d = Math.min(Math.max(minD, bySize, needH, needW), roomDepth - 0.6);
  const [cx, , cz] = placement.centre;
  const [nx, , nz] = placement.normal;
  const [x, z] = nearestWalkable(cx + nx * d, cz + nz * d);
  const yaw = Math.atan2(nx, nz);
  const dist = Math.hypot(cx - x, cz - z);
  // The viewer shifts the lens so the clear band is the centre of view,
  // so the camera looks straight at the work and frames stay square.
  const pitch = Math.atan2(placement.centre[1] - EYE, dist);
  return { x, z, yaw, pitch };
}

// The closest you can come to a work: about 75cm, or above the sofa the
// front of the coffee table.
export function nearestDistance(placement) {
  if (placement.wall !== 'side-end') return 0.75;
  const t = LIVING.table;
  return t.x + t.w / 2 + CLEAR + 0.05 - ROOM.side.minX;
}

// Straight out from a work at distance `d` (the closest, if not given).
export function closePoint(placement, d = nearestDistance(placement)) {
  const [cx, , cz] = placement.centre;
  const [nx, , nz] = placement.normal;
  return { x: cx + nx * d, z: cz + nz * d, yaw: Math.atan2(nx, nz), pitch: Math.atan2(placement.centre[1] - EYE, d) };
}

// A step back from wherever you are, away from the wall you face.
export function stepBackPoint(x, z, yaw, distance = 1.4) {
  return nearestWalkable(x + Math.sin(yaw) * distance, z + Math.cos(yaw) * distance);
}
