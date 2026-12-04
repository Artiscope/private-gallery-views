# Working rules for this project

## How to work with me
- I am not a web developer. Explain in plain language, UK spellings,
  no em dashes.
- Before each stage, list what you will build and wait for "go ahead".
- Finish one stage, show me the result, then ask before the next.
- After every stage: run the dev server, take screenshots at desktop
  (1440 wide) and phone (390 wide) sizes, compare with /reference,
  fix what is off, then tell me what to look at.
- Never invent artwork details, prices, names or gallery text. Use
  [placeholders in square brackets] until I supply real data.
- Commit to git after each approved stage with a clear message.
- After each approved stage, update PROGRESS.md with what is done,
  what is next, and any decisions I made.

## Ease of use comes first
- Collectors and salespeople are not technical. If a screen needs
  explaining, redesign the screen.
- One obvious next move per screen, written as words.
- Test every screen on a phone size before showing me.

## Design rules (whole site, staff pages, emails and the 3D room)
The site must look designed by a person with taste: an expensive gallery's
own work, never a template or anything that reads as AI-made. Check every
screen against this list before showing it to me.

### Type
- One family: Archivo, self-hosted (made by scripts/make-fonts.py), chosen
  by me on 2 December 2026 from my own reference. Semibold for titles,
  regular and medium for details, upright rather than italic. Never swap
  a font without asking.
- Never use as the main face: Inter, Roboto, Open Sans, Poppins,
  Montserrat, Lato, Space Grotesk, Playfair Display, or a system default.
- A fixed type scale, used consistently: 12, 14, 16, 20, 28, 40, 56px
  (phones may step down one size). No sizes in between.
- Titles: tight leading (1.0 to 1.1), sentence case, no letter-spacing.
  Body: 1.5 to 1.6 leading, 45 to 75 characters a line.
- Letter-spacing and capitals only for small labels (12px), sparingly.
- Real typographic punctuation: curly quotes and apostrophes, proper
  ellipsis, "x" in sizes (120 x 90 cm). No em or en dashes in copy.

### Layout
- Spacing from one scale only: 4, 8, 12, 16, 24, 32, 48, 64, 96px.
- Left-aligned text by default. Centre only single short lines.
- Generous space; let the art and the room lead. Fewer, larger things.
- Asymmetry is welcome. Avoid the stock layouts: centred hero with a
  generic headline, three cards with icons in a row, icon-in-a-circle
  feature grids, pricing-table styling.

### Colour and surface
- House colours only. Brass is an accent, about 10% of any screen.
- Night studio for the admin area, the sign-in pages and the members'
  pages (my choice, 4 December 2026; docs/NIGHT-STUDIO-THEME.md): black
  about 60%, cream about 30%, warm orange only for the one thing to press
  next on each screen and the "Live" marker. Never orange words on cream.
  Never a cream card inside a charcoal card, or the other way round.
  Viewers' pages and the 3D room do not use it: they keep each company's
  own colours (from its logo, or as chosen on "Your gallery").
- No gradients on interface surfaces, no glows, no neon, no purple-blue.
- No drop-shadow cards, no floating blobs or decorative shapes.
- The quieter actions on the room's glass panels are soft raised buttons
  (my choice, 2 December 2026): light face, gentle shadow, pressed in when
  chosen, no underline. Nowhere else.
- Glass is allowed only for the panels over the 3D room (owner's choice,
  2 December 2026): frosted ivory glass with dark ink text, with a
  soft blur and one fine light edge. No glass anywhere else.
- Soft curved corners everywhere (my choice, 2 December 2026): buttons
  and chips fully rounded, fields and small tiles 12px, cards and panels
  20px. No sharp corners on buttons or cards.

### Detail
- No hairline dividing rules. Separate things with space and tone.
- No arrow icons, no boxed arrow buttons, no chevrons. Use words:
  "Next work", "Previous work", "Step back to the room".
- No emoji, no sparkle or magic-wand icons, no stock illustrations,
  no icon where a word is clearer.
- Three icons are allowed, on the work card only (my choice, 3 December
  2026): a heart to keep a work (red once kept), and minus and plus to
  zoom. Each must also say what it does in words for screen readers.
- Touch targets at least 44px. Text contrast at least 4.5 to 1.
- Motion is slow and calm: fades and eases, nothing bouncy or springy.

### Words
- Plain, specific, warm, in British English. Write as a gallery would.
- Never: "elevate", "seamless", "unlock", "discover the future of",
  "immersive experience", "curated for you", "game-changer", "effortless".
- No exclamation marks. No filler. Never invent facts, prices or names.

### Process
- Show me a visual sample of any new screen before building it.
- Before showing any screen, check it against this list and fix what fails.

## Colours
- Plaster wall      #f4f2ee (gallery white; was #e9dfcd)
- Main wall (room)  #2c3b33 (deep green, panelled; chosen 2 December 2026)
- Aubergine         #3a1f2b (was the main wall; no longer used on staff pages)
- Oak floor         #b4895c (natural oak; was #2a1b12)
- Brass             #c9a35c
- Bench velvet      #27483f
- UI panel          #1b1317
- UI text           #efe6d6
- UI quiet text     #b3a895

Night studio (admin area, sign-in and members' pages; named in
src/styles/tokens.css as --night-*):
- Black             #0d0d0d (page, top bar, words on cream or orange)
- Cream             #f3ead9 (main content, words on black)
- Warm orange       #f58a3c (the one button to press next, "Live"); hover #ff9d55
- Charcoal          #171615 (supporting cards)
- Charcoal, raised  #232120 (fields and quiet buttons on black or charcoal)
- Charcoal, button  #302d2b (quiet buttons on charcoal cards)
- Warm grey         #a39a8b (quiet words on black or charcoal)
- Brown grey        #5b5346 (quiet words on cream)
- Light cream       #fffaf1 (fields on cream)
- Deep cream        #e9dfcb (logo box, small tiles on cream)
- Sand              #e3d8c3 ("Being set up" marker on cream)
- Error on cream    #9a3f2b; error on black or charcoal #e88a72

## Technical rules
- Vite + three.js (current stable), plain JavaScript modules, no
  framework. Check the docs for the installed version of any
  library before using an API.
- Keep the viewer self-contained in /src/viewer. It gets its data
  only through /src/data, so the source can change from JSON to
  Supabase without touching the viewer.
- Target 60fps on a recent laptop and 30fps on a four year old phone.

## Security and privacy rules
- Ask me before creating any account, project or paid resource,
  and before anything that sends email to a real person.
- Secret keys go in environment variables only. Never write them
  in code, never commit them, never print them in chat.
- Row level security on every database table, tested before I
  approve stage 6.
- Collect only the personal data listed in BRIEF.md. If you think
  more is needed, ask first.

## Start
- Read BRIEF.md and PROGRESS.md (if it exists) before doing
  anything.
