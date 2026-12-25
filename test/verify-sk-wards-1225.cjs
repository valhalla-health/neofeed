// verify-sk-wards-1225.cjs — the first wards of สก. (Pp, 2026-12-25): สก 15A, สก 6 with IPCCU, and PICU, beds
// 1–10 (IPCCU 1–4), under the newborn rules, with no child past the newborn age line registered there.
//
//   § 1  data.js: the rows, the bed labels people read, search, next free bed, the entry lock left to NICU and SCN
//   § 2  the age line, on the spec's edge days, the same answer in data.js and gas-backend.gs
//   § 3  the backend: an older child is refused on สก. and taken on NICU as before; a date or GA edit cannot make one;
//        a move into สก. is allowed; a doctor holds only the wards given
//   § 4  applySkWardsGrant: every doctor gets สก.'s wards and keeps their own; nobody else changes; audited
//   § 5  the dead space the TPN room has not given: none is guessed, and its sticker says why it cannot print
//   § 6  screens: สก. opens its wards, New session starts on the ward tapped, an older child cannot be registered
//   § 7  the Calculator: the dead space is typed for each order there, never carried from a NICU order
//
// Made-up infants and accounts. § 6 needs the jsdom set in test/README.md.
//
// NEGATIVE CONTROL — red against the tree before the wards (3c38a25):
//   git archive 3c38a25 | tar -x -C /tmp/before-sk && NEOFEED_TREE=/tmp/before-sk node test/verify-sk-wards-1225.cjs
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const W = require('./ward-screens.cjs');
const { boot, recorder, wardToday, addDays } = require('./gas-vm-sandbox.cjs');
const TREE = path.resolve(process.env.NEOFEED_TREE || path.join(__dirname, '..'));
const read = (f) => fs.readFileSync(path.join(TREE, f), 'utf8');
const T = recorder('THE FIRST WARDS OF สก.');
const box = { console, Math, Date, JSON, Intl }; box.window = box; box.globalThis = box;
vm.createContext(box); vm.runInContext(read('data.js'), box, { filename: 'data.js' });
const D = box.NEOFEED_DATA;
const SK = ['SK15A', 'SK6', 'PICU'];
const TODAY = wardToday();
const PWD = 'Sk-Ward-Password-1';

if (typeof D.bedLabelOf !== 'function') { T.ok('0 data.js holds the wards of สก.', false); T.done(); process.exit(1); }

T.section('§ 1 the rows and the bed labels', () => {
  T.eq('1.1 NICU, SCN, then the three', D.WARDS.map(w => w.key), ['NICU', 'SCN', ...SK]);
  T.eq('1.2 ten beds each, and IPCCU\'s four on สก 6', SK.map(k => D.BED_OPTIONS.filter(b => D.wardGroup(b) === k).length), [10, 14, 10]);
  T.eq('1.3 beds as people read them', ['SK15A 1', 'SK6 10', 'IPCCU 2', 'PICU 3', 'NICU 1', 'iso 1-2', 'SCN 30', 'OR 1', ''].map(D.bedLabelOf),
    ['สก 15A-1', 'สก 6-10', 'IPCCU-2', 'PICU-3', 'NICU 1', 'iso 1-2', 'SCN 30', 'OR 1', '']);
  T.eq('1.4 สก 6 and IPCCU are one ward', ['SK6 1', 'IPCCU 1', 'sk6-2', 'ipccu-3'].map(b => [D.normalizeBed(b), D.wardGroup(b)]),
    [['SK6 1', 'SK6'], ['IPCCU 1', 'SK6'], ['SK6 2', 'SK6'], ['IPCCU 3', 'SK6']]);
  T.eq('1.5 the next free bed', D.nextFreeBed([{ sessionId: 'a', status: 'Active', currentBed: 'SK15A 1' }], 'SK15A'), 'SK15A 2');
  const ps = [{ sessionId: 'NF-1', name: 'กข คง', status: 'Active', currentBed: 'SK15A 4' }, { sessionId: 'NF-2', name: 'จฉ ชซ', status: 'Active', currentBed: 'SCN 4' }];
  T.eq('1.6 a search for "สก 15A" or "SK15A" finds the bed', ['สก 15A', 'sk15a'].map(q => D.searchPatients(ps, q).hits.map(p => p.sessionId)), [['NF-1'], ['NF-1']]);
  T.eq('1.7 the Need Entry lock stays on NICU and SCN', [...D.ENTRY_LOCK.wards], ['NICU', 'SCN']);
});

