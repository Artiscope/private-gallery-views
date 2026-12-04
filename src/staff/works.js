// Works library: browse, add, edit and archive works.
import { esc } from '../visit/html.js';
import { shell, FRAME_COLOURS } from './shell.js';
import { listWorks, getWork, thumbUrls, saveWork, setArchived, viewsUsing, removeWorks } from '../data/staff-source.js';
import { prepareImages } from './image-prep.js';

export async function renderLibrary(app, me, { archived = false, notice = '' } = {}) {
  document.title = 'Works library';
  const works = await listWorks({ archived });
  const thumbs = await thumbUrls(works);
  const cards = works.map((w) => `
    <li class="lib-card" data-search="${esc(`${w.title} ${w.artist}`.toLowerCase())}">
      <label class="lib-card__pick" hidden><input type="checkbox" data-pick value="${esc(w.id)}"><span class="visually-hidden">Select ${esc(w.title)}</span></label>
      <a class="lib-card__link" href="/staff/works/${w.id}" data-link>
        <span class="lib-card__wall">${thumbs.get(w.image_thumb) ? `<img src="${esc(thumbs.get(w.image_thumb))}" alt="" loading="lazy">` : '<span class="lib-card__nopic">No picture yet</span>'}</span>
        <span class="lib-card__title">${esc(w.title)}</span>
        <span class="lib-card__meta">${esc(w.artist)}${w.year ? `, ${esc(w.year)}` : ''}</span>
        <span class="lib-card__meta">${w.width_cm} x ${w.height_cm} cm${w.price ? `, ${esc(w.price)}` : ''}</span>
      </a>
    </li>`).join('');

  app.innerHTML = shell(me, 'works', `
    <section class="staff-head">
      <div>
        <h1 tabindex="-1">${archived ? 'Archived works' : 'Works library'}</h1>
        <p class="staff-lead">${works.length} ${works.length === 1 ? 'work' : 'works'}${archived ? ' archived' : ''}.</p>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      </div>
      ${archived ? '' : '<div class="staff-head__acts"><a class="button" href="/staff/works/new" data-link>Add a work</a><a class="button button--quiet" href="/staff/works/batch" data-link>Add several works</a></div>'}
    </section>
    <div class="staff-tools">
      <label class="field field--inline"><span class="field__label">Find a work</span>
        <input class="field__input" type="search" data-find placeholder="Title or artist"></label>
      <div class="staff-tools__links" data-browse>
        ${works.length ? '<button class="text-link" type="button" data-select>Select works</button>' : ''}
        <a class="text-link" href="/staff/works${archived ? '' : '?archived'}" data-link>${archived ? 'Show current works' : 'Show archived works'}</a>
      </div>
      <div class="staff-tools__links" data-selecting hidden>
        <span class="staff-tools__count" data-count aria-live="polite">None selected</span>
        <button class="button button--quiet" type="button" data-remove-selected disabled>Remove selected</button>
        <button class="text-link" type="button" data-select-done>Done</button>
      </div>
    </div>
    <div class="remove-confirm" data-remove-confirm hidden>
      <p data-remove-text></p>
      <div class="staff-actions">
        <button class="button" type="button" data-remove-yes>Remove them</button>
        <button class="text-link" type="button" data-remove-no>Keep them</button>
      </div>
    </div>
    ${works.length ? `<ul class="lib-grid">${cards}</ul>` : `<p class="staff-empty">${archived ? 'No archived works.' : 'No works yet. Select "Add a work" to begin.'}</p>`}
  `);

  app.querySelector('[data-find]').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    app.querySelectorAll('.lib-card').forEach((c) => { c.hidden = q && !c.dataset.search.includes(q); });
  });

  // Selecting several works to remove together.
  const grid = app.querySelector('.lib-grid');
  if (!grid) return;
  const browse = app.querySelector('[data-browse]');
  const selecting = app.querySelector('[data-selecting]');
  const confirm = app.querySelector('[data-remove-confirm]');
  const removeBtn = app.querySelector('[data-remove-selected]');
  const picked = () => [...grid.querySelectorAll('[data-pick]:checked')].map((b) => b.value);
  const refresh = () => {
    const n = picked().length;
    app.querySelector('[data-count]').textContent = n ? `${n} selected` : 'None selected';
    removeBtn.disabled = n === 0;
    confirm.hidden = true;
  };
  const setSelecting = (on) => {
    browse.hidden = on;
    selecting.hidden = !on;
    grid.classList.toggle('lib-grid--selecting', on);
    grid.querySelectorAll('.lib-card__pick').forEach((l) => { l.hidden = !on; });
    if (!on) grid.querySelectorAll('[data-pick]').forEach((b) => { b.checked = false; });
    refresh();
  };
  app.querySelector('[data-select]').addEventListener('click', () => { setSelecting(true); app.querySelector('[data-select-done]').focus(); });
  app.querySelector('[data-select-done]').addEventListener('click', () => { setSelecting(false); app.querySelector('[data-select]').focus(); });
  grid.addEventListener('change', refresh);
  // While selecting, a card ticks its box instead of opening the work.
  grid.addEventListener('click', (e) => {
    if (!grid.classList.contains('lib-grid--selecting')) return;
    const link = e.target.closest('.lib-card__link');
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    const box = link.closest('.lib-card').querySelector('[data-pick]');
    box.checked = !box.checked;
    refresh();
  });
  removeBtn.addEventListener('click', async () => {
    const ids = picked();
    if (!ids.length) return;
    let inViews = 0;
    try { inViews = await viewsUsing(ids); } catch { /* the warning is a courtesy */ }
    app.querySelector('[data-remove-text]').textContent = removeQuestion(ids.length === 1 ? 'this work' : `these ${ids.length} works`, ids.length, inViews);
    app.querySelector('[data-remove-yes]').textContent = ids.length === 1 ? 'Remove it' : 'Remove them';
    app.querySelector('[data-remove-no]').textContent = ids.length === 1 ? 'Keep it' : 'Keep them';
    confirm.hidden = false;
    app.querySelector('[data-remove-yes]').focus();
  });
  app.querySelector('[data-remove-no]').addEventListener('click', () => { confirm.hidden = true; removeBtn.focus(); });
  app.querySelector('[data-remove-yes]').addEventListener('click', async (e) => {
    const ids = picked();
    e.target.disabled = true;
    try {
      const result = await removeWorks(me.gallery.id, ids);
      await renderLibrary(app, me, { archived, notice: removedNotice(`${result.removed} ${result.removed === 1 ? 'work' : 'works'}`, result) });
    } catch (ex) {
      console.warn(ex);
      e.target.disabled = false;
      app.querySelector('[data-remove-text]').textContent = 'These could not be removed just now. Please try again in a moment.';
    }
  });
}

