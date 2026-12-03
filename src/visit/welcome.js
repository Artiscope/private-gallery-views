import { esc, framedImage } from './html.js';
import { formatDate } from '../data/index.js';

export function renderWelcome({ gallery, staff, viewing, works }, base) {
  const lead = works.find((w) => w.isLead) ?? works[0];
  const count = `${works.length} ${works.length === 1 ? 'work' : 'works'}`;
  const isShow = viewing.kind === 'show';
  document.title = isShow ? `${viewing.exhibition_title}, ${gallery.name}` : `A private view for ${viewing.collector_name}`;

  return `
  <div class="welcome">
    <header>${gallery.logo
      ? `<span class="gallery-logo"><img src="${esc(gallery.logo)}" alt="${esc(gallery.name)}"></span>`
      : `<span class="gallery-name">${esc(gallery.name)}</span>`}</header>

    <div class="welcome__body">
      <p class="eyebrow">${isShow ? 'Exhibition' : 'A private view'}</p>
      ${isShow ? `<h1 class="welcome__title" tabindex="-1">${esc(viewing.exhibition_title)}</h1>` : `
      <h1 class="welcome__title" tabindex="-1">
        <span>Prepared for</span>
        <span><em>${esc(viewing.collector_name)}</em></span>
      </h1>
      ${viewing.note ? '' : `<p class="welcome__from">Prepared by ${esc(staff.name)}</p>`}`}
      ${viewing.note ? `
      <p class="welcome__note">${esc(viewing.note)}</p>
      <p class="welcome__sign">${esc(staff.name)}, ${esc(gallery.name)}</p>` : ''}
      <p class="welcome__meta">${viewing.exhibition_title && !isShow ? `${esc(viewing.exhibition_title)}. ` : ''}${count}, ${isShow ? 'on view' : 'open'} until ${esc(formatDate(viewing.ends_at))}</p>
      <div class="welcome__actions">
        <a class="button" href="${base}/room" data-link>Enter the gallery</a>
        <a class="text-link" href="${base}/list" data-link>View as a list</a>
      </div>
    </div>

    <footer>
      <p class="welcome__privacy">
        ${isShow ? 'Nothing about your visit is recorded.' : `This view notes which works you look at, so ${esc(staff.name)} can help you.`}
        ${/^https?:\/\//.test(gallery.privacy_notice_url) ? `<a href="${esc(gallery.privacy_notice_url)}">Privacy notice</a>` : `Privacy notice: ${esc(gallery.privacy_notice_url)}`}
      </p>
    </footer>

    ${lead ? `
    <div class="welcome__wall" aria-hidden="true">
      <div class="welcome__lamp"></div>
      <div class="welcome__lead">${framedImage(lead, lead.images.large, '', { frameWidth: '10px', loading: 'eager' })}</div>
    </div>` : ''}
  </div>`;
}
