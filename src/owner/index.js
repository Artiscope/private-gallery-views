// Admin area (the software owner's pages): /admin/... Only a login on the
// owner list gets in. Loaded only when someone visits /admin, so viewers
// and company staff never download any of this.
import '../styles/staff.css';
import '../styles/owner.css';
import { getSession, signOut, listCompanies, getCompany, listAdmins, saveCompany, addAdmin, staffLogin, removalSummary, removeCompany, pictureUrl, uploadLogo, removePictures } from '../data/owner-source.js';
import { checkLogo, wireLook } from '../look.js';
import { accountBody } from '../account.js';
import { wirePassword } from '../account-password.js';
import {
  renderNotOwner, renderOwnerProblem, renderCompanies, renderCompany, renderAdmins, renderRemove, staffNote,
  readCompany, readAdmin, chip, NEW_COMPANY, frame,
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
    if (!session) { location.replace('/'); return; }
    const list = await listCompanies();
    if (list.notOwner) { document.title = 'Admin area'; app.innerHTML = renderNotOwner(); focus(app); return; }

    const path = location.pathname.replace(/\/+$/, '');
    const company = path.match(/^\/admin\/company\/([0-9a-f-]{36})$/);
    if (path === '/admin/account') {
      document.title = 'Your account';
      drawAccount(app, session.user.email, notice);
    } else if (path === '/admin/new') {
      document.title = 'Add a company';
      current = { company: { ...NEW_COMPANY }, admins: [] };
      drawCompany(app, { notice });
    } else if (company) {
      current = await getCompany(company[1]);
      if (current) current.saved = { ...current.company };
      if (!current) { navigateFn('/admin', { notice: 'That company could not be found.' }); return; }
      document.title = current.company.name;
      try { current.logoUrl = await pictureUrl(current.company.logo); } catch { current.logoUrl = ''; }
      drawCompany(app, { notice });
    } else {
      if (path !== '/admin') history.replaceState(null, '', '/admin');
      document.title = 'Companies';
      app.innerHTML = renderCompanies(list.companies, { notice });
    }
  } catch (err) {
    console.warn(err);
    document.title = 'Admin area';
    app.innerHTML = renderOwnerProblem();
  }
  focus(app);
}

function focus(app) { app.querySelector('h1')?.focus({ preventScroll: true }); }

// "Your account" in the admin area: the admin's own password.
function drawAccount(app, email, notice = '', errors = {}) {
  app.innerHTML = frame(accountBody({ email }, { notice, errors }));
  wirePassword(app.querySelector('[data-form="account-password"]'), {
    fail: (problems) => {
      drawAccount(app, email, '', problems);
      (app.querySelector('[aria-invalid="true"]') ?? app.querySelector('[role="alert"]'))?.focus();
    },
    done: () => navigateFn('/admin/account', { notice: 'Your new password is saved.' }),
  });
}

// Draws the company on screen and keeps its colour and logo controls live.
function drawCompany(app, options = {}) {
  app.innerHTML = renderCompany(current.company, current.admins, { logoUrl: current.logoUrl ?? '', ...options });
  wireLook(app.querySelector('.owner-main'), app.querySelector('#company-form'));
}

// Creates a login or resets a password, then shows the temporary password
// once beside that person. It is kept only on this screen.
async function giveLogin(app, action, id) {
  let result = { ok: false };
  try { result = await staffLogin(action, id); } catch (err) { console.warn(err); }
  if (result.ok) current.admins = await listAdmins(current.company.id);
  showAdmins(app, result.ok ? { password: { id, value: result.password } } : { note: { id, text: staffNote(result.reason) } });
}

function showAdmins(app, options) {
  const box = app.querySelector('[data-admins]');
  if (!box || !current) return;
  box.innerHTML = renderAdmins(current.company, current.admins, options);
  box.querySelector('[data-first]')?.focus();
}

// The remove section always goes by the company as last saved, never by
// drop-downs changed on screen and not yet saved.
function showRemove(app, options) {
  const box = app.querySelector('[data-remove]');
  if (!box || !current?.saved) return;
  box.innerHTML = renderRemove(current.saved, options);
  box.querySelector('[data-first]')?.focus();
}