// The words for the question before removing, and the note afterwards.
export function removeQuestion(what, count, inViews) {
  const pictures = count === 1 ? 'Its picture is deleted too.' : 'Their pictures are deleted too.';
  const views = inViews
    ? ` ${count === 1 ? 'It hangs' : 'They hang'} in ${inViews} private ${inViews === 1 ? 'view' : 'views'} and will be taken out of ${inViews === 1 ? 'it' : 'them'}.`
    : '';
  return `Remove ${what} for good? ${pictures}${views}`;
}
export function removedNotice(what, result) {
  const closed = Number(result?.views_closed) || 0;
  return `Removed ${what}.${closed ? ` ${closed} private ${closed === 1 ? 'view had no other works and was' : 'views had no other works and were'} closed.` : ''}`;
}

// Details carried from the work just saved with "Save and add another":
// the things a series usually shares. Kept for this visit only.
const CARRY_KEY = 'work-carry';
const readCarry = () => { try { return JSON.parse(sessionStorage.getItem(CARRY_KEY) || 'null'); } catch { return null; } };

// "100 x 80", "100x80 cm", "39 x 31 in": both numbers at once, and the unit if given.
export function parseSize(text) {
  const m = String(text).trim().toLowerCase().replace(/,/g, '.').match(/^(\d+(?:\.\d+)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(cm|in|inch|inches|")?$/);
  if (!m) return null;
  return { width: Number(m[1]), height: Number(m[2]), unit: m[3] ? (m[3] === 'cm' ? 'cm' : 'in') : null };
}
const round1 = (n) => Math.round(n * 10) / 10;

export async function renderWorkForm(app, me, id, navigate, { notice = '' } = {}) {
  const work = id ? await getWork(id) : null;
  if (id && !work) { navigate('/staff/works'); return; }
  document.title = work ? `Edit ${work.title}` : 'Add a work';
  const [thumbs, library] = await Promise.all([work ? thumbUrls([work]) : new Map(), listWorks().catch(() => [])]);
  const artists = [...new Set(library.map((w) => (w.artist || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en-GB'));
  const carry = work ? null : readCarry();
  const start = work ?? carry ?? {};
  const v = (k) => esc(start?.[k] ?? '');
  const framed = start.framed ?? true;
  const frame = start.frame_colour || FRAME_COLOURS[0][0];
  const unit = carry?.unit === 'in' ? 'in' : 'cm';
  const extrasUsed = work && ['year', 'medium', 'price', 'url', 'notes'].some((k) => work[k]);

  app.innerHTML = shell(me, 'works', `
    <section class="staff-head"><div>
      <a class="text-link" href="/staff/works" data-link>Return to the works library</a>
      <h1 tabindex="-1">${work ? 'Edit this work' : 'Add a work'}</h1>
      ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      ${carry ? '<p class="staff-lead">The artist and the shared details are kept from the last work. Change anything that differs.</p>' : ''}
    </div></section>
    <form class="staff-form work-form" novalidate>
      <div class="work-form__picture">
        <div class="work-form__preview">${thumbs.get(work?.image_thumb) ? `<img src="${esc(thumbs.get(work.image_thumb))}" alt="">` : '<span>No picture yet</span>'}</div>
        <label class="button button--quiet">
          <span>${work?.image_thumb ? 'Replace the picture' : 'Choose a picture'}</span>
          <input class="visually-hidden" type="file" name="picture" accept="image/jpeg,image/png,image/webp">
        </label>
        <p class="staff-note">JPEG, PNG or WebP. Large pictures are resized automatically.</p>
        <span class="field__error" data-err="picture" hidden></span>
      </div>
      <div class="work-form__fields">
        ${field('Title', 'title', work ? v('title') : '', { required: true })}
        <label class="field"><span class="field__label">Artist</span>
          <input class="field__input" name="artist" value="${v('artist')}" list="artist-names" autocomplete="off" required>
          <datalist id="artist-names">${artists.map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>
          <span class="field__error" data-err="artist" hidden></span></label>
        <fieldset class="field">
          <legend class="field__label">Size</legend>
          <span class="field__hint">Width, then height. Type "100 x 80" to fill both at once, or just the width and the height follows the picture.</span>
          <div class="size-row">
            <label class="size-row__box"><span class="visually-hidden">Width</span>
              <input class="field__input" name="width_cm" value="${work ? v('width_cm') : ''}" inputmode="decimal" placeholder="Width" autocomplete="off"></label>
            <span class="size-row__by" aria-hidden="true">x</span>
            <label class="size-row__box"><span class="visually-hidden">Height</span>
              <input class="field__input" name="height_cm" value="${work ? v('height_cm') : ''}" inputmode="decimal" placeholder="Height" autocomplete="off"></label>
            <div class="choices size-row__unit">
              <label class="choice"><input type="radio" name="unit" value="cm" ${unit === 'cm' ? 'checked' : ''}><span>cm</span></label>
              <label class="choice"><input type="radio" name="unit" value="in" ${unit === 'in' ? 'checked' : ''}><span>inches</span></label>
            </div>
          </div>
          <span class="field__error" data-err="width_cm" hidden></span>
          <span class="field__error" data-err="height_cm" hidden></span>
          <span class="field__hint size-row__note" data-size-note hidden></span>
        </fieldset>
        <fieldset class="field">
          <legend class="field__label">Framed</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="framed" value="yes" ${framed ? 'checked' : ''}><span>Yes</span></label>
            <label class="choice"><input type="radio" name="framed" value="no" ${framed ? '' : 'checked'}><span>No</span></label>
          </div>
        </fieldset>
        <fieldset class="field" data-frame ${framed ? '' : 'hidden'}>
          <legend class="field__label">Frame colour</legend>
          <div class="choices">
            ${FRAME_COLOURS.map(([hex, name]) => `<label class="choice"><input type="radio" name="frame_colour" value="${hex}" ${hex === frame ? 'checked' : ''}><span class="swatch" style="background:${hex}"></span><span>${name}</span></label>`).join('')}
          </div>
        </fieldset>
        <details class="more-details" ${extrasUsed ? 'open' : ''}>
          <summary class="text-link" data-more>${extrasUsed ? 'Fewer details' : 'More details (optional)'}</summary>
          <div class="field-row">
            ${field('Year', 'year', v('year'))}
            ${field('Medium', 'medium', v('medium'), { hint: 'For example, oil on canvas' })}
          </div>
          ${field('Price', 'price', v('price'), { hint: 'Shown only in viewings set to show prices' })}
          ${field('Link', 'url', work ? v('url') : '', { hint: 'A web page with more about this work', type: 'url' })}
          <label class="field"><span class="field__label">Notes <span class="field__optional">(optional)</span></span>
            <span class="field__hint">For the gallery only. Viewers never see these.</span>
            <textarea class="field__input field__input--area" name="notes" rows="3">${work ? v('notes') : ''}</textarea></label>
        </details>
        <p class="field__error" data-err="form" hidden></p>
        <div class="staff-actions">
          <button class="button" type="submit">Save work</button>
          ${work ? '' : '<button class="button button--quiet" type="submit" data-again>Save and add another</button>'}
          <a class="text-link" href="/staff/works" data-link>Cancel</a>
          ${work ? `<button class="text-link staff-actions__end" type="button" data-archive>${work.archived ? 'Bring this work back' : 'Archive this work'}</button>
          <button class="text-link" type="button" data-remove>Remove this work</button>` : ''}
        </div>
      </div>
    </form>
    ${work ? `<div class="remove-confirm" data-remove-confirm hidden>
      <p data-remove-text></p>
      <div class="staff-actions">
        <button class="button" type="button" data-remove-yes>Remove it</button>
        <button class="text-link" type="button" data-remove-no>Keep it</button>
      </div>
    </div>` : ''}`);

  const form = app.querySelector('form');
  let images = null;
  form.querySelectorAll('[name="framed"]').forEach((r) => r.addEventListener('change', () => {
    form.querySelector('[data-frame]').hidden = form.elements.framed.value !== 'yes';
  }));

  // Size: "100 x 80" fills both boxes; otherwise the height follows the
  // picture's shape until it is typed by hand.
  let aspect = null;                        // height / width of the picture
  let heightByHand = Boolean(work);
  const note = form.querySelector('[data-size-note]');
  const showNote = (text) => { note.textContent = text; note.hidden = !text; };
  const followPicture = () => {
    const w = Number(String(form.elements.width_cm.value).replace(',', '.'));
    if (heightByHand || !aspect || !(w > 0)) return;
    form.elements.height_cm.value = String(round1(w * aspect));
    showNote('Height filled in from the picture. Change it if the work is cropped in the photo.');
  };
  form.elements.width_cm.addEventListener('input', () => {
    const both = parseSize(form.elements.width_cm.value);
    if (both) {
      form.elements.width_cm.value = String(both.width);
      form.elements.height_cm.value = String(both.height);
      if (both.unit) form.querySelector(`[name="unit"][value="${both.unit}"]`).checked = true;
      heightByHand = true;
      showNote('');
      return;
    }
    followPicture();
  });
  form.elements.height_cm.addEventListener('input', () => { heightByHand = form.elements.height_cm.value.trim() !== ''; showNote(''); });
  form.querySelector('.work-form__preview img')?.addEventListener('load', (e) => { aspect = e.target.naturalHeight / e.target.naturalWidth; });
  const shown = form.querySelector('.work-form__preview img');
  if (shown?.complete && shown.naturalWidth) aspect = shown.naturalHeight / shown.naturalWidth;
  const details = form.querySelector('.more-details');
  details.addEventListener('toggle', () => { form.querySelector('[data-more]').textContent = details.open ? 'Fewer details' : 'More details (optional)'; });

  const err = (name, text) => {
    const el = form.querySelector(`[data-err="${name}"]`);
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
    form.elements[name]?.setAttribute?.('aria-invalid', text ? 'true' : 'false');
  };

  form.elements.picture.addEventListener('change', async () => {
    const file = form.elements.picture.files[0];
    if (!file) return;
    err('picture', '');
    const preview = form.querySelector('.work-form__preview');
    preview.innerHTML = '<span>Preparing the picture</span>';
    try {
      images = await prepareImages(file);
      preview.innerHTML = `<img src="${URL.createObjectURL(images.thumb)}" alt="">`;
      aspect = images.height / images.width;
      followPicture();
      // An empty title starts from the file's name ("blue-study_2.jpg" becomes
      // "Blue study 2"), ready to check or change.
      if (!form.elements.title.value.trim()) {
        const guess = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (guess && !/^(img|dsc|image|photo|whatsapp image)\b/i.test(guess)) form.elements.title.value = guess.charAt(0).toUpperCase() + guess.slice(1);
      }
    } catch {
      images = null;
      preview.innerHTML = '<span>No picture yet</span>';
      err('picture', 'That file could not be used. Please choose a JPEG, PNG or WebP picture.');
    }
  });

  form.querySelector('[data-archive]')?.addEventListener('click', async () => {
    await setArchived(work.id, !work.archived);
    navigate('/staff/works', { notice: work.archived ? 'Work brought back.' : 'Work archived. It stays in any viewings already sent.' });
  });

  // Removing the work for good, after one plain question.
  const removeBox = app.querySelector('[data-remove-confirm]');
  form.querySelector('[data-remove]')?.addEventListener('click', async () => {
    let inViews = 0;
    try { inViews = await viewsUsing([work.id]); } catch { /* the warning is a courtesy */ }
    removeBox.querySelector('[data-remove-text]').textContent = removeQuestion(work.title, 1, inViews);
    removeBox.hidden = false;
    removeBox.querySelector('[data-remove-yes]').focus();
  });
  removeBox?.querySelector('[data-remove-no]').addEventListener('click', () => { removeBox.hidden = true; form.querySelector('[data-remove]').focus(); });
  removeBox?.querySelector('[data-remove-yes]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const result = await removeWorks(me.gallery.id, [work.id]);
      navigate('/staff/works', { notice: removedNotice(work.title, result) });
    } catch (ex) {
      console.warn(ex);
      e.target.disabled = false;
      removeBox.querySelector('[data-remove-text]').textContent = 'This could not be removed just now. Please try again in a moment.';
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const again = Boolean(e.submitter?.hasAttribute('data-again'));
    const f = form.elements;
    const inches = f.unit.value === 'in';
    const num = (s) => Number(String(s).replace(',', '.'));
    const cm = (s) => (inches ? round1(num(s) * 2.54) : num(s));
    const values = {
      title: f.title.value.trim(), artist: f.artist.value.trim(), year: f.year.value.trim(), medium: f.medium.value.trim(),
      width_cm: cm(f.width_cm.value), height_cm: cm(f.height_cm.value),
      framed: f.framed.value === 'yes', frame_colour: f.frame_colour.value,
      price: f.price.value.trim(), url: f.url.value.trim(), notes: f.notes.value.trim(),
    };
    let first = null;
    const need = (cond, name, text) => { err(name, cond ? '' : text); if (!cond && !first) first = name; };
    need(values.title, 'title', 'Please enter the title.');
    need(values.artist, 'artist', 'Please enter the artist.');
    need(values.width_cm > 0 && values.width_cm <= 2000, 'width_cm', inches ? 'Please enter the width in inches, for example 40.' : 'Please enter the width, for example 120.');
    need(values.height_cm > 0 && values.height_cm <= 2000, 'height_cm', inches ? 'Please enter the height in inches, for example 30.' : 'Please enter the height, for example 90.');
    need(!values.url || /^https?:\/\/\S+$/.test(values.url), 'url', 'Please enter a full web address starting with https://');
    need(work?.image_thumb || images, 'picture', 'Please choose a picture of the work.');
    if (first) {
      if (['url'].includes(first)) details.open = true;
      (form.elements[first] || form.querySelector(`[data-err="${first}"]`))?.focus?.();
      return;
    }

    const button = e.submitter || form.querySelector('[type="submit"]');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Saving';
    try {
      await saveWork(me.gallery.id, work?.id, values, images);
      if (again) {
        const { artist, year, medium, framed: fr, frame_colour, price } = values;
        try { sessionStorage.setItem(CARRY_KEY, JSON.stringify({ artist, year, medium, framed: fr, frame_colour, price, unit: inches ? 'in' : 'cm' })); } catch { /* carry is a courtesy */ }
        navigate('/staff/works/new', { notice: `Saved ${values.title}. Add the next one.` });
        return;
      }
      try { sessionStorage.removeItem(CARRY_KEY); } catch { /* fine */ }
      navigate('/staff/works', { notice: `Saved ${values.title}.` });
    } catch (ex) {
      console.warn(ex);
      button.disabled = false;
      button.textContent = label;
      err('form', 'This could not be saved just now. Please try again in a moment.');
    }
  });
}

function field(label, name, value, { required = false, hint = '', type = 'text', inputmode = '' } = {}) {
  return `
    <label class="field"><span class="field__label">${label}${required ? '' : ' <span class="field__optional">(optional)</span>'}</span>
      ${hint ? `<span class="field__hint">${hint}</span>` : ''}
      <input class="field__input" type="${type}" name="${name}" value="${value}" ${required ? 'required' : ''} ${inputmode ? `inputmode="${inputmode}"` : ''}>
      <span class="field__error" data-err="${name}" hidden></span>
    </label>`;
}
