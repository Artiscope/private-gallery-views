// Puts TEST data into the Supabase project, for checking stage 6:
//  - "[Test gallery A]" with the 17 demo works (pictures uploaded), one
//    open viewing and one closed viewing, and a test salesperson.
//  - "[Test gallery B]" with two works and its own test salesperson, used
//    to prove gallery A cannot see gallery B.
// Test sign-in details are random and saved in .env.local only.
// Links are saved in .test-links.json (not committed).
import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { loadEnv, setEnvValue, requireSecret } from './_env.mjs';

const env = loadEnv();
requireSecret(env);
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const fail = (what, error) => { console.error(`Could not ${what}: ${error.message}`); process.exit(1); };

const { data: existing } = await db.from('galleries').select('id').eq('name', '[Test gallery A]');
if (existing?.length) { console.log('Test data is already in place. Nothing changed.'); process.exit(0); }

async function testUser(label, email) {
  const password = randomBytes(18).toString('base64url');
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) fail(`create ${label}`, error);
  setEnvValue(`TEST_${label}_EMAIL`, email);
  setEnvValue(`TEST_${label}_PASSWORD`, password);
  return data.user.id;
}

async function gallery(name, staffLabel, staffEmail) {
  const { data: g, error } = await db.from('galleries')
    .insert({ name, feature_wall_colour: '#3a1f2b', accent_colour: '#c9a35c', privacy_notice_url: '[PRIVACY NOTICE URL]' })
    .select().single();
  if (error) fail('create gallery', error);
  const userId = await testUser(staffLabel, staffEmail);
  const { data: s, error: se } = await db.from('staff')
    .insert({ gallery_id: g.id, user_id: userId, name: `[Salesperson ${staffLabel.slice(-1)}]`, email: staffEmail, phone: '[phone]', whatsapp: '[WhatsApp number]' })
    .select().single();
  if (se) fail('create staff', se);
  return { g, s };
}

async function addWork(galleryId, w) {
  const { data: row, error } = await db.from('works').insert({
    gallery_id: galleryId, title: w.title, artist: w.artist, year: w.year, medium: w.medium,
    width_cm: w.width_cm, height_cm: w.height_cm, framed: w.framed, frame_colour: w.frame_colour,
    price: w.price, source: 'manual',
  }).select().single();
  if (error) fail('create work', error);
  const paths = {};
  for (const size of ['thumb', 'large', 'detail']) {
    const local = w.images[size];
    if (!local) continue;
    const path = `${galleryId}/${row.id}/${size}.jpg`;
    const { error: ue } = await db.storage.from('works').upload(path, readFileSync(`public${local}`), { contentType: 'image/jpeg', upsert: true });
    if (ue) fail('upload a picture', ue);
    paths[`image_${size}`] = path;
  }
  const { error: pe } = await db.from('works').update(paths).eq('id', row.id);
  if (pe) fail('save picture paths', pe);
  return row.id;
}

const demo = JSON.parse(readFileSync('public/demo/viewing.json', 'utf8'));
const ordered = demo.viewing_works.map((l) => demo.works.find((w) => w.id === l.work_id));

const A = await gallery('[Test gallery A]', 'STAFF_A', 'staff-a@example.test');
const B = await gallery('[Test gallery B]', 'STAFF_B', 'staff-b@example.test');

console.log('Uploading 17 test works for gallery A...');
const aIds = [];
for (const w of ordered) aIds.push(await addWork(A.g.id, w));
const bIds = [await addWork(B.g.id, ordered[2]), await addWork(B.g.id, ordered[3])];

async function viewing(galleryRow, staffRow, ids, extra) {
  const { data: v, error } = await db.from('viewings').insert({
    gallery_id: galleryRow.id, staff_id: staffRow.id, collector_name: '[Collector name]',
    exhibition_title: '[Exhibition title]', note: '[Optional personal note from the salesperson]', ...extra,
  }).select().single();
  if (error) fail('create viewing', error);
  const { error: le } = await db.from('viewing_works').insert(ids.map((id, i) => ({ viewing_id: v.id, work_id: id, position: i + 1, is_lead: i === 0 })));
  if (le) fail('add works to viewing', le);
  return v.token;
}

const open = await viewing(A.g, A.s, aIds, {});
const closed = await viewing(A.g, A.s, aIds.slice(0, 3), { closed_at: new Date().toISOString() });
const galleryB = await viewing(B.g, B.s, bIds, {});
writeFileSync('.test-links.json', `${JSON.stringify({ open, closed, galleryB }, null, 2)}\n`);
console.log('Test data ready. Links saved in .test-links.json.');
