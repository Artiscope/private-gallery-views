// Looks after the single 3D viewer (building it quietly behind the welcome
// screen, revealing it on entry) and the words-only tour controls over it.
import { esc } from './html.js';

let stage = null;
let viewerPromise = null;
let viewer = null;
let unsubscribe = null;
let keyHandler = null;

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
  unsubscribe?.();
  unsubscribe = null;
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = null;
}

const roomsText = (n, rooms) => `${n} ${n === 1 ? 'work' : 'works'} in ${rooms === 2 ? 'two rooms' : 'one room'}`;

export function renderRoomUi({ gallery, viewing }, base) {
  document.title = `${gallery.name}, the gallery`;
  return `
  <div class="room-ui">
    <header class="topbar">
      <span class="room-chip gallery-name">${esc(gallery.name)}</span>
      <a class="room-chip text-link" href="${base}" data-link>Return to the welcome</a>
    </header>
    <h1 class="visually-hidden" tabindex="-1">The gallery room</h1>

    <section class="tour-panel" aria-label="Tour">
      <div class="tour-panel__text" aria-live="polite">
        <div data-show="entrance">
          ${viewing.exhibition_title ? `<p class="tour-panel__title">${esc(viewing.exhibition_title)}</p>` : ''}
          <p class="tour-panel__quiet" data-rooms></p>
        </div>
        <div data-show="work">
          <p class="eyebrow" data-position></p>
          <p class="tour-panel__title" data-title></p>
          <p class="tour-panel__quiet" data-byline></p>
        </div>
        <div data-show="free">
          <p class="tour-panel__hint">Drag to look around. Select the floor to walk, or a work to stand in front of it.</p>
        </div>
      </div>
      <div class="tour-panel__actions">
        <button class="button" type="button" data-act="begin" data-show="entrance">Begin the tour</button>
        <button class="text-link" type="button" data-act="previous" data-show="work">Previous work</button>
        <button class="button" type="button" data-act="next" data-show="work">Next work</button>
        <button class="text-link" type="button" data-act="free" data-show="work">Look around freely</button>
        <button class="button" type="button" data-act="continue" data-show="free">Continue the tour</button>
      </div>
    </section>
  </div>`;
}

// Connects the controls to the viewer and keeps the words up to date.
export function attachTourUi(root, { works }) {
  if (!viewer) return;
  const panel = root.querySelector('.tour-panel');
  const q = (sel) => panel.querySelector(sel);

  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'begin') viewer.beginTour();
    if (act === 'next') viewer.next();
    if (act === 'previous') viewer.previous();
    if (act === 'free') viewer.lookFreely();
    if (act === 'continue') viewer.continueTour();
  });

  keyHandler = (e) => {
    if (e.target.closest?.('input, textarea, select')) return;
    const { mode } = viewer.state;
    if (e.key === 'ArrowRight') { e.preventDefault(); if (mode === 'entrance') viewer.beginTour(); else viewer.next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (mode !== 'entrance') viewer.previous(); }
    if (e.key === 'Escape' && (mode === 'work' || mode === 'walking')) viewer.lookFreely();
  };
  document.addEventListener('keydown', keyHandler);

  // Tell the viewer how much of the screen the controls cover, so works are
  // framed in the clear part above the panel.
  const topbar = root.querySelector('.topbar');
  const measure = () => {
    const h = window.innerHeight || 1;
    const top = topbar.getBoundingClientRect().bottom / h;
    const bottom = (h - panel.getBoundingClientRect().top) / h;
    viewer.setInsets({ top: Math.min(top, 0.25), bottom: Math.min(bottom, 0.45) });
  };
  measure();
  window.addEventListener('resize', measure);

  let lastMode = null;
  unsubscribe = viewer.on((s) => {
    // While walking, show what you are walking towards.
    const view = s.mode === 'walking' ? (s.index >= 0 ? 'work' : 'free') : s.mode;
    const focusedAct = document.activeElement?.dataset?.act;
    panel.querySelectorAll('[data-show]').forEach((el) => { el.hidden = el.dataset.show !== view; });
    q('[data-rooms]').textContent = roomsText(s.total, s.roomsUsed);
    if (s.index >= 0) {
      const w = works[s.index];
      q('[data-position]').textContent = `Work ${s.index + 1} of ${s.total}`;
      q('[data-title]').textContent = w.title;
      q('[data-byline]').textContent = `${w.artist}, ${w.year}`;
    }
    q('[data-act="next"]').textContent = s.index === s.total - 1 ? 'Return to the first work' : 'Next work';
    q('[data-act="previous"]').hidden = view !== 'work' || s.index <= 0;
    q('[data-act="continue"]').textContent = s.index < 0 ? 'Begin the tour' : 'Continue the tour';
    // Keep keyboard focus on a visible control when the controls change.
    if (view !== lastMode && focusedAct && panel.querySelector(`[data-act="${focusedAct}"]`)?.hidden) {
      panel.querySelector('[data-act]:not([hidden]).button')?.focus({ preventScroll: true });
    }
    lastMode = view;
    measure();
  });
}

export function renderRoomPreparing({ gallery }) {
  return `
  <div class="room-ui room-ui--preparing">
    <header class="topbar"><span class="gallery-name">${esc(gallery.name)}</span></header>
    <h1 class="room-ui__preparing" tabindex="-1">Preparing the room</h1>
  </div>`;
}
