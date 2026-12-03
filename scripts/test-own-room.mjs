// Checks the sums behind "See it in your own room": npm test runs it.
import { fitInside, readLength, photoWidthCm, artBox, clampCentre, stepEye } from '../src/visit/own-room-fit.js';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const near = (a, b, t = 1e-6) => Math.abs(a - b) < t;
let f = fitInside(1000, 600, 4000, 3000); ok('a landscape photo fits by height', f.w === 800 && f.h === 600, JSON.stringify(f));
f = fitInside(400, 700, 3000, 4000); ok('a portrait photo fits by width', f.w === 400 && f.h === 533, JSON.stringify(f));
ok('an empty area gives nothing', fitInside(0, 0, 100, 100).w === 0);
ok('200 cm reads as 200', readLength('200').cm === 200);
ok('a comma decimal is read', readLength('78,5').cm === 78.5);
ok('inches become centimetres', near(readLength('80', 'in').cm, 203.2));
ok('an empty box asks for the width', !!readLength('').error);
ok('letters are refused', !!readLength('two metres').error);
ok('a negative number is refused', !!readLength('-20').error);
ok('too small is refused', !!readLength('2').error);
ok('too large is refused', !!readLength('5000').error);
// A sofa 200 cm wide drawn across half of a 4000 px photo: the photo covers 400 cm.
let w = photoWidthCm({ ax: 0.25, ay: 0.6, bx: 0.75, by: 0.6 }, 4000, 3000, 200); ok('half the photo at 200 cm means 400 cm across', near(w, 400), w);
// A sloping line: 3-4-5 triangle. dx = 0.3*4000 = 1200, dy = 0.3*3000... use 1200 and 1600 -> 2000 px.
w = photoWidthCm({ ax: 0.1, ay: 0.1, bx: 0.4, by: 0.1 + 1600 / 3000 }, 4000, 3000, 250); ok('a sloping line is measured along its length', near(w, 500), w);
ok('ends too close together cannot be used', photoWidthCm({ ax: 0.5, ay: 0.5, bx: 0.51, by: 0.5 }, 4000, 3000, 200) === null);
// A 120 x 90 cm work on a photo 400 cm across (4000 x 3000 px): 30% wide, and 900 px of 3000 = 30% high.
let b = artBox({ width_cm: 120, height_cm: 90 }, 4000, 3000, 400); ok('real size: 120 cm is 30% of 400 cm', near(b.w, 0.3) && near(b.h, 0.3), JSON.stringify(b));
// The same work on a portrait photo 3000 x 4000 px, 300 cm across: 40% wide (1200 px), 900 px high of 4000 = 22.5%.
b = artBox({ width_cm: 120, height_cm: 90 }, 3000, 4000, 300); ok('real size on a portrait photo keeps the shape', near(b.w, 0.4) && near(b.h, 0.225), JSON.stringify(b));
// On screen the shape must stay 4:3 whatever the photo: (b.w*W)/(b.h*H) = 4/3
ok('the work keeps its proportions', near((b.w * 3000) / (b.h * 4000), 120 / 90));
b = artBox({ width_cm: 50, height_cm: 50 }, 4000, 3000, null, 0.3); ok('by eye uses the chosen share of the width', near(b.w, 0.3) && near(b.h, 0.4), JSON.stringify(b));
let c = clampCentre({ x: 1.4, y: -0.2 }); ok('the work cannot be dragged off the photo', c.x === 1 && c.y === 0);
ok('larger and smaller stay within limits', stepEye(0.89, 1) === 0.9 && stepEye(0.061, -1) === 0.06 && stepEye(0.3, 1) > 0.3);
console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
