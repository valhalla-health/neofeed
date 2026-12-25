// verify-show-working-1028.cjs — NF-12: Step 2 says which breast milk it assumes.
//
// NOURISH (JAMA Pediatrics; journal club 2026-09-29) found standard fortification
// enough and did not support routine milk analysis, so NeoFeed keeps an assumed
// breast milk and says so (Pp's apply list of 2026-10-27).
//
//   §1  Step 3 has no "ที่มาของตัวเลข" row, no toggle and no working text (Pp,
//       2026-12-25; from 2026-10-28 it had four collapsed panels, and §4, §5 and
//       §8 checked them: the figures are held by verify-calc-sum and calc-oracle);
//   §2  Step 2 names the breast milk it assumes: protein and kcal per 100 mL
//       from EN_DB.BM_20 with that row's source, what Enfamil HMF adds (from
//       EN_HMF_PROTEIN_G_PER_DOSE and the Chula p. 10 column) with its source,
//       and one line that real milk varies; for BM, BM + HMF and FBM ↔
//       Infatrini, a MEN feed included; never for a formula or with no feed;
//   §3  the line and the limits read the constants themselves: change the value
//       in window.NEOFEED_DATA and the screen follows (no copy in the JSX);
//   §6  the pharmacy gets none of it: the print form and the quick calc's copied
//       text carry nothing of the milk line (a patient's order has no Copy);
//   §7  no trailing zero and no float tail in the milk line;
//   §9  two feeds (main's #182): the milk line follows the feeds given, not feed
//       1's picker; a day with no feed names no milk (Vera, on the merge).
//
// NEGATIVE_CONTROL proves it bites; each must FAIL:
//   1  calculator.jsx: the milk line shown whatever is fed, a formula or nothing
//   2  calculator.jsx: the BM protein typed into the JSX instead of read from EN_DB
// Mounts the real <Calculator> in jsdom: the deps in test/README.md.
// Synthetic infants only.
const fs = require('fs');
const { printFormTicked: __printFormTicked } = require('./print-acks-helper.cjs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';
const R = (f) => fs.readFileSync(DIR + f, 'utf8').replace(/\r\n/g, '\n');

let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(76)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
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
window.prompt = () => 'working check';
// Node ≥ 21 has its own global navigator, and the Calculator run through vm
// sees that one: stub the clipboard on both (test/README.md).
let copied = null;
const clipboardStub = { writeText: (t) => { copied = t; return Promise.resolve(); } };
try { Object.defineProperty(window.navigator, 'clipboard', { value: clipboardStub, configurable: true }); }
catch { try { window.navigator.clipboard.writeText = clipboardStub.writeText; } catch {} }
try { Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true, writable: true }); } catch {}
{ const w = console.error; console.error = (...a) => { if (!/act\(|not wrapped|Not implemented/.test(String(a[0]))) w(...a); }; }
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
const NEG = process.env.NEGATIVE_CONTROL || '';
const PATCHES = {
  1: ['if (bmKeys.length === 0 && !donor) return null;', 'if (bmKeys.length === 0 && !donor) bmKeys.push("BM_20");', 'the milk line shown with no breast milk fed'],
  2: ['<WorkVal k="bm.pro" v={bm.pro} />', '<WorkVal k="bm.pro" v={1.2} />', 'BM protein typed into the JSX'],
};
const patch = PATCHES[NEG];
if (NEG && !patch) { console.error(`NEGATIVE_CONTROL=${NEG}: use 1 or 2`); process.exit(2); }
function calculatorSource() {
  const s = R('calculator.jsx');
  if (!patch) return [s, 'calculator.jsx'];
  if (!s.includes(patch[0])) { console.error(`NEGATIVE_CONTROL=${NEG}: the text to patch is no longer in calculator.jsx`); process.exit(2); }
  console.log(`NEGATIVE_CONTROL=${NEG}: ${patch[2]} — this run must FAIL`);
  // Not "calculator.jsx": the compiled loader only stands in for the file on disk.
  return [s.replace(patch[0], patch[1]), 'calculator-negative-control.jsx'];
}
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
// FBM with HMF is hidden from Step 2 (Pp, 2026-11-11, no HMF in Thailand); saved orders
// still compute on BM_HMF_24, so this harness unhides it to reach that row.
for (const p of D.EN_PRODUCTS || []) if (p.id === 'bmHmf') p.hidden = false;
for (const [code, f] of [[R('icons.jsx'), 'icons.jsx'], calculatorSource()]) {
  vm.runInThisContext(babel.transformSync(code, {
    presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
    filename: f, configFile: false, babelrc: false,
  }).code);
}

const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const selectSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const fieldOf = (label, scope = container) => [...scope.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label)) || null;
const saltRow = (label) => [...container.querySelectorAll('.salt-row-grid')]
  .find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label)) || null;
