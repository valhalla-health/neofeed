// verify-calc-check-1230.cjs — the backend works out a submitted order's totals
// too, and only records whether they agree (Calc_Check_Log; gas-backend.gs
// "Calculation check"; REFERENCE.md § The backend's own calculation).
//
//   §1  The copy in gas-backend.gs is data.js's calculation: made alone, with no
//       data.js beside it, it gives exactly the app's figures over 4,000 made-up
//       orders, edges included. An edited or stale copy fails tools/order-calc.cjs.
//   §2  Orders typed into the real Calculator and submitted through doPost all
//       read "same".
//   §3  A tampered total, sticker figure or weight reads "differs" and names the
//       field; a missing input, another constants version and a failed
//       calculation have their own words.
//   §4  What is checked: a submitted order and a new version of one. Not a
//       draft, an I/O-only or weight-only save, or the Submit lock.
//   §5  It never touches the save: with the check on, off, throwing, without its
//       tab or late, the reply and the Daily_Log row are the same.
//   §6  No patient detail in the tab or the execution log.
//   §7  The editor's functions: off, on, report, self-test.
//
// Made-up infants only. Needs the dev deps of test/README.md (§2 types into the
// real <Calculator> through tools/calc-compare.cjs).
//
// NEGATIVE CONTROL — red against the backend before the check:
//   git show 7db2016:gas-backend.gs > /tmp/gas-7db2016.gs
//   NEOFEED_GAS_SRC=/tmp/gas-7db2016.gs node test/verify-calc-check-1230.cjs
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const { spawnSync } = require('child_process');
const { boot, recorder, withNow, SRC_PATH } = require('./gas-vm-sandbox.cjs');
const { makeCases } = require('../tools/calc-compare.cjs');
const orderCalc = require('../tools/order-calc.cjs');
const T = recorder('CALCULATION CHECK (2026-12-30)');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const DATA = read('data.js');
const GAS = fs.readFileSync(SRC_PATH, 'utf8');
const clone = (v) => JSON.parse(JSON.stringify(v));
const app = (() => {
  const box = { console, Math, Date, JSON, Intl };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(DATA, box, { filename: 'data.js' });
  return box.window.NEOFEED_DATA;
})();
const V = app.CONSTANTS_VERSION;
const HEADER = ['day', 'constantsVersion', 'result', 'count', 'fields'];
const NOW = Date.parse('2026-11-08T03:00:00.000Z');      // the day calc-compare types on
const DAY = '2026-11-08';

