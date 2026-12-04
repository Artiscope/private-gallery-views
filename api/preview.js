// POST /api/preview  (the member's own sign-in in the Authorization header)
// { collector_name, note, exhibition_title, work_ids, lead_id, show_prices,
//   ends_at, room_style }
// What a viewer would see for a private view that has not been created yet,
// so a member can check it before sending. Nothing is saved and nothing is
// recorded. Only works from the member's own company are used, and a paused
// company or a member who has been taken off gets nothing.
import { send, readJson } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';
import { shapeRecord, GALLERY_FIELDS, STAFF_FIELDS } from './_lib/viewing-data.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_WORKS = 15;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { status: 'error' });
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return send(res, 401, { status: 'not-signed-in' });
  let body;
  try { body = await readJson(req, 8000); } catch (err) { return send(res, err.status || 400, { status: 'error' }); }

  const ids = Array.isArray(body.work_ids) ? [...new Set(body.work_ids.filter((id) => UUID.test(id)))].slice(0, MAX_WORKS) : [];
  if (!ids.length) return send(res, 400, { status: 'no-works' });

  try {
    const db = admin();
    const { data: who, error: whoError } = await db.auth.getUser(token);
    if (whoError || !who?.user) return send(res, 401, { status: 'not-signed-in' });

    const { data: me, error: meError } = await db.from('staff')
      .select(`${STAFF_FIELDS}, gallery:galleries ( ${GALLERY_FIELDS} )`)
      .eq('user_id', who.user.id).is('stopped_at', null).maybeSingle();
    if (meError) throw meError;
    if (!me?.gallery || me.gallery.state === 'paused') return send(res, 403, { status: 'not-a-member' });

    const { data: works, error: worksError } = await db.from('works')
      .select('id, title, artist, year, medium, width_cm, height_cm, framed, frame_colour, price, url, image_thumb, image_large, image_detail, archived')
      .eq('gallery_id', me.gallery.id).in('id', ids);
    if (worksError) throw worksError;
    const byId = new Map(works.filter((w) => !w.archived).map((w) => [w.id, w]));
    const chosen = ids.filter((id) => byId.has(id));
    if (!chosen.length) return send(res, 400, { status: 'no-works' });
    const lead = chosen.includes(body.lead_id) ? body.lead_id : chosen[0];
    const live = chosen.map((id, i) => ({ position: i + 1, is_lead: id === lead, work: byId.get(id) }));

    const ends = new Date(body.ends_at);
    const v = {
      id: null, kind: 'private', slug: null,
      collector_name: text(body.collector_name, 200) || "[Viewer's name]",
      exhibition_title: text(body.exhibition_title, 200) || null,
      note: text(body.note, 2000) || null,
      show_prices: body.show_prices === true,
      ends_at: Number.isNaN(ends.getTime()) ? new Date(Date.now() + 30 * 86400000).toISOString() : ends.toISOString(),
      closed_at: null,
      room_style: ['classic', 'modern'].includes(body.room_style) ? body.room_style : null,
      gallery: me.gallery,
    };
    const { gallery, ...staff } = me;
    const record = await shapeRecord(db, v, live, 'private', 'open', staff);
    return send(res, 200, { ...record, preview: true });
  } catch (err) {
    console.error('preview', err.message);
    return send(res, err.status === 503 ? 503 : 500, { status: 'unavailable' });
  }
}
