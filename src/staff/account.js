// "Your account" for a member: their own name and password.
import { shell } from './shell.js';
import { accountBody } from '../account.js';
import { saveMyName } from '../data/staff-source.js';
import { wirePassword } from '../account-password.js';

const NAME_ABOUT = (name) => `Viewers see it on each private view, for example “Speak to ${name}”.`;

export function renderAccount(app, me, navigate, { notice = '' } = {}) {
  document.title = 'Your account';
  const draw = (options = {}) => {
    app.innerHTML = shell(me, 'account', accountBody(me, { nameAbout: NAME_ABOUT(me.name), notice, ...options }));
    app.querySelector('[data-form="account-name"]').addEventListener('submit', (e) => saveName(e));
    wirePassword(app.querySelector('[data-form="account-password"]'), {
      fail: (errors) => { draw({ errors }); focusProblem(); },
      done: () => navigate('/staff/account', { notice: 'Your new password is saved.' }),
    });
  };
  const focusProblem = () => (app.querySelector('[aria-invalid="true"]') ?? app.querySelector('[role="alert"]') ?? app.querySelector('h1'))?.focus();

  async function saveName(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = form.elements.name.value.trim().slice(0, 200);
    if (!name) { draw({ errors: { name: 'Please enter your name.' }, values: { name } }); focusProblem(); return; }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = 'Saving';
    try {
      await saveMyName(name);
      navigate('/staff/account', { notice: 'Your name is saved.' });
    } catch (err) {
      console.warn(err);
      draw({ values: { name }, errors: { nameForm: 'Your name could not be saved just now. Please try again in a moment.' } });
      focusProblem();
    }
  }

  draw();
}
