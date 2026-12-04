// "Your account": the signed-in person's own name and password. Shared by
// members (inside their own pages) and the admin (inside the admin area).
// Plain text templates only; saving lives with each side's page code.
import { esc } from './visit/html.js';

const field = ({ name, label, type = 'text', value = '', error = '', auto = '', hint = '' }) => `
  <label class="field">
    <span class="field__label">${label}</span>
    ${hint ? `<span class="field__hint">${hint}</span>` : ''}
    <input class="field__input" type="${type}" name="${name}" value="${esc(value)}" autocomplete="${auto}" ${error ? 'aria-invalid="true"' : ''}>
    ${error ? `<span class="field__error">${esc(error)}</span>` : ''}
  </label>`;

// `who` is { name, email }; `nameAbout` says where the name is seen. With
// no `nameAbout` (the admin, whose name is shown nowhere) only the password
// part is drawn.
export function accountBody(who, { nameAbout = '', notice = '', errors = {}, values = {} } = {}) {
  return `
    <section class="staff-head">
      <div>
        <h1 tabindex="-1">Your account</h1>
        <p class="staff-lead">You sign in as ${esc(who.email)}.</p>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      </div>
    </section>
    <div class="account">
      ${nameAbout ? `<form class="look-card" data-form="account-name" novalidate>
        <h2>Your name</h2>
        <p class="look-card__about">${nameAbout}</p>
        ${field({ name: 'name', label: 'Name', value: values.name ?? who.name ?? '', error: errors.name, auto: 'name' })}
        ${errors.nameForm ? `<p class="field__error" role="alert">${esc(errors.nameForm)}</p>` : ''}
        <div class="staff-actions"><button class="button" type="submit">Save name</button></div>
      </form>` : ''}
      <form class="look-card" data-form="account-password" novalidate>
        <h2>Your password</h2>
        <p class="look-card__about">At least 10 characters. You stay signed in on this device.</p>
        <input type="email" name="username" value="${esc(who.email)}" autocomplete="username" hidden>
        ${field({ name: 'current', label: 'Current password', type: 'password', error: errors.current, auto: 'current-password' })}
        ${field({ name: 'password', label: 'New password', type: 'password', error: errors.password, auto: 'new-password' })}
        ${errors.passwordForm ? `<p class="field__error" role="alert">${esc(errors.passwordForm)}</p>` : ''}
        <div class="staff-actions"><button class="button" type="submit">Change password</button></div>
      </form>
    </div>`;
}
