// verify-entry-lock-1225.cjs — a ward with yesterday's Need Entry still open
// starts nothing new today: no New session, no order dated today.
//
// Pp, 2026-12-25: "ในวอร์ด SCN และ NICU ของ Neofeed ถ้าวันก่อนหน้ายังลง Need Entry
// ได้ไม่ครบวันถัดไปจะไม่สามารถเริ่มต้นเซสชันใดได้เลยให้ alert ขึ้นมาว่าให้ไปลง Need Entry
// ให้ครบก่อน". Asked the same day: it starts on 2026-12-26, and an urgent case may
// go on with a reason.
//
// The rule is D.entryLockGaps; the notice is registry.jsx EntryLockNotice. Synthetic
// only. Deps in test/README.md.
const { boot, runScenarios, mkPatient, addDays, TODAY, DOCTOR } = require('./review-0917-boot.cjs');

const YDAY = addDays(TODAY, -1);
const entry = (ts, over = {}) => ({ ts, entryId: 'e-' + ts + (over.status || ''), lastModified: ts + 'T03:00:00.000Z',
  status: 'submitted', dol: 3, weight: 900, calcInput: {}, ...over });
const bag = (ts, over) => entry(ts, over);
const noTpn = (ts, over) => entry(ts, { calcInput: { noTpn: true }, ...over });
const A1 = mkPatient();
const B2 = mkPatient({ sessionId: 'BB-BW800', name: 'BB', initials: 'BB', currentBed: 'NICU 2' });
const S1 = mkPatient({ sessionId: 'SS-BW950', name: 'SS', initials: 'SS', currentBed: 'SCN 1' });

// AA done yesterday, BB not: BB is the gap. SCN is complete.
async function setup(over = {}) {
  const t = boot({ entryLock: true, patients: [A1, B2, S1],
    log: { 'AA-BW900': [bag(YDAY)], 'SS-BW950': [bag(YDAY)] }, session: DOCTOR, ...over });
  t.unquiet = t.quiet();
  await t.start();
  t.notice = () => document.querySelector('.entry-lock');
  t.form = () => document.querySelector('[data-back-confirm="Register new session"]');
  t.calc = () => !!t.btn(/Save draft/);
  t.openCalc = async (ward, re) => { await t.rail(/Patients/); if (document.querySelector('.ward-tile')) await t.pickWard(ward); await t.openPatientRow(re); await t.rail(/Calculator/); };
  t.reason = async (v) => {
    const el = document.querySelector('.entry-lock textarea');
    const set = Object.getOwnPropertyDescriptor(t.window.HTMLTextAreaElement.prototype, 'value').set;
    await t.act(async () => { set.call(el, v); el.dispatchEvent(new t.window.Event('input', { bubbles: true })); });
    await t.flush();
  };
  return t;
}

