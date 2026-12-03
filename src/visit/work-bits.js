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
const ALL_ON = { keep: true, room: true, call: true, whatsapp: true, email: false, scale: true };
export const featuresOf = (gallery) => ({ ...ALL_ON, ...(gallery?.features ?? {}) });

export function keepButton(work, kept, features = ALL_ON) {
  if (!features.keep) return '';
  return `<button class="text-link" type="button" data-act="keep" data-work="${esc(work.id)}" aria-pressed="${kept}">${keepLabel(kept)}</button>`;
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
