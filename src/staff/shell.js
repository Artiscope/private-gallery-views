// The frame around every staff page: gallery name, the three places a
// salesperson goes, and signing out. Words only.
import { esc } from '../visit/html.js';

export function shell(me, current, body) {
  const nav = [
    ['/staff/viewings', 'My viewings', 'viewings'],
    ['/staff/new', 'Create a private view', 'new'],
    ['/staff/works', 'Works library', 'works'],
    ['/staff/gallery', 'Your gallery', 'gallery'],
    ['/staff/account', 'Your account', 'account'],
  ];
  return `
  <div class="staff night">
    <header class="staff-top">
      ${me.logoUrl
        ? `<a class="staff-logo" href="/staff/viewings" data-link><img src="${esc(me.logoUrl)}" alt="${esc(me.gallery.name)}, My viewings"></a>`
        : `<a class="gallery-name" href="/staff/viewings" data-link>${esc(me.gallery.name)}</a>`}
      <nav class="staff-nav" aria-label="Member pages">
        ${nav.map(([href, label, key]) => `<a class="staff-nav__link" href="${href}" data-link ${key === current ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        <button class="staff-nav__link" type="button" data-staff-act="sign-out">Sign out</button>
      </nav>
    </header>
    <main class="staff-main">${body}</main>
  </div>`;
}

export const formatDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const FRAME_COLOURS = [
  ['#16110f', 'Black'], ['#2b1d14', 'Dark oak'], ['#b4895c', 'Natural oak'],
  ['#f2efe9', 'White'], ['#b8955a', 'Gilt'],
];
export const frameName = (hex) => FRAME_COLOURS.find(([h]) => h === hex)?.[1] ?? 'Custom';
