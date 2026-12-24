// verify-qi-weekly-totals-1224.cjs — QI_WeeklyTotals, the unit's TPN orders per
// finished week and its energy and protein per four weeks, as totals only.
// Pp, 2026-12-24: a draft of the totals, hidden when they come from fewer than
// 5 infants, with no ward split.
//
//   §1  one week: orders, late (after the cut-off), revised and infants for the
//       whole unit, equal to QI_SubmitTimes' ALL rows added up
//   §2  fewer than 5 infants: the row is hidden and carries no number
//   §3  a count from 1 to 4 infants, or leaving 1 to 4 infants behind it, is
//       blank; 0 is shown
//   §4  admission-day orders are not in `late`; `late_of` is blank when it, or
//       the orders outside it, come from 1 to 4 infants (Vera, 2026-12-24)
//   §5  left out: an erased infant, a draft, an EN order, a superseded row,
//       "other", no registry row; a week not yet settled has no row
//   §6  four weeks of energy and protein by day of life
//   §7  the tab: a finished period is written once and never again, whatever
//       changes in Daily_Log afterwards; no patient field
//   §8  out of doPost's reach; a schema fault or a foreign tab throws first
//
// Made-up infants only (this repo is public). No npm dependencies.
//
// NEGATIVE CONTROL: red against the backend before it (no qiWeeklyTotals):
//   git show origin/main:gas-backend.gs > /tmp/gas-main.gs
//   NEOFEED_GAS_SRC=/tmp/gas-main.gs node test/verify-qi-weekly-totals-1224.cjs
process.env.TZ = process.env.TZ || 'Asia/Bangkok';
const crypto = require('crypto');
const { boot, recorder, withNow, addDays, bkkMidnight } = require('./gas-vm-sandbox.cjs');
const T = recorder('QI WEEKLY TOTALS');

const W1 = '2026-11-02';           // a Monday, the first week the tab holds
const W2 = addDays(W1, 7);
const at = (day, hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(bkkMidnight(day).getTime() + (h * 60 + m) * 60000).toISOString();
};
const HEADERS = ['kind', 'from', 'to', 'group', 'hidden', 'infants', 'orders', 'late', 'late_of', 'late_pct',
  'revised', 'kcal_mean', 'protein_mean', 'min_infants', 'cutoff', 'frozen_at'];
const H = Object.fromEntries(HEADERS.map((k, i) => [k, i]));
const NUMS = ['infants', 'orders', 'late', 'late_of', 'late_pct', 'revised', 'kcal_mean', 'protein_mean'];

// A Daily_Log row. `pub` the Submit stamp (AH); `rev` the order's revision.
function logRow(g, sid, day, { route = 'TPN central', status = 'submitted', pub = '', rev = 1, sup = '', dol = 5, kcal = 90, pro = 3 } = {}) {
  return g.logRow(sid, day, { 2: dol, 6: pro, 7: kcal, 13: route, 14: status,
    24: JSON.stringify({ wtG: 1250, aaPerKg: 3, stops: [], orderRev: rev }),
    25: crypto.randomUUID(), 26: pub || at(day, '08:00'), 31: '2026-11-16.1', 33: pub, 35: rev, 37: sup });
}
function sandbox() {
  const g = boot();
  // Admitted well before the first week unless a case says otherwise.
  g.pat = (sid, extra) => g.sheet('Patient_Registry').data.push(g.patRow(sid, Object.assign({ 7: bkkMidnight('2026-10-20'), 10: 'NICU 3' }, extra)));
  g.log = (row) => g.sheet('Daily_Log').data.push(row);
  g.order = (sid, day, hhmm, extra) => g.log(logRow(g, sid, day, Object.assign({ pub: at(day, hhmm) }, extra)));
  g.totals = (opts) => g.sb.qiWeeklyTotals(g.sheet('Daily_Log').data, g.sheet('Patient_Registry').data,
    Object.assign({ through: addDays(W1, 6), now: new Date(at(addDays(W1, 9), '01:30')) }, opts || {}));
  return g;
}
const ids = (n, from = 1) => Array.from({ length: n }, (_, i) => 'NF-' + (from + i));
const week = (out, from) => (out.rows || []).find(r => r[H.kind] === 'week' && r[H.from] === (from || W1));
const view = (r, keys) => (r ? keys.map(k => r[H[k]]) : 'no row');

