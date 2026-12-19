// verify-babel-cache.cjs — the sources pass's Babel cache returns exactly what
// Babel returns (2026-12-18).
//
// test/babel-cache.cjs keeps each preset-react transform on disk so the ~250
// processes of a sources run stop re-running Babel on the same six files. A
// cache that served stale or wrong code would test something that is not the
// sources, so this harness holds it to Babel's own output, byte for byte.
//
//   #1  every .jsx file: cold, warm and uncached give the same code; warm is all hits
//   #2  a patched copy or a slice gets its own key and a fresh transform
//   #3  any other option shape goes straight to Babel and writes nothing
//   #4  a damaged entry is not served; Babel runs and the entry is rewritten
//   #5  the key covers the installed Babel packages' versions and npm's record of them
//   #6  only the sources pass loads it; the compiled pass keeps its own loader
//   #7  on GitHub it does nothing unless a cache folder is named
//
// Needs @babel/core and @babel/preset-react (test/README.md). Source files only.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const DIR = path.join(__dirname, '..');
const PRELOAD = path.join(__dirname, 'babel-cache.cjs');
const JSX = ['icons.jsx', 'calculator.jsx', 'fenton.jsx', 'registry.jsx', 'log.jsx', 'app.jsx', 'tpn-room.jsx'];
let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name}${cond ? '' : '\n         ' + JSON.stringify(detail ?? '').slice(0, 900)}`);
  cond ? pass++ : fail++;
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-babel-cache-test-'));
const jobsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-babel-cache-jobs-'));
process.on('exit', () => { for (const d of [cacheDir, jobsDir]) fs.rmSync(d, { recursive: true, force: true }); });
// The jobs carry whole .jsx files, so they go in a file: Linux refuses to start a
// process with one environment variable over 128 KB (E2BIG), and CI runs Linux.
let jobsN = 0;
function jobsFile(jobs) {
  const f = path.join(jobsDir, `jobs-${++jobsN}.json`);
  fs.writeFileSync(f, JSON.stringify(jobs));
  return f;
}
const failed = (r) => r.error ? String(r.error) : (r.stdout || '') + (r.stderr || '');

// One child per run, as harnesses are: `jobs` is a list of [file, code, opts-kind].
// It prints the SHA-256 of each result's code and the cache's tallies.
const CHILD = `
const babel = require('@babel/core');
const jobs = JSON.parse(require('fs').readFileSync(process.env.JOBS_FILE, 'utf8'));
const kinds = {
  standard: (f) => ({ presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: f, configFile: false, babelrc: false }),
  byName: (f) => ({ presets: ['@babel/preset-react'], filename: f, configFile: false, babelrc: false }),
  automatic: (f) => ({ presets: [[require('@babel/preset-react'), { runtime: 'automatic' }]], filename: f, configFile: false, babelrc: false }),
  extra: (f) => ({ presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: f, configFile: false, babelrc: false, compact: true }),
};
const out = jobs.map(([f, code, kind]) => require('crypto').createHash('sha256').update(babel.transformSync(code, kinds[kind](f)).code).digest('hex'));
let stats = null;
try { stats = require(${JSON.stringify(PRELOAD)}).stats; } catch {}
console.log(JSON.stringify({ out, stats }));
`;
function child(jobs, cached) {
  const env = { ...process.env, JOBS_FILE: jobsFile(jobs), NEOFEED_BABEL_CACHE_DIR: cacheDir,
    NODE_OPTIONS: cached ? `--require ${JSON.stringify(PRELOAD)}` : '' };
  const r = spawnSync(process.execPath, ['-e', CHILD], { cwd: DIR, env, encoding: 'utf8', maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: failed(r) }; }
}
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const entries = () => fs.existsSync(cacheDir) ? fs.readdirSync(cacheDir).filter(f => f.endsWith('.js')) : [];

console.log('\n── #1 the cache returns what Babel returns ──');
const files = JSX.map(f => [f, read(f), 'standard']);
const plain = child(files, false);
const cold = child(files, true);
const warm = child(files, true);
ok('Babel ran without the cache', Array.isArray(plain.out) && plain.out.length === JSX.length, plain);
ok('cold: every file is a miss and is kept', cold.stats && cold.stats.misses === JSX.length && cold.stats.hits === 0 && entries().length === JSX.length, cold);
ok('warm: every file is a hit', warm.stats && warm.stats.hits === JSX.length && warm.stats.misses === 0, warm);
for (let i = 0; i < JSX.length; i++) {
  ok(`${JSX[i]}: cold and warm code are byte for byte Babel's own`, plain.out && cold.out && warm.out && cold.out[i] === plain.out[i] && warm.out[i] === plain.out[i],
    { plain: plain.out && plain.out[i], cold: cold.out && cold.out[i], warm: warm.out && warm.out[i] });
}

