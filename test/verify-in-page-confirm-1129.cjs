// verify-in-page-confirm-1129.cjs — a yes/no question a phone cannot swallow
// (Pp, 2026-11-29: "ลองแก้ไข เรื่องแนวนี้ทั้งหมด ให้แก้ในมือถือได้เลย").
//
// iPhone Safari and Chrome drop a tap's permission after an await, and LINE's
// browser and other in-app webviews often show no dialog at all: window.confirm
// answers false at once, unseen, and window.alert shows nothing. #314 and #316
// fixed the steps of a TPN order. This pins NEOFEED_ASK (icons.jsx), which every
// other confirm and alert now goes through: delete an order, delete an I/O row,
// delete a session (and its second yes, asked after the server answers), Expired,
// deleting a Previous bed, Back on a form, a taken bed, and the quick calc's Copy.
//
//   1  a "yes" from the browser runs at once, in the same tick, and shows nothing
//   2  an instant "no" (a phone that showed nothing) asks again on the page
//   3  the page dialog: ยืนยัน runs yes; ยกเลิก, a tap outside and Escape run no
//   4  a "no" that took as long as a person runs no, with no page dialog
//   5  a confirm that throws asks on the page; a second question while one is open is answered "no"
//   5b a session that ends closes an open question as "no" (dismissAll)
//   6  tell(): an alert that showed nothing becomes a page notice with ตกลง
//   7  the page dialog is the top .modal-backdrop, so Back closes it as "no"
//   8  Expired asks through it: an instant "no" leads to the page, and its yes saves
//   9  the sources: no window.confirm or window.alert left outside the two #316 handled
//
// Fails on b1346b8 (main before this change): NEOFEED_ASK does not exist.
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(74)}${cond ? '' : '  ' + JSON.stringify(detail ?? '').slice(0, 300)}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

const dom = new JSDOM('<!doctype html><html><body><div id="probe"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
  Event: window.Event, CustomEvent: window.CustomEvent, MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
window.alert = () => {};
window.confirm = () => true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
global.ReactDOM = ReactDOM; window.ReactDOM = ReactDOM;

const load = (f) => vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: f, configFile: false, babelrc: false,
}).code);
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
['icons.jsx', 'registry.jsx'].forEach(load);
const D = window.NEOFEED_DATA;
const ASK = window.NEOFEED_ASK;

// How each kind of browser answers.
const shows = (answer) => () => { const end = Date.now() + 80; while (Date.now() < end) {} return answer; };
const showsNothing = () => false;
const dialog = () => document.querySelector('.ask-backdrop');
const dialogText = () => dialog()?.querySelector('.modal-body')?.textContent || '';
const btn = (label) => [...(dialog()?.querySelectorAll('button') || [])].find(b => b.textContent === label);
const tap = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const run = (message) => {
  const got = { yes: 0, no: 0 };
  ASK.askThen(message, () => got.yes++, () => got.no++);
  return got;
};