T.section('§1 one week for the whole unit', () => {
  const g = sandbox();
  if (typeof g.sb.qiWeeklyTotals !== 'function') { T.ok('qiWeeklyTotals exists', false); return; }
  ids(4).forEach(s => g.pat(s)); g.pat('NF-5', { 10: 'SCN 2' }); g.pat('NF-6', { 10: 'SCN 4' });
  ids(6).forEach(s => {
    g.order(s, W1, '15:00');                                   // Monday: after 14:00
    g.order(s, addDays(W1, 1), '10:00', { rev: 2 });           // Tuesday: a second version, before it
    g.order(s, addDays(W1, 2), '10:00');
  });
  const out = g.totals();
  T.eq('one row, the week Monday to Sunday, group ALL, shown', view(week(out), ['kind', 'from', 'to', 'group', 'hidden']),
    ['week', W1, '2026-11-08', 'ALL', 'no']);
  T.eq('6 infants, 18 orders, 6 late of 18 (33 %), 6 revised', view(week(out), ['infants', 'orders', 'late', 'late_of', 'late_pct', 'revised']),
    [6, 18, 6, 18, 33, 6]);
  T.eq('no energy or protein on a week row; the threshold and the cut-off are on it', view(week(out), ['kcal_mean', 'protein_mean', 'min_infants', 'cutoff']),
    ['', '', 5, '14:00']);
  T.eq('every row is 16 columns', out.rows.every(r => r.length === 16), true);
  // The same orders as QI_SubmitTimes counts them (ALL = NICU + SCN).
  const days = g.sb.qiSubmitDays(g.sheet('Daily_Log').data, g.sheet('Patient_Registry').data,
    { from: W1, to: addDays(W1, 6), now: new Date(at(W2, '01:00')) }).rows.filter(r => r[2] === 'ALL');
  const sum = (i) => days.reduce((a, r) => a + r[i], 0);
  T.eq('orders, late and revised equal QI_SubmitTimes\' ALL rows added up (after_cutoff less the admission-day ones)',
    view(week(out), ['orders', 'late', 'revised']), [sum(3), sum(8) - sum(16), sum(10)]);
  T.eq('there is no row per ward', out.rows.map(r => r[H.group]), ['ALL']);
});

T.section('§2 fewer than 5 infants: hidden, no number', () => {
  const g = sandbox();
  ids(4).forEach(s => { g.pat(s); g.order(s, W1, '15:00'); g.order(s, addDays(W1, 1), '10:00'); });
  const r = week(g.totals());
  T.eq('4 infants: hidden', view(r, ['hidden'].concat(NUMS)), ['yes', '', '', '', '', '', '', '', '']);
  T.eq('a week with no order is hidden too, so "hidden" never means "1 to 4"', view(week(sandbox().totals()), ['hidden', 'orders']), ['yes', '']);
  T.eq('with the threshold at 4 the same week is shown', view(week(g.totals({ minInfants: 4 })), ['hidden', 'infants', 'orders', 'min_infants']), ['no', 4, 8, 4]);
});

