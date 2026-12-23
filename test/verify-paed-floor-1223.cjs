// verify-paed-floor-1223.cjs — the safety floor under a second rule set (2026-12-23).
//
// Only the newborn set exists. A later release adds another one, and may then be rolled back to this
// release, which holds no table for it. This file pins what this release does on meeting such a record:
// it says so and refuses, and never computes, grades or prints it under the newborn rules.
//
//   § 1  the ward sync sends each patient's stored rule set; a blank cell reads ""
//   § 2  data.js ruleSetKnown: blank and "newborn" are known, anything else is not
//   § 3  an order on a record whose stored set is unknown: refused with its own message
//   § 4  an admin's edit of that record keeps its stored set (it used to rewrite it as newborn)
//   § 5  the switch PAED_ENABLED: only exactly "true" opens it; closed or unreadable refuses a new
//        registration, an edit onto the set, a save and a Submit. Newborns never read it
//   § 6  the row-parking script: dry run, park, park again, unpark, and what it refuses to do
//   § 7  the payload contract: an order without a DOL and a registration without BW or GA are refused
//   § 8  the app: a patient page opens the notice, not the page; one alert, one flag, no newborn grading
//   § 9  Print ทั้งหมด skips that order and names the reason
//
// Made-up infants only. NEGATIVE CONTROL — red against main before this change:
//   git archive 5b4b752 | tar -x -C <dir>; NEOFEED_TREE=<dir> node test/verify-paed-floor-1223.cjs
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const TREE = path.resolve(process.env.NEOFEED_TREE || path.join(__dirname, '..'));
const gas = require('./gas-vm-sandbox.cjs');
const { recorder, wardToday, addDays } = gas;
const T = recorder('RULE-SET FLOOR');
const TODAY = wardToday();
const DOB = addDays(TODAY, -12);
const V = 21;                       // Patient_Registry V, ruleSet
const PARKED = 'Patient_Registry_Parked';

const box = { console, Math, Date, JSON, Intl };
box.window = box; box.globalThis = box;
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(TREE, 'data.js'), 'utf8'), box, { filename: 'data.js' });
const D = box.NEOFEED_DATA;

function backend() {
  const g = gas.boot({ src: path.join(TREE, 'gas-backend.gs') });
  g.tok = {};
  for (const [k, role] of Object.entries({ admin: 'admin', doc: 'doctor' })) {
    g.addStaff(k + '@kcmh.test', role, 'Floor-Password-1', { wards: role === 'admin' ? '' : 'NICU,SCN' });
    g.tok[k] = g.session(k + '@kcmh.test', role);
  }
  g.as = (who, body) => g.post(Object.assign({ token: g.tok[who] }, body));
  g.sync = (who) => (g.as(who, { action: 'getActivePatients' }).patients || []);
  g.row = (sid) => g.rows('Patient_Registry').find(r => r[0] === sid);
  g.set = (sid, v) => { g.row(sid)[V] = v; g.sb._bumpDataVersion(); };
  g.prop = (k, v) => g.props.set(k, v);
  return g;
}
const seed = (g, sid, extra) => g.seedPatient(Object.assign({ sessionId: sid, name: 'ทด สอ', initials: 'ทส', bw: 1500, ga: 32.1,
  sex: 'boys', dob: DOB, admissionDate: DOB, status: 'Active', currentBed: 'NICU 3', diagnosis: 'RDS',
  weights: [{ dol: 1, w: 1500 }] }, extra || {}));
const reg = (sid, extra) => Object.assign({ sessionId: sid, name: 'ให ทด', initials: 'ใท', bw: 1700, ga: 33.1, sex: 'girls',
  dob: DOB, admissionDate: DOB, twinSuffix: '', status: 'Active', currentBed: 'SCN 7', diagnosis: 'RDS',
  weights: [{ dol: 1, w: 1700 }], lengths: [], hcs: [], bedHistory: [], statusDate: '', multiplesCount: 0 }, extra || {});
const ORDER = (extra) => Object.assign({ ts: TODAY, dol: 13, weight: 1600, fluid: 150, gir: 7, pro: 2, kcal: 42, na: 2, k: 2.5,
  ca: 0, p: 0, enVolPerKg: 0, route: 'TPN central', status: 'draft', constantsVersion: '2026-11-18.1',
  calcInput: { wtG: 1600, tpnWtG: 1600, stops: [] } }, extra || {});
