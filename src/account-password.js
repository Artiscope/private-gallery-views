// The "Your password" card on "Your account", shared by members and the
// admin: checks what was typed, then asks the database to change it.
import { changeMyPassword } from './data/staff-source.js';

export const MIN_PASSWORD = 10;

export function wirePassword(form, { fail, done }) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const current = form.elements.current.value;
    const password = form.elements.password.value;
    if (!current) { fail({ current: 'Please enter your current password.' }); return; }
    if (password.length < MIN_PASSWORD) { fail({ password: `Please choose at least ${MIN_PASSWORD} characters.` }); return; }
    if (password === current) { fail({ password: 'Please choose a password that is different from your current one.' }); return; }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = 'Changing';
    const result = await changeMyPassword(current, password);
    if (result === true) { done(); return; }
    fail({
      wrong: { current: 'That is not your current password. Please try again.' },
      same: { password: 'Please choose a password that is different from your current one.' },
      weak: { password: 'Please choose a longer or less common password.' },
    }[result] ?? { passwordForm: 'Your password could not be changed just now. Please try again in a moment.' });
  });
}