T.section('§3 a small count is blank; 0 is shown', () => {
  const one = sandbox();
  ids(5).forEach(s => { one.pat(s); [0, 1, 2].forEach(d => one.order(s, addDays(W1, d), s === 'NF-1' && d === 0 ? '16:00' : '10:00')); });
  T.eq('one infant late once: late and its percentage are blank, the rest stands',
    view(week(one.totals()), ['hidden', 'infants', 'orders', 'late', 'late_of', 'late_pct', 'revised']), ['no', 5, 15, '', 15, '', 0]);
  const none = sandbox();
  ids(5).forEach(s => { none.pat(s); none.order(s, W1, '10:00'); });
  T.eq('nobody late: 0 is shown', view(week(none.totals()), ['late', 'late_of', 'late_pct', 'revised']), [0, 5, 0, 0]);
  const rest = sandbox();
  ids(6).forEach(s => { rest.pat(s); [0, 1].forEach(d => rest.order(s, addDays(W1, d), s === 'NF-6' ? '10:00' : '16:00')); });
  T.eq('five always late and one never: late is blank, or orders minus late would count the one',
    view(week(rest.totals()), ['orders', 'late', 'late_pct']), [12, '', '']);
  const rev = sandbox();
  ids(5).forEach(s => { rev.pat(s); rev.order(s, W1, '10:00', { rev: s === 'NF-2' ? 2 : 1 }); });
  T.eq('one infant with a second version: revised is blank', view(week(rev.totals()), ['orders', 'revised', 'late']), [5, '', 0]);
});

T.section('§4 admission-day orders are kept apart from late', () => {
  // NF-1 is admitted on Monday and ordered at 16:00 that day: not a late order.
  const g = sandbox();
  ids(6).forEach(s => { g.pat(s, s === 'NF-1' ? { 7: bkkMidnight(W1) } : {}); [0, 1, 2].forEach(d => g.order(s, addDays(W1, d), s === 'NF-1' && d === 0 ? '16:00' : '10:00')); });
  T.eq('an admission-day order after 14:00 is not late; with one such infant, late_of and the percentage are blank',
    view(week(g.totals()), ['orders', 'late', 'late_of', 'late_pct']), [18, 0, '', '']);
  // Five admitted on Monday: the orders outside late_of come from 5 infants.
  const g5 = sandbox();
  ids(6).forEach(s => { g5.pat(s, s === 'NF-6' ? {} : { 7: bkkMidnight(W1) }); [0, 1, 2].forEach(d => g5.order(s, addDays(W1, d), d === 0 ? '16:00' : '10:00')); });
  T.eq('five admitted that Monday: 18 orders, late_of is the 13 others; one infant late among them, so late is blank',
    view(week(g5.totals()), ['orders', 'late', 'late_of', 'late_pct']), [18, '', 13, '']);
  // An order with no Submit stamp is outside late_of too.
  const gn = sandbox();
  ids(5).forEach(s => { gn.pat(s); gn.order(s, W1, '10:00'); });
  gn.log(logRow(gn, 'NF-1', addDays(W1, 1), {}));
  T.eq('one order with no Submit time: counted in orders, late_of blank', view(week(gn.totals()), ['orders', 'late', 'late_of', 'late_pct']), [6, 0, '', '']);
  // Vera, 2026-12-24: orders minus late is the orders on time AND the ones outside late_of.
  const v1 = sandbox();
  ids(5).forEach(s => { v1.pat(s); v1.order(s, W1, '16:00'); });
  v1.pat('NF-6', { 7: bkkMidnight(W1) }); v1.order('NF-6', W1, '16:00');
  T.eq('five always late and a sixth with only an admission-day order: late is blank, or orders minus late would be that one order',
    view(week(v1.totals()), ['orders', 'late', 'late_of', 'late_pct']), [6, '', '', '']);
  // …and late_of is itself a count: blank when it comes from 1 to 4 infants.
  const v2 = sandbox();
  ids(5).forEach(s => { v2.pat(s, { 7: bkkMidnight(W1) }); v2.order(s, W1, '16:00'); });
  v2.pat('NF-6'); v2.order('NF-6', W1, '10:00');
  T.eq('five with only an admission-day order and one ordinary order: late and late_of are blank',
    view(week(v2.totals()), ['orders', 'late', 'late_of', 'late_pct']), [6, '', '', '']);
});

