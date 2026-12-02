// GET /api/viewing?token=...
// The only way a collector's page reads a private view. Returns just what
// the page needs, with picture links that expire after a few hours.
import { send, queryParam, isToken } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';
import { loadVisitorRecord } from './_lib/viewing-data.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { status: 'error' });
  const token = queryParam(req, 'token');
  if (!isToken(token)) return send(res, 404, { status: 'not-found' });
  try {
    const record = await loadVisitorRecord(admin(), { token }, 'private');
    return send(res, record.status === 'not-found' ? 404 : 200, record);
  } catch (err) {
    console.error('viewing', err.message);
    return send(res, err.status === 503 ? 503 : 500, { status: 'unavailable' });
  }
}
