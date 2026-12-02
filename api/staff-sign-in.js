// POST /api/staff-sign-in  { email }
// Sends a salesperson a one-time sign-in link, by our own email service, so
// the message can carry the gallery's look and words. Always gives the same
// answer whether or not the address is a salesperson's, so nobody can use
// it to find out who works here.
//
// With no email service switched on, the live site creates no link and
// sends nothing; on this computer the email is saved as a preview.
import { send, readJson } from './_lib/http.js';
import { admin } from './_lib/supabase-admin.js';
import { sendEmail } from './_lib/email.js';
import { signInEmail } from './_lib/email-templates.js';

const SAME_ANSWER = { ok: true };

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  let body;
  try { body = await readJson(req, 2000); } catch (err) { return send(res, err.status || 400, { ok: false }); }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return send(res, 400, { ok: false, reason: 'check-email' });
  }

  const emailOff = !process.env.EMAIL_PROVIDER && process.env.LOCAL_DEV !== '1';
  if (emailOff) {
    // No email service yet on the live site: answer as normal, send nothing.
    return send(res, 200, { ...SAME_ANSWER, emailOff: true });
  }

  try {
    const db = admin();
    const { data: staff } = await db.from('staff').select('id, user_id, name, gallery:galleries ( name )').ilike('email', email).maybeSingle();
    if (staff?.user_id) {
      const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
      if (error) throw error;
      const origin = process.env.SITE_URL || `https://${req.headers.host}`; // SITE_URL is set for the live site
      const link = `${origin}/staff/sign-in?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=magiclink`;
      const mail = signInEmail({ galleryName: staff.gallery.name, staffName: staff.name, link });
      await sendEmail({ to: email, ...mail });
    }
    return send(res, 200, SAME_ANSWER);
  } catch (err) {
    console.error('staff-sign-in', err.message);
    return send(res, 500, { ok: false, reason: 'unavailable' });
  }
}