const sheetsNow = (g) => JSON.stringify(['Patient_Registry', 'Daily_Log'].map(n => g.sheet(n).data));

T.section('§ 1 the sync sends the stored set', () => {
  const g = backend();
  seed(g, 'NF-A1'); seed(g, 'NF-A2', { currentBed: 'NICU 4' });
  g.set('NF-A2', 'Paediatric ');
  const by = Object.fromEntries(g.sync('doc').map(p => [p.sessionId, p.ruleSet]));
  T.eq('1.1 blank reads "", a stored set reads as stored, lower case', by, { 'NF-A1': '', 'NF-A2': 'paediatric' });
});

T.section('§ 2 data.js ruleSetKnown', () => {
  const f = typeof D.ruleSetKnown === 'function' ? D.ruleSetKnown : () => 'missing';
  const known = [null, {}, { ruleSet: '' }, { ruleSet: null }, { ruleSet: 'newborn' }, { ruleSet: ' Newborn' }];
  T.eq('2.1 known', known.map(f), known.map(() => true));
  const not = [{ ruleSet: 'paediatric' }, { ruleSet: 'x' }, { ruleSet: 0 }, { ruleSet: 'constructor' }];
  T.eq('2.2 not known', not.map(f), not.map(() => false));
});

T.section('§ 3 an order on an unknown stored set', () => {
  const g = backend();
  seed(g, 'NF-C1');
  g.set('NF-C1', 'paediatric');
  const before = sheetsNow(g);
  const rs = [['doc', 'newborn'], ['doc', 'paediatric'], ['admin', undefined]]
    .map(([who, s]) => g.as(who, { action: 'logDailyNutrition', sessionId: 'NF-C1', entry: ORDER({ ruleSet: s }) }));
  T.eq('3.1 refused whatever set the tab sends, admin too', rs.map(r => r.code), ['RuleSet', 'RuleSet', 'RuleSet']);
  T.ok('3.2 the message says this version does not hold the set', rs.every(r => /ยังไม่มีชุดเกณฑ์/.test(r.error || '')), rs);
  T.ok('3.3 nothing written', sheetsNow(g) === before);
});

T.section('§ 4 an admin edit keeps an unknown stored set', () => {
  const g = backend();
  seed(g, 'NF-D1');
  g.set('NF-D1', 'paediatric');
  const p = g.sync('admin').find(x => x.sessionId === 'NF-D1');
  const doc = g.as('doc', { action: 'updatePatient', patient: Object.assign({}, p, { diagnosis: 'x' }) });
  T.ok('4.1 a doctor is refused, and told why', !doc.ok && doc.code === 'RuleSet' && /ยังไม่มีชุดเกณฑ์/.test(doc.error || ''), doc);
  const adm = g.as('admin', { action: 'updatePatient', patient: Object.assign({}, p, { currentBed: 'NICU 9' }) });
  T.ok('4.2 an admin can still move the bed', adm.ok === true && g.row('NF-D1')[10] === 'NICU 9', adm);
  T.eq('4.3 …and V is unchanged', g.row('NF-D1')[V], 'paediatric');
  const o = g.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-D1', entry: ORDER() });
  T.eq('4.4 …so an order is still refused', o.code, 'RuleSet');
});

