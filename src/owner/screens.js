// The owner page's screens, written as plain text templates. Nothing here
// talks to the database, so the screens can be checked on their own.
import { esc } from '../visit/html.js';
import { colourControl, readColour, logoControl, readPage, roomControl, readRoom, ADMIN_CLASSES } from '../look.js';

export const STATES = [['live', 'Live'], ['setup', 'Being set up'], ['paused', 'Paused']];
export const SOURCES = [
  ['manual', 'Added here by hand', 'Added here'],
  ['artcms', 'ArtCMS', 'ArtCMS'],
  ['shopify', 'Shopify store (not available yet)', 'Shopify store'],
  ['website', 'Their own website (not available yet)', 'Their own website'],
];
export const SWITCHES = [
  ['allow_keep', 'Keep a work', 'A heart on each work. Kept works go on the viewer’s list.'],
  ['allow_room_view', 'View in a room', 'Shows the work above the sofa in the living room.'],
  ['allow_own_room', 'Their own room', 'The viewer puts a work on a photo of their own wall. The photo stays on their device.'],
  ['allow_call_request', 'Request a call', 'The viewer leaves a number and the member is told.'],
  ['allow_whatsapp', 'WhatsApp', 'Opens a chat with the member.'],
  ['allow_email', 'Email', 'Opens an email to the member.'],
  ['allow_scale', 'Show scale', 'Shows how large the work is in the room.'],
];
export const NEW_COMPANY = {
  id: null, protected: false, name: '', logo: '', accent_colour: '', feature_wall_colour: '', privacy_notice_url: '',
  external_id: '', state: 'setup', works_source: 'manual', works_source_address: '',
  allow_keep: true, allow_room_view: true, allow_call_request: false, allow_whatsapp: false, allow_email: false, allow_scale: false, allow_own_room: false,
  allow_own_website: false, website_page_url: '', room_style: 'classic',
};

const stateWord = (s) => STATES.find(([k]) => k === s)?.[1] ?? s;
const sourceWord = (s) => SOURCES.find(([k]) => k === s)?.[2] ?? s;
export const chip = (state) => `<span class="owner-chip owner-chip--${esc(state)}" data-chip>${esc(stateWord(state))}</span>`;

const plain = (title, body) => `
  <div class="staff staff--plain owner">
    <main class="staff-signin">
      <p class="eyebrow">Admin area</p>
      <h1 tabindex="-1">${title}</h1>
      ${body}
    </main>
  </div>`;

export function renderNotOwner() {
  return plain('This page is for the admin.', `
      <p class="staff-lead">The login you used is not an admin login.</p>
      <div class="staff-actions"><button class="button" type="button" data-owner-act="sign-out">Sign out</button></div>`);
}

export function renderOwnerProblem() {
  return plain('This page did not load just now.', `
      <p class="staff-lead">Please check your connection and try again.</p>
      <div class="staff-actions"><button class="button" type="button" data-owner-act="reload">Try again</button></div>`);
}

export const frame = (body) => `
  <div class="staff owner">
    <header class="owner-top">
      <p class="owner-brand"><span class="owner-brand__name">Private views</span> <span class="owner-brand__area">Admin area</span></p>
      <nav class="owner-nav" aria-label="Admin">
        <a class="owner-pill" href="/admin" data-link>Companies</a>
        <a class="owner-pill" href="/admin/account" data-link>Your account</a>
        <button class="owner-pill owner-pill--plain" type="button" data-owner-act="sign-out">Sign out</button>
      </nav>
    </header>
    <main class="owner-main">${body}</main>
  </div>`;

