// verify-trend-gir-milk.cjs — Pp, 2026-12-26, with a Dashboard screenshot of the
// GIR trend: "GIR ถ้าให้เป็นนมล้วน ไม่มี IV หรอื TPN ก็ไม่ต้องโชว์ ไม่งั้นเหมือนไม่ถึง
// target". A day on milk alone (no TPN bag, lipid or other IV) with GIR 0 is not
// a reading of GIR: no dot, no line, no target band, and "Latest" says so.
// A GIR of 0 with any IV, or with no counted feed, still shows.
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}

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
['icons.jsx', 'log.jsx'].forEach(load);
const D = window.NEOFEED_DATA;

const probe = () => document.getElementById('probe');
let root;
const click = async (el) => { await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); };
const button = (sel, text) => [...probe().querySelectorAll(sel)].find(b => b.textContent.trim() === text);

const ADMIT = D.addDaysToDateStr(D.todayLocal(), -40);
const infant = {
  sessionId: 'T-GIR', name: 'ทด', initials: 'ทด', bw: 1000, ga: 30.0, sex: 'boys',
  dob: ADMIT, admissionDate: ADMIT, status: 'Active', currentBed: 'NICU 3',
  weights: [{ dol: 1, w: 1000 }], lengths: [], hcs: [],
};
const order = (day, gir, en) => ({
  ts: D.addDaysToDateStr(ADMIT, day), status: 'submitted', entryId: `e${day}`,
  weight: 1200, kcal: 100, pro: 3, gir, fluid: 150, na: 3, k: 2, ca: 80, p: 50, enVolPerKg: en,
});

async function gir(entries) {
  if (root) await act(async () => { root.unmount(); });
  root = ReactDOM.createRoot(probe());
  await act(async () => { root.render(React.createElement(window.TrendGraph, { entries, patient: infant })); });
  await click(button('.trend-chip', 'GIR'));
  const svg = probe().querySelector('svg');
  const line = svg && [...svg.querySelectorAll('path')].find(p => p.getAttribute('fill') === 'none');
  return {
    dots: svg ? svg.querySelectorAll('circle').length : 0,
    moves: line ? (line.getAttribute('d').match(/M/g) || []).length : 0,
    bands: svg ? [...svg.querySelectorAll('rect')].slice(1).map(r => +r.getAttribute('x') + +r.getAttribute('width')) : [],
    plotRight: svg ? +svg.querySelector('rect').getAttribute('x') + +svg.querySelector('rect').getAttribute('width') : 0,
    ticks: svg ? [...svg.querySelectorAll('text')].map(t => t.textContent) : [],
    latest: probe().querySelector('.trend-latest')?.textContent || '',
  };
}

(async () => {
  const TPN = [order(0, 5, 0), order(1, 6, 20), order(2, 4, 80)];
  console.log('\n── weaned to milk alone ──');
  let c = await gir([...TPN, order(21, 0, 160), order(30, 0, 160)]);
  ok('only the three IV days have a dot', c.dots === 3, c.dots);
  ok('the target band stops before the milk days', c.bands.length > 0 && c.bands.every(x => x < c.plotRight - 100), c);
  ok('the axis still reaches day 30', c.ticks.includes('30'), c.ticks);
  ok('Latest says milk alone', c.latest.includes('นมล้วน'), c.latest);
  ok('Latest shows no 0, no target, no "Route stopped"', !/0mg\/kg\/min|Target|Route stopped/.test(c.latest), c.latest);

  console.log('\n── back on TPN after milk alone ──');
  c = await gir([...TPN, order(10, 0, 160), order(20, 7, 40), order(21, 8, 40)]);
  ok('five dots', c.dots === 5, c.dots);
  ok('the line breaks over the milk day instead of joining across it', c.moves === 2, c.moves);
  ok('Latest is the GIR again, with its target', c.latest.includes('8') && c.latest.includes('Target'), c.latest);

  console.log('\n── read from the order, not from Full EN ──');
  const saved = (day, en, ci) => ({ ...order(day, 0, en), calcInput: { noTpn: true, totalTPN_mL: 0, otherIV_mL: 0, ...ci } });
  const hidden = async (e) => { const r = await gir([...TPN, e]); return r.dots === 3 && r.latest.includes('นมล้วน') && !r.latest.includes('Target'); };
  const shown = async (e) => { const r = await gir([...TPN, e]); return r.dots === 4 && !r.latest.includes('นมล้วน'); };
  ok('milk alone at 108 mL/kg/d, under Full EN: hidden', await hidden(saved(3, 108)));
  ok('milk alone at 60: hidden', await hidden(saved(3, 60)));
  ok('no TPN tick, no bag and no lipid: hidden', await hidden(saved(3, 108, { noTpn: false })));
  ok('full feeds with other IV 40 mL: shown', await shown(saved(3, 125, { otherIV_mL: 40 })));
  ok('full feeds with lipid: shown', await shown(saved(3, 125, { noTpn: false, lipidPerKg: 1 })));
  ok('full feeds with a dextrose-free bag: shown', await shown(saved(3, 125, { noTpn: false, totalTPN_mL: 30 })));
  ok('MEN only: shown', await shown(saved(3, 20, { isMEN: true })));
  ok('nothing by mouth: shown', await shown(saved(3, 0)));

  console.log('\n── a single IV day before milk ──');
  c = await gir([order(0, 5, 0), order(10, 0, 160)]);
  ok('its band has a width', c.bands.length === 1 && c.bands[0] > 52, c.bands);

  console.log('\n── an ordinary TPN run ──');
  c = await gir([order(0, 5, 0), order(1, 6, 20), order(2, 8, 20)]);
  const spans = [...probe().querySelectorAll('svg rect')].slice(1).map(r => [+r.getAttribute('x'), +r.getAttribute('width')]);
  ok('no band is drawn over its neighbour', spans.length > 1 && spans.every((s, i) => i === 0 || s[0] >= spans[i - 1][0] + spans[i - 1][1] - 0.01), spans);

  console.log('\n── controls, rows that never recorded their TPN ──');
  c = await gir([...TPN, order(3, 0, 0)]);
  ok('GIR 0 with no feed still shows', c.dots === 4 && !c.latest.includes('นมล้วน'), c);
  c = await gir([...TPN, order(3, 0, 60)]);
  ok('GIR 0 under Full EN still shows', c.dots === 4 && !c.latest.includes('นมล้วน'), c);
  c = await gir([order(0, 0, 160), order(1, 0, 160)]);
  ok('milk alone from the start: no dot, no band, Latest says so', c.dots === 0 && c.bands.length === 0 && c.latest.includes('นมล้วน'), c);
  await click(button('.trend-chip', 'Energy'));
  ok('other metrics keep every day', probe().querySelectorAll('svg circle').length === 2);

  await act(async () => { root.unmount(); });
  console.log(`\n${fail ? `${fail} FAILED` : 'ALL PASS'} (${pass} passed)`);
  process.exit(fail ? 1 : 0);
})();
