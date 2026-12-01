// Looks after the single 3D viewer (building it quietly behind the welcome
// screen, revealing it on entry) and the words-only controls over it.
import { esc } from './html.js';
import { getShortlist } from '../data/index.js';
import { detailsList, keepButton, enquireBlock } from './work-bits.js';
import { setupPageActions, shortlistCountText } from './actions.js';

let stage = null;
let viewerPromise = null;
let viewer = null;
let cleanup = [];

function stageElement() {
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'stage stage--behind';
    document.body.prepend(stage);
  }
  return stage;
}

// Returns a promise of the viewer, or null if this device cannot show 3D.
export function prepareRoom(data) {
  if (!viewerPromise) {
    viewerPromise = import('../viewer/index.js')
      .then(async ({ canShow3D, createViewer }) => {
        if (!canShow3D()) return null;
        viewer = await createViewer({ container: stageElement(), gallery: data.gallery, works: data.works });
        if (import.meta.env.DEV) window.__viewer = viewer;
        return viewer;
      })
      .catch((err) => {
        console.warn('3D room unavailable', err);
        viewerPromise = Promise.resolve(null);
        return null;
      });
  }
  return viewerPromise;
}

export function showRoom() {
  stageElement().classList.remove('stage--behind');
  viewer?.show();
}

export function hideRoom() {
  if (!stage) return;
  stage.classList.add('stage--behind');
  viewer?.hide();
  cleanup.forEach((fn) => fn());
  cleanup = [];
}

const roomsText = (n, rooms) => `${n} ${n === 1 ? 'work' : 'works'} in ${rooms === 2 ? 'two rooms' : 'one room'}`;

export function renderRoomUi({ gallery, viewing, viewing: { token } }, base) {
  document.title = `${gallery.name}, the gallery`;
  const count = getShortlist(token).length;
  return `
  <div class="room-ui">
    <header class="topbar">
      <span class="room-chip gallery-name" data-show-in="entrance free">${esc(gallery.name)}</span>
      <button class="room-chip text-link" type="button" data-act="step-back" data-show-in="work">Step back to the room</button>
      <div class="topbar__right">
        <a class="room-chip text-link" href="${base}/shortlist" data-link data-shortlist-link ${count ? '' : 'hidden'}>${shortlistCountText(count)}</a>
        <a class="room-chip text-link" href="${base}" data-link data-show-in="entrance free">Return to the welcome</a>
      </div>
    </header>
    <h1 class="visually-hidden" tabindex="-1">The gallery room</h1>

    <section class="tour-panel" data-show-in="entrance free" aria-label="Tour">
      <div data-show-in="entrance">
        ${viewing.exhibition_title ? `<p class="tour-panel__title">${esc(viewing.exhibition_title)}</p>` : ''}
        <p class="tour-panel__quiet" data-rooms></p>
      </div>
      <p class="tour-panel__hint" data-show-in="free">Drag to look around. Select the floor to walk, or a work to stand in front of it.</p>
      <div class="tour-panel__actions">
        <button class="button" type="button" data-act="begin" data-show-in="entrance">Begin the tour</button>
        <button class="button" type="button" data-act="continue" data-show-in="free">Continue the tour</button>
      </div>
    </section>

    <section class="work-panel" data-show-in="work" aria-label="About this work">
      <div class="work-panel__body" aria-live="polite"></div>
      <nav class="work-panel__nav" aria-label="Tour">
        <button class="text-link" type="button" data-act="previous">Previous work</button>
        <button class="text-link" type="button" data-act="next">Next work</button>
      </nav>
    </section>

    <section class="closer-bar" data-show-in="closer" aria-label="Looking closer">
      <p class="closer-bar__title" data-closer-title></p>
      <button class="button" type="button" data-act="step-back">Step back from the work</button>
    </section>

    <p class="true-size-note" data-show-in="work" aria-hidden="true">Shown at true size, hung at eye level</p>
  </div>`;
}

function workBody(data, work, index) {
  const kept = getShortlist(data.viewing.token).includes(work.id);
  return `
    <p class="eyebrow">Work ${index + 1} of ${data.works.length}</p>
    <h2 class="work-panel__title">${esc(work.title)}</h2>
    <p class="work-panel__byline">${esc(work.artist)}, ${esc(work.year)}</p>
    ${detailsList(work, data.viewing)}
    ${enquireBlock(data.staff, work)}
    <div class="work-panel__tools">
      ${keepButton(work, kept)}
      <button class="text-link" type="button" data-act="closer">Look closer</button>
      <button class="text-link" type="button" data-act="scale" aria-pressed="false">Show scale</button>
      ${work.url ? `<a class="text-link" href="${esc(work.url)}" target="_blank" rel="noopener">View full details</a>` : ''}
    </div>`;
}

