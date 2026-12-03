// The door ArtCMS uses to create and manage private views.
//
// POST  /api/artcms-viewings   create a view (or, with the same view id, update it)
//   { gallery: { id, name },
//     salesperson: { name, email, phone?, whatsapp? },
//     view: { id, collector_name, exhibition_title?, note?, show_prices?, ends_at?, lead_work_id? },
//     works: [ { id, title, artist, year?, medium?, width_cm, height_cm, framed?, frame_colour?,
//                price?, url?, image_url, image_thumb_url?, image_detail_url? } ] }   (1 to 15 works)
//   -> { ok: true, link, view_id, created }
//
// PATCH /api/artcms-viewings   { view_id, close?: true|false, ends_at? }
//   -> { ok: true, link, ends_at, closed }
//
// Every request must carry "Authorization: Bearer <the shared secret>".
import { send, readJson } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';
import { artcmsAuth, copyPictures } from './_lib/artcms.js';

const REASONS = new Set(['gallery_missing', 'salesperson_missing', 'view_missing', 'no_works', 'too_many_works',
  'end_date_past', 'work_details_missing', 'work_size_missing', 'view_belongs_elsewhere', 'view_not_found']);
const siteUrl = (req) => (process.env.SITE_URL || `https://${req.headers.host}`).replace(/\/$/, '');

export default async function handler(req, res) {
  const auth = artcmsAuth(req);
  if (auth === 'off') return send(res, 503, { ok: false, reason: 'not_switched_on' });
  if (auth !== 'ok') return send(res, 401, { ok: false, reason: 'not_authorised' });
  if (req.method !== 'POST' && req.method !== 'PATCH') return send(res, 405, { ok: false });

  let body;
  try { body = await readJson(req, 80_000); } catch (err) { return send(res, err.status || 400, { ok: false, reason: 'bad_request' }); }

  try {
    const db = admin();
    if (req.method === 'PATCH') {
      const { data, error } = await db.rpc('artcms_update_viewing', { p: { view_id: body.view_id, close: body.close, ends_at: body.ends_at } });
      if (error) throw error;
      const v = data[0];
      return send(res, 200, { ok: true, link: `${siteUrl(req)}/view/${v.token}`, ends_at: v.ends_at, closed: Boolean(v.closed_at) });
    }

    const works = Array.isArray(body.works) ? body.works : [];
    if (!works.length) return send(res, 400, { ok: false, reason: 'no_works' });
    if (works.length > 15) return send(res, 400, { ok: false, reason: 'too_many_works' });
    if (!body.gallery?.id) return send(res, 400, { ok: false, reason: 'gallery_missing' });

    // Which pictures we already hold, so they are not copied again.
    const ids = works.map((w) => String(w?.id ?? ''));
    const { data: g } = await db.from('galleries').select('id, state').eq('external_id', String(body.gallery.id)).maybeSingle();
    // A paused company cannot make new private views.
    if (g?.state === 'paused') return send(res, 403, { ok: false, reason: 'company_paused' });
    const known = new Map();
    if (g) {
      const { data: rows } = await db.from('works').select('external_id, image_source').eq('gallery_id', g.id).eq('source', 'artcms').in('external_id', ids);
      for (const r of rows ?? []) known.set(r.external_id, r.image_source);
    }
    const withPictures = await copyPictures(db, body.gallery.id, works, known);

    const { data, error } = await db.rpc('artcms_create_viewing', {
      p: { gallery: body.gallery, salesperson: body.salesperson, view: body.view, works: withPictures },
    });
    if (error) throw error;
    const v = data[0];
    return send(res, v.created ? 201 : 200, { ok: true, link: `${siteUrl(req)}/view/${v.token}`, view_id: body.view.id, created: v.created });
  } catch (err) {
    const reason = err.reason || (REASONS.has(err.message) ? err.message : null);
    if (reason) return send(res, err.status || (reason === 'view_not_found' ? 404 : 400), { ok: false, reason });
    // Bad dates, numbers and the like arrive as database errors of class 22.
    if (typeof err.code === 'string' && err.code.startsWith('22')) return send(res, 400, { ok: false, reason: 'check_details' });
    console.error('artcms-viewings', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
