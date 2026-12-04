// "See it in your own room": the viewer takes or chooses a photo of their
// own wall and sees a work on it, at its real size once they have told us
// the width of something in the photo.
//
// The photo never leaves this device. It is held in this page's memory
// only: not uploaded, not stored, and gone when the page is closed.
import { esc } from './html.js';
import { formatSize, getShortlist } from '../data/index.js';
import { attachTips } from './tips.js';
import { keepHeart, featuresOf } from './work-bits.js';
import { record } from '../data/activity.js';
import { fitInside, readLength, photoWidthCm, artBox, clampCentre, stepEye } from './own-room-fit.js';

const START_LINE = { ax: 0.25, ay: 0.62, bx: 0.75, by: 0.62 };
const START_POS = { x: 0.5, y: 0.36 };
const FRAME_CM = 2.5;

const fresh = (token) => ({
  token, url: null, w: 0, h: 0,
  stage: 'start',        // start | size | wall
  widthCm: null,         // what the photo's whole width covers; null = by eye
  eye: 0.3, pos: { ...START_POS }, line: { ...START_LINE },
  lengthText: '', unit: 'cm', tried: new Set(),
});
let state = fresh(null);
let listeners = null;

/** Called whenever another page is shown. The photo is kept for a return visit. */
export function closeOwnRoom() {
  listeners?.abort();
  listeners = null;
}

const touchDevice = () => window.matchMedia?.('(pointer: coarse)').matches;

function filePicker(label, { camera = false, cls = 'button' } = {}) {
  return `<label class="own-file ${cls}">${label}<input class="visually-hidden" type="file" accept="image/*" ${camera ? 'capture="environment"' : ''} data-own-photo></label>`;
}

function topbar(gallery, back) {
  return `<header class="own-top">
      <span class="room-chip gallery-name">${esc(gallery.name)}</span>
      <a class="room-chip text-link" href="${esc(back.href)}" data-link>${back.label}</a>
    </header>`;
}

function startScreen(data, work, back) {
  const { gallery } = data;
  const choices = touchDevice()
    ? `${filePicker('Take a photo', { camera: true })}${filePicker('Choose a photo', { cls: 'button own-button--quiet' })}`
    : filePicker('Choose a photo');
  return `
  <div class="own own--start">
    <header class="topbar">
      <span class="gallery-name">${esc(gallery.name)}</span>
      <div class="topbar__right"><a class="text-link" href="${esc(back.href)}" data-link>${back.label}</a></div>
    </header>
    <section class="own-start">
      <div class="own-start__text">
        <p class="eyebrow">${esc(work.title)}</p>
        <h1 tabindex="-1">See it in your own room</h1>
        <p class="own-start__lead">Take a photo of your wall, or choose one you already have. We will show the work on it at its real size.</p>
        <div class="own-start__acts">${choices}</div>
        <p class="own-error" role="alert" data-own-error hidden></p>
        <p class="own-note">Your photo stays on this device. Nobody at ${esc(gallery.name)} sees it.</p>
      </div>
      <div class="own-example" aria-hidden="true">
        <div class="own-example__wall">
          <img class="own-example__work ${work.framed ? 'own-example__work--framed' : ''}" style="aspect-ratio:${work.width_cm} / ${work.height_cm};${work.framed ? `--frame:${esc(work.frame_colour)};` : ''}" src="${esc(work.images.thumb)}" alt="">
          <span class="own-example__sofa"></span>
        </div>
        <span class="own-example__tag">An example</span>
      </div>
    </section>
  </div>`;
}

