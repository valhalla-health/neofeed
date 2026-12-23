// verify-calc-fuzz.cjs — the calculator against orders nobody thought to write.
//
// Fixed scenarios only ever cover the orders someone imagined. This one builds
// pseudo-random ones from a seed (so any failure is reproducible: the seed and
// the whole input object are printed with it), types each into the real
// <Calculator>, and checks the figures against a recomputation written
// separately from the one in verify-calc-oracle.cjs — a third opinion, not a
// copy of the second.
//
// Five invariants must hold for EVERY order, however odd:
//   I1  the Factor round-trip: what reaches the infant per kg is what was
//       ordered, to within the 0.05 mL a syringe can be drawn to
//   I2  dead space moves no delivered figure — not GIR, not osmolarity, not kcal/kg
//   I3  the bag make-up adds up: its bag total is the prepared volume (since
//       2026-11-16 delivered + dead rounded up to the next 10 mL), and it
//       says "cannot be compounded" exactly when the components exceed it
//       (WFI q.s. < 0). WFI itself left the screen on 2026-09-28 (TPN team);
//       verify-calc-oracle.cjs still checks it on the form.
//   I4  no NaN, Infinity, undefined, float tail or trailing zero in any text
//       node on screen (Praew's rule: "18.0" can be read as 180)
//   I5  a critical tile always comes with a critical alert (the F1 rule)
//
// Usage: node test/verify-calc-fuzz.cjs [count] [seed]  ·  FUZZ_N / FUZZ_SEED
// also work. CI runs the default; a deep local run is FUZZ_N=500.
//
// Dev-only deps as in test/README.md (react@18 react-dom@18 @babel/core
// @babel/preset-react jsdom).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const babel = require('@babel/core');
const { JSDOM } = require('jsdom');

const DIR = path.join(__dirname, '..') + path.sep;
const R = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const COUNT = Number(process.argv[2] || process.env.FUZZ_N || 80);
let seed = Number(process.argv[3] || process.env.FUZZ_SEED || 20260923);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (lo, hi, step) => { const n = Math.round((lo + rnd() * (hi - lo)) / step) * step; return Number(n.toFixed(4)); };

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(global, { window, document: window.document, self: window, HTMLElement: window.HTMLElement, Element: window.Element,
  Node: window.Node, getComputedStyle: window.getComputedStyle, localStorage: window.localStorage,
  requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout, IS_REACT_ACT_ENVIRONMENT: true });