runScenarios(__filename, 'verify-entry-lock-1225', {
  async 'rule'(A) {
    console.log('\n── the rule (D.entryLockGaps) ──');
    const t = await setup();
    const D = t.D();
    const gaps = (ps, log, ward = 'NICU', day = TODAY) => D.entryLockGaps(ps, log, ward, day).map(p => p.sessionId);
    const one = (entries, over) => gaps([mkPatient(over)], { 'AA-BW900': entries }).length === 1;
    A.ok('a bag yesterday: complete', !one([bag(YDAY)]));
    A.ok('nothing yesterday: open', one([]));
    A.ok('an order today does not answer for yesterday', one([bag(TODAY)]));
    A.ok('a draft yesterday is not Submitted: open', one([bag(YDAY, { status: 'draft' })]));
    A.ok('No TPN 2 days before: yesterday was not asked', !one([noTpn(addDays(TODAY, -2))]));
    A.ok('…and today\'s bag does not make yesterday asked', !one([noTpn(addDays(TODAY, -2)), bag(TODAY)]));
    A.ok('No TPN today does not hide a yesterday that was asked', one([bag(addDays(TODAY, -2)), noTpn(TODAY)]));
    A.ok('No TPN 4 days before: yesterday was day 3, asked', one([noTpn(addDays(TODAY, -4))]));
    A.ok('admitted yesterday: asked', one([], { admissionDate: YDAY }));
    A.ok('admitted today: not on the ward yesterday', !one([], { admissionDate: TODAY }));
    A.ok('discharged: not asked', !one([], { status: 'Discharged', statusDate: TODAY }));
    A.eq('each ward answers for itself', [gaps([A1, S1], {}, 'NICU'), gaps([A1, S1], {}, 'SCN')], [['AA-BW900'], ['SS-BW950']]);
    A.eq('an iso room is NICU\'s', gaps([mkPatient({ currentBed: 'iso 1-1' })], {}).length, 1);
    A.eq('no ward: never', gaps([mkPatient({ currentBed: '' })], {}, 'other'), []);
    D.ENTRY_LOCK.from = addDays(TODAY, 1);
    A.eq('before its first day: never', gaps([A1], {}), []);
    D.ENTRY_LOCK.from = TODAY;
    A.eq('on its first day it asks about the day before', gaps([A1], {}), ['AA-BW900']);
  },

  async 'first-day'(A) {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'data.js'), 'utf8');
    A.ok('the lock starts on 2026-12-26 (Pp, 2026-12-25)', /ENTRY_LOCK = \{ from: "2026-12-26", wards: \["NICU", "SCN"\] \}/.test(src));
  },

  async 'new-session'(A) {
    console.log('\n── New session ──');
    const t = await setup();
    await t.pickWard('NICU');
    await t.click(t.btn(/New session/));
    A.ok('NICU: the alert, not the form', !!t.notice() && !t.form());
    A.ok('…says what to do', /Need Entry/.test(t.notice().textContent) && /ให้ครบก่อน/.test(t.notice().textContent));
    A.ok('…names BB, not AA', /BB/.test(t.notice().textContent) && !/AA/.test(t.notice().textContent));
    const skip = () => t.btn(/ทำต่อ/, t.notice());
    A.ok('no reason, no way on', skip().disabled);
    await t.reason('   ');
    A.ok('a blank reason is no reason', skip().disabled);
    await t.reason('เคสด่วน admit ใหม่');
    await t.click(skip());
    A.ok('a reason opens the form', !!t.form() && !t.notice());
  },

  async 'new-session-clear'(A) {
    const t = await setup();
    await t.pickWard('SCN');
    await t.click(t.btn(/New session/));
    A.ok('SCN is complete: the form opens at once', !!t.form() && !t.notice());
  },

  async 'order'(A) {
    console.log('\n── today\'s order ──');
    const t = await setup();
    await t.openCalc('NICU', /AA/);
    A.ok('AA, whose own yesterday is in, is held by BB\'s', !!t.notice() && !t.calc());
    await t.click(t.btn(/BB/, t.notice()));
    await t.flush(80);
    A.ok('a tap on BB opens yesterday\'s order', t.calc() && !t.notice() && /กำลังบันทึกย้อนหลัง/.test(t.text()));
    A.ok('…on BB', /BB/.test(document.querySelector('.patient-strip')?.textContent || ''));
  },

  async 'order-draft'(A) {
    const t = await setup({ log: { 'AA-BW900': [bag(YDAY)], 'BB-BW800': [bag(YDAY, { status: 'draft' })] } });
    await t.openCalc('NICU', /AA/);
    A.ok('a draft yesterday holds the ward, and says so', /ร่าง/.test(t.notice()?.textContent || ''));
    await t.click(t.btn(/BB/, t.notice()));
    await t.flush(80);
    A.ok('a tap opens that draft, not a second row', /แก้ไขบันทึกโภชนาการ/.test(t.text()));
  },

  async 'order-reason'(A) {
    console.log('\n── a reason goes with the order ──');
    const t = await setup();
    await t.openCalc('NICU', /AA/);
    await t.reason('ต้องสั่ง TPN ก่อน 14:00');
    await t.click(t.btn(/ทำต่อ/, t.notice()));
    A.ok('the calculator opens', t.calc() && !t.notice());
    await t.click(t.btn(/Save draft/));
    await t.flush(80);
    const sent = t.callsOf('logDailyNutrition')[0]?.entry;
    A.eq('the save carries the reason and its day', [sent?.calcInput?.entryLockSkip?.reason, sent?.calcInput?.entryLockSkip?.day], ['ต้องสั่ง TPN ก่อน 14:00', TODAY]);
    // Saved again (an edit), the reason stays: gas-backend.gs reads a calcInput key that goes
    // missing as a changed order.
    await t.openCalc('NICU', /AA/);
    await t.rail(/Dashboard/);
    await t.click(t.btn(/New log|แก้ไข|บันทึก/));
    const go = t.btn(/ดำเนินการต่อ/); if (go) await t.click(go);
    await t.flush(80);
    A.ok('today\'s own draft opens with no alert', !t.notice() && /แก้ไขบันทึกโภชนาการ/.test(t.text()));
    await t.click(t.btn(/Save draft/));
    await t.flush(80);
    A.eq('…and a re-save keeps the reason', t.callsOf('updateDailyNutrition')[0]?.entry?.calcInput?.entryLockSkip?.reason, 'ต้องสั่ง TPN ก่อน 14:00');
  },

  async 'reason-past-midnight'(A) {
    const t = await setup();
    await t.openCalc('NICU', /AA/);
    await t.reason('ด่วนก่อนเที่ยงคืน');
    await t.click(t.btn(/ทำต่อ/, t.notice()));
    t.clock.advance(24 * 3600e3);
    await t.click(t.btn(/Save draft/));
    await t.flush(80);
    const sent = t.callsOf('logDailyNutrition')[0]?.entry;
    A.eq('opened before midnight, saved after: that day\'s order keeps its reason', [sent?.ts, sent?.calcInput?.entryLockSkip?.reason], [TODAY, 'ด่วนก่อนเที่ยงคืน']);
  },

  async 'new-session-first-order'(A) {
    const t = await setup();
    await t.pickWard('NICU');
    await t.click(t.btn(/New session/));
    await t.reason('admit ด่วน');
    await t.click(t.btn(/ทำต่อ/, t.notice()));
    const f = t.form(), inputs = [...f.querySelectorAll('input')];
    await t.typeInto(inputs[0], 'กข'); await t.typeInto(inputs[1], 'คง');
    await t.typeInto(t.fieldInput('Birth weight', f) || t.fieldInput('BW', f), 1000);
    await t.selectVal([...f.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'boys')), 'boys');
    const ga = [...f.querySelectorAll('.field')].find(d => /GA/.test(d.querySelector('label')?.textContent || '')).querySelector('input,select');
    await (ga.tagName === 'SELECT' ? t.selectVal(ga, 28) : t.typeInto(ga, 28));
    await t.click(t.btn(/Register/, f));
    await t.flush(80);
    A.eq('registered', t.callsOf('registerPatient').length, 1);
    await t.rail(/Calculator/);
    A.ok('the new infant\'s first order asks nothing more', t.calc() && !t.notice());
    await t.click(t.btn(/Save draft/));
    await t.flush(80);
    A.eq('…and carries the reason', t.callsOf('logDailyNutrition')[0]?.entry?.calcInput?.entryLockSkip?.reason, 'admit ด่วน');
  },

  async 'order-other-infant'(A) {
    const t = await setup({ patients: [A1, B2, S1, mkPatient({ sessionId: 'CC-BW700', name: 'CC', initials: 'CC', currentBed: 'NICU 3' })],
      log: { 'AA-BW900': [bag(YDAY)], 'CC-BW700': [bag(YDAY)] } });
    await t.openCalc('NICU', /AA/);
    await t.reason('ด่วน');
    await t.click(t.btn(/ทำต่อ/, t.notice()));
    A.ok('AA goes on', t.calc());
    await t.openCalc('NICU', /CC/);
    A.ok('the reason was AA\'s: CC is asked', !!t.notice() && !t.calc());
  },

  async 'opens-by-itself'(A) {
    const t = await setup();
    await t.openCalc('NICU', /AA/);
    A.ok('held', !!t.notice());
    t.server.log['BB-BW800'] = [bag(YDAY)];
    await t.click(t.btn(/Sync/, t.notice()));
    await t.flush(80);
    A.ok('yesterday entered on another device: a Sync opens the order', t.calc() && !t.notice());
  },

  async 'open-form-is-never-shut'(A) {
    const t = await setup({ log: { 'AA-BW900': [bag(YDAY)], 'BB-BW800': [bag(YDAY)] } });
    await t.openCalc('NICU', /AA/);
    A.ok('complete: the calculator opens', t.calc());
    t.server.log['BB-BW800'] = [];
    await t.click(t.syncButton());
    await t.flush(80);
    A.ok('a gap that appears later leaves the open form alone', t.calc() && !t.notice());
  },

  async 'other-ward-bed'(A) {
    const t = await setup();
    await t.pickWard('SCN');
    await t.click(t.btn(/New session/));
    const f = t.form();
    A.ok('the form is open from SCN', !!f);
    const inputs = [...f.querySelectorAll('input')];
    const bed = [...f.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'NICU 3'));
    await t.selectVal(bed, 'NICU 3');
    await t.typeInto(inputs[0], 'กข'); await t.typeInto(inputs[1], 'คง');
    await t.typeInto(t.fieldInput('Birth weight', f) || t.fieldInput('BW', f), 1000);
    const selects = [...f.querySelectorAll('select')];
    await t.selectVal(selects.find(s => [...s.options].some(o => o.value === 'boys')), 'boys');
    const ga = [...f.querySelectorAll('.field')].find(d => /GA/.test(d.querySelector('label')?.textContent || ''));
    const gaEl = ga.querySelector('input,select');
    await (gaEl.tagName === 'SELECT' ? t.selectVal(gaEl, 28) : t.typeInto(gaEl, 28));
    const reg = t.btn(/Register/, f);
    A.ok('the form is complete', !reg.disabled);
    await t.click(reg);
    A.eq('a NICU bed from SCN\'s page does not get round NICU\'s lock', t.callsOf('registerPatient').length, 0);
    A.ok('…and the form says why', /Need Entry/.test(f.textContent));
  },
});
