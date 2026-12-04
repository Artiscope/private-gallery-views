// Everything the salesperson's pages need from the database. Signed-in
// staff talk to Supabase directly with the public key; the security rules
// limit them to their own gallery. Loaded only on staff pages.
import { createClient } from '@supabase/supabase-js';
import { logoPath } from '../look.js';

const BUCKET = 'works';
let client = null;

export function db() {
  if (!client) {
    client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return client;
}

// ---------- Signing in ----------
export async function getSession() {
  const { data } = await db().auth.getSession();
  return data.session;
}

export async function requestSignInLink(email) {
  try {
    const res = await fetch('/api/staff-sign-in', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
    });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok && body.ok, reason: body.reason, emailOff: body.emailOff };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export async function signInWithPassword(email, password) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  return !error;
}

// A newly linked admin replaces the temporary password with their own.
// Returns true, or a short reason the page can explain.
export async function chooseOwnPassword(password) {
  const { data, error } = await db().auth.updateUser({ password });
  if (error) return /different|same/i.test(error.message) ? 'same' : (error.status === 422 ? 'weak' : 'unavailable');
  const { error: flagError } = await db().from('staff').update({ must_change_password: false }).eq('user_id', data.user.id);
  return flagError ? 'unavailable' : true;
}

export async function completeSignIn(tokenHash, type) {
  const { error } = await db().auth.verifyOtp({ token_hash: tokenHash, type: type === 'email' ? 'email' : 'magiclink' });
  return !error;
}

export async function signOut() {
  await db().auth.signOut();
}

// "Your account": a member's own name. The database lets a member change
// nothing else about themselves.
export async function saveMyName(name) {
  const session = await getSession();
  const { error } = await db().from('staff').update({ name }).eq('user_id', session?.user.id ?? '');
  if (error) throw error;
}

// "Your account": a new password, for members and the admin alike. The
// current password is checked first, so a computer left signed in cannot
// be used to change it. Returns true, or 'wrong', 'same', 'weak' or
// 'unavailable'.
export async function changeMyPassword(current, password) {
  const session = await getSession();
  const email = session?.user.email;
  if (!email) return 'unavailable';
  const check = await db().auth.signInWithPassword({ email, password: current });
  if (check.error) return check.error.status === 400 ? 'wrong' : 'unavailable';
  const { error } = await db().auth.updateUser({ password });
  if (!error) return true;
  return /different|same/i.test(error.message) ? 'same' : (error.status === 422 ? 'weak' : 'unavailable');
}

// The signed-in salesperson and their gallery, or null if not staff.
export async function getMe() {
  const session = await getSession();
  if (!session) return null;
  const { data } = await db().from('staff')
    .select('id, name, email, phone, whatsapp, must_change_password, gallery:galleries ( id, name, logo, accent_colour, feature_wall_colour, room_style, allow_own_website, website_page_url, allow_keep, allow_room_view, allow_call_request, allow_whatsapp, allow_email, allow_scale, allow_own_room )')
    .eq('user_id', session.user.id).maybeSingle();
  if (data) {
    ownPage = data.gallery?.allow_own_website && data.gallery.website_page_url ? data.gallery.website_page_url : '';
    return data;
  }
  // No company in sight: either this login is not an admin, or the company
  // is paused (a paused company's admins can read nothing).
  const { data: state } = await db().rpc('my_company_state');
  return state === 'paused' ? { paused: true } : { notStaff: true };
}

// ---------- Works library ----------
// Works come from this gallery's library. Each has `source` and
// `external_id`, ready for a later link to internal stock software.
const WORK_FIELDS = 'id, title, artist, year, medium, width_cm, height_cm, framed, frame_colour, price, url, notes, image_thumb, image_large, image_detail, source, external_id, archived, created_at';

export async function listWorks({ archived = false } = {}) {
  const { data, error } = await db().from('works').select(WORK_FIELDS).eq('archived', archived).order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(tidyWork);
}