function sizeCard() {
  return `
    <p class="count">Step 2 of 2</p>
    <h1 class="own-card__title" tabindex="-1">How wide is this?</h1>
    <p class="own-card__text">Drag the two ends onto something you know the width of, such as a sofa or a door. Something against the same wall works best.</p>
    <div class="own-field">
      <label class="own-field__label" for="own-length">Its width</label>
      <span class="own-field__row">
        <input class="own-input" id="own-length" name="length" inputmode="decimal" autocomplete="off" value="${esc(state.lengthText)}" aria-describedby="own-size-error">
        <label class="visually-hidden" for="own-unit">Unit</label>
        <select class="own-input own-input--unit" id="own-unit" name="unit">
          <option value="cm" ${state.unit === 'cm' ? 'selected' : ''}>cm</option>
          <option value="in" ${state.unit === 'in' ? 'selected' : ''}>inches</option>
        </select>
      </span>
    </div>
    <p class="own-error" id="own-size-error" role="alert" data-own-error hidden></p>
    <div class="own-card__acts">
      <button class="button" type="button" data-own="use-size">Use this size</button>
      <button class="text-link" type="button" data-own="by-eye">Size it by eye</button>
    </div>`;
}

function wallCard(data, work, index) {
  const features = featuresOf(data.gallery);
  const kept = features.keep && getShortlist(data.viewing.token).includes(work.id);
  const real = Boolean(state.widthCm);
  const many = data.works.length > 1;
  return `
    <div class="own-card__top">
      <p class="count">${index + 1} of ${data.works.length}</p>
      ${keepHeart(work, kept, features)}
    </div>
    <h1 class="own-card__title" tabindex="-1">${esc(work.title)}</h1>
    <p class="own-card__byline">${esc(work.artist)}, ${esc(work.year)}</p>
    <p class="own-card__size">${esc(formatSize(work))}${real ? ', shown at its real size' : '. Sized by eye, so not to scale'}</p>
    <p class="own-card__hint">Drag the work to move it along your wall.</p>
    ${real ? '' : `<div class="own-card__tools">
      <button class="text-link" type="button" data-own="smaller">Smaller</button>
      <button class="text-link" type="button" data-own="larger">Larger</button>
    </div>`}
    <div class="own-card__tools">
      ${filePicker('Change the photo', { cls: 'text-link' })}
      <button class="text-link" type="button" data-own="resize">${real ? 'Set the size again' : 'Set the real size'}</button>
    </div>
    ${many ? `<nav class="own-card__nav" aria-label="Works">
      <button class="text-link" type="button" data-own="previous">Previous</button>
      <button class="text-link" type="button" data-own="next">Next</button>
    </nav>` : ''}
    <p class="own-note">Your photo stays on this device.</p>`;
}

function stageScreen(data, work, index, back) {
  const sizing = state.stage === 'size';
  const { line, pos } = state;
  const overlay = sizing
    ? `<svg class="own-rule" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line data-rule x1="${line.ax * 100}" y1="${line.ay * 100}" x2="${line.bx * 100}" y2="${line.by * 100}" vector-effect="non-scaling-stroke"/></svg>
       <button class="own-handle" type="button" data-handle="a" style="left:${line.ax * 100}%;top:${line.ay * 100}%" aria-label="First end of the line. Drag, or use the arrow keys."></button>
       <button class="own-handle" type="button" data-handle="b" style="left:${line.bx * 100}%;top:${line.by * 100}%" aria-label="Second end of the line. Drag, or use the arrow keys."></button>`
    : `<div class="own-art ${work.framed ? 'own-art--framed' : ''}" data-art tabindex="0" role="img" style="left:${pos.x * 100}%;top:${pos.y * 100}%;${work.framed ? `--frame:${esc(work.frame_colour)};` : ''}"
         aria-label="${esc(work.title)} on your wall. Drag, or use the arrow keys, to move it.">
         <img src="${esc(work.images.large || work.images.thumb)}" alt="" draggable="false"></div>`;
  return `
  <div class="own own--stage">
    <div class="own-area">
      ${topbar(data.gallery, back)}
      <div class="own-fit" data-fit>
        <div class="own-photo" data-photo>
          <img class="own-photo__img" src="${esc(state.url)}" alt="Your photo" draggable="false">
          ${overlay}
        </div>
      </div>
    </div>
    <section class="own-card" aria-label="${sizing ? 'Set the size' : 'About this work'}">${sizing ? sizeCard() : wallCard(data, work, index)}</section>
  </div>`;
}