T.section('§5 what is left out, and a week not yet settled', () => {
  const g = sandbox();
  ids(5).forEach(s => { g.pat(s); g.order(s, W1, '10:00'); });
  g.pat('NF-6', { 1: '[PDPA-erased 2026-11-10]' }); g.order('NF-6', W1, '16:00');
  g.pat('NF-7'); g.log(logRow(g, 'NF-7', W1, { status: 'draft' }));
  g.pat('NF-8'); g.order('NF-8', W1, '16:00', { route: 'Enteral only' });
  g.order('NF-1', addDays(W1, 1), '09:00', { sup: at(addDays(W1, 1), '11:00') });       // replaced by a later version
  g.pat('NF-9', { 10: 'OR 1' }); g.order('NF-9', W1, '16:00');                           // a free-text bed: "other"
  g.order('NF-99', W1, '16:00');                                                        // no registry row
  g.order('NF-1', W2, '10:00');                                                         // next week
  const out = g.totals();
  T.eq('5 infants, 5 orders, nobody late', view(week(out), ['infants', 'orders', 'late']), [5, 5, 0]);
  T.eq('the run reports what it left out, as counts', [out.leftOut.erased, out.leftOut.drafts, out.leftOut.otherWard, out.leftOut.noRegistryRow], [1, 1, 1, 1]);
  T.eq('through Sunday: the week has a row, the next one has none', [!!week(out), !!week(out, W2)], [true, false]);
  T.eq('through Saturday: no row yet', g.totals({ through: addDays(W1, 5) }).rows.length, 0);
  T.eq('through the next Sunday: two week rows, in order', g.totals({ through: addDays(W2, 6) }).rows.map(r => r[H.from]), [W1, W2]);
  T.eq('nothing before the first Monday the tab holds', g.totals({ from: W2, through: addDays(W2, 6) }).rows.map(r => r[H.from]), [W2]);
});

T.section('§6 four weeks of energy and protein by day of life', () => {
  const g = sandbox();
  ids(9).forEach(s => g.pat(s));
  ids(5).forEach((s, i) => { g.order(s, W1, '10:00', { dol: 2, kcal: 60 + i, pro: 2 }); g.order(s, addDays(W1, 14), '10:00', { dol: 16, kcal: 110, pro: 3.5 }); });
  ids(4, 6).forEach(s => g.order(s, W1, '10:00', { dol: 5, kcal: 80, pro: 3 }));
  g.order('NF-1', addDays(W1, 1), '10:00', { dol: 3, kcal: '', pro: 2 });             // no energy on record
  g.order('NF-2', addDays(W1, 1), '10:00', { dol: 3, kcal: 0, pro: 2 });              // energy 0: a draft's placeholder, not a value
  const out = g.totals({ through: addDays(W1, 27) });
  const blocks = out.rows.filter(r => r[H.kind] === 'block');
  T.eq('four rows for the four weeks, one per band of day of life', blocks.map(r => [r[H.from], r[H.to], r[H.group]]),
    [[W1, '2026-11-29', 'DOL 1-3'], [W1, '2026-11-29', 'DOL 4-7'], [W1, '2026-11-29', 'DOL 8-14'], [W1, '2026-11-29', 'DOL 15+']]);
  T.eq('DOL 1-3: 5 infants, mean energy 62 and protein 2 (the orders with no energy and with 0 left out); no infant count on a block row', view(blocks[0], ['hidden', 'infants', 'kcal_mean', 'protein_mean', 'orders', 'late']), ['no', '', 62, 2, '', '']);
  T.eq('DOL 4-7: 4 infants, hidden', view(blocks[1], ['hidden', 'infants', 'kcal_mean', 'protein_mean']), ['yes', '', '', '']);
  T.eq('DOL 8-14: nobody, hidden', view(blocks[2], ['hidden', 'infants']), ['yes', '']);
  T.eq('DOL 15+: 5 infants, 110 and 3.5', view(blocks[3], ['hidden', 'infants', 'kcal_mean', 'protein_mean']), ['no', '', 110, 3.5]);
  T.eq('both are counted as left out of the means', out.leftOut.noNutrition, 2);
  T.eq('week rows come first, then the block', out.rows.map(r => r[H.kind]), ['week', 'week', 'week', 'week', 'block', 'block', 'block', 'block']);
  T.eq('three weeks in: no block row yet', g.totals({ through: addDays(W1, 26) }).rows.filter(r => r[H.kind] === 'block').length, 0);
  // Cold check, 2026-12-24: 19 infants in the week, three bands of 5 and one of 4.
  const b19 = sandbox();
  ids(19).forEach((s, i) => { b19.pat(s); b19.order(s, W1, '10:00', { dol: i < 5 ? 2 : i < 10 ? 5 : i < 15 ? 10 : 20 }); });
  const o19 = b19.totals({ through: addDays(W1, 27) });
  T.eq('the week shows 19 infants; no band says how many it holds, so 19 less the shown bands is not on the tab',
    [week(o19)[H.infants], o19.rows.filter(r => r[H.kind] === 'block').map(r => [r[H.hidden], r[H.infants]])],
    [19, [['no', ''], ['no', ''], ['no', ''], ['yes', '']]]);
  const half = sandbox();
  ids(5).forEach(s => { half.pat(s); half.order(s, W1, '10:00', { dol: 3.5, kcal: 70, pro: 2 }); });
  T.eq('a day of life of 3.5 falls in DOL 4-7, not in no band', half.totals({ through: addDays(W1, 27) }).rows.filter(r => r[H.kind] === 'block').map(r => r[H.kcal_mean]), ['', 70, '', '']);
  const dec = sandbox();
  ids(5).forEach((s, i) => { dec.pat(s); dec.order(s, W1, '10:00', { dol: 1, kcal: i < 2 ? 61 : 60, pro: i < 1 ? 2.5 : 2 }); });
  T.eq('means keep one decimal', view(dec.totals({ through: addDays(W1, 27) }).rows.find(r => r[H.kind] === 'block'), ['kcal_mean', 'protein_mean']), [60.4, 2.1]);
});

