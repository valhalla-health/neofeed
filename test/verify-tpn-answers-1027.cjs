// verify-tpn-answers-1027.cjs — the nutrition unit's and TPN team's answers of
// 2026-10-25 to Pp's 2026-10-19 question sheet, with Pp's readings of
// 2026-10-27 where an answer could go two ways (CHANGELOG 2026-10-27).
//
// What the other harnesses do not already pin:
//   §1  the numbers themselves: the named hard limits, the bottle, vitamin D,
//       heparin, the ZnSO₄ stock and CONSTANTS_VERSION;
//   §2  fluid from DOL 6 is 140–160 on every preterm tier, VLBW DOL 5 160–180
//       (Jochum Tables 1–3); Ca, P and Mg keep the first-days ranges to DOL 7;
//   §3  the NPC : Protein tile has no upper end and reads "≥ 24";
//   §3b IV NPE:AA below 12 is a red line, and Submit asks no reason for it
//       (Pp, 2026-10-27, after Vera);
//   §3c protein above 4.5 on feeds alone is critical: the limit counts
//       TPN + feeds (Pp, 2026-10-27, after Vera);
//   §3d GIR 12.01 reads "12.01"; a peripheral bag that prints 900 mOsm/L is
//       red, one that prints 899 is not (Pp: 900 is over; Vera's second review);
//   §3e the front sheet's Normal Requirement prints the new Na, K, Ca, P bands;
//   §4  a bag above the 1,250 mL bottle cannot be submitted, says why, and may
//       still be kept as a draft; 1,250 itself is allowed (since 2026-11-16
//       the prepared volume is the next 10 mL above delivered + dead, so that
//       is 1,210 + 30, and 1,220 + 30 goes to 1,260);
//   §5  heparin above 1 U/mL is a caution, 1 is not, and no bag means none;
//   §6  oral vitamin D above 1,000 IU/day is a caution, Munti-vim included,
//       and 1,000 itself is not;
//   §7  the Reference page and the trend bands read the new rows.
//
// Every section fails on 2cf4277 (main before this change). Mounts the real
// <Calculator> in jsdom — the deps in test/README.md. Synthetic infants only.
const fs = require('fs');
const { printFormTicked: __printFormTicked } = require('./print-acks-helper.cjs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
const R = (f) => fs.readFileSync(DIR + f, 'utf8');

let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${yes ? '' : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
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
global.showToast = (msg) => toasts.push(String(msg));
window.print = () => {};
window.confirm = () => true;
window.prompt = () => null;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(R(f), {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const fieldOf = (label) => [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label)) || null;
const saltRow = (label) => [...container.querySelectorAll('.salt-row-grid')]
  .find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label)) || null;
function inputFor(label) {
  const field = fieldOf(label);
  if (field) return field.querySelector('input');
  const row = saltRow(label);
  return row ? row.querySelector('input') : null;
}
function setField(label, value) {
  const input = inputFor(label);
  if (!input) throw new Error('field not found: ' + label);
  act(() => { valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
}
const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const clickAsync = (el) => act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const submitBtn = () => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit') || null;
const draftBtn = () => container.querySelector('button.save-draft');
const fillRequired = (tf) => ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']
  .forEach(l => setField(l, l === 'Target fluid' ? tf : 0));
const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const alertRows = () => [...container.querySelectorAll('.calc-bottom .alert-row')].map(a => ({
  level: ['crit', 'warn', 'info'].find(c => a.classList.contains(c)),
  title: a.querySelector('.title')?.textContent || '', text: text(a) }));
const alertNamed = (title) => alertRows().find(a => a.title === title) || null;
const routeBtn = (name) => [...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent.trim() === name);
const tileEl = (label) => [...container.querySelectorAll('.metric')].find(m => m.querySelector('.lbl')?.textContent === label) || null;
function tick(labelText, want) {
  const lab = [...container.querySelectorAll('label.chk-label')].find(l => l.textContent.includes(labelText));
  if (!lab) throw new Error('checkbox not found: ' + labelText);
  const box = lab.querySelector('input[type=checkbox]');
  if (box.checked !== want) act(() => { box.click(); });
}

const BASE = { dol: 10, editEntry: null, baselineEntry: null, previousEntry: null, logDate: '2026-10-27',
  userLabel: 'Dr Test (doc@kcmh.test)', onUpdate() { return Promise.resolve({ ok: true, lastModified: 'lm-u' }); },
  onSaved() {}, onWeightChange() {} };
function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear();
  act(() => { root.render(React.createElement(window.Calculator, { ...BASE, ...props })); });
  act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => h.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
}
function logger() {
  const box = { entry: null, calls: 0 };
  box.onLog = (e) => { box.entry = e; box.calls++; return Promise.resolve({ ok: true, entryId: 'e-' + box.calls, lastModified: 'lm-' + box.calls }); };
  return box;
}
const pt = (sid, bw) => ({ sessionId: sid, name: sid.slice(0, 2), bw, currentBed: 'NICU 5', diagnosis: '-',
  weights: [{ dol: 1, w: bw }], admissionDate: '2026-10-18' });

(async () => {
  await section('§1 the numbers from the answers of 2026-10-25', async () => {
    // 2026-10-27.2 (stock mL to one decimal) came after; this harness needs .1 or later.
    ok('CONSTANTS_VERSION 2026-10-27.1 or later', D.CONSTANTS_VERSION >= '2026-10-27.1', D.CONSTANTS_VERSION);
    eq('protein (TPN + EN) critical above 4.5', D.PROTEIN_HARD_HI, 4.5);
    eq('IV lipid critical above 4.0', D.LIPID_IV_HARD_HI, 4);
    eq('IV K critical above 5.0, every weight', D.K_IV_HARD_HI, 5);
    eq('IV NPE:AA critical below 12', D.NPE_IV_CRIT_LO, 12);
    eq('NPE:AA has no upper end', Number.isFinite(D.TARGETS.npePerGAA()[1]), false);
    eq('peripheral osmolarity critical above 900', D.OSM_PERIPHERAL_MAX, 900);
    eq('GIR critical above 12', D.GIR_HARD_HI, 12);
    eq('dextrose ceiling 17.3 g/kg/d', D.MAX_DEXTROSE_G_KG, 17.3);
    eq('largest bottle 1,250 mL', D.TPN_BOTTLE_MAX_ML, 1250);
    eq('vitamin D border 1,000 IU/day', D.VIT_D_MAX_IU_DAY, 1000);
    eq('heparin usual maximum 1 U/mL', D.HEPARIN_USUAL_MAX_U_ML, 1);
    eq('ZnSO₄ stock: 1 mg elemental Zn/mL', D.KCMH_STOCK.znso4?.znMgPerMl, 1);
    eq('Peditrace stock: Zn 250 µg/mL (pharmacy)', D.KCMH_STOCK.peditrace.znMgPerMl, 0.25);
  });

  // Fluid has been Fanaroff Table 96.1 since 2026-11-20 (Pp); it was Jochum Tables 1–3 from 2026-10-25.
  await section('§2 fluid by Fanaroff Table 96.1; Ca, P and Mg first days to DOL 7', async () => {
    eq('900 g, DOL 5: 750–1000 g, Day 3–7 100–150', D.TARGETS.fluid(5, 900), [100, 150]);
    eq('900 g, DOL 8: Day 8–30 120–180', D.TARGETS.fluid(8, 900), [120, 180]);
    eq('900 g, DOL 20: 120–180', D.TARGETS.fluid(20, 900), [120, 180]);
    eq('1200 g, DOL 5: 1001–1500 g, 80–150', D.TARGETS.fluid(5, 1200), [80, 150]);
    eq('1200 g, DOL 8: 120–180', D.TARGETS.fluid(8, 1200), [120, 180]);
    eq('below birth weight the tier holds at birth weight: 1100 g now, born 1600 g, DOL 5',
      D.TARGETS.fluid(5, 1100, 1600), [100, 150]);
    for (const [dol, ca, p, mg] of [[7, [32, 80], [31, 62], [2.5, 5]], [8, [64, 140], [50, 108], [5, 7.5]]]) {
      eq(`DOL ${dol}: Ca, P, Mg`, [D.TPN_TARGETS.ca(dol), D.TPN_TARGETS.p(dol), D.TPN_TARGETS.mg(dol)], [ca, p, mg]);
    }
  });

  await section('§3 the NPC : Protein tile has no upper end', async () => {
    mount({ patient: pt('NP-1000', 1000), onLog: logger().onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 150); setField('Dextrose final', 25); setField('10% Amino acid', 1); setField('20% lipid', 3);
    const tile = tileEl('NPC : Protein');
    ok('the tile reads "Range ≥ 24"', /Range\s*≥ 24/.test(text(tile)), text(tile));
    ok('…never "Infinity" or "24–32"', !/Infinity|24–32/.test(text(tile)), text(tile));
    ok('a ratio far above 32 is not off target', !tile.classList.contains('s-warn') && !tile.classList.contains('s-crit'), tile.className);
  });

  // Pp, 2026-10-27, after Vera: red below 12, but no reason asked ("แดงแต่ไม่ต้องใส่เหตุผล").
  await section('§3b NPE:AA below 12 is a red line that asks for no reason', async () => {
    const box = logger();
    mount({ patient: pt('NL-1000', 1000), onLog: box.onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 3.5);
    const a = alertNamed('NPE:AA critically low');
    eq('dextrose alone with AA 3.5 (IV NPE:AA ≈ 10): a red line', a && a.level, 'crit');
    ok('…that says no reason is needed', !!a && /ไม่ต้องใส่เหตุผล/.test(a.text), a && a.text);
    let asked = false;
    window.prompt = () => { asked = true; return null; };
    await clickAsync(submitBtn());
    eq('Submit asks for no reason', asked, false);
    eq('…and the order is logged', box.calls, 1);
    ok('…with no critical-value override', !box.entry?.calcInput?.critOverride, box.entry?.calcInput?.critOverride);
    // No tick before Print and no acknowledgement box on the sheet (Pp, 2026-12-01: "ไม่ต้องติ๊กก่อนพิมพ์").
    // From 2026-11-12 to 2026-12-01 it asked for a tick and printed "รับทราบก่อนพิมพ์ ☑ 1/1 ข้อ".
    eq('…and asks for no tick before Print', container.querySelectorAll('.print-ack input[type=checkbox]').length, 0);
    const sheet = container.querySelector('#print-form');
    ok('the saved order prints with nothing ticked', !!sheet);
    ok('…with no red box and no "รับทราบก่อนพิมพ์"', !!sheet && !sheet.querySelector('.print-crit-box') && !/รับทราบก่อนพิมพ์/.test(sheet.textContent),
      sheet && sheet.textContent.slice(-300));
    window.prompt = () => null;
  });

  // Vera, 2026-10-27: protein 4.5 counts TPN + feeds (Pp kept the total), so a
  // feeds-only order can cross it. No other harness reaches one above 4.5.
  await section('§3c protein above 4.5 on feeds alone is critical', async () => {
    const box = logger();
    mount({ patient: pt('PF-1000', 1000), onLog: box.onLog });
    setField('Current weight', 1000); fillRequired(180);
    // Step 2 picks the milk, then its kcal/oz (2026-10-28): Hi-Q LBW at 24.
    const selSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    for (const [cls, v] of [['en-product', 'hiQLbw'], ['en-strength', 'FBM_PF_24']]) {
      const sel = container.querySelector(`.en-feed-1 .${cls}`);
      act(() => { selSetter.call(sel, v); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
    }
    setField('Volume(mL/feed)', 22); setField('Frequency', 8);
    // An order with no TPN is submitted with "No TPN" ticked (CR-NO-TPN-TICK, 2026-11-01).
    act(() => { container.querySelector('label.no-tpn-chk input').click(); });
    // …and with Step 2's "เช็กนมแล้ว" ticked (CR-NO-TPN-MILK-CHECK, Pp 2026-12-27).
    act(() => { container.querySelector('label.milk-check input').click(); });
    const a = alertNamed('Protein critically out of range');
    eq('Hi-Q LBW 24 at 176 mL/kg/d (protein ≈ 4.6): critical', a && a.level, 'crit');
    ok('…naming the 4.5 limit', !!a && /above the 4\.5 g\/kg\/d hard limit/.test(a.text), a && a.text);
    let asked = false;
    window.prompt = () => { asked = true; return null; };
    await clickAsync(submitBtn());
    eq('Submit asks for a reason', asked, true);
    eq('…and without one nothing is logged', box.calls, 0);
  });

  // Vera's second review: a value just past a limit must not print as the limit,
  // and 900 mOsm/L on a peripheral line is over (Pp: "900 ถือว่าเกิน").
  await section('§3d GIR just above 12 reads as such; a peripheral bag that prints 900 is red', async () => {
    mount({ patient: pt('GR-1200', 1200), onLog: logger().onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1200); fillRequired(150);
    setField('Volume(mL/day)', 173); setField('Dextrose final', 12); setField('10% Amino acid', 3); setField('20% lipid', 2);
    const g = alertNamed('GIR critically high');
    eq('GIR 12.01: critical', g && g.level, 'crit');
    ok('…and its text says 12.01, not 12', !!g && /12\.01 mg\/kg\/min/.test(g.text), g && g.text);
    mount({ patient: pt('OS-1000', 1000), onLog: logger().onLog });
    click(routeBtn('Peripheral'));
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 15); setField('10% Amino acid', 1.496);
    const o = alertNamed('Osmolarity > peripheral limit');
    eq('an estimate of 899.6 that prints 900: critical', o && o.level, 'crit');
    ok('…its text: 900, and under 900 for a peripheral line', !!o && /900 mOsm\/L — a peripheral line takes under 900 mOsm\/L/.test(o.text), o && o.text);
    setField('10% Amino acid', 1.49);
    eq('an estimate that prints 899: no osmolarity alert', alertNamed('Osmolarity > peripheral limit'), null);
  });

  // Pp, 2026-12-01: GIR critically high, Potassium, Protein, Energy, Lipid, Zinc, Ca:P with no P,
  // Magnesium below 1 mg/kg/d and No TPN feeds low keep the reason at Submit but ask for no tick
  // before Print (`noPrintAck`). Osmolarity, K⁺ concentration, the lipid rate, a typed weight far
  // from automatic and Glycophos in the other unit keep their tick.
  await section('§3d2 GIR critically high: a reason at Submit, no tick before Print; osmolarity keeps its tick', async () => {
    const tickBoxes = () => [...container.querySelectorAll('.print-ack')].map(l => text(l));
    let box = logger();
    mount({ patient: pt('GT-1200', 1200), onLog: box.onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1200); fillRequired(150);
    setField('Volume(mL/day)', 173); setField('Dextrose final', 12); setField('10% Amino acid', 3); setField('20% lipid', 2);
    eq('GIR 12.01 is the order\'s only red line', alertRows().filter(a => a.level === 'crit').map(a => a.title), ['GIR critically high']);
    let asked = false;
    window.prompt = () => { asked = true; return 'GIR reason for the test'; };
    await clickAsync(submitBtn());
    eq('Submit asks for a reason', asked, true);
    eq('…and with one the order is logged', box.calls, 1);
    eq('no tick box before Print', tickBoxes(), []);
    let sheet = container.querySelector('#print-form');
    ok('the sheet prints with nothing ticked', !!sheet);
    ok('…its red box carries the reason and the alert', !!sheet && !!sheet.querySelector('.print-crit-box')
      && /GIR reason for the test/.test(sheet.textContent) && /GIR critically high/.test(sheet.textContent), sheet && text(sheet).slice(-400));
    ok('…and no "รับทราบก่อนพิมพ์" count', !!sheet && !/รับทราบก่อนพิมพ์/.test(sheet.textContent));

    box = logger();
    mount({ patient: pt('OT-1000', 1000), onLog: box.onLog });
    click(routeBtn('Peripheral'));
    setField('Current weight', 1000); fillRequired(150);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 15); setField('10% Amino acid', 1.496);
    ok('osmolarity 900 on a peripheral line is red', !!alertNamed('Osmolarity > peripheral limit'));
    window.prompt = () => 'osm reason for the test';
    await clickAsync(submitBtn());
    eq('…the order is logged with its reason', box.calls, 1);
    ok('…and Print waits for its tick', tickBoxes().some(t => /Osmolarity > peripheral limit/.test(t)) && !container.querySelector('#print-form'), tickBoxes());
    ok('…while GIR, if red too, has no tick box', !tickBoxes().some(t => /GIR critically high/.test(t)), tickBoxes());
    window.prompt = () => null;
  });

  // Vera's second review: the front sheet's Normal Requirement prints the bands
  // that moved; no other harness reads them.
  await section('§3e the printed Normal Requirement follows the new bands', async () => {
    const box = logger();
    mount({ patient: pt('NR-1200', 1200), dol: 3, onLog: box.onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1200); fillRequired(100);
    setField('Volume(mL/day)', 100); setField('Dextrose final', 10); setField('10% Amino acid', 2); setField('20% lipid', 1);
    window.prompt = () => null;
    await clickAsync(submitBtn());
    eq('the order is logged with no reason asked', box.calls, 1);
    const form = text(__printFormTicked(container));
    ok('DOL 3, 1200 g: Na 0–5 (Jochum < 1500 g)', /Na 0–5 mEq\/kg\/day/.test(form), form.match(/Na [^ ]+ mEq\/kg\/day/));
    ok('…K 0–3', /K⁺ 0–3 mEq\/kg\/day/.test(form), form.match(/K⁺ [^ ]+ mEq\/kg\/day/));
    ok('…Ca 32–80 and P 31–62 (first days to DOL 7)', /Ca 32–80 mg\/kg\/day/.test(form) && /P 31–62 mg\/kg\/day/.test(form),
      [form.match(/Ca [^ ]+ mg\/kg\/day/), form.match(/P [^ ]+ mg\/kg\/day/)]);
  });

  await section('§4 a bag above the 1,250 mL bottle cannot be ordered', async () => {
    const box = logger();
    mount({ patient: pt('BT-7000', 7000), dol: 60, onLog: box.onLog });
    click(routeBtn('Central'));
    setField('Current weight', 7500); fillRequired(160);
    setField('Volume(mL/day)', 1240); setField('ปริมาตรคาสาย (dead space)', 30);
    setField('Dextrose final', 10); setField('10% Amino acid', 2.5); setField('20% NaCl', 3); setField('KCl', 2);
    setField('MgSO₄', 4.861);   // 0.4 mEq, typed in mg since 2026-10-28
    setField('10% Ca gluconate', 60); setField('Glycophos', 2);
    const a = alertNamed('Bag cannot be made (ใส่ถุงไม่ได้)');
    // 1,240 + 30 = 1,270, rounded up to the next 10 mL above it since 2026-11-16: 1,280.
    eq('1,240 + 30 → 1,280 mL to prepare: a critical alert', a && a.level, 'crit');
    ok('…saying 1280 mL to prepare', !!a && /1280 mL to prepare/.test(a.text), a && a.text);
    ok('…naming the 1,250 mL bottle', !!a && /1250 mL/.test(a.text), a && a.text);
    eq('Submit is disabled', submitBtn()?.disabled, true);
    ok('the save panel says why', /เกินขวดใหญ่สุด 1250 mL/.test(text(container.querySelector('.bag-cannot-be-made'))), text(container.querySelector('.bag-cannot-be-made')));
    eq('a draft may still be kept', draftBtn()?.disabled, false);
    await clickAsync(draftBtn());
    eq('…and the draft is logged', box.calls, 1);
    eq('…as a draft', box.entry?.status, 'draft');
    // The bottle's own 1,250 mL is still allowed. Since 2026-11-16 the prepared
    // volume is the next 10 mL above delivered + dead, so 1,250 is now reached
    // from 1,210 + 30 = 1,240; 1,220 + 30 = 1,250 itself goes up to 1,260.
    setField('Volume(mL/day)', 1220);
    const at1260 = alertNamed('Bag cannot be made (ใส่ถุงไม่ได้)');
    eq('1,220 + 30 = 1,250 → 1,260 mL is above the bottle: a critical alert', at1260 && at1260.level, 'crit');
    ok('…saying 1260 mL to prepare', !!at1260 && /1260 mL to prepare/.test(at1260.text), at1260 && at1260.text);
    setField('Volume(mL/day)', 1210);
    eq('1,210 + 30 = 1,240 → 1,250 mL is not above the bottle: no alert', alertNamed('Bag cannot be made (ใส่ถุงไม่ได้)'), null);
    ok('…and nothing in the save panel', !container.querySelector('.bag-cannot-be-made'));
    ok('…and the bag is the bottle, 1250 mL prepared', /Prepared \(เตรียมจริง\)\s*1250 mL/.test(text(container)), (text(container).match(/Prepared \(เตรียมจริง\)[^m]*mL/) || [])[0]);
  });

  await section('§5 heparin above the usual 1 U/mL is a caution', async () => {
    mount({ patient: pt('HP-1500', 1500), onLog: logger().onLog });
    click(routeBtn('Central'));
    setField('Current weight', 1500); fillRequired(150);
    setField('Volume(mL/day)', 150); setField('Dextrose final', 10); setField('10% Amino acid', 3); setField('20% lipid', 1);
    setField('Heparin', 1);
    eq('1 U/mL: no caution', alertNamed('Heparin above the usual dose'), null);
    setField('Heparin', 10);
    // Red with a reason since 2026-12-18 (Pp).
    eq('10 U/mL (tenfold): red', alertNamed('Heparin above the usual dose')?.level, 'crit');
    setField('Heparin', 1.5);
    eq('1.5 U/mL: red', alertNamed('Heparin above the usual dose')?.level, 'crit');
    setField('Volume(mL/day)', 0); setField('Dextrose final', 0); setField('10% Amino acid', 0);
    eq('no bag: no heparin caution', alertNamed('Heparin above the usual dose'), null);
  });

  // The caution was removed on 2026-12-18 (Pp: an amber line that asks nothing and leaves no trace goes).
  await section('§6 oral vitamin D above 1,000 IU/day raises no line since 2026-12-18', async () => {
    mount({ patient: pt('VD-1500', 1500), onLog: logger().onLog });
    setField('Current weight', 1500); fillRequired(150);
    setField('Vitamin D', 400);
    eq('400 IU/kg × 1.5 kg = 600 IU/day: no caution', alertNamed('Vitamin D above 1,000 IU/day'), null);
    tick('Munti-vim', true);
    eq('+ Munti-vim 400 = 1,000 IU/day: not above, no caution', alertNamed('Vitamin D above 1,000 IU/day'), null);
    setField('Vitamin D', 450);
    eq('675 + 400 = 1,075 IU/day: no line either', alertNamed('Vitamin D above 1,000 IU/day'), null);
  });

  await section('§7 the Reference page and the trend bands read the new rows', async () => {
    const app = R('app.jsx'), log = R('log.jsx');
    // Since 2026-11-10 (5) the rows read ESPGHAN_TARGETS.pn.fluid; the rendered
    // cells are read by test/verify-one-source-reference-1110.cjs.
    // Since 2026-11-20 the table is Fanaroff Table 96.1 (Pp): Day 1–2, 3–7, 8+.
    ok('fluid table: the three Fanaroff day columns, < 750 g 120–180 from DOL 8',
      /cols=\{\["Birth weight", "DOL 1–2", "DOL 3–7", "DOL 8\+"\]\}/.test(app)
      && /\["<750g", PN\.fluid\.under750\]/.test(app) && /"d3to7", "d8plus"\]/.test(app)
      && JSON.stringify(D.ESPGHAN_TARGETS.pn.fluid.under750.d8plus) === '[120,180]');
    ok('Cu: preterm and term from ESPGHAN_TARGETS', /micronutrients\.cu\.term/.test(app)
      && D.ESPGHAN_TARGETS.pn.micronutrients.cu.preterm === 40 && D.ESPGHAN_TARGETS.pn.micronutrients.cu.term === 20);
    ok('Ca/P/Mg heads read FIRST_DAYS_LAST_DOL', /const FD = D_A\.FIRST_DAYS_LAST_DOL;/.test(app)
      && /First days, preterm \(DOL 1–\{FD\}\)/.test(app) && /Growing preterm \(DOL \{FD \+ 1\}\+\)/.test(app));
    ok('the electrolyte table has the day columns the tiles use', /\["Electrolyte","D1–2","D3","D4–5","D6–7","D8\+","Notes"\]/.test(app));
    ok('vitamin D row says at most 1,000 IU/day', /at most \$\{D_A\.displayNum\(D_A\.VIT_D_MAX_IU_DAY, 0\)\} IU\/day/.test(app));
    // …and GA since 2026-11-20 (Q23: the term row by PMA); verify-log-na-k-ga-1120 runs it.
    ok('trend bands: Na and K take the weight group and GA',
      /TPN_TARGETS\.na\(dol, wt, patient\?\.bw, patient\?\.ga\)/.test(log) && /TPN_TARGETS\.k\(dol, wt, patient\?\.bw, patient\?\.ga\)/.test(log));
  });

  act(() => { root.unmount(); });
  console.log(`\nTPN ANSWERS 2026-10-27: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
