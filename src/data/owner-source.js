// Everything the owner page needs from the database. The owner signs in
// with an email and password and talks to Supabase with the public key;
// the security rules let only a login on the owner list through. Loaded
// only on /owner pages.
import { db, getSession, signOut, pictureUrl, removePictures } from './staff-source.js';
import { logoPath } from '../look.js';

export { getSession, signOut, pictureUrl, removePictures };

// The admin may place a logo in any company's folder.
export async function uploadLogo(companyId, file) {
  const path = logoPath(companyId, file);
  const { error } = await db().storage.from('works').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

const COMPANY_FIELDS = 'id, name, logo, accent_colour, feature_wall_colour, privacy_notice_url, external_id, state, protected, works_source, works_source_address, allow_keep, allow_room_view, allow_call_request, allow_whatsapp, allow_email, allow_scale, allow_own_room, allow_own_website, website_page_url, room_style';

// Every company with its counts, or { notOwner: true } for anyone who is
// signed in but not on the owner list.
export async function listCompanies() {
  const { data, error } = await db().rpc('admin_company_list');
  if (error) {
    if (error.code === '42501') return { notOwner: true };
    throw error;
  }
  return { companies: data ?? [] };
}

export async function getCompany(id) {
  const [company, admins] = await Promise.all([
    db().from('galleries').select(COMPANY_FIELDS).eq('id', id).maybeSingle(),
    listAdmins(id),
  ]);
  if (company.error) throw company.error;
  return company.data ? { company: company.data, admins } : null;
}

export async function listAdmins(companyId) {
  const { data, error } = await db().from('staff').select('id, name, email, phone, user_id').eq('gallery_id', companyId).is('stopped_at', null).order('name');
  if (error) throw error;
  return data ?? [];
}

// Adds a company (no id) or saves changes to one. Returns { id } or
// { problem } when the ArtCMS ID already belongs to another company.
export async function saveCompany(id, values) {
  const query = id
    ? db().from('galleries').update(values).eq('id', id).select('id').maybeSingle()
    : db().from('galleries').insert(values).select('id').single();
  const { data, error } = await query;
  if (error?.code === '23505') return { problem: 'artcms-id-taken' };
  if (error) throw error;
  if (!data) throw new Error('not saved');
  return { id: data.id };
}

// What removing a company would delete: { works, views, staff }.
export async function removalSummary(companyId) {
  const { data, error } = await db().rpc('admin_company_removal_summary', { p_company: companyId });
  if (error) throw error;
  return data;
}

// Removes a company for good. The server does it, after checking this is an
// admin, the company is paused and the name matches. Returns { ok, reason }.
export async function removeCompany(companyId, name) {
  const session = await getSession();
  const res = await fetch('/api/admin-remove-company', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: JSON.stringify({ company_id: companyId, name }),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok && body.ok === true, reason: body.reason, tidy: body.tidy };
}

// Each staff member signs in by email, so one address can belong to one
// current person only. Gives back the new person's id.
export async function addAdmin(companyId, { name, email, phone }) {
  const taken = await db().from('staff').select('id').ilike('email', email.replace(/[\\%_]/g, '\\$&')).is('stopped_at', null).limit(1);
  if (taken.error) throw taken.error;
  if (taken.data.length) return { problem: 'email-taken' };
  const { data, error } = await db().from('staff').insert({ gallery_id: companyId, name, email, phone: phone || null }).select('id').single();
  if (error) throw error;
  return { ok: true, id: data.id };
}

// Creating a login, resetting a password, or taking a person off the staff:
// all done by the server, which checks this is an admin. `action` is
// 'create', 'reset', 'remove' or 'details' (with { name, email, phone }).
// Returns { ok, reason, password, ... }.
export async function staffLogin(action, staffId, takeOver = null, details = null) {
  const session = await getSession();
  const res = await fetch('/api/admin-staff-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
    body: JSON.stringify({ action, staff_id: staffId, take_over: takeOver, ...(details ?? {}) }),
  });
  const body = await res.json().catch(() => ({}));
  return { ...body, ok: res.ok && body.ok === true };
}
