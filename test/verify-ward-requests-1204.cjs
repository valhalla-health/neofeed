// verify-ward-requests-1204.cjs — Pp's three requests of 2026-12-04, from two ward screenshots.
//
//   §1  A low GIR is not flagged when feeds are more than half the day's fluid ("ถ้าเด็กกินนม
//       มากกว่า 50% ของวันนั้นๆ ก็ไม่ต้อง flag GIR น้อยกว่า 2.5"): D.girLowExemptByFeeds reads the
//       saved order's counted feed (a MEN feed counts nothing) over its prescribed fluid; exactly
//       half still flags, a row with no fluid still flags, and a GIR above 12 always flags.
//       TPN ทั้งหอ (D.wardTpnRow) and the Alerts page (computeAlerts, so the admin census's
//       Caution) agree.
//   §2  TPN ทั้งหอ says "flag", not "ธง" ("เปลี่ยนคำว่า ธง เป็น flag").
//   §3  The admin page: every census number and every top tile can be tapped. It lists who is
//       behind it (Needs entry, Critical and the rest) under the census, Critical and Caution
//       name their findings, and a tap on a row opens the infant. Before a tap the page names
//       no infant, as before.
//
// Made-up infants only; this repo is public. Mounts the real data.js and every .jsx in jsdom
// (the jsdom set in test/README.md).
//
// ── NEGATIVE CONTROL ───────────────────────────────────────────────────────
//   d=$(mktemp -d); git archive 2bfe040 | tar -x -C "$d"
//   cp test/verify-ward-requests-1204.cjs "$d/test/"; ln -s "$PWD/node_modules" "$d/node_modules"
//   ( cd "$d" && TZ=Asia/Bangkok node test/verify-ward-requests-1204.cjs )
// There girLowExemptByFeeds does not exist, both screens flag GIR 2.32 at EN 80 of 150, the page
// says ธง, and a census number is a <div> with nothing to tap.
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name}${cond ? '' : '\n         ' + JSON.stringify(detail ?? '').slice(0, 400)}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div><div id="probe"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
  Event: window.Event, CustomEvent: window.CustomEvent, MouseEvent: window.MouseEvent,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
global.ResizeObserver = window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
global.showToast = () => {};
window.print = () => {};
window.confirm = () => true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
global.ReactDOM = ReactDOM; window.ReactDOM = ReactDOM;
window.NEOFEED_CLIENT_ID = 'test-client';
window.NEOFEED_GAS_URL = '';
window.sessionStorage.setItem('neofeed_session',
  JSON.stringify({ name: 'Census Admin', role: 'admin', email: 'admin@example.test', token: '' }));

const load = (f) => vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: f, configFile: false, babelrc: false,
}).code + (f === 'registry.jsx' ? '\n;window.__WardTpnPage = WardTpnPage;' : ''));
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
const D = window.NEOFEED_DATA;

const TODAY = D.todayLocal();
const ago = (days) => D.addDaysToDateStr(TODAY, -days);
// Distinctive names (QY…) so §3 can prove none is on the page before a tap.
const rec = (id, over) => ({
  sessionId: `${id}-BW1000`, name: id, initials: id, bw: 1000, ga: 28.0, sex: 'girls',
  dob: ago(20), admissionDate: ago(20), twinSuffix: '', status: 'Active', diagnosis: 'VLBW',
  currentBed: '', bedHistory: [],
  weights: [{ dol: 1, w: 1000 }, { dol: 8, w: 1000 }, { dol: 14, w: 1120 }, { dol: 21, w: 1260 }],
  lengths: [], hcs: [], statusDate: '', multiplesCount: 0, ...over,
});
const order = (over) => ({ ts: TODAY, dol: 21, weight: 1260, fluid: 150, gir: 8, pro: 3.5, kcal: 100,
  enVolPerKg: 20, route: 'TPN central', status: 'submitted', entryId: 'e-' + Math.random().toString(36).slice(2),
  calcInput: { noTpn: false, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, lipidPerKg: 2, isMEN: false }, ...over });
