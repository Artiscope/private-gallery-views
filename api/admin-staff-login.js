// POST /api/admin-staff-login  { action, staff_id, take_over? }
// For the software's admin only (the request carries their own sign-in):
//   action "create" or "reset": gives the staff member a login, or a new
//     password, and answers with a temporary password to pass on by hand.
//     It is shown once and never stored or logged; the person must choose
//     their own password the next time they sign in.
//   action "remove": takes the person off the staff. Their private views go
//     to the colleague named in take_over, or are closed if none is named.
import { randomInt } from 'node:crypto';
import { send, readJson } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Letters and numbers that are hard to mistake for one another when read out.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function temporaryPassword() {
  const pick = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${pick()}-${pick()}-${pick()}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return send(res, 401, { ok: false, reason: 'not_signed_in' });
  let body;
  try { body = await readJson(req, 2000); } catch (err) { return send(res, err.status || 400, { ok: false }); }
  const { action, staff_id: staffId } = body;
  const takeOver = body.take_over || null;
  if (!['create', 'reset', 'remove'].includes(action) || !UUID.test(staffId || '') || (takeOver && !UUID.test(takeOver))) {
    return send(res, 400, { ok: false, reason: 'check_details' });
  }

  try {
    const db = admin();
    const { data: who, error: whoError } = await db.auth.getUser(token);
    if (whoError || !who?.user) return send(res, 401, { ok: false, reason: 'not_signed_in' });
    const actor = who.user.id;
    const refused = (error) => {
      if (error.code === '42501') return send(res, 403, { ok: false, reason: 'admins_only' });
      if (['not_found', 'bad_colleague'].includes(error.message)) return send(res, 400, { ok: false, reason: error.message });
      throw error;
    };

    if (action === 'remove') {
      const { data, error } = await db.rpc('staff_remove', { p_staff: staffId, p_take_over: takeOver, p_actor: actor });
      if (error) return refused(error);
      let tidy = true;
      if (data.user_id) {
        const { error: userError } = await db.auth.admin.deleteUser(data.user_id);
        if (userError) { tidy = false; console.error('staff-login remove', userError.message); }
      }
      return send(res, 200, { ok: true, name: data.name, moved: data.moved, closed: data.closed, tidy });
    }

    const { data: details, error } = await db.rpc('staff_login_details', { p_staff: staffId, p_actor: actor });
    if (error) return refused(error);
    // An admin's own login, or a colleague's, is never changed from here.
    if (details.belongs_to_admin) return send(res, 400, { ok: false, reason: 'belongs_to_admin' });
    if (details.in_use) return send(res, 400, { ok: false, reason: 'in_use' });

    const password = temporaryPassword();
    let userId = details.user_id || details.existing_user_id;
    if (userId) {
      const { error: updateError } = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
      if (updateError) throw updateError;
    } else {
      const { data: made, error: makeError } = await db.auth.admin.createUser({ email: details.email, password, email_confirm: true });
      if (makeError) throw makeError;
      userId = made.user.id;
    }
    const { error: recordError } = await db.rpc('staff_login_record', { p_staff: staffId, p_user: userId, p_actor: actor });
    if (recordError) return refused(recordError);
    return send(res, 200, { ok: true, password });
  } catch (err) {
    console.error('admin-staff-login', err.message);
    return send(res, err.status === 503 ? 503 : 500, { ok: false, reason: 'unavailable' });
  }
}
