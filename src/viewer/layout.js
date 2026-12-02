// Room measurements in metres. x runs left to right, y is up, and the
// visitor starts at the entrance (z = 0) looking down the room towards the
// feature wall at z = -11. Premium proportions: a 3.6m ceiling and 11m
// length, so the works command the walls rather than getting lost on them.
export const ROOM = {
  height: 3.6,
  main: { minX: -4, maxX: 4, minZ: -11, maxZ: 0 },
  // Side room, 5m by 5m, off the left-hand wall near the entrance.
  side: { minX: -9.2, maxX: -4.2, minZ: -5.2, maxZ: -0.2 },
  // Wide opening in the main room's left wall into the side room.
  opening: { minZ: -4.2, maxZ: -1.2, height: 3 },
  wallThickness: 0.2,
  bench: { x: 0, z: -6.7, length: 2.0, depth: 0.6, seatTop: 0.46 },
  entrance: { x: 0, z: -0.8, eye: 1.68 },
};