console.log('\n── #2 a patched copy or a slice is transformed afresh ──');
{
  const calc = read('calculator.jsx');
  const patched = calc + '\nconst __planted = 1;\n';
  const slice = calc.slice(0, calc.indexOf('\n', 2000) + 1) + '\n';
  ok('the patch applies', patched !== calc);
  const jobs = [['calculator.jsx', patched, 'standard'], ['calculator.jsx', slice, 'standard']];
  const p = child(jobs, false);
  const c = child(jobs, true);
  ok('each is a miss, not a hit on the unpatched file', c.stats && c.stats.misses === 2 && c.stats.hits === 0, c);
  ok('and each gives Babel\'s own code for that text', p.out && c.out && c.out[0] === p.out[0] && c.out[1] === p.out[1], { p, c });
  ok('the patched code differs from the file\'s', c.out && cold.out && c.out[0] !== cold.out[JSX.indexOf('calculator.jsx')]);
  const sameText = child([['other-name.jsx', read('log.jsx'), 'standard']], true);
  ok('the same text under another file name gets its own key', sameText.stats && sameText.stats.misses === 1, sameText);
}

console.log('\n── #3 other option shapes go straight to Babel ──');
for (const kind of ['byName', 'automatic', 'extra']) {
  const before = entries().length;
  const jobs = [['log.jsx', read('log.jsx'), kind]];
  const p = child(jobs, false);
  const c = child(jobs, true);
  ok(`${kind}: not cached, nothing written, Babel's own code`, c.stats && c.stats.passed === 1 && c.stats.hits === 0 && c.stats.misses === 0 &&
    entries().length === before && p.out && c.out && c.out[0] === p.out[0], { p, c });
}

