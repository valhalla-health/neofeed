// Save draft (Praew, 2026-09-23): "ให้เพิ่มปุ่ม save draft เพื่อเวลายังได้ข้อมูล
// มากรอกไม่ครบทุกช่องให้ save ไว้ก่อนได้ แต่ถ้าจะ print ได้ จะต้องกรอกให้ครบทุกช่อง
// และ submit ก่อน".
//
// Drafts are shared (server Daily_Log row, status "draft" in column O); every
// row saved before drafts existed is "submitted" and so counts as submitted.
//
//   § 1 data.js — a draft is out of "logged today", weight series and the
//       final-entry list, and flagged by hasDraftOnDate
//   § 2 the real <Calculator>: Save draft works on an incomplete form, needs
//       only the current weight, and the draft can neither print nor copy
//   § 3 a reopened draft asks again for the boxes that were blank
//   § 4 completing it and pressing Submit writes "submitted" and unlocks print
const fs = require('fs');
const { tickRedAlerts } = require('./print-acks-helper.cjs');
const vm = require('vm');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');
const DIR = require('path').join(__dirname, '..') + '/';

let pass = 0, fail = 0;
function ok(name, cond, got) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name.padEnd(66)}${cond ? '' : ' ' + JSON.stringify(got)}`);
  cond ? pass++ : fail++;
}

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, { window, document: window.document, self: window, HTMLElement: window.HTMLElement,
  Element: window.Element, Node: window.Node, getComputedStyle: window.getComputedStyle });
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = clearTimeout;
global.IS_REACT_ACT_ENVIRONMENT = true;
const toasts = [];
global.showToast = (msg, type) => toasts.push({ msg, type });
window.print = () => { throw new Error('window.print reached for a draft'); };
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
const D = window.NEOFEED_DATA;

// ── § 1 ──
console.log('\n── § 1 data.js: a draft is not a logged order ──');
const draftRow = { ts: '2026-09-23', dol: 5, weight: 1200, status: 'draft', entryId: 'd1' };
const oldRow   = { ts: '2026-09-22', dol: 4, weight: 1180, status: 'submitted', entryId: 's1' };
ok('isDraftEntry(draft)', D.isDraftEntry(draftRow));
ok('a legacy "submitted" row is not a draft', !D.isDraftEntry(oldRow));
ok('a row with no status is not a draft', !D.isDraftEntry({ ts: '2026-09-22' }));
ok('a draft today is not "logged today"', !D.hasLogOnDate([oldRow, draftRow], '2026-09-23'));
ok('…but hasDraftOnDate sees it', D.hasDraftOnDate([oldRow, draftRow], '2026-09-23'));
ok('finalEntries drops the draft', D.finalEntries([oldRow, draftRow]).length === 1);
const series = D.weightSeries({ admissionDate: '2026-09-19', bw: 1100, weights: [] }, [oldRow, draftRow]);
ok('weightSeries ignores the draft\'s weight', series.every(p => p.w !== 1200), series);

// ── § 2 ──
console.log('\n── § 2 Save draft on an incomplete form ──');
const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const inputFor = (label) => {
  const d = [...container.querySelectorAll('.field')].find(x => x.querySelector('label')?.textContent.startsWith(label));
  const i = d?.querySelector('input'); if (!i) throw new Error('field not found: ' + label); return i;
};
const setField = (label, v) => act(() => {
  const i = inputFor(label); valueSetter.call(i, String(v)); i.dispatchEvent(new window.Event('input', { bubbles: true }));
});
const btn = (t) => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === t);
const draftBtn = () => [...container.querySelectorAll('button.save-draft')][0];
const text = () => container.textContent;
const clickAsync = async (el) => { await act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); };
const missingText = () => [...container.querySelectorAll('div')].map(d => d.textContent).filter(t => /^ยังกรอกไม่ครบ/.test(t)).pop() || '';

const patient = { sessionId: 'SD-1', name: 'SD', bw: 1200, currentBed: 'NICU 1', diagnosis: '-', weights: [], admissionDate: '2026-09-19' };
const logged = [], updated = [];
function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  act(() => {
    root.render(React.createElement(window.Calculator, {
      patient, dol: 5, editEntry: null, baselineEntry: null, logDate: '2026-09-23',
      onLog(e) { logged.push(e); return Promise.resolve({ ok: true, entryId: 'e-1', lastModified: 'lm-1' }); },
      onUpdate(id, lm, e) { updated.push({ id, lm, e }); return Promise.resolve({ ok: true, lastModified: 'lm-' + (updated.length + 1) }); },
      onSaved() {}, onWeightChange() {}, ...props,
    }));
  });
  act(() => {
    container.querySelectorAll('.card-h.clickable').forEach((h) =>
      h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
  });
  // A first order has no route until one is pressed (Pp, 2026-10-21). These
  // orders were written when every new order started on Central.
  { const r = [...container.querySelectorAll('.step2-ctrl .seg button')];
    if (r.length && !r.some(b => b.classList.contains('on'))) act(() => { r.find(b => b.textContent.trim() === 'Central').dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); }
}

(async () => {
  mount({});
  ok('the form offers Save draft', !!draftBtn());
  ok('Submit is disabled while boxes are blank', btn('Submit')?.disabled === true);
  ok('the missing-fields line says a draft is possible', /บันทึกร่างไว้ก่อนได้/.test(missingText()), missingText());
  ok('Save draft is enabled on the incomplete form', draftBtn()?.disabled === false);

  setField('Current weight', '');
  await clickAsync(draftBtn());
  // The ward types the order before the infant is weighed (Pp, 2026-12-24:
  // "save draft ได้ แต่พอ submit ต้องใส่ current wt ถึงจะกด submit and print ได้").
  const w0 = logged.at(-1);
  ok('Save draft with no current weight is kept', w0 && w0.status === 'draft' && w0.weight === 0, w0);
  ok('…with every figure a number the backend takes, worked on the last weight', w0 && ['fluid', 'gir', 'pro', 'kcal', 'na', 'k', 'ca', 'p', 'enVolPerKg'].every(k => Number.isFinite(w0[k])) && w0.calcInput.tpnWtG === 1200 && w0.calcInput.curWtG === 0 && w0.calcInput.tpnWtOverrideG === 0, w0);
  ok('…naming the weight as blank', w0 && w0.calcInput.blankFields.includes('curWtG'));
  const noWt = { ...w0, entryId: 'e-0', lastModified: 'lm-0', ts: '2026-09-23' };
  mount({ editEntry: noWt, logDate: null });
  for (const [l, v] of [['Target fluid', 150], ['Other IV', 0], ['Drug volume', 2], ['Input', 180], ['Urine output', 90], ['Drain content', 0]]) setField(l, v);
  ok('reopened, the box is empty and the form says so', inputFor('Current weight').value === '' && !!container.querySelector('.calc-no-weight'));
  ok('only the current weight is missing', /Current weight/.test(missingText()) && !/TPN calc|Urine|Drug|Other IV/.test(missingText()), missingText());
  ok('Submit waits for the weight', btn('Submit')?.disabled === true);
  ok('…and there is nothing to print', !container.querySelector('.print-back'));
  setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 3);
  ok('…with a bag in it too', btn('Submit')?.disabled === true);
  setField('Current weight', 1250);
  ok('with the weight in, Submit opens and the notice goes', btn('Submit')?.disabled === false && !container.querySelector('.calc-no-weight'));
  mount({ editEntry: { ...noWt, entryId: 'e-00', ts: '2026-09-23' }, logDate: null, patient: { ...patient, weights: [{ dol: 1, w: 1200 }, { dol: 5, w: 1230 }] } });
  ok('weighed since on the growth chart: the reopened draft takes that weight', inputFor('Current weight').value === '1230', inputFor('Current weight').value);
  // Yesterday's order was dosed on a weight typed by hand (review, 2026-12-24).
  mount({ patient: { ...patient, sessionId: 'SD-2' }, baselineEntry: { ts: '2026-09-22', dol: 4, weight: 1240, status: 'submitted', entryId: 'y-1', route: 'central',
    calcInput: { curWtG: 1240, tpnWtG: 1450, tpnWtOverrideG: 1450, fluidTargetPerKg: 150, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, route: 'central' } } });
  ok('a manual dosing weight comes over, and the form names it as the one in use', inputFor('TPN calc. weight').value === '1450' && /ตอนนี้คิดจาก TPN calc\. weight 1,?450 g ไปก่อน/.test(text()));
  await clickAsync(draftBtn());
  const w1 = logged.at(-1);
  ok('…the figures are worked on it while Current weight is empty', w1 && w1.weight === 0 && Math.abs(w1.gir - 100 * 0.1 * 1000 / 1440 / 1.45) < 0.2 && w1.calcInput.tpnWtG === 1450, w1);
  // Pp, 2026-12-24: with Current weight empty the figures still show, worked on
  // the TPN calc. weight brought over from yesterday.
  const yesterday = (id, ci) => ({ patient: { ...patient, sessionId: id }, entries: [ci], baselineEntry: ci });
  const y = { ts: '2026-09-22', dol: 4, weight: 1240, status: 'submitted', entryId: 'y-2', route: 'central',
    calcInput: { curWtG: 1240, tpnWtG: 1240, tpnWtOverrideG: 0, fluidTargetPerKg: 150, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, route: 'central' } };
  mount(yesterday('SD-4', y));
  ok('yesterday\'s weight stands in, and is named', inputFor('Current weight').value === '' && inputFor('TPN calc. weight').value === '1240' && /= น้ำหนักที่ใช้คิดครั้งก่อน \(DOL 4\)/.test(text()));
  ok('…Submit and print still wait for Current weight', btn('Submit')?.disabled === true && !container.querySelector('.print-back') && /Current weight/.test(missingText()));
  const girNow = () => (text().match(/GIR\s*([\d.]+)\s*mg\/kg\/min/) || [])[1];
  const gir0 = girNow();
  // The ward and Pp, 2026-12-30: "เวลากด current weight จะไม่อยากให้ sync ไป tpn cal weight อัตโนมัติ".
  // The ward's own case: 1,300 g used last, 1,400 g today (7.7 %).
  mount(yesterday('SD-4b', { ...y, weight: 1300, calcInput: { ...y.calcInput, curWtG: 1300, tpnWtG: 1300 } }));
  const gir1 = girNow();
  for (const v of [1, 14, 140, 1400]) setField('Current weight', v);
  ok('1,300 g used last, 1,400 g typed: TPN calc. weight and the figures stay', inputFor('TPN calc. weight').value === '1300' && girNow() === gir1 && Number(gir1) > 0, [inputFor('TPN calc. weight').value, gir1, girNow()]);
  const line = container.querySelector('.tpn-wt-held');
  ok('…the form names both weights and offers today\'s', /1,?400 g มากกว่าน้ำหนักที่ใช้คิดครั้งก่อน 8% ตอนนี้ยังคิดจาก 1,?300 g/.test(line?.textContent || '') && /1,?400 g/.test(line?.querySelector('button')?.textContent || ''), line?.textContent);
  await clickAsync(line?.querySelector('button'));
  ok('…one press moves every figure to it', inputFor('TPN calc. weight').value === '1400' && Number(girNow()) < Number(gir1) && !container.querySelector('.tpn-wt-held'), [gir1, girNow()]);
  mount(yesterday('SD-4c', y));
  setField('Current weight', 1245);
  ok('a gap under 1 % is held and named as such', inputFor('TPN calc. weight').value === '1240' && /ไม่ถึง 1%/.test(container.querySelector('.tpn-wt-held')?.textContent || ''));
  setField('Current weight', 1240);
  ok('the same weight as last time: nothing to say', inputFor('TPN calc. weight').value === '1240' && !container.querySelector('.tpn-wt-held') && !container.querySelector('.tpn-wt-manual'));
  mount(yesterday('SD-5', { ...y, weight: 1100, calcInput: { ...y.calcInput, curWtG: 1100, tpnWtG: 1200 } }));
  ok('a last weight under birth weight is held at birth weight', inputFor('TPN calc. weight').value === '1200' && /birth weight \(not yet regained\)/.test(text()));

  // Yesterday's weight stays at any gap since 2026-12-30 (from 2026-12-24 until then only past 10 %).
  const held = () => container.querySelector('.tpn-wt-held');
  mount(yesterday('SD-6', y));
  setField('Current weight', 1364);
  ok('exactly 10 % from yesterday (1,240 → 1,364): yesterday\'s too', inputFor('TPN calc. weight').value === '1240' && !!held());
  setField('Current weight', 1365);
  ok('over 10 %: yesterday\'s is kept, and the form says so', inputFor('TPN calc. weight').value === '1240' && /1,?365 g มากกว่าน้ำหนักที่ใช้คิดครั้งก่อน 10%/.test(held()?.textContent || ''), held()?.textContent);
  await clickAsync(draftBtn());
  const h = logged.at(-1);
  ok('…it is saved as the weight in use, beside today\'s', h && h.weight === 1365 && h.calcInput.tpnWtG === 1240 && h.calcInput.tpnWtOverrideG === 1240, h && h.calcInput);
  mount({ ...yesterday('SD-6', y), baselineEntry: null, previousEntry: y, editEntry: { ...h, entryId: 'e-h', lastModified: 'lm-h', ts: '2026-09-23' }, logDate: null });
  ok('…and the saved row reopens on it', inputFor('TPN calc. weight').value === '1240' && inputFor('Current weight').value === '1365');
  mount(yesterday('SD-7', y));
  setField('Current weight', 1500);
  await clickAsync(held()?.querySelector('button'));
  ok('one press takes today\'s weight', inputFor('TPN calc. weight').value === '1500' && !held());
  // Yesterday dosed on a typed 1,450 g over a measured 1,700 g; swelling goes down.
  const dry = { ...y, weight: 1700, calcInput: { ...y.calcInput, curWtG: 1700, tpnWtG: 1450, tpnWtOverrideG: 1450 } };
  mount(yesterday('SD-8', dry));
  setField('Current weight', 1690);
  ok('still swollen: the typed weight of yesterday stays', inputFor('TPN calc. weight').value === '1450' && !!held());
  setField('Current weight', 1500);
  ok('within 10 % again: it still stays until today\'s is pressed', inputFor('TPN calc. weight').value === '1450' && !!held());
  mount(yesterday('SD-9', y));
  setField('Current weight', 1100);
  ok('under birth weight: yesterday\'s stays, birth weight is what the button offers', inputFor('TPN calc. weight').value === '1240' && /birth weight 1,?200 g/.test(held()?.querySelector('button')?.textContent || ''), held()?.textContent);

  // The new-agent check of the rule (2026-12-24).
  const ED = (e, prev, id, more) => ({ patient: { ...patient, sessionId: id }, entries: [prev], baselineEntry: null, previousEntry: prev, logDate: null,
    editEntry: { ...e, entryId: 'e-' + id, lastModified: 'lm-' + id, ts: '2026-09-23' }, ...more });
  const calcWt = () => inputFor('TPN calc. weight').value;
  mount(ED(h, y, 'SD-11'));
  ok('a held draft reopens as held, not as typed by hand', calcWt() === '1240' && !!held() && !container.querySelector('.tpn-wt-manual'));
  setField('Current weight', 1300);
  ok('…and corrected to within 10 % it is still held', calcWt() === '1240' && !!held());
  mount(yesterday('SD-12', y));
  setField('Current weight', 1500);
  await clickAsync(held().querySelector('button'));
  await clickAsync(draftBtn());
  const tk = logged.at(-1);
  setField('Current weight', 1300);
  ok('today\'s weight taken, then corrected: back to yesterday\'s, and offered again', calcWt() === '1240' && !!held());
  setField('Current weight', 1510);
  ok('…at any gap', calcWt() === '1240' && !!held());
  mount(ED(tk, y, 'SD-12b'));
  ok('a draft kept on today\'s weight reopens on it', tk.calcInput.tpnWtG === 1500 && calcWt() === '1500' && !held());
  mount(yesterday('SD-13', y));
  setField('Current weight', 1290);
  await clickAsync(draftBtn());
  mount(ED(logged.at(-1), y, 'SD-13'));
  ok('a held draft within 10 % reopens as held', calcWt() === '1240' && !!held());
  setField('Current weight', 1500);
  ok('…and stays when the weight is corrected', calcWt() === '1240' && !!held());
  // Kept on 1,290 g by the app before 2026-12-30: stored as "nothing typed".
  mount(ED({ ...logged.at(-1), calcInput: { ...logged.at(-1).calcInput, tpnWtG: 1290, tpnWtOverrideG: 0 } }, y, 'SD-13b'));
  ok('a draft kept on today\'s weight before the change reopens on it', calcWt() === '1290' && !held());
  const swollen = { ...y, weight: 1700, calcInput: { ...y.calcInput, curWtG: 1700, tpnWtG: 1300, tpnWtOverrideG: 1300 } };
  mount(yesterday('SD-14', swollen));
  setField('TPN calc. weight', 1320);
  ok('no Current weight: "automatic" names yesterday\'s 1,300, not the 1,700 held off', /อัตโนมัติ = 1,?300 g/.test(text()) && !/อัตโนมัติ = 1,?700/.test(text()));
  await clickAsync(btn('ใช้ค่าอัตโนมัติ'));
  ok('…and the button goes back to it', calcWt() === '1300' && !container.querySelector('.tpn-wt-manual'));
  mount(yesterday('SD-15', y));
  for (const [l, v] of [['Target fluid', 150], ['Other IV', 0], ['Drug volume', 2], ['Input', 180], ['Urine output', 90], ['Drain content', 0], ['Current weight', 0]]) setField(l, v);
  ok('a typed 0 is no weight: Submit stays shut', btn('Submit')?.disabled === true && /Current weight/.test(missingText()));
  mount(ED({ ...noWt }, y, 'SD-16', { patient: { sessionId: 'SD-16', name: 'SD', bw: 1200, currentBed: 'NICU 1', diagnosis: '-', weights: [{ dol: 3, w: 1210 }] } }));
  ok('no birth or admission date: an old weight does not pass for today\'s', inputFor('Current weight').value === '');
  // The browser's copy of a held order, put back on a row saved meanwhile.
  global.localStorage = window.localStorage;
  mount({ ...yesterday('SD-17', y), userEmail: 'dr@example.org' });
  setField('Current weight', 1500);
  const dk = Object.keys(window.localStorage).find(k => /draft/.test(k) && k.includes('SD-17'));
  const kept = dk && JSON.parse(window.localStorage.getItem(dk));
  ok('the browser draft keeps the weight in use', kept && kept.tpnWtOverrideG === 1240 && kept.curWtG === 1500, kept && [kept.curWtG, kept.tpnWtOverrideG]);
  mount({ ...ED({ ...h, weight: 1250, status: 'submitted', calcInput: { ...h.calcInput, curWtG: 1250, tpnWtG: 1250, tpnWtOverrideG: 0 } }, y, 'SD-17'), userEmail: 'dr@example.org' });
  const back = [...container.querySelectorAll('button')].find(b => /กู้คืน/.test(b.textContent));
  if (back) await clickAsync(back);
  ok('…and restored onto a colleague\'s row it is still dosed on it', !!back && calcWt() === '1240' && inputFor('Current weight').value === '1500', [!!back, calcWt()]);
  // This browser's last save is not an earlier order: it may be a draft nobody submitted.
  window.localStorage.setItem('neofeed_calc_SD-18', JSON.stringify({ curWtG: 1500, tpnWtG: 1500, savedAt: new Date().toISOString() }));
  mount({ patient: { ...patient, sessionId: 'SD-18' }, logDate: null });
  setField('Current weight', 1210);
  ok('no earlier order: the browser\'s last save holds nothing', calcWt() === '1210' && !held(), calcWt());
  delete global.localStorage;

  // Pp, 2026-12-24: "ถ้าน้ำหนักต่างเกิน 15% ค่อยให้ pop up ... ให้เลือกกดน้ำหนักไหน". Yesterday: 1,240 g.
  const ask = () => container.querySelector('.wt-choice');
  const pickWt = (c) => clickAsync(ask().querySelector(c));
  const wtFocus = (label, on) => act(() => { inputFor(label)[on ? 'focus' : 'blur'](); });
  const typeWt = (v) => { wtFocus('Current weight', true); setField('Current weight', v); wtFocus('Current weight', false); };
  mount(yesterday('SD-20', y));
  ok('no dialog before a weight is typed', !ask());
  typeWt(1426);
  ok('exactly 15 %: no dialog, the line only', !ask() && !!held());
  typeWt(1054);
  ok('exactly 15 % less: no dialog', !ask());
  wtFocus('Current weight', true); setField('Current weight', 1427);
  ok('past 15 %: nothing opens while it is being typed', !ask());
  wtFocus('Current weight', false);
  ok('…and the dialog opens on leaving the box, naming both weights', !!ask() && /1,?427 g/.test(ask().textContent) && /DOL 4\)1,?240 g/.test(ask().textContent), ask()?.textContent);
  await pickWt('.wt-today');
  ok('today\'s weight pressed: it fills TPN calc. weight and the dialog goes', calcWt() === '1427' && !ask() && !held(), calcWt());
  typeWt(1500);
  ok('a corrected weight asks again', !!ask() && calcWt() === '1240', calcWt());
  await pickWt('.wt-last');
  ok('yesterday\'s pressed: it stays, and the dialog goes', calcWt() === '1240' && !ask() && !!held(), calcWt());
  typeWt(1500);
  ok('the same weight does not ask twice', !ask());
  typeWt(1510);
  await pickWt('.wt-edit');
  await act(async () => { await new Promise(r => setTimeout(r, 5)); });
  ok('"แก้ Current weight" puts the cursor back in the box', !ask() && document.activeElement === inputFor('Current weight'));
  wtFocus('Current weight', false);
  ok('…and leaving it unchanged asks again', !!ask());
  await clickAsync(ask());
  ok('closed without an answer: yesterday\'s weight stands', !ask() && calcWt() === '1240');
  for (const [l, v] of [['Target fluid', 150], ['Other IV', 0], ['Drug volume', 2], ['Input', 180], ['Urine output', 90], ['Drain content', 0]]) setField(l, v);
  const n0 = logged.length;
  window.prompt = () => 'harness: acknowledged';
  await clickAsync(btn('Submit'));
  ok('Submit opens it instead of saving', !!ask() && logged.length === n0, [!!ask(), missingText()]);
  await clickAsync(ask());
  await clickAsync(draftBtn());
  ok('Save draft works without an answer', logged.length === n0 + 1 && logged.at(-1).status === 'draft' && !ask());
  const unasked = logged.at(-1);
  mount(ED({ ...unasked, entryId: 'e-q', lastModified: 'lm-q', ts: '2026-09-23' }, y, 'SD-21'));
  ok('…and the draft asks when it is opened again', !!ask() && calcWt() === '1240');
  await pickWt('.wt-last');
  const u0 = updated.length;
  await clickAsync(btn('Submit'));
  ok('answered, Submit saves on the weight chosen', updated.length === u0 + 1 && updated.at(-1).e.status === 'submitted' && updated.at(-1).e.calcInput.tpnWtG === 1240, updated.at(-1)?.e?.calcInput?.tpnWtG);
  mount(ED({ ...unasked, entryId: 'e-r', lastModified: 'lm-r', ts: '2026-09-23', status: 'submitted' }, y, 'SD-22'));
  ok('a submitted order is not asked about', !ask() && calcWt() === '1240');
  mount(yesterday('SD-24', y));
  typeWt(1500); await pickWt('.wt-last');
  await clickAsync(held().querySelector('button'));
  typeWt(1510); await pickWt('.wt-today'); typeWt(1500);
  ok('back to a weight once answered with yesterday\'s: it asks again', !!ask() && calcWt() === '1240');
  const nurse = { ...ED({ ...unasked, ts: '2026-09-23' }, y, 'SD-25'), nurseAccount: true };
  mount(nurse);
  ok('a nurse account is not asked for the dosing weight', !ask() && calcWt() === '1240');
  mount({ ...yesterday('SD-26', y), patient: { ...patient, sessionId: 'SD-26', weights: [{ dol: 4, w: 1500 }] } });
  setField('TPN calc. weight', 1500); typeWt(1250);
  ok('typed in TPN calc. weight before weighing: it stays', calcWt() === '1500', calcWt());

  // Browser drafts (check of 2026-12-24).
  global.localStorage = window.localStorage;
  const who = { userEmail: 'dr@example.org' };
  const store = (id) => JSON.parse(window.localStorage.getItem(Object.keys(window.localStorage).find(k => /draft/.test(k) && k.includes(id)) || '') || 'null');
  const restoreBtn = () => [...container.querySelectorAll('button')].find(b => /กู้คืน/.test(b.textContent));
  mount({ ...yesterday('SD-27', y), ...who });
  setField('Target fluid', 140);
  const weighed = { ...yesterday('SD-27', y), ...who, patient: { ...patient, sessionId: 'SD-27', weights: [{ dol: 1, w: 1200 }, { dol: 5, w: 1500 }] } };
  mount(weighed); await clickAsync(restoreBtn());
  ok('typed before weighing, restored after: held and asked', !!ask() && calcWt() === '1240', calcWt());
  await pickWt('.wt-last');
  mount(weighed); await clickAsync(restoreBtn());
  ok('…restored a second time it is still yesterday\'s', calcWt() === '1240' && !!held(), calcWt());
  const w28 = { ...yesterday('SD-28', y), ...who, patient: { ...patient, sessionId: 'SD-28', weights: [{ dol: 1, w: 1200 }, { dol: 5, w: 1400 }] } };
  mount(w28);
  await clickAsync(held().querySelector('button'));
  setField('TPN calc. weight', 124); setField('TPN calc. weight', 1240);
  ok('a change undone leaves no half-typed draft', store('SD-28')?.tpnWtOverrideG === 1240, store('SD-28')?.tpnWtOverrideG);
  // A browser draft goes back on the weight it was worked on, over a submitted order too (Vera, 2026-12-30, fourth run).
  const sent = { ...h, weight: 1250, status: 'submitted', calcInput: { ...h.calcInput, curWtG: 1250, tpnWtG: 1250, tpnWtOverrideG: 0 } };
  const onSent = (id) => ({ ...ED(sent, y, id), ...who });
  mount(onSent('SD-29')); setField('Current weight', 1350);
  ok('a submitted order, Current weight corrected: still its own 1,250', calcWt() === '1250', calcWt());
  mount(onSent('SD-29')); await clickAsync(restoreBtn());
  ok('…restored: still 1,250', calcWt() === '1250' && inputFor('Current weight').value === '1350', calcWt());
  await clickAsync(container.querySelector('.tpn-wt-manual button'));
  ok('…today\'s weight taken: 1,350', calcWt() === '1350', calcWt());
  for (const nth of ['', ' a second time']) {
    mount(onSent('SD-29')); await clickAsync(restoreBtn());
    ok(`…closed and restored${nth}: the 1,350 chosen, not the order's 1,250`, calcWt() === '1350', calcWt());
  }
  mount({ ...yesterday('SD-30', y), ...who }); setField('Current weight', 1400);
  await clickAsync(held().querySelector('button'));
  mount(onSent('SD-30')); await clickAsync(restoreBtn());
  ok('today\'s weight taken on a new order, restored onto a row a colleague has submitted: the draft\'s 1,400', calcWt() === '1400', calcWt());
  // The same for a saved draft: a birth weight corrected since does not move it.
  const y31 = { ...y, weight: 1000, calcInput: { ...y.calcInput, curWtG: 1000, tpnWtG: 1000 } };
  const bw31 = (bw) => ({ patient: { ...patient, sessionId: 'SD-31', bw } });
  mount({ ...yesterday('SD-31', y31), ...bw31(1000) }); setField('Current weight', 900);
  await clickAsync(draftBtn());
  const d31 = logged.at(-1);
  mount(ED(d31, y31, 'SD-31', bw31(1180)));
  ok('a draft on the last order\'s 1,000, the birth weight then corrected to 1,180: held on 1,000, and asked (18 %)',
    d31.calcInput.tpnWtOverrideG === 0 && calcWt() === '1000' && !!held() && !!ask(), [d31.calcInput.tpnWtOverrideG, calcWt(), !!held(), !!ask()]);
  delete global.localStorage;
  mount(yesterday('SD-23', y)); typeWt(1500); await pickWt('.wt-last');
  wtFocus('TPN calc. weight', true); setField('TPN calc. weight', '');
  ok('clearing TPN calc. weight to retype it opens nothing', !ask());
  setField('TPN calc. weight', 1300); wtFocus('TPN calc. weight', false);
  ok('…and a weight typed there is the answer', !ask() && calcWt() === '1300');
  mount({ ...yesterday('SD-10', dry), baselineEntry: null, previousEntry: dry, editEntry: { ...noWt, entryId: 'e-n', ts: '2026-09-23' }, logDate: null });
  ok('a draft kept with no weight opens on yesterday\'s weight too', inputFor('TPN calc. weight').value === '1450' && inputFor('Current weight').value === '');
  mount({});

  setField('Current weight', 1250);
  setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 3);
  await clickAsync(draftBtn());
  const d = logged.at(-1);
  ok('the draft reaches onLog', !!d);
  ok('…with status "draft"', d && d.status === 'draft', d && d.status);
  ok('…naming its blank required boxes', d && ['ioOutput', 'drainContent', 'drug_mL'].every(k => d.calcInput.blankFields.includes(k)), d && d.calcInput.blankFields);
  ok('…and the weight typed', d && d.weight === 1250, d && d.weight);
  ok('the form says it is a draft and cannot print', /บันทึกเป็นแบบร่าง/.test(text()));
  ok('the pharmacy form is not rendered', !container.querySelector('.print-back'));
  const before = toasts.length;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  ok('Print is refused with the draft reason', toasts.slice(before).some(t => /แบบร่าง/.test(t.msg) && /Submit/.test(t.msg)), toasts.slice(before));

  // ── § 3 ──
  console.log('\n── § 3 a reopened draft asks again for the blank boxes ──');
  mount({ editEntry: { ...d, entryId: 'e-1', lastModified: 'lm-1', ts: '2026-09-23' }, logDate: null });
  ok('reopened draft still lists Urine output as missing', /Urine output/.test(missingText()), missingText());
  ok('…and Drug volume', /Drug volume/.test(missingText()), missingText());
  ok('Submit stays disabled', btn('Submit')?.disabled === true);
  ok('it still cannot print', !container.querySelector('.print-back'));

  // ── § 4 ──
  console.log('\n── § 4 complete it and Submit → printable ──');
  for (const [l, v] of [['Target fluid', 150], ['Other IV', 0], ['Drug volume', 2], ['Input', 180], ['Urine output', 90], ['Drain content', 0]]) setField(l, v);
  ok('nothing missing now', missingText() === '', missingText());
  ok('Submit is enabled', btn('Submit')?.disabled === false);
  window.prompt = () => 'harness: acknowledged';
  await clickAsync(btn('Submit'));
  const s = updated.at(-1);
  ok('Submit updates the same row', s && s.id === 'e-1', s && s.id);
  ok('…with status "submitted"', s && s.e.status === 'submitted', s && s.e.status);
  ok('…and no blankFields', s && !('blankFields' in s.e.calcInput), s && s.e.calcInput.blankFields);
  ok('the draft note is gone', !/บันทึกเป็นแบบร่าง/.test(text()));
  ok('the pharmacy form renders — printable', !!(tickRedAlerts(container), container.querySelector('.print-back')));
  ok('Save draft is disabled once submitted', draftBtn()?.disabled === true);

  // A legacy (pre-draft) row reopens printable.
  mount({ editEntry: { ...s.e, entryId: 'old', lastModified: 'lm-old', ts: '2026-09-22', status: 'submitted' }, logDate: null });
  ok('an old "submitted" row reopens printable', !!(tickRedAlerts(container), container.querySelector('.print-back')));

  act(() => root.unmount());
  console.log(`\nSAVE DRAFT: ${fail ? fail + ' FAILED' : 'ALL PASS'} (${pass} passed)`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
