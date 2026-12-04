// Create a private view: one screen, three steps, then the link to send.
// The same screen changes an open view ("Change works", editId): the link
// and the viewer's name stay, everything else can change.
import { esc } from '../visit/html.js';
import { shell } from './shell.js';
import { roomControl, readRoom, ROOMS } from '../look.js';
import { listWorks, thumbUrls, createViewing, updateViewing, getViewingForCopy, viewingLink, showLink, embedCode } from '../data/staff-source.js';
import { PREVIEW_DRAFT_KEY } from '../data/api-source.js';

// "Spring Exhibition 2027" becomes "spring-exhibition-2027".
export const toSlug = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const MAX_WORKS = 15;
const toDateInput = (d) => d.toISOString().slice(0, 10);

export async function renderCreate(app, me, { fromId = null, editId = null } = {}) {
  const [works, copy] = await Promise.all([listWorks(), (editId || fromId) ? getViewingForCopy(editId || fromId) : null]);
  const editing = Boolean(editId && copy);
  const who = copy?.kind === 'show' ? copy.exhibition_title : copy?.collector_name;
  document.title = editing ? `Change works for ${who}` : 'Create a private view';
  if (editing && (copy.closed_at || new Date(copy.ends_at) <= new Date())) {
    app.innerHTML = shell(me, 'viewings', `
      <section class="staff-head"><div>
        <h1 tabindex="-1">This view has closed</h1>
        <p class="staff-lead">Only an open view can be changed. You can duplicate it for the same viewer instead.</p>
        <div class="staff-actions"><a class="button" href="/staff/new?from=${copy.id}" data-link>Duplicate it</a><a class="text-link" href="/staff/viewings" data-link>Go to my viewings</a></div>
      </div></section>`);
    return;
  }
  const thumbs = await thumbUrls(works);
  const byId = new Map(works.map((w) => [w.id, w]));
  const state = {
    chosen: (copy?.workIds || []).filter((id) => byId.has(id)),
    lead: copy?.leadId && byId.has(copy.leadId) ? copy.leadId : null,
  };
  const defaultEnd = editing ? new Date(copy.ends_at) : new Date(Date.now() + 30 * 86400000);
  const pic = (w) => (thumbs.get(w.image_thumb) ? `<img src="${esc(thumbs.get(w.image_thumb))}" alt="" loading="lazy">` : '');

  app.innerHTML = shell(me, editing ? 'viewings' : 'new', `
    <section class="staff-head"><div>
      <h1 tabindex="-1">${editing ? `Change works for ${esc(who)}` : copy ? 'Create a private view for another viewer' : 'Create a private view'}</h1>
      <p class="staff-lead">${editing ? 'The link stays the same. They see the changes the next time they open it.' : copy ? `Copied from the view for ${esc(copy.collector_name)}. Add the new viewer’s name, check the works, and create.` : 'Three steps. It takes about a minute.'}</p>
    </div></section>
    <form class="staff-form create create-layout" novalidate>
      <div class="create-layout__steps">
      <section class="create__step">
        <div class="create__step-head"><span class="count">1</span><h2>${editing ? 'Note and title' : 'Who is it for?'}</h2></div>
        <fieldset class="field" ${editing ? 'hidden' : ''}><legend class="visually-hidden">Who is it for?</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="kind" value="private" ${copy?.kind === 'show' && editing ? '' : 'checked'}><span>One viewer, with a private link</span></label>
            <label class="choice"><input type="radio" name="kind" value="show" ${copy?.kind === 'show' && editing ? 'checked' : ''}><span>Everyone, as a public show</span></label>
          </div></fieldset>
        <label class="field" data-private-only ${editing ? 'data-keep-hidden hidden' : ''}><span class="field__label">Viewer's name</span>
          <input class="field__input" name="collector" autocomplete="off" required value="${editing ? esc(copy.collector_name ?? '') : ''}">
          <span class="field__error" data-err="collector" hidden></span></label>
        <label class="field"><span class="field__label">Personal note <span class="field__optional">(optional)</span></span>
          <span class="field__hint">Shown on the welcome screen.</span>
          <textarea class="field__input field__input--area" name="note" rows="3">${esc(copy?.note ?? '')}</textarea></label>
        <label class="field"><span class="field__label">Exhibition title <span class="field__optional" data-private-only>(optional)</span></span>
          <input class="field__input" name="exhibition" value="${esc(copy?.exhibition_title ?? '')}">
          <span class="field__error" data-err="exhibition" hidden></span></label>
        <label class="field" data-show-only ${editing ? 'data-keep-hidden' : ''} hidden><span class="field__label">Web address</span>
          <span class="field__hint">The show will be at ${esc(location.origin)}/show/<strong data-slug-preview></strong></span>
          <input class="field__input" name="slug" autocomplete="off" inputmode="url" pattern="[a-z0-9-]+">
          <span class="field__error" data-err="slug" hidden></span></label>
      </section>

      <section class="create__step">
        <div class="create__step-head"><span class="count">2</span><h2>Choose the works</h2></div>
        <p class="staff-lead">Tick the works to include, then set the order. The lead work hangs on the feature wall. Up to ${MAX_WORKS} works.</p>
        <div class="create__works">
          <div class="create__pick">
            <h3>Your works</h3>
            <label class="field field--inline"><span class="field__label">Find a work</span>
              <input class="field__input" type="search" data-find placeholder="Title or artist"></label>
            <ul class="pick-list">
              ${works.map((w) => `
              <li class="pick" data-search="${esc(`${w.title} ${w.artist}`.toLowerCase())}">
                <label class="pick__label">
                  <input type="checkbox" value="${w.id}" ${state.chosen.includes(w.id) ? 'checked' : ''}>
                  <span class="pick__wall">${pic(w)}</span>
                  <span class="pick__text"><span class="pick__title">${esc(w.title)}</span>
                  <span class="pick__meta">${esc(w.artist)}, ${w.width_cm} x ${w.height_cm} cm</span></span>
                </label>
              </li>`).join('')}
            </ul>
            ${works.length ? '' : '<p class="staff-empty">Your works library is empty. Add works first.</p>'}
          </div>
          <div class="create__order">
            <h3 data-count></h3>
            <ol class="order-list" data-order></ol>
            <span class="field__error" data-err="works" hidden></span>
          </div>
        </div>
      </section>

      <section class="create__step">
        <div class="create__step-head"><span class="count">3</span><h2>Options</h2></div>
        <fieldset class="field"><legend class="field__label">Show prices to the viewer?</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="prices" value="yes" ${copy?.show_prices === false ? '' : 'checked'}><span>Show prices</span></label>
            <label class="choice"><input type="radio" name="prices" value="no" ${copy?.show_prices === false ? 'checked' : ''}><span>Hide prices</span></label>
          </div></fieldset>
        <div class="field--room">${roomControl(copy?.room_style ?? me.gallery.room_style)}</div>
        <label class="field field--short"><span class="field__label">Link stays open until</span>
          <span class="field__hint">After this date the link shows a polite closed page.</span>
          <input class="field__input" type="date" name="ends" value="${toDateInput(defaultEnd)}" min="${toDateInput(new Date(Date.now() + 86400000))}">
          <span class="field__error" data-err="ends" hidden></span></label>
      </section>

      </div>

      <aside class="create-layout__aside" aria-label="What they will see">
        <p class="eyebrow">What they will see</p>
        <div class="preview-card">
          <div class="preview-card__wall" data-preview-wall style="background: ${/^#[0-9a-fA-F]{6}$/.test(me.gallery.feature_wall_colour || '') ? me.gallery.feature_wall_colour : '#3a1f2b'}"></div>
          <div class="preview-card__body">
            <p class="eyebrow" data-preview-kind>A private view</p>
            <p class="preview-card__title" data-preview-title></p>
            <p class="preview-card__note" data-preview-note hidden></p>
            <p class="preview-card__meta" data-preview-meta></p>
          </div>
        </div>
        <p class="field__error" data-err="form" hidden></p>
        <button class="button" type="submit">${editing ? 'Save changes' : 'Create private view'}</button>
        <button class="button button--quiet create__preview" type="button" data-preview-open data-private-only>${editing ? 'Preview the changes' : 'Preview what they will see'}</button>
        <p class="staff-note" data-private-only>${editing ? 'Nothing changes for them until you save.' : 'Preview as often as you like. Nothing is sent until you choose to send it.'}</p>
      </aside>
    </form>`);

  const form = app.querySelector('form');
  const orderEl = app.querySelector('[data-order]');
  let slugTouched = false;
  const isShow = () => form.elements.kind.value === 'show';
  const syncKind = () => {
    form.querySelectorAll('[data-private-only]').forEach((el) => { el.hidden = isShow() || el.hasAttribute('data-keep-hidden'); });
    form.querySelectorAll('[data-show-only]').forEach((el) => { el.hidden = !isShow() || el.hasAttribute('data-keep-hidden'); });
    if (editing) return;
    form.elements.prices.value = isShow() ? 'no' : 'yes';
    form.querySelector('.field--short .field__label').textContent = isShow() ? 'Show stays open until' : 'Link stays open until';
    form.querySelector('[type="submit"]').textContent = isShow() ? 'Create public show' : 'Create private view';
    if (!copy) app.querySelector('.staff-head h1').textContent = isShow() ? 'Create a public show' : 'Create a private view';
  };
  const syncSlug = () => {
    if (!slugTouched) form.elements.slug.value = toSlug(form.elements.exhibition.value);
    app.querySelector('[data-slug-preview]').textContent = form.elements.slug.value || '...';
  };
  form.querySelectorAll('[name="kind"]').forEach((r) => r.addEventListener('change', () => { syncKind(); syncSlug(); }));
  if (editing) syncKind();
  form.elements.exhibition.addEventListener('input', syncSlug);
  form.elements.slug.addEventListener('input', () => { slugTouched = true; form.elements.slug.value = toSlug(form.elements.slug.value) || form.elements.slug.value.toLowerCase(); syncSlug(); });
  const err = (name, text) => { const el = form.querySelector(`[data-err="${name}"]`); el.textContent = text || ''; el.hidden = !text; };

  // The live preview beside the steps, kept in step with the form.
  const preview = {
    wall: app.querySelector('[data-preview-wall]'), kind: app.querySelector('[data-preview-kind]'),
    title: app.querySelector('[data-preview-title]'), note: app.querySelector('[data-preview-note]'),
    meta: app.querySelector('[data-preview-meta]'),
  };
  const longDate = (v) => (v ? new Date(`${v}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '');
  function drawPreview() {
    const show = isShow();
    const name = form.elements.collector.value.trim();
    const exhibition = form.elements.exhibition.value.trim();
    preview.kind.textContent = show ? 'Exhibition' : 'A private view';
    preview.title.innerHTML = show
      ? esc(exhibition || '[Exhibition title]')
      : `Prepared for <em>${esc(name || "[Viewer's name]")}</em>`;
    const note = form.elements.note.value.trim();
    preview.note.textContent = note;
    preview.note.hidden = !note;
    const n = state.chosen.length;
    const prices = show ? 'no prices' : (form.elements.prices.value === 'yes' ? 'prices shown' : 'prices hidden');
    const room = ROOMS.find(([id]) => id === readRoom(form.elements.room_style.value))[1].toLowerCase();
    preview.meta.textContent = `${n} ${n === 1 ? 'work' : 'works'}, ${room} room, ${prices}, open until ${longDate(form.elements.ends.value)}`;
    form.querySelector('[data-room-about]').textContent = ROOMS.find(([id]) => id === readRoom(form.elements.room_style.value))[2];
    const lead = state.lead ? byId.get(state.lead) : null;
    preview.wall.innerHTML = lead && thumbs.get(lead.image_thumb) ? `<img src="${esc(thumbs.get(lead.image_thumb))}" alt="">` : '';
  }
  form.addEventListener('input', drawPreview);
  form.addEventListener('change', drawPreview);

  function drawOrder() {
    if (state.lead && !state.chosen.includes(state.lead)) state.lead = null;
    if (!state.lead && state.chosen.length) state.lead = state.chosen[0];
    app.querySelector('[data-count]').textContent = `In this viewing: ${state.chosen.length} ${state.chosen.length === 1 ? 'work' : 'works'}`;
    orderEl.innerHTML = state.chosen.length ? state.chosen.map((id, i) => {
      const w = byId.get(id);
      return `
      <li class="order" draggable="true" data-id="${id}">
        <span class="order__num">${i + 1}</span>
        <span class="pick__wall">${pic(w)}</span>
        <span class="order__text"><span class="pick__title">${esc(w.title)}</span>
          <label class="order__lead"><input type="radio" name="lead" value="${id}" ${state.lead === id ? 'checked' : ''}> ${state.lead === id ? 'Lead work' : 'Make lead work'}</label></span>
        <span class="order__moves">
          <button class="text-link" type="button" data-move="up" ${i === 0 ? 'disabled' : ''}>Move up</button>
          <button class="text-link" type="button" data-move="down" ${i === state.chosen.length - 1 ? 'disabled' : ''}>Move down</button>
          <button class="text-link" type="button" data-move="remove">Remove</button>
        </span>
      </li>`;
    }).join('') : '<li class="staff-empty">Tick works on the left to add them here.</li>';
    drawPreview();
  }
  drawOrder();

  form.querySelector('.pick-list')?.addEventListener('change', (e) => {
    const box = e.target.closest('input[type="checkbox"]');
    if (!box) return;
    if (box.checked) {
      if (state.chosen.length >= MAX_WORKS) { box.checked = false; err('works', `A viewing can hold up to ${MAX_WORKS} works.`); return; }
      state.chosen.push(box.value);
    } else state.chosen = state.chosen.filter((id) => id !== box.value);
    err('works', '');
    drawOrder();
  });

  orderEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-move]');
    if (!btn) return;
    const id = btn.closest('.order').dataset.id;
    const i = state.chosen.indexOf(id);
    if (btn.dataset.move === 'remove') {
      state.chosen.splice(i, 1);
      form.querySelector(`.pick-list input[value="${id}"]`).checked = false;
    } else {
      const j = btn.dataset.move === 'up' ? i - 1 : i + 1;
      [state.chosen[i], state.chosen[j]] = [state.chosen[j], state.chosen[i]];
    }
    drawOrder();
    orderEl.querySelector(`[data-id="${id}"] [data-move="${btn.dataset.move}"]:not([disabled])`)?.focus();
  });
  orderEl.addEventListener('change', (e) => {
    if (e.target.name === 'lead') { state.lead = e.target.value; drawOrder(); }
  });

  // Drag to reorder (mouse). The words beside each work do the same on phones.
  let dragId = null;
  orderEl.addEventListener('dragstart', (e) => { dragId = e.target.closest('.order')?.dataset.id; e.dataTransfer.effectAllowed = 'move'; });
  orderEl.addEventListener('dragover', (e) => { if (dragId) e.preventDefault(); });
  orderEl.addEventListener('drop', (e) => {
    e.preventDefault();
    const target = e.target.closest('.order')?.dataset.id;
    if (!dragId || !target || target === dragId) return;
    state.chosen.splice(state.chosen.indexOf(dragId), 1);
    state.chosen.splice(state.chosen.indexOf(target), 0, dragId);
    dragId = null;
    drawOrder();
  });

  app.querySelector('[data-find]').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    app.querySelectorAll('.pick').forEach((p) => { p.hidden = q && !p.dataset.search.includes(q); });
  });

  // Preview: the real viewer pages in a new tab, drawn from what is on the
  // form now. Nothing is created, saved or recorded.
  app.querySelector('[data-preview-open]').addEventListener('click', () => {
    if (!state.chosen.length) {
      err('works', 'Please tick at least one work to preview.');
      app.querySelector('[data-err="works"]').closest('.create__step')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    err('works', '');
    const ends = form.elements.ends.value;
    const draft = {
      collector_name: form.elements.collector.value.trim(), note: form.elements.note.value.trim(),
      exhibition_title: form.elements.exhibition.value.trim(), work_ids: state.chosen, lead_id: state.lead,
      show_prices: form.elements.prices.value === 'yes', ends_at: ends ? new Date(`${ends}T23:59:00`).toISOString() : null,
      room_style: readRoom(form.elements.room_style.value),
    };
    try { localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(draft)); } catch { /* the preview will say there is nothing to show */ }
    window.open('/view/preview', '_blank');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const collector = form.elements.collector.value.trim();
    const exhibition = form.elements.exhibition.value.trim();
    const slug = toSlug(form.elements.slug.value);
    const ends = form.elements.ends.value;
    let bad = false;
    if (isShow()) {
      err('collector', '');
      err('exhibition', exhibition ? '' : 'Please give the show a title.'); bad ||= !exhibition;
      if (!editing) { err('slug', slug ? '' : 'Please choose a web address, for example spring-exhibition.'); bad ||= !slug; }
    } else {
      err('exhibition', ''); err('slug', '');
      err('collector', collector ? '' : "Please enter the viewer's name."); bad ||= !collector;
    }
    err('works', state.chosen.length ? '' : 'Please tick at least one work.'); bad ||= !state.chosen.length;
    const endsAt = ends ? new Date(`${ends}T23:59:00`) : null;
    const endOk = endsAt && endsAt > new Date();
    err('ends', endOk ? '' : 'Please choose a date in the future.'); bad ||= !endOk;
    if (bad) { form.querySelector('.field__error:not([hidden])')?.closest('.create__step')?.querySelector('input, textarea')?.focus(); return; }

    const button = form.querySelector('[type="submit"]');
    if (editing) {
      button.disabled = true; button.textContent = 'Saving';
      try {
        await updateViewing(copy.id, {
          note: form.elements.note.value.trim(), exhibitionTitle: exhibition, workIds: state.chosen, leadId: state.lead,
          showPrices: form.elements.prices.value === 'yes', endsAt: endsAt.toISOString(), roomStyle: readRoom(form.elements.room_style.value),
        });
        showSaved(app, me, copy, endsAt);
      } catch (ex) {
        console.warn(ex);
        button.disabled = false; button.textContent = 'Save changes';
        err('form', /view_closed/.test(ex?.message || '') ? 'This view has closed, so it cannot be changed.' : 'The changes could not be saved just now. Please try again in a moment.');
      }
      return;
    }
    button.disabled = true; button.textContent = 'Creating';
    try {
      const { token } = await createViewing({
        kind: isShow() ? 'show' : 'private', slug: isShow() ? slug : null,
        collectorName: isShow() ? null : collector, note: form.elements.note.value.trim(), exhibitionTitle: exhibition,
        workIds: state.chosen, leadId: state.lead, showPrices: form.elements.prices.value === 'yes', endsAt: endsAt.toISOString(),
        roomStyle: readRoom(form.elements.room_style.value),
      });
      if (isShow()) showShowCreated(app, exhibition, slug, endsAt);
      else showCreated(app, me, collector, token, endsAt);
    } catch (ex) {
      console.warn(ex);
      button.disabled = false; button.textContent = isShow() ? 'Create public show' : 'Create private view';
      if (/duplicate|unique/i.test(ex?.message || '')) err('slug', 'That web address is already used by another show. Please choose another.');
      else err('form', 'This could not be created just now. Please try again in a moment.');
    }
  });
}

// The message that opens in the member's own email or WhatsApp, wording
// approved by the owner on 4 December 2026. The member checks it, chooses
// who it goes to and presses send; the site sends nothing itself.
export function addedMessage({ collector, galleryName, link, until, from }) {
  return `Dear ${collector},\n\nI have added some new works to your private view at ${galleryName}. You can see them here:\n${link}\n\nIt is open until ${until}.\n\n${from}`;
}

// After "Change works": the same link, and a ready message to let them know.
function showSaved(app, me, view, endsAt) {
  const until = endsAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  if (view.kind === 'show') {
    const link = showLink(view.slug);
    app.querySelector('.staff-main').innerHTML = `
    <section class="created">
      <p class="eyebrow">Changes saved</p>
      <h1 tabindex="-1">${esc(view.exhibition_title)} is up to date</h1>
      <p class="staff-lead">Same address as before. Visitors see the changes the next time they open it. It stays open until ${until}.</p>
      <div class="staff-actions">
        <a class="button" href="${esc(link)}" target="_blank" rel="noopener">Open it</a>
        <a class="text-link" href="/staff/viewings" data-link>Go to my viewings</a>
      </div>
    </section>`;
    app.querySelector('h1').focus();
    return;
  }
  const link = viewingLink(view.token);
  const collector = view.collector_name;
  const message = addedMessage({ collector, galleryName: me.gallery.name, link, until, from: me.name });
  const mail = `mailto:?subject=${encodeURIComponent('New works in your private view')}&body=${encodeURIComponent(message)}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;
  app.querySelector('.staff-main').innerHTML = `
    <section class="created">
      <p class="eyebrow">Changes saved</p>
      <h1 tabindex="-1">${esc(collector)}’s view is up to date</h1>
      <p class="staff-lead">Same link as before. They see the new works the next time they open it. It stays open until ${until}.</p>
      <div class="staff-actions">
        <a class="button" href="${esc(mail)}">Let them know by email</a>
        <a class="button" href="${esc(whatsapp)}" target="_blank" rel="noopener">Let them know by WhatsApp</a>
        <button class="text-link" type="button" data-copy="${esc(link)}">Copy link</button>
      </div>
      <p class="staff-note created__about">Your email or WhatsApp opens with this message ready. Check it, choose who it goes to, and press send.</p>
      <p class="created__message">${esc(message)}</p>
      <div class="staff-actions staff-actions--quiet">
        <a class="text-link" href="${esc(link)}" target="_blank" rel="noopener">Preview again</a>
        <a class="text-link" href="/staff/viewings" data-link>Go to my viewings</a>
      </div>
    </section>`;
  app.querySelector('h1').focus();
}

export function sendMessage({ collector, galleryName, link, until, from }) {
  return `Dear ${collector},

I have put together a private view for you at ${galleryName}. You can walk through it here:
${link}

It is open until ${until}.

${from}`;
}

function showCreated(app, me, collector, token, endsAt) {
  const link = viewingLink(token);
  const until = endsAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const message = sendMessage({ collector, galleryName: me.gallery.name, link, until, from: me.name });
  const mail = `mailto:?subject=${encodeURIComponent('A private view for you')}&body=${encodeURIComponent(message)}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;
  app.querySelector('.staff-main').innerHTML = `
    <section class="created">
      <p class="eyebrow">Private view created</p>
      <h1 tabindex="-1">Ready for ${esc(collector)}</h1>
      <p class="staff-lead">Send it now. It stays open until ${until}.</p>
      <div class="staff-actions">
        <a class="button" href="${esc(mail)}">Send by email</a>
        <a class="button" href="${esc(whatsapp)}" target="_blank" rel="noopener">Send by WhatsApp</a>
        <button class="text-link" type="button" data-copy="${esc(link)}">Copy link</button>
      </div>
      <p class="staff-note created__about">Your email or WhatsApp opens with this message ready. Check it, choose who it goes to, and press send.</p>
      <p class="created__message">${esc(message)}</p>
      <div class="staff-actions staff-actions--quiet">
        <a class="text-link" href="${esc(link)}" target="_blank" rel="noopener">Preview again</a>
        <a class="text-link" href="/staff/viewings" data-link>Go to my viewings</a>
        <a class="text-link" href="/staff/new" data-link>Create another</a>
      </div>
    </section>`;
  app.querySelector('h1').focus();
}

function showShowCreated(app, title, slug, endsAt) {
  const link = showLink(slug);
  app.querySelector('.staff-main').innerHTML = `
    <section class="created">
      <p class="eyebrow">Public show created</p>
      <h1 tabindex="-1">${esc(title)}</h1>
      <p class="staff-lead">Anyone with the address can visit until ${endsAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Nothing about visitors is recorded.</p>
      <p class="created__link">${esc(link)}</p>
      <div class="staff-actions">
        <button class="button" type="button" data-copy="${esc(link)}">Copy link</button>
        <a class="text-link" href="${esc(link)}" target="_blank" rel="noopener">Open it</a>
      </div>
      <h2 class="created__sub">To show it in your Shopify shop</h2>
      <p class="staff-lead">Copy these two lines and paste them into a Custom Liquid section of your shop's theme.</p>
      <pre class="created__code">${esc(embedCode(slug))}</pre>
      <div class="staff-actions">
        <button class="button button--quiet" type="button" data-copy="${esc(embedCode(slug))}">Copy the code for Shopify</button>
      </div>
      <div class="staff-actions staff-actions--quiet">
        <a class="text-link" href="/staff/viewings" data-link>Go to my viewings</a>
      </div>
    </section>`;
  app.querySelector('h1').focus();
}