// ---------- Screen 1: all companies ----------
export function renderCompanies(all, { notice = '' } = {}) {
  // Live companies first, then those being set up, then paused; A to Z within each.
  const rank = (c) => { const i = STATES.findIndex(([key]) => key === c.state); return i < 0 ? STATES.length : i; };
  const companies = [...all].sort((a, b) => rank(a) - rank(b) || String(a.name).localeCompare(String(b.name), 'en-GB'));
  const n = companies.length;
  const counts = STATES
    .map(([key, word]) => [companies.filter((c) => c.state === key).length, word.toLowerCase()])
    .filter(([count]) => count > 0)
    .map(([count, word]) => `${count} ${word}`);
  const fact = (label, value) => `<div class="owner-fact"><span class="owner-fact__label">${label}</span><span class="owner-fact__value">${esc(value)}</span></div>`;
  const rows = companies.map((c) => {
    const views = Number(c.private_views_this_month);
    return `
      <li class="owner-row">
        <div class="owner-row__name"><h2>${esc(c.name)}</h2>${chip(c.state)}</div>
        ${fact('Artworks from', sourceWord(c.works_source))}
        ${fact('Members', Number(c.salespeople) || 'None yet')}
        ${fact('Private views this month', views || (c.state === 'paused' ? 'None while paused' : 'None yet'))}
        <a class="owner-pill" href="/admin/company/${esc(c.id)}" data-link>${c.state === 'setup' ? `Finish setting up<span class="visually-hidden"> ${esc(c.name)}</span>` : `Open ${esc(c.name)}`}</a>
      </li>`;
  }).join('');
  return frame(`
    <section class="owner-head">
      <div>
        <h1 tabindex="-1">${n} ${n === 1 ? 'company' : 'companies'}</h1>
        <p class="owner-lead">${n ? `${counts.join(', ')}.` : 'Select “Add a company” to set up the first one.'}</p>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
      </div>
      <a class="button" href="/admin/new" data-link>Add a company</a>
    </section>
    <ul class="owner-list">${rows}</ul>
    <p class="owner-foot">Only you can see this page. Each company sees its own members, works and private views, and nothing from any other company.</p>`);
}

// ---------- Screen 2: one company ----------
const F = 'form="company-form"';
const field = ({ name, label, value, hint = '', error = '', type = 'text', placeholder = '', wrap = '' }) => `
  <label class="owner-field ${wrap}">
    <span class="owner-field__label">${label}</span>
    <input class="owner-input" ${F} type="${type}" name="${name}" value="${esc(value ?? '')}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} ${error ? 'aria-invalid="true"' : ''} autocomplete="off">
    ${error ? `<span class="owner-error">${esc(error)}</span>` : (hint ? `<span class="owner-field__hint">${hint}</span>` : '')}
  </label>`;

const STAFF_NOTES = {
  belongs_to_admin: 'That email address belongs to an admin of this software, so its login cannot be changed here.',
  in_use: 'That email address already has a login belonging to someone else.',
  bad_colleague: 'Please choose a colleague in the same company.',
  email_taken: 'That email address already belongs to someone else. Nothing was changed.',
  check_details: 'Please check the name and email address.',
  problem: 'This could not be done just now. Please try again in a moment.',
};
export const staffNote = (reason) => STAFF_NOTES[reason] ?? STAFF_NOTES.problem;

