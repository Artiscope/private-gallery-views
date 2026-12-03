import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/visit.css';

import { loadViewing, loadShow } from './data/index.js';
import { renderWelcome } from './visit/welcome.js';
import { renderList } from './visit/list.js';
import { renderShortlist } from './visit/shortlist.js';
import { setupPageActions } from './visit/actions.js';
import { recordOpened } from './data/activity.js';
import { renderClosed, renderNotFound, renderUnavailable } from './visit/calm.js';
import { prepareRoom, showRoom, hideRoom, renderRoomUi, renderRoomPreparing, attachTourUi, attachPreparing } from './visit/room.js';

const app = document.getElementById('app');
const cache = new Map();

// Addresses: /view/<token>[/list|/room|/shortlist] for private views and
// /show/<address>[/...] for public shows.
function parse(pathname) {
  const m = pathname.match(/^\/view\/([A-Za-z0-9_-]+)(?:\/(list|room|shortlist))?\/?$/);
  if (m) return { token: m[1], page: m[2] ?? 'welcome', base: `/view/${m[1]}`, load: () => loadViewing(m[1]) };
  const s = pathname.match(/^\/show\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(list|room|shortlist))?\/?$/);
  if (s) return { token: `show-${s[1]}`, page: s[2] ?? 'welcome', base: `/show/${s[1]}`, load: () => loadShow(s[1]) };
  return null;
}

// Inside a shop page (the Shopify embed), offer full screen.
const embedded = new URLSearchParams(location.search).has('embed') && window.self !== window.top;
if (embedded) {
  document.documentElement.classList.add('is-embedded');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'fullscreen-chip';
  b.textContent = 'View full screen';
  b.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      await document.documentElement.requestFullscreen();
    } catch {
      window.open(location.href.replace(/[?&]embed(=[^&]*)?/, ''), '_blank', 'noopener');
    }
  });
  document.addEventListener('fullscreenchange', () => { b.textContent = document.fullscreenElement ? 'Leave full screen' : 'View full screen'; });
  document.body.append(b);
}

async function render() {
  // A company's accent applies only to its own viewers' pages (set further down).
  document.documentElement.style.removeProperty('--brass');
  // Salesperson pages live under /staff and load separately.
  if (location.pathname === '/staff' || location.pathname.startsWith('/staff/')) {
    hideRoom();
    const { renderStaff } = await import('./staff/index.js');
    await renderStaff(app, (path) => { history.pushState(null, '', path); render(); });
    window.scrollTo(0, 0);
    return;
  }
  // The sign-in pages: /sign-in for a company's staff, /sign-in/admin for the software's admin.
  if (location.pathname === '/sign-in' || location.pathname.startsWith('/sign-in/')) {
    hideRoom();
    const { renderSignInPage } = await import('./signin/index.js');
    await renderSignInPage(app, (path) => { history.pushState(null, '', path); render(); });
    window.scrollTo(0, 0);
    return;
  }
  // The admin area (the software owner's pages) lives under /admin and
  // loads separately too. Its first address, /owner, still works.
  if (location.pathname === '/owner' || location.pathname.startsWith('/owner/')) {
    history.replaceState(null, '', location.pathname.replace(/^\/owner/, '/admin') + location.search);
  }
  if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) {
    hideRoom();
    const { renderOwner } = await import('./owner/index.js');
    await renderOwner(app, (path) => { history.pushState(null, '', path); render(); });
    window.scrollTo(0, 0);
    return;
  }
  if (location.pathname === '/' || location.pathname === '') {
    history.replaceState(null, '', '/view/demo'); // the demo viewing, until stage 6
  }
  const route = parse(location.pathname);
  if (!route) { show(renderNotFound()); return; }

  if (!cache.has(route.token)) cache.set(route.token, route.load());
  const data = await cache.get(route.token);
  // The company's accent replaces the house brass on this viewer's pages.
  if (/^#[0-9a-fA-F]{6}$/.test(data?.gallery?.accent_colour || '')) document.documentElement.style.setProperty('--brass', data.gallery.accent_colour);
  if (data.status === 'unavailable') cache.delete(route.token);

  const { base } = route;
  if (route.page !== 'room') hideRoom();
  if (data.status === 'open') recordOpened(route.token);
  if (data.status === 'not-found') show(renderNotFound());
  else if (data.status === 'unavailable') show(renderUnavailable());
  else if (data.status === 'closed') show(renderClosed(data));
  else if (route.page === 'list') {
    show(renderList(data, base, { no3d: history.state?.no3d }));
    setupPageActions(data, route.token, { returnLabel: 'Return to the list' });
  } else if (route.page === 'shortlist') {
    show(renderShortlist(data, base));
    setupPageActions(data, route.token, { returnLabel: 'Return to the shortlist' });
  }
  else if (route.page === 'room') await enterRoom(data, base);
  else {
    show(renderWelcome(data, base));
    prepareRoom(data); // build the room quietly behind the welcome
  }
}

async function enterRoom(data, base) {
  const pending = prepareRoom(data);
  let settled = false;
  pending.then(() => { settled = true; });
  await Promise.resolve();
  let stopPreparing = null;
  if (!settled) {
    show(renderRoomPreparing(data, base));
    stopPreparing = attachPreparing(app);
  }
  const viewer = await pending;
  stopPreparing?.();
  if (!location.pathname.endsWith('/room')) return; // visitor left while it loaded
  if (!viewer) {
    history.replaceState({ no3d: true }, '', `${base}/list`);
    show(renderList(data, base, { no3d: true }));
    return;
  }
  show(renderRoomUi(data, base));
  attachTourUi(app, data);
  showRoom();
}

let first = true;
function show(html) {
  app.innerHTML = html;
  window.scrollTo(0, 0);
  // After the first screen, move focus to the new heading so screen readers announce it.
  if (!first) app.querySelector('h1')?.focus({ preventScroll: true });
  first = false;
}

document.addEventListener('click', (e) => {
  const retry = e.target.closest('[data-action="retry"]');
  if (retry) { render(); return; }
  const link = e.target.closest('a[data-link]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  if (link.getAttribute('href') !== location.pathname) history.pushState(null, '', link.getAttribute('href'));
  render();
});
window.addEventListener('popstate', render);
// Removing the last kept work on the shortlist page redraws it.
import('./data/index.js').then(({ onShortlistChange }) => onShortlistChange(() => {
  if (location.pathname.endsWith('/shortlist')) render();
}));

render();
