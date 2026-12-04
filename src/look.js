// A company's look: the choices offered for its main wall and accent, and
// the small form pieces for choosing them and a logo. Used by the staff's
// "Your gallery" page and by the admin area, so both stay in step.
// Nothing here talks to the database.
import { esc } from './visit/html.js';

// The first of each list is the house colour, used when none is chosen.
export const WALLS = [['#2c3b33', 'Deep green'], ['#3a1f2b', 'Aubergine'], ['#1f2f45', 'Ink blue'], ['#2e2c2b', 'Charcoal'], ['#9a4f38', 'Terracotta']];
export const ACCENTS = [['#c9a35c', 'Brass'], ['#cf9a78', 'Copper'], ['#b9bcc0', 'Silver grey'], ['#e9dfc8', 'Ivory']];
const LISTS = { wall: WALLS, accent: ACCENTS };
const LABELS = { wall: 'Main wall', accent: 'Accent' };
const HEX = /^#[0-9a-fA-F]{6}$/;
export const isColour = (v) => HEX.test(v || '');

// The accent sits behind dark text on the main button, so it must be light
// enough for that text to read (contrast of at least 4.5 to 1).
const luminance = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export const accentReadable = (hex) => contrast(hex, '#1f1a1c') >= 4.5;

export const STAFF_CLASSES = { field: 'field', label: 'field__label', input: 'field__input', hint: 'field__hint', error: 'field__error' };
export const ADMIN_CLASSES = { field: 'owner-field', label: 'owner-field__label', input: 'owner-input', hint: 'owner-field__hint', error: 'owner-error' };

// The rooms a company can choose between for its viewers.
export const ROOMS = [
  ['classic', 'Classic', 'Panelled walls and an oak floor.'],
  ['modern', 'Modern', 'White walls, a concrete floor and a black ceiling.'],
];
export const readRoom = (typed) => (ROOMS.some(([id]) => id === typed) ? typed : 'classic');
export function roomControl(value, { cls = STAFF_CLASSES, attr = '' } = {}) {
  const current = readRoom(value);
  return `
    <label class="${cls.field}">
      <span class="${cls.label}">Room</span>
      <select class="${cls.input}" name="room_style" data-room ${attr}>
        ${ROOMS.map(([id, name]) => `<option value="${id}" ${id === current ? 'selected' : ''}>${name}</option>`).join('')}
      </select>
      <span class="${cls.hint}" data-room-about>${ROOMS.find(([id]) => id === current)[2]}</span>
    </label>`;
}

