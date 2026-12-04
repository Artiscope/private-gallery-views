// End-to-end checks against the real Supabase project and the local server
// functions. Needs the dev server running (npm run dev) and test data
// (npm run seed:test). Prints PASS or FAIL per check; never prints keys.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { loadEnv, requireSecret } from './_env.mjs';

const env = loadEnv();
requireSecret(env);
const BASE = env.TEST_BASE_URL || 'http://localhost:5173';
const links = JSON.parse(readFileSync('.test-links.json', 'utf8'));
const adminDbEarly = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// Each run makes its own open test view (so closing views by hand while
// trying the site never breaks these checks) and removes it at the end.
{
  const { data: g } = await adminDbEarly.from('galleries').select('id, staff(id, email)').eq('name', '[Test gallery A]').single();
  const staffId = g.staff.find((s) => s.email === 'staff-a@example.test').id;
  const { data: v } = await adminDbEarly.from('viewings').insert({ gallery_id: g.id, staff_id: staffId, collector_name: '[Automated check]' }).select('id, token').single();
  const { data: ws } = await adminDbEarly.from('works').select('id').eq('gallery_id', g.id).like('title', '[Artwork title %').order('created_at');
  await adminDbEarly.from('viewing_works').insert(ws.map((w, i) => ({ viewing_id: v.id, work_id: w.id, position: i + 1, is_lead: i === 0 })));
  links.open = v.token;
  links.openId = v.id;
}
const publicClient = () => createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const adminDb = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

let failed = 0;
const check = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };
const getJson = async (path) => { const r = await fetch(BASE + path); return { status: r.status, body: await r.json().catch(() => null), headers: r.headers }; };
const post = async (body) => {
  const r = await fetch(`${BASE}/api/call-request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};

// ---- Collector's view through the server ----
const open = await getJson(`/api/viewing?token=${links.open}`);
check(open.status === 200 && open.body?.status === 'open', 'open link returns the viewing');
check(open.body?.works?.length === 17, `open link has 17 works (got ${open.body?.works?.length})`);
check(open.headers.get('x-robots-tag')?.includes('noindex'), 'server reply tells search engines not to index');
const firstWork = open.body?.works?.[0] ?? {};
check(!('notes' in firstWork) && !('external_id' in firstWork) && !('gallery_id' in firstWork), 'works carry no private notes or internal ids');
const pic = firstWork.images?.thumb ? await fetch(firstWork.images.thumb) : null;
check(pic?.status === 200 && pic.headers.get('content-type')?.startsWith('image/'), 'temporary picture link works');
check(/token=/.test(firstWork.images?.thumb || ''), 'picture link is a signed, expiring link');

const closed = await getJson(`/api/viewing?token=${links.closed}`);
check(closed.body?.status === 'closed' && !closed.body.works, 'closed link says closed and shows no works');
const unknown = await getJson('/api/viewing?token=AAAAAAAAAAAAAAAAAAAAAAAA');
check(unknown.status === 404, 'made-up link is not found');
const junk = await getJson('/api/viewing?token=abc');
check(junk.status === 404, 'short or odd link is not found');

// ---- Storage directly, not signed in ----
const anon = publicClient();
const { data: anonTables } = await anon.from('works').select('id');
check(!anonTables || anonTables.length === 0, 'not signed in: cannot read works');
const anyPath = (await adminDb.from('works').select('image_thumb').limit(1)).data?.[0]?.image_thumb;
const { error: anonPicError } = await anon.storage.from('works').download(anyPath);
check(Boolean(anonPicError), 'not signed in: cannot download a stored picture');

// ---- Signed in as test salesperson A ----
const a = publicClient();
const { error: signInError } = await a.auth.signInWithPassword({ email: env.TEST_STAFF_A_EMAIL, password: env.TEST_STAFF_A_PASSWORD });
check(!signInError, 'test salesperson A can sign in');
const { data: aWorks } = await a.from('works').select('id, gallery_id');
const galleries = new Set((aWorks || []).map((w) => w.gallery_id));
check(aWorks?.length >= 17 && galleries.size === 1, `A sees only gallery A's works (${aWorks?.length}, all from one gallery)`);
const bPath = (await adminDb.from('works').select('image_thumb, galleries!inner(name)').eq('galleries.name', '[Test gallery B]').limit(1)).data?.[0]?.image_thumb;
const { error: crossPicError } = await a.storage.from('works').download(bPath);
check(Boolean(crossPicError), "A cannot download gallery B's pictures");
const { error: ownPicError } = await a.storage.from('works').download(anyPath.startsWith(aWorks?.[0]?.gallery_id) ? anyPath : `${aWorks[0].gallery_id}/${aWorks[0].id}/thumb.jpg`);
check(!ownPicError, "A can download gallery A's own pictures");
const { data: bView } = await a.from('viewings').select('id').eq('token', links.galleryB);
check(!bView?.length, "A cannot see gallery B's viewing");

// ---- Call requests through the server ----
const workId = firstWork.id;
const good = await post({ token: links.open, workId, phone: '07700 900123', preferredTime: 'afternoon' });
check(good.status === 200 && good.body?.ok, 'call request with good details is saved');
const badPhone = await post({ token: links.open, workId, phone: '12', preferredTime: 'morning' });
check(badPhone.status === 400, 'call request with a too-short number is refused politely');
const bWork = (await adminDb.from('viewing_works').select('work_id, viewings!inner(token)').eq('viewings.token', links.galleryB).limit(1)).data?.[0]?.work_id;
const wrongWork = await post({ token: links.open, workId: bWork, phone: '07700 900123', preferredTime: 'morning' });
check(wrongWork.status === 400, 'call request naming a work outside the viewing is refused');
const closedReq = await post({ token: links.closed, phone: '07700 900123', preferredTime: 'morning' });
check(closedReq.status === 404, 'call request on a closed link is refused');
const { data: seen } = await a.from('call_requests').select('id, phone');
check(seen?.some((c) => c.phone === '07700 900123'), 'salesperson A can see the call request');

const b = publicClient();
await b.auth.signInWithPassword({ email: env.TEST_STAFF_B_EMAIL, password: env.TEST_STAFF_B_PASSWORD });
const { data: bSeen } = await b.from('call_requests').select('id');
check((bSeen || []).length === 0, "salesperson B cannot see gallery A's call requests");

// ---- Activity (stage 7) ----
const ev = async (body) => {
  const r = await fetch(`${BASE}/api/event`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.status;
};
check(await ev({ token: links.open, type: 'looked_closer', workId }) === 200, 'activity for a work in the viewing is recorded');
check(await ev({ token: links.open, type: 'location', workId }) === 400, 'unknown kinds of activity are refused');
check(await ev({ token: links.open, type: 'stood_at', workId, seconds: 99999 }) === 400, 'impossible standing times are refused');
check(await ev({ token: links.open, type: 'kept', workId: bWork }) === 400, 'activity naming a work outside the viewing is refused');
check(await ev({ token: links.closed, type: 'opened' }) === 404, 'no activity is recorded on a closed link');
check(await ev({ token: 'AAAAAAAAAAAAAAAAAAAAAAAA', type: 'opened' }) === 404, 'no activity is recorded on a made-up link');
const { error: anonEventError } = await anon.from('events').insert({ viewing_id: '00000000-0000-0000-0000-000000000000', type: 'opened' });
check(Boolean(anonEventError), 'not signed in: cannot write activity directly');
const { data: bEvents } = await b.from('events').select('id, viewing_id');
const { data: aViewIdsForB } = await adminDb.from('viewings').select('id, galleries!inner(name)').eq('galleries.name', '[Test gallery A]');
const aIdsForB = new Set((aViewIdsForB || []).map((x) => x.id));
check(!(bEvents || []).some((x) => aIdsForB.has(x.viewing_id)), "salesperson B sees none of gallery A's activity");
const { data: aEvents } = await a.from('events').select('id, viewing_id');
const { data: aViewings } = await a.from('viewings').select('id');
const aIdsSet = new Set((aViewings || []).map((x) => x.id));
check((aEvents || []).length > 0 && aEvents.every((x) => aIdsSet.has(x.viewing_id)), 'salesperson A sees only gallery A activity');
const sl = await fetch(`${BASE}/api/shortlist`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: links.open, workIds: [bWork] }) });
check(sl.status === 400, 'a shortlist naming a work outside the viewing is refused');
check(await ev({ token: links.open, type: 'opened' }) === 200, 'opening a link is recorded');
const { data: emailedOnce } = await adminDb.from('viewings').select('first_open_emailed_at').eq('token', links.open).single();
await ev({ token: links.open, type: 'opened' });
const { data: emailedStill } = await adminDb.from('viewings').select('first_open_emailed_at').eq('token', links.open).single();
check(Boolean(emailedOnce?.first_open_emailed_at) && emailedOnce.first_open_emailed_at === emailedStill.first_open_emailed_at,
  'the "first opened" email goes once, not again on later visits');
