#!/usr/bin/env node
// run_checks.js — the one command that runs NeoFeed's checks (NF-32).
//
//   node tools/run_checks.js --level commit        what the pre-commit hook runs
//   node tools/run_checks.js --level stop --hook   what the Stop hook runs
//   node tools/run_checks.js --level ci            all of CI, here, in order
//   node tools/run_checks.js --level ci --phase sources
//   node tools/run_checks.js --level ci --phase sources --shard 2/3
//                                                  one of CI's parallel jobs: its share of that phase
//   node tools/run_checks.js --level ci --jobs 2   at most 2 steps at once in a phase marked "parallel"
//                                                  (default here: auto, 2 or 3 by free RAM; on GitHub and at the hooks: 1)
//   node tools/run_checks.js --validate            read tools/checks.json and stop
//   node tools/run_checks.js --install-hooks       point this clone at .githooks/
//
// tools/checks.json is the list: a check added there runs at every level it
// names. The result is per dimension, with no average, because one failing
// clinical check must close the gate however many others pass (Pp, 2026-11-08).
//
// Exit: 0 gate open · 1 gate closed · 2 the config is wrong, or --hook and the
// gate is closed (2 is the code that sends an agent back to work).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LEVELS = ['stop', 'commit', 'ci'];
const HOOK_PHASES = ['pre', 'sources'];

function fail2(msg) {
  console.error(`run_checks: ${msg}`);
  process.exit(2);
}

function parseArgs(argv) {
  const o = { root: path.join(__dirname, '..') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--level') o.level = argv[++i];
    else if (a === '--phase') o.phase = argv[++i];
    else if (a === '--root') o.root = argv[++i];
    else if (a === '--config') o.config = argv[++i];
    else if (a === '--changed') o.changed = argv[++i].split(',').filter(Boolean);
    else if (a === '--shard') o.shard = argv[++i] ?? '';
    else if (a === '--jobs') o.jobs = argv[++i] ?? '';
    else if (a === '--hook') o.hook = true;
    else if (a === '--validate') o.validate = true;
    else if (a === '--install-hooks') o.install = true;
    else fail2(`unknown argument ${a}`);
  }
  o.config = o.config || path.join(o.root, 'tools', 'checks.json');
  return o;
}

