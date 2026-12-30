// verify-tpn-team-0922.cjs — the KCMH TPN team's feedback on the live
// calculator, forwarded by Praew on 2026-09-22 as screenshots, and her rule for
// every number on screen that came in the same session.
//
//   §1   Zinc. "ขอให้เพิ่มช่อง ใส่ Zinc … ให้โปรแกรมคำนวณและแสดง Total Zinc intake
//        (รวมจาก Zinc ใน Peditrace + Additional Zinc) … กำหนด Maximum Zinc 5 mg/day
//        … ถ้าเกิน 5 mg/day ให้ขึ้นเตือน และถามว่า ยืนยันการสั่งหรือไม่?" Praew: entered
//        in mg/kg/day, as the KCMH paper form's "ZnSO₄ (Additional to the above)"
//        line has a per-kg and a total-per-day column. The total is elemental zinc
//        reaching the infant: Peditrace 0.25 mg/mL × the mL delivered, plus ZnSO₄.
//        Above 5 mg/day it is a critical alert — confirm + reason on Save.
//   §2   "ตรงหมวด Lipid ยังไม่แสดง rate drip ในหน่วย g/kg/hr" — g/kg/d ÷ hours.
//   §3   "Trophic feed … ขึ้นข้อความว่าไม่นำไปคิด nutrient intakes แต่ … โปรแกรมยังเอาไป
//        คิดอยู่" — not reproduced: since 2026-09-18 a MEN feed is in no total
//        (verify-ward-requests-0918 §1). What was missing is a word beside the
//        totals themselves, so Step 3 now says it there.
//   §4   "ช่อง Glycophos ขอให้เพิ่มช่องแสดง mL ของ Glycophos คู่ไปด้วย" — the mL/day
//        sat beside the mEq Na/day until 2026-11-06, when Pp took every stock mL off
//        the Calculator ("Hide them all"); the row keeps its mEq Na/day.
//   §5   Osmolarity over the peripheral limit was already a critical alert; the
//        Save stop now asks "ยืนยันการสั่งหรือไม่?" and the form says
//        "แพทย์ยืนยันคำสั่ง" above the (unchanged) critical-value heading.
//   §6   "อยากให้มีชื่อหมอที่ key จะได้ติดต่อเวลามีปัญหา" — the saver's name is saved
//        with the order and printed at the top of the form. A reprint showed only
//        the email. A name is shown only while it belongs to the email the server
//        stamped on the row.
//   §7   "ให้แสดงค่าความเข้มข้นของ K ในสารละลายสุดท้ายด้วย" — its own tile. (Graded by
//        route since 2026-09-28; what follows is the 2026-09-22 rule.) Praew: the
//        stop stays at 40 mEq/L (KCMH worksheet G25) on both routes; the alert shows
//        peripheral 60 / central 200 for reference.
//   §8   Praew: "ถ้ามีเลขใดๆ ที่เป็น user interface ห้ามมี .0 เช่น 18.0 คือ 18" — no
//        trailing zero and no float noise anywhere a person reads a number: the
//        calculator, the pharmacy form, the daily log, and the quick calc's
//        copied text (a patient's order has had no Copy since Pp, 2026-10-28).
//
// Mounts the real <Calculator> and <DailyLog> in jsdom (same dev-only deps as
// the other calculator harnesses — see test/README.md). Fails against 6ee2762.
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
global.showToast = (msg, type) => toasts.push({ msg, type });
window.print = () => {};
window.confirm = () => true;
let copied = null;
for (const nav of new Set([window.navigator, globalThis.navigator].filter(Boolean))) {
  Object.defineProperty(nav, 'clipboard', { configurable: true,
    value: { writeText: (t) => { copied = t; return Promise.resolve(); } } });
}
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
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
  const row = saltRow(label);
  return row ? row.querySelector('input') : null;
}
const saltRow = (label) => [...container.querySelectorAll('.salt-row-grid')]
  .find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label)) || null;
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
function setChk(labelStart, want) {
  const box = [...container.querySelectorAll('input[type=checkbox]')]
    .find(i => (i.closest('label')?.textContent || '').startsWith(labelStart));
  if (!box) throw new Error('checkbox not found: ' + labelStart);
  if (box.checked !== want) act(() => { box.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
}
const click = (el) => act(() => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const clickAsync = (el) => act(async () => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
const button = (re) => [...container.querySelectorAll('button')].find(b => re.test(b.textContent.trim())) || null;
const saveBtn = () => [...container.querySelectorAll('button')].find(b => ['Submit', 'บันทึก'].includes(b.textContent.trim()) || /กำลังบันทึก/.test(b.textContent));
const fillRequired = (tf) => ['Target fluid', 'Other IV', 'Drug volume', 'Input', 'Urine output', 'Drain content']
  .forEach(l => setField(l, l === 'Target fluid' ? tf : 0));
const alertRows = () => [...container.querySelectorAll('.calc-bottom .alert-row')].map(a => ({
  level: ['crit', 'warn', 'info'].find(c => a.classList.contains(c)),
  title: a.querySelector('.title')?.textContent || '', text: a.textContent.replace(/\s+/g, ' ') }));
const alertTitles = () => alertRows().map(a => a.title);
const alertOf = (title) => alertRows().find(a => a.title === title) || null;
const tileEl = (label) => [...container.querySelectorAll('.metric')].find(x => x.querySelector('.lbl')?.textContent === label) || null;
const tileVal = (label) => { const t = tileEl(label); return t ? t.querySelector('.val').textContent : null; };
const tileStatus = (label) => { const t = tileEl(label); return t ? (t.className.match(/s-(\w+)/) || [])[1] : null; };
const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
const printForm = () => __printFormTicked(container);
const printText = () => text(printForm());
const lipidHours = (h) => click([...container.querySelectorAll('.seg button')].find(b => b.textContent.trim() === `${h}h`));

const BASE = { dol: 1, editEntry: null, baselineEntry: null, previousEntry: null, logDate: '2026-09-22',
  userLabel: 'Dr Test (doc@kcmh.test)', onUpdate() { return Promise.resolve({ ok: true, lastModified: 'lm-u' }); },
  onSaved() {}, onWeightChange() {} };
function mount(props) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container);
  window.localStorage.clear();
  copied = null;
  act(() => { root.render(React.createElement(window.Calculator, { ...BASE, ...props })); });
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
// Save through the critical-value stop; returns the text the stop showed.
async function save(reason = 'fixture — attending aware') {
  let shown = null;
  window.prompt = (msg) => { shown = msg; return reason; };
  await clickAsync(saveBtn());
  return shown;
}
async function copyCalc() {
  copied = null;
  await clickAsync(button(/คัดลอกผลคำนวณ/));
  return copied || '';
}
// Synthetic infants only (no real identifiers); NICU bed → a new order starts at 30 mL dead space.
const pt = (sid, bw, extra) => ({ sessionId: sid, name: sid.slice(0, 2), bw, currentBed: 'NICU 5', diagnosis: '-',
  weights: [{ dol: 1, w: bw }], admissionDate: '2026-09-22', ...extra });

// A 2 kg infant, TPN 180 mL/d delivered, Peditrace at its default 1 mL/kg/d.
function baseOrder({ dead = 0, tpnMl = 180 } = {}) {
  setField('Current weight', 2000); fillRequired(120);
  setField('Volume(mL/day)', tpnMl); setField('ปริมาตรคาสาย', dead);
  setField('Dextrose final', 10); setField('10% Amino acid', 2); setField('20% lipid', 2);
}

(async () => {
  // ═══════════════════════════════ §1 Zinc ═════════════════════════════════
  await section('§1 ZnSO₄ mg Zn/kg/d: a total with Peditrace, a 5 mg/day stop, saved and printed', async () => {
    const log = logger();
    mount({ patient: pt('ZN-2000', 2000), onLog: log.onLog });
    baseOrder();
    ok('Step 5 has a ZnSO₄ field', !!inputFor('ZnSO₄'));
    const field = [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith('ZnSO₄'));
    ok('…in mg of elemental Zn per kg per day', /mg Zn\/kg\/d/.test(text(field?.querySelector('label'))), text(field?.querySelector('label')));
    const total = () => text(container.querySelector('.zn-total'));
    // Peditrace alone: 1 mL/kg × 2 kg = 2 mL delivered × 0.25 mg/mL = 0.5 mg/day.
    ok('with no ZnSO₄ the total is Peditrace\'s 0.5 mg/day', /0\.5 mg\/day/.test(total()), total());
    setField('ZnSO₄', 0.15);
    // + 0.15 mg/kg/d × 2 kg = 0.3 mg/day → 0.8 mg/day = 0.4 mg/kg/d.
    ok('ZnSO₄ 0.15 mg/kg/d: total 0.8 mg/day', /0\.8 mg\/day/.test(total()), total());
    ok('…= 0.4 mg/kg/d', /0\.4 mg\/kg\/d/.test(total()), total());
    ok('…itemised: Peditrace 0.5 + ZnSO₄ 0.3', /Peditrace 0\.5/.test(total()) && /ZnSO₄ 0\.3/.test(total()), total());
    ok('…against the 5 mg/day maximum', /max 5 mg\/day/.test(total()), total());
    setChk('Peditrace', false);
    ok('Peditrace unticked: the total is the ZnSO₄ alone, 0.3 mg/day', /0\.3 mg\/day/.test(total()), total());
    setChk('Peditrace', true);

    const TITLE = 'Zinc total above 5 mg/day';
    setField('ZnSO₄', 2.25);   // 4.5 + 0.5 = exactly 5
    ok('exactly 5 mg/day: no zinc alert', !alertOf(TITLE), alertTitles());
    setField('ZnSO₄', 2.3);    // 4.6 + 0.5 = 5.1
    const a = alertOf(TITLE);
    ok('5.1 mg/day: a critical alert', !!a && a.level === 'crit', alertRows());
    ok('…naming the total and the maximum', !!a && /5\.1 mg\/day/.test(a.text) && /5 mg\/day/.test(a.text), a && a.text);
    let shown = null;
    window.prompt = (msg) => { shown = msg; return null; };
    await clickAsync(saveBtn());
    eq('Save asks first — cancelled, nothing saved', log.calls, 0);
    ok('…the stop lists the zinc alert', (shown || '').includes(TITLE), shown);
    ok('…and asks "ยืนยันการสั่งหรือไม่?"', /ยืนยันการสั่งหรือไม่\?/.test(shown || ''), shown);
    shown = await save('fixture — zinc loss from a stoma');
    eq('with a reason it saves', log.calls, 1);
    ok('…and the form prints the override', /Zinc total above 5 mg\/day/.test(printText()) && /แพทย์ยืนยันคำสั่ง/.test(printText()), printText().slice(0, 400));
  });

  await section('§1a the target of an infant born preterm, one tap to reach it, and the bag at 10 mg/L (2026-12-25)', async () => {
    const box = () => text(container.querySelector('.zn-total'));
    const add = () => container.querySelector('.zn-add');
    const target = () => text(container.querySelector('.zn-target'));
    const at = (over) => { mount({ patient: { ...pt('ZT-2000', 2000), ...over } }); baseOrder(); };
    at({ ga: 36.6 });
    ok('born at 36+6 wk: the target shows, not reached on Peditrace alone', /0\.4–0\.5 mg\/kg\/d/.test(target()) && /ยังไม่ถึงเป้า/.test(target()), box());
    ok('…and nothing is filled in by itself', !(Number(inputFor('ZnSO₄').value) > 0), inputFor('ZnSO₄').value);
    ok('…the button offers 0.2 mg Zn/kg/d', /ใส่ ZnSO₄ 0\.2 mg Zn\/kg\/d/.test(text(add())), text(add()));
    click(add());
    eq('one tap fills ZnSO₄ 0.2', Number(inputFor('ZnSO₄').value), 0.2);
    ok('…0.45 mg/kg/d, on target, button gone', /0\.45 mg\/kg\/d/.test(box()) && !/ยังไม่ถึงเป้า|เกินเป้า/.test(target()) && !add(), box());
    setField('ZnSO₄', 0.1);
    ok('0.1 already typed: the button says it changes it to 0.2, not adds 0.2', /ปรับ ZnSO₄ เป็น 0\.2 mg Zn\/kg\/d/.test(text(add())), text(add()));
    setField('ZnSO₄', 0.15);
    ok('0.4 mg/kg/d is on target', !/ยังไม่ถึงเป้า|เกินเป้า/.test(target()), box());
    setField('ZnSO₄', 0.25);
    ok('0.5 is on target', !/ยังไม่ถึงเป้า|เกินเป้า/.test(target()), box());
    setField('ZnSO₄', 0.3);
    ok('0.55 reads above target', /เกินเป้า/.test(target()), box());
    setField('ZnSO₄', 0); setChk('Peditrace', false);
    ok('Peditrace off: the box stays, and offers 0.45', /ยังไม่ถึงเป้า/.test(target()) && /0\.45/.test(text(add())), box());
    ok('no zinc line in the alerts (amber lines went on 2026-12-18)', !alertOf('Zinc'), alertTitles());
    at({ ga: 37 });
    ok('born at 37+0 wk: no preterm target, no button', !target() && !add(), box());

    // From PMA 37 weeks an infant born preterm goes to the term row (Pp, 2026-12-30)
    const day = (dol, over) => { mount({ dol, patient: { ...pt('ZT-PMA', 2000), ga: 28, bw: 1000, weights: [{ dol: 1, w: 1000 }, { dol, w: 2300 }], ...over } }); baseOrder(); };
    day(63);
    ok('GA 28, DOL 63 (PMA 36+6): still 0.4–0.5', /เด็กเกิดก่อนกำหนด: 0\.4–0\.5 mg\/kg\/d/.test(target()) && /ยังไม่ถึงเป้า/.test(target()), box());
    day(64);
    ok('DOL 64 (PMA 37+0): 0.25, reached by Peditrace alone, no button', /ใช้ของเด็กครบกำหนด เพราะ PMA ครบ 37 wk แล้ว: 0\.25 mg\/kg\/d/.test(target()) && !/ถึงเป้า|เกินเป้า/.test(target()) && !add(), box());
    setField('ZnSO₄', 0.2);
    ok('…yesterday\u2019s ZnSO₄ 0.2 reads above it and says it can come down', /เกินเป้า ลด ZnSO₄ ได้/.test(target()) && !alertOf('Zinc'), box());
    const head5 = () => [...container.querySelectorAll('.card-h.clickable')].find(h => /Step 5/.test(h.textContent));
    click(head5());
    ok('…and folded, Step 5 says so', /Zinc 0\.45 · เกินเป้า 0\.25 mg\/kg\/d/.test(text(head5())), text(head5()));
    click(head5());
    setField('ZnSO₄', 0); setChk('Peditrace', false);
    ok('…Peditrace off: below it, and the button offers 0.25', /ยังไม่ถึงเป้า/.test(target()) && /ใส่ ZnSO₄ 0\.25 mg Zn\/kg\/d/.test(text(add())), box());
    day(155);
    ok('91 days past PMA 37 weeks: no target, no button', !target() && !add(), box());

    at({ ga: null });
    ok('no GA: the line names the weight, not a preterm birth', /น้ำหนัก < 2,500 g \(ไม่มี GA\): 0\.4–0\.5/.test(target()), box());
    at({ ga: 38, bw: 1400 });
    ok('born at 38 wk weighing 1,400 g: term, no target', !target() && !add(), box());
    at({ ga: 30 }); setField('Volume(mL/day)', 80);
    ok('80 mL: the button says the bag would hold 11.3 mg/L', /11\.3 mg\/L/.test(text(container.querySelector('.zn-add-conc'))) && !container.querySelector('.zn-conc'), box());
    const head = () => [...container.querySelectorAll('.card-h.clickable')].find(h => /Step 5/.test(h.textContent));
    click(head());
    ok('folded, Step 5 still says zinc is below target', /Zinc 0\.25 · ยังไม่ถึงเป้า/.test(text(head())), text(head()));

    at({ ga: 30 });
    setField('ZnSO₄', 0.25); setField('Volume(mL/day)', 100);
    ok('1 mg in 100 mL = 10 mg/L: no line', !container.querySelector('.zn-conc'), box());
    setField('Volume(mL/day)', 90);
    ok('1 mg in 90 mL = 11.1 mg/L: the line shows', /11\.1 mg\/L/.test(text(container.querySelector('.zn-conc'))) && /ลด ZnSO₄/.test(text(container.querySelector('.zn-conc'))), box());
    setField('ZnSO₄', 0.2); setField('Volume(mL/day)', 89.7);
    ok('0.9 mg in 89.7 mL = 10.03 mg/L, shown as 10: no line', !container.querySelector('.zn-conc'), box());
    setField('ZnSO₄', 0.25); setField('Volume(mL/day)', 90);
    click(head());
    ok('…and folded, Step 5 still names it', /Zinc ในถุง 11\.1 mg\/L/.test(text(head())), text(head()));
    click(head());
    setField('ZnSO₄', 0); setField('Volume(mL/day)', 45);
    ok('Peditrace alone, 0.5 mg in 45 mL: raise the volume, with no ZnSO₄ to lower', /เพิ่ม volume/.test(text(container.querySelector('.zn-conc'))) && !/ลด ZnSO₄/.test(text(container.querySelector('.zn-conc'))), box());
  });

  await section('§1b ZnSO₄ is saved, diffed, compounded × Factor and printed', async () => {
    const log = logger();
    const previousEntry = { entryId: 'e-prev', ts: '2026-09-21', dol: 1, weight: 2000,
      calcInput: { curWtG: 2000, totalTPN_mL: 180, deadVol_mL: 30, dexPct: 10, aaPerKg: 2, lipidPerKg: 2 } };
    mount({ patient: pt('ZB-2000', 2000), onLog: log.onLog, previousEntry });
    baseOrder({ dead: 30 });
    setField('ZnSO₄', 0.15);
    await save();
    eq('calcInput.znPerKg is the dose as ordered', log.entry && log.entry.calcInput.znPerKg, 0.15);
    // A table since 2026-11-01: each row read back as "name: old → new unit".
    const changes = [...container.querySelectorAll('.order-changes tbody tr')].map(tr => {
      const [name, from, , to, unit] = [...tr.cells].map(td => text(td));
      return `${name}: ${from} → ${to}${unit ? ' ' + unit : ''}`;
    }).join(' · ');
    ok('"changes vs previous order" lists ZnSO₄ 0 → 0.15', /ZnSO₄: 0 → 0\.15 mg Zn\/kg\/d/.test(changes), changes);
    const form = printText();
    // Factor = 2 kg × prepared / 180. Since 2026-11-16 180 + 30 = 210 is prepared
    // at 220 (the next 10 mL above), so in the bag 0.15 × 2 × 220/180 = 0.367,
    // 0.37 mg (it was 0.15 × 2 × 7/6 = 0.35 at 210 mL).
    ok('the form has the paper form\'s ZnSO₄ (additional) line', /ZnSO₄ \(Additional to the above\)/.test(form), form.match(/6\. Trace Element.{0,300}/));
    ok('…per kg 0.15 mg Zn', /0\.15 mg Zn\/kg/.test(form), form.match(/ZnSO₄.{0,160}/));
    ok('…in the bag 0.37 mg Zn (× Factor)', /0\.37 mg Zn/.test(form), form.match(/ZnSO₄.{0,160}/));
    ok('…and the delivered total, 0.8 mg/day', /Zn รวม 0\.8 mg\/day/.test(form), form.match(/Zn รวม.{0,60}/));

    mount({ patient: pt('ZV-2000', 2000), onLog: logger().onLog });
    setField('Current weight', 2000); fillRequired(120);
    setField('Volume(mL/day)', 0); setField('ZnSO₄', 0.15);
    ok('ZnSO₄ with no TPN volume is a bag with no volume', /ZnSO₄/.test(text(container.querySelector('.zero-volume-bag'))),
      text(container.querySelector('.zero-volume-bag')));

    mount({ patient: pt('ZC-2000', 2000), centerPoint: { save() { return Promise.resolve({}); }, review() {}, failed() {} } });
    ok('Center Point has no ZnSO₄ field (its packet has no slot)', !inputFor('ZnSO₄'));
  });

  // ═══════════════════════════ §2 Lipid g/kg/h ═════════════════════════════
  await section('§2 the lipid pump shows its rate in g/kg/h', async () => {
    mount({ patient: pt('LP-2000', 2000), onLog: logger().onLog });
    baseOrder();
    const rate = () => text(container.querySelector('.lipid-gkgh'));
    // 2 decimals since the TPN team's 2026-09-28 meeting (verify-tpn-meeting-0928 §5).
    // Over the hours the pump actually runs since 2026-11-06 (Pp): 28 mL at 1.2 mL/hr is 23.3 h.
    ok('2 g/kg/d over 24 h: 1.2 mL/hr runs 23.3 h = 0.09 g/kg/h', /(^|[^\d.])0\.09 g\/kg\/h/.test(rate()), rate());
    lipidHours(20);
    ok('…over 20 h = 0.1 g/kg/h', /(^|[^\d.])0\.1 g\/kg\/h/.test(rate()), rate());
    lipidHours(16);
    ok('…over 16 h = 0.13 g/kg/h', /(^|[^\d.])0\.13 g\/kg\/h/.test(rate()), rate());
    lipidHours(20);
    await save();
    ok('the form\'s lipid pump line has it', /Lipid pump rate.{0,120}0\.1 g\/kg\/h/.test(printText()), printText().match(/Lipid pump rate.{0,140}/));
    setField('20% lipid', 0);
    ok('no lipid: no rate', !container.querySelector('.lipid-gkgh'));
  });

  // ═══════════════════════════ §3 MEN, said where the totals are ═══════════
  await section('§3 a MEN feed is named beside the Step 3 totals it is left out of', async () => {
    mount({ patient: pt('MN-2000', 2000), onLog: logger().onLog });
    baseOrder();
    selectFeed('BM_20'); setField('Volume(mL/feed)', 5); setField('Frequency', 8);
    setChk('MEN', true);
    const note = () => container.querySelector('.men-note');
    ok('MEN ticked with a feed: a note under the tiles', !!note());
    ok('…saying the MEN feed is not counted', /MEN/.test(text(note())) && /ไม่นับ/.test(text(note())), text(note()));
    // The Remaining tile joined them on 2026-12-30, and its Prescribed leaves MEN out too.
    ok('…nor in the fluid tile above it', /สารน้ำด้านบน/.test(text(note())), text(note()));
    const tiles = container.querySelector('.metric-tiles-4');
    ok('…right after the Step 3 tiles', !!tiles && !!note() && tiles.nextElementSibling === note(), text(tiles?.nextElementSibling));
    setChk('MEN', false);
    ok('MEN unticked: no note', !note());
    setChk('MEN', true); setField('Volume(mL/feed)', 0);
    ok('MEN ticked with no feed volume: no note', !note());
  });

  // ═══════════════════════════ §4 Glycophos mL ═════════════════════════════
  await section('§4 Glycophos shows its mEq Na/day; its stock mL/day left the screen on 2026-11-06', async () => {
    mount({ patient: pt('GP-2000', 2000), onLog: logger().onLog });
    baseOrder();
    const right = () => text(saltRow('Glycophos')?.lastElementChild);
    setField('Glycophos', 3);   // 3 mEq Na/kg = 1.5 mL/kg; × 2 kg
    ok('3 mEq Na/kg/d on 2 kg: = 6 mEq Na', /= 6 mEq Na/.test(right()), right());
    // The 3 mL/d it showed was delivered, not × Factor, so it disagreed with the
    // printed mL (Vera, 2026-11-07); Pp: "Hide them all".
    ok('…and no stock mL/d beside it, at any width (no .salt-ml)', !/mL\/d/.test(right()) && !saltRow('Glycophos')?.querySelector('.salt-ml'), right());
    setField('Glycophos', 1);
    ok('1 mEq Na/kg/d: = 2 mEq Na, no mL', /= 2 mEq Na/.test(right()) && !/mL/.test(right()), right());
    setField('20% NaCl', 2);
    const naCl = text(saltRow('20% NaCl')?.lastElementChild);
    ok('NaCl\'s row keeps its one line (= 4 mEq, no mL)', /= 4 mEq/.test(naCl) && !/mL/.test(naCl), naCl);
  });

  // ═══════════════════════════ §5 Confirm wording ══════════════════════════
  await section('§5 osmolarity over the peripheral limit: "ยืนยันการสั่งหรือไม่?" and "แพทย์ยืนยันคำสั่ง"', async () => {
    const log = logger();
    mount({ patient: pt('OP-2000', 2000), onLog: log.onLog });
    baseOrder();
    // D12.5 + AA 3 g/kg in 180 mL: 625 + 333 = 958 mOsm/L. SMOF 3 keeps IV NPE:AA ≥ 20.
    setField('Dextrose final', 12.5); setField('10% Amino acid', 3); setField('20% lipid', 3);
    click(button(/^Peripheral$/));
    eq('the only critical alert is osmolarity', alertRows().filter(a => a.level === 'crit').map(a => a.title), ['Osmolarity > peripheral limit']);
    const shown = await save('fixture — central line tomorrow');
    ok('the Save stop asks "ยืนยันการสั่งหรือไม่?"', /ยืนยันการสั่งหรือไม่\?/.test(shown || ''), shown);
    ok('…still says the reason prints on the TPN form, with no name or HN', /พิมพ์ลงใบสั่ง TPN/.test(shown || '') && /ห้ามใส่ชื่อหรือ HN/.test(shown || ''), shown);
    eq('saved', log.calls, 1);
    // Settled in the app (Praew: "อะไรจะ alert ให้คุยให้เสร็จใน app"). It was
    // recorded on the back; since 2026-10-28 the back does not print, so the
    // confirmation is on the doctor's sheet (Pp, after Vera).
    const frontEl = printForm()?.cloneNode(true);
    frontEl?.querySelector('.print-back')?.remove();
    const form = text(frontEl);
    ok('the front page says "แพทย์ยืนยันคำสั่ง"', /แพทย์ยืนยันคำสั่ง/.test(form), form.slice(0, 500));
    ok('…above the critical-value heading, which is unchanged', form.indexOf('แพทย์ยืนยันคำสั่ง') >= 0 && form.indexOf('แพทย์ยืนยันคำสั่ง') < form.indexOf('สั่งทั้งที่มีค่าวิกฤต: Osmolarity > peripheral limit'), form.slice(0, 500));
    ok('…with the reason', form.includes('เหตุผล: fixture — central line tomorrow'), form.slice(0, 500));
    const backEl = printForm()?.querySelector('.print-back');
    ok('the pharmacy sheet does not repeat it', !!backEl && !/สั่งทั้งที่มีค่าวิกฤต|แพทย์ยืนยันคำสั่ง/.test(text(backEl)), text(backEl).slice(0, 300));
  });

  // ═══════════════════════════ §6 Who saved it ═════════════════════════════
  await section('§6 the saver\'s name is saved with the order and printed at the top', async () => {
    const log = logger();
    mount({ patient: pt('SB-2000', 2000), onLog: log.onLog });
    baseOrder();
    await save();
    eq('calcInput.savedByLabel is the saver\'s "Name (email)"', log.entry && log.entry.calcInput.savedByLabel, 'Dr Test (doc@kcmh.test)');
    const top = text(container.querySelector('#print-form .print-saved-by'));
    ok('the back page names the saver, with time and revision', /Dr Test \(doc@kcmh\.test\)/.test(top) && /ฉบับที่/.test(top), top);
    // Blank since 2026-11-06: the doctor who checks the order writes and signs it (Pp; verify-tpn-meeting-0928 §8).
    ok('the front leaves "แพทย์" blank to sign by hand, with no saver\'s name',
      /^\.+$/.test(text(container.querySelector('#print-form .print-doctor')))
      && !/Dr Test/.test(text(container.querySelector('#print-form .print-sign'))), text(container.querySelector('#print-form .print-sign')));
    ok('the Save card names the saver too', /Dr Test \(doc@kcmh\.test\)/.test(text(container.querySelector('.saved-by'))), text(container.querySelector('.saved-by')));

    const row = (id, extra, ci) => ({ entryId: id, lastModified: '2026-09-22T03:00:00.000Z', ts: '2026-09-22', dol: 1, weight: 2000,
      ioInput: 150, ioOutput: 60, drainContent: 0, submittedBy: 'first@kcmh.test', ...extra,
      calcInput: { curWtG: 2000, fluidTargetPerKg: 120, otherIV_mL: 0, drug_mL: 0, ioInput: 150, ioOutput: 60, drainContent: 0,
        totalTPN_mL: 180, deadVol_mL: 0, dexPct: 10, aaPerKg: 2, lipidPerKg: 2, aaProduct: 'aminoven10',
        constantsVersion: D.CONSTANTS_VERSION, tpnWtG: 2000, ...ci } });
    const shownBy = () => text(container.querySelector('#print-form .print-saved-by'));
    mount({ patient: pt('SR-2000', 2000), onLog: logger().onLog,
      editEntry: row('e-a', { lastModifiedBy: 'a@kcmh.test' }, { savedByLabel: 'Dr A (a@kcmh.test)' }) });
    ok('reopened: prints the saved name', /Dr A \(a@kcmh\.test\)/.test(shownBy()), shownBy());
    mount({ patient: pt('SR-2000', 2000), onLog: logger().onLog,
      editEntry: row('e-b', { lastModifiedBy: 'b@kcmh.test' }, { savedByLabel: 'Dr A (a@kcmh.test)' }) });
    ok('a name for another email than the row\'s: the email only', /b@kcmh\.test/.test(shownBy()) && !/Dr A/.test(shownBy()), shownBy());
    mount({ patient: pt('SR-2000', 2000), onLog: logger().onLog,
      editEntry: row('e-c', { lastModifiedBy: 'c@kcmh.test' }, {}) });
    ok('a row saved before names were: the email, as before', /c@kcmh\.test/.test(shownBy()), shownBy());
    mount({ patient: pt('SR-2000', 2000), onLog: logger().onLog,
      editEntry: row('e-d', {}, { savedByLabel: 'Dr First (FIRST@kcmh.test)' }) });
    ok('no lastModifiedBy: checked against submittedBy, case-insensitively', /Dr First/.test(shownBy()), shownBy());
  });

  // ═══════════════════════════ §7 K⁺ in the bag ════════════════════════════
  // Since the TPN team's meeting of 2026-09-28 the bag's K⁺ is graded by route
  // (D.K_BAG_MEQ_PER_L): peripheral amber above 40 and critical above 60,
  // central amber above 60, critical above 120, not orderable above 200. The worksheet's single
  // 40 mEq/L stop is gone (verify-tpn-meeting-0928 §10 has the full grid).
  await section('§7 K⁺ concentration of the bag has its own tile, graded by route', async () => {
    const log = logger();
    mount({ patient: pt('KC-2000', 2000), onLog: log.onLog });
    baseOrder();
    setField('KCl', 2);   // 4 mEq in 180 mL = 22 mEq/L
    eq('KCl 2 mEq/kg in 180 mL: the tile reads 22', tileVal('K⁺ in bag'), '22 mEq/L');
    eq('…within range', tileStatus('K⁺ in bag'), 'ok');
    ok('…no concentration alert', !alertOf('K⁺ concentration too high') && !alertOf('K⁺ concentration high'), alertTitles());
    setField('Volume(mL/day)', 100); setField('KCl', 2.75);   // 5.5 mEq in 100 mL = 55 mEq/L
    eq('KCl 2.75 in 100 mL: 55 mEq/L', tileVal('K⁺ in bag'), '55 mEq/L');
    eq('…on a central line: within range', tileStatus('K⁺ in bag'), 'ok');
    ok('under the tile: the central thresholds', /central: amber > 60 · red > 120 · max 200 mEq\/L/.test(text(container.querySelector('.k-conc-ref'))), text(container.querySelector('.k-conc-ref')));
    click(button(/^Peripheral$/));
    eq('…on a peripheral line: amber', tileStatus('K⁺ in bag'), 'warn');
    ok('…and no amber line (removed 2026-12-18): the tile carries it', !alertOf('K⁺ concentration high'), alertTitles());
    // "· max 60" since 2026-10-08 (Praew: "เพดาน K⁺ สาย peripheral จะให้อยู่ที่ 60");
    // it was "max 200" from the review of PR #129. The red tier is not written
    // where it IS the maximum (peripheral, since the §15 change of 2026-10-11).
    ok('under the tile: the peripheral thresholds', /peripheral: amber > 40 · max 60 mEq\/L/.test(text(container.querySelector('.k-conc-ref'))), text(container.querySelector('.k-conc-ref')));
    setField('KCl', 3.5);   // 7 mEq in 100 mL = 70 mEq/L
    eq('KCl 3.5 in 100 mL on a peripheral line: 70 mEq/L, red', [tileVal('K⁺ in bag'), tileStatus('K⁺ in bag')], ['70 mEq/L', 'crit']);
    const m = alertOf('K⁺ above the maximum');
    ok('…above the peripheral maximum of 60: no reason can order it', !!m && m.level === 'crit' && /70 mEq\/L/.test(m.text) && /peripheral line may carry is 60 mEq\/L/.test(m.text) && !alertOf('K⁺ concentration too high'), m && m.text);
    // The critical tier, confirmed with a reason, is a central one now:
    // 13 mEq in 100 mL = 130 mEq/L, above central's red 120.
    click(button(/^Central$/));
    setField('KCl', 6.5);
    eq('KCl 6.5 in 100 mL on a central line: 130 mEq/L, critical', [tileVal('K⁺ in bag'), tileStatus('K⁺ in bag')], ['130 mEq/L', 'crit']);
    // KCl 6.5 is above the 5 mEq/kg/d dose limit too, so one line names both (Pp, 2026-12-18).
    const a = alertOf('K⁺ dose and bag concentration too high');
    ok('…the alert is critical, one line with the dose', !!a && a.level === 'crit', alertRows());
    ok('…it says 130 against 120 for a central line', !!a && /130 mEq\/L/.test(a.text) && /120 mEq\/L for a central line/.test(a.text), a && a.text);
    const shown = await save('fixture — hypokalaemia, fluid restricted');
    ok('Save stops on it', (shown || '').includes('K⁺ dose and bag concentration too high'), shown);
    eq('…and saves with a reason', log.calls, 1);
  });

  // ═══════════════════ §8 no trailing zero, no float noise ═════════════════
  // A decimal ending in 0 ("18.0", "1.40", "2.000") or a float tail ("3.0000000000000004").
  const TRAILING_ZERO = /(?<![\d.])\d+\.\d*0(?!\d)/g;
  const FLOAT_NOISE = /\d\.\d{5,}/g;
  const badNumbers = (s) => [...(s.match(TRAILING_ZERO) || []), ...(s.match(FLOAT_NOISE) || [])];
  // Text node by text node: adjacent elements' textContent runs together
  // ("6.2" + "0 mL" reads "6.20"), which would invent failures.
  const badNumbersIn = (el) => {
    const out = [], walker = document.createTreeWalker(el, window.NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const bad of badNumbers(node.nodeValue)) out.push(`${bad} in "${node.nodeValue.trim().slice(0, 60)}"`);
    }
    return out;
  };
  await section('§8 no number a person reads ends in .0 (Praew, 2026-09-22)', async () => {
    const log = logger();
    mount({ patient: pt('TZ-2000', 2000), onLog: log.onLog });
    // Chosen to produce round figures: 2 kg (2.000), TPN 180 (180.0), a 28 mL
    // lipid bag over 20 h (1.40 mL/hr), Ca gluconate 9.0 mg/mL on the form.
    baseOrder({ dead: 30 });
    lipidHours(20);
    setField('20% NaCl', 2); setField('Glycophos', 2); setField('KCl', 2); setField('MgSO₄', 4.861);
    setField('10% Ca gluconate', 60); setField('ZnSO₄', 0.2);
    selectFeed('BM_20'); setField('Volume(mL/feed)', 5); setField('Frequency', 8);
    await save();
    ok('fixture: the order printed', !!printForm());
    const screen = container.cloneNode(true);
    __printFormTicked(screen)?.remove();
    eq('calculator screen', badNumbersIn(screen), []);
    const form = printForm().cloneNode(true);
    form.lastElementChild?.remove();   // the provenance footer: version strings, not quantities
    eq('pharmacy order form', badNumbersIn(form), []);
    ok('the form prints the weight as 2, not 2.000', /Weight for calculation: 2 Kg/.test(printText()), printText().match(/Weight for calculation: \S+ Kg/));

    // The quick calc's copied text, from the same order: it is the one copy left.
    mount({ patient: { sessionId: null, name: null, initials: null, bw: 0, ga: 0, sex: '', currentBed: '', diagnosis: '', weights: [] }, scratch: true });
    setField('Current weight', 2000); setField('Target fluid', 120);
    setField('Volume(mL/day)', 180); setField('ปริมาตรคาสาย', 30);
    setField('Dextrose final', 10); setField('10% Amino acid', 2); setField('20% lipid', 2);
    lipidHours(20);
    setField('20% NaCl', 2); setField('Glycophos', 2); setField('KCl', 2); setField('MgSO₄', 4.861);
    setField('10% Ca gluconate', 60); setField('ZnSO₄', 0.2);
    selectFeed('BM_20'); setField('Volume(mL/feed)', 5); setField('Frequency', 8);
    const copy = await copyCalc();
    ok('fixture: the quick calc copied', copy.length > 200, copy.length);
    eq('quick calc copied text', copy.split('\n').flatMap(l => badNumbers(l).map(b => `${b} in "${l.trim().slice(0, 60)}"`)), []);

    // The daily log, fed the float noise the live Sheet holds.
    act(() => { root.unmount(); }); root = ReactDOM.createRoot(container);
    const P = pt('DL-1200', 1200);
    const rows = [{ entryId: 'e-real', ts: '2026-09-21', dol: 8, weight: 1200, route: 'TPN central', status: 'submitted',
      fluid: 120.00000000000001, gir: 6.199999999999999, pro: 2.9999999999999996, kcal: 60.80000000000001,
      na: 3.0000000000000004, k: 2, ca: 59.99999999999999, p: 40 }];
    act(() => { root.render(React.createElement(window.DailyLog, { patient: P, log: { [P.sessionId]: rows }, dol: 8,
      onAddToday() {}, onEditEntry() {}, onDeleteEntry() {} })); });
    const tr = container.querySelector('table.tbl tbody tr');
    ok('fixture: the daily log rendered the row', !!tr);
    eq('daily log row', badNumbersIn(tr), []);
    // DOL · Date · Weight · Energy · Fluid · Protein · GIR · Na / K · Ca / P
    // (no Day admit column, and the units sit in the header — Pp, 2026-10-01)
    const cell = (i) => text(tr?.querySelectorAll('td')[i]);
    eq('…protein 2.9999999999999996 reads 3', cell(5), '3');
    eq('…Na / K reads 3 / 2', cell(7), '3 / 2');
  });

  // ═══════════════════ §10 the printed order: two pages ════════════════════
  // Praew, 2026-09-22, looking at the printed form: "ช่องที่ถูกเลือกให้เป็นตัวหนา"
  // and "ค่าที่ขึ้น per kg มันไม่ตรงกับ Na เดี๋ยวจะสั่งผิด" — the per-kg and in-bag
  // cells stacked only the products ordered, so with no Na acetate Glycophos's
  // 1.5 mL sat on the Na acetate line and KCl's 2 mEq on K₂HPO₄'s. Then: "เอา
  // หน้าตาที่หมอสั่ง confirm เห็นเท่าเดิม · อะไรจะ alert ให้คุยให้เสร็จใน app ·
  // ส่วนของเภสัช … ปริ้นท์อีกหน้าด้านหลัง". So the front is the KCMH paper form,
  // one line per product, the ordered ones bold; the back is pharmacy's.
  await section('§10 front = the paper form, one line per product; back = pharmacy', async () => {
    const log = logger();
    mount({ patient: pt('PF-2000', 2000), onLog: log.onLog });
    baseOrder({ dead: 30 });
    lipidHours(20);
    setField('20% NaCl', 2); setField('Glycophos', 3); setField('KCl', 2); setField('MgSO₄', 4.861);
    setField('10% Ca gluconate', 60); setField('ZnSO₄', 0.15); setField('Vitamin D', 400);
    await save();
    const form = printForm();
    ok('fixture: the order printed', !!form);
    const back = form.querySelector('.print-back');
    ok('the form has a back page', !!back);
    eq('…which starts on a new sheet', back && back.style.pageBreakBefore, 'always');
    const frontEl = form.cloneNode(true);
    frontEl.querySelector('.print-back')?.remove();
    frontEl.lastElementChild?.remove();   // the provenance footer, which prints after the back
    const front = text(frontEl), backText = text(back);
    const rowOf = (root, label) => [...root.querySelectorAll('tr')].find(tr => text(tr.firstElementChild).includes(label)) || null;
    const cells = (root, label) => { const tr = rowOf(root, label); return tr ? [...tr.children].map(td => text(td)) : null; };
    const bold = (root, label) => { const td = rowOf(root, label)?.firstElementChild; return !!td && /^(700|bold)$/.test(window.getComputedStyle(td).fontWeight); };

    // The labels as Praew laid them out (2026-09-22): "NaCl, Na acetate โชว์แค่นี้
    // · Disodium … (Na = 2 mEq/mL, P = 31 mg/mL) เคาะลงมาบรรทัดล่าง · K₂HPO₄ …
    // เคาะลงมาบรรทัดล่าง · 3. MgSO₄ โชว์แค่นี้ · 4. Ca Gluconate โชว์แค่นี้".
    eq('NaCl: the name only', cells(frontEl, 'NaCl')?.[0], '☑ NaCl');
    eq('Na Acetate: the name only', cells(frontEl, 'Na Acetate')?.[0], '☐ Na Acetate');
    const secondLine = (label, rest) => {
      const td = rowOf(frontEl, label)?.firstElementChild;
      return !!td && new RegExp(`${label}\\s*<br[^>]*>\\s*(<[^>]+>)?\\s*${rest.replace(/[()]/g, '\\$&')}`).test(td.innerHTML);
    };
    ok('Disodium glycerophosphate: (Na = 2 mEq/mL, P = 31 mg/mL) on the next line', secondLine('Disodium glycerophosphate', '(Na = 2 mEq/mL, P = 31 mg/mL)'),
      rowOf(frontEl, 'Disodium glycerophosphate')?.firstElementChild?.innerHTML);
    ok('K₂HPO₄: (K 1 mEq/mL, P 15.5 mg/mL) on the next line', secondLine('K₂HPO₄', '(K 1 mEq/mL, P 15.5 mg/mL)'),
      rowOf(frontEl, 'K₂HPO₄')?.firstElementChild?.innerHTML);
    // Since 2026-12-01 the strength is back before the name, "10% MgSO₄", and off the mL (Pp:
    // "แมกนีเซียมเอา 10% ไปไว้หน้าแมกนีเซียมซัลเฟต ไม่ต้องเอา 10% อยู่ใต้ ml").
    eq('3. MgSO₄: the strength and the name', cells(frontEl, 'MgSO₄')?.[0], '3. Mg⁺⁺ ☑ 10% MgSO₄');
    eq('4. Ca Gluconate: the name only', cells(frontEl, 'Ca Gluconate')?.[0], '4. Ca⁺⁺ ☑ Ca Gluconate');
    // MgSO₄ is the 10% vial, the only one since 2026-10-27; with the strength
    // off the label it goes beside the mL instead. 1.149 mL printed 1.1 from
    // 2026-10-27 (one decimal; it printed 1.15); since 2026-11-16 the bag is
    // 220 mL, so 0.4 × 2 × 220/180 ÷ 0.812 = 1.204 mL, which prints 1.2.
    // Since 2026-12-01 the strength is on the label, so the mL stands alone.
    ok('…MgSO₄\'s in-bag mL, with no "(10%)" after it', /= 1\.2 mL$/.test((cells(frontEl, 'MgSO₄')?.[2] || '').trim()), cells(frontEl, 'MgSO₄'));

    // Every figure on its product's own line. Factor = 2 × 220/180 since
    // 2026-11-16 (180 + 30 = 210, up to the next 10 mL); it was 2 × 210/180.
    eq('NaCl: 2 mEq per kg · 4.9 mEq = 1.4 mL in the bag', cells(frontEl, 'NaCl')?.slice(1, 3), ['2 mEq', '4.9 mEq = 1.4 mL']);
    eq('Na Acetate, not ordered: its own line, blank', cells(frontEl, 'Na Acetate')?.slice(1, 3), ['—', '—']);
    const gly = cells(frontEl, 'Disodium glycerophosphate');
    ok('Glycophos: 1.5 mL per kg on its own line, with Na 3 mEq and P 46.5 mg', !!gly && /^1\.5 mL/.test(gly[1]) && /Na 3 mEq/.test(gly[1]) && /P 46\.5 mg/.test(gly[1]), gly);
    eq('…3.7 mL in the bag (1.5 × 2.444)', gly && gly[2], '3.7 mL');
    eq('Total Na: 5 mEq per kg', cells(frontEl, 'Total Na')?.[1], '5 mEq');
    eq('K₂HPO₄, not ordered: its own line, blank', cells(frontEl, 'K₂HPO₄')?.slice(1, 3), ['—', '—']);
    eq('KCl: 2 mEq per kg · 4.9 mEq = 2.4 mL in the bag', cells(frontEl, 'KCl')?.slice(1, 3), ['2 mEq', '4.9 mEq = 2.4 mL']);
    ok('ordered products are bold: NaCl, Glycophos, KCl, MgSO₄, Ca gluconate, Peditrace, ZnSO₄',
      ['NaCl', 'Disodium glycerophosphate', 'KCl', 'MgSO₄', 'Ca Gluconate', 'Peditrace', 'ZnSO₄'].every(l => bold(frontEl, l)),
      ['NaCl', 'Disodium glycerophosphate', 'KCl', 'MgSO₄', 'Ca Gluconate', 'Peditrace', 'ZnSO₄'].filter(l => !bold(frontEl, l)));
    ok('…and the ones not ordered are not: Na Acetate, K₂HPO₄, Addamel N', ['Na Acetate', 'K₂HPO₄', 'Addamel N'].every(l => rowOf(frontEl, l) && !bold(frontEl, l)));
    ok('the paper form\'s other choices are there, unticked', ['☐ 10% Amiparen', '☐ 8% Aminoleban', '☐ 7% Nephrosteril', '☐ 20% Intralipid', '☐ 20% Clinoleic', '☐ Addamel N', '8. Other'].every(s => front.includes(s)),
      ['☐ 10% Amiparen', '☐ 8% Aminoleban', '☐ 7% Nephrosteril', '☐ 20% Intralipid', '☐ 20% Clinoleic', '☐ Addamel N', '8. Other'].filter(s => !front.includes(s)));
    ok('the oral orders are under 8. Other', /8\. Other.*Vitamin D/.test(front), front.match(/8\. Other.{0,120}/));
    ok('"แพทย์" is a blank line to sign, as on the paper form (no name since 2026-11-06)', /^\.+$/.test(text(frontEl.querySelector('.print-doctor'))), text(frontEl.querySelector('.print-doctor')));
    // The lipid pump rate moved to the front on 2026-10-28 (the back no longer prints).
    ok('the front carries no pharmacy working and no alert text',
      !/Factor:|WFI|Components|สั่งทั้งที่มีค่าวิกฤต|เปลี่ยนแปลงจากคำสั่ง|DELIVERED/.test(front), front.match(/Factor:|WFI|Components|สั่งทั้งที่มีค่าวิกฤต|เปลี่ยนแปลงจากคำสั่ง|DELIVERED/g));
    ok('…and carries the lipid pump rate', /Lipid pump rate/.test(front) && !/Lipid pump rate/.test(backText));
    // Praew: "factor ตรงนี้ ไม่ต้องโชว์ · สูตรตรงนี้ก็ไม่ต้องโชว์" — the vitamins'
    // "× Factor → delivers" notes and the osmolarity formula leave the front.
    ok('no "× Factor → delivers" note on the front', !/× Factor → delivers/.test(front), front.match(/.{30}× Factor → delivers.{20}/));
    ok('no osmolarity formula on the front', !/Osm\. \(mOsm\/L\)|%dextrose/.test(front), front.match(/Osm\..{60}/));
    // The note moved to pharmacy's recipe: 2.4 mL in the bag × 180/220 = 1.96 mL
    // (2.3 × 180/210 = 1.97 before 2026-11-16).
    const backRow = (label) => [...back.querySelectorAll('tr')].find(tr => text(tr.firstElementChild) === label) || null;
    ok('the back\'s Soluvit N line says what it delivers', /× Factor → delivers 1\.96 mL \(KCMH sheet G43/.test(text(backRow('Soluvit N'))), text(backRow('Soluvit N')));
    ok('…and so does Peditrace\'s', /× Factor → delivers 1\.96 mL \(KCMH sheet G45/.test(text(backRow('Peditrace'))), text(backRow('Peditrace')));

    // "→", not "=", since 2026-11-16: the WFI is whole mL.
    ok('the back has the Factor and the bag make-up', /Factor:/.test(backText) && /Components [\d.]+ mL \+ WFI [\d.]+ mL → 220 mL prepared/.test(backText), backText.slice(0, 300));
    ok('…the K⁺ concentration of the bag', /K⁺ in bag 22 mEq\/L/.test(backText), backText.match(/K⁺ in bag.{0,30}/));
    ok('…who saved it, when, and the revision', /บันทึกโดย Dr Test \(doc@kcmh\.test\)/.test(text(back.querySelector('.print-saved-by'))), text(back.querySelector('.print-saved-by')));
    ok('…and names the infant, in case the sheets part', backText.includes('PF-2000'), backText.slice(0, 200));
  });

  // ═══════════════════ §11 the weight: grams in, 2 decimals out ═══════════
  // Praew, 2026-09-22: "น้ำหนักที่เอามาคิดใช้ น้ำหนักกรัมที่ได้ แต่คิดออกมาแล้วให้ทำเป็น
  // ทศนิยม 2 ตำแหน่ง" — every dose is computed from the exact grams; the kg
  // weight is shown to 2 decimals. A typed dose prints exactly as typed.
  await section('§11 1234 g: computed as 1.234 kg, shown as 1.23 kg', async () => {
    mount({ patient: pt('WT-1234', 1234), onLog: logger().onLog });
    setField('Current weight', 1234); fillRequired(120);
    setField('Volume(mL/day)', 150); setField('ปริมาตรคาสาย', 0);
    setField('Dextrose final', 10); setField('10% Amino acid', 2); setField('20% lipid', 2);
    setField('ZnSO₄', 0.125);
    await save();
    const t = printText();
    ok('the form shows the weight as 1.23 Kg', /Weight for calculation: 1\.23 Kg/.test(t), t.match(/Weight for calculation: \S+ Kg/));
    // No dead space, so the Factor is the weight itself: 1.234 proves the grams.
    ok('…while the Factor is computed from 1234 g: 1.234', /Factor:1\.234 = weight/.test(t), t.match(/Factor:[^(]{0,40}/));
    ok('…and says the weight to 2 decimals where it names it', !/1\.234 kg/.test(t), t.match(/[\d.]+ kg ×/g));
    ok('a typed ZnSO₄ 0.125 prints as typed, unrounded', /0\.125 mg Zn\/kg/.test(t), t.match(/[\d.—]+ mg Zn\/kg/));
    ok('…and the screen never names 1.234 kg (it has no Factor box since 2026-11-06)', !/1\.234 kg/.test(text(container)), text(container).match(/= [\d.]+ kg/g));
  });

  // ═══════════════════ the shared display helper ═══════════════════════════
  await section('§9 D.displayNum — the one rounding every display goes through', async () => {
    const cases = [
      [18, 1, '18'], [18.04, 1, '18'], [1.4, 2, '1.4'], [2, 3, '2'], [0.125, 3, '0.125'],
      [60.80000000000001, 2, '60.8'], [78.48387096774194, 2, '78.48'], [2.8581644815256255, 2, '2.86'],
      [2.9999999999999996, 2, '3'], [0.05, 1, '0.1'], [-0.04, 1, '0'], [-2.25, 1, '-2.3'], [2.25, 1, '2.3'],
      ['3.50', 1, '3.5'], [null, 1, '—'], [undefined, 1, '—'], ['', 1, '—'], [NaN, 1, '—'], [Infinity, 1, '—'],
    ];
    for (const [v, d, want] of cases) eq(`displayNum(${JSON.stringify(v)}, ${d})`, D.displayNum(v, d), want);
  });

  act(() => { root.unmount(); });
  console.log(`\nTPN TEAM 2026-09-22: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})();
