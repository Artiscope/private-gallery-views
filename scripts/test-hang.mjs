// Checks auto-hang with 4, 10 and 17 works: nothing overlaps, every gap is
// at least 80cm, the lead is centred on the feature wall.
import { readFileSync } from 'node:fs';
import { autoHang } from '../src/viewer/hang.js';

const data = JSON.parse(readFileSync('public/demo/viewing.json', 'utf8'));
const all = data.viewing_works.map((l) => ({ ...data.works.find((w) => w.id === l.work_id), isLead: l.is_lead }));
let failed = 0;
// 20 = the demo plus three repeats, to test the brief's upper end.
const twenty = [...all, ...all.slice(2, 5).map((w) => ({ ...w, id: `${w.id}-copy`, isLead: false }))];
for (const count of [4, 10, 17, 20]) {
  const works = twenty.slice(0, count);
  const { placements, roomsUsed } = autoHang(works);
  console.log(`\n${count} works, ${roomsUsed} room(s)`);
  const walls = {};
  for (const p of placements) (walls[p.wall] ??= []).push(p);
  for (const [wall, ps] of Object.entries(walls)) {
    const axis = ps[0].normal[0] !== 0 ? 2 : 0;
    const sorted = [...ps].sort((a, b) => a.centre[axis] - b.centre[axis]);
    const gaps = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(Math.abs(sorted[i].centre[axis] - sorted[i - 1].centre[axis]) - (sorted[i].width + sorted[i - 1].width) / 2);
    }
    const minGap = gaps.length ? Math.min(...gaps) : null;
    if (minGap !== null && minGap < 0.799) { failed++; console.log('  GAP TOO SMALL'); }
    console.log(`  ${wall.padEnd(11)} ${ps.map((p) => `#${works.indexOf(p.work) + 1}(${p.work.width_cm})`).join(' ')}${minGap !== null ? `   smallest gap ${minGap.toFixed(2)}m` : ''}`);
  }
  const lead = placements.find((p) => p.work.isLead);
  if (lead.wall !== 'feature' || Math.abs(lead.centre[0]) > 1e-6) { failed++; console.log('  LEAD NOT CENTRED'); }
}
process.exit(failed ? 1 : 0);
