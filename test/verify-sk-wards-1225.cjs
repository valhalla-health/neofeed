// verify-sk-wards-1225.cjs — the wards of สก. The first (Pp, 2026-12-25): สก 15A, สก 6 with IPCCU, and PICU, beds
// 1–10 (IPCCU 1–4; สก 15A 1–20 since 2026-12-27), under the newborn rules, with no child past the newborn age line registered there. The other
// eight since 2026-12-26 (§ 9).
//
//   § 1  data.js: the rows, the bed labels people read, search, next free bed, the entry lock left to NICU and SCN
//   § 2  the age line, on the spec's edge days, the same answer in data.js and gas-backend.gs
//   § 3  the backend: an older child is refused on สก. and taken on NICU as before; a date or GA edit cannot make one;
//        a move into สก. is allowed; a doctor holds only the wards given
//   § 4  applySkWardsGrant: every doctor gets สก.'s wards and keeps their own; nobody else changes; audited
//   § 5  the dead space the TPN room has not given: none is guessed, and its sticker says why it cannot print
//   § 6  screens: สก. opens its wards, New session starts on the ward tapped, an older child cannot be registered
//   § 7  the Calculator: the dead space is typed for each order there, never carried from a NICU order
//   § 8  only a trial there ("ตอนนี้แค่ให้ลองคำนวณ"): the order never reaches the TPN room and never prints, and an
//        order Submitted on NICU before the move stays the room's
//   § 9  the rest of สก. (Pp, 2026-12-26: "เปิดวอร์ด สก. อื่นๆ ให้หมดเลย"): สก 18A, 18B, 17A, 17B, 16A, 16B, 15B and
//        14B, beds 1–10 each (สก 15B 1–20 since 2026-12-27), on the same terms as the first three
//        and with thirteen wards, a write whose version bump fails still reaches a doctor's next sync (9.12)
//
// Since 2026-12-29 (สก.'s request, Pp): the table is in สก.'s own order with สก CVT added, every run has beds 1–40,
// SK14B reads "สก 14 (Ped Surgery)" with beds "สก 14-n", and New session on a ward of สก. opens on เด็กโต. The forms
// below are its Newborn side, the form this file has always tested; the older child's is verify-sk-older-child-1229.cjs.
//
// Made-up infants and accounts. § 6 needs the jsdom set in test/README.md.
//
// NEGATIVE CONTROL — red against the tree before the wards (3c38a25):
//   git archive 3c38a25 | tar -x -C /tmp/before-sk && NEOFEED_TREE=/tmp/before-sk node test/verify-sk-wards-1225.cjs
// § 9 alone is red against the tree with the first three only (f22bccc), the same way.
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const W = require('./ward-screens.cjs');
const { boot, recorder, wardToday, addDays } = require('./gas-vm-sandbox.cjs');
const TREE = path.resolve(process.env.NEOFEED_TREE || path.join(__dirname, '..'));
const read = (f) => fs.readFileSync(path.join(TREE, f), 'utf8');
const T = recorder('THE WARDS OF สก.');
const box = { console, Math, Date, JSON, Intl }; box.window = box; box.globalThis = box;
vm.createContext(box); vm.runInContext(read('data.js'), box, { filename: 'data.js' });
const D = box.NEOFEED_DATA;
const SK = ['SK15A', 'SK6', 'PICU'];
// Beds 1–40 on every run of สก. (สก.'s request, 2026-12-29); 1–20 on สก 15A and สก 15B and 1–10 on the others before it.
const bedsOf = () => 40;
// The eight of 2026-12-26, in Pp's order: [key, label, former name, the label its beds read with when not the ward's].
const REST_ROWS = [['SK18A', 'สก 18A', 'เดิม 21C'], ['SK18B', 'สก 18B', 'เดิม 19C1'], ['SK17A', 'สก 17A', 'เดิม 28B'], ['SK17B', 'สก 17B', 'เดิม 19C2'],
  ['SK16A', 'สก 16A', 'เดิม 18C'], ['SK16B', 'สก 16B', 'Transplant'], ['SK15B', 'สก 15B', 'เดิม 15G1'], ['SK14B', 'สก 14 (Ped Surgery)', 'เดิม สก 14B', 'สก 14']];
const REST = REST_ROWS.map(r => r[0]);
// The table's order since 2026-12-29, as สก. listed its wards, and the name on each tile.
const ALL_SK = ['SK6', 'SK14B', 'SK15A', 'SK15B', 'SK16A', 'SK16B', 'SK17A', 'SK17B', 'SK18A', 'SK18B', 'SKCVT', 'PICU'];
const TILE = { SK6: 'สก 6 / IPCCU', SK14B: 'สก 14 (Ped Surgery)', SKCVT: 'สก CVT', PICU: 'PICU' };
const tileOf = (k) => TILE[k] || 'สก ' + k.slice(2);
const TODAY = wardToday();
const PWD = 'Sk-Ward-Password-1';

