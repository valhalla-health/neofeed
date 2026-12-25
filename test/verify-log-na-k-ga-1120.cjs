// The Log tab's Na and K trend bands read GA, as the Calculator's tiles do
// (Pp, 2026-11-20, Q23: the Jochum Table 3 term row from PMA 37 weeks at
// more than 1,500 g; with no GA, 2,500 g).
//
// log.jsx's pickTarget passes patient.ga into TPN_TARGETS.na/k. Vera on PR
// #296: nothing called pickTarget, so a dropped argument would put a 34-week
// infant born at 2,600 g on the term band (2–3) on the trend graph with no
// test failing. This harness runs the real pickTarget on synthetic rows.
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');

const DIR = path.join(__dirname, '..') + '/';
let pass = 0, fail = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${name.padEnd(70)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  yes ? pass++ : fail++;
}

global.window = {};
global.React = { createElement() {}, useState() {}, useMemo() {}, useEffect() {}, useRef() {}, Fragment: 'f' };
window.React = global.React;
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + 'log.jsx', 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: 'log.jsx', configFile: false, babelrc: false,
}).code);

// A TPN row (no feed, so the parenteral bands) on DOL 10 at the weight given.
const row = (dol, weight) => ({ dol, weight, enVolPerKg: 0, calcInput: {} });

console.log('\n── the Log tab picks the Na and K bands by PMA (Q23) ──');
eq('GA 34+0, born 2,600 g, DOL 10: Na on the preterm row 3–5', pickTarget('na', row(10, 2600), { bw: 2600, ga: 34 }), [3, 5]);
eq('…and K 1–3', pickTarget('k', row(10, 2600), { bw: 2600, ga: 34 }), [1, 3]);
eq('GA 38+0, 3 kg, DOL 10: Na on the term row 2–3', pickTarget('na', row(10, 3000), { bw: 3000, ga: 38 }), [2, 3]);
eq('…and K 1.5–3', pickTarget('k', row(10, 3000), { bw: 3000, ga: 38 }), [1.5, 3]);
eq('GA 28+0, 1,600 g, DOL 64 (PMA 37+0): Na on the term row 2–3', pickTarget('na', row(64, 1600), { bw: 1000, ga: 28 }), [2, 3]);
// Ca and P take the same row since 2026-12-25 (Pp).
eq('GA 34+0, born 2,600 g, DOL 10: Ca on the preterm row 64–140', pickTarget('ca', row(10, 2600), { bw: 2600, ga: 34 }), [64, 140]);
eq('…and P 50–108', pickTarget('p', row(10, 2600), { bw: 2600, ga: 34 }), [50, 108]);
eq('GA 38+0, 3 kg, DOL 10: Ca on the term row 30–60', pickTarget('ca', row(10, 3000), { bw: 3000, ga: 38 }), [30, 60]);
eq('…and P 20–40', pickTarget('p', row(10, 3000), { bw: 3000, ga: 38 }), [20, 40]);
// GIR's band by day and birth status, and term protein on the PN targets (Pp, 2026-12-25, Q36, Q37).
eq('GA 30, 1,200 g, DOL 1: GIR 3.5–5.5 (early acute, Q40)', pickTarget('gir', row(1, 1200), { bw: 1200, ga: 30 }), [3.5, 5.5]);
eq('…and DOL 2: 8–10', pickTarget('gir', row(2, 1200), { bw: 1200, ga: 30 }), [8, 10]);
eq('GA 38, 3 kg, DOL 1: GIR 3–5 (early acute, Q40)', pickTarget('gir', row(1, 3000), { bw: 3000, ga: 38 }), [3, 5]);
eq('…and DOL 2: 5–10', pickTarget('gir', row(2, 3000), { bw: 3000, ga: 38 }), [5, 10]);
eq('GA 38, 3 kg, DOL 10: protein 1.5–3.5', pickTarget('pro', row(10, 3000), { bw: 3000, ga: 38 }), [1.5, 3.5]);
eq('GA 38, 3 kg, DOL 1: protein 0–1 (early acute, Q40)', pickTarget('pro', row(1, 3000), { bw: 3000, ga: 38 }), [0, 1]);
eq('GA 30, 1,200 g, DOL 1: protein 1–2', pickTarget('pro', row(1, 1200), { bw: 1200, ga: 30 }), [1, 2]);
for (const [dol, band] of [[1, [15, 40]], [2, [15, 40]], [3, [45, 70]], [7, [45, 70]], [8, [75, 85]]])
  eq(`GA 38, 3 kg, DOL ${dol}: energy ${band.join('–')}, the term row (Q40)`, pickTarget('kcal', row(dol, 3000), { bw: 3000, ga: 38 }), band);
