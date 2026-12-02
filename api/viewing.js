// GET /api/viewing?token=...
// The only way a collector's page reads a viewing. Returns just what the
// page needs, with picture links that expire after a few hours.
import { send, queryParam, isToken } from './_lib/http.js';
import { admin, BUCKET, SIGNED_URL_SECONDS, viewingStatus } from './_lib/supabase-admin.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { status: 'error' });
  const token = queryParam(req, 'token');
  if (!isToken(token)) return send(res, 404, { status: 'not-found' });

  try {
    const db = admin();
    const { data: v, error } = await db
      .from('viewings')
      .select(`id, token, collector_name, exhibition_title, note, show_prices, ends_at, closed_at, created_at,
        gallery:galleries ( id, name, logo, accent_colour, feature_wall_colour, privacy_notice_url ),
        staff:staff ( id, name, email, phone, whatsapp )`)
      .eq('token', token)
      .maybeSingle();
    if (error) throw error;

    const status = viewingStatus(v);
    if (status === 'not-found') return send(res, 404, { status });
    if (status === 'closed') {
      // Only enough to say who to contact.
      return send(res, 200, {
        status,
        gallery: { name: v.gallery.name },
        staff: { name: v.staff.name, email: v.staff.email },
        viewing: { collector_name: v.collector_name },
      });
    }

    const { data: links, error: linkError } = await db
      .from('viewing_works')
      .select(`position, is_lead, work:works ( id, title, artist, year, medium, width_cm, height_cm,
        framed, frame_colour, price, url, image_thumb, image_large, image_detail, archived )`)
      .eq('viewing_id', v.id)
      .order('position');
    if (linkError) throw linkError;

    const live = links.filter((l) => l.work && !l.work.archived);
    const paths = live.flatMap((l) => [l.work.image_thumb, l.work.image_large, l.work.image_detail]).filter(Boolean);
    const signed = new Map();
    if (paths.length) {
      const { data: urls, error: signError } = await db.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
      if (signError) throw signError;
      for (const u of urls) if (u.signedUrl) signed.set(u.path, u.signedUrl);
    }

    const works = live.map(({ work: w }) => ({
      id: w.id, title: w.title, artist: w.artist, year: w.year, medium: w.medium,
      width_cm: Number(w.width_cm), height_cm: Number(w.height_cm),
      framed: w.framed, frame_colour: w.frame_colour,
      price: v.show_prices ? w.price : null,
      url: w.url,
      images: {
        thumb: signed.get(w.image_thumb) ?? null,
        large: signed.get(w.image_large) ?? signed.get(w.image_thumb) ?? null,
        detail: signed.get(w.image_detail) ?? null,
      },
    }));

    return send(res, 200, {
      status,
      gallery: v.gallery,
      staff: v.staff,
      viewing: {
        id: v.id, collector_name: v.collector_name, exhibition_title: v.exhibition_title,
        note: v.note, show_prices: v.show_prices, ends_at: v.ends_at, closed_at: v.closed_at,
      },
      works,
      viewing_works: live.map((l) => ({ work_id: l.work.id, position: l.position, is_lead: l.is_lead })),
    });
  } catch (err) {
    console.error('viewing', err.message);
    return send(res, err.status === 503 ? 503 : 500, { status: 'unavailable' });
  }
}
