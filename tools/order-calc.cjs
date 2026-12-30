#!/usr/bin/env node
// order-calc.cjs — the backend's copy of the order's calculation (2026-12-30).
//
//   node tools/order-calc.cjs           check: the copy in gas-backend.gs matches data.js; exit 1 when not
//   node tools/order-calc.cjs --write   rewrite the copy from data.js
//
// data.js computeOrder is the one calculation of an order. Apps Script cannot load data.js, so
// this tool writes what the backend needs into gas-backend.gs, between two marker lines: the
// functions of ENTRY, everything they use from data.js (found by following the names), and
// CONSTANTS_VERSION. Functions are copied as written, without their comments. A constant that is
// plain data is copied as its value, and an object in it drops its text fields (labels, notes,
// cautions): the calculation reads none, and a word edited on screen then changes no copy.
//
// The check is in tools/checks.json, blocking: a copy edited by hand, or a calculation or
// constant changed without --write, closes the gate. test/verify-calc-check-1230.cjs runs the
// copy alone, with no data.js beside it, against the app's own figures.
//
// Exit: 0 the copy matches · 1 it differs, or cannot be made · 2 a file is missing.
'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SOURCE = 'data.js';
const COPY = 'gas-backend.gs';
const ENTRY = ['CONSTANTS_VERSION', 'computeOrder', 'orderFeeds', 'orderTotalsOf', 'stickerFigures'];
const BEGIN = '// ── Order calculation: generated from data.js computeOrder by tools/order-calc.cjs';
const END = '// ── end of the generated order calculation ──';
const FIX = 'Run `node tools/order-calc.cjs --write` and commit gas-backend.gs with data.js.';
const lf = (s) => String(s).replace(/\r\n/g, '\n');

// `code` without comments; with `names`, the words left once strings go too (template text stays
// in, so a word there can only add to what is copied). It reads quotes, templates and comments,
// not regular expressions: a quote or // inside one would mislead it, and compile() below or the
// harness would then fail, never pass.
function strip(code, names) {
  let out = '';
  for (let i = 0; i < code.length;) {
    const c = code[i], two = code.slice(i, i + 2);
    if (two === '//') { const e = code.indexOf('\n', i); i = e < 0 ? code.length : e; continue; }
    if (two === '/*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? code.length : e + 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < code.length && code[j] !== c) j += code[j] === '\\' ? 2 : 1;
      if (!names || c === '`') out += code.slice(i, j + 1); else out += '""';
      i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}
const tidy = (code) => strip(code, false).split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean).join('\n');
function compiles(code) { try { new vm.Script(code); return true; } catch (e) { return false; } }

// name → { at, code } for each top-level function and const of data.js, in file order.
function declarations(src) {
  const lines = src.split('\n'), out = new Map();
  for (let i = 0; i < lines.length; i++) {
    const m = /^(?:function|const)\s+([A-Za-z_$][\w$]*)/.exec(lines[i]);
    if (!m) continue;
    let end = -1;
    for (let j = i; j < lines.length; j++) {
      const last = strip(lines[j], false).trimEnd();
      if (!/[;}]$/.test(last)) continue;
      if (compiles(lines.slice(i, j + 1).join('\n'))) { end = j; break; }
    }
    if (end < 0) throw new Error(`data.js:${i + 1}: the end of ${m[1]} was not found`);
    out.set(m[1], { at: i, code: lines.slice(i, end + 1).join('\n') });
    i = end;
  }
  return out;
}