export async function getWork(id) {
  const { data, error } = await db().from('works').select(WORK_FIELDS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? tidyWork(data) : null;
}

const tidyWork = (w) => ({ ...w, width_cm: Number(w.width_cm), height_cm: Number(w.height_cm) });

// Picture links for the staff pages, valid for an hour.
export async function thumbUrls(works) {
  const paths = works.map((w) => w.image_thumb).filter(Boolean);
  if (!paths.length) return new Map();
  const { data } = await db().storage.from(BUCKET).createSignedUrls(paths, 3600);
  return new Map((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}

/**
 * Saves a work. `fields` are the form values; `images` (optional) are the
 * prepared sizes { thumb, large, detail? } as Blobs.
 */
export async function saveWork(galleryId, id, fields, images) {
  const row = {
    title: fields.title, artist: fields.artist, year: fields.year || null, medium: fields.medium || null,
    width_cm: fields.width_cm, height_cm: fields.height_cm, framed: fields.framed,
    frame_colour: fields.framed ? fields.frame_colour : null,
    price: fields.price || null, url: fields.url || null, notes: fields.notes || null,
  };
  let workId = id;
  if (id) {
    const { error } = await db().from('works').update(row).eq('id', id);
    if (error) throw error;
  } else {
    const { data, error } = await db().from('works').insert({ ...row, gallery_id: galleryId, source: 'manual' }).select('id').single();
    if (error) throw error;
    workId = data.id;
  }
  if (images) {
    const paths = {};
    for (const size of ['thumb', 'large', 'detail']) {
      if (!images[size]) { if (size === 'detail') paths.image_detail = null; continue; }
      const path = `${galleryId}/${workId}/${size}-${Date.now()}.jpg`;
      const { error } = await db().storage.from(BUCKET).upload(path, images[size], { contentType: 'image/jpeg' });
      if (error) throw error;
      paths[`image_${size}`] = path;
    }
    const { error } = await db().from('works').update(paths).eq('id', workId);
    if (error) throw error;
  }
  return workId;
}

// ---------- Your gallery: the company's own name, logo and colours ----------
// A short-lived address for one stored picture (the logo), or '' if none.
export async function pictureUrl(path) {
  if (!path || /^https?:/.test(path)) return '';
  const { data, error } = await db().storage.from(BUCKET).createSignedUrl(path, 3600);
  return error ? '' : data.signedUrl;
}
export async function uploadLogo(galleryId, file) {
  const path = logoPath(galleryId, file);
  const { error } = await db().storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}
export async function saveMyGallery(values) {
  const { error } = await db().rpc('update_my_gallery', { p: values });
  if (error) throw error;
}
export async function removePictures(paths) {
  try { await db().storage.from(BUCKET).remove(paths); } catch (err) { console.warn('old picture not cleared', err); }
}

// How many private views these works hang in (for the warning before removing).
export async function viewsUsing(ids) {
  const { data, error } = await db().from('viewing_works').select('viewing_id').in('work_id', ids);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.viewing_id)).size;
}

// Removes works for good, and takes them out of any private views. The
// database does the removing; the pictures are then cleared from the store.
// Returns { removed, views_closed }.
export async function removeWorks(galleryId, ids) {
  const { data, error } = await db().rpc('remove_works', { p_ids: ids });
  if (error) throw error;
  try {
    const store = db().storage.from(BUCKET);
    const paths = new Set(data.paths ?? []);
    // Older pictures that were replaced sit in the same folder: clear those too.
    for (const id of data.work_ids ?? []) {
      const { data: files } = await store.list(`${galleryId}/${id}`, { limit: 100 });
      for (const f of files ?? []) paths.add(`${galleryId}/${id}/${f.name}`);
    }
    if (paths.size) await store.remove([...paths]);
  } catch (err) {
    console.warn('pictures not cleared', err);   // the works are gone either way
  }
  return data;
}

export async function setArchived(id, archived) {
  const { error } = await db().from('works').update({ archived }).eq('id', id);
  if (error) throw error;
}

// ---------- Private views ----------
export async function listViewings() {
  const { data, error } = await db().from('viewings')
    .select('id, kind, slug, token, collector_name, exhibition_title, room_style, created_at, ends_at, closed_at, staff_id, viewing_works ( count )')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((v) => ({ ...v, workCount: v.viewing_works?.[0]?.count ?? 0 }));
}

export async function getViewingForCopy(id) {
  const { data, error } = await db().from('viewings')
    .select('id, kind, token, slug, collector_name, exhibition_title, note, show_prices, room_style, ends_at, closed_at, viewing_works ( work_id, position, is_lead )')
    .eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const links = [...data.viewing_works].sort((a, b) => a.position - b.position);
  return { ...data, workIds: links.map((l) => l.work_id), leadId: links.find((l) => l.is_lead)?.work_id };
}

/** @returns {Promise<{ token: string }>} */
export async function createViewing({ kind = 'private', slug = null, collectorName, note, exhibitionTitle, workIds, leadId, showPrices, endsAt, roomStyle = null }) {
  const { data, error } = await db().rpc('create_viewing', {
    p: {
      kind, slug, collector_name: collectorName, note, exhibition_title: exhibitionTitle,
      work_ids: workIds, lead_work_id: leadId, show_prices: showPrices, ends_at: endsAt, room_style: roomStyle,
    },
  });
  if (error) throw error;
  return data[0];
}

// "Change works": new works, order and options for an open view. The link
// and the viewer's name stay. All or nothing (update_viewing in the database).
export async function updateViewing(id, { note, exhibitionTitle, workIds, leadId, showPrices, endsAt, roomStyle = null }) {
  const { error } = await db().rpc('update_viewing', {
    p_id: id,
    p: { note, exhibition_title: exhibitionTitle, work_ids: workIds, lead_work_id: leadId, show_prices: showPrices, ends_at: endsAt, room_style: roomStyle },
  });
  if (error) throw error;
}

export async function closeViewing(id) {
  const { error } = await db().from('viewings').update({ closed_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// A private view's link. Where the company shows private views on a page of
// its own website, the link points at that page with the code after a #;
// the direct link always works too.
let ownPage = '';
export const hasOwnPage = () => !!ownPage;
export const directLink = (token) => `${location.origin}/view/${token}`;
export const viewingLink = (token) => (ownPage ? `${ownPage}#${token}` : directLink(token));
export const privateEmbedCode = () => `<div data-private-view></div>\n<script src="${location.origin}/embed.js" async></script>`;
export const showLink = (slug) => `${location.origin}/show/${slug}`;
// The two lines a gallery pastes into its Shopify theme.
export const embedCode = (slug) => `<div data-gallery-show="${slug}"></div>\n<script src="${location.origin}/embed.js" async></script>`;

// ---------- Activity ----------
// When each of the gallery's viewings was opened (for My viewings).
export async function listOpenings() {
  const { data, error } = await db().from('events').select('viewing_id, created_at').eq('type', 'opened').order('created_at');
  if (error) throw error;
  const map = new Map();
  for (const e of data) {
    const m = map.get(e.viewing_id) || { first: e.created_at, last: e.created_at, count: 0 };
    m.last = e.created_at;
    m.count++;
    map.set(e.viewing_id, m);
  }
  return map;
}

// What needs the salesperson's reply: shortlists sent and calls asked for,
// newest first, per viewing. Row security limits it to their gallery.
export async function listNeeds() {
  const [{ data: lists, error: le }, { data: calls, error: ce }] = await Promise.all([
    db().from('events').select('viewing_id, created_at, work_id').eq('type', 'shortlist_sent').order('created_at', { ascending: false }),
    db().from('call_requests').select('viewing_id, preferred_time, created_at').order('created_at', { ascending: false }),
  ]);
  if (le || ce) throw le || ce;
  const map = new Map();
  for (const e of lists) if (!map.has(e.viewing_id)) map.set(e.viewing_id, { kind: 'shortlist', at: e.created_at });
  for (const c of calls) {
    const had = map.get(c.viewing_id);
    if (!had || had.at < c.created_at) map.set(c.viewing_id, { kind: 'call', time: c.preferred_time, at: c.created_at });
  }
  return map;
}

// Everything recorded for one viewing, for the activity screen.
export async function getActivity(id) {
  const [{ data: v, error: ve }, { data: events, error: ee }, { data: calls, error: ce }] = await Promise.all([
    db().from('viewings').select(`id, token, collector_name, exhibition_title, created_at, ends_at, closed_at, staff_id,
      viewing_works ( position, is_lead, work:works ( id, title, artist, image_thumb ) )`).eq('id', id).maybeSingle(),
    db().from('events').select('type, work_id, seconds, created_at').eq('viewing_id', id).order('created_at'),
    db().from('call_requests').select('phone, preferred_time, work_id, created_at').eq('viewing_id', id).order('created_at'),
  ]);
  if (ve || ee || ce) throw ve || ee || ce;
  if (!v) return null;
  const works = [...v.viewing_works].sort((a, b) => a.position - b.position).map((l) => ({ ...l.work, position: l.position, isLead: l.is_lead }));
  return { viewing: v, works, events, calls };
}
