// Preload for the sources pass: keep each @babel/preset-react transform on disk,
// so the next process that transforms the same text reads the result instead of
// running Babel again. No harness is edited for it.
//
//   NODE_OPTIONS="--require ./test/babel-cache.cjs" node test/verify-growth-gate-1122.cjs
//
// Why: a sources run starts about 380 Node processes and about 250 of them
// transform the same six .jsx files, 2.5 s of Babel each on Pp's PC (2026-12-18).
//
// It changes no result. The key is a SHA-256 of the exact text transformed, its
// file name, the name and version of every installed @babel package and the hash
// of npm's record of that node_modules folder (node_modules/.package-lock.json,
// which an install rewrites, so a dependency such as jsesc moving under the same
// @babel versions changes the key too). An edited file, a patched copy or a slice
// gets its own key and a fresh transform.
// Only the one option shape every harness uses is kept: preset-react with
// runtime 'classic', configFile and babelrc false. Anything else goes straight to
// Babel. Each entry carries the SHA-256 of its code and is used only if that
// still matches, so a half-written or damaged entry is transformed again.
// test/verify-babel-cache.cjs proves a cached result is byte for byte what Babel
// returns. Every harness reads only `.code`, as test/compiled-loader.cjs relies on.
//
// On GitHub it does nothing unless NEOFEED_BABEL_CACHE_DIR names a folder (as
// test/verify-babel-cache.cjs does for its own children): CI's sources pass runs
// as it did before this preload existed (2026-12-18).
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

const DIR = process.env.NEOFEED_BABEL_CACHE_DIR || path.join(os.tmpdir(), 'neofeed-babel-cache-v1');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const stats = { hits: 0, misses: 0, passed: 0 };
let wrapped = null;
let realBabel = null;
let fingerprint = null;
let presetReact;

// Every @babel package beside the @babel/core that was loaded, with its version,
// and the hash of node_modules/.package-lock.json: a plugin, or a package a
// plugin uses, updated under the same preset version changes the key too.
function babelFingerprint(real) {
  if (fingerprint) return fingerprint;
  let at = '';
  try { at = path.dirname(require.resolve('@babel/core/package.json', { paths: [process.cwd(), __dirname] })); } catch { /* below */ }
  const scope = at ? path.dirname(at) : '';
  const rows = [`core@${real.version}`];
  try {
    for (const name of fs.readdirSync(scope).sort()) {
      try { rows.push(`${name}@${JSON.parse(fs.readFileSync(path.join(scope, name, 'package.json'), 'utf8')).version}`); } catch { rows.push(`${name}@?`); }
    }
  } catch { rows.push('no-scope'); }
  try { rows.push(`lock@${sha(fs.readFileSync(path.join(path.dirname(scope), '.package-lock.json')))}`); } catch { rows.push('lock@none'); }
  fingerprint = rows.join(',');
  return fingerprint;
}

function preset() {
  if (presetReact === undefined) {
    try { presetReact = require(require.resolve('@babel/preset-react', { paths: [process.cwd(), __dirname] })); } catch { presetReact = null; }
  }
  return presetReact;
}

// The key for a call of the one shape kept, or null to leave it to Babel.
function keyOf(real, code, opts) {
  if (typeof code !== 'string' || !opts || typeof opts !== 'object') return null;
  const keys = Object.keys(opts).sort().join();
  if (keys !== 'babelrc,configFile,filename,presets') return null;
  if (opts.configFile !== false || opts.babelrc !== false || typeof opts.filename !== 'string') return null;
  const p = opts.presets;
  if (!Array.isArray(p) || p.length !== 1 || !Array.isArray(p[0]) || p[0].length !== 2) return null;
  const [fn, po] = p[0];
  if (!fn || fn !== preset()) return null;
  if (!po || typeof po !== 'object' || Object.keys(po).join() !== 'runtime' || po.runtime !== 'classic') return null;
  return sha(JSON.stringify(['v1', babelFingerprint(real), 'preset-react', 'classic', opts.filename, code]));
}

function read(file) {
  try {
    const s = fs.readFileSync(file, 'utf8');
    const nl = s.indexOf('\n');
    const m = /^\/\/ sha256:([0-9a-f]{64})$/.exec(s.slice(0, nl));
    const body = s.slice(nl + 1);
    return m && sha(body) === m[1] ? body : null;
  } catch { return null; }
}

function write(file, code) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(tmp, `// sha256:${sha(code)}\n${code}`);
    fs.renameSync(tmp, file);
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* another process won the rename */ }
  }
}

const ON = !(process.env.GITHUB_ACTIONS && !process.env.NEOFEED_BABEL_CACHE_DIR);
const load = Module._load;
if (ON) Module._load = function (request) {
  const real = load.apply(this, arguments);
  if (request !== '@babel/core') return real;
  if (wrapped && realBabel === real) return wrapped;
  realBabel = real;
  // @babel/core's exports are getter-only, so wrap rather than assign (as
  // test/compiled-loader.cjs does).
  wrapped = Object.create(real);
  Object.defineProperty(wrapped, 'transformSync', {
    enumerable: true,
    value(code, opts) {
      const key = keyOf(real, code, opts);
      if (!key) { stats.passed++; return real.transformSync.apply(real, arguments); }
      const file = path.join(DIR, `${key}.js`);
      const hit = read(file);
      if (hit !== null) { stats.hits++; return { code: hit }; }
      stats.misses++;
      const out = real.transformSync.apply(real, arguments);
      write(file, out.code);
      return out;
    },
  });
  return wrapped;
};

module.exports = { stats, on: ON, fingerprint: () => babelFingerprint(realBabel || require('@babel/core')), keyOf: (code, opts) => keyOf(realBabel || require('@babel/core'), code, opts), DIR };
