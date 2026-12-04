// Looks after the single 3D viewer (building it quietly behind the welcome
// screen, revealing it on entry) and the words-only controls over it.
import { esc } from './html.js';
import { getShortlist, formatSize, formatDate } from '../data/index.js';
import { attachTips } from './tips.js';
import { detailsList, keepHeart, zoomButtons, enquireBlock, featuresOf } from './work-bits.js';
import { setupPageActions, shortlistCountText } from './actions.js';
import { record, createStandTimer } from '../data/activity.js';

let stage = null;
let viewerPromise = null;
let viewer = null;
let cleanup = [];
let uiBase = '';   // this viewing's address, for links on the work card
// Loading progress, for the "Hanging the works, 9 of 17" screen.
let progress = { loaded: 0, total: 0 };
const progressListeners = new Set();
const SLOW_AFTER_MS = 20000;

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
        viewer = await createViewer({
          container: stageElement(), gallery: data.gallery, works: data.works, title: data.viewing.exhibition_title,
          roomStyle: data.viewing.room_style,
          // The welcome lettered on the lobby wall: the viewer's name (not
          // for a public show), and the salesperson's note signed.
          welcome: {
            name: data.viewing.kind === 'show' ? '' : data.viewing.collector_name,
            note: data.viewing.note || '',
            sign: data.viewing.note && data.staff?.name ? `${data.staff.name}, ${data.gallery.name}` : '',
          },
          onProgress: (p) => { progress = p; progressListeners.forEach((fn) => fn(p)); },
        });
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

let entered = false;
export function showRoom() {
  const el = stageElement();
  // The first time in, the room fades up slowly from dark.
  const fade = el.querySelector('.viewer-fade');
  if (!entered && fade && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fade.classList.add('viewer-fade--slow', 'viewer-fade--on');
    requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove('viewer-fade--on')));
    setTimeout(() => fade.classList.remove('viewer-fade--slow'), 1800);
  }
  entered = true;
  el.classList.remove('stage--behind');
  viewer?.show();
}

export function hideRoom() {
  if (!stage) return;
  stage.classList.add('stage--behind');
  viewer?.hide();
  cleanup.forEach((fn) => fn());
  cleanup = [];
}

const GUIDE_KEY = 'pv-walk-guide-seen';
let guideSeen = false;
try { guideSeen = localStorage.getItem(GUIDE_KEY) === '1'; } catch { /* storage unavailable */ }

const roomsText = (n, rooms) => `${n} ${n === 1 ? 'work' : 'works'} in the gallery${rooms === 2 ? ' and living room' : ''}`;

