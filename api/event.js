// POST /api/event  { token, type, workId?, seconds? }
// Records one piece of activity from a collector's visit. Only the types
// listed in the brief, only for open links, only for works in that viewing.
// No location, device details or cookies are ever recorded.
import { send, readJson, isToken } from './_lib/http.js';
import { admin, openViewingByToken, workInViewing, countLastHour } from './_lib/supabase-admin.js';
import { sendEmail } from './_lib/email.js';
import { openedEmail } from './_lib/email-templates.js';
import { notifyArtcms } from './_lib/artcms.js';

const TYPES = new Set(['opened', 'stood_at', 'looked_closer', 'kept', 'contact_email', 'contact_whatsapp', 'own_room']);
const NEEDS_WORK = new Set(['stood_at', 'looked_closer', 'kept', 'own_room']);
const MAX_PER_HOUR = 400;

async function workExternal(db, workId) {
  const { data } = await db.from('works').select('external_id, title').eq('id', workId).maybeSingle();
  return data;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  let body;
  try { body = await readJson(req, 2000); } catch (err) { return send(res, err.status || 400, { ok: false }); }
  const { token, type, workId = null } = body;
  const seconds = body.seconds == null ? null : Math.round(Number(body.seconds));
  if (!isToken(token) || !TYPES.has(type)) return send(res, 400, { ok: false });
  if (NEEDS_WORK.has(type) && !workId) return send(res, 400, { ok: false });
  if (type === 'stood_at' && !(seconds >= 1 && seconds <= 3600)) return send(res, 400, { ok: false });
  if (type !== 'stood_at' && seconds != null) return send(res, 400, { ok: false });

  try {
    const db = admin();
    const v = await openViewingByToken(db, token);
    if (!v) return send(res, 404, { ok: false });
    if (type === 'kept' && v.gallery.allow_keep === false) return send(res, 403, { ok: false });
    if (type === 'own_room' && v.gallery.allow_own_room !== true) return send(res, 403, { ok: false });
    if (workId && !(await workInViewing(db, v.id, workId))) return send(res, 400, { ok: false });
    if ((await countLastHour(db, 'events', v.id)) >= MAX_PER_HOUR) return send(res, 429, { ok: false });

    const { error } = await db.from('events').insert({ viewing_id: v.id, work_id: workId, type, seconds });
    if (error) throw error;

    // Views made in ArtCMS: ArtCMS does the telling. It hears of every piece
    // of activity, with the first opening marked, and notifies its salesperson.
    if (v.source === 'artcms') {
      let firstOpen = false;
      if (type === 'opened' && !v.first_open_emailed_at) {
        const { data: claimed } = await db.from('viewings').update({ first_open_emailed_at: new Date().toISOString() })
          .eq('id', v.id).is('first_open_emailed_at', null).select('id');
        firstOpen = Boolean(claimed?.length);
      }
      const work = workId ? await workExternal(db, workId) : null;
      await notifyArtcms(v, { type, first_open: type === 'opened' ? firstOpen : undefined, seconds: seconds ?? undefined, work_id: work?.external_id, work_title: work?.title });
      return send(res, 200, { ok: true });
    }

    // The first time a link is opened, tell the salesperson, once only.
    if (type === 'opened' && !v.first_open_emailed_at) {
      const { data: claimed } = await db.from('viewings').update({ first_open_emailed_at: new Date().toISOString() })
        .eq('id', v.id).is('first_open_emailed_at', null).select('id');
      if (claimed?.length) {
        const mail = openedEmail({ galleryName: v.gallery.name, staffName: v.staff.name, collector: v.collector_name, viewingId: v.id });
        const result = await sendEmail({ to: v.staff.email, ...mail }).catch((e) => { console.error('opened email', e.message); return {}; });
        // Not sent (no email service yet, or it failed): un-mark it, so the
        // email still goes once the service is switched on.
        if (!result.sent && !result.preview) {
          await db.from('viewings').update({ first_open_emailed_at: null }).eq('id', v.id);
        }
      }
    }
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('event', err.message);
    return send(res, 500, { ok: false });
  }
}