function setField(label, value, scope = container) {
  const input = fieldOf(label, scope)?.querySelector('input') || (scope === container ? saltRow(label)?.querySelector('input') : null);
  if (!input) throw new Error('no field labelled ' + JSON.stringify(label));
  act(() => { valueSetter.call(input, String(value)); input.dispatchEvent(new window.Event('input', { bubbles: true })); });
}
const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const clickAsync = (el) => act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const buttonNamed = (sel, name) => [...container.querySelectorAll(sel)].find(b => b.textContent.trim() === name) || null;
function tick(label, want) {
  const lab = [...container.querySelectorAll('label.chk-label')].find(l => l.textContent.includes(label));
  if (!lab) throw new Error('no checkbox labelled ' + JSON.stringify(label));
  const box = lab.querySelector('input[type=checkbox]');
  if (box.checked !== want) act(() => { box.click(); });
}
// Step 2 picks a milk and then its kcal/oz (main's #182), on feed 1 or feed 2.
function feed(key, which = 1) {
  const at = D.enProductOf(key);
  if (!at) throw new Error('Step 2 does not offer ' + key);
  for (const [cls, v] of [['en-product', at.product.id], ['en-strength', key]]) {
    const sel = container.querySelector(`.en-feed-${which} .${cls}`);
    if (!sel) throw new Error(`no .${cls} on feed ${which}`);
    act(() => { selectSetter.call(sel, v); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
  }
}

// An order typed into the real Calculator, the way verify-clinical-rules.cjs types one.
// `scratch` mounts the quick calc: since main's 14caa41 (Pp, 2026-10-28) it is the
// one Calculator with a Copy, as a patient's order leaves only as the print form.
function mount(c) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear();
  copied = null;
  const patient = c.scratch
    ? { sessionId: null, name: null, initials: null, bw: 0, ga: 0, sex: '', currentBed: '', diagnosis: '', weights: [], lengths: [], hcs: [] }
    : { sessionId: 'NF12-' + c.name, name: 'NF', bw: c.g, currentBed: 'NICU 5', diagnosis: '-',
      weights: [{ dol: 1, w: c.g }], admissionDate: '2026-10-18' };
  // `saved`: the order is reopened from a saved row with this calcInput, for a
  // feed Step 2 no longer offers (FBM_INF_MIX since 2026-11-06).
  const editEntry = c.saved ? { entryId: 'e-nf12-' + c.name, ts: '2026-10-28', weight: c.g,
    lastModified: '2026-10-28T02:00:00.000Z', calcInput: { curWtG: c.g, fluidTargetPerKg: c.fluid ?? 150, ...c.saved } } : null;
  act(() => { root.render(React.createElement(window.Calculator, {
    patient, scratch: !!c.scratch, dol: c.dol ?? 10, editEntry, baselineEntry: null, previousEntry: null,
    logDate: c.scratch ? null : '2026-10-28',
    userLabel: 'Dr Working (working@kcmh.test)', userEmail: 'working@kcmh.test',
    onLog: () => Promise.resolve({ ok: true, entryId: 'e-nf12', lastModified: 'lm-1' }),
    onUpdate: () => Promise.resolve({ ok: true, lastModified: 'lm-u' }),
    onSaved() {}, onWeightChange() {} })); });
  act(() => { container.querySelectorAll('.card-h.clickable').forEach(h => h.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))); });
  if (c.route) click(buttonNamed('.step2-ctrl .seg button', c.route));
  setField('Current weight', c.g);
  // The quick calc has no intake/output fields; it skips the ones it does not show.
  for (const l of ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']) {
    if (c.scratch && !fieldOf(l)) continue;
    setField(l, l === 'Target fluid' ? (c.fluid ?? 150) : 0);
  }
  if (c.feed) feed(c.feed);
  for (const [label, v] of Object.entries(c.order || {})) setField(label, v);
  // A second feed: `feed2` is its EN_DB key, `order2` its fields inside the Feed 2 box.
  if (c.feed2 || c.order2) {
    const add = buttonNamed('button', '+ Add a second feed (นมชนิดที่ 2)');
    if (!add) throw new Error('no button to add a second feed');
    click(add);
    if (c.feed2) feed(c.feed2, 2);
    for (const [label, v] of Object.entries(c.order2 || {})) setField(label, v, container.querySelector('.en-feed-2'));
  }
  for (const [label, v] of Object.entries(c.tick || {})) tick(label, v);
}

