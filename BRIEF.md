# Private gallery views: full build brief (version 2)

## What this is
A website where a salesperson sends a collector or investor a private
link, and the collector walks through a premium gallery room in their
browser to see a chosen set of artworks at true size, as if visiting
in person, from home.

Two kinds of people use it:
- The collector: taps a link, is inside the gallery in seconds.
  No login, no app, nothing to learn.
- The salesperson: picks works, adds the collector's name, copies a
  link. Under a minute, no training.

One codebase serves many galleries. A public "show" mode and a
Shopify embed come last.

## Ease of use rules (these beat every other choice)
- A collector must never need instructions. Every screen has one
  obvious next move, written as words.
- The guided tour is the default. Free walking is optional.
- It must open and feel smooth on a phone, from a link in email or
  WhatsApp.
- The salesperson page fits on one screen and uses plain words.
- If anything fails (slow phone, no 3D, closed link), show a calm,
  helpful page, never an error code.

## The collector's visit
1. Welcome
   "A private view for [Collector name], prepared by
   [Salesperson name]." Optional personal note. One button:
   "Enter the gallery". A text link: "View as a list".
   The room loads behind this screen.
2. Guided tour (default)
   The camera walks from work to work in the order the salesperson
   set and pauses at each. Controls are words: "Next work",
   "Previous work", "Look around freely".
3. Standing at a work
   True size, properly lit. Panel with title, artist and year,
   medium, size, framed, and price (only if the salesperson chose
   to show prices).
   - "Look closer" moves up to the surface to see detail.
   - "Show scale" adds a faint standing figure beside the work.
   - "Keep this work" adds it to their shortlist.
4. Speak to the salesperson (on every work, all three offered)
   - "Email [Name]": opens their email app, work already named.
   - "WhatsApp [Name]": opens WhatsApp with a message already
     written naming the work.
   - "Request a call": short form with phone number and a
     preferred time. Saved, and the salesperson is emailed.
5. Shortlist
   A simple page of the works they kept, with "Send my shortlist
   to [Name]" in one tap.
6. Free walking (optional)
   Drag to look, select the floor to walk, select a work to stand
   in front of it.
7. List view
   Every work with image and details. Also the fallback when 3D is
   not available.
8. Closed link
   After the end date: "This private view has closed. Contact
   [Name] to arrange another."

## The salesperson's side (staff login required)
1. Works library
   Works are entered by hand to begin with: a form with image
   upload, title, artist, year, medium, width and height in cm,
   framed, frame colour, price, link, notes. Edit and archive.
   Build this behind a clean data layer so that a later link to
   internal software can supply works instead, letting the
   salesperson pick straight from that tool. Each work has
   "source" and "externalId" fields ready for that. Do not build
   the integration now.
2. Create a private view (one screen, three steps)
   - Collector's name and an optional personal note.
   - Tick the works, drag to set the order, choose the lead work.
   - "Create private view", then "Copy link".
   Options: show or hide prices, end date (default 30 days).
3. My viewings
   A list of the salesperson's viewings: collector, date sent,
   status (not opened, opened, closed), with "Copy link",
   "Close now" and "Duplicate for another collector".
4. Activity (per viewing)
   - First opened and last opened.
   - Which works they stood at and for roughly how long.
   - "Look closer" used, shortlist, and any contact made.
   - An email to the salesperson the first time the link is
     opened, and when a shortlist or call request arrives.

## ArtCMS (added 2 December 2026)
- The gallery's salespeople work in ArtCMS (artcms.io). Each has their own
  access and their own clients. They create private views there; ArtCMS
  sends the details to this site and receives the link. See docs/ARTCMS.md.
- Salespeople are notified inside ArtCMS, not by email from this site.
- The salesperson's name, email and number come from ArtCMS with each view
  (the number is the one held in HubSpot). No other personal data is added.
- Grove Gallery first; other galleries later, each with its own name.
- The staff pages below stay as a fallback until ArtCMS is connected.

## Privacy and security
- Each link is long and unguessable (at least 22 random
  characters), for example /view/k7Qm2xPz9dTr4LwB8nYc5a.
- Private view pages are not indexed by search engines.
- Collectors never talk to the database directly. Their page reads
  one viewing through a server function, by token.
- Row level security on every table. Staff see only their own
  gallery's data.
- Activity tracking is personal data. Record only what is listed
  above: no location, no device fingerprint, no advertising
  trackers. Show a one line notice on the welcome screen with a
  link to [PRIVACY NOTICE URL]. Delete activity after
  [12 months, to confirm].
- Secret keys live in environment variables only, never in code
  and never committed. The service key is used on the server only.
- Ask me before creating any account, project or paid resource.

## The room
- One main room about 12m by 8m, ceiling 4m, plus a side room about
  5m by 5m reached through a wide opening. No doors.
- Main walls warm off-white plaster. End wall deep aubergine for the
  lead work. Dark herringbone oak floor with a soft sheen.
