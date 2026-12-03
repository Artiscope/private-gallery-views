// Checks the ArtCMS link's own logic without needing the database: who is
// let in, which picture addresses may be fetched, and that the notices we
// send are signed so ArtCMS can trust them. The database side is checked by
// supabase/tests/artcms_test.sql.
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { artcmsAuth, imageUrlAllowed, notifyArtcms } from '../api/_lib/artcms.js';

let failed = 0;
const check = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`); };
const KEY = 'test-key-0123456789-abcdefghij';
const req = (auth) => ({ headers: auth ? { authorization: auth } : {} });

delete process.env.ARTCMS_API_KEY;
check(artcmsAuth(req(`Bearer ${KEY}`)) === 'off', 'with no key set on the site, the door is off');
process.env.ARTCMS_API_KEY = 'short';
check(artcmsAuth(req('Bearer short')) === 'off', 'a key that is too short keeps the door off');
process.env.ARTCMS_API_KEY = KEY;
check(artcmsAuth(req(`Bearer ${KEY}`)) === 'ok', 'the right key is let in');
check(artcmsAuth(req(`Bearer ${KEY}x`)) === 'refused', 'a wrong key is refused');
check(artcmsAuth(req(KEY)) === 'refused', 'a key without "Bearer" is refused');
check(artcmsAuth(req()) === 'refused', 'no key at all is refused');

delete process.env.ARTCMS_IMAGE_HOSTS;
check(imageUrlAllowed('https://abcd.supabase.co/storage/v1/object/public/a/b.jpg'), 'pictures on Supabase storage are allowed by default');
check(!imageUrlAllowed('http://abcd.supabase.co/a.jpg'), 'plain http is refused');
check(!imageUrlAllowed('https://example.com/a.jpg'), 'other hosts are refused');
check(!imageUrlAllowed('https://supabase.co.evil.example/a.jpg'), 'look-alike hosts are refused');
check(!imageUrlAllowed('https://user:pw@abcd.supabase.co/a.jpg'), 'addresses with a login are refused');
check(!imageUrlAllowed('https://169.254.169.254/latest'), 'internal addresses are refused');
check(!imageUrlAllowed('not a url'), 'nonsense is refused');
process.env.ARTCMS_IMAGE_HOSTS = 'images.artcms.io';
check(imageUrlAllowed('https://images.artcms.io/a.jpg') && !imageUrlAllowed('https://abcd.supabase.co/a.jpg'), 'a set list of hosts replaces the default');

// Notices: posted to ArtCMS, signed with the shared key.
const got = [];
const server = createServer((r, s) => {
  let raw = '';
  r.on('data', (c) => { raw += c; });
  r.on('end', () => { got.push({ raw, sig: r.headers['x-private-views-signature'] }); s.end('ok'); });
}).listen(0);
await new Promise((r) => server.once('listening', r));
process.env.ARTCMS_WEBHOOK_URL = `http://127.0.0.1:${server.address().port}/hook`;
const view = { source: 'artcms', external_id: 'pv-1', collector_name: '[Collector]', staff: { email: 'a@example.test' } };
const sent = await notifyArtcms(view, { type: 'opened', first_open: true });
check(sent.sent && got.length === 1, 'a notice reaches ArtCMS');
const body = JSON.parse(got[0]?.raw || '{}');
check(body.view_id === 'pv-1' && body.type === 'opened' && body.first_open === true && body.salesperson_email === 'a@example.test', 'the notice says which view, what happened and whose view it is');
check(got[0]?.sig === `sha256=${createHmac('sha256', KEY).update(got[0].raw).digest('hex')}`, 'the notice is signed with the shared key');
const manual = await notifyArtcms({ source: 'manual', external_id: null }, { type: 'opened' });
check(!manual.sent && got.length === 1, 'views made by hand send ArtCMS nothing');
server.close();
process.env.ARTCMS_WEBHOOK_URL = 'http://127.0.0.1:1/none';
const away = await notifyArtcms(view, { type: 'kept' });
check(away.sent === false, 'if ArtCMS is away, the visitor is not held up and nothing breaks');

console.log(failed ? `${failed} problems` : 'all ArtCMS link checks pass');
process.exit(failed ? 1 : 0);