// ── made-up inputs, in calcInput's shape ────────────────────────────────────
let seed = 30122026;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (lo, hi, step) => Number((Math.round((lo + rnd() * (hi - lo)) / step) * step).toFixed(4));
const FEEDS = Object.keys(app.EN_DB);
function inputs(i) {
  const cur = between(200, 8000, 1), typed = pick([0, 0, 0, between(200, 8000, 1)]);
  const o = {
    curWtG: cur, tpnWtOverrideG: typed, tpnWtG: typed || cur + pick([0, 0, between(0, 300, 1)]),
    fluidTargetPerKg: between(40, 200, 5), otherIV_mL: pick([0, between(0, 30, 0.1)]), drug_mL: pick([0, between(0, 30, 0.1)]),
    totalTPN_mL: pick([0, between(5, 900, 0.01), between(5, 900, 1)]), deadVol_mL: pick([0, 20, 30, 50]),
    dexPct: pick([0, 5, 10, 12.5, 12.6, between(0, 30, 0.01)]), aaPerKg: pick([0, between(0, 4.5, 0.1)]), lipidPerKg: pick([0, between(0, 4, 0.1)]),
    naCl: pick([0, between(0, 8, 0.1)]), naAcet: pick([0, between(0, 4, 0.1)]), glycophosP: pick([0, between(0, 80, 0.1), 20 / 31]),
    kCl: pick([0, between(0, 5, 0.1)]), k2hpo4: pick([0, 0.02, between(0, 3, 0.1)]), mgPerKg: pick([0, 0.02, between(0, 1, 0.01)]),
    caPerKg: pick([0, between(0, 120, 0.5)]), extraP_mg_kg: pick([0, 0, between(0, 40, 0.5)]),
    enType: pick(FEEDS), enVol: pick([0, between(0, 80, 0.5)]), enFreq: pick([0, 6, 8, 12]),
    enType2: pick(FEEDS), enVol2: pick([0, 0, between(0, 40, 0.5)]), enFreq2: pick([0, 2, 4]),
    znPerKg: pick([0, between(0, 0.5, 0.01)]), heparinUmL: pick([0, 0.5, 1]),
    isMEN: rnd() < 0.2, inclSoluvit: rnd() < 0.8, inclPeditrace: rnd() < 0.8, inclAddamel: rnd() < 0.1,
    aaProduct: pick(['aminoven10', 'aminoven10', 'aminoplasmal15']), route: pick(['central', 'peripheral', null]),
  };
  // Every tenth order sits on an edge: nothing ordered, the smallest and largest infant, a bag past its volume.
  if (i % 10 === 0) Object.assign(o, pick([
    { totalTPN_mL: 0, lipidPerKg: 0, enVol: 0, enVol2: 0 }, { curWtG: 200, tpnWtOverrideG: 0, tpnWtG: 200, totalTPN_mL: 1 },
    { curWtG: 8000, tpnWtOverrideG: 0, tpnWtG: 8000, totalTPN_mL: 900 }, { totalTPN_mL: 20, dexPct: 30, aaPerKg: 4.5, naCl: 8 },
    { totalTPN_mL: 130.45, deadVol_mL: 0 }, { dexPct: 12.5, route: 'peripheral' }]));
  return o;
}
const DOL = 9;
const appFigures = (ci) => {
  const calc = app.computeOrder(app, { ...ci, wtKg: ci.tpnWtG / 1000, aaStockKey: ci.aaProduct, enFeeds: app.orderFeeds(ci, false) });
  return { calc, totals: app.orderTotalsOf(calc), sticker: app.stickerFigures({ ...ci, calc, dol: DOL, orderDate: '', critOverride: null }) };
};
// The saved entry those inputs make, as calculator.jsx handleSave builds it.
function entryOf(ci, extra) {
  const f = appFigures(ci);
  return clone({ dol: DOL, weight: ci.curWtG, ...f.totals, route: f.calc.totalTPN_mL > 0 ? 'TPN central' : 'Enteral only', status: 'submitted',
    ioInput: 10, ioOutput: 20, drainContent: 0, constantsVersion: V, appVersion: 'test', ruleSet: 'newborn', ts: DAY,
    calcInput: { ...ci, constantsVersion: V, stops: [], printedFigures: {} }, printJson: f.sticker, ...extra });
}
// An ordinary order the backend's range checks accept.
const PLAIN = { curWtG: 1250, tpnWtOverrideG: 0, tpnWtG: 1250, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, totalTPN_mL: 120, deadVol_mL: 30,
  dexPct: 10, aaPerKg: 3, lipidPerKg: 2, naCl: 2, naAcet: 0, glycophosP: 1, kCl: 1, k2hpo4: 0, mgPerKg: 0.2, caPerKg: 40, extraP_mg_kg: 0,
  enType: 'BM_20', enVol: 3, enFreq: 8, enType2: 'BM_20', enVol2: 0, enFreq2: 0, znPerKg: 0, heparinUmL: 0.5,
  isMEN: false, inclSoluvit: true, inclPeditrace: true, inclAddamel: false, aaProduct: 'aminoven10', route: 'central' };

