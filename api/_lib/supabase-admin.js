// Server-side database access with the secret key. This file must only ever
// run on the server; the secret key comes from an environment variable.
import { createClient } from '@supabase/supabase-js';

let client = null;

export function admin() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw Object.assign(new Error('Server is not configured'), { status: 503 });
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export const BUCKET = 'works';
export const SIGNED_URL_SECONDS = 6 * 60 * 60; // picture links last six hours

// Open, closed or unknown, for a viewing row.
export function viewingStatus(v) {
  if (!v) return 'not-found';
  if (v.closed_at || new Date(v.ends_at) <= new Date()) return 'closed';
  return 'open';
}

// An open viewing by link code, with who sent it, for the activity and
// contact functions. Returns null if not found or closed.
export async function openViewingByToken(db, token) {
  const { data: v, error } = await db.from('viewings')
    .select('id, source, external_id, collector_name, ends_at, closed_at, first_open_emailed_at, staff:staff ( name, email ), gallery:galleries ( name, state, allow_keep, allow_call_request, allow_own_room )')
    .eq('token', token).eq('kind', 'private').maybeSingle();
  if (error) throw error;
  // A paused company's links are closed to everything, activity included.
  return viewingStatus(v) === 'open' && v.gallery.state !== 'paused' ? v : null;
}

export async function workInViewing(db, viewingId, workId) {
  const { data } = await db.from('viewing_works')
    .select('work:works ( id, title, artist )').eq('viewing_id', viewingId).eq('work_id', workId).maybeSingle();
  return data?.work ?? null;
}

// Stops floods: how many rows of this kind arrived for a viewing in the last hour.
export async function countLastHour(db, table, viewingId, extra = (q) => q) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await extra(db.from(table).select('id', { count: 'exact', head: true })
    .eq('viewing_id', viewingId).gte('created_at', since));
  return count ?? 0;
}
