// verify-who-growth-1226.cjs — Pp, 2026-12-26: "หลัง 42 wk PMA อยากให้ใช้กราฟ
// who ต่อ … แยกหญิงชาย". Past the Fenton rows the growth chart reads the WHO
// Child Growth Standards 2006: at corrected age = PMA − 40 weeks for an infant
// born before 37+0, at age since birth for one born at term (CHANGELOG.md
// 2026-12-26 (3)). Since 2026-12-27 the Fenton rows run to 50 weeks ("เรื่อง
// fenton to who ลองทำถึง 50 wk"; test/verify-fenton-to-50-1227.cjs reads them
// against Fenton's calculator), so the line between the two is at 50.
//
//   §1  WHO_WEIGHT_LMS, WHO_LENGTH_LMS and WHO_HC_LMS are WHO's own rows:
//       every cell equals the daily table at the row's age in days
//       (test/who-growth-standards-2006.json, from WHO's R package anthro).
//   §2  Read by straight line between rows, as fenton.jsx does, every day
//       from 0 to 182 is within 0.015 z of the daily table.
//   §3  An infant not yet past 42 weeks sees the chart as it was. From 42 to
//       50 the axis runs on and the chart is still Fenton's alone.
//   §4  Past 50 weeks the axis runs on, the WHO curves are drawn as their own
//       piece, never joined to Fenton's, and the chart says which is which.
//   §5  A measurement past 50 weeks reads the centile WHO's daily table gives,
//       for each measure and sex, and is marked "WHO". At exactly 50+0 it is
//       still Fenton's.
//   §5b An infant born at 37+0 or later is on WHO from birth, at age since
//       birth, on an axis of age; one born at 36+6 is read on Fenton to 50
//       weeks and at corrected age past it. The DOL-1 point stays a size at
//       birth on Fenton. A DOL-1 point past 42 weeks has no centile, and the
//       readout says why. The last WHO day (26 weeks old) reads the last row
//       for every birth from 37+0 to 43+6.
//   §6  Past the WHO rows (PMA 66) the chart says how many it is not showing.
//   §7  The printed pages' title and foot, and the growth-velocity line past
//       42 weeks, say the same as the chart (Vera, 2026-12-27).
//
// NEGATIVE CONTROL: on f22bccc (before any of this) all of §1 and §2 go red,
// and every check of the axis, the WHO curves and a WHO reading. On 9403f30
// (the line at 42 weeks) the checks of §3 to §5b that name 50 weeks go red.
// Same dev-only dependencies as the other jsdom harnesses (test/README.md).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + '/';