// ── a ward ──────────────────────────────────────────────────────────────────
const NAME = 'เด็กหญิง สมมุติ ทดสอบ', DOCTOR = 'doc@kcmh.test';
function ward(props) {
  const g = boot();
  for (const [k, v] of Object.entries(props || {})) g.props.set(k, v);
  g.addStaff(DOCTOR, 'doctor', 'Doctor-Password-1');
  g.addStaff('nur@kcmh.test', 'nurse', 'Nurse-Password-1');
  g.dt = g.session(DOCTOR, 'doctor'); g.nt = g.session('nur@kcmh.test', 'nurse');
  g.infant = (sid) => g.sheet('Patient_Registry').data.push(g.patRow(sid, { 1: NAME, 2: 'ส.ม.', 10: 'NICU 3' }));
  g.save = (sid, entry, tok) => g.post({ token: tok || g.dt, action: 'logDailyNutrition', sessionId: sid, entry });
  g.update = (sid, c, entry, tok) => g.post({ token: tok || g.dt, action: 'updateDailyNutrition', sessionId: sid,
    entryId: c.entryId, expectedLastModified: c.lastModified, entry });
  g.checks = () => (g.sheet('Calc_Check_Log') ? g.rows('Calc_Check_Log') : []);
  g.last = () => (g.checks().slice(-1)[0] || []).slice(1);
  return g;
}
const SID = 'NF-410001';
const at = (fn) => () => withNow(NOW, fn);

