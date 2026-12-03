// POST /api/call-request  { token, workId?, phone, preferredTime }
// Saves a collector's request for a call and emails the salesperson.
import { send, readJson, isToken } from './_lib/http.js';
import { admin, viewingStatus } from './_lib/supabase-admin.js';
import { sendEmail } from './_lib/email.js';
import { callRequestEmail } from './_lib/email-templates.js';
import { notifyArtcms } from './_lib/artcms.js';

const TIMES = new Set(['morning', 'afternoon', 'evening']);
const MAX_PER_HOUR = 5; // per viewing, to stop accidental or deliberate floods

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  let body;
  try { body = await readJson(req); } catch (err) { return send(res, err.status || 400, { ok: false }); }

  const { token, workId = null, phone, preferredTime } = body;
  const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
  const digits = cleanPhone.replace(/[^\d]/g, '');
  if (!isToken(token) || digits.length < 7 || cleanPhone.length > 30 || !/^[\d\s+()-]+$/.test(cleanPhone) || !TIMES.has(preferredTime)) {
    return send(res, 400, { ok: false, reason: 'check-details' });
  }

  try {
    const db = admin();
    const { data: v, error } = await db.from('viewings')
      .select('id, source, external_id, ends_at, closed_at, collector_name, staff:staff ( name, email ), gallery:galleries ( name, state, allow_call_request )')
      .eq('token', token).eq('kind', 'private').maybeSingle();
    if (error) throw error;
    if (viewingStatus(v) !== 'open' || v.gallery.state === 'paused') return send(res, 404, { ok: false, reason: 'closed' });
    // Only where the owner has switched call requests on for this company.
    if (v.gallery.allow_call_request !== true) return send(res, 403, { ok: false, reason: 'switched-off' });

    let work = null;
    if (workId) {
      const { data: link } = await db.from('viewing_works').select('work:works ( id, title, artist, external_id )').eq('viewing_id', v.id).eq('work_id', workId).maybeSingle();
      if (!link) return send(res, 400, { ok: false, reason: 'check-details' });
      work = link.work;
    }

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from('call_requests').select('id', { count: 'exact', head: true }).eq('viewing_id', v.id).gte('created_at', since);
    if ((count ?? 0) >= MAX_PER_HOUR) return send(res, 429, { ok: false, reason: 'busy' });

    const { data: saved, error: insertError } = await db.from('call_requests').insert({
      viewing_id: v.id, work_id: workId, phone: cleanPhone, preferred_time: preferredTime,
    }).select('id').single();
    if (insertError) throw insertError;

    if (v.source === 'artcms') {
      await notifyArtcms(v, { type: 'call_request', phone: cleanPhone, preferred_time: preferredTime, work_id: work?.external_id, work_title: work?.title });
      return send(res, 200, { ok: true });
    }

    const mail = callRequestEmail({
      galleryName: v.gallery.name, staffName: v.staff.name, collector: v.collector_name,
      viewingId: v.id, phone: cleanPhone, preferredTime, work,
    });
    const result = await sendEmail({ to: v.staff.email, ...mail }).catch((e) => { console.error('call email', e.message); return {}; });
    if (result.sent) await db.from('call_requests').update({ emailed_at: new Date().toISOString() }).eq('id', saved.id);
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('call-request', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
