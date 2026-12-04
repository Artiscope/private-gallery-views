// "Add several works": choose or drop a batch of pictures, give the details
// they share once (artist, medium, year, frame), then the title and size of
// each, and save them all together. Titles start from the file names and
// each height follows its picture's shape until typed by hand.
import { esc } from '../visit/html.js';
import { shell, FRAME_COLOURS } from './shell.js';
import { listWorks, saveWork } from '../data/staff-source.js';
import { prepareImages } from './image-prep.js';
import { parseSize } from './works.js';

const MAX_AT_ONCE = 30;
const round1 = (n) => Math.round(n * 10) / 10;
const titleFromFile = (name) => {
  const guess = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!guess || /^(img|dsc|image|photo|whatsapp image)\b/i.test(guess)) return '';
  return guess.charAt(0).toUpperCase() + guess.slice(1);
};

export async function renderBatch(app, me, navigate) {
  document.title = 'Add several works';
  const library = await listWorks().catch(() => []);
  const artists = [...new Set(library.map((w) => (w.artist || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en-GB'));
  const cards = [];   // { id, file, images, aspect, heightByHand, saved }
  let nextId = 1;

  app.innerHTML = shell(me, 'works', `
    <section class="staff-head"><div>
      <a class="text-link" href="/staff/works" data-link>Return to the works library</a>
      <h1 tabindex="-1">Add several works</h1>
      <p class="staff-lead">Choose the pictures, give the details they share once, then the title and size of each.</p>
    </div></section>
    <form class="batch" novalidate>
      <section class="create__step batch__drop" data-drop>
        <div class="create__step-head"><span class="count">1</span><h2>The pictures</h2></div>
        <p class="staff-lead">Up to ${MAX_AT_ONCE} at a time. JPEG, PNG or WebP. You can also drag them onto this box.</p>
        <div class="staff-actions">
          <label class="button button--quiet"><span data-choose-label>Choose pictures</span>
            <input class="visually-hidden" type="file" name="pictures" accept="image/jpeg,image/png,image/webp" multiple></label>
          <span class="staff-note" data-count aria-live="polite"></span>
        </div>
      </section>

      <section class="create__step">
        <div class="create__step-head"><span class="count">2</span><h2>What they share</h2></div>
        <p class="staff-lead">Given once, used for every work in this batch. You can change any work later.</p>
        <label class="field"><span class="field__label">Artist</span>
          <input class="field__input" name="artist" list="batch-artists" autocomplete="off" required>
          <datalist id="batch-artists">${artists.map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>
          <span class="field__error" data-err="artist" hidden></span></label>
        <div class="field-row">
          <label class="field"><span class="field__label">Medium <span class="field__optional">(optional)</span></span>
            <input class="field__input" name="medium" autocomplete="off"></label>
          <label class="field"><span class="field__label">Year <span class="field__optional">(optional)</span></span>
            <input class="field__input" name="year" autocomplete="off"></label>
        </div>
        <fieldset class="field"><legend class="field__label">Sizes are in</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="unit" value="cm" checked><span>cm</span></label>
            <label class="choice"><input type="radio" name="unit" value="in"><span>inches</span></label>
          </div></fieldset>
        <fieldset class="field"><legend class="field__label">Framed</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="framed" value="yes" checked><span>Yes</span></label>
            <label class="choice"><input type="radio" name="framed" value="no"><span>No</span></label>
          </div></fieldset>
        <fieldset class="field" data-frame><legend class="field__label">Frame colour</legend>
          <div class="choices">
            ${FRAME_COLOURS.map(([hex, name], i) => `<label class="choice"><input type="radio" name="frame_colour" value="${hex}" ${i === 0 ? 'checked' : ''}><span class="swatch" style="background:${hex}"></span><span>${name}</span></label>`).join('')}
          </div></fieldset>
      </section>

      <section class="create__step">
        <div class="create__step-head"><span class="count">3</span><h2>Each work</h2></div>
        <p class="staff-lead" data-each-lead>Choose some pictures first. Each one appears here with its title and size to fill in.</p>
        <ol class="batch__list" data-list></ol>
      </section>

      <p class="field__error" data-err="form" hidden></p>
      <div class="staff-actions">
        <button class="button" type="submit" data-save disabled>Save all</button>
        <a class="text-link" href="/staff/works" data-link>Cancel</a>
        <span class="staff-note" data-progress aria-live="polite"></span>
      </div>
    </form>`);

  const form = app.querySelector('form');
  const list = app.querySelector('[data-list]');
  const saveButton = form.querySelector('[data-save]');
  const unitIsInches = () => form.elements.unit.value === 'in';
  const setErr = (el, text) => { el.textContent = text || ''; el.hidden = !text; };

  form.querySelectorAll('[name="framed"]').forEach((r) => r.addEventListener('change', () => {
    form.querySelector('[data-frame]').hidden = form.elements.framed.value !== 'yes';
  }));

  function refreshCount() {
    const waiting = cards.filter((c) => !c.saved).length;
    app.querySelector('[data-count]').textContent = cards.length ? `${cards.length} ${cards.length === 1 ? 'picture' : 'pictures'} chosen.` : '';
    app.querySelector('[data-choose-label]').textContent = cards.length ? 'Add more pictures' : 'Choose pictures';
    app.querySelector('[data-each-lead]').textContent = cards.length
      ? 'Check each title, and give the width. The height follows the picture until you type it.'
      : 'Choose some pictures first. Each one appears here with its title and size to fill in.';
    saveButton.disabled = waiting === 0;
    saveButton.textContent = waiting ? `Save all ${waiting} ${waiting === 1 ? 'work' : 'works'}` : 'Save all';
  }

  function drawCard(card) {
    const li = document.createElement('li');
    li.className = 'batch-card';
    li.dataset.card = card.id;
    li.innerHTML = `
      <div class="batch-card__pic">${card.images ? `<img src="${URL.createObjectURL(card.images.thumb)}" alt="">` : '<span>Preparing</span>'}</div>
      <div class="batch-card__fields">
        <label class="field"><span class="field__label">Title</span>
          <input class="field__input" name="title-${card.id}" value="${esc(titleFromFile(card.file.name))}" autocomplete="off"></label>
        <div class="field">
          <span class="field__label" id="size-${card.id}">Size</span>
          <div class="size-row" role="group" aria-labelledby="size-${card.id}">
            <label class="size-row__box"><span class="visually-hidden">Width</span>
              <input class="field__input" name="w-${card.id}" inputmode="decimal" placeholder="Width" autocomplete="off"></label>
            <span class="size-row__by" aria-hidden="true">x</span>
            <label class="size-row__box"><span class="visually-hidden">Height</span>
              <input class="field__input" name="h-${card.id}" inputmode="decimal" placeholder="Height" autocomplete="off"></label>
          </div>
        </div>
        <span class="field__error" data-card-err hidden></span>
        <span class="staff-notice" data-card-done hidden>Saved</span>
      </div>
      <button class="text-link batch-card__out" type="button" data-out>Leave this one out</button>`;
    list.append(li);
    const w = li.querySelector(`[name="w-${card.id}"]`);
    const h = li.querySelector(`[name="h-${card.id}"]`);
    w.addEventListener('input', () => {
      const both = parseSize(w.value);
      if (both) {
        w.value = String(both.width); h.value = String(both.height); card.heightByHand = true;
        if (both.unit) form.querySelector(`[name="unit"][value="${both.unit}"]`).checked = true;
        return;
      }
      const n = Number(String(w.value).replace(',', '.'));
      if (!card.heightByHand && card.aspect && n > 0) h.value = String(round1(n * card.aspect));
    });
    h.addEventListener('input', () => { card.heightByHand = h.value.trim() !== ''; });
    li.querySelector('[data-out]').addEventListener('click', () => {
      cards.splice(cards.indexOf(card), 1);
      li.remove();
      refreshCount();
    });
  }

  async function addFiles(files) {
    const room = MAX_AT_ONCE - cards.length;
    const chosen = [...files].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, Math.max(0, room));
    setErr(form.querySelector('[data-err="form"]'), files.length > chosen.length
      ? (room <= 0 ? `This batch is full at ${MAX_AT_ONCE}. Save these first, then add more.` : 'Some files were left out: only JPEG, PNG or WebP pictures, up to 30 at a time.')
      : '');
    for (const file of chosen) {
      const card = { id: nextId++, file, images: null, aspect: null, heightByHand: false, saved: false };
      cards.push(card);
      drawCard(card);
      refreshCount();
      try {
        card.images = await prepareImages(file);
        card.aspect = card.images.height / card.images.width;
        const li = list.querySelector(`[data-card="${card.id}"]`);
        if (li) li.querySelector('.batch-card__pic').innerHTML = `<img src="${URL.createObjectURL(card.images.thumb)}" alt="">`;
      } catch {
        const li = list.querySelector(`[data-card="${card.id}"]`);
        if (li) setErr(li.querySelector('[data-card-err]'), 'This picture could not be used. Leave it out, or choose it again as a JPEG.');
      }
    }
  }

  form.elements.pictures.addEventListener('change', () => { addFiles(form.elements.pictures.files); form.elements.pictures.value = ''; });
  const drop = app.querySelector('[data-drop]');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('batch__drop--over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('batch__drop--over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const artist = form.elements.artist.value.trim();
    setErr(form.querySelector('[data-err="artist"]'), artist ? '' : 'Please enter the artist.');
    if (!artist) { form.elements.artist.focus(); return; }
    const num = (s) => Number(String(s).replace(',', '.'));
    const cm = (s) => (unitIsInches() ? round1(num(s) * 2.54) : num(s));
    // Check every card first, so all the problems show at once.
    let firstBad = null;
    for (const card of cards.filter((c) => !c.saved)) {
      const li = list.querySelector(`[data-card="${card.id}"]`);
      const title = li.querySelector(`[name="title-${card.id}"]`).value.trim();
      const w = cm(li.querySelector(`[name="w-${card.id}"]`).value), h = cm(li.querySelector(`[name="h-${card.id}"]`).value);
      const problem = !card.images ? 'This picture is still being prepared, or could not be used.'
        : !title ? 'Please give this work a title.'
        : !(w > 0 && w <= 2000 && h > 0 && h <= 2000) ? 'Please give the width and height.' : '';
      setErr(li.querySelector('[data-card-err]'), problem);
      li.classList.toggle('batch-card--problem', Boolean(problem));
      if (problem && !firstBad) firstBad = li;
      card.values = { title, artist, year: form.elements.year.value.trim(), medium: form.elements.medium.value.trim(),
        width_cm: w, height_cm: h, framed: form.elements.framed.value === 'yes', frame_colour: form.elements.frame_colour.value,
        price: '', url: '', notes: '' };
    }
    if (firstBad) { firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' }); firstBad.querySelector('input')?.focus({ preventScroll: true }); return; }

    saveButton.disabled = true;
    const progress = app.querySelector('[data-progress]');
    const todo = cards.filter((c) => !c.saved);
    let done = 0, failed = 0;
    for (const card of todo) {
      progress.textContent = `Saving ${done + failed + 1} of ${todo.length}`;
      const li = list.querySelector(`[data-card="${card.id}"]`);
      try {
        await saveWork(me.gallery.id, null, card.values, card.images);
        card.saved = true; done += 1;
        li.classList.add('batch-card--saved');
        li.querySelector('[data-card-done]').hidden = false;
        li.querySelector('[data-out]').hidden = true;
        li.querySelectorAll('input').forEach((i) => { i.disabled = true; });
      } catch (ex) {
        console.warn(ex);
        failed += 1;
        setErr(li.querySelector('[data-card-err]'), 'This one could not be saved just now. Press Save again to retry it.');
      }
    }
    progress.textContent = '';
    if (!failed) { navigate('/staff/works', { notice: `Saved ${done} ${done === 1 ? 'work' : 'works'}.` }); return; }
    refreshCount();
    setErr(form.querySelector('[data-err="form"]'), `${done} saved. ${failed} could not be saved just now; they are marked below.`);
  });

  refreshCount();
}