// ════════════════════════════════════════════════════════════════════════
T.section('§1 The backend\'s copy is the app\'s calculation', () => {
  T.eq('the copy matches data.js (tools/order-calc.cjs)', orderCalc.problem(DATA, GAS), '');
  // Alone: no window, no data.js, no Apps Script service.
  const [b, e] = [GAS.indexOf(orderCalc.BEGIN), GAS.indexOf(orderCalc.END)];
  const bare = vm.createContext({});
  vm.runInContext(GAS.slice(b, e), bare);
  const copy = vm.runInContext('_orderCalc()', bare);
  T.eq('its constants version is the app\'s', copy.CONSTANTS_VERSION, V);
  const N = 4000;
  let differ = 0, first = null, bags = 0, overfull = 0, none = 0, fields = 0;
  const leaves = (v, p, out) => { if (v && typeof v === 'object') Object.keys(v).forEach(k => leaves(v[k], `${p}.${k}`, out)); else out[p] = v; return out; };
  for (let i = 0; i < N; i++) {
    const ci = inputs(i), mine = appFigures(ci);
    const calc = copy.computeOrder({ ...ci, wtKg: ci.tpnWtG / 1000, aaStockKey: ci.aaProduct, enFeeds: copy.orderFeeds(ci, false) });
    const theirs = { calc, totals: copy.orderTotalsOf(calc), sticker: copy.stickerFigures({ ...ci, calc, dol: DOL, orderDate: '', critOverride: null }) };
    const A = leaves(mine, '', {}), B = leaves(theirs, '', {});
    // `en` is the feed's row, whose words (name, note) the copy leaves out.
    const names = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter(k => !(/^\.calc\.en\./.test(k) && typeof A[k] === 'string'));
    fields += names.length;
    const bad = names.filter(k => !Object.is(A[k], B[k]));
    if (bad.length) { differ++; first = first || { ci, field: bad[0], app: A[bad[0]], copy: B[bad[0]] }; }
    if (mine.sticker) bags++; else if (ci.totalTPN_mL > 0) overfull++; else none++;
  }
  T.ok(`${N} made-up orders, ${fields} figures: every one identical to the last digit`, differ === 0, { differ, first });
  T.ok(`…with bags (${bags}), over-full bags (${overfull}) and days with none (${none}) among them`, bags > 1000 && overfull > 50 && none > 500);

  const edited = GAS.replace('const totalFluidPerKg', 'const totalFluidPerKg /* x */');
  T.ok('a hand-edited copy is caught', edited !== GAS && /is not data\.js's/.test(orderCalc.problem(DATA, edited)));
  const newer = DATA.replace(/const CONSTANTS_VERSION = "[^"]+"/, 'const CONSTANTS_VERSION = "2099-01-01.1"');
  T.ok('a constant changed in data.js alone is caught', newer !== DATA && /is not data\.js's/.test(orderCalc.problem(newer, GAS)));
  T.ok('a missing copy is caught', /missing/.test(orderCalc.problem(DATA, GAS.replace(orderCalc.BEGIN, '// gone'))));
  T.eq('--write puts it right', orderCalc.problem(newer, orderCalc.write(newer, GAS)), '');
});

// ════════════════════════════════════════════════════════════════════════
T.section('§2 Orders typed into the real Calculator read "same"', at(() => {
  const N = Number(process.env.CHECK_N || 40);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'calc-check-'));
  // Every fourth is a feeds-only day, which the seeded orders seldom make submittable.
  const typed = makeCases(N, 1230).map((s, i) => (i % 4 ? s : { ...s, noTpn: true, otherIV: 0, men: false, enVol: Math.round(s.cur * 0.15 / 8), enFreq: 8, feed2: null,
    tpn: 0, dex: 0, aa: 0, lip: 0, naCl: 0, naAc: 0, glyNa: 0, kCl: 0, k2: 0, mg: 0, ca: 0, zn: 0 }));
  let cases = [];
  try {
    fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(typed));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/calc-compare.cjs'), '--snapshot', ROOT, '--cases', path.join(tmp, 'cases.json'),
      '--to', path.join(tmp, 'out.json')], { cwd: ROOT, encoding: 'utf8', timeout: 600000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TZ: 'Asia/Bangkok' } });
    if (r.status !== 0) throw new Error('the Calculator snapshot failed: ' + (r.stderr || r.stdout || r.error));
    cases = JSON.parse(fs.readFileSync(path.join(tmp, 'out.json'), 'utf8')).cases;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const entries = cases.map(c => c.entry).filter(Boolean);
  T.ok(`${entries.length} of ${N} odd orders reached Submit`, entries.length >= N / 4, cases.find(c => c.error));
  const g = ward();
  let accepted = 0;
  entries.forEach((entry, i) => {
    const sid = `NF-42${String(i).padStart(4, '0')}`;
    g.infant(sid);
    if (g.save(sid, entry).ok) accepted++;
  });
  T.ok(`the backend saved ${accepted} of them`, accepted > 0 && accepted >= entries.length * 0.8, { accepted, entries: entries.length });
  T.eq('one row for each', g.checks().length, accepted);
  T.eq('and every row reads "same" with no field', [...new Set(g.checks().map(r => JSON.stringify(r.slice(1))))], [JSON.stringify([V, 'same', 0, ''])]);
  T.ok('bags and feeds-only days among them', entries.some(x => x.printJson) && entries.some(x => x.route === 'Enteral only'));
}));

