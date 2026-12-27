// verify-fenton-to-50-1227.cjs — Pp, 2026-12-27: "เรื่อง fenton to who ลองทำถึง
// 50 wk". Fenton's growth-monitoring curves run to 50 weeks, and the app's
// rows stopped at 42. The rows from 42.5 to 50 in FENTON_WEIGHT_GROWTH_LMS,
// FENTON_LENGTH_GROWTH_LMS and FENTON_HC_GROWTH_LMS were solved from one more
// round of made-up values at Fenton's own calculator (fentongrowth.ca, API
// 2.1.3.0; test/fenton-official-1227.json), as the rows to 42 were.
//
//   §1  The fixture: what was sent (sex, language, data type, age and sizes,
//       nothing else) and what came back, both sexes, no row refused.
//   §2  The tables: weight every half week to 50, length and head every whole
//       week to 50, medians rising, L at 1 for length and head.
//   §3  The rows past 42 are the solver's answer on the fixture, and the
//       solver now scales a weight before it solves (in grams it stopped at
//       L = −6 with z up to 0.63 off; § 3 would catch that again).
//   §4  Every knot reads back the official z; every held-out point, which no
//       row was built from, reads it by straight line between rows.
//   §5  Where Fenton ends: at 50.0 its median is WHO's at 9.5 weeks of age, so
//       WHO at corrected age 10 weeks sits half a week of growth above it.
//   §6  On the chart: each held-out point between 42 and 50 weeks reads
//       Fenton's own centile, on Fenton alone.
//
// NEGATIVE CONTROL: on 9403f30 (the commit before) §2 to §6 go red: the tables
// end at 42, and a point past 42 is read on WHO.
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(76)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

// ── jsdom + the real modules ──────────────────────────────────────────────
const dom = new JSDOM('<!doctype html><html><body><div id="probe"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
  Event: window.Event, MouseEvent: window.MouseEvent,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
global.ResizeObserver = window.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe() { this.cb([{ contentRect: { width: 340 } }]); }   // the chart on a phone
  unobserve() {} disconnect() {}
};
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
global.ReactDOM = ReactDOM; window.ReactDOM = ReactDOM;

const load = (f) => vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: f, configFile: false, babelrc: false,
}).code);
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
['icons.jsx', 'fenton.jsx'].forEach(load);
const D = window.NEOFEED_DATA;
const FX = JSON.parse(fs.readFileSync(DIR + 'test/fenton-official-1227.json', 'utf8'));
const { solveKnot, normalKnot, solveTable, lmsAt, zOf } = require('../tools/fenton-lms-solve.cjs');

