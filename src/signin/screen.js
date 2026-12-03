// The two sign-in pages, staff and admin, as one plain text template (no
// database code here). They are separate pages with no link between them
// (owner's choice, 3 December 2026).
import { esc } from '../visit/html.js';

const SIDES = {
  staff: { label: 'Staff', href: '/sign-in', lead: 'For gallery and artist teams.', email: 'Your work email' },
  admin: { label: 'Admin', href: '/sign-in/admin', lead: 'For the owner of this software.', email: 'Email address' },
};

export function renderSignIn({ side = 'staff', message = '', email = '' } = {}) {
  const now = SIDES[side] ?? SIDES.staff;
  document.title = side === 'admin' ? 'Admin sign in' : 'Staff sign in';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">${now.label} sign in</h1>
      <p class="staff-lead">${now.lead}</p>
      <form class="staff-form" data-form="sign-in" novalidate>
        <label class="field">
          <span class="field__label">${now.email}</span>
          <input class="field__input" type="email" name="email" autocomplete="username" value="${esc(email)}" required>
        </label>
        <label class="field">
          <span class="field__label">Password</span>
          <input class="field__input" type="password" name="password" autocomplete="current-password" required>
          ${message ? `<span class="field__error" role="alert">${esc(message)}</span>` : ''}
        </label>
        <div class="staff-actions"><button class="button" type="submit">Sign in</button></div>
      </form>
    </main>
  </div>`;
}