// A pattern is a path with at most one * in its file name.
function expand(root, pattern) {
  const dir = path.posix.dirname(pattern);
  const base = path.posix.basename(pattern);
  if (!base.includes('*')) return fs.existsSync(path.join(root, pattern)) ? [pattern] : [];
  const re = new RegExp('^' + base.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  let names = [];
  try { names = fs.readdirSync(path.join(root, dir)); } catch { /* an empty match is refused by the caller */ }
  return names.filter(n => re.test(n)).sort().map(n => `${dir}/${n}`);
}

const BUILTINS = {
  // First, before anything else writes to the tree.
  async 'build-fresh'({ root, env, sink }) {
    for (const [cmd, ...args] of [['npm', 'ci', '--prefix', 'tools'], ['node', 'tools/build.mjs']]) {
      const r = await exec(cmd, args, { root, env, sink });
      if (r.code !== 0) return { ok: false, output: r.output, why: `${cmd} ${args.join(' ')} failed` };
    }
    const s = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
    if (s.status !== 0 || s.stdout.trim()) {
      return {
        ok: false, output: s.stdout,
        why: "compiled/, vendor/ or the HTML shells do not match a fresh build of the committed sources. Run 'npm ci --prefix tools && node tools/build.mjs' and commit everything it changes with the .jsx edit.",
      };
    }
    return { ok: true, output: '' };
  },
  async 'shells-identical'({ root }) {
    const same = fs.readFileSync(path.join(root, 'index.html')).equals(fs.readFileSync(path.join(root, 'NeoFeed.html')));
    return same ? { ok: true, output: '' } : { ok: false, output: '', why: 'index.html and NeoFeed.html differ' };
  },
};

const GUARDS = {
  'compiled-swapped': (src, out) => /transformSync|review-0917-boot/.test(src) && !out.includes('[compiled-loader] swapped in')
    ? 'mounts .jsx modules, but none was replaced by compiled/ output' : null,
  'no-browser-skip': (src, out) => /SKIP +(playwright not installed|could not launch Chromium)/.test(out)
    ? 'skipped its browser sections: Playwright or Chromium is missing' : null,
};

function load(o) {
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(o.config, 'utf8')); } catch (e) { fail2(`cannot read ${o.config}: ${e.message}`); }
  const phases = Object.keys(cfg.phases || {});
  const seen = new Set();
  const claimed = new Map();
  const files = new Map();
  for (const c of cfg.checks || []) {
    const at = `check "${c.id}"`;
    if (!c.id) fail2('a check has no id');
    if (seen.has(c.id)) fail2(`duplicate check id "${c.id}"`);
    seen.add(c.id);
    const dim = (cfg.dimensions || {})[c.dimension];
    if (!dim) fail2(`${at}: unknown dimension "${c.dimension}"`);
    if (typeof c.blocking !== 'boolean') fail2(`${at}: blocking must be true or false`);
    if (dim.binary && !c.blocking) fail2(`${at}: dimension "${c.dimension}" is binary, so its checks must block`);
    for (const l of c.levels || []) if (!LEVELS.includes(l)) fail2(`${at}: unknown level "${l}"`);
    if (!(c.levels || []).length) fail2(`${at}: names no level`);
    for (const p of c.phases || []) if (!phases.includes(p)) fail2(`${at}: unknown phase "${p}"`);
    if (!(c.phases || []).length) fail2(`${at}: names no phase`);
    if ([c.harness, c.cmd, c.builtin].filter(Boolean).length !== 1) fail2(`${at}: needs exactly one of harness, cmd, builtin`);
    if (c.builtin && !BUILTINS[c.builtin]) fail2(`${at}: unknown builtin "${c.builtin}"`);
    if (c.harness) {
      const found = expand(o.root, c.harness);
      if (!found.length) fail2(`${at}: nothing matches ${c.harness}`);
      const mine = found.filter(f => !claimed.has(f));
      for (const f of mine) claimed.set(f, c);
      files.set(c.id, mine);
    }
  }
  for (const p of phases) {
    for (const g of cfg.phases[p].guards || []) if (!GUARDS[g]) fail2(`phase "${p}": unknown guard "${g}"`);
    if ('parallel' in cfg.phases[p] && typeof cfg.phases[p].parallel !== 'boolean') fail2(`phase "${p}": parallel must be true or false`);
  }
  for (const [p, hints] of Object.entries(cfg.shard_seconds || {})) {
    if (p === 'about') continue;
    if (!phases.includes(p)) fail2(`shard_seconds: unknown phase "${p}"`);
    for (const [label, s] of Object.entries(hints || {})) {
      if (!(typeof s === 'number' && s > 0)) fail2(`shard_seconds.${p}["${label}"] must be a number of seconds above 0`);
    }
  }
  for (const f of expand(o.root, 'test/verify-*.cjs')) {
    if (!claimed.has(f) || !claimed.get(f).levels.includes('ci')) fail2(`${f} runs in no CI check`);
  }
  return { cfg, files };
}

// A step that outlives this is hung, not slow: the longest step takes about three minutes in CI.
// Without a limit a hang stops the whole run with no error (2026-11-28: a 45 s timer in the
// Calculator kept calc-compare's snapshot alive, and the suite sat at verify-calc-compare for 40 min).
const STEP_LIMIT_S = Number(process.env.RUN_CHECKS_STEP_LIMIT_S) || 900;

function exec(cmd, args, { root, env, sink, quiet }) {
  return new Promise((resolve) => {
    const bin = cmd === 'node' ? process.execPath : cmd;
    const child = spawn(bin, args, { cwd: root, env, shell: cmd !== 'node' && process.platform === 'win32' });
    let stdout = '', output = '', timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      const msg = `\nHUNG: ${[cmd, ...args].join(' ')} ran past ${STEP_LIMIT_S} s and was stopped. ` +
        'Something keeps the process alive (a timer, an open handle) or it waits on input.\n';
      output += msg; sink.write(msg);
      // The whole tree: a check's own child (calc-compare's snapshot) is often the one that hangs.
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill('SIGKILL');
    }, STEP_LIMIT_S * 1000);
    const take = (isOut) => (d) => {
      const s = d.toString();
      output += s;
      if (isOut) stdout += s;
      if (!quiet) sink.write(s);
    };
    child.stdout.on('data', take(true));
    child.stderr.on('data', take(false));
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: 1, stdout, output: output + e.message }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: timedOut || code === null ? 1 : code, stdout, output }); });
  });
}

