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

## Design rules (whole site, staff pages included)
- Must look human-made and expensive, never like a template.
- Titles: Cormorant Garamond. Details: Mulish. Self-host both.
- No hairline dividing rules. Separate things with space.
- No arrow icons, no boxed arrow buttons. Use words:
  "Next work", "Previous work", "Step back to the room".
- No gradient backgrounds on UI, no emoji, no drop-shadow cards.
- Touch targets at least 44px. Text contrast at least 4.5 to 1.

## Colours
- Plaster wall      #f4f2ee (gallery white; was #e9dfcd)
- Feature wall      #3a1f2b (deep aubergine)
- Oak floor         #b4895c (natural oak; was #2a1b12)
- Brass             #c9a35c
- Bench velvet      #27483f
- UI panel          #1b1317
- UI text           #efe6d6
- UI quiet text     #b3a895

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
