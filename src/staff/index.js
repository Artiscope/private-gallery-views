// Staff pages: /staff/... Loaded only when a salesperson visits, so
// collectors never download any of this.
import '../styles/staff.css';
import { getSession, getMe, requestSignInLink, completeSignIn, signOut } from '../data/staff-source.js';
import { renderSignIn, renderNotStaff, renderPaused } from './sign-in.js';
import { renderLibrary, renderWorkForm } from './works.js';
import { renderCreate } from './create.js';
import { renderViewings } from './viewings.js';
import { renderActivity } from './activity.js';

let wired = false;
let navigateFn = null;
let pendingNotice = '';

export async function renderStaff(app, navigate) {
  navigateFn = (path, { notice = '' } = {}) => { pendingNotice = notice; navigate(path); };
  wire(app);
  const url = new URL(location.href);
  const path = url.pathname.replace(/\/+$/, '');

  // Arriving from a sign-in link.
  if (path === '/staff/sign-in' && url.searchParams.get('token_hash')) {
    app.innerHTML = '<div class="staff staff--plain"><main class="staff-signin"><h1>Signing you in</h1></main></div>';
    const ok = await completeSignIn(url.searchParams.get('token_hash'), url.searchParams.get('type'));
    history.replaceState(null, '', ok ? '/staff/viewings' : '/staff');
    if (!ok) { app.innerHTML = renderSignIn({ message: 'That sign-in link has expired or was already used. Please ask for a new one.' }); return; }
  }

  const session = await getSession();
  if (!session) { app.innerHTML = renderSignIn(); focus(app); return; }
  const me = await getMe();
  if (me?.paused) { app.innerHTML = renderPaused(); focus(app); return; }
  if (!me || me.notStaff) { app.innerHTML = renderNotStaff(); focus(app); return; }

  const notice = pendingNotice;
  pendingNotice = '';
  const p = location.pathname.replace(/\/+$/, '');
  try {
    if (p === '/staff/works') await renderLibrary(app, me, { archived: url.searchParams.has('archived'), notice });
    else if (p === '/staff/works/new') await renderWorkForm(app, me, null, navigateFn);
    else if (p.startsWith('/staff/works/')) await renderWorkForm(app, me, p.split('/').pop(), navigateFn);
    else if (p === '/staff/new') await renderCreate(app, me, { fromId: url.searchParams.get('from') });
    else if (p.startsWith('/staff/viewings/')) await renderActivity(app, me, p.split('/').pop(), navigateFn);
    else {
      if (p !== '/staff/viewings') history.replaceState(null, '', '/staff/viewings');
      await renderViewings(app, me, { notice });
    }
  } catch (err) {
    console.warn(err);
    app.innerHTML = `<div class="staff staff--plain"><main class="staff-signin">
      <h1 tabindex="-1">This page did not load just now.</h1>
      <p class="staff-lead">Please check your connection and try again.</p>
      <div class="staff-actions"><button class="button" type="button" data-staff-act="reload">Try again</button></div></main></div>`;
  }
  focus(app);
}

function focus(app) { app.querySelector('h1')?.focus({ preventScroll: true }); }

function wire(app) {
  if (wired) return;
  wired = true;
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-form="sign-in"]');
    if (!form) return;
    e.preventDefault();
    const email = form.elements.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      app.innerHTML = renderSignIn({ message: 'Please enter your full email address.' });
      app.querySelector('input').value = email;
      app.querySelector('input').focus();
      return;
    }
    form.querySelector('button').disabled = true;
    const result = await requestSignInLink(email);
    if (!result.ok && result.reason === 'unavailable') {
      app.innerHTML = renderSignIn({ message: 'This could not be sent just now. Please try again in a moment.' });
      return;
    }
    app.innerHTML = renderSignIn({ sent: true, emailOff: result.emailOff });
    focus(app);
  });
  document.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-staff-act]')?.dataset.staffAct;
    if (act === 'sign-out') { await signOut(); navigateFn('/staff'); }
    if (act === 'again') { app.innerHTML = renderSignIn(); app.querySelector('input')?.focus(); }
    if (act === 'reload') location.reload();
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const text = copy.dataset.copy;
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch { /* fall back below */ }
      if (!ok) {
        const t = document.createElement('textarea');
        t.value = text; document.body.append(t); t.select();
        ok = document.execCommand?.('copy'); t.remove();
      }
      const before = copy.textContent;
      copy.textContent = ok ? 'Link copied' : 'Select the link above to copy it';
      setTimeout(() => { copy.textContent = before; }, 2500);
    }
  });
}