if (typeof D.bedLabelOf !== 'function') { T.ok('0 data.js holds the wards of สก.', false); T.done(); process.exit(1); }

T.section('§ 1 the rows and the bed labels', () => {
  T.eq('1.1 NICU, SCN, then สก.\'s twelve in its own order', D.WARDS.map(w => w.key), ['NICU', 'SCN', ...ALL_SK]);
  // Pp, 2026-12-27: "สก 15A คือ 15G2 เดิม สก 15B คือ 15G1 เดิม". The two former names were the other way round.
  T.eq('1.1b สก 15A is the former 15G2 and สก 15B the former 15G1', ['SK15A', 'SK15B'].map(k => (D.WARDS.find(w => w.key === k) || {}).sub),
    ['เดิม 15G2 เด็กโต · เตียง 1–40', 'เดิม 15G1 · เตียง 1–40']);
  T.eq('1.2 forty beds on สก 15A and on PICU, and eighty on สก 6: its own forty and IPCCU\'s', SK.map(k => D.BED_OPTIONS.filter(b => D.wardGroup(b) === k).length), [40, 80, 40]);
  // สก., 2026-12-29: "ช่อง Bed ให้กรอกเลข 1-40". Pp, 2026-12-27, had given the two wards twenty.
  T.eq('1.2b สก 15A and สก 15B have beds 1 to 40, and no bed 41', ['SK15A', 'SK15B'].map(k => D.BED_OPTIONS.filter(b => D.wardGroup(b) === k)),
    ['SK15A', 'SK15B'].map(k => Array.from({ length: 40 }, (_, i) => `${k} ${i + 1}`)));
  T.eq('1.3 beds as people read them', ['SK15A 1', 'SK6 10', 'IPCCU 2', 'PICU 3', 'NICU 1', 'iso 1-2', 'SCN 30', 'OR 1', ''].map(D.bedLabelOf),
    ['สก 15A-1', 'สก 6-10', 'IPCCU-2', 'PICU-3', 'NICU 1', 'iso 1-2', 'SCN 30', 'OR 1', '']);
  T.eq('1.4 สก 6 and IPCCU are one ward', ['SK6 1', 'IPCCU 1', 'sk6-2', 'ipccu-3'].map(b => [D.normalizeBed(b), D.wardGroup(b)]),
    [['SK6 1', 'SK6'], ['IPCCU 1', 'SK6'], ['SK6 2', 'SK6'], ['IPCCU 3', 'SK6']]);
  T.eq('1.5 the next free bed', D.nextFreeBed([{ sessionId: 'a', status: 'Active', currentBed: 'SK15A 1' }], 'SK15A'), 'SK15A 2');
  const full = (k, n) => Array.from({ length: n }, (_, i) => ({ sessionId: `f${i}`, status: 'Active', currentBed: `${k} ${i + 1}` }));
  T.eq('1.5b …is bed 11 with ten infants on สก 15A, สก 15B or PICU, and none with forty',
    [D.nextFreeBed(full('SK15A', 10), 'SK15A'), D.nextFreeBed(full('SK15B', 10), 'SK15B'), D.nextFreeBed(full('PICU', 10), 'PICU'), D.nextFreeBed(full('SK15A', 40), 'SK15A'), D.nextFreeBed(full('PICU', 40), 'PICU')],
    ['SK15A 11', 'SK15B 11', 'PICU 11', '', '']);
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
  // On 2026-12-25 the server's ward table held no bed count, so beds 11 to 20 needed no backend change. Since 2026-12-29 it
  // holds each run's count, and refuses a new bed of สก. outside it (verify-sk-older-child-1229.cjs 3.27).
  const far = [add('admin', rec('NF-410020', 'SK15A 20', 5)), add('admin', rec('NF-410021', 'SK15B 20', 5))];
  T.ok('3.1b the server takes bed 20 of สก 15A and of สก 15B', far.every(r => !r.error) && row(g, 'NF-410020')[10] === 'SK15A 20' && row(g, 'NF-410021')[10] === 'SK15B 20', far);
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
    [['NICU', 'SCN'], ['NICU', 'SCN', ...ALL_SK, 'other']]);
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
    { admin: '', doc: ['NICU', 'SCN', ...ALL_SK].join(','), sk: ALL_SK.join(','), nurse: 'NICU', blank: ALL_SK.join(',') });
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