T.section('§7 the tab: a finished period is written once', () => {
  const g = sandbox();
  g.env.strictRows = true;
  ids(6).forEach(s => { g.pat(s); g.order(s, W1, '15:00'); g.order(s, addDays(W1, 1), '10:00'); g.order(s, W2, '10:00'); });
  const run = (day) => withNow(Date.parse(at(day, '01:30')), () => g.sb.qiWeeklyTotalsRefresh());
  T.eq('on Tuesday the week that ended on Sunday is not settled: the tab has its header only', [run('2026-11-10').added, (g.sheet('QI_WeeklyTotals') || { data: [] }).data], [0, [HEADERS]]);
  const first = run('2026-11-11');
  const sh = g.sheet('QI_WeeklyTotals');
  T.eq('on Wednesday it is written: one row', [first.ok, first.added, sh.data.length], [true, 1, 2]);
  T.eq('…6 infants, 12 orders, 6 late of 12 (50 %), frozen at the run', sh.data[1].slice(0, 11).concat(sh.data[1][15]),
    ['week', W1, '2026-11-08', 'ALL', 'no', 6, 12, 6, 12, 50, 0, at('2026-11-11', '01:30')]);
  T.eq('dates and words are plain text, counts are numbers', [1, 2, 3, 4, 5, 16, 6, 7, 12].map(c => sh.formats['2,' + c]), ['@', '@', '@', '@', '@', '@', '0', '0', '0.0']);
  const frozen = JSON.stringify(sh.data[1]);
  // Afterwards: two infants erased (4 left), and a late order added to that week.
  [1, 2].forEach(i => { g.sheet('Patient_Registry').data[i][1] = '[PDPA-erased 2026-11-12]'; });
  g.order('NF-3', addDays(W1, 3), '17:00');
  T.eq('a rebuild would now hide the week (4 infants)…', view(week(g.totals()), ['hidden']), ['yes']);
  const again = run('2026-11-12');
  T.eq('…but the next run adds nothing and leaves the row as it was', [again.added, again.kept, sh.data.length, JSON.stringify(sh.data[1]) === frozen], [0, 1, 2, true]);
  const third = run('2026-11-18');
  T.eq('a week later the next week is added after it; it has 4 infants, so it is hidden', [third.added, sh.data.length, JSON.stringify(sh.data[1]) === frozen, sh.data[2].slice(0, 7)],
    [1, 3, true, ['week', W2, '2026-11-15', 'ALL', 'yes', '', '']]);
  const fourth = run('2026-12-02');
  T.eq('on 2 December: two more weeks and the first four-week block (4 bands)', [fourth.added, sh.data.slice(3).map(r => r[0] + ' ' + r[1] + ' ' + r[3])],
    [6, ['week 2026-11-16 ALL', 'week 2026-11-23 ALL', 'block 2026-11-02 DOL 1-3', 'block 2026-11-02 DOL 4-7', 'block 2026-11-02 DOL 8-14', 'block 2026-11-02 DOL 15+']]);
  T.eq('the first row is still the one written on 11 November', JSON.stringify(sh.data[1]) === frozen, true);
  const flat = sh.data.flat().map(String).join('|');
  T.eq('no patient field: no NeoFeed ID, entryId, e-mail, name or Thai text in the tab',
    [/NF-/.test(flat), /[0-9a-f]{8}-[0-9a-f]{4}-/.test(flat), /@/.test(flat), /[฀-๿]/.test(flat)], [false, false, false, false]);
  T.eq('the tab\'s name is not a log tab (NF-08 treats /log|audit/i as one)', /log|audit/i.test('QI_WeeklyTotals'), false);
  T.eq('the tab is 16 columns wide', sh.maxColumns, 16);
  // A year of weeks and blocks on a 1000-row grid still fits; a short grid grows.
  const small = sandbox();
  small.env.strictRows = true;
  const tab = small.sb._book().insertSheet('QI_WeeklyTotals');
  tab.maxRows = 3;
  let err = '';
  try { withNow(Date.parse(at('2026-12-30', '01:30')), () => small.sb.qiWeeklyTotalsRefresh()); } catch (e) { err = e.message; }
  T.eq('an empty tab with 3 rows of grid: it grows, 8 weeks and 2 blocks are written', [err, tab.data.length], ['', 1 + 8 + 8]);
});

