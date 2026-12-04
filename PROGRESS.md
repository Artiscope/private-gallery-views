# Progress

## Done

### Stage 1: Foundations (approved 1 December 2026)
- Vite 8.4 project, plain JavaScript, three.js 0.187 installed (not used yet).
- Fonts self-hosted in /public/fonts: Cormorant Garamond (400, 400 italic,
  500) and Mulish (400, 600). `npm run fonts` copies them from the packages.
- House colours in `src/theme.js` and `src/styles/tokens.css`.
  `npm run check:contrast` confirms every text pairing passes 4.5 to 1.
- Demo viewing in `public/demo/viewing.json`, shaped like the stage 6
  tables, with 17 placeholder works (40cm to 180cm) made by
  `npm run demo:art`. Thumb, large and (for works 120cm or larger)
  detail images. All names, titles and prices are [placeholders].
- Data layer in `src/data`: screens call `loadViewing(token)` only.
  The JSON source can be swapped for Supabase in stage 6.
- Screens in `src/visit`: welcome, list view, holding page for the room,
  closed page, link-not-found page, and a "did not open" page with
  "Try again".
- Addresses: `/view/demo` (welcome), `/view/demo/list`, `/view/demo/room`.
  `/view/demo-closed` shows the closed page for checking.
- Pages carry "noindex" so search engines skip them.

### Stage 2: The room (approved 1 December 2026)
- 3D room in `src/viewer`: main room 12m x 8m x 4m, side room 5m x 5m off
  the left wall near the entrance through a 3m wide opening.
- Herringbone oak floor and plaster mottling made by `npm run textures`
  (no downloads). Feature wall colour comes from the gallery record.
- Shadow gap glow, two rows of ceiling downlights, green velvet bench on
  brass feet with a faked soft shadow.
- Six real lights only (hemisphere, four lamps, feature wall wash, bench
  downlight). Reflections on floor, brass and velvet come from a small
  pre-made environment map; walls stay matt.
- Colour: sRGB output, AgX filmic tone mapping. Artworks in stage 3 will
  be unlit and skip tone mapping so they show true file colours.
- Room builds behind the welcome screen; "Enter the gallery" opens it.
  Drag to look around (temporary until stage 3 movement).
- Devices without 3D go to the list with a one-line explanation.
- Measured on Intel UHD 730: about 12ms a frame at full laptop size,
  3ms at phone size.

### Stage 3: Hanging and the guided tour (approved 1 December 2026)
- Auto-hang in `src/viewer/hang.js`: tour order round the walls, lead
  centred on the feature wall, at least 80cm between frames, bigger works
  on longer walls, side room only when needed. Tested with 4, 10, 17 and
  20 works (`npm test`).
- Each work: true size, centre at 150cm, slim frame (or canvas edge),
  soft wall shadow, additive light pool, brass picture light.
- Artworks are unlit with tone mapping off; screen pixels checked to match
  the image files exactly.
- Guided tour: "Begin the tour", then "Next work", "Previous work",
  "Look around freely". Waits at each work. Last work offers "Return to
  the first work". Arrow keys and Escape work too.
- Free walking: drag to look, select the floor to walk (brass ring on
  laptops), select a work to walk to it. Routes go round the bench and
  through the opening; every route checked by `npm test`.
- Works framed above the controls using a lens shift, so frames stay
  square on phones.
- Thumbnails first; large images only for the current and next work.
- Reduced motion: short fade instead of walking.
- Optional exhibition title on the viewing (welcome and room).
- `/view/demo-four` shows a four-work viewing for checking.
- Measured on Intel UHD 730: about 9ms a frame at laptop size, 4ms at
  phone size.

### Stage 4: Standing at a work (approved 1 December 2026)
- Details panel at each work (right on laptops, bottom on phones), laid
  out like /reference/artwork.png: position, title, artist and year,
  medium, size, framed, price (if shown), "Previous work", "Next work",
  "Step back to the room", and "Shown at true size, hung at eye level".
- "Enquire about this work" reveals "Email [Name]", "WhatsApp [Name]" and
  "Request a call". Email and WhatsApp open the visitor's own app with the
  message written; nothing is sent automatically.
- Request a call: phone number and morning / afternoon / evening. Saved
  on the visitor's device only until stage 6 (`src/data/local-store.js`).
- Look closer (75cm from the surface, sharpest image), Step back from the
  work. Escape steps back one level.
- Show scale: faint 175cm figure beside the work; camera steps back so
  both fit.
- Shortlist: "Keep this work", "My shortlist (n)" link, shortlist page
  with "Send my shortlist to [Name]" (opens email for now).
- List view also has Enquire and Keep this work.
- Premium details: recessed floor shadow gap with contact shading,
  bronze downlight trims with ceiling halos, light fan from each picture
  lamp, warm floor sheen, wider feature wall wash.
- Colours changed at owner's request: walls gallery white #f4f2ee, floor
  natural oak #b4895c (CLAUDE.md updated). Room light made cleaner and a
  little brighter so the walls read white.
- Measured on Intel UHD 730: about 8.5ms a frame at laptop size, 3.4ms at
  phone size.

### Stage 5: Phone pass (approved 2 December 2026) - CHECKPOINT
This is the version to show the sales team.
- Loading screen in words: "Preparing the room", "Hanging the works,
  9 of 17", "Lighting the room". After 20 seconds a calm line offers
  "View as a list".
- Touch: pinches ignored, no tap zoom or page bounce, safe areas for
  notches and home bars, layout for a phone on its side, "Previous work"
  and "Next work" pinned in reach.
- Automatic quality (`src/viewer/quality.js`): times the device before
  entry and while walking, lowers sharpness then the subtlest effects
  (marked `userData.fine`) if needed.
- Phones with little memory use the 2000px image for Look closer.
- Fallbacks: lost 3D shows "The room needs a moment" with "Return to the
  room" and "View as a list"; a failed picture shows a plain panel.
- Reduced motion: no camera movement anywhere, only a short soft fade.
- Checking-only switches (development only, stripped from the live
  build): `?slow`, `?slow=1500`, `?broken`.
- `npm run dev:phone` serves the site to phones on the same Wi-Fi (not
  yet run; owner to decide).

### Stage 6, Half A: database, security and real links (approved 2 December 2026)
- Supabase project "private-gallery-views" (London, free plan, $0 a
  month), id rwlgnuuszkmxkfzuigfb. Owner's other project untouched.
- Tables and row level security: `supabase/migrations/`. Staff see only
  their own gallery; nobody signed out sees anything; only the server
  writes call requests and activity; works archive, never delete.
- Private "works" picture storage, one folder per gallery.
- Link codes: 24 random letters and digits.
- Server functions in `/api`: `viewing` (one viewing by link code,
  expiring picture links, no private fields) and `call-request`
  (validated, five an hour per viewing, email off until stage 7). They
  run inside Vite locally and on Vercel later (`vercel.json`).
- Visitor pages unchanged; real links read through the server, `demo`
  links still read the local file.
- Checks: `supabase/tests/security_test.sql` (38 checks, undoes itself),
  `npm run seed:test` (test data), `npm run test:live` (22 checks).
  All pass.
- Secret key in `.env.local` only (never committed).
- Database holds TEST data only: "[Test gallery A]", "[Test gallery B]",
  two @example.test salespeople. Remove before real use.

### Stage 6, Half B: staff pages (approved 2 December 2026)
- Staff pages under `/staff` (loaded separately, never sent to collectors):
  sign in by emailed link, My viewings (copy link, close now with a
  confirm, duplicate for another collector), Create a private view (one
  screen, three steps, drag or Move up / Move down, lead work, show or
  hide prices, end date), Works library (find, add, edit, archive, bring
  back; picture sizes made in the browser on upload).
- `public.create_viewing` makes a viewing and its works in one step,
  under the salesperson's own security rules
  (`supabase/migrations/20261202110000_create_viewing.sql`).
- `/api/staff-sign-in` always answers the same way; it sends links once
  the email service is on (stage 7). Until then nobody can sign in on a
  live site.
- Development-only shortcut `/__dev/sign-in-as?who=a` (in
  `vite.config.js`, never in the live site) signs in the test salesperson.
- Checks: `supabase/tests/create_viewing_test.sql` (8 checks) plus the
  earlier 38 and the 22 live checks, all passing.
