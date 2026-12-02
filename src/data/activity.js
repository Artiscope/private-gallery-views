// Records what a collector does in their private view, through our server
// function. Only the kinds of activity listed in the brief. Nothing is
// recorded for the demo, or when a signed-in salesperson previews a link on
// their own device.
import { isLocalOnly } from './index.js';

function staffSignedInHere() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
  } catch {
    return false;
  }
}

const shouldRecord = (token) => token && !isLocalOnly(token) && !staffSignedInHere();

export function record(token, type, { workId = null, seconds = null } = {}) {
  if (!shouldRecord(token)) return;
  const body = JSON.stringify({ token, type, workId, seconds });
  // sendBeacon survives the page closing; fetch with keepalive as a fallback.
  try {
    if (navigator.sendBeacon?.('/api/event', new Blob([body], { type: 'application/json' }))) return;
  } catch { /* fall through */ }
  fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

// Once per visit (a fresh tab or a return later counts as a new visit).
export function recordOpened(token) {
  if (!shouldRecord(token)) return;
  const key = `private-view:${token}:opened`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch { /* storage off: may count twice, harmless */ }
  record(token, 'opened');
}

// Times how long the visitor stands at each work. Short glances (under
// three seconds) are not counted; long absences are capped.
export function createStandTimer(token) {
  let current = null; // { workId, since }
  const flush = () => {
    if (!current) return;
    const seconds = Math.min(1800, Math.round((performance.now() - current.since) / 1000));
    if (seconds >= 3) record(token, 'stood_at', { workId: current.workId, seconds });
    current = null;
  };
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);
  return {
    standAt(workId) {
      if (current?.workId === workId) return;
      flush();
      if (workId) current = { workId, since: performance.now() };
    },
    stop: flush,
    dispose() { flush(); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); },
  };
}

/** @returns {Promise<{ ok: boolean, reason?: string }>} */
export async function sendShortlist(token, workIds) {
  try {
    const res = await fetch('/api/shortlist', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, workIds }),
    });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok && body.ok === true, reason: body.reason };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
