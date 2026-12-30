// verify-review-0917-calc.cjs — the 2026-09-17 review of the TPN calculator and
// the printed pharmacy order (findings UP-C1…C13, SEC-F7). Drafts, save
// conflicts and the midnight rollover are in verify-review-0917-drafts.cjs.
//
// A wrong printed dose is the one failure this product cannot take back, so
// most of what is pinned here is WHEN the order may reach the form:
//   §1-§5  UP-C4  hard limits (lipid 4.5, K 3.5, NPE:AA ≤ 32) on the IV portion
//                 only (Praew, 2026-09-17) — full feeds no longer raise them —
//                 and the F1 invariant: no critical tile without a critical alert.
//                 §4 was revised on 2026-09-23: the NPE:AA LOW side (< 20) is a
//                 warning, not a save-blocking critical. See that section.
//   §6     UP-C1  every printed figure is unchanged (Praew: no change to r1 yet)
//   §7     UP-C3  ingredients with TPN volume 0 block Save and Print
//   §8     UP-C5  yesterday's Intake / Output never counts as today's
//   §9     UP-C2  a birth-weight edit leaves a saved order on its dosing weight (Pp, 2026-12-30; it re-dosed it and blocked Print until then)
//   §10    UP-C6  a critical alert the saved reason doesn't name blocks Print
//   §11    UP-C9  a tmp_ (not yet confirmed) row cannot be opened or printed
//   §12    UP-C12 central osmolarity tile range = the 1800 threshold
//   §13    UP-C13 no float noise in Volume / changes list; heparin hint units
//   §14    SEC-F7 the NeoFeed reason prompt warns against names and HNs
//
// Mounts the real <Calculator> and <DailyLog> in jsdom (same dev-only deps as
// verify-review-0911.cjs — see test/README.md). Fails against 42ce553.
const fs = require('fs');
const { printFormTicked: __printFormTicked } = require('./print-acks-helper.cjs');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
const R = (f) => fs.readFileSync(DIR + f, 'utf8');

