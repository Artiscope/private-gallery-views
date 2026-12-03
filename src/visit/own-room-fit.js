// The sums behind "See it in your own room". Kept apart from the screen so
// they can be checked on their own. Positions on the photo are fractions:
// 0 is the left or top edge, 1 the right or bottom edge.

export const CM_PER_INCH = 2.54;
const MIN_CM = 5;
const MAX_CM = 2000;

/** The largest size a photo can be shown at inside an area, keeping its shape. */
export function fitInside(areaW, areaH, photoW, photoH) {
  if (!(areaW > 0 && areaH > 0 && photoW > 0 && photoH > 0)) return { w: 0, h: 0 };
  const scale = Math.min(areaW / photoW, areaH / photoH);
  return { w: Math.floor(photoW * scale), h: Math.floor(photoH * scale) };
}

/**
 * Reads a typed length ("200", "78.5", "78,5") in cm or inches.
 * @returns {{ cm: number } | { error: string }}
 */
export function readLength(typed, unit = 'cm') {
  const text = String(typed ?? '').trim().replace(',', '.');
  if (!text) return { error: 'Please type its width.' };
  if (!/^\d+(\.\d+)?$/.test(text)) return { error: 'Please type the width as a number, for example 200.' };
  const cm = Number(text) * (unit === 'in' ? CM_PER_INCH : 1);
  if (cm < MIN_CM) return { error: 'That is too small to measure from. Please choose something wider.' };
  if (cm > MAX_CM) return { error: 'That is wider than a room. Please check the number.' };
  return { cm };
}

/**
 * How many centimetres the whole width of the photo covers, worked out from
 * a line drawn across something of a known width.
 * line: { ax, ay, bx, by } as fractions. Returns null when the two ends
 * are too close together to measure from.
 */
export function photoWidthCm(line, photoW, photoH, lengthCm) {
  const px = Math.hypot((line.bx - line.ax) * photoW, (line.by - line.ay) * photoH);
  if (!(px >= photoW * 0.03) || !(lengthCm > 0)) return null;
  return photoW / (px / lengthCm);
}

/**
 * The work's size on the photo, as fractions of the photo's width and height.
 * widthCm: what the photo's whole width covers, or null when sized by eye,
 * in which case `eye` is the work's width as a fraction of the photo.
 */
export function artBox(work, photoW, photoH, widthCm, eye = 0.3) {
  const w = widthCm ? work.width_cm / widthCm : eye;
  const h = w * (work.height_cm / work.width_cm) * (photoW / photoH);
  return { w, h };
}

/** Keeps the middle of the work on the photo. */
export function clampCentre(pos) {
  const keep = (n) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0.5));
  return { x: keep(pos.x), y: keep(pos.y) };
}

/** The by-eye width, one step smaller or larger, within sensible limits. */
export function stepEye(eye, direction) {
  const next = eye * (direction > 0 ? 1.12 : 1 / 1.12);
  return Math.min(0.9, Math.max(0.06, next));
}
