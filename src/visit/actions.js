// Behaviour shared by every visitor page: keep a work, open the enquiry
// choices, request a call, and keep shortlist counts up to date.
import { getShortlist, setKept, saveCallRequest, onShortlistChange } from '../data/index.js';
import { callDialogHtml, attachCallDialog } from './contact.js';
import { keepLabel } from './work-bits.js';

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
  const ids = new Set(getShortlist(token));
  document.querySelectorAll('[data-act="keep"]').forEach((b) => {
    const kept = ids.has(b.dataset.work);
    b.textContent = keepLabel(kept);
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
    const el = e.target.closest('[data-act]');
    if (!el || !current) return;
    const act = el.dataset.act;
    if (act === 'keep') {
      const kept = el.getAttribute('aria-pressed') !== 'true';
      setKept(current.token, el.dataset.work, kept);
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
  });
}