let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(70)}${yes ? '' : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(70)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 3)); }
}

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
let printed = 0;
window.print = () => { printed++; };
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
// FBM with HMF is hidden from Step 2 (Pp, 2026-11-11, no HMF in Thailand); saved orders
// still compute on BM_HMF_24, so this harness unhides it to reach that row.
for (const p of D.EN_PRODUCTS || []) if (p.id === 'bmHmf') p.hidden = false;
for (const f of ['icons.jsx', 'calculator.jsx', 'log.jsx']) {
  vm.runInThisContext(babel.transformSync(R(f), {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
function inputFor(label) {
  const field = [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label));
  if (field) return field.querySelector('input');
  const row = [...container.querySelectorAll('.salt-row-grid')]
    .find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label));
  return row ? row.querySelector('input') : null;
}
function setField(label, value) {
  const input = inputFor(label);
  if (!input) throw new Error('field not found: ' + label);
  act(() => { valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
}
// Step 2 picks the milk, then its kcal/oz (Pp, 2026-10-28): set both selects
// of feed 1 (or 2) from one EN_DB key.
function selectFeed(key, feed = 1) {
  const at = window.NEOFEED_DATA.enProductOf(key);
  if (!at) throw new Error('Step 2 does not offer ' + key);
  for (const [cls, v] of [['en-product', at.product.id], ['en-strength', key]]) {
    const sel = container.querySelector(`.en-feed-${feed} .${cls}`);
    if (!sel) throw new Error(`no .${cls} on feed ${feed}`);
    act(() => { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(sel, v); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
  }
}
const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const clickAsync = (el) => act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const buttonText = (re) => [...container.querySelectorAll('button')].find(b => re.test(b.textContent));
const saveBtn = () => [...container.querySelectorAll('button')].find(b => ['Submit', 'บันทึก'].includes(b.textContent.trim()) || /กำลังบันทึก/.test(b.textContent));
const fillRequired = (tf) => ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']
  .forEach(l => setField(l, l === 'Target fluid' ? tf : 0));
const alertRows = () => [...container.querySelectorAll('.calc-bottom .alert-row')].map(a => ({
  level: ['crit', 'warn', 'info'].find(c => a.classList.contains(c)),
  title: a.querySelector('.title')?.textContent || '', text: a.textContent.replace(/\s+/g, ' ') }));
const critAlerts = () => alertRows().filter(a => a.level === 'crit');
const critTitles = () => critAlerts().map(a => a.title);
const alertText = (title) => (alertRows().find(a => a.title === title) || {}).text || '';
const tileStatus = (label) => {
  const m = [...container.querySelectorAll('.metric')].find(x => x.querySelector('.lbl')?.textContent === label);
  return m ? (m.className.match(/s-(\w+)/) || [])[1] : null;
};
const tileRange = (label) => [...container.querySelectorAll('.metric')]
  .find(x => x.querySelector('.lbl')?.textContent === label)?.querySelector('.range')?.textContent;
const printForm = () => __printFormTicked(container);
// An order with no TPN is submitted with Step 3's "No TPN" ticked (CR-NO-TPN-TICK, Pp 2026-11-01).
// …and with Step 2's "เช็กนมแล้ว" ticked (CR-NO-TPN-MILK-CHECK, Pp 2026-12-27).
const tickMilk = () => { const b = container.querySelector('label.milk-check input'); if (b && !b.checked) act(() => { b.click(); }); };
const tickNoTpn = () => { const b = container.querySelector('label.no-tpn-chk input'); if (b && !b.checked) act(() => { b.click(); }); tickMilk(); };
// The on-screen change list is a table since 2026-11-01: each row's name, old,
// new and unit cells, read back as "name: old → new unit".
const changeLines = () => [...container.querySelectorAll('.order-changes tbody tr')].map(tr => {
  const [name, from, , to, unit] = [...tr.cells].map(td => td.textContent.trim());
  return `${name}: ${from} → ${to}${unit ? ' ' + unit : ''}`;
}).join(' · ');
const printText = () => (printForm()?.textContent || '').replace(/\s+/g, ' ');
const missingText = () => [...container.querySelectorAll('div')].map(d => d.textContent).filter(t => /^ยังกรอกไม่ครบ/.test(t)).pop() || '';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function tryPrint() {
  printed = 0; const t0 = toasts.length;
  act(() => { document.dispatchEvent(new window.CustomEvent('__neofeed_print')); });
  // Print waits for the release read (calculator.jsx releaseBeforePrint),
  // opens all six steps and waits two frames before window.print: 42 ms on
  // Pp's PC on 2026-11-22, with or without fetch. A fixed 10 ms let that
  // print land in the NEXT tryPrint, so "prints" read 0 and the following
  // "does not print" read 1. Wait for the print or a refusal toast, up to 2 s.
  for (let ms = 0; ms < 2000 && printed === 0 && toasts.length === t0; ms += 10) {
    await act(async () => { await sleep(10); });
  }
  await act(async () => { await sleep(10); });
  return { printed, toasts: toasts.slice(t0).map(t => t.msg) };
}
// F1 (2026-09-11): a tile shown critical must be a critical line in the panel.
function f1(name) {
  const tiles = [...container.querySelectorAll('.metric.s-crit')].map(m => m.querySelector('.lbl')?.textContent);
  ok(`F1 · ${name}: no critical tile without a critical alert`, tiles.length === 0 || critAlerts().length > 0,
    { critTiles: tiles, critAlerts: critTitles() });
}

const BASE = { dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: '2026-09-15',
  userLabel: 'Dr Test (doc@kcmh.test)', onUpdate() { return Promise.resolve({ ok: true, lastModified: 'lm-u' }); },
  onSaved() {}, onWeightChange() {} };
function render(props) {
  act(() => { root.render(React.createElement(window.Calculator, { ...BASE, ...props })); });
}
function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear();
  render(props);
  act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => h.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
  // A first order has no route until one is pressed (Pp, 2026-10-21). These
  // orders were written when every new order started on Central.
  { const r = [...container.querySelectorAll('.step2-ctrl .seg button')];
    if (r.length && !r.some(b => b.classList.contains('on'))) act(() => { r.find(b => b.textContent.trim() === 'Central').dispatchEvent(new window.MouseEvent('click', { bubbles: true })); }); }
}
function logger() {
  const box = { entry: null, calls: 0 };
  box.onLog = (e) => { box.entry = e; box.calls++; return Promise.resolve({ ok: true, entryId: 'e-' + box.calls, lastModified: 'lm-' + box.calls }); };
  return box;
}
async function save(reason) {
  window.prompt = () => reason;
  await clickAsync(saveBtn());
}
const pt = (sid, bw, extra) => ({ sessionId: sid, name: sid.slice(0, 2), bw, currentBed: 'NICU 5', diagnosis: '-',
  weights: [{ dol: 1, w: bw }], admissionDate: '2026-09-05', ...extra });

(async () => {
  // ═══════════════════════ UP-C4 · hard limits on the IV portion ════════════
  await section('§1 UP-C4 · full enteral feeds raise no hard-limit alert (reviewer S2)', async () => {
    for (const [feed, vol, freq] of [['BM_HMF_24', 25, 8], ['FBM_PF_24', 30, 8], ['BM_20', 30, 8]]) {
      const log = logger();
      mount({ patient: pt('EN-1300', 1300), dol: 28, onLog: log.onLog });
      // Plan 150: BM_HMF_24 25 × 8 is 133 mL/kg/d, within 20 of it (CR-NO-TPN-PLAN is red since 2026-12-18).
      setField('Current weight', 1500); fillRequired(150);
      selectFeed(feed); setField('Volume(mL/feed)', vol); setField('Frequency', freq);
      tickNoTpn();
      eq(`${feed} ${vol}×${freq}: no critical alert`, critTitles(), []);
      ok(`${feed}: Lipid (total) tile is not critical`, !['crit', null].includes(tileStatus('Lipid (total)')), tileStatus('Lipid (total)'));
      ok(`${feed}: Potassium tile is not critical`, !['crit', null].includes(tileStatus('Potassium')), tileStatus('Potassium'));
      ok(`${feed}: NPC : Protein tile is not critical`, !['crit', null].includes(tileStatus('NPC : Protein')), tileStatus('NPC : Protein'));
      f1(feed);
      await save(null);
      ok(`${feed}: saves with no reason prompt`, log.calls === 1, toasts.slice(-1));
    }
  });

  // The limits are lipid 4.0 and K 5.0 since 2026-10-27 (TPN team; 4.5 and 3.5 before).
  await section('§2 UP-C4 · an IV breach is still a critical stop (lipid 4.8, K 5.5, pure PN)', async () => {
    const log = logger();
    mount({ patient: pt('IV-1000', 1000), onLog: log.onLog });
    setField('Current weight', 1000); fillRequired(160);
    setField('Volume(mL/day)', 110); setField('Dextrose final', 12.5); setField('10% Amino acid', 3.5); setField('20% lipid', 4.8);
    setField('KCl', 5.5); setField('10% Ca gluconate', 80); setField('Glycophos', 3);
    ok('lipid 4.8 raises "Lipid dose and rate above the limit" (dose and 0.2 g/kg/h over 24 h, one line since 2026-12-18)', critTitles().includes('Lipid dose and rate above the limit'), critTitles());
    ok('…showing the IV value against the limit', /Lipid IV 4\.8 g\/kg\/d > 4 g\/kg\/d hard limit/.test(alertText('Lipid dose and rate above the limit')), alertText('Lipid dose and rate above the limit'));
    ok('K 5.5 raises "Potassium critically out of range"', critTitles().includes('Potassium critically out of range'), critTitles());
    ok('…showing the IV value against the limit', /K IV 5\.5 mEq\/kg\/d > 5 mEq\/kg\/d hard limit/.test(alertText('Potassium critically out of range')), alertText('Potassium critically out of range'));
    ok('pure PN: no "total incl. EN" (IV and total are the same)', !/total incl\. EN/.test(alertText('Lipid dose and rate above the limit') + alertText('Potassium critically out of range')));
    // "Lipid rate …" (2026-09-28) is the infusion-rate ceiling, a separate check — not a second dose line.
    eq('one line per nutrient (no extra Lipid/Potassium "off target")', alertRows().filter(a => /^(Lipid|Potassium)/.test(a.title) && !/^Lipid rate/.test(a.title)).length, 2);
    ok('the TOTAL tiles are not critical', ['ok', 'warn'].includes(tileStatus('Lipid (total)')) && ['ok', 'warn'].includes(tileStatus('Potassium')),
      [tileStatus('Lipid (total)'), tileStatus('Potassium')]);
    f1('IV lipid 4.8 / K 5.5');
    await save(null);
    eq('Save without a reason is refused', log.calls, 0);
    await save('attending aware — synthetic');
    eq('with a reason it saves', log.calls, 1);
    ok('the override names both IV alerts', !!log.entry && ['Lipid dose and rate above the limit', 'Potassium critically out of range']
      .every(t => log.entry.calcInput.critOverride.alerts.includes(t)), log.entry && log.entry.calcInput.critOverride);
    ok('…and the saved order prints with it', /สั่งทั้งที่มีค่าวิกฤต/.test(printText()));
  });

  await section('§3 UP-C4 · IV lipid 4.8 with feeds on top: the alert shows both figures', async () => {
    mount({ patient: pt('IV-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(160);
    setField('Volume(mL/day)', 110); setField('Dextrose final', 12.5); setField('10% Amino acid', 3.5); setField('20% lipid', 4.8);
    selectFeed('BM_20'); setField('Volume(mL/feed)', 10); setField('Frequency', 8);
    ok('still critical on the IV 4.8', /Lipid IV 4\.8 g\/kg\/d > 4 g\/kg\/d/.test(alertText('Lipid dose and rate above the limit')), alertText('Lipid dose and rate above the limit'));
    ok('…with the TPN + EN total alongside', /total incl\. EN \d+(\.\d)? g\/kg\/d/.test(alertText('Lipid dose and rate above the limit')), alertText('Lipid dose and rate above the limit'));
    f1('IV lipid 4.8 + EN');
  });

  // Revised 2026-09-23 (safety review, BACKLOG § Next). UP-C4's decision — that
  // NPE:AA is judged on the BAG and not on TPN + EN — is unchanged and still
  // pinned here. What changed is the LEVEL of the low side.
  //
  // NPE:AA < 20 kcal/g AA means amino acid is being oxidised for fuel rather
  // than laid down. Real, but it is the ordinary shape of a ramping PN order:
  // amino acid reaches target on day 1 while dextrose and lipid climb over the
  // week. With AA 3.5 g/kg/d and lipid 3 g/kg/d the ratio only clears 20 at
  // GIR ≥ 8.8, so a fluid-restricted day-3 ELBW raised a CRITICAL alert
  // clearable only by typing an override reason — which is exactly the
  // rote-override problem UP-C4 fixed for lipid, K and osmolarity, surviving on
  // this one limit. The high side (> 32: excess non-protein energy, fat
  // deposition) is unchanged and still stops the order.
  await section('§4 UP-C4 · NPE:AA is judged on the bag; the low side warns', async () => {
    // Total NPE:AA in range but the bag alone is 18 kcal/g AA: (34 + 20) ÷ 3,
    // IV lipid at 10 kcal/g since 2026-11-18 (Pp, Q8). At 9 it was 17.
    mount({ patient: pt('NP-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    selectFeed('BM_20'); setField('Volume(mL/feed)', 8); setField('Frequency', 8);
    setField('Volume(mL/day)', 80); setField('Dextrose final', 12.5); setField('10% Amino acid', 3); setField('20% lipid', 2);
    eq('the NPC : Protein TOTAL tile is in range', tileStatus('NPC : Protein'), 'ok');
    // The amber NPE:AA lines (bag below 20, total below 24) went on 2026-12-18 (Pp); the red line below 12 stays.
    eq('the bag\'s NPE:AA of 18 raises no line, so an ordinary ramping order is not stopped',
       alertRows().filter(a => /^NPE:AA/.test(a.title)).map(a => a.level), []);
    f1('mixed PN + EN, IV NPE:AA 18');
    // Pure PN, 19.96 kcal/g (D9.6: 35.9 + 18 kcal over 2.7 g): never printed as
    // "20 < 20". Until 2026-11-18 the order was D10, 19.97 with lipid at 9 kcal/g.
    mount({ patient: pt('NP-850', 900), onLog: logger().onLog });
    setField('Current weight', 850); fillRequired(150);
    setField('Volume(mL/day)', 110); setField('Dextrose final', 9.6); setField('10% Amino acid', 3); setField('20% lipid', 2);
    eq('pure PN at 19.96: no NPE:AA line', alertRows().filter(a => /^NPE:AA/.test(a.title)).map(a => a.level), []);
    eq('…and the NPC : Protein tile is amber', tileStatus('NPC : Protein'), 'warn');
    // Since 2026-10-27 (TPN team) there is no high side: ESPGHAN's 30–40
    // kcal/g is a minimum. The stop is on the low side instead, below 12.
    mount({ patient: pt('NP-HI', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 150); setField('Dextrose final', 25); setField('10% Amino acid', 1); setField('20% lipid', 3);
    eq('NPE:AA far above 32 raises no NPE:AA line',
       alertRows().filter(a => /^NPE:AA/.test(a.title)).map(a => a.level), []);
    ok('…and no "> 32 hard limit" anywhere', !/> 32 hard limit/.test(alertRows().map(a => a.text).join(' ')));
    mount({ patient: pt('NP-LO', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 3.5);
    eq('NPE:AA below 12 (dextrose alone, AA 3.5) is critical',
       alertRows().filter(a => /^NPE:AA/.test(a.title)).map(a => a.level), ['crit']);
    ok('…and names the 12 floor', /kcal\/g AA < 12 \(TPN only\)/.test(alertText('NPE:AA critically low')), alertText('NPE:AA critically low'));
  });

  await section('§5 F1 · a critical tile is always a critical alert (more shapes)', async () => {
    mount({ patient: pt('OS-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    click(buttonText(/^Peripheral$/));
    setField('Dextrose final', 25);           // ingredient, no volume → peripheral osmolarity > 900
    eq('the Osmolarity tile is critical', tileStatus('Osmolarity'), 'crit');
    ok('…and so is an alert (it needed volume > 0)', critTitles().includes('Osmolarity > peripheral limit'), critTitles());
    f1('peripheral, dextrose with no volume');
    mount({ patient: pt('PR-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1100); fillRequired(150);
    selectFeed('BM_HMF_24'); setField('Volume(mL/feed)', 8); setField('Frequency', 8);
    setField('Volume(mL/day)', 90); setField('Dextrose final', 10); setField('10% Amino acid', 3.5); setField('20% lipid', 3);
    ok('protein 4.8 hard limit still on the TOTAL (unchanged, open question)', critTitles().includes('Protein critically out of range'), critTitles());
    f1('protein over 4.8 on PN + EN');
  });

  // ═══════════════════════ UP-C1 · nothing printed moved ════════════════════
  await section('§6 UP-C1 · every printed figure is what 42ce553 printed', async () => {
    // Figures = every numeric <strong> on #print-form outside the patient table
    // and the saved-by line, captured from 42ce553 for these orders. The stock
    // rounding stayed untouched until Pp settled it on 2026-10-27: every stock
    // mL at one decimal, half up ("1.25 > 1.3 ml").
    const figures = () => {
      const form = printForm(); if (!form) return null;
      const table = form.querySelector(':scope > table');
      return [...form.querySelectorAll('strong')].filter(s => !table.contains(s) && !/บันทึกโดย/.test(s.parentElement.textContent)).map(s => s.textContent.trim());
    };
    const P = pt('CAP-1', 1000, { admissionDate: '2026-09-07' });
    // Dead space is typed as 0 where an order sets none: at 42ce553 every new
    // order started at 0. Since 2026-09-18 one on NICU/SCN starts at 30
    // (verify-ward-requests-0918.cjs §10), which is a different order. full_en
    // has no TPN, so no bag and no dead space either way.
    //
    // All six recaptured 2026-09-22, twice, and NO printed number moved:
    //  1. TPN team feedback + Praew's no-trailing-zero rule. Compared figure
    //     by figure with main (6ee2762): the two cells of the new "ZnSO₄
    //     (Additional to the above)" line, "—" with no zinc, and the TPN
    //     volume without its trailing zero (60.0 → 60, 137.0 → 137, …).
    //  2. The two-page form (Praew: the doctor's page as the KCMH paper form,
    //     one row per product; pharmacy's working on the back). The figures
    //     come in another order and the back repeats the mL pharmacy draws
    //     up, so they were compared as sets with main: every number main
    //     printed is still printed, and no number is new; only the section
    //     headings ("1. Na⁺" … "Bag make-up") stopped being <strong>.
    // Was: e7466628370cc834, f8a53682fe1effb3, d70798321bad13ef,
    // 5baf4705b9b7adbd, a53c3c41e71fcc2d, abaff1c44614ae64 (main).
    // All six recaptured 2026-10-28 (the nutrition team's meeting), compared
    // figure by figure with main (ee25e86). What moved, and nothing else:
    // every order: "☑ 10% Aminoven infant" → "… / PED AMINE"; the four with a
    // fractional Vitalipid: Vitalipid rounded down (4.9 → 4, 4.4 → 4, front
    // and back), the lipid bag total (21 → 20, 20.9 → 20.5) and its rate
    // (0.87 → 0.84 / 0.85); with Mg: the front prints mg/kg and mg/day where
    // it printed mEq (0.35 → 4.25, 0.43 → 5.2), and the back's delivered line
    // prints mg and mg/kg in bold with the mEq/kg plain, one bold figure fewer.
    // Was: 390ca29da4f341e1, ba17666671df8c0d, 30f76745ade230f1,
    // 09902c477aeb84a5, 1128ab62af411542, 0ff753505cdb5791.
    // Recaptured again the same day: the lipid pump rate moved from the back to
    // the front (Pp, after Vera), so every order prints the same figures in a
    // new order; compared as sets, none moved. Was: 0f697ed4e353c958,
    // 6c0541ce27f2c9eb, 756059730014aafc, 676f2855f6d86f49, f3c3af970950b635,
    // 9f67f3512397c66b.
    // Five recaptured 2026-11-06, the pumps at 0.1 mL/hr (Pp), compared figure
    // by figure with main (ce06e16). What moved, and nothing else: the lipid
    // line's two figures, "over 24 h … Rate 0.29" → "Rate 0.3, infusion 23.3 h"
    // (S5_elbw), 0.84 → 0.9 / 22.3 h (parity_plain, parity_dead), 0.85 → 0.9 /
    // 22.8 h (mixed_pn_en), 1.17 → 1.2 / 23.3 h (lipid48_k4). Was:
    // a0830eea76d9d1e2, faa6c55faf16750c, 52076070c233c8a9, 2ac624971ae460f9,
    // f899f0d3e02d6223.
    // Five recaptured 2026-11-16, the front sheet's heparin line printing its
    // mL (ward: the paper had no heparin volume), compared figure by figure
    // with main (302dae6). One figure added to each, nothing moved or removed:
    // 0.6 mL (S5_elbw), 0.7 (parity_plain, parity_dead), 0.9 (mixed_pn_en),
    // 1.1 (lipid48_k4). Was:
    // 4665993be1d28165, d8e6e0037140316a, 4360095edf3f8a57, e69aa282b98914b1, 21f65359af7e9e7c.
    // Four recaptured 2026-11-16, the TPN unit's whole-mL amino acid and WFI and
    // the prepared volume up to the next 10 mL (Pp), compared figure by figure
    // with fabe44a. What moved, and nothing else: S5_elbw WFI 30.5 → 31 (60 −
    // 29.5, half up); parity_plain the amino acid 39.5 → 39 (3.9488 g, three
    // times), components 89 → 88.5, WFI 48 → 49 (48.5 up); mixed_pn_en the
    // amino acid 38.5 → 39 (three times), components 70.1 → 70.6, WFI 19.9 → 19
    // (19.4). parity_dead, 137 + 6.3 mL, is prepared at 150, not 143.3 (front,
    // back and bag line), Factor 1.291 → 1.351, so every bag figure scales by
    // 150/143.3: dextrose 17.9 → 18.8 g and D50W 35.8 → 38 mL (whole, 37.5 up),
    // amino acid 4.1 → 4.3 g and 41.3 → 43 mL, NaCl 3 → 3.1 mEq, Na acetate 1.4
    // → 1.5 mEq, K₂HPO₄ 1.7 → 1.8 mEq and mL, KCl 4 → 4.2 mEq and 2 → 2.1 mL,
    // MgSO₄ 5.5 → 5.7 mg, Ca gluconate 61 → 64 mg and 6.7 → 7 mL, Soluvit and
    // Peditrace 1.3 → 1.4, heparin 0.7 → 0.8 mL, components 93.3 → 98, WFI 50 →
    // 52. lipid48_k4 did not change: no dead space (D50W keeps 27.5), amino acid
    // 35 and WFI 32 were whole already. Was: 4c15805376de12fb, b05f7580288efc98,
    // 44855b86110a1f9d, 0e0e83347c3316b0.
    // Recaptured 2026-11-18, IV lipid at 10 kcal/g, not 9 (Pp, Q8), compared
    // figure by figure with d8eac99. Only the energy lines moved, by 1 kcal per
    // g of lipid: S5_elbw (1 g) TPN 35 → 36 kcal and 71 → 73 kcal/kg;
    // parity_plain and parity_dead (3.2 g) 103 → 106 kcal, 83 → 86 kcal/kg,
    // total 114 → 116; mixed_pn_en (3.3 g) 76 → 79, 69 → 72, total 116 → 119;
    // lipid48_k4 (4.8 g) 104 → 109, printed twice. Was: 465620d013bf7076,
    // 23e9333b3ea2f2a4, 6497fe44ac0f85d3, e0cb21941dc2b54a, 7d5e2d0e4b73f9a5.
    // Recaptured 2026-12-01, the GIR printed after D50W on the doctor's sheet
    // (Pp), compared figure by figure with 3d94141: one figure added to each,
    // nothing moved or removed: 8.3 (S5_elbw), 9.6 (parity_plain, parity_dead),
    // 5.7 (mixed_pn_en), 9.5 (lipid48_k4). Was: 3eb080423227856a,
    // 7b3506d9c4c76f8d, 5bdce7bccce26656, a24d429deafa65d3, 8dd2b8f9986254fe.
    const ORDERS = {
      S5_elbw: ['c47f80ff4ba82099', { ...P, bw: 500, weights: [{ dol: 1, w: 500 }] }, () => {
        setField('Current weight', 500); fillRequired(150);
        setField('Volume(mL/day)', 60); setField('ปริมาตรคาสาย', 0); setField('Dextrose final', 10); setField('10% Amino acid', 3); setField('20% lipid', 2);
        setField('20% NaCl', 1); setField('Na Acetate', 1); setField('KCl', 1); setField('Glycophos', 1); }],
      // Recaptured 2026-10-27, every stock mL at one decimal (Pp). Exactly 3 of
      // its 105 figures moved: MgSO₄ 0.53 → 0.5 (front and back), heparin
      // 0.69 → 0.7 (was 28dee697feed160b).
      parity_plain: ['50415aa2434d4d93', P, () => PARITY.forEach(([l, v]) => setField(l, v))],
      // Recaptured 2026-09-18 when Soluvit/Peditrace began scaling with the
      // overfill (Praew). Exactly 4 of its 90 figures moved: Soluvit 1.2 → 1.3,
      // Peditrace 1.2 → 1.3, components 93.1 → 93.3, WFI 50.2 → 50 (was aa0510d437c34170).
      // Recaptured 2026-10-27, one decimal: exactly 5 of its 106 moved. K₂HPO₄
      // 1.68 → 1.7 and MgSO₄ 0.56 → 0.6 (front and back), heparin 0.72 → 0.7
      // (was 0db6f59f3b7827db).
      parity_dead: ['029c13ea063ad769', P, () => { PARITY.forEach(([l, v]) => setField(l, v)); setField('ปริมาตรคาสาย', 6.3); }],
      // Recaptured 2026-10-17, when EN_DB was rebuilt from the handbook pages
      // (BM + HMF Ca 115 → 116.05, P 59 → 59.87 mg/100 mL). Exactly 4 of its 86
      // figures moved: EN Ca 67 → 68, EN PO₄ 34 → 35, total Ca 127 → 128,
      // total PO₄ 65 → 66 (was 981b3ea0856ce4b9).
      // Recaptured 2026-10-27, one decimal: exactly 2 of its 86 moved, MgSO₄
      // 0.41 → 0.4 front and back (was 9039368c94184bc9).
      mixed_pn_en: ['0e8c5097d3a34bbc', P, () => {
        setField('Current weight', 1100); fillRequired(150); selectFeed('BM_HMF_24'); setField('Volume(mL/feed)', 8); setField('Frequency', 8);
        setField('Volume(mL/day)', 90); setField('ปริมาตรคาสาย', 0); setField('Dextrose final', 10); setField('10% Amino acid', 3.5); setField('20% lipid', 3);
        setField('20% NaCl', 2); setField('KCl', 2); setField('10% Ca gluconate', 60); setField('Glycophos', 2); setField('MgSO₄', 3.64575); }],   // 0.3 mEq, typed in mg since 2026-10-28
      lipid48_k4: ['bef848b6f8019ea3', P, () => {
        setField('Current weight', 1000); fillRequired(160);
        setField('Volume(mL/day)', 110); setField('ปริมาตรคาสาย', 0); setField('Dextrose final', 12.5); setField('10% Amino acid', 3.5); setField('20% lipid', 4.8);
        setField('KCl', 4); setField('10% Ca gluconate', 80); setField('Glycophos', 3); }],
      // Recaptured 2026-09-18: with no TPN there is no bag, so Soluvit and
      // Peditrace are no longer printed as mL for it (review finding 4).
      // Exactly 4 of its 61 figures moved: Soluvit 1.5 → —, Peditrace 1.5 → —,
      // components 3 → —, WFI -3 → 0 (was c9690daa62ccf31f).
      // Recaptured 2026-10-17, EN_DB from the handbook (Hi-Q LBW Ca 84 → 98.4
      // mg/100 mL, Table 5 p. 16). Exactly 2 of its 64 figures moved: Ca 134 →
      // 157, printed twice; PO₄ stays 88 (was 0b623805fb1acb17).
      // A full-feeds order is ticked "No TPN" and, since 2026-11-01, is never
      // printed (Pp): no figures (its digest was 96c0d8047fc2076a).
      full_en: [null, P, () => {
        setField('Current weight', 1500); fillRequired(160); selectFeed('FBM_PF_24'); setField('Volume(mL/feed)', 30); setField('Frequency', 8); tickNoTpn(); }],
    };
    const PARITY = [['Current weight', 1234], ['Target fluid', 150], ['Other IV', 3], ['Drug volume', 2],
      ['Volume(mL/feed)', 7], ['Frequency', 8], ['Volume(mL/day)', 137], ['ปริมาตรคาสาย', 0], ['Dextrose final', 12.5],
      ['10% Amino acid', 3.2], ['20% lipid', 2.6], ['Heparin', 0.5],
      ['20% NaCl', 2.3], ['Na Acetate', 1.1], ['Glycophos', 0.7], ['KCl', 3.1], ['K₂HPO₄', 1.3],
      ['MgSO₄', 4.253375], ['10% Ca gluconate', 47],   // 0.35 mEq, typed in mg since 2026-10-28
      ['Iron', 2.5], ['ปริมาณ elem Ca', 60], ['ปริมาณ elem P', 35], ['Vitamin D', 450],
      ['Input', 180], ['Urine output', 90], ['Drain content', 0]];
    for (const [name, [digest, patient, fill]] of Object.entries(ORDERS)) {
      mount({ patient, onLog: logger().onLog, userLabel: 'Dr Test' });
      fill();
      await save('capture reason');
      const figs = figures();
      if (digest === null) { ok(`${name}: a No TPN order prints nothing`, !figs, figs && figs.length); continue; }
      const got = figs && crypto.createHash('sha256').update(JSON.stringify(figs)).digest('hex').slice(0, 16);
      eq(`${name}: the ${figs ? figs.length : 0} printed figures are unchanged`, got, digest);
      if (name === 'S5_elbw') {
        const t = printText();
        ok('S5: 20% NaCl 0.5 mEq = 0.1 mL · Na acetate 0.2 mL · KCl 0.3 mL (r1, as before)',
          ['0.5 mEq = 0.1 mL', '0.5 mEq = 0.2 mL', '0.5 mEq = 0.3 mL'].every(s => t.includes(s)), t.match(/[\d.]+ mEq = [\d.]+ mL/g));
        ok('S5: delivered Na⁺ 1.5 mEq = 3 mEq/kg · K⁺ 0.5 mEq = 1 mEq/kg', /Na⁺ 1\.5 mEq = 3 mEq\/kg/.test(t) && /K⁺ 0\.5 mEq = 1 mEq\/kg/.test(t));
      }
      if (name === 'parity_dead') {
        // The front sheet's additions of 2026-12-01, worked by hand (RV-CALC-TEST): 137 mL ordered + 6.3 mL dead
        // volume, prepared at 150 mL; Factor 1.351, the same f(calc.factor, 3) the back sheet prints;
        // GIR from the delivered 137 mL: 137 × 12.5% = 17.1 g ÷ 1.234 kg ÷ 1.44 = 9.6 (the prepared 150 mL would give 10.6);
        // K⁺ in bag = (3.1 KCl + 1.3 K₂HPO₄) mEq/kg × 1.234 kg ÷ 0.137 L = 39.6 mEq/L, on the KCl line.
        const form = printForm(), sq = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
        eq('parity_dead: Factor after Bag osm, 9 px', [sq(form?.querySelector('.print-factor')), form?.querySelector('.print-factor')?.style.fontSize], ['· Factor 1.351', '9px']);
        eq('parity_dead: GIR after D50W, from the delivered volume', sq(form?.querySelector('.print-gir')), '(GIR 9.6 mg/kg/min)');
        const kcl = form?.querySelector('.print-kbag')?.closest('td');
        ok('parity_dead: K⁺ in bag 39.6 mEq/L (KCl + K₂HPO₄) sits in the KCl cell', /^☑ KCl \(2 mEq\/mL\) · K⁺ in bag 39\.6 mEq\/L \(KCl \+ K₂HPO₄\)$/.test(sq(kcl)), sq(kcl));
        eq('parity_dead: Peripheral and Central on their own lines', [...(form?.querySelectorAll('.print-route div div div') || [])].map(sq), ['☐ Peripheral (<900 mOsm/L)', '☑ Central']);
        const box = form?.querySelector('.print-sticker-box');
        eq('parity_dead: the sticker box is 62 × 21 mm at any fit step', [box?.style.width, box?.style.height], ['calc(62mm / var(--print-zoom, 1))', 'calc(21mm / var(--print-zoom, 1))']);
        ok('…and says เขียนหรือติดสติกเกอร์, with no ตรวจตัวตน', /เขียนหรือติดสติกเกอร์/.test(sq(box)) && !/ตรวจตัวตน/.test(sq(form)), sq(box));
      }
    }
  });

  // ═══════════════════════ UP-C3 · ingredients with no volume ═══════════════
  await section('§7 UP-C3 · TPN volume 0 with bag ingredients blocks Save and Print', async () => {
    const yesterday = { entryId: 'e-y', lastModified: 'lm-y', ts: '2026-09-14', dol: 16, weight: 1250,
      ioInput: 180, ioOutput: 90, drainContent: 0,
      calcInput: { curWtG: 1250, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, totalTPN_mL: 60, dexPct: 10, aaPerKg: 2,
        lipidPerKg: 1, naCl: 2, kCl: 1, caPerKg: 60, glycophosP: 1, enType: 'BM_20', enVol: 15, enFreq: 8 } };
    const log = logger();
    mount({ patient: pt('ZV-1200', 1200), dol: 17, baselineEntry: yesterday, previousEntry: yesterday, onLog: log.onLog });
    fillRequired(150);
    setField('Current weight', 1200);   // never carried over since 2026-12-24
    setField('Volume(mL/day)', 0); setField('20% lipid', 0);          // TPN stopped, ingredients left in
    const msg = container.querySelector('.zero-volume-bag')?.textContent || '';
    ok('the form says volume 0 with ingredients, and names them',
      /ปริมาตร TPN = 0 แต่ยังมีส่วนประกอบในถุง: Amino acid, Dextrose, 20% NaCl, Glycophos, KCl, Ca gluconate/.test(msg), msg);
    eq('Save is disabled', saveBtn()?.disabled, true);
    await save('x');
    eq('…and nothing is saved', log.calls, 0);
    ok('the over-full bag is a critical alert on screen (it needed volume > 0)', critTitles().includes('Bag cannot be made (ใส่ถุงไม่ได้)'), critTitles());
    ok('…and the bag make-up panel is shown', /WFI q\.s\./.test(container.textContent));
    for (const l of ['10% Amino acid', 'Dextrose final', '20% NaCl', 'KCl', 'Glycophos', '10% Ca gluconate']) setField(l, 0);
    ok('removing the ingredients lifts the zero-volume block', !container.querySelector('.zero-volume-bag'));
    ok('…and the order, now without TPN, waits for "No TPN" (CR-NO-TPN-TICK)', !!container.querySelector('.no-tpn-unticked') && saveBtn()?.disabled === true);
    tickNoTpn();
    ok('ticked: Submit is enabled', saveBtn()?.disabled === false);
    // Every fresh form ticks Soluvit/Peditrace and sets heparin 1 U/mL; counting
    // those would block every feeds-only and NPO day.
    const soluvit = [...container.querySelectorAll('input[type=checkbox]')].find(i => /Soluvit/.test(i.closest('label')?.textContent || ''));
    ok('…with Soluvit still ticked and heparin still 1 U/mL', !!soluvit?.checked && inputFor('Heparin').value === '1',
      { soluvit: soluvit?.checked, heparin: inputFor('Heparin').value });
    // 96 mL/kg/d of feeds against a plan of 150: "No TPN: feeds well below the fluid plan" takes a reason (2026-12-18).
    await save('synthetic: feeds advancing');
    eq('the feeds-only day saves', log.entry && log.entry.route, 'Enteral only');

    const legacy = { entryId: 'e-zv', lastModified: 'lm-zv', ts: '2026-09-15', dol: 18, weight: 1250,
      ioInput: 120, ioOutput: 60, drainContent: 0,
      calcInput: { curWtG: 1250, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 120, ioOutput: 60, drainContent: 0,
        totalTPN_mL: 0, aaPerKg: 3, enType: 'BM_20', enVol: 20, enFreq: 8 } };
    mount({ patient: pt('ZV-1200', 1200), dol: 18, editEntry: legacy, logDate: null, onLog: log.onLog });
    ok('a saved row with AA and no volume has no print form', !printForm());
    const p = await tryPrint();
    eq('Print order does not print it', p.printed, 0);
    ok('…and says why', p.toasts.some(t => /ปริมาตร TPN = 0/.test(t)), p.toasts);
  });

  // ═══════════════════════ UP-C5 · Intake / Output is per day ═══════════════
  await section('§8 UP-C5 · yesterday\'s Intake / Output never satisfies today\'s gate', async () => {
    const P = pt('IO-1200', 1200, { weights: [{ dol: 1, w: 1200 }, { dol: 9, w: 1180 }] });
    const yesterday = { entryId: 'e-y', lastModified: '2026-09-14T03:00:00.000Z', ts: '2026-09-14', dol: 10, weight: 1180,
      ioInput: 170, ioOutput: 95, drainContent: 12,
      calcInput: { curWtG: 1180, fluidTargetPerKg: 150, otherIV_mL: 3, drug_mL: 2, ioInput: 170, ioOutput: 95, drainContent: 12,
        totalTPN_mL: 120, dexPct: 10, aaPerKg: 3, lipidPerKg: 3 } };
    const log = logger();
    mount({ patient: P, dol: 11, baselineEntry: yesterday, previousEntry: yesterday, onLog: log.onLog });
    eq('Urine output starts blank', inputFor('Urine output').value, '');
    eq('Drain content starts blank', inputFor('Drain content').value, '');
    ok('…both are listed as missing', /Urine output/.test(missingText()) && /Drain content/.test(missingText()), missingText());
    eq('Save is disabled', saveBtn()?.disabled, true);
    ok('yesterday\'s plan is still the starting point (AA 3)', inputFor('10% Amino acid').value === '3', inputFor('10% Amino acid').value);
    setField('Urine output', 70); setField('Drain content', 5);
    setField('Current weight', 1180);   // never carried over since 2026-12-24
    await save('x');
    eq('today\'s typed figures are what is saved', log.entry && [log.entry.ioOutput, log.entry.drainContent], [70, 5]);

    window.localStorage.clear();
    act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
    window.localStorage.setItem('neofeed_calc_IO-1200', JSON.stringify({ curWtG: 1190, ioInput: 160, ioOutput: 88, drainContent: 9, aaPerKg: 2.5, savedAt: new Date().toISOString() }));
    render({ patient: P, dol: 11, logDate: null, onLog: log.onLog });
    eq('the "previous submission" prefill blanks Urine output too', inputFor('Urine output').value, '');
    eq('…and Drain content', inputFor('Drain content').value, '');

    const legacy = { entryId: 'e-old', lastModified: '2026-08-01T03:00:00.000Z', ts: '2026-08-01', dol: 5, weight: 1100,
      ioInput: 0, ioOutput: 0, drainContent: 0,          // Number('' || 0) from the backend
      calcInput: { curWtG: 1100, fluidTargetPerKg: 120, otherIV_mL: 0, drug_mL: 0, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3 } };
    mount({ patient: P, dol: 5, editEntry: legacy, logDate: null, onLog: log.onLog });
    eq('a legacy row\'s never-recorded Urine output comes back blank', inputFor('Urine output').value, '');
    ok('…and is missing, not "entered"', /Urine output/.test(missingText()) && /Input/.test(missingText()), missingText());
    mount({ patient: P, dol: 5, editEntry: { ...legacy, calcInput: { ...legacy.calcInput, ioInput: 0, ioOutput: 0, drainContent: 0 } }, logDate: null, onLog: log.onLog });
    eq('a row that recorded zeros still reopens with "0"', inputFor('Urine output').value, '0');
  });

  // ═══════════════════════ UP-C2 · the dosing weight moved ══════════════════
  await section('§9 UP-C2 · a birth-weight edit never moves the weight a saved order was dosed on', async () => {
    const P900 = pt('BW-900', 900, { admissionDate: '2026-09-08' });
    // Dextrose 12.5 % + lipid 3: no critical value, so only the weight is under test.
    // The current stamp keeps calcMoved out of it: an unstamped row is held anyway.
    const inputs = { curWtG: 850, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 130, ioOutput: 60, drainContent: 0,
      totalTPN_mL: 110, dexPct: 12.5, aaPerKg: 3, lipidPerKg: 3, naCl: 2, kCl: 1, caPerKg: 60, glycophosP: 1,
      constantsVersion: D.CONSTANTS_VERSION };
    const row = (ci, extra) => ({ entryId: 'e-bw', lastModified: '2026-09-15T02:00:00.000Z', ts: '2026-09-15', dol: 10, weight: 850,
      ioInput: 130, ioOutput: 60, drainContent: 0, calcInput: ci, ...extra });

    // A row saved by this build carries calcInput.tpnWtG.
    const log = logger();
    mount({ patient: P900, onLog: log.onLog });
    Object.entries({ 'Current weight': 850, 'Target fluid': 150, 'Other IV': 0, 'Drug volume': 0, 'Input': 130, 'Urine output': 60, 'Drain content': 0,
      'Volume(mL/day)': 110, 'Dextrose final': 12.5, '10% Amino acid': 3, '20% lipid': 3, '20% NaCl': 2, 'KCl': 1, '10% Ca gluconate': 60, 'Glycophos': 2 })
      .forEach(([l, v]) => setField(l, v));
    await save('x');
    eq('a save records the resolved dosing weight (floored at BW 900)', log.entry && log.entry.calcInput.tpnWtG, 900);
    const saved = row(log.entry.calcInput, { gir: log.entry.gir, enVolPerKg: log.entry.enVolPerKg });

    mount({ patient: P900, editEntry: saved, logDate: null });
    ok('reopened at BW 900 it is printable', !!printForm());
    const upd = [];
    render({ patient: { ...P900, bw: 1000 }, editEntry: saved, logDate: null, onUpdate: (id, lm, e) => { upd.push(e); return Promise.resolve({ ok: true, lastModified: 'lm-2' }); } });
    // Pp, 2026-12-30: "แก้ไข birth weight หรือ current weight ใหม่ได้โดยที่ไม่ไปรบกวน TPN cal weight".
    eq('BW corrected to 1000: the order stays on the 900 g it was dosed on', inputFor('TPN calc. weight')?.value, '900');
    ok('…and is still printable, on 900 g', !!printForm() && /0\.9/.test(printForm().textContent), printForm()?.textContent?.slice(0, 200));
    ok('…with no line saying the dosing weight changed', !container.querySelector('.print-blocked'));
    ok('…and the form names both weights', /คงไว้ที่ 900 g.*อัตโนมัติ = 1,?000 g/.test(container.querySelector('.tpn-wt-manual')?.textContent || ''));
    const p = await tryPrint();
    eq('Print order prints', p.printed, 1);
    setField('TPN calc. weight', 1000);
    ok('1,000 g typed in TPN calc. weight: withheld until it is saved', !printForm());
    await save('x');
    eq('…saving records the new dosing weight', upd[0] && upd[0].calcInput.tpnWtG, 1000);
    ok('…and the order is printable again', !!printForm());

    // A row saved before tpnWtG existed: its own GIR column is the evidence.
    const { tpnWtG, ...legacyCI } = log.entry.calcInput;
    const legacy = row(legacyCI, { gir: log.entry.gir });
    mount({ patient: P900, editEntry: legacy, logDate: null });
    ok('legacy row with a GIR, BW unchanged: printable', !!printForm());
    render({ patient: { ...P900, bw: 1000 }, editEntry: legacy, logDate: null });
    ok('legacy row, BW corrected: the GIR shows the weight moved → withheld', !printForm());
    mount({ patient: P900, editEntry: row(inputs), logDate: null });
    render({ patient: { ...P900, bw: 1000 }, editEntry: row(inputs), logDate: null });
    ok('no tpnWtG and no GIR: the dosing-weight rule does not hold it back', !!printForm());
    // A real row that old has no CONSTANTS_VERSION stamp either: calcMoved holds
    // it (Vera, this PR). On 55d893d this order printed.
    const { constantsVersion, ...unstamped } = inputs;
    mount({ patient: P900, editEntry: row(unstamped), logDate: null });
    render({ patient: { ...P900, bw: 1000 }, editEntry: row(unstamped), logDate: null });
    ok('…the same row unstamped is held until it is saved again', !printForm()
      && /NeoFeed ปรับการคำนวณหลังคำสั่งนี้ถูกบันทึก/.test(container.querySelector('.print-blocked')?.textContent || ''),
      container.querySelector('.print-blocked')?.textContent);
    const overridden = row({ ...inputs, tpnWtOverrideG: 950, tpnWtG: 950 });
    mount({ patient: P900, editEntry: overridden, logDate: null });
    render({ patient: { ...P900, bw: 1000 }, editEntry: overridden, logDate: null });
    ok('a manual dosing weight is not moved by a BW edit → still printable', !!printForm());
  });

  // ═══════════════════════ UP-C6 · unacknowledged critical values ═══════════
  await section('§10 UP-C6 · Print/Copy need every critical alert named in the saved reason', async () => {
    const P = pt('K5-900', 900, { admissionDate: '2026-09-08' });
    // Stamped, so only the critical-value rule holds it (calcMoved holds an unstamped row).
    const ci = { curWtG: 850, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 130, ioOutput: 60, drainContent: 0,
      // K 6: above the 5.0 IV hard limit (it was K 5 against 3.5 until 2026-10-27).
      totalTPN_mL: 110, dexPct: 12.5, aaPerKg: 3, lipidPerKg: 3, naCl: 2, kCl: 6, caPerKg: 60, glycophosP: 1,
      constantsVersion: D.CONSTANTS_VERSION };
    const row = (extra) => ({ entryId: 'e-k5', lastModified: 'lm-k5', ts: '2026-09-15', dol: 10, weight: 850,
      ioInput: 130, ioOutput: 60, drainContent: 0, calcInput: { ...ci, ...extra } });
    mount({ patient: P, editEntry: row({}), logDate: null });
    const titles = critTitles();
    ok('the legacy K 6 row shows critical alerts', titles.includes('Potassium critically out of range'), titles);
    ok('…saved with no reason: no print form', !printForm());
    const p = await tryPrint();
    eq('Print order does not print', p.printed, 0);
    ok('…toast: critical value without a reason', p.toasts.some(t => /มีค่าวิกฤตที่ยังไม่ได้ระบุเหตุผล — บันทึกพร้อมเหตุผลก่อนพิมพ์/.test(t)), p.toasts);
    ok('…and the banner names the alerts', /Potassium critically out of range/.test(container.querySelector('.print-blocked')?.textContent || ''));
    mount({ patient: P, editEntry: row({ critOverride: { reason: 'r', alerts: [titles[0]], at: 'x' } }), logDate: null });
    ok(`a reason naming only "${titles[0]}" of ${titles.length}: still withheld`, titles.length < 2 || !printForm(), titles);
    mount({ patient: P, editEntry: row({ critOverride: { reason: 'hyperkalaemia treated', alerts: titles, at: 'x' } }), logDate: null });
    // Potassium critically out of range takes a reason at Submit but no tick before Print (Pp, 2026-12-01).
    ok('a reason naming every critical alert: printable with no tick (2026-12-01)',
      !!printForm() && container.querySelectorAll('.print-ack input').length === 0, titles);
    const p2 = await tryPrint();
    eq('…and Print order prints', p2.printed, 1);
  });

  // ═══════════════════════ UP-C9 · optimistic tmp_ rows ═════════════════════
  await section('§11 UP-C9 · a tmp_ row cannot be opened, saved or printed', async () => {
    const P = pt('TM-1000', 1000);
    const ci = { curWtG: 1000, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 150, ioOutput: 80, drainContent: 0,
      totalTPN_mL: 110, dexPct: 12.5, aaPerKg: 3, lipidPerKg: 3 };
    for (const id of ['tmp_1726540000000_abc', 'local_tmp_1726540000000_abc']) {
      const upd = [];
      mount({ patient: P, editEntry: { entryId: id, lastModified: '2026-09-15', ts: '2026-09-15', dol: 10, weight: 1000, calcInput: ci },
        logDate: null, onDelete() {}, onUpdate: (i) => { upd.push(i); return Promise.resolve({ ok: true }); } });
      ok(`${id.split('_1')[0]}: no print form`, !printForm());
      const p = await tryPrint();
      ok('…Print order refuses, saying it is still saving', p.printed === 0 && p.toasts.some(t => /กำลังบันทึก/.test(t)), p);
      eq('…Save is disabled', saveBtn()?.disabled, true);
      ok('…no delete button', !buttonText(/ลบบันทึกนี้/));
    }
    act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
    const edited = [], deleted = [];
    const rows = [
      { entryId: 'tmp_1726540000000_abc', ts: '2026-09-15', dol: 10, weight: 1000, route: 'TPN central', status: 'submitted' },
      { entryId: 'e-real', ts: '2026-09-14', dol: 9, weight: 990, route: 'TPN central', status: 'submitted' },
    ];
    window.confirm = () => false;
    act(() => { root.render(React.createElement(window.DailyLog, { patient: P, log: { [P.sessionId]: rows }, dol: 10,
      onAddToday() {}, onEditEntry: (e) => edited.push(e.entryId), onDeleteEntry: (e) => deleted.push(e.entryId) })); });
    const trs = [...container.querySelectorAll('table.tbl tbody tr')];
    // DOL · Date · Weight …: the weight is the third cell, its unit in the header.
    const byWeight = (w) => trs.find(tr => tr.cells[2]?.textContent.trim() === w);
    const tmpRow = byWeight('1000'), realRow = byWeight('990');
    ok('the log shows the tmp_ row as "กำลังบันทึก…"', /กำลังบันทึก…/.test(tmpRow?.textContent || ''), tmpRow?.textContent);
    click(tmpRow);
    eq('clicking it opens nothing', edited, []);
    ok('…and it has no delete button', !tmpRow.querySelector('.icon-btn'));
    click(realRow);
    eq('a confirmed row still opens', edited, ['e-real']);
    ok('…and keeps its delete button', !!realRow.querySelector('.icon-btn'));
  });

  // ═══════════════════════ UP-C12 · central osmolarity range ════════════════
  // Since 2026-09-28 a central line has no upper osmolarity limit (Praew), so its
  // tile shows the figure with no range; peripheral keeps 0–900.
  await section('§12 UP-C12 · central osmolarity has no range and no limit; peripheral 0–900', async () => {
    mount({ patient: pt('OS-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 25); setField('10% Amino acid', 4.5);
    eq('central tile: no range', tileRange('Osmolarity'), undefined);
    eq('~1700 mOsm/L on a central line: ok, no alert', [tileStatus('Osmolarity'), alertRows().filter(a => /smolar/.test(a.title)).length], ['ok', 0]);
    click(buttonText(/^Peripheral$/));
    eq('peripheral tile range unchanged', tileRange('Osmolarity'), '0–900');
  });

  // ═══════════════════════ UP-C13 · display artefacts ═══════════════════════
  await section('§13 UP-C13 · Rate × 24 float noise and the heparin hint', async () => {
    const prev = { entryId: 'e-p', lastModified: 'lm-p', ts: '2026-09-14', dol: 9, weight: 1000,
      calcInput: { curWtG: 1000, fluidTargetPerKg: 150, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3, lipidPerKg: 3 } };
    mount({ patient: pt('RT-1000', 1000), previousEntry: prev, onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    setField('Rate', 4.1);
    eq('Rate 4.1 mL/hr → Volume box "98.4"', inputFor('Volume(mL/day)').value, '98.4');
    ok('changes list reads 100 → 98.4', /TPN volume: 100 → 98\.4 mL\/d/.test(changeLines()), changeLines());
    mount({ patient: pt('RT-1000', 1000), previousEntry: { ...prev, calcInput: { ...prev.calcInput, totalTPN_mL: 98.39999999999999 } }, onLog: logger().onLog });
    setField('Current weight', 1000); setField('Volume(mL/day)', 100);
    ok('a stored 98.39999999999999 is described as 98.4', /TPN volume: 98\.4 → 100 mL\/d/.test(changeLines()), changeLines());
    setField('ปริมาตรคาสาย', 20); setField('Heparin', 1);
    const hint = inputFor('Heparin').closest('.field').querySelector('.field-hint')?.textContent || '';
    // The "→ 1.2 mL of 100 U/mL" half left the screen on 2026-11-06 (Pp: "Hide them all").
    // 100 + 20 mL is prepared at 130 since 2026-11-16 (the next 10 mL above 120), so 130 U.
    ok('heparin hint: units from the prepared 130 mL (100 + 20, up to the next 10), and no stock mL', /total 130 U\/day/.test(hint) && !/mL of 100 U\/mL/.test(hint), hint);
  });

  await section('§14 SEC-F7 · the NeoFeed reason prompt keeps names and HNs out', async () => {
    mount({ patient: pt('F7-1000', 1000), onLog: logger().onLog });
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 110); setField('Dextrose final', 10); setField('10% Amino acid', 3); setField('KCl', 6);
    let promptText = '';
    window.prompt = (t) => { promptText = t; return null; };
    await clickAsync(saveBtn());
    ok('prompt says ห้ามใส่ชื่อหรือ HN', /ห้ามใส่ชื่อหรือ HN/.test(promptText), promptText);
  });

  act(() => { root.unmount(); });
  console.log(`\nREVIEW 2026-09-17 · CALCULATOR: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
