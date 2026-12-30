// verify-sk-older-child-1229.cjs — สก.'s own registration form, and the older child it registers (Pp, 2026-12-29:
// "เปิดลงทะเบียนก่อน", "ตาม สก ทั้งหมด"). สก. asked on 2026-12-23 and again on 2026-12-29: no Multiples, How many or
// GA; Weight, Height and HC "at start"; a Date of birth with the age in years and months; a Ward list of thirteen
// and a Bed number 1–40, read together as "สก 15B-1".
//
//   § 1  data.js: the Ward list as สก. sent it, beds 1–40, the age in years and months, kilograms, the form's refusals
//   § 2  the set's name and its limits, the same in data.js and gas-backend.gs
//   § 3  the backend: an older child is registered on สก. only, only while PAED_ENABLED is open, stays one, may be
//        edited, moved within สก. and discharged by its doctor, and can have no order
//   § 3s the switch from the editor: paedSwitch reads it, openPaedSwitch and closePaedSwitch change it, each audited
//   § 4  screens: the form from a ward of สก. and from NICU, the ward list's row, and the notice on a patient page
//
// Made-up children and accounts. § 4 needs the jsdom set in test/README.md.
//
// NEGATIVE CONTROL — red against the tree before this form (7a7aab4):
//   git archive 7a7aab4 | tar -x -C /tmp/before-form && NEOFEED_TREE=/tmp/before-form node test/verify-sk-older-child-1229.cjs
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const W = require('./ward-screens.cjs');
const { boot, recorder, wardToday, addDays } = require('./gas-vm-sandbox.cjs');
const TREE = path.resolve(process.env.NEOFEED_TREE || path.join(__dirname, '..'));
const read = (f) => fs.readFileSync(path.join(TREE, f), 'utf8');
const T = recorder('สก.: THE OLDER CHILD\'S REGISTRATION');
const box = { console, Math, Date, JSON, Intl }; box.window = box; box.globalThis = box;
vm.createContext(box); vm.runInContext(read('data.js'), box, { filename: 'data.js' });
const D = box.NEOFEED_DATA;
const TODAY = wardToday();
const PWD = 'Sk-Ward-Password-1';
// สก.'s list, in its order: [ward key, run prefix, the Ward list's words, a bed as people read it].
const LIST = [
  ['SK6', 'SK6', 'สก 6 (สามัญ/พิเศษ)', 'สก 6-1'], ['SK6', 'IPCCU', 'สก 6 (IPCCU)', 'IPCCU-1'], ['SK14B', 'SK14B', 'สก 14 (Ped Surgery)', 'สก 14-1'],
  ['SK15A', 'SK15A', 'สก 15A', 'สก 15A-1'], ['SK15B', 'SK15B', 'สก 15B', 'สก 15B-1'], ['SK16A', 'SK16A', 'สก 16A', 'สก 16A-1'],
  ['SK16B', 'SK16B', 'สก 16B', 'สก 16B-1'], ['SK17A', 'SK17A', 'สก 17A', 'สก 17A-1'], ['SK17B', 'SK17B', 'สก 17B', 'สก 17B-1'],
  ['SK18A', 'SK18A', 'สก 18A', 'สก 18A-1'], ['SK18B', 'SK18B', 'สก 18B', 'สก 18B-1'], ['SKCVT', 'SKCVT', 'สก CVT', 'สก CVT-1'],
  ['PICU', 'PICU', 'PICU', 'PICU-1'],
];
const SK_KEYS = [...new Set(LIST.map(r => r[0]))];

if (typeof D.olderChildFormIssue !== 'function') { T.ok('0 data.js holds the older child\'s form', false); T.done(); process.exit(1); }

T.section('§ 1 the Ward list, the beds, the age', () => {
  T.eq('1.1 NICU, SCN, then สก.\'s wards in the order it sent', D.WARDS.map(w => w.key), ['NICU', 'SCN', ...SK_KEYS]);
  T.eq('1.2 the Ward list reads as สก. wrote it, thirteen lines', D.groupBedRuns().map(r => [r.ward, r.prefix, r.label]), LIST.map(r => r.slice(0, 3)));
  T.eq('1.3 an account sees only the runs of the wards it holds', D.groupBedRuns(['NICU', 'SK6', 'PICU']).map(r => r.label), ['สก 6 (สามัญ/พิเศษ)', 'สก 6 (IPCCU)', 'PICU']);
  T.eq('1.4 every run has beds 1 to 40, and no bed 41', LIST.map(r => D.BED_OPTIONS.filter(b => D.bedWard(b) === r[1])),
    LIST.map(r => Array.from({ length: 40 }, (_, i) => `${r[1]} ${i + 1}`)));
  T.eq('1.5 a bed reads as its ward and its number', LIST.map(r => D.bedLabelOf(r[1] + ' 1')), LIST.map(r => r[3]));
  T.eq('1.6 bed 40 is a bed; "สก 15B-1" is how SK15B 1 reads', [D.normalizeBed('skcvt-40'), D.wardGroup('SKCVT 40'), D.bedLabelOf('SK15B 1')], ['SKCVT 40', 'SKCVT', 'สก 15B-1']);
  T.eq('1.7 สก 14 keeps the key and the records of สก 14B', [D.wardByKey('SK14B').label, D.wardGroup('SK14B 3')], ['สก 14 (Ped Surgery)', 'SK14B']);
  T.eq('1.8 NICU and SCN are as they were', ['NICU', 'SCN'].map(k => D.BED_OPTIONS.filter(b => D.wardGroup(b) === k).length), [20, 30]);
  T.eq('1.9 the age in years and months', [['2021-09-30', '2026-12-29'], ['2024-02-29', '2025-02-28'], ['2024-02-29', '2025-03-01'], ['2025-12-29', '2026-12-29'], ['2026-11-30', '2026-12-29'], ['2026-12-01', '2026-12-29']]
    .map(([a, b]) => D.ageLabel(a, b)), ['5 ปี 2 เดือน', '11 เดือน', '1 ปี 0 เดือน', '1 ปี 0 เดือน', '29 วัน', '28 วัน']);
  T.eq('1.10 no age from a date that does not say, or a birth after the day asked', [D.ageLabel('', '2026-12-29'), D.ageLabel('2027-01-01', '2026-12-29')], ['', '']);
  T.eq('1.11 kilograms on the screen, grams on the record', [D.kgToGrams('50'), D.kgToGrams('3.45'), D.kgToGrams(''), D.kgLabel(50000), D.kgLabel(3450), D.kgLabel(0)], [50000, 3450, 0, '50', '3.45', '—']);
  const ok = { weightKg: 50, dob: '2020-01-01', admissionDate: '2026-12-29', heightCm: 120, hcCm: 50 };
  const issue = (over) => D.olderChildFormIssue({ ...ok, ...over });
  T.eq('1.12 a ten-year-old of 50 kg passes, with or without height and HC', [issue({}), issue({ heightCm: '', hcCm: '' })], ['', '']);
  T.ok('1.13 no weight, 0 kg, and 50000 typed as grams are refused; 300 kg is the last weight taken',
    [issue({ weightKg: '' }), issue({ weightKg: 0 }), issue({ weightKg: 50000 }), issue({ weightKg: 300.1 })].every(Boolean) && issue({ weightKg: 300 }) === '');
  T.ok('1.14 no date of birth, a birth after the admission, 27 days old, and a birth before 2000 are refused; 28 days is taken',
    [issue({ dob: '' }), issue({ dob: '2027-01-01' }), issue({ dob: '2026-12-02' }), issue({ dob: '1999-12-31' })].every(Boolean) && issue({ dob: '2026-12-01' }) === '');
  T.ok('1.15 …and the 27-day-old is sent to the Newborn form', /Newborn/.test(issue({ dob: '2026-12-02' })));
  T.ok('1.16 height above 250 cm and HC above 100 cm are refused, the edges are taken',
    [issue({ heightCm: 250.1 }), issue({ hcCm: 100.1 })].every(Boolean) && issue({ heightCm: 250, hcCm: 100 }) === '');
  const note = (days) => D.olderChildPretermNote({ dob: addDays('2026-12-29', -days), admissionDate: '2026-12-29' });
  T.eq('1.16a from 28 days to under 154 the form names the preterm infant who still belongs on the Newborn form', [27, 28, 153, 154, 3700].map(d => !!note(d)), [false, true, true, false, false]);
  T.ok('1.16b …with the 37 weeks, the 44 weeks and the form to use', /37 สัปดาห์/.test(note(40)) && /44 สัปดาห์/.test(note(40)) && /Newborn/.test(note(40)), note(40));
  T.eq('1.17 an older child is told by the stored set alone', [{ ruleSet: 'paed' }, { ruleSet: ' PAED ' }, { ruleSet: 'newborn' }, { ruleSet: '' }, {}, null].map(D.isOlderChild), [true, true, false, false, false, false]);
  T.eq('1.18 …and this release holds no tables for it', [D.ruleSetKnown({ ruleSet: 'paed' }), [...D.RULE_SETS]], [false, ['newborn']]);
});