function changedFiles(o) {
  if (o.changed) return o.changed;
  const git = (...a) => {
    const r = spawnSync('git', a, { cwd: o.root, encoding: 'utf8' });
    return r.status === 0 ? r.stdout.split('\n').map(s => s.trim()).filter(Boolean) : [];
  };
  if (o.level === 'commit') return git('diff', '--cached', '--name-only');
  return [...new Set([...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')])];
}

// A worktree has no node_modules of its own; the main checkout's serves it.
function worktreeNodePath(o, env) {
  if (fs.existsSync(path.join(o.root, 'node_modules'))) return;
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: o.root, encoding: 'utf8' });
  if (r.status !== 0) return;
  const shared = path.join(path.resolve(o.root, r.stdout.trim()), '..', 'node_modules');
  if (fs.existsSync(shared)) env.NODE_PATH = [shared, env.NODE_PATH].filter(Boolean).join(path.delimiter);
}

function missingPackages(c, o, env) {
  const dirs = [path.join(o.root, 'node_modules'), ...String(env.NODE_PATH || '').split(path.delimiter).filter(Boolean)];
  return (c.needs || []).filter(p => !dirs.some(d => fs.existsSync(path.join(d, p))));
}

// --shard K/N: CI splits one phase over N parallel jobs. Every job computes
// the same split from the same tree, so the N shares cover the phase exactly
// once, whatever the hints say. Longest step first, onto the lightest share,
// weighed by tools/checks.json's shard_seconds; a step it does not name weighs
// DEFAULT_SECONDS. A stale hint only makes the shares uneven.
const DEFAULT_SECONDS = 3;
function shareOf(plan, shard, seconds) {
  const weigh = (s) => (seconds[s.phase] || {})[s.name] ?? DEFAULT_SECONDS;
  const load = new Array(shard.n).fill(0);
  const owner = new Array(plan.length);
  const order = plan.map((_, i) => i).sort((a, b) => (weigh(plan[b]) - weigh(plan[a])) || (a - b));
  for (const i of order) {
    const k = load.indexOf(Math.min(...load));
    owner[i] = k;
    load[k] += weigh(plan[i]);
  }
  return plan.filter((_, i) => owner[i] === shard.k - 1);
}

// --jobs: how many steps of a phase marked "parallel" run at once. The steps are
// the same either way; CI's shards already run them apart, in any split. On Pp's
// PC (2026-12-18, 15 GB) one at a time took 38-47 min, two at once 30 min and
// three 24 min, every check green, and three took free memory down to 2 MB. So
// auto stops at 3: one job per 4 threads, per 5 GB of RAM, and per 1.5 GB free at
// the start (a job peaks near 600 MB; calc-compare's two snapshots near 1.2 GB),
// but not under 2 for free memory alone, as two at once passed with almost none
// free. GitHub (each shard is already one job) and the hooks keep 1 unless asked.
const MAX_AUTO_JOBS = 3;
const GB = 2 ** 30;
function jobsFor(o, isCi) {
  if (o.jobs === undefined || o.jobs === 'auto') {
    if (o.jobs === undefined && (!isCi || process.env.GITHUB_ACTIONS)) return 1;
    const byCpu = Math.floor((os.availableParallelism ? os.availableParallelism() : os.cpus().length) / 4);
    const byRam = Math.floor(os.totalmem() / (5 * GB));
    const byFree = Math.max(2, Math.floor(os.freemem() / (1.5 * GB)));
    return Math.max(1, Math.min(MAX_AUTO_JOBS, byCpu, byRam, byFree));
  }
  if (!/^[1-9]\d*$/.test(String(o.jobs))) fail2(`--jobs must be a whole number of 1 or more, or auto, not "${o.jobs}"`);
  return Number(o.jobs);
}

// A buffer for a step that runs beside others: its output is printed whole when
// it ends, so two steps' lines never interleave.
function bufferSink() {
  const parts = [];
  return { write: (s) => { parts.push(String(s)); return true; }, text: () => parts.join('') };
}

function readHookInput() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  // Sent back once already: never loop. Before the config is read, so a broken
  // checks.json or a deleted harness cannot trap an agent either.
  if (o.hook && readHookInput().stop_hook_active) return 0;
  if (o.install) {
    const r = spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: o.root, stdio: 'inherit' });
    process.exit(r.status === 0 ? 0 : 1);
  }
  const { cfg, files } = load(o);
  if (o.validate) {
    console.log(`checks.json OK: ${cfg.checks.length} checks, ${[...files.values()].flat().length} harnesses`);
    return 0;
  }
  if (!LEVELS.includes(o.level)) fail2(`--level must be one of ${LEVELS.join(', ')}`);
  if (o.phase && !cfg.phases[o.phase]) fail2(`unknown phase "${o.phase}"`);

  const isCi = o.level === 'ci';
  let shard = null;
  if (o.shard !== undefined) {
    const m = /^(\d+)\/(\d+)$/.exec(String(o.shard));
    if (!m || +m[1] < 1 || +m[1] > +m[2]) fail2(`--shard must be K/N with 1 <= K <= N, not "${o.shard}"`);
    if (!isCi || !o.phase) fail2('--shard needs --level ci and one --phase');
    shard = { k: +m[1], n: +m[2] };
  }
  const jobs = jobsFor(o, isCi);
  const changed = isCi ? null : changedFiles(o);
  if (changed && !changed.length) return 0;

  const sink = o.hook ? process.stderr : process.stdout;
  const baseEnv = { ...process.env, ...(cfg.env || {}) };
  if (!isCi) worktreeNodePath(o, baseEnv);
  const grouped = isCi && !!process.env.GITHUB_ACTIONS;
  const phases = Object.keys(cfg.phases).filter(p => o.phase ? p === o.phase : (isCi || HOOK_PHASES.includes(p)));
  const results = [];
  // Filled by plan position, not by finishing order, so a run with --jobs
  // reports in the same order as one without.
  const done = [];
  const tails = [];

  // `alone`: the step runs beside others, so its output is held and printed whole.
  async function step(s, alone) {
    const out = alone ? bufferSink() : sink;
    if (grouped && !alone) sink.write(`::group::${s.label}\n`);
    const r = await s.fn(out);
    if (alone) sink.write(grouped ? `::group::${s.label}\n${out.text()}` : `\n── ${s.label} ──\n${out.text()}`);
    if (grouped) sink.write('::endgroup::\n');
    done[s.i] = { dimension: s.c.dimension, label: s.label, ok: r.ok, blocking: s.c.blocking, why: r.why };
    if (!r.ok) {
      if (grouped) sink.write(`::error::${s.label}: ${r.why || 'failed'}\n`);
      tails[s.i] = `--- ${s.label}${r.why ? ` (${r.why})` : ''}\n${String(r.output || '').trim().split('\n').slice(-25).join('\n')}`;
    }
  }

  // Every step this run could take, in order; a shard then keeps its share.
  const plan = [];
  for (const phase of phases) {
    const ph = cfg.phases[phase];
    const env0 = { ...baseEnv, ...(ph.env || {}) };
    const at = (name) => (phases.length > 1 && isCi ? `${name} [${phase}]` : name);
    for (const c of cfg.checks) {
      if (!c.phases.includes(phase) || !c.levels.includes(o.level)) continue;
      if (!isCi && c.when_changed && !c.when_changed.some(w => changed.includes(w))) continue;
      const env = { ...env0, ...(c.env || {}) };
      if (!isCi) {
        const gone = missingPackages(c, o, env);
        if (gone.length) {
          results.push({ dimension: c.dimension, label: c.id, skipped: `needs ${gone.join(', ')}; CI runs it` });
          continue;
        }
      }
      const ctx = (out) => ({ root: o.root, env, sink: out, quiet: !isCi });
      if (c.builtin) {
        plan.push({ phase, c, name: c.id, label: at(c.id), fn: (out) => BUILTINS[c.builtin](ctx(out)) });
      } else if (c.cmd) {
        plan.push({ phase, c, name: c.id, label: at(c.id), fn: async (out) => {
          const r = await exec(c.cmd[0], c.cmd.slice(1), ctx(out));
          return { ok: r.code === 0, output: r.output, why: r.code === 0 ? '' : `exit ${r.code}` };
        } });
      } else {
        const list = files.get(c.id);
        for (const f of list) {
          const name = list.length === 1 && !c.harness.includes('*') ? c.id : path.posix.basename(f);
          plan.push({ phase, c, name, label: at(name), fn: async (out) => {
            const r = await exec('node', [f], ctx(out));
            if (r.code !== 0) return { ok: false, output: r.output, why: `exit ${r.code}` };
            const src = fs.readFileSync(path.join(o.root, f), 'utf8');
            for (const g of ph.guards || []) {
              const why = GUARDS[g](src, r.stdout);
              if (why) return { ok: false, output: r.output, why };
            }
            return { ok: true, output: r.output };
          } });
        }
      }
    }
  }

  const mine = (shard ? shareOf(plan, shard, cfg.shard_seconds || {}) : plan).map((s, i) => ({ ...s, i }));
  const took = [];
  const hint = (s) => ((cfg.shard_seconds || {})[s.phase] || {})[s.name];
  async function timed(s, alone) {
    const t0 = Date.now();
    await step(s, alone);
    took[s.i] = [s.label, Math.round((Date.now() - t0) / 1000), hint(s) !== undefined];
  }
  // Phases run in order, as before. Inside a phase marked "parallel", up to
  // `jobs` steps run at once, the longest (by shard_seconds) first so the long
  // ones do not start last. Every other phase runs one step at a time, in order:
  // pre's fresh build must come first, Center Point installs before it builds.
  let widest = 1;
  for (const phase of phases) {
    const steps = mine.filter(s => s.phase === phase);
    const width = cfg.phases[phase].parallel ? Math.min(jobs, steps.length) : 1;
    if (width <= 1) { for (const s of steps) await timed(s, false); continue; }
    widest = Math.max(widest, width);
    const queue = steps.slice().sort((a, b) => ((hint(b) ?? DEFAULT_SECONDS) - (hint(a) ?? DEFAULT_SECONDS)) || (a.i - b.i));
    await Promise.all(Array.from({ length: width }, async () => {
      while (queue.length) await timed(queue.shift(), true);
    }));
  }
  results.push(...done.filter(Boolean));
  tails.splice(0, tails.length, ...tails.filter(Boolean));
  took.splice(0, took.length, ...took.filter(Boolean));

  const out = (s) => sink.write(s + '\n');
  out(`\nrun_checks · level ${o.level}${o.phase ? ` · phase ${o.phase}` : ''}${shard ? ` · shard ${shard.k}/${shard.n}: ${mine.length} of ${plan.length} steps` : ''}${widest > 1 ? ` · ${widest} at once` : ''}`);
  // The numbers tools/checks.json's shard_seconds is refreshed from: every step
  // of 10 s or more, and every hinted step however fast it ran this time.
  const slow = took.filter(([, s, hinted]) => s >= 10 || hinted).sort((a, b) => b[1] - a[1]);
  if (isCi && slow.length) out(`  slowest: ${slow.map(([l, s]) => `${l} ${s} s`).join(', ')}`);
  if (tails.length) out(tails.join('\n'));
  const width = Math.max(10, ...Object.keys(cfg.dimensions).map(d => d.length));
  let closed = [];
  for (const dim of Object.keys(cfg.dimensions)) {
    const rows = results.filter(r => r.dimension === dim);
    const ran = rows.filter(r => !r.skipped);
    for (const r of rows.filter(x => x.skipped)) out(`  SKIP  ${r.label}: ${r.skipped}`);
    if (!ran.length) continue;
    const bad = ran.filter(r => !r.ok);
    const name = dim.padEnd(width);
    if (!bad.length) { out(`  ${name}  PASS  ${ran.length} of ${ran.length}`); continue; }
    const hard = bad.filter(r => r.blocking);
    if (hard.length) closed.push(dim);
    out(`  ${name}  FAIL  ${bad.length} of ${ran.length}: ${bad.map(r => r.label).join(', ')}${hard.length ? '' : ' (not blocking)'}`);
  }
  out(closed.length ? `GATE CLOSED: ${closed.join(', ')}` : 'GATE OPEN');
  if (!closed.length) return 0;
  return o.hook ? 2 : 1;
}

main().then(code => process.exit(code), (e) => fail2(e.stack || e.message));
