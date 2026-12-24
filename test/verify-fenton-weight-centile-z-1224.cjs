// verify-fenton-weight-centile-z-1224.cjs: a weight under 36.5 weeks, and a weight
// on DOL 1, is read between the centile curves on the z scale (2026-12-24).
//
// Under 36.5 weeks the app has no L, M, S for weight: it holds the five centile
// rows of FENTON_WEIGHT (3rd, 10th, 50th, 90th, 97th) and reads a weight between
// two of them. Until this change it went in a straight line on the centile
// itself, so a weight halfway between the 10th and the 50th read "~30th". Weight
// at one age is close to normal, so halfway is z = -0.64, the 26th. Against
// Fenton's own calculator the old reading was up to 5 points off near the 25th
// and the 75th, and right only at the five curves.
//
//   §1  The rule, from the app's own rows and nothing else: a weight a fraction
//       f of the way from one curve to the next reads 100·Φ(z_lo + f·(z_hi − z_lo)).
//       Growth monitoring at three ages a sex, and DOL 1.
//   §2  The 40 weight points of test/fenton-official-1017.json (fentongrowth.ca,
//       API 2.1.3.0) that take this path: within ±2 points of the official
//       percentile. verify-fenton-official-1017.cjs keeps its ±5.
//
// NEGATIVE CONTROL: against the parent commit 85 of the 169 checks fail. §1
// fails 72 of its 128 (9 of 16 at each age: every f that is not 0, less three
// near the tails where the two readings round alike, ¾ of the way 3rd–10th and
// ¼ and ½ of the way 90th–97th; the old reading is up to 4 points from the
// rule). §2 fails 13 of its points, those near the 22nd–35th and the 69th–87th.
//
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fenton-official-1017.json'), 'utf8'));

let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

// Φ, the standard normal CDF (Abramowitz & Stegun 7.1.26, error < 1.5e-7).
const phi = (z) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
};
const officialPct = (p) => 100 * phi(p.z);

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
global.ResizeObserver = window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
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