function backend() {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  g.tok = {};
  for (const [who, role, wards] of [['admin', 'admin', ''], ['doc', 'doctor', 'NICU,SCN'], ['sk', 'doctor', 'SK15A,SK15B'], ['nurse', 'nurse', 'SK15B']]) {
    g.addStaff(who + '@kcmh.test', role, PWD, { wards });
    g.tok[who] = g.session(who + '@kcmh.test', role);
  }
  g.as = (who, body) => g.post(Object.assign({ token: g.tok[who] }, body));
  return g;
}
// An older child as the form sends it: the weight in grams, no GA, and the start of the stay as the first weight row.
const child = (sid, bed, years, over) => Object.assign({ sessionId: sid, name: 'กข คง', initials: 'กค', bw: 20000 + Number(sid.slice(-2)), ga: 0, sex: 'girls',
  dob: addDays(TODAY, -Math.round(years * 365.25)), admissionDate: TODAY, twinSuffix: '', status: 'Active', currentBed: bed, diagnosis: 'x',
  weights: [{ dol: 1, w: 20000 + Number(sid.slice(-2)), l: 110, hc: 50, date: TODAY }], lengths: [], hcs: [], bedHistory: [], statusDate: '', multiplesCount: 0,
  ruleSet: 'paed' }, over || {});
const baby = (sid, bed, age, over) => Object.assign({ sessionId: sid, name: 'จฉ ชซ', initials: 'จช', bw: 3000 + Number(sid.slice(-2)), ga: 39, sex: 'boys',
  dob: addDays(TODAY, -age), admissionDate: TODAY, twinSuffix: '', status: 'Active', currentBed: bed, diagnosis: 'x', weights: [{ dol: 1, w: 3000 }],
  lengths: [], hcs: [], bedHistory: [], statusDate: '', multiplesCount: 0 }, over || {});
const row = (g, sid) => g.rows('Patient_Registry').find(r => r[0] === sid);
const ORDER = (extra) => Object.assign({ ts: TODAY, dol: 13, weight: 1600, fluid: 150, gir: 7, pro: 2, kcal: 42, na: 2, k: 2.5,
  ca: 0, p: 0, enVolPerKg: 0, route: 'TPN central', status: 'draft', constantsVersion: D.CONSTANTS_VERSION,
  calcInput: { wtG: 1600, tpnWtG: 1600, stops: [] } }, extra || {});

T.section('§ 2 one set, one set of limits', () => {
  const g = boot({ src: path.join(TREE, 'gas-backend.gs') });
  T.eq('2.1 the set is named the same on both sides', g.sb.PAED_SET, D.OLDER_CHILD_SET);
  T.eq('2.2 the limits are the same on both sides', JSON.parse(JSON.stringify(g.sb.PAED_LIMITS)), JSON.parse(JSON.stringify(D.OLDER_CHILD_LIMITS)));
  T.eq('2.3 the server holds no tables for it either', [...g.sb.RULE_SETS_GS], ['newborn']);
  T.eq('2.4 the two refusals of a newborn form past the line are one', g.sb.OLDER_CHILD_MSG, D.OLDER_CHILD_MSG);
});

