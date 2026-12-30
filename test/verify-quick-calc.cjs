// Quick calc — the floating-button entry added 2026-09-21 on a ward request:
// "เพิ่มปุ่มขวาล่าง ให้เป็นสำหรับแคลคูเลเตอร์ ใส่ข้อมูลแค่น้ำหนักและคำนวณตาม
// แคลคูเลเตอร์ได้เลย โดยข้อมูลในนี้จะไม่เซฟลงกูเกิลชีท."
//
// Two claims are being made, and both are the kind that rot silently:
//
//   1. It is THE SAME CALCULATOR. Not a slimmer second one — the same
//      <Calculator/>, the same `calc`, the same KCMH stock divisors. A
//      separate quick calculator would be a second implementation of the
//      dosing arithmetic in the one file that prints pharmacy orders, and the
//      two would drift the first time either moved. § 1 drives both entries
//      with identical inputs and fails on the first tile that disagrees.
//
//   2. It saves NOTHING. No Daily_Log row, no Google Sheet write, no
//      localStorage draft, no printed order form. § 2-§ 4 pin that, and § 2
//      proves the localStorage assertion is not vacuous by showing the
//      ordinary patient entry does write one under the same keystrokes.
//
// Same jsdom harness as verify-tpn-calc-weight.cjs: mounts the real
// <Calculator> and drives its actual inputs.
const fs = require('fs');
const { printFormTicked: __printFormTicked } = require('./print-acks-helper.cjs');
const vm = require('vm');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = require('path').join(__dirname, '..') + '/';

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name.padEnd(62)}${cond ? '' : '  ' + JSON.stringify(detail)}`);
  cond ? pass++ : fail++;
}
function eq(name, got, want) {
  const good = Object.is(got, want);
  console.log(`  ${good ? 'PASS' : 'FAIL'}  ${name.padEnd(62)}${good ? '' : `  got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`}`);
  good ? pass++ : fail++;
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
global.localStorage = window.localStorage;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;

// The quick calc's Copy writes to the clipboard; jsdom has no implementation, and the
// copied TEXT is exactly what § 4 inspects.
let copied = null;
window.confirm = () => true;
// Bare `navigator`, like the bare `localStorage` above, resolves against the
// global scope inside vm.runInThisContext — and Node 22 ships its own
// read-only globalThis.navigator, so it has to be redefined rather than
// assigned.
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { clipboard: { writeText: (t) => { copied = t; return Promise.resolve(); } } },
});

vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}

const appSrc  = fs.readFileSync(DIR + 'app.jsx', 'utf8');
const calcSrc = fs.readFileSync(DIR + 'calculator.jsx', 'utf8');
const iconSrc = fs.readFileSync(DIR + 'icons.jsx', 'utf8');
const shell   = fs.readFileSync(DIR + 'NeoFeed.html', 'utf8');
const shellTwin = fs.readFileSync(DIR + 'index.html', 'utf8');

const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;

function mount(el, props) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = ReactDOM.createRoot(container);
  act(() => { root.render(React.createElement(el, props)); });
  // Every accordion step open, so the fields and tiles below Step 1 exist.
  act(() => {
    container.querySelectorAll('.card-h.clickable').forEach((h) =>
      h.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
  });
  return container;
}
// "Volume" is the label of both the enteral feed volume (mL/feed) and the TPN
// aqueous volume (mL/day), so the unit is part of the address.
function field(container, label, unit) {
  const want = unit ? `${label}(${unit})` : label;
  return [...container.querySelectorAll('.field')].find((d) => {
    const t = d.querySelector('label')?.textContent.replace(/\s+/g, '') || '';
    return t.startsWith(want.replace(/\s+/g, ''));
  });
}
function setField(container, label, unit, value) {
  const input = field(container, label, unit)?.querySelector('input');
  if (!input) throw new Error(`field not found: ${label} (${unit})`);
  act(() => {
    valueSetter.call(input, String(value));
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}
// Every metric tile on the page as { label: rendered value } — the readings a
// prescriber actually acts on.
function tiles(container) {
  const out = {};
  container.querySelectorAll('.metric').forEach((m, i) => {
    const lbl = m.querySelector('.lbl')?.textContent.trim();
    const val = m.querySelector('.val')?.textContent.trim();
    if (lbl) out[`${i}·${lbl}`] = val;
  });
  return out;
}
// GIR is rendered as an inline readout rather than a <Tile>, so tiles() does
// not see it — and it is the one number that proves the compared order is a
// real one rather than a page of zeros.
function girValue(container) {
  const lbl = [...container.querySelectorAll('div')].find(d => d.textContent.trim() === 'GIR');
  const val = lbl?.parentElement?.querySelector('.num');
  return val ? parseFloat(val.textContent) : NaN;
}
// Every rendered figure inside the six wizard steps. Broader than tiles():
// it takes in the GIR readout, the mL of each KCMH stock solution, the bag
// make-up and the per-kg hints — i.e. everything a pharmacist compounds from.
function stepNumbers(container) {
  return [...container.querySelectorAll('.accordion-body .num')].map(n => n.textContent.trim());
}
function buttonMatching(container, re) {
  return [...container.querySelectorAll('button')].find((b) => re.test(b.textContent));
}

// The order under test, applied identically to both entries.
const ORDER = [
  ['Current weight',                 'g',       1240],
  ['Target fluid',                   'mL/kg/d',  150],
  ['Volume',                         'mL/day',   120],
  ['ปริมาตรคาสาย (dead space)',       'mL/day',    30],
  ['Dextrose final',                 '%',         12.5],
  ['20% lipid',                 'g/kg/d',     2],
];
function driveOrder(container) { ORDER.forEach(([l, u, v]) => setField(container, l, u, v)); }

// ── § 1 · the quick calc is the same calculator ────────────────────────────
console.log('\n── § 1 quick calc and the patient entry compute the same order ──');

try { window.localStorage.clear(); } catch {}

const scratchBox = mount(window.Calculator, {
  patient: { sessionId: null, name: null, initials: null, bw: 0, ga: 0,
             sex: '', currentBed: '', diagnosis: '', weights: [], lengths: [], hcs: [] },
  dol: 5, scratch: true,
  editEntry: null, baselineEntry: null, previousEntry: null, logDate: null,
  userLabel: '', userEmail: '',
});
driveOrder(scratchBox);
const scratchTiles = tiles(scratchBox);

// localStorage is read AFTER the quick calc has been fully typed into, and
// BEFORE the patient entry is mounted, so nothing else can have written.
const afterScratch = Object.keys(window.localStorage).slice().sort();

const patientBox = mount(window.Calculator, {
  // bw 0 so the birth-weight floor is out of the comparison: § 1 is about the
  // engine, and verify-tpn-calc-weight.cjs already pins the floor itself.
  patient: { sessionId: 'QC-1', name: 'QC', initials: 'QC', bw: 0, ga: 30,
             currentBed: 'NICU 1', diagnosis: '-', weights: [] },
  dol: 5,
  editEntry: null, baselineEntry: null, previousEntry: null, logDate: null,
  userLabel: 'T', userEmail: 't@example.com',
  onLog() {}, onUpdate() {}, onSaved() {}, onWeightChange() {},
});
driveOrder(patientBox);
const patientTiles = tiles(patientBox);

ok('the quick calc renders metric tiles at all', Object.keys(scratchTiles).length > 0,
  Object.keys(scratchTiles).length);
const mismatched = Object.keys(patientTiles).filter(k => scratchTiles[k] !== patientTiles[k]);
ok('every tile reads identically in both entries', mismatched.length === 0,
  mismatched.slice(0, 6).map(k => ({ tile: k, quick: scratchTiles[k], patient: patientTiles[k] })));
// Wider than the tiles: the stock volumes and the bag make-up too.
const scratchNums = stepNumbers(scratchBox), patientNums = stepNumbers(patientBox);
ok('every figure in the six steps reads identically',
  scratchNums.length > 0 && scratchNums.join('|') === patientNums.join('|'),
  { quick: scratchNums.slice(0, 12), patient: patientNums.slice(0, 12) });
// A page of zeros would make every comparison above pass vacuously.
ok('the compared order actually produces a GIR',
  girValue(patientBox) > 0 && girValue(scratchBox) === girValue(patientBox),
  { quick: girValue(scratchBox), patient: girValue(patientBox) });

// ── § 2 · it writes nothing to browser storage ─────────────────────────────
console.log('\n── § 2 nothing is persisted ──');
eq('quick calc leaves localStorage empty', afterScratch.length, 0);
// Non-vacuous: the ordinary entry, driven with the same keystrokes, does
// write its unsaved-order draft. If this ever stops being true the assertion
// above stops meaning anything.
const afterPatient = Object.keys(window.localStorage);
ok('the patient entry does write a draft under the same keystrokes',
  afterPatient.some(k => k.startsWith('neofeed_draft_')), afterPatient);

// ── § 3 · nothing it renders can reach the Sheet or the pharmacy ───────────
console.log('\n── § 3 no save, no submit, no printed order ──');
ok('no Save button', !buttonMatching(scratchBox, /^\s*บันทึก/),
  buttonMatching(scratchBox, /^\s*บันทึก/)?.textContent);
ok('the patient entry does have one', !!buttonMatching(patientBox, /บันทึก/));
ok('no delete-entry button', !buttonMatching(scratchBox, /ลบบันทึกนี้/));
ok('no printed pharmacy order form', !__printFormTicked(scratchBox));
ok('no Intake / Output card', !field(scratchBox, 'Urine output', 'mL/d'));
ok('the patient entry does have one', !!field(patientBox, 'Urine output', 'mL/d'));
ok('no required-field gate is shown (there is nothing to save)',
  !/ยังกรอกไม่ครบ/.test(scratchBox.textContent));
ok('the page says it does not save', /ไม่บันทึก/.test(scratchBox.textContent));

// ── § 4 · what it copies does not read like an order ───────────────────────
console.log('\n── § 4 the copied text names itself as not an order ──');
const copyBtn = buttonMatching(scratchBox, /คัดลอกผลคำนวณ/);
ok('a Copy button is offered', !!copyBtn);
copied = null;
act(() => { copyBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
ok('clicking it copies something', typeof copied === 'string' && copied.length > 0);
ok('the text declares it is not a treatment order', /ไม่ใช่คำสั่งการรักษา/.test(copied || ''), copied);
ok('…under the Calculator name', /NeoFeed — Calculator/.test(copied || ''), copied);
ok('the text declares it was not saved', /ไม่ได้บันทึก/.test(copied || ''), copied);
ok('it carries no NeoFeed ID', !/NeoFeed ID/.test(copied || ''), copied);
ok('it carries no bed', !/^Bed:/m.test(copied || ''), copied);
ok('it still carries the arithmetic (GIR)', /GIR/.test(copied || ''), copied);

// ── § 4b · two feeds off a schedule copy as refused, not with an interval ──
// The quick calc copies without the Print gate, so a refused two-feed day
// must say so in the text (Vera, 2026-10-28): 3 + 4 once read "q3.4h".
console.log('\n── § 4b two feeds off a regular schedule copy as refused ──');
setField(scratchBox, 'Volume', 'mL/feed', 15);
setField(scratchBox, 'Frequency', 'feeds/d', 3);
act(() => { buttonMatching(scratchBox, /Add a second feed/).dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const feed2Box = scratchBox.querySelector('.en-feed-2');
setField(feed2Box, 'Volume', 'mL/feed', 15);
setField(feed2Box, 'Frequency', 'feeds/d', 4);
copied = null;
act(() => { buttonMatching(scratchBox, /คัดลอกผลคำนวณ/).dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
ok('3 + 4: no interval on the Total line', typeof copied === 'string' && /Total .* 7 feeds\/d(?! q)/.test(copied) && !/q3\.4h/.test(copied), copied);
ok('3 + 4: a "!!" line says it cannot be ordered', /!! TWO FEEDS OFF A REGULAR SCHEDULE — cannot be ordered/.test(copied || ''), copied);
setField(feed2Box, 'Frequency', 'feeds/d', 3);
copied = null;
act(() => { buttonMatching(scratchBox, /คัดลอกผลคำนวณ/).dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
ok('3 + 3: "6 feeds/d q4h" and no "!!" feeds line', /6 feeds\/d q4h/.test(copied || '') && !/!! TWO FEEDS/.test(copied || ''), copied);

// ── § 5 · the wiring in app.jsx ────────────────────────────────────────────
console.log('\n── § 5 app wiring ──');
const scratchPatient = /const SCRATCH_PATIENT = Object\.freeze\(\{[\s\S]{0,600}?\}\);/.exec(appSrc)?.[0] || '';
ok('SCRATCH_PATIENT exists and is frozen', scratchPatient.length > 0);
ok('it carries no sessionId', /sessionId:\s*null/.test(scratchPatient), scratchPatient);
ok('it carries no name or initials',
  /name:\s*null/.test(scratchPatient) && /initials:\s*null/.test(scratchPatient), scratchPatient);
ok('its birth weight is 0, so no floor applies', /\bbw:\s*0\b/.test(scratchPatient), scratchPatient);

const quickView = /function QuickCalcView\([\s\S]*?\n}\n/.exec(appSrc)?.[0] || '';
ok('QuickCalcView exists', quickView.length > 0);
ok('it mounts the real Calculator with scratch',
  /<Calculator\s+patient=\{SCRATCH_PATIENT\}[\s\S]{0,120}\bscratch\b/.test(quickView), quickView.slice(0, 400));
for (const handler of ['onLog', 'onUpdate', 'onPublish', 'onDelete', 'onWeightChange']) {
  ok(`it passes no ${handler}`, !new RegExp(`${handler}=`).test(quickView));
}
ok('the quick calc view needs no patient (not in PATIENT_VIEWS)',
  /const PATIENT_VIEWS = \[[^\]]*\]/.test(appSrc) &&
  !/const PATIENT_VIEWS = \[[^\]]*quickcalc/.test(appSrc));
ok('the floating button is rendered by App',
  /<QuickCalcFab\s+onClick=/.test(appSrc));
// Praew, 2026-09-21: the button reads "Calculator" and is represented by a
// calculator glyph. The glyph is the STROKED `calculator`, never the filled
// `calc` the rail uses — that one's screen and keys are wound the same way as
// its body, so under the default nonzero fill-rule they fill in and it renders
// as a plain rounded square in white at 22px.
const fab = /function QuickCalcFab\([\s\S]*?\n}\n/.exec(appSrc)?.[0] || '';
ok('icons.jsx defines a stroked calculator glyph',
  /\n\s*calculator:\s*"M/.test(iconSrc) &&
  !/const filled = \[[^\]]*"calculator"/.test(iconSrc), iconSrc.match(/const filled = \[[^\]]*\]/)?.[0]);
ok('the button uses it, not the filled `calc`',
  /<Icon name="calculator"/.test(fab) && !/<Icon name="calc"/.test(fab), fab);
ok('the rail and the mobile tab keep the original `calc`',
  /RailItem icon="calc" label="Calculator"/.test(appSrc) &&
  /id: "calculator", icon: "calc"/.test(appSrc));
ok('the button is labelled Calculator',
  /quick-fab-label">Calculator</.test(fab) && /aria-label="Calculator/.test(fab), fab);
ok('the view is headed Calculator', /<h1[^>]*>\s*\n?\s*Calculator\n/.test(quickView), quickView.slice(0, 600));
// Where the button lives. It rode every view but the two calculators until
// 2026-09-22, then the Dashboard alone ("calculator ให้มีเฉพาะหน้าแรก ต้องกลับ
// มาที่ dashboard เท่านั้น"), and on the second round that day the Ward page
// alone ("ให้ calculator มาอยู่หน้า patient ward แทน") — the ward gate and the
// ward's list, both view === "registry"; since 2026-11-06 (#222) the gate only,
// with no ward chosen. Its ← lands back on the gate
// rather than on whichever page the user happened to open it from. Both
// halves are pinned, because either one alone is a door that only opens one way.
// A ward's Print order list is without it (Pp, 2026-10-28: "ไม่ต้องมีแคลคูเล
// เตอร์ด้านขวาล่าง"), and since 2026-11-06 so is a ward's patient list (Pp:
// "ถ้าเข้ามาในหน้าวอร์ดแล้ว ไม่ต้องมีแคลคูเลเตอร์") — the ward gate alone keeps
// it. verify-print-all-1028.cjs drives both pages.
ok('the button is on the ward gate and nowhere else',
  /const showQuickFab = view === "registry" && !printWard && !ward;/.test(appSrc) &&
  /\{showQuickFab && <QuickCalcFab onClick=\{\(\) => goTo\("quickcalc"\)\} \/>\}/.test(appSrc),
  /.{0,160}<QuickCalcFab/.exec(appSrc)?.[0]);
ok('…so it is not on the Dashboard, the growth chart, the alerts or either calculator',
  (appSrc.match(/<QuickCalcFab\b/g) || []).length === 1 && !/view === "log" && <QuickCalcFab/.test(appSrc) &&
  !/view !== "quickcalc"/.test(appSrc) && !/setQuickFrom/.test(appSrc) && !/quickFrom/.test(appSrc));
ok('and ← always hands back to the Ward page',
  /<QuickCalcView onBack=\{\(\) => goTo\("registry"\)\} \/>/.test(appSrc),
  /.{0,120}QuickCalcView onBack/.exec(appSrc)?.[0]);
ok('…and says so on the button', /← กลับไป Ward/.test(quickView), quickView.slice(0, 700));
// The ward's list scrolls under the button, so the workspace is padded clear
// of it for as long as it shows — on a workstation and above a phone's nav.
ok('the list is padded clear of the button while it shows',
  /className=\{showQuickFab \? "app has-quick-fab" : "app"\}/.test(appSrc) &&
  /\.app\.has-quick-fab \.work-inner \{ padding-bottom: 108px; \}/.test(shell) &&
  /\.app\.has-quick-fab \.work-inner \{\s*padding-bottom: calc\(136px \+ env\(safe-area-inset-bottom, 0px\)\);/.test(shell));

// ── § 6 · calculator.jsx keeps every write behind the scratch flag ─────────
console.log('\n── § 6 the write paths are guarded in calculator.jsx ──');
ok('Calculator takes a scratch prop', /function Calculator\(\{[^}]*\bscratch\b/.test(calcSrc));
ok('handleSave returns before doing anything in scratch mode',
  /const handleSave = async \((?:asDraft = false)?\) => \{[\s\S]{0,400}?if \(scratch\) return;/.test(calcSrc));
ok('the unsaved-draft store is off', /const writeDraft = \(inputs[^)]*\) => \{\s*\n?\s*if \(centerPoint \|\| scratch/.test(calcSrc));
ok('the previous-submission store is never read',
  /if \(scratch\) \{[\s\S]{0,400}?applyCalcInput\(\{ deadVol_mL/.test(calcSrc));
ok('the localStorage sweep is off', /if \(centerPoint \|\| scratch\) return;[\s\S]{0,120}localStorage\.length/.test(calcSrc));
ok('PrintOrderForm is blocked', /\{printReady && !centerPoint && !scratch && <PrintOrderForm/.test(calcSrc));
ok('the DOL is not re-derived across midnight',
  /const orderDayRolledOver = !scratch &&/.test(calcSrc));

// ── § 7 · the button in both hand-synced shells ────────────────────────────
console.log('\n── § 7 shell CSS ──');
ok('.quick-fab is styled', /\.quick-fab\s*\{/.test(shell));
ok('it clears the bottom nav on a phone',
  /\.quick-fab \{[\s\S]{0,400}?bottom: calc\(58px \+ env\(safe-area-inset-bottom, 0px\) \+ \d+px\)/.test(shell));
ok('it never prints', /\.bottom-nav, \.quick-fab,[^\n]*display: none !important/.test(shell));
ok('both shells carry it', shell === shellTwin);

console.log(`\nQUICK CALC: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
