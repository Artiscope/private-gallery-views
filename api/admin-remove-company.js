// POST /api/admin-remove-company  { company_id, name }
// Removes a whole company for good: its works and pictures, private views,
// activity, staff and their logins. Only the software's admin can do this.
// The request must carry the admin's own sign-in (Authorization header);
// the database checks they are on the owner list, that the company is
// paused, not protected, and that its name was typed correctly.
import { send, readJson } from './_lib/http.js';
import { admin, BUCKET } from './_lib/supabase-admin.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REASONS = new Set(['not_found', 'protected', 'not_paused', 'name_mismatch']);

// Every picture kept under the company's folder (<company>/<work>/<file>).
async function removePictures(db, galleryId) {
  const store = db.storage.from(BUCKET);
  const { data: folders, error } = await store.list(galleryId, { limit: 1000 });
  if (error) throw error;
  for (const folder of folders ?? []) {
    const { data: files, error: listError } = await store.list(`${galleryId}/${folder.name}`, { limit: 1000 });
    if (listError) throw listError;
    const paths = (files ?? []).map((f) => `${galleryId}/${folder.name}/${f.name}`);
    if (!paths.length) continue;
    const { error: removeError } = await store.remove(paths);
    if (removeError) throw removeError;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return send(res, 401, { ok: false, reason: 'not_signed_in' });
  let body;
  try { body = await readJson(req, 2000); } catch (err) { return send(res, err.status || 400, { ok: false }); }
  const companyId = typeof body.company_id === 'string' ? body.company_id : '';
  const name = typeof body.name === 'string' ? body.name.slice(0, 300) : '';
  if (!UUID.test(companyId) || !name.trim()) return send(res, 400, { ok: false, reason: 'check_details' });

  try {
    const db = admin();
    const { data: who, error: whoError } = await db.auth.getUser(token);
    if (whoError || !who?.user) return send(res, 401, { ok: false, reason: 'not_signed_in' });

    const { data, error } = await db.rpc('remove_company_data', { p_company: companyId, p_name: name, p_actor: who.user.id });
    if (error) {
      if (error.code === '42501') return send(res, 403, { ok: false, reason: 'admins_only' });
      if (REASONS.has(error.message)) return send(res, error.message === 'not_found' ? 404 : 400, { ok: false, reason: error.message });
      throw error;
    }

    // The company is gone. Clearing its pictures and logins comes after; if
    // either fails the removal still stands, and the leftovers are reported.
    let tidy = true;
    try { await removePictures(db, data.gallery_id); } catch (err) { tidy = false; console.error('remove-company pictures', err.message); }
    for (const userId of data.user_ids ?? []) {
      const { error: userError } = await db.auth.admin.deleteUser(userId);
      if (userError) { tidy = false; console.error('remove-company login', userError.message); }
    }
    return send(res, 200, { ok: true, name: data.name, tidy });
  } catch (err) {
    console.error('admin-remove-company', err.message);
    return send(res, err.status === 503 ? 503 : 500, { ok: false, reason: 'unavailable' });
  }
}
