// verify-weight-rules-1224.cjs — what a weight does after it is saved (Pp,
// 2026-12-24).
//
//   velocity  an order that repeats the last weight is not a weighing; from
//             2 kg, 20 g/day passes beside 15 g/kg/d
//   carried   a day weighed on unchanged milk, no order: the last order's mL
//             over the new weight, up to the day the milk is due a check
//   table     that row on the All entries table: not an order, not clickable
//   newlog    New log asks only which day, and on No TPN to check the milk
//   menu      Calculator in the menu, pressed from another day's order, opens
//             today's on the latest order's weight
//   draft     a draft waits for its weight, and (badge) the ward list says so
//   backend   gas-backend.gs keeps a draft with no weight and never submits one
//
// Made-up infants. Dev-only deps as in test/README.md.
const fs = require('fs');
const path = require('path');
const { boot, runScenarios, mkPatient, TODAY, addDays } = require('./review-0917-boot.cjs');

const near = (a, b, tol = 0.05) => a != null && Math.abs(a - b) <= tol;
// DOL n = TODAY - (now - n); every infant here is DOL `now` today.
const infant = (now, bw, weights) => mkPatient({ sessionId: 'WR-1', bw, dob: addDays(TODAY, 1 - now), admissionDate: addDays(TODAY, 1 - now),
  weights: [{ dol: 1, w: bw }, ...weights].map(w => ({ l: null, hc: null, ...w })) });
const order = (now, dol, weight, extra = {}) => ({ entryId: 'o' + dol, sessionId: 'WR-1', ts: addDays(TODAY, dol - now), dol, weight,
  status: 'submitted', lastModified: 'x', ...extra });
// Milk alone, 8 × 25 mL = 200 mL/day at `weight` (dosed at that weight).
const milk = (now, dol, weight, ci = {}) => order(now, dol, weight, { route: 'Enteral only', fluid: 200000 / weight, enVolPerKg: 200000 / weight,
  kcal: 134000 / weight, pro: 2.4, gir: 0, na: 1, k: 1, ca: 60, p: 30,
  calcInput: { curWtG: weight, tpnWtG: weight, noTpn: true, totalTPN_mL: 0, otherIV_mL: 0, enType: 'BM_20', enVol: 25, enFreq: 8, ...ci } });

