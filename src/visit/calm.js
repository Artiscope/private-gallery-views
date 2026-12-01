// Calm pages: shown instead of errors. Never an error code.
import { esc, isEmail } from './html.js';

const shell = (gallery, body) => `
  <div class="calm">
    <header class="topbar">${gallery ? `<span class="gallery-name">${esc(gallery.name)}</span>` : ''}</header>
    <div class="calm__body">${body}</div>
  </div>`;

export function renderClosed({ gallery, staff }) {
  document.title = 'This private view has closed';
  const contact = isEmail(staff.email)
    ? `<a class="button" href="mailto:${esc(staff.email)}?subject=${encodeURIComponent('Arranging another private view')}">Email ${esc(staff.name)}</a>`
    : '';
  return shell(gallery, `
    <h1 tabindex="-1">This private view has closed.</h1>
    <p>Contact ${esc(staff.name)} to arrange another.</p>
    ${contact ? `<div class="calm__actions">${contact}</div>` : ''}`);
}

export function renderNotFound() {
  document.title = 'We could not find this private view';
  return shell(null, `
    <h1 tabindex="-1">We could not find this private view.</h1>
    <p>The link may have been cut short when it was copied. Please open it again from the message you were sent, or ask the person who sent it for a fresh link.</p>`);
}

export function renderUnavailable() {
  document.title = 'This private view did not open';
  return shell(null, `
    <h1 tabindex="-1">This private view did not open just now.</h1>
    <p>This is usually a weak connection. Please try again in a moment.</p>
    <div class="calm__actions"><button class="button" type="button" data-action="retry">Try again</button></div>`);
}