T.section('§8 out of doPost\'s reach; a fault throws before anything is written', () => {
  const g = sandbox();
  g.addStaff('adm@kcmh.test', 'admin', 'Admin-Password-1');
  const tok = g.session('adm@kcmh.test', 'admin');
  for (const action of ['qiWeeklyTotalsRefresh', 'qiWeeklyTotals']) {
    const res = g.post({ token: tok, action });
    T.ok(`an admin's POST of "${action}" runs nothing`, !(res && res.ok) && !g.sheet('QI_WeeklyTotals'), res);
  }
  const g2 = sandbox();
  g2.sheet('Daily_Log').data[0][33] = 'publishedAt';   // a header typed over by hand
  let threw = false;
  try { withNow(Date.parse(at('2026-11-11', '01:30')), () => g2.sb.qiWeeklyTotalsRefresh()); } catch (e) { threw = true; }
  T.eq('a Daily_Log header changed by hand: the run throws and writes no tab', [threw, !g2.sheet('QI_WeeklyTotals')], [true, true]);
  const g3 = sandbox();
  ids(5).forEach(s => { g3.pat(s); g3.order(s, W1, '10:00'); });
  const other = g3.sb._book().insertSheet('QI_WeeklyTotals');
  other.data.push(['week', 'orders'], ['2026-11-02', 40]);
  let msg = '';
  try { withNow(Date.parse(at('2026-11-11', '01:30')), () => g3.sb.qiWeeklyTotalsRefresh()); } catch (e) { msg = e.message; }
  T.eq('a tab of that name with another header: the run throws and leaves it alone', [/header/i.test(msg), other.data], [true, [['week', 'orders'], ['2026-11-02', 40]]]);
});

T.done();