// Connects the controls to the viewer and keeps the words up to date.
export function attachTourUi(root, data) {
  if (!viewer) return;
  const { works } = data;
  const ui = root.querySelector('.room-ui');
  const body = ui.querySelector('.work-panel__body');
  setupPageActions(data, data.viewing.token);

  const onClick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'begin') viewer.beginTour();
    if (act === 'next') viewer.next();
    if (act === 'previous') viewer.previous();
    if (act === 'continue') viewer.continueTour();
    if (act === 'step-back') viewer.stepBack();
    if (act === 'closer') viewer.lookCloser();
    if (act === 'scale') viewer.setScale(!viewer.state.scale);
  };
  ui.addEventListener('click', onClick);

  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select, dialog')) return;
    const { mode } = viewer.state;
    if (e.key === 'ArrowRight') { e.preventDefault(); if (mode === 'entrance') viewer.beginTour(); else viewer.next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (mode !== 'entrance') viewer.previous(); }
    if (e.key === 'Escape' && (mode === 'work' || mode === 'closer')) viewer.stepBack();
  };
  document.addEventListener('keydown', onKey);
  cleanup.push(() => document.removeEventListener('keydown', onKey));

  // Tell the viewer how much of the screen the controls cover, so works are
  // framed in the clear part beside or above the panel.
  const topbar = ui.querySelector('.topbar');
  const measure = () => {
    const W = window.innerWidth || 1;
    const H = window.innerHeight || 1;
    const visible = [...ui.querySelectorAll('.tour-panel, .work-panel, .closer-bar')].find((p) => !p.hidden);
    const insets = { top: Math.min(topbar.getBoundingClientRect().bottom / H, 0.25), bottom: 0, left: 0, right: 0 };
    if (visible) {
      const r = visible.getBoundingClientRect();
      const docksRight = r.left > W * 0.45 && r.height > H * 0.5;
      if (docksRight) insets.right = Math.min((W - r.left) / W, 0.5);
      else insets.bottom = Math.min((H - r.top) / H, 0.55);
    }
    viewer.setInsets(insets);
  };
  window.addEventListener('resize', measure);
  document.addEventListener('panel-resized', measure);
  cleanup.push(() => window.removeEventListener('resize', measure), () => document.removeEventListener('panel-resized', measure));

  let shownIndex = -1;
  let lastView = null;
  const unsubscribe = viewer.on((s) => {
    const view = s.mode === 'walking' ? s.heading : s.mode;
    const focusedAct = document.activeElement?.closest?.('.room-ui') ? document.activeElement.dataset.act : null;

    ui.querySelectorAll('[data-show-in]').forEach((el) => {
      el.hidden = !el.dataset.showIn.split(' ').includes(view);
    });
    ui.querySelector('[data-rooms]').textContent = roomsText(s.total, s.roomsUsed);
    ui.querySelector('[data-act="continue"]').textContent = s.index < 0 ? 'Begin the tour' : 'Continue the tour';

    if (s.index >= 0) {
      const w = works[s.index];
      if (s.index !== shownIndex) {
        body.innerHTML = workBody(data, w, s.index);
        shownIndex = s.index;
      }
      ui.querySelector('[data-closer-title]').textContent = `${w.title}, ${w.artist}`;
      const scaleBtn = body.querySelector('[data-act="scale"]');
      scaleBtn.textContent = s.scale ? 'Hide scale' : 'Show scale';
      scaleBtn.setAttribute('aria-pressed', String(s.scale));
      ui.querySelector('[data-act="next"]').textContent = s.index === s.total - 1 ? 'Return to the first work' : 'Next work';
      ui.querySelector('[data-act="previous"]').style.visibility = s.index <= 0 ? 'hidden' : '';
    }

    // Keep keyboard focus on something visible when the controls change.
    if (view !== lastView && focusedAct) {
      const same = ui.querySelector(`[data-act="${focusedAct}"]:not([hidden])`);
      if (!same || same.closest('[hidden]')) {
        const fallback = ui.querySelector('section:not([hidden]) .button, section:not([hidden]) [data-act="next"]');
        fallback?.focus({ preventScroll: true });
      }
    }
    lastView = view;
    measure();
  });
  cleanup.push(unsubscribe, () => ui.removeEventListener('click', onClick));
}

export function renderRoomPreparing({ gallery }) {
  return `
  <div class="room-ui room-ui--preparing">
    <header class="topbar"><span class="gallery-name">${esc(gallery.name)}</span></header>
    <h1 class="room-ui__preparing" tabindex="-1">Preparing the room</h1>
  </div>`;
}
