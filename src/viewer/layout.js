// Room measurements in metres. x runs left to right, y is up, and the
// visitor starts at the entrance (z = 0) looking down the room towards the
// feature wall. The main room's length is not fixed: it is sized to the
// viewing (see hang.js), from MAIN_LENGTH.min for a handful of works to
// MAIN_LENGTH.max for the largest viewings. Everything that depends on it
// reads ROOM when it is built, after the hang has set the length.
export const MAIN_LENGTH = { min: 9, max: 18, step: 0.5 };

export const ROOM = {
  height: 3.6,
  main: { minX: -4, maxX: 4, minZ: -11, maxZ: 0 },
  // Side room, 5m by 5m, off the left-hand wall near the entrance. It is
  // furnished as a living room (living.js).
  side: { minX: -9.2, maxX: -4.2, minZ: -5.2, maxZ: -0.2 },
  // Wide opening in the main room's left wall into the side room.
  opening: { minZ: -4.2, maxZ: -1.2, height: 3 },
  wallThickness: 0.2,
  bench: { x: 0, z: -6.7, length: 2.0, depth: 0.6, seatTop: 0.46 },
  // The doorway in the middle of the entrance wall, and the foyer outside
  // it, where the visitor arrives facing the exhibition title (owner's
  // request, 4 December 2026). The foyer's floor runs from the outer face
  // of the entrance wall (z = wallThickness) to foyer.maxZ.
  // The doorway is a tall black portal set off-centre, with the title as
  // wall text to its left (owner's choice B, 4 December 2026). The foyer is
  // a white lobby in the modern room's manner: white walls to wallTop, a
  // dark beamed ceiling above, a low black bench before the title.
  door: { x0: 0.15, x1: 1.55, height: 2.6 },
  foyer: { minX: -3, maxX: 3, maxZ: 10.4, height: 4.1, wallTop: 3.3,
    bench: { x: -1.63, z: 2.0, length: 1.7, depth: 0.42, height: 0.42 } },
  entrance: { x: -0.45, z: 7.5, zNarrow: 9.8 },
};

// The room's style: 'classic' (panelled, oak, downlights) or 'modern'
// (smooth white walls 3m high under a dark beamed ceiling with track
// lights, poured concrete floor, a black plinth). Set before building.
// In the modern room the white walls stop at wallTop; above them is dark.
export function setRoomStyle(style) {
  ROOM.style = style === 'modern' ? 'modern' : 'classic';
  ROOM.wallTop = ROOM.style === 'modern' ? 3.0 : undefined;
  if (ROOM.style === 'modern') {
    // A black plinth stands where the bench would, a little to the right.
    Object.assign(ROOM.bench, { x: 1.1, length: 0.8, depth: 1.35, seatTop: 0.84 });
  }
}

// Sets the main room's length; the bench keeps its place about three fifths
// of the way down the room.
export function setMainLength(length) {
  ROOM.main.minZ = -length;
  ROOM.bench.z = -Math.max(5.6, Math.round(length * 0.61 * 10) / 10);
}

// The living room's furniture plan. The sofa stands against the far wall
// (x = side.minX), facing the opening; one work hangs above it.
const S = ROOM.side;
const midZ = (S.minZ + S.maxZ) / 2;
export const LIVING = {
  sofa: { x0: S.minX + 0.04, x1: S.minX + 1.0, z0: midZ - 1.2, z1: midZ + 1.2 },
  // The stretch of wall above the sofa a work may use, and the lowest its
  // bottom edge may sit, clear of the sofa's back.
  artWall: { z0: midZ - 1.4, z1: midZ + 1.4, minBottom: 1.1, maxTop: ROOM.height - 0.3 },
  table: { x: S.minX + 1.75, z: midZ, w: 0.8, l: 1.3, h: 0.34 },
  rug: { x0: S.minX + 0.45, x1: S.minX + 2.75, z0: midZ - 1.7, z1: midZ + 1.7 },
  lamp: { x: S.minX + 0.3, z: midZ + 1.55 },
  vase: { x: S.minX + 0.3, z: midZ - 1.6 },
  pouf: { x: S.minX + 2.55, z: midZ - 1.1, r: 0.34 },
  // Slatted walnut on the wall nearest the entrance; the window opposite.
  slats: { x0: S.minX + 0.3, x1: S.maxX - 0.6, z: S.maxZ },
  window: { x0: S.minX + 0.9, x1: S.minX + 3.4, y0: 0.45, y1: 3.15, z: S.minZ },
};