// A drop-down of named colours with "Another colour", which reveals a field
// for a colour code. `attr` is added to each control (the admin area needs
// form="..." on its fields).
export function colourControl(kind, value, { cls = STAFF_CLASSES, attr = '', error = '' } = {}) {
  const list = LISTS[kind];
  const current = (value || list[0][0]).toLowerCase();
  const preset = list.some(([hex]) => hex === current);
  return `
    <div class="look-colour">
      <label class="${cls.field}">
        <span class="${cls.label}">${LABELS[kind]}</span>
        <select class="${cls.input}" name="${kind}_choice" data-colour="${kind}" ${attr}>
          ${list.map(([hex, name]) => `<option value="${hex}" ${hex === current ? 'selected' : ''}>${name}</option>`).join('')}
          <option value="other" ${preset ? '' : 'selected'}>Another colour</option>
        </select>
      </label>
      <label class="${cls.field}" data-other="${kind}" ${preset ? 'hidden' : ''}>
        <span class="${cls.label}">${LABELS[kind]} colour code</span>
        <input class="${cls.input}" type="text" name="${kind}_other" value="${preset ? '' : esc(current)}" placeholder="${list[0][0]}" autocomplete="off" ${error ? 'aria-invalid="true"' : ''} ${attr}>
        ${error ? `<span class="${cls.error}">${esc(error)}</span>` : `<span class="${cls.hint}">A # followed by six letters or numbers, as used on your website.</span>`}
      </label>
    </div>`;
}

// Reads one colour from the form: { value } or { error }.
export function readColour(kind, get) {
  const choice = String(get(`${kind}_choice`) ?? '');
  if (choice !== 'other') return isColour(choice) ? { value: choice.toLowerCase() } : { value: LISTS[kind][0][0] };
  const typed = String(get(`${kind}_other`) ?? '').trim().toLowerCase();
  if (!isColour(typed)) return { value: typed, error: 'Please enter a colour code such as ' + LISTS[kind][0][0] + '.' };
  if (kind === 'accent' && !accentReadable(typed)) return { value: typed, error: 'Please choose a lighter accent, so the dark text on the main button stays easy to read.' };
  return { value: typed };
}
// The colour to show while someone is still choosing (for the live picture).
export function colourSoFar(kind, get) {
  const { value } = readColour(kind, get);
  return isColour(value) ? value : LISTS[kind][0][0];
}

// A logo: what is there now, a button to choose a file, and a way to remove it.
export function logoControl(url, { attr = '', error = '', cls = STAFF_CLASSES } = {}) {
  return `
    <div class="look-logo">
      <div class="look-logo__box" data-logo-box>${url ? `<img src="${esc(url)}" alt="The logo now">` : '<span>No logo yet</span>'}</div>
      <div class="look-logo__acts">
        <label class="look-logo__choose">
          <span data-logo-word>${url ? 'Replace the logo' : 'Choose a logo'}</span>
          <input class="visually-hidden" type="file" name="logo_file" accept="image/png,image/jpeg,image/webp" ${attr}>
        </label>
        <button class="look-logo__remove" type="button" data-logo-remove ${url ? '' : 'hidden'}>Remove the logo</button>
        <input type="hidden" name="logo_removed" value="" ${attr}>
        ${error ? `<p class="${cls.error}" role="alert">${esc(error)}</p>` : ''}
        <p class="look-logo__note">PNG, JPEG or WebP, up to 2 MB. A logo on a clear or white background works best.</p>
      </div>
    </div>`;
}
export function checkLogo(file) {
  if (!file || !file.size) return '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'That file could not be used. Please choose a PNG, JPEG or WebP picture.';
  if (file.size > 2 * 1024 * 1024) return 'That picture is larger than 2 MB. Please choose a smaller one.';
  return '';
}
export const logoPath = (companyId, file) => `${companyId}/_brand/logo-${Date.now()}.${{ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]}`;

// Keeps the drop-downs, the colour code fields, the logo box and the small
// picture of the wall in step while someone is choosing. `root` is the page.
export function wireLook(root, form) {
  const get = (name) => (form.elements[name]?.value ?? '');
  const paint = () => {
    root.querySelectorAll('[data-wall-sample]').forEach((el) => { el.style.background = colourSoFar('wall', get); });
    root.querySelectorAll('[data-accent-sample]').forEach((el) => { el.style.background = colourSoFar('accent', get); });
  };
  root.addEventListener('change', (e) => {
    const kind = e.target.dataset?.colour;
    if ('room' in (e.target.dataset ?? {})) {
      const about = root.querySelector('[data-room-about]');
      if (about) about.textContent = ROOMS.find(([id]) => id === e.target.value)?.[2] ?? '';
    }
    if (kind) {
      const other = root.querySelector(`[data-other="${kind}"]`);
      other.hidden = e.target.value !== 'other';
      if (!other.hidden) other.querySelector('input').focus();
    }
    if (e.target.name === 'logo_file') {
      const file = e.target.files[0];
      const problem = checkLogo(file);
      if (file && !problem) {
        const src = URL.createObjectURL(file);
        root.querySelectorAll('[data-logo-box], [data-logo-sample]').forEach((el) => { el.innerHTML = `<img src="${src}" alt="The logo chosen">`; });
        root.querySelector('[data-logo-word]').textContent = 'Replace the logo';
        root.querySelector('[data-logo-remove]').hidden = false;
        form.elements.logo_removed.value = '';
      }
    }
    paint();
  });
  root.addEventListener('input', (e) => { if (/_other$/.test(e.target.name || '')) paint(); });
  root.addEventListener('click', (e) => {
    if (!e.target.closest('[data-logo-remove]')) return;
    form.elements.logo_file.value = '';
    form.elements.logo_removed.value = 'yes';
    root.querySelector('[data-logo-box]').innerHTML = '<span>No logo yet</span>';
    root.querySelectorAll('[data-logo-sample]').forEach((el) => { el.textContent = el.dataset.name || ''; });
    root.querySelector('[data-logo-word]').textContent = 'Choose a logo';
    e.target.closest('[data-logo-remove]').hidden = true;
  });
  paint();
}

// ---------- Private views on the company's own website ----------
const PAGE = /^https:\/\/[^\s/?#]+\.[^\s/?#]+(\/[^\s?#]*)?$/;
// Reads the page address: { value } ('' when left empty) or { value, error }.
export function readPage(typed) {
  const value = String(typed ?? '').trim();
  if (!value) return { value: '' };
  if (!PAGE.test(value) || value.length > 500) return { value, error: 'Please enter the full address of the page, starting with https:// and with nothing after a ? or #.' };
  return { value };
}

// The three steps for putting private views on a page of their own website.
export function ownWebsiteCard({ code, value = '', error = '', cls = STAFF_CLASSES, attr = '', card = 'look-card' } = {}) {
  return `
    <section class="${card} own-site">
      <h2>On your own website</h2>
      <p class="look-card__about">Show private views inside a page of your own website or Shopify store, so the links you send carry your address.</p>
      <ol class="own-site__steps">
        <li>
          <h3>Add a page to your website</h3>
          <p>Make a new, empty page, for example “Private view”, and paste this code into it. On Shopify, use a “Custom liquid” section.</p>
          <pre class="own-site__code">${esc(code)}</pre>
          <button class="look-logo__choose" type="button" data-copy="${esc(code)}">Copy the code</button>
        </li>
        <li>
          <h3>Tell us the page’s address</h3>
          <label class="${cls.field}">
            <span class="${cls.label}">The full address of the page you just made</span>
            <input class="${cls.input}" type="url" name="website_page_url" value="${esc(value ?? '')}" placeholder="https://" autocomplete="off" ${error ? 'aria-invalid="true"' : ''} ${attr}>
            ${error ? `<span class="${cls.error}">${esc(error)}</span>` : ''}
          </label>
        </li>
        <li>
          <h3>Send links as usual</h3>
          <p>Once saved, “Copy link” on a private view gives a link to your own page. The direct links keep working too.</p>
        </li>
      </ol>
    </section>`;
}