// [name, dob, admit, ga, past the line]
const EDGE = [
  ['term, 27 days', '2027-01-05', '2027-02-01', 39, false],
  ['term, 28 days', '2027-01-04', '2027-02-01', 39, true],
  ['GA 28+0, PMA 43+6', '2027-02-10', '2027-06-01', 28, false],
  ['GA 28+0, PMA 44+0', '2027-02-09', '2027-06-01', 28, true],
  ['GA 36+6, 40 days', '2027-01-01', '2027-02-10', 36.6, false],
  ['GA 37+0, 40 days', '2027-01-01', '2027-02-10', 37, true],
  ['born today', '2027-01-01', '2027-01-01', 39, false],
  ['three years old', '2024-01-01', '2027-02-10', 39, true],
  ['three years old, born at 28 weeks', '2024-01-01', '2027-02-10', 28, true],
  ['no date of birth', '', '2027-02-10', 39, null],
];
function backend() {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  g.tok = {};
  for (const [who, role, wards] of [['admin', 'admin', ''], ['doc', 'doctor', 'NICU,SCN'], ['sk', 'doctor', 'SK15A'], ['nurse', 'nurse', 'NICU']]) {
    g.addStaff(who + '@kcmh.test', role, PWD, { wards });
    g.tok[who] = g.session(who + '@kcmh.test', role);
  }
  g.as = (who, body) => g.post(Object.assign({ token: g.tok[who] }, body));
  return g;
}
const rec = (sid, bed, age, over) => Object.assign({ sessionId: sid, name: 'กข คง', initials: 'กค', bw: 3000 + Number(sid.slice(-2)), ga: 39, sex: 'girls',
  dob: addDays(TODAY, -age), admissionDate: TODAY, twinSuffix: '', status: 'Active', currentBed: bed, diagnosis: 'x', weights: [{ dol: 1, w: 3000 }],
  lengths: [], hcs: [], bedHistory: [], statusDate: '', multiplesCount: 0 }, over || {});
const row = (g, sid) => g.rows('Patient_Registry').find(r => r[0] === sid);

T.section('§ 2 the age line', () => {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  T.eq('2.1 data.js on the edge days', EDGE.map(e => [e[0], D.pastNewbornLine(e[1], e[2], e[3])]), EDGE.map(e => [e[0], e[4]]));
  T.eq('2.2 the backend, the same', EDGE.map(e => [e[0], g.sb._pastNewbornLine(e[1], e[2], e[3])]), EDGE.map(e => [e[0], e[4]]));
  let bad = 0;
  for (let ga = 22; ga <= 43; ga++) for (let d = 0; d < 7; d += 2) for (let age = 0; age < 170; age++) {
    const dob = addDays('2027-06-30', -age), x = ga + d / 10;
    const want = age >= 28 && !(ga < 37 && ga * 7 + d + age < 308);
    if (D.pastNewbornLine(dob, '2027-06-30', x) !== want || (age % 9 === 0 && g.sb._pastNewbornLine(dob, '2027-06-30', x) !== want)) bad++;
  }
  T.eq('2.3 every GA and age up to 170 days, against the rule written out', bad, 0);
  T.eq('2.4 the two messages are one', g.sb.OLDER_CHILD_MSG, D.OLDER_CHILD_MSG);
  T.eq('2.5 only a ward of สก. asks', ['NICU 1', 'SCN 1', 'SK15A 1', 'PICU 1'].map(b => !!D.olderChildStop({ currentBed: b, dob: '2024-01-01', admissionDate: '2027-02-10', ga: 39 })), [false, false, true, true]);
});

