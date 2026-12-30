// Required-field gate on the daily log (ward request, 2026-09-15).
//
// "บังคับลง log ทุกช่อง ถึงจะ save ได้" — every field in Step 1 (the fluid plan
// and both weights) and in the Intake / Output card must be filled in before
// an order can be saved. Steps 2-6 are deliberately outside the gate: a day
// with no lipid, no supplement and no enteral feed is a normal day, and a
// gate demanding a typed 0 in each of those boxes gets cleared by rote.
//
// The subtlety this file exists for: a fresh form renders 0 as an EMPTY box
// with a "0" placeholder, so a field nobody has touched is indistinguishable
// on screen from one somebody deliberately zeroed. The gate therefore asks
// for a non-empty box, not a non-zero value — which means a typed "0" has to
// survive the value-sync effect that re-renders the field (it did not, at
// first: the keystroke set the value to 0 and the effect wiped the box back
// to empty, leaving a field that could not be satisfied at all).
//
// Same jsdom harness as verify-tpn-calc-weight.cjs: mounts the real
// <Calculator> and drives its actual inputs.
const fs = require('fs');
const vm = require('vm');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = require('path').join(__dirname, '..') + '/';

let pass = 0, fail = 0;
function eq(name, got, want) {
  const yes = Object.is(got, want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${name.padEnd(56)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  yes ? pass++ : fail++;
}
function ok_(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name.padEnd(56)}${cond ? '' : '  ' + JSON.stringify(detail)}`);
  cond ? pass++ : fail++;
}

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
global.window = window;
global.document = window.document;
global.self = window;
global.HTMLElement = window.HTMLElement;
global.Element = window.Element;
global.Node = window.Node;
global.getComputedStyle = window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = clearTimeout;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;

vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;

function fieldByLabel(labelText) {
  return [...container.querySelectorAll('.field')]
    .find((d) => d.querySelector('label')?.textContent.startsWith(labelText));
}
function inputFor(labelText) {
  const input = fieldByLabel(labelText)?.querySelector('input');
  if (!input) throw new Error('field not found: ' + labelText);
  return input;
}
function setField(labelText, value) {
  const input = inputFor(labelText);
  act(() => {
    valueSetter.call(input, String(value));
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}
function blurField(labelText) {
  const input = inputFor(labelText);
  act(() => {
    input.dispatchEvent(new window.FocusEvent('focus', { bubbles: true }));
    input.dispatchEvent(new window.FocusEvent('blur', { bubbles: true }));
  });
}
const saveButton = () => [...container.querySelectorAll('button')]
  .find(b => ['Submit', 'บันทึก'].includes(b.textContent.trim()) || /กำลังบันทึก/.test(b.textContent));
const missingText = () => [...container.querySelectorAll('div')]
  .map(d => d.textContent).filter(t => /^ยังกรอกไม่ครบ/.test(t)).pop() || '';

const patient = { sessionId: 'RQ-1', name: 'RQ', bw: 1200, currentBed: 'NICU 1', diagnosis: '-', weights: [] };
// Every field the gate covers. "Target fluid" gets a real number; the rest are
// the zeros a quiet day legitimately has, which is exactly the case the gate
// is about.
const REQUIRED = ['Target fluid', 'Other IV', 'Drug volume', 'Current weight', 'Input', 'Urine output', 'Drain content'];

function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  act(() => {
    root.render(React.createElement(window.Calculator, {
      patient, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-09-15',
      onLog() { return Promise.resolve({ ok: true, entryId: 'e-1', lastModified: 'lm-1' }); },
      onUpdate() {}, onSaved() {}, onWeightChange() {}, ...props,
    }));
  });
  act(() => {
    container.querySelectorAll('.card-h.clickable').forEach((h) =>
      h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
  });
}

// ── #1 a fresh form cannot be saved ───────────────────────────────────────
console.log('\n── #1 a brand-new form is blocked until every field is entered ──');
mount({});
ok_('Save is disabled on an untouched form', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });
ok_('…and the form says which fields are missing', /Drug volume/.test(missingText()), missingText());
ok_('…naming the Intake/Output fields too', /Urine output/.test(missingText()), missingText());

// A field the form PREFILLS with a real number is already entered: the ward's
// rule is that nothing is left to a silent default, and a visible 130
// mL/kg/d is not silent. It is the zero-valued fields that trap, because a
// fresh 0 renders as an empty box — which is why exactly those are what the
// gate lists above.
ok_('a prefilled fluid plan counts as entered', !/Target fluid/.test(missingText()), missingText());
ok_('the weight is not prefilled, so it is asked for (2026-12-24)', /Current weight/.test(missingText()), missingText());

// Clearing a prefilled field puts it back in the list — prefill is a value,
// not a permanent exemption.
setField('Target fluid', '');
ok_('clearing the prefilled fluid plan re-blocks it', /Target fluid/.test(missingText()), missingText());
setField('Target fluid', 130);

// The weights: Current weight is typed, TPN calc. weight is derived from it,
// so entering the first satisfies both.
setField('Current weight', 1150);
ok_('entering Current weight also satisfies TPN calc. weight',
  !/TPN calc/.test(missingText()), missingText());
ok_('…but the form is still blocked by the I/O card', saveButton()?.disabled === true, missingText());

// ── #2 a typed 0 counts, and does not erase itself ────────────────────────
console.log('\n── #2 a deliberately-typed 0 satisfies the gate ──');
setField('Other IV', 0);
eq('the typed 0 stays in the box', inputFor('Other IV').value, '0');
blurField('Other IV');
eq('…and survives losing focus', inputFor('Other IV').value, '0');
ok_('…and no longer counts as missing', !/Other IV/.test(missingText()), missingText());

// Clearing it again puts the field back to blank — the gate must not be
// satisfiable by a value the user removed.
setField('Other IV', '');
eq('clearing the box empties it', inputFor('Other IV').value, '');
ok_('…and it counts as missing again', /Other IV/.test(missingText()), missingText());

// ── #3 filling everything releases the save ───────────────────────────────
console.log('\n── #3 Save unlocks once every field is entered ──');
REQUIRED.forEach(l => setField(l, l === 'Target fluid' ? 130 : l === 'Current weight' ? 1150 : 0));
eq('nothing left missing', missingText(), '');
// An order with no TPN is submitted with Step 3's "No TPN" ticked
// (CR-NO-TPN-TICK, Pp 2026-11-01): a rule of its own, not this gate.
// …and with Step 2's "เช็กนมแล้ว" ticked (CR-NO-TPN-MILK-CHECK, Pp 2026-12-27).
const tickMilk = () => { const b = container.querySelector('label.milk-check input'); if (b && !b.checked) act(() => { b.click(); }); };
const tickNoTpn = () => { act(() => { container.querySelector('label.no-tpn-chk input').click(); }); tickMilk(); };
ok_('…but an order with no TPN waits for "No TPN"', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });
tickNoTpn();
ok_('Save is enabled', saveButton()?.disabled === false, { disabled: saveButton()?.disabled });

let logged = null;
mount({ onLog(e) { logged = e; return Promise.resolve({ ok: true, entryId: 'e-2', lastModified: 'lm-2' }); } });
REQUIRED.forEach(l => setField(l, l === 'Target fluid' ? 130 : l === 'Current weight' ? 1150 : 0));
tickNoTpn();
// No feed with no TPN is below CR-NO-TPN-EN's bar, so Submit asks a reason.
window.prompt = () => 'NPO, on IV fluid';
act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
window.prompt = () => null;
ok_('a fully-entered order saves', !!logged, logged);
eq('…carrying the entered zeros, not nulls', logged && logged.ioOutput, 0);

// ── #4 the gate does not reach into Steps 2-6 ─────────────────────────────
console.log('\n── #4 Steps 2-6 are outside the gate ──');
// Nothing above touched the enteral feed, the TPN bag, the electrolytes or a
// single supplement, and the order still saved — that is the assertion. (Since
// 2026-11-01 it carries the "No TPN" tick and a reason: CR-NO-TPN-TICK and
// CR-NO-TPN-EN, rules of their own, not the required-field gate.)
ok_('an order with no enteral feed and no TPN still saved', !!logged, logged);
eq('…and records the NPO day as such', logged && logged.route, 'NPO');

// ── #5 reopening a saved entry does not demand re-typing its zeros ────────
console.log('\n── #5 a saved entry reopens satisfied ──');
mount({
  editEntry: { entryId: 'e-2', lastModified: 'lm-2', ts: '2026-09-15', dol: 3, weight: 1150,
               calcInput: logged.calcInput },
  logDate: null,
});
eq('stored zeros render as typed zeros', inputFor('Drain content').value, '0');
eq('nothing reads as missing', missingText(), '');
ok_('…so a correction elsewhere can be saved straight away',
  saveButton()?.disabled === false, { disabled: saveButton()?.disabled });

// ── #6 a fresh form for another patient starts blocked again ──────────────
// The "this box was typed into" flag is per form, not per component instance:
// yesterday's answer must not arrive pre-satisfied on the next infant.
console.log('\n── #6 the gate resets for the next patient ──');
mount({ patient: { ...patient, sessionId: 'RQ-2', name: 'RQ2' } });
ok_('Save is disabled again', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });
ok_('…with the same fields listed', /Urine output/.test(missingText()), missingText());
// Drain content is required only for an infant who has had a drain entered
// before (Pp, 2026-12-18) — § 8 below. This patient has no history.
ok_('…but Drain content is not one of them (no drain on record)', !/Drain content/.test(missingText()), missingText());

// ── #7 the Center Point entry is held to the same gate ────────────────────
// Center Point mounts this same <Calculator> with a `centerPoint` bridge that
// replaces onLog. The gate and the F1 critical-value stop both run before that
// branch (decision 2026-09-15), so neither can be skipped by saving through CP.
// The CP screen has no Intake / Output card (PR #57 review, finding 4), so its
// gate is Step 1 alone — verify-center-point-entry.cjs §3 covers that.
console.log('\n── #7 a Center Point save passes the same gate and F1 stop ──');
let cpSaved = null, cpLogged = null;
const centerPoint = {
  save(p) { cpSaved = p; return Promise.resolve({ sourceRecordId: 'cp-1', recordedAt: '2026-09-15T08:00:00Z' }); },
  review() {}, failed() {},
};
mount({ centerPoint, onLog(e) { cpLogged = e; return Promise.resolve({ ok: true, entryId: 'x', lastModified: 'x' }); } });
ok_('Save is disabled on an untouched CP form', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });
act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
eq('…and nothing reaches Center Point', cpSaved, null);

const CP_REQUIRED = REQUIRED.filter(l => !['Input', 'Urine output', 'Drain content'].includes(l));
CP_REQUIRED.forEach(l => setField(l, l === 'Target fluid' ? 130 : l === 'Current weight' ? 1150 : 0));
eq('Step 1 alone satisfies the CP gate', missingText(), '');
// Center Point's packet always carries a route, and a first order has none
// until one is pressed (Pp, 2026-10-21).
act(() => { [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent.trim() === 'Central')
  .dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
setField('Volume(mL/day)', 300);
setField('Dextrose final', 25);
const critAlerts = [...container.querySelectorAll('.calc-bottom .alert-row')].map(a => a.textContent);
ok_('the order carries a critical alert (GIR critically high)',
  critAlerts.some(t => /GIR critically high/.test(t)), critAlerts);
window.prompt = () => null;
act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
eq('a critical value with no reason does not reach CP', cpSaved, null);

window.prompt = () => 'attending aware';
act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
ok_('with a reason, the order saves through Center Point', !!cpSaved, cpSaved);
eq('…and never through the legacy onLog', cpLogged, null);

// ── #8 Drain content: required once a drain has been entered (Pp, 2026-12-18) ──
// "ถ้าไม่ใส่ สามารถ submit ได้ ถ้าเคยใส่ไปแล้ว ให้บังคับให้ใส่วันนั้น มีปุ่มเล็กๆ ว่าไม่มี
// drain ไว้ให้ติ๊กเหมือนไม่มี TPN"
console.log('\n── #8 Drain content is required only after a drain was entered ──');
const noDrainBox = () => container.querySelector('input[name="noDrain"]');
const clickBox = (el) => act(() => { el.click(); });
const fillAllButDrain = () => REQUIRED.filter(l => l !== 'Drain content')
  .forEach(l => setField(l, l === 'Target fluid' ? 130 : l === 'Current weight' ? 1150 : 0));
const earlier = (ts, drain) => ({ entryId: 'old-' + ts, lastModified: 'x', ts, status: 'submitted', dol: 2, weight: 1150,
  drainContent: drain, calcInput: { drainContent: drain, curWtG: 1150 } });
const submitIt = () => { window.prompt = () => 'NPO, on IV fluid';
  act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); window.prompt = () => null; };

// 8a. never had a drain: the box may stay empty, there is no tick, and Submit works.
let noHist = null;
mount({ entries: [earlier('2026-09-14', 0)], onLog(e) { noHist = e; return Promise.resolve({ ok: true, entryId: 'n-1', lastModified: 'n-1' }); } });
fillAllButDrain();
ok_('8a. no drain on record: the Drain box is not listed as missing', !/Drain content/.test(missingText()), missingText());
ok_('8a. …no "ไม่มี drain" tick is offered', noDrainBox() === null);
tickNoTpn();
ok_('8a. …and Save is enabled with the box empty', saveButton()?.disabled === false, { disabled: saveButton()?.disabled });
submitIt();
ok_('8a. …the order saves, drain 0, no noDrain flag', !!noHist && noHist.drainContent === 0 && !('noDrain' in noHist.calcInput), noHist && { d: noHist.drainContent, n: noHist.calcInput.noDrain });

// 8b. had a drain before: the box is required again, the tick answers it.
let withHist = null;
mount({ entries: [earlier('2026-09-14', 25)], onLog(e) { withHist = e; return Promise.resolve({ ok: true, entryId: 'h-1', lastModified: 'h-1' }); } });
fillAllButDrain();
ok_('8b. a drain entered before: Drain content is listed as missing', /Drain content/.test(missingText()), missingText());
ok_('8b. …the tick is offered', noDrainBox() !== null);
tickNoTpn();
ok_('8b. …and Save is blocked until it is answered', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });
clickBox(noDrainBox());
ok_('8b. ticking "ไม่มี drain" clears it from the list', !/Drain content/.test(missingText()), missingText());
eq('8b. …and shows 0 in the box', inputFor('Drain content').value, '0');
ok_('8b. …and Save is enabled', saveButton()?.disabled === false, { disabled: saveButton()?.disabled });
setField('Urine output', 5);
eq('8b. a typed Urine output keeps its value after the tick (only the Drain box remounts)', inputFor('Urine output').value, '5');
setField('Urine output', 0);
setField('Drain content', 40);
ok_('8b. typing a drain volume clears the tick', noDrainBox().checked === false);
ok_('8b. …and a typed volume satisfies the box', !/Drain content/.test(missingText()), missingText());
setField('Drain content', '');
ok_('8b. emptying the box puts it back in the list', /Drain content/.test(missingText()), missingText());
clickBox(noDrainBox());
clickBox(noDrainBox());
ok_('8b. unticking leaves it required again', /Drain content/.test(missingText()), missingText());
clickBox(noDrainBox());
submitIt();
ok_('8b. the ticked order saves with drain 0 and noDrain true', !!withHist && withHist.drainContent === 0 && withHist.calcInput.noDrain === true, withHist && { d: withHist.drainContent, n: withHist.calcInput.noDrain });

// 8c. a saved ticked order reopens ticked and satisfied.
mount({ entries: [earlier('2026-09-14', 25)],
  editEntry: { entryId: 'h-1', lastModified: 'h-1', ts: '2026-09-15', dol: 3, weight: 1150, calcInput: withHist.calcInput }, logDate: null });
ok_('8c. reopened: the tick is on', noDrainBox() && noDrainBox().checked === true);
eq('8c. …nothing reads as missing', missingText(), '');

// 8d. history is "up to this order's date": a drain entered AFTER a back-filled
// day does not make that day require one.
mount({ entries: [earlier('2026-09-20', 30)] });
fillAllButDrain();
ok_('8d. a later drain does not bind an earlier day', !/Drain content/.test(missingText()), missingText());

// 8f. unticking a reopened ticked order asks again (the stored 0 is the tick's, not a typed one).
mount({ entries: [earlier('2026-09-14', 25)],
  editEntry: { entryId: 'h-1', lastModified: 'h-1', ts: '2026-09-15', dol: 3, weight: 1150, calcInput: withHist.calcInput }, logDate: null });
clickBox(noDrainBox());
ok_('8f. reopened ticked order, unticked: Drain content is required again', /Drain content/.test(missingText()), missingText());
ok_('8f. …and Save is blocked', saveButton()?.disabled === true, { disabled: saveButton()?.disabled });

// 8g. a draft is not an order: a drain that only a draft carries does not bind later days.
mount({ entries: [{ ...earlier('2026-09-14', 30), status: 'draft' }] });
fillAllButDrain();
ok_('8g. a draft\'s drain does not make Drain content required', !/Drain content/.test(missingText()), missingText());
// 8e. the tick is on a doctor's day only per day: the next day starts unticked.
mount({ entries: [earlier('2026-09-14', 25)], baselineEntry: { ...withHist, entryId: 'h-1', ts: '2026-09-15', status: 'submitted', dol: 3, weight: 1150, calcInput: withHist.calcInput },
  logDate: '2026-09-16', dol: 4 });
ok_('8e. a new day borrows the plan but not yesterday\'s "ไม่มี drain"', noDrainBox() && noDrainBox().checked === false);

console.log(`\n${fail === 0 ? 'REQUIRED LOG FIELDS: ALL PASS' : `REQUIRED LOG FIELDS: ${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
