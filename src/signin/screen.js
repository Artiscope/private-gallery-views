// The sign-in page as a plain text template (no database code here).
import { esc } from '../visit/html.js';

const SIDES = {
  staff: { label: 'Staff', href: '/sign-in', lead: 'For gallery and artist teams. Sign in to add works and create private views.', email: 'Your work email' },
  admin: { label: 'Admin', href: '/sign-in/admin', lead: 'For the owner of this software. Sign in to set up and manage companies.', email: 'Email address' },
};

export function renderSignIn({ side = 'staff', message = '', email = '' } = {}) {
  const now = SIDES[side] ?? SIDES.staff;
  document.title = side === 'admin' ? 'Admin sign in' : 'Staff sign in';
  const choice = Object.entries(SIDES).map(([key, s]) =>
    `<a class="who__choice" href="${s.href}" data-link ${key === side ? 'aria-current="page"' : ''}>${s.label}</a>`).join('');
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">Sign in</h1>
      <nav class="who" aria-label="Who is signing in">${choice}</nav>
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