// The staff list in the admin area. Options: `adding` (the add form is
// open), `password` ({ id, value }: a temporary password to show once),
// `removing` (id of the person being taken off), `editing` (id of the person
// whose details are open), `note` ({ id, text }).
export function renderAdmins(company, admins, { adding = false, errors = {}, values = {}, password = null, removing = null, editing = null, note = null } = {}) {
  if (!company.id) return '<p class="owner-quiet">Save the company first, then add its members here.</p>';
  const editField = (name, label, type, a, first, hint = '') => `
    <label class="owner-field">
      <span class="owner-field__label">${label}</span>
      ${hint ? `<span class="owner-field__hint">${hint}</span>` : ''}
      <input class="owner-input owner-input--card" type="${type}" name="${name}" value="${esc(values[name] ?? a[name] ?? '')}" autocomplete="off" ${errors[name] ? 'aria-invalid="true"' : ''} ${first ? 'data-first' : ''}>
      ${errors[name] ? `<span class="owner-error">${esc(errors[name])}</span>` : ''}
    </label>`;
  const person = (a) => {
    const others = admins.filter((x) => x.id !== a.id);
    const body = password?.id === a.id ? `
      <div class="owner-pw">
        <span class="owner-pw__label">Temporary password</span>
        <span class="owner-pw__code" data-password>${esc(password.value)}</span>
        <span class="owner-pw__note">Pass this to them yourself. It is shown once, and they choose their own when they first sign in.</span>
        <div class="owner-add__acts owner-add__acts--tight">
          <button class="owner-pill owner-pill--strong" type="button" data-owner-act="copy-password">Copy</button>
          <button class="owner-pill owner-pill--plain" type="button" data-owner-act="password-done">I have passed it on</button>
        </div>
      </div>` : editing === a.id ? `
      <form class="owner-add owner-add--inline" data-form="edit-member" data-admin="${esc(a.id)}" novalidate>
        ${editField('name', 'Name', 'text', a, true)}
        ${editField('email', 'Sign-in email', 'email', a, false, a.user_id ? 'They sign in with this from now on. Their password stays the same.' : '')}
        ${editField('phone', 'Phone number', 'tel', a, false, 'The number viewers are given.')}
        ${errors.form ? `<p class="owner-error" role="alert">${esc(errors.form)}</p>` : ''}
        <div class="owner-add__acts owner-add__acts--tight">
          <button class="owner-pill owner-pill--strong" type="submit">Save details</button>
          <button class="owner-pill owner-pill--plain" type="button" data-owner-act="edit-member-cancel">Cancel</button>
        </div>
      </form>` : removing === a.id ? `
      <form class="owner-handover" data-form="remove-staff" data-admin="${esc(a.id)}" novalidate>
        ${others.length ? `
        <label class="owner-field">
          <span class="owner-field__label">Who takes over ${esc(a.name)}’s private views?</span>
          <select class="owner-input owner-input--card" name="take_over" data-first>
            ${others.map((o) => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}
            <option value="">Nobody, close them</option>
          </select>
        </label>` : `<p class="owner-people__detail" tabindex="-1" data-first>${esc(a.name)} is the only member, so their open private views will be closed.</p>`}
        <div class="owner-add__acts owner-add__acts--tight">
          <button class="owner-pill owner-pill--danger" type="submit">Remove ${esc(a.name)}</button>
          <button class="owner-pill owner-pill--plain" type="button" data-owner-act="remove-staff-cancel">Keep them</button>
        </div>
      </form>` : `
      <div class="owner-add__acts owner-add__acts--tight">
        <button class="owner-pill owner-pill--light" type="button" data-owner-act="edit-member" data-admin="${esc(a.id)}">Change details<span class="visually-hidden"> for ${esc(a.name)}</span></button>
        <button class="owner-pill owner-pill--light" type="button" data-owner-act="${a.user_id ? 'reset-login' : 'create-login'}" data-admin="${esc(a.id)}">${a.user_id ? 'Reset their password' : 'Create their login'}<span class="visually-hidden"> for ${esc(a.name)}</span></button>
        <button class="owner-pill owner-pill--plain" type="button" data-owner-act="remove-staff" data-admin="${esc(a.id)}">Remove this member<span class="visually-hidden">: ${esc(a.name)}</span></button>
      </div>`;
    return `
    <li>
      <span class="owner-people__name">${esc(a.name)}</span>
      <span class="owner-people__detail">${esc(a.email)}${a.phone ? `, ${esc(a.phone)}` : ''}</span>
      <span class="owner-people__detail">${a.user_id ? 'Can sign in' : 'Cannot sign in yet'}</span>
      ${note?.id === a.id ? `<span class="owner-people__note" role="status">${esc(note.text)}</span>` : ''}
      ${body}
    </li>`;
  };
  const list = admins.length
    ? `<ul class="owner-people">${admins.map(person).join('')}</ul>`
    : '<p class="owner-quiet">No members yet.</p>';
  if (!adding) return `${note && !note.id ? `<p class="owner-people__note owner-people__note--top" role="status">${esc(note.text)}</p>` : ''}${list}<button class="owner-pill" type="button" data-owner-act="add-admin">Add a member</button>`;
  const input = (name, label, type, auto) => `
    <label class="owner-field">
      <span class="owner-field__label">${label}</span>
      <input class="owner-input" type="${type}" name="${name}" value="${esc(values[name] ?? '')}" autocomplete="off" ${errors[name] ? 'aria-invalid="true"' : ''} ${auto ? 'data-first' : ''}>
      ${errors[name] ? `<span class="owner-error">${esc(errors[name])}</span>` : ''}
    </label>`;
  return `${list}
    <form class="owner-add" data-form="admin" novalidate>
      ${input('name', 'Name', 'text', true)}
      ${input('email', 'Email address', 'email')}
      ${input('phone', 'Phone number', 'tel')}
      ${errors.form ? `<p class="owner-error" role="alert">${esc(errors.form)}</p>` : ''}
      <div class="owner-add__acts">
        <button class="owner-pill owner-pill--strong" type="submit">Add and create their login</button>
        <button class="owner-pill owner-pill--plain" type="button" data-owner-act="cancel-admin">Cancel</button>
      </div>
    </form>`;
}

// "Remove this company", at the foot of a company's page. A company must be
// paused first, its name typed to confirm, and a protected company (the
// admin's own) cannot be removed at all.
const plural = (n, one, many) => `${n} ${Number(n) === 1 ? one : many}`;
export function renderRemove(company, { open = false, summary = null, error = '', typed = '' } = {}) {
  const name = esc(company.name);
  if (company.protected) {
    return `<h2>Remove this company</h2>
      <p class="owner-card__about owner-card__about--last">${name} is protected and cannot be removed.</p>`;
  }
  if (company.state !== 'paused') {
    return `<h2>Remove this company</h2>
      <p class="owner-card__about owner-card__about--last">Pause this company first: set State to Paused and save. Then it can be removed here.</p>`;
  }
  if (!open) {
    return `<h2>Remove this company</h2>
      <p class="owner-card__about">This cannot be undone. Leave the company paused instead if you may want it back.</p>
      ${error ? `<p class="owner-error" role="alert">${esc(error)}</p>` : ''}
      <button class="owner-pill" type="button" data-owner-act="remove-open">Remove ${name}</button>`;
  }
  return `<h2>Remove this company</h2>
      <p class="owner-card__about">This cannot be undone. Removing ${name} deletes:</p>
      <ul class="owner-remove__list">
        <li>${plural(summary.works, 'artwork and its picture', 'artworks and their pictures')}</li>
        <li>${plural(summary.views, 'private view, whose link will stop working', 'private views, whose links will stop working')}</li>
        <li>${plural(summary.staff, 'member, who will no longer be able to sign in', 'members, who will no longer be able to sign in')}</li>
      </ul>
      <form data-form="remove-company" novalidate>
        <label class="owner-field">
          <span class="owner-field__label">Type the company name to confirm</span>
          <input class="owner-input" type="text" name="confirm" value="${esc(typed)}" autocomplete="off" ${error ? 'aria-invalid="true"' : ''} data-first>
          ${error ? `<span class="owner-error" role="alert">${esc(error)}</span>` : ''}
        </label>
        <div class="owner-add__acts">
          <button class="owner-pill owner-pill--danger" type="submit">Remove for good</button>
          <button class="owner-pill owner-pill--plain" type="button" data-owner-act="remove-cancel">Keep this company</button>
        </div>
      </form>`;
}

export function renderCompany(company, admins, { notice = '', errors = {}, title = '', logoUrl = '' } = {}) {
  const c = company;
  const isNew = !c.id;
  const options = (list, chosen) => list.map(([value, label]) => `<option value="${value}" ${value === chosen ? 'selected' : ''}>${label}</option>`).join('');
  const switches = SWITCHES.map(([name, title, about]) => `
      <div class="owner-switch">
        <label class="owner-switch__text" for="s-${name}"><span class="owner-switch__title">${title}</span><span class="owner-switch__about">${about}</span></label>
        <select class="owner-input owner-input--short" ${F} id="s-${name}" name="${name}">${options([['on', 'On'], ['off', 'Off']], c[name] ? 'on' : 'off')}</select>
      </div>`).join('');
  const src = c.works_source;
  return frame(`
    <form id="company-form" data-form="company" data-id="${esc(c.id ?? '')}" novalidate></form>
    <a class="owner-back" href="/admin" data-link>Back to all companies</a>
    <section class="owner-head owner-head--company">
      <div>
        <div class="owner-title"><h1 tabindex="-1">${isNew ? 'Add a company' : esc(title || c.name)}</h1>${chip(c.state)}</div>
        ${notice ? `<p class="staff-notice" role="status">${esc(notice)}</p>` : ''}
        ${Object.keys(errors).length ? '<p class="owner-error" role="alert">Not saved yet. Please check the fields marked below.</p>' : ''}
      </div>
      <button class="button" type="submit" ${F}>${isNew ? 'Add this company' : 'Save changes'}</button>
    </section>
    <div class="owner-cols">
      <div class="owner-col owner-col--wide">
        <section class="owner-card">
          <h2>Name and look</h2>
          <p class="owner-card__about">What viewers see in the room and on the link.</p>
          <div class="owner-grid">
            ${field({ name: 'name', label: 'Company name', value: c.name, error: errors.name })}
            ${field({ name: 'privacy_notice_url', label: 'Privacy notice link', value: c.privacy_notice_url, error: errors.privacy_notice_url, placeholder: 'https://' })}
            ${colourControl('wall', c.feature_wall_colour, { cls: ADMIN_CLASSES, attr: F, error: errors.wall })}
            ${colourControl('accent', c.accent_colour, { cls: ADMIN_CLASSES, attr: F, error: errors.accent })}
            ${roomControl(c.room_style, { cls: ADMIN_CLASSES, attr: F })}
          </div>
          ${isNew
            ? '<p class="owner-quiet owner-quiet--gap">Save the company first, then add its logo here.</p>'
            : logoControl(logoUrl, { cls: ADMIN_CLASSES, attr: F, error: errors.logo })}
          <p class="owner-quiet owner-quiet--gap">The company’s members can also change the name, logo and colours on their “Your gallery” page.</p>
        </section>
        <section class="owner-card">
          <h2>What viewers can do</h2>
          <p class="owner-card__about">Switch a feature on or off for this company only. Other companies are not affected.</p>
          ${switches}
        </section>
        <section class="owner-card">
          <h2><label for="allow_own_website">On their own website</label></h2>
          <p class="owner-card__about">Lets this company show private views inside a page of its own website or Shopify store, so its links carry its own address.</p>
          <select class="owner-input owner-input--short" ${F} id="allow_own_website" name="allow_own_website" data-own-site>${options([['on', 'On'], ['off', 'Off']], c.allow_own_website ? 'on' : 'off')}</select>
          <div data-own-site-page ${c.allow_own_website ? '' : 'hidden'}>
            ${field({ name: 'website_page_url', label: 'The page on their website', value: c.website_page_url, error: errors.page, placeholder: 'https://', hint: 'Their members find the code to paste, and can set this address themselves, on their “Your gallery” page. Private views open in a frame on this website only.' })}
          </div>
        </section>
      </div>
      <div class="owner-col">
        <section class="owner-card">
          <h2><label for="works_source">Where their artworks come from</label></h2>
          <p class="owner-card__about">The place this gallery or artist already keeps their works.</p>
          <select class="owner-input" ${F} id="works_source" name="works_source" data-source>${options(SOURCES, src)}</select>
          <div data-for="artcms" ${src === 'artcms' ? '' : 'hidden'}>
            ${field({ name: 'external_id', label: 'This company’s ID in ArtCMS', value: c.external_id, hint: 'Waiting for the key.', error: errors.external_id })}
          </div>
          <div data-for="shopify" ${src === 'shopify' ? '' : 'hidden'}>
            ${field({ name: 'shop_address', label: 'Shop address', value: src === 'shopify' ? c.works_source_address : '', hint: 'The address of their Shopify store.' })}
          </div>
          <div data-for="website" ${src === 'website' ? '' : 'hidden'}>
            ${field({ name: 'website_address', label: 'Website address', value: src === 'website' ? c.works_source_address : '', hint: 'We would check what their site can share first.' })}
          </div>
        </section>
        <section class="owner-card">
          <h2>Members</h2>
          <p class="owner-card__about">Their phone number is the one viewers are given.</p>
          <div data-admins>${renderAdmins(c, admins)}</div>
        </section>
        <section class="owner-card">
          <h2><label for="state">State</label></h2>
          <p class="owner-card__about">While paused, their links stop opening and their members cannot sign in. Nothing is deleted.</p>
          <select class="owner-input" ${F} id="state" name="state" data-state>${options(STATES, c.state)}</select>
        </section>
      </div>
    </div>
    ${isNew ? '' : `<section class="owner-card owner-remove" data-remove>${renderRemove(c)}</section>`}`);
}

// ---------- Reading and checking what was typed ----------
const LINK = /^https:\/\/[^\s]+\.[^\s]+$/;

export function readCompany(get) {
  const text = (name) => String(get(name) ?? '').trim();
  const source = text('works_source');
  const wall = readColour('wall', get);
  const accent = readColour('accent', get);
  const values = {
    name: text('name').slice(0, 200),
    accent_colour: accent.value,
    feature_wall_colour: wall.value,
    room_style: readRoom(text('room_style')),
    privacy_notice_url: text('privacy_notice_url') || null,
    state: text('state'),
    works_source: source,
    works_source_address: (source === 'shopify' ? text('shop_address') : source === 'website' ? text('website_address') : '').slice(0, 500) || null,
    external_id: text('external_id').slice(0, 200) || null,
  };
  for (const [name] of SWITCHES) values[name] = text(name) === 'on';
  values.allow_own_website = text('allow_own_website') === 'on';
  const page = readPage(text('website_page_url'));
  values.website_page_url = page.value || null;
  const errors = {};
  if (!values.name) errors.name = 'Please enter the company name.';
  if (values.privacy_notice_url && !LINK.test(values.privacy_notice_url)) errors.privacy_notice_url = 'Please enter a full web address starting with https://';
  if (page.error) errors.page = page.error;
  if (wall.error) errors.wall = wall.error;
  if (accent.error) errors.accent = accent.error;
  if (!STATES.some(([k]) => k === values.state)) errors.state = 'Please choose a state.';
  if (!SOURCES.some(([k]) => k === values.works_source)) errors.works_source = 'Please choose where the artworks come from.';
  return { values, errors };
}

export function readAdmin(get) {
  const values = {
    name: String(get('name') ?? '').trim().slice(0, 200),
    email: String(get('email') ?? '').trim().toLowerCase(),
    phone: String(get('phone') ?? '').trim().slice(0, 40),
  };
  const errors = {};
  if (!values.name) errors.name = 'Please enter their name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Please enter their full email address.';
  if (values.phone && !/^\+?[0-9 ()-]{7,40}$/.test(values.phone)) errors.phone = 'Please enter a phone number, digits and spaces only.';
  return { values, errors };
}