console.log('\n── #4 a damaged entry is never served ──');
{
  const jobs = [['fenton.jsx', read('fenton.jsx'), 'standard']];
  const good = child(jobs, true);
  ok('fenton.jsx is a hit before the damage', good.stats && good.stats.hits === 1, good);
  // Find its entry by its key, then damage the body under an intact header,
  // and then cut it short.
  const k = spawnSync(process.execPath, ['-e', `const k = require(${JSON.stringify(PRELOAD)});
    const o = { presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: 'fenton.jsx', configFile: false, babelrc: false };
    process.stdout.write(k.keyOf(require('fs').readFileSync('fenton.jsx', 'utf8'), o) || '');`], { cwd: DIR, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
  const mine = [path.join(cacheDir, `${k.stdout.trim()}.js`)].filter(f => /^[0-9a-f]{64}$/.test(k.stdout.trim()) && fs.existsSync(f));
  ok('its entry is on disk with a hash line', mine.length >= 1 && /^\/\/ sha256:[0-9a-f]{64}\n/.test(fs.readFileSync(mine[0], 'utf8')), mine);
  if (mine.length) {
    const s = fs.readFileSync(mine[0], 'utf8');
    fs.writeFileSync(mine[0], s.replace(/React/, 'Rxact'));
    const after = child(jobs, true);
    ok('a body that no longer matches its hash is a miss', after.stats && after.stats.misses === 1 && after.stats.hits === 0, after);
    ok('and the code is Babel\'s own', after.out && after.out[0] === plain.out[JSX.indexOf('fenton.jsx')], after);
    ok('the entry was rewritten whole', fs.readFileSync(mine[0], 'utf8') === s);
    fs.writeFileSync(mine[0], s.slice(0, 40));
    const cut = child(jobs, true);
    ok('a truncated entry is a miss too', cut.stats && cut.stats.misses === 1 && cut.out && cut.out[0] === plain.out[JSX.indexOf('fenton.jsx')], cut);
  }
}

console.log('\n── #5 the key covers the installed Babel ──');
{
  const src = fs.readFileSync(PRELOAD, 'utf8');
  ok('the key hashes the text, the file name and every @babel package version', /sha\(JSON\.stringify\(\['v1', babelFingerprint\(real\), 'preset-react', 'classic', opts\.filename, code\]\)\)/.test(src));
  const fp = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(PRELOAD)}); const b = require('@babel/core');
    const k = require(${JSON.stringify(PRELOAD)}); const o = { presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: 'x.jsx', configFile: false, babelrc: false };
    console.log(JSON.stringify({ k: k.keyOf('x', o), v: b.version }));`], { cwd: DIR, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
  let got = null; try { got = JSON.parse(fp.stdout.trim()); } catch {}
  ok('a key is made for the standard shape', got && /^[0-9a-f]{64}$/.test(got.k), fp.stdout + fp.stderr);
  // The fingerprint lists the scope folder beside @babel/core: preset-react and
  // the JSX plugin it pulls in must be on it.
  const fpList = spawnSync(process.execPath, ['-e', `const p = require('path'), fs = require('fs');
    const at = p.dirname(p.dirname(require.resolve('@babel/core/package.json')));
    console.log(JSON.stringify(fs.readdirSync(at)));`], { cwd: DIR, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
  let names = []; try { names = JSON.parse(fpList.stdout.trim()); } catch {}
  ok('the @babel folder it fingerprints holds preset-react and the JSX plugin', names.includes('preset-react') && names.includes('plugin-transform-react-jsx'), fpList.stdout + fpList.stderr);
  // npm rewrites node_modules/.package-lock.json on every install, so a package a
  // plugin uses (jsesc, say) moving under the same @babel versions changes the key.
  const fpRow = spawnSync(process.execPath, ['-e', `const k = require(${JSON.stringify(PRELOAD)}); console.log(k.fingerprint());`],
    { cwd: DIR, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
  const lockAt = spawnSync(process.execPath, ['-e', `const p = require('path'), fs = require('fs');
    const f = p.join(p.dirname(p.dirname(p.dirname(require.resolve('@babel/core/package.json')))), '.package-lock.json');
    console.log(fs.existsSync(f) ? require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex') : 'none');`], { cwd: DIR, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
  const lock = lockAt.stdout.trim();
  ok('the key carries the hash of node_modules/.package-lock.json', /^[0-9a-f]{64}$|^none$/.test(lock) && fpRow.stdout.includes(`lock@${lock}`), { lock, fp: fpRow.stdout.slice(-120) });
  ok('and the versions of preset-react and the JSX plugin', /(^|,)preset-react@\d/.test(fpRow.stdout) && /(^|,)plugin-transform-react-jsx@\d/.test(fpRow.stdout), fpRow.stdout.slice(0, 300));
}

console.log('\n── #6 only the sources pass loads it ──');
{
  const cfg = JSON.parse(read('tools/checks.json'));
  ok('the sources pass loads the cache and nothing else', (cfg.phases.sources.env || {}).NODE_OPTIONS === '--require ./test/babel-cache.cjs', cfg.phases.sources);
  ok('the compiled pass still loads only the compiled files', cfg.phases.compiled.env.NODE_OPTIONS === '--require ./test/compiled-loader.cjs', cfg.phases.compiled);
}

console.log('\n── #7 on GitHub it stays out of the way ──');
{
  // CI's sources pass runs as before: with no cache folder named, the preload
  // installs nothing. This harness names one for its own children, so CI still
  // tests the cache.
  const gh = spawnSync(process.execPath, ['-e', CHILD], { cwd: DIR, encoding: 'utf8', maxBuffer: 1 << 26,
    env: { ...process.env, JOBS_FILE: jobsFile([['log.jsx', read('log.jsx'), 'standard']]), GITHUB_ACTIONS: 'true',
      NEOFEED_BABEL_CACHE_DIR: '', NODE_OPTIONS: `--require ${JSON.stringify(PRELOAD)}` } });
  let r = null; try { r = JSON.parse(gh.stdout.trim().split('\n').pop()); } catch {}
  const on = spawnSync(process.execPath, ['-e', `console.log(require(${JSON.stringify(PRELOAD)}).on)`], { cwd: DIR, encoding: 'utf8',
    env: { ...process.env, GITHUB_ACTIONS: 'true', NEOFEED_BABEL_CACHE_DIR: '', NODE_OPTIONS: '' } });
  ok('on GitHub with no folder named it is off', on.stdout.trim() === 'false', on.stdout + on.stderr);
  ok('and Babel runs as before: no hit, no miss, the same code', r && r.stats && r.stats.hits === 0 && r.stats.misses === 0 && r.stats.passed === 0 &&
    r.out[0] === plain.out[JSX.indexOf('log.jsx')], r || gh.stdout + gh.stderr);
}

console.log(`\nBABEL CACHE: ${fail ? `${fail} FAILED` : 'ALL PASS'} (${pass} passed, ${fail} failed)`);
process.exit(fail ? 1 : 0);
