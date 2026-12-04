// Reads a real viewing through our server function (stage 6 onwards).
// The page never talks to the database itself.
// A member's preview of a private view not yet created: the draft the
// create page left on this device, sent with the member's own sign-in.
export const PREVIEW_DRAFT_KEY = 'private-view-preview';
export async function fetchPreview() {
  let draft = null;
  let access = '';
  try {
    draft = JSON.parse(localStorage.getItem(PREVIEW_DRAFT_KEY) || 'null');
    const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
    access = key ? JSON.parse(localStorage.getItem(key))?.access_token ?? '' : '';
  } catch { /* nothing to preview */ }
  if (!draft || !access) return { status: 'not-found' };
  let res;
  try {
    res = await fetch('/api/preview', {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
      body: JSON.stringify(draft),
    });
  } catch {
    return { status: 'unavailable' };
  }
  if (!res.ok) return { status: res.status >= 500 ? 'unavailable' : 'not-found' };
  try { return await res.json(); } catch { return { status: 'unavailable' }; }
}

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
