// Makes the 17 placeholder artworks for the demo viewing, plus viewing.json.
// The pictures are flat abstract colour compositions drawn here from simple
// shapes. They are not based on any real artist's work.
//
// Each work gets: thumb (600px), large (2000px) and, for works whose
// imagined original would be that big (longest side 120cm or more),
// detail (4000px). Sizes are measured along the longest side.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'public/demo/works';
mkdirSync(OUT, { recursive: true });

const P = {
  navy: '#27496b', ink: '#2c3e66', cream: '#efe4d0', sand: '#e6d2ad',
  ochre: '#d6ad5e', terracotta: '#b85c3c', rust: '#c8734a', sage: '#7f9670',
  moss: '#9aa883', forest: '#1d2b26', teal: '#1f4d5c', rose: '#c9a29a',
  charcoal: '#3a312c', plum: '#5a3346',
};

// Each composition draws into a 1000 x (1000 * h / w) box.
const compositions = {
  bandsDisc: (W, H, c) => `
    <rect width="${W}" height="${H * 0.25}" fill="${c[0]}"/>
    <rect y="${H * 0.25}" width="${W}" height="${H * 0.45}" fill="${c[1]}"/>
    <rect y="${H * 0.7}" width="${W}" height="${H * 0.3}" fill="${c[2]}"/>
    <circle cx="${W * 0.28}" cy="${H * 0.46}" r="${H * 0.17}" fill="${c[3]}"/>`,
  sunHorizon: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[1]}"/>
    <rect width="${W}" height="${H * 0.36}" fill="${c[0]}"/>
    <circle cx="${W * 0.65}" cy="${H * 0.36}" r="${W * 0.17}" fill="${c[4]}"/>
    <path d="M0 ${H * 0.66} Q ${W * 0.5} ${H * 0.48} ${W} ${H * 0.6} L ${W} ${H} L 0 ${H} Z" fill="${c[2]}"/>
    <path d="M${W * 0.11} ${H} L ${W * 0.11} ${H * 0.6} Q ${W * 0.22} ${H * 0.52} ${W * 0.35} ${H * 0.66} L ${W * 0.35} ${H} Z" fill="${c[3]}"/>`,
  diagonal: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <path d="M0 ${H} L ${W} 0 L ${W} ${H} Z" fill="${c[1]}"/>`,
  verticalBands: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <rect x="${W * 0.3}" width="${W * 0.22}" height="${H}" fill="${c[1]}"/>
    <rect x="${W * 0.52}" width="${W * 0.08}" height="${H}" fill="${c[2]}"/>
    <rect x="${W * 0.78}" width="${W * 0.22}" height="${H}" fill="${c[3]}"/>`,
  arch: (W, H, c) => {
    const aw = W * 0.4, ax = (W - aw) / 2, top = H * 0.22;
    return `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <rect y="${H * 0.78}" width="${W}" height="${H * 0.22}" fill="${c[2]}"/>
    <path d="M${ax} ${H * 0.78} L ${ax} ${top + aw / 2} A ${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${top + aw / 2} L ${ax + aw} ${H * 0.78} Z" fill="${c[1]}"/>
    <circle cx="${W * 0.82}" cy="${H * 0.2}" r="${W * 0.06}" fill="${c[3]}"/>`;
  },
  quarters: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <path d="M0 0 L ${W / 2} 0 A ${W / 2} ${W / 2} 0 0 1 0 ${W / 2} Z" fill="${c[1]}"/>
    <path d="M${W} ${H} L ${W / 2} ${H} A ${W / 2} ${W / 2} 0 0 1 ${W} ${H - W / 2} Z" fill="${c[2]}"/>
    <circle cx="${W * 0.5}" cy="${H * 0.5}" r="${W * 0.09}" fill="${c[3]}"/>`,
  blocks: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <rect x="${W * 0.08}" y="${H * 0.1}" width="${W * 0.5}" height="${H * 0.42}" fill="${c[1]}"/>
    <rect x="${W * 0.42}" y="${H * 0.4}" width="${W * 0.48}" height="${H * 0.5}" fill="${c[2]}"/>
    <rect x="${W * 0.18}" y="${H * 0.62}" width="${W * 0.16}" height="${H * 0.16}" fill="${c[3]}"/>`,
  horizon: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <rect y="${H * 0.58}" width="${W}" height="${H * 0.42}" fill="${c[1]}"/>
    <rect y="${H * 0.55}" width="${W}" height="${H * 0.03}" fill="${c[2]}"/>`,
  disc: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <circle cx="${W / 2}" cy="${H * 0.45}" r="${W * 0.3}" fill="${c[1]}"/>
    <rect y="${H * 0.82}" width="${W}" height="${H * 0.18}" fill="${c[2]}"/>`,
  nested: (W, H, c) => `
    <rect width="${W}" height="${H}" fill="${c[0]}"/>
    <rect x="${W * 0.12}" y="${H * 0.12}" width="${W * 0.76}" height="${H * 0.76}" fill="${c[1]}"/>
    <rect x="${W * 0.27}" y="${H * 0.27}" width="${W * 0.46}" height="${H * 0.46}" fill="${c[2]}"/>
    <rect x="${W * 0.42}" y="${H * 0.42}" width="${W * 0.16}" height="${H * 0.16}" fill="${c[3]}"/>`,
  stripes: (W, H, c) => [0, 1, 2, 3, 4].map((i) =>
    `<rect y="${(H / 5) * i}" width="${W}" height="${H / 5 + 1}" fill="${c[i % c.length]}"/>`).join(''),
};

// Order here is the tour order. The first is the lead work.
const works = [
  ['bandsDisc', 180, 120, [P.rust, P.cream, P.ink, P.charcoal], '#16110f'],
  ['sunHorizon', 120, 135, [P.navy, P.sand, P.terracotta, P.forest, P.cream], '#16110f'],
  ['diagonal', 60, 80, [P.sand, P.sage], '#2b1d14'],
  ['diagonal', 40, 50, [P.cream, P.forest], '#16110f'],
  ['verticalBands', 100, 140, [P.cream, P.teal, P.ochre, P.terracotta], null],
  ['arch', 150, 100, [P.rose, P.plum, P.charcoal, P.ochre], '#2b1d14'],
  ['quarters', 80, 80, [P.cream, P.terracotta, P.navy, P.ochre], '#16110f'],
  ['blocks', 50, 70, [P.sand, P.sage, P.rust, P.forest], '#2b1d14'],
  ['stripes', 140, 180, [P.teal, P.ochre, P.cream, P.terracotta, P.ink], null],
  ['horizon', 70, 50, [P.rose, P.forest, P.ochre], '#16110f'],
  ['arch', 90, 120, [P.sage, P.cream, P.forest, P.rust], '#2b1d14'],
  ['disc', 45, 60, [P.ink, P.ochre, P.charcoal], '#16110f'],
  ['blocks', 160, 110, [P.cream, P.navy, P.terracotta, P.ochre], null],
  ['nested', 110, 110, [P.forest, P.sage, P.sand, P.rust], '#2b1d14'],
  ['stripes', 60, 40, [P.rust, P.sand, P.teal, P.cream, P.ochre], '#16110f'],
  ['diagonal', 75, 100, [P.navy, P.rose], '#2b1d14'],
  ['sunHorizon', 130, 90, [P.teal, P.cream, P.ochre, P.charcoal, P.rose], '#16110f'],
];

const svgFor = (kind, w, h, colours) => {
  const W = 1000, H = Math.round((1000 * h) / w);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${compositions[kind](W, H, colours)}</svg>`);
};