T.section('§ 3 the backend', () => {
  const g = backend();
  const add = (who, p) => g.as(who, { action: 'registerPatient', isNew: true, patient: p });
  const young = add('sk', rec('NF-410001', 'SK15A 1', 5));
  T.ok('3.1 a 5-day-old is registered on สก 15A', !young.error && row(g, 'NF-410001')[10] === 'SK15A 1', young);
  for (const k of SK) {
    const r = add('admin', rec('NF-410002', k + ' 2', 40));
    T.ok(`3.2 a 40-day-old term infant is refused on ${k}, an admin's too`, r.code === 'OlderChild' && !row(g, 'NF-410002'), r);
  }
  g.props.set('PAED_ENABLED', 'true');
  T.ok('3.3 …and with PAED_ENABLED on', add('admin', rec('NF-410002', 'PICU 2', 40)).code === 'OlderChild');
  const nicu = add('doc', rec('NF-410003', 'NICU 3', 40));
  T.ok('3.4 NICU takes the same child, as before', !nicu.error && !!row(g, 'NF-410003'), nicu);
  const scoped = add('sk', rec('NF-410004', 'PICU 4', 5));
  T.ok('3.5 a doctor of สก 15A alone cannot register on PICU', scoped.code === 'WardScope' && !row(g, 'NF-410004'), scoped);
  const edit = (who, p, base) => g.as(who, { action: 'updatePatient', patient: p, base });
  const was = rec('NF-410001', 'SK15A 1', 5);
  const older = edit('admin', rec('NF-410001', 'SK15A 1', 60), was);
  T.ok('3.6 an edit of the date of birth cannot make an older child on สก.', older.code === 'OlderChild' && String(row(g, 'NF-410001')[6]) !== addDays(TODAY, -60), older);
  const pre = add('admin', rec('NF-410006', 'SK15A 6', 40, { ga: 30 }));
  const ga = edit('admin', rec('NF-410006', 'SK15A 6', 40), rec('NF-410006', 'SK15A 6', 40, { ga: 30 }));
  T.ok('3.6b …nor can an edit of the GA', !pre.error && ga.code === 'OlderChild' && Number(row(g, 'NF-410006')[4]) === 30, [pre, ga]);
  const dx = edit('sk', rec('NF-410001', 'SK15A 1', 5, { diagnosis: 'y' }));
  const ip = add('admin', rec('NF-410008', 'IPCCU 4', 3));
  T.ok('3.6c IPCCU 4 is a bed of สก 6', !ip.error && row(g, 'NF-410008')[10] === 'IPCCU 4' && g.sb._patientWardOfRow(row(g, 'NF-410008')) === 'SK6', ip);
  T.ok('3.7 any other edit there saves', !dx.error && row(g, 'NF-410001')[11] === 'y', dx);
  const moved = edit('doc', rec('NF-410003', 'SK6 1', 40, { bedHistory: [{ bed: 'NICU 3', date: TODAY, at: new Date().toISOString() }] }));
  T.ok('3.8 an infant already on NICU may be moved to สก.', !moved.error && row(g, 'NF-410003')[10] === 'SK6 1', moved);
  const on6 = rec('NF-410003', 'SK6 1', 40, { bedHistory: [{ bed: 'NICU 3', date: TODAY, at: new Date().toISOString() }] });
  const fix = edit('admin', { ...on6, dob: addDays(TODAY, -38) }, on6);
  T.ok('3.8b …and a wrong date of birth corrected there, though past the line either way', !fix.error, fix);
  const older3 = edit('admin', { ...on6, dob: addDays(TODAY, -1100) }, { ...on6, dob: addDays(TODAY, -38) });
  T.ok('3.8d …but not to a child older still', older3.code === 'OlderChild', older3);
  add('admin', rec('NF-410007', 'OR 1', 40));
  const noWard = edit('admin', rec('NF-410007', 'SK6 6', 40), rec('NF-410007', 'OR 1', 40));
  T.ok('3.8c an older child on no ward cannot come in by a bed move', noWard.code === 'OlderChild' && row(g, 'NF-410007')[10] === 'OR 1', noWard);
  const taken = add('admin', rec('NF-410005', 'SK15A 1', 3));
  T.ok('3.9 a taken bed is named as people read it', /สก 15A-1/.test(String(taken.error)), taken);
});

T.section('§ 3b the QI figures stay the newborn unit\'s', () => {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  T.eq('3b.1 QI counts NICU and SCN only; the usage counts name every ward', [[...g.sb.QI_SUBMIT_WARDS], [...g.sb.USAGE_WARDS]],
    [['NICU', 'SCN'], ['NICU', 'SCN', ...SK, 'other']]);
});