T.section('§ 3 the backend', () => {
  const g = backend();
  const add = (who, p) => g.as(who, { action: 'registerPatient', isNew: true, patient: p });
  const edit = (who, p, base) => g.as(who, { action: 'updatePatient', patient: p, base });
  const shut = add('sk', child('NF-510001', 'SK15B 1', 5));
  T.ok('3.1 while PAED_ENABLED is closed no older child is registered', shut.code === 'RuleSetClosed' && !row(g, 'NF-510001'), shut);
  g.props.set('PAED_ENABLED', 'true');
  const five = add('sk', child('NF-510001', 'SK15B 1', 5));
  const r = row(g, 'NF-510001') || [];
  T.ok('3.2 open: a five-year-old is registered on สก 15B by its doctor', !five.error && r[10] === 'SK15B 1', five);
  T.eq('3.3 the row holds the weight in grams, no GA, and the set "paed"', [Number(r[3]), Number(r[4]), String(r[21])], [20001, 0, 'paed']);
  T.eq('3.4 the sync sends the set with the record', (g.as('sk', { action: 'getActivePatients' }).patients || []).filter(p => p.sessionId === 'NF-510001').map(p => [p.ruleSet, p.bw, p.ga]), [['paed', 20001, 0]]);
  const heavy = add('admin', child('NF-510002', 'PICU 40', 15, { bw: 300000, weights: [{ dol: 1, w: 300000, l: 250, hc: 100, date: TODAY }] }));
  T.ok('3.5 300 kg, 250 cm and HC 100 cm are taken, on bed 40 of PICU', !heavy.error && (row(g, 'NF-510002') || [])[10] === 'PICU 40', heavy);
  const bad = [
    add('admin', child('NF-510003', 'SK15B 3', 5, { bw: 300001 })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { bw: 0 })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { weights: [{ dol: 1, w: 300001 }] })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { weights: [{ dol: 1, w: 20003, l: 251 }] })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { weights: [{ dol: 1, w: 20003, hc: 101 }] })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { ga: 39 })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { twinSuffix: 'A', multiplesCount: 2 })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { ga: -5 })),
    add('admin', child('NF-510003', 'SK15B 3', 5, { multiplesCount: -1 })),
  ];
  T.ok('3.6 above 300 kg, 0 kg, 251 cm, HC 101 cm, a GA or a twin letter: each is refused', bad.every(x => !!x.error) && !row(g, 'NF-510003'), bad.map(x => x.error));
  T.eq('3.6a …each for its own reason', bad.map(x => [/Weight at start/, /Weight at start/, /kg|น้ำหนัก|[Ww]eight/, /250/, /100/, /GA/, /GA|Multiples/, /GA/, /GA|Multiples/].findIndex((re, i) => i === bad.indexOf(x) && re.test(String(x.error))) === bad.indexOf(x)), Array(9).fill(true));
  const young = add('admin', child('NF-510004', 'SK15B 4', 0, { dob: addDays(TODAY, -27) }));
  const edge = add('admin', child('NF-510005', 'SK15B 5', 0, { dob: addDays(TODAY, -28) }));
  T.ok('3.7 27 days old is sent to the Newborn form; 28 days is taken', young.code === 'PaedAge' && !row(g, 'NF-510004') && !edge.error && !!row(g, 'NF-510005'), [young, edge]);
  const old = [add('admin', child('NF-510006', 'SK15B 6', 0, { dob: '1999-12-31' })), add('admin', child('NF-510006', 'SK15B 6', 0, { dob: '2000-01-01' }))];
  T.ok('3.8 a birth before 2000 is refused, as on every record; 1 January 2000 is taken', !!old[0].error && !old[1].error && !!row(g, 'NF-510006'), old);
  const nicu = [add('admin', child('NF-510007', 'NICU 7', 5)), add('doc', child('NF-510007', 'SCN 7', 5))];
  T.ok('3.9 NICU and SCN take no older child\'s form, an admin\'s too', nicu.every(x => x.code === 'PaedWard') && !row(g, 'NF-510007'), nicu);
  const other = add('doc', child('NF-510008', 'SK15B 8', 5));
  T.ok('3.10 a doctor who does not hold the ward cannot register there', other.code === 'WardScope' && !row(g, 'NF-510008'), other);
  const nurse = add('nurse', child('NF-510009', 'SK15B 9', 2));
  T.ok('3.11 a nurse of the ward registers one, as she does a newborn', !nurse.error && !!row(g, 'NF-510009'), nurse);

  const was = child('NF-510001', 'SK15B 1', 5);
  const dx = edit('sk', { ...was, diagnosis: 'short bowel' }, was);
  T.ok('3.12 its doctor corrects the diagnosis', !dx.error && row(g, 'NF-510001')[11] === 'short bowel', dx);
  const wt = edit('sk', { ...was, diagnosis: 'short bowel', bw: 21500, weights: [{ dol: 1, w: 21500, l: 110, hc: 50, date: TODAY }] }, { ...was, diagnosis: 'short bowel' });
  T.ok('3.13 …and the weight at the start', !wt.error && Number(row(g, 'NF-510001')[3]) === 21500 && String(row(g, 'NF-510001')[21]) === 'paed', wt);
  const now = { ...was, diagnosis: 'short bowel', bw: 21500, weights: [{ dol: 1, w: 21500, l: 110, hc: 50, date: TODAY }] };
  const hop = [{ bed: 'SK15B 1', date: TODAY, at: new Date().toISOString() }];
  const moved = edit('sk', { ...now, currentBed: 'SK15A 2', bedHistory: hop }, now);
  T.ok('3.14 a move to another ward of สก. saves, and the record stays an older child\'s', !moved.error && row(g, 'NF-510001')[10] === 'SK15A 2' && String(row(g, 'NF-510001')[21]) === 'paed', moved);
  const on15a = { ...now, currentBed: 'SK15A 2', bedHistory: hop };
  const out = edit('admin', { ...on15a, currentBed: 'NICU 9', bedHistory: [...hop, { bed: 'SK15A 2', date: TODAY, at: new Date().toISOString() }] }, on15a);
  T.ok('3.15 a move to NICU is refused, an admin\'s too', out.code === 'PaedWard' && row(g, 'NF-510001')[10] === 'SK15A 2', out);
  const stale = edit('sk', { ...on15a, ruleSet: undefined, diagnosis: 'z' }, on15a);
  T.ok('3.16 a tab that does not know the form cannot save the record, and is told to reload', stale.error === g.sb.PAED_STALE_MSG && row(g, 'NF-510001')[11] === 'short bowel', stale);
  const young2 = edit('admin', { ...on15a, dob: addDays(TODAY, -10) }, on15a);
  T.ok('3.17 a date of birth corrected to under 28 days is refused: that child is a newborn record', young2.code === 'PaedAge', young2);
  const order = g.as('sk', { action: 'logDailyNutrition', sessionId: 'NF-510001', entry: ORDER({ ruleSet: 'paed', weight: 21500 }) });
  const order2 = g.as('sk', { action: 'logDailyNutrition', sessionId: 'NF-510001', entry: ORDER() });
  T.ok('3.18 no order is saved for an older child, whatever set the order names', [order, order2].every(o => o.code === 'RuleSet' && o.error === g.sb.PAED_ORDER_MSG)
    && !g.rows('Daily_Log').some(x => x[0] === 'NF-510001'), [order, order2]);
  g.props.set('PAED_ENABLED', 'false');
  const gone = edit('sk', { ...on15a, status: 'Discharged', statusDate: TODAY, currentBed: '', bedHistory: [...hop, { bed: 'SK15A 2', date: TODAY, at: new Date().toISOString() }] }, on15a);
  T.ok('3.19 with the switch closed again the child is still discharged', !gone.error && row(g, 'NF-510001')[9] === 'Discharged', gone);
  T.ok('3.20 …and no new one comes in', add('sk', child('NF-510010', 'SK15B 10', 5)).code === 'RuleSetClosed');
  g.props.set('PAED_ENABLED', 'true');

  // A newborn record and the newborn form are as before.
  const nb = add('sk', baby('NF-510020', 'SK15B 20', 5));
  T.ok('3.21 a 5-day-old is registered on สก 15B from the Newborn form, as a newborn record', !nb.error && String(row(g, 'NF-510020')[21]) === 'newborn' && Number(row(g, 'NF-510020')[4]) === 39, nb);
  const turned = edit('admin', { ...baby('NF-510020', 'SK15B 20', 5), ruleSet: 'paed', ga: 0, bw: 20000, weights: [{ dol: 1, w: 20000 }] }, baby('NF-510020', 'SK15B 20', 5));
  T.ok('3.22 no edit turns a newborn record into an older child\'s', turned.code === 'RuleSet' && String(row(g, 'NF-510020')[21]) === 'newborn' && Number(row(g, 'NF-510020')[3]) === 3020, turned);
  const past = add('admin', baby('NF-510021', 'SK15B 21', 40));
  T.ok('3.23 the Newborn form still refuses a 40-day-old term infant there, and names the other form', past.code === 'OlderChild' && /ฟอร์มเด็กโต/.test(String(past.error)) && !row(g, 'NF-510021'), past);
  const same = add('admin', child('NF-510022', 'SK15B 22', 5, { bw: 21500, dob: was.dob, weights: [{ dol: 1, w: 21500 }] }));
  T.ok('3.24 the same weight and date of birth again is asked about, in kilograms', same.needsConfirm === true && same.code === 'PossibleDuplicate' && /21\.5 kg/.test(String(same.error)), same);
  const health = g.sb.sheetHealthReport ? g.sb.sheetHealthReport() : null;
  const failing = health && health.registry ? health.registry.measurementArraysFailingValidation : null;
  T.ok('3.25 the health report does not count a child\'s 300 kg as a bad weight', Array.isArray(failing) ? failing.length === 0 : failing === 0, [failing, health && Object.keys(health)]);

  // Found by Vera and the cold reader on 2026-12-29.
  const synced = (sid) => (g.as('admin', { action: 'getActivePatients' }).patients || []).find(p => p.sessionId === sid);
  add('admin', child('NF-510030', 'SK15B 30', 5));
  const erased = g.as('admin', { action: 'pseudonymizePatient', sessionId: 'NF-510030' });
  const e0 = synced('NF-510030') || {};
  // The move carries a date of birth, as a device that derived one or held one from before the erasure would.
  const eMove = edit('admin', { ...e0, dob: e0.admissionDate, currentBed: 'SK15B 31', bedHistory: [{ bed: 'SK15B 30', date: TODAY, at: new Date().toISOString() }] }, e0);
  const e1 = synced('NF-510030') || {};
  const eOut = edit('admin', { ...e1, status: 'Discharged', statusDate: TODAY }, e1);
  T.ok('3.26 an older child erased under PDPA is still moved and discharged', erased.ok === true && e0.dob === '' && !eMove.error && !eOut.error
    && row(g, 'NF-510030')[9] === 'Discharged' && row(g, 'NF-510030')[10] === 'SK15B 31' && String(row(g, 'NF-510030')[21]) === 'paed' && row(g, 'NF-510030')[6] === '', [erased, eMove, eOut]);
  const eNicu = edit('admin', { ...e1, currentBed: 'NICU 9', bedHistory: [...(e1.bedHistory || []), { bed: 'SK15B 31', date: TODAY, at: new Date().toISOString() }] }, e1);
  T.ok('3.26a …and still not to NICU', eNicu.code === 'PaedWard', eNicu);
  const eDate = edit('admin', { ...e1, status: 'Active', statusDate: null, admissionDate: addDays(TODAY, -1) }, e1);
  T.ok('3.26b …and a changed admission date is asked the age, which an erased record cannot give', eDate.error === g.sb.DOB_REQUIRED_MSG && row(g, 'NF-510030')[7] !== addDays(TODAY, -1), eDate);
  add('admin', child('NF-510037', 'SK15B 37', 5));
  row(g, 'NF-510037')[6] = '';   // the date-of-birth cell cleared by hand; the name is not erased
  const h0 = synced('NF-510037') || {};
  const hMove = edit('admin', { ...h0, dob: h0.admissionDate, currentBed: 'SK15B 38', bedHistory: [{ bed: 'SK15B 37', date: TODAY, at: new Date().toISOString() }] }, h0);
  T.ok('3.26c a date-of-birth cell blanked by hand is no erasure: the date sent with the next save is asked the age', h0.dob === '' && hMove.code === 'PaedAge' && row(g, 'NF-510037')[6] === '' && row(g, 'NF-510037')[10] === 'SK15B 37', [h0.dob, hMove]);
  const far = add('admin', child('NF-510032', 'SK15B 41', 5));
  const zero = add('admin', child('NF-510032', 'PICU 0', 5));
  T.ok('3.27 the server takes no bed 41 and no bed 0 on a ward of สก.', [far, zero].every(x => /1–40/.test(String(x.error))) && !row(g, 'NF-510032'), [far, zero]);
  const odd = ['SK15B', 'SK15B 41A', 'SK15B 40.5', 'SK15B 040'].map(b => add('admin', child('NF-510032', b, 5)));
  T.ok('3.27a …nor a bed of สก. with no number, a number and a letter, a half bed, or bed 40 written 040', odd.every(x => x.code === 'BedNumber') && !row(g, 'NF-510032'), odd);
  // A newborn record, so the answer is the bed check's own: an older child is refused one step earlier (PaedWard).
  const glued = ['SK15B41A', 'PICU_7', 'ipccu7x'].map(b => add('admin', baby('NF-510032', b, 2)));
  const gluedKid = add('admin', child('NF-510032', 'SK15B41A', 5));
  T.ok('3.27b …nor text that only starts with a ward of สก., for a newborn record or an older child', glued.every(x => x.code === 'BedNumber') && gluedKid.code === 'BedNumber' && !row(g, 'NF-510032'), [glued, gluedKid]);
  const spelt = [add('admin', child('NF-510038', 'sk15b-7', 5)), add('admin', child('NF-510039', 'SK15B 8-1', 7))];
  T.eq('3.27c a bed of สก. spelt another way is stored the one way', [spelt.map(x => !x.error), row(g, 'NF-510038')[10], row(g, 'NF-510039')[10]], [[true, true], 'SK15B 7', 'SK15B 8']);
  row(g, 'NF-510038')[10] = 'SK15B 45';   // a bed above 40 already in the Sheet
  const old45 = synced('NF-510038') || {};
  const keep45 = edit('admin', { ...old45, diagnosis: 'แก้ diagnosis' }, old45);
  T.ok('3.27d a bed already stored is not asked: the record still saves', old45.currentBed === 'SK15B 45' && !keep45.error && row(g, 'NF-510038')[11] === 'แก้ diagnosis' && row(g, 'NF-510038')[10] === 'SK15B 45', keep45);
  const respelt = edit('admin', { ...(synced('NF-510039') || {}), currentBed: 'sk15b-8' });
  const clash = add('admin', child('NF-510040', 'sk15b-8', 5));
  T.ok('3.27e a save that spells the stored bed another way leaves the one spelling, and that spelling still holds the bed', !respelt.error && row(g, 'NF-510039')[10] === 'SK15B 8'
    && !!clash.error && !row(g, 'NF-510040'), [respelt, clash]);
  const at8 = synced('NF-510039') || {};
  const toNine = edit('admin', { ...at8, currentBed: 'sk15b-29', bedHistory: [{ bed: 'SK15B 8', date: TODAY, at: new Date().toISOString() }] }, at8);
  T.ok('3.27f a bed changed on an edit is stored the one way too', !toNine.error && row(g, 'NF-510039')[10] === 'SK15B 29', toNine);
  row(g, 'NF-510039')[10] = 'SK15B41A';   // typed into the Sheet by hand
  const typed = synced('NF-510039') || {};
  const fixDx = edit('admin', { ...typed, diagnosis: 'แก้ diagnosis' }, typed);
  const typedOut = edit('admin', { ...typed, currentBed: 'NICU 9', bedHistory: [...(typed.bedHistory || []), { bed: 'SK15B41A', date: TODAY, at: new Date().toISOString() }] }, typed);
  T.ok('3.27g an older child whose bed was typed into the Sheet with no readable number still saves, and still cannot go to NICU', !fixDx.error && row(g, 'NF-510039')[11] === 'แก้ diagnosis'
    && row(g, 'NF-510039')[10] === 'SK15B41A' && typedOut.code === 'PaedWard', [fixDx, typedOut]);
  const big = synced('NF-510002') || {};
  const far2 = edit('admin', { ...big, currentBed: 'PICU 99', bedHistory: [{ bed: 'PICU 40', date: TODAY, at: new Date().toISOString() }] }, big);
  T.ok('3.28 …nor a move to one', /1–40/.test(String(far2.error)) && row(g, 'NF-510002')[10] === 'PICU 40', far2);
  const nb2 = add('admin', baby('NF-510033', 'SK16A 40', 3));
  const nb3 = add('admin', baby('NF-510034', 'SK16A 41', 3));
  T.ok('3.29 a newborn record on สก. is held to 1–40 too', !nb2.error && /1–40/.test(String(nb3.error)) && !row(g, 'NF-510034'), [nb2, nb3]);
  const uw = g.as('admin', { action: 'updateWeights', sessionId: 'NF-510002', weights: [{ dol: 1, w: 3000 }] });
  T.ok('3.30 the newborn weight save does not write onto an older child', !!uw.error && uw.code === 'RuleSet' && Number(JSON.parse(row(g, 'NF-510002')[12])[0].w) === 300000, uw);
  add('admin', child('NF-510035', 'SK15B 35', 5));
  const k35 = synced('NF-510035') || {};
  const d35 = { ...k35, status: 'Discharged', statusDate: TODAY };
  const out35 = edit('sk', d35, k35);
  const in36 = add('sk', child('NF-510036', 'SK15B 35', 6));
  const backTaken = edit('nurse', { ...d35, status: 'Active', statusDate: null }, d35);
  // As the Status dialog sends it: by a nurse of สก 15B alone, the line dated the discharge day, with the moment it was made.
  const hop35 = { bed: 'SK15B 35', date: TODAY, at: new Date().toISOString() };
  const backWaiting = edit('nurse', { ...d35, status: 'Active', statusDate: null, currentBed: '', bedHistory: [hop35] }, d35);
  T.ok('3.31 a discharged child whose bed was given away comes back waiting for a bed, on the ward it left', !out35.error && !in36.error && !!backTaken.error && !backWaiting.error
    && row(g, 'NF-510035')[9] === 'Active' && row(g, 'NF-510035')[10] === '' && String(row(g, 'NF-510035')[21]) === 'paed'
    && (g.as('nurse', { action: 'getActivePatients' }).patients || []).some(p => p.sessionId === 'NF-510035'), [out35, in36, backTaken, backWaiting]);
  const again = edit('nurse', { ...d35, status: 'Active', statusDate: null, currentBed: '', bedHistory: [hop35] }, d35);
  T.eq('3.31a …and the same save sent twice leaves one line in Previous beds', [!again.error, JSON.parse(row(g, 'NF-510035')[15] || '[]').map(x => x.bed)], [true, ['SK15B 35']]);
  const later = edit('nurse', { ...d35, status: 'Active', statusDate: null, currentBed: '', bedHistory: [{ ...hop35, at: new Date(Date.now() + 60000).toISOString() }] }, d35);
  T.eq('3.31b …while a second return to the same bed on the same day, made at another moment, is a second line', [!later.error, JSON.parse(row(g, 'NF-510035')[15] || '[]').map(x => x.bed)], [true, ['SK15B 35', 'SK15B 35']]);
  const peek = g.as('doc', { action: 'registerPatient', isNew: true, patient: { ...baby('NF-510002', 'NICU 3', 2), ga: 0 } });
  T.ok('3.32 a registration from another ward on an id an older child holds is told nothing about that record', !!peek.error && peek.error !== g.sb.PAED_STALE_MSG && peek.code !== 'RuleSet', peek);
  const taken = g.as('doc', { action: 'registerPatient', isNew: true, patient: baby('NF-510002', 'NICU 3', 2) });
  T.ok('3.32a …and a valid one is told only that the id is taken', taken.code === 'IdTaken' && String(row(g, 'NF-510002')[21]) === 'paed', taken);
});