const root = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); };
const probe = () => document.getElementById('probe');
const chart = async (patient, props = {}) => {
  await act(async () => { root.render(null); });
  await act(async () => { root.render(React.createElement(window.FentonChart, { patient, entries: [], currentDol: 200, ...props })); });
  await flush();
};
const TAB = { weight: 'Weight', length: 'Length', hc: 'HC' };
const tab = async (measure) => {
  if (measure === 'weight') return;
  const b = [...probe().querySelectorAll('.seg button')].find(x => x.textContent.trim() === TAB[measure]);
  await act(async () => { b.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};
const trajectory = () => probe().querySelector('.fenton-trajectory');
const readout = () => trajectory()?.children[1].textContent.trim();
const readoutRef = () => trajectory()?.children[2].textContent.trim();
const svg = () => probe().querySelector('path[stroke="oklch(38.5% 0.047 170)"]').ownerSVGElement;   // the chart, not an icon
const xLabels = () => [...svg().querySelectorAll('text[text-anchor="middle"]')].map(t => t.textContent).filter(t => /^\d+$/.test(t)).map(Number);
const whoCurves = () => [...svg().querySelectorAll('.fenton-curve-who')];
const fentonCurves = () => [...svg().querySelectorAll('.fenton-curve')];
const join = () => svg().querySelector('.fenton-who-join');
const note = () => probe().querySelector('.fenton-who-note');
const line = () => (svg().querySelector('.fenton-infant-line')?.getAttribute('d').match(/[ML] \S+ \S+/g) || []);
const labelText = () => svg().querySelector('.fenton-mark-label')?.textContent;
// A tap on the i-th point of the infant's line. jsdom does no layout, so the
// rendered box is given here.
const tap = async (i) => {
  const s = svg(), [vx, vy, vw, vh] = s.getAttribute('viewBox').split(' ').map(Number), w = 340, h = 340 * vh / vw;
  const [x, y] = line()[i].split(' ').slice(1).map(Number);
  s.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
  s.setPointerCapture = s.releasePointerCapture = () => {};
  const at = { bubbles: true, clientX: (x - vx) / vw * w, clientY: (y - vy) / vh * h };
  for (const type of ['pointerdown', 'pointerup']) await act(async () => { s.dispatchEvent(new window.MouseEvent(type, at)); });
};
const pathPoints = (p) => (p.getAttribute('d').match(/-?\d+(\.\d+)?(e-?\d+)?/g) || []).map(Number);


const lmsZ = ([L, M, S], v) => Math.abs(L) < 1e-6 ? Math.log(v / M) / S : (Math.pow(v / M, L) - 1) / (L * S);
const lmsValue = ([L, M, S], z) => Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
const phi = (z) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
};
const ordinal = (k) => { const o = k % 10, t = k % 100; return `${k}${t >= 11 && t <= 13 ? 'th' : o === 1 ? 'st' : o === 2 ? 'nd' : o === 3 ? 'rd' : 'th'}`; };
const words = (z) => { const p = 100 * phi(z); return p < 3 ? '<3rd' : p >= 97 ? '>97th' : `~${ordinal(Math.round(p))}`; };
const TABLE = { weight: D.FENTON_WEIGHT_GROWTH_LMS, length: D.FENTON_LENGTH_GROWTH_LMS, head: D.FENTON_HC_GROWTH_LMS };
const WHO = { weight: D.WHO_WEIGHT_LMS, length: D.WHO_LENGTH_LMS, head: D.WHO_HC_LMS };
const asRows = (rows) => rows.map(r => ({ age: r[0], L: r[1], M: r[2], S: r[3] }));
const between = (rows, x) => { const i = Math.max(0, rows.findIndex(r => r[0] >= x) - 1), lo = rows[i], hi = rows[i + 1], f = (x - lo[0]) / (hi[0] - lo[0]); return [1, 2, 3].map(j => lo[j] + f * (hi[j] - lo[j])); };
const MEASURES = ['weight', 'length', 'head'], SEXES = ['boys', 'girls'];
const points = (sex, measure, use) => FX.points.filter(p => p.sex === sex && p.measure === measure && p.use === use);

// Made up, no real infant. Born at 30+0, so DOL d is PMA 30 + (d − 1)/7.
const dolAt = (pma) => Math.round((pma - 30) * 7) + 1;
const infant = (sex, measure, pma, v) => ({
  sessionId: 'T-F50', name: 'ทด', initials: 'ทด', sex, bw: 1300, ga: 30.0,
  weights: [{ dol: 1, w: 1300 }, ...(measure === 'weight' ? [{ dol: dolAt(pma), w: v }] : [])],
  lengths: measure === 'length' ? [{ dol: dolAt(pma), v }] : [],
  hcs: measure === 'head' ? [{ dol: dolAt(pma), v }] : [],
});

(async () => {
  await section('§1 The fixture: one round of made-up values at Fenton\'s calculator', async () => {
    ok('API version 2.1.3.0, the version the rows to 42 were solved from', FX.source.version === '2.1.3.0', FX.source.version);
    ok('approved by Pp for this round, and retrieved 2026-12-27', /Pp, in chat on 2026-12-27/.test(FX.source.approvedBy) && FX.source.retrieved === '2026-12-27', FX.source.retrieved);
    for (const [key, code] of [['girls-growth', 'F'], ['boys-growth', 'M']]) {
      const raw = FX.raw[key];
      ok(`${key}: the reply opens with sex, language and data type Growth, and nothing else about the infant`,
        raw.slice(0, 4).join('|') === `Sex: ${code}|Language: English|Data type: Growth|GA_weeks,Weight_g,W_Z,W_changeZ,W_%,Head_cm,H_Z,H_changeZ,H_%,Length_cm,L_Z,L_changeZ,L_%`, raw.slice(0, 4));
      const ages = raw.slice(4).map(l => Number(l.split(',')[0]));
      ok(`${key}: 60 rows, every age from 42.2857 to 50 weeks`, ages.length === 60 && ages.every(a => a >= 42.28 && a <= 50), [ages.length, Math.min(...ages), Math.max(...ages)]);
    }
    ok('no row was refused', FX.notReturned.length === 0, FX.notReturned);
    ok('264 points: per sex 48 weight, 24 length and 24 head at knots, and 12 held-out of each',
      FX.points.length === 264 && SEXES.every(s => points(s, 'weight', 'knot').length === 48 && points(s, 'length', 'knot').length === 24 && points(s, 'head', 'knot').length === 24
        && MEASURES.every(m => points(s, m, 'held-out').length === 12)), FX.points.length);
    // Each point is a cell of the reply, not a second copy that could drift from it (Vera, 2026-12-27).
    const COL = { weight: [1, 2, 4], head: [5, 6, 8], length: [9, 10, 12] };
    const cells = new Set();
    for (const sex of SEXES) for (const l of FX.raw[`${sex}-growth`].slice(4)) {
      const c = l.split(',');
      for (const [m, [v, z, pct]] of Object.entries(COL)) if (c[v] !== '') cells.add([sex, m, Number(c[0]).toFixed(4), Number(c[v]), Number(c[z]), Number(c[pct])].join('|'));
    }
    const stray = FX.points.filter(p => !cells.has([p.sex, p.measure, p.age.toFixed(4), p.value, p.z, p.pct].join('|')));
    ok('every point is a cell of the reply: same sex, age, value, z and centile, and the reply holds no other', stray.length === 0 && cells.size === FX.points.length, [stray.slice(0, 2), cells.size]);
    ok('no held-out point sits on a knot', FX.points.filter(p => p.use === 'held-out').every(p => Math.abs(p.age * 2 - Math.round(p.age * 2)) > 0.1), null);
  });

  await section('§2 The tables run to 50 weeks', async () => {
    for (const sex of SEXES) {
      const w = TABLE.weight[sex], l = TABLE.length[sex], h = TABLE.head[sex];
      ok(`weight ${sex}: a row every half week from 36.5 to 50.0`, w.length === 28 && w.every((r, i) => r[0] === 36.5 + 0.5 * i), w.map(r => r[0]));
      ok(`length ${sex}: a row every whole week from 24 to 50`, l.length === 27 && l.every((r, i) => r[0] === 24 + i), l.map(r => r[0]));
      ok(`head ${sex}: a row every whole week from 23 to 50`, h.length === 28 && h.every((r, i) => r[0] === 23 + i), h.map(r => r[0]));
      ok(`${sex}: every median rises from 42 to 50, every S is positive, and L is 1 for length and head`,
        [w, l, h].every(t => t.filter(r => r[0] >= 42).every((r, i, a) => r[3] > 0 && (i === 0 || r[2] > a[i - 1][2]))) && [l, h].every(t => t.every(r => r[1] === 1)), null);
    }
    ok('boys are heavier, longer and larger-headed than girls at every row past 42',
      MEASURES.every(m => TABLE[m].boys.filter(r => r[0] > 42).every((r, i) => r[2] > TABLE[m].girls.filter(g => g[0] > 42)[i][2])), null);
  });

  await section('§3 The rows past 42 are the solver\'s answer on the fixture', async () => {
    for (const measure of MEASURES) for (const sex of SEXES) {
      const want = solveTable(FX.points, sex, measure, measure === 'weight' ? solveKnot : normalKnot);
      const rows = TABLE[measure][sex].filter(r => r[0] > 42);
      const tolM = measure === 'weight' ? 0.06 : 0.0006;
      const drift = rows.map((r, i) => [r[0], Math.abs(r[1] - want[i]?.L), Math.abs(r[2] - want[i]?.M), Math.abs(r[3] - want[i]?.S)]).filter(x => !(x[1] <= 0.0006 && x[2] <= tolM && x[3] <= 0.000006));
      ok(`${measure} ${sex}: ${rows.length} rows, L, M and S as solved`, want.length === rows.length && drift.length === 0, drift.slice(0, 3));
    }
    const free = SEXES.flatMap(s => solveTable(FX.points, s, 'weight', solveKnot).map(r => r.L));
    ok('weight\'s L is solved, not stopped at the end of the search: every one between 0 and 0.25', free.every(L => L > 0 && L < 0.25), [Math.min(...free), Math.max(...free)]);
    const freeLH = ['length', 'head'].flatMap(m => SEXES.flatMap(s => solveTable(FX.points, s, m, solveKnot).map(r => r.L)));
    ok('length and head solved freely give L between 0.95 and 1.05, so L stays 1', freeLH.every(L => L > 0.95 && L < 1.05), [Math.min(...freeLH), Math.max(...freeLH)]);
  });

  await section('§4 The rows give back the official z', async () => {
    for (const measure of MEASURES) for (const sex of SEXES) {
      const rows = TABLE[measure][sex];
      let knot = 0, held = 0;
      for (const p of points(sex, measure, 'knot')) knot = Math.max(knot, Math.abs(lmsZ(rows.find(r => r[0] === p.age).slice(1), p.value) - p.z));
      for (const p of points(sex, measure, 'held-out')) held = Math.max(held, Math.abs(lmsZ(between(rows, p.age), p.value) - p.z));
      const tolHeld = measure === 'weight' ? 0.003 : 0.008;
      ok(`${measure} ${sex}: ${points(sex, measure, 'knot').length} knot points within 0.0015 z (worst ${knot.toFixed(4)}), 12 held-out within ${tolHeld} (worst ${held.toFixed(4)})`,
        knot <= 0.0015 && held <= tolHeld, [knot, held]);
    }
  });

  await section('§5 Where Fenton ends, against WHO', async () => {
    for (const measure of MEASURES) for (const sex of SEXES) {
      const f = TABLE[measure][sex].slice(-1)[0], who95 = between(WHO[measure][sex], 66.5), who10 = WHO[measure][sex].find(r => r[0] === 70).slice(1);
      const tol = measure === 'weight' ? 2 : 0.03;
      ok(`${measure} ${sex}: Fenton's median at 50.0 (${f[2]}) is WHO's at 9.5 weeks of age (${who95[1].toFixed(measure === 'weight' ? 0 : 2)})`, f[0] === 50 && Math.abs(f[2] - who95[1]) <= tol, [f[2], who95[1]]);
      const reads = 100 * phi(lmsZ(who10, f[2]));
      ok(`…and at corrected age 10 weeks WHO's median is above it: Fenton's 50th reads WHO's ${reads.toFixed(1)}th, between the 43rd and the 46th`, who10[1] > f[2] && reads > 43 && reads < 46, reads);
    }
    const gap = SEXES.flatMap(s => [-1.88079, 0, 1.88079].map(z => lmsValue(WHO.weight[s].find(r => r[0] === 70).slice(1), z) - lmsValue(TABLE.weight[s].slice(-1)[0].slice(1), z)));
    ok('weight: WHO\'s 3rd, 50th and 97th at 10 weeks are 75 to 118 g above Fenton\'s at 50.0', gap.every(g => Math.round(g) >= 75 && Math.round(g) <= 118), gap.map(g => Math.round(g)));
  });

  await section('§6 On the chart, 42 to 50 weeks is read on Fenton', async () => {
    const TABNAME = { weight: 'weight', length: 'length', head: 'hc' };
    for (const measure of MEASURES) for (const sex of SEXES) {
      const bad = [];
      for (const p of points(sex, measure, 'held-out')) {
        await chart(infant(sex, measure, p.age, p.value));
        await tab(TABNAME[measure]);
        const want = [words(p.z - 0.01), words(p.z), words(p.z + 0.01)];
        if (!want.includes(readout()) || readoutRef() !== 'percentile band' || whoCurves().length !== 0 || fentonCurves().length !== 5)
          bad.push(`${p.ga}: ${p.value} read ${readout()} (${readoutRef()}), official z ${p.z} = ${words(p.z)}`);
      }
      ok(`${measure} ${sex}: 12 held-out points read Fenton's centile, with five Fenton curves and no WHO`, bad.length === 0, bad.slice(0, 4));
    }
    // The curve itself: its 50th passes through M at each row the axis reaches.
    await chart(infant('girls', 'weight', 50, 5273));
    const p50 = pathPoints(fentonCurves()[2]), dot = line().slice(-1)[0].match(/[\d.]+/g).map(Number);
    ok('girl at 50+0 on the median (5273 g): the 50th ends on her point, at the 50-week edge, and she reads ~50th',
      Math.abs(p50[p50.length - 2] - dot[0]) < 0.01 && Math.abs(p50[p50.length - 1] - dot[1]) < 0.3 && xLabels().slice(-1)[0] === 50 && readout() === '~50th', [p50.slice(-2), dot, readout()]);
  });

  console.log(`\nFENTON TO 50 WEEKS 2026-12-27: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed, ${fail} failed)`);
  process.exit(fail === 0 ? 0 : 1);
})();
