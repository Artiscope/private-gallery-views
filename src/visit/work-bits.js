// Small pieces shared by the room panel, the list view and the shortlist.
import { esc } from './html.js';
import { formatSize, formatFramed } from '../data/index.js';
import { contactOptions } from './contact.js';

export function detailsList(work, viewing) {
  return `
    <dl class="details">
      <dt>Medium</dt><dd>${esc(work.medium)}</dd>
      <dt>Size</dt><dd>${esc(formatSize(work))}</dd>
      <dt>Framed</dt><dd>${esc(formatFramed(work))}</dd>
      ${viewing.show_prices ? `<dt>Price</dt><dd>${esc(work.price)}</dd>` : ''}
    </dl>`;
}

export const keepLabel = (kept) => (kept ? 'Kept. Remove from shortlist' : 'Keep this work');

// What this company's viewers may do (the switches on the owner page).
// The demo carries no switches and keeps what it has always offered.
const ALL_ON = { keep: true, room: true, call: true, whatsapp: true, email: false, scale: true, ownRoom: true };
export const featuresOf = (gallery) => ({ ...ALL_ON, ...(gallery?.features ?? {}) });

export function keepButton(work, kept, features = ALL_ON) {
  if (!features.keep) return '';
  return `<button class="text-link" type="button" data-act="keep" data-work="${esc(work.id)}" aria-pressed="${kept}">${keepLabel(kept)}</button>`;
}

// The three icons the owner asked for on the work card (3 December 2026):
// a heart to keep a work, and minus and plus to zoom. Each button carries
// its meaning in words for screen readers.
const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
export const ICONS = {
  heart: icon('M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z'),
  plus: icon('M12 5.5v13M5.5 12h13'),
  minus: icon('M5.5 12h13'),
};

// The heart on the work card: red once kept, and a second press removes it.
export function keepHeart(work, kept, features = ALL_ON) {
  if (!features.keep) return '';
  return `<button class="text-link icon-btn ${kept ? 'icon-btn--kept' : ''}" type="button" data-act="keep" data-heart data-work="${esc(work.id)}" aria-pressed="${kept}" aria-label="${keepLabel(kept)}" title="${keepLabel(kept)}">${ICONS.heart}</button>`;
}

export function zoomButtons({ out = '', closer = '' } = {}) {
  return `<span class="zoom">
      <button class="text-link icon-btn" type="button" ${out ? `data-act="${out}"` : 'disabled'} aria-label="Zoom out" title="Zoom out">${ICONS.minus}</button>
      <button class="text-link icon-btn" type="button" ${closer ? `data-act="${closer}"` : 'disabled'} aria-label="Zoom in" title="Zoom in">${ICONS.plus}</button>
    </span>`;
}

export function enquireBlock(staff, work, viewing, features = ALL_ON) {
  const id = `enquire-${esc(work.id)}`;
  const options = contactOptions(staff, work, viewing, features).trim();
  if (!options) return '';   // every way of getting in touch is switched off
  return `
    <div class="enquire">
      <button class="button button--full" type="button" data-act="enquire" aria-expanded="false" aria-controls="${id}">Speak to ${esc(staff.name)}</button>
      <div class="enquire__options" id="${id}" hidden>${options}</div>
    </div>`;
}