/**
 * Shows the screen in `app`. The work comes from ?work=<id> in the address.
 * redraws itself as the viewer moves through the steps.
 */
export function openOwnRoom(app, data, base) {
  const { token } = data.viewing;
  if (state.token !== token) {
    if (state.url) URL.revokeObjectURL(state.url);
    state = fresh(token);
  }
  closeOwnRoom();
  listeners = new AbortController();
  const { signal } = listeners;
  // The same tooltips as in the room, for the heart and the other controls.
  const stopTips = attachTips(app);
  signal.addEventListener('abort', stopTips);

  const params = new URLSearchParams(location.search);
  const fromList = params.get('from') === 'list';
  const back = fromList ? { href: `${base}/list`, label: 'Return to the list' } : { href: `${base}/room`, label: 'Return to the gallery' };
  let index = Math.max(0, data.works.findIndex((w) => w.id === params.get('work')));
  const work = () => data.works[index];

  const layout = () => {
    const fit = app.querySelector('[data-fit]');
    const photo = app.querySelector('[data-photo]');
    if (!fit || !photo) return;
    const size = fitInside(fit.clientWidth, fit.clientHeight, state.w, state.h);
    photo.style.width = `${size.w}px`;
    photo.style.height = `${size.h}px`;
    const art = app.querySelector('[data-art]');
    if (!art) return;
    const box = artBox(work(), state.w, state.h, state.widthCm, state.eye);
    art.style.width = `${box.w * 100}%`;
    art.style.height = `${box.h * 100}%`;
    art.style.left = `${state.pos.x * 100}%`;
    art.style.top = `${state.pos.y * 100}%`;
    // A frame about 2.5 cm wide at real size; a thin one when sized by eye.
    const frame = state.widthCm ? (FRAME_CM / state.widthCm) * size.w : box.w * size.w * 0.02;
    art.style.setProperty('--frame-width', `${Math.max(2, Math.round(frame))}px`);
  };

  const draw = ({ focus = true } = {}) => {
    if (!state.url) state.stage = 'start';
    document.title = `In your own room, ${work().title}`;
    app.innerHTML = state.stage === 'start' ? startScreen(data, work(), back) : stageScreen(data, work(), index, back);
    window.scrollTo(0, 0);
    layout();
    if (focus) app.querySelector('h1')?.focus({ preventScroll: true });
    if (state.stage === 'wall' && !state.tried.has(work().id)) {
      state.tried.add(work().id);
      record(token, 'own_room', { workId: work().id });
    }
  };

  const showError = (text) => {
    const el = app.querySelector('[data-own-error]');
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  };

  async function usePhoto(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { /* handled below */ }
    if (!img.naturalWidth || !img.naturalHeight) {
      URL.revokeObjectURL(url);
      showError('That file could not be opened as a photo. Please choose another.');
      return;
    }
    if (state.url) URL.revokeObjectURL(state.url);
    Object.assign(state, {
      url, w: img.naturalWidth, h: img.naturalHeight, stage: 'size',
      widthCm: null, line: { ...START_LINE }, pos: { ...START_POS }, lengthText: '',
    });
    draw();
  }

  const goTo = (next) => {
    index = (next + data.works.length) % data.works.length;
    const q = new URLSearchParams(location.search);
    q.set('work', work().id);
    history.replaceState(history.state, '', `${location.pathname}?${q}`);
    draw();
  };

  app.addEventListener('change', (e) => {
    const input = e.target.closest('[data-own-photo]');
    if (input) { usePhoto(input.files?.[0]); input.value = ''; return; }
    if (e.target.name === 'unit') state.unit = e.target.value;
  }, { signal });
  app.addEventListener('input', (e) => {
    if (e.target.name === 'length') { state.lengthText = e.target.value; showError(''); }
  }, { signal });

  app.addEventListener('click', (e) => {
    const act = e.target.closest('[data-own]')?.dataset.own;
    if (!act) return;
    if (act === 'use-size') {
      const length = readLength(state.lengthText, state.unit);
      if (length.error) { showError(length.error); app.querySelector('#own-length')?.focus(); return; }
      const widthCm = photoWidthCm(state.line, state.w, state.h, length.cm);
      if (!widthCm) { showError('The two ends are too close together. Please drag them further apart.'); return; }
      state.widthCm = widthCm;
      state.stage = 'wall';
      draw();
    }
    if (act === 'by-eye') { state.widthCm = null; state.stage = 'wall'; draw(); }
    if (act === 'resize') { state.stage = 'size'; draw(); }
    if (act === 'smaller' || act === 'larger') { state.eye = stepEye(state.eye, act === 'larger' ? 1 : -1); layout(); }
    if (act === 'previous') goTo(index - 1);
    if (act === 'next') goTo(index + 1);
  }, { signal });
  app.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.name === 'length') { e.preventDefault(); app.querySelector('[data-own="use-size"]')?.click(); }
  }, { signal });

  // Dragging: the work along the wall, or either end of the measuring line.
  const where = (e) => {
    const r = app.querySelector('[data-photo]').getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const moveHandle = (el, p) => {
    const c = clampCentre(p);
    const end = el.dataset.handle;
    state.line[`${end}x`] = c.x;
    state.line[`${end}y`] = c.y;
    el.style.left = `${c.x * 100}%`;
    el.style.top = `${c.y * 100}%`;
    const rule = app.querySelector('[data-rule]');
    rule.setAttribute(end === 'a' ? 'x1' : 'x2', c.x * 100);
    rule.setAttribute(end === 'a' ? 'y1' : 'y2', c.y * 100);
    showError('');
  };
  const moveArt = (el, p) => {
    state.pos = clampCentre(p);
    el.style.left = `${state.pos.x * 100}%`;
    el.style.top = `${state.pos.y * 100}%`;
  };
  let drag = null;
  app.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-handle], [data-art]');
    if (!el || (e.button !== undefined && e.button !== 0)) return;
    e.preventDefault();
    const p = where(e);
    const at = el.dataset.handle ? { x: state.line[`${el.dataset.handle}x`], y: state.line[`${el.dataset.handle}y`] } : state.pos;
    drag = { el, id: e.pointerId, dx: at.x - p.x, dy: at.y - p.y };
    try { el.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    el.classList.add('is-dragging');
    el.focus({ preventScroll: true });
  }, { signal });
  app.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = where(e);
    const to = { x: p.x + drag.dx, y: p.y + drag.dy };
    if (drag.el.dataset.handle) moveHandle(drag.el, to); else moveArt(drag.el, to);
  }, { signal });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.el.classList.remove('is-dragging');
    drag = null;
  };
  app.addEventListener('pointerup', drop, { signal });
  app.addEventListener('pointercancel', drop, { signal });

  // The same moves from the keyboard.
  const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  app.addEventListener('keydown', (e) => {
    const step = STEPS[e.key];
    const el = e.target.closest?.('[data-handle], [data-art]');
    if (!step || !el) return;
    e.preventDefault();
    const by = e.shiftKey ? 0.05 : 0.01;
    if (el.dataset.handle) {
      const end = el.dataset.handle;
      moveHandle(el, { x: state.line[`${end}x`] + step[0] * by, y: state.line[`${end}y`] + step[1] * by });
    } else moveArt(el, { x: state.pos.x + step[0] * by, y: state.pos.y + step[1] * by });
  }, { signal });

  window.addEventListener('resize', layout, { signal });
  draw({ focus: false });
}
