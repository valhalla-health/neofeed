// verify-fenton-readable-1224.cjs — Pp, 2026-12-24: on the phone the daily
// weights hid each other, the label was cut off, and the centile curves were
// too close together to compare (CHANGELOG.md 2026-12-24 (2)).
//
//   §1  One line through every measurement; small dots that never overlap,
//       and more of them after zooming in. The printed chart has every dot.
//   §2  The label stays inside the plot, clear of the centile names.
//   §3  A tap opens another day with that day's own percentile, the same one
//       the readout gives when that day is the newest; a drag does not.
//   §4  Length and head circumference no longer start at 0 cm, the phone chart
//       is taller, and no measurement falls off the bottom.
//
// NEGATIVE CONTROL: on b3829be (the commit before) §1 to §4 each go red.
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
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
let WIDTH = 340;                       // the chart on a phone; 760 is the desktop
global.ResizeObserver = window.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe() { this.cb([{ contentRect: { width: WIDTH } }]); }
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

// ── Fixtures: made up, no real infant ─────────────────────────────────────
const days = [...Array.from({ length: 26 }, (_, i) => i + 1), 31, 36, 41, 42, 43, 44, 45];
const infant = (upTo = 99) => ({
  sessionId: 'T-READ', name: 'ทด', initials: 'ทด', sex: 'girls', bw: 1100, ga: 29.0,
  weights: days.filter(d => d <= upTo).map(d => ({ dol: d, w: 1080 + d * 17 })),
  lengths: [1, 8, 15, 22, 29].map((d, i) => ({ dol: d, v: 37 + i })),
  hcs: [1, 8, 15, 22, 29].map((d, i) => ({ dol: d, v: 26 + i * 0.5 })),
});
const svg = () => probe().querySelector('path[stroke="oklch(38.5% 0.047 170)"]').ownerSVGElement;
const num = (el, a) => Number(el.getAttribute(a));
const dots = () => [...svg().querySelectorAll('.fenton-dot')].map(c => ({ x: num(c, 'cx'), y: num(c, 'cy'), r: num(c, 'r') }));
const line = () => (svg().querySelector('.fenton-infant-line')?.getAttribute('d').match(/[ML] \S+ \S+/g) || []).map(s => s.split(' ').slice(1).map(Number));
const label = () => svg().querySelector('.fenton-mark-label');
const labelText = () => label()?.textContent;
const plot = () => { const r = svg().querySelector('rect'); return { l: num(r, 'x'), t: num(r, 'y'), r: num(r, 'x') + num(r, 'width'), b: num(r, 'y') + num(r, 'height') }; };
const box = () => svg().getAttribute('viewBox').split(' ').map(Number);
const zoomIn = async () => { await act(async () => { probe().querySelector('[title="Zoom in"]').click(); }); };
// The pointer in the svg's own coordinates: jsdom does no layout, so the
// rendered box is given here.
const pointer = async (from, to = from) => {
  const s = svg(), [vx, vy, vw, vh] = box(), w = WIDTH, h = WIDTH * vh / vw;
  s.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
  s.setPointerCapture = s.releasePointerCapture = () => {};
  const at = ([x, y]) => ({ bubbles: true, clientX: (x - vx) / vw * w, clientY: (y - vy) / vh * h });
  for (const [type, p] of [['pointerdown', from], ['pointermove', to], ['pointerup', to]])
    await act(async () => { s.dispatchEvent(new window.MouseEvent(type, at(p))); });
};
const insidePlot = () => {
  const r = label().querySelector('rect'), p = plot(), [vx, vy, vw, vh] = box();
  const x = num(r, 'x'), y = num(r, 'y');
  return x >= Math.max(p.l, vx) && x + num(r, 'width') <= Math.min(p.r, vx + vw)
    && y >= Math.max(p.t, vy) && y + num(r, 'height') <= Math.min(p.b, vy + vh);
};

