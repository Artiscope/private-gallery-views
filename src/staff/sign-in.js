import { esc } from '../visit/html.js';

export function renderSignIn({ message = '', email = '' } = {}) {
  document.title = 'Sign in';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">Sign in</h1>
      <p class="staff-lead">Sign in with your work email address and password.</p>
      <form class="staff-form" data-form="sign-in" novalidate>
        <label class="field">
          <span class="field__label">Your work email</span>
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

// Shown once, the first time a newly linked admin signs in.
export const MIN_PASSWORD = 10;
export function renderChoosePassword({ message = '' } = {}) {
  document.title = 'Choose your own password';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">Choose your own password</h1>
      <p class="staff-lead">You signed in with a temporary password. Please choose one that only you know. At least ${MIN_PASSWORD} characters.</p>
      <form class="staff-form" data-form="choose-password" novalidate>
        <label class="field">
          <span class="field__label">New password</span>
          <input class="field__input" type="password" name="password" autocomplete="new-password" required>
        </label>
        <label class="field">
          <span class="field__label">New password again</span>
          <input class="field__input" type="password" name="again" autocomplete="new-password" required>
          ${message ? `<span class="field__error" role="alert">${esc(message)}</span>` : ''}
        </label>
        <div class="staff-actions">
          <button class="button" type="submit">Save and continue</button>
          <button class="text-link" type="button" data-staff-act="sign-out">Sign out</button>
        </div>
      </form>
    </main>
  </div>`;
}

export function renderPaused() {
  document.title = 'Account paused';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <h1 tabindex="-1">This account is paused.</h1>
      <p class="staff-lead">Your private view links are closed for now, and nothing has been deleted. Please speak to the person who set up your account.</p>
      <div class="staff-actions"><button class="button" type="button" data-staff-act="sign-out">Sign out</button></div>
    </main>
  </div>`;
}

export function renderNotStaff() {
  document.title = 'Not set up yet';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <h1 tabindex="-1">This account is not set up for a gallery yet.</h1>
      <p class="staff-lead">Please ask your gallery to add you, then sign in again.</p>
      <div class="staff-actions"><button class="button" type="button" data-staff-act="sign-out">Sign out</button></div>
    </main>
  </div>`;
}