await adminDb.from('events').delete().eq('type', 'looked_closer').gte('created_at', new Date(Date.now() - 120000).toISOString()).eq('work_id', workId);

// ---- Public shows (stage 8) ----
const show = await getJson('/api/show?slug=test-exhibition-title');
if (show.status === 404) console.log('SKIP public show checks (create the show "test-exhibition-title" in /staff first)');
else {
  check(show.status === 200 && show.body?.status === 'open', 'a public show opens by its web address');
  check(show.body?.works?.every((w) => w.price === null), 'a public show sends no prices');
  check(!JSON.stringify(show.body).includes('"token"'), 'a public show never reveals a private link code');
  check(show.body?.staff?.name === show.body?.gallery?.name, 'public show enquiries go to the gallery, not a salesperson');
  const { data: showRow } = await adminDb.from('viewings').select('token').eq('slug', 'test-exhibition-title').single();
  const asPrivate = await getJson(`/api/viewing?token=${showRow.token}`);
  check(asPrivate.status === 404, 'a show cannot be opened as a private view');
  check(await ev({ token: showRow.token, type: 'opened' }) === 404, 'no activity is recorded for a public show');
}
const badShow = await getJson('/api/show?slug=..%2Fadmin');
check(badShow.status === 404, 'odd show addresses are not found');

// Tidy: remove the test call requests made by this run.
await adminDb.from('call_requests').delete().eq('phone', '07700 900123');

// Remove this run's own test view and everything recorded against it.
await adminDb.from('events').delete().eq('viewing_id', links.openId);
await adminDb.from('call_requests').delete().eq('viewing_id', links.openId);
await adminDb.from('viewing_works').delete().eq('viewing_id', links.openId);
const { error: cleanError } = await adminDb.from('viewings').delete().eq('id', links.openId);
if (cleanError) console.log(`Note: could not remove this run's test view: ${cleanError.message}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll live checks passed');
process.exit(failed ? 1 : 0);
