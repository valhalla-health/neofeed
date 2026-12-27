// Regression cover for the "TPN calculated weight" split (added after a
// ward request): Step 1 used to have one "Current weight" field that fed
// every dose calculation directly. That field now only records the actual
// measured weight — every per-kg dose is computed off a second, derived
// "TPN calc. weight" that floors at birth weight until the infant regains
// it (KCMH bedside convention: dosing per-kg off a still-falling post-natal
// nadir over/under-doses everything), then tracks current weight
// automatically once it clears birth weight.
//
// 2026-09-15: that derived field became EDITABLE (ward request) — the rule
// above still prefills it, but an attending can overrule the dosing weight,
// and typing the automatic figure back in clears the override rather than
// freezing the field at a value that merely matched it once. Sections #6-#8
// cover that; #1-#5 pin the automatic behaviour, which must not have changed.
//
// Same jsdom harness as verify-kcmh-factor.cjs / verify-bed-dol-io.cjs
// section 3: mounts the real <Calculator> and drives its actual inputs.
const fs = require('fs');
const vm = require('vm');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = require('path').join(__dirname, '..') + '/';

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = Object.is(got, want);
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(56)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  ok ? pass++ : fail++;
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
const root = ReactDOM.createRoot(container);

// The order form is deliberately withheld until an entry has actually been
// saved (`savedEntryId` in calculator.jsx) — printing an actionable PN order
// for a record that does not exist yet is the thing that guard prevents. A
// freshly-mounted, unsaved Calculator therefore has no #print-form at all.
//
// Sections #1/#2 below need BOTH: an unsaved mount (a new order, as the ward
// types it) and a saved one (so the order form renders). Rather than remounting the primary root mid-section and losing the
// state those assertions are still driving, read the order form from a separate
// root seeded with a saved shell entry at the weight under test.
const printContainer = document.createElement('div');
document.body.appendChild(printContainer);
const printRoot = ReactDOM.createRoot(printContainer);

function printTextAt(pt, curWtG) {
  act(() => {
    printRoot.render(React.createElement(window.Calculator, {
      key: 'print-' + curWtG,
      patient: pt, dol: 3,
      editEntry: { entryId: 'w-print', lastModified: 'lm-print', ts: '2026-08-20',
                   dol: 3, weight: curWtG, calcInput: { curWtG: curWtG, constantsVersion: window.NEOFEED_DATA.CONSTANTS_VERSION,
                     // A No TPN order is never printed (Pp, 2026-11-01), so the
                     // fixture is a small TPN order: 100 mL/kg of D12, AA 2.
                     route: 'central', totalTPN_mL: Math.round(Math.max(curWtG, pt.bw || 0) / 10), deadVol_mL: 0, dexPct: 12, aaPerKg: 2 } },
      baselineEntry: null, logDate: null,
      onLog(){}, onUpdate(){}, onSaved(){}, onWeightChange(){},
    }));
  });
  // By section #8 the primary root holds a saved, printable entry too, so the
  // document has TWO #print-form elements (the app itself only ever mounts one
  // Calculator). Match the id as an attribute: jsdom 29's selector engine
  // (@asamuzakjp/dom-selector 7, what npm picks on Node < 22.22.2) resolves a
  // scoped '#id' through the document's first element with that id and
  // returns null when it lies outside this root (2026-10-12).
  const form = printContainer.querySelector('[id="print-form"]');
  if (!form) throw new Error('print form did not render for curWtG=' + curWtG);
  return form.textContent.replace(/\s+/g, ' ');
}

