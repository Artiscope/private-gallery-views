// Owner page: /owner/... Only a login on the owner list gets past the
// sign-in. Loaded only when someone visits /owner, so collectors and
// admins never download any of this.
import '../styles/staff.css';
import '../styles/owner.css';
import { getSession, signIn, signOut, listCompanies, getCompany, listAdmins, saveCompany, addAdmin, linkLogin } from '../data/owner-source.js';
import {
  renderOwnerSignIn, renderNotOwner, renderOwnerProblem, renderCompanies, renderCompany, renderAdmins,
  readCompany, readAdmin, chip, NEW_COMPANY,
} from './screens.js';

let wired = false;
let navigateFn = null;
let pendingNotice = '';
let current = null;          // the company on screen: { company, admins }

export async function renderOwner(app, navigate) {
  navigateFn = (path, { notice = '' } = {}) => { pendingNotice = notice; navigate(path); };
  wire(app);
  const notice = pendingNotice;
  pendingNotice = '';
  current = null;
  try {
    const session = await getSession();
    if (!session) { document.title = 'Owner sign in'; app.innerHTML = renderOwnerSignIn(); focus(app); return; }
    const list = await listCompanies();
    if (list.notOwner) { document.title = 'Owner area'; app.innerHTML = renderNotOwner(); focus(app); return; }

    const path = location.pathname.replace(/\/+$/, '');
    const company = path.match(/^\/owner\/company\/([0-9a-f-]{36})$/);
    if (path === '/owner/new') {
      document.title = 'Add a company';
      current = { company: { ...NEW_COMPANY }, admins: [] };
      app.innerHTML = renderCompany(current.company, [], { notice });
    } else if (company) {
      current = await getCompany(company[1]);
      if (!current) { navigateFn('/owner', { notice: 'That company could not be found.' }); return; }
      document.title = current.company.name;
      app.innerHTML = renderCompany(current.company, current.admins, { notice });
    } else {
      if (path !== '/owner') history.replaceState(null, '', '/owner');
      document.title = 'Companies';
      app.innerHTML = renderCompanies(list.companies, { notice });
    }
  } catch (err) {
    console.warn(err);
    document.title = 'Owner area';
    app.innerHTML = renderOwnerProblem();
  }
  focus(app);
}

function focus(app) { app.querySelector('h1')?.focus({ preventScroll: true }); }

function showAdmins(app, options) {
  const box = app.querySelector('[data-admins]');
  if (!box || !current) return;
  box.innerHTML = renderAdmins(current.company, current.admins, options);
  box.querySelector('[data-first]')?.focus();
}

function wire(app) {
  if (wired) return;
  wired = true;

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-form]');
    const kind = form?.dataset.form;
    if (!['owner-sign-in', 'company', 'admin'].includes(kind)) return;
    e.preventDefault();
    const data = new FormData(form);
    const submit = e.submitter;
    if (submit) submit.disabled = true;

    if (kind === 'owner-sign-in') {
      const email = String(data.get('email') ?? '').trim();
      const password = String(data.get('password') ?? '');
      const ok = email && password && await signIn(email, password);
      if (ok) { navigateFn('/owner'); return; }
      app.innerHTML = renderOwnerSignIn({ email, message: 'That email address and password did not match. Please try again.' });
      app.querySelector('input[name="password"]').focus();
      return;
    }

    if (kind === 'company' && current) {
      const { values, errors } = readCompany((name) => data.get(name));
      const id = current.company.id;
      let saved = null;
      if (!Object.keys(errors).length) {
        try {
          saved = await saveCompany(id, values);
          if (saved.problem) errors.external_id = 'That ArtCMS ID already belongs to another company.';
        } catch (err) {
          console.warn(err);
          errors.form = true;
        }
      }
      if (Object.keys(errors).length) {
        // Keep what was typed, show what needs attention.
        const title = current.title ?? current.company.name;   // the name as last saved
        current = { ...current, title, company: { ...current.company, ...values, id } };
        app.innerHTML = renderCompany(current.company, current.admins, { errors, title });
        if (errors.form) app.querySelector('.owner-head [role="alert"]').textContent = 'This could not be saved just now. Please try again in a moment.';
        (app.querySelector('[aria-invalid="true"]') ?? app.querySelector('h1')).focus();
        window.scrollTo(0, 0);
        return;
      }
      navigateFn(`/owner/company/${saved.id}`, { notice: id ? 'Saved.' : 'Company added. You can now add its admins.' });
      return;
    }

    if (kind === 'admin' && current?.company.id) {
      const { values, errors } = readAdmin((name) => data.get(name));
      if (!Object.keys(errors).length) {
        try {
          const result = await addAdmin(current.company.id, values);
          if (result.problem) errors.email = 'That email address already belongs to an admin.';
          else current.admins = await listAdmins(current.company.id);
        } catch (err) {
          console.warn(err);
          errors.form = 'This could not be added just now. Please try again in a moment.';
        }
      }
      showAdmins(app, Object.keys(errors).length ? { adding: true, errors, values } : {});
    }
  });

  document.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-owner-act]')?.dataset.ownerAct;
    if (act === 'sign-out') { await signOut(); navigateFn('/owner'); }
    if (act === 'reload') location.reload();
    if (act === 'add-admin') showAdmins(app, { adding: true });
    if (act === 'cancel-admin') showAdmins(app, {});
    if (act === 'link-login' && current?.company.id) {
      const button = e.target.closest('[data-admin]');
      const id = button.dataset.admin;
      button.disabled = true;
      let result = 'problem';
      try {
        result = await linkLogin(id);
        if (result === 'linked') current.admins = await listAdmins(current.company.id);
      } catch (err) { console.warn(err); }
      showAdmins(app, { linked: { id, result } });
    }
  });

  // Drop-downs that change what is shown beneath or beside them.
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-source]')) {
      app.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== e.target.value; });
    }
    if (e.target.matches('[data-state]')) {
      const old = app.querySelector('.owner-title [data-chip]');
      if (old) old.outerHTML = chip(e.target.value);
    }
  });
}