// ════════════════════════════════════════════════════════════════════════
T.section('§3 What does not agree is named', at(() => {
  const g = ward();
  let k = 0;
  const check = (change) => {
    const sid = `NF-43${String(k++).padStart(4, '0')}`, entry = entryOf(PLAIN);
    change(entry);
    g.infant(sid);
    const r = g.save(sid, entry);
    return r.ok ? g.last() : r;
  };
  T.eq('the untouched order reads "same"', check(() => {}), [V, 'same', 0, '']);
  for (const f of ['fluid', 'gir', 'pro', 'kcal', 'na', 'k', 'ca', 'p', 'enVolPerKg']) {
    T.eq(`${f} tampered by 1 %`, check(e => { e[f] *= 1.01; }), [V, 'differs', 1, f]);
  }
  T.eq('two totals', check(e => { e.gir += 1; e.kcal -= 5; }), [V, 'differs', 2, 'gir kcal']);
  T.eq('a total left out', check(e => { delete e.gir; }), [V, 'differs', 1, 'gir']);
  T.eq('floating-point noise is not a difference', check(e => { e.gir += 1e-12; }), [V, 'same', 0, '']);
  T.eq('a thousandth is', check(e => { e.gir += 0.001; }), [V, 'differs', 1, 'gir']);
  T.eq('a sticker volume the TPN room would draw up', check(e => { e.printJson.stockMl.kcl = '9'; }), [V, 'differs', 1, 'sticker.stockMl.kcl']);
  T.eq('a delivered amount on the sticker', check(e => { e.printJson.delivered.kMeq = '9'; e.printJson.delivered.aminoAcidG.aminoven10 = '9'; }),
    [V, 'differs', 2, 'sticker.delivered.kMeq sticker.delivered.aminoAcidG.aminoven10']);
  T.eq('a bag with no sticker', check(e => { e.printJson = null; }), [V, 'differs', 1, 'sticker']);
  T.eq('an input changed after the figures were made (the dose, not the totals)', check(e => { e.calcInput.kCl = 4; })[1], 'differs');
  T.eq('the weight column is not the one typed', check(e => { e.weight = 1300; }), [V, 'differs', 1, 'weight']);
  T.eq('a dosing weight below Current weight that nobody typed',
    check(e => { Object.assign(e, entryOf({ ...PLAIN, tpnWtG: 1000 })); }), [V, 'differs', 1, 'tpnWtG']);
  T.eq('…is right when typed', check(e => { Object.assign(e, entryOf({ ...PLAIN, tpnWtG: 1000, tpnWtOverrideG: 1000 })); }), [V, 'same', 0, '']);
  T.eq('…and above it when the birth weight is higher', check(e => { Object.assign(e, entryOf({ ...PLAIN, tpnWtG: 1400 })); }), [V, 'same', 0, '']);

  T.eq('a missing input is named, never filled in', check(e => { delete e.calcInput.kCl; }), [V, 'input', 1, 'kCl']);
  T.eq('an input sent as text', check(e => { e.calcInput.caPerKg = '40'; }), [V, 'input', 1, 'caPerKg']);
  T.eq('a tab on other constants is not compared', check(e => { e.gir += 1; e.constantsVersion = '2099-01-01.1'; e.printJson = null; }), ['2099-01-01.1', 'version', 0, '']);
  T.eq('a version that is not one is not written', check(e => { e.constantsVersion = '=HYPERLINK("x")'; e.printJson = null; }), ['other', 'version', 0, '']);
  T.eq('an amino acid there is no stock for', check(e => { e.calcInput.aaProduct = 'nothing'; })[1], 'error');
  T.eq('nothing any client sent was read as a formula in the tab', g.env.injections.filter(x => x.sheet === 'Calc_Check_Log'), []);
}));