T.section('§ 4 every doctor in the Staff sheet gets สก.', () => {
  const g = backend();
  g.addStaff('blank@kcmh.test', 'doctor', PWD, { wards: '' });
  const staff = g.sheet('Staff').data;
  const col = staff[0].indexOf('wards');
  const cells = () => Object.fromEntries(staff.slice(1).map(r => [r[0].split('@')[0], String(r[col] || '')]));
  const before = cells();
  const dry = g.sb.grantSkWards();
  T.eq('4.1 the dry run counts and changes nothing', [dry.applied, dry.doctors, dry.staffRowsToChange.length, cells()], [false, 3, 3, before]);
  const rows = g.sheet('Audit_Log').data.length;
  const res = g.sb.applySkWardsGrant();
  T.eq('4.2 doctors hold their wards and สก.\'s; admin and nurse are as they were', cells(),
    { admin: '', doc: 'NICU,SCN,SK15A,SK6,PICU', sk: SK.join(','), nurse: 'NICU', blank: SK.join(',') });
  T.eq('4.3 an audit row for each', [res.changed, g.sheet('Audit_Log').data.length - rows], [3, 3]);
  T.eq('4.4 run again: nothing to do', [g.sb.applySkWardsGrant().changed, g.sheet('Audit_Log').data.length - rows], [0, 3]);
  T.ok('4.5 the log names no account', !/@kcmh/.test(g.env.logs.join('\n')));
  const r = g.as('doc', { action: 'registerPatient', isNew: true, patient: rec('NF-420001', 'PICU 1', 2) });
  T.ok('4.6 the doctor\'s next request uses the new wards', !r.error, r);
});

T.section('§ 5 what the TPN room has not given', () => {
  const p = (b) => ({ currentBed: b });
  T.eq('5.1 no dead space is filled in on สก.; NICU and SCN start at 30', ['NICU 1', 'SCN 1', ...SK.map(k => k + ' 1')].map(b => [D.defaultDeadVolFor(p(b)), D.deadVolPending(p(b))]),
    [[30, false], [30, false], [0, true], [0, true], [0, true]]);
  const C = W.loadCore ? W.loadCore(read('tpn-room-core.js')) : null;
  if (C) T.eq('5.2 the room reads the bed as people do, with no sticker ward', [C.bedText('SK15A 1'), C.bedText('IPCCU 2'), C.wardLabel('SK15A 1'), C.bedText('NICU 1'), C.wardLabel('NICU 1')], ['สก 15A-1', 'IPCCU-2', '', 'NICU 1', '9B2(NICU)']);
  const WT = require(path.join(TREE, 'tools', 'ward-table.cjs'));
  const bad = (r) => { const b = { console, Math, Date, JSON, Intl }; b.window = b; b.globalThis = b; vm.createContext(b); vm.runInContext(WT.plantWard(read('data.js'), r), b); return WT.validate(b.NEOFEED_DATA).length > 0; };
  T.eq('5.3 a half-filled pending row, and a prefix that reads as another ward\'s bed, are refused', [
    bad('{ key: "XA", label: "X", sub: "x", tpnPending: true, stickerLabel: "", beds: [{ prefix: "XA", count: 1 }], deadVolMl: 30 },'),
    bad('{ key: "SK61", label: "X", sub: "x", stickerLabel: "x", beds: [{ prefix: "SK61", count: 1 }], deadVolMl: 30 },')], [true, true]);
});

