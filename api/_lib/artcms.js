// The link with ArtCMS, the gallery's own management system.
//
// ArtCMS -> us: its requests carry a shared secret (ARTCMS_API_KEY) as a
// Bearer token. Us -> ArtCMS: each piece of activity is posted to
// ARTCMS_WEBHOOK_URL, signed with the same secret, so ArtCMS can notify the
// right salesperson. Neither secret is ever written in code or logged.
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

/** 'ok', 'off' (no key set on this site) or 'refused'. */
export function artcmsAuth(req) {
  const key = process.env.ARTCMS_API_KEY;
  if (!key || key.length < 24) return 'off';
  const header = req.headers?.authorization || '';
  const given = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return given && same(given, key) ? 'ok' : 'refused';
}

// Tells ArtCMS about one piece of activity. Never throws and never holds the
// visitor up for long: if ArtCMS is slow or away, the activity is still in
// our own records and ArtCMS can fetch it from /api/artcms-activity.
export async function notifyArtcms(viewing, event) {
  const url = process.env.ARTCMS_WEBHOOK_URL;
  const key = process.env.ARTCMS_API_KEY;
  if (!url || !key || viewing?.source !== 'artcms' || !viewing.external_id) return { sent: false };
  const body = JSON.stringify({
    view_id: viewing.external_id,
    salesperson_email: viewing.staff?.email ?? null,
    collector_name: viewing.collector_name ?? null,
    at: new Date().toISOString(),
    ...event,
  });
  const signature = createHmac('sha256', key).update(body).digest('hex');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Private-Views-Signature': `sha256=${signature}` },
      body,
      signal: AbortSignal.timeout(2500),
    });
    return { sent: res.ok };
  } catch (err) {
    console.error('artcms notify', err.name);
    return { sent: false };
  }
}

// ---- Pictures ----
// ArtCMS sends a web address for each picture. We copy the picture into our
// own private store once, so the room never depends on ArtCMS being up and
// the picture keeps to our own security rules. Only https addresses on the
// hosts we expect are fetched (ARTCMS_IMAGE_HOSTS, comma separated; by
// default any Supabase storage host).
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 15 * 1024 * 1024;

export function imageUrlAllowed(raw) {
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  const allowed = (process.env.ARTCMS_IMAGE_HOSTS || '.supabase.co').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  const host = u.hostname.toLowerCase();
  return allowed.some((h) => (h.startsWith('.') ? host.endsWith(h) : host === h));
}

async function copyOne(db, url, path) {
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`picture ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TYPES[type]) throw new Error('picture type');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error('picture size');
  const full = `${path}.${TYPES[type]}`;
  const { BUCKET } = await import('./supabase-admin.js');
  const { error } = await db.storage.from(BUCKET).upload(full, bytes, { contentType: type, upsert: true });
  if (error) throw error;
  return full;
}

/**
 * Copies the pictures for the works in one request. `known` maps a work's
 * ArtCMS id to the image_source we already hold, so unchanged pictures are
 * not fetched again. Returns the works with image_thumb / image_large /
 * image_detail paths and image_source filled in where a copy was made.
 */
export async function copyPictures(db, galleryExternalId, works, known) {
  const folder = `artcms/${createHash('sha256').update(String(galleryExternalId)).digest('hex').slice(0, 16)}`;
  return Promise.all(works.map(async (w) => {
    const urls = { thumb: w.image_thumb_url || w.image_url, large: w.image_url || w.image_large_url, detail: w.image_detail_url };
    const source = JSON.stringify([urls.thumb || '', urls.large || '', urls.detail || '']);
    const { image_url: _a, image_thumb_url: _b, image_large_url: _c, image_detail_url: _d, ...rest } = w;
    if (!urls.large) throw Object.assign(new Error('picture_missing'), { status: 400, reason: 'picture_missing' });
    if (known.get(String(w.id)) === source) return rest;            // unchanged since last time
    for (const u of Object.values(urls)) {
      if (u && !imageUrlAllowed(u)) throw Object.assign(new Error('picture_address_refused'), { status: 400, reason: 'picture_address_refused' });
    }
    const name = createHash('sha256').update(String(w.id)).digest('hex').slice(0, 24);
    const stamp = createHash('sha256').update(source).digest('hex').slice(0, 8);
    try {
      const large = await copyOne(db, urls.large, `${folder}/${name}-${stamp}-large`);
      const thumb = urls.thumb && urls.thumb !== urls.large ? await copyOne(db, urls.thumb, `${folder}/${name}-${stamp}-thumb`) : large;
      const detail = urls.detail ? await copyOne(db, urls.detail, `${folder}/${name}-${stamp}-detail`) : null;
      return { ...rest, image_thumb: thumb, image_large: large, image_detail: detail, image_source: source };
    } catch (err) {
      if (err.status) throw err;
      throw Object.assign(new Error('picture_unavailable'), { status: 502, reason: 'picture_unavailable' });
    }
  }));
}
