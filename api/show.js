// GET /api/show?slug=...
// A public show: anyone may see it, so it is allowed to be indexed and
// cached briefly. Nothing about the visitor is recorded.
import { send, queryParam } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';
import { loadVisitorRecord } from './_lib/viewing-data.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { status: 'error' });
  const slug = queryParam(req, 'slug');
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return send(res, 404, { status: 'not-found' });
  try {
    const record = await loadVisitorRecord(admin(), { slug }, 'show');
    return send(res, record.status === 'not-found' ? 404 : 200, record);
  } catch (err) {
    console.error('show', err.message);
    return send(res, err.status === 503 ? 503 : 500, { status: 'unavailable' });
  }
}
