// verify-incident-gaps-1021.cjs — two gaps Pp found by checking the slips the
// TPN pharmacy phones doctors about on paper orders against NeoFeed (her
// counts stay in her private product notes). Pp, 2026-10-21: "warn เมื่อมีถุง
// TPN แต่ amino acid หรือ MgSO4 เป็น 0 และให้ใบแรกของเด็กต้องเลือก route เอง".
//
// On paper a blank box makes the pharmacist phone the doctor. In NeoFeed a box
// is never blank: 0 reads as "not ordered" and prints "—", and the route
// started as Central, so the same slip reached the bag with nobody asking.
//
//   §1  A bag with volume and amino acid 0 raises the caution "Amino acid not
//       ordered"; MgSO₄ 0 raised "MgSO₄ not ordered" until 2026-10-27, when the
//       TPN team said a bag without Ca, P or Mg needs no warning (Pp: "เอาออก").
//       It does not appear without a bag, and it never stops Submit or asks
//       for a reason (a caution).
//   §2  An infant's first order (no earlier order) starts with no route: neither
//       button is on, the Step 3 header and the save panel say so, and Submit
//       stays disabled until Peripheral or Central is pressed. The choice saves
//       and prints.
//   §3  A new order copies the route of an order before it that had a bag, so
//       only the first bag asks; an edit keeps its own route; a row saved before
//       this change with no route in calcInput still opens as Central.
//   §3b Until a route is chosen the bag is graded as on a peripheral line: the
//       osmolarity limit and the dextrose "Central only!" flag (Vera, finding 3).
//   §4  An order with no bag (NPO) needs no route: it submits with none, saves
//       route null, prints neither box ticked, and the next
//       order made from it asks for the route again — and so does one made from
//       a no-bag row saved before this change as "central" (Pp's answer to
//       Vera's finding 1, 2026-10-21: "ให้เลือกใหม่"), and so does a bag added
//       by editing such a row (Vera, second review).
//   §4b A first order seeded from this browser's last submission (no logDate)
//       follows the same rule (Vera, second review).
//   §5  A draft may be kept without a route. It logs "TPN", reopens without a
//       route, and still cannot be submitted until one is chosen.
//   §6  The quick calc keeps Central: it saves nothing, so there is no first order.
//
// 59 checks; against d9c815c 31 fail. Against 9d3fc21 (this PR before Vera's
// first review) the 5 checks of §3b and §4 she asked for fail; against 8cf27fd
// (before her second) the 2 edit checks of §4 fail. Those that pass on d9c815c
// pin what already held: no caution without a bag, an old row opening as
// Central, a last submission's bag route, the quick calc.
// Mounts the real <Calculator> in jsdom — the deps in test/README.md.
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
global.showToast = () => {};
window.print = () => {};
window.confirm = () => true;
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
const button = (re) => [...container.querySelectorAll('button')].find(b => re.test(b.textContent.trim())) || null;
const submitBtn = () => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Submit') || null;
const draftBtn = () => container.querySelector('button.save-draft');
const fillRequired = (tf) => ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']
  .forEach(l => setField(l, l === 'Target fluid' ? tf : 0));
const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const printText = () => text(__printFormTicked(container));
const alertRows = () => [...container.querySelectorAll('.calc-bottom .alert-row')].map(a => ({
  level: ['crit', 'warn', 'info'].find(c => a.classList.contains(c)),
  title: a.querySelector('.title')?.textContent || '' }));
