import { esc, framedImage } from './html.js';
import { getShortlist } from '../data/index.js';
import { detailsList, keepButton, enquireBlock, featuresOf } from './work-bits.js';
import { shortlistCountText } from './actions.js';

export function renderList({ gallery, staff, viewing, works }, base, { no3d = false } = {}) {
  document.title = viewing.kind === 'show' ? `The works, ${viewing.exhibition_title}` : `The works, a private view for ${viewing.collector_name}`;
  const total = works.length;
  const features = featuresOf(gallery);
  const kept = new Set(features.keep ? getShortlist(viewing.token) : []);

  const items = works.map((w, i) => `
    <li class="work">
      <div class="work__wall">
        ${framedImage(w, w.images.thumb, `${w.title} by ${w.artist}`, { frameWidth: '5px' })}
      </div>
      <div class="work__text">
        <p class="eyebrow">Work ${i + 1} of ${total}</p>
        <h2 class="work__title">${esc(w.title)}</h2>
        <p class="work__byline">${esc(w.artist)}, ${esc(w.year)}</p>
        ${detailsList(w, viewing)}
        <div class="work__actions">
          ${enquireBlock(staff, w, viewing, features)}
          ${keepButton(w, kept.has(w.id), features)}
          ${features.ownRoom ? `<a class="text-link" href="${base}/own-room?work=${encodeURIComponent(w.id)}&from=list" data-link>See it in your own room</a>` : ''}
        </div>
      </div>
    </li>`).join('');

  return `
  <header class="topbar">
    <a class="gallery-name" href="${base}" data-link>${esc(gallery.name)}</a>
    <div class="topbar__right">
      <a class="text-link" href="${base}/shortlist" data-link data-shortlist-link ${kept.size ? '' : 'hidden'}>${shortlistCountText(kept.size)}</a>
      <a class="text-link" href="${base}" data-link>Return to the welcome</a>
    </div>
  </header>
  <section class="list-intro">
    <h1 tabindex="-1">The works</h1>
    ${no3d ? '<p class="list-intro__notice">This device cannot show the gallery room, so here is every work as a list.</p>' : ''}
    <p>${viewing.kind === 'show' ? `${total} ${total === 1 ? 'work' : 'works'} in ${esc(viewing.exhibition_title)}.` : `${total} ${total === 1 ? 'work' : 'works'} chosen for ${esc(viewing.collector_name)} by ${esc(staff.name)}.`}</p>
  </section>
  <ol class="works">${items}</ol>
  ${no3d ? '' : `<section class="list-end">
    <h2>See them on the wall</h2>
    <p>Walk through the gallery and stand in front of each work at its true size.</p>
    <a class="button" href="${base}/room" data-link>Enter the gallery</a>
  </section>`}`;
}
