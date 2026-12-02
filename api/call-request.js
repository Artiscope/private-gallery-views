// POST /api/call-request  { token, workId?, phone, preferredTime }
// Saves a collector's request for a call. Emailing the salesperson is
// switched on in stage 7, once an email service is chosen.
import { send, readJson, isToken } from './_lib/http.js';
import { admin, viewingStatus } from './_lib/supabase-admin.js';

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
    const { data: v, error } = await db.from('viewings').select('id, ends_at, closed_at').eq('token', token).maybeSingle();
    if (error) throw error;
    if (viewingStatus(v) !== 'open') return send(res, 404, { ok: false, reason: 'closed' });

    if (workId) {
      const { data: link } = await db.from('viewing_works').select('work_id').eq('viewing_id', v.id).eq('work_id', workId).maybeSingle();
      if (!link) return send(res, 400, { ok: false, reason: 'check-details' });
    }

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from('call_requests').select('id', { count: 'exact', head: true }).eq('viewing_id', v.id).gte('created_at', since);
    if ((count ?? 0) >= MAX_PER_HOUR) return send(res, 429, { ok: false, reason: 'busy' });

    const { error: insertError } = await db.from('call_requests').insert({
      viewing_id: v.id, work_id: workId, phone: cleanPhone, preferred_time: preferredTime,
    });
    if (insertError) throw insertError;
    // Stage 7: email the salesperson here when EMAIL_PROVIDER is set.
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('call-request', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
