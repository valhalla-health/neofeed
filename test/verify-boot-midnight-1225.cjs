// review-0917-boot.cjs must not let a run cross Bangkok midnight (2026-12-25).
//
// The boot fixes TODAY, and every fixture dated from it, when the file loads. The app
// under test reads the live clock. A run that started just before 00:00 ICT therefore
// had fixtures dated yesterday, and eleven harnesses on the boot went red with no fault
// in the app. This is the same trap that turned release #120's post-merge run red
// (CHANGELOG.md 2026-09-25 (1)).
//
// Each case loads the real boot in a child process whose clock starts at a chosen
// Bangkok time and then runs in real time. No npm dependencies. Sources pass only
// (tools/checks.json): it mounts no .jsx.
const { spawnSync } = require('child_process');
const path = require('path');

const BOOT = path.join(__dirname, 'review-0917-boot.cjs');
let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const good = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${good ? 'PASS' : 'FAIL'}  ${name.padEnd(66)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  good ? pass++ : fail++;
};

// The boot's TODAY, and the Bangkok day the clock shows 1.5 s later.
function load(startIct) {
  const child = `
    const Real = Date, shift = Real.parse(${JSON.stringify(startIct + '+07:00')}) - Real.now();
    global.Date = class extends Real {
      constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); }
      static now() { return Real.now() + shift; }
    };
    const { TODAY } = require(${JSON.stringify(BOOT)});
    setTimeout(() => {
      const live = new Real(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      process.stdout.write(JSON.stringify([TODAY, live]));
      process.exit(0);
    }, 1500);`;
  const r = spawnSync(process.execPath, ['-e', child], { encoding: 'utf8', timeout: 30000 });
  if (r.status !== 0) return `child failed: ${(r.stderr || '').slice(0, 300)}`;
  return JSON.parse(r.stdout);
}

console.log('── the boot and midnight in Bangkok ──');
// Fri 25 Dec 2026, Sun 27 Dec, Mon 28 Dec (the growth day), Tue 29 Dec. If data.js
// GROWTH_WEEKDAY moves, cases 3 and 4 need new dates.
eq('1 midday: the day is left alone', load('2026-12-25T12:00:00'), ['2026-12-25', '2026-12-25']);
eq('2 1 s before midnight: TODAY is still today after it', load('2026-12-25T23:59:59'), ['2026-12-26', '2026-12-26']);
eq('3 the same before the growth day: it lands on the day after it', load('2026-12-27T23:59:59'), ['2026-12-29', '2026-12-29']);
eq('4 the growth day itself, late: never back into it', load('2026-12-28T23:59:59'), ['2026-12-29', '2026-12-29']);
eq('5 4 minutes before midnight: a 3-minute scenario could cross it', load('2026-12-25T23:56:00'), ['2026-12-26', '2026-12-26']);

console.log(fail ? `BOOT MIDNIGHT: ${fail} FAILED (${pass} passed)` : `BOOT MIDNIGHT: ALL ${pass} PASSED`);
process.exit(fail ? 1 : 0);