// The editor's Settings page is read-only once a project holds more than 50 Script Properties, and the live one does,
// so the switch is opened and closed by these three (2026-12-29). RED against the tree before them: no such function.
// The editor shows a run's Logger lines and nothing else, so each check of a run reads the line it logged.
T.section('§ 3s the switch, from the editor', () => {
  const g = backend();
  const add = (sid, bed) => g.as('sk', { action: 'registerPatient', isNew: true, patient: child(sid, bed, 5) });
  const edit = (p, base) => g.as('sk', { action: 'updatePatient', patient: p, base });
  const audit = (gg) => (gg || g).rows('Audit_Log').filter(r => /^setPaedSwitch /.test(String(r[1]))).map(r => [r[1], r[2], r[3]]);
  const plain = (x) => JSON.parse(JSON.stringify(x));
  const said = (gg) => (gg || g).env.logs[(gg || g).env.logs.length - 1];
  // A property store that fails in one named way, for a run of fn; the real one is put back after.
  const withProps = (gg, over, fn) => {
    const real = gg.sb.PropertiesService;
    const api = real.getScriptProperties();
    gg.sb.PropertiesService = { getScriptProperties: () => Object.assign({}, api, over) };
    let threw = null;
    try { fn(); } catch (e) { threw = e; }
    gg.sb.PropertiesService = real;
    return threw;
  };
  const has = typeof g.sb.openPaedSwitch === 'function' && typeof g.sb.closePaedSwitch === 'function' && typeof g.sb.paedSwitch === 'function';
  T.ok('3s.1 the three functions are there', has);
  if (!has) return;
  T.eq('3s.2 a project that never set it reads closed, with nothing stored, and the log says so', [plain(g.sb.paedSwitch()), said()],
    [{ open: false, stored: 'none' }, 'PAED_ENABLED is closed: nothing is stored.']);
  T.eq('3s.3 …and reading it writes nothing', [g.props.has('PAED_ENABLED'), audit().length], [false, 0]);
  T.ok('3s.4 closed, no older child is registered', add('NF-520001', 'SK15B 1').code === 'RuleSetClosed');

  const opened = plain(g.sb.openPaedSwitch());
  T.eq('3s.5 openPaedSwitch stores exactly "true" and says what it found', [opened, g.props.get('PAED_ENABLED'), said()],
    [{ was: 'none', changed: true, open: true, stored: 'true' }, 'true', 'PAED_ENABLED is now open.']);
  T.eq('3s.6 …with one audit row that names the property and the function', audit(), [['setPaedSwitch open', 'property:PAED_ENABLED', 'editor:openPaedSwitch']]);
  T.ok('3s.7 …and now an older child is registered', !add('NF-520001', 'SK15B 1').error && String((row(g, 'NF-520001') || [])[21]) === 'paed');
  T.eq('3s.8 a second run changes nothing, writes no row and says so', [plain(g.sb.openPaedSwitch()).changed, audit().length, g.props.get('PAED_ENABLED'), said()],
    [false, 1, 'true', 'PAED_ENABLED was already open. Nothing was written.']);
  T.eq('3s.9 paedSwitch reads it open', [plain(g.sb.paedSwitch()), said()], [{ open: true, stored: 'true' }, 'PAED_ENABLED is open: the stored value is true.']);

  const closed = plain(g.sb.closePaedSwitch());
  T.eq('3s.10 closePaedSwitch deletes the property', [closed, g.props.has('PAED_ENABLED'), said()],
    [{ was: 'true', changed: true, open: false, stored: 'none' }, false, 'PAED_ENABLED is now closed.']);
  T.eq('3s.11 …with its own audit row', audit()[1], ['setPaedSwitch closed', 'property:PAED_ENABLED', 'editor:closePaedSwitch']);
  T.ok('3s.12 …and no new older child comes in', add('NF-520002', 'SK15B 2').code === 'RuleSetClosed' && !row(g, 'NF-520002'));
  // The child registered while it was open is still read, corrected, moved inside สก. and discharged.
  const kid = child('NF-520001', 'SK15B 1', 5);
  T.eq('3s.12a closed, the sync still sends the registered child with its set', (g.as('sk', { action: 'getActivePatients' }).patients || []).filter(p => p.sessionId === 'NF-520001').map(p => p.ruleSet), ['paed']);
  const dx = edit({ ...kid, diagnosis: 'short bowel' }, kid);
  T.ok('3s.12b …its doctor corrects the diagnosis', !dx.error && row(g, 'NF-520001')[11] === 'short bowel' && String(row(g, 'NF-520001')[21]) === 'paed', dx);
  const now = { ...kid, diagnosis: 'short bowel' };
  const hop = [{ bed: 'SK15B 1', date: TODAY, at: new Date().toISOString() }];
  const moved = edit({ ...now, currentBed: 'SK15A 2', bedHistory: hop }, now);
  T.ok('3s.12c …moves it to another ward of สก.', !moved.error && row(g, 'NF-520001')[10] === 'SK15A 2' && String(row(g, 'NF-520001')[21]) === 'paed', moved);
  const on15a = { ...now, currentBed: 'SK15A 2', bedHistory: hop };
  const gone = edit({ ...on15a, status: 'Discharged', statusDate: TODAY, currentBed: '', bedHistory: [...hop, { bed: 'SK15A 2', date: TODAY, at: new Date().toISOString() }] }, on15a);
  T.ok('3s.12d …and discharges it', !gone.error && row(g, 'NF-520001')[9] === 'Discharged', gone);
  T.eq('3s.13 closing a closed switch writes nothing and says so', [plain(g.sb.closePaedSwitch()).changed, audit().length, said()],
    [false, 2, 'PAED_ENABLED was already closed. Nothing was written.']);

  // A value that is not exactly "true" reads closed; opening replaces it, closing clears it. The stored text is never logged.
  g.props.set('PAED_ENABLED', 'TRUE-9f3');
  T.eq('3s.14 a stored value other than "true" reads closed', [plain(g.sb.paedSwitch()), said()],
    [{ open: false, stored: 'other' }, 'PAED_ENABLED is closed: a value other than true is stored. closePaedSwitch clears it.']);
  T.eq('3s.15 …opening replaces it with "true"', [plain(g.sb.openPaedSwitch()).was, g.props.get('PAED_ENABLED')], ['other', 'true']);
  g.props.set('PAED_ENABLED', 'false-9f3');
  T.eq('3s.16 …and closing clears it', [plain(g.sb.closePaedSwitch()).changed, g.props.has('PAED_ENABLED')], [true, false]);
  T.ok('3s.16a no log line of this section carries the stored text', !g.env.logs.some(l => /9f3/.test(l)), g.env.logs.filter(l => /9f3/.test(l)));

  // A failure is thrown to the person at the editor, never swallowed, and no line says the change was made.
  let rowsBefore = audit().length, logsBefore = g.env.logs.length;
  g.env.propSetThrows = true;
  let threw = null;
  try { g.sb.openPaedSwitch(); } catch (e) { threw = e; }
  g.env.propSetThrows = false;
  T.ok('3s.17 a property that cannot be written throws, the switch stays closed, and nothing is logged', !!threw && !g.props.has('PAED_ENABLED')
    && add('NF-520003', 'SK15B 3').code === 'RuleSetClosed' && g.env.logs.length === logsBefore, threw && threw.message);
  T.eq('3s.18 …its audit row was written before the property was tried', audit().length, rowsBefore + 1);
  g.env.propsThrow = true;
  let threw2 = null;
  try { g.sb.paedSwitch(); } catch (e) { threw2 = e; }
  g.env.propsThrow = false;
  T.ok('3s.19 a property that cannot be read throws from paedSwitch, where _paedEnabled reads closed', !!threw2);
  // The read-back: a write or a delete that returns and changes nothing is not reported as done.
  logsBefore = g.env.logs.length;
  const deaf = withProps(g, { setProperty: () => {} }, () => g.sb.openPaedSwitch());
  T.ok('3s.19a a write that does not take throws, and no line says "now open"', !!deaf && /did not take/.test(deaf.message) && !g.props.has('PAED_ENABLED') && g.env.logs.length === logsBefore, deaf && deaf.message);
  g.sb.openPaedSwitch();
  logsBefore = g.env.logs.length;
  const deaf2 = withProps(g, { deleteProperty: () => {} }, () => g.sb.closePaedSwitch());
  T.ok('3s.19b a delete that does not take throws, and no line says "now closed"', !!deaf2 && /did not take/.test(deaf2.message) && g.props.get('PAED_ENABLED') === 'true' && g.env.logs.length === logsBefore, deaf2 && deaf2.message);
  const loud = withProps(g, { deleteProperty: () => { throw new Error('Service error: PropertiesService'); } }, () => g.sb.closePaedSwitch());
  T.ok('3s.19c a delete that throws is thrown on, and the switch stays open', !!loud && /Service error/.test(loud.message) && g.props.get('PAED_ENABLED') === 'true', loud && loud.message);

  // The audit row comes first: with no audit row there is no change, opening or closing.
  const g2 = backend();
  const realAudit = g2.sb.getSheetAudit;
  g2.sb.getSheetAudit = () => { throw new Error('Service error: Spreadsheets'); };
  let threw3 = null;
  try { g2.sb.openPaedSwitch(); } catch (e) { threw3 = e; }
  T.ok('3s.20 with no audit row the switch is not opened', !!threw3 && !g2.props.has('PAED_ENABLED'), threw3 && threw3.message);
  g2.props.set('PAED_ENABLED', 'true');
  let threw4 = null;
  try { g2.sb.closePaedSwitch(); } catch (e) { threw4 = e; }
  g2.sb.getSheetAudit = realAudit;
  T.ok('3s.20a …and not closed', !!threw4 && g2.props.get('PAED_ENABLED') === 'true', threw4 && threw4.message);
  g2.props.delete('PAED_ENABLED');

  // No request reaches them.
  const names = ['paedSwitch', 'openPaedSwitch', 'closePaedSwitch', '_setPaedSwitch'];
  const viaPost = names.map(a => g2.as('admin', { action: a, open: true }));
  T.ok('3s.21 doPost has no action for any of them', viaPost.every(r => /Unknown action/.test(String(r.error))) && !g2.props.has('PAED_ENABLED'), viaPost);
  const viaGet = names.map(a => { try { return String(JSON.stringify(g2.sb.doGet({ parameter: { action: a, open: 'true' } }))); } catch (e) { return 'threw: ' + e.message; } });
  T.ok('3s.22 …and neither has doGet', viaGet.every(x => !/threw/.test(x)) && !g2.props.has('PAED_ENABLED') && audit(g2).length === 0, viaGet);
});

