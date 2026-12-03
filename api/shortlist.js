// POST /api/shortlist  { token, workIds: [...] }
// The collector sends their shortlist to the salesperson in one tap.
import { send, readJson, isToken } from './_lib/http.js';
import { admin, openViewingByToken, countLastHour } from './_lib/supabase-admin.js';
import { sendEmail } from './_lib/email.js';
import { shortlistEmail } from './_lib/email-templates.js';
import { notifyArtcms } from './_lib/artcms.js';

const MAX_ROWS_PER_HOUR = 100; // about five full shortlists an hour

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  let body;
  try { body = await readJson(req, 5000); } catch (err) { return send(res, err.status || 400, { ok: false }); }
  const { token } = body;
  const ids = Array.isArray(body.workIds) ? [...new Set(body.workIds.filter((x) => typeof x === 'string'))] : [];
  if (!isToken(token) || !ids.length || ids.length > 20) return send(res, 400, { ok: false, reason: 'check-details' });

  try {
    const db = admin();
    const v = await openViewingByToken(db, token);
    if (!v) return send(res, 404, { ok: false, reason: 'closed' });
    if (v.gallery.allow_keep === false) return send(res, 403, { ok: false, reason: 'switched-off' });
    const { data: links, error } = await db.from('viewing_works')
      .select('position, work:works ( id, title, artist, external_id )').eq('viewing_id', v.id).in('work_id', ids).order('position');
    if (error) throw error;
    if (links.length !== ids.length) return send(res, 400, { ok: false, reason: 'check-details' });
    const sends = await countLastHour(db, 'events', v.id, (q) => q.eq('type', 'shortlist_sent'));
    if (sends + links.length > MAX_ROWS_PER_HOUR) return send(res, 429, { ok: false, reason: 'busy' });

    const { error: insertError } = await db.from('events').insert(links.map((l) => ({ viewing_id: v.id, work_id: l.work.id, type: 'shortlist_sent' })));
    if (insertError) throw insertError;

    if (v.source === 'artcms') {
      await notifyArtcms(v, { type: 'shortlist_sent', works: links.map((l) => ({ work_id: l.work.external_id, work_title: l.work.title })) });
      return send(res, 200, { ok: true });
    }

    const mail = shortlistEmail({ galleryName: v.gallery.name, staffName: v.staff.name, collector: v.collector_name, viewingId: v.id, works: links.map((l) => l.work) });
    await sendEmail({ to: v.staff.email, ...mail }).catch((e) => console.error('shortlist email', e.message));
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('shortlist', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
