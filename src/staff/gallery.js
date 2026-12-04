// "Your gallery": a company's staff set its name, logo and two colours.
// What viewers can do is shown for reference only; the admin sets that.
import { esc } from '../visit/html.js';
import { shell } from './shell.js';
import { colourControl, readColour, logoControl, checkLogo, wireLook, WALLS, ACCENTS } from '../look.js';
import { pictureUrl, uploadLogo, saveMyGallery, removePictures, privateEmbedCode } from '../data/staff-source.js';
import { ownWebsiteCard, readPage, roomControl, readRoom } from '../look.js';

const FEATURES = [
  ['allow_keep', 'Keep a work'], ['allow_room_view', 'View in a room'], ['allow_own_room', 'Their own room'], ['allow_call_request', 'Request a call'],
  ['allow_whatsapp', 'WhatsApp'], ['allow_email', 'Email'], ['allow_scale', 'Show scale'],
];

export function galleryPage(me, { logoUrl = '', notice = '', errors = {}, values = null } = {}) {
  const g = { ...me.gallery, ...(values ?? {}) };
  const wall = g.feature_wall_colour || WALLS[0][0];
  const accent = g.accent_colour || ACCENTS[0][0];
  return shell(me, 'gallery', `
    <form class="look-form" data-form="your-gallery" novalidate>
      <section class="staff-head">
        <div>
          <h1 tabindex="-1">Your gallery</h1>
          <p class="staff-lead">How your gallery looks to the people you send links to.</p>
          ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
          ${errors.form ? `<p class="field__error" role="alert">${esc(errors.form)}</p>` : ''}
        </div>
        <button class="button" type="submit">Save changes</button>
      </section>
      <div class="look">
        <div class="look__col">
          <section class="look-card">
            <h2>Name and logo</h2>
            <p class="look-card__about">Shown on the welcome page your viewers see first.</p>
            <label class="field">
              <span class="field__label">Gallery name</span>
              <input class="field__input" type="text" name="name" value="${esc(g.name ?? '')}" required ${errors.name ? 'aria-invalid="true"' : ''}>
              ${errors.name ? `<span class="field__error">${esc(errors.name)}</span>` : ''}
            </label>
            ${logoControl(logoUrl, { error: errors.logo })}
          </section>
          ${g.allow_own_website ? ownWebsiteCard({ code: privateEmbedCode(), value: g.website_page_url, error: errors.page }) : ''}
          <section class="look-card">
            <h2>Your room</h2>
            <p class="look-card__about">The room your viewers walk through. Your works hang at their real sizes in either.</p>
            ${roomControl(g.room_style)}
          </section>
          <section class="look-card">
            <h2>Colours</h2>
            <p class="look-card__about">The walls and floor are set by the room style you choose. You choose the main wall and the accent.</p>
            <div class="look-pair">
              ${colourControl('wall', g.feature_wall_colour, { error: errors.wall })}
              ${colourControl('accent', g.accent_colour, { error: errors.accent })}
            </div>
          </section>
        </div>
        <div class="look__col look__col--side">
          <section class="look-card">
            <h2>How it looks</h2>
            <p class="look-card__about">A simple picture of the main wall. It changes as you choose.</p>
            <div class="look-wall">
              <div class="look-wall__main" data-wall-sample style="background: ${esc(wall)}"></div>
              <div class="look-wall__floor"></div>
            </div>
            <div class="look-welcome">
              <span class="look-welcome__logo" data-logo-sample data-name="${esc(g.name ?? '')}">${logoUrl ? `<img src="${esc(logoUrl)}" alt="">` : esc(g.name ?? '')}</span>
              <span class="look-welcome__button" data-accent-sample style="background: ${esc(accent)}">Enter the gallery</span>
            </div>
            <p class="staff-note">The top of the welcome page: your logo, and the main button in your accent.</p>
          </section>
          <section class="look-card">
            <h2>What your viewers can do</h2>
            <p class="look-card__about">These are set for your gallery. Ask us if you would like one changed.</p>
            <ul class="look-list">
              ${FEATURES.map(([key, label]) => `<li><span>${label}</span><span>${g[key] ? 'On' : 'Off'}</span></li>`).join('')}
            </ul>
          </section>
        </div>
      </div>
    </form>`);
}

export async function renderGallery(app, me, navigate, { notice = '' } = {}) {
  document.title = 'Your gallery';
  let logoUrl = '';
  try { logoUrl = await pictureUrl(me.gallery.logo); } catch { /* the page works without the picture */ }
  const draw = (options) => {
    app.innerHTML = galleryPage(me, { logoUrl, ...options });
    const form = app.querySelector('[data-form="your-gallery"]');
    wireLook(form, form);
    form.addEventListener('submit', (e) => save(e, form));
  };

  async function save(e, form) {
    e.preventDefault();
    const get = (name) => form.elements[name]?.value ?? '';
    const file = form.elements.logo_file.files[0];
    const wall = readColour('wall', get);
    const accent = readColour('accent', get);
    const name = String(get('name')).trim();
    const errors = {};
    if (!name) errors.name = 'Please enter the gallery name.';
    if (wall.error) errors.wall = wall.error;
    if (accent.error) errors.accent = accent.error;
    const logoProblem = checkLogo(file);
    if (logoProblem) errors.logo = logoProblem;
    const values = { name, feature_wall_colour: wall.value, accent_colour: accent.value, room_style: readRoom(get('room_style')) };
    if (me.gallery.allow_own_website) {
      const page = readPage(get('website_page_url'));
      if (page.error) errors.page = page.error;
      values.website_page_url = page.value;
    }
    if (Object.keys(errors).length) {
      draw({ errors, values });
      (app.querySelector('[aria-invalid="true"]') ?? app.querySelector('h1')).focus();
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = 'Saving';
    try {
      const old = me.gallery.logo;
      let logo = get('logo_removed') ? null : old;
      if (file) logo = await uploadLogo(me.gallery.id, file);
      await saveMyGallery({ ...values, logo });
      if (old && old !== logo) removePictures([old]);   // tidy the old file; not waited for
      navigate('/staff/gallery', { notice: 'Saved.' });
    } catch (err) {
      console.warn(err);
      draw({ values, errors: { form: 'This could not be saved just now. Please try again in a moment.' } });
      app.querySelector('h1').focus();
    }
  }

  draw({ notice });
}