(async () => {
  console.log('\n── § 4 screens ──');
  const m = W.mount({ root: TREE });
  const { G, h, render, flush, probe, window } = m;
  const today = m.D.todayLocal();
  const kid = { ...W.patients(today)[0], sessionId: 'NF-900088', name: 'ลง ลง', currentBed: 'SK15B 3', bw: 50000, ga: 0, twinSuffix: '', multiplesCount: 0,
    dob: addDays(today, -3700), admissionDate: today, weights: [{ dol: 1, w: 50000, l: 120, hc: 50, date: today }], ruleSet: 'paed', diagnosis: 'ทดสอบเด็กโต' };
  const infants = [...W.patients(today).filter(p => m.D.patientWard(p) !== 'other'), kid];
  const noop = () => {};
  const HELD = ['NICU', 'SCN', ...SK_KEYS];
  let sent = null;
  const form = async (ward, wards = HELD) => { sent = null; await render(h(G.NewPatientModal, { key: ward + wards.length, patients: infants, ward, wards, onClose: noop, onSubmit: (p) => { sent = p; } })); };
  const labels = () => [...probe().querySelectorAll('.field > label')].map(l => W.norm(l));
  const field = (label) => [...probe().querySelectorAll('.field')].find(f => W.norm(f.querySelector('label')).startsWith(label));
  const set = async (el, v) => {
    const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); await flush();
  };
  const tap = async (el) => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await flush(); };
  const mode = (name) => [...probe().querySelectorAll('.reg-mode button')].find(b => W.norm(b) === name);
  const register = () => [...probe().querySelectorAll('button')].find(b => /Register/.test(b.textContent));

  await form('NICU');
  T.eq('4.1 from NICU the form is the newborn one, with no choice of form', [!!probe().querySelector('.reg-mode'), labels().filter(l => /^(Multiples|How many|Birth weight|GA|DOL at admit|Length at birth|HC at birth|Bed)/.test(l)).length], [false, 8]);
  T.ok('4.2 …and its Bed list is the one list, on a NICU bed', /^NICU /.test(field('Bed').querySelector('select').value) && !field('Ward'));

  await form('SK15B');
  T.eq('4.3 from สก 15B the form opens on เด็กโต, with Newborn beside it', [[...probe().querySelectorAll('.reg-mode button')].map(b => W.norm(b)), W.norm(probe().querySelector('.reg-mode button.on'))], [['เด็กโต', 'Newborn'], 'เด็กโต']);
  T.eq('4.4 no Multiples, How many, GA or DOL at admit', labels().filter(l => /^(Multiples|How many|GA|DOL at admit|Birth weight|Length at birth|HC at birth)/.test(l)), []);
  T.eq('4.5 the fields สก. asked for, by name', ['Weight at start', 'Sex', 'Admit date', 'Date of birth', 'Height at start', 'HC at start', 'Ward', 'Bed', 'Diagnosis', 'Indication for PN'].map(l => !!field(l)), Array(10).fill(true));
  T.eq('4.6 weight in kg, height and HC in cm', ['Weight at start', 'Height at start', 'HC at start'].map(l => W.norm(field(l).querySelector('label .unit'))), ['(kg)', '(cm)', '(cm)']);
  const ward = field('Ward').querySelector('select');
  T.eq('4.7 Ward lists สก.\'s thirteen, in its order, and starts on the ward tapped', [[...ward.options].map(o => W.norm(o)), ward.value], [LIST.map(r => r[2]), 'SK15B']);
  const bedNo = field('Bed').querySelector('input');
  T.eq('4.8 Bed is a number 1–40, on the first free bed, read with its ward', [bedNo.type, bedNo.min, bedNo.max, bedNo.value, W.norm(field('Bed').querySelector('.bed-reads'))], ['number', '1', '40', '1', 'สก 15B-1']);
  await set(bedNo, '3');
  T.ok('4.9 a taken bed is named, and Register is off', /สก 15B-3/.test(W.norm(field('Bed'))) && /ไม่ว่าง|มีผู้ป่วย|อยู่แล้ว/.test(W.norm(field('Bed'))) && register().disabled, W.norm(field('Bed')));
  await set(bedNo, '41');
  T.ok('4.10 bed 41 is no bed', register().disabled && /1–40/.test(W.norm(field('Bed'))), W.norm(field('Bed')));
  await set(ward, 'IPCCU'); await set(bedNo, '2');
  T.eq('4.11 สก 6 (IPCCU) bed 2 reads IPCCU-2', W.norm(field('Bed').querySelector('.bed-reads')), 'IPCCU-2');
  await set(ward, 'SK15B'); await set(bedNo, '1');
  const names = probe().querySelectorAll('.name-fields input[type="text"], .name-fields input:not([type])');
  const nameBoxes = names.length >= 2 ? names : [...probe().querySelectorAll('input')].filter(i => /ชื่อ|นามสกุล|เช่น/.test(i.placeholder || ''));
  await set(nameBoxes[0], 'ลงทะเบียน'); await set(nameBoxes[1], 'ลองดู');
  await set(field('Weight at start').querySelector('input'), '50');
  await set(field('Sex').querySelector('select'), 'boys');
  T.ok('4.12 without a date of birth Register stays off', register().disabled);
  await set(field('Date of birth').querySelector('input'), addDays(today, -3700));
  T.eq('4.13 the age is worked out in years and months', W.norm(field('Date of birth').querySelector('.age-reads')), 'อายุ ' + m.D.ageLabel(addDays(today, -3700), today));
  await set(field('Height at start').querySelector('input'), '120');
  await set(field('HC at start').querySelector('input'), '50');
  T.ok('4.14 with name, weight, sex and date of birth, Register is on', !register().disabled, W.norm(probe()));
  await tap(register());
  T.eq('4.15 what is sent: grams, no GA, no twin, the bed of the ward, the set, the start filed with its date',
    sent && [sent.bw, sent.ga, sent.twinSuffix, sent.multiplesCount, sent.currentBed, sent.ruleSet, sent.dob, sent.admissionDate, sent.weights, sent.sex],
    [50000, 0, '', 0, 'SK15B 1', 'paed', addDays(today, -3700), today, [{ dol: 1, w: 50000, l: 120, hc: 50, date: today }], 'boys']);

  await form('SK15B');
  await set(field('Weight at start').querySelector('input'), '50000');
  T.ok('4.16 50000 typed as grams is stopped with the unit named', /300 kg/.test(W.norm(probe().querySelector('.older-child-issue'))) && register().disabled, W.norm(probe().querySelector('.older-child-issue')));
  await set(field('Weight at start').querySelector('input'), '4');
  await set(field('Date of birth').querySelector('input'), addDays(today, -10));
  T.ok('4.17 a 10-day-old is sent to the Newborn form', /Newborn/.test(W.norm(probe().querySelector('.older-child-issue'))) && register().disabled);
  await tap(mode('Newborn'));
  T.eq('4.18 Newborn there is the newborn form, with สก.\'s Ward and Bed', [labels().filter(l => /^(Multiples|How many|Birth weight|GA|DOL at admit|Length at birth|HC at birth)/.test(l)).length, !!field('Ward'), field('Bed').querySelector('input').max], [7, true, '40']);
  await set(field('GA').querySelector('select'), '39');
  await set(field('DOL at admit').querySelector('input'), '41');
  T.eq('4.19 …and a 40-day-old term infant on it is sent to เด็กโต', W.norm(probe().querySelector('.older-child-stop')), m.D.OLDER_CHILD_MSG);

  await form('PICU', ['PICU']);
  T.eq('4.20 an account of PICU alone has PICU alone in Ward', [...field('Ward').querySelector('select').options].map(o => W.norm(o)), ['PICU']);

  // The ward list's row and the patient page.
  await render(h(G.PatientRegistry, { patients: infants, activeId: null, role: 'doctor', log: {}, ward: 'SK15B', onWardChange: noop, onSelect: noop, onAdd: noop, onEdit: noop,
    onDelete: noop, onTransfer: noop, onStatus: noop, wards: HELD }));
  const text = W.norm(probe());
  const age = m.D.ageLabel(kid.dob, today);
  T.ok('4.21 the ward list shows the child\'s age and kilograms, not a GA of 0 or 50,000 g', text.includes(age) && /50 kg/.test(text) && !/50,000/.test(text), text.slice(0, 600));
  T.ok('4.21a …and no DOL, and no NEEDS ENTRY nobody could answer', !/DOL \d/.test(W.norm(probe().querySelector('.patient-card-list'))) && !/NEEDS ENTRY/.test(text), text.slice(0, 600));
  T.eq('4.21b the lists ask an older child for no entry, and a newborn as before',
    [m.D.entryAskedOf(kid, [], today), m.D.entryAskedOf({ sessionId: 'N1', bed: 'SK15B 2', ga: 39, bw: 3000 }, [], today)], [false, true]);
  T.eq('4.22 a patient page shows that TPN is not ordered here yet', [m.D.OLDER_CHILD_NOTICE.title, typeof G.RuleSetUnknownCard], ['ยังสั่ง TPN ให้เด็กโตใน NeoFeed ไม่ได้', 'function']);
  await render(h(G.RuleSetUnknownCard, { patient: kid }));
  T.ok('4.23 …in the older child\'s own words', W.norm(probe()).includes(m.D.OLDER_CHILD_NOTICE.title) && W.norm(probe()).includes('สั่งบนกระดาษ'), W.norm(probe()));
  await render(h(G.RuleSetUnknownCard, { patient: { ...kid, ruleSet: 'another' } }));
  T.ok('4.24 a set from a later release keeps the notice it had', /แอปรุ่นนี้ยังไม่มีชุดเกณฑ์/.test(W.norm(probe())), W.norm(probe()));

  // Seen on dev local on 2026-12-29: the strip above every patient page read "DOL 3692 · 50,000 g · PMA 527+2".
  await render(h(G.PatientStrip, { patient: kid, entries: [], currentDol: m.D.liveDol(kid), open: true }));
  const strip = W.norm(probe());
  T.ok('4.24a the strip above a patient page gives the age and kilograms, never DOL, PMA, GA or grams',
    strip.includes(age) && /50\s*kg/.test(strip) && !/DOL|PMA|GA at birth|Birth weight|50,000/.test(strip), strip);
  T.eq('4.24c an older child raises no alert nobody could clear, on or off the unit', [G.computeAlerts(kid, []).length, G.computeAlerts({ ...kid, status: 'Discharged' }, []).length], [0, 0]);
  await render(h(G.PatientStrip, { patient: infants.find(p => !m.D.isOlderChild(p)) || { sessionId: 'N1', hn: '', bed: 'NICU 1', currentBed: 'NICU 1', ga: 30, bw: 1200, sex: 'boys', weights: [], admissionDate: today, dob: today, diagnosis: 'x' }, entries: [], currentDol: 1, open: true }));
  T.ok('4.24b a newborn\'s strip is the one it was', /DOL/.test(W.norm(probe())) && /PMA/.test(W.norm(probe())) && /Birth weight/i.test(W.norm(probe())), W.norm(probe()));

  await render(h(G.EditPatientModal, { patient: kid, patients: infants, onClose: noop, onSubmit: (p) => { sent = p; }, mergeBaseFor: () => kid, wards: HELD }));
  T.eq('4.25 Edit of an older child has the same fields, filled', [labels().filter(l => /^(Multiples|How many|GA|Birth weight|DOL)/.test(l)), field('Weight at start').querySelector('input').value,
    field('Date of birth').querySelector('input').value, field('Height at start').querySelector('input').value, field('HC at start').querySelector('input').value], [[], '50', kid.dob, '120', '50']);
  await set(field('Weight at start').querySelector('input'), '51.5');
  await tap([...probe().querySelectorAll('button')].find(b => /Save|บันทึก/.test(b.textContent) && !/กำลัง/.test(b.textContent)));
  T.eq('4.26 …and saves the corrected weight in grams, on the record and on its start row, with the set', sent && [sent.bw, sent.weights[0].w, sent.ruleSet, sent.ga, sent.currentBed], [51500, 51500, 'paed', 0, 'SK15B 3']);

  // The bed-move dialog. Seen on dev local on 2026-12-29: it offered an older child NICU 5, iso 1-1 and SCN 3, which the server refuses.
  sent = null;
  await render(h(G.TransferBedModal, { patient: kid, patients: infants, wards: HELD, onClose: noop, onSubmit: (p) => { sent = p; }, mergeBaseFor: () => kid }));
  const moveWard = field('Ward').querySelector('select');
  T.eq('4.27 an older child\'s bed move has the Ward list and a bed number, on its own bed, and offers no NICU or SCN bed',
    [[...moveWard.options].map(o => W.norm(o)), moveWard.value, field('Bed').querySelector('input').value, [...probe().querySelectorAll('button, option')].filter(e => /NICU|SCN|iso/.test(e.textContent)).length],
    [LIST.map(r => r[2]), 'SK15B', '3', 0]);
  const confirm = () => [...probe().querySelectorAll('button')].find(b => /Confirm transfer/.test(b.textContent));
  T.ok('4.28 …Confirm waits for another bed', confirm().disabled);
  await set(moveWard, 'SKCVT');
  await set(field('Bed').querySelector('input'), '40');
  await tap(confirm());
  T.eq('4.29 …and a move to สก CVT bed 40 is sent with the bed it left', sent && [sent.currentBed, sent.ruleSet, (sent.bedHistory || []).map(x => x.bed)], ['SKCVT 40', 'paed', ['SK15B 3']]);
  const baby = infants.find(p => !m.D.isOlderChild(p));
  await render(h(G.TransferBedModal, { patient: baby, patients: infants, wards: HELD, onClose: noop, onSubmit: noop, mergeBaseFor: () => baby }));
  T.ok('4.30 a newborn\'s bed move is the one list and the next-free buttons it was', !field('Ward') && !!probe().querySelector('select.sel option[value="NICU 5"]') && [...probe().querySelectorAll('button')].some(b => /^SCN · /.test(W.norm(b))), W.norm(probe()).slice(0, 300));

  // Found by Vera and the cold reader on 2026-12-29.
  const hopOf = (bed) => [{ bed, date: today, at: new Date().toISOString() }];
  const waitingKid = { ...kid, currentBed: '', bedHistory: hopOf('SK15B 3') };
  await render(h(G.TransferBedModal, { key: 'waiting', patient: waitingKid, patients: infants.map(p => (p === kid ? waitingKid : p)), onClose: noop, onSubmit: noop, mergeBaseFor: () => waitingKid }));
  T.eq('4.31 a child waiting for a bed starts on the ward it left, and the dialog says it is waiting',
    [field('Ward').querySelector('select').value, /รอเตียง/.test(W.norm(probe().querySelector('.older-transfer'))), /สก 15B-3/.test(W.norm(probe().querySelector('.older-transfer')))], ['SK15B', true, true]);
  const oddKid = { ...kid, currentBed: 'SK15B 41A', bedHistory: [] };
  await render(h(G.TransferBedModal, { key: 'odd-bed', patient: oddKid, patients: infants.map(p => (p === kid ? oddKid : p)), onClose: noop, onSubmit: noop, mergeBaseFor: () => oddKid }));
  T.eq('4.31a a child on a bed with no readable number still starts on its own ward', field('Ward').querySelector('select').value, 'SK15B');
  await render(h(G.TransferBedModal, { key: 'one-ward', patient: kid, patients: infants, wards: ['SK15B'], onClose: noop, onSubmit: noop, mergeBaseFor: () => kid }));
  T.eq('4.32 a move may go to any ward of สก., whatever wards the account holds', [...field('Ward').querySelector('select').options].map(o => W.norm(o)), LIST.map(r => r[2]));
  await form('SK15B');
  await set(field('Ward').querySelector('select'), 'SK16A');
  await set(field('Bed').querySelector('input'), '41');
  await tap(mode('Newborn'));
  const onNewborn = field('Ward').querySelector('select').value;
  await tap(mode('เด็กโต'));
  T.eq('4.33 changing the form keeps the ward picked, though the number typed was no bed', [onNewborn, field('Ward').querySelector('select').value], ['SK16A', 'SK16A']);
  const full = Array.from({ length: 40 }, (_, i) => ({ ...kid, sessionId: 'NF-9100' + String(i).padStart(2, '0'), currentBed: 'SK17A ' + (i + 1) }));
  await render(h(G.NewPatientModal, { key: 'full', patients: [...infants, ...full], ward: 'SK17A', wards: HELD, onClose: noop, onSubmit: noop }));
  T.eq('4.34 a full ward still opens the form on that ward, with no bed number', [field('Ward').querySelector('select').value, field('Bed').querySelector('input').value], ['SK17A', '']);
  await render(h(G.WardPrintList, { patients: infants, log: {}, today, ward: 'SK15B', onBack: noop, onPrint: noop, onPrintAll: noop, onOpenPatient: noop, onShowNeeds: noop }));
  const printed = W.norm(probe());
  T.ok('4.35 the print page counts an older child as an older child, not as a No TPN infant, and the counts add up to the header\'s', !/No TPN ยังไม่ถึงวันลงนม/.test(printed) && /เด็กโต 1 ราย/.test(printed)
    && /Submit แล้ว 0 จาก 1 ราย/.test(printed) && !/ยังไม่ Submit \d/.test(printed), printed.slice(0, 500));
  await form('SK15B');
  await set(field('Date of birth').querySelector('input'), addDays(today, -40));
  const note40 = W.norm(probe().querySelector('.older-preterm-note'));
  await set(field('Date of birth').querySelector('input'), addDays(today, -3700));
  T.ok('4.36 a 40-day-old on เด็กโต is shown who belongs on the Newborn form; a ten-year-old is not', note40 === m.D.olderChildPretermNote({ dob: addDays(today, -40), admissionDate: today }) && !!note40 && !probe().querySelector('.older-preterm-note'), note40);
  const left = { ...kid, status: 'Discharged', statusDate: addDays(today, -10) };
  const taker = { ...kid, sessionId: 'NF-900089', name: 'แทน ที่' };
  sent = null;
  await render(h(G.StatusModal, { key: 'back', patient: left, patients: [...infants.filter(p => p !== kid), left, taker], onClose: noop, onSubmit: (p) => { sent = p; }, mergeBaseFor: () => left }));
  await tap([...probe().querySelectorAll('.status-pick button')].find(b => W.norm(b) === 'Active'));
  const wait = [...probe().querySelectorAll('button')].find(b => /รอเตียง/.test(b.textContent));
  T.ok('4.37 back to Active onto a bed given away: an older child is offered to come back waiting for a bed, not sent to Edit', !!wait && !/กด Edit/.test(W.norm(probe())), W.norm(probe()));
  if (wait) await tap(wait);
  T.eq('4.38 …and that is what is sent: Active, no bed, the bed it left until the day it was discharged', sent && [sent.status, sent.statusDate, sent.currentBed, (sent.bedHistory || []).map(x => [x.bed, x.date]), sent.ruleSet],
    ['Active', null, '', [['SK15B 3', addDays(today, -10)]], 'paed']);
  // The answer to the first tap is lost (onSubmit resolves to a failure), and the nurse taps again.
  const taps = [];
  await render(h(G.StatusModal, { key: 'back-twice', patient: left, patients: [...infants.filter(p => p !== kid), left, taker], onClose: noop, onSubmit: (p) => { taps.push(p); return { ok: false, error: 'x' }; }, mergeBaseFor: () => left }));
  await tap([...probe().querySelectorAll('.status-pick button')].find(b => W.norm(b) === 'Active'));
  for (let i = 0; i < 2; i++) { const b = probe().querySelector('.older-back-waiting button'); if (b) await tap(b); await flush(); }
  T.ok('4.38a a second tap in the same dialog sends the same line, with the moment it was first made', taps.length === 2 && !!taps[0].bedHistory[0].at
    && JSON.stringify(taps[0].bedHistory) === JSON.stringify(taps[1].bedHistory), taps.map(p => p.bedHistory));
  await form('NICU');
  await set(field('Bed').querySelector('select'), 'SK15B 2');
  await set(field('GA').querySelector('select'), '39');
  await set(field('DOL at admit').querySelector('input'), '41');
  const hint = W.norm([...probe().querySelectorAll('span')].find(x => /newborn/.test(x.textContent) && /ฟอร์มเด็กโต/.test(x.textContent) && !x.closest('.older-child-stop')));
  T.ok('4.39 from NICU the hint names no button that is not there', !!hint && !/ด้านบน/.test(hint) && /สก/.test(hint), hint);
  await render(h(G.EditPatientModal, { key: 'blank', patient: kid, patients: infants, onClose: noop, onSubmit: noop, mergeBaseFor: () => kid, wards: HELD }));
  await set(field('Weight at start').querySelector('input'), '');
  T.ok('4.40 Edit says why Save is off', /กรอก Weight at start \(kg\) ก่อนบันทึก/.test(W.norm(probe())), W.norm(probe()).slice(-300));
  const erasedKid = { ...kid, name: '[PDPA-erased ' + today + ']', initials: '', dob: '' };
  const noDob = { ...W.patients(today)[0], dob: '' };
  T.eq('4.41 an erased older child is given no date of birth by the app, and a newborn with none gets the one its admission encodes, as before',
    [m.D.withDerivedDob(erasedKid).dob, m.D.withDerivedDob(noDob).dob, m.D.withDerivedDob(kid) === kid], ['', m.D.dobFromAdmission(noDob), true]);
  T.ok('4.41a …and the app\'s sync is what calls it', /incoming\.map\(D_A\.withDerivedDob\)/.test(read('app.jsx')) && !!m.D.dobFromAdmission(noDob));
  sent = null;
  await render(h(G.EditPatientModal, { key: 'erased', patient: erasedKid, patients: infants.map(p => (p === kid ? erasedKid : p)), onClose: noop, onSubmit: (p) => { sent = p; }, mergeBaseFor: () => erasedKid, wards: HELD }));
  const dxBox = field('Diagnosis').querySelector('input');
  await set(dxBox, 'แก้ diagnosis');
  const saveErased = [...probe().querySelectorAll('button')].find(b => /Save/.test(b.textContent));
  T.ok('4.42 …and its Edit still saves a corrected diagnosis, with no date of birth asked', !!saveErased && !saveErased.disabled, W.norm(probe()).slice(-300));
  if (saveErased && !saveErased.disabled) await tap(saveErased);
  T.eq('4.43 …sent with the date of birth still blank', sent && [sent.diagnosis, sent.dob, sent.ruleSet], ['แก้ diagnosis', '', 'paed']);
  await render(h(G.EditPatientModal, { key: 'erased-dates', patient: erasedKid, patients: infants.map(p => (p === kid ? erasedKid : p)), onClose: noop, onSubmit: noop, mergeBaseFor: () => erasedKid, wards: HELD }));
  T.eq('4.44 its two dates are shut, with a line that says why', [field('Admit date').querySelector('input').disabled, field('Date of birth').querySelector('input').disabled, /PDPA/.test(W.norm(probe().querySelector('.older-erased-note')))], [true, true, true]);
  const blankDob = { ...kid, dob: '' };
  await render(h(G.EditPatientModal, { key: 'blank-dob', patient: blankDob, patients: infants.map(p => (p === kid ? blankDob : p)), onClose: noop, onSubmit: noop, mergeBaseFor: () => blankDob, wards: HELD }));
  T.eq('4.45 a child who is not erased and has no date of birth is still asked for one, on open dates', [field('Date of birth').querySelector('input').disabled, /กรอก Date of birth ก่อนบันทึก/.test(W.norm(probe())),
    [...probe().querySelectorAll('button')].find(b => /Save/.test(b.textContent)).disabled, !!probe().querySelector('.older-erased-note')], [false, true, true, false]);
  T.done();
})().catch(e => { console.error(e); process.exit(1); });