function wire(app) {
  if (wired) return;
  wired = true;

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-form]');
    const kind = form?.dataset.form;
    if (!['company', 'admin', 'remove-company', 'remove-staff', 'edit-member'].includes(kind)) return;
    e.preventDefault();
    const data = new FormData(form);
    const submit = e.submitter;
    if (submit) submit.disabled = true;

    if (kind === 'company' && current) {
      const { values, errors } = readCompany((name) => data.get(name));
      const id = current.company.id;
      const file = id ? form.elements.logo_file?.files[0] : null;
      const logoProblem = checkLogo(file);
      if (logoProblem) errors.logo = logoProblem;
      const oldLogo = current.saved?.logo ?? null;
      let saved = null;
      if (!Object.keys(errors).length) {
        try {
          if (id) {
            values.logo = data.get('logo_removed') ? null : oldLogo;
            if (file) values.logo = await uploadLogo(id, file);
          }
          saved = await saveCompany(id, values);
          if (!saved.problem && oldLogo && oldLogo !== values.logo && !/^https?:/.test(oldLogo)) removePictures([oldLogo]);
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
        drawCompany(app, { errors, title });
        if (errors.form) app.querySelector('.owner-head [role="alert"]').textContent = 'This could not be saved just now. Please try again in a moment.';
        (app.querySelector('[aria-invalid="true"]') ?? app.querySelector('h1')).focus();
        window.scrollTo(0, 0);
        return;
      }
      navigateFn(`/admin/company/${saved.id}`, { notice: id ? 'Saved.' : 'Company added. You can now add its members.' });
      return;
    }

    if (kind === 'remove-company' && current?.saved) {
      const typed = String(data.get('confirm') ?? '');
      const company = current.saved;
      const again = (error) => showRemove(app, { open: true, summary: current.summary, typed, error });
      if (typed.trim().toLowerCase() !== company.name.trim().toLowerCase()) { again('That does not match the company name. Please type it exactly.'); return; }
      let result = { ok: false };
      try { result = await removeCompany(company.id, typed); } catch (err) { console.warn(err); }
      if (result.ok) {
        navigateFn('/admin', { notice: result.tidy === false
          ? `${company.name} removed. Some of its pictures or logins could not be cleared away just now.`
          : `${company.name} removed.` });
        return;
      }
      again({
        not_paused: 'This company is not paused. Set State to Paused, save, and try again.',
        protected: 'This company is protected and cannot be removed.',
        name_mismatch: 'That does not match the company name. Please type it exactly.',
        admins_only: 'Only an admin can remove a company.',
      }[result.reason] ?? 'This could not be removed just now. Please try again in a moment.');
      return;
    }

    if (kind === 'edit-member' && current?.company.id) {
      const id = form.dataset.admin;
      const { values, errors } = readAdmin((name) => data.get(name));
      if (Object.keys(errors).length) { showAdmins(app, { editing: id, errors, values }); return; }
      let result = { ok: false };
      try { result = await staffLogin('details', id, null, values); } catch (err) { console.warn(err); }
      if (!result.ok) {
        const text = staffNote(result.reason);
        showAdmins(app, { editing: id, values, errors: result.reason === 'email_taken' ? { email: text } : { form: text } });
        return;
      }
      current.admins = await listAdmins(current.company.id);
      showAdmins(app, { note: { id, text: 'Details saved.' } });
      return;
    }

    if (kind === 'remove-staff' && current?.company.id) {
      const id = form.dataset.admin;
      let result = { ok: false };
      try { result = await staffLogin('remove', id, String(data.get('take_over') ?? '') || null); } catch (err) { console.warn(err); }
      if (!result.ok) { showAdmins(app, { removing: id, note: { id, text: staffNote(result.reason) } }); return; }
      current.admins = await listAdmins(current.company.id);
      const what = result.moved ? `${result.moved} private ${result.moved === 1 ? 'view was' : 'views were'} handed over.`
        : result.closed ? `${result.closed} private ${result.closed === 1 ? 'view was' : 'views were'} closed.` : '';
      showAdmins(app, { note: { text: `${result.name} removed from the members. ${what}${result.tidy === false ? ' Their login could not be cleared away just now.' : ''}`.trim() } });
      return;
    }

    if (kind === 'admin' && current?.company.id) {
      const { values, errors } = readAdmin((name) => data.get(name));
      let added = null;
      if (!Object.keys(errors).length) {
        try {
          added = await addAdmin(current.company.id, values);
          if (added.problem) errors.email = 'That email address already belongs to a member.';
          else current.admins = await listAdmins(current.company.id);
        } catch (err) {
          console.warn(err);
          errors.form = 'This could not be added just now. Please try again in a moment.';
        }
      }
      if (Object.keys(errors).length) { showAdmins(app, { adding: true, errors, values }); return; }
      await giveLogin(app, 'create', added.id);
    }
  });

  document.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-owner-act]')?.dataset.ownerAct;
    // Signing out always ends on the home page, with nothing of the admin
    // area kept in this tab.
    if (act === 'sign-out') { await signOut(); location.replace('/'); }
    if (act === 'reload') location.reload();
    if (act === 'add-admin') showAdmins(app, { adding: true });
    if (act === 'cancel-admin') showAdmins(app, {});
    if (act === 'remove-cancel') showRemove(app, {});
    if (act === 'remove-open' && current?.saved) {
      e.target.closest('button').disabled = true;
      try {
        current.summary = await removalSummary(current.saved.id);
        showRemove(app, { open: true, summary: current.summary });
      } catch (err) {
        console.warn(err);
        showRemove(app, { error: 'This could not be checked just now. Please try again in a moment.' });
      }
    }
    if (['create-login', 'reset-login'].includes(act) && current?.company.id) {
      const button = e.target.closest('[data-admin]');
      button.disabled = true;
      await giveLogin(app, act === 'create-login' ? 'create' : 'reset', button.dataset.admin);
    }
    if (act === 'remove-staff') showAdmins(app, { removing: e.target.closest('[data-admin]').dataset.admin });
    if (act === 'remove-staff-cancel') showAdmins(app, {});
    if (act === 'edit-member') showAdmins(app, { editing: e.target.closest('[data-admin]').dataset.admin });
    if (act === 'edit-member-cancel') showAdmins(app, {});
    if (act === 'password-done') showAdmins(app, {});
    if (act === 'copy-password') {
      const button = e.target.closest('button');
      try {
        await navigator.clipboard.writeText(app.querySelector('[data-password]').textContent);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select and copy it by hand';
      }
    }
  });

  // Drop-downs that change what is shown beneath or beside them.
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-source]')) {
      app.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== e.target.value; });
    }
    if (e.target.matches('[data-own-site]')) {
      app.querySelector('[data-own-site-page]').hidden = e.target.value !== 'on';
    }
    if (e.target.matches('[data-state]')) {
      const old = app.querySelector('.owner-title [data-chip]');
      if (old) old.outerHTML = chip(e.target.value);
    }
  });
}
