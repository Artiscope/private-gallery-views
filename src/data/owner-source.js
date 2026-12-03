// Everything the owner page needs from the database. The owner signs in
// with an email and password and talks to Supabase with the public key;
// the security rules let only a login on the owner list through. Loaded
// only on /owner pages.
import { db, getSession, signOut } from './staff-source.js';

export { getSession, signOut };

const COMPANY_FIELDS = 'id, name, logo, accent_colour, feature_wall_colour, privacy_notice_url, external_id, state, works_source, works_source_address, allow_keep, allow_room_view, allow_call_request, allow_whatsapp, allow_email, allow_scale';

export async function signIn(email, password) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  return !error;
}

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
  const { data, error } = await db().from('staff').select('id, name, email, phone, user_id').eq('gallery_id', companyId).order('name');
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

// Joins an admin to the login the owner has made for their email address.
// Returns 'linked', 'no-login' (none made yet) or 'in-use'.
export async function linkLogin(adminId) {
  const { data, error } = await db().rpc('admin_link_login', { p_staff: adminId });
  if (error) throw error;
  return data;
}

// Each admin signs in by email, so one address can belong to one admin only.
export async function addAdmin(companyId, { name, email, phone }) {
  const taken = await db().from('staff').select('id').ilike('email', email.replace(/[\\%_]/g, '\\$&')).limit(1);
  if (taken.error) throw taken.error;
  if (taken.data.length) return { problem: 'email-taken' };
  const { error } = await db().from('staff').insert({ gallery_id: companyId, name, email, phone: phone || null });
  if (error) throw error;
  return { ok: true };
}
