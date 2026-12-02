// Reads a real viewing through our server function (stage 6 onwards).
// The page never talks to the database itself.
export async function fetchViewing(token) {
  let res;
  try {
    res = await fetch(`/api/viewing?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  } catch {
    return { status: 'unavailable' };
  }
  if (res.status === 404) return { status: 'not-found' };
  if (!res.ok) return { status: 'unavailable' };
  try {
    return await res.json();
  } catch {
    return { status: 'unavailable' };
  }
}

export async function fetchShow(slug) {
  let res;
  try {
    res = await fetch(`/api/show?slug=${encodeURIComponent(slug)}`);
  } catch {
    return { status: 'unavailable' };
  }
  if (res.status === 404) return { status: 'not-found' };
  if (!res.ok) return { status: 'unavailable' };
  try { return await res.json(); } catch { return { status: 'unavailable' }; }
}

export async function postCallRequest(token, { workId, phone, preferredTime }) {
  try {
    const res = await fetch('/api/call-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, workId: workId ?? null, phone, preferredTime }),
    });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok && body.ok === true, reason: body.reason };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
