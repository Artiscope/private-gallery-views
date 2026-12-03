import { esc } from '../visit/html.js';

export function renderSignIn({ message = '', sent = false, emailOff = false } = {}) {
  document.title = 'Staff sign in';
  return `
  <div class="staff staff--plain">
    <main class="staff-signin">
      <p class="eyebrow">Private views</p>
      <h1 tabindex="-1">Staff sign in</h1>
      ${sent ? `
        <p class="staff-lead">If that address belongs to an admin, a sign-in link is on its way. Open it on this device.</p>
        ${emailOff ? '<p class="staff-note">While the site is being built, sign-in emails are switched off. They are switched on with the email service in stage 7.</p>' : ''}
        <button class="text-link" type="button" data-staff-act="again">Use a different email address</button>
      ` : `
        <p class="staff-lead">Enter your work email address and we will send you a link to sign in. No password needed.</p>
        <form class="staff-form" data-form="sign-in" novalidate>
          <label class="field">
            <span class="field__label">Your work email</span>
            <input class="field__input" type="email" name="email" autocomplete="email" required>
            ${message ? `<span class="field__error">${esc(message)}</span>` : ''}
          </label>
          <div class="staff-actions"><button class="button" type="submit">Send me a sign-in link</button></div>
        </form>`}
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
