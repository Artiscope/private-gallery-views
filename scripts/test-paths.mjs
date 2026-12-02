// Walks between every pair of works (and some odd floor spots) and checks
// no path crosses the bench or the living room furniture or leaves the walkable floor.
import { readFileSync } from 'node:fs';
import { autoHang } from '../src/viewer/hang.js';
import { planPath, standPoint, isWalkable } from '../src/viewer/navigation.js';

const data = JSON.parse(readFileSync('public/demo/viewing.json', 'utf8'));
const works = data.viewing_works.map((l) => ({ ...data.works.find((w) => w.id === l.work_id), isLead: l.is_lead }));
const { placements } = autoHang(works);
let failed = 0;
for (const [aspect, fov] of [[1.67, 40], [0.46, 72]]) {
  const cam = { fov, aspect };
  const insets = { top: 0.08, bottom: aspect > 1 ? 0.25 : 0.3 };
  const stands = placements.map((p) => standPoint(p, cam, insets));
  const spots = [[0, -0.8], ...stands.map((s) => [s.x, s.z])];
  for (const a of spots) for (const b of spots) {
    const pts = planPath(a, b);
    for (let i = 1; i < pts.length; i++) {
      for (let t = 0; t <= 1; t += 0.02) {
        const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
        const z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
        if (!isWalkable(x, z)) { failed++; if (failed < 6) console.log('off floor', a, b, [x.toFixed(2), z.toFixed(2)]); break; }
      }
    }
  }
  console.log(`screen ${aspect}: ${spots.length} places, every pair walked`);
}
console.log(failed ? `${failed} problem legs` : 'all paths stay on the floor and clear of the furniture');
process.exit(failed ? 1 : 0);
