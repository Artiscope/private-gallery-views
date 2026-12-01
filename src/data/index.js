// The only door the rest of the site uses to reach viewing data.
// Screens and the 3D viewer call `loadViewing(token)` and get back a tidy,
// ready-to-use object. Where the data comes from is hidden in here.
import { fetchViewingRecord } from './json-source.js';

/**
 * @returns {Promise<
 *   { status: 'open', gallery, staff, viewing, works } |
 *   { status: 'closed', gallery, staff, viewing } |
 *   { status: 'not-found' } |
 *   { status: 'unavailable' }
 * >}
 */
export async function loadViewing(token) {
  let record;
  try {
    record = await fetchViewingRecord(token);
  } catch {
    return { status: 'unavailable' };
  }
  if (!record) return { status: 'not-found' };

  const { gallery, staff } = record;
  const viewing = { ...record.viewing, token }; // the address the visitor used
  const ended = viewing.closed_at
    || (viewing.ends_at && new Date(viewing.ends_at) < new Date());
  if (ended) return { status: 'closed', gallery, staff, viewing };

  const byId = new Map(record.works.map((w) => [w.id, w]));
  const works = [...record.viewing_works]
    .sort((a, b) => a.position - b.position)
    .map((link) => ({ ...byId.get(link.work_id), position: link.position, isLead: link.is_lead }))
    .filter((w) => w.id && !w.archived);

  return { status: 'open', gallery, staff, viewing, works };
}

// Small helpers so every screen words things the same way.
export const formatSize = (w) => `${w.width_cm} x ${w.height_cm} cm`;
export const formatFramed = (w) => (w.framed ? 'Framed' : 'Unframed');
export const formatDate = (iso) => new Date(iso).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric',
});

// ---- Shortlist and call requests ----
// Stage 4: kept on the visitor's device. Stage 6 sends call requests to the
// server (which emails the salesperson); the screens will not need to change.
import { readShortlist, writeShortlist, storeCallRequest } from './local-store.js';

const shortlistListeners = new Set();

export const getShortlist = (token) => readShortlist(token);

export function onShortlistChange(fn) {
  shortlistListeners.add(fn);
  return () => shortlistListeners.delete(fn);
}

export function setKept(token, workId, kept) {
  const ids = readShortlist(token).filter((id) => id !== workId);
  if (kept) ids.push(workId);
  writeShortlist(token, ids);
  shortlistListeners.forEach((fn) => fn(ids));
  return ids;
}

/** @returns {Promise<{ ok: boolean }>} */
export async function saveCallRequest(token, { workId, phone, preferredTime }) {
  storeCallRequest(token, { work_id: workId ?? null, phone, preferred_time: preferredTime });
  return { ok: true };
}
