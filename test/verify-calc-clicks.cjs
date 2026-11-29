// verify-calc-clicks.cjs — every control in the calculator, clicked.
//
// The arithmetic harnesses type into fields; this one presses things. For each
// control it asserts three separate facts: the value it sets reaches the field
// it names, the control shows itself as chosen (an active chip, an `on`
// segment, a ticked box), and the figure that depends on it moves the way the
// label promises — a Mg vial switch has to change the mL, not just the button.
//
// Also the gates around a printed order, because they are clicks too: Print
// refused before a save, no Copy on a patient's order, Save disabled until Step 1 and Intake /
// Output are filled, a zero-volume bag refused, a critical value demanding a
// typed reason (cancelled, blank, then given), the second save updating the
// same row rather than appending, Delete behind its confirm, the prefill and
// draft banners, and the quick calc's narrower set.
//
// Dev-only deps as in test/README.md (react@18 react-dom@18 @babel/core
// @babel/preset-react jsdom).
// On the real growth day, run as the day after: that day holds the TPN order for its length and HC (never-growth-day.cjs).
require('./never-growth-day.cjs');
const fs = require('fs');
const { printFormTicked: __printFormTicked } = require('./print-acks-helper.cjs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + path.sep;
const R = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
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
const toasts = [];
global.showToast = (msg, type) => toasts.push({ msg, type });
let printed = 0; window.print = () => { printed++; };
let promptAnswer = 'sweep reason'; window.prompt = () => promptAnswer;
let confirmAnswer = true; const confirms = []; window.confirm = (m) => { confirms.push(m); return confirmAnswer; };
// See verify-calc-oracle.cjs: install the clipboard stub whichever shape
// jsdom and Node give us.
let copied = null;
const clipboardStub = { writeText: (t) => { copied = t; return Promise.resolve(); } };
try { Object.defineProperty(window.navigator, 'clipboard', { value: clipboardStub, configurable: true }); }
catch { try { window.navigator.clipboard.writeText = clipboardStub.writeText; } catch { /* left to fail loudly at the Copy assertion */ } }
try { Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true, writable: true }); } catch {}
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
{ const w = console.error; console.error = (...a) => { if (!/act\(|not wrapped|Not implemented/.test(String(a[0]))) w(...a); }; }
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(R(f), { presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: f, configFile: false, babelrc: false }).code);
}

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const selSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
let pass = 0, fail = 0;
const failures = [];
function ok(name, cond, detail) { if (cond) pass++; else { fail++; failures.push(`${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`); } }
function inputFor(label) {
  const field = [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label));
  if (field) return field.querySelector('input');
  const row = [...container.querySelectorAll('.salt-row-grid')].find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label));
  return row ? row.querySelector('input') : null;
}
function setField(label, value) {
  const input = inputFor(label); if (!input) throw new Error('field not found: ' + label);
  act(() => { input.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true })); valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
  act(() => { input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true })); });
}
// type one character at a time, the way a keyboard does
function typeChars(label, text) {
  const input = inputFor(label); if (!input) throw new Error('field not found: ' + label);
  act(() => { input.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true })); });
  let cur = '';
  for (const ch of text) {
    cur += ch;
    act(() => { valueSetter.call(input, cur); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
    cur = input.value;
  }
  act(() => { input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true })); });
}
const click = (el) => { if (!el) throw new Error('click target missing'); act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); };
const clickAsync = async (el) => { await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await new Promise(r => setTimeout(r, 5)); }); };
const btnExact = (txt) => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === txt);
const text = () => container.textContent.replace(/\s+/g, ' ');
const num = (s) => { const m = String(s ?? '').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };
// the preset-chips row that directly follows a field's wrapper
function chipsAfter(label) {
  const input = inputFor(label);
  let host = input.closest('.field') || input.closest('.salt-row-grid');
  let sib = host.nextElementSibling;
  while (sib && !sib.classList.contains('preset-chips')) sib = sib.nextElementSibling;
  return sib ? [...sib.querySelectorAll('button')] : [];
}

