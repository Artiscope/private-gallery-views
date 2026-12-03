// Ways to speak to the salesperson. Nothing here sends anything: each link
// opens the visitor's own email app or WhatsApp with a message ready, and
// the visitor presses send themselves.
import { esc, isEmail } from './html.js';

export const workLabel = (w) => `${w.title} by ${w.artist}`;

export function emailHref(staff, subject, body) {
  // Leave the address empty if it is not a real one yet (placeholders), so
  // the email app asks rather than failing.
  const to = isEmail(staff.email) ? encodeURIComponent(staff.email) : '';
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function whatsappHref(staff, text) {
  const digits = String(staff.whatsapp ?? '').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const workMessage = (staff, work, viewing) => (viewing?.kind === 'show'
  ? `Hello ${staff.name}, I am interested in ${workLabel(work)}, from your exhibition ${viewing.exhibition_title}. Could you tell me more?`
  : `Hello ${staff.name}, I am interested in ${workLabel(work)}, from the private view you prepared for me. Could you tell me more?`);

export const shortlistMessage = (staff, works) =>
  `Hello ${staff.name}, these are the works I would like to discuss:\n\n${works.map((w) => `- ${workLabel(w)}`).join('\n')}`;

// The choices shown once the visitor selects "Speak to [name]": whichever
// of email, WhatsApp and a call request the owner has switched on for this
// company (see featuresOf in work-bits.js). A public show has nobody to
// call, so it offers email or WhatsApp to the gallery.
export function contactOptions(staff, work, viewing, features) {
  const isShow = viewing?.kind === 'show';
  const message = workMessage(staff, work, viewing);
  return `
    ${features.email ? `<a class="contact-option" data-contact="email" data-work="${esc(work.id)}" href="${esc(emailHref(staff, workLabel(work), message))}">Email ${esc(staff.name)}</a>` : ''}
    ${features.whatsapp ? `<a class="contact-option" data-contact="whatsapp" data-work="${esc(work.id)}" href="${esc(whatsappHref(staff, message))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
    ${isShow || !features.call ? '' : `<button class="contact-option" type="button" data-act="call" data-work="${esc(work.id)}">Request a call</button>`}`;
}

// ---- Request a call ----
const TIMES = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];

export function callDialogHtml(staff) {
  return `
  <dialog class="call-dialog" aria-labelledby="call-title">
    <form method="dialog" class="call-dialog__form" novalidate>
      <h2 id="call-title" class="call-dialog__title">Request a call from ${esc(staff.name)}</h2>
      <p class="call-dialog__about" data-about></p>
      <label class="field">
        <span class="field__label">Your phone number</span>
        <input class="field__input" type="tel" name="phone" autocomplete="tel" inputmode="tel" required>
        <span class="field__error" data-error hidden>Please enter a phone number we can call.</span>
        <span class="field__error" data-send-error hidden></span>
      </label>
      <fieldset class="field">
        <legend class="field__label">When suits you best?</legend>
        <div class="choices">
          ${TIMES.map(([v, label], i) => `
          <label class="choice"><input type="radio" name="time" value="${v}" ${i === 0 ? 'checked' : ''}><span>${label}</span></label>`).join('')}
        </div>
      </fieldset>
      <div class="call-dialog__actions">
        <button class="button" type="submit" value="send">Request the call</button>
        <button class="text-link" type="button" data-act="close-call">Cancel</button>
      </div>
    </form>
    <div class="call-dialog__done" hidden>
      <h2 class="call-dialog__title" tabindex="-1">Thank you.</h2>
      <p data-thanks></p>
      <div class="call-dialog__actions"><button class="button" type="button" data-act="close-call">Return to the work</button></div>
    </div>
  </dialog>`;
}

// Wires up a dialog created from callDialogHtml. `save` stores the request.
export function attachCallDialog(dialog, { staff, findWork, save }) {
  const form = dialog.querySelector('form');
  const done = dialog.querySelector('.call-dialog__done');
  const phone = form.elements.phone;
  const error = form.querySelector('[data-error]');
  let workId = null;

  const open = (id, returnLabel = 'Return to the work') => {
    workId = id;
    const work = id ? findWork(id) : null;
    dialog.querySelector('[data-about]').textContent = work ? `About ${workLabel(work)}.` : '';
    done.querySelector('[data-act="close-call"]').textContent = returnLabel;
    form.hidden = false;
    done.hidden = true;
    error.hidden = true;
    phone.removeAttribute('aria-invalid');
    dialog.showModal();
    phone.focus();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = phone.value.trim();
    if (value.replace(/[^\d]/g, '').length < 7) {
      error.hidden = false;
      phone.setAttribute('aria-invalid', 'true');
      phone.focus();
      return;
    }
    const time = form.elements.time.value;
    const sendError = form.querySelector('[data-send-error]');
    sendError.hidden = true;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    const result = await save({ workId, phone: value, preferredTime: time });
    submit.disabled = false;
    if (!result?.ok) {
      sendError.textContent = result?.reason === 'check-details'
        ? 'Please check the phone number and try again.'
        : `This could not be sent just now. Please try again in a moment, or email ${staff.name} instead.`;
      sendError.hidden = false;
      return;
    }
    const when = { morning: 'in the morning', afternoon: 'in the afternoon', evening: 'in the evening' }[time];
    done.querySelector('[data-thanks]').textContent = `${staff.name} will call you ${when}.`;
    form.reset();
    form.hidden = true;
    done.hidden = false;
    done.querySelector('h2').focus();
  });

  dialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close-call"]')) dialog.close();
  });

  return { open };
}