- Supabase adviser: one notice about leaked-password checking; not
  relevant as staff use no passwords.

### Stage 7: Activity and emails (approved 2 December 2026)
- Visitor pages record, through `/api/event`: opened, stood_at (with
  seconds, glances under 3s ignored), looked_closer, kept, contact_email,
  contact_whatsapp; plus shortlist_sent through `/api/shortlist`. No
  location, device details, cookies or trackers. Demo links and staff
  previewing on a signed-in device record nothing.
- Staff: My viewings shows "Not opened yet" / "Opened [date]"; activity
  screen per viewing (`/staff/viewings/<id>`): visits, contact in order,
  time with each work.
- "Send my shortlist" is one tap for real links.
- Emails (designs in `api/_lib/email-templates.js`): first opened (once,
  marked by `first_open_emailed_at`), call request, shortlist, staff
  sign-in link. Sent through Resend once `EMAIL_PROVIDER=resend`; until
  then saved locally as previews in `.email-previews/` (not committed).
- `private.delete_old_activity(months)` built but NOT scheduled.
- Live checks now 33, all passing.

### Stage 8, first part: shows, embed, live settings, README (approved 2 December 2026)
- Public shows: `/show/<address>`, created from "Create a private view"
  by choosing "Everyone, as a public show". No prices, nothing recorded,
  enquiries (email and WhatsApp) go to the gallery's general address
  (`galleries.enquiry_email`, `enquiry_whatsapp`). Separate `show.html`
  so shows may be found by search engines; private pages never.
- Shopify embed: `public/embed.js` plus one div; sealed frame with
  "View full screen". "Copy the code for Shopify" in the staff pages.
  `embed-test.html` is a pretend shop page for checking (not on the live site).
- `vercel.json`: London region, security headers (content security
  policy, only shows may be framed), robots rules (`public/robots.txt`).
- Commands: `npm run add-gallery`, `npm run add-staff`,
  `npm run clear-test-data` (dry run unless `--yes`).
- `README.md` written for a non-technical reader.
- Live checks: 41, all passing; they now make and remove their own test view.

### Premium version (live since 2 December 2026)
Built from the visual sample on the design canvas (page "Premium"). Work
happens on the GitHub branch `premium`; Vercel previews it at
https://private-gallery-views-git-premium-artiscope.vercel.app. The live
site stays on `main` until the owner chooses to merge.

Plan: 1 visual sample, 2 light, shadow and materials, 3 architecture,
frames and bench, 4 camera and movement, 5 interface, entrance and staff
pages, 6 checking.

#### Premium step 1: visual sample (approved 2 December 2026)
- Lit renders of the room, a work, the phone view and the welcome, plus
  the staff "Create a private view" and "My viewings" screens.

#### Premium step 2: light, shadow and materials (approved 2 December 2026)
- Each work has its own wall-washer: a can in the ceiling 80cm from the
  wall and a scallop of light down the wall, calculated from a real lamp
  (`scallopTexture` in `src/viewer/textures.js`), faded at its sides and
  trimmed to its wall so it never spills over the doorway.
- Room lamps are now downlights (`DOWNLIGHTS` in `src/viewer/lighting.js`)
  that pool on the floor; the ceiling cans in `room.js` use the same points.
