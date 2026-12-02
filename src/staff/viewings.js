// My viewings: every private view this salesperson has sent.
import { esc } from '../visit/html.js';
import { shell, formatDate } from './shell.js';
import { listViewings, closeViewing, viewingLink, showLink, embedCode, listOpenings } from '../data/staff-source.js';

const isClosed = (v) => Boolean(v.closed_at) || new Date(v.ends_at) <= new Date();

export async function renderViewings(app, me, { notice = '' } = {}) {
  document.title = 'My viewings';
  const [all, openings] = await Promise.all([listViewings(), listOpenings()]);
  const mine = all.filter((v) => v.staff_id === me.id);
  const rows = mine.map((v) => {
    const closed = isClosed(v);
    return `
    <li class="viewing ${closed ? 'viewing--closed' : ''}" data-id="${v.id}">
      <div class="viewing__who">
        ${v.kind === 'show'
          ? `<p class="eyebrow">Public show</p><h2 class="viewing__name">${esc(v.exhibition_title)}</h2>`
          : `<h2 class="viewing__name"><a href="/staff/viewings/${v.id}" data-link>${esc(v.collector_name)}</a></h2>`}
        <p class="viewing__meta">Sent ${formatDate(v.created_at)}. ${v.workCount} ${v.workCount === 1 ? 'work' : 'works'}${v.exhibition_title ? `, ${esc(v.exhibition_title)}` : ''}.</p>
        <p class="viewing__status">${[
          v.kind === 'show' ? 'Public, nothing recorded' : (openings.get(v.id) ? `Opened ${formatDate(openings.get(v.id).last)}` : 'Not opened yet'),
          closed ? `Closed${v.closed_at ? ` on ${formatDate(v.closed_at)}` : ` on ${formatDate(v.ends_at)}`}` : `Open until ${formatDate(v.ends_at)}`,
        ].join('. ')}</p>
      </div>
      <div class="viewing__acts">
        ${v.kind === 'show' ? '' : `<a class="text-link" href="/staff/viewings/${v.id}" data-link>See activity</a>`}
        ${closed ? '' : `<button class="text-link" type="button" data-copy="${esc(v.kind === 'show' ? showLink(v.slug) : viewingLink(v.token))}">Copy link</button>`}
        ${v.kind === 'show' && !closed ? `<button class="text-link" type="button" data-copy="${esc(embedCode(v.slug))}">Copy the code for Shopify</button>` : ''}
        <a class="text-link" href="/staff/new?from=${v.id}" data-link>Duplicate for another collector</a>
        ${closed ? '' : `<button class="text-link" type="button" data-close>Close now</button>`}
      </div>
      <div class="viewing__confirm" hidden>
        <p>Close this private view? The link will stop working and show a polite closed page.</p>
        <div class="staff-actions">
          <button class="button" type="button" data-close-yes>Close it</button>
          <button class="text-link" type="button" data-close-no>Keep it open</button>
        </div>
      </div>
    </li>`;
  }).join('');

  app.innerHTML = shell(me, 'viewings', `
    <section class="staff-head">
      <div>
        <h1 tabindex="-1">My viewings</h1>
        <p class="staff-lead">${mine.length ? `${mine.length} private ${mine.length === 1 ? 'view' : 'views'}.` : 'You have not sent any private views yet.'}</p>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      </div>
      <a class="button" href="/staff/new" data-link>Create a private view</a>
    </section>
    ${mine.length ? `<ul class="viewing-list">${rows}</ul>` : ''}`);

  app.querySelector('.viewing-list')?.addEventListener('click', async (e) => {
    const item = e.target.closest('.viewing');
    if (!item) return;
    const confirm = item.querySelector('.viewing__confirm');
    if (e.target.closest('[data-close]')) { confirm.hidden = false; confirm.querySelector('[data-close-yes]').focus(); }
    if (e.target.closest('[data-close-no]')) { confirm.hidden = true; item.querySelector('[data-close]').focus(); }
    if (e.target.closest('[data-close-yes]')) {
      try {
        await closeViewing(item.dataset.id);
        renderViewings(app, me, { notice: 'Private view closed.' });
      } catch {
        confirm.querySelector('p').textContent = 'This could not be closed just now. Please try again in a moment.';
      }
    }
  });
}
