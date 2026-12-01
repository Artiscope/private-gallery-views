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

## Next
Stage 2: the room. Geometry, materials, lighting, bench, camera.
No artworks yet. Match /reference/Entrance.png.

## Decisions
- Contact on the work panel will follow the brief (email, WhatsApp,
  request a call), not the reference's single "Enquire" button.
- No floor plan link for now (it appears in the reference but not the brief).

## Open questions for the owner
- Privacy line wording on the welcome screen. Current text: "This view
  notes which works you look at, so [Salesperson name] can help you.
  Privacy notice."
- List view shows every work at the same size. Proposed: keep it, and let
  the 3D room carry the sense of scale.
- Mistyped-link page has no button. A gallery-wide contact address could
  be added there.
- Real privacy notice URL, and how long to keep activity (brief says
  [12 months, to confirm]).
