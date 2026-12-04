// Two separate sign-in pages: /sign-in for a company's staff and
// /sign-in/admin for the software's admin. Where someone lands is decided
// by who they are, so a staff login can never open the admin area even if
// it is used on the admin page.
import '../styles/staff.css';
import { getSession, signInWithPassword } from '../data/staff-source.js';
import { listCompanies } from '../data/owner-source.js';
import { renderSignIn, renderChoice } from './screen.js';

let wired = false;
let navigateFn = null;

const side = () => (location.pathname.replace(/\/+$/, '') === '/sign-in/admin' ? 'admin' : 'staff');

// Admins of the software go to the companies page, everyone else to the
// staff pages (which explain if a login belongs to no company).
async function home() {
  try {
    const list = await listCompanies();
    return list.notOwner ? '/staff/viewings' : '/admin';
  } catch {
    return '/staff/viewings';
  }
}

export async function renderSignInPage(app, navigate) {
  navigateFn = navigate;
  wire(app);
  // The front address offers the two sign-ins; it never signs anyone in.
  if (location.pathname === '/' || location.pathname === '') {
    app.innerHTML = renderChoice();
    app.querySelector('h1')?.focus({ preventScroll: true });
    return;
  }
  if (await getSession()) { navigate(await home()); return; }
  show(app);
}

function show(app, options = {}) {
  app.innerHTML = renderSignIn({ side: side(), ...options });
  const first = options.message && options.email ? 'input[name="password"]' : 'h1';
  app.querySelector(first)?.focus({ preventScroll: true });
}

function wire(app) {
  if (wired) return;
  wired = true;
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-form="sign-in"]');
    if (!form) return;
    e.preventDefault();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { show(app, { message: 'Please enter your full email address.' }); app.querySelector('input[name="email"]').focus(); return; }
    if (!password) { show(app, { email, message: 'Please enter your password.' }); return; }
    form.querySelector('button[type="submit"]').disabled = true;
    if (await signInWithPassword(email, password)) navigateFn(await home());
    else show(app, { email, message: 'That email address and password did not match. Please try again.' });
  });
}