const vOf = (p, key) => { const el = p?.querySelector(`[data-v="${key}"]`); return el ? Number(el.textContent.trim()) : NaN; };
const tileVal = (label) => {
  const t = [...container.querySelectorAll('.metric')].find(m => m.querySelector('.lbl')?.textContent === label);
  return t ? Number(t.querySelector('.val').firstChild.textContent) : NaN;
};
const assumption = () => container.querySelector('.en-milk-assumption');
const near = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

const TRAILING_ZERO = /(?<![\d.])\d+\.\d*0(?!\d)/g;
const FLOAT_NOISE = /\d\.\d{5,}/g;
const badNumbers = (s) => [...(s.match(TRAILING_ZERO) || []), ...(s.match(FLOAT_NOISE) || [])];

// The orders. A: central, every osmolarity term, BM. B: peripheral, BM + HMF.
// C: full feeds of a formula, no bag. D: BM ticked MEN. E: FBM ↔ Infatrini.
// F: TPN only, no feed.
const A = { name: 'A', g: 1000, route: 'Central', feed: 'BM_20',
  order: { 'Volume(mL/day)': 100, 'Dextrose final': 10, '10% Amino acid': 3, '20% lipid': 2, '20% NaCl': 3, 'KCl': 2,
    '10% Ca gluconate': 40, 'MgSO₄': 4.861, 'Volume(mL/feed)': 2, 'Frequency': 8 } };
// MgSO₄ 4.861 mg/kg/d is the 0.4 mEq this fixture was written with: the box takes mg since
// 2026-10-28 (the nutrition meeting PR), and 0.4 would now read as a dose typed in mEq.
const B = { name: 'B', g: 1500, route: 'Peripheral', feed: 'BM_HMF_24',
  order: { 'Volume(mL/day)': 120, 'Dextrose final': 10, '10% Amino acid': 2, 'Volume(mL/feed)': 5, 'Frequency': 8 } };
const C = { name: 'C', g: 1000, fluid: 160, feed: 'FBM_PF_24', order: { 'Volume(mL/feed)': 19, 'Frequency': 8 } };
const Dm = { name: 'D', g: 1000, route: 'Central', feed: 'BM_20',
  order: { 'Volume(mL/day)': 100, 'Dextrose final': 10, '10% Amino acid': 3, 'Volume(mL/feed)': 3, 'Frequency': 8 }, tick: { 'MEN (trophic)': true } };
// E is reopened from a saved order: FBM ↔ Infatrini left Step 2 on 2026-11-06 (Pp:
// feed 1 + feed 2 give it), and a row saved on it still computes and shows.
const E = { name: 'E', g: 2000, fluid: 160, saved: { enType: 'FBM_INF_MIX', enVol: 40, enFreq: 8 } };
const F = { name: 'F', g: 1000, route: 'Central',
  order: { 'Volume(mL/day)': 100, 'Dextrose final': 10, '10% Amino acid': 3 } };

const fmt = (v, d) => D.displayNum(v, d);
const BM = D.EN_DB.BM_20, BMH = D.EN_DB.BM_HMF_24;