// ════════════════════════════════════════════════════════════════════════
T.section('§4 Which saves are checked', at(() => {
  const g = ward();
  g.infant(SID);
  T.ok('no tab before the first submitted order', !g.sheet('Calc_Check_Log'));
  let c = g.save(SID, entryOf(PLAIN, { status: 'draft' }));
  T.eq('a draft: no row, no tab', [!!c.ok, !!g.sheet('Calc_Check_Log')], [true, false]);
  let r = g.update(SID, c, entryOf(PLAIN));
  T.eq('the draft Submitted: one row', [!!r.ok, g.checks().length], [true, 1]);
  const sh = g.sheet('Calc_Check_Log');
  T.eq('its header, and no wider', [sh.data[0], sh.getMaxColumns()], [HEADER, 5]);
  T.eq('the row: the ward date, the version, the result', g.sb._wardDateKey(g.checks()[0][0]), DAY);
  c = { entryId: c.entryId, lastModified: r.lastModified };
  r = g.post({ token: g.dt, action: 'publishLog', sessionId: SID, entryId: c.entryId, expectedLastModified: c.lastModified });
  T.eq('the Submit lock: no row', [!!r.ok, g.checks().length], [true, 1]);

  const stored = () => clone(entryOf(PLAIN));
  const ioOnly = stored(); ioOnly.ioInput = 55; ioOnly.calcInput.ioInput = 55;
  const lm = () => g.rows('Daily_Log').slice(-1)[0];
  r = g.update(SID, { entryId: lm()[25], lastModified: lm()[26] }, ioOnly);
  T.eq('Intake/Output alone: a revision, no row', [!!r.revised, g.checks().length], [true, 1]);
  const wt = stored(); wt.ioInput = 55; wt.calcInput.ioInput = 55; wt.weight = 1260; wt.calcInput.curWtG = 1260; wt.calcInput.tpnWtOverrideG = 1250;
  r = g.update(SID, { entryId: lm()[25], lastModified: lm()[26] }, wt);
  T.eq('Current weight alone: a revision, no row', [!!r.revised, g.checks().length], [true, 1]);
  const next = entryOf({ ...PLAIN, caPerKg: 50, curWtG: 1260, tpnWtOverrideG: 1250 });
  r = g.update(SID, { entryId: lm()[25], lastModified: lm()[26] }, next);
  T.eq('a new version of the order: a row', [!!r.revised, g.checks().length, g.last()], [true, 2, [V, 'same', 0, '']]);
  T.eq('the reply names nothing of it', Object.keys(r).sort(), ['entryId', 'lastModified', 'ok', 'orderRev', 'revised', 'revisionNumber']);
  T.eq('a refused save: no row', [!!g.save(SID, entryOf(PLAIN)).error, g.checks().length], [true, 2]);
}));

// ════════════════════════════════════════════════════════════════════════
T.section('§5 The save is the same whatever the check does', at(() => {
  // One tampered order, then a new version of it, on a ward set up by `how`.
  const run = (how, props) => {
    const g = ward(props);
    g.infant(SID);
    let n = 0;
    g.sb.Utilities.getUuid = () => `uuid-${++n}`;
    if (how) how(g);
    const e1 = entryOf(PLAIN); e1.gir += 1;
    const before = JSON.stringify(e1);
    const c = g.save(SID, e1);
    const r = g.update(SID, c, entryOf({ ...PLAIN, caPerKg: 50 }));
    return { g, out: JSON.stringify([c, r, g.rows('Daily_Log')]), rows: g.checks().length, untouched: JSON.stringify(e1) === before };
  };
  const off = run(null, { CALC_CHECK: 'off' });
  T.eq('switched off: saved, no row, no tab', [JSON.parse(off.out)[0].ok, off.rows, !!off.g.sheet('Calc_Check_Log')], [true, 0, false]);
  const on = run();
  T.eq('switched on: two rows', on.rows, 2);
  T.ok('the replies and Daily_Log are the same as when it is off', on.out === off.out);
  T.ok('the order as sent is unchanged', on.untouched);
  const cases = {
    'the calculation throws': (g) => { g.sb._orderCalc = () => { throw new Error(NAME); }; },
    'the comparison throws': (g) => { g.sb._recomputeOrder = () => { throw new Error(NAME); }; },
    'the tab cannot be made': (g) => { g.sb.getSheetCalcCheck = () => { throw new Error(NAME); }; },
    'the switch cannot be read': (g) => { const real = g.sb._calcCheckEnabled; g.sb._calcCheckEnabled = () => { g.env.propsThrow = true; try { return real(); } finally { g.env.propsThrow = false; } }; },
    'the request is already late': (g) => { const real = g.sb._timer; g.sb._timer = () => Object.assign(real(), { total: () => 15001 }); },
    'the calculation is slow': (g) => { let ms = 0; const real = g.sb._timer, calc = g.sb._recomputeOrder; g.sb._timer = () => { ms = 0; return Object.assign(real(), { total: () => ms }); }; g.sb._recomputeOrder = (a, b) => { ms = 16000; return calc(a, b); }; },
  };
  for (const [name, how] of Object.entries(cases)) {
    const x = run(how);
    T.ok(`${name}: same replies, same Daily_Log`, x.out === off.out, x.out.slice(0, 200));
    T.ok('…and no text of the error in the log', !x.g.env.logs.some(l => l.includes(NAME)));
    T.eq('…rows', x.rows, /throws/.test(name) ? 2 : 0);
  }
  const g = ward(); g.infant(SID);
  let held = null;
  const real = g.sb._calcCheckOf;
  g.sb._calcCheckOf = (e) => { held = g.env.lockHeld; return real(e); };
  g.save(SID, entryOf(PLAIN));
  T.eq('it runs after the script lock is released', held, 0);
}));