T.section('§ 8 the TPN room never sees a trial', () => {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  const as = (who, role, wards) => { g.addStaff(who + '@kcmh.test', role, PWD, { wards }); return g.session(who + '@kcmh.test', role); };
  const admin = as('admin', 'admin', ''), doc = as('doc', 'doctor', ['NICU', 'SCN', ...SK].join(',')), rx = as('rx', 'pharmacy', '');
  const save = (sid, bed) => g.post({ token: admin, action: 'registerPatient', isNew: true, patient: rec(sid, bed, 5) });
  const room = () => g.post({ token: rx, action: 'pharmacyOrders', date: TODAY });
  const log = (sid, trial, over) => g.post({ token: doc, action: 'logDailyNutrition', sessionId: sid, entry: { dol: 6, weight: 3000, fluid: 120, gir: 6, pro: 2, kcal: 60, na: 2, k: 2,
    ca: 0, p: 0, enVolPerKg: 0, route: 'TPN central', status: 'submitted', ts: TODAY, ruleSet: 'newborn', constantsVersion: D.CONSTANTS_VERSION,
    calcInput: { tpnWtG: 3000, stops: [], ...(trial ? { trialOrder: true } : {}) }, ...over } });
  const made = [save('NF-810001', 'NICU 5'), save('NF-810002', 'SK15A 5'), save('NF-810003', 'PICU 5'), save('NF-810004', 'SCN 5')];
  T.eq('8.1 the infants are registered', made.map(r => r.error || 'ok'), ['ok', 'ok', 'ok', 'ok']);
  const saved = [log('NF-810001', false), log('NF-810002', true), log('NF-810003', true, { status: 'draft' }), log('NF-810004', false)];
  T.eq('8.2 their orders are saved, trials too', saved.map(r => r.error || 'ok'), ['ok', 'ok', 'ok', 'ok']);
  const r1 = room();
  T.eq('8.3 the room lists NICU\'s and SCN\'s only, and counts only theirs', [(r1.orders || []).map(o => o.bed).sort(), r1.counts], [['NICU 5', 'SCN 5'], { submitted: 2, drafts: 0, active: 2 }]);
  const mv = g.post({ token: admin, action: 'updatePatient', patient: rec('NF-810001', 'PICU 6', 5), base: rec('NF-810001', 'NICU 5', 5) });
  T.eq('8.4 moved to PICU after its Submit, the NICU order is still on the room\'s list', [mv.error || 'ok', (room().orders || []).map(o => o.bed).sort()], ['ok', ['PICU 6', 'SCN 5']]);
  // A tab that has not synced a move marks the order for the old ward.
  const cell = (sid) => g.rows('Daily_Log').filter(x => x[1] === sid && !x[37]);
  save('NF-810005', 'PICU 7'); save('NF-810006', 'NICU 7');
  const stale = [log('NF-810005', false), log('NF-810006', true)];
  T.eq('8.4b a stale tab: an unmarked order on PICU and a marked one on NICU are refused, nothing written',
    [stale.map(r => r.code), cell('NF-810005').length + cell('NF-810006').length], [['TrialWard', 'TrialWard'], 0]);
  const up = (sid, trial, over) => { const c = cell(sid)[0]; return g.post({ token: doc, action: 'updateDailyNutrition', sessionId: sid, entryId: String(c[25]), expectedLastModified: String(c[26]),
    entry: { dol: 6, weight: 3000, fluid: 130, gir: 6, pro: 2, kcal: 60, na: 2, k: 2, ca: 0, p: 0, enVolPerKg: 0, route: 'TPN central', status: 'submitted', ts: TODAY, ruleSet: 'newborn',
      constantsVersion: D.CONSTANTS_VERSION, calcInput: { tpnWtG: 3000, stops: [], ...(trial ? { trialOrder: true } : {}) }, ...over } }); };
  T.eq('8.4c the NICU order on PICU cannot be turned into a trial, and is revised as real', [up('NF-810001', true).code, up('NF-810001', false).orderRev, (room().orders || []).some(o => o.bed === 'PICU 6')], ['TrialWard', 2, true]);
  g.post({ token: admin, action: 'updatePatient', patient: rec('NF-810002', 'NICU 8', 5), base: rec('NF-810002', 'SK15A 5', 5) });
  const before = (room().orders || []).some(o => o.bed === 'NICU 8');
  const first = up('NF-810002', false);
  T.eq('8.4d a trial after a move to NICU: not on the list until Submitted there, then as its first version', [before, first.orderRev, (room().orders || []).filter(o => o.bed === 'NICU 8').map(o => o.revision)], [false, 1, [1]]);
  // A NICU order with no TPN: the room does not hold it, so a bag added on PICU is a trial.
  const move = (sid, from, to) => g.post({ token: admin, action: 'updatePatient', patient: rec(sid, to, 5), base: rec(sid, from, 5) });
  const noBag = { route: 'EN', calcInput: { tpnWtG: 3000, stops: [], noTpn: true } };
  save('NF-810007', 'NICU 9'); log('NF-810007', false, noBag); move('NF-810007', 'NICU 9', 'PICU 9');
  T.eq('8.4e No TPN on NICU, then a bag on PICU: refused unmarked, saved as a trial, never on the list',
    [up('NF-810007', false).code, up('NF-810007', true).error || 'ok', (room().orders || []).some(o => o.bed === 'PICU 9')], ['TrialWard', 'ok', false]);
  save('NF-810008', 'NICU 10'); log('NF-810008', false); up('NF-810008', false, { route: 'EN', calcInput: { tpnWtG: 3000, stops: [], noTpn: true, replacesTpn: true } }); move('NF-810008', 'NICU 10', 'PICU 10');
  T.eq('8.4f No TPN that replaced a bag is the room\'s: a revision on PICU stays real', [up('NF-810008', true).code, up('NF-810008', false).error || 'ok'], ['TrialWard', 'ok']);
  // Yesterday's trial, corrected after the move to NICU.
  const Y = addDays(TODAY, -1);
  save('NF-810009', 'PICU 8'); log('NF-810009', true, { ts: Y, dol: 5 }); move('NF-810009', 'PICU 8', 'NICU 11');
  const old = [up('NF-810009', false, { ts: Y }).code, up('NF-810009', true, { ts: Y }).error || 'ok'];
  T.eq('8.4g yesterday\'s trial stays a trial after the move', [old, (g.post({ token: rx, action: 'pharmacyOrders', date: Y }).orders || []).length], [['TrialWard', 'ok'], 0]);
  const gbox = { console, Math, Date, JSON, Intl }; vm.createContext(gbox); vm.runInContext(read('gas-backend.gs'), gbox);
  const roomRow = (r) => gbox._isRoomOrder(r);
  T.eq('8.4h the app and the server agree on what the room holds', cell('NF-810001').concat(cell('NF-810003'), cell('NF-810007'), cell('NF-810008'), cell('NF-810009')).map(r =>
    D.isRoomOrder({ route: r[13], status: r[14], calcInput: JSON.parse(r[24]) }) === roomRow(r)), [true, true, true, true, true]);
  T.eq('8.5 the wards that are trials', D.WARDS.filter(w => w.trialOnly).map(w => w.key), ALL_SK);
});

