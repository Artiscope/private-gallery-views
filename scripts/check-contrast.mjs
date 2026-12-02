// Checks every text-on-background pairing we use reaches 4.5 to 1.
import { colours as c } from '../src/theme.js';

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const pairs = [
  ['text', 'panel'], ['quiet', 'panel'], ['brass', 'panel'],
  ['text', 'featureWall'], ['quiet', 'featureWall'], ['brass', 'featureWall'],
  ['panel', 'brass'], ['panel', 'plaster'],
  // Staff pages
  ['ink', 'paper'], ['inkQuiet', 'paper'], ['inkQuiet', 'card'], ['inkQuiet', 'cardLow'],
  ['inkBrass', 'paper'], ['inkBrass', 'card'], ['plaster', 'featureWall'], ['featureWall', 'card'],
];
let failed = 0;
for (const [fg, bg] of pairs) {
  const r = ratio(c[fg], c[bg]);
  const ok = r >= 4.5;
  if (!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${fg} on ${bg}: ${r.toFixed(2)} to 1`);
}
process.exit(failed ? 1 : 0);