const sizeFor = (w, h, longest) => (w >= h
  ? { width: longest, height: Math.round((longest * h) / w) }
  : { width: Math.round((longest * w) / h), height: longest });

const records = [];
for (const [i, [kind, w, h, colours, frame]] of works.entries()) {
  const id = `work-${String(i + 1).padStart(2, '0')}`;
  const svg = svgFor(kind, w, h, colours);
  const images = {};
  const versions = [['thumb', 600], ['large', 2000]];
  if (Math.max(w, h) >= 120) versions.push(['detail', 4000]);
  for (const [name, px] of versions) {
    const { width, height } = sizeFor(w, h, px);
    const file = `${id}-${name}.jpg`;
    await sharp(svg, { density: Math.ceil((72 * px) / 1000) })
      .resize(width, height, { fit: 'fill' })
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(`${OUT}/${file}`);
    images[name] = `/demo/works/${file}`;
  }
  records.push({
    id,
    gallery_id: 'gallery-demo',
    title: `[Artwork title ${i + 1}]`,
    artist: '[Artist name]',
    year: '[Year]',
    medium: '[Medium]',
    width_cm: w,
    height_cm: h,
    framed: Boolean(frame),
    frame_colour: frame,
    price: '[Price]',
    url: null,
    images,
    source: 'manual',
    external_id: null,
    archived: false,
  });
  console.log('made', id, `${w} x ${h} cm`, Object.keys(images).join(', '));
}

const viewing = {
  gallery: {
    id: 'gallery-demo',
    name: '[Gallery name]',
    logo: null,
    accent_colour: '#c9a35c',
    feature_wall_colour: '#3a1f2b',
    privacy_notice_url: '[PRIVACY NOTICE URL]',
  },
  staff: {
    id: 'staff-demo',
    gallery_id: 'gallery-demo',
    name: '[Salesperson name]',
    email: '[salesperson email]',
    phone: '[salesperson phone]',
    whatsapp: '[salesperson WhatsApp number]',
  },
  viewing: {
    id: 'viewing-demo',
    gallery_id: 'gallery-demo',
    staff_id: 'staff-demo',
    token: 'demo',
    collector_name: '[Collector name]',
    exhibition_title: '[Exhibition title]', // optional, may be null
    note: '[Optional personal note from the salesperson]',
    show_prices: true,
    ends_at: '2026-12-31T23:59:00Z',
    closed_at: null,
    created_at: '2026-12-01T09:00:00Z',
  },
  works: records,
  viewing_works: records.map((r, i) => ({
    viewing_id: 'viewing-demo', work_id: r.id, position: i + 1, is_lead: i === 0,
  })),
};
writeFileSync('public/demo/viewing.json', `${JSON.stringify(viewing, null, 2)}\n`);
console.log('wrote public/demo/viewing.json');
