// The sign-in pages as plain text templates (no database code here): the
// choice at the site's front address, then a page each for members (a
// company's team) and the admin (owner's choices, 4 December 2026).
import { esc } from '../visit/html.js';

const SIDES = {
  staff: { label: 'Member', href: '/sign-in', lead: 'Create and send private views.', email: 'Your work email' },
  admin: { label: 'Admin', href: '/sign-in/admin', lead: 'Manage companies and settings.', email: 'Email address' },
};

export function renderSignIn({ side = 'staff', message = '', email = '' } = {}) {
  const now = SIDES[side] ?? SIDES.staff;
  document.title = side === 'admin' ? 'Admin sign in' : 'Member sign in';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <a class="signin-back" href="/" data-link>Back to the home page</a>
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

// The site's front address: which sign-in to use, each with one line on
// what it is for.
export function renderChoice() {
  document.title = 'Sign in';
  const route = (key, strong) => {
    const r = SIDES[key];
    return `
      <section class="signin-route">
        <h2>${r.label}</h2>
        <p>${r.lead}</p>
        <a class="button${strong ? '' : ' button--quiet'}" href="${r.href}" data-link>Sign in as ${key === 'admin' ? 'admin' : 'a member'}</a>
      </section>`;
  };
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">Sign in</h1>
      ${route('staff', true)}
      ${route('admin', false)}
    </main>
  </div>`;
}
