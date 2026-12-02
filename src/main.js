import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/visit.css';

import { loadViewing } from './data/index.js';
import { renderWelcome } from './visit/welcome.js';
import { renderList } from './visit/list.js';
import { renderShortlist } from './visit/shortlist.js';
import { setupPageActions } from './visit/actions.js';
import { recordOpened } from './data/activity.js';
import { renderClosed, renderNotFound, renderUnavailable } from './visit/calm.js';
import { prepareRoom, showRoom, hideRoom, renderRoomUi, renderRoomPreparing, attachTourUi, attachPreparing } from './visit/room.js';

const app = document.getElementById('app');
const cache = new Map();

// Addresses: /view/<token>, /view/<token>/list, /view/<token>/room
function parse(pathname) {
  const m = pathname.match(/^\/view\/([A-Za-z0-9_-]+)(?:\/(list|room|shortlist))?\/?$/);
  return m ? { token: m[1], page: m[2] ?? 'welcome' } : null;
}

async function render() {
  // Salesperson pages live under /staff and load separately.
  if (location.pathname === '/staff' || location.pathname.startsWith('/staff/')) {
    hideRoom();
    const { renderStaff } = await import('./staff/index.js');
    await renderStaff(app, (path) => { history.pushState(null, '', path); render(); });
    window.scrollTo(0, 0);
    return;
  }
  if (location.pathname === '/' || location.pathname === '') {
    history.replaceState(null, '', '/view/demo'); // the demo viewing, until stage 6
  }
  const route = parse(location.pathname);
  if (!route) { show(renderNotFound()); return; }

  if (!cache.has(route.token)) cache.set(route.token, loadViewing(route.token));
  const data = await cache.get(route.token);
  if (data.status === 'unavailable') cache.delete(route.token);

  const base = `/view/${route.token}`;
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