for (const [dol, band] of [[2, [40, 55]], [3, [70, 100]], [8, [90, 120]]])
  eq(`GA 34, born 2,600 g, DOL ${dol}: energy ${band.join('–')}, the preterm row`, pickTarget('kcal', row(dol, 2600), { bw: 2600, ga: 34 }), band);
eq('GA 34, born 2,600 g, DOL 10: protein 2.5–3.5', pickTarget('pro', row(10, 2600), { bw: 2600, ga: 34 }), [2.5, 3.5]);
eq('GA 28+0, 1,600 g, DOL 64 (PMA 37+0): Ca stays on the preterm row, by GA at birth (Q34)', pickTarget('ca', row(64, 1600), { bw: 1000, ga: 28 }), [64, 140]);
eq('…and P 50–108', pickTarget('p', row(64, 1600), { bw: 1000, ga: 28 }), [50, 108]);
eq('no GA, 3 kg, DOL 10: the 2,500 g fallback, Na 2–3', pickTarget('na', row(10, 3000), { bw: 3000 }), [2, 3]);

console.log('\n── the Log tab picks the joined fluid band, Fanaroff and Thai CPG (Q39) ──');
eq('GA 34+0, 2,600 g, DOL 1: > 1,500 g, 60–80', pickTarget('fluid', row(1, 2600), { bw: 2600, ga: 34 }), [60, 80]);
eq('GA 38+0, 2,600 g, DOL 1: the term row, 40–80', pickTarget('fluid', row(1, 2600), { bw: 2600, ga: 38 }), [40, 80]);
eq('GA 29, 1,200 g, DOL 5: 80–180', pickTarget('fluid', row(5, 1200), { bw: 1200, ga: 29 }), [80, 180]);
eq('600 g, DOL 1: 100–200 with the CPG 80–100', pickTarget('fluid', row(1, 600), { bw: 600, ga: 24 }), [80, 200]);

console.log('\n── the latest figure: energy never red above its band, GIR red only past 12 (Q36, Q38) ──');
for (const [k, y, band, want] of [
  ['kcal', 160, [90, 120], 'warn'], ['kcal', 200, [115, 140], 'warn'], ['kcal', 120, [90, 120], 'ok'],
  ['kcal', 50, [90, 120], 'crit'], ['kcal', 80, [90, 120], 'warn'],
  ['gir', 5, [8, 10], 'warn'], ['gir', 2, [8, 10], 'warn'], ['gir', 7, [2.5, 5], 'warn'], ['gir', 12, [2.5, 5], 'warn'], ['gir', 12.5, [8, 10], 'crit'], ['gir', 9, [8, 10], 'ok'],
  ['pro', 5, [2.5, 3.5], 'crit'], ['fluid', 160, [80, 120], 'crit'],
  ['pro', 1.5, [0, 1], 'warn'], ['pro', 3, [1, 2], 'warn'], ['pro', 4.6, [0, 1], 'crit'], ['pro', 4.5, [2.5, 3.5], 'warn'], ['pro', 5.1, [3.5, 4], 'warn'],
]) eq(`${k} ${y} on ${band.join('–')}`, trendStatus(k, y, band), want);

console.log(`\n${fail === 0 ? 'LOG NA K GA 1120: ALL PASS' : `LOG NA K GA 1120: ${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
