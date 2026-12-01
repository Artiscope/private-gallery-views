import { esc, framedImage } from './html.js';
import { formatSize, formatFramed } from '../data/index.js';

export function renderList({ gallery, staff, viewing, works }, base, { no3d = false } = {}) {
  document.title = `The works, a private view for ${viewing.collector_name}`;
  const total = works.length;

  const items = works.map((w, i) => `
    <li class="work">
      <div class="work__wall">
        ${framedImage(w, w.images.thumb, `${w.title} by ${w.artist}`, { frameWidth: '5px' })}
      </div>
      <div class="work__text">
        <p class="eyebrow">Work ${i + 1} of ${total}</p>
        <h2 class="work__title">${esc(w.title)}</h2>
        <p class="work__byline">${esc(w.artist)}, ${esc(w.year)}</p>
        <dl class="details">
          <dt>Medium</dt><dd>${esc(w.medium)}</dd>
          <dt>Size</dt><dd>${esc(formatSize(w))}</dd>
          <dt>Framed</dt><dd>${esc(formatFramed(w))}</dd>
          ${viewing.show_prices ? `<dt>Price</dt><dd>${esc(w.price)}</dd>` : ''}
        </dl>
      </div>
    </li>`).join('');

  return `
  <header class="topbar">
    <a class="gallery-name" href="${base}" data-link>${esc(gallery.name)}</a>
    <a class="text-link" href="${base}" data-link>Return to the welcome</a>
  </header>
  <section class="list-intro">
    <h1 tabindex="-1">The works</h1>
    ${no3d ? '<p class="list-intro__notice">This device cannot show the gallery room, so here is every work as a list.</p>' : ''}
    <p>${total} ${total === 1 ? 'work' : 'works'} chosen for ${esc(viewing.collector_name)} by ${esc(staff.name)}.</p>
  </section>
  <ol class="works">${items}</ol>
  ${no3d ? '' : `<section class="list-end">
    <h2>See them on the wall</h2>
    <p>Walk through the gallery and stand in front of each work at its true size.</p>
    <a class="button" href="${base}/room" data-link>Enter the gallery</a>
  </section>`}`;
}