const alertNamed = (title) => alertRows().find(a => a.title === title) || null;
const routeButtons = () => [...container.querySelectorAll('.step2-ctrl .seg button')];
const routeOn = () => routeButtons().filter(b => b.classList.contains('on')).map(b => b.textContent.trim());
const routeBtn = (name) => routeButtons().find(b => b.textContent.trim() === name);
const routeNotice = () => container.querySelector('.route-missing');
const routeSaveNote = () => container.querySelector('.route-missing-save');
// Step 3's "No TPN" tick (Pp, 2026-11-01): an order with no TPN carries it.
const noTpnTick = () => container.querySelector('label.no-tpn-chk input');
// …and with Step 2's "เช็กนมแล้ว" ticked (CR-NO-TPN-MILK-CHECK, Pp 2026-12-27).
const tickMilk = () => { const b = container.querySelector('label.milk-check input'); if (b && !b.checked) act(() => { b.click(); }); };
const setNoTpn = (want) => { if (noTpnTick().checked !== want) act(() => { noTpnTick().click(); }); if (want) tickMilk(); };

const AA0 = 'Amino acid not ordered';
const MG0 = 'MgSO₄ not ordered';

const BASE = { dol: 5, editEntry: null, baselineEntry: null, previousEntry: null, logDate: '2026-10-21',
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
// A caution never asks for a reason: any prompt here is a failure.
const noPrompt = () => { window.prompt = () => { throw new Error('a reason was asked for'); }; };
// Synthetic infants only (no real identifiers).
const pt = (sid, bw) => ({ sessionId: sid, name: sid.slice(0, 2), bw, currentBed: 'NICU 5', diagnosis: '-',
  weights: [{ dol: 1, w: bw }], admissionDate: '2026-10-16' });
// A 1.5 kg infant, TPN 150 mL/d delivered, amino acid and MgSO₄ both ordered.
function bagOrder() {
  setField('Current weight', 1500); fillRequired(150);
  setField('Volume(mL/day)', 150);
  // MgSO₄ 3.646 mg/kg/d is the 0.3 mEq this typed before the box took mg
  // (2026-10-28); 0.3 itself now reads as a dose typed in mEq and asks for a
  // reason at Submit (CR-MG-MEQ-HABIT, 2026-10-29).
  setField('Dextrose final', 10); setField('10% Amino acid', 3); setField('MgSO₄', 3.646);
}
// Nothing in the bag and no volume: an NPO day.
function npoOrder() {
  setField('Current weight', 1500); fillRequired(150);
  setField('Volume(mL/day)', 0); setField('Dextrose final', 0); setField('10% Amino acid', 0); setField('MgSO₄', 0);
}
// A saved row as the backend would hand it back the next day.
const asSaved = (entry, extra) => ({ ...entry, entryId: 'e-1', lastModified: 'lm-1', ts: '2026-10-20', dol: 4, ...extra });

(async () => {
  // ═════════════════════ §1 amino acid or MgSO₄ at 0 with a bag ════════════
  await section('§1 a bag with amino acid or MgSO₄ at 0 raises a caution, never a stop', async () => {
    const box = logger();
    mount({ patient: pt('AA-1500', 1500), onLog: box.onLog });
    if (routeBtn('Central')) click(routeBtn('Central'));
    bagOrder();
    ok('amino acid 3 and MgSO₄ 0.3: neither caution', !alertNamed(AA0) && !alertNamed(MG0), alertRows());
    setField('10% Amino acid', 0);
    // Red with a reason since 2026-12-18 (Pp: an amber line that asks nothing is removed or made red).
    eq('amino acid 0 with a 150 mL bag → "Amino acid not ordered", red', alertNamed(AA0)?.level, 'crit');
    // The MgSO₄ caution was removed on 2026-10-27: the TPN team answered that a
    // bag without Ca, P or Mg needs no warning (Pp: "เอาออก").
    setField('10% Amino acid', 3); setField('MgSO₄', 0);
    eq('MgSO₄ 0 with a 150 mL bag → no caution (removed 2026-10-27)', alertNamed(MG0)?.level, undefined);
    ok('…and the amino acid caution has gone', !alertNamed(AA0), alertRows());
    setField('10% Amino acid', 0);
    ok('both at 0 → the amino acid caution only', !!alertNamed(AA0) && !alertNamed(MG0), alertRows());
    window.prompt = () => 'synthetic: amino acid held today';
    await clickAsync(submitBtn());
    eq('Submit takes a reason for it and the order is logged', box.calls, 1);
    ok('…with the reason and the title saved', (box.entry?.calcInput?.critOverride?.alerts || []).includes(AA0), box.entry?.calcInput?.critOverride);
    setField('Dextrose final', 0); setField('Volume(mL/day)', 0);
    ok('no bag (volume 0, nothing in it): neither caution', !alertNamed(AA0) && !alertNamed(MG0), alertRows());
  });

  // ═════════════════════ §2 the first order chooses its route ══════════════
  let peripheralEntry = null;
  await section('§2 an infant\'s first order starts with no route and cannot be submitted without one', async () => {
    const box = logger();
    mount({ patient: pt('RT-1500', 1500), onLog: box.onLog });
    eq('neither route button is on', routeOn(), []);
    ok('the Step 3 header says the route is not chosen', /route/i.test(text(routeNotice())), text(routeNotice()));
    bagOrder();
    eq('every required box filled, a bag ordered: Submit is still disabled', submitBtn()?.disabled, true);
    ok('…and the save panel says why', /route/i.test(text(routeSaveNote())), text(routeSaveNote()));
    noPrompt();
    await clickAsync(submitBtn());
    eq('a click on the disabled Submit logs nothing', box.calls, 0);
    click(routeBtn('Peripheral'));
    eq('Peripheral pressed: it is the one route on', routeOn(), ['Peripheral']);
    ok('the header notice has gone', !routeNotice(), text(routeNotice()));
    ok('…and so has the save-panel line', !routeSaveNote(), text(routeSaveNote()));
    eq('Submit is enabled', submitBtn()?.disabled, false);
    await clickAsync(submitBtn());
    eq('the order is logged', box.calls, 1);
    eq('Daily_Log route: "TPN peripheral"', box.entry?.route, 'TPN peripheral');
    eq('calcInput carries the choice', box.entry?.calcInput?.route, 'peripheral');
    ok('the printed order ticks Peripheral', /☑ Peripheral/.test(printText()) && /☐ Central/.test(printText()), printText().match(/Route of Delivery.{0,60}/));
    peripheralEntry = box.entry;
  });

  // ═════════════════════ §3 later orders, edits and old rows ═══════════════
  await section('§3 a new order copies the route before it; an edit keeps its own; an old row opens Central', async () => {
    if (!peripheralEntry) throw new Error('§2 saved no order to start from');
    const box = logger();
    const prev = asSaved(peripheralEntry);
    mount({ patient: pt('RT-1500', 1500), onLog: box.onLog, baselineEntry: prev, previousEntry: prev });
    eq('the next day\'s order starts on Peripheral', routeOn(), ['Peripheral']);
    ok('…with no route notice', !routeNotice(), text(routeNotice()));
    fillRequired(150);
    setField('Current weight', 1500);   // never carried over since 2026-12-24
    eq('…and Submit is enabled once the day\'s boxes are filled', submitBtn()?.disabled, false);

    mount({ patient: pt('RT-1500', 1500), onLog: box.onLog, editEntry: asSaved(peripheralEntry, { ts: '2026-10-21', dol: 5 }), previousEntry: null });
    eq('editing the saved order: Peripheral, as saved', routeOn(), ['Peripheral']);

    const legacyInput = { ...peripheralEntry.calcInput };
    delete legacyInput.route;
    mount({ patient: pt('RT-1500', 1500), onLog: box.onLog, editEntry: asSaved(peripheralEntry, { ts: '2026-10-21', dol: 5, calcInput: legacyInput }), previousEntry: null });
    eq('a row saved with no route in calcInput still opens as Central', routeOn(), ['Central']);
    const legacyBag = asSaved(peripheralEntry, { calcInput: legacyInput });
    mount({ patient: pt('RT-1500', 1500), onLog: box.onLog, baselineEntry: legacyBag, previousEntry: legacyBag });
    eq('…and a new order copied from such a bag row starts on Central, as it printed', routeOn(), ['Central']);
  });

  // ═════════════════════ §3b grading before a route is chosen ══════════════
  await section('§3b until a route is chosen, the bag is graded as on a peripheral line', async () => {
    mount({ patient: pt('OSM-1500', 1500), onLog: logger().onLog });
    bagOrder();
    setField('Dextrose final', 15);
    eq('no route, D15: "Osmolarity > peripheral limit" shows before a route is pressed', alertNamed('Osmolarity > peripheral limit')?.level, 'crit');
    ok('…and so does the dextrose "Central only!" flag', /Central only!/.test(text(container)), '');
    click(routeBtn('Central'));
    ok('Central pressed: no osmolarity limit', !alertNamed('Osmolarity > peripheral limit') && !alertNamed('Osmolarity near peripheral limit'), alertRows());
    ok('…and no "Central only!" flag', !/Central only!/.test(text(container)), '');
  });

  // ═════════════════════ §4 no bag, no route ═══════════════════════════════
  await section('§4 an order with no bag needs no route, and the next order asks again', async () => {
    const box = logger();
    mount({ patient: pt('NPO-1500', 1500), onLog: box.onLog });
    npoOrder();
    // Pp, 2026-11-01: an order with no TPN is submitted only with "No TPN"
    // ticked (CR-NO-TPN-TICK), and an NPO day's feeds, 0, are below the bar,
    // so Submit asks a reason (CR-NO-TPN-EN) and the day can still be ordered.
    eq('NPO, "No TPN" not ticked: Submit is disabled', submitBtn()?.disabled, true);
    setNoTpn(true);
    eq('NPO, "No TPN" ticked, no route chosen: Submit is enabled', submitBtn()?.disabled, false);
    ok('…and the save panel asks for nothing about the route', !routeSaveNote(), text(routeSaveNote()));
    let asked = null;
    window.prompt = (m) => { asked = String(m); return 'NPO, on IV fluid'; };
    await clickAsync(submitBtn());
    ok('…Submit asks a reason, naming the feeds below the bar', !!asked && asked.includes("No TPN: feeds below 80 mL/kg/d or the day's minimum"), asked);
    noPrompt();
    eq('the order is logged', box.calls, 1);
    eq('Daily_Log route: "NPO"', box.entry?.route, 'NPO');
    eq('calcInput route: null — none was chosen', box.entry?.calcInput?.route, null);
    // Until 2026-11-01 the NPO day printed, ticking neither route. A No TPN order
    // is never printed now (Pp), so there is no form to tick a route on.
    ok('the NPO day (No TPN) is not printed', !printText(), printText().slice(0, 80));
    const prev = asSaved(box.entry);
    mount({ patient: pt('NPO-1500', 1500), onLog: logger().onLog, baselineEntry: prev, previousEntry: prev });
    eq('the next order, made from the NPO day, starts ticked "No TPN"', noTpnTick()?.checked, true);
    setNoTpn(false);
    eq('…unticked: no route on', routeOn(), []);
    ok('…and the header asks for one', !!routeNotice(), container.querySelector('.step2-ctrl')?.textContent);
    bagOrder();
    eq('…so a bag on it cannot be submitted until one is chosen', submitBtn()?.disabled, true);
    click(routeBtn('Central'));
    ok('the change list reads "Route —→central"', /Route —→central/.test(printText()) || /Route[^A-Za-z]{0,6}—[^A-Za-z]{0,6}central/.test(text(container)),
      text(container).match(/Route[^A-Za-z]{0,20}(central|peripheral)/));

    // Pp, 2026-10-21: a bag after a day without one asks too. Every no-bag row
    // saved before then holds the old default, "central".
    const oldNoBag = asSaved(box.entry, { calcInput: { ...box.entry.calcInput, route: 'central' } });
    mount({ patient: pt('NPO-1500', 1500), onLog: logger().onLog, baselineEntry: oldNoBag, previousEntry: oldNoBag });
    setNoTpn(false);
    eq('a new order after an old no-bag row saved as "central": no route on', routeOn(), []);
    bagOrder();
    eq('…and its bag cannot be submitted until one is pressed', submitBtn()?.disabled, true);

    // Vera, second review: the same row reopened as an edit, and a bag added.
    const box2 = logger();
    mount({ patient: pt('NPO-1500', 1500), onLog: box2.onLog, previousEntry: null,
      editEntry: asSaved(box.entry, { ts: '2026-10-21', dol: 5, calcInput: { ...box.entry.calcInput, route: 'central' } }) });
    setNoTpn(false);
    eq('editing an old no-bag row saved as "central": no route on', routeOn(), []);
    bagOrder();
    eq('…a bag added to it cannot be submitted until a route is pressed', submitBtn()?.disabled, true);
    click(routeBtn('Peripheral'));
    eq('…Peripheral pressed: Submit enabled', submitBtn()?.disabled, false);
  });

  // ═════════════════════ §4b this browser's last submission ════════════════
  await section('§4b a first order seeded from this browser\'s last submission follows the same rule', async () => {
    // With no logDate and no earlier order, the form starts from the infant's
    // last submission on this browser (neofeed_calc_<sid>), not from a row.
    const seed = (sid, state) => {
      act(() => { root.unmount(); });
      root = ReactDOM.createRoot(container);
      window.localStorage.clear();
      window.localStorage.setItem(`neofeed_calc_${sid}`, JSON.stringify({ ...state, savedAt: new Date().toISOString() }));
      act(() => { root.render(React.createElement(window.Calculator, { ...BASE, logDate: null, patient: pt(sid, 1500), onLog: logger().onLog })); });
      act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => h.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
    };
    seed('LS-NOBAG', { curWtG: 1500, totalTPN_mL: 0, dexPct: 7.5, route: 'central' });
    eq('the last submission was read (its dextrose 7.5 is in the form)', inputFor('Dextrose final')?.value, '7.5');
    eq('…it had no bag and says "central": no route on', routeOn(), []);
    seed('LS-BAG', { curWtG: 1500, totalTPN_mL: 150, dexPct: 7.5, route: 'peripheral' });
    eq('a last submission with a 150 mL bag on Peripheral: Peripheral on', routeOn(), ['Peripheral']);
  });

  // ═════════════════════ §5 drafts ═════════════════════════════════════════
  await section('§5 a draft may be kept without a route, and still asks for one at Submit', async () => {
    const box = logger();
    mount({ patient: pt('DR-1500', 1500), onLog: box.onLog });
    bagOrder();
    await clickAsync(draftBtn());
    eq('Save draft works with no route', box.calls, 1);
    eq('Daily_Log route of the draft: "TPN"', box.entry?.route, 'TPN');
    eq('calcInput route: null', box.entry?.calcInput?.route, null);
    mount({ patient: pt('DR-1500', 1500), onLog: box.onLog,
      editEntry: { ...box.entry, entryId: 'e-1', lastModified: 'lm-1', ts: '2026-10-21' }, previousEntry: null });
    eq('the reopened draft: no route on', routeOn(), []);
    fillRequired(150);
    eq('…and Submit stays disabled until one is chosen', submitBtn()?.disabled, true);
    click(routeBtn('Central'));
    eq('Central pressed: Submit enabled', submitBtn()?.disabled, false);
  });

  // ═════════════════════ §6 quick calc ═════════════════════════════════════
  // D13 (stakeholder walk, 2026-11-07, Pp's pick): it started on Central until then.
  await section('§6 the quick calc starts with no route, like a patient\'s first order', async () => {
    mount({ patient: { sessionId: null, name: null, bw: 0, ga: 0, sex: '', currentBed: '', diagnosis: '', weights: [] },
      scratch: true, logDate: null, onLog: undefined });
    eq('no route is on', routeOn(), []);
    ok('the route notice shows', !!routeNotice(), text(routeNotice()));
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