const root = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); };
const probe = () => document.getElementById('probe');
// Unmount first: the chart keeps its Weight/Length/HC tab in state, and a
// fresh mount starts on Weight.
const chart = async (patient) => {
  await act(async () => { root.render(null); });
  await act(async () => { root.render(React.createElement(window.FentonChart, { patient, entries: [], currentDol: 15 })); });
  await flush();
};
const TAB = { weight: 'Weight', length: 'Length', hc: 'HC' };
const tab = async (measure) => {
  if (measure === 'weight') return;
  const b = [...probe().querySelectorAll('.seg button')].find(x => x.textContent.trim() === TAB[measure]);
  if (!b) throw new Error(`no "${TAB[measure]}" tab`);
  await act(async () => { b.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};
const readout = () => {
  const box = probe().querySelector('.fenton-trajectory');
  return box ? box.children[1].textContent.trim() : null;
};
const hint = () => {
  const box = probe().querySelector('.fenton-trajectory');
  return box ? box.children[2].textContent.trim() : null;
};

// ── Fixtures: shapes only, no real infant ─────────────────────────────────
const wk = (p) => Number(p.ga.split('+')[0]);
const dd = (p) => Number(p.ga.split('+')[1]);
const one = (p) => ({
  w: p.measure === 'weight' ? p.value : null,
  l: p.measure === 'length' ? p.value : null,
  hc: p.measure === 'hc' ? p.value : null,
});
// Measured on DOL 15 by an infant born two weeks earlier, so the point sits
// at exact PMA wk+dd (pma0 + (DOL − 1)/7): growth monitoring.
const atPma = (p) => {
  const m = one(p);
  return {
    sessionId: `O-${p.sex}-${p.ga}`, name: 'ทด', initials: 'ทด', sex: p.sex, bw: 900,
    ga: (wk(p) - 2) + dd(p) / 10,                 // WW.D shorthand: 28.4 = 28+4
    weights: m.w != null ? [{ dol: 15, w: m.w }] : [],
    lengths: m.l != null ? [{ dol: 15, v: m.l }] : [],
    hcs: m.hc != null ? [{ dol: 15, v: m.hc }] : [],
  };
};
// Measured on DOL 1 by an infant born at wk+dd: size at birth.
const born = (p) => {
  const m = one(p);
  return {
    sessionId: `O-${p.sex}-${p.ga}-b`, name: 'ทด', initials: 'ทด', sex: p.sex, bw: m.w || 900,
    ga: wk(p) + dd(p) / 10,
    weights: [{ dol: 1, w: m.w, l: m.l, hc: m.hc }], lengths: [], hcs: [],
  };
};

// The app's readout as a number, or the side of the range it names. Any
// ordinal suffix: the app printed "~51th" when this harness was written, and
// "~51st" since; verify-fenton-half-week-1017.cjs § 6 pins the suffix.
const parse = (s) => {
  if (s === '<3rd') return { below: 3 };
  if (s === '>97th') return { above: 97 };
  const m = /^~(\d+)(?:st|nd|rd|th)$/.exec(s || '');
  return m ? { at: Number(m[1]) } : null;
};
// App minus official, in centile points. "<3rd" against an official 1.4 is
// no gap; against an official 4.2 it is at least −1.2.
const gapOf = (app, off) => {
  if (!app) return null;
  if (app.below != null) return off < app.below ? 0 : app.below - off;
  if (app.above != null) return off > app.above ? 0 : app.above - off;
  return app.at - off;
};

const Z = [-1.88079, -1.28155, 0, 1.28155, 1.88079];   // 3rd, 10th, 50th, 90th, 97th
// The five centile weights at exact age t, as fenton.jsx reads them: the rows
// are completed weeks, placed at GA + 0.5, straight line between rows.
const rowsAt = (sex, t) => {
  const rows = window.NEOFEED_DATA.FENTON_WEIGHT[sex].map(r => [r[0] + 0.5, ...r.slice(1)]);
  const i = rows.findIndex((r, k) => rows[k + 1] && r[0] <= t && rows[k + 1][0] >= t);
  const lo = rows[i], hi = rows[i + 1], f = (t - lo[0]) / (hi[0] - lo[0]);
  return [1, 2, 3, 4, 5].map(k => lo[k] + f * (hi[k] - lo[k]));
};

(async () => {

  await section('§1 Between two curves the weight is read on the z scale', async () => {
    const BAND = ['3rd–10th', '10th–50th', '50th–90th', '90th–97th'];
    for (const sex of ['boys', 'girls']) for (const [ga, mode] of [['24+0', 'growth'], ['28+3', 'growth'], ['33+5', 'growth'], ['30+2', 'birth']]) {
      const p0 = { sex, ga, mode, measure: 'weight' };
      const vals = rowsAt(sex, wk(p0) + dd(p0) / 7);
      for (let i = 0; i < 4; i++) for (const f of [0, 0.25, 0.5, 0.75]) {
        const value = vals[i] + f * (vals[i + 1] - vals[i]);
        const want = 100 * phi(Z[i] + f * (Z[i + 1] - Z[i]));
        const p = { ...p0, value };
        await chart(mode === 'birth' ? born(p) : atPma(p));
        const s = readout(), app = parse(s);
        ok(`${sex} ${mode === 'birth' ? 'born ' : ''}${ga}, ${f} of the way ${BAND[i]} (${value.toFixed(1)} g): app ${s}, rule ${want.toFixed(1)}`,
           app != null && app.at != null && Math.abs(app.at - want) <= 0.51, { app: s, want: want.toFixed(2) });
      }
    }
  });

  await section('§2 fentongrowth.ca weight points on this path: within ±2 points', async () => {
    // From 36.5 weeks a growth-monitoring weight is read from L, M, S, not between curves.
    const P = FIXTURE.points.filter(p => p.measure === 'weight' && (p.mode === 'birth' || wk(p) + dd(p) / 7 < 36.5));
    ok(`40 points (${P.length})`, P.length === 40, P.length);
    for (const p of P) {
      await chart(p.mode === 'birth' ? born(p) : atPma(p));
      const s = readout(), off = officialPct(p), gap = gapOf(parse(s), off);
      ok(`${p.sex} ${p.mode === 'birth' ? 'born ' : ''}${p.ga} ${p.value} g: app ${s}, official ${off.toFixed(1)} (gap ${gap == null ? '—' : gap.toFixed(1)})`,
         gap != null && Math.abs(gap) <= 2, { app: s, official: off.toFixed(1) });
    }
  });

  await act(async () => { root.unmount(); });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
