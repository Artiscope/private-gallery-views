# Private gallery views

A website where a salesperson sends a collector a private link, and the
collector walks through a gallery room in their browser to see chosen works
at true size. Salespeople make those links in a few clicks. Galleries can
also publish public shows and put them in their Shopify shop.

This guide is written for someone who is not a web developer. Commands go
in a terminal opened in this folder (on Windows, PowerShell).

---

## 1. What is where

| Folder or file | What it holds |
| --- | --- |
| `src/viewer` | The 3D room: walls, floor, lights, bench, hanging, walking. |
| `src/visit` | What collectors see: welcome, tour panel, list, shortlist, contact. |
| `src/staff` | What salespeople see: sign in, works library, create a view, My viewings, activity. |
| `src/data` | The only place that fetches or saves data. |
| `src/theme.js` and `src/styles/tokens.css` | The house colours (keep the two in step). |
| `src/styles` | Page styles. Fonts are in `public/fonts` (self-hosted): Newsreader and Hanken Grotesk. |
| `scripts/make-fonts.py` | Remakes the font files from Google Fonts' open-source files (instructions at its top). |
| `scripts/make-floor.py` | Remakes the oak floor's colour, roughness and normal maps. |
| `CLAUDE.md` | Working rules, including the design rules every screen must pass. |
| `api` | Server functions: a viewing by its link, a public show, activity, shortlist, call requests, staff sign-in links. |
| `api/_lib/email-templates.js` | The wording and look of every email. |
| `src/visit/contact.js` | The wording of the email and WhatsApp messages collectors send. |
| `supabase/migrations` | The database tables and security rules, in order. |
| `supabase/tests` | Security tests to run in the database. |
| `public/embed.js` | The Shopify (or any website) embed. |
| `vercel.json` | Live-site settings: addresses, security headers, server region. |
| `PROGRESS.md` | What has been built, decisions made, open questions. |

## 2. Running it on this computer

You need Node.js (version 22 or later).

```powershell
npm install
```

```powershell
npm run dev
```

Then open `http://localhost:5173`.

- `/view/demo` is a demo viewing from local files (no database needed).
- `/staff` is the salesperson's area.
- While running locally, `/__dev/sign-in-as?who=a` signs you in as the made-up
  test salesperson. It only exists on this computer, never on the live site.
- Emails are not sent from this computer. They are saved as previews in
  `.email-previews/` so you can open them in a browser.

### Settings file

Local settings live in `.env.local` (never shared, never saved to git).
`.env.example` lists every setting with an explanation. The secret keys
(Supabase secret key, Resend key) are pasted in by the owner, never into chat.

## 3. Checks

| Command | What it checks |
| --- | --- |
| `npm test` | Hanging rules (4 to 20 works), every walking route, text contrast. |
| `npm run test:live` | End-to-end against the database (needs `npm run dev` running and test data). To check a preview instead, set `TEST_BASE_URL` to its address. |
| `supabase/tests/security_test.sql` | 38 security rule checks; paste into the Supabase SQL editor and run. It undoes itself. |
| `supabase/tests/create_viewing_test.sql` | 8 checks on creating a viewing; also undoes itself. |

`npm run seed:test` puts made-up test data in the database. Before real use,
remove it (section 6).

## 4. Putting it online (Vercel)

1. Put the code in a **private** GitHub repository.
2. In Vercel, create a project from that repository. Framework: Vite. The
   settings in `vercel.json` are picked up automatically (London region,
   security headers, private pages hidden from search engines).
3. In Vercel's Environment Variables, add (Production):
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (public)
   - `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (secret)
   - `SITE_URL`, for example `https://viewings.yourgallery.com`
   - `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` once Resend is ready
4. Add your web address under the project's Domains and follow Vercel's
   instructions for your domain's settings.
5. After that, every change saved to the repository's main branch goes live
   by itself.

If the Supabase project ever changes, update its address in the
`Content-Security-Policy` lines of `vercel.json` too.

**Plans to check:** Vercel's free Hobby plan is for non-commercial use, so a
gallery normally needs Pro. Free Supabase projects pause after a week without
use; for real collectors, Supabase Pro keeps it always on.

## 5. Adding a gallery and salespeople

```powershell
npm run add-gallery -- --name "Gallery name" --enquiries "hello@gallery.com" --privacy "https://gallery.com/privacy"
```

```powershell
npm run add-staff -- --gallery "Gallery name" --name "Their name" --email "them@gallery.com" --phone "+44..." --whatsapp "+44..."
```

Salespeople then sign in at `/staff` with that email. They are sent a link;
there are no passwords. (Sign-in emails need the email service switched on.)

The gallery's general address (`--enquiries`) receives enquiries from public
shows.

## 6. Before real collectors use it

```powershell
npm run clear-test-data
```

This first shows what it would remove. Run it again with `-- --yes` to remove
all test galleries, their works, pictures, viewings and activity, and the
`@example.test` accounts. It cannot be undone.

## 7. Emails

With `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `EMAIL_FROM` set, the site
emails the salesperson when a link is first opened, when a call is requested
and when a shortlist arrives, and sends staff their sign-in links. Without
them, nothing is sent.

## 8. Clearing old activity

The database has a function, `private.delete_old_activity(months)`, that
removes activity and call requests older than the given number of months. It
is not yet scheduled; once the keep period is confirmed it runs nightly using
Supabase's scheduler.

## 9. Public shows and Shopify

In `/staff`, choose **Create a private view**, then **Everyone, as a public
show**. Give it a title and web address. Public shows hide prices, record
nothing about visitors, and send enquiries to the gallery's general address.

After creating it, copy **the code for Shopify** (two lines) and in Shopify:
Online Store, Themes, Customise, add a section **Custom Liquid**, paste the two
lines, and save. The room appears in the page with a "View full screen"
button.

## 10. If something goes wrong

- **A link shows "did not open just now"**: check the Supabase project is not
  paused (Supabase website, project page). Free projects pause after a week.
- **Staff cannot sign in**: check the email settings (section 7) and that the
  person was added (section 5).
- **Vercel shows a failed deployment**: open it in Vercel and read the first
  error; usually a missing environment variable (section 4).
- **The 3D room does not appear on a device**: the visitor is offered the list
  view automatically; nothing is lost.