// ════════════════════════════════════════════════════════════════════════
T.section('§6 No patient detail', at(() => {
  const g = ward();
  g.infant(SID);
  g.env.logs.length = 0;
  const e = entryOf(PLAIN); e.gir += 1; e.printJson.stockMl.kcl = '9'; e.route = 'TPN central';
  e.calcInput.note = NAME; e[NAME] = 1; e.calcInput[NAME] = 1;
  g.save(SID, e);
  const row = g.checks()[0];
  T.eq('five cells, all from fixed lists', [g.sb._wardDateKey(row[0])].concat(row.slice(1)), [DAY, V, 'differs', 2, 'gir sticker.stockMl.kcl']);
  const said = JSON.stringify(g.checks()) + g.env.logs.filter(l => /Calc_Check/.test(l)).join();
  T.ok('no id, name, ward, staff or figure in it', ![SID, NAME, 'NICU', DOCTOR, String(e.gir), String(e.weight)].some(x => said.includes(x)), said);
  const bad = g.sb._calcCheckOf(Object.assign(entryOf(PLAIN), { calcInput: { [NAME]: 1 } }));
  T.ok('a missing input is named from the fixed list only', bad.result === 'input' && bad.fields.every(f => /^[\w]+$/.test(f)), bad);
}));

// ════════════════════════════════════════════════════════════════════════
T.section('§7 The editor\'s functions', at(() => {
  const g = ward();
  let r = g.sb.calcCheckReport();
  T.eq('before any order: on, nothing checked, no tab made', [r.on, r.checked, !!g.sheet('Calc_Check_Log')], [true, 0, false]);
  T.ok('the self-test runs the calculation', /^passed in \d+ ms$/.test(r.selfTest), r.selfTest);
  [(e) => e, (e) => { e.gir += 1; return e; }, (e) => { e.gir += 1; e.kcal += 1; return e; }, (e) => { delete e.calcInput.kCl; return e; }]
    .forEach((f, i) => { g.infant('NF-44000' + i); g.save('NF-44000' + i, f(entryOf(PLAIN))); });
  r = g.sb.calcCheckReport();
  T.eq('the counts', clone([r.checked, r.from, r.to, r.versions, r.fields, r.inputs]),
    [4, DAY, DAY, { [V]: { same: 1, differs: 2, input: 1 } }, { gir: 2, kcal: 1 }, { kCl: 1 }]);
  T.ok('and as text in the execution log', g.env.logs.some(l => /Orders checked: 4 /.test(l) && /gir 2, kcal 1/.test(l)));
  T.eq('calcCheckOff', [g.sb.calcCheckOff().on, g.props.get('CALC_CHECK')], [false, 'off']);
  g.infant('NF-440009'); g.save('NF-440009', entryOf(PLAIN));
  T.eq('…stops the rows', g.checks().length, 4);
  T.eq('calcCheckOn', [g.sb.calcCheckOn().on, g.props.has('CALC_CHECK')], [true, false]);
  g.sb._orderCalc = () => { throw new Error('x'); };
  T.ok('a calculation that cannot run fails the self-test', /^FAILED/.test(g.sb.calcCheckReport().selfTest));
}));

T.done();
