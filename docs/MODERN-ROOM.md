# The modern room: a brief for the session that builds it

Written 3 December 2026 for a session that can run the 3D room (one where
`npm install` works). Read CLAUDE.md, PROGRESS.md and the handover note
first. Follow the working rules: plain language, UK spellings, no em
dashes, show before and after pictures, build on `premium`, merge only
when the owner says "merge".

## What the owner asked for
A second room style, "Modern", beside the present "Classic" room, so a
company (and each private view) can use either. The owner supplied a
photograph of a real gallery and approved a sample of the target look.

- The owner's photo: reference/modern-room-owner-photo.png
- The agreed sample: reference/modern-room-agreed-sample.png
- How the sample was drawn, with every size, light and tone in it:
  scripts/reference/modern-room-sample.py

The owner's words: "more premium and expensive", and "match how the
patterns on the floor look". Match the sample, and the photo where the
sample falls short.

## What is already built and checked (on `premium`, NOT merged)
- `galleries.room_style` and `viewings.room_style` ('classic' or 'modern').
- Admin: "Room" on a company's page. Staff: "Your room" on "Your
  gallery", and "Room" in step 3 of creating a view or show.
- The server sends the room to the visitor's page as
  `data.viewing.room_style`: the view's own choice, or else its company's.
- Nothing in src/viewer reads it yet. Every view still shows the classic
  room. That is the work described here.

## What to build
1. Pass the room from src/visit/room.js into `createViewer` in
   src/viewer/index.js, and build the modern room when it is 'modern'.
   Leave the classic room exactly as it is.
2. The modern room, to the sample:
   - Smooth warm white walls, no panelling, about 3 m high, with a thin
     shadow gap at the foot. A black upright on the left wall.
   - Above the wall line: near black, with beams across and a black
     track about 0.75 m out from each wall and across the far end.
   - One spotlight per work on the track, aimed just above the work, so
     each makes a soft warm oval that fades to grey between works.
   - Real, soft shadows under each frame and where objects meet the floor.
   - A poured concrete floor: warm grey, cloudy trowelled patches, fine
     slab joints, a matte sheen that is lighter by the walls and at the
     far end and darker in the foreground. Use a photographed concrete
     surface if the owner approves the download; otherwise generate it
     as the sample script does.
   - Slim black frames with wide white mounts as the default frame.
   - A black plinth in place of the velvet bench.
   - The room is dim and the art is the brightest thing in it.
3. Keep working: the hang at real sizes, the tour, "View in a room",
   "Show scale", the room growing with the number of works (up to 15),
   and the automatic step-down on slower phones.
4. Take pictures of the real room at 1440 and 390 wide beside the agreed
   sample, and show the owner before saying it is done.

## Still to ask the owner
- Should the company's wall colour apply in the modern room (for
  example on the far wall), or stay all white as in the photo?
- Should the living room for "View in a room" be restyled to match?
- May a photographed concrete surface be downloaded (a free one)?
- The line on "Your gallery" under Colours says "The white walls and oak
  floor stay". Reword it once the modern room exists.

## When it is approved
Update PROGRESS.md (the room choice and the room are recorded together),
commit, and merge only on the owner's word. The two migrations
(room_style, viewing_room_style) are already applied to the database.
