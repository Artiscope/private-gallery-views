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
import { renderClosed, renderNotFound, renderUnavailable, renderNotHere } from './visit/calm.js';
import { frameAllowed, directPath, EMBED_PREFIX } from './visit/embed-check.js';
import { openOwnRoom, closeOwnRoom } from './visit/own-room.js';
import { featuresOf } from './visit/work-bits.js';
import { prepareRoom, showRoom, hideRoom, renderRoomUi, renderRoomPreparing, attachTourUi, attachPreparing } from './visit/room.js';
import { logoColours } from './visit/logo-colours.js';

const app = document.getElementById('app');
const cache = new Map();

// Addresses: /view/<token>[/list|/room|/shortlist|/own-room] for private views and
// /show/<address>[/...] for public shows. A private view shown inside a
// company's own website uses /embed/view/<token>/... (see embed-check.js).
function parse(pathname) {
  const m = pathname.match(/^(\/embed)?\/view\/([A-Za-z0-9_-]+)(?:\/(list|room|shortlist|own-room))?\/?$/);
  if (m) return { token: m[2], page: m[3] ?? 'welcome', base: `${m[1] ?? ''}/view/${m[2]}`, framedPrivate: !!m[1], load: () => loadViewing(m[2]) };
  const s = pathname.match(/^\/show\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(list|room|shortlist|own-room))?\/?$/);
  if (s) return { token: `show-${s[1]}`, page: s[2] ?? 'welcome', base: `/show/${s[1]}`, load: () => loadShow(s[1]) };
  return null;
}

// Inside a company's own page (a public show, or a private view at an
// /embed address), offer full screen.
const framed = window.self !== window.top;
const embedded = framed && (new URLSearchParams(location.search).has('embed') || location.pathname.startsWith(`${EMBED_PREFIX}/view/`));
// The same page outside the frame.
function directUrl() {
  const url = new URL(location.href);
  url.pathname = directPath(url.pathname);
  url.searchParams.delete('embed');
  return url.href;
}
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
      window.open(directUrl(), '_blank', 'noopener');
    }
  });
  document.addEventListener('fullscreenchange', () => { b.textContent = document.fullscreenElement ? 'Leave full screen' : 'View full screen'; });
  document.body.append(b);
}

// A member's preview: a quiet bar across the top of every page of it, so
// nobody mistakes it for the sent link. Closing it closes the tab the
// create page opened, or else goes back to the create page.
function showPreviewBar() {
  if (document.querySelector('.preview-bar')) return;
  const bar = document.createElement('div');
  bar.className = 'preview-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span class="preview-bar__text">Preview. Nothing is sent yet, and nothing is recorded.</span><span class="preview-bar__short">Preview</span><button class="preview-bar__close" type="button">Close preview</button>';
  bar.querySelector('button').addEventListener('click', () => {
    window.close();
    setTimeout(() => { location.href = '/staff/new'; }, 200);
  });
  document.body.append(bar);
  document.documentElement.classList.add('is-preview');
}

async function render() {
  closeOwnRoom();
  // A company's colours apply only to its own viewers' pages (set further down).
  for (const v of ['--brass', '--panel', '--logo-tile']) document.documentElement.style.removeProperty(v);
  // Salesperson pages live under /staff and load separately.
  if (location.pathname === '/staff' || location.pathname.startsWith('/staff/')) {
    hideRoom();
    const { renderStaff } = await import('./staff/index.js');
    await renderStaff(app, (path) => { history.pushState(null, '', path); render(); });
    window.scrollTo(0, 0);
    return;
  }
  // The front address offers the two sign-ins: /sign-in for members (a
  // company's team), /sign-in/admin for the software's admin.
  if (location.pathname === '/' || location.pathname === '' || location.pathname === '/sign-in' || location.pathname.startsWith('/sign-in/')) {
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
  // An /embed address opened on its own, outside any frame, is simply the view.
  if (!framed && location.pathname.startsWith(`${EMBED_PREFIX}/view/`)) history.replaceState(history.state, '', directPath(location.pathname) + location.search);
  const route = parse(location.pathname);
  if (!route) { show(renderNotFound()); return; }

  if (!cache.has(route.token)) cache.set(route.token, route.load());
  const data = await cache.get(route.token);
  // The company's accent replaces the house brass on this viewer's pages.
  if (/^#[0-9a-fA-F]{6}$/.test(data?.gallery?.accent_colour || '')) document.documentElement.style.setProperty('--brass', data.gallery.accent_colour);
  if (data.status === 'unavailable') cache.delete(route.token);
  // Colours from the company's logo, once they have been worked out (the
  // house colours show for that moment). Their own accent, if chosen, stays.
  logoColours(data?.gallery).then((c) => {
    if (!c || parse(location.pathname)?.token !== route.token) return;
    const root = document.documentElement.style;
    if (c.panel) root.setProperty('--panel', c.panel);
    if (c.accent) root.setProperty('--brass', c.accent);
    root.setProperty('--logo-tile', c.tile);
  });
  // A framed private view is shown only on its company's own website.
  if (framed && route.framedPrivate && ['open', 'closed'].includes(data.status)
      && !frameAllowed(data.gallery?.embed_origin, { ancestorOrigins: location.ancestorOrigins, referrer: document.referrer })) {
    hideRoom();
    show(renderNotHere(directUrl()));
    return;
  }

  const { base } = route;
  if (route.token === 'preview' && data.status === 'open') showPreviewBar();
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
  else if (route.page === 'own-room') {
    // Only where the company has it switched on; otherwise back to the welcome.
    if (!featuresOf(data.gallery).ownRoom || !data.works.length) { history.replaceState(null, '', base); return render(); }
    openOwnRoom(app, data, base);
    setupPageActions(data, route.token, { returnLabel: 'Return to your room' });
    first = false;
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