- A shadow gap with a faint warm glow where walls meet the ceiling.
- A low green velvet bench with brass feet in the main room.
- Lighting mood: private viewing after hours. Dim room, a warm pool
  of light on each work, a slim brass picture light above each one.
- Performance: do not give every artwork a real shadow-casting
  light. Use a few real lights for the room, and fake each light
  pool with a soft additive glow texture on the wall. Bake or fake
  contact shadows under frames and the bench. No real-time mirror
  on the floor: suggest reflections with a low-roughness material
  and an environment map.
- Colour: sRGB output, filmic tone mapping, artwork images shown
  true to their file colours (not washed out by room lighting).
  Tell me how you handled this.
- The room adapts to the number of works: a viewing of 4 works
  uses the main room only and spaces them generously; 15 to 20
  uses both rooms.

## Artworks
- Hung at true scale from widthCm and heightCm. Centre of each work
  at 150cm from the floor.
- Each gets a slim frame (colour from its record, or none) and a
  soft shadow on the wall.
- Auto-hang: place works along the walls in tour order with at
  least 80cm between frames, lead work on the feature wall, largest
  works on the longest walls.
- Load a small image first, then the large one when the visitor
  reaches the work. "Look closer" loads the largest version.
- Image sizes made on upload: thumb (600px), large (2000px),
  detail (4000px, only if the original is that big).

## Movement
- Guided tour: smooth walk between works, about two seconds, with a
  gentle ease. Never spin the camera quickly.
- Free walking: drag to look, select the floor to walk (a glowing
  ring shows where you will stand), select a work to walk to it.
- Keyboard: left and right keys move between works, Escape steps
  back, Tab reaches every control.
- Stay inside the walls. No walking through the bench.
- Respect "reduce motion": cut to positions with a short fade.

## How it is built
- Viewer: Vite + three.js, plain JavaScript modules, in /src/viewer.
- Database, staff login and image storage: Supabase.
- Hosting and server functions: Vercel.
- Stages 1 to 5 run from local JSON files only, so the room can be
  built and judged before any database exists. Stage 6 swaps the
  data source to Supabase without changing the viewer.

## Data (tables from stage 6)
- galleries: id, name, logo, accent colour, feature wall colour,
  privacy notice url.
- staff: id, gallery_id, name, email, phone, whatsapp number.
- works: id, gallery_id, title, artist, year, medium, width_cm,
  height_cm, framed, frame_colour, price, url, image paths,
  source ("manual" for now), external_id, archived.
- viewings: id, gallery_id, staff_id, token, collector_name, note,
  show_prices, ends_at, closed_at, created_at.
- viewing_works: viewing_id, work_id, position, is_lead.
- events: id, viewing_id, work_id (optional), type (opened,
  stood_at, looked_closer, kept, contact_email, contact_whatsapp),
  seconds (optional), created_at.
- call_requests: id, viewing_id, work_id (optional), phone,
  preferred_time, created_at.

For stages 1 to 5, mirror this shape in
/public/demo/viewing.json with 17 placeholder works: flat abstract
colour compositions you generate yourself, sizes from 40cm to
180cm. Do not use real artists' work.

## Folder layout
    /reference            sample screenshots to match
    /public/demo          demo viewing (JSON + images)
    /public/fonts         self-hosted fonts
    /src/viewer           the 3D room (room, lights, hang, movement)
    /src/visit            welcome, tour, panel, shortlist, contact
    /src/staff            login, works library, viewings, activity
    /src/data             data layer (JSON now, Supabase later)
    /api                  server functions (viewing by token, events,
                          call requests, emails)
    /supabase             table definitions and security rules
    README.md             how to run, deploy, add a gallery
    PROGRESS.md           what is done, what is next, decisions

## Stages (stop after each and wait for "go ahead")
1. Foundations: project setup, fonts, colours, demo data, welcome
   screen and list view, no 3D yet.
2. The room: geometry, materials, lighting, bench, camera.
   No artworks yet. Match /reference/entrance.png.
3. Hanging and the guided tour: works at true scale, frames, light
   pools, auto-hang, walk from work to work.
4. Standing at a work: details panel, look closer, show scale,
   shortlist, the three contact options (email and WhatsApp work
   now; call request saves locally until stage 6).
   Match /reference/artwork.png.
5. Phone pass: touch, speed, loading screen ("Hanging the works,
   9 of 17", no spinner), fallbacks, reduced motion.
   CHECKPOINT: this is the version to show the sales team.
6. Private views: Supabase tables and security rules, staff login,
   works library, create a private view, personal links, end
   dates, closed page, call requests saved and emailed.
7. Activity: record events, the activity screen, emails to the
   salesperson on first open, shortlist and call request.
8. Deployment to Vercel, README, then public show mode and the
   Shopify embed (one script and one div).

## Done means
- A salesperson with no training can create and send a private
  view in under a minute.
- A collector on a phone can open the link, tour every work and
  contact the salesperson in under two minutes, without reading
  any instructions.
- A closed or mistyped link shows a calm page, never an error.
- No one without the link or a staff login can see a viewing.
- Every stage was shown to me with screenshots and approved.
