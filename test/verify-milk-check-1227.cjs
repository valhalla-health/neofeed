// verify-milk-check-1227.cjs — a weight typed alone does not answer Needs entry,
// and a feeds-only order is not Submitted until the milk has been looked at.
//
// Pp, 2026-12-27: "ถ้าขึ้น need entry แล้วน้องมาลงแค่น้ำหนักอย่างเดียวจะปิดไม่ได้
// จะทำยังไงให้ไปรีวิวที่หน้านมก่อนกด submit ได้ด้วย", then of the two ways offered,
// "เรื่องนม ทำตามแบบ 1+2":
//   1  after a weight is saved on an infant whose order is still owed, the page
//      says so and offers the way to the order (app.jsx weightNudge, orderOwedDay);
//   2  on an order ticked "No TPN" that is not yet Submitted, Step 2 opens by
//      itself and Submit waits for its "เช็กนมแล้ว" tick (calculator.jsx
//      milkCheckDue, CR-NO-TPN-MILK-CHECK; the rule's own cases run in
//      test/verify-clinical-rules.cjs).
//
// `calculator` mounts the real <Calculator> in jsdom; the others boot the whole
// app on the fake sheet of review-0917-boot.cjs. Synthetic infants only. Deps in
// test/README.md. Fails on the source before this change (no tick, no notice).
const fs = require('fs');
const path = require('path');
const { boot, runScenarios, mkPatient, addDays, TODAY, DOCTOR } = require('./review-0917-boot.cjs');

const YDAY = addDays(TODAY, -1);
const STOP = 'CR-NO-TPN-MILK-CHECK';
const MILK_TEXT = 'คำสั่งนี้ไม่มี TPN — เช็กนมที่ Step 2 แล้วติ๊ก "เช็กนมแล้ว" ก่อน Submit';
const NURSE = { name: 'Nurse N', role: 'nurse', email: 'n@test.th', token: 'tok-nurse-abcdefg', authMethod: 'password' };

// A submitted row as the sheet holds it. `feeds`: a feeds-only (No TPN) order.
const row = (ts, over = {}) => ({ ts, entryId: 'e-' + ts, lastModified: ts + 'T03:00:00.000Z', status: 'submitted', dol: 3, weight: 900,
  calcInput: {}, ...over });
const feeds = (ts, over = {}) => row(ts, { route: 'Enteral only',
  calcInput: { noTpn: true, curWtG: 900, fluidTargetPerKg: 150, enVol: 12, enFreq: 8 }, ...over });

// ── the whole app, on the Growth page of AA ─────────────────────────────────
async function app(opts = {}) {
  const t = boot({ patients: [mkPatient()], log: {}, session: DOCTOR, ...opts });
  t.quiet();
  await t.start();
  const doc = t.window.document;
  t.open = async (re = /AA/) => {
    await t.rail(/Patients/);
    if ([...doc.querySelectorAll('.ward-tile')].some(b => b.textContent.startsWith('NICU'))) await t.pickWard('NICU');
    await t.openPatientRow(re);
  };
  t.box = (label) => [...doc.querySelectorAll('.card .field')]
    .find(f => (f.querySelector('label')?.textContent || '').trim().startsWith(label))?.querySelector('input');
  t.saveWeight = async (g) => {
    await t.typeInto(t.box('Wt'), g);
    await t.click(t.btn(/Save measurement|Update measurement/));
    for (let i = 0; i < 4; i++) await t.flush();
  };
  t.nudge = () => doc.querySelector('.weight-only-nudge');
  t.nudgeText = () => (t.nudge()?.textContent || '').replace(/\s+/g, ' ').trim();
  t.onCalc = () => !!t.btn(/Save draft/);
  t.milk = () => doc.querySelector('label.milk-check input[type=checkbox]');
  return t;
}