(async () => {
  await section('1  a "yes" from the browser runs at once and shows nothing', () => {
    ok('NEOFEED_ASK exists with askThen and tell', !!ASK && typeof ASK.askThen === 'function' && typeof ASK.tell === 'function');
    window.confirm = () => true;
    const got = run('ลบ?');
    ok('yes ran in the same tick', got.yes === 1 && got.no === 0, got);
    ok('…and no page dialog', !dialog());
  });

  await section('2  an instant "no" asks again on the page', () => {
    window.confirm = showsNothing;
    const got = run('ลบบันทึก DOL 5 ใช่หรือไม่?\nการลบนี้ไม่สามารถย้อนกลับได้');
    ok('nothing ran yet', got.yes === 0 && got.no === 0, got);
    ok('a page dialog is open with the same words', !!dialog() && dialogText().includes('ลบบันทึก DOL 5') && dialogText().includes('ไม่สามารถย้อนกลับได้'), dialogText());
    ok('…its line break kept (pre-line)', dialog().querySelector('.modal-body').style.whiteSpace === 'pre-line');
    ok('…it is a .modal-backdrop above other dialogs', dialog().classList.contains('modal-backdrop') && Number(dialog().style.zIndex) > 60);
    ok('…with ยืนยัน and ยกเลิก', !!btn('ยืนยัน') && !!btn('ยกเลิก'));
    tap(btn('ยืนยัน'));
    ok('ยืนยัน runs yes once', got.yes === 1 && got.no === 0, got);
    ok('…and closes the dialog', !dialog());
  });

  await section('3  ยกเลิก, a tap outside and Escape all run no', () => {
    window.confirm = showsNothing;
    let got = run('A');
    tap(btn('ยกเลิก'));
    ok('ยกเลิก runs no and closes', got.no === 1 && got.yes === 0 && !dialog(), got);
    got = run('B');
    tap(dialog().querySelector('.modal-box'));
    ok('a tap inside the box does nothing', got.no === 0 && got.yes === 0 && !!dialog(), got);
    tap(dialog());
    ok('a tap outside runs no and closes', got.no === 1 && got.yes === 0 && !dialog(), got);
    got = run('C');
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok('Escape runs no and closes', got.no === 1 && got.yes === 0 && !dialog(), got);
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok('…and its key listener is gone (no second no)', got.no === 1, got);
  });

  await section('4  a "no" a person gave runs no, with no page dialog', () => {
    window.confirm = shows(false);
    const got = run('D');
    ok('no ran', got.no === 1 && got.yes === 0, got);
    ok('…and nothing on the page', !dialog());
    window.confirm = shows(true);
    const got2 = run('E');
    ok('a slow yes runs yes', got2.yes === 1 && !dialog(), got2);
  });

  await section('5  a confirm that throws, and a second question while one is open', () => {
    window.confirm = () => { throw new Error('dialogs blocked'); };
    const got = run('F');
    ok('a throwing confirm asks on the page', !!dialog() && got.yes === 0 && got.no === 0, got);
    window.confirm = showsNothing;
    const got2 = run('G');
    ok('a second question while one is open opens nothing more', document.querySelectorAll('.ask-backdrop').length === 1 && dialogText() === 'F', dialogText());
    ok('…and is answered "no" at once, so its caller settles (Vera 🟡)', got2.no === 1 && got2.yes === 0, got2);
    tap(btn('ยืนยัน'));
    ok('the first answer goes to the first question only', got.yes === 1 && got2.yes === 0 && got2.no === 1, { got, got2 });
    window.confirm = undefined;
    const got3 = run('H');
    ok('no confirm at all (a webview) asks on the page', !!dialog());
    tap(btn('ยกเลิก'));
    ok('…and its ยกเลิก runs no', got3.no === 1);
  });

  await section('5b  a session that ends closes an open question as "no" (Vera 🟠)', () => {
    window.confirm = showsNothing;
    const got = run('ยืนยันบันทึก AA (เตียง NICU 1) เป็น Expired');
    ok('the question is open', !!dialog());
    ASK.dismissAll();
    ok('dismissAll leaves no page question', !document.querySelector('.ask-backdrop'));
    ok('…its no ran once and its yes never', got.no === 1 && got.yes === 0, got);
    ASK.dismissAll();
    ok('…a second dismissAll does nothing more', got.no === 1, got);
    const got2 = run('J');
    ok('a new question opens after it', !!dialog());
    tap(btn('ยกเลิก'));
    ok('…and answers as usual', got2.no === 1 && !dialog(), got2);
    const src = fs.readFileSync(DIR + 'app.jsx', 'utf8');
    ok('endSession calls dismissAll before anything else is torn down',
      /if \(endedRef\.current\) return;\s*endedRef\.current = true;[\s\S]{0,300}window\.NEOFEED_ASK\.dismissAll\(\);\s*const tok = userRef/.test(src));
  });

  await section('6  tell(): an alert that showed nothing becomes a page notice', () => {
    window.alert = () => {};
    ASK.tell('เตียง NICU 3 มีผู้ป่วยอยู่แล้ว');
    ok('a notice with the words is on the page', !!dialog() && dialogText().includes('NICU 3'));
    ok('…with ตกลง only', !!btn('ตกลง') && !btn('ยกเลิก'));
    tap(btn('ตกลง'));
    ok('ตกลง closes it', !dialog());
    window.alert = shows(undefined);
    ASK.tell('X');
    ok('an alert a person read leaves nothing on the page', !dialog());
  });

  await section('7  Back closes the page dialog as "no" (app.jsx goBack reads the top backdrop)', () => {
    window.confirm = showsNothing;
    const got = run('I');
    const backs = document.querySelectorAll('.picker-backdrop, .modal-backdrop');
    ok('the page dialog is the last backdrop', backs[backs.length - 1] === dialog());
    tap(backs[backs.length - 1]);
    ok('a click on it, as goBack sends, runs no', got.no === 1 && !dialog(), got);
    const src = fs.readFileSync(DIR + 'app.jsx', 'utf8');
    ok('goBack asks through NEOFEED_ASK', /data-back-confirm"\);\s*\n\s*const close = [^\n]+\n\s*if \(page\) window\.NEOFEED_ASK\.askThen\(/.test(src));
  });

  await section('8  Expired and a deleted Previous bed save only from the yes', () => {
    // The Status dialog and Edit session are not on window, so their save is read.
    // registry-chip-taps-1028 and bed-park drive both dialogs with a browser that answers yes.
    const src = fs.readFileSync(DIR + 'registry.jsx', 'utf8');
    ok('confirmStatusChange takes a continuation and asks through NEOFEED_ASK',
      /function confirmStatusChange\(patient, status, go\)[\s\S]{0,400}window\.NEOFEED_ASK\.askThen\([^;]*, go\);/.test(src));
    ok('the Status dialog saves only from that continuation',
      /confirmStatusChange\(patient, status, \(\) => submit\(\{ \.\.\.patient, \.\.\.D_R\.statusChange\(patient, status, today\) \}, mergeBase\)\);/.test(src));
    ok('Edit session saves only from it, and a deleted Previous bed asks before saveEdit',
      /const save = \(\) => confirmStatusChange\(patient, status, \(\) => \{[\s\S]{0,900}window\.NEOFEED_ASK\.askThen\([\s\S]{0,400}\(\) => saveEdit\(keptHops, hopsDeleted\)\);/.test(src));
  });

  await section('9  the sources: no browser dialog left outside the two #316 handles', () => {
    const count = (f, re) => (fs.readFileSync(DIR + f, 'utf8').match(re) || []).length;
    const confirmRe = /window\.confirm\(/g, alertRe = /window\.alert\(/g;
    ok('registry.jsx: no window.confirm or window.alert', count('registry.jsx', confirmRe) === 0 && count('registry.jsx', alertRe) === 0);
    ok('log.jsx: none', count('log.jsx', confirmRe) === 0 && count('log.jsx', alertRe) === 0);
    ok('calculator.jsx: only the auto-print red-alert ask (#316: a false brings up the tick boxes)',
      count('calculator.jsx', confirmRe) === 1 && count('calculator.jsx', alertRe) === 0
      && /const yes = window\.confirm\(`\$\{patient\?\.currentBed/.test(fs.readFileSync(DIR + 'calculator.jsx', 'utf8')));
    ok('app.jsx: only the look-alike infant ask (#316: a false shows the in-form button)',
      count('app.jsx', confirmRe) === 1 && count('app.jsx', alertRe) === 0
      && /const askNewInfant = [^\n]*\n\s*&& window\.confirm\(/.test(fs.readFileSync(DIR + 'app.jsx', 'utf8')));
    ok('icons.jsx holds the one native confirm and alert behind NEOFEED_ASK',
      count('icons.jsx', confirmRe) === 1 && count('icons.jsx', alertRe) === 1);
  });

  console.log(`\nIN-PAGE CONFIRM 2026-11-29: ${fail ? `${fail} FAILED` : 'ALL PASS'} (${pass} passed, ${fail} failed)`);
  process.exit(fail ? 1 : 0);
})();