function mount(props = {}) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear(); toasts.length = 0; copied = null; printed = 0;
  const patient = { sessionId: 'CS-1', name: 'Sweep', initials: 'SW', bw: 1000, ga: 30, sex: 'girls',
    admissionDate: '2026-09-01', currentBed: 'SCN 3', diagnosis: '-', weights: [{ dol: 1, w: 1000 }], lengths: [], hcs: [] };
  const calls = { onLog: [], onUpdate: [], onDelete: [], onSaved: 0, weights: [] };
  act(() => {
    root.render(React.createElement(window.Calculator, {
      patient, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: null,
      userLabel: 'Dr Sweep (sweep@kcmh.test)', userEmail: 'sweep@kcmh.test',
      onLog: (e) => { calls.onLog.push(e); return Promise.resolve({ ok: true, entryId: 'srv-9', lastModified: '2026-09-23T02:00:00.000Z' }); },
      onUpdate: (id, lm, e) => { calls.onUpdate.push({ id, lm, e }); return Promise.resolve({ ok: true, lastModified: '2026-09-23T03:00:00.000Z' }); },
      onDelete: (x) => { calls.onDelete.push(x); return Promise.resolve({ ok: true }); },
      onSaved: () => { calls.onSaved++; }, onWeightChange: (w) => calls.weights.push(w),
      ...props,
    }));
  });
  return calls;
}
const openAll = () => click(btnExact('Open all'));

