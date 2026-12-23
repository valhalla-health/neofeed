// Safety regressions found in the 2026-08-27 clinician/nurse/TPN review.
//
// These checks deliberately stay source-level and dependency-free. The
// calculation engine already has mounted-component/worksheet harnesses; the
// defects here are workflow guardrails that can disappear through a one-line
// UI change even while every arithmetic assertion remains green.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const calc = read('calculator.jsx');
const app = read('app.jsx');
const data = read('data.js');
const html = read('index.html');
const htmlTwin = read('NeoFeed.html');

let pass = 0, fail = 0;
function ok(name, condition) {
  const yes = !!condition;
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${name}`);
  yes ? pass++ : fail++;
}

console.log('\n── electrolyte input cannot encode a negative dose ──');
const salt = calc.slice(calc.indexOf('function SaltRow'), calc.indexOf('function Calculator'));
ok('SaltRow strips every character except digits and one decimal point',
  /replace\(\/\[\^0-9\.\]\/g,\s*["']\s*["']\)/.test(salt));
ok('SaltRow does not allow a minus sign', !/0-9\.\\-/.test(salt));

console.log('\n── critical alerts remain visible ──');
ok('alerts are ordered by clinical severity', /function sortClinicalAlerts\(/.test(calc));
ok('the alert panel does not truncate to four items', !/alerts\.slice\(0,\s*4\)/.test(calc));
// The Ca–phosphate compatibility caution went on 2026-12-18 (Pp: an amber line that asks nothing is removed).
ok('the Ca–phosphate compatibility caution is gone (2026-12-18)',
  !/calcium.phosphate compatibility not calculated/i.test(calc));

console.log('\n── a back-fill never starts from a future order ──');
ok('app owns a previous-entry selector', /function previousLogEntry\(/.test(app));
ok('CalculatorView selects its baseline relative to the target date',
  /previousLogEntry\(log\[activeId\]\s*\|\|\s*\[\],\s*lockDate\)/.test(app));
// The optional `&& !centerPoint` below (and on PrintOrderForm) is the Center
// Point entry: it only narrows these guards, never widens them.
ok('a dated back-fill does not restore an unrelated local draft',
  /if\s*\(!logDate(?:\s*&&\s*!centerPoint)?\)\s*\{\s*try\s*\{\s*const raw = localStorage\.getItem/.test(calc));

console.log('\n── printed treatment date and product guidance ──');
// A new order's date is frozen when the form opens (2026-09-17 review, UP-C11)
// rather than read as "today" at print time; verify-review-0917-calc.cjs
// drives that across midnight.
ok('PrintOrderForm receives the clinical order date',
  /orderDate=\{editEntry\?\.ts\s*\|\|\s*logDate\s*\|\|\s*newOrderDate\}/.test(calc) &&
  /const \[newOrderDate, setNewOrderDate\] = useState\(\(\) => D\.todayLocal\(\)\)/.test(calc));
ok('the form labels a formatted order date, not always today',
  /const orderDateLabel\s*=/.test(calc) && /วันที่ให้ TPN:[^\n]*orderDateLabel/.test(calc));
// Copy is the quick calc's alone (Pp, 2026-10-28): a patient's order leaves
// only as the printed form, so there is no copy gate left to keep. The quick
// calc (2026-09-21, `scratch`) writes nothing anywhere, so there is no entry id
// a copy could be misattributed to. verify-quick-calc.cjs pins the
// compensating controls — the copied text names itself as not an order, and
// the mode cannot print.
const clipAt = calc.indexOf('navigator.clipboard');
const copyBtnAt = calc.lastIndexOf('<button', clipAt);
ok('print requires a successfully saved entry; Copy renders only in the quick calc',
  /if\s*\(!savedEntryId\)[\s\S]{0,180}ก่อนพิมพ์/.test(calc) &&
  clipAt > 0 && calc.indexOf('navigator.clipboard', clipAt + 1) < 0 &&
  /\{scratch\s*&&\s*$/.test(calc.slice(Math.max(0, copyBtnAt - 40), copyBtnAt)) &&
  !/Copy Order to Clipboard|ก่อนคัดลอก/.test(calc));
// Tightened 2026-09-11 (review F2): saved is not enough — the form must still
// MATCH what was saved. verify-review-0911.cjs drives this in jsdom.
// 2026-11-02: `printable` is `orderSettled && (the No TPN sheet term)`, and
// orderSettled is the saved-and-unchanged part, so the pin follows the rename.
ok('the print form renders only while the form matches the saved row',
  /const orderSettled\s*=\s*!!savedEntryId\s*&&\s*!dirty/.test(calc) &&
  /const printable\s*=\s*orderSettled\b/.test(calc) &&
  /\{printReady(?:\s*&&\s*!centerPoint)?(?:\s*&&\s*!scratch)?\s*&&\s*<PrintOrderForm/.test(calc) &&
  // 2026-11-12: Print also waits for a tick per red alert (printReady = printable + the ticks).
  /const printReady\s*=\s*printable\s*&&\s*unackedRed\.length === 0/.test(calc) &&
  /if\s*\(!printReady\)[\s\S]{0,160}ก่อนพิมพ์/.test(calc));
ok('Peditrace guidance is 1 mL/kg/day (maximum 15 mL)',
  /Peditrace[^\n]*1 mL\/kg\/day[^\n]*max(?:imum)? 15 mL/i.test(data) &&
  !/Peditrace[^\n]*1[–-]2 mL\/kg\/day/i.test(data + '\n' + app));
// R8 (2026-12-23): the cap is a daily one, and both places a clinician reads it say so,
// as the Soluvit row above it on the order already does.
ok('the printed order gives the Peditrace cap per day',
  /Peditrace \{S\.peditrace\.mlPerKg\} mL\/kg\/day \(max \{S\.peditrace\.maxMl\} mL\/day\)/.test(calc));
ok('the Step 5 hint gives the Peditrace cap per day',
  /\$\{S\.peditrace\.mlPerKg\} mL\/kg\/day \(max \$\{S\.peditrace\.maxMl\} mL\/day\)/.test(calc));
ok('no Peditrace cap is left without its period',
  !/S\.peditrace\.maxMl\}? mL\)/.test(calc));

console.log('\n── deploy-shell consistency ──');
ok('the two hand-synced HTML shells remain byte-identical', html === htmlTwin);

console.log('\n── failed measurement writes do not remain on screen ──');
ok('an unsuccessful updateWeights request rolls the optimistic value back',
  /action:\s*["']updateWeights["'][\s\S]{0,500}p\.weights\s*===\s*weights[\s\S]{0,180}previousWeights/.test(app));

console.log(`\nSAFETY REVIEW: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