runScenarios(__filename, 'WEIGHT RULES 2026-12-24', {
  async 'velocity'(A) {
    const D = boot({ patients: [mkPatient()] }).D();
    // Weighed on DOL 14, 21 and 28 (+16 g/kg/d); an order each day repeats it.
    const at = (d) => d >= 28 ? 1252 : d >= 21 ? 1119 : 1000;
    const grade = (now) => D.growthVelocity(infant(now, 950, [14, 21, 28].filter(d => d <= now).map(d => ({ dol: d, w: at(d) }))),
      Array.from({ length: now - 13 }, (_, i) => order(now, 14 + i, at(14 + i))));
    for (const now of [21, 24, 27, 28]) {
      const g = grade(now);
      A.ok(`weekly weights, DOL ${now}: about 16 g/kg/d and green`, near(g.vel, 16, 0.6) && g.status === 'ok');
    }
    const daily = infant(12, 900, Array.from({ length: 11 }, (_, i) => ({ dol: i + 2, w: 900 + 15 * (i + 1) })));
    const gd = D.growthVelocity(daily);
    A.ok('weighed daily: still the last seven weights, six days', gd.days === 6 && gd.from.dol === 6 && gd.to.dol === 12);

    const flat = (now) => D.growthVelocity(infant(now, 950, [{ dol: 5, w: 980 }, { dol: 10, w: 1050 }]),
      Array.from({ length: now - 10 }, (_, i) => order(now, 11 + i, 1050)));
    A.ok('the same weight for a week is the last weigh', flat(17).to.dol === 10);
    A.ok('…and past a week it is no gain, in red', flat(18).vel === 0 && flat(18).status === 'critical');

    const gain = (from, to) => D.growthVelocity(infant(20, 900, [{ dol: 10, w: from }, { dol: 20, w: to }]));
    const big = gain(2400, 2620);   // 22 g/day, about 8.8 g/kg/d
    A.ok('2.6 kg gaining 22 g/day passes', big.status === 'ok' && near(big.gPerDay, 22) && big.vel < 10);
    A.ok('…and the target names both', big.target === '≥ 15 g/kg/d หรือ ≥ 20 g/day');
    A.ok('exactly 20 g/day passes', gain(2400, 2600).status === 'ok');
    A.ok('19 g/day at 2.6 kg does not', gain(2410, 2600).status !== 'ok');
    A.ok('20 g/day reaching exactly 2,000 g passes', gain(1800, 2000).status === 'ok');
    const small = gain(1790, 1990);
    A.ok('20 g/day at 1,990 g is graded by g/kg/d alone', small.status !== 'ok' && small.target === '≥ 15 g/kg/d');
  },

  async 'carried'(A) {
    const D = boot({ patients: [mkPatient()] }).D();
    const rows = (p, log) => D.carriedMilkRows(p, log);
    const p = infant(20, 900, [{ dol: 17, w: 1250 }, { dol: 19, w: 1300 }]);
    const [r, ...more] = rows(p, [milk(20, 17, 1250)]);
    A.ok('weighed on DOL 19, ordered on DOL 17: one row, from DOL 17', !!r && more.length === 0 && r.dol === 19 && r.from === 17 && r.carried === true);
    A.ok('200 mL over 1,300 g = 153.8 mL/kg/d', r && near(r.fluid, 200 / 1.3) && near(r.enVolPerKg, 200 / 1.3));
    A.ok('energy moves with it', r && near(r.kcal, 134 / 1.3));
    A.ok('a row carries no entry id to open or save', r && r.entryId === undefined);
    A.eq('a day with its own order gets none', rows(p, [milk(20, 17, 1250), milk(20, 19, 1300)]).length, 0);
    A.eq('nor a day with a draft', rows(p, [milk(20, 17, 1250), { ...milk(20, 19, 1300), status: 'draft' }]).length, 0);
    const w = (dol) => infant(20, 900, [{ dol, w: 1300 }]);
    A.eq('the third day after the order still shows', rows(w(19), [milk(20, 16, 1250)]).length, 1);
    A.eq('the fourth does not: the milk is due a check', rows(w(20), [milk(20, 16, 1250)]).length, 0);
    A.eq('an order with a bag never carries', rows(p, [milk(20, 17, 1250, { noTpn: false, totalTPN_mL: 100, dexPct: 10, aaPerKg: 3 })]).length, 0);
    A.eq('nor one with IV fluid', rows(p, [milk(20, 17, 1250, { otherIV_mL: 20 })]).length, 0);
    const low = rows(infant(20, 1300, [{ dol: 19, w: 1200 }]), [milk(20, 17, 1300)])[0];
    A.ok('under birth weight the divisor is birth weight', low && near(low.fluid, 200 / 1.3) && low.weight === 1200);
  },

  async 'table'(A) {
    const p = infant(20, 900, [{ dol: 17, w: 1250 }, { dol: 19, w: 1300 }]);
    const t = boot({ patients: [p], log: { 'WR-1': [milk(20, 17, 1250)] } });
    t.quiet();
    await t.start(); await t.pickWard('NICU'); await t.openPatientRow(/AA/); await t.rail(/Dashboard/);
    const tr = document.querySelector('tr[data-carried]');
    const text = tr ? tr.textContent : '';
    A.ok('the row is on the table', !!tr && /ไม่มีใบสั่ง · คิดจากนม DOL 17/.test(text) && /1300/.test(text) && /153\.8|154/.test(text));
    A.ok('…with nothing to delete', !!tr && !tr.querySelector('button'));
    if (tr) await t.click(tr);
    A.ok('…and a click opens no order', !/กำลังแก้ไขบันทึก/.test(t.text()));
  },

  async 'newlog'(A) {
    // The weight question was tried and taken out the same day (2026-12-24).
    const t = boot({ patients: [infant(20, 900, [{ dol: 17, w: 1250 }])], log: { 'WR-1': [milk(20, 17, 1250)] } });
    t.quiet();
    await t.start(); await t.pickWard('NICU'); await t.openPatientRow(/AA/); await t.rail(/Dashboard/);
    await t.click(t.btn(/New log/));
    A.ok('no weight is asked for', !!document.querySelector('.picker') && !document.querySelector('.picker input:not([type="radio"])'));
    A.ok('No TPN: it says to check the milk', /เช็กก่อน Submit ว่ายังกินเท่าเดิมไหม/.test(t.bodyText()));
    await t.click(t.btn(/ดำเนินการต่อ/));
    A.eq('the order opens with Current weight empty', t.fieldInput('Current weight')?.value, '');
    A.eq('…and is worked on the last weight', Number(t.fieldInput('TPN calc. weight')?.value), 1250);
  },

  async 'menu'(A) {
    const t = boot({ patients: [infant(20, 900, [{ dol: 17, w: 1250 }])], log: { 'WR-1': [milk(20, 19, 1250), milk(20, 18, 1000)] } });
    t.quiet();
    await t.start(); await t.pickWard('NICU'); await t.openPatientRow(/AA/); await t.rail(/Dashboard/);
    const dosed = () => Number(t.fieldInput('TPN calc. weight')?.value);
    const row = [...document.querySelectorAll('tr')].find(r => /Submitted/.test(r.textContent) && /1,?250/.test(r.textContent));
    await t.click(row);
    A.eq('yesterday\'s order opens on its own weight', dosed(), 1250);
    await t.rail(/Calculator/);
    A.eq('from it, Calculator: today\'s starts from yesterday\'s 1,250 g, not the day before\'s', dosed(), 1250);
    A.eq('…with Current weight empty', t.fieldInput('Current weight')?.value, '');
    await t.rail(/Dashboard/);
    await t.click(t.btn(/New log/));
    await t.click([...document.querySelectorAll('input[name="logdate-mode"]')].at(-1));
    await t.typeInto(document.querySelector('.picker input[type=date]'), addDays(TODAY, -3));
    await t.click(t.btn(/ดำเนินการต่อ/));
    await t.typeInto(t.fieldInput('Current weight'), '1111');
    await t.rail(/Calculator/);
    A.eq('from a back-filled day too: its typed weight stays behind', t.fieldInput('Current weight')?.value, '');
    A.eq('…and today\'s starts from yesterday\'s weight', dosed(), 1250);
  },

  async 'draft'(A) {
    const D = boot({ patients: [mkPatient()] }).D();
    const p = infant(20, 900, [{ dol: 17, w: 1250 }]);
    const d = { ...order(20, 20, 0), status: 'draft' };
    A.eq('a draft with no weight today', D.draftNeedsWeight(p, [d]), true);
    A.eq('…weighed since: no longer', D.draftNeedsWeight(infant(20, 900, [{ dol: 20, w: 1300 }]), [d]), false);
    A.eq('a draft with its weight', D.draftNeedsWeight(p, [{ ...d, weight: 1280 }]), false);
    A.eq('it never counts as the infant\'s weight', D.currentWeight(p, [d]).w, 1250);
  },

  async 'badge'(A) {
    const p = infant(20, 900, [{ dol: 17, w: 1250 }]);
    const t = boot({ patients: [p], log: { 'WR-1': [{ ...order(20, 20, 0), status: 'draft' }] } });
    t.quiet();
    await t.start(); await t.pickWard('NICU');
    A.ok('the ward list names it', /DRAFT · ยังไม่ใส่น้ำหนัก/.test(t.bodyText()));
  },

  async 'backend'(A) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'gas-backend.gs'), 'utf8');
    const api = new Function(src + '\n;return { v: _validateLogEntry };')();
    const says = (e) => { try { api.v(e); return ''; } catch (x) { return x.message; } };
    const base = { dol: 5, fluid: 0, gir: 0, status: 'draft', calcInput: { stops: [], tpnWtG: '', tpnWtOverrideG: 0 } };
    A.eq('a draft with weight 0 is kept', says({ ...base, weight: 0 }), '');
    A.ok('a draft with 20 g is still refused', /Weight/.test(says({ ...base, weight: 20 })));
    A.ok('a draft with a blank weight is still refused', !!says({ ...base, weight: '' }));
    A.ok('a submitted order with weight 0 is refused', /Weight/.test(says({ ...base, weight: 0, status: 'submitted' })));

    // Submit locks the stored row, so the row's own weight is read again there.
    const SBX = require('./gas-vm-sandbox.cjs');
    const g = SBX.boot({ src: path.join(__dirname, '..', 'gas-backend.gs') });
    const today = SBX.wardToday(), lm = today + 'T02:00:00.000Z';
    g.sheet('Patient_Registry').data.push(g.patRow('AA-1', { 1: 'AA', 2: 'AA', 10: 'NICU 1' }));
    g.sheet('Daily_Log').data.push(g.logRow('AA-1', SBX.bkkMidnight(today), { 2: 5, 3: 0, 14: 'submitted', 26: lm,
      24: JSON.stringify({ stops: [] }) }));
    const row = g.sheet('Daily_Log').data.at(-1);
    const publish = () => g.sb.publishDailyLog('AA-1', String(row[25]), 'doctor@dev.local', lm, false);
    const no = publish();
    A.ok('Submit on a row stored with weight 0 is refused, naming it', /Current weight/.test(no.error || ''), no);
    row[3] = 1250;
    A.eq('…and goes once the weight is there', publish().ok, true);
  },
});