// "Works by ...": the artists in the viewing, in tour order, each once.
function artistsLine(works) {
  const names = [...new Set(works.map((w) => w.artist?.trim()).filter(Boolean))];
  if (!names.length) return '';
  if (names.length === 1) return `Works by ${names[0]}`;
  const shown = names.slice(0, 4);
  const more = names.length - shown.length;
  return more > 0
    ? `Works by ${shown.join(', ')} and ${more} more`
    : `Works by ${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

export function renderRoomUi({ gallery, viewing, staff, works = [], viewing: { token } }, base) {
  document.title = `${gallery.name}, the gallery`;
  uiBase = base;
  const count = featuresOf(gallery).keep ? getShortlist(token).length : 0;
  return `
  <div class="room-ui room-ui--entering">
    <header class="topbar">
      <span class="room-chip gallery-name" data-show-in="entrance inside free lost">${esc(gallery.name)}</span>
      <button class="room-chip text-link" type="button" data-act="step-back" data-show-in="work">Step back to the room</button>
      <div class="topbar__right">
        <a class="room-chip text-link" href="${base}/shortlist" data-link data-shortlist-link ${count ? '' : 'hidden'}>${shortlistCountText(count)}</a>
        <a class="room-chip text-link" href="${base}" data-link data-show-in="entrance inside free">Return to the welcome</a>
      </div>
    </header>
    <h1 class="visually-hidden" tabindex="-1">The gallery room</h1>

    <!-- In the lobby the welcome is lettered on the wall; here it is for
         screen readers only. No card covers the lobby (owner's request). -->
    <div class="visually-hidden" data-show-in="entrance" aria-live="polite">
      <p>Welcome to ${esc(gallery.name)}${viewing.kind === 'show' ? '' : `, ${esc(viewing.collector_name)}`}.</p>
      ${viewing.exhibition_title ? `<p>${esc(viewing.exhibition_title)}.</p>` : ''}
      ${artistsLine(works) ? `<p>${esc(artistsLine(works))}.</p>` : ''}
      ${viewing.note ? `<p>${esc(viewing.note)}${staff?.name ? ` ${esc(staff.name)}, ${esc(gallery.name)}` : ''}</p>` : ''}
      <p>You will be taken into the gallery in a moment.</p>
    </div>

    <section class="tour-panel" data-show-in="inside free" aria-label="Tour">
      <!-- Just inside the gallery: how to see it. -->
      <div data-show-in="inside">
        ${viewing.exhibition_title ? `<p class="eyebrow">${esc(viewing.exhibition_title)}</p>` : ''}
        <p class="tour-panel__title">How would you like to see the works?</p>
        <p class="tour-panel__quiet" data-rooms></p>
      </div>
      <div class="walk-guide" data-show-in="free" data-guide>
        <p class="eyebrow">Moving round the room</p>
        <ul class="walk-guide__list">
          <li>Drag to look around.</li>
          <li>Select the floor to walk there.</li>
          <li>Select a work to stand in front of it.</li>
          <li>Select the doorway or Exit to leave the gallery.</li>
          <li data-guide-tour>Continue the tour takes you from work to work.</li>
        </ul>
      </div>
      <p class="tour-panel__hint" data-show-in="free" data-guide-short>Drag to look around. Select the floor to walk, or a work to stand in front of it.</p>
      <div class="tour-panel__actions">
        <button class="button" type="button" data-act="begin" data-show-in="inside">Begin the tour</button>
        <button class="text-link" type="button" data-act="free" data-show-in="inside">Walk around freely</button>
        <button class="button" type="button" data-act="continue" data-show-in="free">Continue the tour</button>
        <button class="text-link" type="button" data-act="leave-living" data-show-in="free" hidden>Back to the gallery</button>
        <button class="text-link" type="button" data-act="guide-done" data-show-in="free">Got it</button>
      </div>
    </section>

    <section class="work-panel" data-show-in="work" aria-label="About this work">
      <div class="work-panel__body" aria-live="polite"></div>
      <div class="works-picker" hidden>
        <div class="works-picker__top">
          <h2 class="works-picker__title" tabindex="-1">All works</h2>
          <button class="text-link" type="button" data-act="all-close">Back to this work</button>
        </div>
        <ul class="works-picker__list"></ul>
      </div>
      <nav class="work-panel__nav" aria-label="Tour">
        <button class="text-link" type="button" data-act="previous">Previous</button>
        <button class="text-link" type="button" data-act="all" aria-expanded="false">All works</button>
        <button class="text-link" type="button" data-act="next">Next</button>
      </nav>
    </section>

    <section class="closer-bar" data-show-in="closer" aria-label="Looking closer">
      <p class="closer-bar__title" data-closer-title></p>
      ${zoomButtons({ out: 'step-back', closer: 'closer' })}
    </section>

    <p class="true-size-note" data-show-in="work" aria-hidden="true">Shown at true size, hung at eye level</p>

    <section class="lost-panel" data-show-in="lost" aria-live="assertive">
      <h2 class="lost-panel__title">The room needs a moment.</h2>
      <p>Your device paused the gallery, which can happen when it is low on memory.</p>
      <div class="calm__actions">
        <button class="button" type="button" data-act="reload">Return to the room</button>
        <a class="text-link" href="${base}/list" data-link>View as a list</a>
      </div>
    </section>
  </div>`;
}

// The works that can hang above the living room sofa, in tour order: the
// one that lives there and every one small enough to visit.
function homeChoices(data) {
  if (!viewer) return [];
  return data.works.map((_, i) => i).filter((i) => viewer.livesAtHome(i) || viewer.canSeeAtHome(i));
}

function workBody(data, work, index) {
  const kept = getShortlist(data.viewing.token).includes(work.id);
  const features = featuresOf(data.gallery);
  // A calm card (owner's request, 4 December 2026): the work in three short
  // lines, one way to get in touch, "View in a room", and the rest folded
  // under "More". The three icons sit together at the top.
  const facts = [formatSize(work), work.framed ? 'framed' : 'unframed', work.medium].filter(Boolean).join(', ');
  const extras = [
    features.ownRoom ? `<a class="text-link" href="${uiBase}/own-room?work=${encodeURIComponent(work.id)}" data-link>See it in your own room</a>` : '',
    features.scale ? '<button class="text-link" type="button" data-act="scale" aria-pressed="false">Show scale</button>' : '',
    work.url ? `<a class="text-link" href="${esc(work.url)}" target="_blank" rel="noopener">View full details</a>` : '',
  ].filter(Boolean).join('');
  return `
    <div class="work-panel__top">
      <p class="count">${index + 1} of ${data.works.length}</p>
      <span class="work-panel__icons">${zoomButtons({ closer: 'closer' })}${keepHeart(work, kept, features)}</span>
    </div>
    <h2 class="work-panel__title">${esc(work.title)}</h2>
    <p class="work-panel__byline">${esc(work.artist)}${work.year ? `, ${esc(work.year)}` : ''}</p>
    <p class="work-panel__facts">${esc(facts.charAt(0).toUpperCase() + facts.slice(1))}</p>
    ${data.viewing.show_prices && work.price ? `<p class="work-panel__price">${esc(work.price)}</p>` : ''}
    ${enquireBlock(data.staff, work, data.viewing, features)}
    <div class="home-strip" hidden>
      <p class="home-strip__label">Try another work here</p>
      <ul class="home-strip__list">${homeChoices(data).map((i) => `
        <li><button class="home-strip__item" type="button" data-home="${i}" aria-label="${esc(`${data.works[i].title}, ${data.works[i].artist}`)}"${i === index ? ' aria-current="true"' : ''}>
          <img src="${esc(data.works[i].images.thumb)}" alt="" loading="lazy">
        </button></li>`).join('')}
      </ul>
    </div>
    <div class="work-panel__tools">
      <button class="text-link" type="button" data-act="home" hidden>View in a room</button>
      <button class="text-link" type="button" data-act="gallery" hidden>Back to the gallery</button>
      ${extras ? '<button class="text-link" type="button" data-act="more" aria-expanded="false">More</button>' : ''}
    </div>
    ${extras ? `<div class="work-panel__tools work-panel__more" hidden>${extras}</div>` : ''}`;
}

// Connects the controls to the viewer and keeps the words up to date.
export function attachTourUi(root, data) {
  if (!viewer) return;
  const { works } = data;
  const features = featuresOf(data.gallery);
  const ui = root.querySelector('.room-ui');
  const body = ui.querySelector('.work-panel__body');
  setupPageActions(data, data.viewing.token);
  const token = data.viewing.token;
  const standTimer = createStandTimer(token);
  cleanup.push(() => standTimer.dispose());
  cleanup.push(attachTips(root));

  // In the lobby the welcome shows for a few moments, then the visitor is
  // walked slowly in through the curtains on their own (owner's request,
  // 4 December 2026). Inside, a card offers the tour or walking freely.
  if (viewer.state.mode === 'left') viewer.returnToLobby();
  const autoIn = setTimeout(() => { if (viewer.state.mode === 'entrance') viewer.lookFreely(); }, 9000);
  cleanup.push(() => clearTimeout(autoIn));

  const onClick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'begin') viewer.beginTour();
    if (act === 'next') { if (viewer.inLivingRoom()) stepHome(1); else viewer.next(); }
    if (act === 'previous') { if (viewer.inLivingRoom()) stepHome(-1); else viewer.previous(); }
    // Out of the living room: a visiting work goes back to its own place
    // with the visitor; otherwise the visitor walks back into the gallery.
    if (act === 'gallery' || act === 'leave-living') viewer.leaveLivingRoom();
    if (act === 'guide-done') {
      try { localStorage.setItem(GUIDE_KEY, '1'); } catch { /* shown again next time */ }
      guideSeen = true;
      showGuide(viewer.state.mode === 'walking' ? viewer.state.heading : viewer.state.mode);
      ui.querySelector('[data-act="continue"]').focus({ preventScroll: true });
      document.dispatchEvent(new Event('panel-resized'));
    }
    const home = e.target.closest('[data-home]');
    if (home) viewer.swapAtHome(Number(home.dataset.home));
    if (act === 'continue') viewer.continueTour();
    if (act === 'free') viewer.lookFreely();
    if (act === 'step-back') viewer.stepBack();
    if (act === 'closer') viewer.lookCloser();
    if (act === 'scale') viewer.setScale(!viewer.state.scale);
    if (act === 'more') {
      const btn = e.target.closest('[data-act="more"]');
      const more = ui.querySelector('.work-panel__more');
      const open = more.hidden;
      more.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Less' : 'More';
      document.dispatchEvent(new Event('panel-resized'));
    }
    if (act === 'home') {
      const { index, visiting } = viewer.state;
      if (visiting === index) viewer.returnToGallery(); else viewer.seeAtHome(index);
    }
    if (act === 'reload') location.reload();
    if (act === 'all') openPicker(true);
    if (act === 'all-close') openPicker(false);
    const go = e.target.closest('[data-go]');
    if (go) {
      const i = Number(go.dataset.go);
      const from = viewer.state.index;
      openPicker(false);
      if (i !== from) {
        // Walk the way round that is shorter in the tour: forward
        // (clockwise) or back.
        const ahead = (i - from + works.length) % works.length;
        viewer.goTo(i, ahead <= works.length / 2 ? -1 : 1);
      }
    }
  };

  // Previous and Next in the living room change the work above the sofa.
  function stepHome(by) {
    const choices = homeChoices(data);
    const at = choices.indexOf(viewer.state.index);
    if (choices.length < 2) return;
    viewer.swapAtHome(choices[(at + by + choices.length) % choices.length]);
  }

  // "All works": every work in the room, to go straight to one rather than
  // stepping through them (owner's request, 4 December 2026).
  const picker = ui.querySelector('.works-picker');
  const pickerList = picker.querySelector('.works-picker__list');
  const nav = ui.querySelector('.work-panel__nav');
  function openPicker(open) {
    if (open) {
      const here = viewer.state.index;
      pickerList.innerHTML = works.map((w, i) => `
        <li><button class="works-picker__item" type="button" data-go="${i}" ${i === here ? 'aria-current="true"' : ''}>
          <img class="works-picker__thumb" src="${esc(w.images.thumb)}" alt="" loading="lazy">
          <span class="works-picker__words">
            <span class="works-picker__name">${esc(w.title)}</span>
            <span class="works-picker__artist">${esc(w.artist)}${i === here ? ', you are here' : ''}</span>
          </span>
        </button></li>`).join('');
    }
    picker.hidden = !open;
    body.hidden = open;
    nav.hidden = open;
    ui.querySelector('[data-act="all"]').setAttribute('aria-expanded', String(open));
    if (open) {
      picker.querySelector('.works-picker__title').focus({ preventScroll: true });
      pickerList.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    } else ui.querySelector('[data-act="all"]').focus({ preventScroll: true });
    document.dispatchEvent(new Event('panel-resized'));
  }
  ui.addEventListener('click', onClick);

  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select, dialog')) return;
    const { mode } = viewer.state;
    if (e.key === 'ArrowRight') { e.preventDefault(); if (mode === 'entrance') viewer.beginTour(); else if (viewer.inLivingRoom()) stepHome(1); else viewer.next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (mode !== 'entrance') { if (viewer.inLivingRoom()) stepHome(-1); else viewer.previous(); } }
    if (e.key === 'Escape' && !picker.hidden) { openPicker(false); return; }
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
      // A card standing on the right covers the side of the screen, however
      // short it is; only a card across the width (phones) covers the bottom.
      const docksRight = r.left > W * 0.45 && r.width < W * 0.55;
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
  let lastZoom = 0;
  // The walking guide shows in full until the visitor says "Got it", then
  // only as one quiet line (owner's request, 4 December 2026).
  const showGuide = (view) => {
    const free = view === 'free';
    ui.querySelector('[data-guide]').hidden = !free || guideSeen;
    ui.querySelector('[data-guide-short]').hidden = !free || !guideSeen;
    ui.querySelector('[data-act="guide-done"]').hidden = !free || guideSeen;
  };
  const unsubscribe = viewer.on((s) => {
    // "Looked closer" is noted once each time the viewer leans in from the
    // usual place, whether by the button, the scroll wheel or a pinch.
    if (s.zoom > 0 && lastZoom === 0 && s.index >= 0) record(token, 'looked_closer', { workId: works[s.index].id });
    lastZoom = s.zoom;
    const view = s.mode === 'walking' ? s.heading : s.mode;
    // Left by the doorway or Exit: back to the welcome page.
    if (s.mode === 'left') { ui.querySelector(`a[href="${uiBase}"]`)?.click(); return; }
    // Panels step back while walking and return on arrival.
    // The card eases away as you set off and eases back in over the last half
    // second of the walk, settled the moment you stop.
    ui.classList.toggle('room-ui--walking', s.mode === 'walking' && !s.arriving);
    if (s.mode !== 'work' && !picker.hidden) { picker.hidden = true; body.hidden = false; nav.hidden = false; }
    // Time spent standing at (or close to) a work.
    standTimer.standAt((s.mode === 'work' || s.mode === 'closer') && s.index >= 0 ? works[s.index].id : null);
    const focusedAct = document.activeElement?.closest?.('.room-ui') ? document.activeElement.dataset.act : null;

    ui.querySelectorAll('[data-show-in]').forEach((el) => {
      el.hidden = !el.dataset.showIn.split(' ').includes(view);
    });
    showGuide(view);
    ui.querySelector('[data-act="leave-living"]').hidden = view !== 'free' || s.place !== 'side';
    ui.querySelector('[data-act="step-back"]').textContent = s.mode === 'work' && viewer.inLivingRoom() ? 'Back to the gallery' : 'Step back to the room';
    const rooms = ui.querySelector('[data-rooms]');
    if (rooms) rooms.textContent = `${roomsText(s.total, s.roomsUsed)}, ${data.viewing.kind === 'show' ? 'on view' : 'open'} until ${formatDate(data.viewing.ends_at)}`;
    const tourLabel = s.index < 0 ? 'Begin the tour' : 'Continue the tour';
    ui.querySelector('[data-act="continue"]').textContent = tourLabel;
    ui.querySelector('[data-guide-tour]').textContent = `${tourLabel} takes you from work to work.`;

    if (s.index >= 0) {
      const w = works[s.index];
      if (s.index !== shownIndex) {
        body.innerHTML = workBody(data, w, s.index);
        shownIndex = s.index;
      }
      ui.querySelector('[data-closer-title]').textContent = `${w.title}, ${w.artist}`;
      // Zoom in stops at the closest step.
      ui.querySelectorAll('[data-act="closer"]').forEach((b) => { b.disabled = s.zoom >= s.zoomSteps; });
      const scaleBtn = body.querySelector('[data-act="scale"]');   // absent when switched off
      if (scaleBtn) {
        scaleBtn.textContent = s.scale ? 'Hide scale' : 'Show scale';
        scaleBtn.setAttribute('aria-pressed', String(s.scale));
        // In the living room the sofa gives the sense of size, so no figure.
        scaleBtn.hidden = s.visiting === s.index || viewer.livesAtHome(s.index);
      }
      const homeBtn = body.querySelector('[data-act="home"]');
      homeBtn.hidden = !features.room || !viewer.canSeeAtHome(s.index);
      homeBtn.textContent = s.visiting === s.index ? 'Return to the gallery' : 'View in a room';
      // In the living room the card offers other works for above the sofa,
      // and Previous and Next change the picture there (owner's request,
      // 4 December 2026).
      const living = viewer.inLivingRoom() && homeChoices(data).length > 1;
      body.querySelector('.count').textContent = living ? 'In the living room' : `${s.index + 1} of ${s.total}`;
      body.querySelector('.home-strip').hidden = !living;
      if (living) {
        // Keep the work on the wall in view in the row of pictures.
        const list = body.querySelector('.home-strip__list');
        const cur = list.querySelector('[aria-current]');
        if (cur) list.scrollLeft = Math.max(0, cur.parentElement.offsetLeft - list.offsetLeft - (list.clientWidth - cur.offsetWidth) / 2);
      }
      if (living) homeBtn.hidden = true;
      ui.querySelector('[data-act="all"]').hidden = living;
      body.querySelector('[data-act="gallery"]').hidden = !living;
      ui.querySelector('[data-act="next"]').textContent = living ? 'Next work' : s.index === s.total - 1 ? 'Return to the first work' : 'Next';
      ui.querySelector('[data-act="previous"]').textContent = living ? 'Previous work' : 'Previous';
      ui.querySelector('[data-act="previous"]').style.visibility = !living && s.index <= 0 ? 'hidden' : '';
    }

    // Keep keyboard focus on something visible when the controls change.
    if (view !== lastView && focusedAct) {
      const same = ui.querySelector(`[data-act="${focusedAct}"]:not([hidden])`);
      if (!same || same.closest('[hidden]')) {
        const fallback = ui.querySelector('section:not([hidden]) .button, section:not([hidden]) [data-act="step-back"], section:not([hidden]) [data-act="next"]');
        fallback?.focus({ preventScroll: true });
      }
    }
    lastView = view;
    measure();
  });
  cleanup.push(unsubscribe, () => ui.removeEventListener('click', onClick));
}

// Shown only if the visitor enters before the room is ready. Words, no
// spinner; after a while, a calm offer of the list.
export function renderRoomPreparing({ gallery }, base) {
  return `
  <div class="preparing">
    <header class="topbar"><span class="gallery-name">${esc(gallery.name)}</span></header>
    <div class="preparing__body">
      <h1 class="preparing__title" tabindex="-1" aria-live="polite" data-progress>${preparingText(progress)}</h1>
      <div class="preparing__slow" data-slow hidden>
        <p>This is taking longer than usual. It is often a weak signal, and the room will open when it is ready.</p>
        <a class="text-link" href="${base}/list" data-link>View as a list</a>
      </div>
    </div>
  </div>`;
}

function preparingText({ loaded, total }) {
  if (!total) return 'Preparing the room';
  if (loaded < total) return `Hanging the works, ${loaded} of ${total}`; // kept on one line
  return 'Lighting the room';
}

export function attachPreparing(root) {
  const title = root.querySelector('[data-progress]');
  const slow = root.querySelector('[data-slow]');
  const update = (p) => { if (title) title.textContent = preparingText(p); };
  progressListeners.add(update);
  update(progress);
  const timer = setTimeout(() => { if (slow) slow.hidden = false; }, SLOW_AFTER_MS);
  return () => { progressListeners.delete(update); clearTimeout(timer); };
}
