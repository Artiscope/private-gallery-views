// My viewings: every private view this salesperson has sent.
import { esc } from '../visit/html.js';
import { shell, formatDate } from './shell.js';
import { listViewings, closeViewing, viewingLink, directLink, hasOwnPage, showLink, embedCode, listOpenings, listNeeds } from '../data/staff-source.js';

const isClosed = (v) => Boolean(v.closed_at) || new Date(v.ends_at) <= new Date();
// A shortlist or call request in the last fortnight puts a viewing under "Needs you".
const NEEDS_DAYS = 14;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] || '';
const timeOfDay = (t) => ({ morning: 'mornings', afternoon: 'afternoons', evening: 'evenings' }[t] || t);

export async function renderViewings(app, me, { notice = '' } = {}) {
  document.title = 'My viewings';
  const [all, openings, needs] = await Promise.all([listViewings(), listOpenings(), listNeeds().catch(() => new Map())]);
  const mine = all.filter((v) => v.staff_id === me.id);
  const since = Date.now() - NEEDS_DAYS * 86400000;
  const needOf = (v) => { const n = needs.get(v.id); return n && new Date(n.at).getTime() > since && v.kind !== 'show' ? n : null; };
  // One move shown on each viewing, the likeliest next one; the rest wait
  // under "More" (owner: too many buttons, 4 December 2026).
  const acts = (v, closed, need) => {
    const all = [
      v.kind === 'show' ? '' : `<a class="text-link" href="/staff/viewings/${v.id}" data-link>${need ? 'See their visit' : 'See activity'}</a>`,
      closed ? '' : `<button class="text-link" type="button" data-copy="${esc(v.kind === 'show' ? showLink(v.slug) : viewingLink(v.token))}">Copy link</button>`,
      !closed && v.kind !== 'show' && hasOwnPage() ? `<button class="text-link" type="button" data-copy="${esc(directLink(v.token))}">Copy the direct link</button>` : '',
      v.kind === 'show' && !closed ? `<button class="text-link" type="button" data-copy="${esc(embedCode(v.slug))}">Copy the code for Shopify</button>` : '',
      closed ? '' : `<a class="text-link" href="/staff/viewings/${v.id}/change" data-link>Change works</a>`,
      `<a class="text-link" href="/staff/new?from=${v.id}" data-link>Duplicate for another viewer</a>`,
      closed ? '' : `<button class="text-link" type="button" data-close>Close now</button>`,
    ].filter(Boolean);
    // Needs you or closed: see what they did. Otherwise: copy the link to send.
    const first = (need || closed) ? 0 : (v.kind === 'show' ? 0 : 1);
    const main = all[first];
    const others = all.filter((_, i) => i !== first);
    return `
      <div class="viewing__acts">
        ${main.replace('class="text-link"', 'class="text-link viewing__main"')}
        ${others.length ? '<button class="text-link viewing__more-btn" type="button" data-more aria-expanded="false">More</button>' : ''}
      </div>
      ${others.length ? `<div class="viewing__more" hidden>${others.join('')}</div>` : ''}`;
  };
  const row = (v) => {
    const closed = isClosed(v);
    const need = needOf(v);
    return `
    <li class="viewing ${closed ? 'viewing--closed' : ''}" data-id="${v.id}">
      <div class="viewing__who">
        ${v.kind === 'show'
          ? `<p class="eyebrow">Public show</p><h2 class="viewing__name">${esc(v.exhibition_title)}</h2>`
          : `<h2 class="viewing__name"><a href="/staff/viewings/${v.id}" data-link>${esc(v.collector_name)}</a></h2>`}
        ${need ? `<p class="viewing__needs">${need.kind === 'call' ? `Would like a call, ${esc(timeOfDay(need.time))}` : 'Sent you their shortlist'}, ${formatDate(need.at)}</p>` : ''}
        <p class="viewing__meta">Sent ${formatDate(v.created_at)}. ${v.workCount} ${v.workCount === 1 ? 'work' : 'works'}${v.exhibition_title ? `, ${esc(v.exhibition_title)}` : ''}${v.room_style ? `, ${v.room_style === 'modern' ? 'modern' : 'classic'} room` : ''}.</p>
        <p class="viewing__status">${[
          v.kind === 'show' ? 'Public, nothing recorded' : (openings.get(v.id) ? `Opened ${formatDate(openings.get(v.id).last)}` : 'Not opened yet'),
          closed ? `Closed${v.closed_at ? ` on ${formatDate(v.closed_at)}` : ` on ${formatDate(v.ends_at)}`}` : `Open until ${formatDate(v.ends_at)}`,
        ].join('. ')}</p>
      </div>
      ${acts(v, closed, need)}
      <div class="viewing__confirm" hidden>
        <p>Close this private view? The link will stop working and show a polite closed page.</p>
        <div class="staff-actions">
          <button class="button" type="button" data-close-yes>Close it</button>
          <button class="text-link" type="button" data-close-no>Keep it open</button>
        </div>
      </div>
    </li>`;
  };
  const urgent = mine.filter((v) => needOf(v) && !isClosed(v));
  const rest = mine.filter((v) => !urgent.includes(v));
  const lead = urgent.length
    ? `${urgent.length === 1 ? 'One viewer needs' : `${urgent.length} viewers need`} you.`
    : (mine.length ? 'Nothing is waiting for you.' : 'You have not sent any private views yet.');

  app.innerHTML = shell(me, 'viewings', `
    <section class="staff-head">
      <div>
        <h1 tabindex="-1">${esc(`${greeting()}${firstName(me.name) ? `, ${firstName(me.name)}` : ''}`)}</h1>
        <p class="staff-lead">${lead}</p>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      </div>
      <a class="button" href="/staff/new" data-link>Create a private view</a>
    </section>
    ${urgent.length ? `<section class="viewing-group"><h2 class="eyebrow staff-section-label">Needs you</h2><ul class="viewing-list">${urgent.map(row).join('')}</ul></section>` : ''}
    ${rest.length ? `<section class="viewing-group"><h2 class="eyebrow staff-section-label">${urgent.length ? 'Everything else' : 'My viewings'}</h2><ul class="viewing-list">${rest.map(row).join('')}</ul></section>` : ''}`);

  app.querySelectorAll('.viewing-list').forEach((list) => list.addEventListener('click', async (e) => {
    const item = e.target.closest('.viewing');
    if (!item) return;
    const confirm = item.querySelector('.viewing__confirm');
    const moreBtn = e.target.closest('[data-more]');
    if (moreBtn) {
      const box = item.querySelector('.viewing__more');
      box.hidden = !box.hidden;
      moreBtn.setAttribute('aria-expanded', String(!box.hidden));
      moreBtn.textContent = box.hidden ? 'More' : 'Less';
    }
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
  }));
}