global.showToast = () => {};
window.print = () => {}; window.prompt = () => 'fuzz'; window.confirm = () => true;
const React = require('react');
const ReactDOM = require('react-dom/client');
const { act } = require('react');
global.React = React; window.React = React;
{ const w = console.error; console.error = (...a) => { if (!/act\(|not wrapped|Not implemented/.test(String(a[0]))) w(...a); }; }
vm.runInThisContext(R('data.js'));
const D = window.NEOFEED_DATA;
// FBM with HMF is hidden from Step 2 (Pp, 2026-11-11, no HMF in Thailand); saved orders
// still compute on BM_HMF_24, so this harness unhides it to reach that row.
for (const p of D.EN_PRODUCTS || []) if (p.id === 'bmHmf') p.hidden = false;
for (const f of ['icons.jsx', 'calculator.jsx']) {
  vm.runInThisContext(babel.transformSync(R(f), { presets: [[require('@babel/preset-react'), { runtime: 'classic' }]], filename: f, configFile: false, babelrc: false }).code);
}

// ── second recomputation, written from the definitions (not from the app) ────
// Feeds, from the printed sources (2026-10-17). Chula Handbook 3rd ed., per
// 100 kcal [pro g, fat g, cho g, Na mg, K mg, Ca mg, P mg], scaled to the
// strength's kcal/100 mL; milk from WHO 2006 Box 1.3.1; Enfamil HMF from Chula
// p. 10 (per 1 g protein) × 1.1 g protein per dose (Box 1.3.3).
// BM_PF_20 is Enfalac Premature at 20 kcal/oz since 2026-11-11 (Pp).
const at = (kcal, [pro, fat, cho, na, k, ca, p]) => [kcal, pro * kcal / 100, fat * kcal / 100, cho * kcal / 100,
  na * kcal / 100 / 22.99, k * kcal / 100 / 39.10, ca * kcal / 100, p * kcal / 100];
const T5_ENFALAC = [3, 5.1, 11, 58, 100, 120, 66], T5_PRENAN = [2.9, 5.2, 10.7, 43, 103, 130, 76];
const T5_HIQ_LBW = [3.3, 4.8, 11.5, 86, 99, 123, 69], T7_HIQ_LF = [2.4, 5.2, 10.8, 34, 80, 64, 34];
const T16_INFATRINI = [2.6, 5.4, 10.3, 37, 100, 99, 54];
const MILK = [67, 1.2, 3.4, 6.7, 0.9, 1.39, 6.5 * 40.08 / 10, 4.8 * 30.97 / 10];
const MILK_HMF = MILK.map((v, i) => v + 1.1 * [13, 1, 0.9, 0.4, 14.5 / 22.99, 26.4 / 39.10, 81.8, 40.9][i]);
// FBM_INF_MIX left Step 2 on 2026-11-06 (Pp: feed 1 + feed 2 give it), so a new
// order cannot pick it; verify-en-db-sources.cjs still pins its EN_DB row.
const FEED = { // per 100 mL: kcal, pro, fat, cho, Na mmol, K mmol, Ca mg, P mg
  BM_20: MILK, BM_HMF_24: MILK_HMF, BM_PF_20: at(67, T5_ENFALAC),
  FBM_PF_22: at(73, T5_ENFALAC), PRENAN_22: at(73, T5_PRENAN), FBM_PF_24: at(80, T5_HIQ_LBW),
  INFATRINI_30: at(100, T16_INFATRINI),
  LF_20: at(67, T7_HIQ_LF), LF_24: at(80, T7_HIQ_LF), LF_27: at(90, T7_HIQ_LF) };
// The prepared volume since 2026-11-16 (Pp, for the TPN unit and the ward):
// with dead space, the first multiple of 10 mL strictly above delivered + dead
// (typed to at most two decimals, so a thousandth is past any float tail and
// short of the next real value); with none, the delivered volume. Until then
// it was delivered + dead.
const preparedMl = (Vd, dead) => !(Vd > 0) ? 0 : !(dead > 0) ? Vd : 10 * Math.ceil((Vd + dead + 0.001) / 10);
function recompute(s) {
  const kg = s.wG / 1000, Vd = s.tpn, Vp = preparedMl(Vd, s.dead), ov = Vd > 0 ? Vp / Vd : 1, F = kg * ov;
  const gly = s.glyNa / 2;                                   // mEq Na → mL (2 mEq Na per mL)
  const dexDel = Vd * s.dex / 100, dexBag = Vp * s.dex / 100;
  const aaDel = s.aa * kg, lipG = s.lip * kg;
  // Vitalipid rounded down to a whole mL, at least 1, since 2026-10-28 (CR-VITALIPID-CAP).
  const vitalipid = s.lip > 0 ? Math.max(1, Math.floor(Math.min(4 * kg, 10) + 1e-9)) : 0, lipBag = lipG / 0.2 + vitalipid;
  const f = FEED[s.feed], enTot = s.enVol * s.enFreq, enC = s.men ? 0 : enTot;
  // IV lipid 10 kcal/g since 2026-11-18 (Pp, Q8; CR-U-ENERGY); it was 9.
  const kcal = 3.4 * dexDel + 4 * aaDel + 10 * lipG + enC / 100 * f[0];
  const proG = aaDel + enC / 100 * f[1];
  const naKg = s.naCl + s.naAc + gly * 2, kKg = s.kCl + s.k2;
  const pMg = gly * kg * 31 + s.k2 * kg * 15.5;
  return {
    kg, Vp, F, ov,
    gir: dexDel * 1000 / 1440 / kg,
    kcalKg: kcal / kg,
    proKg: proG / kg,
    lipKg: (lipG + enC / 100 * f[2]) / kg,
    naTot: naKg + enC / 100 * f[4] / kg,
    kTot: kKg + enC / 100 * f[5] / kg,
    caKg: s.ca + enC / 100 * f[6] / kg,
    pKg: pMg / kg + enC / 100 * f[7] / kg,
    kPerL: Vp > 0 ? kKg * kg * ov / (Vp / 1000) : 0,
    enPerKg: enTot / kg,
    prescribed: Vd + lipBag + s.otherIV + s.drug + enC,
    // Not on screen since 2026-11-06 (verify-calc-oracle checks them printed);
    // kept to the 2026-11-16 rules: D50W one decimal with no dead space, whole
    // mL with it (a non-central bag at or under 12.5 % never rounded up past
    // 12.5 % in the bag), the amino acid whole mL.
    d50: !(dexBag > 0) ? 0 : !(s.dead > 0) ? Math.round(dexBag / 0.5 * 10) / 10
      : (s.route !== 'central' && s.dex <= 12.5 && Math.round(dexBag / 0.5) * 0.5 / Vp * 100 > 12.5 + 1e-9)
        ? Math.floor(dexBag / 0.5 + 1e-9) : Math.round(dexBag / 0.5),
    aaMl: Math.round(s.aa * F / 0.1),
    smof: Math.round(lipG / 0.2 * 10) / 10,
    vitalipid,
    osm: Vd > 0 ? 50 * s.dex + 100 * (aaDel / Vd * 100) + 2 * (naKg * kg / (Vd / 1000)) + 2 * (kKg * kg / (Vd / 1000))
      + 1.4 * (s.ca * kg / (Vd / 1000) / 20) + (s.mg * kg / (Vd / 1000)) : 50 * s.dex,
    npe: proG > 0 ? (kcal - 4 * proG) / proG : 0,
  };
}

// ── drive the component ─────────────────────────────────────────────────────
const container = document.getElementById('root');
let root = ReactDOM.createRoot(container);
const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
const selSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
// Step 2 picks the milk, then its kcal/oz (Pp, 2026-10-28): set both selects
// of feed 1 (or 2) from one EN_DB key.
function selectFeed(key, feed = 1) {
  const at = window.NEOFEED_DATA.enProductOf(key);
  if (!at) throw new Error('Step 2 does not offer ' + key);
  for (const [cls, v] of [['en-product', at.product.id], ['en-strength', key]]) {
    const sel = container.querySelector(`.en-feed-${feed} .${cls}`);
    if (!sel) throw new Error(`no .${cls} on feed ${feed}`);
    act(() => { selSetter.call(sel, v); sel.dispatchEvent(new window.Event('change', { bubbles: true })); });
  }
}
const inputFor = (label) => {
  const fi = [...container.querySelectorAll('.field')].find(d => d.querySelector('label')?.textContent.startsWith(label));
  if (fi) return fi.querySelector('input');
  const row = [...container.querySelectorAll('.salt-row-grid')].find(d => d.firstElementChild?.firstElementChild?.textContent.startsWith(label));
  return row ? row.querySelector('input') : null;
};
const setField = (label, v) => { const i = inputFor(label); if (!i) throw new Error('no field ' + label);
  act(() => { valueSetter.call(i, String(v)); i.dispatchEvent(new window.Event('input', { bubbles: true })); }); };
const click = (el) => act(() => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
const tileVal = (lbl) => { const t = [...container.querySelectorAll('.metric')].find(m => m.querySelector('.lbl')?.textContent === lbl);
  if (!t) return undefined; const s = t.querySelector('.val').firstChild?.textContent; return s === '!!' ? Infinity : (s === '—' ? null : parseFloat(s)); };
const tileStatus = (lbl) => { const t = [...container.querySelectorAll('.metric')].find(m => m.querySelector('.lbl')?.textContent === lbl); return t ? (t.className.match(/s-(\w+)/) || [])[1] : undefined; };
const text = () => container.textContent.replace(/\s+/g, ' ');
const grab = (re) => { const m = text().match(re); return m ? parseFloat(m[1]) : null; };

function mount(patient, dol) {
  act(() => { root.unmount(); });
  root = ReactDOM.createRoot(container); window.localStorage.clear();
  act(() => { root.render(React.createElement(window.Calculator, { patient, dol, editEntry: null, baselineEntry: null, previousEntry: null,
    logDate: null, userLabel: 'Dr Fuzz (f@x.test)', userEmail: 'f@x.test', onLog: () => Promise.resolve({ ok: true, entryId: 'e', lastModified: 'l' }),
    onUpdate: () => Promise.resolve({ ok: true }), onSaved() {}, onWeightChange() {} })); });
  click([...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Open all'));
}

let checks = 0, bad = 0; const shown = [];
const fail = (s, what, got, want) => { if (bad < 25) shown.push(`#${s.i} ${what}: app ${JSON.stringify(got)} vs oracle ${JSON.stringify(want)} · ${JSON.stringify(s)}`); bad++; };
// A stock volume is printed with toFixed(1) (rounds the DECIMAL value) while
// this oracle rounds x*10 — and x*10 can snap an exact .x5 to the tie (12.95 →
// 129.5), so the two legitimately differ by one step on a tie. 0.1 mL tolerance
// for stock volumes only; everything else keeps the display's own precision.
const nearTol = (s, what, got, want, tol) => { checks++;
  const ok = got !== null && got !== undefined && isFinite(got) && Math.abs(got - want) <= tol;
  if (!ok) fail(s, what, got, want); };
const near = (s, what, got, want, d) => { checks++; const tol = 0.5 * Math.pow(10, -(d ?? 6)) + 1e-6;
  const ok = (want === Infinity && got === Infinity) || (got !== null && got !== undefined && isFinite(got) && isFinite(want) && Math.abs(got - want) <= tol);
  if (!ok) fail(s, what, got, want); };

for (let i = 0; i < COUNT; i++) {
  const bw = between(400, 4000, 10);
  const cur = pick([bw, between(400, 4500, 10), between(Math.max(400, bw - 300), bw + 600, 10)]);
  const s = {
    i, bw, cur, wG: 0, dol: pick([1, 2, 3, 5, 7, 8, 14, 30, 60]),
    route: pick(['central', 'peripheral']),
    fluid: between(40, 200, 5), otherIV: pick([0, 0, between(0, 20, 0.5)]), drug: pick([0, 0, between(0, 30, 0.5)]),
    tpn: pick([0, between(10, 400, 1), between(10, 400, 0.5)]), dead: pick([0, 10, 20, 30, between(0, 40, 1)]),
    dex: pick([0, between(2.5, 20, 0.5)]), aa: pick([0, between(0.5, 5, 0.1)]), lip: pick([0, between(0.5, 5, 0.1)]), lipH: pick([16, 20, 24]),
    naCl: pick([0, between(0, 6, 0.5)]), naAc: pick([0, between(0, 4, 0.5)]), glyNa: pick([0, between(0, 4, 0.5)]),
    kCl: pick([0, between(0, 5, 0.5)]), k2: pick([0, between(0, 3, 0.5)]), mg: pick([0, between(0, 1, 0.1)]), 
    ca: pick([0, between(0, 150, 5)]), soluvit: rnd() > 0.2, pedi: rnd() > 0.2, zn: pick([0, between(0, 2, 0.05)]), hep: pick([0, 0.5, 1]),
    feed: pick(Object.keys(FEED)), enVol: pick([0, between(0, 60, 0.5)]), enFreq: pick([0, 6, 8, 12]), men: rnd() > 0.7,
  };
  const auto = (bw > 0 && cur > 0 && cur < bw) ? bw : cur;
  s.wG = auto;
  if (s.tpn === 0) { s.dex = 0; s.aa = 0; s.naCl = 0; s.naAc = 0; s.glyNa = 0; s.kCl = 0; s.k2 = 0; s.mg = 0; s.ca = 0; s.zn = 0; }
  const e = recompute(s);

  mount({ sessionId: 'FZ' + i, name: 'F', bw, ga: 30, sex: 'boys', admissionDate: '2026-09-01', currentBed: 'NICU 1', diagnosis: '-', weights: [{ dol: 1, w: bw }], lengths: [], hcs: [] }, s.dol);
  setField('Current weight', s.cur);
  setField('Target fluid', s.fluid); setField('Other IV', s.otherIV); setField('Drug volume', s.drug);
  selectFeed(s.feed);
  setField('Volume(mL/feed)', s.enVol); setField('Frequency', s.enFreq);
  const menBox = [...container.querySelectorAll('label.chk-label')].find(l => l.textContent.trim().startsWith('MEN')).querySelector('input');
  if (menBox.checked !== s.men) act(() => menBox.click());
  click([...container.querySelectorAll('.step2-ctrl .seg button')].find(b => b.textContent === (s.route === 'central' ? 'Central' : 'Peripheral')));
  setField('Volume(mL/day)', s.tpn); setField('ปริมาตรคาสาย', s.dead);
  setField('Dextrose final', s.dex); setField('10% Amino acid', s.aa); setField('20% lipid', s.lip);
  click([...container.querySelectorAll('button')].find(b => b.textContent === `${s.lipH}h`));
  setField('20% NaCl', s.naCl); setField('Na Acetate', s.naAc); setField('Glycophos', s.glyNa);
  setField('KCl', s.kCl); setField('K₂HPO₄', s.k2); setField('MgSO₄', s.mg * 12.1525);   // typed in mg since 2026-10-28; s.mg stays mEq
  setField('10% Ca gluconate', s.ca);
  for (const [lbl, want] of [['Soluvit N', s.soluvit], ['Peditrace', s.pedi]]) {
    const box = [...container.querySelectorAll('label.chk-label')].find(l => l.textContent.trim().startsWith(lbl)).querySelector('input');
    if (box.checked !== want) act(() => box.click());
  }
  setField('ZnSO₄', s.zn); setField('Heparin(U/mL)', s.hep);

  // values
  near(s, 'GIR', grab(/GIR([\d.]+)mg\/kg\/min/), e.gir, 1);
  near(s, 'Energy kcal/kg', tileVal('Energy (total)'), e.kcalKg, 0);
  near(s, 'Protein g/kg', tileVal('Protein'), e.proKg, 1);
  near(s, 'Lipid g/kg', tileVal('Lipid (total)'), e.lipKg, 1);
  near(s, 'Na mEq/kg', tileVal('Sodium'), e.naTot, 1);
  near(s, 'K mEq/kg', tileVal('Potassium'), e.kTot, 1);
  near(s, 'K in bag mEq/L', tileVal('K⁺ in bag'), e.kPerL, 0);
  near(s, 'Ca mg/kg', tileVal('Calcium'), e.caKg, 0);
  near(s, 'P mg/kg', tileVal('Phosphorus'), e.pKg, 0);
  near(s, 'EN mL/kg/d', tileVal('EN volume'), e.enPerKg, 0);
  near(s, 'Osmolarity', tileVal('Osmolarity'), e.osm, 0);
  near(s, 'NPC:Protein', tileVal('NPC : Protein'), e.npe, 0);
  near(s, 'Prescribed fluid', grab(/· Prescribed ([\d.]+) mL\/d/), e.prescribed, 0);
  near(s, 'Prepared volume', grab(/Prepared \(เตรียมจริง\)([\d.]+) mL\/day/), e.Vp, 1);
  // The Factor is pharmacy's: off the screen since 2026-11-06 (Pp). Every stock
  // mL below is × Factor, so a wrong Factor still fails here.
  near(s, 'no Factor figure on screen', grab(/Factor([\d.]+)/) === null ? 1 : 0, 1, 0);
  // stock mL: 0.1 mL tolerance — an exactly-.x5 value is a float tie, and
  // toFixed and Math.round can land on either side of it (10.45 → 10.4 / 10.5)
  // D50W and amino-acid stock mL left the screen on 2026-11-06 (Pp: "Hide them
  // all"); verify-calc-oracle checks each on the printed order. Lipid volume stays:
  // a tap on it rounds the syringe to a whole mL (#227; Pp kept it, 2026-11-07).
  near(s, 'no D50W / amino-acid stock mL on screen', /D50W: [\d.]+ mL|(?<!Lipid )Volume[\d.]+ mL\/day/.test(text()) ? 0 : 1, 1, 0);
  if (s.lip > 0) { nearTol(s, 'Lipid mL', grab(/Lipid volume([\d.]+) mL\/day/), e.smof, 0.1001);
    near(s, 'Vitalipid mL', grab(/\+ Vitalipid N([\d.]+) mL\/day/), e.vitalipid, 1); }

  // I3 · the bag make-up: bag total = prepared; "cannot be compounded" ⇔ components > prepared
  if (s.tpn > 0) {
    const comp = grab(/Components([\d.]+) mL/), bag = grab(/Bag total \(prepared\)([\d.]+) mL/);
    checks++; if (comp === null || bag === null || Math.abs(bag - e.Vp) > 0.051) fail(s, 'I3 bag total = prepared', [comp, bag], e.Vp);
    // Components are shown to 1 decimal: within 0.05 of the bag the rounding cannot tell.
    if (comp !== null && Math.abs(comp - e.Vp) > 0.051) {
      const said = /cannot be compounded/.test(text()), over = comp > e.Vp;
      checks++; if (said !== over) fail(s, 'I3 "cannot be compounded" exactly when components > prepared', { comp, said }, { Vp: e.Vp, over });
    }
  }
  // I4 · nothing broken on screen. Per TEXT NODE, not the concatenated text:
  // adjacent chips ("0.2" "0.4" "0.6") join into "0.20.40.6" in textContent.
  const t = text();
  checks++; if (/NaN|Infinity|undefined|e\+\d|\d\.\d{6,}/.test(t)) fail(s, 'I4 broken number on screen', (t.match(/[^ ]*(NaN|Infinity|undefined|e\+\d|\d\.\d{6,})[^ ]*/) || [])[0], 'clean');
  checks++; {
    const walk = (el, out) => { for (const n of el.childNodes) {
      if (n.nodeType === 3) { const m = String(n.textContent).match(/\d+\.\d*0(?!\d)/g); if (m) out.push(n.textContent.trim().slice(0, 60)); }
      else if (n.nodeType === 1) walk(n, out); } return out; };
    const tz = walk(container, []);
    if (tz.length) fail(s, 'I4 trailing zero in a text node', tz.slice(0, 3), 'no trailing zeros');
  }
  // I5 · a critical tile has a critical alert
  const critTiles = [...container.querySelectorAll('.metric.s-crit')].map(m => m.querySelector('.lbl')?.textContent);
  const critAlerts = [...container.querySelectorAll('.calc-bottom .alert-row.crit')].length;
  checks++; if (critTiles.length > 0 && critAlerts === 0) fail(s, 'I5 critical tile without a critical alert', critTiles, '≥1 crit alert');

  // I1/I2 · the Factor round-trip and dead-space independence: same order, dead 0
  if (s.tpn > 0 && s.dead > 0) {
    const gir1 = grab(/GIR([\d.]+)mg\/kg\/min/), osm1 = tileVal('Osmolarity'), kcal1 = tileVal('Energy (total)');
    setField('ปริมาตรคาสาย', 0);
    checks++; if (Math.abs(grab(/GIR([\d.]+)mg\/kg\/min/) - gir1) > 0.051) fail(s, 'I2 dead space moved GIR', grab(/GIR([\d.]+)mg\/kg\/min/), gir1);
    checks++; if (Math.abs(tileVal('Osmolarity') - osm1) > 1) fail(s, 'I2 dead space moved osmolarity', tileVal('Osmolarity'), osm1);
    checks++; if (Math.abs(tileVal('Energy (total)') - kcal1) > 1) fail(s, 'I2 dead space moved kcal/kg', tileVal('Energy (total)'), kcal1);
    setField('ปริมาตรคาสาย', s.dead);
    // I1 read the NaCl stock mL off Step 4's "เตรียม … mL/d" line. That line left
    // the screen on 2026-11-06 (Pp: not for doctors and nurses); the printed stock
    // mL are checked against an independent recomputation by verify-calc-oracle
    // and summed by verify-calc-sum. What is left here: the line stays gone.
    checks++; if (/เตรียม [\d.]+ mL\/d/.test(text())) fail(s, 'I1 Step 4 shows no prepared mL (เตรียม)', text().match(/เตรียม [\d.]+ mL\/d/)[0], 'none');
  }
}

shown.forEach(l => console.log('  MISMATCH ' + l));
console.log(bad === 0
  ? `\nCALC FUZZ: ALL PASS (${COUNT} random orders, seed ${process.argv[3] || process.env.FUZZ_SEED || 20260923}, ${checks} checks)`
  : `\nCALC FUZZ: ${bad} MISMATCH(ES) of ${checks} checks over ${COUNT} orders`);
process.exit(bad === 0 ? 0 : 1);
