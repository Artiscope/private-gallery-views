// Adds a salesperson to a gallery. They sign in with an emailed link; no
// password is ever created.  Usage (all on one line):
//   npm run add-staff -- --gallery "Gallery name" --name "Their name"
//     --email "them@gallery.com" [--phone "+44..."] [--whatsapp "+44..."]
import { createClient } from '@supabase/supabase-js';
import { parseArgs } from 'node:util';
import { loadEnv, requireSecret } from './_env.mjs';

const { values: a } = parseArgs({ options: {
  gallery: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' },
  phone: { type: 'string' }, whatsapp: { type: 'string' },
} });
if (!a.gallery || !a.name || !a.email) { console.error('Please give --gallery, --name and --email.'); process.exit(1); }
const env = loadEnv();
requireSecret(env);
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const { data: g } = await db.from('galleries').select('id, name').eq('name', a.gallery).maybeSingle();
if (!g) { console.error(`No gallery called "${a.gallery}". Check the spelling, or add it first.`); process.exit(1); }
const email = a.email.trim().toLowerCase();
const { data: user, error: ue } = await db.auth.admin.createUser({ email, email_confirm: true });
if (ue) { console.error(`Could not create the sign-in account: ${ue.message}`); process.exit(1); }
const { error } = await db.from('staff').insert({
  gallery_id: g.id, user_id: user.user.id, name: a.name, email, phone: a.phone ?? null, whatsapp: a.whatsapp ?? null,
});
if (error) { console.error(`Could not add the salesperson: ${error.message}`); process.exit(1); }
console.log(`Added ${a.name} to ${g.name}. They can sign in at /staff with ${email}.`);