const PATIENTS = [
  rec('QYNA', { currentBed: 'NICU 10' }),   // GIR 2.32 at EN 80 of 150 (53 %): no GIR flag (the screenshot's first row)
  rec('QYNB', { currentBed: 'NICU 2' }),    // GIR 2.32 at EN 60 of 150 (40 %): caution
  rec('QYNC', { currentBed: 'NICU 3' }),    // a draft today, nothing submitted: needs entry
  rec('QYSA', { currentBed: 'SCN 1' }),     // GIR 13.5 at EN 120 of 150: critical whatever the feeds
  rec('QYSB', { currentBed: '', bedHistory: [{ bed: 'SCN 4', date: ago(1) }] }),   // parked, left SCN 4
  rec('QYDA', { currentBed: 'NICU 6', status: 'Discharged', statusDate: ago(3) }),
];
const LOG = {
  'QYNA-BW1000': [order({ gir: 2.32, enVolPerKg: 80 })],
  'QYNB-BW1000': [order({ gir: 2.32, enVolPerKg: 60 })],
  'QYNC-BW1000': [order({ status: 'draft' })],
  'QYSA-BW1000': [order({ gir: 13.5, enVolPerKg: 120 })],
  'QYSB-BW1000': [order({})],
};
D.MOCK_PATIENTS.splice(0, D.MOCK_PATIENTS.length, ...PATIENTS);
Object.keys(D.MOCK_DAILY_LOG).forEach(k => delete D.MOCK_DAILY_LOG[k]);
Object.assign(D.MOCK_DAILY_LOG, LOG);

['icons.jsx', 'calculator.jsx', 'fenton.jsx', 'registry.jsx', 'log.jsx'].forEach(load);
load('app.jsx');

