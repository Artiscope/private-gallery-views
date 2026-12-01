// Copies the font files we use from the installed packages into /public/fonts,
// so the site serves them itself and never calls Google at visit time.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';

const out = 'public/fonts';
mkdirSync(out, { recursive: true });

const files = [
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-400-normal.woff2'],
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-400-italic.woff2'],
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-500-normal.woff2'],
  ['@fontsource/mulish', 'mulish-latin-400-normal.woff2'],
  ['@fontsource/mulish', 'mulish-latin-600-normal.woff2'],
];

for (const [pkg, file] of files) {
  copyFileSync(`node_modules/${pkg}/files/${file}`, `${out}/${file}`);
}
for (const [pkg, name] of [['@fontsource/cormorant-garamond', 'cormorant-garamond'], ['@fontsource/mulish', 'mulish']]) {
  const lic = `node_modules/${pkg}/LICENSE`;
  if (existsSync(lic)) copyFileSync(lic, `${out}/${name}-LICENSE.txt`);
}
console.log('Fonts copied to', out);