(async () => {
  await section('§1 Step 3 shows no working: no row, no toggle, no formula text', async () => {
    for (const c of [A, B, C]) {
      mount(c);
      ok(`${c.name}: the Step 3 tiles are there`, Number.isFinite(tileVal('Energy (total)')));
      ok(`${c.name}: no working toggle and no panel`, container.querySelectorAll('.calc-working, .working-toggle, .working-panel').length === 0);
      const page = text(container);
      for (const s of ['ที่มาของตัวเลข', 'แปลงหน่วย', 'CR-GIR-MAX', 'CR-U-OSM', '× 1,000 ÷']) ok(`${c.name}: "${s}" is nowhere on the page`, !page.includes(s));
    }
  });

  await section('§2 Step 2 names the breast milk it assumes, and its source', async () => {
    mount(A);
    const a = assumption();
    ok('breast milk with a volume: the assumption is shown in Step 2', !!a && !!a.closest('.en-delivered'));
    const t = text(a);
    ok(`it names protein ${fmt(BM.pro, 2)} g and ${fmt(BM.kcal, 1)} kcal per 100 mL (EN_DB.BM_20)`,
      vOf(a, 'bm.pro') === Number(fmt(BM.pro, 2)) && vOf(a, 'bm.kcal') === Number(fmt(BM.kcal, 1)) && t.includes('100 mL'), t);
    ok('it names the row\'s own source (WHO 2006 Box 1.3.1; kcal Chula p. 8)', t.includes(BM.source), t);
    ok('it says real milk varies between mothers', t.includes('นมแม่จริงแต่ละคนมีโปรตีนและพลังงานไม่เท่ากัน'), t);
    ok('plain breast milk has no fortifier line', !a.querySelector('[data-v="hmf.pro"]'));
    ok('the line is tagged with its rule, CR-U-BREASTMILK', a.dataset.rule === 'CR-U-BREASTMILK', a.dataset.rule);

    mount(B);
    const b = assumption(), tb = text(b);
    const g = D.EN_HMF_PROTEIN_G_PER_DOSE, h = D.EN_SRC_CHULA_ENFAMIL_HMF_PER_G_PROTEIN;
    ok('data.js exports the HMF dose and the Chula p. 10 column it is computed from', g === 1.1 && h && h.kcal === 13, { g, h });
    ok('BM + HMF: the base milk is named as for BM', vOf(b, 'bm.pro') === Number(fmt(BM.pro, 2)) && vOf(b, 'bm.kcal') === Number(fmt(BM.kcal, 1)), tb);
    ok(`HMF adds protein ${fmt(g, 2)} g and ${fmt(h.kcal * g, 1)} kcal per 100 mL`,
      vOf(b, 'hmf.pro') === Number(fmt(g, 2)) && vOf(b, 'hmf.kcal') === Number(fmt(h.kcal * g, 1)), tb);
    ok(`…for ${fmt(BMH.pro, 2)} g and ${fmt(BMH.kcal, 1)} kcal per 100 mL in all (EN_DB.BM_HMF_24)`,
      vOf(b, 'bmhmf.pro') === Number(fmt(BMH.pro, 2)) && vOf(b, 'bmhmf.kcal') === Number(fmt(BMH.kcal, 1)), tb);
    ok('base + addition = the BM + HMF row (2.3 g; 81.3 kcal)', near(vOf(b, 'bm.pro') + vOf(b, 'hmf.pro'), vOf(b, 'bmhmf.pro'), 1e-9)
      && near(vOf(b, 'bm.kcal') + vOf(b, 'hmf.kcal'), vOf(b, 'bmhmf.kcal'), 1e-9), tb);
    ok('the fortifier\'s source is the BM + HMF row\'s, Chula p. 10 and WHO Box 1.3.3',
      tb.includes('Chula Handbook p. 10') && tb.includes('WHO 2006 Box 1.3.3') && BMH.source.includes('Chula Handbook p. 10'), tb);
    ok('the milk-varies line is there for BM + HMF too', tb.includes('นมแม่จริงแต่ละคนมีโปรตีนและพลังงานไม่เท่ากัน'));

    mount(Dm);
    ok('a MEN feed of breast milk still names its milk (Step 2 shows what it provides)', !!assumption());
    mount(E);
    const e = assumption();
    ok('E is reopened on FBM ↔ Infatrini, shown as saved and not swapped',
      container.querySelector('.en-feed-1 .en-strength')?.value === 'FBM_INF_MIX'
      && container.querySelector('.en-feed-1 .en-product')?.selectedOptions[0]?.textContent === D.EN_DB.FBM_INF_MIX.label);
    ok('FBM ↔ Infatrini: base milk and HMF named, and the mix row\'s own note', !!e && !!e.querySelector('[data-v="hmf.pro"]')
      && text(e).includes(D.EN_DB.FBM_INF_MIX.note), text(e));
    mount(C);
    ok('a formula (Hi-Q LBW 24) has no breast-milk line', !assumption());
    mount(F);
    ok('no feed volume: no breast-milk line', !assumption());
  });

  await section('§3 the screen reads the constants, not a copy', async () => {
    const keep = { bm: D.EN_DB.BM_20, g: D.EN_HMF_PROTEIN_G_PER_DOSE };
    try {
      D.EN_DB.BM_20 = { ...keep.bm, pro: 1.7, kcal: 71 };
      D.EN_HMF_PROTEIN_G_PER_DOSE = 1.3;
      mount(A);
      ok('BM protein and kcal follow EN_DB.BM_20 (1.7 g, 71 kcal)', vOf(assumption(), 'bm.pro') === 1.7 && vOf(assumption(), 'bm.kcal') === 71, text(assumption()));
      mount(B);
      ok('the HMF addition follows D.EN_HMF_PROTEIN_G_PER_DOSE (1.3)', vOf(assumption(), 'hmf.pro') === 1.3, text(assumption()));
    } finally {
      D.EN_DB.BM_20 = keep.bm; D.EN_HMF_PROTEIN_G_PER_DOSE = keep.g;
    }
  });

  // A patient's order has had no Copy since main's 14caa41 (Pp, 2026-10-28): it
  // leaves as the print form. The quick calc keeps its Copy, so its copied text
  // is the one checked here.
  const copyButton = () => [...container.querySelectorAll('button')].find(b => /Copy Order|คัดลอกผลคำนวณ/.test(b.textContent)) || null;
  await section('§6 the print form and the copied text carry none of the milk line', async () => {
    const NEVER = ['นมแม่จริง', 'นมแม่ที่ใช้คำนวณ', 'CR-', 'แปลงหน่วย', 'ที่มาของตัวเลข'];
    for (const c of [A, B]) {
      mount(c);
      ok(`${c.name}: the milk line is on screen`, !!assumption());
      const submit = buttonNamed('button', 'Submit');
      if (submit && !submit.disabled) await clickAsync(submit);
      const form = __printFormTicked(container);
      ok(`${c.name}: there is a print form, and no Copy on a patient's order`, !!form && !copyButton());
      for (const s of NEVER) ok(`${c.name}: "${s}" is not on the print form`, !!form && !text(form).includes(s));
    }
    mount({ ...A, name: 'Q', scratch: true });
    ok('quick calc: the milk line is on screen', !!assumption());
    const btn = copyButton();
    copied = null;
    if (btn) await clickAsync(btn);
    ok('quick calc: Copy gives text', typeof copied === 'string');
    for (const s of NEVER) ok(`quick calc: "${s}" is not in the copied text`, typeof copied === 'string' && !copied.includes(s));
  });

  await section('§7 no trailing zero and no float tail in the new text', async () => {
    const bad = [];
    for (const c of [A, B, C, Dm, E]) {
      mount(c);
      for (const el of [assumption()].filter(Boolean)) {
        const walker = document.createTreeWalker(el, window.NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          const hits = badNumbers(t.nodeValue);
          if (hits.length) bad.push(`${c.name}: ${hits.join(', ')} in "${t.nodeValue.trim().slice(0, 60)}"`);
        }
      }
    }
    ok('every number reads without a trailing zero or a float tail', bad.length === 0, bad.slice(0, 8));
  });

  // main's #182 lets a day have two feeds. Its `calc.en` is then their mix per
  // 100 mL, with no label and no source, and feed 1 can be left at 0 mL beside
  // feed 2. What the screen says the infant is fed must follow the feeds given.
  await section('§9 two feeds: the milk line follows the feeds given', async () => {
    const tpn = { 'Volume(mL/day)': 100, 'Dextrose final': 10, '10% Amino acid': 3 };
    // G: Hi-Q LBW 24 as feed 1, breast milk as feed 2, 2 mL × 4 each (q3h together).
    const G = { name: 'G', g: 1000, route: 'Central', feed: 'FBM_PF_24', order: { ...tpn, 'Volume(mL/feed)': 2, 'Frequency': 4 },
      feed2: 'BM_20', order2: { 'Volume': 2, 'Frequency': 4 } };
    mount(G);
    ok('G: breast milk as feed 2 shows the milk line', !!assumption() && text(assumption()).includes('นมแม่ที่ใช้คำนวณ'), text(assumption()));
    // H: feed 1 left at 0 mL, Hi-Q LBW 24 as feed 2 only.
    const H = { name: 'H', g: 1000, route: 'Central', order: tpn, feed2: 'FBM_PF_24', order2: { 'Volume': 2, 'Frequency': 8 } };
    mount(H);
    ok('H: formula as feed 2 only shows no milk line', !assumption(), text(assumption()));
    // I: breast milk and BM + HMF.
    mount({ name: 'I', g: 1000, order: { 'Volume(mL/feed)': 2, 'Frequency': 4 }, feed2: 'BM_HMF_24', order2: { 'Volume': 2, 'Frequency': 4 } });
    ok('I: BM + HMF as feed 2 adds the HMF line', !!assumption() && text(assumption()).includes('HMF ที่เติมต่อ 100 mL'), text(assumption()));
    // Vera on the merge: F gives no feed, and feed 1's picker still reads breast milk.
    mount(F);
    ok('F: no feed given, so no milk is named', !assumption(), text(assumption()));
  });

  act(() => { root.unmount(); });
  console.log(`\nSHOW WORKING (NF-12): ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
