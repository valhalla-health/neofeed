// verify-velocity-span-1220.cjs — Pp's three growth-velocity calls of
// 2026-12-20 (CHANGELOG.md 2026-12-20 (1)):
//
//   §1  Weight velocity needs at least five days between its two weights
//       (data.js growthVelocity point 4, GROWTH_VEL_MIN_DAYS). Two weights a
//       day or two apart are "shortSpan": no figure, no alert.
//   §2  Length and head velocity need at least seven days between their two
//       points (fenton.jsx GrowthVelocity, LEN_HC_MIN_DAYS). When the last
//       five points span less, the slope starts at the newest point a week or
//       more back; with none, the readout says so instead of a figure.
//   §3  Length faster than 1.3 cm/wk is amber with "ลองวัดซ้ำ", not red;
//       head circumference above 1.3 stays red (her call named length).
//   §4  The Alerts page raises nothing for a "shortSpan" weight.
//   §5  Pp's call of 2026-12-21: a weight back below birth weight inside the
//       five days is "belowBirthWeight", a critical alert (own id, growth-below-bw), red
//       on the chart; after a rise by DOL 7 it stays physiologicalLoss up to
//       DOL 14 (Pp, 2026-12-21).
//
// ── NEGATIVE CONTROL ───────────────────────────────────────────────────────
// Run against origin/main before this change (06d0a5a); §1–§3 must go red:
//   d=$(mktemp -d)
//   git -c core.autocrlf=false archive --format=tar 06d0a5a | tar -x -C "$d"
//   cp test/verify-velocity-span-1220.cjs "$d/test/"
//   ( cd "$d" && NODE_PATH=<main checkout>/node_modules TZ=Asia/Bangkok node test/verify-velocity-span-1220.cjs )
// Expected there: §1 grades two weights two days apart (critical, 0 g/kg/d),
// §2 prints a cm/wk figure for two lengths a day apart, §3 colours 1.5 cm/wk
// red, and §4 finds the critical alert. The controls pass on both.
//
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${yes ? '' : ` got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(72)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

// ── jsdom + the real modules ──────────────────────────────────────────────
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div><div id="probe"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
  Event: window.Event, CustomEvent: window.CustomEvent, MouseEvent: window.MouseEvent,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
global.ResizeObserver = window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
global.showToast = () => {};
window.print = () => {};
window.confirm = () => true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
global.ReactDOM = ReactDOM; window.ReactDOM = ReactDOM;
window.NEOFEED_CLIENT_ID = 'test-client';
window.NEOFEED_GAS_URL = '';           // GAS off: no network from this harness

const load = (f) => vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: f, configFile: false, babelrc: false,
}).code);
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
['icons.jsx', 'calculator.jsx', 'fenton.jsx', 'registry.jsx', 'log.jsx'].forEach(load);
load('app.jsx');
const D = window.NEOFEED_DATA;

const root = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 20)); }); };
const render = async (el) => { await act(async () => { root.render(el); }); await flush(); };
const probe = () => document.getElementById('probe');

// ── Fixtures: made-up shapes only, no real infant ─────────────────────────
const TODAY = D.todayLocal();
const ago = (days) => D.addDaysToDateStr(TODAY, -days);
const infant = (bw, dol, weights, extra = {}) => ({
  sessionId: `T-VS${bw}-${dol}`, name: 'ทด', initials: 'ทด', bw, ga: 30.0, sex: 'boys',
  dob: ago(dol - 1), admissionDate: ago(dol - 1), status: 'Active', currentBed: 'NICU 3',
  weights: [{ dol: 1, w: bw }, ...weights], lengths: [], hcs: [], ...extra,
});

// The Growth chart side panel's "Growth velocity" block, as text and node.
const velocityBlock = () => {
  const h = [...probe().querySelectorAll('.sub-h')].find(e => /growth velocity/i.test(e.textContent));
  return h ? h.parentElement : null;
};
const velocityText = () => {
  const b = velocityBlock();
  return b ? b.textContent.replace(/^growth velocity/i, '').trim() : null;
};
const velocityColor = () => {
  const num = velocityBlock()?.querySelector('.num');
  return num ? num.style.color : null;
};
// Render the chart and switch it to Length or HC with its own control.
const chartOn = async (p, label, dol) => {
  await render(React.createElement(window.FentonChart, { patient: p, entries: [], currentDol: dol }));
  const btn = [...probe().querySelectorAll('button')].find(b => b.textContent.trim() === label);
  if (!btn) throw new Error(`no "${label}" button`);
  await act(async () => { btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};
const lengths = (pairs) => pairs.map(([dol, v]) => ({ dol, v }));

(async () => {

  // ══════════════════════════════════════════════════════════════════════
  await section('§1 Weight: at least five days between the two weights', async () => {
    eq('GROWTH_VEL_MIN_DAYS is exported as 5', D.GROWTH_VEL_MIN_DAYS, 5);

    const two = infant(1000, 20, [{ dol: 8, w: 1000 }, { dol: 18, w: 1100 }, { dol: 20, w: 1100 }]);
    // regain at DOL 8, so the window is DOL 8..20: 12 days, graded.
    ok('control: a window from the regain longer than five days is graded', D.growthVelocity(two).vel != null, D.growthVelocity(two));

    const short2 = infant(1150, 10, [{ dol: 8, w: 1200 }, { dol: 10, w: 1200 }]);
    const g2 = D.growthVelocity(short2);
    eq('two weights above birth weight, two days apart: shortSpan', g2.status, 'shortSpan');
    eq('…no figure', g2.vel, null);
    eq('…the span is reported', g2.days, 2);
    ok('…with a reason that names the five days', /ไม่ถึง 5 วัน/.test(g2.reason || ''), g2.reason);

    const short4 = infant(1150, 12, [{ dol: 8, w: 1200 }, { dol: 12, w: 1240 }]);
    eq('four days apart: still shortSpan', D.growthVelocity(short4).status, 'shortSpan');

    const five = infant(1150, 13, [{ dol: 8, w: 1200 }, { dol: 13, w: 1290 }]);
    const g5 = D.growthVelocity(five);
    ok('five days apart: graded', g5.vel != null && ['ok', 'low', 'critical'].includes(g5.status), g5);
    eq('…over five days', g5.days, 5);

    // Daily weights: the window stays the last seven rows (six days), as before.
    const daily = infant(1000, 22, Array.from({ length: 12 }, (_, i) => ({ dol: 11 + i, w: 1050 + 20 * i })));
    const gd = D.growthVelocity(daily);
    eq('control: daily weights keep the last-seven-rows window (DOL 16→22)', [gd.from && gd.from.dol, gd.to && gd.to.dol], [16, 22]);

    // Regain on DOL 10, weighed on 10, 12, 13: since the regain only three days.
    const afterRegain = infant(1000, 13, [{ dol: 5, w: 920 }, { dol: 10, w: 1000 }, { dol: 12, w: 1030 }, { dol: 13, w: 1050 }]);
    eq('never reaches back before the regain: three days since it is shortSpan', D.growthVelocity(afterRegain).status, 'shortSpan');

    // The loss-window states are untouched.
    const losing = infant(1000, 6, [{ dol: 3, w: 930 }, { dol: 6, w: 950 }]);
    eq('control: below birth weight is still physiologicalLoss', D.growthVelocity(losing).status, 'physiologicalLoss');
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§1b Weight: the Growth chart readout for shortSpan', async () => {
    const short2 = infant(1150, 10, [{ dol: 8, w: 1200 }, { dol: 10, w: 1200 }]);
    await render(React.createElement(window.FentonChart, { patient: short2, entries: [], currentDol: 10 }));
    const t = velocityText();
    ok('the readout gives the reason, not a g/kg/d figure', /ไม่ถึง 5 วัน/.test(t || '') && !/g\/kg\/d/.test(t || ''), t);
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§2 Length and head: at least seven days between the two points', async () => {
    const p1 = infant(1000, 2, [], { lengths: lengths([[1, 35.0], [2, 35.5]]) });
    await chartOn(p1, 'Length', 2);
    let t = velocityText();
    ok('two lengths a day apart: no cm/wk figure', !/cm\/wk\s*$/.test(t || '') && !/\d\s*cm\/wk/.test(t || ''), t);
    ok('…the readout says a week is needed', /อย่างน้อย 7 วัน/.test(t || ''), t);

    const p7 = infant(1000, 8, [], { lengths: lengths([[1, 35.0], [8, 35.7]]) });
    await chartOn(p7, 'Length', 8);
    t = velocityText();
    ok('seven days apart: 0.7 cm/wk', /0\.7\s*cm\/wk/.test(t || ''), t);
    ok('…over 7 days', /·\s*7 วัน/.test(t || ''), t);
    eq('…in green', velocityColor(), 'var(--ok)');

    // Measured daily from DOL 4: the last five points (DOL 4–8) span 4 days,
    // so the slope reaches back to DOL 1, seven days before DOL 8.
    const pd = infant(1000, 8, [], { lengths: lengths([[1, 35.0], [4, 35.6], [5, 35.0], [6, 35.9], [7, 35.2], [8, 35.7]]) });
    await chartOn(pd, 'Length', 8);
    t = velocityText();
    ok('daily lengths: the slope starts a week back (DOL 1→8), 0.7 cm/wk', /0\.7\s*cm\/wk/.test(t || '') && /·\s*7 วัน/.test(t || ''), t);

    const ph = infant(1000, 3, [], { hcs: lengths([[1, 26.0], [3, 26.5]]) });
    await chartOn(ph, 'HC', 3);
    t = velocityText();
    ok('head circumference two days apart: no figure either', /อย่างน้อย 7 วัน/.test(t || '') && !/\d\s*cm\/wk/.test(t || ''), t);
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§3 Length faster than 1.3 cm/wk: amber with "measure again"; head stays red', async () => {
    const fast = infant(1000, 8, [], { lengths: lengths([[1, 35.0], [8, 36.5]]) });
    await chartOn(fast, 'Length', 8);
    let t = velocityText();
    ok('1.5 cm/wk is shown', /1\.5\s*cm\/wk/.test(t || ''), t);
    eq('…in amber, not red', velocityColor(), 'var(--warn-ink)');
    ok('…with "ลองวัดซ้ำ"', /ลองวัดซ้ำ/.test(t || ''), t);

    const quick = infant(1000, 8, [], { lengths: lengths([[1, 35.0], [8, 36.1]]) });
    await chartOn(quick, 'Length', 8);
    t = velocityText();
    eq('control: 1.10 cm/wk stays amber', velocityColor(), 'var(--warn-ink)');
    ok('…without the measure-again line', !/ลองวัดซ้ำ/.test(t || ''), t);

    const slow = infant(1000, 8, [], { lengths: lengths([[1, 35.0], [8, 35.2]]) });
    await chartOn(slow, 'Length', 8);
    eq('control: 0.20 cm/wk is still red', velocityColor(), 'var(--crit)');

    // Pp's call named length only: head circumference above 1.3 cm/wk stays
    // red (fast head growth can mean ventricular dilatation), no re-measure line.
    const hcFast = infant(1000, 8, [], { hcs: lengths([[1, 26.0], [8, 27.5]]) });
    await chartOn(hcFast, 'HC', 8);
    t = velocityText();
    eq('head circumference 1.5 cm/wk stays red', velocityColor(), 'var(--crit)');
    ok('…without the measure-again line', !/ลองวัดซ้ำ/.test(t || ''), t);
    const hcQuick = infant(1000, 8, [], { hcs: lengths([[1, 26.0], [8, 27.1]]) });
    await chartOn(hcQuick, 'HC', 8);
    eq('control: head circumference 1.1 cm/wk is amber, as before', velocityColor(), 'var(--warn-ink)');
  });

  // ══════════════════════════════════════════════════════════════════════
  await section('§4 Alerts page: nothing for a shortSpan weight', async () => {
    const short2 = infant(1150, 10, [{ dol: 8, w: 1200 }, { dol: 10, w: 1200 }]);
    const alerts = global.computeAlerts(short2, []);
    ok('no "Growth velocity critically low"', !alerts.find(a => a.id === 'growth-velocity'), alerts.map(a => a.title));
    ok('…and no "Weight back below birth weight"', !alerts.find(a => a.id === 'growth-below-bw'), alerts.map(a => a.title));
  });

  // ══════════════════════════════════════════════════════════════════════
  // Pp, 2026-12-21 ("เตือน"): back under birth weight inside the five days is
  // still alerted. Vera's case: BW 1000, DOL 9 1000, DOL 10 1050, DOL 12 950.
  await section('§5 Back below birth weight inside five days: still alerted', async () => {
    const fell = infant(1000, 12, [{ dol: 5, w: 920 }, { dol: 9, w: 1000 }, { dol: 10, w: 1050 }, { dol: 12, w: 950 }]);
    const g = D.growthVelocity(fell);
    eq('status is belowBirthWeight, not shortSpan', g.status, 'belowBirthWeight');
    eq('…no g/kg/d figure over three days', g.vel, null);
    ok('…the reason names birth weight', /ต่ำกว่าน้ำหนักแรกเกิด \(1000 g\)/.test(g.reason || ''), g.reason);

    const alerts = global.computeAlerts(fell, []);
    const a = alerts.find(x => x.id === 'growth-below-bw');
    ok('Alerts page raises it, under its own id', !!a, alerts.map(x => x.title));
    ok('…and not as "growth-velocity"', !alerts.find(x => x.id === 'growth-velocity'), alerts.map(x => x.id));
    eq('…as critical', a && a.level, 'crit');
    eq('…titled "Weight back below birth weight"', a && a.title, 'Weight back below birth weight');

    // §3 left the chart on HC (same component, its state survives), so switch back.
    await chartOn(fell, 'Weight', 12);
    const t = velocityText();
    ok('chart readout says "Weight below birth weight"', /Weight below birth weight/.test(t || ''), t);
    const head = velocityBlock()?.querySelector('div[style*="font-weight: 600"]');
    eq('…in red', head ? head.style.color : null, 'var(--crit)');

    // Control: a dip that stays above birth weight inside five days is shortSpan.
    const dip = infant(1000, 12, [{ dol: 5, w: 920 }, { dol: 9, w: 1000 }, { dol: 10, w: 1050 }, { dol: 12, w: 1010 }]);
    eq('control: a dip that stays above birth weight is still shortSpan', D.growthVelocity(dip).status, 'shortSpan');

    // Vera, PR 348: an acknowledged "growth-velocity" on the same DOL must not
    // hide it (the acknowledge key is id:dol).
    const before = global.alertBadgeFor(fell, []).crit;
    localStorage.setItem(`neofeed_acked_${fell.sessionId}`, JSON.stringify({ 'growth-velocity:12': new Date().toISOString() }));
    eq('an acknowledged growth-velocity:12 leaves the badge\'s criticals as they were', global.alertBadgeFor(fell, []).crit, before);
    localStorage.removeItem(`neofeed_acked_${fell.sessionId}`);

    // Vera, PR 348: week one, a DOL 2 weight just above the DOL 1 seed and then
    // the usual loss: still the physiological loss, not a critical alarm
    // (data.js point 5).
    const wk1 = infant(1000, 4, [{ dol: 2, w: 1010 }, { dol: 4, w: 950 }]);
    eq('up on DOL 2, down on DOL 4: physiologicalLoss', D.growthVelocity(wk1).status, 'physiologicalLoss');
    ok('…no "Weight back below birth weight" alarm', !global.computeAlerts(wk1, []).find(x => x.id === 'growth-below-bw'),
      global.computeAlerts(wk1, []).map(x => x.title));
    const late = infant(1000, 16, [{ dol: 12, w: 1010 }, { dol: 14, w: 1020 }, { dol: 16, w: 990 }]);
    eq('control: past DOL 14 the same shape is belowBirthWeight', D.growthVelocity(late).status, 'belowBirthWeight');

    // Pp, 2026-12-21: only a rise above birth weight by DOL 7 leads to the normal
    // loss ("ภายใน DOL 7"). Each row: the status, and whether the alarm shows.
    const daily = (ws) => ws.map((w, i) => ({ dol: i + 2, w }));
    const cases = [
      ['no low weight recorded, up on DOL 10, down on DOL 12', 12, [{ dol: 10, w: 1050 }, { dol: 12, w: 950 }], 'belowBirthWeight'],
      ['daily, a DOL 2 bump, up on DOL 11, down on DOL 12', 12, daily([1010, 960, 930, 910, 900, 915, 930, 960, 985, 1005, 990]), 'belowBirthWeight'],
      ['995 g, up on DOL 3, down on DOL 5', 5, [{ dol: 2, w: 995 }, { dol: 3, w: 1005 }, { dol: 5, w: 940 }], 'physiologicalLoss'],
      ['up on DOL 2, down on DOL 7 (five days)', 7, [{ dol: 2, w: 1010 }, { dol: 7, w: 930 }], 'physiologicalLoss'],
      ['up on DOL 7, down on DOL 9', 9, [{ dol: 4, w: 930 }, { dol: 7, w: 1010 }, { dol: 9, w: 960 }], 'physiologicalLoss'],
      ['up on DOL 8, down on DOL 10', 10, [{ dol: 4, w: 930 }, { dol: 8, w: 1010 }, { dol: 10, w: 960 }], 'belowBirthWeight'],
      ['up on DOL 7, still above on DOL 14, down on DOL 15', 15, [{ dol: 4, w: 930 }, { dol: 7, w: 1010 }, { dol: 14, w: 1100 }, { dol: 15, w: 990 }], 'critical'],
    ];
    for (const [name, dol, ws, want] of cases) {
      const p = infant(1000, dol, ws);
      eq(name, D.growthVelocity(p).status, want);
      eq('…its critical alerts', global.computeAlerts(p, []).filter(x => x.level === 'crit' && /^growth-/.test(x.id)).map(x => x.id),
        want === 'belowBirthWeight' ? ['growth-below-bw'] : want === 'critical' ? ['growth-velocity'] : []);
    }
    // No DOL 1 weight at birth weight on record: the first weight is already above it.
    const unseeded = (ws) => D.growthVelocity({ ...infant(1000, ws[ws.length - 1].dol, ws), weights: ws }).status;
    eq('unseeded, 1050 on DOL 10, 980 on DOL 14', unseeded([{ dol: 10, w: 1050 }, { dol: 12, w: 1080 }, { dol: 14, w: 980 }]), 'belowBirthWeight');
    eq('…and still critical on DOL 15 at 970', unseeded([{ dol: 10, w: 1050 }, { dol: 12, w: 1080 }, { dol: 14, w: 980 }, { dol: 15, w: 970 }]), 'critical');
    eq('unseeded, up on DOL 8, 950 on DOL 13', unseeded([{ dol: 8, w: 1050 }, { dol: 13, w: 950 }]), 'critical');
  });

  console.log(`\nVELOCITY SPAN 2026-12-20: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed)`);
  process.exit(fail === 0 ? 0 : 1);
})();
