// One viewing's activity, in plain words.
import { esc } from '../visit/html.js';
import { shell, formatDate } from './shell.js';
import { getActivity, thumbUrls, viewingLink } from '../data/staff-source.js';

const when = (iso) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const time = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', '').replace(':', '.');
  return `${day} at ${time}`;
};

export const roughly = (seconds) => {
  if (seconds < 60) return 'under a minute';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.round(minutes / 6) / 10;
  return `about ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
};

const TIMES = { morning: 'in the morning', afternoon: 'in the afternoon', evening: 'in the evening' };

export async function renderActivity(app, me, id, navigate) {
  const data = await getActivity(id);
  if (!data) { navigate('/staff/viewings'); return; }
  const { viewing: v, works, events, calls } = data;
  document.title = `Activity, ${v.collector_name}`;
  const thumbs = await thumbUrls(works);
  const byId = new Map(works.map((w) => [w.id, w]));
  const title = (wid) => (byId.get(wid) ? byId.get(wid).title : 'a work');
  const closed = Boolean(v.closed_at) || new Date(v.ends_at) <= new Date();

  const opens = events.filter((e) => e.type === 'opened');
  const per = new Map(works.map((w) => [w.id, { seconds: 0, closer: false, kept: false, shortlisted: false, ownRoom: false }]));
  for (const e of events) {
    const p = per.get(e.work_id);
    if (!p) continue;
    if (e.type === 'stood_at') p.seconds += e.seconds || 0;
    if (e.type === 'looked_closer') p.closer = true;
    if (e.type === 'kept') p.kept = true;
    if (e.type === 'own_room') p.ownRoom = true;
    if (e.type === 'shortlist_sent') p.shortlisted = true;
  }

  // Contact, in the order it happened. Shortlist rows sent together are one item.
  const contact = [];
  for (const e of events) {
    if (e.type === 'contact_email') contact.push({ at: e.created_at, text: `Chose to email you${e.work_id ? ` about ${esc(title(e.work_id))}` : ''}` });
    if (e.type === 'contact_whatsapp') contact.push({ at: e.created_at, text: `Chose to message you on WhatsApp${e.work_id ? ` about ${esc(title(e.work_id))}` : ''}` });
    if (e.type === 'shortlist_sent') {
      const last = contact[contact.length - 1];
      if (last?.shortlist && Math.abs(new Date(last.at) - new Date(e.created_at)) < 5000) last.items.push(title(e.work_id));
      else contact.push({ at: e.created_at, shortlist: true, items: [title(e.work_id)] });
    }
  }
  for (const c of calls) {
    contact.push({ at: c.created_at, text: `Asked for a call ${TIMES[c.preferred_time]}${c.work_id ? `, about ${esc(title(c.work_id))}` : ''}. Phone: <a class="text-link" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` });
  }
  contact.sort((a, b) => new Date(a.at) - new Date(b.at));

  const ordered = [...works].sort((a, b) => per.get(b.id).seconds - per.get(a.id).seconds || a.position - b.position);
  const workRows = ordered.map((w) => {
    const p = per.get(w.id);
    const notes = [p.closer && 'Looked closer', p.kept && 'Kept', p.shortlisted && 'On their shortlist', p.ownRoom && 'Tried in their own room'].filter(Boolean);
    return `
      <li class="act-work ${p.seconds ? '' : 'act-work--unseen'}">
        <span class="pick__wall">${thumbs.get(w.image_thumb) ? `<img src="${esc(thumbs.get(w.image_thumb))}" alt="" loading="lazy">` : ''}</span>
        <span class="act-work__text">
          <span class="pick__title">${esc(w.title)}</span>
          <span class="pick__meta">${esc(w.artist)}${w.isLead ? ', lead work' : ''}</span>
          ${notes.length ? `<span class="act-work__notes">${notes.join('. ')}.</span>` : ''}
        </span>
        <span class="act-work__time">${p.seconds ? roughly(p.seconds) : 'Not stood at'}</span>
      </li>`;
  }).join('');

  app.innerHTML = shell(me, 'viewings', `
    <section class="staff-head"><div>
      <a class="text-link" href="/staff/viewings" data-link>Return to my viewings</a>
      <h1 tabindex="-1">${esc(v.collector_name)}</h1>
      <p class="staff-lead">Sent ${formatDate(v.created_at)}. ${works.length} ${works.length === 1 ? 'work' : 'works'}. ${closed ? `Closed${v.closed_at ? ` on ${formatDate(v.closed_at)}` : ''}.` : `Open until ${formatDate(v.ends_at)}.`}</p>
    </div>
    ${closed ? '' : `<button class="button" type="button" data-copy="${esc(viewingLink(v.token))}">Copy link</button>`}
    </section>

    <section class="act-section">
      <h2>Visits</h2>
      ${opens.length
        ? `<p class="act-big">First opened ${when(opens[0].created_at)}.</p>
           ${opens.length > 1 ? `<p class="staff-lead">Last opened ${when(opens[opens.length - 1].created_at)}. Opened ${opens.length} times.</p>` : '<p class="staff-lead">Opened once so far.</p>'}`
        : `<p class="act-big">Not opened yet.</p><p class="staff-lead">You will be emailed the first time ${esc(v.collector_name)} opens it.</p>`}
    </section>

    ${contact.length ? `
    <section class="act-section">
      <h2>Contact</h2>
      <ul class="act-list">
        ${contact.map((c) => `<li><span class="act-list__when">${when(c.at)}</span>
          <span>${c.shortlist ? `Sent you their shortlist: ${c.items.map(esc).join(', ')}` : c.text}.</span></li>`).join('')}
      </ul>
    </section>` : ''}

    <section class="act-section">
      <h2>Time with each work</h2>
      <p class="staff-lead">Roughly how long they stood at each work, longest first.</p>
      <ul class="act-works">${workRows}</ul>
    </section>`);
}