(async () => {
  // ── 1 · accordion ─────────────────────────────────────────────
  mount();
  const bodies = () => [...container.querySelectorAll('.accordion-body')];
  ok('6 step cards', bodies().length === 6, bodies().length);
  ok('only Step 1 open on arrival', bodies().filter(b => b.classList.contains('open')).length === 1);
  openAll();
  ok('Open all opens 6', bodies().filter(b => b.classList.contains('open')).length === 6);
  click(btnExact('Close all'));
  ok('Close all closes every step', bodies().filter(b => b.classList.contains('open')).length === 0);
  const heads = [...container.querySelectorAll('.card-h.clickable')];
  heads.forEach((h, i) => { click(h); ok(`header ${i + 1} opens its own card`, bodies()[i].classList.contains('open')); click(h); ok(`header ${i + 1} closes its own card`, !bodies()[i].classList.contains('open')); });
  openAll();
  // route toggle must not collapse Step 3
  click([...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === 'Peripheral'));
  ok('route toggle leaves Step 3 open', bodies()[2].classList.contains('open'));
  ok('Peripheral is on', [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === 'Peripheral').classList.contains('on'));
  click([...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === 'Central'));
  ok('Central is on', [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === 'Central').classList.contains('on'));

  // ── 2 · every preset chip sets its field and lights up ────────
  setField('Current weight', 1200);
  setField('Volume(mL/day)', 100);
  const chipGroups = [
    ['Target fluid', [60, 80, 100, 120, 150]],
    // 30 / 50 / 100 since 2026-09-28 (TPN team). 30 is clicked last, so the
    // dependents below still work on a 130 mL bag.
    ['ปริมาตรคาสาย', [50, 100, 30]],
    ['Dextrose final', [5, 7.5, 10, 12.5, 15]],
    ['Amino acid', [1.5, 2, 2.5, 3, 3.5]],
    ['20% lipid', [0.5, 1, 2, 3, 4]],
    ['20% NaCl', [1, 2, 3, 4]],
    ['Na Acetate', [1, 2, 3, 4]],
    ['Glycophos', [1, 2, 3, 4]],
    ['KCl', [1, 2, 3, 4]],
    ['K₂HPO₄', [1, 2, 3, 4]],
    ['MgSO₄', [2.5, 5, 7.5]],   // mg/kg/d since 2026-10-28 (were 0.2 / 0.4 / 0.6 mEq)
    ['10% Ca gluconate', [32, 60, 80, 100]],
    ['Iron', [2, 3, 4]],
    ['ปริมาณ elem Ca', [50, 80, 100, 120]],
    ['ปริมาณ elem P', [30, 40, 60]],
    ['Vitamin D', [400, 500, 600, 700]],
  ];
  for (const [label, values] of chipGroups) {
    const chips = chipsAfter(label);
    ok(`${label}: ${values.length} chips`, chips.length === values.length, chips.map(c => c.textContent));
    for (const v of values) {
      const chip = chipsAfter(label).find(c => num(c.textContent) === v);
      if (!chip) { ok(`${label} chip ${v} exists`, false); continue; }
      click(chip);
      const shown = inputFor(label).value;
      ok(`${label} chip ${v} → field shows ${v}`, shown === '' ? v === 0 : num(shown) === v, shown);
      ok(`${label} chip ${v} is the active chip`, chipsAfter(label).filter(c => c.classList.contains('active')).map(c => num(c.textContent)).join() === String(v));
    }
  }
  // the dependents of a few chips, as numbers
  click(chipsAfter('Glycophos').find(c => num(c.textContent) === 2));
  ok('Glycophos chip 2 (mEq Na) = 1 mmol P/kg', /→ P 1 mmol\/kg\/d = 31 mg\/kg\/d/.test(text()));
  // Typed by P (Pp, 2026-11-06): the P button switches the box and its chips
  // to mg P/kg/d, never the dose; switching back shows it in Na again.
  const glyBy = (t) => [...container.querySelectorAll('.glycophos-by button')].find(b => b.textContent === t);
  ok('Glycophos opens on Na', glyBy('Na')?.classList.contains('on') && !glyBy('P')?.classList.contains('on'));
  click(glyBy('P'));
  ok('P on: the label says ใส่เป็น P', /Glycophos® \(ใส่เป็น P\)/.test(text()));
  ok('P on: the same 1 mmol P/kg reads 31 mg in the box', inputFor('Glycophos').value === '31', inputFor('Glycophos').value);
  ok('P on: chips 15 / 30 / 45 / 60', chipsAfter('Glycophos').map(c => num(c.textContent)).join() === '15,30,45,60', chipsAfter('Glycophos').map(c => c.textContent));
  for (const v of [15, 30, 45, 60]) {
    click(chipsAfter('Glycophos').find(c => num(c.textContent) === v));
    ok(`P chip ${v} → field shows ${v}`, num(inputFor('Glycophos').value) === v, inputFor('Glycophos').value);
    ok(`P chip ${v} is the active chip`, chipsAfter('Glycophos').filter(c => c.classList.contains('active')).map(c => num(c.textContent)).join() === String(v));
  }
  // 60 mg P = 60/31 mmol = 1.94 mL/kg, bringing 3.87 mEq Na/kg
  ok('P 60 mg/kg → Na 3.87 mEq/kg/d · P 1.94 mmol/kg/d', /→ Na 3\.87 mEq\/kg\/d · P 1\.94 mmol\/kg\/d/.test(text()), container.querySelector('.glycophos-p')?.textContent);
  setField('Glycophos', 20);
  ok('P typed 20 → P 20 mg/kg/d = 0.65 mL/kg/d', /P 20 mg\/kg\/d = 0\.65 mL\/kg\/d · Na 1\.29 mEq\/kg\/d/.test(text()), text().match(/P [\d.]+ mg\/kg\/d = [^เ]*/)?.[0]);
  click(glyBy('Na'));
  ok('back on Na: 20 mg P reads 1.29 mEq Na (3 decimals at most)', inputFor('Glycophos').value === '1.29', inputFor('Glycophos').value);
  ok('back on Na: chips 1–4 again, none lit', chipsAfter('Glycophos').map(c => num(c.textContent)).join() === '1,2,3,4' && !chipsAfter('Glycophos').some(c => c.classList.contains('active')));
  click(chipsAfter('Glycophos').find(c => num(c.textContent) === 2));
  click(chipsAfter('Dextrose final').find(c => num(c.textContent) === 10));
  // 100 mL delivered, dead 30 (last chip set above was 30), D10 → 13 g in the bag → 26 mL D50W
  // The D50W mL (26 on this 130 mL bag) left the screen on 2026-11-06 (Pp: "Hide them all").
  ok('D10 chip: no D50W mL on screen', !/D50W: [\d.]+ mL/.test(text()), text().match(/D50W: [\d.]+ mL\/d/)?.[0]);

  // ── 3 · segmented toggles ─────────────────────────────────────
  setField('20% lipid', 2);
  for (const h of [16, 20, 24]) {
    click([...container.querySelectorAll('button')].find(b => b.textContent === `${h}h`));
    // 2 g/kg × 1.2 kg = 2.4 g = 12 mL SMOF + Vitalipid 4.8 mL, rounded down to 4 since 2026-10-28 = 16 mL
    // Since 2026-11-06 (Pp) the pump is set to 0.1 mL/hr, rounded up where the
    // nearest would run past 24 h, and g/kg/h is over the hours it actually runs.
    let want = Math.round(16 / h * 10 + 1e-9) / 10;
    if (!(want > 0) || 16 / want > 24 + 1e-9) want = Math.ceil(16 / h * 10 - 1e-9) / 10;
    const rate = num(text().match(/PUMP RATE([\d.]+)mL\/hr/)?.[1]);
    ok(`lipid over ${h}h → rate ${want}`, rate === want, rate);
    ok(`lipid over ${h}h → g/kg/h over ${(16 / want).toFixed(2)} h`, Math.abs(num(container.querySelector('.lipid-gkgh').textContent) - 2 / (16 / want)) <= 0.005 + 1e-9);
  }
  setField('MgSO₄', 4.861);   // 0.4 mEq/kg/d, typed in mg since 2026-10-28
  // KCMH stocks 10% MgSO₄ only (Praew, 2026-09-23): no vial choice, no 50% mL.
  const vialLbl = [...container.querySelectorAll('span')].find(s => s.textContent === 'Vial 10%');
  ok('MgSO₄ vial reads 10%, with no strength toggle', !!vialLbl && !vialLbl.parentElement.querySelector('.seg'));
  ok('no 50% MgSO₄ figure anywhere on the card', !/50% =|MgSO₄ 50%/.test(text()));
  // The vial's prepared mL (0.4 × 1.56 ÷ 0.812 → 0.8 mL) left the screen on
  // 2026-11-06 (Pp: not for doctors and nurses); the printed order still has it.
  ok('Mg 10% vial: no prepared mL on screen', !/→ 0\.8 mL\/d/.test(text()) && !/เตรียม [\d.]+ mL\/d/.test(text()), text().match(/→ [\d.]+ mL\/d/g));

  // ── 4 · checkboxes ────────────────────────────────────────────
  const chk = (start) => [...container.querySelectorAll('label.chk-label')].find(l => l.textContent.trim().startsWith(start)).querySelector('input');
  ok('Soluvit on by default', chk('Soluvit N').checked);
  ok('Peditrace on by default', chk('Peditrace').checked);
  act(() => { chk('Soluvit N').click(); });
  ok('Soluvit unticks → Additives shows —', /Soluvit N \(water-sol\.\)—/.test(text()));
  act(() => { chk('Soluvit N').click(); });
  act(() => { chk('Peditrace').click(); });
  ok('Peditrace unticks → Additives shows —', /Peditrace—/.test(text()));
  act(() => { chk('Peditrace').click(); });
  // MEN: 5 mL × 8 on 1.2 kg = 33 mL/kg/d — above 24 → warning, and fluid excludes it
  setField('Volume(mL/feed)', 5); setField('Frequency', 8);
  const prescribedBefore = num(text().match(/· Prescribed ([\d.]+) mL\/d/)?.[1]);
  act(() => { chk('MEN (trophic)').click(); });
  const prescribedAfter = num(text().match(/· Prescribed ([\d.]+) mL\/d/)?.[1]);
  ok('MEN tick removes the 40 mL feed from Prescribed', prescribedBefore - prescribedAfter === 40, [prescribedBefore, prescribedAfter]);
  ok('MEN above 24 mL/kg/d raises its warning', /MEN ticked above trophic volume/.test(text()));
  act(() => { chk('MEN (trophic)').click(); });
  ok('MEN untick restores Prescribed', num(text().match(/· Prescribed ([\d.]+) mL\/d/)?.[1]) === prescribedBefore);
  act(() => { chk('Munti-vim Drop').click(); });
  ok('Munti-vim tick shows in the supplement summary', /Munti-vim Drop1mL\/day/.test(text()));

  // ── 5 · selects: every option selectable and reflected ─────────
  const selWith = (v) => [...container.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === v));
  for (const [probe, label] of [['BM_20', 'feed'], ['FE_FERDEK', 'iron'], ['CA_CACO3_350', 'oral Ca'], ['PO4_PHOSPHATE', 'oral PO4']]) {
    const sel = selWith(probe);
    for (const o of [...sel.options]) {
      act(() => { selSetter.call(sel, o.value); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
      ok(`${label} select → ${o.value}`, selWith(probe).value === o.value);
    }
  }
  // every feed in the select has a composition behind it
  const feedKeys = [...selWith('BM_20').options].map(o => o.value);
  ok('every feed option has an EN_DB entry', feedKeys.every(k => D.EN_DB[k] && D.EN_DB[k].kcal > 0), feedKeys);

  // ── 6 · Volume ↔ Rate, typed a key at a time ──────────────────
  typeChars('Rate', '4.1');
  ok('Rate 4.1 → Volume 98.4 (no float tail)', inputFor('Volume(mL/day)').value === '98.4', inputFor('Volume(mL/day)').value);
  typeChars('Volume(mL/day)', '120');
  ok('Volume 120 → Rate 5', inputFor('Rate').value === '5', inputFor('Rate').value);
  typeChars('Volume(mL/day)', '100');
  ok('Volume 100 → Rate 4.2 (the pump at 0.1 mL/hr, 2026-11-06)', inputFor('Rate').value === '4.2', inputFor('Rate').value);
  typeChars('Dextrose final', '12.5');
  ok('typed 12.5 stays 12.5', inputFor('Dextrose final').value === '12.5');
  typeChars('Amino acid', '0.05');
  ok('typed 0.05 keeps its leading zero', inputFor('Amino acid').value === '0.05');
  typeChars('Amino acid', '-3');
  ok('a minus sign is refused', inputFor('Amino acid').value === '3');
  typeChars('Amino acid', '3..5');
  ok('a second decimal point is dropped', inputFor('Amino acid').value === '3.5');
  typeChars('Amino acid', '3');

  // ── 7 · TPN calc. weight override and "ใช้ค่าอัตโนมัติ" ─────────
  setField('Current weight', 900);   // below BW 1000 → auto 1000
  ok('auto dosing weight floors at BW', inputFor('TPN calc. weight').value === '1000');
  setField('TPN calc. weight', 950);
  ok('override shows ⚠ แก้เอง', /⚠ แก้เอง · อัตโนมัติ = 1000 g/.test(text()));
  click(btnExact('ใช้ค่าอัตโนมัติ'));
  ok('ใช้ค่าอัตโนมัติ returns to 1000', inputFor('TPN calc. weight').value === '1000' && !/⚠ แก้เอง/.test(text()));
  setField('TPN calc. weight', 1000);
  ok('typing the automatic figure is not an override', !/⚠ แก้เอง/.test(text()));
  setField('Current weight', 1200);
  ok('above BW, dosing weight follows current weight', inputFor('TPN calc. weight').value === '1200');

  // ── 8 · Save / Print / Delete gates ──────────────────────────
  const calls = mount();
  openAll();
  printed = 0; toasts.length = 0;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  await act(async () => { await new Promise(r => setTimeout(r, 10)); });
  ok('Print before saving is refused with a toast', printed === 0 && toasts.some(t => /บันทึกคำสั่งให้สำเร็จก่อนพิมพ์/.test(t.msg)), toasts);
  // A patient's order leaves only as the printed form (Pp, 2026-10-28).
  const copyBtn = () => [...container.querySelectorAll('button')].find(b => /Copy Order|คัดลอก/.test(b.textContent));
  ok('a patient\'s order has no Copy button', !copyBtn(), copyBtn()?.textContent);
  ok('Save disabled while Step 1 / I/O are blank', btnExact('Submit').disabled === true);
  for (const [l, v] of [['Current weight', 1200], ['Target fluid', 150], ['Other IV', 0], ['Drug volume', 0], ['Urine output', 60], ['Drain content', 0]]) setField(l, v);
  setField('Volume(mL/day)', 150); setField('Dextrose final', 10); setField('Amino acid', 3);
  // An infant's first order has no route until one is pressed (Pp, 2026-10-21).
  ok('Save disabled while the first order has no route', btnExact('Submit').disabled === true);
  click([...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === 'Central'));
  ok('Save enabled once every required box is filled', btnExact('Submit').disabled === false, [...container.querySelectorAll('div')].map(d => d.textContent).filter(t => /^ยังกรอกไม่ครบ/.test(t)).pop());
  // zero-volume bag blocks Save
  setField('Volume(mL/day)', 0);
  ok('ingredients with TPN volume 0 disable Save', btnExact('Submit').disabled === true && /ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง/.test(text()));
  setField('Volume(mL/day)', 150);
  // a critical alert: Save asks for a reason; cancelling does not save
  setField('KCl', 6);   // IV K 6 mEq/kg/d > 5.0 hard limit (3.5 until 2026-10-27)
  promptAnswer = null;
  await clickAsync(btnExact('Submit'));
  ok('cancelled critical reason → nothing saved', calls.onLog.length === 0 && toasts.some(t => /ต้องระบุเหตุผลก่อน/.test(t.msg)));
  promptAnswer = '   ';
  await clickAsync(btnExact('Submit'));
  ok('blank critical reason → nothing saved', calls.onLog.length === 0);
  promptAnswer = 'renal loss, K 2.9';
  await clickAsync(btnExact('Submit'));
  ok('reason given → saved once', calls.onLog.length === 1);
  ok('the override travels with the order', calls.onLog[0]?.calcInput?.critOverride?.reason === 'renal loss, K 2.9'
    && calls.onLog[0].calcInput.critOverride.alerts.includes('Potassium critically out of range'), calls.onLog[0]?.calcInput?.critOverride);
  printed = 0;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  await act(async () => { await new Promise(r => setTimeout(r, 30)); });
  ok('Print waits for a tick per red alert (2026-11-12)', printed === 0 && toasts.some(t => /ติ๊กรับทราบค่าวิกฤตทุกข้อก่อนพิมพ์/.test(t.msg)));
  act(() => { container.querySelectorAll('.print-ack input[type=checkbox]').forEach(b => b.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  await act(async () => { await new Promise(r => setTimeout(r, 30)); });
  ok('Print after saving and ticking prints', printed === 1);
  ok('print form carries the override', /สั่งทั้งที่มีค่าวิกฤต: .*Potassium critically out of range/.test(__printFormTicked(container)?.textContent || ''));
  ok('…nor once it is saved and printable', !copyBtn(), copyBtn()?.textContent);
  // edit after save → dirty → print refused, second save updates the same row
  setField('KCl', 4);
  ok('an edit after saving marks the form unsaved', /มีการแก้ไขที่ยังไม่ได้บันทึก/.test(text()));
  ok('the print form is withdrawn while unsaved', !__printFormTicked(container));
  printed = 0; toasts.length = 0;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  await act(async () => { await new Promise(r => setTimeout(r, 10)); });
  ok('Print while unsaved is refused', printed === 0 && toasts.length > 0);
  promptAnswer = 'renal loss, K 2.9';
  await clickAsync(btnExact('Submit'));
  ok('second Save updates the same row (no duplicate)', calls.onLog.length === 1 && calls.onUpdate.length === 1 && calls.onUpdate[0].id === 'srv-9');
  // Delete: only when onDelete was given and the row exists
  confirmAnswer = false;
  click(btnExact('ลบบันทึกนี้'));
  ok('Delete cancelled at confirm → nothing deleted', calls.onDelete.length === 0);
  confirmAnswer = true;
  click(btnExact('ลบบันทึกนี้'));
  ok('Delete confirmed → onDelete with this entry', calls.onDelete.length === 1 && calls.onDelete[0].entryId === 'srv-9');
  // no onDelete prop → no delete button
  mount({ onDelete: undefined });
  ok('no delete button without admin permission', !btnExact('ลบบันทึกนี้'));

  // ── 9 · Dismiss on the prefill banner, draft restore / discard ─
  window.localStorage.setItem('neofeed_calc_CS-1', JSON.stringify({ curWtG: 1111, fluidTargetPerKg: 140, totalTPN_mL: 90, dexPct: 10, dol: 9, savedAt: new Date().toISOString() }));
  act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
  act(() => { root.render(React.createElement(window.Calculator, { patient: { sessionId: 'CS-1', name: 'Sweep', bw: 1000, admissionDate: '2026-09-01', currentBed: 'SCN 3', weights: [{ dol: 1, w: 1000 }] }, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: null, userLabel: 'Dr Sweep (sweep@kcmh.test)', userEmail: 'sweep@kcmh.test', onLog() {}, onUpdate() {}, onSaved() {}, onWeightChange() {} })); });
  // The plan comes from this browser's last submission; the weight is the one
  // on record (D.currentWeight — the strip's), since 2026-09-24: a browser's
  // copy is not where the infant's weight lives.
  ok('previous submission prefills the form', inputFor('Target fluid').value === '140' && /Prefilled from previous submission/.test(text()));
  ok('…with the recorded weight, not the browser copy\'s', inputFor('Current weight').value === '1000');
  click([...container.querySelectorAll('button')].find(b => b.textContent === 'Dismiss'));
  ok('Dismiss hides the prefill banner', !/Prefilled from previous submission/.test(text()));
  // a draft typed by this user is offered back; restore brings its values
  const today = D.todayLocal();
  window.localStorage.setItem(`neofeed_draft_CS-1_${today}`, JSON.stringify({ curWtG: 1234, fluidTargetPerKg: 155, totalTPN_mL: 88, savedAt: new Date().toISOString(), by: 'sweep@kcmh.test', baseLastModified: null }));
  act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
  act(() => { root.render(React.createElement(window.Calculator, { patient: { sessionId: 'CS-1', name: 'Sweep', bw: 1000, admissionDate: '2026-09-01', currentBed: 'SCN 3', weights: [{ dol: 1, w: 1000 }] }, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: null, userLabel: 'Dr Sweep (sweep@kcmh.test)', userEmail: 'sweep@kcmh.test', onLog() {}, onUpdate() {}, onSaved() {}, onWeightChange() {} })); });
  ok('own draft is offered', /มีข้อมูลที่กรอกค้างไว้แต่ยังไม่ได้บันทึก/.test(text()));
  click(btnExact('กู้คืน'));
  ok('กู้คืน restores the draft', inputFor('Current weight').value === '1234' && inputFor('Target fluid').value === '155');
  window.localStorage.setItem(`neofeed_draft_CS-1_${today}`, JSON.stringify({ curWtG: 1234, savedAt: new Date().toISOString(), by: 'sweep@kcmh.test' }));
  act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
  act(() => { root.render(React.createElement(window.Calculator, { patient: { sessionId: 'CS-1', name: 'Sweep', bw: 1000, admissionDate: '2026-09-01', currentBed: 'SCN 3', weights: [{ dol: 1, w: 1000 }] }, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: null, userLabel: 'Dr Sweep (sweep@kcmh.test)', userEmail: 'sweep@kcmh.test', onLog() {}, onUpdate() {}, onSaved() {}, onWeightChange() {} })); });
  click(btnExact('ทิ้ง'));
  ok('ทิ้ง discards the draft', !/มีข้อมูลที่กรอกค้างไว้/.test(text()) && window.localStorage.getItem(`neofeed_draft_CS-1_${today}`) === null);

  // ── 10 · Quick calc (scratch): no save, copy works, print refused ─
  act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
  act(() => { root.render(React.createElement(window.Calculator, { patient: { sessionId: null, bw: 0, weights: [] }, dol: 5, scratch: true, editEntry: null, baselineEntry: null, previousEntry: null, logDate: null, userLabel: '', userEmail: '' })); });
  ok('quick calc has no Save button', !btnExact('Submit'));
  ok('quick calc has no Intake/Output card', !inputFor('Urine output'));
  click(btnExact('Open all'));
  setField('Current weight', 2000); setField('Volume(mL/day)', 200); setField('Dextrose final', 10);
  copied = null; toasts.length = 0; confirms.length = 0;
  await clickAsync([...container.querySelectorAll('button')].find(b => /คัดลอกผลคำนวณ/.test(b.textContent)));
  ok('quick calc copies a non-order text', typeof copied === 'string' && /ไม่ใช่คำสั่งการรักษา/.test(copied) && !/NeoFeed ID/.test(copied));
  // The text says it is not an order, so neither do its prompts (Vera, PR #180).
  ok('…its toast says คัดลอกผลคำนวณแล้ว, not "Order copied"', toasts.some(t => t.msg === 'คัดลอกผลคำนวณแล้ว') && !toasts.some(t => /order/i.test(t.msg)), toasts);
  ok('…and the empty-step confirm asks คัดลอกผลคำนวณต่อไปหรือไม่?', confirms.length > 0 && confirms.every(m => /คัดลอกผลคำนวณต่อไปหรือไม่\?/.test(m) && !/order/i.test(m)), confirms);
  printed = 0; toasts.length = 0;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  await act(async () => { await new Promise(r => setTimeout(r, 10)); });
  ok('quick calc refuses to print', printed === 0 && toasts.some(t => /พิมพ์ใบสั่ง TPN ไม่ได้/.test(t.msg)));

  // ── Glycophos by P: back to Na on the next infant, and the changes list (Vera, 2026-11-06) ──
  {
    mount();
    const glyBy = (t) => [...container.querySelectorAll('.glycophos-by button')].find(b => b.textContent === t);
    click(btnExact('Open all'));
    click(glyBy('P'));
    setField('Glycophos', 30);
    ok('infant A: P on, 30 mg typed', glyBy('P')?.classList.contains('on') && inputFor('Glycophos').value === '30');
    // The header's "Switch patient" re-renders the same mounted Calculator with another infant.
    const infantB = { sessionId: 'CS-2', name: 'Other', initials: 'OT', bw: 1000, ga: 30, sex: 'girls',
      admissionDate: '2026-09-01', currentBed: 'SCN 4', diagnosis: '-', weights: [{ dol: 1, w: 1000 }], lengths: [], hcs: [] };
    const props = (patient, previousEntry = null) => ({ patient, dol: 10, editEntry: null, baselineEntry: null, previousEntry, logDate: null,
      userLabel: 'Dr Sweep (sweep@kcmh.test)', userEmail: 'sweep@kcmh.test', onLog() { return Promise.resolve({ ok: true }); },
      onUpdate() { return Promise.resolve({ ok: true }); }, onDelete() { return Promise.resolve({ ok: true }); }, onSaved() {}, onWeightChange() {} });
    act(() => { root.render(React.createElement(window.Calculator, props(infantB))); });
    ok('infant B: Glycophos is back on Na', glyBy('Na')?.classList.contains('on') && !glyBy('P')?.classList.contains('on'));
    ok('infant B: the label says ใส่เป็น Na and the chips are 1–4', /Glycophos® \(ใส่เป็น Na\)/.test(text()) && chipsAfter('Glycophos').map(c => num(c.textContent)).join() === '1,2,3,4');
    setField('Glycophos', 2);
    ok('infant B: a habitual 2 is 2 mEq Na = 1 mmol P/kg', /→ P 1 mmol\/kg\/d = 31 mg\/kg\/d/.test(text()), container.querySelector('.glycophos-p')?.textContent);
    // The other half of the reset: the same infant, another saved order opened.
    click(glyBy('P'));
    const saved = { entryId: 'e-gly', lastModified: 'lm-gly', ts: '2026-09-22', weight: 1000, status: 'submitted', calcInput: { totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, glycophosP: 1, route: 'central' } };
    act(() => { root.render(React.createElement(window.Calculator, { ...props(infantB), editEntry: saved })); });
    ok('another order opened: Glycophos is back on Na, chips 1–4', glyBy('Na')?.classList.contains('on') && chipsAfter('Glycophos').map(c => num(c.textContent)).join() === '1,2,3,4');

    // CR-GLYCO-UNIT-HABIT's low line, which only the P button reaches (Pp, 2026-11-06):
    // on P, a dose above 0 and below 10 mg P/kg/d asks whether it was mEq Na.
    {
      const LOW = 'Glycophos below 10 mg P/kg/d: พิมพ์เป็น mEq Na หรือเปล่า';
      const crit = () => [...container.querySelectorAll('.alert-row.crit')].map(r => r.textContent);
      click(glyBy('P'));
      setField('Glycophos', 2);
      ok('P 2 mg/kg (meant 2 mEq Na): critical, asking whether it was mEq Na', crit().some(t => t.includes(LOW)), crit());
      setField('Glycophos', 9.99);
      ok('P 9.99 mg/kg: still the low line', crit().some(t => t.includes(LOW)), crit());
      setField('Glycophos', 10);
      ok('P 10 mg/kg: no such line', !crit().some(t => t.includes(LOW)), crit());
      // The high line is graded on the dose, so it fires from the P box too: 155 mg P = 10 mEq Na.
      const HIGH = 'Glycophos 10 mEq Na/kg/d or more: พิมพ์เป็น mg P หรือเปล่า';
      setField('Glycophos', 155);
      ok('P 155 mg/kg (= 10 mEq Na): the high line, not the low one', crit().some(t => t.includes(HIGH)) && !crit().some(t => t.includes(LOW)), crit());
      // On P its body speaks of the P box, not "press P" (Vera, 2026-11-07).
      ok('…and, on P, its body says the P box takes 15–60 mg, not "กดปุ่ม P"', crit().some(t => t.includes(HIGH) && /ช่อง P รับ mg P\/kg\/d \(15–60\)/.test(t) && !/กดปุ่ม P/.test(t)), crit());
      setField('Glycophos', 154);
      ok('P 154 mg/kg: no high line', !crit().some(t => t.includes(HIGH)), crit());
      setField('Glycophos', 2);
      click(glyBy('Na'));
      ok('the same dose shown on Na (0.13 mEq): no line', !crit().some(t => t.includes(LOW)), crit());
      setField('Glycophos', 2);
    }

    // Na/P pressed while the box still has focus (a phone may not blur it): the
    // box shows the dose in the new unit, not the old number under the new label.
    {
      const inp = inputFor('Glycophos');
      act(() => { inp.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true })); valueSetter.call(inp, '30'); inp.dispatchEvent(new window.Event('input', { bubbles: true })); });
      click(glyBy('P'));
      ok('typed 30 on Na, P pressed with no blur: the box reads 465 (mg P)', inputFor('Glycophos').value === '465', inputFor('Glycophos').value);
      click(glyBy('Na'));
      ok('…and Na again reads 30', inputFor('Glycophos').value === '30', inputFor('Glycophos').value);
    }

    // The changes list against yesterday's Glycophos 1 mL/kg/d: today 20 mg P reads 0.6452, not 12 digits.
    const yesterday = { entryId: 'prev-1', ts: '2026-09-22', weight: 1000, status: 'submitted',
      calcInput: { totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, glycophosP: 1, route: 'central' } };
    mount({ previousEntry: yesterday });
    click(btnExact('Open all'));
    click(glyBy('P'));
    setField('Glycophos', 20);
    const rows = [...container.querySelectorAll('.order-changes tbody tr')].map(tr => tr.textContent.replace(/\s+/g, ' '));
    const gly = rows.find(r => /Glycophos/.test(r));
    ok('changes list: Glycophos 1 → 0.6452', !!gly && /0\.6452/.test(gly) && !/0\.645161/.test(gly), rows);
    ok('no figure on the Calculator carries a float tail', !/\d\.\d{6,}/.test(text()), text().match(/\d\.\d{6,}/g));
  }

  failures.forEach(f => console.log('  FAIL  ' + f));
  console.log(fail === 0
    ? `\nCALC CLICKS: ALL PASS (${pass} assertions)`
    : `\nCALC CLICKS: ${fail} FAILED of ${pass + fail}`);
  process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.log('\nCALC CLICKS: threw — ' + (e && e.stack || e)); process.exit(1); });
