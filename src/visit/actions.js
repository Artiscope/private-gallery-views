// Behaviour shared by every visitor page: keep a work, open the enquiry
// choices, request a call, and keep shortlist counts up to date.
import { getShortlist, setKept, saveCallRequest, onShortlistChange } from '../data/index.js';
import { callDialogHtml, attachCallDialog } from './contact.js';
import { keepLabel, featuresOf } from './work-bits.js';
import { record, sendShortlist } from '../data/activity.js';
import { esc } from './html.js';

let dialogApi = null;
let dialogEl = null;
let wired = false;
let current = null; // { data, token, returnLabel }

function ensureDialog(data) {
  if (dialogEl && dialogEl.isConnected) return;
  document.body.insertAdjacentHTML('beforeend', callDialogHtml(data.staff));
  dialogEl = document.body.lastElementChild;
  dialogApi = attachCallDialog(dialogEl, {
    staff: data.staff,
    findWork: (id) => data.works.find((w) => w.id === id),
    save: (req) => saveCallRequest(current.token, req),
  });
}

export function shortlistCountText(n) {
  return `My shortlist (${n})`;
}

// Updates every "Keep this work" button and shortlist count on screen.
export function refreshKeepState(token) {
  // Where keeping works is switched off, an old shortlist stays out of sight.
  const ids = new Set(featuresOf(current?.data.gallery).keep ? getShortlist(token) : []);
  document.querySelectorAll('[data-act="keep"]').forEach((b) => {
    const kept = ids.has(b.dataset.work);
    if ('heart' in b.dataset) {
      b.setAttribute('aria-label', keepLabel(kept));
      b.title = keepLabel(kept);
      b.classList.toggle('icon-btn--kept', kept);
    } else b.textContent = keepLabel(kept);
    b.setAttribute('aria-pressed', String(kept));
  });
  document.querySelectorAll('[data-shortlist-link]').forEach((a) => {
    a.textContent = shortlistCountText(ids.size);
    a.hidden = ids.size === 0;
  });
}

export function setupPageActions(data, token, { returnLabel = 'Return to the work' } = {}) {
  current = { data, token, returnLabel };
  ensureDialog(data);
  refreshKeepState(token);
  if (wired) return;
  wired = true;
  onShortlistChange(() => refreshKeepState(current.token));
  document.addEventListener('click', (e) => {
    const contact = e.target.closest('[data-contact]');
    if (contact && current) {
      record(current.token, contact.dataset.contact === 'email' ? 'contact_email' : 'contact_whatsapp', { workId: contact.dataset.work || null });
    }
    const el = e.target.closest('[data-act]');
    if (!el || !current) return;
    const act = el.dataset.act;
    if (act === 'keep') {
      const kept = el.getAttribute('aria-pressed') !== 'true';
      setKept(current.token, el.dataset.work, kept);
      if (kept) record(current.token, 'kept', { workId: el.dataset.work });
    }
    if (act === 'enquire') {
      const panel = document.getElementById(el.getAttribute('aria-controls'));
      const open = el.getAttribute('aria-expanded') !== 'true';
      el.setAttribute('aria-expanded', String(open));
      if (panel) panel.hidden = !open;
      if (open) panel?.querySelector('a, button')?.focus();
      document.dispatchEvent(new CustomEvent('panel-resized'));
    }
    if (act === 'call') dialogApi.open(el.dataset.work || null, current.returnLabel);
    if (act === 'send-shortlist') sendFromShortlistPage(el);
  });
}

// One tap: the shortlist goes straight to the salesperson.
async function sendFromShortlistPage(button) {
  const { data, token } = current;
  const ids = getShortlist(token);
  const errorEl = document.querySelector('[data-send-error]');
  button.disabled = true;
  button.textContent = 'Sending';
  const result = await sendShortlist(token, ids);
  if (result.ok) {
    document.querySelector('[data-send-area]').innerHTML =
      `<p class="sent-note" role="status" tabindex="-1">Sent to ${esc(data.staff.name)}. They will be in touch.</p>`;
    document.querySelector('.sent-note').focus();
    return;
  }
  button.disabled = false;
  button.textContent = `Send my shortlist to ${data.staff.name}`;
  errorEl.textContent = `This could not be sent just now. Please try again in a moment, or email ${data.staff.name} instead.`;
  errorEl.hidden = false;
}
