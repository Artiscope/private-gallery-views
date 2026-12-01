// Looks after the single 3D viewer: starts building it quietly while the
// welcome screen is showing, then reveals it when the visitor enters.
import { esc } from './html.js';

let stage = null;
let viewerPromise = null;
let viewer = null;

function stageElement() {
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'stage';
    stage.hidden = true;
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
        const el = stageElement();
        el.hidden = false; // must have a size while it is built
        el.classList.add('stage--behind');
        viewer = await createViewer({ container: el, gallery: data.gallery });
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
  const el = stageElement();
  el.hidden = false;
  el.classList.remove('stage--behind');
  viewer?.show();
}

export function hideRoom() {
  if (!stage) return;
  stage.classList.add('stage--behind');
  viewer?.hide();
}

export function renderRoomUi({ gallery }, base) {
  document.title = `${gallery.name}, the gallery`;
  return `
  <div class="room-ui">
    <header class="topbar">
      <span class="gallery-name">${esc(gallery.name)}</span>
      <a class="text-link" href="${base}" data-link>Return to the welcome</a>
    </header>
    <h1 class="visually-hidden" tabindex="-1">The gallery room</h1>
    <p class="room-ui__hint">Drag to look around.</p>
  </div>`;
}

export function renderRoomPreparing({ gallery }) {
  return `
  <div class="room-ui room-ui--preparing">
    <header class="topbar"><span class="gallery-name">${esc(gallery.name)}</span></header>
    <h1 class="room-ui__preparing" tabindex="-1">Preparing the room</h1>
  </div>`;
}