// Plain data as the calculation reads it: an object's text fields dropped.
function dataOnly(v) {
  if (Array.isArray(v)) return v.map(dataOnly);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== 'string').map(([k, x]) => [k, dataOnly(x)]));
  }
  return v;
}
function isPlain(v) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0);
  if (Array.isArray(v)) return v.every(isPlain);
  // Another vm context's objects have that context's Object.prototype.
  const proto = typeof v === 'object' ? Object.getPrototypeOf(v) : undefined;
  return !!proto && Object.getPrototypeOf(proto) === null && Object.values(v).every(isPlain);
}
// One row a line, so a changed constant is a changed line.
function literal(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return JSON.stringify(v);
  const rows = Object.entries(v);
  if (!rows.some(([, x]) => x && typeof x === 'object')) return JSON.stringify(v);
  return `{\n${rows.map(([k, x]) => `  ${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(',\n')}\n}`;
}

// The code of the copy, from data.js's text.
function copyOf(dataSrc) {
  const src = lf(dataSrc);
  const decls = declarations(src);
  const box = { console, Math, Date, JSON, Intl };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(src, box, { filename: SOURCE });

  const need = new Set(), table = new Set(), queue = [...ENTRY];
  while (queue.length) {
    const name = queue.pop();
    if (need.has(name)) continue;
    const d = decls.get(name);
    if (!d) throw new Error(`data.js has no top-level ${name}`);
    need.add(name);
    const value = vm.runInContext(name, box);
    if (isPlain(value)) { d.out = `const ${name} = ${literal(dataOnly(value))};`; continue; }
    d.out = tidy(d.code);
    const words = strip(d.code, true);
    // computeOrder reads its constants from its first argument, `D`.
    for (const m of words.matchAll(/(?<![\w$.])D\.([A-Za-z_$][\w$]*)/g)) { table.add(m[1]); queue.push(m[1]); }
    for (const m of words.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)) if (decls.has(m[0])) queue.push(m[0]);
  }
  const inOrder = [...need].sort((x, y) => decls.get(x).at - decls.get(y).at);
  const code = [
    ...inOrder.map(n => decls.get(n).out),
    `const D = { ${[...table].sort().join(', ')} };`,
    `return { ${ENTRY.map(n => (n === 'computeOrder' ? 'computeOrder: (o) => computeOrder(D, o)' : n)).join(', ')} };`,
  ].join('\n');
  if (!compiles(`(function () {\n${code}\n})`)) throw new Error('the copy does not parse');
  return code;
}
const digest = (code) => crypto.createHash('sha256').update(code).digest('hex').slice(0, 12);

function block(code) {
  return [
    `${BEGIN} (digest ${digest(code)}). ──`,
    '// Do not edit: change data.js, then run `node tools/order-calc.cjs --write` (REFERENCE.md § The backend\'s own calculation).',
    '// Built on first use, inside _calcCheck\'s try: no request that saves no order runs it.',
    'var _orderCalcBuilt = null;',
    'function _orderCalc() { return _orderCalcBuilt || (_orderCalcBuilt = _buildOrderCalc()); }',
    'function _buildOrderCalc() {',
    ...code.split('\n').map(l => '  ' + l),
    '}',
    END,
  ].join('\n');
}
// [start, end) of the block in `src`; null when it is missing, broken or there twice.
function findBlock(src) {
  const b = src.indexOf(BEGIN), e = src.indexOf(END, b);
  return b < 0 || e < 0 || src.indexOf(BEGIN, b + 1) >= 0 ? null : [b, e + END.length];
}

// "" when the copy matches data.js, or what is wrong.
function problem(dataSrc, gasSrc) {
  let want;
  try { want = block(copyOf(dataSrc)); } catch (e) { return `the copy cannot be made: ${e.message}`; }
  const src = lf(gasSrc), at = findBlock(src);
  if (!at) return `${COPY}: its generated order calculation is missing or its markers are broken. ${FIX}`;
  return src.slice(at[0], at[1]) === want ? '' : `${COPY}: its order calculation is not data.js's. ${FIX}`;
}
function write(dataSrc, gasSrc) {
  const src = lf(gasSrc), at = findBlock(src);
  if (!at) throw new Error(`${COPY}: no generated order calculation to replace (the "${BEGIN}" and "${END}" lines)`);
  const next = src.slice(0, at[0]) + block(copyOf(dataSrc)) + src.slice(at[1]);
  return next === src ? gasSrc : (/\r\n/.test(gasSrc) ? next.replace(/\n/g, '\r\n') : next);
}

function main(argv) {
  const [data, gas] = [SOURCE, COPY].map(f => {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) { console.error(`order-calc: ${f} is missing`); process.exit(2); }
    return fs.readFileSync(p, 'utf8');
  });
  if (argv.includes('--write')) {
    const next = write(data, gas);
    if (next !== gas) fs.writeFileSync(path.join(ROOT, COPY), next);
    console.log(next !== gas ? `order-calc: rewrote ${COPY}` : `order-calc: ${COPY} already matches data.js`);
    return 0;
  }
  const why = problem(data, gas);
  if (why) { console.error(`order-calc: ${why}`); return 1; }
  console.log(`order-calc: ${COPY} matches data.js computeOrder (digest ${digest(copyOf(data))})`);
  return 0;
}

module.exports = { BEGIN, END, copyOf, problem, write };
if (require.main === module) process.exit(main(process.argv.slice(2)));
