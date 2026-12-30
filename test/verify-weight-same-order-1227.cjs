// verify-weight-same-order-1227.cjs — Current weight corrected on a submitted order, the TPN as it is:
// the same order, not a new version (Pp, 2026-12-27: "ถ้ากด submit ถ้า tpn เหมือนเดิม ไม่ต้องเปน revision";
// CHANGELOG.md 2026-12-27).
//
//   §1 the Calculator: a doctor's Submit that corrects Current weight keeps the order's ฉบับ only while
//      the TPN calc. weight is the one the order was dosed on (still below birth weight, or that weight
//      typed in the TPN calc. weight box), nothing else differs and the red lines are the ones the stored
//      reason names. The save panel says so. Any weight that re-doses the bag is a new version, as before.
//      Since 2026-12-30 correcting Current weight or the birth weight never moves the TPN calc. weight by itself (CR-WT-HOLD).
//   §2 end to end: the real calculator's saves against the real gas-backend.gs. The backend writes the
//      stored order with the new weight, keeps whose order it is, its ฉบับ and its Submit time, and the TPN
//      room reads the same order. A modified client cannot use it to change a figure.
//   §3 the signer walk: a weight-only revision from before this rule, which was a signed new version,
//      still reads as one.
//   §5 the log page's correction (Pp, 2026-12-27: "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น"): the
//      backend's correctCurrentWeight takes one number and writes the stored order with it, the dosed
//      weight kept (as a typed one, up to 20 % from the automatic weight). A nurse, another ward's
//      doctor, a draft, an older row and a weight past the line are refused, never made ฉบับ 2.
//   §6 the log page: the button on a submitted row's weight, for a doctor, and its dialog.
//
// Mounts the real <Calculator> in jsdom and loads the real gas-backend.gs in gas-vm-sandbox.cjs.
// Made-up infants only (this repo is public).
//
// NEGATIVE CONTROL: red on origin/main (8c18f1e), where any change of Current weight is ฉบับ 2.
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
// On the real growth day, run as the day after: that day holds the TPN order for its length and HC (never-growth-day.cjs).
require('./never-growth-day.cjs');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');
const { boot, withNow, wardToday } = require('./gas-vm-sandbox.cjs');

const DIR = path.join(__dirname, '..') + '/';
const R = (f) => String(fs.readFileSync(DIR + f, 'utf8')).replace(/\r\n/g, '\n');

let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(78)}${yes ? '' : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
function section(title) { console.log(`\n── ${title} ──`); }

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window, HTMLElement: window.HTMLElement,
  Element: window.Element, Node: window.Node, getComputedStyle: window.getComputedStyle,
  localStorage: window.localStorage,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
global.showToast = () => {};
window.print = () => {};
let asked = 0, answer = null;
window.confirm = () => { asked++; return true; };
window.prompt = () => { asked++; return answer; };
{ const w = console.error; console.error = (...a) => { if (!/act\(|not wrapped|Not implemented/.test(String(a[0]))) w(...a); }; }
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
vm.runInThisContext(R('data.js'));
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(R(f), {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}
const D = window.NEOFEED_DATA;

// The ward's today, pinned: the calculator and the sandboxed backend read the same day, at noon ICT.
const TODAY = wardToday();
const NOON = Date.parse(TODAY + 'T05:00:00Z');
D.todayLocal = () => TODAY;

const NURSE_TEXT = 'ใบสั่งนี้ต้องให้แพทย์ตรวจและกด Submit ใหม่ พยาบาลบันทึกได้เฉพาะ I/O';
const OLD_VERSION = '2026-10-28.1';
const FAR = 'TPN calc. weight far from automatic';

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const fieldOf = (label) => [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label)) || null;
const saltRow = (label) => [...container.querySelectorAll('.salt-row-grid')]
  .find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label)) || null;