T.section('§ 9 the rest of สก.: the rows, the server, the grant', () => {
  const pick = (w) => w && [w.key, w.label, w.sub, w.group, w.tpnPending, w.trialOnly, w.stickerLabel, w.deadVolMl, JSON.stringify(w.beds)];
  T.eq('9.1 eight rows, each with its former name, its forty beds, and the terms of the first three', REST.map(k => pick(D.wardByKey(k))),
    REST_ROWS.map(([k, label, was, bedLabel]) => [k, label, `${was} · เตียง 1–${bedsOf(k)}`, 'สก', true, true, '', null, JSON.stringify([{ prefix: k, count: bedsOf(k), bedLabel: bedLabel || label }])]));
  T.eq('9.2 the beds of each, from 1', REST.map(k => D.BED_OPTIONS.filter(b => D.wardGroup(b) === k)), REST.map(k => Array.from({ length: bedsOf(k) }, (_, i) => `${k} ${i + 1}`)));
  T.eq('9.3 beds as people read them', ['SK18A 1', 'SK17B 10', 'SK16B 4', 'SK14B 7', 'SKCVT 40'].map(D.bedLabelOf), ['สก 18A-1', 'สก 17B-10', 'สก 16B-4', 'สก 14-7', 'สก CVT-40']);
  T.eq('9.4 สก 15A and สก 15B are two wards, however the bed is typed', ['SK15A 3', 'SK15B 3', 'sk15b-3', 'sk15a 3'].map(b => [D.normalizeBed(b), D.wardGroup(b)]),
    [['SK15A 3', 'SK15A'], ['SK15B 3', 'SK15B'], ['SK15B 3', 'SK15B'], ['SK15A 3', 'SK15A']]);
  T.eq('9.5 no dead space is filled in, and an older child is stopped, on each', REST.map(k => [D.defaultDeadVolFor({ currentBed: k + ' 1' }), D.deadVolPending({ currentBed: k + ' 1' }),
    !!D.olderChildStop({ currentBed: k + ' 1', dob: '2024-01-01', admissionDate: '2027-02-10', ga: 39 })]), REST.map(() => [0, true, true]));
  const C = W.loadCore ? W.loadCore(read('tpn-room-core.js')) : null;
  if (C) T.eq('9.6 the room reads the bed as people do, with no sticker ward', REST.map(k => [C.bedText(k + ' 2'), C.wardLabel(k + ' 2')]), REST_ROWS.map(r => [(r[3] || r[1]) + '-2', '']));

  const g = backend();
  g.addStaff('live@kcmh.test', 'doctor', PWD, { wards: ['NICU', 'SCN', ...SK].join(',') });
  g.tok.live = g.session('live@kcmh.test', 'doctor');
  const add = (who, sid, bed, age) => g.as(who, { action: 'registerPatient', isNew: true, patient: rec(sid, bed, age) });
  T.eq('9.7 a doctor who holds the first three cannot register on the eight yet', REST.map((k, i) => add('live', 'NF-9100' + (10 + i), k + ' 1', 5).code), REST.map(() => 'WardScope'));
  const dry = g.sb.grantSkWards();
  T.eq('9.8 the dry run names the twelve wards and the rows to change', [dry.applied, dry.wards, dry.staffRowsToChange.length], [false, ALL_SK, 3]);
  g.sb.applySkWardsGrant();
  const staff = g.sheet('Staff').data, col = staff[0].indexOf('wards');
  T.eq('9.9 after the grant that doctor holds all twelve, and keeps NICU and SCN', String(staff.find(r => r[0] === 'live@kcmh.test')[col]), ['NICU', 'SCN', ...ALL_SK].join(','));
  const young = REST.map((k, i) => add('live', 'NF-9100' + (10 + i), k + ' 1', 5));
  T.eq('9.10 a 5-day-old is registered on each, filed under that ward', young.map((r, i) => [r.error || 'ok', g.sb._patientWardOfRow(row(g, 'NF-9100' + (10 + i)))]), REST.map(k => ['ok', k]));
  T.eq('9.11 a 40-day-old term infant is refused on each, an admin\'s too', REST.map((k, i) => add('admin', 'NF-9100' + (30 + i), k + ' 2', 40).code), REST.map(() => 'OlderChild'));
  // Thirteen wards make more ward sets than a write can list to drop (gas-backend.gs _scopeKeysToDrop), so a version that
  // could not be moved is marked stale instead. Without the mark, this doctor's cached reply outlives the write below.
  const sync = () => g.as('live', { action: 'getActivePatients' });
  const bedOf = (r, sid) => ((r.patients || []).find(p => p.sessionId === sid) || {}).currentBed;
  sync();
  g.env.propSetThrows = true;
  const late = add('live', 'NF-910060', 'SK14B 5', 5);
  g.env.propSetThrows = false;
  T.eq('9.12 a registration whose version bump failed is in that doctor\'s next sync', [late.error || 'ok', bedOf(sync(), 'NF-910060')], ['ok', 'SK14B 5']);
  const next = add('live', 'NF-910061', 'SK14B 6', 5);
  sync();
  row(g, 'NF-910061')[10] = 'SK14B 9';        // a hand edit no write announced: a cached reply does not have it
  T.eq('9.12b once a later write moves the version, replies are cached again', [next.error || 'ok', bedOf(sync(), 'NF-910061')], ['ok', 'SK14B 6']);
  row(g, 'NF-910061')[10] = 'SK14B 6';
  const rx = (() => { g.addStaff('rx@kcmh.test', 'pharmacy', PWD, { wards: '' }); return g.session('rx@kcmh.test', 'pharmacy'); })();
  const log = (sid, trial) => g.as('live', { action: 'logDailyNutrition', sessionId: sid, entry: { dol: 6, weight: 3000, fluid: 120, gir: 6, pro: 2, kcal: 60, na: 2, k: 2,
    ca: 0, p: 0, enVolPerKg: 0, route: 'TPN central', status: 'submitted', ts: TODAY, ruleSet: 'newborn', constantsVersion: D.CONSTANTS_VERSION,
    calcInput: { tpnWtG: 3000, stops: [], ...(trial ? { trialOrder: true } : {}) } } });
  T.eq('9.13 an order there with no trial mark is refused', REST.map((k, i) => log('NF-9100' + (10 + i), false).code), REST.map(() => 'TrialWard'));
  T.eq('9.14 …marked, it is saved', REST.map((k, i) => log('NF-9100' + (10 + i), true).error || 'ok'), REST.map(() => 'ok'));
  T.eq('9.15 …and the TPN room\'s list holds none of them', (g.post({ token: rx, action: 'pharmacyOrders', date: TODAY }).orders || []).map(o => o.bed), []);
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
  T.eq('6.3 a tap opens the wards', tiles(), ['NICU', 'SCN', 'สก 6 / IPCCU', 'สก 15A', 'PICU']);
  T.ok('6.4 …with no list of wards to come, for a doctor', !probe().querySelector('.ward-soon-list'));
  await tap([...probe().querySelectorAll('.ward-gate .ward-tile')].find(t => W.norm(t.firstElementChild) === 'สก 15A'));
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
  T.eq('6.16 PICU then SCN pinned: first, in that order, out of สก.', tiles(), ['PICU', 'SCN', 'NICU', 'สก 6 / IPCCU', 'สก 15A']);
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

  // On a ward of สก. the form opens on เด็กโต (2026-12-29); Newborn beside it is the form these checks have always read.
  const newborn = async () => { const b = [...probe().querySelectorAll('.reg-mode button')].find(x => W.norm(x) === 'Newborn'); if (b) await tap(b); };
  const form = async (ward) => { await render(h(G.NewPatientModal, { key: ward, patients: infants, ward, wards: ['NICU', 'SCN', ...SK], onClose: noop, onSubmit: noop })); await newborn(); };
  const skBed = () => [field('Ward').querySelector('select').value, field('Bed').querySelector('input').value, W.norm(field('Bed').querySelector('.bed-reads'))];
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
  T.eq('6.8 from สก 15A, on its first free bed, read as สก 15A-1', skBed(), ['SK15A', '1', 'สก 15A-1']);
  await set(field('GA').querySelector('select'), '39');
  T.eq('6.9 a newborn: nothing stops it', stop(), null);
  await set(field('DOL at admit').querySelector('input'), '41');
  T.eq('6.10 40 days old at term: stopped, in the server\'s words', stop(), m.D.OLDER_CHILD_MSG);
  T.ok('6.11 …and Register is off', [...probe().querySelectorAll('button')].find(b => /Register/.test(b.textContent)).disabled);
  await set(field('GA').querySelector('select'), '30');
  T.eq('6.12 the same age born at 30 weeks may be registered', stop(), null);

  console.log('\n── § 9 the rest of สก. on the screens ──');
  await gate(['NICU', 'SCN', ...ALL_SK], 'doctor');
  T.eq('9.16 closed, สก. counts twelve wards', W.norm(sk()), 'สก.12 วอร์ด · 1 active · 1 needs entry');
  await tap(sk());
  T.eq('9.17 a tap opens the twelve, in สก.\'s order', tiles(), ['NICU', 'SCN', ...ALL_SK.map(tileOf)]);
  const second = (label) => { const t = [...probe().querySelectorAll('.ward-gate .ward-tile')].find(x => W.norm(x.firstElementChild) === label); return t ? W.norm(t) : ''; };
  T.eq('9.18 each tile says the former name and its beds', REST_ROWS.map(r => second(r[1]).includes(`${r[2]} · เตียง 1–${bedsOf(r[0])}`)), REST_ROWS.map(() => true));
  await gate(['NICU', 'SCN', ...ALL_SK], 'admin');
  await tap(sk());
  T.ok('9.19 an admin is shown no list of wards to come', !probe().querySelector('.ward-soon-list') && !/ยังไม่เปิดใช้/.test(W.norm(probe().querySelector('.ward-gate'))));
  await render(h(G.NewPatientModal, { key: 'SK16B', patients: infants, ward: 'SK16B', wards: ['NICU', 'SCN', ...ALL_SK], onClose: noop, onSubmit: noop }));
  await newborn();
  T.eq('9.20 New session from สก 16B starts on its first bed, read as สก 16B-1', skBed(), ['SK16B', '1', 'สก 16B-1']);
  await set(field('GA').querySelector('select'), '39');
  await set(field('DOL at admit').querySelector('input'), '41');
  T.eq('9.21 …and a 40-day-old term infant is stopped there', stop(), m.D.OLDER_CHILD_MSG);

  // The admin's dashboard: NICU and SCN read as before until สก. holds an infant.
  const census = (ps) => { const c = G.buildCensus(ps, {}, today); return [c.wards.map(w => w.ward), c.total.capacity, c.total.active]; };
  const bedded = infants.slice(0, -1).filter(p => p.status === 'Active');
  T.eq('6.13 dashboard, no infant on สก.: NICU and SCN, 50 beds', census(bedded).slice(0, 2), [['NICU', 'SCN'], 50]);
  T.eq('6.14 …one on สก 15A: its card, its 40 beds, one more infant', census([...bedded, infants[infants.length - 1]]),
    [['NICU', 'SCN', 'SK15A'], 90, census(bedded)[2] + 1]);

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

  console.log('\n── § 8 a trial on the Calculator and the Print list ──');
  const ok = { ...todays(25), constantsVersion: m.D.CONSTANTS_VERSION };
  const stored = (trial, ward, over) => ({ ...ok, ...over, calcInput: { ...ok.calcInput, tpnWtG: 3000, constantsVersion: m.D.CONSTANTS_VERSION, ...(ward ? { deadVolFor: ward } : {}), ...(trial ? { trialOrder: true } : {}) } });
  const banner = () => { const e = probe().querySelector('.calc-trial'); return e ? W.norm(e) : ''; };
  const mark = async (props) => {
    let out = null;
    const keep = async (...a) => { out = a[a.length - 1]; return { ok: true, entryId: 'e-1', lastModified: 'l' }; };
    await calc({ onLog: keep, onUpdate: keep, ...props });
    const text = banner();
    if (props.type) await set(field('ปริมาตรคาสาย').querySelector('input'), props.type);
    const b = probe().querySelector('button.save-draft');
    if (b) await tap(b);
    return [text.slice(0, 10), out ? out.calcInput.trialOrder === true : null];
  };
  T.eq('8.6 a new order on สก 15A says so and is saved as a trial', await mark({ patient: child('SK15A 1'), baselineEntry: order(30), type: '25' }), ['ลองคำนวณเท', true]);
  T.eq('8.7 on NICU: no word of it, no key', await mark({ patient: child('NICU 1'), baselineEntry: order(30) }), ['', false]);
  T.eq('8.8 a copy on NICU of a trial is a real order', await mark({ patient: child('NICU 1'), baselineEntry: { ...stored(true, 'SK15A'), ts: m.D.addDaysToDateStr(today, -1) } }), ['', false]);
  const printed = async (props) => {
    const toasts = []; global.showToast = window.showToast = (t) => toasts.push(t);
    await calc({ patient: props.patient, editEntry: props.editEntry, entries: [props.editEntry] });
    const form = !!document.querySelector('#print-form');
    const out = [banner().slice(0, 10), form, /มีการแก้ไขที่ยังไม่ได้บันทึก/.test(probe().textContent)];
    global.showToast = window.showToast = noop;
    return out;
  };
  const document = window.document;
  const acks = async () => { for (const c of [...probe().querySelectorAll('.print-ack input')]) await tap(c); return !!document.querySelector('#print-form'); };
  const on = async (bed, e) => { const r = await printed({ patient: child(bed), editEntry: e }); return [r[0], await acks()]; };
  const crit = { critOverride: { reason: 'x', alerts: [] } };
  const settled = (trial, ward) => { const e = stored(trial, ward); return { ...e, calcInput: { ...e.calcInput, ...crit } }; };
  T.eq('8.9 control: the same order on NICU, printed after its ticks', await on('NICU 1', settled(false, '')), ['', true]);
  T.eq('8.10 a trial on สก 15A never prints', await on('SK15A 1', settled(true, 'SK15A')), ['ลองคำนวณเท', false]);
  T.eq('8.11 a trial opened on NICU waits for a Submit there', await on('NICU 1', settled(true, '')), ['order นี้แ', false]);
  const real = await printed({ patient: child('PICU 1'), editEntry: settled(false, '') });
  T.eq('8.12 a NICU order opened on PICU after the move is still the real one', /^order นี้สั่งจริงไว้/.test(banner()) && real.length === 3, true);
  // Submitted again: which orders leave the form as trials.
  const resubmit = async (bed, e, type, props) => {
    let out = null;
    const asked = window.prompt; window.prompt = global.prompt = () => 'made up';
    await calc({ patient: child(bed), editEntry: e, entries: [e], onUpdate: async (id, lm, x) => { out = x; return { ok: true, entryId: 'e-2', lastModified: 'l2', revised: true }; }, ...props });
    if (type) await set(dead(), type);
    const b = [...probe().querySelectorAll('.calc-save-bar button')].find(x => /^Submit/.test(W.norm(x)));
    if (b && !b.disabled) await tap(b);
    window.prompt = global.prompt = asked;
    return out ? [out.status, out.calcInput.trialOrder === true, out.calcInput.replacesTpn === true] : null;
  };
  T.eq('8.16 a NICU order revised on PICU stays real, and names the bag it replaces', await resubmit('PICU 1', settled(false, ''), '26'), ['submitted', false, true]);
  T.eq('8.17 a trial Submitted on NICU becomes real, and replaces no bag the room knew', await resubmit('NICU 1', settled(true, 'SK15A'), '30'), ['submitted', false, false]);
  T.eq('8.18 a trial revised on its ward stays a trial', await resubmit('SK15A 1', settled(true, 'SK15A'), '26'), ['submitted', true, false]);
  const y = (e) => ({ ...e, ts: m.D.addDaysToDateStr(today, -1), entryId: 'e-y' });
  const sheet = async (prev) => { const e = settled(false, ''); await calc({ patient: child('NICU 1'), editEntry: e, previousEntry: { ...prev, calcInput: { ...prev.calcInput, dexPct: 12 } }, entries: [e, prev] });
    await acks(); return /เปลี่ยนแปลงจากคำสั่ง/.test((document.querySelector('#print-form') || {}).textContent || ''); };
  T.eq('8.20 the NICU sheet compares with yesterday\'s real order, never with a trial', [await sheet(y(settled(false, ''))), await sheet(y(settled(true, 'SK15A')))], [true, false]);
  const none = { ...settled(false, ''), calcInput: { noTpn: true } };
  T.eq('8.21 No TPN after a trial prints no stop sheet; after a real order it does', [m.D.orderPrints(none, y(settled(true, 'SK15A'))), m.D.orderPrints(none, y(settled(false, '')))], [false, true]);
  const day = m.D.addDaysToDateStr(today, -1);
  const seen = async (bed, e) => { const o = await mark({ patient: child(bed), editEntry: e, entries: [e] }); return banner().slice(0, 40); };
  const noTpn = { ...stored(false, ''), ts: today, route: 'EN', calcInput: { ...stored(false, '').calcInput, noTpn: true, totalTPN_mL: 0, dexPct: 0, aaPerKg: 0, lipidPerKg: 0 } };
  T.eq('8.22 a NICU order with no TPN opened on PICU is a trial from there', /^ลองคำนวณ/.test(await seen('PICU 1', noTpn)), true);
  T.eq('8.23 yesterday\'s trial opened on NICU stays a trial, with no call to Submit it', /^ลองคำนวณ.*วันก่อน/.test(await seen('NICU 1', { ...stored(true, ''), ts: day }) && banner()), true);
  const nurse = async (e, bed) => { await calc({ patient: child(bed), editEntry: e, entries: [e], nurseAccount: true }); await set(field('Urine output').querySelector('input'), '150'); const b = [...probe().querySelectorAll('.calc-save-bar button')].find(x => /^Submit/.test(W.norm(x))); return !!b && !b.disabled; };
  T.eq('8.19 a nurse may still save I/O: on a real order (control), on a trial, and on one after a move', [await nurse(settled(false, ''), 'NICU 1'), await nurse(settled(true, 'SK15A'), 'SK15A 1'), await nurse(settled(true, 'SK15A'), 'NICU 1')], [true, true, true]);
  const list = async (bed, trial) => {
    const p = child(bed), e = stored(trial, trial ? 'SK15A' : '');
    await render(h(G.WardPrintList, { key: bed + trial, patients: [p], log: { [p.sessionId]: [e] }, ward: m.D.patientWard(p), today, onBack: noop, onPrint: noop, onPrintAll: noop, onOpenPatient: noop, onShowNeeds: noop }));
    const b = probe().querySelector('.print-row button');
    return [W.norm(b), b.disabled, !!probe().querySelector('.print-pick input')];
  };
  T.eq('8.13 Print list: a trial has no Print', await list('SK15A 1', true), ['ลองคำนวณ พิมพ์ไม่ได้', true, false]);
  T.eq('8.14 …on NICU it asks for a Submit', await list('NICU 1', true), ['เปิด order เพื่อ Submit ใหม่', false, false]);
  T.eq('8.15 …and a real order prints as before', await list('NICU 1', false), ['Print order', false, true]);
  T.eq('9.22 a new order on สก 17A says it is a trial and is saved as one', await mark({ patient: child('SK17A 1'), baselineEntry: order(30), type: '25' }), ['ลองคำนวณเท', true]);
  T.eq('9.23 …and a trial there never prints', await on('SK17A 1', settled(true, 'SK17A')), ['ลองคำนวณเท', false]);
  // TPN ทั้งหอ: thirteen tabs do not fit a phone. The strip scrolls by itself (the page never does) and opens with the
  // ward in view. jsdom has no layout, so the widths are given: a strip 364 px wide holding 758 px of tabs, the open
  // tab 60 px wide and 487 px to the right of the strip's left edge.
  const shell = read('index.html');
  T.ok('9.24 the strip of ward tabs scrolls sideways by itself, each tab on one line', /\.wtpn \.seg \{[^}]*max-width: 100%;[^}]*overflow-x: auto;/.test(shell) && /\.wtpn \.seg button \{ flex: 1 0 auto; white-space: nowrap; \}/.test(shell));
  const EP = window.HTMLElement.prototype, kept = ['scrollWidth', 'clientWidth'].map(k => [k, Object.getOwnPropertyDescriptor(EP, k) || Object.getOwnPropertyDescriptor(window.Element.prototype, k)]);
  const rect = EP.getBoundingClientRect;
  const isSeg = (el) => el.classList.contains('seg');
  let wide = 758;
  Object.defineProperty(EP, 'scrollWidth', { configurable: true, get() { return isSeg(this) ? wide : 0; } });
  Object.defineProperty(EP, 'clientWidth', { configurable: true, get() { return isSeg(this) ? 364 : 0; } });
  EP.getBoundingClientRect = function () { return isSeg(this) ? { left: 13, width: 364 } : this.classList.contains('on') ? { left: 500, width: 60 } : { left: 0, width: 0 }; };
  const strip = async (ward) => {
    await render(h(G.WardTpnPage, { patients: infants, log: {}, ward, wards: ['NICU', 'SCN', ...ALL_SK], onSelect: noop }));
    const seg = probe().querySelector('.wtpn .seg');
    return [seg.querySelectorAll('button').length, W.norm(seg.querySelector('button.on')), seg.scrollLeft];
  };
  T.eq('9.25 opened from สก 14 (key SK14B), its tab is brought to the middle of the strip', await strip('SK14B'), [14, 'สก 14 (Ped Surgery)', 335]);
  wide = 364;
  T.eq('9.26 …and a strip that fits is left where it is', await strip('SK14B'), [14, 'สก 14 (Ped Surgery)', 0]);
  kept.forEach(([k, d]) => { if (d) Object.defineProperty(EP, k, d); else delete EP[k]; });
  EP.getBoundingClientRect = rect;
  T.done();
})().catch(e => { console.error(e); process.exit(1); });
