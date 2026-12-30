// verify-scenario-tally-1230.cjs — a scenario's lines all arrive, and one that does not finish still fails.
//
// review-0917-boot.cjs runs each scenario in a child process and reads its tally from the
// child's stdout, a pipe. Until 2026-12-30 the child called process.exit straight after
// console.log: when the reader was late, the pipe filled after about 170 lines and the rest,
// tally included, was dropped, so a scenario that had passed read as "did not finish (exit 0)"
// (verify-en-db-sources.cjs, 1 run in 4). Here the reader is late on purpose, so the old
// boot fails every time. No npm dependencies. Sources pass only (tools/checks.json): it
// mounts no .jsx. On Windows a pipe write waits, so §1 and §4 pass there on the old boot too.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const BOOT = path.join(__dirname, 'review-0917-boot.cjs');
const LOADER = path.join(__dirname, 'compiled-loader.cjs');
const LATE_MS = 1500;   // how long this process reads nothing
let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const good = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${good ? 'PASS' : 'FAIL'}  ${name.padEnd(74)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  good ? pass++ : fail++;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'neofeed-tally-'));
const file = (name, body) => { const f = path.join(tmp, name); fs.writeFileSync(f, body); return f; };
const harness = (name, scenarios) => file(name, `require(${JSON.stringify(BOOT)}).runScenarios(__filename, 'T', {${scenarios}});`);

const CHATTY = `async chatty(A) { for (let i = 0; i < 600; i++) A.ok('line ' + i, true); }`;
const chatty = harness('chatty.cjs', CHATTY);
const red = harness('red.cjs', `async red(A) { for (let i = 0; i < 600; i++) A.ok('line ' + i, i !== 599); }`);
const early = harness('early.cjs', `
  async good(A) { A.ok('good', true); },
  async exits(A) { A.ok('before the exit', true); process.exit(0); },
  async stalls(A) { A.ok('before the stall', true); await new Promise(() => {}); },
  async throws(A) { A.ok('before the throw', true); throw new Error('planted'); }`);
// The pipe is full when the process exits, so the loader's own line has no room.
const full = file('full.cjs', `
  process.stdout;
  try { for (let i = 0; i < 4000; i++) require('fs').writeSync(1, 'x'.repeat(200) + '\\n'); } catch (e) { if (e.code !== 'EAGAIN') throw e; }
  process.exit(0);`);

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env: { ...process.env, NODE_OPTIONS: '' } });
    let out = '', err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.stdout.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out, err, lines: out.split('\n') }));
  });
}
const count = (r, re) => r.lines.filter((l) => re.test(l)).length;
const tally = (r) => r.lines.filter((l) => l.startsWith('__TALLY__ ')).map((l) => JSON.parse(l.slice(10)));

(async () => {
  const runs = [
    run([chatty, 'chatty']), run([red, 'red']), run([chatty, 'nope']), run([chatty]), run([early]),
    run(['--require', LOADER, full]),
  ];
  // The late reader: this whole process stands still, so no pipe is read while the children write.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, LATE_MS);
  const [child, childRed, unknown, parent, parentEarly, loader] = await Promise.all(runs);

  console.log('── §1 one scenario, read late ──');
  eq('1.1 every one of 600 lines arrives', count(child, /^ {2}PASS {2}line /), 600);
  eq('1.2 so does the tally, and the exit code is 0', [tally(child), child.code], [[{ pass: 600, fail: 0 }], 0]);
  eq('1.3 a scenario whose last check fails: tally and exit 1', [tally(childRed), childRed.code], [[{ pass: 599, fail: 1 }], 1]);
  eq('1.4 an unknown scenario: named on stderr, exit 2, no tally', [unknown.err.trim(), unknown.code, tally(unknown)], ['unknown scenario nope', 2, []]);

  console.log('── §2 the whole harness, read late ──');
  eq('2.1 every line and the summary arrive', [count(parent, /^ {2}PASS {2}line /), count(parent, /^T: ALL PASS \(600 passed, 0 failed\)$/), parent.code], [600, 1, 0]);

  console.log('── §3 a scenario that does not finish still fails ──');
  eq('3.1 process.exit(0) before the end', count(parentEarly, /FAIL {2}scenario "exits" did not finish \(exit 0\)/), 1);
  eq('3.2 a wait that never ends, with nothing left to run', count(parentEarly, /FAIL {2}scenario "stalls" did not finish/), 1);
  eq('3.3 a throw', count(parentEarly, /FAIL {2}scenario threw: Error: planted/), 1);
  eq('3.4 the harness is red, and counts the two that reported', [count(parentEarly, /^T: 3 FAILED \(2 passed, 3 failed\)$/), parentEarly.code], [1, 1]);

  console.log('── §4 the compiled loader\'s exit line, on a full pipe ──');
  eq('4.1 the line arrives and nothing is thrown', [count(loader, /\[compiled-loader\] no module transformed/), loader.err, loader.code], [1, '', 0]);

  fs.rmSync(tmp, { recursive: true, force: true });
  const line = fail ? `SCENARIO TALLY: ${fail} FAILED (${pass} passed)` : `SCENARIO TALLY: ALL ${pass} PASSED`;
  process.stdout.write(line + '\n', () => process.exit(fail ? 1 : 0));
})().catch((e) => { console.error(e); process.exit(1); });