(async () => {
  await section('§1 One line, and dots that do not hide each other', async () => {
    await chart(infant());
    ok(`the line passes through all ${days.length} weights`, line().length === days.length, line().length);
    const clear = () => dots().every((d, i, a) => i === 0 || Math.hypot(d.x - a[i - 1].x, d.y - a[i - 1].y) > 2 * d.r);
    const fit = dots().length;
    ok('no dot overlaps the next', fit > 2 && clear(), dots());
    ok('the two weights in the 26-to-41 gap each have a dot', [31, 36].every(d => dots().some(c => Math.abs(c.x - line()[days.indexOf(d)][0]) < 0.01)), null);
    for (let i = 0; i < 4; i++) await zoomIn();
    ok(`zooming in brings out more dots (${fit} → ${dots().length}), still clear`, dots().length > fit && clear(), dots().length);
    await act(async () => { root.render(React.createElement(window.FentonChart, { patient: infant(), entries: [], currentDol: 45, printMetric: 'weight' })); });
    await flush();
    ok('the printed chart has a dot for every weight', dots().length === days.length, dots().length);
  });

  await section('§2 The label is whole and inside the plot', async () => {
    for (const width of [300, 340, 480, 760]) for (const m of ['weight', 'length', 'hc']) {
      WIDTH = width; await chart(infant()); await tab(m);
      const r = label()?.querySelector('rect'), t = label()?.querySelector('text');
      ok(`${m} at ${width} px: inside, and wide enough for "${labelText()}"`,
        !!r && insidePlot() && num(r, 'width') >= num(t, 'font-size') * 0.6 * labelText().length, r?.outerHTML);
    }
    WIDTH = 340;
  });

  await section('§3 A tap opens that day', async () => {
    await chart(infant());
    ok('the newest is open at first, with the readout\'s percentile', labelText() === `DOL 45 · ${1080 + 45 * 17} g · ${readout()}`, [labelText(), readout()]);
    for (const d of [1, 2, 12, 26, 36]) {
      await chart(infant(d)); const want = readout();
      await chart(infant()); await pointer(line()[days.indexOf(d)]);
      ok(`DOL ${d} reads ${want}, as when it was the newest`, labelText() === `DOL ${d} · ${1080 + d * 17} g · ${want}`, labelText());
      ok('…and the readout beside the chart stays on the newest', readout() !== null && /DOL 45/.test(probe().textContent), readout());
    }
    const p = plot();
    await pointer([p.l + 5, p.t + 5]);
    ok('a tap away from the line goes back to the newest', /^DOL 45 /.test(labelText()), labelText());
    await pointer(line()[11]);
    await tab('length');
    ok('a day opened on Weight is not open on Length', /^DOL 29 /.test(labelText()), labelText());
    await chart(infant());
    await pointer(line()[11]);
    await act(async () => { root.render(React.createElement(window.FentonChart, { patient: { ...infant(), sessionId: 'T-OTHER' }, entries: [], currentDol: 45 })); });
    ok('…nor on the next infant', /^DOL 45 /.test(labelText()), labelText());
    await chart(infant());
    const [x, y] = line()[11], before = box();
    await pointer([x, y], [x + 120, y]);
    ok('a drag moves the chart and opens nothing', box()[0] < before[0] && !/^DOL 12 /.test(labelText() || ''), [box(), labelText()]);
  });

  await section('§4 The curves have the room', async () => {
    const lowest = () => svg().querySelector('text[text-anchor="end"]').textContent;
    for (const [m, want] of [['weight', '0'], ['length', '25'], ['hc', '15']]) {
      await chart(infant()); await tab(m);
      ok(`${m}: the y axis starts at ${want}`, lowest() === want, lowest());
    }
    ok('on a phone the chart is taller than wide', box()[3] > box()[2], box());
    const tiny = { ...infant(), hcs: [{ dol: 1, v: 13.2 }, { dol: 8, v: 14 }] };
    await chart(tiny); await tab('hc');
    ok('a head of 13.2 cm is still inside the plot', line().every(([, y]) => y < plot().b), [lowest(), line()]);
    const typed = { ...infant(), hcs: [{ dol: 1, v: '26 cm' }, { dol: 8, v: 26.5 }, { dol: 15, v: '' }, { dol: 22, v: 27 }, { dol: 29, v: 28 }] };
    await chart(typed); await tab('hc');
    ok('a cell that is not a number leaves the other days drawn, on the same axis',
      line().length === 3 && dots().length === 3 && line().flat().every(Number.isFinite) && lowest() === '15', [line(), lowest()]);
    WIDTH = 760; await chart(infant());
    ok('on the desktop the shape is unchanged', box().join() === '0,0,760,460', box());
  });

  console.log(`\nFENTON READABLE 2026-12-24: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed, ${fail} failed)`);
  process.exit(fail === 0 ? 0 : 1);
})();
