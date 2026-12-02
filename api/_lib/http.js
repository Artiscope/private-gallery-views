// Small helpers so the server functions work the same on Vercel and in our
// local development server, without relying on either one's extras.
export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.end(JSON.stringify(body));
}

export function queryParam(req, name) {
  const url = new URL(req.url, 'http://localhost');
  return url.searchParams.get(name);
}

export async function readJson(req, limit = 10_000) {
  if (req.body && typeof req.body === 'object') return req.body; // Vercel parsed it already
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { throw Object.assign(new Error('Bad JSON'), { status: 400 }); } }
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw Object.assign(new Error('Too large'), { status: 413 });
  }
  try { return JSON.parse(raw || '{}'); } catch { throw Object.assign(new Error('Bad JSON'), { status: 400 }); }
}

export const isToken = (t) => typeof t === 'string' && /^[A-Za-z0-9]{22,64}$/.test(t);