(async () => {
  console.log('\n── § 6 screens ──');
  const m = W.mount({ root: TREE });
  const { G, h, render, flush, probe, window } = m;
  const today = m.D.todayLocal();
  const infants = [...W.patients(today).filter(p => m.D.patientWard(p) !== 'other'), { ...W.patients(today)[0], sessionId: 'NF-900077', currentBed: 'SK15A 3' }];
  const noop = () => {};
  const picks = [];
  const gate = (wards, role) => render(h(G.WardGate, { key: String(role) + wards, patients: infants, log: {}, today, onPick: (w) => picks.push(w), onPrintList: noop, wards, role }));
  const tiles = () => [...probe().querySelectorAll('.ward-gate .ward-tile')].map(t => W.norm(t.firstElementChild));
  const sk = () => probe().querySelector('button.ward-sk');
  const tap = async (el) => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await flush(); };
  await gate(['NICU', 'SCN'], 'doctor');
  T.eq('6.1 a doctor with no ward of สก. sees no สก.', [tiles(), !!sk()], [['NICU', 'SCN'], false]);
  await gate(['NICU', 'SCN', ...SK], 'doctor');
  T.eq('6.2 closed at first, counting the infants inside', [tiles(), W.norm(sk())], [['NICU', 'SCN'], 'สก.3 วอร์ด · 1 active · 1 needs entry']);
  await tap(sk());
  T.eq('6.3 a tap opens the wards', tiles(), ['NICU', 'SCN', 'สก 15A', 'สก 6 / IPCCU', 'PICU']);
  T.ok('6.4 …with no list of wards to come, for a doctor', !probe().querySelector('.ward-soon-list'));
  await tap([...probe().querySelectorAll('.ward-tile')][2]);
  T.eq('6.5 a tap on สก 15A opens it', picks, ['SK15A']);
  await gate(['SK15A'], 'doctor');
  T.eq('6.6 an account with สก. alone finds it open', tiles(), ['สก 15A']);

  // Pinned wards: each account's own, first on the page, any number.
  window.localStorage.clear();
  const ALL = ['NICU', 'SCN', ...SK];
  const page = (email, wards = ALL, role = 'doctor') => render(h(G.WardGate, { key: email + role, patients: infants, log: {}, today, onPick: noop, onPrintList: noop, wards, role, userEmail: email }));
  const pin = (label) => [...probe().querySelectorAll('button.ward-pin')].find(b => b.getAttribute('aria-label') === `Pin ${label} ไว้บนสุด`);
  await page('a@kcmh.test');
  T.eq('6.15 no pin: the order as before', tiles(), ['NICU', 'SCN']);
  await tap(sk()); await tap(pin('PICU')); await tap(pin('SCN'));
  T.eq('6.16 PICU then SCN pinned: first, in that order, out of สก.', tiles(), ['PICU', 'SCN', 'NICU', 'สก 15A', 'สก 6 / IPCCU']);
  T.eq('6.17 the button says so', [pin('PICU').getAttribute('aria-pressed'), pin('NICU').getAttribute('aria-pressed')], ['true', 'false']);
  T.eq('6.17b a picture with no words, on the tile\'s corner and not inside its button', [W.norm(pin('PICU')) || '', !!pin('PICU').querySelector('svg'), !!pin('PICU').closest('.ward-tile')], ['', true, false]);
  await page('b@kcmh.test');
  T.eq('6.18 another account on the same PC has its own', tiles(), ['NICU', 'SCN']);
  await page('A@kcmh.test ');
  T.eq('6.19 the first account finds its pins again', tiles(), ['PICU', 'SCN', 'NICU']);
  await page('A@kcmh.test ', ['NICU', 'SCN']);
  T.eq('6.20 a pinned ward the account no longer holds is not shown', tiles(), ['SCN', 'NICU']);
  await page('a@kcmh.test'); await tap(pin('PICU')); await tap(pin('SCN'));
  T.eq('6.21 unpinned: as before', tiles(), ['NICU', 'SCN']);
  await tap(sk());
  for (const l of ['NICU', 'SCN', 'สก 15A', 'สก 6 / IPCCU', 'PICU']) await tap(pin(l));
  T.eq('6.22 all five pinned; สก. has nothing left to open', [tiles(), !!sk()], [['NICU', 'SCN', 'สก 15A', 'สก 6 / IPCCU', 'PICU'], false]);
  T.eq('6.23 what is kept: ward keys only', JSON.parse(window.localStorage.getItem('neofeed_wardpins_a@kcmh.test')), ALL);
  window.localStorage.setItem('neofeed_wardpins_a@kcmh.test', '{broken');
  await page('a@kcmh.test', ALL, 'admin');
  T.eq('6.24 a broken note is no pin', tiles(), ['NICU', 'SCN']);
  window.localStorage.clear();

  const form = async (ward) => { await render(h(G.NewPatientModal, { key: ward, patients: infants, ward, wards: ['NICU', 'SCN', ...SK], onClose: noop, onSubmit: noop })); };
  const field = (label) => [...probe().querySelectorAll('.field')].find(f => W.norm(f.querySelector('label')).startsWith(label));
  const set = async (el, v) => {
    const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); await flush();
  };
  const stop = () => W.norm(probe().querySelector('.older-child-stop'));
  await form('NICU');
  T.ok('6.7 from NICU, New session starts on a NICU bed', /^NICU /.test(field('Bed').querySelector('select').value));
  await form('SK15A');
  const bed = field('Bed').querySelector('select');
  T.eq('6.8 from สก 15A, on its first free bed, read as สก 15A-1', [bed.value, W.norm(bed.selectedOptions[0])], ['SK15A 1', 'สก 15A-1']);
  await set(field('GA').querySelector('select'), '39');
  T.eq('6.9 a newborn: nothing stops it', stop(), null);
  await set(field('DOL at admit').querySelector('input'), '41');
  T.eq('6.10 40 days old at term: stopped, in the server\'s words', stop(), m.D.OLDER_CHILD_MSG);
  T.ok('6.11 …and Register is off', [...probe().querySelectorAll('button')].find(b => /Register/.test(b.textContent)).disabled);
  await set(field('GA').querySelector('select'), '30');
  T.eq('6.12 the same age born at 30 weeks may be registered', stop(), null);

  // The admin's dashboard: NICU and SCN read as before until สก. holds an infant.
  const census = (ps) => { const c = G.buildCensus(ps, {}, today); return [c.wards.map(w => w.ward), c.total.capacity, c.total.active]; };
  const bedded = infants.slice(0, -1).filter(p => p.status === 'Active');
  T.eq('6.13 dashboard, no infant on สก.: NICU and SCN, 50 beds', census(bedded).slice(0, 2), [['NICU', 'SCN'], 50]);
  T.eq('6.14 …one on สก 15A: its card, its 10 beds, one more infant', census([...bedded, infants[infants.length - 1]]),
    [['NICU', 'SCN', 'SK15A'], 60, census(bedded)[2] + 1]);

  // ── § 7 the Calculator: a bag on สก. needs a dead space typed for it, never one carried from NICU ──
  console.log('\n── § 7 the dead space of an order ──');
  global.showToast = window.showToast = noop;
  const child = (bed) => ({ ...W.patients(today)[0], sessionId: 'NF-900077', currentBed: bed, bw: 3000, ga: 39, weights: [{ dol: 1, w: 3000 }, { dol: 13, w: 3000 }] });
  const order = (deadVol_mL, over) => ({ ts: m.D.addDaysToDateStr(today, -1), dol: 12, weight: 3000, route: 'TPN central', status: 'submitted', entryId: 'e-9', lastModified: 'z',
    calcInput: { noTpn: false, route: 'central', curWtG: 3000, fluidTargetPerKg: 120, otherIV_mL: 0, drug_mL: 0, ioInput: 300, ioOutput: 200, drainContent: 0,
      totalTPN_mL: 200, deadVol_mL, dexPct: 10, aaPerKg: 2, lipidPerKg: 1, lipidDripHours: 24 }, ...over });
  const todays = (dv) => order(dv, { ts: today, dol: 13 });
  const calc = async (props) => {
    window.localStorage.clear();
    await render(h(window.Calculator || G.Calculator, { key: Math.random(), dol: 13, editEntry: null, baselineEntry: null, previousEntry: null, userLabel: 'Dr T',
      userEmail: 'doc@kcmh.test', onLog: async () => ({ ok: true }), onUpdate: async () => ({ ok: true }), onSaved: noop, onWeightChange: noop, ...props }));
    for (const x of [...probe().querySelectorAll('.card-h.clickable')]) await tap(x);
  };
  const dead = () => field('ปริมาตรคาสาย').querySelector('input');
  const asks = () => /ยังกรอกไม่ครบ[^]*ปริมาตรคาสาย \(Step 3\)/.test(probe().textContent);
  await calc({ patient: child('SK15A 1'), baselineEntry: order(30) });
  T.eq('7.1 copied from a NICU order of 30 mL: nothing filled in, and it is asked for', [Number(dead().value) || 0, asks()], [0, true]);
  await set(dead(), '25');
  T.eq('7.2 typed: no longer asked for', asks(), false);
  await calc({ patient: child('NICU 1'), baselineEntry: order(30) });
  T.eq('7.3 on NICU the copy keeps its 30, as before', [Number(dead().value), asks()], [30, false]);
  await calc({ patient: child('NICU 1'), baselineEntry: order(0) });
  T.eq('7.4 …and a copied 0 starts at 30, as before', [Number(dead().value), asks()], [30, false]);
  await calc({ patient: child('SK15A 1'), editEntry: todays(0), nurseAccount: true });
  T.eq('7.5 a nurse, who cannot change the order, is not asked', asks(), false);
  await calc({ patient: child('SK15A 1'), editEntry: todays(0) });
  T.eq('7.6 a doctor on the same order is', asks(), true);

  // The order keeps the ward its dead space was typed for, so no time has to be compared.
  const forWard = (dv, ward, over) => { const e = todays(dv); return { ...e, ...over, calcInput: { ...e.calcInput, ...(ward ? { deadVolFor: ward } : {}) } }; };
  await calc({ patient: child('SK15A 1'), editEntry: forWard(30, '') });
  T.eq('7.7 today\'s NICU order, opened after the move: its 30 shows, and this ward\'s is asked for', [Number(dead().value), asks()], [30, true]);
  await tap([...field('ปริมาตรคาสาย').parentElement.querySelectorAll('button')].find(b => /^30\b/.test(W.norm(b))));
  T.eq('7.8 …30 pressed for this ward: taken', [Number(dead().value), asks()], [30, false]);
  await calc({ patient: child('SK15A 1'), editEntry: forWard(30, '', { status: 'draft' }) });
  T.eq('7.9 a draft kept on NICU is asked too', asks(), true);
  await calc({ patient: child('SK15A 1'), editEntry: forWard(25, 'SK15A') });
  T.eq('7.10 an order whose dead space was typed for this ward stands', [Number(dead().value), asks()], [25, false]);
  await calc({ patient: child('PICU 1'), editEntry: forWard(25, 'SK15A') });
  T.eq('7.11 …and is asked again on another ward of สก.', asks(), true);
  await calc({ patient: child('SK15A 1'), editEntry: forWard(30, ''), nurseAccount: true });
  T.eq('7.12 a nurse is still not asked', asks(), false);
  await calc({ patient: child('SCN 2'), baselineEntry: { ...order(25), calcInput: { ...order(25).calcInput, deadVolFor: 'SK15A' } } });
  T.eq('7.13 a copy on SCN of an order from สก. starts at 30', [Number(dead().value), asks()], [30, false]);
  await calc({ patient: child('NICU 4'), editEntry: forWard(25, 'SK15A') });
  T.eq('7.13b an order from สก. opened again on NICU is asked for NICU\'s', asks(), true);
  await set(dead(), '30');
  T.eq('7.13c …and typed, it is taken', asks(), false);
  const open = { key: 'moving', dol: 13, editEntry: null, baselineEntry: order(30), previousEntry: null, userLabel: 'Dr T', userEmail: 'doc@kcmh.test',
    onLog: async () => ({ ok: true }), onUpdate: async () => ({ ok: true }), onSaved: noop, onWeightChange: noop };
  await render(h(window.Calculator || G.Calculator, { ...open, patient: child('NICU 1') }));
  const before = asks();
  await render(h(window.Calculator || G.Calculator, { ...open, patient: child('SK15A 1') }));
  T.eq('7.14 the infant moves while the form is open: asked from then on', [before, asks()], [false, true]);
  // What is saved: the ward goes with a สก. order, and an NICU order gains no key.
  const sent = async (bed, dv) => {
    let out = null;
    await calc({ patient: child(bed), baselineEntry: order(30), onLog: async (e) => { out = e; return { ok: true, entryId: 'e-1', lastModified: 'l' }; } });
    if (dv) await set(dead(), dv);
    await tap(probe().querySelector('button.save-draft'));
    return out && [out.calcInput.deadVol_mL, 'deadVolFor' in out.calcInput ? out.calcInput.deadVolFor : null];
  };
  T.eq('7.15 saved on สก 15A with its ward', await sent('SK15A 1', '25'), [25, 'SK15A']);
  T.eq('7.16 saved on NICU as before', await sent('NICU 1'), [30, null]);
  T.done();
})().catch(e => { console.error(e); process.exit(1); });
