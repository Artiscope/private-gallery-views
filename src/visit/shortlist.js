// The works the visitor kept, with one way to send them to the salesperson.
import { esc, framedImage } from './html.js';
import { getShortlist, formatSize, isLocalOnly } from '../data/index.js';
import { emailHref, shortlistMessage } from './contact.js';

export function renderShortlist({ gallery, staff, viewing, works }, base) {
  document.title = viewing.kind === 'show' ? `Your shortlist, ${viewing.exhibition_title}` : `Your shortlist, a private view for ${viewing.collector_name}`;
  const ids = getShortlist(viewing.token);
  const kept = works.filter((w) => ids.includes(w.id));

  const top = `
  <header class="topbar">
    <a class="gallery-name" href="${base}" data-link>${esc(gallery.name)}</a>
    <a class="text-link" href="${base}/room" data-link>Return to the gallery</a>
  </header>`;

  if (!kept.length) {
    return `${top}
    <section class="list-intro">
      <h1 tabindex="-1">Your shortlist</h1>
      <p>You have not kept any works yet. When you are standing at a work you like, select "Keep this work" and it will appear here.</p>
      <div class="calm__actions"><a class="button" href="${base}/room" data-link>Return to the gallery</a></div>
    </section>`;
  }

  const subject = viewing.kind === 'show' ? `My shortlist from ${viewing.exhibition_title}` : 'My shortlist from the private view';
  const items = kept.map((w) => `
    <li class="kept">
      <div class="kept__image">${framedImage(w, w.images.thumb, `${w.title} by ${w.artist}`, { frameWidth: '4px' })}</div>
      <div class="kept__text">
        <h2 class="kept__title">${esc(w.title)}</h2>
        <p class="kept__byline">${esc(w.artist)}, ${esc(w.year)}</p>
        <p class="kept__meta">${esc(formatSize(w))}${viewing.show_prices ? `, ${esc(w.price)}` : ''}</p>
        <button class="text-link" type="button" data-act="keep" data-work="${esc(w.id)}" aria-pressed="true">Kept. Remove from shortlist</button>
      </div>
    </li>`).join('');

  return `${top}
  <section class="list-intro">
    <h1 tabindex="-1">Your shortlist</h1>
    <p>${kept.length === 1 ? '1 work kept. Send it' : `${kept.length} works kept. Send them`} to ${esc(staff.name)} and they will be in touch.</p>
    <div class="calm__actions" data-send-area>
      ${isLocalOnly(viewing.token)
        ? `<a class="button" href="${esc(emailHref(staff, subject, shortlistMessage(staff, kept)))}">Send my shortlist to ${esc(staff.name)}</a>`
        : `<button class="button" type="button" data-act="send-shortlist">Send my shortlist to ${esc(staff.name)}</button>`}
    </div>
    <p class="field__error" data-send-error hidden></p>
  </section>
  <ol class="kept-list">${items}</ol>`;
}
