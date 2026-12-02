// GET /api/artcms-activity?view_id=<ArtCMS's id>&since=<ISO time, optional>
// Everything a collector has done in one private view, for ArtCMS to show
// its salesperson: the same activity our own staff screen shows. Used when
// ArtCMS opens a view's page, and as a backstop for any missed notices.
// Needs "Authorization: Bearer <the shared secret>".
import { send, queryParam } from './_lib/http.js';
import { admin, viewingStatus } from './_lib/supabase-admin.js';
import { artcmsAuth } from './_lib/artcms.js';

export default async function handler(req, res) {
  const auth = artcmsAuth(req);
  if (auth === 'off') return send(res, 503, { ok: false, reason: 'not_switched_on' });
  if (auth !== 'ok') return send(res, 401, { ok: false, reason: 'not_authorised' });
  if (req.method !== 'GET') return send(res, 405, { ok: false });
  const viewId = queryParam(req, 'view_id');
  const sinceRaw = queryParam(req, 'since');
  const since = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(sinceRaw).toISOString() : null;
  if (!viewId) return send(res, 400, { ok: false, reason: 'view_missing' });

  try {
    const db = admin();
    const { data: v, error } = await db.from('viewings')
      .select('id, token, ends_at, closed_at, collector_name, staff:staff ( email )')
      .eq('source', 'artcms').eq('external_id', viewId).maybeSingle();
    if (error) throw error;
    if (!v) return send(res, 404, { ok: false, reason: 'view_not_found' });

    let eq = db.from('events').select('type, seconds, created_at, work:works ( external_id, title )').eq('viewing_id', v.id).order('created_at').limit(2000);
    let cq = db.from('call_requests').select('phone, preferred_time, created_at, work:works ( external_id, title )').eq('viewing_id', v.id).order('created_at').limit(200);
    if (since) { eq = eq.gt('created_at', since); cq = cq.gt('created_at', since); }
    const [{ data: events, error: e1 }, { data: calls, error: e2 }] = await Promise.all([eq, cq]);
    if (e1 || e2) throw (e1 || e2);

    return send(res, 200, {
      ok: true,
      view_id: viewId,
      status: viewingStatus(v),
      ends_at: v.ends_at,
      salesperson_email: v.staff?.email ?? null,
      events: events.map((e) => ({ type: e.type, at: e.created_at, seconds: e.seconds, work_id: e.work?.external_id ?? null, work_title: e.work?.title ?? null })),
      call_requests: calls.map((c) => ({ at: c.created_at, phone: c.phone, preferred_time: c.preferred_time, work_id: c.work?.external_id ?? null, work_title: c.work?.title ?? null })),
    });
  } catch (err) {
    console.error('artcms-activity', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
