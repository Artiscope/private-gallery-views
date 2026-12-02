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
