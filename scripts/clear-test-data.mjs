// Removes ALL test data before real use: the galleries whose names are
// "[Test gallery A]" and "[Test gallery B]", everything belonging to them
// (works, pictures, viewings, shows, activity, call requests) and the
// @example.test sign-in accounts. Nothing else is touched.
// This cannot be undone, so it only runs with --yes.
import { createClient } from '@supabase/supabase-js';
import { loadEnv, requireSecret } from './_env.mjs';

const env = loadEnv();
requireSecret(env);
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const NAMES = ['[Test gallery A]', '[Test gallery B]'];

const { data: galleries } = await db.from('galleries').select('id, name').in('name', NAMES);
const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
const testUsers = (users?.users || []).filter((u) => u.email?.endsWith('@example.test'));
console.log(`Would remove: ${galleries.length} test galleries (${galleries.map((g) => g.name).join(', ')}) and ${testUsers.length} test sign-in accounts.`);
if (!process.argv.includes('--yes')) { console.log('Nothing removed. Run again with --yes to remove them.'); process.exit(0); }

for (const g of galleries) {
  // Pictures first (storage is separate from the tables).
  const { data: folders } = await db.storage.from('works').list(g.id, { limit: 1000 });
  for (const f of folders || []) {
    const { data: files } = await db.storage.from('works').list(`${g.id}/${f.name}`, { limit: 100 });
    const paths = (files || []).map((x) => `${g.id}/${f.name}/${x.name}`);
    if (paths.length) await db.storage.from('works').remove(paths);
  }
  const { data: views } = await db.from('viewings').select('id').eq('gallery_id', g.id);
  const ids = (views || []).map((v) => v.id);
  if (ids.length) {
    await db.from('events').delete().in('viewing_id', ids);
    await db.from('call_requests').delete().in('viewing_id', ids);
    await db.from('viewing_works').delete().in('viewing_id', ids);
    await db.from('viewings').delete().in('id', ids);
  }
  await db.from('works').delete().eq('gallery_id', g.id);
  await db.from('staff').delete().eq('gallery_id', g.id);
  await db.from('galleries').delete().eq('id', g.id);
}
for (const u of testUsers) await db.auth.admin.deleteUser(u.id);
console.log('Test data removed.');
