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

export function keepButton(work, kept) {
  return `<button class="text-link" type="button" data-act="keep" data-work="${esc(work.id)}" aria-pressed="${kept}">${keepLabel(kept)}</button>`;
}

export function enquireBlock(staff, work, viewing) {
  const id = `enquire-${esc(work.id)}`;
  return `
    <div class="enquire">
      <button class="button button--full" type="button" data-act="enquire" aria-expanded="false" aria-controls="${id}">Speak to ${esc(staff.name)}</button>
      <div class="enquire__options" id="${id}" hidden>${contactOptions(staff, work, viewing)}</div>
    </div>`;
}
