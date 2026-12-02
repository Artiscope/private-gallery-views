// Adds a gallery.  Usage (all on one line):
//   npm run add-gallery -- --name "Gallery name" --enquiries "hello@gallery.com"
//     [--whatsapp "+44..."] [--privacy "https://gallery.com/privacy"] [--wall "#3a1f2b"]
import { createClient } from '@supabase/supabase-js';
import { parseArgs } from 'node:util';
import { loadEnv, requireSecret } from './_env.mjs';

const { values: a } = parseArgs({ options: {
  name: { type: 'string' }, enquiries: { type: 'string' }, whatsapp: { type: 'string' },
  privacy: { type: 'string' }, wall: { type: 'string' },
} });
if (!a.name) { console.error('Please give the gallery name: --name "Gallery name"'); process.exit(1); }
const env = loadEnv();
requireSecret(env);
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data, error } = await db.from('galleries').insert({
  name: a.name, enquiry_email: a.enquiries ?? null, enquiry_whatsapp: a.whatsapp ?? null,
  privacy_notice_url: a.privacy ?? null, feature_wall_colour: a.wall ?? '#3a1f2b', accent_colour: '#c9a35c',
}).select('id, name').single();
if (error) { console.error(`Could not add the gallery: ${error.message}`); process.exit(1); }
console.log(`Added ${data.name}.`);