- Warm charcoal ceiling (#2b2622, drawn flat so lamps leave no patches),
  dark shadow gap at the ceiling, soft shading in every vertical corner.
- Oak laid at 70% (planks about 6cm by 38cm), with its contrast and
  colour calmed inside the floor material (`quietOak` in `room.js`).
- Soft bloom round each picture light. Grain and gentle edge darkening
  as a CSS layer over the canvas (`.viewer-finish`), so artwork colours
  are never altered.
- Tone mapping changed from AgX to Neutral: AgX made the gallery white
  read grey. Artworks still skip tone mapping and show file colours.
- Feature wall lit as a deep aubergine (an earlier try turned crimson).
- New subtle effects are marked `userData.fine`, so struggling phones
  drop them automatically.
- Checked in the preview at 1440 and 390 wide. `npm test` passes.

#### Premium step 3: architecture, frames, bench and floor (done 2 December 2026)
- Room now 3.6m high and 11m long (`src/viewer/layout.js`); bench moved
  to the middle distance. Hanging and walking tests pass for 4 to 20 works.
- Realistic oak floor from `scripts/make-floor.py` (Python with numpy and
  Pillow, because sharp is not always installed): planks 7cm by 49cm in
  herringbone, each with its own tone, grain, figure, pores and bevelled
  seams, plus roughness and normal maps. Tile size in
  `public/textures/floor.json`. The old `oak-herringbone.jpg` is retired.
- The floor reflects a capture of the finished room, taken once at
  loading and box projected so reflections sit where the walls are
  (`oakFloor` in `room.js`, capture in `index.js`). Fake floor streaks
  under each work removed.
- Frames 5cm deep with the picture set 1.2cm inside the mouldings; deeper
  gallery-wrapped canvases; printed wall label beside each work in the
  house fonts, from the work's own record only.
- Bench: softer edges and piped seams. Opening reveals a touch deeper.
- Grain and edge darkening fade out while standing at or close to a work.

#### Premium step 4: camera and movement (done 2 December 2026)
- Lens about 62 degrees across (was 74), capped at 72 degrees tall on
  upright phones: frames no longer lean, less ceiling on phones.
- Slower walks with a soft settle; the view turns ahead of the feet and
  is still before arrival. Looking around glides to a stop and is kept
  between about 26 degrees down and 17 up.
- `scripts/test-paths.mjs` updated to the new lens; all tests pass.

#### Premium step 5: interface, entrance and staff pages (done 2 December 2026)
- Fonts chosen by the owner from a sample on the design canvas (page
  "Fonts"): Newsreader for titles, Hanken Grotesk for details. Self-hosted
  woff files trimmed to Latin and the weights used, with their licences;
  made by `scripts/make-fonts.py`. Cormorant Garamond and Mulish retired.
- Type on the fixed scale in CLAUDE.md (`--t12` to `--t56` in tokens.css).
- Collector: welcome reads "Prepared for [name]" with the note set as a
  letter and signed; room fades up from dark on entering and the panel
  arrives after; panels lightly over the room with a soft blur, stepping
  back while walking; italic numbering ("4 of 17"); main button reads
  "Speak to [Salesperson name]"; "Look around freely" on the entrance
  panel; near-solid bottom sheet with soft corners on phones.
- Staff pages in gallery white with aubergine buttons (owner's choice).
  Create a private view: three step cards, works as pictures to tick,
  live preview of what the collector will see beside them. My viewings:
  greeting by first name, "Needs you" group (shortlists and call requests
  in the last 14 days, `listNeeds` in `src/data/staff-source.js`), then
  everything else.
- Staff colours added to `src/theme.js` and `npm run check:contrast`.

#### Premium step 6: checking (done 2 December 2026)
- `npm test` passes: hanging (4 to 20 works), every walking route at
  laptop and phone shapes, 16 contrast pairs.
- Checked in the preview at 1440 and 390 wide: welcome, room entrance,
  tour, standing at a work, contact choices, call request, shortlist,
  list view, four-work viewing, closed page, mistyped-link page.
- Drawing work per frame (17-work demo, laptop size): about 136 drawing
  calls against 130 on the live site, and 9,500 triangles against 3,000
  (mostly the bench piping, which weaker phones drop). Same number of
  lights. The live site measured about 8.5ms a frame on Intel UHD 730.
- Console: only Vercel's preview toolbar, correctly blocked by our
  security headers. It does not exist on the live address.
- NOT checked here: staff pages in a browser (sign-in needs email, which
  is off), `npm run test:live` (needs the secret key on the owner's
  computer), real iPhone and Android phones, true frame rate (the browser
  pane was hidden, which slows pages on purpose).

#### For the owner's trial
- Try on a real iPhone and a real Android phone: entering, the tour,
  "Look closer", "Show scale", "Speak to", and walking freely. Watch for
  stutter while walking with a panel showing.
- In Claude Code: pull `premium`, run the dev server, sign in with
  `/__dev/sign-in-as?who=a`, and look at My viewings and Create a private
  view at laptop and phone sizes. Then run
  `TEST_BASE_URL=https://private-gallery-views-git-premium-artiscope.vercel.app npm run test:live`.
- Merged into `main` on 2 December 2026 (pull request #1) at the owner's
  request; the live site at https://private-gallery-views.vercel.app is
  now the premium version, checked there after the deploy. The trial
  checks above (real phones, staff pages, `npm run test:live`) still
  apply, now against the live address.

#### Design rules
- `CLAUDE.md` now holds the full design checklist (type, layout, colour,
  detail, words, process) so nothing looks template- or AI-made.

#### Living room pass (2 December 2026)
- The side room is now a living room (`src/viewer/living.js`), in the
  quiet luxury style the owner chose (sample B): low cream boucle sofa,
  oak slab coffee table with a stone vase, dish and books, slatted walnut
  wall, black floor lamp, pampas in a tall vase, round pouf, greige wool
  rug, a window onto a blurred garden, a pale ceiling and a strip of warm
  light over the sofa. All made in code, no downloads.
- One work hangs above the sofa (lit by its picture light, no gallery
  spotlights). The window and walnut walls stay clear.
- The main room is sized to the viewing (`MAIN_LENGTH` in layout.js, 9m
  to 18m in half metres): the shortest room that leaves at least 1.1m
  between frames. About 9m for 4 works, 9.5m for 10, 15.5m for 15.
- A viewing holds up to 15 works (staff page and database). Viewings made
  earlier with more still hang.
- Walking goes round all furniture; `test-hang` and `test-paths` updated.
- Footsteps on the floor (the owner's shoe-print icon, in deep walnut
  brown) replace the brass ring. A light pool on click was tried and
  removed at the owner's request.
- Walking is a smooth, steady glide (soft start, even pace, soft stop),
  1.4 to 5 seconds, replacing the slow-start-then-rush easing.
- Sound was planned and dropped at the owner's request.
- Merged into `main` on 2 December 2026 at the owner's request.

#### Step 3: living room visits, title wall, catalogue card (2 December 2026)
- "See it in a living room" on a work's card carries the work to the wall
  above the sofa at true size and walks the visitor there; the sofa's own
  work steps aside. "Return it to the gallery" puts it back; moving on to
  another work puts it back too. Not offered for works too large for the
  sofa wall, or for the sofa's own work. "Show scale" is hidden in the
  living room.
- The exhibition title is lettered on the entrance wall above the works
  (`src/viewer/title.js`), with the gallery name in small spaced capitals.
  Nothing is shown if a viewing has no title.
- The work card is set like a catalogue entry: Newsreader title, italic
  artist and year, facts in Newsreader beside small spaced labels, actions
  as Newsreader words. Hanken Grotesk only in the labels and the button.
  Phones keep the full-width sheet.
- Checked on the preview at laptop and phone sizes. Merged into `main` on
  2 December 2026 at the owner's request.
- To see the salesperson screens (/staff), the owner needs a staff login:
  either add the owner's own email as a test salesperson, or use
  `/__dev/sign-in-as?who=a` in Claude Code locally.

#### Walls, card and type pass (2 December 2026)
- Main room walls are panelled (`src/viewer/panelling.js`): tall panels
  with raised mouldings, skirting and cornice, set out round the works so
  a moulding never crosses a work. Living room walls stay plain.
- Main wall is deep green #2c3b33 (was aubergine); aubergine stays the
  staff pages' accent. The two test galleries in the database were
  switched to green at the merge.
- Panels over the room are frosted ivory glass with dark ink text.
- Font is Archivo throughout (replaces Newsreader and Hanken Grotesk),
  identified from the owner's own reference screenshot.
- Curved corners everywhere: pill buttons, 12px fields, 20px cards.
- The card's quieter actions are soft raised (neumorphic) buttons with no
  underlines; "Speak to [Salesperson name]" stays solid brass.
- CLAUDE.md updated for all of the above (type, colours, glass, corners,
  soft buttons). All owner's choices.
- Not yet looked at in the new font and corners: staff pages, list view,
  shortlist. Check these in the trial.
- Merged into `main` on 2 December 2026 at the owner's request.

#### ArtCMS link, the 3D site's half (2 December 2026)
Owner's decisions: salespeople stay in ArtCMS (artcms.io, built in Lovable
on its own Supabase, owned by another login). Each has their own ArtCMS
access and clients. They create private views there and get a link to the
3D gallery. Notifications appear in ArtCMS, not by email. The salesperson's
number comes from ArtCMS (the one held in HubSpot). Grove Gallery first,
other galleries later.
- `POST /api/artcms-viewings` creates or updates a view from ArtCMS and
  returns the link; `PATCH` closes, reopens or changes the end date.
  `GET /api/artcms-activity` returns a view's activity. All need the
  shared secret `ARTCMS_API_KEY` (Vercel setting); off until it is set.
- Activity is posted to `ARTCMS_WEBHOOK_URL` as it happens, signed with
  the secret. Views from ArtCMS send no emails.
- Pictures are copied from ArtCMS into our private store (https only,
  allowed hosts in `ARTCMS_IMAGE_HOSTS`, default Supabase storage).
- Database: `supabase/migrations/20261202200000_artcms.sql` (applied):
  galleries.external_id, viewings.source and external_id,
  works.image_source, and two functions only the server can run.
  Salespeople and galleries are added automatically on first use.
- Spec for the ArtCMS side: `docs/ARTCMS.md`.
- Checks: `scripts/test-artcms.mjs` (19, passing; part of `npm test`) and
  `supabase/tests/artcms_test.sql` (14, passing).
- NOT yet tested: a real request through the live door, and picture
  copying, because the secret key is not set in Vercel yet.
- The staff pages (/staff) stay as a fallback until ArtCMS is connected.
- Resend and staff sign-in emails are no longer needed for this route.

#### Contact changes and merge (2 to 3 December 2026)
- Call request dialog restyled: ivory card on a dark room, soft buttons.
- Private views: email removed; WhatsApp and "Request a call" side by
  side; the card fits without scrolling.
- ARTCMS.md: one ArtCMS collection can have a unique link per collector.
- The ArtCMS link and the above merged into `main` on 3 December 2026 at
  the owner's request. The link stays off until `ARTCMS_API_KEY` is set.
- Agreed but NOT built yet (owner's decisions, 3 December): heart for
  keeping a work, plus and minus for zoom, "View in a room", "Next" and
  "Previous", contact removed from the card for Grove Gallery; removed
  features (call request, WhatsApp, email, show scale) kept as per-company
  switches; an admin page to list and set up companies.

### Owner page for companies, step 1: database (approved 3 December 2026)
- Each company (`galleries`) now has a state (Live, Being set up, Paused),
  where its artworks come from (by hand, ArtCMS, Shopify store, their own
  website) with an address field, and six switches: Keep a work, View in
  a room, Request a call, WhatsApp, Email, Show scale. New companies start
  as Being set up, by hand, with the first two switches on.
- Grove Gallery added: Live, ArtCMS, Keep a work and View in a room on.
  Its ArtCMS ID (`external_id`) is still empty and must be filled in
  before ArtCMS sends anything, or a second Grove Gallery would be made.
  The two test galleries are Being set up.
- Owner list (`owners`) with manish@artiscope.co.uk. A login only counts
  once it is linked by hand, so signing up with that email is not enough.
  Not linked yet: the owner creates the login in Supabase first.
- Only an owner can see all companies, add one, change settings or add
  people. Nobody can delete a company. The first screen's list comes from
  `admin_company_list()`, which gives counts only.
- `supabase/tests/admin_test.sql`: 18 checks, all pass.
- Nothing takes effect on the site yet (that is step 3).

### Owner page for companies, step 2: the screens (approved 3 December 2026)
- `/owner`: sign in with email and password. Only a login linked on the
  owner list gets in; anyone else sees "This page is for the owner".
  The owner's login is created and linked.
- All companies: the count, how many in each state, one row per company
  (state, artworks from, admins, private views this month), "Add a
  company". Live first, then being set up, then paused (owner's request).
- One company: name and look, six On or Off drop-downs, where artworks
  come from (only the field that choice needs shows), state, admins with
  "Add an admin", "Save changes". The ArtCMS ID field writes `external_id`.
- Code: `src/owner` (index.js wiring, screens.js the screens and checks),
  `src/data/owner-source.js`, `src/styles/owner.css`.
- Checked at 1440 and 390 wide from rendered screens, and 23 click-through
  checks in a browser against a stand-in database. This session could not
  run the dev server (no package installs), so the usual `npm run dev`
  screenshots were not taken; the owner tried the preview link.
- Logo is a web address for now (no upload). Colours are typed as codes.
- Still nothing takes effect on the room or the links (that is step 3).

### Owner page for companies, step 3: settings take effect (approved 3 December 2026)
- Paused: the company's links show the closed page, its admins can read
  and change nothing (enforced in the database) and see "This account is
  paused". ArtCMS cannot make new views for a paused company.
- Switches: the viewer's card and list show only what is on for the
  company; the server refuses call requests, kept works and shortlists
  that are off. Public shows are NOT changed by the switches yet.
- New work card: a heart to keep a work (red once kept), minus and plus
  to zoom (plus moves in, minus moves back; faded at each end), "View in
  a room" and "Return to the gallery", "Previous" and "Next". CLAUDE.md
  now allows these three icons on the work card only.
- Admin sign-in with email and password at /staff. The owner adds the
  admin, creates their login in Supabase with a temporary password, then
  selects "Link their login" on the owner page. The admin must choose
  their own password (10 characters or more) at first sign-in. The old
  emailed-link function (api/staff-sign-in.js) is no longer used by the
  page but is still in the code.
- Migrations: 20261203121500_company_state_takes_effect.sql and
  20261203123000_admin_logins.sql. supabase/tests/admin_test.sql has 27
  checks (23 run together before the last migration, the 4 linking
  checks run on their own after it).
- Checked from rendered screens at 1440 and 390 wide, 13 server and card
  checks and 13 click-through checks with stand-in data. NOT checked in
  the real 3D room by the builder (this session could not run it); the
  owner tried the preview link.
- Not done: logo and accent colour in the room (a logo from another site
  is blocked by the security header, so it needs an upload).

### Sign-in pages and wording (approved and merged 3 December 2026)
- Steps 1 to 3 of the owner page were merged to `main` on 3 December 2026
  (pull request 7).
- Wording, the owner's final choice for now: a company's team is "Staff",
  the software's owner is "Admin" (earlier the same day these were
  "Admin" and "Owner"). The person who opens a private view is a
  "viewer". Code and database names are unchanged (`staff`, `owners`,
  `src/owner`, `collector_name`).
- The admin area is at /admin. The old /owner address forwards to it.
- Two separate sign-in pages, no choice or link between them (the owner
  tried one page with a Staff or Admin choice first, then asked for two):
  /sign-in "Staff sign in" and /sign-in/admin "Admin sign in". /staff and
  /admin send signed-out people to their own page; signing out returns
  there. Where someone lands depends on who they are, so a staff login
  used on the admin page reaches the staff pages only.
- Code: `src/signin` (index.js, screen.js). The sign-in forms that were
  inside the staff and owner pages are gone.
- Checked from rendered screens at 1440 and 390 wide and 12 click-through
  checks with stand-in logins. Not checked with real logins by the builder.
- ArtCMS: parked at the owner's request until the developer sends the
  ArtCMS project address and publishable key. The agreed route is that
  the 3D gallery reads private views ArtCMS already holds (not built).
  Grove Gallery now has one staff member, added by hand.

### Removing artworks and companies (approved and merged 3 December 2026)
- Staff: "Remove this work" on a work's page (beside "Archive this
  work") and "Select works" in the library to remove several. A removed
  work and its picture go for good; it is taken out of any private views
  (the next work takes the main wall, and a view left empty is closed).
  Activity about that work goes; a call request about it is kept.
- Admin: "Remove this company" at the foot of a company's page. Only a
  paused company, never a protected one (Grove Gallery is protected), and
  the name must be typed. Works, pictures, private views, activity, staff
  and their logins go. Done by `api/admin-remove-company.js`, which checks
  the person's own sign-in; the database function refuses anyone else.
- The owner asked for the best choices and agreed: removed for good (no
  30-day hold), pause first, Grove protected, works removed everywhere
  after a warning. This replaces the earlier "no permanent delete".
- Migration 20261203131500_removals.sql; supabase/tests/removals_test.sql
  (20 checks). Server function: 10 checks with a stand-in database.
  Screens: 25 click-through checks with stand-in data.
- NOT checked by the builder: a real removal end to end, including
  pictures and logins being cleared from Supabase.

### "Your gallery" page for staff (approved and merged 3 December 2026)
- Removing artworks and companies was merged to `main` earlier the same
  day (pull request 9).
- New staff page /staff/gallery, "Your gallery" in the staff menu: gallery
  name, logo upload (PNG, JPEG or WebP up to 2 MB, kept in the private
  store under <company>/_brand/), main wall and accent as drop-downs of
  named colours plus "Another colour" for a colour code, a small live
  picture, and the six features shown read only.
- Colour lists (the builder's suggestions, accepted by default): wall Deep
  green, Aubergine, Ink blue, Charcoal, Terracotta; accent Brass, Copper,
  Silver grey, Ivory. An accent must be light enough for the dark button
  text (4.5 to 1), or the page asks for a lighter one.
- Viewers: the logo on the welcome page (on a small plaster tile), the
  accent in place of brass on their pages, the wall colour in the room.
- Admin area: the same logo upload and colour drop-downs (`src/look.js`
  is shared by both). A new company must be saved before a logo is added.
- Database: `update_my_gallery(p)` lets staff change only their own name,
  logo and two colours; the admin may read, add and clear pictures for any
  company. Migration 20261203150000_your_gallery.sql; test
  supabase/tests/your_gallery_test.sql (9 checks).
- Checked: 9 database checks, 4 server checks and 23 click-through checks
  with stand-in data, at 1440 and 390 wide. NOT checked by the builder: a
  real logo upload, and the accent and wall colour in the real 3D room.
- Left for later: the logo on the entrance wall inside the 3D room.

### Staff logins in one step (approved and merged 3 December 2026, with "Your gallery")
- Admin area, Staff section: "Add and create their login" adds a person
  and makes their login; a temporary password (three groups of four, no
  look-alike letters) shows once beside their name with "Copy" and "I
  have passed it on". "Reset their password" does the same later.
  "Create their login" covers people already listed. "Link their login"
  is gone.
- "Remove from staff": the admin chooses a colleague in the same company
  to take over the person's private views, or "Nobody, close them". With
  a handover the person's entry is deleted; with none, their open views
  are closed and their entry is kept, marked stopped, because closed
  views still name who prepared them. Their login is deleted.
- Why the handover: each staff member sees only the private views they
  made, so views left with someone who has gone would be seen by nobody
  and would still show that person's name and number to viewers.
- `api/admin-staff-login.js` (admin only; create, reset, remove). The
  password is in its answer only, never logged or stored. An admin's own
  login, and a login belonging to someone else, are never touched.
- Database: `staff.stopped_at`; `staff_login_details`, `staff_login_record`
  and `staff_remove` run only for the server and check the owner list;
  the companies list counts current staff only. Migration
  20261203152000_staff_logins.sql; test staff_logins_test.sql (15 checks).
- Checked: 15 database, 13 server and 16 click-through checks with
  stand-in data. NOT checked by the builder: a real login created in
  Supabase and a sign-in with the temporary password.

### Private views on a company's own website (approved and merged 3 December 2026)
- Admin area, on a company's page: "On their own website", On or Off,
  off by default, with the page address beneath it.
- Staff, "Your gallery": when the admin has switched it on, a section
  "On your own website" with two lines of code, "Copy the code", and a
  field for the address of the page the code was pasted into. Both staff
  and the admin can set the address (owner accepted the suggested
  choices with "go ahead").
- Once an address is saved, "Copy link" on a private view gives a link
  to the company's own page, and "Copy the direct link" sits beside it.
  One page serves every private view; the private code travels after a #
  so it is not sent to the company's website or its statistics.
- Safeguard: a framed private view opens only on the website saved for
  its company. Anywhere else it shows "This private view opens in its
  own window." Framed views use /embed/view/<code>; /view/<code> still
  refuses every frame.
- Shopify: a page template with a "Custom liquid" section holding the
  two lines, then a page using that template; save the page's public
  address (not the myshopify.com one).
- Database: `galleries.allow_own_website` and `website_page_url`
  (https only); `update_my_gallery` accepts the address only when the
  switch is on. Migration 20261203153500_own_website.sql; test
  own_website_test.sql (7 checks).
- Code: src/visit/embed-check.js, public/embed.js (`data-private-view`),
  src/look.js (`ownWebsiteCard`, `readPage`), a header rule for
  /embed/view in vercel.json.
- Checked: 7 database, 11 framing-rule and server, and 20 browser checks,
  including the code on a stand-in company website at a separate address.
  NOT checked by the builder: a private view opening inside the frame
  with a real link, and the code on a real Shopify store.
- Known limit: in Safari and some other browsers a framed page may not
  remember kept works between visits. "View full screen" avoids it.
- Code copied on the preview points at the preview address; copy it
  again from the live site.

### See it in your own room (approved and merged 3 December 2026)
- Owner's request: the viewer takes or uploads a photo of their own
  living room and sees the artworks on it. Owner chose the photo route
  (A) over a live camera, after asking which was best.
- New page /view/<code>/own-room. Three steps: take or choose a photo;
  drag a line onto something of a known width and type it (cm or
  inches), or "Size it by eye"; the work then hangs on the photo, can be
  dragged along the wall, and "Previous" and "Next" change the work on
  the same photo. The card also carries the heart.
- Reached by "See it in your own room" on the work card in the room and
  on each work in the list. On a computer the start page offers only
  "Choose a photo"; on a phone also "Take a photo".
- Privacy: the photo is held in the open page's memory on the viewer's
  device only. It is never uploaded or stored, and is gone on closing or
  reloading. Nothing new is collected except one activity type,
  `own_room` (the work and the time), which the owner approved with the
  feature.
- Admin area: a new switch, "Their own room", per company, off by
  default. Staff see "Tried in their own room" beside the work on a
  viewing's activity page. Public shows do not offer it yet; the demo does.
- Database: `galleries.allow_own_room`; `own_room` added to the allowed
  activity types. Migration 20261203170000_own_room.sql; test
  own_room_test.sql (5 checks).
- Code: src/visit/own-room.js (the screens), src/visit/own-room-fit.js
  (the sums), scripts/test-own-room.mjs (20 checks, part of `npm test`).
- Differs from the sketch: the card sits beside the photo, not over it.
- Checked: 20 sums, 46 click-through checks on the real pages at 1440
  and 390 wide with a stand-in picture file, 8 server, 5 database.
  NOT checked by the builder: a real camera on a real phone, the link on
  the work card inside the 3D room, and a photo taken at an angle (the
  size is right for things on the same wall as the measured object).
- Possible later: the simple live camera view; offering it in public shows.

### The modern room (approved and merged 4 December 2026)
- Built to docs/MODERN-ROOM.md and the agreed sample
  (reference/modern-room-agreed-sample.png). Used when a private view's
  room style is Modern; the classic room is unchanged.
- Smooth warm white walls 3m high with a shadow gap at the foot, a black
  upright on the left wall, a dark beamed ceiling with black track 75cm
  out from each wall and across the far end, one spotlight per work
  aimed just above it, soft shadows under frames and the plinth.
- Poured concrete floor, generated (not downloaded) by
  scripts/make-concrete.mjs into public/textures/concrete-*.jpg.
- Slim black frames with wide white mounts; a black plinth in place of
  the velvet bench. Exhibition title set smaller under the wall line,
  and left off if a tall work on the entrance wall would reach it.
- Shadows are soft painted ones, not real-time shadows, to keep phones
  smooth (as the brief asks).
- Demo links: /view/demo-modern and /view/demo-modernfour.
- Code: src/viewer/room.js (buildModernRoom), lighting.js, artworks.js,
  hang.js (frame style), layout.js (setRoomStyle), plinth.js, title.js,
  textures.js; src/visit/room.js passes the room style in.
- Checked: pictures beside the sample at 1440 and 390 wide
  (reference/modern-room-checks), classic room unchanged, no errors,
  `npm test` passes. Not checked: a real phone, the live site.
- Open questions (below) for the modern room.

### Standing distance on wide, short windows (fixed and merged 4 December 2026)
- Owner found that clicking a work on a wide but short browser window
  stood the viewer about 6m back, behind the bench. The work card was
  under half the screen's height, so it was taken for a phone card
  along the bottom. A card on the right now always counts as a side
  card; only a full-width card counts as the bottom. In src/visit/room.js.
- Checked with a copy of the owner's viewing (four works, 100 x 100 cm):
  5.9m before, 2.3m after; laptop and phone unchanged.

### Sign-in choice and the word "Member" (approved and merged 4 December 2026)
- The site's front address now shows a sign-in choice (owner picked
  sample B): "Member, Create and send private views." with "Sign in as a
  member", and "Admin, Manage companies and settings." with "Sign in as
  admin". Each opens its own sign-in page, unchanged apart from wording.
  The front address no longer opens the demo; /view/demo still works.
- Wording (owner's choice, 4 December 2026): a company's team are
  "Members" wherever it shows: "Member sign in", and on the admin pages
  (the list on each company, "Add a member", "Remove this member", the
  count on the companies list, pause and remove notes). Members' own pages
  and the emails never said "Staff". Code and database names unchanged.
- Code: src/signin (renderChoice), src/main.js, src/owner, src/staff/shell.js,
  src/styles/staff.css.
- Checked at 1440 and 390 wide; both buttons click through; member pages
  open for a test member. Admin pages checked by drawing them with
  made-up data, not with a real admin login.

### Sign-out, member details and "Your account" (approved and merged 4 December 2026)
- Signing out, from member pages or the admin area, always lands on the
  home page. Anyone signed out who opens a member or admin page is sent
  there too.
- Admin: "Change details" on each member (name, sign-in email, phone). A
  changed email moves their login; the password stays. An email already
  used by another member, another login or the admin is refused. Done by
  the server (api/admin-staff-login.js, action "details").
- Members: "Your account" (/staff/account) to change their own name and
  password. Admin: "Your account" (/admin/account), password only (the
  admin's name is shown nowhere). The current password is asked first.
- Database: migration 20261204120000_member_details.sql (applied). A member
  may change only their own name; email, phone, company and login are
  refused. Test member_details_test.sql (12 checks, all pass).
- Checked: member name saved and put back, wrong current password refused,
  a member refused by the server and by the database, sign-out, laptop
  and phone. The admin pages and a real password change were not checked
  by the builder; the owner tried them live on 4 December 2026: working.

### Back to the home page from sign-in (approved and merged 4 December 2026)
- Both sign-in pages have a quiet "Home" button (owner shortened it from
  "Back to the home page", 4 December 2026) above the heading, for anyone who chose Member instead of Admin or the other way
  round. Words, no arrow. Checked at 1440 and 390 wide.

### No underlined links; upright type everywhere (approved and merged 4 December 2026)
- Owner's choice: no underlined links. The quieter actions on member,
  admin, sign-in and viewer pages are soft, flat, fully rounded buttons in
  a light tone (lighter still on a toned card). The room's glass panels
  keep their raised soft buttons. Titles show a colour change on hover
  instead of an underline. The line under the current menu item stays.
- All lettering is upright (CLAUDE.md), settled in one rule in base.css;
  older italic styles (personal note, preview card, room captions) no
  longer show as italic.
- Checked at 1440 and 390 wide: My viewings, Works library, Create, Your
  gallery, welcome, list, the room's work card.

### Modern room questions answered (approved and merged 4 December 2026)
- Far wall: takes the company's chosen wall colour; the other walls stay
  white. A company with no colour chosen keeps an all-white room.
- Living room behind "View in a room": unchanged for both room styles.
- Concrete floor: keep the generated one; nothing downloaded.
- "Your gallery" Colours line now reads "The walls and floor are set by
  the room style you choose. You choose the main wall and the accent."
- Checked at 1440 and 390 wide in the modern demo (deep green far wall).

### Preview and send; logo on the welcome page; logo colours (approved and merged 4 December 2026)
- Create a private view: "Preview what they will see" opens the real
  welcome page, room and list in a new tab from what is on the form, at
  /view/preview. Nothing is created, saved or recorded; a bar at the top
  says so, with "Close preview". The server (api/preview.js) builds it with
  the same code as real links (shapeRecord in api/_lib/viewing-data.js),
  only for a signed-in member and only with their own company's works.
- After creating: "Send by email" and "Send by WhatsApp" open the member's
  own app with the owner-approved message (subject "A private view for
  you"); "Copy link" and "Preview again" stay. The site sends nothing.
- Welcome page: the company logo replaces the lead artwork, on the page's
  own dark background (owner's choice); without a logo, the gallery name.
- Viewer pages take colours from the logo (src/visit/logo-colours.js): a
  deep shade of its main colour as the background, its colour as the
  accent unless the company chose its own (house brass counts as not
  chosen), and a tile behind the logo only when it needs one.
- Checked with the test company (Zen Xander) and the demo at 1440 and 390;
  a test view made for the send page was deleted. Not seen for real:
  Grove Gallery's logo colours.

### Change works on an open view (approved and merged 4 December 2026)
- "Change works" on each open view in My viewings
  (/staff/viewings/<id>/change): the Create page with the current works
  ticked. Add, remove, reorder, choose the lead, change the note, title,
  prices, room and closing date; preview first. Same link, same viewer's
  name. Closed views cannot be changed (the page offers "Duplicate it").
- After saving: "Let them know by email / WhatsApp" with the owner-approved
  message (subject "New works in your private view"); the site sends nothing.
- Database: update_viewing (migration 20261204150000_update_viewing.sql,
  applied), runs as the member, all or nothing. Test update_viewing_test.sql
  (6 checks, all pass).
- Checked end to end with a throwaway view (created, changed, seen as a
  viewer through the server, then deleted); laptop and phone.

### Standing distance, gentle zoom, clockwise tour (approved and merged 4 December 2026)
- At a work the viewer stands further back: the work fills about two
  thirds of the clear view, never closer than 1.8m (navigation.js).
- Zoom "+" and "-" move in four even steps each way, from the usual place
  to about 75cm; "+" switches off at the closest (index.js, zoomTo).
- The tour goes clockwise: after the lead on the far wall, down the right
  wall, across the entrance wall, into the living room, up the left wall
  (hang.js). Views already live re-hang this way; the order stays the
  member's.
- Checked in the demo at 1440 and 390 wide.

### Night studio, step 1: admin area and the way in (approved and merged 4 December 2026)
- Brief: docs/NIGHT-STUDIO-THEME.md (samples in reference/night-studio).
  The twelve colours are named in src/styles/tokens.css (--night-*).
- Admin area (src/styles/owner.css, "Night studio" section): black page,
  cream main content, charcoal supporting cards, one orange button per
  screen; Live orange, Being set up sand, Paused black. Every admin
  screen: companies, one company (members, Change details, password box,
  remove), add a company, Your account, the two plain screens.
- The home page and both sign-in pages (class `night`, staff.css): black
  page, form on a cream card, orange Sign in; Member choice on cream,
  Admin on charcoal.
- Error colour settled (owner approved): #9a3f2b on cream (5.6 to 1),
  #e88a72 on black or charcoal (7.7 to 1).
- Checked: every text on every themed screen measured, lowest 5.37 to 1;
  demo welcome, list and room unchanged; 1440 and 390 wide beside the
  samples. Admin screens drawn from the real templates with made-up data
  (no admin login here).

### Night studio, step 2: the members' pages (approved and merged 4 December 2026)
- Every member page (class `night` on the shell and plain screens,
  staff.css "Night studio: the members' pages"): black page and top bar,
  orange line under the current menu item; views, create steps, Your
  gallery and account cards, the work form, activity rows on cream with
  black quiet buttons; works library tiles in charcoal; the message after
  creating on charcoal. One orange button per screen.
- The create page's "What they will see" card now shows the company's own
  wall colour. The aubergine accent is gone from these pages.
- Checked: every text on eight member pages measured, lowest 5.73 to 1;
  demo welcome and list unchanged; 1440 and 390 wide. A throwaway view made
  to picture the page after creating was deleted.
- CLAUDE.md now records Night studio in its colour and design sections
  (step 3 of the brief).
- Night studio merged to `main` on 4 December 2026 (owner pushes).

### Sign-in pages, owner's corrections (approved and merged 4 December 2026)
- Home page: Admin now looks the same as Member, cream with an orange
  button (owner's choice; two orange buttons on this one screen).
- "Private views" above the sign-in headings is set in the heading's
  lettering (semibold, sentence case, cream), not small orange capitals.
- Fixed: the field labels on the sign-in forms had turned cream on the
  cream card in step 2 and could not be seen. Now black (16.3 to 1).

### Design rules tidy-up (approved and merged 4 December 2026)
- Every spacing value in the styles is on the house scale (118 were off).
  Page edges and large gaps step once at 768px instead of growing with the
  window: --gutter 24/48, --step-s 24/32, --step-m 32/64, --step-l 48/96,
  --step-xl 64/96 (tokens.css).
- Text boxes identical everywhere (end of staff.css): label 14px medium,
  8px above; box 48px tall, 16px padding, 16px text, 12px corners; hint
  14px. The personal-note box is 16px like the rest.
- Titles at 1.0 to 1.1 line spacing; one-off colours in the admin and
  member styles replaced with house colours. The "Home" button is cream
  with black words so it reads as a button (owner's request).
- Checked by measuring every page at 1440 and 390: type sizes, spacing,
  text boxes, letter spacing, contrast; all pass.
- Left on purpose: about 29 one-off colours on the viewers' pages and room
  (glass panels, viewer messages); a separate sample if the owner wants.

### Walking like a person in the room (approved and merged 4 December 2026)
- Pace about 1.3m a second, gentle start and stop, at most 6 seconds
  (index.js walkTo). You look where you walk, then turn to the work over
  the last couple of metres; longer walks finish head-on through a point
  straight out from the work.
- A barely-there step, under half a centimetre, back to eye height on
  arrival; off with reduced motion.
- Where you stop (navigation.js standPoint): about one and a half times
  the work's diagonal, never under 1.5m, and the work at most 40 to 55% of
  the clear view (small works keep more wall round them). Laptop: large
  180 x 120 about 3.8m, small 40 x 50 about 2.1m.
- The card eases away as you set off and rises back into place over the
  last half second of the walk.
- Checked in the demo at 1440 and 390. The feel of the walk is for the
  owner to judge by walking it.

### Company logo at the top of member pages (approved and merged 4 December 2026)
- The top of every member page shows the company's logo on a small cream
  tile (staff/shell.js, .staff-logo), linking to My viewings; the company
  name shows when there is no logo. The picture link is fetched once per
  visit (staff/index.js).
- The logo's backing is read from the logo itself (visit/logo-colours.js):
  light lettering sits straight on the black (Grove), dark lettering on
  cream, a logo with its own box keeps that colour.
- Checked at 1440 and 390 with the test company, and with Grove's logo.

### Scroll and pinch to zoom (approved and merged 4 December 2026)
- At a work: scroll up to lean in a step, down to step back (mouse wheel
  or trackpad, one step per flick); on phones and tablets spread two
  fingers to lean in, pinch to step back. The minus and plus buttons stay.
  Scrolling or pinching elsewhere in the room does nothing (index.js).
- Zoom steps are quick (under 1.5 seconds), not a walk; walking keeps its
  slower pace. "Looked closer" is recorded once per lean-in, by any method
  (visit/room.js).
- Checked at 1440 (scroll) and 390 (simulated pinch). A real phone is
  still to try.

### Stepping back from a work you walked up to (approved and merged 4 December 2026)
- When a viewer has walked up to a work freely and clicks it, they ease
  slowly back from where they are (about two to four seconds), turning a
  little squarer, eyes kept on the work, then the card shows. From across
  the room, from behind, or with Next, the usual walk is unchanged
  (index.js walkToWork, walkTo "gentle").
- Checked: from 1.3m at an angle to about 4m, the view never more than a
  degree off the work.

### Smooth walk into the living room (approved and merged 4 December 2026)
- Fixed the shake on "View in a room": the head-on finishing point sat
  behind the doorway, so the route doubled back and the view swung. The
  head-on point is now used only when the route carries on through it.
- On every walk the head turns no faster than about 100 degrees a second,
  and a turn still finishing on arrival completes gently (index.js).
- Checked frame by frame at 1440 and 390: no reversals, no fast turns,
  about 6 seconds into the living room.

### Easier "Add a work" (approved and merged 4 December 2026)
- "Save and add another" keeps the artist, year, medium, frame and price
  for the next work (this visit only); title, size and picture start
  empty. Only "Save work" is orange.
- Up front: picture, title, artist, size, framed and frame colour. Year,
  medium, price, link and notes under "More details (optional)".
- Size: width and height with a cm or inches choice; "100 x 80" or
  "39 x 31 in" fills both; the height follows the picture's shape until
  typed by hand; inches saved as centimetres.
- Artist names already in the library are offered as you type; an empty
  title starts from the picture's file name (camera names skipped).
- Code: src/staff/works.js (parseSize tested by hand), staff.css.
- Checked by adding a real test work with "Save and add another" (then
  removed with its pictures), at 1440 and 390.

### Add several works at once (approved and merged 4 December 2026)
- "Add several works" beside "Add a work" in the library
  (/staff/works/batch, src/staff/works-batch.js). Choose or drag up to 30
  pictures; give the artist, medium, year, unit and frame once; each
  picture gets a card with a title (from the file name) and a size (the
  height follows the picture). "Save all N works" checks every card first
  and marks any with a problem; while saving it counts "Saving 2 of 3";
  a failed one stays marked to retry.
- Checked by saving three throwaway works in inches (stored correctly in
  centimetres with their pictures), then removing them and their pictures;
  1440 and 390.

### No head spin between works (approved and merged 4 December 2026)
- Walking from one work to the next, the view turns once, the short way,
  in one direction only, settled a little before arrival; it no longer
  looks along the route and back (owner: it felt like a head spin). Along
  one wall there is no turn at all. The calm turn limit (about 100
  degrees a second) stays (index.js stepWalk).
- Measured through the whole demo tour at 1440 and 390: no change of
  turning direction on any step.

### Calmer work card (approved and merged 4 December 2026)
- The card beside a work in the room shows less at once (owner: too many
  on the screen). Top row: "1 of 17" with zoom out, zoom in and the heart
  together. Then title, artist and year, one line of details (size,
  framed, medium), the price if shown, "Speak to [name]", and two quiet
  buttons: "View in a room" and "More".
- "More" opens "See it in your own room", "Show scale" and "View full
  details"; it then reads "Less" (room.js workBody and onClick, visit.css).
- Checked at 1440 and 390, with "More" open and closed.

### Calmer My viewings list (approved and merged 4 December 2026)
- Each viewing shows one dark button for the likeliest next step: "See
  their visit" when a viewer needs you, "Copy link" when open, "See
  activity" when closed (public shows: "See activity" is not offered, so
  "Copy link"). A lighter "More" opens the rest on a row below and then
  reads "Less" (owner: too many buttons). The name still opens activity
  (viewings.js acts, staff.css).
- Checked at 1440 and 390, with "More" open and closed.

### Clockwise turns and "All works" in the room (approved and merged 4 December 2026)
- A big turn (over about 150 degrees) now goes the way the tour goes:
  clockwise on "Next", the other way on "Previous". The half turn from the
  last work on the right-hand wall to the living room sofa could swing
  anticlockwise before (index.js walkTo `spin`, goTo).
- The work card's bottom row reads "Previous", "All works", "Next". "All
  works" lists every work (picture, title, artist, "you are here"); picking
  one walks straight to it the shorter way round; "Back to this work" or
  Escape closes the list (room.js openPicker, visit.css .works-picker).
- Checked at 1440 and 390: the turn measured clockwise throughout; picking
  work 13 from work 4 walked there.

### Try another work in the living room (approved and merged 4 December 2026)
- After "View in a room", the card reads "In the living room" and shows
  "Try another work here": small pictures of every work that fits above
  the sofa, the one on the wall outlined and kept in view. Tapping one, or
  "Previous work" / "Next work", swaps the picture with a soft pale fade
  and no walk (index.js swapAtHome, inLivingRoom; room.js homeChoices,
  stepHome; visit.css .home-strip, .viewer-fade--soft).
- "Back to the gallery" sits beside "More" (the three bottom labels were
  too wide together): a visitor walks back to its own place; the sofa's
  own work carries on with the tour.
- Checked at 1440 and 390: swap kept the camera still; Next work moved on;
  Back to the gallery walked to work 13 with the usual card.

### Entrance foyer, slim frames and calmer walking (approved and merged 4 December 2026)
- Visitors arrive in a foyer (src/viewer/entrance.js), the same for every
  company and both room styles, black and silver (owner's choice): black
  polished plaster walls with flush steel inlays and hidden light lines
  washing them, a halo-lit steel portal, black lacquer doors standing open
  with long steel pulls, soft black marble floor, nickel wall lights, a
  long backlit ceiling panel, silver halo-lit lettering of the company
  name and exhibition title above the doorway (title.js), and a real red
  runner that stops at the threshold.
- Black velvet curtains close the doorway, so nothing of the gallery shows
  from the foyer. They part slowly as the visitor walks in, and close
  again when they leave by the "Exit" sign over the doorway inside the
  gallery (selecting it walks back out to the foyer).
- "Begin the tour" and "Look around freely" walk slowly along the runner
  through the doorway (about 1.6m a second, at most 11 seconds).
- The entrance wall is split either side of the doorway (hang.js
  `entrance` and `entrance-left`, DOOR_CLEAR); panelling, skirting and
  room walls are cut round it. The title is no longer inside the room, so
  panel mouldings can no longer cross it.
- The arrival panel tells visitors about the exhibition from what we hold:
  who it is for, the title, "Works by" the artists, the number of works
  and closing date, and the salesperson's note. No new "About" text field
  (owner's choice).
- Frames fit the work exactly: 2cm mitred mouldings, 4cm deep, no mount,
  picture 6mm back with a faint inner shadow; oak with real grain, satin
  black, white and burnished gilt. Both room styles.
- Selecting the floor stops at least 1.7m short of the wall ahead
  (navigation.js calmStop).
- In the living room the top button reads "Back to the gallery": a visiting
  work goes back to its own wall with the visitor; otherwise the visitor
  walks out and stops inside the gallery looking down the room. Free
  walking there also offers "Back to the gallery".
- First-time walking guide in the panel ("Moving round the room", five
  lines including the Exit sign) with "Got it"; afterwards one quiet line
  (localStorage `pv-walk-guide-seen`).
- Checked at 1440 and 390 in both rooms. The two foyer lights could not be
  measured reliably in the preview; worth a check on a real phone.

### Entrance redesigned as a white lobby with a black portal (approved and merged 4 December 2026)
- The owner found the black and silver foyer "ugly" and low on premium
  feel, and chose option B of three samples drawn in the modern room's
  manner. It replaces the black and silver foyer described above (no red
  runner, doors, marble, steel or glowing lines any more).
- Foyer (entrance.js): warm white walls to 3.3m with their own soft base
  light, a dark beamed ceiling with a black track and two spotlights, a
  poured concrete floor, a tall deep black portal set off-centre (the
  doorway moved to x 0.15 to 1.55, layout.js `door`), and a low black
  bench on a recessed base (an obstacle for free walking).
- The exhibition is wall text to the left of the portal (title.js): the
  company name in spaced capitals, the title large over one or two lines,
  and "Works by" the artists, left-aligned, black on white, in the
  spotlight's oval of light.
- The black velvet curtains now hang deep inside the portal; they still
  part on the walk in and close on Exit. Inside the gallery the doorway
  has a slim black frame and the black "Exit" plate.
- Concrete textures now load for both room styles (the foyer uses them).
- On narrow screens the visitor arrives further back (`entrance.zNarrow`)
  so the wall text and portal fit above the panel.
- Checked at 1440 and 390: arrival, walk in through the portal, the view
  back from inside.

### Welcome in the lobby, walk in on its own, leave to the welcome page (approved and merged 4 December 2026)
- The lobby panel greets the visitor: "Welcome to [company], [viewer]"
  ("Welcome to [company]" for a public show), the exhibition title above
  in small capitals, then the artists, works and closing date, and the
  salesperson's note.
- After about 9 seconds the visitor is walked in through the portal on
  their own, the curtains parting; "Go in now" goes straight away
  (visit/room.js autoIn). Inside, the walking guide and "Begin the tour".
- Selecting the "Exit" plate, the doorway or anything seen through it
  from inside leaves: a few steps to the doorway, a fade, then the
  welcome page (viewer state mode 'left'; index.js leaveGallery).
- Entering again after leaving starts afresh in the lobby, curtains drawn
  and the tour from the beginning (viewer.returnToLobby).
- Checked at 1440 and 390, including leave and enter again.

### Welcome on the lobby wall, choice card inside (approved and merged 4 December 2026)
- No card in the lobby (owner's request). The wall text (title.js) now
  carries the welcome under the title and artists: "Welcome, [viewer]"
  (left out for a public show), the salesperson's note (up to five lines)
  and their name with the gallery's. Passed in as `welcome` through
  createViewer and buildEntrance. Screen readers get the same words from a
  visually hidden block in the lobby.
- The visitor is still walked in on their own after about 9 seconds; the
  walk now ends in a new mode 'inside', where a card asks "How would you
  like to see the works?" with "Begin the tour" and "Walk around freely"
  (which brings up the walking guide).
- Lobby framed closer and level (entrance z 6.7, phones 8.1) now nothing
  covers it; lettering enlarged. Fixed the note losing every letter "s".
- Checked at 1440 and 390.

### Tooltips on every button in the room (approved and merged 4 December 2026)
- Hovering with a mouse, or moving to a control with the keyboard, shows a
  small dark label just above it, after a short pause, saying in words
  what it does (src/visit/tips.js, .room-tip in visit.css). The wording
  follows the moment: kept or not, in the living room or the gallery,
  More or Less, Begin or Continue.
- Also on the "See it in your own room" page. The native title tooltips
  on the zoom and heart buttons were removed so only one label shows.
- Touch screens have no hover, so they see none; icon buttons keep their
  names for screen readers.
- Not yet: labels for things in the 3D room itself (the Exit sign, the
  works).

### Shorter welcome in the lobby (approved and merged 4 December 2026)
- The lobby wall shows only the company name and "Welcome, [viewer]"
  ("Welcome" for a public show); the title, artists and note are no
  longer lettered there (title.js). The note stays on the welcome page;
  the title and number of works are on the card inside.
- The walk in starts 2 seconds after the lobby appears (was 9).
- Checked at 1440 and 390. The walk itself takes about 6 seconds.

### Classic room as a laylight hall (approved and merged 4 December 2026)
- Owner found the classic room basic beside the modern one and chose
  option A of three samples.
- Ceiling (room.js laylightCeiling): pale plaster with a long frosted
  glass laylight in a 50cm well down the middle (LAYLIGHT), fine glazing
  bars gathered into bays. The dark ceiling, its round downlights and the
  shadow gap are gone; the per-work ceiling cans stay.
- Walls a warm off-white (CLASSIC_WALL #ece6db) for the gallery, deep
  stepped cornice, honed dark stone skirting (panelling.js `stone`).
  Feature wall still the company's colour.
- Gallery floor: pale oak in wide boards running down the room (canvas
  texture, BOARD_TILE 4m); the living room keeps its herringbone.
- Bench: deep brown leather, button-tufted, on brass feet (bench.js).
- Daylight fill: hemisphere #fbf8f2 / #8a7258 at 2.2.
- Possible refinements: the laylight grid on phones, and a richer floor.

## Next
- Order agreed with the owner: emails to staff (needs an email service
  account the owner must approve); a set-up guide for a new company's
  staff; ArtCMS when the owner returns with its project address and
  publishable key. Also left: the logo on the entrance wall in the room.
- Nothing is waiting on `premium`; everything above is merged to `main`
  (owner pushes).
- Done 2 December 2026: code uploaded to the private GitHub repository
  Artiscope/private-gallery-views (branch main).
- Done 2 December 2026: live on Vercel at
  https://private-gallery-views.vercel.app (deploys automatically from
  GitHub main). Live checks (41) pass against it; security headers,
  robots rules and test-only pages checked. Owner tested on a real phone
  over mobile data: works well.
- Owner: add SITE_URL in Vercel if not done.
- Owner: decide on Supabase Pro before real collectors use it.
- Owner: web address, real gallery and salesperson details; then run
  `npm run clear-test-data -- --yes` and add the real gallery and staff.
- Owner: Resend account, sender address, test address; activity keep period.
- Owner: find who owns ArtCMS's Lovable project and get its agreement and
  access; set `ARTCMS_API_KEY` (and later `ARTCMS_WEBHOOK_URL`) in Vercel;
  then a real end-to-end test and the ArtCMS-side changes in docs/ARTCMS.md.
- Possible later: real scanned furniture models, and light baked in
  Blender, if the trial shows the room needs them.

## Decisions
- Contact on the work panel will follow the brief (email, WhatsApp,
  request a call), not the reference's single "Enquire" button.
- No floor plan link for now (it appears in the reference but not the brief).
- Floor is herringbone (brief) rather than the reference's large boards.
- Ceiling keeps the two rows of round downlights from the reference.
- Free walking built in stage 3 alongside the tour.
- The tour waits at each work until the visitor chooses "Next work".
- Viewings have an optional exhibition title (`exhibition_title`); add it
  to the viewings table in stage 6.
- Gallery name hidden in the room on phones narrower than 420px.
- One "Enquire about this work" button reveals the three contact choices.
- Scale figure is 175cm. Message wording as drafted in stage 4 (in
  `src/visit/contact.js`).
- Keep and Enquire added to the list view.
- Walls white (#f4f2ee) and natural oak floor (#b4895c); feature wall
  stays aubergine.
- Struggling phones get quietly lowered quality rather than a prompt.
- Supabase project created on the free plan (owner approved).
- Staff sign in with an emailed link, no passwords.
- Call request emails built but switched off until stage 7.
- Stage 6 done in two halves.
- New activity type "shortlist_sent" added to the brief's list.
- Resend chosen for email; owner creates the account later.
- Public shows: no prices, findable by search engines, nothing recorded,
  enquiries to a general gallery address (suggested defaults, accepted).
- Owner already has a GitHub account.
- No swipe gestures; words only for moving between works.

- Premium: staff pages light (gallery white), collectors keep the dark
  evening room (owner's choice).
- Premium: main button on a work reads "Speak to [Salesperson name]"
  (owner's choice).
- Premium: fonts Newsreader and Hanken Grotesk (owner's choice, pairing B).
- Premium: Neutral tone mapping instead of AgX, so the white reads white.

- Living room: quiet luxury style (sample B), herringbone oak, no sound,
  footsteps icon supplied by the owner, room grows with the viewing, 15
  works at most (owner's choices).

- SaaS for other galleries: wanted, but after the premium version is
  finished and trialled. Owner has more to add first.

- Owner page: sign in with email and password; the owner creates their
  own login in Supabase (owner's choice, 3 December 2026).
- Wording (3 December 2026): the people in each company who sign in and
  create private views are called "Admin", not "Salesperson". The page
  only the owner opens is the "Owner page" at /owner (suggested default;
  the owner said names can change later). The ArtCMS link still uses the
  word "salesperson" in the data it receives; that is not shown to anyone.
- No permanent delete of a company; pausing is the way to stop one.
- Wording (3 December 2026): the person who opens a private view is a
  "viewer" on the owner and admin pages (was "collector"). Code and
  database names keep `collector_name`.
- The product's goal, in the owner's words (3 December 2026): a handy
  tool for companies to set up their own gallery, white labelled by the
  owner, sitting in their website, Shopify or own CRM, with each
  company's own customisation. For Grove: send a link, the viewer walks
  the gallery and likes works, then the conversation continues by phone.

## Open questions for the owner
- Privacy line wording on the welcome screen. Current text: "This view
  notes which works you look at, so [Salesperson name] can help you.
  Privacy notice."
- List view shows every work at the same size. Proposed: keep it, and let
  the 3D room carry the sense of scale.
- Mistyped-link page has no button. A gallery-wide contact address could
  be added there.
- A test email address and WhatsApp number, to try those buttons for real.
- Real privacy notice URL, and how long to keep activity (brief says
  [12 months, to confirm]); the clear-out waits for this.
- Which address emails come from (for example viewings@yourgallery.com).
