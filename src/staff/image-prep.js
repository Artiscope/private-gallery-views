// Makes the three picture sizes in the browser before upload, so nothing
// heavy happens on the server: thumb (600px), large (2000px) and, only if
// the original is that big, detail (4000px). Sizes are the longest side.
const SIZES = [['thumb', 600], ['large', 2000], ['detail', 4000]];

export async function prepareImages(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('not-an-image');
  const bitmap = await createImageBitmap(file);
  const longest = Math.max(bitmap.width, bitmap.height);
  const out = { width: bitmap.width, height: bitmap.height };
  for (const [name, px] of SIZES) {
    if (name === 'detail' && longest < 4000) continue;
    const scale = Math.min(1, px / longest);
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, 0, 0, w, h);
    out[name] = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  }
  bitmap.close?.();
  return out;
}