const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
function fieldByLabel(labelText) {
  return [...container.querySelectorAll('.field')]
    .find((d) => d.querySelector('label')?.textContent.startsWith(labelText));
}
function setField(labelText, value) {
  const input = fieldByLabel(labelText)?.querySelector('input');
  if (!input) throw new Error('field not found: ' + labelText);
  act(() => {
    valueSetter.call(input, String(value));
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}
// "TPN calc. weight" used to be a read-only <div>; it is an <input> now, so
// its displayed value is read the same way as every other field.
function fieldValue(labelText) {
  const field = fieldByLabel(labelText);
  if (!field) throw new Error('field not found: ' + labelText);
  const input = field.querySelector('input');
  return input ? input.value : null;
}
const readOnlyValue = fieldValue;

// Every field in Step 1 + Intake/Output must carry a typed value before the
// Calculator will save (2026-09-15 required-field gate). A fresh form renders
// 0 as an empty box, so a test that only sets the weight can no longer reach
// the Save button — fill the rest explicitly, exactly as a user must.
const REQUIRED_LABELS = ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content'];
function fillRequired(values = {}) {
  REQUIRED_LABELS.forEach(l => setField(l, values[l] !== undefined ? values[l] : 0));
  // These orders have no TPN, so they are ticked "No TPN" and fed at least
  // 80 mL/kg/d (CR-NO-TPN-TICK, CR-NO-TPN-EN, Pp 2026-11-01): 30 mL × 8 is
  // 137-174 mL/kg/d at the weights used here.
  setField('Volume(mL/feed)', 30); setField('Frequency', 8);
  const box = container.querySelector('label.no-tpn-chk input');
  if (box && !box.checked) act(() => { box.click(); });
  // …and with Step 2's "เช็กนมแล้ว" ticked (CR-NO-TPN-MILK-CHECK, Pp 2026-12-27).
  const milk = container.querySelector('label.milk-check input');
  if (milk && !milk.checked) act(() => { milk.click(); });
}
function saveButton() {
  return [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit');
}

// ── #1: weight loss phase — current weight below birth weight ──────────────
console.log('\n── #1 below birth weight: TPN calc. weight floors at BW ──');
const patient = { sessionId: 'W-1', name: 'W', bw: 1500, currentBed: 'NICU 1', diagnosis: '-', weights: [] };
act(() => {
  root.render(React.createElement(window.Calculator, {
    patient, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-08-20',
    onLog(){}, onUpdate(){}, onSaved(){},
  }));
});
act(() => {
  container.querySelectorAll('.card-h.clickable').forEach((h) =>
    h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
});

setField('Current weight', 1380); // below BW 1500 — still in the post-natal nadir
eq('Current weight field shows what was typed', fieldByLabel('Current weight').querySelector('input').value, '1380');
eq('TPN calc. weight floors at birth weight', readOnlyValue('TPN calc. weight'), '1500');
// Until 2026-09-24 the typed weight was also handed to the patient strip as it
// was typed (onWeightChange), and this checked it was the actual weight, not
// the floor. The strip now shows only the recorded weight (D.currentWeight), so
// the Calculator hands nothing out; where the floor must never reach is the
// saved `weight` column, pinned below.
ok_('the Calculator hands no typed weight to the strip',
  !/\bonWeightChange\b/.test(fs.readFileSync(DIR + 'calculator.jsx', 'utf8')), 'onWeightChange is still in calculator.jsx');

// The order form must compute off the floored weight (1.5 kg), not 1.38 kg.
const printText1 = printTextAt(patient, 1380);
// Printed without trailing zeros since 2026-09-22 (Praew: "18.0 คือ 18"): 1.5, not 1.500.
ok_('print form uses the floored calc weight (1.5 Kg)', /Weight for calculation:\s*1\.5\s*Kg/.test(printText1), printText1);
ok_('print form flags the birth-weight floor', /birth weight/.test(printText1), printText1);

// ── #2: infant regains birth weight — TPN calc. weight tracks current ──────
console.log('\n── #2 at/above birth weight: TPN calc. weight tracks current ──');
setField('Current weight', 1500);
eq('exactly at BW counts as regained', readOnlyValue('TPN calc. weight'), '1500');
setField('Current weight', 1620);
eq('TPN calc. weight follows current weight once above BW', readOnlyValue('TPN calc. weight'), '1620');
const printText2 = printTextAt(patient, 1620);
ok_('print form now uses the real current weight (1.62 Kg)', /Weight for calculation:\s*1\.62\s*Kg/.test(printText2), printText2);
ok_('print form no longer flags the floor', !/birth weight/.test(printText2), printText2);

// Drop back below BW again — must re-floor, not stick at the last value seen
// above BW (this would be a stale-closure bug, not a deliberate "never look
// back down" rule).
setField('Current weight', 1490);
eq('dropping back below BW re-floors', readOnlyValue('TPN calc. weight'), '1500');

// ── #3: saved entry — Daily_Log weight is the ACTUAL weight ────────────────
console.log('\n── #3 saved entry weight column is the actual weight, not the floor ──');
setField('Current weight', 1380);
let saved = null;
act(() => {
  root.render(React.createElement(window.Calculator, {
    patient, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-08-20',
    onLog(entry) { saved = entry; return Promise.resolve({ ok: true, entryId: 'e-9', lastModified: 'lm-9' }); },
    onUpdate(){}, onSaved(){}, onWeightChange(){},
  }));
});
act(() => {
  container.querySelectorAll('.card-h.clickable').forEach((h) =>
    h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
});
setField('Current weight', 1380);
ok_('Save is blocked while required fields are blank', saveButton()?.disabled === true,
  { disabled: saveButton()?.disabled });
fillRequired({ 'Target fluid': 120 });
ok_('…and enabled once every required field is entered', saveButton()?.disabled === false,
  { disabled: saveButton()?.disabled });
act(() => {
  saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
});
eq('Daily_Log weight column is the actual current weight', saved && saved.weight, 1380);
ok_('saved calcInput has no bare "wtG" (birth-weight-floored) written as truth',
  saved && saved.calcInput && saved.calcInput.curWtG === 1380, saved && saved.calcInput);

// ── #4: no birth weight on record — never floors, just passes through ──────
console.log('\n── #4 patient with no bw recorded — no flooring possible ──');
const noBw = { sessionId: 'W-2', name: 'NoBW', currentBed: 'NICU 2', diagnosis: '-', weights: [] };
act(() => {
  root.render(React.createElement(window.Calculator, {
    patient: noBw, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-08-20',
    onLog(){}, onUpdate(){}, onSaved(){}, onWeightChange(){},
  }));
});
act(() => {
  container.querySelectorAll('.card-h.clickable').forEach((h) =>
    h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
});
setField('Current weight', 900);
eq('no bw on record → TPN calc. weight = current weight', readOnlyValue('TPN calc. weight'), '900');

// ── #5: backward compatibility — restoring a pre-migration saved entry ─────
// Entries saved before this change only have calcInput.wtG (the plain
// entered weight) — applyCalcInput must fall back to it as curWtG.
console.log('\n── #5 legacy calcInput.wtG restores as Current weight ──');
const legacyEntry = {
  entryId: 'e-legacy', ts: '2026-08-10', dol: 5, weight: 1400, lastModified: 'x',
  calcInput: { wtG: 1400, fluidTargetPerKg: 120, totalTPN_mL: 150, dexPct: 10 },
};
act(() => {
  root.render(React.createElement(window.Calculator, {
    patient, dol: 5, editEntry: legacyEntry, baselineEntry: null, logDate: null,
    onLog(){}, onUpdate(){ return Promise.resolve({ ok: true }); }, onSaved(){}, onWeightChange(){},
  }));
});
eq('legacy wtG restores into Current weight', fieldByLabel('Current weight').querySelector('input').value, '1400');
eq('TPN calc. weight re-derives (floors, bw=1500 > 1400)', readOnlyValue('TPN calc. weight'), '1500');

// ── #6: the field is editable, and the override drives every dose ─────────
console.log('\n── #6 TPN calc. weight is editable and overrides the rule ──');
act(() => {
  root.render(React.createElement(window.Calculator, {
    key: 'override', patient, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-08-20',
    onLog(){}, onUpdate(){}, onSaved(){}, onWeightChange(){},
  }));
});
act(() => {
  container.querySelectorAll('.card-h.clickable').forEach((h) =>
    h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
});
ok_('TPN calc. weight renders as an input, not a read-only box',
  !!fieldByLabel('TPN calc. weight')?.querySelector('input'), null);
setField('Current weight', 1380);              // below BW → auto floors to 1500
eq('prefill still floors at birth weight', fieldValue('TPN calc. weight'), '1500');
setField('TPN calc. weight', 1450);            // attending overrules the floor
eq('override sticks', fieldValue('TPN calc. weight'), '1450');
eq('Current weight is untouched by the override', fieldValue('Current weight'), '1380');

// The override must reach the doses, not just the box: Target fluid 100
// mL/kg/d × 1.450 kg = 145 mL/d, where the automatic 1.500 kg would give 150.
setField('Target fluid', 100);
const planText = [...container.querySelectorAll('.field-hint')]
  .map(d => d.textContent).find(t => /^= [\d,.]+ mL\/d$/.test(t)) || '';
ok_('doses are computed from the overridden weight (145 mL/d)', /=\s*145\s*mL\/d/.test(planText), planText);

// ── #7: typing the automatic figure back in clears the override ───────────
console.log('\n── #7 override releases back to automatic ──');
setField('TPN calc. weight', 1500);            // == the automatic figure
setField('Current weight', 1700);              // now above BW → auto tracks it
eq('field resumed tracking current weight', fieldValue('TPN calc. weight'), '1700');
setField('TPN calc. weight', 1650);
setField('Current weight', 1750);
eq('a real override does NOT track current weight', fieldValue('TPN calc. weight'), '1650');

// ── #8: the override round-trips through a saved entry ────────────────────
console.log('\n── #8 override is saved and restored with the entry ──');
let savedOverride = null;
fillRequired({ 'Target fluid': 120 });
act(() => {
  root.render(React.createElement(window.Calculator, {
    key: 'override', patient, dol: 3, editEntry: null, baselineEntry: null, logDate: '2026-08-20',
    onLog(entry) { savedOverride = entry; return Promise.resolve({ ok: true, entryId: 'e-ov', lastModified: 'lm-ov' }); },
    onUpdate(){}, onSaved(){}, onWeightChange(){},
  }));
});
act(() => { saveButton()?.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
eq('calcInput carries the override', savedOverride && savedOverride.calcInput.tpnWtOverrideG, 1650);
eq('Daily_Log weight column is still the MEASURED weight',
  savedOverride && savedOverride.weight, 1750);

act(() => {
  root.render(React.createElement(window.Calculator, {
    key: 'restore-ov', patient, dol: 3, logDate: null, baselineEntry: null,
    editEntry: { entryId: 'e-ov', lastModified: 'lm-ov', ts: '2026-08-20', dol: 3,
                 weight: 1750, calcInput: savedOverride.calcInput },
    onLog(){}, onUpdate(){ return Promise.resolve({ ok: true }); }, onSaved(){}, onWeightChange(){},
  }));
});
act(() => {
  container.querySelectorAll('.card-h.clickable').forEach((h) =>
    h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
});
eq('reopened entry restores the overridden calc weight', fieldValue('TPN calc. weight'), '1650');
eq('…and the measured weight alongside it', fieldValue('Current weight'), '1750');
// An entry saved before this field existed has no tpnWtOverrideG at all and
// must reopen on the automatic rule, not on a stray 0.
ok_('an entry with no override prints no manual-weight note',
  /กำหนดเอง/.test(printTextAt(patient, 1750)) === false, 'plain entry must not claim a manual weight');

console.log(`\n${fail === 0 ? 'TPN CALC WEIGHT: ALL PASS' : `TPN CALC WEIGHT: ${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