const inputFor = (label) => fieldOf(label)?.querySelector('input') || saltRow(label)?.querySelector('input') || null;
function setField(label, value) {
  const input = inputFor(label);
  if (!input) throw new Error('field not found: ' + label);
  act(() => { valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
}
const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const settle = async (el) => {
  await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await act(async () => { await new Promise(r => setTimeout(r, 20)); });
};
const submitBtn = () => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit') || null;
const routeBtn = (name) => [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent.trim() === name);
const sameNote = () => (container.querySelector('.same-order-note')?.textContent || '').replace(/\s+/g, ' ').trim();
const phoneNote = () => !!container.querySelector('.revise-phone-note');
const nurseNote = () => container.querySelector('.nurse-doctor-submits')?.textContent || '';
const alertTitles = () => [...container.querySelectorAll('.alert-row')].map(a => a.querySelector('.title')?.textContent || '');
const hasAlert = (title) => alertTitles().includes(title);
const calcWt = () => inputFor('TPN calc. weight')?.value;
const SAME = 'แก้เฉพาะ Current weight — น้ำหนักคำนวณ TPN 1600 g และตัวเลขทุกตัวเท่าเดิม กด Submit แล้วยังเป็นฉบับเดิม';

// Born 1,600 g.
const PT = { sessionId: 'NF-900411', name: 'WS', bw: 1600, currentBed: 'NICU 3', diagnosis: '-',
  weights: [{ dol: 1, w: 1600 }], admissionDate: '2026-12-17' };
const DOCTOR = { userLabel: 'Dr Test (doc@kcmh.test)', userEmail: 'doc@kcmh.test' };
const NURSE = { userLabel: 'Nurse Test (nurse@kcmh.test)', userEmail: 'nurse@kcmh.test', nurseAccount: true };
const BASE = { patient: PT, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: TODAY,
  onSaved() {}, onWeightChange() {} };
// Saves only: a Submit also locks what it saved (onPublish), which writes no order.
const rec = () => {
  const all = [];
  const saves = () => all.filter(c => c[0] !== 'publish');
  return { all, saves,
    get sent() { const s = saves(); return s.length ? s[s.length - 1][s[s.length - 1].length - 1] : null; },
    onLog(e) { all.push(['log', e]); return Promise.resolve({ ok: true, entryId: 'e-new', lastModified: 'lm-new' }); },
    onUpdate(id, lm, e) { all.push(['update', id, lm, e]); return Promise.resolve({ ok: true, revised: true, entryId: 'e-rev', lastModified: 'lm-u', revisionNumber: 2 }); },
    onPublish(id, lm) { all.push(['publish', id, lm]); return Promise.resolve({ ok: true, publishedAt: TODAY + 'T03:00:00Z' }); } };
};
function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear();
  act(() => { root.render(React.createElement(window.Calculator, { ...BASE, ...props })); });
  act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => h.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
}
function fillBag(curWt) {
  click(routeBtn('Central'));
  setField('Current weight', curWt);
  ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content'].forEach(l => setField(l, l === 'Target fluid' ? 150 : 0));
  setField('Volume(mL/day)', 160); setField('ปริมาตรคาสาย (dead space)', 30);
  setField('Dextrose final', 10); setField('10% Amino acid', 2); setField('20% lipid', 2);
  setField('20% NaCl', 2); setField('KCl', 2.5); setField('MgSO₄', 4.861);
}
// A row as the ward's log holds it after the doctor's Submit: his order, ฉบับ 1.
const row = (e, over) => ({ ...e, entryId: 'e1', lastModified: 'lm1', ts: TODAY, revisionNumber: 1, published: TODAY + 'T02:00:00.000Z',
  ...over, calcInput: { ...e.calcInput, orderBy: 'doc@kcmh.test', orderRev: 1, orderAt: TODAY + 'T02:00:00.000Z', ...(over?.calcInput || {}) } });
const rev = (s) => s.sent?.calcInput.orderRev;
const weights = (s) => s.sent && [s.sent.weight, s.sent.calcInput.curWtG, s.sent.calcInput.tpnWtOverrideG, s.sent.calcInput.tpnWtG];

(async () => {
  // Real doctor saves, so every row reopened below is what the app really stores.
  let s = rec(); mount({ ...DOCTOR, ...s }); fillBag(1500); await settle(submitBtn());
  const below = s.sent;                       // weighed 1,500 g, below birth weight: dosed on 1,600 g
  s = rec(); mount({ ...DOCTOR, ...s }); fillBag(1700); await settle(submitBtn());
  const above = s.sent;                       // weighed 1,700 g: dosed on 1,700 g
  answer = 'synthetic reason';
  s = rec(); mount({ ...DOCTOR, ...s }); fillBag(1500); setField('KCl', 6); await settle(submitBtn());
  const confirmed = s.sent;                   // a critical value, confirmed with a reason
  s = rec(); mount({ ...DOCTOR, ...s }); fillBag(2200); setField('TPN calc. weight', 1700); await settle(submitBtn());
  const farTyped = s.sent;                    // 1,700 g typed over 2,200 g: the weight line, confirmed
  answer = null;

  section('§0 the orders this harness reopens');
  eq('weighed 1,500 g, born 1,600 g: dosed on the birth weight', [below?.weight, below?.calcInput.tpnWtG, below?.calcInput.tpnWtOverrideG], [1500, 1600, 0]);
  eq('weighed 1,700 g: dosed on it', [above?.weight, above?.calcInput.tpnWtG, above?.calcInput.tpnWtOverrideG], [1700, 1700, 0]);
  eq('KCl 6: a reason is stored', typeof confirmed?.calcInput.critOverride?.reason, 'string');
  eq('1,700 g typed over 2,200 g: the stored reason names the weight line', (farTyped?.calcInput.critOverride?.alerts || []).includes(FAR), true);

  section('§1 the Calculator · a weight that leaves the TPN as it is keeps the order\'s ฉบับ');
  s = rec(); mount({ ...DOCTOR, editEntry: row(below), ...s });
  eq('reopened, nothing changed: no line either way', [sameNote(), phoneNote()], ['', false]);
  setField('Current weight', 1550);
  eq('1,500 → 1,550 g, still below the 1,600 g birth weight: the TPN calc. weight stays 1,600', calcWt(), '1600');
  eq('…the save panel says it is the same order, and does not say to phone the TPN room', [sameNote(), phoneNote()], [SAME, false]);
  asked = 0;
  await settle(submitBtn());
  eq('…Submit asks nothing and sends ฉบับ 1', [asked, s.saves().length, rev(s)], [0, 1, 1]);
  eq('…with the new weight in column D and in the order, dosed on 1,600 g as before', weights(s), [1550, 1550, 0, 1600]);
  eq('…and every figure the sheet prints, text for text', JSON.stringify(s.sent?.calcInput.printedFigures), JSON.stringify(below.calcInput.printedFigures));
  eq('…the sheet after it prints no "Revision" box, and the line is gone', [!!container.querySelector('.print-revision'), sameNote()], [false, '']);

  s = rec(); mount({ ...DOCTOR, editEntry: row(below), ...s });
  setField('Current weight', 1550); setField('Input', 95);
  await settle(submitBtn());
  eq('the weight and Intake together: still ฉบับ 1', [rev(s), s.sent?.weight, s.sent?.ioInput], [1, 1550, 95]);

  s = rec(); mount({ ...DOCTOR, editEntry: row(below), ...s });
  setField('Current weight', 1650);
  eq('1,500 → 1,650 g, above birth weight: the order stays on its 1,600 g (Pp, 2026-12-30)', [calcWt(), sameNote(), phoneNote()], ['1600', SAME, false]);
  eq('…and the form says so', /TPN calc. weight คงไว้ที่ 1,?600 g/.test(container.querySelector('.tpn-wt-manual')?.textContent || ''), true);
  setField('Current weight', 1500);
  eq('…typed back: the saved order again, nothing to submit', [calcWt(), sameNote(), phoneNote(), !!container.querySelector('.tpn-wt-manual')], ['1600', '', false, false]);
  setField('Current weight', 1650);
  await settle(container.querySelector('.tpn-wt-manual button'));
  eq('…today\'s weight pressed: the bag is re-dosed on 1,650 g', calcWt(), '1650');
  eq('…so it is a new version: the phone line, not the same-order line', [sameNote(), phoneNote()], ['', true]);
  await settle(submitBtn());
  eq('…sent as ฉบับ 2', [rev(s), s.sent?.calcInput.tpnWtG], [2, 1650]);

  s = rec(); mount({ ...DOCTOR, editEntry: row(above), ...s });
  setField('Current weight', 1750);
  eq('1,700 → 1,750 g with nothing typed in TPN calc. weight: it stays, the same order',
    [calcWt(), sameNote(), phoneNote()], ['1700', SAME.replace('1600', '1700'), false]);
  setField('TPN calc. weight', 1750);
  eq('…1,750 g typed there: re-dosed, a new version', [calcWt(), sameNote(), phoneNote()], ['1750', '', true]);
  setField('Current weight', 1760);
  eq('…and a weight corrected after that goes back to the order\'s own 1,700 g', [calcWt(), sameNote()], ['1700', SAME.replace('1600', '1700')]);
  setField('Current weight', 1750);
  await settle(submitBtn());
  eq('…sent as ฉบับ 1, the typed weight stored with it', [rev(s), ...weights(s)], [1, 1750, 1750, 1700, 1700]);
  eq('…the same printed figures', JSON.stringify(s.sent?.calcInput.printedFigures), JSON.stringify(above.calcInput.printedFigures));

  // The weight kept is the saved one, never another left in the form (Vera, 2026-12-30).
  s = rec(); mount({ ...DOCTOR, ...s }); fillBag(1900); setField('TPN calc. weight', 1700); await settle(submitBtn());
  const typedWt = s.sent;                     // weighed 1,900 g, 1,700 g typed
  s = rec(); mount({ ...DOCTOR, editEntry: row(typedWt), ...s });
  await settle(container.querySelector('.tpn-wt-manual button'));
  eq('dosed on 1,700 g typed over 1,900 g, reopened, "ใช้ค่าอัตโนมัติ" pressed: 1,900 g', calcWt(), '1900');
  setField('Current weight', 1750);
  eq('…then Current weight corrected to 1,750 g: the 1,700 g it was submitted on, not 1,900', [calcWt(), sameNote()], ['1700', SAME.replace('1600', '1700')]);

  const wtHint = () => container.querySelector('.s1-tpnwt')?.textContent || '';
  s = rec(); mount({ ...DOCTOR, editEntry: row(above), ...s });
  setField('TPN calc. weight', 1900); setField('Current weight', 2000);
  eq('1,900 g typed on the 1,700 g order, then Current weight 2,000 g: called typed, not the order\'s own',
    [calcWt(), /แก้เอง/.test(wtHint()), /น้ำหนักเดิมของใบสั่งนี้/.test(wtHint())], ['1900', true, false]);

  // The birth weight corrected after Submit leaves the TPN calc. weight as it was (Pp, 2026-12-30: "แก้ไข birth weight
  // หรือ current weight ใหม่ได้โดยที่ไม่ไปรบกวน TPN cal weight"). Until then the order moved to it and Print was held (UP-C2).
  const printForm = () => !!require('./print-acks-helper.cjs').printFormTicked(container);
  for (const bw of [1800, 1400]) {
    s = rec(); mount({ ...DOCTOR, patient: { ...PT, bw }, editEntry: row(below), ...s });
    eq(`birth weight 1,600 → ${bw} g after Submit: still 1,600 g, nothing to submit, printable`, [calcWt(), phoneNote(), printForm()], ['1600', false, true]);
    eq('…and the form names both weights', new RegExp(`คงไว้ที่ 1,?600 g.*อัตโนมัติ = ${bw === 1800 ? '1,?800' : '1,?500'} g`).test(container.querySelector('.tpn-wt-manual')?.textContent || ''), true);
    setField('Current weight', 1505);
    eq('…Current weight corrected as well: still 1,600 g, the same order', [calcWt(), sameNote(), phoneNote()], ['1600', SAME, false]);
    await settle(submitBtn());
    eq('…sent as ฉบับ 1, the 1,600 g stored as typed, every printed figure as it was', [rev(s), ...weights(s), JSON.stringify(s.sent?.calcInput.printedFigures)],
      [1, 1505, 1505, 1600, 1600, JSON.stringify(below.calcInput.printedFigures)]);
  }
  s = rec(); mount({ ...DOCTOR, patient: { ...PT, bw: 2100 }, editEntry: row(below), ...s });
  eq('birth weight → 2,100 g, more than 20 % away: still 1,600 g, but the red weight line asks for a reason before Print',
    [calcWt(), hasAlert(FAR), printForm()], ['1600', true, false]);

  // The order's own typed weight, taken off and put back: the saved order again.
  s = rec(); mount({ ...DOCTOR, editEntry: row(typedWt), ...s });
  setField('TPN calc. weight', 1800); setField('TPN calc. weight', 1700);
  eq('1,700 g typed on the order, changed and typed back: nothing left to save', [calcWt(), phoneNote(), printForm()], ['1700', false, true]);

  // Submitted, corrected and submitted again without leaving the page.
  s = rec(); mount({ ...DOCTOR, editEntry: row(above), ...s });
  setField('Current weight', 1750); setField('TPN calc. weight', 1750); await settle(submitBtn());
  setField('Current weight', 1760);
  eq('re-dosed on 1,750 g and submitted, then corrected to 1,760 g: the 1,750 g just submitted', calcWt(), '1750');

  s = rec(); mount({ ...DOCTOR, editEntry: row(above), ...s });
  setField('Current weight', 1750); setField('TPN calc. weight', 1700); setField('10% Amino acid', 2.5);
  eq('the weight and a dose together: a new version', [sameNote(), phoneNote()], ['', true]);
  await settle(submitBtn());
  eq('…sent as ฉบับ 2', rev(s), 2);

  s = rec(); mount({ ...DOCTOR, editEntry: row(above), ...s });
  setField('Current weight', 2200); setField('TPN calc. weight', 1700);
  eq('1,700 g kept under a Current weight of 2,200 g: the weight line turns red', hasAlert(FAR), true);
  eq('…a red line no reason covers: not the same order', sameNote(), '');
  asked = 0; answer = 'dry weight, oedema';
  await settle(submitBtn());
  eq('…Submit asks its reason and sends ฉบับ 2', [asked, rev(s), s.sent?.calcInput.critOverride?.reason], [1, 2, 'dry weight, oedema']);
  answer = null;

  s = rec(); mount({ ...DOCTOR, editEntry: row(confirmed), ...s });
  setField('Current weight', 1550);
  asked = 0;
  await settle(submitBtn());
  eq('a confirmed critical order, weight corrected below birth weight: not asked again, ฉบับ 1, the stored reason sent',
    [asked, rev(s), JSON.stringify(s.sent?.calcInput.critOverride)], [0, 1, JSON.stringify(confirmed.calcInput.critOverride)]);

  s = rec(); mount({ ...DOCTOR, editEntry: row(farTyped), ...s });
  eq('the order whose reason names the weight line reopens with it', hasAlert(FAR), true);
  setField('Current weight', 1750);
  eq('2,200 → 1,750 g under the typed 1,700 g: the red line goes', [calcWt(), hasAlert(FAR)], ['1700', false]);
  eq('…the stored reason names a line no longer there: not the same order', sameNote(), '');
  await settle(submitBtn());
  eq('…sent as ฉบับ 2, without the old reason', [rev(s), s.sent?.calcInput.critOverride === undefined], [2, true]);

  // Vera, 2026-12-27: the weight line stays, and its gap grows. The title is the one the stored reason names,
  // but the reason was given for 23 %, not 51 %.
  s = rec(); mount({ ...DOCTOR, editEntry: row(farTyped), ...s });
  setField('Current weight', 3500);
  eq('2,200 → 3,500 g under the typed 1,700 g: the weight line is still red', [calcWt(), hasAlert(FAR)], ['1700', true]);
  eq('…its gap is another one: not the same order, and the phone line', [sameNote(), phoneNote()], ['', true]);
  asked = 0; answer = 'dry weight, anasarca';
  await settle(submitBtn());
  eq('…Submit asks the reason again and sends ฉบับ 2 with it', [asked, rev(s), s.sent?.calcInput.critOverride?.reason], [1, 2, 'dry weight, anasarca']);
  answer = null;

  // Vera, 2026-12-27 (third run): the DOL is worked out live and the backend compares it, so a date of
  // birth corrected after Submit makes the save a new version, and the panel must say so.
  s = rec(); mount({ ...DOCTOR, dol: 11, editEntry: row(below), ...s });
  setField('Current weight', 1550);
  eq('the order was saved on DOL 10 and the infant is now on DOL 11: not the same order, and the phone line', [sameNote(), phoneNote()], ['', true]);
  await settle(submitBtn());
  eq('…Submit sends ฉบับ 2 on DOL 11', [rev(s), s.sent?.dol, s.sent?.calcInput.dol], [2, 11, 11]);
  const dolMoved = s.sent;

  // …and the backstop: the server stored another number than the panel said.
  const newNote = () => (container.querySelector('.stored-new-version-note')?.textContent || '').replace(/\s+/g, ' ').trim();
  s = rec(); s.onUpdate = (id, lm, e) => { s.all.push(['update', id, lm, e]); return Promise.resolve({ ok: true, revised: true, entryId: 'e-rev', lastModified: 'lm-u', revisionNumber: 2, orderRev: 2 }); };
  mount({ ...DOCTOR, editEntry: row(below), ...s });
  setField('Current weight', 1550);
  eq('the panel says the same order, no note of a new version yet', [!!sameNote(), newNote()], [true, '']);
  await settle(submitBtn());
  eq('the server answers ฉบับ 2 to a save sent as ฉบับ 1: the doctor is told to phone the TPN room',
    [rev(s), /ฉบับที่ 2/.test(newNote()), /โทรแจ้งห้อง TPN/.test(newNote())], [1, true, true]);
  s = rec(); s.onUpdate = (id, lm, e) => { s.all.push(['update', id, lm, e]); return Promise.resolve({ ok: true, revised: true, entryId: 'e-rev', lastModified: 'lm-u', revisionNumber: 2, orderRev: 1 }); };
  mount({ ...DOCTOR, editEntry: row(below), ...s });
  setField('Current weight', 1550);
  await settle(submitBtn());
  eq('the server answers ฉบับ 1: no such note', [rev(s), newNote()], [1, '']);

  s = rec(); mount({ ...NURSE, editEntry: row(below), ...s });
  setField('Current weight', 1550);
  eq('a nurse account: no same-order line, and the doctor-submits line', [sameNote(), nurseNote()], ['', NURSE_TEXT]);
  await settle(submitBtn());
  eq('…her Submit saves nothing (I/O only, N1)', s.saves().length, 0);

  const oldRow = { ...below, constantsVersion: OLD_VERSION, calcInput: { ...below.calcInput, constantsVersion: OLD_VERSION } };
  s = rec(); mount({ ...DOCTOR, editEntry: row(oldRow), ...s });
  setField('Current weight', 1550);
  eq('an order computed before the calculation moved: not the same order', sameNote(), '');
  await settle(submitBtn());
  eq('…sent as ฉบับ 2', rev(s), 2);

  const { tpnWtG, ...noDosed } = below.calcInput;
  s = rec(); mount({ ...DOCTOR, editEntry: row({ ...below, calcInput: noDosed }), ...s });
  setField('Current weight', 1550);
  eq('a row from before the dosing weight was recorded cannot show it stayed: not the same order', sameNote(), '');
  await settle(submitBtn());
  eq('…sent as ฉบับ 2', rev(s), 2);

  s = rec(); mount({ ...DOCTOR, editEntry: row(below, { status: 'draft', published: '' }), ...s });
  setField('Current weight', 1550);
  eq('a draft has no version to keep: no line', sameNote(), '');

  section('§2 end to end · the real saves against the real backend');
  const g = boot();
  g.addStaff('doc@kcmh.test', 'doctor', 'Doctor-Password-1', { name: 'Dr Test' });
  g.addStaff('doc2@kcmh.test', 'doctor', 'Doctor-Password-2', { name: 'Dr Second' });
  g.addStaff('nurse@kcmh.test', 'nurse', 'Nurse-Password-1', { name: 'Nurse Test' });
  g.addStaff('rx@kcmh.test', 'pharmacy', 'Pharmacy-Password-1', { name: 'Rx Test' });
  const tok = (email, role) => withNow(NOON, () => g.session(email, role));
  const dt = tok('doc@kcmh.test', 'doctor'), d2 = tok('doc2@kcmh.test', 'doctor'), nt = tok('nurse@kcmh.test', 'nurse'), rt = tok('rx@kcmh.test', 'pharmacy');
  const at = (ms, t, body) => withNow(ms, () => g.post(Object.assign({ token: t }, body)));
  const register = (sid, bed, initials) => at(NOON, dt, { action: 'registerPatient', isNew: true, confirmDuplicate: true,
    patient: { ...PT, sessionId: sid, currentBed: bed, initials, ga: 32.1, sex: 'boys', dob: '2026-12-17',
      twinSuffix: '', status: 'Active', lengths: [], hcs: [], bedHistory: [], statusDate: '', multiplesCount: 0 } });
  const L = () => g.sheet('Daily_Log').data;
  const rowOf = (id) => L().find(r => r[25] === id);
  const ciOf = (id) => JSON.parse(rowOf(id)[24]);
  const FIG = [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 38];   // every figure column but D
  const figs = (id) => JSON.stringify(FIG.map(c => rowOf(id)[c]));
  const update = (ms, t, sid, cur, entry) => at(ms, t, { action: 'updateDailyNutrition', sessionId: sid, entryId: cur.entryId,
    expectedLastModified: cur.lastModified, entry });
  // A submitted and locked order, as the Calculator leaves it.
  const order = (sid, entry) => {
    const saved = at(NOON, dt, { action: 'logDailyNutrition', sessionId: sid, entry });
    const pub = at(NOON + 2000, dt, { action: 'publishLog', sessionId: sid, entryId: saved.entryId, expectedLastModified: saved.lastModified });
    return { entryId: saved.entryId, lastModified: pub.lastModified || saved.lastModified, publishedAt: pub.publishedAt };
  };
  // The real Calculator's save of `change` on the stored order.
  const calcSave = async (who, entry, stored, change) => {
    const r = rec();
    mount({ ...who, editEntry: { ...entry, entryId: stored.entryId, lastModified: stored.lastModified, ts: TODAY, revisionNumber: 1,
      published: stored.publishedAt, calcInput: ciOf(stored.entryId) }, ...r });
    change();
    await settle(submitBtn());
    return r.sent;
  };
  const HOUR = 3600000;

  register(PT.sessionId, 'NICU 3', 'WS');
  const first = order(PT.sessionId, below);
  eq('the doctor\'s real Submit lands and locks', [!!first.entryId, !!first.publishedAt], [true, true]);
  const stamp = ciOf(first.entryId);
  const sentWt = await calcSave({ userLabel: 'Dr Second (doc2@kcmh.test)', userEmail: 'doc2@kcmh.test' }, below, first, () => setField('Current weight', 1550));
  // Vera, 2026-12-27 (second run): the ward's own copy reads these until the next sync.
  eq('the Calculator sends whose order it stays and its Submit time, not the second doctor and now',
    [sentWt?.calcInput.orderBy, sentWt?.calcInput.orderAt, sentWt?.calcInput.orderRev], ['doc@kcmh.test', stamp.orderAt, 1]);
  const wt = update(NOON + 3 * HOUR, d2, PT.sessionId, first, sentWt);
  eq('another doctor corrects the weight to 1,550 g three hours later: it lands as a row of its own, the order\'s ฉบับ 1',
    [wt.ok, wt.revised, wt.orderRev], [true, true, 1]);
  eq('…column D and the order hold 1,550 g', [rowOf(wt.entryId)?.[3], ciOf(wt.entryId).curWtG, ciOf(wt.entryId).tpnWtG], [1550, 1550, 1600]);
  eq('…every other figure column and the sticker figures are the stored ones', figs(wt.entryId), figs(first.entryId));
  eq('…whose order it is, its ฉบับ and its time stay; AB names who corrected the weight',
    [ciOf(wt.entryId).orderBy, ciOf(wt.entryId).orderRev, ciOf(wt.entryId).orderAt, rowOf(wt.entryId)[27]],
    ['doc@kcmh.test', 1, stamp.orderAt, 'doc2@kcmh.test']);
  eq('…the row it replaces is superseded', !!rowOf(first.entryId)[37], true);
  const lock = at(NOON + 3 * HOUR + 2000, d2, { action: 'publishLog', sessionId: PT.sessionId, entryId: wt.entryId, expectedLastModified: wt.lastModified });
  let room = at(NOON + 4 * HOUR, rt, { action: 'pharmacyOrders', date: TODAY });
  let ord = (room.orders || []).find(o => o.sessionId === PT.sessionId);
  eq('the TPN room reads the same order: ฉบับ 1, the first doctor, the first Submit',
    [ord?.revision, ord?.prescriber, ord?.submittedAt], [1, 'Dr Test', first.publishedAt]);
  const cur1 = { entryId: wt.entryId, lastModified: lock.lastModified || wt.lastModified, publishedAt: lock.publishedAt };

  // Above birth weight on the stored order: a new version.
  const sentUp = await calcSave(DOCTOR, below, cur1, () => { setField('Current weight', 1650); setField('TPN calc. weight', 1650); });
  const up = update(NOON + 5 * HOUR, dt, PT.sessionId, cur1, sentUp);
  eq('the weight then corrected to 1,650 g, above birth weight: the backend stores ฉบับ 2, dosed on 1,650 g',
    [up.ok, up.orderRev, ciOf(up.entryId).tpnWtG, rowOf(up.entryId)[3]], [true, 2, 1650, 1650]);

  // A modified client: the weight-only payload carrying something else.
  const tries = [
    ['a figure column changed beside it (GIR)', (e) => ({ ...e, gir: e.gir + 1 })],
    ['a dose changed beside it', (e) => ({ ...e, calcInput: { ...e.calcInput, aaPerKg: 3 } })],
    ['a printed figure changed beside it', (e) => ({ ...e, calcInput: { ...e.calcInput, printedFigures: { ...e.calcInput.printedFigures, aaMl: '99' } } })],
    ['the sticker figures changed beside it', (e) => ({ ...e, printJson: { ...e.printJson, v: (e.printJson?.v || 0) + 1 } })],
    ['a Current weight above the dosing weight, nothing typed', (e) => ({ ...e, weight: 1700, calcInput: { ...e.calcInput, curWtG: 1700 } })],
    ['a typed TPN calc. weight that is not the dosing weight', (e) => ({ ...e, calcInput: { ...e.calcInput, tpnWtOverrideG: 1650 } })],
    ['column D not the order\'s Current weight', (e) => ({ ...e, weight: 1580 })],
    ['another dosing weight claimed', (e) => ({ ...e, calcInput: { ...e.calcInput, tpnWtG: 1550 } })],
    ['computed on other constants', (e) => ({ ...e, constantsVersion: OLD_VERSION, calcInput: { ...e.calcInput, constantsVersion: OLD_VERSION } })],
    ['a stop reported beside it', (e) => ({ ...e, calcInput: { ...e.calcInput, stops: ['CR-ROUTE-REQUIRED'] } })],
  ];
  // The rule itself, on the stored row: what updateDailyNutrition asks before it writes the stored order back.
  const sameOrder = (stored, entry) => g.sb._weightOnlyRevision(stored, entry) && g.sb._sameStoredFigures(stored, entry, true) && g.sb._sameStoredStops(stored, entry);
  let k = 0;
  for (const [label, tamper] of tries) {
    const sid = 'NF-90042' + (k++);
    register(sid, 'NICU ' + (4 + k), 'W' + k);
    const o = order(sid, below);
    if (k === 1) eq('the rule takes the Calculator\'s own weight-only save on a fresh order', sameOrder(rowOf(o.entryId), sentWt), true);
    const byRule = sameOrder(rowOf(o.entryId), tamper(sentWt));
    const res = update(NOON + HOUR, dt, sid, o, tamper(sentWt));
    const kept = res.ok === true && res.orderRev === 1;   // refused, or stored as a new version: either is not the same order
    eq(`a modified client · ${label}: not the same order by the rule, and never written as one`, [byRule, kept], [false, false]);
  }

  register('NF-900440', 'NICU 2', 'WN');
  const oN = order('NF-900440', below);
  const nurseTry = update(NOON + HOUR, nt, 'NF-900440', oN, sentWt);
  eq('a nurse account sending the same payload is refused (I/O only, N1)', nurseTry.error, NURSE_TEXT);

  // A stored row from before printedFigures: the figures cannot be shown equal.
  register('NF-900441', 'SCN 1', 'WO');
  const oO = order('NF-900441', below);
  { const r = rowOf(oO.entryId); const ci = JSON.parse(r[24]); delete ci.printedFigures; r[24] = JSON.stringify(ci); }
  const legacy = update(NOON + HOUR, dt, 'NF-900441', oO, sentWt);
  eq('a stored row with no printed figures: a new version (ฉบับ 2)', [legacy.ok, legacy.orderRev], [true, 2]);

  // The typed-weight way, end to end.
  register('NF-900442', 'SCN 2', 'WP');
  const oP = order('NF-900442', above);
  const sentTyped = await calcSave(DOCTOR, above, oP, () => { setField('Current weight', 1750); setField('TPN calc. weight', 1700); });
  const typed = update(NOON + HOUR, dt, 'NF-900442', oP, sentTyped);
  eq('1,700 → 1,750 g with the dosed 1,700 g typed: the same order, the typed weight stored',
    [typed.ok, typed.orderRev, rowOf(typed.entryId)?.[3], ciOf(typed.entryId).tpnWtOverrideG, ciOf(typed.entryId).tpnWtG], [true, 1, 1750, 1700, 1700]);
  eq('…its figures the stored ones', figs(typed.entryId), figs(oP.entryId));

  // Vera, 2026-12-27: the stored reason names the weight line, whose gap moves with Current weight.
  register('NF-900444', 'SCN 4', 'WR');
  const oR = order('NF-900444', farTyped);
  const grown = { ...farTyped, weight: 3500, calcInput: { ...ciOf(oR.entryId), curWtG: 3500 } };
  eq('the rule refuses a weight-only payload on an order whose reason names the weight line', sameOrder(rowOf(oR.entryId), grown), false);
  const far = update(NOON + HOUR, dt, 'NF-900444', oR, grown);
  eq('…and the backend stores it as a new version (ฉบับ 2)', [far.ok, far.orderRev], [true, 2]);
  eq('the backend and the Calculator name that line alike', g.sb.WEIGHT_LINE_TITLE, FAR);

  // Vera, 2026-12-27 (third run): the Calculator's save after the DOL moved, against the real backend.
  register('NF-900446', 'SCN 6', 'WD');
  const oD = order('NF-900446', below);
  const dm = update(NOON + HOUR, dt, 'NF-900446', oD, { ...dolMoved, calcInput: { ...dolMoved.calcInput } });
  eq('the save the Calculator sent as ฉบับ 2 after the DOL moved is stored as ฉบับ 2', [dm.ok, dm.orderRev], [true, 2]);

  // Vera's question, 2026-12-27 (second run): nothing typed and a Current weight under the dosed weight is
  // the same TPN only when the dosed weight is the birth weight (Patient_Registry D). Born 1,600 g, dosed
  // on a weighed 1,700 g: 1,650 g would be dosed on 1,650 g, whatever tpnWtG the payload carries.
  register('NF-900445', 'SCN 5', 'WB');
  const oB = order('NF-900445', above);
  const underDosed = { ...above, weight: 1650, calcInput: { ...ciOf(oB.entryId), curWtG: 1650, tpnWtOverrideG: 0 } };
  const ub = update(NOON + HOUR, dt, 'NF-900445', oB, underDosed);
  eq('a payload weighing 1,650 g under a dosed 1,700 g that is not the birth weight: a new version (ฉบับ 2)', [ub.ok, ub.orderRev], [true, 2]);
  eq('the toast\'s rule: a row of its own that kept the order\'s number is the same order',
    [D.savedSameOrder({ calcInput: { orderRev: 1 } }, { ok: true, revised: true, orderRev: 1 }),
     D.savedSameOrder({ calcInput: { orderRev: 1 } }, { ok: true, revised: true, orderRev: 2 }),
     D.savedSameOrder({ revisionNumber: 2 }, { ok: true, revised: true, orderRev: 2 }),
     D.savedSameOrder({ calcInput: { orderRev: 1 } }, { ok: true, revised: true }),
     D.savedSameOrder(null, { ok: true, revised: true, orderRev: 1 })], [true, false, true, false, false]);

  section('§3 the signer walk · a weight-only revision from before this rule is still a signed version');
  // Two rows as an older backend left them: the second a signed ฉบับ 2 that changed only the weight.
  register('NF-900443', 'SCN 3', 'WQ');
  const oQ = order('NF-900443', below);
  const v1 = rowOf(oQ.entryId);
  const v2 = v1.slice();
  { const ci = JSON.parse(v1[24]); ci.curWtG = 1550; ci.orderRev = 2; ci.orderBy = 'doc2@kcmh.test'; ci.orderAt = new Date(NOON + 6 * HOUR).toISOString();
    v2[3] = 1550; v2[24] = JSON.stringify(ci); v2[25] = 'old-v2'; v2[26] = ci.orderAt; v2[27] = 'doc2@kcmh.test';
    v2[33] = ci.orderAt; v2[35] = 2; v2[36] = oQ.entryId; v2[37] = ''; v1[37] = ci.orderAt; L().push(v2); }
  room = at(NOON + 7 * HOUR, rt, { action: 'pharmacyOrders', date: TODAY });
  ord = (room.orders || []).find(o => o.sessionId === 'NF-900443');
  eq('the TPN room reads it as ฉบับ 2, signed by the second doctor at the later time',
    [ord?.revision, ord?.prescriber, ord?.submittedAt], [2, 'Dr Second', v2[33]]);

  // Vera, 2026-12-27 (second run). Monday's length-and-HC reason given in this visit and not stored yet
  // (the save failed) makes the next save a new version: the panel must not promise the same ฉบับ.
  section('§4 a Monday: the reason for no length and HC given, the save failed');
  {
    const RealDate = Date, todayWas = D.todayLocal;
    const days = (D.GROWTH_WEEKDAY - new RealDate(RealDate.now() + 7 * 3600e3).getUTCDay() + 7) % 7;
    class GrowthDay extends RealDate {
      constructor(...a) { if (a.length === 0) super(RealDate.now() + days * 86400e3); else super(...a); }
      static now() { return RealDate.now() + days * 86400e3; }
    }
    global.Date = GrowthDay;
    const MONDAY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
    D.todayLocal = () => MONDAY;
    const born = new RealDate(Date.parse(MONDAY + 'T00:00:00Z') - 9 * 86400e3).toISOString().slice(0, 10);
    const PTM = { ...PT, status: 'Active', dob: born, admissionDate: born, lengths: [], hcs: [] };
    eq('the infant has no length or HC this week, and it is the growth day', D.weeklyGrowthMissing(PTM)?.missing, ['Length', 'HC']);
    s = rec();
    let failing = true; const stored = s.onUpdate;
    s.onUpdate = (id, lm, e) => failing ? (failing = false, Promise.resolve({ ok: false, error: 'synthetic network failure' })) : stored(id, lm, e);
    mount({ ...DOCTOR, patient: PTM, dol: 10, logDate: MONDAY, editEntry: row(below, { ts: MONDAY }), ...s });
    setField('Current weight', 1550);
    eq('1,500 → 1,550 g while the order is held: not the same order, and the phone line', [sameNote(), phoneNote()], ['', true]);
    asked = 0; answer = 'on HFOV, not measured';
    await settle(submitBtn());
    eq('Submit asks the reason, and the save fails', [asked, s.saves().length], [1, 0]);
    eq('…the reason is not stored yet: still not the same order, and the phone line', [sameNote(), phoneNote()], ['', true]);
    await settle(submitBtn());
    eq('…the next Submit sends ฉบับ 2 with the reason', [rev(s), s.sent?.calcInput.growthSkip?.reason], [2, 'on HFOV, not measured']);
    answer = null;
    global.Date = RealDate; D.todayLocal = todayWas;
  }

  // Pp, 2026-12-27: "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น". The log page sends one number.
  section('§5 the log page\'s correction · one number to the backend, the stored order with it, the same ฉบับ');
  {
    g.addStaff('scn.doc@kcmh.test', 'doctor', 'Doctor-Password-3', { name: 'Dr Scn', wards: 'SCN' });
    g.addStaff('admin@kcmh.test', 'admin', 'Admin-Password-1', { name: 'Admin Test', wards: '' });
    const st = tok('scn.doc@kcmh.test', 'doctor'), adt = tok('admin@kcmh.test', 'admin');
    const fix = (ms, t, sid, cur, w, more) => at(ms, t, Object.assign({ action: 'correctCurrentWeight', sessionId: sid, entryId: cur.entryId,
      expectedLastModified: cur.lastModified, curWtG: w }, more || {}));
    const rowsOf = (sid) => L().filter(r => r[1] === sid).length;
    const live = (id) => !rowOf(id)[37];
    const FIX = 'WeightFix';

    // Below birth weight: the dosed weight is the birth weight before and after.
    register('NF-900450', 'NICU 1', 'XA');
    const a = order('NF-900450', below);
    const aStamp = ciOf(a.entryId);
    const fa = fix(NOON + 3 * HOUR, d2, 'NF-900450', a, 1550, { entry: { ...below, gir: 99, calcInput: { ...below.calcInput, aaPerKg: 9 } } });
    eq('another doctor sends 1,550 g for an order weighed 1,500 g: a row of its own, the order\'s ฉบับ 1',
      [fa.ok, fa.revised, fa.orderRev, fa.weight, fa.tpnWtOverrideG], [true, true, 1, 1550, 0]);
    eq('…column D and the order hold 1,550 g, dosed on 1,600 g, nothing typed',
      [rowOf(fa.entryId)?.[3], ciOf(fa.entryId).curWtG, ciOf(fa.entryId).tpnWtG, ciOf(fa.entryId).tpnWtOverrideG], [1550, 1550, 1600, 0]);
    eq('…every other figure column and the sticker figures are the stored ones, whatever else the request carried', figs(fa.entryId), figs(a.entryId));
    eq('…the doses are the stored ones too', [ciOf(fa.entryId).aaPerKg, JSON.stringify(ciOf(fa.entryId).printedFigures)],
      [aStamp.aaPerKg, JSON.stringify(aStamp.printedFigures)]);
    eq('…whose order it is, its ฉบับ and its time stay; AB names who corrected the weight; it is submitted',
      [ciOf(fa.entryId).orderBy, ciOf(fa.entryId).orderRev, ciOf(fa.entryId).orderAt, rowOf(fa.entryId)[27], rowOf(fa.entryId)[14]],
      ['doc@kcmh.test', 1, aStamp.orderAt, 'doc2@kcmh.test', 'submitted']);
    eq('…the row it replaces is superseded', live(a.entryId), false);
    const fa2 = fix(NOON + 4 * HOUR, dt, 'NF-900450', fa, 1560);
    eq('corrected once more, to 1,560 g: still ฉบับ 1', [fa2.ok, fa2.orderRev, rowOf(fa2.entryId)?.[3]], [true, 1, 1560]);
    const aLock = at(NOON + 4 * HOUR + 2000, dt, { action: 'publishLog', sessionId: 'NF-900450', entryId: fa2.entryId, expectedLastModified: fa2.lastModified });
    room = at(NOON + 5 * HOUR, rt, { action: 'pharmacyOrders', date: TODAY });
    ord = (room.orders || []).find(o => o.sessionId === 'NF-900450');
    eq('the TPN room reads the same order: ฉบับ 1, the first doctor, the first Submit',
      [aLock.ok, ord?.revision, ord?.prescriber, ord?.submittedAt], [true, 1, 'Dr Test', a.publishedAt]);

    // Above birth weight: the dosed weight is kept as a typed one, up to 20 % from the automatic weight.
    register('NF-900451', 'SCN 7', 'XB');
    const b = order('NF-900451', above);
    const fb = fix(NOON + HOUR, dt, 'NF-900451', b, 1750);
    eq('1,700 → 1,750 g on an order dosed on 1,700 g: the same order, the dosed weight kept as typed',
      [fb.ok, fb.orderRev, fb.weight, fb.tpnWtOverrideG, rowOf(fb.entryId)?.[3], ciOf(fb.entryId).tpnWtOverrideG, ciOf(fb.entryId).tpnWtG],
      [true, 1, 1750, 1700, 1750, 1700, 1700]);
    eq('…its figures the stored ones', figs(fb.entryId), figs(b.entryId));
    s = rec(); mount({ ...DOCTOR, editEntry: { ...above, weight: 1750, entryId: fb.entryId, lastModified: fb.lastModified, ts: TODAY, revisionNumber: 2,
      calcInput: ciOf(fb.entryId) }, ...s });
    eq('…reopened in the Calculator: weighed 1,750 g, dosed on 1,700 g, no red weight line, nothing to save',
      [inputFor('Current weight')?.value, calcWt(), hasAlert(FAR), sameNote(), phoneNote()], ['1750', '1700', false, '', false]);
    const fb2 = fix(NOON + 2 * HOUR, dt, 'NF-900451', fb, 2125);
    eq('2,125 g, where 1,700 g is 20 % under the automatic weight: still the same order', [fb2.ok, fb2.orderRev, ciOf(fb2.entryId).tpnWtOverrideG], [true, 1, 1700]);
    const before = rowsOf('NF-900451');
    const fb3 = fix(NOON + 3 * HOUR, dt, 'NF-900451', fb2, 2126);
    eq('2,126 g, more than 20 %: refused, and it says to Submit in the Calculator',
      [fb3.ok, fb3.code, /เกิน 20%.*Calculator.*ฉบับใหม่/.test(fb3.error || '')], [undefined, FIX, true]);
    eq('…nothing was written: no new row, the order still current', [rowsOf('NF-900451'), live(fb2.entryId)], [before, true]);
    const fb4 = fix(NOON + 3 * HOUR, dt, 'NF-900451', fb2, 1650);
    eq('back to 1,650 g, under the dosed 1,700 g and above birth weight: the same order, 1,700 g kept as typed',
      [fb4.ok, fb4.orderRev, ciOf(fb4.entryId).tpnWtOverrideG, ciOf(fb4.entryId).tpnWtG], [true, 1, 1700, 1700]);
    const fb5 = fix(NOON + 4 * HOUR, dt, 'NF-900451', fb4, 1700);
    eq('to 1,700 g, the dosed weight itself: nothing typed any more', [fb5.ok, fb5.orderRev, ciOf(fb5.entryId).tpnWtOverrideG], [true, 1, 0]);

    // Who may.
    register('NF-900452', 'NICU 4', 'XC');
    const c = order('NF-900452', below);
    const n0 = rowsOf('NF-900452');
    const byNurse = fix(NOON + HOUR, nt, 'NF-900452', c, 1550);
    const byRx = fix(NOON + HOUR, rt, 'NF-900452', c, 1550);
    eq('a nurse account is refused, and a pharmacy account', [byNurse.code, byRx.ok === true], ['WeightFixRole', false]);
    const byScn = fix(NOON + HOUR, st, 'NF-900452', c, 1550);
    eq('a doctor whose wards do not hold the infant is refused by the ward check', [byScn.ok === true, byScn.code], [false, 'WardScope']);
    eq('…none of the three wrote anything', [rowsOf('NF-900452'), live(c.entryId), rowOf(c.entryId)[3]], [n0, true, 1500]);
    const byAdmin = fix(NOON + HOUR, adt, 'NF-900452', c, 1550);
    eq('an admin account may, as it may save an order', [byAdmin.ok, byAdmin.orderRev], [true, 1]);

    // What the number must be.
    register('NF-900453', 'SCN 8', 'XD');
    const d = order('NF-900453', below);
    const n1 = rowsOf('NF-900453');
    const bad = [[1550.5, 'not whole grams'], ['abc', 'not a number'], [undefined, 'missing'], [null, 'null'], [true, 'a boolean'], ['', 'empty'],
      [199, 'under 200 g'], [8001, 'over 8,000 g'], [-1550, 'negative'], [1500, 'the weight it already has']];
    eq('a weight that is ' + bad.map(x => x[1]).join(', ') + ': each refused',
      bad.map(([w]) => fix(NOON + HOUR, dt, 'NF-900453', d, w).code), bad.map(() => FIX));
    eq('…and nothing was written', [rowsOf('NF-900453'), live(d.entryId)], [n1, true]);
    const stale = fix(NOON + HOUR, dt, 'NF-900453', { entryId: d.entryId, lastModified: '2026-01-01T00:00:00.000Z' }, 1550);
    eq('a stale copy of the row: a conflict, nothing written', [stale.conflict, rowsOf('NF-900453')], [true, n1]);
    const okD = fix(NOON + HOUR, dt, 'NF-900453', d, '1550');
    const again = fix(NOON + 2 * HOUR, dt, 'NF-900453', d, 1560);
    eq('the row a correction replaced cannot be corrected again: a conflict', [okD.ok, again.conflict], [true, true]);

    // What cannot be corrected there: each refused, never stored as a new version.
    register('NF-900454', 'SCN 9', 'XE');
    const dr = at(NOON, dt, { action: 'logDailyNutrition', sessionId: 'NF-900454', entry: { ...below, status: 'draft' } });
    const onDraft = fix(NOON + HOUR, dt, 'NF-900454', dr, 1550);
    eq('a draft is refused: its weight is typed in the Calculator', [dr.ok, onDraft.code, /draft/.test(onDraft.error || ''), rowsOf('NF-900454')], [true, FIX, true, 1]);
    register('NF-900455', 'SCN 10', 'XF');
    const lg = order('NF-900455', below);
    { const r = rowOf(lg.entryId); const ci = JSON.parse(r[24]); delete ci.printedFigures; r[24] = JSON.stringify(ci); }
    const onLegacy = fix(NOON + HOUR, dt, 'NF-900455', lg, 1550);
    eq('a stored row with no printed figures is refused, not made ฉบับ 2', [onLegacy.code, rowsOf('NF-900455'), live(lg.entryId)], [FIX, 1, true]);
    register('NF-900456', 'SCN 11', 'XG');
    const lt = order('NF-900456', below);
    { const r = rowOf(lt.entryId); const ci = JSON.parse(r[24]); delete ci.tpnWtG; r[24] = JSON.stringify(ci); }
    const onNoDosed = fix(NOON + HOUR, dt, 'NF-900456', lt, 1550);
    eq('a stored row that does not record its dosing weight is refused', [onNoDosed.code, rowsOf('NF-900456')], [FIX, 1]);
    register('NF-900457', 'SCN 12', 'XH');
    const fr = order('NF-900457', farTyped);
    const onFar = fix(NOON + HOUR, dt, 'NF-900457', fr, 2100);
    eq('an order whose stored reason names the weight line is refused: that reason is asked again in the Calculator',
      [onFar.code, /Calculator.*ฉบับใหม่/.test(onFar.error || ''), rowsOf('NF-900457'), live(fr.entryId)], [FIX, true, 1, true]);
    // A birth weight corrected since Submit moves the automatic weight, not the order's (Pp, 2026-12-30). It was refused until then.
    register('NF-900458', 'SCN 13', 'XI');
    const bwMoved = order('NF-900458', below);
    const setBw = (v) => { g.sheet('Patient_Registry').data.find(r => r[0] === 'NF-900458')[3] = v; };
    setBw(2100);
    const onFarBw = fix(NOON + HOUR, dt, 'NF-900458', bwMoved, 1550);
    eq('dosed on 1,600 g, the birth weight since corrected to 2,100 g, more than 20 % away: refused, Submit in the Calculator',
      [onFarBw.code, /เกิน 20%.*Calculator/.test(onFarBw.error || ''), rowsOf('NF-900458'), live(bwMoved.entryId)], [FIX, true, 1, true]);
    setBw(1800);
    const onMoved = fix(NOON + HOUR, dt, 'NF-900458', bwMoved, 1550);
    eq('…corrected to 1,800 g: the same ฉบับ, still dosed on 1,600 g, kept as typed',
      [onMoved.ok, onMoved.orderRev, rowOf(onMoved.entryId)?.[3], ciOf(onMoved.entryId).tpnWtG, ciOf(onMoved.entryId).tpnWtOverrideG], [true, 1, 1550, 1600, 1600]);
    eq('…every printed figure as it was', JSON.stringify(ciOf(onMoved.entryId).printedFigures), JSON.stringify(below.calcInput.printedFigures));
    { const chkBw = (bw) => { const r = D.weightFixCheck({ ...PT, bw }, { ...below, entryId: 'x', lastModified: 'lm', ts: TODAY }, 1550); return [r.ok, !!r.closed, r.heldG ?? null]; };
      eq('…and data.js reads both alike', [chkBw(1800), chkBw(2100)], [[true, false, 1600], [false, false, null]]); }
    // A past day's weight (Pp, 2026-12-27: "ปุ่มแก้ให้แก้วันก่อนๆได้ด้วย"): three days on, the order of that day is
    // corrected the same way and stays on its own day.
    register('NF-900459', 'SCN 14', 'XJ');
    const old = order('NF-900459', below);
    const oldDay = String(rowOf(old.entryId)[0]);
    const later = fix(NOON + 72 * HOUR, dt, 'NF-900459', old, 1550);
    eq('three days later, that day\'s weight corrected to 1,550 g: the same ฉบับ, on the day it was written for',
      [later.ok, later.orderRev, rowOf(later.entryId)?.[3], String(rowOf(later.entryId)?.[0]), live(old.entryId)], [true, 1, 1550, oldDay, false]);
    eq('the backend and data.js draw the 20 % line at one figure', g.sb.WEIGHT_FIX_MAX_DIFF, D.TPN_WT_MANUAL_MAX_DIFF);
    const missing = at(NOON + HOUR, dt, { action: 'correctCurrentWeight', sessionId: 'NF-900457', expectedLastModified: fr.lastModified, curWtG: 2100 });
    eq('a request that names no row is refused', missing.ok === true, false);

    // The dialog's own reading (D.weightFixCheck) agrees with the backend on each of the above.
    const asRow = (e, over) => ({ ...e, entryId: 'x', lastModified: 'lm', ts: TODAY, ...over });
    const chk = (e, w) => { const r = D.weightFixCheck(PT, e, w); return [r.ok, !!r.closed, r.heldG === undefined ? null : r.heldG]; };
    eq('data.js reads them alike: 1,550 on the birth-weight order; 1,750, 2,125, 2,126 and 1,700 on the 1,700 g one',
      [chk(asRow(below), 1550), chk(asRow(above), '1750'), chk(asRow(above), 2125), chk(asRow(above), 2126), chk(asRow(above, { weight: 1750, calcInput: { ...above.calcInput, curWtG: 1750, tpnWtOverrideG: 1700 } }), 1700)],
      [[true, false, 0], [true, false, 1700], [true, false, 1700], [false, false, null], [true, false, 0]]);
    eq('…and what is refused: 1550.5, "abc", "", 199, 8001, the same weight',
      [1550.5, 'abc', '', 199, 8001, 1500].map(w => chk(asRow(below), w)[0]), [false, false, false, false, false, false]);
    eq('…and the rows it is closed on: a draft, no printed figures, no dosing weight, the weight line\'s reason, a carried row',
      [asRow(below, { status: 'draft' }), asRow(below, { calcInput: { ...below.calcInput, printedFigures: undefined } }),
       asRow(below, { calcInput: { ...below.calcInput, tpnWtG: undefined } }), asRow(farTyped), asRow(below, { carried: true })].map(e => chk(e, 1550)[1]),
      [true, true, true, true, true]);
  }

  section('§6 the log page · the button on a submitted row, for a doctor, and its dialog');
  {
    window.NEOFEED_FMT_DATE = (x) => x;
    vm.runInThisContext(babel.transformSync(R('log.jsx'), {
      presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: 'log.jsx', configFile: false, babelrc: false,
    }).code);
    const YESTERDAY = new Date(Date.parse(TODAY + 'T00:00:00Z') - 86400e3).toISOString().slice(0, 10);
    const eBelow = row(below), eAbove = row(above, { entryId: 'e0', ts: YESTERDAY });
    const eDraft = { ...below, status: 'draft', entryId: 'e-d', lastModified: 'lm-d', ts: new Date(Date.parse(TODAY + 'T00:00:00Z') - 2 * 86400e3).toISOString().slice(0, 10) };
    const DOL_E = D.entryDol(PT, eBelow);   // the row's DOL as the table works it out, from its date
    const calls = [], opened = [];
    let reply = { ok: true };
    const onCorrectWeight = (entry, w) => { calls.push([entry.entryId, w]); return Promise.resolve(reply); };
    const show = (props) => {
      act(() => { root.unmount(); });
      root = ReactDOM.createRoot(container);
      act(() => { root.render(React.createElement(window.DailyLog, { patient: PT, dol: 10, log: { [PT.sessionId]: [eBelow, eAbove, eDraft] },
        onEditEntry: (e) => opened.push(e.entryId), ...props })); });
    };
    const btns = () => [...container.querySelectorAll('.wt-fix-btn')];
    const dialog = () => container.querySelector('.weight-fix-modal');
    const text = (sel) => (dialog()?.querySelector(sel)?.textContent || '').replace(/\s+/g, ' ').trim();
    const saveBtn = () => [...(dialog()?.querySelectorAll('button') || [])].find(x => /บันทึกน้ำหนัก|กำลังบันทึก/.test(x.textContent)) || null;
    const type = (v) => { const input = dialog().querySelector('#weight-fix-input');
      act(() => { valueSetter.call(input, String(v)); input.dispatchEvent(new window.Event('input', { bubbles: true })); }); };

    show({});
    eq('no handler (a nurse, the TPN room): no button, the weights read as before', [btns().length, /1500/.test(container.textContent)], [0, true]);
    show({ onCorrectWeight });
    eq('a doctor: a button on each submitted row\'s weight, none on the draft', btns().map(x => x.getAttribute('aria-label')),
      [`แก้ Current weight DOL ${DOL_E} (1500 g)`, `แก้ Current weight DOL ${DOL_E - 1} (1700 g)`]);
    click(btns()[0]);
    eq('pressing it opens the dialog and does not open the order', [!!dialog(), opened.length, text('.weight-fix-now')], [true, 0, 'ตอนนี้ 1500 g · TPN calc. weight 1600 g']);
    eq('nothing typed: Save waits', saveBtn()?.disabled, true);
    type('1550.5');
    eq('1550.5: it says whole grams, Save waits', [text('.weight-fix-why'), saveBtn()?.disabled], ['Current weight ต้องเป็นตัวเลขจำนวนเต็ม (g)', true]);
    type('1550');
    eq('1550: it says the TPN calc. weight and every figure stay, the same ฉบับ, no Submit',
      [text('.weight-fix-same'), saveBtn()?.disabled], ['TPN calc. weight 1600 g เท่าเดิม ตัวเลข TPN ทุกตัวเท่าเดิม ยังเป็นฉบับเดิม ไม่ต้อง Submit ใหม่', false]);
    reply = { ok: false, error: 'synthetic refusal' };
    await settle(saveBtn());
    eq('the backend refuses: the dialog stays with the weight typed and says why',
      [calls.length, !!dialog(), dialog()?.querySelector('#weight-fix-input')?.value, text('.weight-fix-error')], [1, true, '1550', 'synthetic refusal']);
    reply = { ok: true };
    await settle(saveBtn());
    eq('saved: the handler got the row and 1550 as a number, and the dialog closed', [calls[1], !!dialog()], [['e1', 1550], false]);

    click(btns()[1]);
    type('1750');
    eq('the order dosed on 1,700 g, 1750 typed: it says the 1,700 g is kept and what the automatic weight would be',
      text('.weight-fix-same'), 'TPN calc. weight คงไว้ที่ 1700 g (น้ำหนักอัตโนมัติของ 1750 g คือ 1750 g) ตัวเลข TPN ทุกตัวเท่าเดิม ยังเป็นฉบับเดิม ไม่ต้อง Submit ใหม่');
    type('2126');
    eq('2126, more than 20 % away: it says to Submit in the Calculator, once, and Save waits',
      [/เกิน 20%.*Calculator.*ฉบับใหม่/.test(text('.weight-fix-why')), saveBtn()?.disabled, !!dialog().querySelector('.weight-fix-other')], [true, true, false]);
    const n2 = calls.length;
    await act(async () => { dialog().querySelector('#weight-fix-input').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    eq('…and Enter sends nothing', calls.length, n2);

    // The growth page's own weight of that day wins on the chart (D.weightSeries): say so.
    act(() => { root.unmount(); });
    root = ReactDOM.createRoot(container);
    act(() => { root.render(React.createElement(window.DailyLog, { patient: { ...PT, weights: [{ dol: 1, w: 1600 }, { dol: DOL_E, w: 1500 }] }, dol: 10,
      log: { [PT.sessionId]: [eBelow] }, onEditEntry() {}, onCorrectWeight })); });
    click(btns()[0]);
    type('1550');
    eq('a weight on the growth page for that day: the dialog says the chart reads that one',
      text('.weight-fix-measured'), `หน้า Growth ลงน้ำหนัก DOL ${DOL_E} ไว้ 1500 g และกราฟใช้ค่านั้น — แก้ที่หน้า Growth ด้วย`);

    // A row it is closed on says where to go and offers no box.
    act(() => { root.unmount(); });
    root = ReactDOM.createRoot(container);
    act(() => { root.render(React.createElement(window.DailyLog, { patient: PT, dol: 10, log: { [PT.sessionId]: [row(farTyped)] }, onEditEntry() {}, onCorrectWeight })); });
    click(btns()[0]);
    eq('an order whose reason names the weight line: the dialog says to correct it in the Calculator, with no box and no Save',
      [/Calculator.*ฉบับใหม่/.test(text('.weight-fix-closed')), !!dialog().querySelector('#weight-fix-input'), saveBtn()], [true, false, null]);
  }

  console.log(`\n${fail === 0 ? 'CURRENT WEIGHT, SAME ORDER 2026-12-27: ALL PASS' : `CURRENT WEIGHT, SAME ORDER 2026-12-27: ${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