let pass = 0, fail = 0, n = 0;
function ok(name, cond, detail) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name.padEnd(76)}${cond ? '' : '  ' + JSON.stringify(detail ?? '')}`);
  cond ? pass++ : fail++;
}
async function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { await fn(); } catch (e) { ok(`(section ran to the end) ${e.message}`, false, e.stack.split('\n').slice(0, 4)); }
}

// ── jsdom + the real modules ──────────────────────────────────────────────
const dom = new JSDOM('<!doctype html><html><body><div id="probe"></div></body></html>',
  { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, {
  window, document: window.document, self: window,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  getComputedStyle: window.getComputedStyle,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
  Event: window.Event, MouseEvent: window.MouseEvent,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
});
global.ResizeObserver = window.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe() { this.cb([{ contentRect: { width: 340 } }]); }   // the chart on a phone
  unobserve() {} disconnect() {}
};
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
global.ReactDOM = ReactDOM; window.ReactDOM = ReactDOM;

const load = (f) => vm.runInThisContext(babel.transformSync(fs.readFileSync(DIR + f, 'utf8'), {
  presets: [[require('@babel/preset-react'), { runtime: 'classic' }]],
  filename: f, configFile: false, babelrc: false,
}).code);
vm.runInThisContext(fs.readFileSync(DIR + 'data.js', 'utf8'));
['icons.jsx', 'fenton.jsx'].forEach(load);
const D = window.NEOFEED_DATA;
const WHO = JSON.parse(fs.readFileSync(DIR + 'test/who-growth-standards-2006.json', 'utf8')).daily;

const root = ReactDOM.createRoot(document.getElementById('probe'));
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); };
const probe = () => document.getElementById('probe');
const chart = async (patient, props = {}) => {
  await act(async () => { root.render(null); });
  await act(async () => { root.render(React.createElement(window.FentonChart, { patient, entries: [], currentDol: 200, ...props })); });
  await flush();
};
const TAB = { weight: 'Weight', length: 'Length', hc: 'HC' };
const tab = async (measure) => {
  if (measure === 'weight') return;
  const b = [...probe().querySelectorAll('.seg button')].find(x => x.textContent.trim() === TAB[measure]);
  await act(async () => { b.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
  await flush();
};
const trajectory = () => probe().querySelector('.fenton-trajectory');
const readout = () => trajectory()?.children[1].textContent.trim();
const readoutRef = () => trajectory()?.children[2].textContent.trim();
const svg = () => probe().querySelector('path[stroke="oklch(38.5% 0.047 170)"]').ownerSVGElement;   // the chart, not an icon
const xLabels = () => [...svg().querySelectorAll('text[text-anchor="middle"]')].map(t => t.textContent).filter(t => /^\d+$/.test(t)).map(Number);
const whoCurves = () => [...svg().querySelectorAll('.fenton-curve-who')];
const fentonCurves = () => [...svg().querySelectorAll('.fenton-curve')];
const join = () => svg().querySelector('.fenton-who-join');
const note = () => probe().querySelector('.fenton-who-note');
const line = () => (svg().querySelector('.fenton-infant-line')?.getAttribute('d').match(/[ML] \S+ \S+/g) || []);
const labelText = () => svg().querySelector('.fenton-mark-label')?.textContent;
// A tap on the i-th point of the infant's line. jsdom does no layout, so the
// rendered box is given here.
const tap = async (i) => {
  const s = svg(), [vx, vy, vw, vh] = s.getAttribute('viewBox').split(' ').map(Number), w = 340, h = 340 * vh / vw;
  const [x, y] = line()[i].split(' ').slice(1).map(Number);
  s.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
  s.setPointerCapture = s.releasePointerCapture = () => {};
  const at = { bubbles: true, clientX: (x - vx) / vw * w, clientY: (y - vy) / vh * h };
  for (const type of ['pointerdown', 'pointerup']) await act(async () => { s.dispatchEvent(new window.MouseEvent(type, at)); });
};
const pathPoints = (p) => (p.getAttribute('d').match(/-?\d+(\.\d+)?(e-?\d+)?/g) || []).map(Number);

// ── The same arithmetic as the chart, on WHO's daily rows ─────────────────
const lmsZ = ([L, M, S], v) => Math.abs(L) < 1e-6 ? Math.log(v / M) / S : (Math.pow(v / M, L) - 1) / (L * S);
const lmsValue = ([L, M, S], z) => Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
const phi = (z) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
};
const ordinal = (k) => { const o = k % 10, t = k % 100; return `${k}${t >= 11 && t <= 13 ? 'th' : o === 1 ? 'st' : o === 2 ? 'nd' : o === 3 ? 'rd' : 'th'}`; };
const words = (z) => { const p = 100 * phi(z); return p < 3 ? '<3rd' : p >= 97 ? '>97th' : `~${ordinal(Math.round(p))}`; };
const TABLE = { weight: D.WHO_WEIGHT_LMS, length: D.WHO_LENGTH_LMS, hc: D.WHO_HC_LMS };
const UNIT = { weight: 1000, length: 1, hc: 1 };          // the source's weight is in kg
const daily = (measure, sex, day) => { const [L, M, S] = WHO[measure][sex][day]; return [L, M * UNIT[measure], S]; };

// ── Fixtures: made up, no real infant. Born at 30+0, so DOL d is PMA 30 + (d − 1)/7. ──
const dolAt = (pma) => Math.round((pma - 30) * 7) + 1;
const infant = (sex, points) => ({
  sessionId: 'T-WHO', name: 'ทด', initials: 'ทด', sex, bw: 1300, ga: 30.0,
  weights: [{ dol: 1, w: 1300 }, ...(points.weight || []).map(([pma, v]) => ({ dol: dolAt(pma), w: v }))],
  lengths: (points.length || []).map(([pma, v]) => ({ dol: dolAt(pma), v })),
  hcs: (points.hc || []).map(([pma, v]) => ({ dol: dolAt(pma), v })),
});

(async () => {
  await section('§1 The WHO rows in data.js are WHO\'s own', async () => {
    for (const measure of ['weight', 'length', 'hc']) for (const sex of ['boys', 'girls']) {
      const rows = TABLE[measure]?.[sex] || [];
      const days = [];
      for (let d = 0; d <= 182; d++) if (d % 7 === 0 || (measure === 'weight' && d < 7)) days.push(d);
      ok(`${measure} ${sex}: a row every 7 days from 0 to 182${measure === 'weight' ? ', and days 1 to 6' : ''}`, rows.map(r => r[0]).join() === days.join(), rows.map(r => r[0]));
      const off = rows.filter(([d, L, M, S]) => {
        const [l, m, s] = WHO[measure][sex][d];
        return L !== l || S !== s || Math.abs(M - m * UNIT[measure]) > 1e-6;
      });
      ok(`${measure} ${sex}: every L, M and S equals the daily table on that day`, rows.length > 0 && off.length === 0, off.slice(0, 3));
    }
    ok('boys and girls are different tables', ['weight', 'length', 'hc'].every(m => TABLE[m].boys[10][2] > TABLE[m].girls[10][2]), null);
    // WHO's published birth medians and its weight-for-age percentile table.
    ok('birth medians: 3346.4 / 3232.2 g, 49.8842 / 49.1477 cm, 34.4618 / 33.8787 cm',
      [TABLE.weight.boys[0][2], TABLE.weight.girls[0][2], TABLE.length.boys[0][2], TABLE.length.girls[0][2], TABLE.hc.boys[0][2], TABLE.hc.girls[0][2]].join()
        === '3346.4,3232.2,49.8842,49.1477,34.4618,33.8787', null);
    ok('boys at birth: the 3rd centile is 2.5 kg and the 50th 3.3 kg, as WHO prints them',
      (lmsValue(TABLE.weight.boys[0].slice(1), -1.88079) / 1000).toFixed(1) === '2.5' && (TABLE.weight.boys[0][2] / 1000).toFixed(1) === '3.3', null);
    ok('the unsourced 44 to 50 week rows are gone from FENTON_WEIGHT', ['boys', 'girls'].every(s => D.FENTON_WEIGHT[s].every(r => r[0] <= 42)), null);
  });

  await section('§2 A straight line between rows stays on the daily table', async () => {
    for (const measure of ['weight', 'length', 'hc']) for (const sex of ['boys', 'girls']) {
      const rows = TABLE[measure][sex];
      let worst = 0;
      for (let day = 0; day <= 182; day++) {
        const i = Math.max(0, rows.findIndex(r => r[0] >= day) - 1);
        const lo = rows[i], hi = rows[Math.min(i + 1, rows.length - 1)], f = hi[0] === lo[0] ? 0 : (day - lo[0]) / (hi[0] - lo[0]);
        const lin = [1, 2, 3].map(j => lo[j] + f * (hi[j] - lo[j]));
        for (const z of [-3, -1.88079, -1.28155, 0, 1.28155, 1.88079, 3])
          worst = Math.max(worst, Math.abs(lmsZ(lin, lmsValue(daily(measure, sex, day), z)) - z));
      }
      ok(`${measure} ${sex}: days 0 to 182 within 0.015 z (worst ${worst.toFixed(4)})`, worst < 0.015, worst);
    }
  });

  await section('§3 Not yet past 42 weeks: the chart as it was', async () => {
    await chart(infant('boys', { weight: [[36, 2400], [40, 3300], [42, 3982]] }));
    ok('the axis ends at 42', xLabels().join() === '22,26,30,34,38,42', xLabels());
    ok('no WHO curve, dividing line or note', whoCurves().length === 0 && !join() && !note(), null);
    ok('five Fenton curves', fentonCurves().length === 5, fentonCurves().length);
    ok('a weight at exactly 42+0 is read on Fenton: the 50th there (3982 g) reads ~50th', readout() === '~50th', readout());
    ok('…and the readout names no reference', readoutRef() === 'percentile band', readoutRef());
    ok('no measurement is reported as not shown', !/ไม่ได้แสดงบนกราฟ/.test(probe().textContent), null);
    // 42 to 50 weeks: Fenton's own rows (2026-12-27), no WHO yet.
    await chart(infant('boys', { weight: [[36, 2400], [40, 3300], [42, 3982], [44, 4421]] }));
    ok('a weight at 44+0 takes the axis to 46', xLabels().join() === '22,26,30,34,38,42,46', xLabels());
    ok('…still five Fenton curves and no WHO curve, dividing line or note', fentonCurves().length === 5 && whoCurves().length === 0 && !join() && !note(), [fentonCurves().length, whoCurves().length]);
    ok('…Fenton\'s 50th there (4421 g) reads ~50th, and the readout names no reference', readout() === '~50th' && readoutRef() === 'percentile band', [readout(), readoutRef()]);
    ok('…and all five weights are on the line, none reported as not shown', line().length === 5 && !/ไม่ได้แสดงบนกราฟ/.test(probe().textContent), line().length);
    await chart(infant('boys', { weight: [[40, 3300], [50, 5733]] }));
    ok('a weight at 50+0 takes the axis to 50, still Fenton alone: its 50th (5733 g) reads ~50th',
      xLabels().slice(-1)[0] === 50 && whoCurves().length === 0 && !join() && readout() === '~50th' && readoutRef() === 'percentile band', [xLabels(), readout(), readoutRef()]);
  });

  await section('§4 Past 50 weeks: the axis runs on and WHO is its own piece', async () => {
    const who12 = daily('weight', 'boys', 84);
    await chart(infant('boys', { weight: [[36, 2400], [40, 3300], [42, 3982], [46, 4859], [52, Math.round(who12[1])]] }));
    ok('a weight at 52+0 takes the axis to 54', xLabels().join() === '22,26,30,34,38,42,46,50,54', xLabels());
    ok('all six weights are on the line, none reported as not shown', line().length === 6 && !/ไม่ได้แสดงบนกราฟ/.test(probe().textContent), line().length);
    ok('five Fenton curves and five WHO curves', fentonCurves().length === 5 && whoCurves().length === 5, [fentonCurves().length, whoCurves().length]);
    ok('a line at 50 weeks names the two sides', /Fenton/.test(join()?.textContent || '') && /WHO/.test(join()?.textContent || ''), join()?.textContent);
    const joinX = Number(join().querySelector('line').getAttribute('x1'));
    const tick = (wk) => Number([...svg().querySelectorAll('text[text-anchor="middle"]')].find(t => t.textContent === String(wk)).getAttribute('x'));
    ok('…and it stands on the 50-week tick', Math.abs(joinX - tick(50)) < 0.01, [joinX, tick(50)]);
    const f50 = pathPoints(fentonCurves()[2]), w50 = pathPoints(whoCurves()[2]);
    ok('Fenton\'s 50th ends on that line and WHO\'s starts on it', Math.abs(f50[f50.length - 2] - joinX) < 0.01 && Math.abs(w50[0] - joinX) < 0.01, [f50.slice(-2), w50.slice(0, 2), joinX]);
    // 5835 g against 5733 g: half a week of growth. A step, and a small one.
    const gPerPx = (4859 - 3982) / (Number(line()[3].split(' ')[2]) - Number(line()[4].split(' ')[2]));
    const stepG = (f50[f50.length - 1] - w50[1]) * gPerPx;
    ok('…and WHO\'s starts about 100 g higher: the two are not joined', stepG > 80 && stepG < 125, stepG);
    ok('the heading says WHO 2006 after 50 wk', /Fenton 2025 growth chart · Male · WHO 2006 หลัง 50 wk/.test(probe().textContent), null);
    ok('the note names the standard, corrected age and that WHO sits a little above Fenton at 50 weeks',
      /หลัง PMA 50 สัปดาห์ใช้ WHO Child Growth Standards 2006/.test(note()?.textContent || '') && /PMA − 40 สัปดาห์/.test(note().textContent) && /สูงกว่าเส้น Fenton เล็กน้อยที่ 50 สัปดาห์/.test(note().textContent), note()?.textContent);
    await chart(infant('boys', { weight: [[40, 3300], [50 + 1 / 7, 5800]] }));
    ok('a weight at 50+1 takes the axis to 54, with the WHO piece', xLabels().slice(-1)[0] === 54 && whoCurves().length === 5, xLabels());
    await chart(infant('boys', { weight: [[40, 3300], [52, 6300]] }), { printMetric: 'weight' });
    ok('the printed chart carries the WHO curves, the line and the note', whoCurves().length === 5 && !!join() && !!note(), null);
  });

  await section('§5 A measurement past 50 weeks reads WHO\'s centile', async () => {
    // [measure, sex, PMA, the z it is placed at]. Ages on a WHO week and between two.
    const CASES = [
      ['weight', 'boys', 52, 0], ['weight', 'boys', 52, -1.5], ['weight', 'girls', 54, -2.2], ['weight', 'girls', 58, 1.0],
      ['weight', 'boys', 51 + 3 / 7, -1.0], ['weight', 'girls', 57 + 4 / 7, 0.4], ['weight', 'boys', 66, 2.1],
      ['length', 'boys', 53, -0.8], ['length', 'girls', 52 + 2 / 7, 1.3], ['hc', 'boys', 56, 0.6], ['hc', 'girls', 60 + 5 / 7, -1.7],
    ];
    for (const [measure, sex, pma, z] of CASES) {
      const day = Math.round((pma - 40) * 7);
      const v = Number(lmsValue(daily(measure, sex, day), z).toFixed(measure === 'weight' ? 0 : 1));
      const want = words(lmsZ(daily(measure, sex, day), v));
      await chart(infant(sex, { [measure]: [[40, measure === 'weight' ? 3300 : measure === 'length' ? 50 : 35], [pma, v]] }));
      await tab(measure);
      ok(`${measure} ${sex} at PMA ${pma.toFixed(2)} (${day} days corrected), ${v}: ${want} WHO`,
        readout() === want && readoutRef() === 'percentile band · WHO' && new RegExp(` · ${want.replace(/[<>~]/g, '\\$&')} WHO$`).test(labelText() || ''),
        [readout(), readoutRef(), labelText()]);
    }
    // The step, in a reading: the same 5733 g is Fenton's 50th at 50+0 and about WHO's 43rd a day later.
    const want = words(lmsZ(daily('weight', 'boys', 71), 5733));
    await chart(infant('boys', { weight: [[50, 5733], [50 + 1 / 7, 5733]] }));
    ok(`boy, 5733 g: Fenton's 50th at 50+0 reads ${want} on WHO at 50+1`, readout() === want && /^~4[0-5](st|nd|rd|th)$/.test(want), [readout(), want]);
    await chart(infant('boys', { weight: [[50, 5733], [52, 6300]] }));
    await tap(1);
    ok('once the chart has both, a tapped point at 50+0 says Fenton', / · ~50th Fenton$/.test(labelText() || ''), labelText());
    // Which side of the line a 50+0 point falls on rests on its PMA being exactly 50.
    const exact = [];
    for (let w = 23; w <= 36; w++) for (let d = 0; d < 7; d++)
      if (D.gaToDecimalWeeks(w + d / 10) + (350 - (w * 7 + d)) / 7 !== 50) exact.push(`${w}+${d}`);
    ok('born at any age from 23+0 to 36+6, the day of 50+0 is PMA 50 exactly', exact.length === 0, exact);
  });

  await section('§5b Born at term: WHO from birth, at age since birth', async () => {
    const born = (sex, ga, bw, weights) => ({ sessionId: 'T-TERM', name: 'ทด', initials: 'ทด', sex, bw, ga, weights: [{ dol: 1, w: bw }, ...weights] });
    const header = () => probe().querySelector('.fenton-card-h').textContent;
    const axisTitle = () => [...svg().querySelectorAll('text')].map(t => t.textContent).find(t => /weeks\)$/.test(t));
    // Vera, 2026-12-26: at PMA − 40 this boy read about the 28th.
    let want = words(lmsZ(daily('weight', 'boys', 36), 3500));
    await chart(born('boys', 37.0, 2900, [{ dol: 37, w: 3500 }]));
    ok(`boy born 37+0, 3500 g on DOL 37 (36 days old): ${want} WHO`, want === '<3rd' && readout() === want && readoutRef() === 'percentile band · WHO', [readout(), readoutRef()]);
    ok('…the chart is WHO alone: five WHO curves, no Fenton curve, no line between two references',
      whoCurves().length === 5 && fentonCurves().length === 0 && !join() && /^WHO 2006 growth chart · Male/.test(header()), [whoCurves().length, fentonCurves().length, header()]);
    ok('…on an axis of age since birth, 0 to 8 weeks', axisTitle() === 'Age since birth (weeks)' && xLabels().join() === '0,4,8', [axisTitle(), xLabels()]);
    ok('…and the note says so, and that the DOL-1 point is a size at birth on Fenton',
      /ตามอายุหลังเกิด ตั้งแต่แรกเกิด/.test(note()?.textContent || '') && /DOL 1 เป็นขนาดแรกเกิด อ่านตาม Fenton/.test(note().textContent) && !/corrected age/.test(note().textContent), note()?.textContent);
    // Pp, 2026-12-27: a term-born infant is on WHO from birth, not on Fenton up to 42 weeks.
    want = words(lmsZ(daily('weight', 'girls', 7), 3100));
    await chart(born('girls', 38.0, 3000, [{ dol: 8, w: 3100 }]));
    ok(`girl born 38+0, 3100 g on DOL 8 (PMA 39+0, 7 days old): ${want} WHO, not Fenton's centile at 39 weeks`,
      /^~\d+(st|nd|rd|th)$/.test(want) && readout() === want && readoutRef() === 'percentile band · WHO' && labelText().endsWith(`${want} WHO`), [readout(), readoutRef(), labelText()]);
    ok('…the axis is 0 to 4 weeks and the WHO 50th starts at birth, on the left edge', (() => {
      const w50 = pathPoints(whoCurves()[2]), first = line()[0].match(/[\d.]+/g).map(Number);
      return xLabels().join() === '0,4' && Math.abs(w50[0] - first[0]) < 0.01;
    })(), xLabels());
    // The DOL-1 point is still a size at birth on Fenton, as it was (Pp, 2026-10-17).
    await chart(born('girls', 38.0, 3000, []));
    const atBirth = readout();
    ok('girl born 38+0 with only her birth weight: Fenton\'s chart and a size-at-birth centile, as before',
      /^Fenton 2025 growth chart · Female/.test(header()) && /^~\d+(st|nd|rd|th)$/.test(atBirth) && whoCurves().length === 0 && xLabels().join() === '22,26,30,34,38,42', [header(), atBirth, xLabels()]);
    await chart(born('girls', 38.0, 3000, [{ dol: 8, w: 3100 }]));
    await tap(0);
    ok(`…and once she has a later weight, her tapped DOL-1 point still reads ${atBirth}, marked Fenton`, labelText() === `DOL 1 · 3000 g · ${atBirth} Fenton`, labelText());
    // Born at 36+6: Fenton by PMA to 50 weeks, then WHO at corrected age.
    await chart(born('boys', 36.6, 2900, [{ dol: 38, w: 3500 }]));
    ok('boy born 36+6, 3500 g at PMA 42+1: read on Fenton, five Fenton curves and no WHO',
      /^~\d+(st|nd|rd|th)$/.test(readout()) && readoutRef() === 'percentile band' && fentonCurves().length === 5 && whoCurves().length === 0 && axisTitle() === 'Post-menstrual age (weeks)', [readout(), readoutRef()]);
    want = words(lmsZ(daily('weight', 'boys', 71), 5000));
    await chart(born('boys', 36.6, 2900, [{ dol: 38, w: 3500 }, { dol: 94, w: 5000 }]));
    ok(`…and 5000 g at PMA 50+1: corrected age, 71 days, ${want} WHO, on the PMA axis with Fenton before 50`,
      /^~1\dth$/.test(want) && readout() === want && readoutRef() === 'percentile band · WHO' && /corrected age \(PMA − 40 สัปดาห์\)/.test(note()?.textContent || '') && fentonCurves().length === 5 && !!join() && axisTitle() === 'Post-menstrual age (weeks)', [readout(), want, note()?.textContent]);
    // Born past 42 weeks: a newborn is not read as a 2-week-old.
    want = words(lmsZ(daily('weight', 'girls', 1), 2700));
    await chart(born('girls', 42.3, 2700, [{ dol: 2, w: 2700 }]));
    ok(`girl born 42+3, 2700 g on DOL 2: 1 day old, ${want} WHO`, /^~1\dth$/.test(want) && readout() === want && readoutRef() === 'percentile band · WHO', [readout(), want]);
    await chart({ sessionId: 'T-POST', name: 'ทด', initials: 'ทด', sex: 'girls', bw: 3600, ga: 42.3, weights: [{ dol: 1, w: 3600 }] });
    ok('a DOL-1 weight at 42+3 has no centile and no WHO curve', readout() === '—' && whoCurves().length === 0, [readout(), whoCurves().length]);
    ok('…and the readout says there is no size-at-birth reference past 42 weeks', readoutRef() === 'ไม่มีเส้นอ้างอิงขนาดแรกเกิดหลัง PMA 42 สัปดาห์', readoutRef());
    // A term infant's WHO rows end 26 weeks after birth.
    await chart(born('boys', 38.5, 3000, [{ dol: 180, w: 7000 }, { dol: 190, w: 7200 }]));
    ok('boy born 38+5: DOL 180 is plotted, DOL 190 (27 weeks old) is counted as not shown, by age',
      line().length === 2 && /มีค่าที่วัดหลังอายุ 26 สัปดาห์ 1 ค่า ไม่ได้แสดงบนกราฟ — กราฟนี้มีเส้น WHO ถึงอายุ 26 สัปดาห์ เท่านั้น/.test(probe().textContent.replace(/\s+/g, ' ')), [line().length, (probe().textContent.match(/มีค่าที่วัดหลัง[^·]*/) || [])[0]]);
    ok('…and the axis ends on a tick at 26 weeks', xLabels().slice(-2).join() === '24,26', xLabels());
    // Vera, 2026-12-26 (2): (38+5/7 + 182/7 − 38+5/7) × 7 is 182.00000000000006 in
    // floating point, so the last WHO day was read off the first two rows.
    const end = (sex, ga, measure, v) => ({ sessionId: 'T-END', name: 'ทด', initials: 'ทด', sex, bw: 3000, ga,
      weights: [{ dol: 1, w: 3000 }, ...(measure === 'weight' ? [{ dol: 183, w: v }] : [])],
      lengths: measure === 'length' ? [{ dol: 120, v: v - 5 }, { dol: 183, v }] : [], hcs: measure === 'hc' ? [{ dol: 120, v: v - 2 }, { dol: 183, v }] : [] });
    want = words(lmsZ(daily('hc', 'boys', 182), 43.3));
    await chart(end('boys', 38.5, 'hc', 43.3)); await tab('hc');
    ok(`boy born 38+5, head 43.3 cm on DOL 183 (26 weeks old): ${want} WHO`, want === '~49th' && readout() === want && readoutRef() === 'percentile band · WHO', [readout(), readoutRef()]);
    await chart(end('boys', 38.5, 'length', 67.6)); await tab('length');
    ok('…and length 67.6 cm the same day: ~50th WHO', readout() === '~50th' && readoutRef() === 'percentile band · WHO', [readout(), readoutRef()]);
    for (const measure of ['weight', 'length', 'hc']) {
      const bad = [];
      for (let w = 37; w <= 43; w++) for (let d = 0; d <= 6; d++) for (const sex of ['boys', 'girls']) {
        const median = daily(measure, sex, 182)[1];
        await chart(end(sex, w + d / 10, measure, median)); await tab(measure);
        const html = probe().innerHTML, w50 = pathPoints(whoCurves()[2] || svg()), dot = line().slice(-1)[0]?.match(/[\d.]+/g).map(Number);
        const atMedian = dot && Math.abs(w50[w50.length - 1] - dot[1]) < 0.6 && Math.abs(w50[w50.length - 2] - dot[0]) < 0.6;
        if (/NaN/.test(html) || readout() !== '~50th' || whoCurves().length !== 5 || !atMedian) bad.push(`${sex} ${w}+${d}: ${readout()}`);
      }
      ok(`${measure}: born 37+0 to 43+6, both sexes, the WHO 50th ends on the day-182 median and nothing reads NaN`, bad.length === 0, bad.slice(0, 6));
    }
  });

  await section('§6 Past the WHO rows', async () => {
    await chart(infant('girls', { weight: [[40, 3300], [60, 6500], [67, 7400]] }));
    ok('the axis ends at 66, the last WHO week', xLabels().slice(-1)[0] === 66, xLabels());
    ok('the one weight past it is reported as not shown', /หลัง PMA 66 สัปดาห์ 1 ค่า ไม่ได้แสดงบนกราฟ/.test(probe().textContent.replace(/\s+/g, ' ')), probe().textContent.slice(0, 200));
    ok('the readout is the last plotted weight\'s, on WHO', readoutRef() === 'percentile band · WHO', readoutRef());
  });

  await section('§7 The printed pages and the velocity line say the same as the chart (Vera, 2026-12-27)', async () => {
    const sheet = async (patient) => {
      await act(async () => { root.render(null); });
      await act(async () => { root.render(React.createElement(window.GrowthPrintSheet, { patient, entries: [], currentDol: 200 })); });
      await flush();
      return [...probe().querySelectorAll('.growth-print-page')];
    };
    // Born 30+0, last weighed at 46+0: on Fenton, four weeks short of WHO.
    let pages = await sheet(infant('boys', { weight: [[40, 3300], [46, 4859]] }));
    const text = (el) => el.textContent.replace(/\s+/g, ' ');
    ok('three printed pages, one a measure', pages.map(p => p.getAttribute('data-metric')).join() === 'weight,length,hc', pages.length);
    ok('the foot of each says WHO begins past PMA 50 weeks for an infant born preterm, not 42',
      pages.every(p => /ทารกเกิดก่อนกำหนด หลัง PMA 50 สัปดาห์ และทารกเกิดครบกำหนด: WHO Child Growth Standards 2006/.test(text(p.lastElementChild)) && !/42/.test(text(p.lastElementChild))), text(pages[0].lastElementChild));
    ok('…and at 46+0 the weight page is Fenton alone: no WHO curve, no WHO heading', pages[0].querySelectorAll('.fenton-curve-who').length === 0 && !/WHO 2006 หลัง/.test(text(pages[0])), null);
    // Born at term: the weight page is WHO alone on an axis of age.
    pages = await sheet({ sessionId: 'T-TERM', name: 'ทด', initials: 'ทด', sex: 'girls', bw: 3000, ga: 38.0, weights: [{ dol: 1, w: 3000 }, { dol: 8, w: 3100 }] });
    const title = pages[0].firstElementChild.textContent;
    ok('born at 38+0 with a weight on DOL 8: the page\'s title names neither Fenton nor post-menstrual age',
      /^GROWTH CHART/.test(title) && !/FENTON/i.test(title) && !/post-menstrual/i.test(title), title);
    ok('…above a chart headed WHO 2006, on an axis of age since birth', /WHO 2006 growth chart · Female/.test(text(pages[0])) && /Age since birth \(weeks\)/.test(text(pages[0])), null);
    // Growth velocity at 46+0: not graded, and not because Fenton has ended.
    const gv = D.growthVelocity({ ga: 30.0, bw: 1300, weights: [{ dol: 1, w: 1300 }, { dol: dolAt(45), w: 4640 }, { dol: dolAt(46), w: 4859 }] });
    ok('velocity at PMA 46+0 is still not graded', gv.status === 'beyondReference' && gv.vel === null, gv.status);
    ok('…for being past term, with no word that the Fenton reference has ended', /เป็นเป้าของทารกเกิดก่อนกำหนด/.test(gv.reason) && /ไม่ตัดสิน/.test(gv.reason) && !/Fenton/.test(gv.reason), gv.reason);
  });

  console.log(`\nWHO GROWTH PAST THE FENTON ROWS 2026-12-26: ${fail === 0 ? 'ALL PASS' : `${fail} FAILED`} (${pass} passed, ${fail} failed)`);
  process.exit(fail === 0 ? 0 : 1);
})();
