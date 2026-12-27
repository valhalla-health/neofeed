// verify-fenton-half-week-1017.cjs — the Fenton 2025 rows drawn at exact age
// (2026-10-17 provenance audit; CHANGELOG.md 2026-10-17).
//
// FENTON_WEIGHT/LENGTH/HC hold COMPLETED weeks: the row for 25 is infants of
// 25+0 to 25+6, mean age 25.5. The official chart draws each row half a week
// later, at GA + 0.5 (Fenton 2025 Methods, PMC12391854, doi
// 10.1111/ppe.70035). The app plots the infant at exact PMA but drew row GA at
// x = GA and read the percentile there, so every curve sat half a week early:
// 33–144 g too heavy at 23–36 wk, and an infant on the official 10th read
// about the 5th.
//
//   §1  An infant on the official p10 / p50 / p90 at an exact PMA reads about
//       the 10th / 50th / 90th. The weights are the official chart at exact
//       GA.0, digitised from ucalgary.ca's 2025_English_Boys/Girls.pdf in the
//       audit (audit_growth.md § 1d, "chart at exact GA.0"), so they are
//       independent of data.js. Tolerance: the digitiser's ±10–15 g error bar
//       plus linear interpolation between weekly rows, which is ±2 points at
//       p10, ±3 at p50 and ±4 at p90 (the bands are 6, 6 and 4 g per point).
//   §2  The weight curve: row GA is drawn at GA + 0.5. It starts at 22.5,
//       where the first row sits (nothing is extrapolated), and ends at the
//       42-week axis edge, on the growth-monitoring median there (from 36.5
//       wk weight follows FENTON_WEIGHT_GROWTH_LMS; verify-fenton-monitor-1019).
//   §3  The edges. Before PMA 22+4 there is no reference to read against, so
//       the readout says so instead of extrapolating; a measurement exactly at
//       42+0 is still read.
//   §4  Length and HC (rewritten 2026-11-16): both tabs draw Fenton's own
//       curve from FENTON_LENGTH_GROWTH_LMS / FENTON_HC_GROWTH_LMS at exact
//       ages, starting at 24.0 and 23.0 weeks, and the not-verified note is
//       gone from every tab (test/verify-fenton-length-hc-1116.cjs).
//   §5  A measurement on DOL 1 is read at exact GA, as Fenton's own Birth size
//       evaluation does (fentongrowth.ca; Pp, 2026-10-17). Under 36.5 weeks
//       that is the same reading as any other day, which is what this section
//       checks; from 36.5 weeks a later weight reads the growth-monitoring
//       curve and DOL 1 keeps the size-at-birth rows (verify-fenton-monitor-
//       1019.cjs § 4). An earlier commit read DOL 1 by completed week, which
//       test/verify-fenton-official-1017.cjs found up to 21 points off.
//   §6  The readout's English ordinal: ~3rd, ~11th–~13th, ~21st, ~22nd,
//       ~23rd, ~51st, ~62nd, ~93rd, and "<3rd" / ">97th" at the tails. It
//       used to append "th" to every centile ("~51th", "~3th").
//
// ── NEGATIVE CONTROL ───────────────────────────────────────────────────────
// Run against the commit before the change; every section must go red:
//   d=$(mktemp -d)
//   git archive --format=tar 55d893d | tar -x -C "$d"
//   cp test/verify-fenton-half-week-1017.cjs "$d/test/"
//   cp -r node_modules "$d/node_modules"
//   ( cd "$d" && TZ=Asia/Bangkok node test/verify-fenton-half-week-1017.cjs )
// Expected there: 52 FAILED (13 passed), 41 of them in §1–§5.
// §1 reads the official p10 / p50 / p90 as about the 5th / 33rd–42nd / 70th–81st, §2 finds the 50th starting
// at 22.0 and passing through row GA at GA.0, §3 finds 22+2 read as ~18th,
// §4 (as it was until 2026-11-16) found no note on Length or HC, and §5 finds 740 g at 26+0 read as ~8th
// (row 26 at x = 26.0) and 22+2 read as a number. Of the 12 that pass, 8 are
// controls (the point is still plotted, Weight has no note, the curve stays
// inside the 42-week edge, the tab guard) and 4 are §5's same-reading checks,
// which hold on any placement as long as DOL 1 is read like any other day
// (all of them under 36.5 weeks).
// Against ea0abe0, which read DOL 1 by completed week, §5 fails 7 of its 8.
// §6 fails 11 of 12 there (its weights sit on the curves at GA + 0.5, so the
// old placement reads them 5–16 points low) and 7 of 12 on 92c2fcf, the
// commit before the ordinal fix: "~3th", "~21th", "~51th". The 5 that pass on
// 92c2fcf are 11th–13th and the two tails, whose wording did not change.
//
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${yes ? '' : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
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
// FentonChart observes its container; jsdom has no ResizeObserver, so the
// chart keeps its 760-wide design scale and every coordinate below is in it.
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
const D = window.NEOFEED_DATA;

const root = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); };
const probe = () => document.getElementById('probe');
const chart = async (patient) => {
  await act(async () => { root.render(React.createElement(window.FentonChart, { patient, entries: [], currentDol: 15 })); });
  await flush();
};
const tab = async (label) => {
  const b = [...probe().querySelectorAll('.seg button')].find(x => x.textContent.trim() === label);
  if (!b) throw new Error(`no "${label}" tab`);
  await act(async () => { b.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};

// ── Fixtures: shapes only, no real infant ─────────────────────────────────
// An infant measured on DOL 15, so the point sits at exact PMA GA + 2 weeks
// (pma0 + (DOL − 1)/7). Born two weeks before the PMA under test, so it is a
// growth-monitoring reading, not a size-at-birth one.
// From PMA 39+0 the infant is born eight weeks earlier and measured on DOL 57:
// born two weeks earlier it would be term-born, and on WHO from birth (2026-12-27).
const atPma = (sex, pmaWeeks, pmaDays, m, dol = pmaWeeks >= 39 ? 57 : 15) => ({
  sessionId: `T-${sex}-${pmaWeeks}${pmaDays}`, name: 'ทด', initials: 'ทด', sex, bw: 900,
  ga: (pmaWeeks - (dol - 1) / 7) + pmaDays / 10,          // WW.D shorthand: 28.4 = 28+4
  weights: m.w != null ? [{ dol, w: m.w }] : [],
  lengths: m.l != null ? [{ dol, v: m.l }] : [],
  hcs: m.hc != null ? [{ dol, v: m.hc }] : [],
});

// The side panel's "Current trajectory" value, e.g. "~10th".
const readout = () => {
  const box = probe().querySelector('.fenton-trajectory');
  return box ? box.children[1].textContent.trim() : null;
};
const centile = (s) => { const m = /^~(\d+)(?:st|nd|rd|th)$/.exec(s || ''); return m ? Number(m[1]) : null; };
const readoutHint = () => {
  const box = probe().querySelector('.fenton-trajectory');
  return box ? box.children[2].textContent.trim() : null;
};

// The chart's own scales, recovered from what it drew: the x tick labels
// (22 … 42) and the first two horizontal grid lines (one y step apart). The
// chart is the <svg> holding the 50th-centile path; the card header's icon is
// an <svg> too.
const GRID = 'oklch(94% 0.008 198)';
const P50 = 'oklch(38.5% 0.047 170)';
const scales = (yStep) => {
  const svg = probe().querySelector(`path[stroke="${P50}"]`).ownerSVGElement;
  const ticks = [...svg.querySelectorAll('text[text-anchor="middle"]')]
    .filter(t => /^\d+$/.test(t.textContent)).map(t => [Number(t.textContent), Number(t.getAttribute('x'))]);
  const x22 = ticks.find(t => t[0] === 22)[1], x42 = ticks.find(t => t[0] === 42)[1];
  const rows = [...svg.querySelectorAll('line')]
    .filter(l => l.getAttribute('stroke') === GRID && l.getAttribute('y1') === l.getAttribute('y2'))
    .map(l => Number(l.getAttribute('y1')));
  // The first grid line is the lowest y label: 0 g, or the 5 cm line under the
  // length and head curves (2026-12-24).
  const base = Number([...svg.querySelectorAll('text[text-anchor="end"]')][0].textContent.replace(/,/g, ''));
  const y0 = rows[0], y1 = rows[1];
  return { x: (wk) => x22 + (wk - 22) * (x42 - x22) / 20, y: (v) => y0 + (v - base) * (y1 - y0) / yStep };
};
// The on-curve points of the 50th-centile path: the M point and each C's end.
const p50Anchors = () => {
  const d = probe().querySelector(`path[stroke="${P50}"]`).getAttribute('d');
  return [...d.matchAll(/([MC])([^MC]*)/g)].map(([, cmd, rest]) => {
    const v = rest.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g).map(Number);
    return cmd === 'M' ? [v[0], v[1]] : [v[4], v[5]];
  });
};
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const hasAnchor = (pts, x, y) => pts.some(p => near(p[0], x) && near(p[1], y));

(async () => {

  // ══════════════════════════════════════════════════════════════════════
  await section('§1 An infant on the official p10 / p50 / p90 reads ~10th / ~50th / ~90th', async () => {
    // [sex, exact PMA (wk+0), official p10, p50, p90 in g] — audit § 1d.
    const OFFICIAL = [
      ['boys', 26, 712, 867, 1021],
      ['boys', 30, 1197, 1438, 1722],
      ['boys', 36, 2254, 2689, 3185],
      ['girls', 26, 674, 818, 960],
      ['girls', 30, 1125, 1361, 1624],
      ['girls', 34, 1761, 2135, 2567],
    ];
    for (const [sex, pma, ...g] of OFFICIAL) {
      for (const [want, w, tol] of [[10, g[0], 2], [50, g[1], 3], [90, g[2], 4]]) {
        await chart(atPma(sex, pma, 0, { w }));
        const got = readout();
        ok(`${sex} ${pma}+0 wk, ${w} g (official ${want}th) reads ${want}th ±${tol}`,
           centile(got) != null && Math.abs(centile(got) - want) <= tol, got);
      }
    }
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§2 Weight curve: row GA drawn at GA + 0.5, from 22.5 to the 42-week edge', async () => {
    const B = D.FENTON_WEIGHT.boys;
    const row = (ga) => B.find(r => r[0] === ga);
    await chart(atPma('boys', 30, 0, { w: 1400 }));
    const s = scales(1000), pts = p50Anchors();
    const [x0, y0] = pts[0];
    ok('the 50th starts at 22.5 wk, where the GA-22 row sits', near(x0, s.x(22.5)), { x0, want: s.x(22.5) });
    ok('…at the GA-22 row\'s 50th (505 g), not an extrapolated value', near(y0, s.y(row(22)[3])), { y0, want: s.y(row(22)[3]) });
    for (const ga of [24, 30, 36]) {
      ok(`the GA-${ga} row's 50th (${row(ga)[3]} g) is drawn at ${ga}.5 wk`, hasAnchor(pts, s.x(ga + 0.5), s.y(row(ga)[3])), pts.map(p => p.map(v => +v.toFixed(1))));
      ok(`…and nothing is drawn at ${ga}.0 wk`, !pts.some(p => near(p[0], s.x(ga))), null);
    }
    const [xe, ye] = pts[pts.length - 1];
    // From 36.5 wk weight follows the growth-monitoring curve
    // (FENTON_WEIGHT_GROWTH_LMS, 2026-10-19), whose median at 42.0 is M.
    // (The table runs on to 50 since 2026-12-27; this infant's axis ends at 42.)
    const G = D.FENTON_WEIGHT_GROWTH_LMS.boys.filter(r => r[0] <= 42), end = G[G.length - 1][2];
    ok('the 50th ends at the 42-week axis edge', near(xe, s.x(42)), { xe, want: s.x(42) });
    ok(`…at the monitoring curve's median there (${end} g)`, near(ye, s.y(end)), { ye, want: s.y(end) });
    ok('no curve point lies past the 42-week edge', pts.every(p => p[0] <= s.x(42) + 0.01), null);
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§3 The edges: no reading before 22+4, a reading at 42+0', async () => {
    await chart(atPma('girls', 22, 2, { w: 430 }));
    eq('a girl at PMA 22+2 has no percentile (the curves start at 22.5)', readout(), '—');
    ok('…and the panel says the reference starts at 22+4', /22\+4/.test(readoutHint() || ''), readoutHint());
    ok('…while her point is still plotted', !!probe().querySelector('circle[fill="oklch(50% 0.18 25)"]'), null);

    await chart(atPma('girls', 22, 4, { w: 430 }));
    ok('at PMA 22+4 the same girl is read', centile(readout()) != null, readout());

    const G = D.FENTON_WEIGHT_GROWTH_LMS.boys.filter(r => r[0] <= 42), m42 = G[G.length - 1][2];
    await chart(atPma('boys', 42, 0, { w: m42 }));
    eq(`a boy at PMA 42+0 on the monitoring curve's median (${m42} g) reads ~50th`, readout(), '~50th');
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§4 Length and HC: Fenton\'s own curve since 2026-11-16, and no not-verified note', async () => {
    // Until 2026-11-16 this section pinned the five-centile rows FENTON_LENGTH
    // and FENTON_HC at GA + 0.5 and a "not verified" note on both tabs. Those
    // rows are gone: both tabs draw FENTON_LENGTH_GROWTH_LMS and
    // FENTON_HC_GROWTH_LMS, whose first column is an exact age, so no half-week
    // shift applies to them. test/verify-fenton-length-hc-1116.cjs holds the
    // checks against the official z-scores; this section keeps the placement.
    const NOTE = 'ยังไม่ได้ตรวจเทียบกับตัวเลขต้นฉบับ';
    const noteText = () => {
      const el = [...probe().querySelectorAll('[role="note"]')].find(e => e.textContent.includes(NOTE));
      return el ? el.textContent : null;
    };
    const L = D.FENTON_LENGTH_GROWTH_LMS.boys, H = D.FENTON_HC_GROWTH_LMS.boys;
    const lM = (age) => L.find(r => r[0] === age)[2], hM = (age) => H.find(r => r[0] === age)[2];

    // On the official median at exactly 30+0 weeks.
    await chart(atPma('boys', 30, 0, { w: 1500, l: Math.round(lM(30) * 10) / 10, hc: Math.round(hM(30) * 10) / 10 }));
    eq('the Weight tab carries no not-verified note', noteText(), null);

    await tab('Length');
    eq('the Length tab carries no not-verified note', noteText(), null);
    const ls = scales(5), lp = p50Anchors();
    ok('the length 50th starts at 24.0 wk, its first row', near(lp[0][0], ls.x(24)), { x: lp[0][0], want: ls.x(24) });
    ok(`the 30-week length median (${lM(30)} cm) is drawn at 30.0 wk, not 30.5`, hasAnchor(lp, ls.x(30), ls.y(lM(30))) && !hasAnchor(lp, ls.x(30.5), ls.y(lM(30))), lp.map(p => p.map(v => +v.toFixed(1))));
    ok('the length 50th ends at the 42-week edge, on the 42-week median', near(lp[lp.length - 1][0], ls.x(42)) && near(lp[lp.length - 1][1], ls.y(lM(42))), lp[lp.length - 1]);
    const lr = readout();
    ok(`a boy at 30+0 wk on the length median reads 50th ±2`, centile(lr) != null && Math.abs(centile(lr) - 50) <= 2, lr);

    await tab('HC');
    eq('the HC tab carries no not-verified note', noteText(), null);
    const hs = scales(5), hp = p50Anchors();
    ok('the HC 50th starts at 23.0 wk, its first row', near(hp[0][0], hs.x(23)), { x: hp[0][0], want: hs.x(23) });
    ok(`the 30-week HC median (${hM(30)} cm) is drawn at 30.0 wk, not 30.5`, hasAnchor(hp, hs.x(30), hs.y(hM(30))) && !hasAnchor(hp, hs.x(30.5), hs.y(hM(30))), hp.map(p => p.map(v => +v.toFixed(1))));
    const hr = readout();
    ok(`a boy at 30+0 wk on the HC median reads 50th ±2`, centile(hr) != null && Math.abs(centile(hr) - 50) <= 2, hr);

    await tab('Weight');
    eq('back on Weight, still no note', noteText(), null);
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§5 DOL 1 is read at exact GA, like Fenton\'s own calculator', async () => {
    // The same measurement, on DOL 1 of an infant born at GA, and on DOL 15 of
    // one born two weeks earlier: both sit at the same exact PMA, so the
    // readout must be the same, and nothing says "size at birth".
    const born = (sex, ga, m) => ({
      sessionId: `B-${sex}-${ga}`, name: 'ทด', initials: 'ทด', sex, bw: m.w || 900, ga,
      weights: [{ dol: 1, w: m.w ?? null, l: m.l ?? null, hc: m.hc ?? null }], lengths: [], hcs: [],
    });
    const same = async (label, sex, wk, d, m, metric = 'Weight') => {
      await chart(atPma(sex, wk, d, m)); if (metric !== 'Weight') await tab(metric);
      const later = readout();
      await chart(born(sex, wk + d / 10, m)); if (metric !== 'Weight') await tab(metric);
      const first = readout(), h = readoutHint() || '';
      ok(`${label}: DOL 1 reads ${first}, as on a later day at the same PMA (${later})`,
         first === later && first != null && !/size at birth/.test(h), { first, later, hint: h });
      // The chart keeps its tab across renders; leave it on Weight.
      if (metric !== 'Weight') await tab('Weight');
      return first;
    };

    // Vera's case: below row 26's p10 (767 g), above the exact-age p10 at
    // 26+0 (716 g, rows 25 and 26 at 25.5 and 26.5).
    // ~16th until 2026-12-24, when the reading between two curves moved to the
    // z scale (test/verify-fenton-weight-centile-z-1224.cjs).
    eq('born 26+0 at 740 g reads ~14th (the exact-age p10 at 26+0 is 716 g)',
       await same('boy born 26+0, 740 g', 'boys', 26, 0, { w: 740 }), '~14th');
    await same('boy born 26+6, 790 g', 'boys', 26, 6, { w: 790 });
    await same('boy born 30+0, length 40.2 cm', 'boys', 30, 0, { w: 1300, l: 40.2 }, 'Length');
    await same('boy born 28+3, length 37.3 cm', 'boys', 28, 3, { w: 1100, l: 37.3 }, 'Length');

    // Born 22+2: before the first row's exact age (22.5), so no reading, and
    // the panel says where the reference starts, as on any other day.
    const G22 = D.FENTON_WEIGHT.girls.find(r => r[0] === 22);
    await chart(born('girls', 22.2, { w: G22[3] }));
    ok('(the chart is on the Weight tab)', probe().querySelector('.seg button.on')?.textContent.trim() === 'Weight', null);
    eq(`born 22+2 at ${G22[3]} g has no percentile`, readout(), '—');
    ok('…and the panel says the reference starts at 22+4', /22\+4/.test(readoutHint() || ''), readoutHint());
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§6 The readout\'s ordinal: 3rd, 11th–13th, 21st, 22nd, 23rd, 51st, 62nd, 93rd', async () => {
    // Checking 75 points against fentongrowth.ca on this PR, the readout said
    // "~51th", "~62th", "~3th" and "~21th": the suffix was always "th". Each
    // weight here is a boy at exact PMA 26+0 on DOL 15, so the reading is
    // halfway between rows 25 (drawn at 25.5) and 26 (at 26.5), away from
    // DOL 1. The weight sits on the centile named, rounded to the gram,
    // which moves it 0.2 points at most. Since 2026-12-24 the app reads
    // between two curves on the z scale, so the weight is placed the same way:
    // at the z of the centile named, a straight line in z between the curves
    // (test/verify-fenton-weight-centile-z-1224.cjs).
    const B = D.FENTON_WEIGHT.boys, r25 = B.find(r => r[0] === 25), r26 = B.find(r => r[0] === 26);
    const at26 = [1, 2, 3, 4, 5].map(i => (r25[i] + r26[i]) / 2);   // p3 p10 p50 p90 p97 at 26.0
    const refs = [3, 10, 50, 90, 97];
    const refZ = [-1.88079, -1.28155, 0, 1.28155, 1.88079];
    // Φ (Abramowitz & Stegun 7.1.26), and its inverse by bisection.
    const phi = (z) => {
      const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
      const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
      return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
    };
    const zOf = (c) => {
      let lo = -3, hi = 3;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (100 * phi(mid) < c) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    };
    const gramsAt = (c) => {
      const i = refs.findIndex((r, k) => c >= r && c < refs[k + 1]);
      return Math.round(at26[i] + (zOf(c) - refZ[i]) / (refZ[i + 1] - refZ[i]) * (at26[i + 1] - at26[i]));
    };
    const CASES = [
      [3, '~3rd'], [11, '~11th'], [12, '~12th'], [13, '~13th'],
      [21, '~21st'], [22, '~22nd'], [23, '~23rd'],
      [51, '~51st'], [62, '~62nd'], [93, '~93rd'],
    ];
    for (const [c, want] of CASES) {
      const w = gramsAt(c);
      await chart(atPma('boys', 26, 0, { w }));
      eq(`a boy at PMA 26+0 weighing ${w} g (centile ${c}) reads ${want}`, readout(), want);
    }
    // The tails keep their own wording.
    const below = Math.floor(at26[0]) - 1, top = Math.ceil(at26[4]);
    await chart(atPma('boys', 26, 0, { w: below }));
    eq(`a boy at PMA 26+0 weighing ${below} g, under the 3rd, reads <3rd`, readout(), '<3rd');
    await chart(atPma('boys', 26, 0, { w: top }));
    eq(`a boy at PMA 26+0 weighing ${top} g, at the 97th, reads >97th`, readout(), '>97th');
  });

  await act(async () => { root.unmount(); });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
