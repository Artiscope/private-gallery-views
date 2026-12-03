# Connecting ArtCMS to the 3D gallery

For whoever looks after ArtCMS. Plain summary first, exact details after.

## What happens

1. A salesperson signs in to ArtCMS as usual and presses "Create Private
   View". They choose a collector, up to 15 works, and optional extras.
2. ArtCMS's server sends those details to the 3D gallery and gets a private
   link back. The salesperson copies the link and sends it to the collector.
3. The collector opens the link and walks the 3D gallery. No sign-in.
4. Whatever the collector does (opens it, keeps a work, asks for a call) is
   sent to ArtCMS at once, so ArtCMS can notify that salesperson.

Salespeople never sign in to the 3D gallery. The 3D gallery sends them no
emails. ArtCMS stays in charge of who can see which client.

## One collection, many collectors

In ArtCMS a private view is a collection (title, description, works) that
may be shown to several clients. Each client needs their own link, so the
salesperson knows who looked at what. So:

- On a private view's page in ArtCMS, add "Create link for a collector".
  The salesperson types the collector's name and gets that person's link.
- For each collector, call step 1 below with a `view.id` that is unique to
  that pairing, for example `<ArtCMS view id>:<collector id>`, and the
  collector's name in `view.collector_name`. Use the ArtCMS title as
  `view.exhibition_title` and the description as `view.note`.
- The works are the same each time; pictures already copied are not
  fetched again, so later links are quick.

## The shared secret

Both systems hold one secret key (at least 24 random characters).

- In the 3D gallery it is the setting `ARTCMS_API_KEY` in Vercel.
- In ArtCMS keep it on the server only (for example a Supabase Edge Function
  secret). Never put it in the browser code, and never in chat or email.

Until the key is set in Vercel the link is switched off and every request
below answers `503 not_switched_on`.

## 1. Create a private view

`POST https://private-gallery-views.vercel.app/api/artcms-viewings`
Headers: `Authorization: Bearer <the secret>`, `Content-Type: application/json`

```json
{
  "gallery": { "id": "grove-gallery", "name": "Grove Gallery" },
  "salesperson": {
    "name": "[Salesperson name]",
    "email": "[their work email]",
    "phone": "[their number, as held in HubSpot]",
    "whatsapp": "[optional, if different from phone]"
  },
  "view": {
    "id": "[ArtCMS's own id for this private view]",
    "collector_name": "[Collector name]",
    "exhibition_title": "[optional]",
    "note": "[optional personal note]",
    "show_prices": true,
    "ends_at": "2027-01-31T23:59:00Z",
    "lead_work_id": "[optional: the work for the main wall]"
  },
  "works": [
    {
      "id": "[ArtCMS's id for the work]",
      "title": "[Artwork title]",
      "artist": "[Artist name]",
      "year": "[Year]",
      "medium": "[Medium]",
      "width_cm": 120,
      "height_cm": 90,
      "framed": true,
      "frame_colour": "#16110f",
      "price": "[Price, as text]",
      "url": "https://[optional page for full details]",
      "image_url": "https://[picture, about 2000px on the long side]",
      "image_thumb_url": "https://[optional smaller picture, about 600px]",
      "image_detail_url": "https://[optional sharpest picture, for looking closer]"
    }
  ]
}
```

Answer: `{ "ok": true, "link": "https://.../view/<code>", "view_id": "...", "created": true }`

Notes:
- 1 to 15 works, in the order they should be toured. Sizes are in
  centimetres and must be the real sizes: the room hangs works at true scale.
- Sending the same `view.id` again updates that view and keeps its link.
  Use this when a salesperson edits a view.
- `ends_at` is optional (30 days if left out).
- Pictures are copied into the 3D gallery's own private store, so they must
  be reachable by https when the request is made. JPEG, PNG or WebP, up to
  15 MB. By default only Supabase storage addresses are accepted; tell us
  the host if ArtCMS keeps pictures elsewhere.
- The salesperson's number is what the collector's WhatsApp button uses.

If something is wrong the answer is `{ "ok": false, "reason": "..." }`:
`not_authorised`, `no_works`, `too_many_works`, `gallery_missing`,
`salesperson_missing`, `view_missing`, `work_details_missing`,
`work_size_missing`, `end_date_past`, `picture_missing`,
`picture_address_refused`, `picture_unavailable`, `check_details`.

## 2. Close a view or change its end date

`PATCH https://private-gallery-views.vercel.app/api/artcms-viewings`

```json
{ "view_id": "[ArtCMS's id]", "close": true }
{ "view_id": "[ArtCMS's id]", "close": false }
{ "view_id": "[ArtCMS's id]", "ends_at": "2027-02-28T23:59:00Z" }
```

A closed view shows the collector a calm "this view has closed" page.

## 3. Activity notices (3D gallery to ArtCMS)

ArtCMS gives us one address to post to (the Vercel setting
`ARTCMS_WEBHOOK_URL`). Each notice is a small JSON message:

```json
{
  "view_id": "[ArtCMS's id]",
  "salesperson_email": "[whose view it is]",
  "collector_name": "[Collector name]",
  "at": "2026-12-02T16:40:00.000Z",
  "type": "opened",
  "first_open": true
}
```

| type | meaning | extra fields |
| --- | --- | --- |
| `opened` | the collector opened the link | `first_open` true the first time |
| `stood_at` | time spent in front of a work | `work_id`, `work_title`, `seconds` |
| `looked_closer` | looked closely at a work | `work_id`, `work_title` |
| `kept` | added a work to their shortlist | `work_id`, `work_title` |
| `shortlist_sent` | sent their shortlist | `works`: list of `work_id`, `work_title` |
| `contact_email` | pressed Email | none |
| `contact_whatsapp` | pressed WhatsApp | none |
| `call_request` | asked for a call | `phone`, `preferred_time` (morning, afternoon, evening), `work_id`, `work_title` |

Suggested notifications in ArtCMS: `opened` with `first_open`, `kept`,
`shortlist_sent` and `call_request`. The rest are for the activity page.

To be sure a notice is really from the 3D gallery, check its header
`X-Private-Views-Signature: sha256=<hex>`: it is the HMAC-SHA256 of the
exact message body, using the shared secret. Ignore notices that fail.

Notices are sent once and not retried. For a full, reliable record use:

## 4. Fetch a view's activity

`GET https://private-gallery-views.vercel.app/api/artcms-activity?view_id=<id>&since=<optional time>`

Answers with the view's status, its end date, every event and every call
request. Call it when a salesperson opens a private view's page in ArtCMS.

## What to change in ArtCMS

- "Create Private View": after saving, call step 1 from the server, store
  the returned link on the private view, and show it with "Copy link".
- Editing a view: call step 1 again with the same id. Closing: step 2.
- A server address to receive the notices in step 3, which stores them and
  raises a notification for the salesperson named in the notice.
- A private view's page: show the link, and the activity from step 4.