const probe = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 20)); }); };
const render = async (el) => { await act(async () => { probe.render(el); }); await flush(); };
const click = async (el) => {
  await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const pdiv = () => document.getElementById('probe');

(async () => {
  await section('§1 a low GIR with feeds above half the day\'s fluid is not flagged', async () => {
    const ex = D.girLowExemptByFeeds;
    ok('the rule is in data.js, at more than 0.5', typeof ex === 'function' && D.GIR_LOW_EN_SHARE_ABOVE === 0.5, D.GIR_LOW_EN_SHARE_ABOVE);
    if (typeof ex !== 'function') return;
    ok('EN 80 of fluid 150 (53 %): exempt', ex({ enVolPerKg: 80, fluid: 150 }) === true);
    ok('EN 75 of 150, exactly half: not exempt', ex({ enVolPerKg: 75, fluid: 150 }) === false);
    ok('EN 75.1 of 150: exempt', ex({ enVolPerKg: 75.1, fluid: 150 }) === true);
    ok('a MEN feed counts nothing: EN 80 of 150 ticked MEN is not exempt',
      ex({ enVolPerKg: 80, fluid: 150, calcInput: { isMEN: true } }) === false);
    ok('no fluid saved: not exempt (the flag stays)', ex({ enVolPerKg: 80 }) === false && ex({ enVolPerKg: 80, fluid: 0 }) === false);
    ok('the share is shown as a number', D.enShareOfFluid({ enVolPerKg: 75, fluid: 150 }) === 0.5);

    const row = (id) => D.wardTpnRow(PATIENTS.find(p => p.name === id), LOG[`${id}-BW1000`], TODAY);
    const gir = (r) => r && r.flags.find(f => f.key === 'gir');
    ok('TPN ทั้งหอ: GIR 2.32 at EN 80 of 150 has no GIR flag', !!row('QYNA') && !gir(row('QYNA')), row('QYNA') && row('QYNA').flags);
    ok('TPN ทั้งหอ: …and its row is not counted in "ต้องดูวันนี้"', row('QYNA').level === 'none', row('QYNA').level);
    ok('TPN ทั้งหอ: GIR 2.32 at EN 60 of 150 is still a caution', gir(row('QYNB')) && gir(row('QYNB')).level === 'warn');
    ok('TPN ทั้งหอ: GIR 13.5 at EN 120 of 150 is still critical', gir(row('QYSA')) && gir(row('QYSA')).level === 'crit');

    const ids = (id) => global.computeAlerts(PATIENTS.find(p => p.name === id), LOG[`${id}-BW1000`]).map(a => a.id);
    ok('Alerts page: no "GIR off target" at EN 80 of 150', !ids('QYNA').includes('gir-off'), ids('QYNA'));
    ok('Alerts page: "GIR off target" at EN 60 of 150', ids('QYNB').includes('gir-off'), ids('QYNB'));
    ok('Alerts page: "GIR critically high" at EN 120 of 150', ids('QYSA').includes('gir-high'), ids('QYSA'));
  });

  await section('§2 TPN ทั้งหอ says flag, not ธง', async () => {
    await render(React.createElement(window.__WardTpnPage, { patients: PATIENTS, log: LOG, ward: 'NICU', onSelect: () => {} }));
    const t = text(pdiv());
    ok('no ธง anywhere on the page', !t.includes('ธง'), t.slice(0, 300));
    ok('the tile reads "มี flag อย่างน้อย 1 ข้อ"', t.includes('มี flag อย่างน้อย 1 ข้อ'));
    ok('the table head reads Flag', [...pdiv().querySelectorAll('th')].some(th => text(th) === 'Flag'));
    ok('an unflagged row reads "ไม่มี flag"', t.includes('ไม่มี flag'));
    ok('the legend names the feed rule', t.includes('ไม่ขึ้น flag GIR ต่ำเมื่อนมที่นับได้เกินครึ่งของ fluid ทั้งวัน'));
    ok('the tile counts 1 to look at (QYNB), not 2', text(pdiv().querySelector('.wtpn-tile.is-warn .v')) === '1',
      text(pdiv().querySelector('.wtpn-tiles')));
  });

  await section('§3 the admin page: every number opens who is behind it', async () => {
    const opened = [];
    const live = PATIENTS;
    await render(React.createElement(global.AdminDashboard, { patients: live, log: LOG, lastSync: null, onSelect: (id) => opened.push(id) }));
    const page = () => text(pdiv());
    ok('before a tap the page names no infant', !/QY[A-Z]{2}/.test(text(pdiv().querySelector('.census-card'))), text(pdiv().querySelector('.census-card')).slice(0, 300));
    const cards = [...pdiv().querySelectorAll('.census-ward')];
    const statBtns = pdiv().querySelectorAll('.census-ward button.census-stat');
    ok('every census number is a button (6 per card)', cards.length > 0 && statBtns.length === cards.length * 6, [cards.length, statBtns.length]);
    ok('every top tile is a button', pdiv().querySelectorAll('.admin-stat-tiles button.admin-stat-tile').length === 4);
    const stat = (ward, key) => pdiv().querySelector(`.census-ward[data-ward="${ward}"] button[data-stat="${key}"]`);

    await click(stat('SCN', 'crit'));
    const list = () => pdiv().querySelector('.census-list');
    ok('SCN Critical opens a list under the census', !!list() && list().getAttribute('data-open') === 'SCN:crit');
    ok('…with the infant, the bed and the count', text(list()).includes('QYSA') && text(list()).includes('SCN 1') && text(list()).includes('1 ราย'), text(list()));
    ok('…and what is critical: the finding and its figure', text(list()).includes('Critical · GIR critically high') && text(list()).includes('13.5'), text(list()));
    ok('…and no one else', !/QYN|QYSB/.test(text(list())), text(list()));
    ok('the tapped number reads pressed', stat('SCN', 'crit').getAttribute('aria-pressed') === 'true');
    await click(list().querySelector('button.census-row'));
    ok('a tap on the row opens that infant', opened.join() === 'QYSA-BW1000', opened);

    await click(stat('NICU', 'warn'));
    ok('NICU Caution lists the GIR at EN 60 of 150, not the one at EN 80', text(list()).includes('QYNB') && !text(list()).includes('QYNA'), text(list()));
    ok('…naming the caution', text(list()).includes('Caution · GIR off target'), text(list()));

    await click(stat('NICU', 'needs'));
    ok('NICU Needs entry lists who has no order today, the draft marked', text(list()).includes('QYNC') && !!list().querySelector('.chip.warn'), text(list()));

    await click(stat('SCN', 'parked'));
    ok('SCN รอเตียง lists the parked infant and the bed left', text(list()).includes('QYSB') && text(list()).includes('รอเตียง · จาก SCN 4'), text(list()));

    await click(stat('total', 'active'));
    ok('ทั้ง unit Active lists the five on the unit, by bed', [...list().querySelectorAll('.census-row-name')].map(text).join() === 'QYNB,QYNC,QYNA,QYSA,QYSB',
      [...list().querySelectorAll('.census-row-name')].map(text));

    await click(stat('total', 'active'));
    ok('a second tap closes the list', !list());

    const tile = (key) => pdiv().querySelector(`button.admin-stat-tile[data-tile="${key}"]`);
    await click(tile('alerts'));
    ok('Infants with alerts lists Critical first, then Caution', [...list().querySelectorAll('.census-row-name')].map(text).join() === 'QYSA,QYNB',
      [...list().querySelectorAll('.census-row-name')].map(text));
    await click(tile('all'));
    ok('Total patients lists every record, the discharged one with its status', text(list()).includes('QYDA') && text(list()).includes('Discharged') && list().querySelectorAll('button.census-row').length === live.length, text(list()).slice(0, 300));
    await click(tile('log'));
    ok('Logged entries opens no list of its own (it goes to Recent log entries)', !!list() && list().getAttribute('data-open') === 'total:all');
    await click(list().querySelector('.census-list-h button'));
    ok('ปิด closes the list', !list());
    ok('the census still counts per infant, worst level first', page().includes('Critical') && page().includes('Caution'));
  });

  console.log(`\n${fail ? 'FAILED' : 'ALL PASS'}: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