// The set itself does not exist yet, so § 5 stands one in: _ruleSetOf answers "paediatric" for a child
// admitted at 28 days or more, and the list of known sets holds it.
function withSecondSet(g) {
  g.sb.RULE_SETS_GS.push('paediatric');
  g.sb._ruleSetOf = (dob, adm) => {
    const a = g.sb._fmtDate(dob), b = g.sb._fmtDate(adm);
    return a && b && (Date.parse(b) - Date.parse(a)) / 86400000 >= 28 ? 'paediatric' : 'newborn';
  };
  return g;
}
const OLD = { dob: addDays(TODAY, -60), admissionDate: DOB };
T.section('§ 5 the switch PAED_ENABLED', () => {
  const states = [['absent', null], ['"false"', 'false'], ['"TRUE"', 'TRUE'], ['"1"', '1'], ['blank', '']];
  for (const [name, v] of states) {
    const g = withSecondSet(backend());
    if (v !== null) g.prop('PAED_ENABLED', v);
    const r = g.as('doc', { action: 'registerPatient', isNew: true, patient: reg('NF-500001', OLD) });
    T.ok(`5.1 ${name}: a new registration on the set is refused, nothing written`, !r.ok && r.code === 'RuleSetClosed' && !g.row('NF-500001'), r);
  }
  const g = withSecondSet(backend());
  const nb = g.as('doc', { action: 'registerPatient', isNew: true, patient: reg('NF-500002') });
  T.ok('5.2 closed: a newborn registers', nb.ok === true, nb);
  T.ok('5.3 closed: a newborn order saves', g.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-500002', entry: ORDER() }).ok === true);
  const p = g.sync('admin').find(x => x.sessionId === 'NF-500002');
  const move = g.as('admin', { action: 'updatePatient', base: p, patient: Object.assign({}, p, { dob: OLD.dob }) });
  T.ok('5.4 closed: an admin edit that moves a record onto the set is refused', !move.ok && move.code === 'RuleSetClosed'
    && g.row('NF-500002')[V] === 'newborn', move);
  g.prop('PAED_ENABLED', 'true');
  const open = g.as('doc', { action: 'registerPatient', isNew: true, patient: reg('NF-500003', Object.assign({ currentBed: 'SCN 8', bw: 1800 }, OLD)) });
  T.ok('5.5 open: it registers, with its set in V', open.ok === true && g.row('NF-500003')[V] === 'paediatric', open);
  const saved = g.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-500003', entry: ORDER({ ruleSet: 'paediatric' }) });
  T.ok('5.6 open: its order saves', saved.ok === true, saved);
  g.prop('PAED_ENABLED', 'false');
  const before = sheetsNow(g);
  const shut = [
    { action: 'logDailyNutrition', sessionId: 'NF-500003', entry: ORDER({ ts: addDays(TODAY, -1), ruleSet: 'paediatric' }) },
    { action: 'updateDailyNutrition', sessionId: 'NF-500003', entryId: saved.entryId, expectedLastModified: saved.lastModified, entry: ORDER({ ruleSet: 'paediatric' }) },
    { action: 'publishLog', sessionId: 'NF-500003', entryId: saved.entryId, expectedLastModified: saved.lastModified },
  ].map(b => g.as('doc', b));
  T.eq('5.7 closed again: save, update and Submit are refused', shut.map(r => r.code), shut.map(() => 'RuleSetClosed'));
  T.ok('5.8 …nothing written', sheetsNow(g) === before);
  const q = g.sync('doc').find(x => x.sessionId === 'NF-500003');
  const bed = g.as('doc', { action: 'updatePatient', base: q, patient: Object.assign({}, q, { currentBed: 'SCN 9' }) });
  T.ok('5.9 closed: a child already on the set can still change bed', bed.ok === true, bed);
  // Vera, 2026-12-23: an infant registered before the second set existed, whose dates now derive it.
  for (const v of ['newborn', '']) for (const who of ['doc', 'admin']) {
    const h = withSecondSet(backend());
    seed(h, 'NF-E1', OLD); h.set('NF-E1', v);
    const e = h.sync(who).find(x => x.sessionId === 'NF-E1');
    const m = h.as(who, { action: 'updatePatient', base: e, patient: Object.assign({}, e, { currentBed: 'NICU 9' }) });
    T.ok(`5.9b closed: V "${v}", ${who} moves the bed, V stays`, m.ok === true && h.row('NF-E1')[10] === 'NICU 9' && (h.row('NF-E1')[V] || '') === v, m);
  }
  const c = withSecondSet(backend());
  seed(c, 'NF-E3', Object.assign({}, OLD, { dob: '' }));
  const e3 = c.sync('doc').find(x => x.sessionId === 'NF-E3');
  // The app fills a missing date of birth in and sends it with the first edit.
  const fill = c.as('doc', { action: 'updatePatient', base: e3, patient: Object.assign({}, e3, { dob: OLD.dob, currentBed: 'NICU 9' }) });
  T.ok('5.9d closed: a blank date of birth filled in does not hold up a bed move', fill.ok === true && c.row('NF-E3')[10] === 'NICU 9' && !c.row('NF-E3')[V], fill);
  const shutBlank = c.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-E3', entry: ORDER() });
  T.ok('5.9e closed: its order says the set is not open yet, on paper', shutBlank.code === 'RuleSetClosed', shutBlank);
  const b = withSecondSet(backend());
  b.prop('PAED_ENABLED', 'true');
  seed(b, 'NF-E2', OLD);
  const blank = b.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-E2', entry: ORDER({ ruleSet: 'paediatric' }) });
  T.ok('5.9c open: a blank V takes no order of the second set, so parking can never miss one', !blank.ok && blank.code === 'RuleSet', blank);
  T.ok('5.10 a switch that cannot be read is closed', typeof g.sb._paedEnabled === 'function'
    && (() => { g.prop('PAED_ENABLED', 'true'); g.env.propsThrow = true; try { return g.sb._paedEnabled() === false; } finally { g.env.propsThrow = false; } })());
});

T.section('§ 6 parking rows', () => {
  const g = backend();
  seed(g, 'NF-P1'); seed(g, 'NF-P2', { currentBed: 'NICU 4' }); seed(g, 'NF-P3', { currentBed: 'NICU 5' }); seed(g, 'NF-P4', { currentBed: 'NICU 6' });
  g.set('NF-P1', 'newborn'); g.set('NF-P2', 'paediatric'); g.set('NF-P4', 'paediatric');
  // Columns after V, as a later release adds them, travel with the row.
  g.row('NF-P2')[22] = 'later-W'; g.row('NF-P2')[24] = '28d-44w-v1';
  g.sheet('Patient_Registry').data[0][V] = 'ruleSet';
  g.sheet('Patient_Registry').data[0][24] = 'ruleLine';
  const norm = (r) => { const o = Array.from(r, v => (v == null ? '' : v)); while (o[o.length - 1] === '') o.pop(); return JSON.stringify(o); };
  const original = norm(g.row('NF-P2'));
  const ids = () => g.rows('Patient_Registry').map(r => r[0]).filter(Boolean);
  const parked = () => (g.sheet(PARKED) ? g.rows(PARKED).map(r => r[0]).filter(Boolean) : null);
  const before = sheetsNow(g);
  const dry = g.sb.parkOlderChildRows();
  T.eq('6.1 a dry run counts two and writes nothing', [dry.applied, dry.toPark, sheetsNow(g) === before, parked()], [false, 2, true, null]);
  const done = g.sb.applyParkOlderChildRows();
  T.eq('6.2 the two rows move; blank and newborn stay', [done.parked, ids(), parked()], [2, ['NF-P1', 'NF-P3'], ['NF-P2', 'NF-P4']]);
  T.eq('6.3 the parked row is the registry row, later columns included',
    norm(g.rows(PARKED).find(r => r[0] === 'NF-P2')), original);
  T.eq('6.4 the parked tab carries the registry header', norm(g.sheet(PARKED).data[0]), norm(g.sheet('Patient_Registry').data[0]));
  T.eq('6.5 no ward device sees them, an admin neither', g.sync('admin').map(p => p.sessionId), ['NF-P1', 'NF-P3']);
  T.eq('6.6 again: nothing to do', g.sb.applyParkOlderChildRows().parked, 0);
  const audit = g.rows('Audit_Log').filter(r => /^parkPatientRow/.test(r[1])).map(r => r[2]);
  T.eq('6.7 each move is audited', audit.sort(), ['NF-P2', 'NF-P4']);
  T.ok('6.8 the result and the log name no infant', !/NF-P|ทด|NICU/.test(JSON.stringify([dry, done]) + JSON.stringify(g.env.logs)));
  // NICU 6 is taken while NF-P4 is parked, so it stays parked; NF-P2 comes back.
  seed(g, 'NF-P5', { currentBed: 'NICU 6' });
  const dryBack = g.sb.unparkOlderChildRows();
  T.eq('6.9 unpark, dry run', [dryBack.applied, dryBack.toUnpark, dryBack.bedTaken, parked().length], [false, 1, 1, 2]);
  const back = g.sb.applyUnparkOlderChildRows();
  T.eq('6.10 unpark: one back, the taken bed waits', [back.unparked, back.bedTaken, ids(), parked()], [1, 1, ['NF-P1', 'NF-P3', 'NF-P5', 'NF-P2'], ['NF-P4']]);
  T.eq('6.11 the row is as it was', norm(g.row('NF-P2')), original);
  // An id drawn again while its first owner was parked: neither row is touched.
  seed(g, 'NF-P4', { currentBed: 'NICU 7' });
  const clash = g.sb.applyUnparkOlderChildRows();
  T.eq('6.12 an id in both tabs is left alone and counted', [clash.unparked, clash.idTaken, parked()], [0, 1, ['NF-P4']]);
});

T.section('§ 6b a run that stops half-way loses no row', () => {
  const g = backend();
  seed(g, 'NF-Q1'); seed(g, 'NF-Q2', { currentBed: 'NICU 4' });
  g.set('NF-Q1', 'paediatric'); g.set('NF-Q2', 'paediatric');
  const reg0 = g.sheet('Patient_Registry');
  const all = () => new Set([...g.rows('Patient_Registry'), ...(g.sheet(PARKED) ? g.rows(PARKED) : [])].map(r => r[0]).filter(Boolean));
  reg0.throwOn.deleteRow = { skip: 1, once: true };
  let threw = false;
  try { g.sb.applyParkOlderChildRows(); } catch (e) { threw = true; }
  T.ok('6b.1 the failure is thrown, both rows still exist somewhere', threw && all().size === 2, [...all()]);
  g.sb.applyParkOlderChildRows();
  T.eq('6b.2 run again: each parked once', g.rows(PARKED).map(r => r[0]).filter(Boolean).sort(), ['NF-Q1', 'NF-Q2']);
  g.sheet(PARKED).throwOn.deleteRow = { skip: 1, once: true };
  try { g.sb.applyUnparkOlderChildRows(); } catch (e) { /* run again below */ }
  T.ok('6b.3 unpark stopped half-way: both rows still exist', all().size === 2);
  g.sb.applyUnparkOlderChildRows();
  const reg1 = g.rows('Patient_Registry').map(r => r[0]).filter(Boolean).sort();
  T.eq('6b.4 run again: each back once, none left parked', [reg1, g.rows(PARKED).filter(r => r[0]).length], [['NF-Q1', 'NF-Q2'], 0]);
  g.env.lockTimeout = true;
  let busy = false;
  try { g.sb.applyParkOlderChildRows(); } catch (e) { busy = true; }
  g.env.lockTimeout = false;
  T.ok('6b.5 no lock, no move', busy && g.rows('Patient_Registry').length === 2);
  T.ok('6b.6 the nightly backup judges the parked tab', g.sb.BACKUP_DATA_TABS.indexOf(PARKED) >= 0);
});

T.section('§ 7 the payload contract an older half relies on', () => {
  const g = backend();
  seed(g, 'NF-K1');
  const before = sheetsNow(g);
  const bad = ['', null, undefined].map(dol => g.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-K1', entry: ORDER({ dol }) }));
  T.ok('7.1 an order without a DOL is refused', bad.every(r => !r.ok && /DOL/.test(r.error || '')), bad);
  const heavy = g.as('doc', { action: 'logDailyNutrition', sessionId: 'NF-K1', entry: ORDER({ weight: 8001 }) });
  T.ok('7.2 an order above 8,000 g is refused', !heavy.ok, heavy);
  const noBw = g.as('doc', { action: 'registerPatient', isNew: true, patient: reg('NF-700001', { bw: '' }) });
  const noGa = g.as('doc', { action: 'registerPatient', isNew: true, patient: reg('NF-700002', { ga: '' }) });
  T.ok('7.3 a registration without a birth weight or a GA is refused', !noBw.ok && !noGa.ok, [noBw, noGa]);
  T.ok('7.4 nothing written', sheetsNow(g) === before);
});

// ── The app ──
// review-0917-boot reads the tree it sits in, so against another tree this file uses that tree's copy.
const { boot, mkPatient, TODAY: APP_TODAY, DIR } = require(path.join(TREE, 'test', 'review-0917-boot.cjs'));
const CV = fs.readFileSync(DIR + 'data.js', 'utf8').match(/const CONSTANTS_VERSION = "([^"]+)"/)[1];
const CI = { curWtG: 900, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 130, ioOutput: 60, drainContent: 0,
  totalTPN_mL: 110, dexPct: 12.5, aaPerKg: 3, lipidPerKg: 3, naCl: 2, kCl: 1, caPerKg: 60, glycophosP: 1, constantsVersion: CV };
const order = (entryId, extra) => ({ entryId, lastModified: APP_TODAY + 'T02:00:00.000Z', ts: APP_TODAY, dol: 5,
  weight: 900, ioInput: 130, ioOutput: 60, drainContent: 0, status: 'submitted', calcInput: CI, ...extra });
const settle = async (t, n = 6) => { for (let i = 0; i < n; i++) await t.flush(); };
const nav = (label) => [...document.querySelectorAll('.rail-item')].find(b => b.textContent.includes(label));

(async () => {
  console.log('\n── § 8 the app ──');
  const t = boot({ patients: [
    mkPatient({ sessionId: 'KN-1', name: 'KN', initials: 'KN', currentBed: 'NICU 1', ruleSet: 'newborn' }),
    mkPatient({ sessionId: 'UK-1', name: 'UK', initials: 'UK', currentBed: 'NICU 2', ruleSet: 'paediatric' }),
  ], log: { 'KN-1': [order('e-kn')], 'UK-1': [order('e-uk', { gir: 14, pro: 1 })] } });
  t.quiet();
  t.window.print = () => {};
  await t.start();
  await settle(t);
  const A = window.NEOFEED_DATA;
  const uk = { sessionId: 'UK-1', status: 'Active', ruleSet: 'paediatric', currentBed: 'NICU 2', bw: 900, ga: 28, dob: APP_TODAY, admissionDate: APP_TODAY, weights: [] };
  T.eq('8.1 one alert, critical, and none graded on newborn bands', global.computeAlerts(uk, [order('e', { gir: 14, pro: 1 })]).map(a => [a.id, a.level]), [['rule-set-unknown', 'crit']]);
  const wr = A.wardTpnRow(uk, [order('e', { gir: 14, pro: 1 })], APP_TODAY);
  T.eq('8.2 TPN ทั้งหอ: one flag', wr && wr.flags.map(f => [f.key, f.level]), [['ruleSet', 'crit']]);
  T.ok('8.3 a discharged one raises nothing', global.computeAlerts({ ...uk, status: 'Discharged' }, []).length === 0);
  const openInfant = async (re) => {
    await t.click(nav('Patients')); await settle(t);
    if (!document.querySelector('.patient-table tbody tr')) await t.pickWard('NICU');
    await t.openPatientRow(re); await settle(t);
  };
  const notice = () => !!document.querySelector('.rule-set-unknown');
  await openInfant(/UK/);
  for (const label of ['Dashboard', 'Calculator', 'Growth chart', 'Alerts']) {
    const b = nav(label);
    if (b) { await t.click(b); await settle(t); }
    T.ok(`8.4 ${label}: the notice, no page`, !!b && notice() && !document.getElementById('print-form') && !document.querySelector('.calc-grid, .fenton-print'));
  }
  T.ok('8.5 the lock is never asked for', !t.server.calls.some(c => c.action === 'acquireLogLock' && c.sessionId === 'UK-1'));
  await openInfant(/KN/);
  await t.click(nav('Calculator')); await settle(t);
  T.ok('8.6 a newborn opens as before', !notice() && /TPN/.test(document.body.textContent));

  console.log('\n── § 9 Print ทั้งหมด ──');
  await t.click(nav('Patients')); await settle(t);
  if (t.btn(/เปลี่ยน ward/)) await t.click(t.btn(/เปลี่ยน ward/));
  await settle(t);
  const gate = [...document.querySelectorAll('.ward-gate .ward-print')].find(b => b.getAttribute('aria-label').startsWith('Print order NICU'));
  T.ok('9.0 the ward gate', !!gate);
  if (gate) {
    await t.click(gate); await settle(t);
    await t.click(document.querySelector('.page-head.print-head > .print-all'));
    for (let i = 0; i < 120 && !document.querySelector('.print-batch'); i++) await t.flush(30);
    await settle(t);
    const sheets = [...document.querySelectorAll('.print-batch > .print-batch-sheet')].map(s => s.getAttribute('data-session-id'));
    T.eq('9.1 only the newborn sheet is collected', sheets, ['KN-1']);
    T.ok('9.2 the other is named with the reason', /UK/.test(document.querySelector('.print-batch-skipped')?.textContent || '')
      && /ชุดเกณฑ์/.test(document.querySelector('.print-batch-skipped')?.textContent || ''), document.querySelector('.print-batch-skipped')?.textContent);
  }
  T.done();
})().catch(e => { console.error(e); process.exit(1); });
