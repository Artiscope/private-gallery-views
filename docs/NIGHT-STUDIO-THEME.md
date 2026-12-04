# Night studio theme: build brief

Written 4 December 2026 for the session that builds it. Read CLAUDE.md,
BRIEF.md and PROGRESS.md first. The working rules in CLAUDE.md still apply:
list what you will build and wait for "go ahead", one step at a time, show a
sample of any screen the owner has not seen, check at 1440 and 390 wide.

## What the owner decided

- Theme: Option A, "Night studio". Black about 60%, cream about 30%, warm
  orange as a small accent.
- Where: the admin area AND the staff pages.
- Orange: as it is in the sample. Do not add more.
- Viewers' pages and the 3D room are NOT part of this. They keep each
  company's own colours.

## What exists already

Nothing is built. These are samples only:

- `reference/night-studio/colours.png`: the swatch sheet.
- `reference/night-studio/companies-1440.png`, `one-company-1440.png`,
  `companies-390.png`: the agreed look, made from the real admin screens.
- `reference/night-studio/sample.css`: the styles that made those pictures.
  They sit on top of `src/styles/owner.css` and apply when the class `t-ob`
  is added to `.staff.owner`. Treat it as the agreed starting point for the
  admin area, then fold it into `owner.css` properly (no extra class needed).

The staff pages have NOT been sampled in these colours. Show the owner a
sample before building them.

## The colours

| Name | Code | Job |
| --- | --- | --- |
| Black | #0d0d0d | Page, top bar, words on cream or orange |
| Cream | #f3ead9 | Main content, words on black |
| Warm orange | #f58a3c | The one button to press next, "Live" marker, "Admin area" label |
| Warm orange, hover | #ff9d55 | Orange button under the pointer |
| Charcoal | #171615 | Supporting cards |
| Charcoal, raised | #232120 | Fields, top bar buttons, list items on black or charcoal |
| Charcoal, button | #302d2b | Quiet buttons on charcoal cards |
| Warm grey | #a39a8b | Quiet words on black or charcoal |
| Brown grey | #5b5346 | Quiet words on cream |
| Light cream | #fffaf1 | Fields on cream |
| Deep cream | #e9dfcb | Logo box, small tiles on cream |
| Sand | #e3d8c3 | "Setting up" marker on cream |

Put these in `src/styles/tokens.css` as named values and use the names.

## Where each colour goes

- Page, top bar, page title: black with cream words (16.3 to 1).
- Main content (company rows, the main card on a page): cream with black
  words. Fields on it are light cream. Quiet buttons on it are black with
  cream semibold words.
- Supporting cards (for example "Staff", "Where their artworks come from"):
  charcoal with cream words. Fields on them are charcoal, raised.
- The one next thing to press on each screen: warm orange with black words
  (7.9 to 1), at least 48px tall.
- Markers: "Live" orange with black words, "Setting up" sand with brown grey
  words, "Paused" black with cream words.
- Keyboard outline: orange on black and charcoal, black on cream.

## Rules

- One orange button per screen. Never orange words on cream (2.0 to 1).
- Never a cream card inside a charcoal card, or the other way round.
- No gradients, glows, card shadows, glass or dividing lines. No arrows or
  chevrons. Words, not icons.
- Type, spacing and corners are the house rules in CLAUDE.md, unchanged.
- Every text pairing must reach 4.5 to 1. Measure, do not guess.

## Not yet settled

- Error colour. Brick red #b0503a was proposed but fails as words: 4.3 to 1
  on cream, 3.8 to 1 on black. Pick a darker shade for cream and a lighter
  one for black, measure both, and show the owner.

## Suggested steps

1. Admin area: sign-in, companies list, one company, add a company. Fold the
   sample into `src/styles/owner.css`. Pictures at 1440 and 390.
2. Staff pages, sample first: sign-in, list of private views, create a view,
   activity, "Your gallery". These live in `src/styles/staff.css` and
   `src/staff`. They currently use aubergine (`--feature-wall`) as the
   accent; this theme replaces it.
3. After approval: update the colour and design sections of CLAUDE.md to say
   the admin area and staff pages use Night studio, and record it in
   PROGRESS.md.

## Take care

- `owner.css` and `staff.css` share variables such as `--paper`, `--ink`,
  `--feature-wall`. Viewers' pages use company colours through the same
  names. Change them only inside `.staff` and `.owner`, and check
  `/view/demo`, `/view/demo/list` and the 3D room are untouched.
- The `premium` branch also holds the unmerged room choice (Classic or
  Modern). A merge of this theme would carry it too. Tell the owner before
  any merge. Merge only when told "merge".
- The admin screens can be drawn without a browser build from
  `src/owner/screens.js` (`renderCompanies`, `renderCompany`).
