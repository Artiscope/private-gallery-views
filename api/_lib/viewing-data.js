// Builds what a visitor's page needs for one viewing or public show: only
// the fields the page shows, with picture links that expire.
import { BUCKET, SIGNED_URL_SECONDS, viewingStatus } from './supabase-admin.js';

const FIELDS = `id, kind, token, slug, collector_name, exhibition_title, note, show_prices, room_style, ends_at, closed_at, created_at,
  gallery:galleries ( id, name, logo, accent_colour, feature_wall_colour, room_style, privacy_notice_url, enquiry_email, enquiry_whatsapp,
    state, allow_keep, allow_room_view, allow_call_request, allow_whatsapp, allow_email, allow_scale, allow_own_room, allow_own_website, website_page_url ),
  staff:staff ( id, name, email, phone, whatsapp )`;

// The one website that may show this company's private views in a frame:
// the origin of the page the company named, and only while the admin has
// the feature switched on. Public shows are not limited this way.
export function embedOrigin(gallery, kind) {
  if (kind !== 'private' || gallery.allow_own_website !== true || !gallery.website_page_url) return null;
  try {
    const url = new URL(gallery.website_page_url);
    return url.protocol === 'https:' ? url.origin : null;
  } catch { return null; }
}

// Which room a view opens in: its own choice, or else its company's.
export const roomFor = (own, company) => (['classic', 'modern'].includes(own) ? own : company === 'modern' ? 'modern' : 'classic');

// What the viewer may do, from the company's switches on the owner page.
// Public shows are not changed by the switches yet: they keep what they
// have always offered (keep, living room, scale, email and WhatsApp).
export function featuresFor(gallery, kind) {
  if (kind === 'show') return { keep: true, room: true, call: false, whatsapp: true, email: true, scale: true, ownRoom: false };
  return {
    keep: gallery.allow_keep !== false, room: gallery.allow_room_view !== false,
    call: gallery.allow_call_request === true, whatsapp: gallery.allow_whatsapp === true,
    email: gallery.allow_email === true, scale: gallery.allow_scale === true,
    ownRoom: gallery.allow_own_room === true,
  };
}

/** where: { token } or { slug }; kind: 'private' | 'show' */
export async function loadVisitorRecord(db, where, kind) {
  let q = db.from('viewings').select(FIELDS).eq('kind', kind);
  q = where.token ? q.eq('token', where.token) : q.eq('slug', where.slug);
  const { data: v, error } = await q.maybeSingle();
  if (error) throw error;

  // In a public show, enquiries go to the gallery, not to one salesperson.
  const contact = (row) => (kind === 'show'
    ? { name: row.gallery.name, email: row.gallery.enquiry_email, whatsapp: row.gallery.enquiry_whatsapp, phone: null }
    : row.staff);

  let status = viewingStatus(v);
  if (status === 'not-found') return { status };
  // A paused company's links show the same polite closed page.
  if (v.gallery.state === 'paused') status = 'closed';
  if (status === 'closed') {
    const c = contact(v);
    return { status, gallery: { name: v.gallery.name, embed_origin: embedOrigin(v.gallery, kind) }, staff: { name: c.name, email: c.email }, viewing: { kind, collector_name: v.collector_name, exhibition_title: v.exhibition_title } };
  }

  const { data: links, error: linkError } = await db.from('viewing_works')
    .select(`position, is_lead, work:works ( id, title, artist, year, medium, width_cm, height_cm,
      framed, frame_colour, price, url, image_thumb, image_large, image_detail, archived )`)
    .eq('viewing_id', v.id).order('position');
  if (linkError) throw linkError;

  const live = links.filter((l) => l.work && !l.work.archived);
  return shapeRecord(db, v, live, kind, status, contact(v));
}

// FIELDS for a company and a member, for building a preview (preview.js).
export const GALLERY_FIELDS = FIELDS.match(/gallery:galleries \(([^)]*)\)/)[1].trim();
export const STAFF_FIELDS = 'id, name, email, phone, whatsapp';

// What a visitor's page is given for one open view. `v` is the view with
// its gallery; `live` its works in order ({ position, is_lead, work }).
// Shared by real links and by a member's preview, so the two never differ.
export async function shapeRecord(db, v, live, kind, status, staff) {
  const paths = live.flatMap((l) => [l.work.image_thumb, l.work.image_large, l.work.image_detail]).filter(Boolean);
  // The company's logo, when it is a picture in its own folder of the store.
  const logoPath = typeof v.gallery.logo === 'string' && v.gallery.logo.startsWith(`${v.gallery.id}/_brand/`) ? v.gallery.logo : null;
  if (logoPath) paths.push(logoPath);
  const signed = new Map();
  if (paths.length) {
    const { data: urls, error: signError } = await db.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    if (signError) throw signError;
    for (const u of urls) if (u.signedUrl) signed.set(u.path, u.signedUrl);
  }

  const { gallery } = v;
  return {
    status,
    gallery: {
      id: gallery.id, name: gallery.name, logo: (logoPath && signed.get(logoPath)) || null, accent_colour: gallery.accent_colour,
      feature_wall_colour: gallery.feature_wall_colour, privacy_notice_url: gallery.privacy_notice_url,
      room_style: gallery.room_style === 'modern' ? 'modern' : 'classic',
      features: featuresFor(gallery, kind),
      embed_origin: embedOrigin(gallery, kind),
    },
    staff,
    viewing: {
      id: v.id, kind, slug: v.slug, collector_name: v.collector_name, exhibition_title: v.exhibition_title,
      note: v.note, show_prices: v.show_prices, ends_at: v.ends_at, closed_at: v.closed_at,
      // The room picked for this view; if none was picked, the company's own.
      room_style: roomFor(v.room_style, gallery.room_style),
    },
    works: live.map(({ work: w }) => ({
      id: w.id, title: w.title, artist: w.artist, year: w.year, medium: w.medium,
      width_cm: Number(w.width_cm), height_cm: Number(w.height_cm),
      framed: w.framed, frame_colour: w.frame_colour,
      price: v.show_prices ? w.price : null, url: w.url,
      images: {
        thumb: signed.get(w.image_thumb) ?? null,
        large: signed.get(w.image_large) ?? signed.get(w.image_thumb) ?? null,
        detail: signed.get(w.image_detail) ?? null,
      },
    })),
    viewing_works: live.map((l) => ({ work_id: l.work.id, position: l.position, is_lead: l.is_lead })),
  };
}