runScenarios(__filename, 'MILK CHECK + WEIGHT-ONLY NOTICE (2026-12-27)', {
  // ═════════════════════════════════════════════════════════════════════════
  async calculator(A) {
    const vm = require('vm');
    const babel = require('@babel/core');
    const { JSDOM } = require('jsdom');
    const DIR = path.join(__dirname, '..') + '/';
    const R = (f) => String(fs.readFileSync(DIR + f, 'utf8')).replace(/\r\n/g, '\n');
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
    let toast = null;
    global.showToast = (m) => { toast = String(m); };
    window.print = () => {}; window.confirm = () => true; window.prompt = () => null;
    const React = require('react');
    const ReactDOM = require('react-dom/client');
    const { act } = React;
    global.React = React; window.React = React;
    { const w = console.error; console.error = (...a) => { if (!/act\(|not wrapped|Not implemented/.test(String(a[0]))) w(...a); }; }
    vm.runInThisContext(R('data.js'));
    for (const f of ['icons.jsx', 'calculator.jsx']) {
      vm.runInThisContext(babel.transformSync(R(f), {
        presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: f, configFile: false, babelrc: false }).code);
    }
    const container = document.getElementById('root');
    let root = ReactDOM.createRoot(container);
    const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
    const fieldOf = (label) => [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label)) || null;
    const inputOf = (label) => fieldOf(label)?.querySelector('input') || null;
    const setField = (label, value) => {
      const input = inputOf(label);
      if (!input) throw new Error('no field labelled ' + JSON.stringify(label));
      act(() => { valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
    };
    const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
    const clickAsync = (el) => act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
    const settle = () => act(async () => { await new Promise(r => setTimeout(r, 20)); });
    const button = (name) => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === name) || null;
    const noTpnBox = () => container.querySelector('label.no-tpn-chk input[type=checkbox]');
    const milk = () => container.querySelector('label.milk-check input[type=checkbox]');
    const milkOpen = () => !!container.querySelector('.accordion-body.open label.milk-check');
    const redLine = () => container.querySelector('.milk-unchecked');
    const headOf = (n) => [...container.querySelectorAll('.card-h.clickable')].find(h => h.textContent.includes(`Step ${n}`));
    const openBodies = () => container.querySelectorAll('.accordion-body.open').length;
    const tickBox = (box, want) => { if (box.checked !== want) act(() => { box.click(); }); };

    const patient = { sessionId: 'MK-1227', name: 'MK', bw: 1000, currentBed: 'NICU 5', diagnosis: '-',
      weights: [{ dol: 1, w: 1000 }], admissionDate: '2026-12-17' };
    let logged = [], updated = [];
    // As the app opens it: Step 1 open, the rest folded (`all` opens every step).
    const mount = (props = {}, all = false, keepStorage = false) => {
      act(() => { root.unmount(); });
      root = ReactDOM.createRoot(container);
      if (!keepStorage) window.localStorage.clear();
      logged = []; updated = []; toast = null;
      act(() => { root.render(React.createElement(window.Calculator, {
        patient, dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: '2026-12-27',
        userLabel: 'Dr Milk (milk@kcmh.test)',
        onLog: (e) => { logged.push(e); return Promise.resolve({ ok: true, entryId: 'e-' + logged.length, lastModified: 'lm-' + logged.length }); },
        onUpdate: (id, lm, e) => { updated.push(e); return Promise.resolve({ ok: true, lastModified: 'lm-u' + updated.length }); },
        onSaved() {}, onWeightChange() {}, ...props })); });
      if (all) act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => { if (!h.parentElement.querySelector('.accordion-body.open')) h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); });
    };
    // Step 1 as the junior fills it: the weight and the day's I/O. Plan 110, so
    // feeds of 96 mL/kg/d ask no reason (CR-NO-TPN-PLAN).
    const step1 = (g = 1000) => {
      setField('Current weight', g);
      for (const l of ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']) setField(l, l === 'Target fluid' ? 110 : 0);
    };

    console.log('\n── 1 · setup: a feeds-only order, saved the day before ──');
    mount({ logDate: '2026-12-26' }, true); step1();
    setField('Volume(mL/feed)', 12); setField('Frequency', 8);
    A.ok('1.1 a new order with TPN not yet ticked off asks no milk tick', !milk() && !redLine());
    tickBox(noTpnBox(), true);
    A.ok('1.2 "No TPN" ticked: the milk tick appears at the foot of Step 2, unticked', !!milk() && milk().checked === false && milkOpen());
    A.eq('1.3 …its label', text(milk().closest('label')).slice(0, 10), 'เช็กนมแล้ว');
    A.ok('1.4 …and it shows what is being confirmed (96 mL/kg/d)', /รวม 96 mL\/kg\/d/.test(text(milk().closest('label'))), text(milk().closest('label')));
    A.ok('1.5 Submit is disabled', button('Submit')?.disabled === true);
    A.eq('1.6 the save panel says why', text(redLine()).replace('ไปเช็กนมที่ Step 2', ''), MILK_TEXT);
    tickBox(milk(), true);
    A.ok('1.7 ticked: the red line goes and Submit is enabled', !redLine() && button('Submit')?.disabled === false);
    await clickAsync(button('Submit')); await settle();
    const saved = logged[0];
    A.ok('1.8 the order saved, submitted and ticked No TPN', logged.length === 1 && saved?.status === 'submitted' && saved?.calcInput?.noTpn === true,
      [logged.length, saved?.status]);
    A.eq('1.9 no stop went with it', saved?.calcInput?.stops, []);
    A.ok('1.10 the tick is not saved with the order', !/milk/i.test(JSON.stringify(Object.keys(saved?.calcInput || {}))), Object.keys(saved?.calcInput || {}));
    A.ok('1.11 once Submitted, the tick row is gone', !milk() && !redLine());
    const yday = { ...saved, entryId: 'e-yday', lastModified: 'lm-yday', ts: '2026-12-26', dol: 9 };

    console.log('\n── 2 · the next day\'s order opens with yesterday\'s feeds, and Step 2 open ──');
    mount({ baselineEntry: yday, previousEntry: yday });
    A.ok('2.1 it starts ticked No TPN', noTpnBox()?.checked === true);
    A.ok('2.2 Step 2 is open by itself, with the tick in it', milkOpen() && milk().checked === false);
    A.eq('2.3 only Step 1 and Step 2 are open', openBodies(), 2);
    A.eq('2.4 yesterday\'s feeds are in it', [inputOf('Volume(mL/feed)')?.value, inputOf('Frequency')?.value], ['12', '8']);
    step1(1010);
    A.ok('2.5 the weight and I/O typed, nothing else: Submit is still disabled', button('Submit')?.disabled === true);
    A.eq('2.6 …for the milk alone', [...container.querySelectorAll('.calc-bottom [role=alert]')].map(e => e.className), ['milk-unchecked']);
    const draft = container.querySelector('button.save-draft');
    A.ok('2.7 a draft can be kept', !!draft && !draft.disabled);
    await clickAsync(draft); await settle();
    A.ok('2.8 …and it names the stop for the backend', (logged[0]?.calcInput?.stops || []).includes(STOP), logged[0]?.calcInput?.stops);
    A.ok('2.9 the draft still asks for the tick', !!milk() && milk().checked === false && button('Submit')?.disabled === true);

    console.log('\n── 3 · the red line leads to the tick ──');
    click(headOf(2));
    A.ok('3.1 Step 2 folded by hand', !milkOpen());
    A.ok('3.2 its header says the milk is not checked', /ยังไม่ได้เช็กนม/.test(text(headOf(2))), text(headOf(2)));
    const go = container.querySelector('.milk-unchecked-go');
    A.eq('3.3 the red line has a button to it', text(go), 'ไปเช็กนมที่ Step 2');
    click(go); await settle();
    A.ok('3.4 pressed: Step 2 is open again', milkOpen());
    A.ok('3.5 …and the tick has the focus', document.activeElement === milk());
    tickBox(milk(), true);
    A.ok('3.6 ticked: Submit is enabled', button('Submit')?.disabled === false && !redLine());
    A.ok('3.7 …and the folded header would no longer say so', !/ยังไม่ได้เช็กนม/.test(text(headOf(2))));

    console.log('\n── 4 · a new weight takes the tick off ──');
    setField('Current weight', 1050);
    A.ok('4.1 the weight changed after the tick: unticked, Submit disabled', milk()?.checked === false && button('Submit')?.disabled === true);
    // Below birth weight the order is dosed on birth weight, so the dosing weight
    // does not move with the weight typed. It is still a new weight (Vera, 2026-12-27 (2)).
    setField('Current weight', 980);
    tickBox(milk(), true);
    setField('Current weight', 950);
    A.ok('4.1b a new weight below birth weight (980 to 950 g, dosed on 1000) takes it off too', milk()?.checked === false && button('Submit')?.disabled === true);
    setField('Current weight', 1050);
    setField('Volume(mL/feed)', 13);
    tickBox(milk(), true);
    setField('Frequency', 7);
    A.ok('4.2 a feed changed after the tick takes it off too', milk()?.checked === false && button('Submit')?.disabled === true);
    setField('Frequency', 8);
    tickBox(milk(), true);
    await clickAsync(button('Submit')); await settle();
    const sub = updated[updated.length - 1];
    A.ok('4.3 Submit saves the order', sub?.status === 'submitted' && sub?.calcInput?.enVol === 13, [sub?.status, sub?.calcInput?.enVol]);
    A.eq('4.4 …with no stop', sub?.calcInput?.stops, []);

    console.log('\n── 5 · who is not asked ──');
    mount({}, true); step1();
    const central = [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent.trim() === 'Central');
    click(central);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 3);
    setField('Volume(mL/feed)', 2); setField('Frequency', 8);
    A.ok('5.1 an order with a bag: no tick, and Submit is enabled', !milk() && !redLine() && button('Submit')?.disabled === false);
    mount({ editEntry: { ...yday, revisionNumber: 1 } }, true);
    A.ok('5.2 a Submitted feeds-only order reopened: no tick (it was ticked when ordered)', noTpnBox()?.checked === true && !milk() && !redLine());
    setField('Volume(mL/feed)', 14);
    A.ok('5.3 …and revising its feeds asks none', !milk() && button('Submit')?.disabled === false);
    mount({ editEntry: { ...yday, status: 'draft' } });
    A.ok('5.4 a draft reopened asks again, with Step 2 open', milkOpen() && milk().checked === false);
    mount({ baselineEntry: yday, previousEntry: yday, nurseAccount: true });
    A.ok('5.5 a nurse account, which cannot Submit an order: no tick', noTpnBox()?.checked === true && !milk() && !redLine());
    mount({ baselineEntry: yday, previousEntry: yday, nurseAccount: true, ordersReadOnly: true });
    A.ok('5.6 a read-only order: no tick', !milk() && !redLine());
    mount({ scratch: true, baselineEntry: yday, previousEntry: yday });
    A.ok('5.7 the quick calc: no tick', !milk() && !redLine());
    mount({ centerPoint: true }, true);
    A.ok('5.8 Center Point offers no "No TPN", so no milk tick', !noTpnBox() && !milk());

    console.log('\n── 6 · TPN stopped today: the tick is asked the moment "No TPN" is ticked ──');
    const tpnDay = { entryId: 'e-tpn', lastModified: 'lm-tpn', ts: '2026-12-26', dol: 9, weight: 1000, status: 'submitted',
      calcInput: { curWtG: 1000, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, route: 'central', totalTPN_mL: 100, dexPct: 10, aaPerKg: 3,
        enVol: 12, enFreq: 8, constantsVersion: window.NEOFEED_DATA.CONSTANTS_VERSION } };
    mount({ baselineEntry: tpnDay, previousEntry: tpnDay });
    A.ok('6.1 a day after TPN: Step 2 folded, no tick', !milk() && openBodies() === 1, openBodies());
    tickBox(noTpnBox(), true);
    A.ok('6.2 "No TPN" ticked: Step 2 opens with the tick', milkOpen() && milk().checked === false);
    tickBox(noTpnBox(), false);
    A.ok('6.3 unticked again: the tick is gone', !milk() && !redLine());

    console.log('\n── 6b · a Submitted TPN order revised to No TPN the same day is asked (Vera) ──');
    mount({ editEntry: { ...tpnDay, ts: '2026-12-27', dol: 10, revisionNumber: 1 } });
    A.ok('6b.1 the Submitted order with a bag reopens with no tick', noTpnBox()?.checked === false && !milk());
    step1();
    tickBox(noTpnBox(), true);
    A.ok('6b.2 "No TPN" ticked over it: Step 2 opens with the tick', milkOpen() && milk().checked === false);
    A.ok('6b.3 …and Submit waits for it', button('Submit')?.disabled === true && !!redLine());
    tickBox(milk(), true);
    A.ok('6b.4 ticked: Submit is enabled', button('Submit')?.disabled === false && !redLine(),
      [...container.querySelectorAll('.calc-bottom [role=alert]')].map(e => text(e).slice(0, 80)));

    console.log('\n── 6c · a restored draft takes the tick off (Vera) ──');
    mount({ baselineEntry: yday, previousEntry: yday });
    step1(1010); setField('Volume(mL/feed)', 15);
    await act(async () => { await new Promise(r => setTimeout(r, 1200)); });   // the autosave
    mount({ baselineEntry: yday, previousEntry: yday }, false, true);
    const restore = () => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'กู้คืน');
    A.ok('6c.1 setup: the reopened order offers the unsaved draft, on yesterday\'s 12 mL', !!restore() && inputOf('Volume(mL/feed)')?.value === '12',
      [!!restore(), inputOf('Volume(mL/feed)')?.value]);
    step1(1010);
    tickBox(milk(), true);
    A.ok('6c.2 the milk ticked on 12 mL × 8', milk()?.checked === true && button('Submit')?.disabled === false);
    if (restore()) click(restore());
    await settle();
    A.eq('6c.3 กู้คืน pressed: the feeds are the draft\'s', inputOf('Volume(mL/feed)')?.value, '15');
    A.ok('6c.4 …the tick is off, and Submit waits again', milk()?.checked === false && button('Submit')?.disabled === true);

    console.log('\n── 7 · the stop is in the list the backend hears ──');
    const stops = (R('calculator.jsx').match(/const submitStops = \[([\s\S]*?)\]\.filter/) || [])[1] || '';
    A.ok('7.1 submitStops names CR-NO-TPN-MILK-CHECK', stops.includes(`[milkUnchecked, "${STOP}"]`));
    A.ok('7.2 the Submit handler refuses it too', /if \(!asDraft && milkUnchecked\) \{\s*showToast\(milkCheckText, "error"\);\s*showMilkCheck\(\);\s*return;/.test(R('calculator.jsx')));
  },

  // ═════════════════════════════════════════════════════════════════════════
  async 'growth-notice'(A) {
    console.log('\n── 8 · Growth page: a weight saved alone says the order is still owed ──');
    const t = await app({ log: { 'AA-BW900': [feeds(addDays(TODAY, -4))] } });
    const D = t.D();
    A.ok('8.1 setup: a feeds-only order 4 days ago, so today needs an entry', D.needsEntryOn(t.server.log['AA-BW900'], TODAY) === true);
    await t.open(); await t.rail(/Growth chart/);
    A.ok('8.2 before a weight is saved: no notice', !t.nudge());
    await t.saveWeight(950);
    A.eq('8.3 the weight was sent', t.callsOf('updateWeights').length, 1);
    A.ok('8.4 …and no order was', t.callsOf('logDailyNutrition').length + t.callsOf('updateDailyNutrition').length === 0);
    A.ok('8.5 the notice says the order is still owed', /บันทึกแล้ว แต่ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
    A.ok('8.6 …that the infant is still in Needs entry, and what to do', /วันนี้ ?ยังค้างใน Needs entry เช็กนมและสารน้ำที่ Calculator แล้วกด Submit/.test(t.nudgeText()), t.nudgeText());
    const go = t.btn(/^ไปลงใบสั่ง$/, t.nudge());
    A.ok('8.7 …with a button to the order', !!go);
    await t.click(go); await t.flush();
    A.ok('8.8 pressed: the Calculator opens', t.onCalc());
    A.ok('8.9 …on a new order, ticked No TPN, with Step 2 open at the milk tick',
      !!t.window.document.querySelector('.accordion-body.open label.milk-check') && t.milk()?.checked === false);
    A.eq('8.10 …holding the last order\'s feeds', [t.fieldInput('Volume(mL/feed)')?.value, t.fieldInput('Frequency')?.value], ['12', '8']);
    const submit = () => [...t.window.document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit');
    A.ok('8.11 …and Submit waits for the tick', submit()?.disabled === true && !!t.window.document.querySelector('.milk-unchecked'), submit()?.disabled);
  },

  async 'growth-length-only'(A) {
    console.log('\n── 8b · a length saved alone: the notice names no weight ──');
    const t = await app({ log: { 'AA-BW900': [feeds(addDays(TODAY, -4))] } });
    await t.open(); await t.rail(/Growth chart/);
    await t.typeInto(t.box('Length'), 38);
    await t.click(t.btn(/Save measurement|Update measurement/));
    for (let i = 0; i < 4; i++) await t.flush();
    A.eq('8b.1 the length was sent', t.callsOf('updateWeights').length, 1);
    A.ok('8b.2 the notice shows', /บันทึกแล้ว แต่ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
    A.ok('8b.3 …and does not say a weight was saved', !/น้ำหนัก/.test(t.nudgeText()), t.nudgeText());
  },

  async 'growth-quiet'(A) {
    console.log('\n── 9 · no notice where no order is owed ──');
    const t = await app({ log: { 'AA-BW900': [row(TODAY)] } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('9.1 today\'s order is Submitted: the weight saves, no notice', t.callsOf('updateWeights').length === 1 && !t.nudge());
  },

  async 'growth-not-asked'(A) {
    const t = await app({ log: { 'AA-BW900': [feeds(YDAY)] } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('9.2 feeds-only yesterday (asked every 3 days): no notice', t.callsOf('updateWeights').length === 1 && !t.nudge());
  },

  async 'growth-other-infant'(A) {
    const t = await app({ patients: [mkPatient(), mkPatient({ sessionId: 'BB-BW800', name: 'BB', initials: 'BB', currentBed: 'NICU 2' })], log: {} });
    await t.open(/AA/); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('9.3 setup: the notice shows for AA', !!t.nudge());
    await t.open(/BB/); await t.rail(/Growth chart/);
    A.ok('9.4 another infant\'s Growth page does not carry it', !t.nudge());
    await t.open(/AA/); await t.rail(/Growth chart/);
    A.ok('9.5 back on AA it is still there, while the order is owed', !!t.nudge());
  },

  async 'growth-draft'(A) {
    console.log('\n── 10 · a draft is not an order: the notice shows, and the button opens the draft ──');
    const t = await app({ log: { 'AA-BW900': [row(TODAY, { status: 'draft', calcInput: { curWtG: 900 } })] } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('10.1 the notice shows', /ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
    A.ok('10.1b …and does not say that only a measurement was entered: the draft may hold the feeds', !/ลงแค่|บันทึกแค่/.test(t.nudgeText()), t.nudgeText());
    await t.click(t.btn(/^ไปลงใบสั่ง$/, t.nudge())); await t.flush();
    A.ok('10.2 the button opens the Calculator', t.onCalc());
    A.eq('10.3 …and no second row for today is begun', t.callsOf('logDailyNutrition').length, 0);
  },

  async 'growth-yesterday'(A) {
    console.log('\n── 11 · the ward\'s lock asks for yesterday: the notice names yesterday ──');
    const t = await app({ entryLock: true, log: {} });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('11.1 the notice says yesterday\'s order is owed', /ยังไม่ได้ลงใบสั่งของเมื่อวาน/.test(t.nudgeText()), t.nudgeText());
    await t.click(t.btn(/^ไปลงใบสั่ง$/, t.nudge())); await t.flush(); await t.flush();
    A.ok('11.2 the button opens the Calculator on yesterday\'s date', t.onCalc() && t.bodyText().includes('กำลังบันทึกย้อนหลัง'), t.onCalc());
  },

  async 'growth-refused'(A) {
    console.log('\n── 11b · a weight the server refuses is not called saved (Vera) ──');
    const t = await app({ log: {} });
    t.server.hooks.updateWeights = () => ({ reply: { error: 'ระบบกำลังบันทึกรายการอื่นอยู่ — ลองใหม่อีกครั้ง', code: 'Busy', retryable: true } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.eq('11b.1 the weight was sent', t.callsOf('updateWeights').length, 1);
    A.ok('11b.2 refused: no notice says it was saved', !t.nudge(), t.nudgeText());
    delete t.server.hooks.updateWeights;
    await t.saveWeight(950);
    A.ok('11b.3 taken on the second try: the notice shows', /บันทึกแล้ว แต่ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
  },

  async 'growth-lock-draft'(A) {
    console.log('\n── 11c · under the lock, with today\'s order begun, the notice follows the lock (Vera) ──');
    const t = await app({ entryLock: true, log: { 'AA-BW900': [row(TODAY, { status: 'draft', calcInput: { curWtG: 900 } })] } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('11c.1 yesterday missing, a draft today: the notice names today', /ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
    await t.click(t.btn(/^ไปลงใบสั่ง$/, t.nudge())); await t.flush(); await t.flush();
    A.ok('11c.2 …and the button opens today\'s draft, not a back-fill', t.onCalc() && !t.bodyText().includes('กำลังบันทึกย้อนหลัง'));
  },

  async 'growth-lock-done'(A) {
    const t = await app({ entryLock: true, log: { 'AA-BW900': [row(TODAY)] } });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('11c.3 yesterday missing, today Submitted: no notice', t.callsOf('updateWeights').length === 1 && !t.nudge(), t.nudgeText());
  },

  async 'growth-nurse'(A) {
    console.log('\n── 12 · a nurse is told to ask the doctor, and is offered no order ──');
    const t = await app({ session: NURSE, log: {} });
    await t.open(); await t.rail(/Growth chart/); await t.saveWeight(950);
    A.ok('12.1 the notice shows', /ยังไม่ได้ลงใบสั่งของวันนี้/.test(t.nudgeText()), t.nudgeText());
    A.ok('12.2 …asking her to tell the doctor', /ยังค้างใน Needs entry แจ้งแพทย์ให้เช็กนมและสารน้ำ แล้วให้แพทย์กด Submit/.test(t.nudgeText()), t.nudgeText());
    A.ok('12.3 …with no button', !t.nudge().querySelector('button'));
  },

  async 'io-weight'(A) {
    console.log('\n── 13 · a weight saved with the nurses\' I/O says the same in its toast ──');
    const t = boot({ patients: [mkPatient()], log: {}, session: NURSE });
    t.quiet();
    // The sync carries a nursing list, as the live backend does (nursingLive).
    t.server.hooks.getActivePatients = () => ({ after: (data) => { data.nursing = {}; } });
    await t.start();
    const doc = t.window.document;
    await t.pickWard('NICU'); await t.openPatientRow(/AA/);
    await t.click(doc.querySelector('.nio-add'));
    const modal = () => doc.querySelector('.nursing-modal');
    await t.typeInto(t.fieldInput('น้ำหนัก', modal()), '955');
    await t.click([...modal().querySelectorAll('button')].find(b => b.textContent.trim() === 'บันทึก'));
    await t.flush(); await t.flush();
    A.eq('13.1 the weight was sent', t.callsOf('updateWeights').length, 1);
    A.ok('13.2 the toast says it is saved, and that the order is still owed',
      t.toasts().includes('⚠ บันทึกน้ำหนักแล้ว แต่ยังค้างใน Needs entry แจ้งแพทย์ให้ Submit ใบสั่งของวันนี้'), t.toasts());
  },

  async 'io-weight-doctor'(A) {
    console.log('\n── 13b · the same save by a doctor: the toast does not send her to a doctor ──');
    const t = boot({ patients: [mkPatient()], log: {}, session: DOCTOR });
    t.quiet();
    t.server.hooks.getActivePatients = () => ({ after: (data) => { data.nursing = {}; } });
    await t.start();
    const doc = t.window.document;
    await t.pickWard('NICU'); await t.openPatientRow(/AA/);
    await t.click(doc.querySelector('.nio-add'));
    const modal = () => doc.querySelector('.nursing-modal');
    await t.typeInto(t.fieldInput('น้ำหนัก', modal()), '955');
    await t.click([...modal().querySelectorAll('button')].find(b => b.textContent.trim() === 'บันทึก'));
    await t.flush(); await t.flush();
    A.eq('13b.1 the weight was sent', t.callsOf('updateWeights').length, 1);
    A.ok('13b.2 the toast says the order of today is not written yet',
      t.toasts().includes('⚠ บันทึกน้ำหนักแล้ว แต่ยังไม่ได้ลงใบสั่งของวันนี้ ยังค้างใน Needs entry'), t.toasts());
  },

  async 'io-weight-yesterday'(A) {
    console.log('\n── 13c · the ward\'s lock asks for yesterday: the toast names yesterday ──');
    const t = boot({ patients: [mkPatient()], log: {}, session: NURSE, entryLock: true });
    t.quiet();
    t.server.hooks.getActivePatients = () => ({ after: (data) => { data.nursing = {}; } });
    await t.start();
    const doc = t.window.document;
    await t.pickWard('NICU'); await t.openPatientRow(/AA/);
    await t.click(doc.querySelector('.nio-add'));
    const modal = () => doc.querySelector('.nursing-modal');
    await t.typeInto(t.fieldInput('น้ำหนัก', modal()), '955');
    await t.click([...modal().querySelectorAll('button')].find(b => b.textContent.trim() === 'บันทึก'));
    await t.flush(); await t.flush();
    A.eq('13c.1 the weight was sent', t.callsOf('updateWeights').length, 1);
    A.ok('13c.2 the toast names yesterday\'s order',
      t.toasts().includes('⚠ บันทึกน้ำหนักแล้ว แต่ยังค้างใน Needs entry แจ้งแพทย์ให้ Submit ใบสั่งของเมื่อวาน'), t.toasts());
  },

  async 'io-weight-quiet'(A) {
    const t = boot({ patients: [mkPatient()], log: { 'AA-BW900': [row(TODAY)] }, session: NURSE });
    t.quiet();
    t.server.hooks.getActivePatients = () => ({ after: (data) => { data.nursing = {}; } });
    await t.start();
    const doc = t.window.document;
    await t.pickWard('NICU'); await t.openPatientRow(/AA/);
    await t.click(doc.querySelector('.nio-add'));
    const modal = () => doc.querySelector('.nursing-modal');
    await t.typeInto(t.fieldInput('น้ำหนัก', modal()), '955');
    await t.click([...modal().querySelectorAll('button')].find(b => b.textContent.trim() === 'บันทึก'));
    await t.flush(); await t.flush();
    A.ok('13.3 today\'s order is Submitted: the toast is the plain one', t.toasts().includes('✓ บันทึกน้ำหนักแล้ว')
      && !t.toasts().some(m => /Needs entry/.test(m)), t.toasts());
  },
});
